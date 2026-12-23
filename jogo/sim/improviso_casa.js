// A casa que o jogador deixou: aberta, só encostada ou trancada. Ele vai embora, o tempo passa, e o que acontece lá depende de como ficou a porta.
// Porta aberta chama: alguém entra para pegar, alguém entra para se proteger, ou um deles entra e fica dormindo no escuro. Porta trancada quase sempre segura.
// Nada aparece na frente do jogador: a casa muda antes de ele chegar, e o que conta é o sinal (porta de outro jeito, pegada, arrasto). Cada saída vale uma mudança só, decidida pela semente: reabrir o mundo não troca o resultado.
// Não vale para a casa em que ele mora (essa tem as regras da base) nem para prédio com gente morando.
import { t, frases } from '../core/texto.js';
import { mistura, Sorteio } from '../core/sementes.js';
const COMO = new Set(['aberta', 'fechada', 'trancada']), SINAIS = new Set(['abriram', 'fecharam', 'arrombaram', 'pegadas', 'rastro', 'intacta']);

export class Casa {
  constructor(d) { this.d = d; this.sim = d.sim; this.zerar(); }
  /** casas: id do prédio → { em, como, x, z, sinal?, porta?, fx, fz, fk (o lado de fora dela) }. abrigados: quem entrou porque estava aberta → 1. */
  zerar() { this.casas = new Map(); this.abrigados = {}; this.ultimo = null; this.rel = 0; }
  get b() { return this.d.b.casa; }
  get palco() { return this.sim.acontecimentos.palco; }
  get agora() { return Math.floor(this.sim.tempo.minutos); }
  ligar() {
    this.sim.eventos.em('jogador:nasceu', () => this.zerar());
    this.sim.eventos.em('dialogo', ({ ser, no }) => { if (no !== 'inicio' || !this.abrigados[ser?.id]) return; delete this.abrigados[ser.id]; const l = frases('improviso.casa.abrigo'); this.sim.npcs.conversar.diz(this.d.sorte.um(l)); });
  }
  predioPor(id, x, z) { for (const s of this.sim.mundo.setores.values()) if (x >= s.x0 - 1 && z >= s.z0 - 1) for (const p of s.predios) if (p.id === id) return p; return null; }
  dist(p) { const j = this.sim.jogador; return Math.hypot(Math.max(p.x0 - j.x, 0, j.x - p.x1), Math.max(p.z0 - j.z, 0, j.z - p.z1)); }
  minha(p) { const b = this.sim.npcs.base; return p.estado === 'habitada' || !!p.grupo || p.id === this.sim.acontecimentos.casaId() || (!!b && b.x >= p.x0 && b.x < p.x1 && b.z >= p.z0 && b.z < p.z1); }
  /** Como a porta ficou: basta uma aberta para a casa estar aberta. */
  comoEsta(p) { const l = this.palco.entradas(p); if (!l.length) return null; const firme = (o) => o.trancada || o.tabuas > 0 || o.chapa || o.ferrolho; return l.some(({ obj: o }) => (o.aberta || o.quebrada) && !(o.tabuas > 0)) ? 'aberta' : l.every(({ obj: o }) => firme(o)) ? 'trancada' : 'fechada'; }

  passo(dt) {
    if ((this.rel -= dt) > 0) return; this.rel = 1; const { sim, b } = this, j = sim.jogador; if (!j.vivo || j.dormindo) return; const p = sim.mundo.predio(j.x, j.z, j.k);
    if (p) { this.ultimo = this.minha(p) ? null : { id: p.id, x: p.x0, z: p.z0 }; const c = this.casas.get(p.id); if (c?.sinal) this.casas.delete(p.id); return; }
    if (this.ultimo) { const q = this.predioPor(this.ultimo.id, this.ultimo.x, this.ultimo.z); if (!q) this.ultimo = null; else if (this.dist(q) > b.longe_m) { this.ultimo = null; this.deixar(q); } }
    for (const [id, c] of this.casas) {
      const d = Math.hypot(c.x - j.x, c.z - j.z); if (d > b.perto_m + 20) continue; const q = this.predioPor(id, c.x, c.z); if (!q || !sim.mundo.pronto(q.x0, q.z0)) continue; if (c.sinal) { this.reparar(id, c, q); continue; }
      if (this.agora - c.em < b.horas * 60) { if (this.dist(q) < 4) this.casas.delete(id); continue; } if (this.dist(q) < b.perto_m) this.mudar(id, c, q);
    }
  }
  deixar(p) { const como = this.comoEsta(p); if (!como) return; this.casas.delete(p.id); if (this.casas.size >= this.b.max) this.casas.delete(this.casas.keys().next().value); this.casas.set(p.id, { em: this.agora, como, x: p.x0, z: p.z0 }); }

  // ---- o que aconteceu enquanto isso ------------------------------------------------------------------------------
  mudar(id, c, p) {
    const { b, palco } = this, s = new Sorteio(mistura(this.sim.semente, 'deixou', id, c.em)), dias = (this.agora - c.em) / 1440, e = palco.entradas(p); if (!e.length) { this.casas.delete(id); return; } const porta = c.como === 'aberta' ? e.find(({ obj: o }) => o.aberta || o.quebrada) || e[0] : s.um(e);
    c.porta = porta.obj.id; c.fx = porta.fora.x; c.fz = porta.fora.z; c.fk = porta.fora.k; if (!s.chance(1 - Math.exp(-b.taxa[c.como] * dias))) { c.sinal = 'intacta'; return; } if (e.some(({ fora: q }) => !palco.escondido(q.x + 0.5, q.z + 0.5, q.k, 8))) { if (this.dist(p) < 12) c.sinal = 'intacta'; return; }
    c.sinal = this[`_${s.porPeso(b.peso[c.como])}`](c, p, porta, s) || this._passou(c, p, porta, s);
  }
  /** A hora em que entraram, entre a saída e a volta do jogador. Fica na pegada: quem sabe ler rastro descobre. */
  #quando(c, s) { return Math.floor(c.em + (this.agora - c.em) * s.entre(0.25, 0.95)); }
  /** Rastro que vem da rua e passa pela porta, comprido o bastante para se ver de fora. */
  #trilha(tipo, fora, dentro, quando) { const dx = fora.x - dentro.x, dz = fora.z - dentro.z; this.palco[tipo](fora.x + dx * 5, fora.z + dz * 5, dentro.x - dx * 2, dentro.z - dz * 2, fora.k, quando); }
  #porta(o, aberta) { if (o.quebrada) return; this.sim.mundo.mudar(o, aberta ? { aberta: true, trancada: false } : { aberta: false }); }
  /** Gente passou, levou o que serve e seguiu. Às vezes deixa um recado de quem tem vergonha. */
  _passou(c, p, { obj: o, fora, dentro }, s) {
    const { sim, palco, b } = this, S = sim.dados.moveis; let foi = 0; for (const q of s.embaralhar(palco.objetosDo(p, (r) => S[r.tipo].recipiente && !r.guardado && r.tipo !== 'corpo')).slice(0, b.moveis)) foi += sim.saque.levar(q).length; this.#trilha('pegadas', fora, dentro, this.#quando(c, s));
    if (foi && s.chance(b.bilhete)) palco.bilhete('improviso.casa.bilhete', dentro.x, dentro.z, dentro.k, { n: s.inteiro(0, 20) }); if (c.como === 'trancada') { if (!o.quebrada) sim.mundo.mudar(o, { quebrada: true, trancada: false, aberta: true }); return 'arrombaram'; } if (c.como === 'fechada') { this.#porta(o, true); return 'abriram'; } return 'pegadas';
  }
  #longeDaPorta(p, dentro) { const l = this.palco.comodos(p, (q) => q.k === dentro.k).sort((a, d) => Math.hypot(d.x0 - dentro.x, d.z0 - dentro.z) - Math.hypot(a.x0 - dentro.x, a.z0 - dentro.z)); for (const q of l) { const v = this.palco.noComodo(q); if (v) return v; } return null; }
  /** Alguém viu a porta aberta e entrou para não morrer na rua. Fechou por dentro. */
  _abrigo(c, p, { obj: o, fora, dentro }, s) {
    const v = this.#longeDaPorta(p, dentro), n = v && this.palco.gente({ x: v.x + 0.5, z: v.z + 0.5, k: v.k, min: 8, espera: this.b.espera_h * 60, conf: 0.3, ferido: s.chance(this.b.ferido) ? 0.4 : undefined }); if (!n) return null; this.abrigados[n.id] = 1; this.#trilha('pegadas', fora, dentro, this.#quando(c, s)); const era = !!o.aberta; this.#porta(o, false); return era ? 'fecharam' : 'pegadas';
  }
  /** Um deles entrou atrás de escuro e umidade. Está quieto. */
  _dentro(c, p, { obj: o, fora, dentro }, s) {
    if (this.sim.opcoes.populacao === 0) return null; const n = s.chance(this.b.dois) ? 2 : 1; let k = 0; for (let i = 0; i < n; i++) { const v = this.#longeDaPorta(p, dentro); if (v && this.palco.escondido(v.x + 0.5, v.z + 0.5, v.k, 6) && this.sim.serenados.criar({ x: v.x + 0.5, z: v.z + 0.5, k: v.k, estado: 'dormente', umid: 0.6, tipo: 'comum' })) k++; } if (!k) return null; const fechada = !o.aberta && !o.quebrada; this.#porta(o, true); this.#trilha('arrasto', fora, dentro); return fechada ? 'abriram' : 'rastro';
  }

  // ---- o que o jogador nota ---------------------------------------------------------------------------------------
  reparar(id, c, p) {
    const { sim, b, palco } = this, o = sim.mundo.objetos.get(c.porta); if (!o) { this.casas.delete(id); return; } if (palco.dist(c.fx + 0.5, c.fz + 0.5) > b.repara_m || (sim.jogador.k === c.fk && palco.dist(c.fx + 0.5, c.fz + 0.5) > 1.5 && !palco.aVista(c.fx + 0.5, c.fz + 0.5, c.fk))) return; this.casas.delete(id); this.ultimo = { id: p.id, x: p.x0, z: p.z0 };
    if (c.sinal === 'intacta') { if (c.como !== 'aberta' && this.d.sorte.chance(b.diz_intacta)) this.d.diz('improviso.casa.intacta', 'mundo'); return; } this.d.diz(`improviso.casa.${c.sinal}`, 'medo'); sim.mente.abalar({ panico: b.panico, motivo: t('improviso.casa.motivo') }); sim.cronica.registrar(t('improviso.casa.cronica'), 0.2, { tipo: 'lugar' });
  }

  // ---- salvar -----------------------------------------------------------------------------------------------------
  salvar() { return { casas: [...this.casas], abrigados: this.abrigados, ultimo: this.ultimo }; }
  carregar(d) {
    this.zerar(); if (!d || typeof d !== 'object') return; const n = Number.isFinite; for (const q of (Array.isArray(d.casas) ? d.casas : []).slice(0, this.b.max)) { const [id, c] = Array.isArray(q) ? q : []; if (id === undefined || id === null || typeof id === 'object' || !c || !n(c.em) || !n(c.x) || !n(c.z) || !COMO.has(c.como)) continue; const sinal = SINAIS.has(c.sinal) && c.porta !== undefined && n(c.fx) && n(c.fz) && n(c.fk) ? c.sinal : undefined; this.casas.set(id, { em: c.em, como: c.como, x: c.x, z: c.z, ...(sinal ? { sinal, porta: c.porta, fx: c.fx, fz: c.fz, fk: c.fk } : {}) }); }
    if (d.abrigados && typeof d.abrigados === 'object') for (const k of Object.keys(d.abrigados).slice(0, 60)) this.abrigados[k] = 1; const u = d.ultimo; if (u && n(u.x) && n(u.z) && u.id !== undefined && typeof u.id !== 'object') this.ultimo = { id: u.id, x: u.x, z: u.z };
  }
}
