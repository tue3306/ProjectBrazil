// Cenas que contam história sozinhas: o diretor escolhe o que cabe na região, na época e no caminho de quem anda, monta fora de vista e deixa no mapa para sempre.
// Regras: nada nasce à vista; nunca a mesma cena nem a mesma família duas vezes seguidas; cena forte pede silêncio depois; nada perto do gás do fim do mapa.
// Dados em data/cenarios.json (cada cena) e data/balance/cenarios.json (ritmo). Miolo em cenarios_rua.js, cenarios_casa.js, cenarios_mato.js.
import { Sistema } from './sistema.js';
import { limitar } from '../core/contas.js';
import { temTexto } from '../core/texto.js';
import { Lugares, Quadro, MORADIA, VERDE, AREIA, QUINTAL } from './cenarios_lugar.js';
import { RUA } from './cenarios_rua.js';
import { CASA } from './cenarios_casa.js';
import { MATO } from './cenarios_mato.js';
import { incendios, ligarIncendio } from './cenarios_incendio.js';

export const CENAS = { ...RUA, ...CASA, ...MATO };
const CLASSE = { cerrado: 'campo', rural: 'campo', minas_mina: 'campo', serra_mata: 'mata', agua: 'praia', orla: 'praia', morro_da_alvorada: 'favela', minas_favela: 'favela' };
const num = Number.isFinite, lista = (v, max) => (Array.isArray(v) ? v.slice(0, max) : []), PREDIOS = { casa: MORADIA, abrigo: new Set(['escola', 'creche', 'associacao', 'igrejinha', 'quadra']), saude: new Set(['posto_saude', 'escola', 'associacao', 'hospital']), comercio: new Set(['mercadinho', 'padaria', 'bar', 'farmacia', 'loja', 'restaurante', 'galpao', 'oficina', 'delegacia', 'distribuidora']) };

export class Cenarios extends Sistema {
  constructor(sim) { super(sim); this.lugares = new Lugares(this); this.zerar(); }
  zerar() { /** Cenas montadas: { id, tipo, var, x, z, k, m, visto }. */ this.lista = []; this.vezes = {}; this.saiu = []; this.falta = null; this.n = 0; this.tique = 0; this.rumo = null; this.ant = null; this.longe = 0; this.vel = 0; this.falhou = 0; /** Quantas tentativas cada cena perdeu, para a medição. */ this.tentou = {}; /** Casas que o fogo levou, para continuarem ruína quando o setor volta: id do prédio → 1 (só paredes) ou 2 (com laje). */ this.ruinas = {}; }
  get B() { return this.sim.dados['balance/cenarios']; }
  get palco() { return this.sim.acontecimentos.palco; }
  get s() { return this.sim.sementes.para('cenarios'); }
  /** A mesma opção de mundo dos acontecimentos: 0 desliga. */
  get ritmo() { const v = Number(this.sim.opcoes.eventos ?? 1); return num(v) ? limitar(v, 0, 3) : 1; }
  tipoDe(id) { return this.lista.find((c) => c.id === id)?.tipo ?? null; }
  ligar() {
    ligarIncendio(this.sim); this.sim.eventos.em('setor:entrou', ({ setor }) => { for (const p of setor.predios) if (this.ruinas[p.id]) this.#arruinar(p, this.ruinas[p.id]); });
    this.sim.eventos.em('acontecimento', ({ x, z }) => { if (num(x) && Math.hypot(x - this.sim.jogador.x, z - this.sim.jogador.z) < 90) this.respirar(this.B.depois_de_acontecimento_s); });
  }
  /** A casa queimou: vira ruína para sempre, com ou sem laje em cima. */
  virarRuina(pr, semTeto = true) { this.ruinas[pr.id] = semTeto ? 1 : 2; this.#arruinar(pr, this.ruinas[pr.id]); this.sim.eventos.emitir('telhado:mudou', { predio: pr }); }
  #arruinar(pr, como) { pr.estado = 'queimada'; if (como === 1) { pr.cobertura = 'nenhuma'; for (const c of this.palco.comodos(pr, (q) => q.k === (pr.pisos || 1) - 1)) { const s = this.sim.ambiente.comodo(c); if (s && !Object.isFrozen(s)) { s.furo = 1; s.visto = true; } } } }
  comecar() { this.falta = this.s.entre(...this.B.primeira_s); }
  /** Garante pelo menos s segundos de caminhada sem nada novo. */
  respirar(s) { this.falta = Math.max(this.falta ?? 0, s); }
  /** Que tipo de chão é este para o ritmo: cidade, favela, praia, campo, mata ou estrada. */
  classe(x, z) { const { sim } = this; if (sim.jogador.veiculo && this.vel > this.B.carro.vel_ms) return 'estrada'; const r = sim.mapa.regiaoEm(x, z); const c = CLASSE[r] || 'cidade'; if (c === 'campo' || c === 'mata') return this.lugares.temPerto(x, z, 14) ? 'estrada' : c; return c; }
  pertoDeCena(x, z, r = this.B.entre_cenas_m) { return this.lista.some((c) => Math.abs(c.x - x) < r && Math.abs(c.z - z) < r); }

  passo(dt) {
    if ((this.tique -= dt) > 0) return; this.tique = 0.5; const j = this.sim.jogador; if (!j.vivo || j.dormindo || this.ritmo <= 0) { this.ant = null; return; }
    const ox = this.ant?.x ?? j.x, oz = this.ant?.z ?? j.z, d = Math.hypot(j.x - ox, j.z - oz); this.ant = { x: j.x, z: j.z }; this.vel = this.vel * 0.7 + (d / 0.5) * 0.3; if (d > 60) return; if (d > 0.35) { const a = Math.atan2(j.x - ox, j.z - oz); if (this.rumo === null) this.rumo = a; else { const g = Math.atan2(Math.sin(a - this.rumo), Math.cos(a - this.rumo)); this.rumo += g * 0.22; } }
    this.#olhar(j); this.#fingidos(j); if (this.vel < 0.5) return; /* parado em casa ninguém encontra nada: o relógio é o da caminhada */ this.falta ??= this.s.entre(...this.B.primeira_s); this.falta -= 0.5; if (this.falta > 0 || this.sim.populacao.tensao > this.B.tensao_max) return;
    const espera = this.lista.filter((c) => !c.visto && Math.hypot(c.x - j.x, c.z - j.z) < 130 && this.sim.segundos - (c.s ?? 0) < this.B.espera_s).length; if (espera >= this.B.pendentes) return; const c = this.tentar(); this.falta = c ? this.B.depois_de_montar_s : this.B.tenta_s;
  }
  /** A pessoa chegou a ver alguma? Aí conta como dada, e vem o silêncio. */
  #olhar(j) {
    for (const c of this.lista) { if (c.visto || Math.abs(c.x - j.x) > this.B.visto_m || Math.abs(c.z - j.z) > this.B.visto_m || !this.palco.aVista(c.x, c.z, c.k || 0, 1.2)) continue; c.visto = Math.max(1, Math.floor(this.sim.tempo.minutos)); const f = this.sim.dados.cenarios[c.tipo], cl = this.classe(j.x, j.z), P = this.B.pausa_s[cl]; this.falta = (this.s.entre(P[0], P[1]) * this.B.forca_pausa[f?.forca ?? 1] * (this.B.faixas[this.#faixa(j)] ?? 1)) / this.ritmo ** 0.7;
      this.sim.eventos.emitir('cena:vista', { id: c.id, tipo: c.tipo, x: c.x, z: c.z }); CENAS[c.tipo]?.viu?.(this, c); const chave = `cenarios.viu.${c.tipo}`; if (temTexto(chave) && this.s.chance(this.B.pensa)) this.palco.frase(chave, f?.tom || 'mundo'); return; }
  }
  /** Um dos mortos da pilha não estava morto: levanta quando alguém chega perto demais. */
  #fingidos(j) { for (const c of this.lista) { const id = c.d?.finge; if (!id || Math.abs(c.x - j.x) > 12 || Math.abs(c.z - j.z) > 12) continue; const o = this.sim.mundo.objetos.get(id); if (!o || o.tipo !== 'corpo') { c.d.finge = null; continue; } if (o.k !== j.k || Math.hypot(o.x + 0.5 - j.x, o.z + 0.5 - j.z) > 2.7) continue; c.d.finge = null; if (this.sim.opcoes.populacao === 0) return; const q = { x: o.x + 0.5, z: o.z + 0.5, k: o.k, nome: o.nome, itens: o.itens, aparencia: { ...(o.aparencia || {}), faltando: [] } }; this.sim.mundo.tirar(o); if (this.sim.acontecimentos.virar(q)) { this.palco.som('gemido', q.x, q.z, q.k); this.palco.frase('cenarios.finge.levanta', 'medo', null, { sempre: true }); this.sim.mente.abalar({ panico: 0.22, motivo: 'susto' }); } } }
  #faixa(j) { const f = this.sim.colapso?.faixaEm?.(j.x, j.z); return typeof f === 'string' ? f : f?.id ?? 'quieto'; }

  // ---- luz das cenas ----------------------------------------------------------------------------------------------
  /** Carros de cena com o pisca-alerta ainda vivo: [{ v, f }], f 0..1 agora. A bateria vai acabando. */
  piscando() {
    const l = (this.pisca ??= []); l.length = 0; const m = this.sim.tempo.minutos, t = this.sim.segundos, j = this.sim.jogador; for (const c of this.lista) { const d = c.d; if (!d?.alerta || d.ate < m || Math.abs(c.x - j.x) > 70 || Math.abs(c.z - j.z) > 70) continue; const forca = Math.min(1, (d.ate - m) / 300); for (const id of d.alerta) { const v = this.sim.veiculos.lista.find((q) => q.id === id); if (!v || v.queimado || v.pecas?.bateria === null) continue; const fase = (t * 1.35 + v.x * 0.37) % 1; l.push({ v, f: fase < 0.52 ? forca * Math.min(1, fase * 9) : Math.max(0, 1 - (fase - 0.52) * 14) * forca }); } } return l;
  }
  /** Casas pegando fogo agora, para desenhar e clarear: vem de cenarios_incendio.js. */
  incendios() { return incendios(this.sim); }
  luzes() {
    const l = [], j = this.sim.jogador; if (this.sim.clima.agora(j.x, j.z).sol < 0.25) for (const { v, f } of this.piscando()) if (f > 0.1) l.push({ id: `alerta_${v.id}`, tipo: 'farol', x: v.x, y: v.y + 0.8, z: v.z, k: v.k, cor: '#ff8a1c', alcance: 7, forca: f * 0.5, ang: 0, abertura: 0 });
    for (const a of this.incendios()) for (const b of a.luzes) l.push({ id: b.id, tipo: 'fogo', x: b.x, y: b.y, z: b.z, k: 0, cor: '#ff7a2a', alcance: 18, modo: 'incendio', forca: Math.min(1, a.g * 1.1) * (0.82 + 0.18 * Math.sin(this.sim.segundos * 9 + b.x)), pisca: true }); return l;
  }

  // ---- escolher ---------------------------------------------------------------------------------------------------
  /** Esta cena cabe aqui e agora? Devolve o peso, ou 0. */
  peso(id, f, cl, reg, dia, faixa, hora) {
    if (!f.classes.includes(cl) && !(cl === 'estrada' && f.classes.includes(CLASSE[reg] || 'cidade') && f.onde !== 'rua')) return 0; if (f.regioes && !f.regioes.includes(reg)) return 0; if (f.fora && f.fora.includes(reg)) return 0; if (f.dia_min && dia < f.dia_min || f.dia_max && dia > f.dia_max) return 0; if (f.vezes && (this.vezes[id] || 0) >= f.vezes) return 0; if (f.horas && !(f.horas[0] <= f.horas[1] ? hora >= f.horas[0] && hora < f.horas[1] : hora >= f.horas[0] || hora < f.horas[1])) return 0;
    const D = this.sim.dados.cenarios, u = this.saiu.slice(-this.B.nao_repete); if (u.includes(id) || D[u[u.length - 1]]?.familia === f.familia) return 0; const fam = u.slice(-4).filter((q) => D[q]?.familia === f.familia).length; let p = f.peso * this.B.novidade ** (this.vezes[id] || 0) * 0.45 ** fam; if (f.faixas) p *= f.faixas[faixa] ?? 1; if (u.length && D[u[u.length - 1]]?.forca === 2 && f.forca === 2) p *= 0.3; return p;
  }
  /** Procura lugar e monta uma cena. so: força um tipo (teste e foto). */
  tentar(so = null, op = {}) {
    const { sim, s } = this, j = sim.jogador, cl = this.classe(j.x, j.z), reg = sim.mapa.regiaoEm(j.x, j.z), dia = sim.tempo.dia, faixa = this.#faixa(j), hora = (sim.tempo.minutos % 1440) / 60, D = sim.dados.cenarios; if (!so && this.#cheio(j, cl)) return null;
    const pesos = {}; if (so) pesos[so] = 1; else for (const id in D) { if (!CENAS[D[id].igual || id]) continue; const p = this.peso(id, D[id], cl, reg, dia, faixa, hora); if (p > 0) pesos[id] = p; } for (let i = 0; i < (so ? 1 : this.B.por_tentativa); i++) { const id = s.porPeso(pesos); if (!id) return null; delete pesos[id]; const c = this.montar(id, cl, op); if (c) return c; (this.tentou[id] ??= [0, 0])[1]++; } return null;
  }
  #cheio(j, cl) { const r = this.B.densidade_raio_m, km = (Math.PI * r * r) / 1e6; let n = 0; for (const c of this.lista) if (Math.hypot(c.x - j.x, c.z - j.z) < r) n++; return n >= this.B.por_km2[cl] * km * Math.max(1, this.ritmo); }
  achar(f, cl, op = {}) {
    const { s } = this, L = this.lugares, carro = cl === 'estrada' && !!this.sim.jogador.veiculo, D = carro ? this.B.carro.distancia_m : this.B.distancia_m[cl], rumo = op.rumo ?? this.rumo, q = { comp: f.comp, larg: f.larg, dmin: op.dmin ?? D[0], dmax: op.dmax ?? D[1], rumo };
    switch (f.onde) {
      case 'rua': return L.rua(s, { ...q, terra: !!f.terra }); case 'porta': return L.porta(s, PREDIOS[f.predios] || new Set([f.predios]), { ...q, dmin: Math.max(16, q.dmin - 10), estados: f.estados || null, filtro: CASA[f.id]?.filtro || null }); case 'laje': return L.laje(s, { ...q, dmin: 18, area: 12 });
      case 'mato': return L.chao(s, VERDE, { ...q, longeDeCasa: f.longe_de_casa || 0 }); case 'beira': return L.chao(s, VERDE, { ...q, beira: 13 }); case 'quintal': return L.chao(s, QUINTAL, { ...q, pertoDeCasa: 7, cheio: 0.3 }); case 'praia': return L.chao(s, AREIA, q); default: return null;
    }
  }
  montar(id, cl = this.classe(this.sim.jogador.x, this.sim.jogador.z), op = {}) {
    const f = this.sim.dados.cenarios[id], C = CENAS[f?.igual || id]; if (!f || !C) return null; const l = this.achar({ id, ...f }, cl, op); if (!l) return null; const { s } = this, nome = `m${++this.n}`, q = new Quadro(this, l, nome, s); const v = this.#variante(id, C.variantes || 1); if (C.monta(q, v, f) === false) return null;
    const c = { id: nome, tipo: id, var: v, x: Math.round(l.x * 10) / 10, z: Math.round(l.z * 10) / 10, k: l.k || 0, m: Math.floor(this.sim.tempo.minutos), s: Math.round(this.sim.segundos), visto: 0, dir: [l.dx, l.dz] }; if (q.dado) c.d = q.dado; if (l.pr) { c.pr = l.pr.id; this.sim.acontecimentos.usar(l.pr.id); } this.lista.push(c); if (this.lista.length > this.B.guardar) this.lista.splice(Math.max(0, this.lista.findIndex((a) => a.visto && Math.hypot(a.x - l.x, a.z - l.z) > 300)), 1);
    this.vezes[id] = (this.vezes[id] || 0) + 1; this.saiu.push(id); if (this.saiu.length > 24) this.saiu.shift(); (this.tentou[id] ??= [0, 0])[0]++; this.sim.eventos.emitir('cena:montada', { tipo: `cenario_${id}`, id: nome, x: l.x, z: l.z }); return c;
  }
  /** A variação que menos saiu. */
  #variante(id, n) { if (n < 2) return 0; const c = Array(n).fill(0); for (const q of this.lista) if (q.tipo === id && q.var < n) c[q.var]++; const m = Math.min(...c); return this.s.um(c.flatMap((v, i) => (v === m ? [i] : []))); }

  salvar() { return { lista: this.lista, vezes: this.vezes, saiu: this.saiu, falta: this.falta, n: this.n, ruinas: this.ruinas }; }
  carregar(d) {
    this.zerar(); if (!d || typeof d !== 'object') return; const D = this.sim.dados.cenarios; this.lista = lista(d.lista, 600).filter((c) => c && D[c.tipo] && typeof c.id === 'string' && num(c.x) && num(c.z)).map((c) => ({ id: c.id, tipo: c.tipo, var: num(c.var) ? c.var : 0, x: c.x, z: c.z, k: num(c.k) ? c.k : 0, m: num(c.m) ? c.m : 0, s: -1e6, visto: num(c.visto) ? c.visto : 0, dir: Array.isArray(c.dir) && num(c.dir[0]) && num(c.dir[1]) ? [c.dir[0], c.dir[1]] : [1, 0], ...(typeof c.pr === 'string' ? { pr: c.pr } : {}), ...(c.d && typeof c.d === 'object' ? { d: c.d } : {}) }));
    if (d.vezes && typeof d.vezes === 'object') for (const [k, v] of Object.entries(d.vezes)) if (D[k] && num(v)) this.vezes[k] = v; this.saiu = lista(d.saiu, 24).filter((q) => D[q]); this.falta = num(d.falta) ? d.falta : null; this.n = num(d.n) ? d.n : this.lista.length + 1000; if (d.ruinas && typeof d.ruinas === 'object') for (const [k, v] of Object.entries(d.ruinas)) if (v === 1 || v === 2) this.ruinas[k] = v; for (const s of this.sim.mundo.setores.values()) for (const p of s.predios) if (this.ruinas[p.id]) this.#arruinar(p, this.ruinas[p.id]);
  }
}
