// Onde uma cena cabe (rua, porta de casa, quintal, mato, areia, laje) e o quadro em que ela é montada.
// O quadro tem um eixo: u anda ao longo da rua (ou para fora da porta), v atravessa. Nada aqui atravessa parede, tapa porta ou nasce à vista.
import { DX, DZ, PISO, OPOSTO, LARGURA, ALTURA_MAPA } from '../world/tabelas.js';
import { NADA } from '../world/mundo.js';
import { eixoDaVia, emObra } from './historia_terra.js';
import { linhaDoMapa } from '../world/cordao_linha.js';
import { vestir, partesNovas, TRAJES } from '../actors/serenado_corpo.js';

const DE_FRENTE = [2, 1, 0, 3], c = (...l) => new Set(l.map((n) => PISO[n]));
export const PISTA = c('asfalto', 'asfalto_velho', 'faixa_branca', 'faixa_amarela', 'paralelepipedo'), TERRA = c('terra', 'terra_vermelha'), VERDE = c('grama', 'grama_seca', 'mato_alto', 'terra', 'terra_vermelha'), AREIA = c('areia', 'areia_molhada'), QUINTAL = c('grama', 'grama_seca', 'terra', 'terra_vermelha', 'cimento', 'mato_alto', 'brita');
export const MORADIA = new Set(['casa_simples', 'casa_media', 'sobrado', 'casa_morro', 'barraco', 'casa_sitio', 'mansao', 'sobrado_colonial']);

export class Lugares {
  constructor(sis) { this.sis = sis; }
  get sim() { return this.sis.sim; }
  get p() { return this.sim.acontecimentos.palco; }
  /** Longe do fim do mapa e do gás que fecha a região. */
  dentroDoMapa(x, z) { const b = this.sis.B.borda_m, fundo = this.sim.versaoMapa >= 2 ? ALTURA_MAPA : ALTURA_MAPA / 2; return x > b && z > b && x < LARGURA - b && z < fundo - b && linhaDoMapa(this.sim.dados).folga(x, z) > this.sis.B.folga_do_gas_m; }
  ehPista(x, z) { const i = this.sim.mundo.piso(x, z, 0); return PISTA.has(i) && !this.sim.mundo.comodo(x, z, 0); }
  /** Ponto sorteado numa roda em volta da pessoa, com preferência pelo lado para onde ela anda. */
  *pontos(s, dmin, dmax, rumo, n = 46) { const j = this.sim.jogador, m = this.sim.mundo; for (let i = 0; i < n; i++) { const a = rumo === null || i > n * 0.7 ? s.n() * Math.PI * 2 : rumo + s.sino() * 0.55, d = s.entre(dmin, dmax), x = Math.floor(j.x + Math.sin(a) * d), z = Math.floor(j.z + Math.cos(a) * d); if (m.pronto(x, z) && this.dentroDoMapa(x, z)) yield [x, z]; } }
  /** O retângulo do quadro está fora de vista, livre o bastante e sem carro em cima? */
  serve(l, { cheio = 0.14, min = 18, plano = 1.1, semCarro = true } = {}) {
    if (this.sim.aeroporto?.pavimento(l.x, l.z)) return false; // pátio, rolagem e pista são de avião: cena de beira de estrada não entra
    const { p } = this, m = this.sim.mundo; if (this.sis.pertoDeCena(l.x, l.z)) return false; const h = m.altura(l.x, l.z, l.k || 0); if (Number.isNaN(h)) return false; let ruim = 0, n = 0; const mu = l.comp / 2, mv = l.larg / 2;
    for (let u = -mu; u <= mu; u += 1) for (let v = -mv; v <= mv; v += 1) { const x = l.x + l.dx * u - l.dz * v, z = l.z + l.dz * u + l.dx * v; n++; if (!m.pronto(x, z)) return false; if (!p.livre(x, z, l.k || 0) || (!l.dentro && !p.aoAr(x, z)) || Math.abs(m.altura(x, z, l.k || 0) - h) > plano + Math.abs(u) * 0.12) ruim++; }
    if (ruim > n * cheio) return false; if (!l.dentro && (!this.semMuro(l, -mu, 0, mu, 0) || !this.semMuro(l, 0, -mv, 0, mv) || !this.semMuro(l, -mu * 0.8, -mv * 0.7, mu * 0.8, mv * 0.7))) return false; for (const [u, v] of [[0, 0], [-mu, -mv], [mu, -mv], [-mu, mv], [mu, mv], [mu, 0], [-mu, 0]]) if (!p.escondido(l.x + l.dx * u - l.dz * v, l.z + l.dz * u + l.dx * v, l.k || 0, min)) return false;
    if (semCarro) { const r = Math.hypot(mu, mv) + 1; for (const v of this.sim.veiculos.lista) { const a = v.x - l.x, b = v.z - l.z; if (Math.abs(a) > r + 3 || Math.abs(b) > r + 3) continue; if (Math.abs(a * l.dx + b * l.dz) < mu + 1 && Math.abs(-a * l.dz + b * l.dx) < mv + 0.6) return false; } } return true;
  }
  /** Nenhum muro, grade ou mureta no caminho entre dois pontos do quadro, na altura do joelho. */
  semMuro(l, u0, v0, u1, v1, alto = 0.35) { const m = this.sim.mundo, k = l.k || 0, x0 = l.x + l.dx * u0 - l.dz * v0, z0 = l.z + l.dz * u0 + l.dx * v0, x1 = l.x + l.dx * u1 - l.dz * v1, z1 = l.z + l.dz * u1 + l.dx * v1, a = m.altura(x0, z0, k), b = m.altura(x1, z1, k); return !Number.isNaN(a) && !Number.isNaN(b) && m.ve(x0, z0, a + alto, x1, z1, b + alto); }
  /** Trecho de rua: { x, z, dx, dz, comp, larg, via }. terra: aceita estrada de chão. */
  rua(s, { comp = 14, larg = 6, dmin = 26, dmax = 100, rumo = null, terra = false, ...op }) {
    const m = this.sim.mundo, { p } = this; for (const [x, z] of this.pontos(s, dmin, dmax, rumo)) {
      const piso = m.piso(x, z, 0), chao = PISTA.has(piso), barro = TERRA.has(piso); if (!chao && !(terra && barro)) continue; if (!p.aoAr(x, z) || this.sim.aeroporto?.pavimento(x, z)) continue; const e = eixoDaVia(this.sim, x + 0.5, z + 0.5, 9); let l = null;
      if (e && (chao || e.id)) { if (/trilho|minerio/.test(e.id) || emObra(this.sim, e.id, e.x, e.z)) continue; const lado = s.chance(0.5) ? 1 : -1, mv = (this.sim.dados.vias[e.id].larg || 8) / 2, fora = Math.max(0, mv - larg / 2) * s.um([0, 0.6, 1]) * lado; if (mv * 2 < larg - 1.5) continue; l = { x: e.x - e.dz * fora, z: e.z + e.dx * fora, dx: e.dx * lado, dz: e.dz * lado, via: e.id, nome: e.nome, pista: mv * 2 }; }
      else if (chao) { const vai = (lado) => { let n = 0; while (n < 24 && this.ehPista(x + DX[lado] * (n + 1), z + DZ[lado] * (n + 1))) n++; return n; }, q = [0, 1, 2, 3].map(vai), ns = q[0] + q[2] + 1, lo = q[1] + q[3] + 1, reta = ns >= lo; if (Math.max(ns, lo) < comp || Math.min(ns, lo) < larg - 1.5) continue; const lado = reta ? (s.chance(0.5) ? 0 : 2) : s.chance(0.5) ? 1 : 3; l = { x: reta ? x + (q[1] - q[3]) / 2 + 0.5 : x + 0.5, z: reta ? z + 0.5 : z + (q[2] - q[0]) / 2 + 0.5, dx: DX[lado], dz: DZ[lado], via: null, pista: Math.min(ns, lo), cruza: Math.min(ns, lo) > 11 }; }
      if (!l) continue; l.comp = comp; l.larg = Math.min(larg, l.pista); l.k = 0; if (this.serve(l, op)) return l;
    } return null;
  }
  /** Chão aberto de um tipo: mato, areia, quintal. */
  chao(s, pisos, { comp = 8, larg = 8, dmin = 24, dmax = 95, rumo = null, longeDeCasa = 0, pertoDeCasa = 0, beira = 0, ...op }) {
    const m = this.sim.mundo, { p } = this; for (const [x, z] of this.pontos(s, dmin, dmax, rumo, 60)) { if (!pisos.has(m.piso(x, z, 0)) || !p.aoAr(x, z)) continue; if (longeDeCasa && this.casaPerto(x, z, longeDeCasa)) continue; if (pertoDeCasa && !this.casaPerto(x, z, pertoDeCasa)) continue; if (beira && !this.temPerto(x, z, beira)) continue; const lado = s.inteiro(0, 3), l = { x: x + 0.5, z: z + 0.5, dx: DX[lado], dz: DZ[lado], comp, larg, k: 0, via: null }; if (this.serve(l, { cheio: 0.22, plano: 1.6, ...op })) return l; } return null;
  }
  casaPerto(x, z, r) { const s = this.sim.mundo.setor(x, z); return !!s && s.predios.some((q) => x > q.x0 - r && x < q.x1 + r && z > q.z0 - r && z < q.z1 + r); }
  /** Rua ou estrada a até r metros. */
  temPerto(x, z, r) { for (let i = 0; i < 16; i++) for (const q of [0.4, 0.7, 1]) { const a = (i / 16) * 6.283; if (this.ehPista(Math.floor(x + Math.sin(a) * r * q), Math.floor(z + Math.cos(a) * r * q))) return true; } return !!eixoDaVia(this.sim, x, z, r); }
  /** Porta de rua de um prédio: o quadro começa na soleira e anda para fora. Devolve { x, z, dx, dz, pr, entrada }. */
  porta(s, tipos, { comp = 7, larg = 6, dmin = 20, dmax = 85, estados = null, filtro = null, ...op } = {}) {
    const { p } = this, h = this.sim.acontecimentos; const l = p.predios(dmin, dmax, (q) => tipos.has(q.tipo) && q.id !== h.casaId() && !h.usado(q.id) && (!estados || estados.includes(q.estado || 'abandonada')) && (!filtro || filtro(q)) && this.dentroDoMapa(q.x0, q.z0));
    for (const pr of s.embaralhar(l).slice(0, 10)) for (const e of s.embaralhar(p.entradas(pr))) { if (e.fora.k !== 0) continue; const dx = Math.sign(e.fora.x - e.dentro.x), dz = Math.sign(e.fora.z - e.dentro.z); if (Math.abs(dx) + Math.abs(dz) !== 1) continue; const q = { x: e.fora.x + 0.5 + dx * (comp / 2 - 0.5), z: e.fora.z + 0.5 + dz * (comp / 2 - 0.5), dx, dz, comp, larg, k: 0, via: null }; if (!this.serve(q, { cheio: 0.4, semCarro: false, ...op })) continue; return { ...q, x: e.fora.x + 0.5, z: e.fora.z + 0.5, pr, entrada: e }; } return null;
  }
  /** Laje de cima, a céu aberto, com pelo menos area células livres e o chão da rua perto o bastante para se ver de baixo. */
  laje(s, { area = 14, dmin = 18, dmax = 80, rumo = null } = {}) {
    const m = this.sim.mundo, { p } = this; for (const [x, z] of this.pontos(s, dmin, dmax, rumo, 70)) { const st = m.setor(x, z); for (const k of st.ks) { if (k < 1 || k > 3 || m.piso(x, z, k) !== PISO.laje || m.comodo(x, z, k) || m.coberto(x, z, k)) continue; const h = m.altura(x, z, k), l = []; for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) if (m.pronto(x + a, z + b) && m.piso(x + a, z + b, k) === PISO.laje && !m.comodo(x + a, z + b, k) && m.altura(x + a, z + b, k) === h && p.livre(x + a, z + b, k)) l.push([x + a, z + b]); if (l.length < area || this.sis.pertoDeCena(x, z) || !p.escondido(x + 0.5, z + 0.5, 0, 16)) continue; return { x: x + 0.5, z: z + 0.5, dx: 1, dz: 0, comp: 6, larg: 6, k, via: null, cel: l }; } } return null;
  }
}

let conta = 0;
/** Uma cena sendo montada: posições em (u, v) a partir do meio do lugar. Tudo que entra leva o número da cena. */
export class Quadro {
  constructor(sis, l, id, s) { Object.assign(this, { sis, sim: sis.sim, p: sis.palco, m: sis.sim.mundo, l, id, s, k: l.k || 0, n: 0 }); this.lado = Math.abs(l.dx) > Math.abs(l.dz) ? (l.dx > 0 ? 1 : 3) : l.dz > 0 ? 2 : 0; this.ang = Math.atan2(l.dx, l.dz); }
  em(u, v) { const { l } = this; return [l.x + l.dx * u - l.dz * v, l.z + l.dz * u + l.dx * v]; }
  /** Existe porta encostada nestas células? Coisa sólida ali prenderia alguém. */
  #tapa(x, z, w, d) { const D = this.sim.dados.moveis; for (let b = -1; b <= d; b++) for (let a = -1; a <= w; a++) for (const o of this.m.objetosEm(x + a, z + b, this.k)) if (o.lado !== undefined && D[o.tipo]?.marcas?.includes('porta')) { const fx = o.x + DX[o.lado], fz = o.z + DZ[o.lado], dentro = (q, r) => q >= x && r >= z && q < x + w && r < z + d; if (dentro(o.x, o.z) || dentro(fx, fz)) return true; } return false; }
  /** Objeto com o centro em (u, v). giro: quartos de volta a partir de quem olha para o lado +u. Devolve o objeto ou null. */
  por(tipo, u, v, giro = 0, extra = {}, folga = 0) {
    const def = this.sim.dados.moveis[tipo]; if (!def) return null; const r = (DE_FRENTE[(this.lado + giro + 4) % 4] + 4) % 4, [w, d] = r % 2 ? [def.tam[1], def.tam[0]] : def.tam; const [px, pz] = this.em(u, v), x0 = Math.round(px - w / 2), z0 = Math.round(pz - d / 2);
    for (let q = 0; q <= folga; q++) for (let b = -q; b <= q; b++) for (let a = -q; a <= q; a++) { if (Math.max(Math.abs(a), Math.abs(b)) !== q) continue; const x = x0 + a, z = z0 + b; if (def.solido && (this.#tapa(x, z, w, d) || this.#carroAli(x, z, w, d))) continue; const o = this.p.por(tipo, x, z, this.k, r, { ...extra, cenario: this.id }); if (o) { this.n++; return o; } } return null;
  }
  #carroAli(x, z, w, d) { const O = this.m.ocupacao; if (!O?.size) return false; for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) if (O.has(x + a + (z + b) * 8192)) return true; return false; }
  varios(l) { for (const [tipo, u, v, giro, extra] of l) this.por(tipo, u, v, giro ?? 0, extra, 1); }
  /** Miudeza solta: [[tipo, quantos, extra?]] num raio, sem ordem. */
  solto(l, u = 0, v = 0, raio = 4) { const { s } = this; for (const [tipo, n, extra] of l) for (let i = 0; i < n; i++) for (let q = 0; q < 5; q++) if (this.por(tipo, u + s.sino() * raio, v + s.sino() * raio, s.inteiro(0, 3), extra)) break; }
  sangue(u, v, n = 3, raio = 1.6) { const { s } = this; for (let i = 0; i < n; i++) this.por('poca_sangue', u + s.sino() * raio, v + s.sino() * raio, s.inteiro(0, 3)); }
  arrasto(u0, v0, u1, v1) { const [a, b] = this.em(u0, v0), [x, z] = this.em(u1, v1); this.p.arrasto(a, b, x, z, this.k); }
  item(tipo, u, v, extra = {}) { const [x, z] = this.em(u, v); return this.p.item(tipo, x, z, this.k, extra); }
  itens(l) { return this.p.itens(l); }
  /** Papel, cartaz ou faixa com texto por chave. */
  papel(chave, u, v, extra = {}, tipo = 'bilhete') { const [x, z] = this.em(u, v); const o = this.p.bilhete(chave, Math.floor(x), Math.floor(z), this.k, { cenario: this.id, ...extra }, tipo); return o; }
  /** Corpo de verdade, com roupa e cara. serenado: tipo dele, ou nada para gente. py: altura em cima dos outros (pilha). */
  corpo(u, v, { traje = 'rua', serenado = null, nome = null, itens = [], sangue = null, py = 0, ang = null, queimado = 0, faltando = [], dias = null, ...resto } = {}) {
    const { s, sim } = this, m = this.m, [px, pz] = this.em(u, v), x = Math.floor(px), z = Math.floor(pz); if (!m.pronto(x, z) || Number.isNaN(m.altura(x, z, this.k)) || (!resto.pose && m.solido(x, z, this.k) > 1)) return null; /* com pose, pode ficar em cima da maca, da mesa, da rede */ const semente = s.inteiro(1, 2e9), t = Object.hasOwn(TRAJES, traje) ? traje : 'rua';
    const ap = vestir(sim.dados, semente, t, serenado || 'recente'); ap.podre = serenado ? ap.podre : 0.05; ap.sangue = (sangue ?? (serenado ? s.entre(0.5, 1) : s.entre(0.3, 0.9))) * 0.42; /* roupa manchada, não pintada */ ap.queimado = queimado; ap.faltando = [...faltando]; if (serenado) ap.feridas.push(s.um(['cabeca', 'cabeca', 'tronco'])); else ap.feridas.push(s.um(['tronco', 'braco_e', 'perna_d'])); const a = ang ?? s.n() * 6.283, quando = Math.floor(sim.tempo.minutos - (dias ?? s.entre(0.2, 1.5)) * 1440);
    const o = m.por({ tipo: 'corpo', x, z, k: this.k, r: Math.abs(Math.sin(a)) > 0.7 ? 1 : 0, ang: +a.toFixed(2), px: +px.toFixed(2), pz: +pz.toFixed(2), ...(py ? { py } : {}), aparencia: ap, traje: t, morto: quando, cenario: this.id, ...(serenado ? { ser: `mc${this.id}_${++conta}_${semente % 9973}`, serenado, causa: queimado ? 'fogo' : 'golpe', partes: partesNovas(sim.dados['balance/ameaca'], serenado, s) } : { ...(queimado ? { causa: 'fogo' } : {}), nome: nome || this.p.alguem().nome, estado: 'novo', sangue: ap.sangue, itens: this.itens([['documento', 1, { nome }], ...itens]) }), ...resto }); this.n++; return o;
  }
  /** Carro, só se couber sem encostar em parede nem em árvore. rel: ângulo em relação ao eixo. Devolve o veículo ou null. */
  carro(modelo, u, v, rel = 0, extra = {}, aperto = 0) {
    const d = this.sim.dados.veiculos[modelo]; if (!d) return null; const [x, z] = this.em(u, v), ang = this.ang + rel, s = Math.sin(ang), co = Math.cos(ang), hl = d.comp / 2 - aperto, hw = d.larg / 2 - 0.08; for (let a = -hl; a <= hl + 0.01; a += hl / Math.max(2, Math.ceil(hl))) for (const b of [-hw, 0, hw]) { const cx = x + s * a + co * b, cz = z + co * a - s * b; if (!this.p.livre(cx, cz, this.k) || this.m.comodo(cx, cz, this.k)) return null; } const h = this.m.altura(x, z, this.k) + 0.3; for (const [a, b, c0, d0] of [[-hl, -hw, hl, -hw], [-hl, hw, hl, hw], [-hl, -hw, hl, hw], [-hl, hw, hl, -hw]]) if (!this.m.ve(x + s * a + co * b, z + co * a - s * b, h, x + s * c0 + co * d0, z + co * c0 - s * d0, h)) return null;
    const q = this.p.carro({ x, z, ang, modelo, motor: 'desligado', evento: true, cenario: this.id, cor: this.s.um(d.cores || ['#777777']), placa: this.placa(), sujeira: this.s.entre(0.3, 0.7), ferrugem: this.s.entre(0.05, 0.3), carga: this.s.entre(0.2, 0.7), ...extra, alarme: { tem: false, toca: 0 } }); if (q) this.n++; return q;
  }
  placa() { const L = 'ABCDEFGHJKLMNPQRSTUVXZ'; return `${this.s.um(L)}${this.s.um(L)} ${this.s.inteiro(1000, 9899)}`; }
  /** Peças de um carro que bateu daquele lado, para o vidro e o farol saírem quebrados. */
  pecas(modelo, lados, geral = 0.45) { const V = this.sim.veiculos, p = {}; for (const id of V.b.conjuntos[V.linha(modelo).conjunto]) { p[id] = +Math.max(0.06, Math.min(1, geral + this.s.sino() * 0.2)).toFixed(2); if (id.startsWith('pneu')) p[id] = Math.min(1, p[id] + 0.35); } for (const l of lados) { const v = `vidro_${l}`; if (v in p) p[v] = 0; if (l === 'frente') for (const f of ['farol_esq', 'farol_dir', 'radiador']) if (f in p && this.s.chance(0.75)) p[f] = 0; if (`porta_${l}` in p) p[`porta_${l}`] = 0.1; } return p; }
  /** Quem ficou no banco: morto, ou preso no cinto e vivo do jeito deles. */
  banco(v, i, preso) { if (!v?.bancos?.length || i >= v.bancos.length) return; v.bancos[i] = preso && this.sim.opcoes.populacao !== 0 ? { quem: 'serenado', vivo: true, vida: 1, acordado: false, semente: this.s.inteiro(1, 1e9) } : { quem: 'cadaver', semente: this.s.inteiro(1, 1e9), nome: this.p.alguem().nome }; this.sim.veiculos.tocado(v); }
  /** Serenado que já existia por perto passa a estar aqui. */
  trazer(u, v, extra = {}, raio = 130) { const [x, z] = this.em(u, v); return this.p.trazer(x, z, this.k, { raio, ...extra }); }
  bicho(tipo, u, v, extra = {}) { const [x, z] = this.em(u, v); return this.p.livre(x, z, 0) ? this.p.bicho(tipo, x, z, extra) : null; }
  gente(u, v, d) { const [x, z] = this.em(u, v); return this.p.gente({ x, z, k: this.k, ...this.p.alguem(), ...d }); }
}
export { DE_FRENTE, OPOSTO, NADA };
