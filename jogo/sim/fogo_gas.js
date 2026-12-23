// Botijão, mangueira, boca aberta e o cômodo que enche até alguém riscar um fósforo.
// No botijão: kg, mang 0..1 (estado da mangueira), aberto (registro). No fogão: aceso, boca (aberta sem chama).
import { fixo, faixa, frase, barulho, numero, marca, existe } from './infra_base.js';
import { limitar } from '../core/contas.js';
import { t } from '../core/texto.js';
import { DX, DZ, PAREDE, TAM } from '../world/tabelas.js';

export class Gas {
  constructor(fogo) { this.fogo = fogo; this.sim = fogo.sim; this.b = this.sim.dados['balance/infra'].gas; this.bocas = new Map(); this.botijoes = new Map(); this.quente = new Map(); this.falta = 0; this.cheirou = {}; this.fab = new WeakMap(); }
  ligar() {
    const e = this.sim.eventos, por = (o) => { if (o.tipo === 'botijao') this.botijoes.set(o.id, o); if (o.boca) this.bocas.set(o.id, o); }; e.em('setor:entrou', ({ setor, minutosFora }) => { for (const id of setor.ids) { const o = this.sim.mundo.objetos.get(id); if (o) { por(o); if (o.tipo === 'botijao' && minutosFora > 5) this.#vazar(o, minutosFora); } } }); e.em('setor:saiu', ({ setor }) => { for (const l of [this.botijoes, this.bocas, this.quente]) for (const [id, o] of l) { const q = o.obj || o; if (q.x >= setor.x0 && q.x < setor.x0 + TAM && q.z >= setor.z0 && q.z < setor.z0 + TAM) l.delete(id); } });
    e.em('objeto:novo', ({ obj }) => por(obj)); e.em('objeto:mudou', ({ obj, campos }) => { if ('boca' in campos) { if (obj.boca) this.bocas.set(obj.id, obj); else this.bocas.delete(obj.id); } }); e.em('objeto:saiu', ({ obj }) => { this.botijoes.delete(obj.id); this.bocas.delete(obj.id); this.quente.delete(obj.id); });
    e.em('tiro', (d) => { const de = d.de || this.sim.jogador, c = this.sim.mundo.comodo(de.x, de.z, de.k); if (c) this.faisca(c, 'tiro'); }); e.em('objeto:golpe', ({ obj, dano, tipo }) => { if (obj.tipo === 'botijao' && dano > 0) this.#furar(obj, dano, tipo); });
  }
  // ---- o botijão -------------------------------------------------------------------------------------------------
  /** Como o botijão estava antes de alguém mexer: sai da sorte dele, sorteada uma vez só. */
  #fabrica(o) { let f = this.fab.get(o); if (!f) this.fab.set(o, (f = { kg: faixa(fixo(this.sim, 'gas', o.id) ** 1.6, this.b.ini_kg), mang: 0.15 + fixo(this.sim, 'mang', o.id) * 0.85, aberto: fixo(this.sim, 'registro', o.id) < 0.45 })); return f; }
  kg(o) { return o.kg === undefined ? this.#fabrica(o).kg : numero(o.kg, 0, 0, this.b.cheio_kg); }
  mangueira(o) { return o.mang === undefined ? this.#fabrica(o).mang : numero(o.mang, 0, 0, 1); }
  aberto(o) { return o.aberto !== undefined ? !!o.aberto : this.#fabrica(o).aberto; }
  /** Botijão que alimenta aquele fogão: o mais perto, do mesmo lado do chão. */
  botijaoDe(fogao) { let melhor = null, d0 = this.b.alcance_m ** 2; for (const o of this.botijoes.values()) { if (o.k !== fogao.k || o.quebrada) continue; const d = (o.x - fogao.x) ** 2 + (o.z - fogao.z) ** 2; if (d <= d0) { d0 = d; melhor = o; } } return melhor; }
  temGas(fogao) { const b = this.botijaoDe(fogao); return !!b && this.aberto(b) && this.kg(b) > 0.01; }
  impede(fogao) { const b = this.botijaoDe(fogao); return !b ? t('infra.motivo.sem_botijao') : !this.aberto(b) ? t('infra.motivo.registro_fechado') : this.kg(b) <= 0.01 ? t('infra.motivo.gas_acabou') : null; }
  gastar(fogao, min) { const b = this.botijaoDe(fogao); if (!b) { this.sim.mundo.mudar(fogao, { aceso: false }); return false; } const kg = this.kg(b) - (this.b.usa_kg_h * min) / 60; this.sim.mundo.mudar(b, { kg: Math.max(0, kg) }); if (kg <= 0) { this.sim.mundo.mudar(fogao, { aceso: false }); return false; } return true; }
  /** O vento apagou a boca e o gás segue saindo. */
  soprou(fogao) { this.sim.mundo.mudar(fogao, { aceso: false, boca: true }); const j = this.sim.jogador; if (Math.hypot(fogao.x - j.x, fogao.z - j.z) < 5 && !j.dormindo) frase(this.sim, 'infra.gas.vento_apagou', null, 'medo'); }
  /** Quilos por minuto que escapam da mangueira. */
  escapa(o) { if (!this.aberto(o) || this.kg(o) <= 0) return 0; if (o.furado) return this.b.vaza_kg_min * 2; const m = this.mangueira(o); return m >= this.b.mangueira_ruim ? 0 : this.b.vaza_kg_min * (1 - m / this.b.mangueira_ruim) * (o.aberto === undefined ? this.b.vaza_de_fabrica : 1); }
  /** Onde o gás vai parar: no cômodo do botijão ou, com o botijão do lado de fora, no do fogão. */
  #sala(o) { return this.sim.mundo.comodo(o.x, o.z, o.k); }
  minuto() {
    const s = this.sim, ar = s.ambiente.ar; for (const o of this.botijoes.values()) { const q = this.escapa(o); if (q <= 0.0004) continue; s.mundo.mudar(o, { kg: Math.max(0, this.kg(o) - q), aberto: true }); const c = this.#sala(o); if (c) ar.soltar(c, 0, 0, q); }
    for (const o of [...this.bocas.values()]) { const b = this.botijaoDe(o); if (!b || !this.aberto(b) || this.kg(b) <= 0) continue; s.mundo.mudar(b, { kg: Math.max(0, this.kg(b) - this.b.boca_aberta_kg_min) }); const c = this.#sala(o); if (c) ar.soltar(c, 0, 0, this.b.boca_aberta_kg_min); }
    const j = s.jogador, c = j.vivo && s.mundo.comodo(j.x, j.z, j.k); if (!c) return; const g = ar.gas(c); if (g < this.b.cheiro) return; const m = s.tempo.minutos; if (g > this.b.cheiro * 5 || !j.dormindo) if (m - (this.cheirou[c.id] ?? -1e9) > (g > 0.7 ? 8 : 25)) { this.cheirou[c.id] = m; frase(s, g > 0.7 ? 'infra.gas.muito' : 'infra.gas.cheiro', null, 'medo'); if (j.dormindo) s.sono.perturbar(0.7, 'gas'); }
  }
  dia() { for (const o of this.botijoes.values()) if (typeof o.mang === 'number') this.sim.mundo.mudar(o, { mang: Math.max(0, o.mang - this.b.mangueira_dia) }); const m = this.sim.tempo.minutos; for (const id in this.cheirou) if (m - this.cheirou[id] > 1440) delete this.cheirou[id]; }
  /** Dias de mangueira ruim: o botijão esvaziou sozinho, sem ninguém. */
  #vazar(o, min) { const q = this.escapa(o); if (q > 0) this.sim.mundo.mudar(o, { kg: Math.max(0, this.kg(o) - q * min) }); }
  #furar(o, dano, tipo) { if (this.kg(o) <= 0 || tipo === 'fogo') return; /* o fogo em volta é contado em passo() */ if (tipo === 'explosao' && dano > 60) { this.quente.set(o.id, { obj: o, s: this.b.aquece_ate_explodir_s }); return; } if (this.fogo.sorte.chance(limitar(dano / 260, 0, 0.5))) { this.sim.mundo.mudar(o, { furado: true, aberto: true }); barulho(this.sim, 'agua', o, o, { alcance: 9 }); frase(this.sim, 'infra.gas.furou', null, 'medo'); } }
  // ---- faísca ----------------------------------------------------------------------------------------------------
  /** Interruptor, tiro, motor ou chama num cômodo com gás. Devolve true se foi pelos ares. */
  faisca(c, motivo) { if (!c || this.explodindo) return false; const g = this.sim.ambiente.ar.gas(c); if (g < this.b.explode * 0.8) return false; const p = motivo === 'chama' ? 1 : this.b[motivo] ?? 0.5; if (p < 1 && !this.fogo.sorte.chance(p)) return false; this.explodirSala(c, g); return true; }
  passo(dt) {
    const s = this.sim; if ((this.falta += dt) < 0.5) return; const d = this.falta; this.falta = 0; const { lista } = this.fogo; if (lista.length) for (const o of this.botijoes.values()) { let q = 0; for (const f of lista) if (f.k === o.k && Math.abs(f.x - o.x) <= 1 && Math.abs(f.z - o.z) <= 1) q = Math.max(q, f.forca); if (q > 0.3 && this.kg(o) > 0.15) { const h = this.quente.get(o.id); if (h) h.s -= d * q; else { this.quente.set(o.id, { obj: o, s: this.b.aquece_ate_explodir_s }); if (Math.hypot(o.x - s.jogador.x, o.z - s.jogador.z) < 14) frase(s, 'infra.gas.botijao_no_fogo', null, 'medo'); } } }
    for (const [id, h] of this.quente) { if (!existe(s, h.obj)) { this.quente.delete(id); continue; } if (!lista.some((f) => f.k === h.obj.k && Math.abs(f.x - h.obj.x) <= 1 && Math.abs(f.z - h.obj.z) <= 1)) { h.s += d * 0.3; if (h.s > this.b.aquece_ate_explodir_s * 1.2) this.quente.delete(id); continue; } if (h.s <= 0) { this.quente.delete(id); const kg = this.kg(h.obj), o = h.obj; s.mundo.tirar(o); this.explodir(o.x + 0.5, o.z + 0.5, o.k, limitar(0.4 + kg / this.b.cheio_kg * 0.6, 0.4, 1), 'botijao'); } }
    // Chama viva em cômodo com gás: não espera interruptor.
    const { salas } = s.ambiente.ar; if (salas.size) for (const q of salas.values()) { if (!(q.gas > 0) || s.ambiente.ar.gas(q.c) < this.b.explode * 0.8) continue; if (this.#temChama(q.c)) { this.faisca(q.c, 'chama'); break; } }
  }
  #temChama(c) { const m = this.sim.mundo; for (const o of this.fogo.chamas.acesos.values()) if (o.k === c.k && m.comodo(o.x, o.z, o.k) === c) return true; for (const f of this.fogo.lista) if (f.k === c.k && m.comodo(f.x, f.z, f.k) === c) return true; const j = this.sim.jogador; if (m.comodo(j.x, j.z, j.k) === c) for (const i of [j.maos.dir, j.maos.esq]) if (i?.aceso) return true; return false; }
  explodirSala(c, g) {
    const s = this.sim, p = s.ambiente.planta.de(c), n = p.celulas.length / 2, i = Math.floor(n / 2) * 2, forca = limitar(this.b.forca[0] + (this.b.forca[1] - this.b.forca[0]) * Math.min(1, g - 0.8) * (g > 5 ? 0.5 : 1), ...this.b.forca); s.ambiente.ar.limparGas(c); for (const v of p.vaos) if (v.viz) s.ambiente.ar.limparGas(v.viz); this.explodir(p.celulas[i] + 0.5, p.celulas[i + 1] + 0.5, c.k, forca, 'gas');
  }
  /** Explosão de verdade: vidro, porta, parede, móvel, gente e serenado. forca 0..1 */
  explodir(x, z, k, forca, motivo, de = null) {
    if (this.explodindo) return; this.explodindo = true; const s = this.sim, m = s.mundo, e = this.fogo.b.explosao, sorte = this.fogo.sorte, raio = faixa(forca, e.raio_m), y = (m.altura(x, z, k) || 0) + 1, r = Math.ceil(raio), perto = [];
    try {
      s.som.emitir({ tipo: 'explosao', x, z, k, fonte: de }); for (const o of m.objetosPerto(x, z, raio, undefined)) { if (Math.abs(o.k - k) > 1 || o.tipo === 'item_chao') continue; const c = m.centro(o), d = Math.hypot(c.x - x, c.z - z), u = (1 - d / (raio + 1)) * (o.k === k ? 1 : 0.35); if (u > 0) perto.push([o, u]); }
      for (const [o, u] of perto) { if (!existe(s, o)) continue; if (o.lado === undefined && !s.dados.moveis[o.tipo].solido && u > 0.5 && !marca(s, o, 'cadaver')) { m.tirar(o); continue; } s.construcao.danificar(o, e.dano_obj * forca * u, de, 'explosao'); }
      if (k < 1 || m.comodo(x, z, k)) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const cx = Math.floor(x) + a, cz = Math.floor(z) + b, d = Math.hypot(a, b); if (d > raio * 0.75 || !m.comodo(cx, cz, k)) continue; for (let l = 0; l < 4; l++) { const q = m.parede(cx, cz, k, l); if ((q === PAREDE.parede || q === PAREDE.tabuas || q === PAREDE.zinco || q === PAREDE.cobogo || q === PAREDE.vidro) && sorte.chance(e.parede * forca * (1 - d / raio) * (q === PAREDE.parede ? 0.5 : 1))) { m.mudarParede(cx, cz, k, l, 'quebrada'); const nx = cx + DX[l], nz = cz + DZ[l], kn = m.camadaPerto(nx, nz, m.altura(cx, cz, k)); if (kn === k && m.parede(nx, nz, k, (l + 2) % 4)) m.mudarParede(nx, nz, k, (l + 2) % 4, 'quebrada'); } } }
      for (let i = 0; i < e.focos * (0.4 + forca); i++) this.fogo.acender(x + sorte.entre(-raio, raio) * 0.7, z + sorte.entre(-raio, raio) * 0.7, k, 0.6, i < 2 ? 'explosao' : 'gas');
      for (const g of [s.jogador, ...s.npcs.lista]) { if (g.vivo === false) continue; const d = Math.hypot(g.x - x, g.z - z), h = Math.abs((g.y || 0) + 1 - y); if (d > raio * 1.3 || h > 3.2) continue; const livre = d < 1.5 || m.ve(x, z, y, g.x, g.z, (g.y || 0) + 1), u = (1 - d / (raio * 1.3)) * (livre ? 1 : 0.3) * forca; if (u < 0.04) continue; const f = (parte, tipo, q) => { if (g.vivo !== false) s.saude.ferir(g, { parte, tipo, gravidade: limitar(e.gravidade * u * q, 0.05, 1), sujo: 0.3, origem: 'explosao' }); }; f('tronco', 'queimadura', 1.2); f(sorte.um(['braco', 'perna', 'mao']), sorte.chance(u) ? 'fratura' : 'corte', 1); if (u > 0.4) f(sorte.um(['cabeca', 'torax']), 'contusao', 1); if (u > 0.75 && g.vivo !== false && sorte.chance((u - 0.7) * 2.4)) s.saude.matar(g, t('infra.morte.explosao')); if (g === s.jogador && g.vivo) { g.cairNoChao(1.2 + u * 3, 'explosao'); s.acoes.cancelar('explosao'); if (u > 0.5) this.fogo.gente.pegar(g, 5); } }
      s.eventos.emitir('explosao', { x, y, z, k, forca, de, motivo }); const j = s.jogador; if (j.vivo && motivo !== 'carga' && Math.hypot(j.x - x, j.z - z) < 90) frase(s, motivo === 'botijao' ? 'infra.explosao.botijao' : 'infra.explosao.gas', null, 'medo');
    } finally { this.explodindo = false; }
  }
  salvar() { return { quente: [...this.quente].map(([id, h]) => [id, h.s]), cheirou: this.cheirou, falta: this.falta }; }
  carregar(d) { this.quente.clear(); this.cheirou = {}; this.falta = numero(d?.falta, 0, 0, 2); for (const q of Array.isArray(d?.quente) ? d.quente : []) { const o = Array.isArray(q) && this.sim.mundo.objetos.get(q[0]); if (o && Number.isFinite(q[1])) this.quente.set(q[0], { obj: o, s: q[1] }); } for (const [id, m] of Object.entries(d?.cheirou || {})) if (Number.isFinite(m)) this.cheirou[id] = m; this.botijoes.clear(); this.bocas.clear(); for (const o of this.sim.mundo.objetos.values()) { if (o.tipo === 'botijao') this.botijoes.set(o.id, o); if (o.boca) this.bocas.set(o.id, o); } }
}
