// Onde a gente vive: acha a casa de cada grupo no mapa carregado, as camas, a roda, a porta, o posto de trabalho e um pedaço de chão livre.
import { DX, DZ, PISOS, OPOSTO } from '../world/tabelas.js';
import { NADA } from '../world/mundo.js';

const AR_LIVRE = new Set(['terra_vermelha', 'terra', 'grama_seca', 'grama', 'calcada', 'cimento', 'brita', 'areia', 'laje', 'pedra', 'mato_alto', 'paralelepipedo', 'pedra_portuguesa', 'tabua', 'tabua_ponte']);
const ALAGADO = new Set(['agua_rasa', 'agua_funda', 'nada']);

export class Lugares {
  constructor(npcs) { this.n = npcs; this.sim = npcs.sim; this.casas = new Map(); this.achados = new Map(); }
  get m() { return this.sim.mundo; }
  get B() { return this.sim.dados['balance/sociedade']; }
  marca(o, m) { return !!this.sim.dados.moveis[o.tipo]?.marcas?.includes(m); }
  pisavel(x, z, k) { return !Number.isNaN(this.m.altura(x, z, k)) && this.m.solido(Math.floor(x), Math.floor(z), k) === 0 && PISOS[this.m.piso(x, z, k)] !== 'agua_funda'; }
  ocupado(x, z, k, menos) { for (const s of this.n.lista) if (s !== menos && s.vivo && s.k === k && Math.abs(s.x - x) < 0.55 && Math.abs(s.z - z) < 0.55) return true; const j = this.sim.jogador; return j.k === k && Math.abs(j.x - x) < 0.5 && Math.abs(j.z - z) < 0.5; }
  /** Célula livre mais perto, andando (não atravessa parede). filtro(x, z, k) opcional. */
  livrePerto(x, z, k, maximo = 120, filtro = null, menos = null) {
    x = Math.floor(x); z = Math.floor(z); if (Number.isNaN(this.m.altura(x, z, k))) { const q = this.m.pronto(x, z) ? this.m.camadaAbaixo(x, z, 1e6) : NADA; if (q === NADA) return null; k = q; }
    const vistos = new Set([`${x},${z},${k}`]), fila = [[x, z, k]]; for (let i = 0; i < fila.length && i < maximo; i++) { const [a, b, q] = fila[i]; if (this.pisavel(a, b, q) && !ALAGADO.has(PISOS[this.m.piso(a, b, q)]) && !this.ocupado(a + 0.5, b + 0.5, q, menos) && (!filtro || filtro(a, b, q))) return { x: a + 0.5, z: b + 0.5, k: q }; for (let l = 0; l < 4; l++) { const kn = this.m.passo(a, b, q, l, 'gente'); if (kn === NADA) continue; const c = `${a + DX[l]},${b + DZ[l]},${kn}`; if (!vistos.has(c)) { vistos.add(c); fila.push([a + DX[l], b + DZ[l], kn]); } } } return null;
  }
  /** Célula de pé ao lado de um móvel, de onde se alcança ele. */
  acesso(o, menos = null) {
    const m = this.m; if (o.lado !== undefined) return this.livrePerto(o.x, o.z, o.k, 9, null, menos); const [w, d] = m.tamanho(o); if (!this.sim.dados.moveis[o.tipo].solido && this.pisavel(o.x, o.z, o.k)) return { x: o.x + 0.5, z: o.z + 0.5, k: o.k }; let reserva = null; const frente = o.r % 4;
    for (const l of [frente === 0 ? 2 : frente === 1 ? 1 : frente === 2 ? 0 : 3, 0, 1, 2, 3]) for (let n = 0; n < (l % 2 ? d : w); n++) { const x = l === 1 ? o.x + w : l === 3 ? o.x - 1 : o.x + n, z = l === 0 ? o.z - 1 : l === 2 ? o.z + d : o.z + n; const k = m.camadaPerto(x, z, m.altura(o.x, o.z, o.k)); if (k === NADA || !this.pisavel(x, z, k)) continue; const lp = OPOSTO[l]; if (m.parede(x, z, k, lp) || m.parede(x + DX[lp], z + DZ[lp], o.k, l)) continue; const p = { x: x + 0.5, z: z + 0.5, k }; if (!this.ocupado(p.x, p.z, k, menos)) return p; reserva ??= p; } return reserva;
  }
  /** Objetos com a marca, a até raio metros, do mais perto para o mais longe. */
  comMarca(x, z, raio, marca, k) { const l = this.m.objetosPerto(x, z, raio, k).filter((o) => this.marca(o, marca) && !o.quebrada); return l.sort((a, b) => (a.x - x) ** 2 + (a.z - z) ** 2 - (b.x - x) ** 2 - (b.z - z) ** 2); }
  *predios() { for (const s of this.m.setores.values()) for (const p of s.predios) yield p; }
  comodosDe(p) { const s = this.m.setores.get(p.setor); return s ? s.comodos.filter((c) => c && c.predio === p.i) : []; }
  achaPredio(id) { const g = this.achados.get(id); if (g && this.m.setores.get(g.setor)?.predios.includes(g)) return g; for (const p of this.predios()) if (p.id === id) { this.achados.set(id, p); return p; } this.achados.delete(id); return null; }
  /** Melhor prédio de uma lista de tipos (o primeiro vale mais), perto do ponto. aceita: qualquer casa serve se não houver o certo. */
  predioPara(tipos, x, z, raio, { qualquer = true } = {}) {
    let melhor = null, nota = Infinity; for (const p of this.predios()) { const dx = Math.max(p.x0 - x, 0, x - p.x1), dz = Math.max(p.z0 - z, 0, z - p.z1), d = Math.hypot(dx, dz); if (d > raio || (p.pisos ?? 1) < 1) continue; const i = tipos.indexOf(p.tipo); if (i < 0 && !qualquer) continue; const n = d + (i < 0 ? raio * 2 : i * raio * 0.12) + (p.estado === 'queimada' ? raio : 0); if (n < nota && this.comodosDe(p).some((c) => c.k === 0)) { nota = n; melhor = p; } } return melhor;
  }
  celulasDoComodo(c) { const l = []; for (let z = c.z0; z < c.z1; z++) for (let x = c.x0; x < c.x1; x++) if (this.m.comodo(x, z, c.k) === c && this.pisavel(x, z, c.k)) l.push({ x: x + 0.5, z: z + 0.5, k: c.k }); return l; }
  /** Um lugar de pé dentro do prédio, de preferência num tipo de cômodo. */
  dentroDe(p, tipos, r) { const cs = this.comodosDe(p).filter((c) => c.tipo !== 'escada' && c.k >= 0); if (!cs.length) return null; const bons = cs.filter((c) => tipos?.includes(c.tipo)); for (const c of r.embaralhar(bons.length ? bons : cs)) { const l = this.celulasDoComodo(c).filter((a) => !this.ocupado(a.x, a.z, a.k)); if (l.length) return r.um(l); } return null; }

  /** Tudo o que interessa na casa de um grupo (ou de quem mora só). Refaz quando o mapa muda, no máximo a cada 20 s. */
  casa(dono, { predio, x, z, tipos, gente = 1 }) {
    let c = this.casas.get(dono); const agora = this.sim.segundos; if (c && (c.versao === this.m.versao || agora - c.quando < 45) && agora - c.quando < 240 && c.predio.id === predio.id) return c; const p = predio;
    c = { dono, versao: this.m.versao, quando: agora, predio: p, predios: [p], camas: [], assentos: [], fogoes: [], fogos: [], mesas: [], caixas: [], portas: [], violao: null, porta: null, roda: null };
    if (gente > 4) { const perto = []; for (const q of this.predios()) { if (q === p || !this.#casa(q)) continue; const d = Math.hypot((q.x0 + q.x1 - p.x0 - p.x1) / 2, (q.z0 + q.z1 - p.z0 - p.z1) / 2); if (d < this.B.casa.vizinhos_raio) perto.push([d, q]); } perto.sort((a, b) => a[0] - b[0]); for (const [, q] of perto.slice(0, this.B.casa.vizinhos)) c.predios.push(q); }
    for (const q of c.predios) { const s = this.m.setores.get(q.setor); if (!s) continue; for (const id of s.ids) { const o = this.m.objetos.get(id); if (!o || o.x < q.x0 - 3 || o.x >= q.x1 + 3 || o.z < q.z0 - 3 || o.z >= q.z1 + 3) continue; const M = this.sim.dados.moveis[o.tipo].marcas; if (this.sim.dados.moveis[o.tipo].recipiente && q === p) c.caixas.push(o); if (!M) continue; if (M.includes('dormir') && o.tipo !== 'banco_praca') c.camas.push(o); if (M.includes('sentar')) c.assentos.push(o); if (M.includes('cozinhar')) c.fogoes.push(o); if (M.includes('fogo')) c.fogos.push(o); if (M.includes('mesa')) c.mesas.push(o); if (M.includes('porta') && q === p) c.portas.push(o); } }
    c.porta = this.#portaDaRua(c); c.roda = this.#roda(c); this.casas.set(dono, c); return c;
  }
  #casa(q) { return /casa|barraco|sobrado|mansao|bloco|predio|palafita/.test(q.tipo); }
  /** A porta que dá para fora, com o lado de dentro e o de fora. */
  #portaDaRua(c) { for (const o of c.portas) { const a = { x: o.x, z: o.z, k: o.k }, h = this.m.altura(o.x, o.z, o.k), bx = o.x + DX[o.lado], bz = o.z + DZ[o.lado], bk = this.m.camadaPerto(bx, bz, h); if (bk === NADA) continue; const da = !!this.m.comodo(a.x, a.z, a.k), db = !!this.m.comodo(bx, bz, bk); if (da === db) continue; const dentro = da ? a : { x: bx, z: bz, k: bk }, fora = da ? { x: bx, z: bz, k: bk } : a; const g = (q) => ({ x: q.x + 0.5, z: q.z + 0.5, k: q.k }); return { obj: o, dentro: g(dentro), fora: g(fora) }; } return null; }
  /** A laje da casa, se houver: { cels, varal, rua }. É lá que se estende roupa e se vê quem vem. Sem varal lá em cima, alguém estica um. */
  laje(c) {
    if (c.laje !== undefined) return c.laje; const m = this.m; let melhor = []; for (const p of c.predios) { const cs = []; for (let z = Math.floor(p.z0); z < p.z1; z++) for (let x = Math.floor(p.x0); x < p.x1; x++) { if (!m.pronto(x, z)) continue; const k = m.camadaAbaixo(x, z, 1e6); if (k === NADA || k < 1 || PISOS[m.piso(x, z, k)] !== 'laje' || m.comodo(x, z, k) || !this.pisavel(x, z, k)) continue; cs.push({ x, z, k }); } if (cs.length > melhor.length) melhor = cs; } if (melhor.length < this.B.laje.cel_min) return (c.laje = null);
    const perto = (o) => melhor.some((q) => q.k === o.k && Math.abs(q.x - o.x) < 3 && Math.abs(q.z - o.z) < 3), a = melhor[melhor.length >> 1]; let varal = m.objetosPerto(a.x, a.z, 14, a.k).find((o) => this.marca(o, 'secar') && perto(o)); if (!varal && !this.n.jogadorVe(a.x, a.z, a.k)) for (const q of melhor) { if ([0, 1, 2].every((i) => melhor.some((w) => w.x === q.x + i && w.z === q.z) && !m.objetosEm(q.x + i, q.z, q.k).length) && melhor.some((w) => w.x === q.x && Math.abs(w.z - q.z) === 1)) { varal = m.por({ tipo: 'varal', x: q.x, z: q.z, k: q.k, r: 0, dono: c.dono, roupa: 1 + (q.x + q.z) % 4 }); break; } }
    const f = c.porta?.fora || { x: (c.predio.x0 + c.predio.x1) / 2, z: c.predio.z1 + 6 }; const beira = melhor.reduce((v, q) => (Math.hypot(q.x - f.x, q.z - f.z) < Math.hypot(v.x - f.x, v.z - f.z) && !m.objetosEm(q.x, q.z, q.k).length ? q : v)); return (c.laje = { cels: melhor, varal: varal || null, beira, rua: { x: f.x, z: f.z } });
  }
  /** Onde o pessoal senta de noite: em volta do fogo, ou da mesa maior, ou no chão diante da porta. */
  #roda(c) {
    const centro = c.fogos[0] || c.mesas.find((o) => c.assentos.filter((a) => a.k === o.k && Math.hypot(a.x - o.x, a.z - o.z) < 2.6).length >= 2) || null; const ref = centro ? this.m.centro(centro) : c.porta ? this.livrePerto(c.porta.fora.x + DX[0], c.porta.fora.z, c.porta.fora.k, 60, (x, z, k) => !this.m.comodo(x, z, k) && AR_LIVRE.has(PISOS[this.m.piso(x, z, k)])) : null; if (!ref) return null; const l = [];
    for (const a of c.assentos) if (a.k === ref.k && !this.marca(a, 'dormir')) { const p = this.m.centro(a), d = Math.hypot(p.x - ref.x, p.z - ref.z); if (d < 3.4 && d > 0.4) l.push({ x: p.x, z: p.z, k: a.k, obj: a.id }); }
    for (let n = 0; n < 14 && l.length < 9; n++) { const ang = (n / 14) * Math.PI * 2, x = ref.x + Math.sin(ang) * 1.7, z = ref.z + Math.cos(ang) * 1.7; const k = this.m.camadaPerto(Math.floor(x), Math.floor(z), this.m.altura(ref.x, ref.z, ref.k)); if (k === NADA || !this.pisavel(x, z, k) || l.some((q) => Math.hypot(q.x - x, q.z - z) < 0.85)) continue; const y = this.m.altura(ref.x, ref.z, ref.k) + 0.9; if (this.m.ve(x, z, y, ref.x, ref.z, y)) l.push({ x: Math.floor(x) + 0.5, z: Math.floor(z) + 0.5, k }); }
    return { x: ref.x, z: ref.z, k: ref.k, obj: centro, lugares: l };
  }
  /** Primeira vez que o lugar aparece: o que falta para dar para viver ali (esteira, fogo, banco, caixa da despensa, aviso na porta). */
  montar(dono, c, gente, { cartaz = null } = {}) {
    const m = this.m, r = this.n.cartorio.sorteioDe('montar', dono), p = c.predio; const po = (tipo, q, extra = {}) => m.por({ tipo, x: Math.floor(q.x), z: Math.floor(q.z), k: q.k, r: r.inteiro(0, 3), dono, ...extra });
    const quartos = this.comodosDe(p).filter((q) => q.k >= 0 && !['escada', 'banheiro', 'corredor'].includes(q.tipo)); let faltam = Math.min(this.B.casa.esteiras, Math.ceil(gente * 0.75) - c.camas.length);
    for (const q of quartos) { if (faltam <= 0) break; const livres = r.embaralhar(this.celulasDoComodo(q).filter((a) => this.#encostado(a) && !this.#passagem(a))); const cabe = Math.min(faltam, Math.floor(q.area / 9)); let ps = 0; for (const a of livres) { if (ps >= cabe) break; const l2 = m.objetosEm(Math.floor(a.x), Math.floor(a.z), a.k); if (l2.length) continue; const [w, d] = this.sim.dados.moveis.esteira.tam; let ok = null; for (const rr of [0, 1]) { const ww = rr ? d : w, dd = rr ? w : d; let bom = true; for (let b = 0; b < dd && bom; b++) for (let e = 0; e < ww; e++) { const x = Math.floor(a.x) + e, z = Math.floor(a.z) + b; if (m.comodo(x, z, a.k) !== q || !this.pisavel(x, z, a.k) || m.objetosEm(x, z, a.k).length) { bom = false; break; } } if (bom) { ok = rr; break; } } if (ok === null) continue; po('esteira', a, { r: ok }); ps++; faltam--; } }
    if (!c.fogos.length && c.porta) { const f = this.livrePerto(c.porta.fora.x, c.porta.fora.z, c.porta.fora.k, 260, (x, z, k) => !m.comodo(x, z, k) && !m.coberto(x, z, k) && AR_LIVRE.has(PISOS[m.piso(x, z, k)]) && Math.hypot(x + 0.5 - c.porta.fora.x, z + 0.5 - c.porta.fora.z) > 3 && !m.objetosEm(x, z, k).length && this.#folga(x, z, k)); if (f) { po('fogueira', f, { ligado: false, itens: [] }); for (let n = 0, ps = 0; n < 8 && ps < 4; n++) { const a = (n / 8) * Math.PI * 2, x = Math.floor(f.x + Math.sin(a) * 1.9), z = Math.floor(f.z + Math.cos(a) * 1.9); const k = m.camadaPerto(x, z, m.altura(f.x, f.z, f.k)); if (k !== NADA && this.pisavel(x, z, k) && !m.objetosEm(x, z, k).length && !m.comodo(x, z, k) && r.chance(0.7)) { po(r.um(['cadeira_plastico', 'caixote', 'cadeira_plastico', 'tronco']), { x: x + 0.5, z: z + 0.5, k }, { r: 0 }); ps++; } } } }
    if (cartaz && c.porta && !m.objetosEm(Math.floor(c.porta.fora.x), Math.floor(c.porta.fora.z), c.porta.fora.k).some((o) => o.tipo === 'cartaz')) { const q = this.livrePerto(c.porta.fora.x, c.porta.fora.z, c.porta.fora.k, 12, (x, z, k) => !m.objetosEm(x, z, k).length); if (q) po('cartaz', q, { textoId: cartaz, r: 0 }); }
    this.casas.delete(dono);
  }
  #encostado(a) { const x = Math.floor(a.x), z = Math.floor(a.z); for (let l = 0; l < 4; l++) if (this.m.parede(x, z, a.k, l) === 1) return true; return false; }
  #passagem(a) { const x = Math.floor(a.x), z = Math.floor(a.z); for (let l = 0; l < 4; l++) if (this.m.abertura(x, z, a.k, l)) return true; return false; }
  #folga(x, z, k) { let n = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const q = this.m.camadaPerto(x + a, z + b, this.m.altura(x, z, k), 0.3); if (q !== NADA && this.pisavel(x + a, z + b, q)) n++; } return n >= 8; }
  /** Posto de trabalho de um ofício naquela casa: perto do móvel certo, no cômodo certo, ou em qualquer canto. */
  posto(c, oficio, s) {
    const O = this.sim.dados.npcs.oficios[oficio]; if (oficio === 'guarda' && c.porta) { const q = this.livrePerto(c.porta.fora.x, c.porta.fora.z, c.porta.fora.k, 20, (x, z, k) => Math.hypot(x + 0.5 - c.porta.fora.x, z + 0.5 - c.porta.fora.z) > 0.9, s); if (q) return { ...q, olha: c.porta.fora }; }
    const r = this.n.sorteio; const objs = []; for (const q of c.predios) for (const o of this.m.objetosPerto((q.x0 + q.x1) / 2, (q.z0 + q.z1) / 2, Math.min(26, Math.hypot(q.x1 - q.x0, q.z1 - q.z0) / 2 + 3))) if (O.marcas.some((mm) => this.marca(o, mm)) && o.k >= 0) objs.push(o); for (let i = 0; i < 4 && objs.length; i++) { const o = r.um(objs), a = this.acesso(o, s); if (a) { const ce = this.m.centro(o); return { ...a, olha: ce, obj: o.id }; } }
    return this.dentroDe(c.predio, O.comodos, r);
  }
}
export { AR_LIVRE };
