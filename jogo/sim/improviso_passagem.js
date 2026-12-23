// Passar por onde não há porta, e não deixar passarem: lençóis amarrados na janela, pano por cima do caco do muro e o corpo encostado na porta.
// lista: [{ id, x, z, k (de cima), lado, bx, bz, bk (de baixo), alto, cond 0..1, panos: [tipo] }]. Serenado não sobe pano; quem desce deixa o caminho para trás.
import { t } from '../core/texto.js';
import { limitar } from '../core/contas.js';
import { DX, DZ, PAREDE, PAREDES } from '../world/tabelas.js';
import { NADA } from '../world/mundo.js';
import { existe, barulho, marca } from './base_util.js';
const casas = (n) => Math.round(n * 100) / 100, TOPO = new Set(['cacos_muro']);
export class Passagem {
  constructor(dono) { this.d = dono; this.sim = dono.sim; this.b = dono.b.tereza; this.s = dono.b.segura; this.p = dono.b.pano; this.zerar(); }
  zerar() { this.lista = []; this.n = 0; this.porta = null; }
  ligar() {
    const { sim, d } = this, C = sim.comandos;
    C.registrar('AmarrarTereza', { validar: (_, { lado }) => d.impede() || this.#motivoNo(lado), executar: (_, { lado }) => this.amarrar(lado) });
    C.registrar('DescerTereza', { validar: (_, { id }) => d.impede() || this.#perto(id, true), executar: (_, { id }) => this.andar(this.achar(id), true) });
    C.registrar('SubirTereza', { validar: (_, { id }) => d.impede() || this.#perto(id, false) || this.#forca(), executar: (_, { id }) => this.andar(this.achar(id), false) });
    C.registrar('RecolherTereza', { validar: (_, { id }) => d.impede() || this.#perto(id, true), executar: (_, { id }) => { const q = this.achar(id); sim.acoes.comecar({ nome: t('improviso.fazendo.recolher'), segundos: 3.5, pose: 'puxar', alvo: this.#boca(q), som: { tipo: 'enfaixar', cada: 1.2 }, aoFim: () => { if (!this.lista.includes(q)) return; this.#tirar(q); for (const p of q.panos) sim.itens.dar(sim.itens.criar(p, { cond: Math.max(0.1, q.cond * 0.8) })); d.diz('improviso.tereza.recolheu', 'corpo'); } }); } });
    C.registrar('SegurarPorta', { validar: (_, { obj }) => d.impede() || this.#motivoPorta(obj), executar: (_, { obj }) => this.encostar(obj) });
    C.registrar('SoltarPorta', { validar: () => (this.porta ? null : t('improviso.motivo.nao_segura')), executar: () => this.soltarPorta() });
    C.registrar('CobrirMuro', { validar: (_, { obj }) => d.impede() || (!d.alcanca(obj, 2.2) ? t('motivo.longe') : obj.pano_em_cima ? t('improviso.motivo.ja_forrado') : d.achar(this.p.serve) ? null : t('improviso.motivo.sem_pano')), executar: (_, { obj }) => { const i = d.achar(this.p.serve); sim.acoes.comecar({ nome: t('improviso.fazendo.cobrir'), segundos: this.p.s, pose: 'mexer', alvo: sim.mundo.centro(obj), som: { tipo: 'enfaixar', cada: 1.2 }, aoFim: () => { if (!existe(sim, obj) || !sim.itens.L.onde(i)) return; const um = (i.qtd ?? 1) > 1 ? sim.itens.separar(i, 1) : i; if (um === i) sim.itens.tirar(i); sim.mundo.mudar(obj, { pano_em_cima: um.tipo }); d.diz('improviso.muro.cobriu', 'corpo'); } }); } });
    C.registrar('TirarPano', { validar: (_, { obj }) => d.impede() || (!d.alcanca(obj, 2.2) ? t('motivo.longe') : obj.pano_em_cima ? null : t('base.motivo.nada')), executar: (_, { obj }) => { sim.acoes.comecar({ nome: t('improviso.fazendo.tirar_pano'), segundos: 1.6, pose: 'puxar', alvo: sim.mundo.centro(obj), aoFim: () => { if (!obj.pano_em_cima) return; const tipo = obj.pano_em_cima; sim.mundo.mudar(obj, { pano_em_cima: undefined }); sim.itens.dar(sim.itens.criar(tipo, { cond: 0.45 })); } }); } });
    sim.interacoes.registrar((_, a) => {
      if (a.tipo === 'celula' || a.tipo === 'jogador') { const l = []; for (const q of this.lista) { if (!this.#perto(q.id, false)) l.push({ texto: t('improviso.op.subir'), comando: 'SubirTereza', args: { id: q.id }, prioridade: 14 }); if (!this.#perto(q.id, true)) l.push({ texto: t('improviso.op.descer'), comando: 'DescerTereza', args: { id: q.id }, prioridade: 14 }, { texto: t('improviso.op.recolher'), comando: 'RecolherTereza', args: { id: q.id }, prioridade: 1 }); } const j = sim.jogador, x = Math.floor(j.x), z = Math.floor(j.z); if (a.tipo === 'celula') for (let lado = 0; lado < 4; lado++) if (a.x === x + DX[lado] && a.z === z + DZ[lado] && !this.#em(x, z, j.k, lado) && this.queda(lado)) l.push(this.#opcaoNo(lado)); return l; }
      if (a.tipo !== 'objeto') return null; const o = a.obj;
      if (marca(sim, o, 'janela')) { const lado = sim.portas.ladoDoJogador(o), j = sim.jogador, q = this.#em(Math.floor(j.x), Math.floor(j.z), j.k, lado); if (q) return [{ texto: t('improviso.op.descer'), comando: 'DescerTereza', args: { id: q.id }, prioridade: 14 }, { texto: t('improviso.op.recolher'), comando: 'RecolherTereza', args: { id: q.id }, prioridade: 1 }]; const c = sim.mundo.centro(o), de = this.lista.find((p) => p.bk === j.k && Math.hypot(p.bx + 0.5 - j.x, p.bz + 0.5 - j.z) < this.b.alcance_m && Math.hypot(p.bx + 0.5 - c.x, p.bz + 0.5 - c.z) < 1.5); const l = de ? [{ texto: t('improviso.op.subir'), comando: 'SubirTereza', args: { id: de.id }, prioridade: 14 }] : []; if (this.queda(lado)) l.push(this.#opcaoNo(lado)); return l; }
      if (marca(sim, o, 'porta')) { if (this.porta?.id === o.id) return [{ texto: t('improviso.op.soltar_porta'), comando: 'SoltarPorta', args: {}, prioridade: 25 }]; if (o.aberta || o.quebrada || !this.empurram(o).length) return null; return [{ texto: t('improviso.op.segurar'), comando: 'SegurarPorta', args: { obj: o }, prioridade: 18 }]; }
      if (TOPO.has(o.tipo) || o.farpado) return o.pano_em_cima ? [{ texto: t('improviso.op.tirar_pano'), comando: 'TirarPano', args: { obj: o }, prioridade: 2 }] : [{ texto: t('improviso.op.cobrir'), comando: 'CobrirMuro', args: { obj: o }, prioridade: 6 }]; return null;
    });
    sim.eventos.em('jogador:nasceu', () => this.soltarPorta(true));
  }

  // ---- lençol amarrado ---------------------------------------------------------------------------------------------
  achar(id) { return this.lista.find((q) => q.id === id) || null; }
  #em(x, z, k, lado) { return this.lista.find((q) => q.x === x && q.z === z && q.k === k && q.lado === lado) || null; }
  #boca(q) { return { x: q.x + 0.5 + DX[q.lado] * 0.5, z: q.z + 0.5 + DZ[q.lado] * 0.5 }; }
  /** O vazio daquele lado, se der para descer por pano: { bx, bz, bk, alto }. Janela fechada, grade e parede não deixam. */
  queda(lado) {
    const { mundo: m, jogador: j } = this.sim, x = Math.floor(j.x), z = Math.floor(j.z), h = m.altura(x, z, j.k), a = x + DX[lado], b = z + DZ[lado]; if (Number.isNaN(h) || !m.pronto(a, b)) return null; const p = m.parede(x, z, j.k, lado);
    if (p === PAREDE.janela) { const o = m.abertura(x, z, j.k, lado); if (!o || o.tabuas || o.grade || o.tipo === 'janela_grade' || o.tipo === 'basculante' || !(o.aberta || o.quebrada)) return null; } else if (p && !PAREDES[p].pula && !PAREDES[p].anda) return null;
    if (m.camadaPerto(a, b, h, 1.3) !== NADA) return null; const k = m.camadaAbaixo(a, b, h - 0.5); if (k === NADA || m.solido(a, b, k) === 2) return null; const alto = h - m.altura(a, b, k); return alto >= this.b.de_m && alto <= this.b.ate_m ? { bx: a, bz: b, bk: k, alto } : null;
  }
  precisa(alto) { return Math.max(1, Math.ceil(alto / this.b.por_pano_m)); }
  /** Os panos que a pessoa tem, do que rende menos para o que rende mais, até bastar. Devolve null se faltar. */
  panos(alto) { const { sim, b } = this, quer = this.precisa(alto), l = []; let n = 0; for (const tipo of ['lencol', 'cobertor', 'toalha', 'corda']) for (const i of sim.itens.todosDoJogador()) { if (i.tipo !== tipo) continue; for (let u = 0; u < Math.floor(i.qtd ?? 1) && n < quer - 1e-6; u++) { l.push(i); n += b.panos[tipo]; } } return n >= quer - 1e-6 ? l : null; }
  #motivoNo(lado) { const q = this.queda(lado); if (!q) return t('improviso.motivo.sem_vao'); return this.panos(q.alto) ? null : t('improviso.motivo.falta_pano', { n: this.precisa(q.alto) }); }
  #opcaoNo(lado) { const q = this.queda(lado); return { texto: t('improviso.op.amarrar', { n: this.precisa(q.alto) }), comando: 'AmarrarTereza', args: { lado }, prioridade: this.panos(q.alto) ? 9 : -4 }; }
  #perto(id, cima) { const q = this.achar(id), j = this.sim.jogador; if (!q) return t('base.motivo.nada'); const x = cima ? q.x : q.bx, z = cima ? q.z : q.bz; return j.k === (cima ? q.k : q.bk) && Math.hypot(x + 0.5 - j.x, z + 0.5 - j.z) < this.b.alcance_m ? null : t('motivo.longe'); }
  #forca() { const { sim, b } = this, j = sim.jogador, f = j.aparencia?.faltando || []; if (f.some((p) => p.startsWith('braco') || p.startsWith('mao'))) return t('improviso.motivo.sem_braco'); if ((j.cargaRel || 0) > b.carga_max) return t('improviso.motivo.pesado'); return (sim.corpo.c.folego ?? 1) < b.folego_sobe * 0.6 ? t('portas.motivo.sem_folego') : null; }
  amarrar(lado) {
    const { sim, b, d } = this, q = this.queda(lado), j = sim.jogador, l = this.panos(q.alto), x = Math.floor(j.x), z = Math.floor(j.z), k = j.k;
    sim.acoes.comecar({ nome: t('improviso.fazendo.amarrar'), segundos: b.no_s * l.length, pose: 'mexer', alvo: { x: x + 0.5 + DX[lado], z: z + 0.5 + DZ[lado] }, som: { tipo: 'enfaixar', cada: 1.3 }, aoFim: () => {
      const vale = this.panos(q.alto); if (!vale) return; const tipos = vale.map((i) => i.tipo); let soma = 0; for (const i of vale) { soma += i.cond ?? 1; sim.itens.gastar(i, 1); } this.lista.push({ id: `t${++this.n}`, x, z, k, lado, bx: q.bx, bz: q.bz, bk: q.bk, alto: casas(q.alto), cond: casas(limitar(soma / vale.length, 0.25, 1)), panos: tipos }); sim.habilidades.usar('escalada', 0.4, 0.4); d.diz('improviso.tereza.amarrou', 'corpo'); sim.eventos.emitir('lencol:mudou', {});
    } });
  }
  risco(q) { const { sim, b } = this, j = sim.jogador, chuva = sim.clima.agora(j.x, j.z).chuva || 0, S = j.saude?.f || [], braco = S.some((f) => /^(braco|mao)/.test(f.parte) && f.est !== 'cicatriz' && (f.agora ?? f.grav) > 0.25); return limitar(b.queda + limitar(j.cargaRel || 0, 0, 1.5) * b.queda_carga + chuva * b.queda_chuva + (braco ? b.queda_braco : 0) + (1 - q.cond) * 0.12 - sim.habilidades.nivel('escalada') * b.queda_nivel, 0.005, 0.75); }
  andar(q, desce) {
    const { sim, b, d } = this, j = sim.jogador, m = sim.mundo, cai = d.sorte.chance(this.risco(q)), dur = q.alto * (desce ? b.desce_s_m : b.sobe_s_m); if (desce) j.por(q.x + 0.5, q.z + 0.5, q.k); else j.por(q.bx + 0.5, q.bz + 0.5, q.bk);
    const [x, z, k] = desce ? [q.bx, q.bz, q.bk] : [q.x, q.z, q.k], y = m.alturaSuave(x + 0.5, z + 0.5, k); q.cond = casas(Math.max(0, q.cond - b.gasta)); sim.corpo.gastar(desce ? b.folego_desce : b.folego_sobe, desce ? 2 : 8); sim.habilidades.usar('escalada', desce ? 0.6 : 1, 0.6); barulho(sim, 'enfaixar', j.x, j.z, j.k, j, { alcance: 4 });
    if (cai) { const parte = d.sorte.entre(0.35, 0.8), alto = q.alto * parte; j.pulo = { x0: j.x, z0: j.z, y0: desce ? j.y : j.y + alto, x: q.bx + 0.5, z: q.bz + 0.5, k: q.bk, y: m.alturaSuave(q.bx + 0.5, q.bz + 0.5, q.bk), t: 0, dur: 0.5 + alto * 0.12, janela: null, queda: alto }; d.diz('improviso.tereza.caiu', 'medo'); j.noChao = 0; }
    else j.pulo = { x0: j.x, z0: j.z, y0: j.y, x: x + 0.5, z: z + 0.5, k, y, t: 0, dur, janela: null, queda: 0 }; j.fazer(cai ? 'cair' : 'puxar', j.pulo.dur); j.olharPara(q.x + 0.5, q.z + 0.5); this.desceu = { q, desce, cai };
  }
  #tirar(q) { const i = this.lista.indexOf(q); if (i >= 0) this.lista.splice(i, 1); this.sim.eventos.emitir('lencol:mudou', {}); }

  // ---- o corpo contra a porta --------------------------------------------------------------------------------------
  /** Quem está batendo ou empurrando esta porta agora. */
  empurram(o) { const c = this.sim.mundo.centro(o), seg = this.sim.segundos; return this.sim.serenados.perto(c.x, c.z, 1.9, o.k).filter((s) => s.vivo && seg - (s.bateuEm ?? -99) < 4); }
  #motivoPorta(o) { const { sim, s } = this; if (!existe(sim, o) || !marca(sim, o, 'porta')) return t('base.motivo.nao_e_porta'); const c = sim.mundo.centro(o), j = sim.jogador; if (o.k !== j.k || Math.hypot(c.x - j.x, c.z - j.z) > s.alcance_m + 0.6) return t('motivo.longe'); if (o.quebrada) return t('motivo.quebrada'); if (o.aberta) return t('motivo.feche_antes'); return (sim.corpo.c.folego ?? 1) < s.comeca ? t('portas.motivo.sem_folego') : null; }
  encostar(o) {
    const { sim } = this, j = sim.jogador, c = sim.mundo.centro(o); this.porta = { id: o.id, x: j.x, z: j.z, golpes: 0 }; j.vel = 0; j.olharPara(c.x, c.z); this.d.diz(o.tipo === 'portao_ferro' ? 'improviso.porta.grade' : 'improviso.porta.encostou', 'corpo'); barulho(sim, 'golpe', j.x, j.z, j.k, j, { alcance: 6 });
  }
  soltarPorta(calado) { if (!this.porta) return; this.porta = null; const j = this.sim.jogador; if (j.pose.acao === 'empurrar_movel') j.pose = { acao: 'parado', t: 0, dur: 0 }; if (!calado) this.d.diz('improviso.porta.soltou', 'corpo'); }
  /** Uma pancada chegou. Devolve quanto dela passa para a porta. Sem fôlego, a porta vence. */
  segura(o) {
    if (!this.porta || this.porta.id !== o.id) return 1; const { sim, s } = this, j = sim.jogador, n = this.empurram(o).length || 1, forca = limitar(sim.corpo.fatores().forca || 1, 0.4, 1.4); this.porta.golpes++; sim.corpo.gastar((s.folego_golpe + s.folego_peso * Math.min(5, n - 1)) / forca, 1.2); sim.mente.abalar({ panico: s.panico, motivo: t('improviso.causa.porta') });
    if (this.porta.golpes % 4 === 2) this.d.diz(sim.corpo.c.folego < 0.3 ? 'improviso.porta.cansa' : 'improviso.porta.aguenta', 'medo'); if (sim.corpo.c.folego > s.minimo) return s.dano;
    this.porta = null; if (!o.trancada && !o.tabuas && !o.chapa) sim.mundo.mudar(o, { aberta: true }); barulho(sim, 'batida_porta', j.x, j.z, j.k, j); j.cairNoChao(s.tombo_s, 'ombro'); this.d.diz('improviso.porta.venceram', 'medo'); return 1.4;
  }
  passo(dt) {
    const { sim, d } = this, j = sim.jogador; if (this.porta) { const o = sim.mundo.objetos.get(this.porta.id); if (!o || o.quebrada || o.aberta || !j.vivo || j.veiculo || j.agarrado || j.noChao > 0 || j.dormindo) this.soltarPorta(true); else if (Math.hypot(j.querer.x, j.querer.z) > 0.05 || sim.acoes.atual || Math.hypot(j.x - this.porta.x, j.z - this.porta.z) > 0.5) this.soltarPorta(); else { if (j.pose.acao !== 'empurrar_movel') j.pose = { acao: 'empurrar_movel', t: 0, dur: 0 }; sim.corpo.gastar(this.s.folego_s * dt, 0); } }
    const v = this.desceu; if (v && !j.pulo) { this.desceu = null; if (v.cai) { j.cairNoChao(1.6, 'queda'); barulho(sim, 'corpo_cai', j.x, j.z, j.k, j); } else if (v.desce) d.diz('improviso.tereza.desceu', 'corpo'); if (v.q.cond <= 0.02 && this.lista.includes(v.q)) { this.#tirar(v.q); sim.itens.largar(sim.itens.criar('retalho', { qtd: v.q.panos.length }), v.q.bx + 0.5, v.q.bz + 0.5, v.q.bk); d.diz('improviso.tereza.rasgou', 'medo'); } }
  }
  /** Pano por cima do caco: passa sem cortar, eles também. Às vezes rasga. Quem pergunta é base_armadilha.js. */
  forrado(o, s) { if (!o.pano_em_cima) return false; if (this.d.sorte.chance(this.p.rasga)) { this.sim.mundo.mudar(o, { pano_em_cima: undefined }); if (s === this.sim.jogador) this.d.diz('improviso.muro.rasgou', 'corpo'); } else if (s === this.sim.jogador) this.d.diz('improviso.muro.passou', 'corpo'); return true; }
  salvar() { return this.lista.length ? { n: this.n, lista: this.lista } : undefined; }
  carregar(d) { this.zerar(); if (!d) return; this.n = Number.isFinite(d.n) ? d.n : 0; for (const q of Array.isArray(d.lista) ? d.lista.slice(0, 200) : []) if (q && typeof q.id === 'string' && ['x', 'z', 'k', 'lado', 'bx', 'bz', 'bk', 'alto', 'cond'].every((c) => Number.isFinite(q[c])) && q.lado >= 0 && q.lado < 4) this.lista.push({ ...q, panos: (Array.isArray(q.panos) ? q.panos : []).filter((p) => this.sim.dados.itens[p]).slice(0, 12) }); }
}
