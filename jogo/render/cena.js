// Tudo o que se vê do mundo: junta chão, objetos, gente, bichos, carros, sangue, céu, luz e o acabamento, e responde ao mouse.
import * as T from '/assets/three/three.module.js';
import { material, U } from './material.js';
import { prepararTexturas } from './texturas.js';
import { Camera } from './camera.js';
import { Visao } from './visao.js';
import { Chao } from './chao.js';
import { Objetos } from './objetos.js';
import { Luzes } from './luzes.js';
import { Ceu, TEMPO } from './tempo.js';
import { Pos } from './pos.js';
import { Chamas } from './chamas.js';
import { Fiacao } from './fiacao.js';
import { pintarFios } from './fio_fino.js';
import { Realce } from './realce.js';
import { adiantar, adiantarResto, adiantarCheios, chegaram } from './adiantar.js'; import { tecerTudo } from './roupas_folha.js';
const OUTRAS = [['./figuras.js', 'Figuras'], ['./bichos.js', 'Bichos'], ['./carros.js', 'Carros'], ['./gore.js', 'Gore'], ['./estragos.js', 'Estragos'], ['./tropa.js', 'Tropa'], ['./aeronaves.js', 'Aeronaves'], ['./avioes.js', 'Avioes'], ['./aeroporto.js', 'Aeroporto'], ['./cabos.js', 'Cabos'], ['./varais.js', 'Varais'], ['./improviso.js', 'Improviso'], ['./lume.js', 'Lume'], ['./explosao.js', 'Explosao'], ['./cenarios.js', 'Cenarios'], ['./carga_presa.js', 'CargaPresa'], ['./cordao.js', 'Cordao']];
const suave = (a, b, v, dt) => b + (a - b) * Math.exp(-v * dt);

export class Cena {
  constructor(caixa) {
    this.caixa = caixa; const r = (this.renderer = new T.WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false })); r.setClearColor(0x05070a, 1); r.toneMapping = T.NoToneMapping; r.outputColorSpace = T.LinearSRGBColorSpace; r.debug.checkShaderErrors = new URLSearchParams(location.search).has('provas'); /* conferir cada efeito obriga a compilar um por vez, com a tela parada */ r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.info.autoReset = true; r.domElement.style.display = 'block'; caixa.append(r.domElement);
    this.mundo3 = new T.Scene(); this.mundo3.background = new T.Color(0x05070a); this.mundo3.matrixWorldAutoUpdate = true; this.camera = new Camera(); this.visao = new Visao(); this.ceu = new Ceu(this.mundo3); this.luzes = new Luzes(this.mundo3); this.chao = new Chao(this.mundo3); this.objetos = new Objetos(this.mundo3); this.chamas = new Chamas(this.mundo3); this.fiacao = new Fiacao(this.mundo3); this.realce = new Realce(this.mundo3, this); this.pos = new Pos(r); this.camadas = []; this.vista = { ve: (x, z, k) => this.visao.ve(x, z, k), camera: this.camera.cam, centro: new T.Vector3(), raio: 20, metros: 15 }; this.dentro = 0; this.numeros = { chamadas: 0, tri: 0 }; this.ajustes = {}; this.avisos = new Set();
    r.domElement.addEventListener('webglcontextlost', (e) => e.preventDefault()); addEventListener('mousemove', (e) => { const m = this.camera.mouse; m.x = e.clientX / innerWidth; m.y = e.clientY / innerHeight; m.tem = true; }, { passive: true }); document.addEventListener('mouseleave', () => { this.camera.mouse.tem = false; }); this.redimensionar();
  }
  /** Assim que a página abre: pede à placa os programas do menu e do jogo e ao servidor os arquivos das camadas, tudo ao mesmo tempo. */
  adiantar() { this.pedidas = OUTRAS.map(([arq]) => import(arq).then((m) => ({ m }), (e) => ({ e }))); try { adiantar(this.renderer, this.mundo3, this.camera.cam); } catch (e) { console.warn('Programas adiantados:', e.message); } }
  /** Quanto dos programas pedidos já chegou, de 0 a 1. */
  chegaram() { return chegaram(this.renderer); }
  /** Com o menu já na tela, o resto dos programas do jogo. Quem entrar antes do fim não perde nada: a espera termina o que faltar. */
  async adiantarResto() { try { await this.montar(); const cam = this.camera.cam, r = this.renderer; await adiantarResto(r, this.mundo3, cam, this.camadas, () => !!this.sim); if (!this.sim) await this.pos.aquecer(); await adiantarCheios(r, this.mundo3, cam); } catch (e) { console.warn('Programas adiantados:', e.message); } }
  async preparar(dados, aoAndar = () => {}) { await this.prepararBase(dados, (p) => aoAndar(p * 0.6)); await this.montar(); aoAndar(1); }
  /** O que o menu também usa. */
  async prepararBase(dados, aoAndar = () => {}) { if (!this.pedidas) this.adiantar(); this.dados = dados; await prepararTexturas(this.renderer, (p) => aoAndar(p * 0.7)); for (const n of [this.ceu, this.chao, this.objetos]) await n.preparar(dados); aoAndar(1); }
  /** As outras camadas, em fatias: podem ser montadas com o menu na tela. Pode chamar à vontade, só a primeira vez custa. */
  montar() { return (this.montada ??= this.#montar()); }
  async #montar() {
    const { dados } = this; for (const [k, [, nome]] of OUTRAS.entries()) { try { const { m, e } = await this.pedidas[k]; if (e) throw e; const c = new m[nome](this.mundo3); await c.preparar(dados); this.camadas.push({ nome, c }); } catch (e) { console.warn(`Camada ${nome} ainda não veio:`, e.message); } await new Promise((ok) => setTimeout(ok, 0)); } this.opcoes(this.ajustes);
  }
  #com(q, metodo, ...a) { try { q.c[metodo]?.(...a); } catch (e) { const c = `${q.nome}.${metodo}:${e.message}`; if (!this.avisos.has(c)) { this.avisos.add(c); console.error(`Falha ao desenhar ${q.nome}.${metodo}:`, e); } } }
  ligar(sim) {
    if (this.sim) this.desligar(); this.sim = sim; for (const c of [this.visao, this.chao, this.objetos, this.luzes, this.ceu, this.chamas, this.fiacao]) c.ligar(sim); this.objetos.visao = this.visao; for (const q of this.camadas) this.#com(q, 'ligar', sim); this.camera.novo = true; this.dentro = 0; this.sala = null; U.uDentro.value = 0; this.esfria = 0.4;
    this.soltar = [sim.eventos.em('desabou', ({ x, z }) => { const d = Math.hypot(x - sim.jogador.x, z - sim.jogador.z); if (d < 16) this.tremer(0.5 * (1 - d / 16)); }), sim.eventos.em('golpe', ({ de, em, dano, tipo }) => { if (de === sim.jogador && em !== de && tipo !== 'tiro' && tipo !== 'fogo' && tipo !== 'carro') this.tremer(0.05 + Math.min(60, dano || 0) / 260); /* a pancada volta pelo braço */ if (em === sim.jogador) { this.pos.golpe = Math.min(1, this.pos.golpe + 0.35 + (dano || 10) / 60); this.tremer(0.3); } }), sim.eventos.em('explosao', ({ x, z, forca }) => this.tremer((forca || 1) * 0.9 / (1 + Math.hypot(x - sim.jogador.x, z - sim.jogador.z) * 0.08))), sim.eventos.em('tiro', ({ de }) => { if (de === sim.jogador) this.tremer(0.2); }), sim.eventos.em('jogador:caiu', () => this.tremer(0.5)), sim.eventos.em('veiculo:lombada', ({ forca, dentro }) => { if (dentro) this.tremer(0.18 + 0.34 * forca); }), sim.eventos.em('veiculo:atropelou', ({ vn, massa, dentro }) => { /* corpo mole: solavanco curto, e numa horda não vira tremedeira */ if (dentro) this.camera.tremer(Math.min(0.42 - Math.min(0.42, this.camera.trauma), Math.max(0.12, Math.min(0.38, 0.1 + vn * 0.016)) * Math.min(1.15, Math.sqrt(1100 / massa)))); }), sim.eventos.em('veiculo:bateu', ({ veiculo, dv, x, z }) => { const d = Math.hypot(x - sim.jogador.x, z - sim.jogador.z), meu = sim.jogador.veiculo === veiculo.id; if (dv > 1.6 && (meu || d < 18)) this.tremer(Math.min(0.95, 0.06 + dv * 0.052) * (meu ? 1 : 0.6 * (1 - d / 18))); }), sim.eventos.em('veiculo:capotou', ({ veiculo, x, z }) => { const d = Math.hypot(x - sim.jogador.x, z - sim.jogador.z); if (d < 22) this.tremer(sim.jogador.veiculo === veiculo.id ? 1 : 0.6 * (1 - d / 22)); })];
  }
  desligar() { for (const f of this.soltar || []) f(); this.soltar = null; for (const c of [this.visao, this.chao, this.objetos, this.luzes, this.ceu, this.chamas, this.fiacao]) c.desligar(); for (const q of this.camadas) this.#com(q, 'desligar'); this.realce.limpar(); this.sim = null; this.renderer.setRenderTarget(null); this.renderer.clear(); }
  /** Dentro de qual prédio e cômodo o jogador está: manda no corte das paredes e na luz do céu. */
  #recorte(dt, j) {
    const m = this.sim.mundo; const sala = m.comodo(j.x, j.z, j.k), p = sala ? m.predio(j.x, j.z, j.k) : null; const troca = 1 - Math.exp(-11 * dt); if (sala) { const s = m.setor(j.x, j.z); const c = this.#areaDoComodo(m, s, sala, j); const novo = this.dentro < 0.02; const a = U.uComodo.value; if (novo) { a.set(c[0], c[1], c[2], c[3]); } else { a.x += (c[0] - a.x) * troca; a.y += (c[1] - a.y) * troca; a.z += (c[2] - a.z) * troca; a.w += (c[3] - a.w) * troca; } U.uPredio.value.set(...(p.vista || [p.x0, p.z0, p.x1, p.z1])); /* vista: teto comum que passa da divisa do setor */ } this.dentro = suave(this.dentro, sala ? 1 : 0, sala ? 8 : 6, dt); if (Math.abs(this.dentro - (sala ? 1 : 0)) < 0.01) this.dentro = sala ? 1 : 0; U.uDentro.value = this.dentro; U.uPorao.value = sala && j.k < 0 ? 1 : 0; const y = Number.isNaN(j.y) ? 0 : j.y; const alvo = sala ? m.altura(j.x, j.z, j.k) : y; U.uPiso.value = Math.abs(alvo - U.uPiso.value) > 5 ? alvo : suave(U.uPiso.value, alvo, 9, dt); U.uRecorte.value = suave(U.uRecorte.value, j.veiculo ? 4.2 : 3.1 - this.dentro * 1.5, 5, dt);
  }
  /** Casas entre a câmera e a pessoa: o telhado delas sai inteiro. Anda do pé da pessoa na direção da câmera e vê que prédio é alto o bastante para tapar. */
  #cobre(dt, j, y) {
    const m = this.sim.mundo, c = this.cobre ||= { vagas: [{ p: null, q: 0 }, { p: null, q: 0 }], quer: [], x: 1e9, z: 1e9, a: 9 }; const cx = U.uCamera.value.x, cz = U.uCamera.value.z, inc = U.uInclina.value || 1; if (c.sim !== this.sim) { c.sim = this.sim; c.x = 1e9; for (const v of c.vagas) { v.p = null; v.q = 0; } }
    if (Math.hypot(j.x - c.x, j.z - c.z) > 0.25 || Math.abs(cx - c.a) > 0.02 || (c.t = (c.t || 0) + dt) > 0.6) { c.x = j.x; c.z = j.z; c.a = cx; c.t = 0; c.quer.length = 0; const meu = m.predio(j.x, j.z, j.k); for (let s = 0.6; s < 14 && c.quer.length < 2; s += 0.8) for (const l of [0, -1.1, 1.1, -2.1, 2.1]) { const X = j.x + cx * s + cz * l, Z = j.z + cz * s - cx * l; let p = m.predio(X, Z, 0); if (!p) continue; if (p === meu || p.id === meu?.id || c.quer.includes(p)) continue; const topo = (p.base ?? y) + (p.pisos || 1) * 3 + 1.1; if (topo - y > s / inc && c.quer.length < 2) c.quer.push(p); } }
    for (const v of c.vagas) if (v.q < 0.02 && !c.quer.includes(v.p)) v.p = null; for (const p of c.quer) if (!c.vagas.some((v) => v.p === p)) { const v = c.vagas.find((w) => !w.p); if (v) v.p = p; }
    c.vagas.forEach((v, i) => { v.q = suave(v.q, v.p && c.quer.includes(v.p) ? 1 : 0, 9, dt); if (v.q > 0.985) v.q = 1; if (v.p) U.uCobre.value[i].set(...(v.p.vista || [v.p.x0, v.p.z0, v.p.x1, v.p.z1])); if (v.p) U.uCobreY.value[i] = Math.max(0, (v.p.base ?? y) - y); U.uCobreQ.value[i] = v.p ? v.q : 0; });
  }
  /** O cômodo mais o vizinho aberto por vão, sem parede. */
  #areaDoComodo(m, s, sala) { return [sala.x0, sala.z0, sala.x1 ?? sala.x0 + (sala.w || 1), sala.z1 ?? sala.z0 + (sala.d || 1)]; }
  quadro(dt) {
    const sim = this.sim; if (!sim) return; dt = Math.min(0.1, dt); const j = sim.jogador, a = sim.alfa || 0; const x = j.xa + (j.x - j.xa) * a, z = j.za + (j.z - j.za) * a, y = Number.isNaN(j.ya + (j.y - j.ya) * a) ? 0 : j.ya + (j.y - j.ya) * a; U.uJogador.value.set(x, y, z); this.camera.quadro(dt, { x, y, z }, j.querer?.mira ? 1 : 0); const v = this.vista; v.centro.set(this.camera.olhar.x, y, this.camera.olhar.z); v.metros = this.camera.metros; v.raio = this.camera.alcance; v.tela = this.camera; this.#recorte(dt, j); this.#cobre(dt, j, y); this.visao.quadro(dt); this.luzes.quadro(dt, v, this.dentro > 0.5, this.visao); this.ceu.quadro(dt, a, v, this.visao); this.chao.quadro(dt, a, v); this.objetos.quadro(dt, a, v); this.chamas.quadro(dt, a, v); this.fiacao.quadro(dt, a, v); for (const q of this.camadas) this.#com(q, 'quadro', dt, a, v); this.realce.quadro(dt); if (!this.semPintar) { this.pos.quadro(dt, this.mundo3, this.camera.cam, sim, this.numeros); pintarFios(this.renderer, this.camera.cam, this.pos, sim?.jogador?.k ?? 0); }
  }
  /** Monta o que há em volta e prepara todos os efeitos ao mesmo tempo, sem travar a página, antes de mostrar o mundo. */
  async aquecer(aoAndar = () => {}) {
    if (!this.sim) return; this.semPintar = true; const quadro = () => new Promise((ok) => { const c = setTimeout(ok, 120); requestAnimationFrame(() => { clearTimeout(c); ok(); }); }); const t0 = performance.now(), sim = this.sim;
    try {
      while (this.sim === sim && performance.now() - t0 < 12000) { const j = sim.jogador; const p = this.chao.pronto(j.x, j.z, 30); aoAndar(p * 0.5); if (p >= 1) break; await quadro(); } for (let i = 0; i < 4; i++) await quadro(); aoAndar(0.55);
      for (const q of this.camadas) this.#com(q, 'aquecer'); let vivo = true; const anda = (async () => { while (vivo) { aoAndar(0.55 + 0.4 * chegaram(this.renderer)); await quadro(); } })();
      try { await Promise.race([Promise.all([this.renderer.compileAsync(this.mundo3, this.camera.cam), this.realce.aquecer(this.renderer, this.camera.cam, this.mundo3), tecerTudo().catch(() => {}) /* o pano das roupas */]), new Promise((ok) => setTimeout(ok, 45000))]); await this.pos.aquecer(); const cheios = adiantarCheios(this.renderer, this.mundo3, this.camera.cam); if (this.camadas.some((q) => q.c.palco?.temMarcado)) await Promise.race([cheios, new Promise((ok) => setTimeout(ok, 8000))]); /* há morto à vista: espera a pintura dele, para a pele não mudar na frente da pessoa */ } finally { vivo = false; await anda; } aoAndar(0.97);
      // Pinta de verdade atrás da tela de carregamento: a sombra, a subida das malhas para a placa e o acabamento travavam o primeiro segundo de jogo.
      this.semPintar = false; for (let i = 0; i < 4 && this.sim === sim; i++) await quadro(); aoAndar(1);
    } finally { this.semPintar = false; }
  }
  /** Já dá para mostrar? (chão em volta montado) */
  pronta() { return !!this.sim && this.chao.pronto(this.sim.jogador.x, this.sim.jogador.z, 30) >= 1; }
  medidas() { return { chamadas: this.numeros.chamadas, tri: this.numeros.tri, blocos: this.chao.blocos.size, chaoMaior: this.chao.medidas.maior, visao: { ...this.visao.medidas }, escala: this.pos.escala }; }
  redimensionar() { const l = this.caixa.clientWidth || innerWidth, a = this.caixa.clientHeight || innerHeight; this.renderer.setPixelRatio(Math.min(2, Math.max(1, globalThis.devicePixelRatio || 1))); this.renderer.setSize(l, a); this.camera.redimensionar(l, a); this.pos.redimensionar(l, a); }
  opcoes(o = {}) { this.ajustes = o; this.realce?.opcoes(o); this.camera.opcoes?.(o); this.camera.tremor = o.tremor === false ? 0 : typeof o.tremor === 'number' ? o.tremor : 1; for (const c of [this.pos, this.ceu, this.chao, this.objetos]) c.opcoes(o); for (const q of this.camadas) this.#com(q, 'opcoes', o); }
  girar(s) { this.camera.girar(s); }
  zoom(d) { this.camera.zoom(d); }
  direcao(x, y) { return this.camera.direcao(x, y); }
  pontoDoMouse(px, py) { const j = this.sim?.jogador; return this.camera.noChao(px, py, Number.isNaN(j?.y) ? 0 : (j?.y || 0)); }
  alvoDoMouse(px, py) { return this.sim ? this.realce.alvo(px, py) : null; }
  naTela(x, y, z) { return this.camera.naTela(x, y, z); }
  realcar(alvo) { this.realce.marcar(alvo); }
  fantasma(f) { this.realce.obra(f); }
  tremer(f) { this.camera.tremer(f); }
}
export { TEMPO, material };
