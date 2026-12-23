// Passagens que ninguém planejou: o muro que o carro derrubou, o buraco a marreta entre duas casas coladas, a tábua que gira no prego, a manilha
// que atravessa o muro, a prancha de laje a laje. Só no mapa 2, por último e com sorteio próprio: nada daqui muda o número do que já existia.
// Cada quadra de 64 m com casas ganha uma passagem à vista; uma quadra em cada três ganha também uma escondida, com rastro que a entrega e um esconderijo do outro lado.
// A baixa (s.furos: célula*4+lado → jeito) só passa agachado: quem barra e quem deixa é world/mundo.js; quem age é sim/improviso_buraco.js; quem desenha é render/chao_paredes.js.
import { TAM, AREA, DX, DZ, OPOSTO, PAREDE as P, PISO, PISOS } from '../tabelas.js';
import { versaoDe } from '../mapas.js';
import { Sorteio, mistura } from '../../core/sementes.js';
import { Muros } from './muros.js';
import { solidos } from './validar.js';
import { CARROS, CORES_CARRO } from './regioes/obra.js';

export const FURO = { baixo: 1, cano: 2, tabua: 3, grade: 4, cobogo: 5, armario: 6 }; /* armario: a parede está aberta e passa em pé; o número só diz ao desenho que o rombo é baixo e cabe atrás do móvel */
const QUADRA = 64, MARGEM = 5, LONGE = 15, NIVEL = 0.3, COSTAS = [0, 3, 2, 1]; // COSTAS: lado da parede atrás do objeto, por quarto de volta
const RUA = PISOS.map((n) => /^asfalto|^faixa_|^calcada/.test(n)), DEGRAU = PISOS.map((n) => n.startsWith('degrau')), AGUA = PISOS.map((n) => n.startsWith('agua'));
/** Quanto cada jeito aparece, quando a quadra tem lugar para ele. */
const ABERTAS = { carro: 3, marreta: 3, cano: 2.2, tabua: 2.6, baixo: 1.8, grade: 1.4, cobogo: 1.4, prancha: 3, laje: 1.6 }, ESCONDIDAS = { armario: 3, tijolo: 2.4 };
const FECHADO = /banheiro|sala_armas|frigorifico|necroterio|cofre|escada/, LAR = /casa|barraco|sobrado|geminad|vila|puxado|cortico|predinho|kitnet|loja|bar|mercad|padaria|oficina|galpao|pensao/;

export function passagensSecretas(planta, dados, base) { if (versaoDe(dados) < 2 || !planta.s.camadas[0]) return null; return new Passagens(planta, dados, base).abrir(); }

class Passagens extends Muros {
  abrir() {
    const { s } = this; s.furos = new Map(); this.sol = solidos(s, this.dados)[0] || new Uint8Array(AREA); this.coisa = new Uint8Array(AREA); this.feitas = []; this.carros = s.pontos.filter((p) => p.tipo === 'veiculo');
    for (const o of s.objetos) if (o.k === 0 && o.lado === undefined) for (const i of this.pes(o)) this.coisa[i] = 1; this.cofres = new Set(s.objetos.filter((o) => o.cofre).map((o) => o.cofre));
    const q = this.separar(); for (let n = 0; n < 4; n++) {
      const casas = s.predios.filter((p) => { const x = (p.x0 + p.x1) / 2 - this.X0, z = (p.z0 + p.z1) / 2 - this.Z0; return x >= 0 && z >= 0 && x < TAM && z < TAM && (x >= QUADRA ? 1 : 0) + (z >= QUADRA ? 2 : 0) === n; }); if (casas.length < 3) continue;
      const r = (this.r = new Sorteio(mistura(this.base, 'passagens', n))); this.q = q[n]; this.casas = casas; const quer = casas.length >= 14 ? 2 : 1; this.sortear(ABERTAS, quer); if (r.chance(0.5)) this.sortear(ESCONDIDAS, 1);
    }
    if (this.fora.size) s.objetos = s.objetos.filter((o) => !this.fora.has(o)); return this.feitas;
  }
  sortear(pesos, quer) { const l = { ...pesos }; for (let n = 0; n < quer && Object.keys(l).length;) { const jeito = this.r.porPeso(l); delete l[jeito]; const e = this[jeito](); if (!e) continue; n++; const i = e.i, f = { jeito, x: this.X0 + (i % TAM), z: this.Z0 + ((i / TAM) | 0) }; this.feitas.push(f); this.planta.ponto('passagem', f.x, f.z, 0, { jeito, escondida: pesos === ESCONDIDAS }); } }

  // ---- contas ---------------------------------------------------------------------------------------------------
  pes(o) { const m = this.dados.moveis[o.tipo]; if (!m) return []; const [w, d] = o.r % 2 ? [m.tam[1], m.tam[0]] : m.tam, l = []; for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) { const x = o.x + a - this.X0, z = o.z + b - this.Z0; if (x >= 0 && z >= 0 && x < TAM && z < TAM) l.push(z * TAM + x); } return l; }
  livre(i) { return i >= 0 && this.ha(i) && !this.sol[i] && !DEGRAU[this.c.piso[i]] && !AGUA[this.c.piso[i]]; }
  vazio(i) { return this.livre(i) && !this.coisa[i]; }
  comodoDe(i) { return this.s.comodos[this.com[i]] || null; }
  serve(i) { const c = this.comodoDe(i), p = this.predioDe(i); return !!c && !FECHADO.test(c.tipo) && !this.cofres.has(c.i) && p.estado !== 'habitada' && LAR.test(p.tipo); }
  /** Todo limite que pode virar passagem, por quadra e por espécie. [célula, lado, célula de lá] */
  separar() {
    const q = [0, 1, 2, 3].map(() => ({ quintal: [], rua: [], casas: [], cobogo: [], grade: [] })); for (let z = MARGEM; z < TAM - MARGEM; z++) for (let x = MARGEM; x < TAM - MARGEM; x++) { const i = z * TAM + x; if (!this.ha(i)) continue; for (const l of [1, 2]) {
      const j = this.v(i, l), w = this.entre(i, l); if (!w || j < 0 || !this.ha(j) || this.desnivel(i, j) > NIVEL || !this.livre(i) || !this.livre(j)) continue; const b = q[(x >= QUADRA ? 1 : 0) + (z >= QUADRA ? 2 : 0)], a = !this.com[i], c = !this.com[j], e = [i, l, j];
      if (a && c) { if (w === P.muro) { const ri = RUA[this.c.piso[i]], rj = RUA[this.c.piso[j]]; if (ri !== rj) b.rua.push(ri ? e : [j, OPOSTO[l], i]); else if (!ri) b.quintal.push(e); } else if (w === P.grade) b.grade.push(e); }
      else if (!a && !c) { if (w === P.parede && this.predioDe(i) !== this.predioDe(j) && this.serve(i) && this.serve(j)) b.casas.push(e); } else if (w === P.cobogo && this.serve(a ? j : i)) b.cobogo.push(a ? e : [j, OPOSTO[l], i]);
    } } return q;
  }
  /** Passos de um lado ao outro pelo caminho de hoje, até o limite. */
  volta(de, ate, max = 90) { const d = (this.dist ??= new Int16Array(AREA)).fill(-1), f = [de]; d[de] = 0; for (let n = 0; n < f.length; n++) { const i = f[n]; if (i === ate) return d[i]; if (d[i] >= max) break; for (let l = 0; l < 4; l++) { const j = this.v(i, l); if (j < 0 || d[j] >= 0 || !this.ha(j) || !this.passa(i, l) || this.desnivel(i, j) > 0.78 || this.sol[j]) continue; d[j] = d[i] + 1; f.push(j); } } return max; }
  longe(i, m = LONGE) { const x = this.X0 + (i % TAM), z = this.Z0 + ((i / TAM) | 0); return this.feitas.every((f) => Math.hypot(f.x - x, f.z - z) >= m); }
  /** Já há portão, porta ou muro caído a dois passos? Então ali não é segredo nem atalho. */
  jaPassa([i, l], m = 2) { const a = l % 2 ? TAM : 1; for (let n = -m; n <= m; n++) { const w = this.entre(i + n * a, l); if (w === P.portao || w === P.quebrada || w === P.porta || w === P.vao) return true; } return false; }
  /** O limite que mais encurta caminho, entre os que passam no teste. */
  escolher(l, { min = 12, provas = 14, bom = () => true, longe = LONGE } = {}) { let e = null, mn = -1, n = 0; for (const q of this.r.embaralhar(l)) { if (n >= provas) break; if (!this.longe(q[0], longe) || !bom(q)) continue; n++; const v = this.volta(q[0], q[2]); if (v < min) continue; const nota = v + this.r.n() * 30; if (nota > mn) { mn = nota; e = q; } } return e; }
  /** Objeto num lado da parede, guardado na célula que tem a parede. */
  noLado(tipo, [i, l, j], extra = {}) { const meu = !!this.w(i, l), c = meu ? i : j, d = meu ? l : OPOSTO[l]; return this.planta.objeto(tipo, this.X0 + (c % TAM), this.Z0 + ((c / TAM) | 0), 0, d, { lado: d, ...extra }); }
  largar(tipo, i, r = this.r.inteiro(0, 3), extra = {}) { this.coisa[i] = 1; if (this.dados.moveis[tipo].solido) this.sol[i] = 1; return this.planta.objeto(tipo, this.X0 + (i % TAM), this.Z0 + ((i / TAM) | 0), 0, r, extra); }
  /** Célula vazia perto, do mesmo lado das paredes. */
  aoLado(i, max = 3, fora = null) { const f = [i], v = new Set(f), l = []; for (let n = 0; n < f.length && f.length < 40; n++) for (let d = 0; d < 4; d++) { const j = this.v(f[n], d); if (j < 0 || v.has(j) || !this.ha(j) || !this.passa(f[n], d) || this.desnivel(f[n], j) > 0.5) continue; const dist = Math.abs((j % TAM) - (i % TAM)) + Math.abs(((j / TAM) | 0) - ((i / TAM) | 0)); if (dist > max) continue; v.add(j); f.push(j); if (this.vazio(j) && j !== fora && !this.temVao(j)) l.push(j); } return l.length ? this.r.um(l) : -1; }
  temVao(i) { for (let l = 0; l < 4; l++) { const w = this.entre(i, l); if (w === P.porta || w === P.portao || w === P.vao || w === P.quebrada) return true; } return false; }
  furo([i, l, j], jeito) { this.s.furos.set(i * 4 + l, FURO[jeito]); this.s.furos.set(j * 4 + OPOSTO[l], FURO[jeito]); }
  romper([i, l, j]) { if (this.w(i, l)) this.poe(i, l, P.quebrada); if (this.w(j, OPOSTO[l])) this.poe(j, OPOSTO[l], P.quebrada); this.desarmar(i, l, j); }
  /** Topo e acabamento guardados daquele limite deixam de valer. */
  desarmar(i, l, j) { for (const c of [i * 4 + l, j * 4 + OPOSTO[l]]) { this.s.topos?.delete(c); } }
  /** Risco de giz no chão, com a seta virada para a passagem. */
  giz(i, longeDe) { const c = this.aoLado(i, 3, longeDe); if (c < 0) return; const dx = (i % TAM) - (c % TAM), dz = ((i / TAM) | 0) - ((c / TAM) | 0); this.largar('giz_chao', c, Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 1 : 3) : dz > 0 ? 0 : 2); }
  bilhete(i, chave) { const c = this.aoLado(i, 2); if (c >= 0) this.largar('bilhete', c, undefined, { textoId: `improviso.buraco.bilhete_${chave}` }); }

  // ---- à vista --------------------------------------------------------------------------------------------------
  /** O carro perdeu a rua e levou três metros de muro. Entrou e ficou, ou bateu e voltou: de um jeito ou de outro, sobra lugar para passar. */
  carro() {
    const e = this.escolher(this.q.rua, { min: 6, provas: 30, bom: (q) => !this.jaPassa(q, 3) && this.trecho(q) && (this.r.passou = this.bater(q)) }); if (!e) return null; const c = this.bater(e); if (!c) return null; const t = this.trecho(e);
    for (const [i, d, j] of t) { this.furar(i, d, j, this.sol); this.desarmar(i, d, j); } this.monte(t, this.sol); this.planta.ponto('veiculo', c.x, c.z, 0, { modelo: c.modelo, ang: c.ang, estado: 'batido', cor: this.r.um(CORES_CARRO) }); this.carros.push(c);
    const [i, d] = e, atras = OPOSTO[d], a = this.v(i, atras), b = a >= 0 ? this.v(a, atras) : -1, f = b >= 0 ? this.v(b, atras) : -1; if (f >= 0 && [a, b, f].every((k) => this.ha(k) && !this.com[k])) { const k = Math.min(a, f); this.planta.objeto('marca_pneu', this.X0 + (k % TAM), this.Z0 + ((k / TAM) | 0), 0, d % 2 ? 1 : 0); } if (this.r.chance(0.45)) { const m = this.aoLado(e[2], 3); if (m >= 0) this.largar(this.r.um(['mala_aberta', 'mochila_largada']), m); } return { i };
  }
  /** Três metros seguidos de muro, com o meio neste limite. */
  trecho([i, l, j]) { const a = l % 2 ? TAM : 1, t = []; for (const n of [-1, 0, 1]) { const c = i + n * a, k = j + n * a; if (this.entre(c, l) !== P.muro || !this.livre(c) || !this.livre(k) || this.com[c] || this.com[k] || this.desnivel(c, k) > NIVEL || this.desnivel(c, i) > 0.5) return null; if (n < 1 && (this.entre(c, l % 2 ? 2 : 1) || this.entre(k, l % 2 ? 2 : 1))) return null; t.push([c, l, k]); } return t; }
  bater([i, l]) {
    const mx = this.X0 + (i % TAM) + 0.5 + DX[l] * 0.5, mz = this.Z0 + ((i / TAM) | 0) + 0.5 + DZ[l] * 0.5, tx = DZ[l], tz = DX[l], reto = Math.atan2(DX[l], DZ[l]); const s = new Sorteio(mistura(this.base, 'batida', i, l));
    for (const modelo of s.embaralhar(['sedan', 'hatch', 'picape', 'perua'])) for (const dentro of [true, false]) for (const lado of s.chance(0.5) ? [1, -1] : [-1, 1]) {
      const [c, m] = CARROS[modelo], u = dentro ? c + 0.8 : -(c + 0.35), v = lado * (dentro ? 0.6 : 1.1), ang = reto + lado * (dentro ? 0.18 : -0.42) + (s.n() - 0.5) * 0.2, x = mx + DX[l] * u + tx * v, z = mz + DZ[l] * u + tz * v; if (this.carros.some((q) => Math.hypot(q.x - x, q.z - z) < 5)) continue; if (this.cabe(x, z, ang, c, m, i)) return { modelo, x: +x.toFixed(2), z: +z.toFixed(2), ang };
    } return null;
  }
  cabe(x, z, ang, c, m, ref) { const sn = Math.sin(ang), cs = Math.cos(ang), v = new Set(); for (let u = -c - 0.15; u <= c + 0.16; u += 0.5) for (let w = -m - 0.15; w <= m + 0.16; w += 0.5) { const a = Math.floor(x + sn * u + cs * w) - this.X0, b = Math.floor(z + cs * u - sn * w) - this.Z0; if (a < 1 || b < 1 || a >= TAM - 1 || b >= TAM - 1) return false; v.add(b * TAM + a); } for (const i of v) { if (!this.livre(i) || this.com[i] || this.desnivel(i, ref) > 0.5 || this.temPorta(i)) return false; for (let l = 0; l < 4; l++) { const j = this.v(i, l); if (v.has(j) && this.entre(i, l)) return false; } } return true; }
  /** Duas casas coladas viraram uma: alguém abriu a parede a marreta para não ter de sair na rua. */
  marreta() { const e = this.escolher(this.q.casas, { min: 16 }); if (!e) return null; this.romper(e); this.bilhete(this.r.chance(0.5) ? e[0] : e[2], 'marreta'); if (this.r.chance(0.5)) this.giz(e[0], e[2]); return { i: e[0] }; }
  /** Manilha de esgoto atravessada no pé do muro. */
  cano() { const a = this.q.quintal, e = this.escolher(this.q.rua.length > 6 && this.r.chance(0.35) ? this.q.rua : a.length ? a : this.q.rua, { min: 18, bom: (q) => !this.jaPassa(q) && this.vazio(q[0]) && this.vazio(q[2]) && !this.temPorta(q[0]) && !this.temPorta(q[2]) && this.reto(q) }); if (!e) return null; this.furo(e, 'cano'); this.noLado('manilha_muro', e); return { i: e[0] }; }
  /** Muro seguindo dos dois lados: a passagem não fica espremida na quina. */
  reto([i, l]) { const a = l % 2 ? TAM : 1, w = this.entre(i, l), p = l % 2 ? 2 : 1, j = this.v(i, l); return this.entre(i - a, l) === w && this.entre(i + a, l) === w && !this.entre(i, p) && !this.entre(i - a, p) && !this.entre(j, p) && !this.entre(j - a, p); }
  /** Buraco de cachorro no pé do muro, que gente grande também usa. */
  baixo() { const e = this.escolher(this.q.quintal.length > 4 ? this.q.quintal : this.q.rua, { min: 18, bom: (q) => !this.jaPassa(q) && this.reto(q) }); if (!e) return null; this.furo(e, 'baixo'); this.noLado('buraco_baixo', e); if (this.r.chance(0.4)) this.giz(e[0], e[2]); return { i: e[0] }; }
  grade() { const e = this.escolher(this.q.grade, { min: 10, bom: (q) => !this.jaPassa(q) && this.reto(q) }); if (!e) return null; this.furo(e, 'grade'); this.noLado('grade_serrada', e); return { i: e[0] }; }
  cobogo() { const e = this.escolher(this.q.cobogo, { min: 8 }); if (!e) return null; this.furo(e, 'cobogo'); this.noLado('cobogo_rompido', e); return { i: e[0] }; }
  /** A divisa inteira é de tábua, de quina a quina, e uma delas só está presa pelo prego de cima. */
  tabua() {
    let faixa = null; const e = this.escolher(this.q.quintal, { min: 16, provas: 24, bom: (q) => { const f = this.divisa(q); if (f) q.faixa = f; return !!f; } }); if (!e) return null; faixa = e.faixa; for (const [i, l, j] of faixa) { const meu = !!this.w(i, l); if (meu) this.poe(i, l, P.tabuas); else this.poe(j, OPOSTO[l], P.tabuas); if (meu && this.w(j, OPOSTO[l])) this.poe(j, OPOSTO[l], 0); this.desarmar(i, l, j); for (const c of [i * 4 + l, j * 4 + OPOSTO[l]]) this.s.muros?.delete(c); }
    const da = (n) => faixa.slice(n, -n).filter((q) => this.livre(q[0]) && this.livre(q[2])), meio = da(2).length ? da(2) : da(1), q = this.r.um(meio.length ? meio : faixa); /* longe da quina, onde o muro de lá esconde */ this.furo(q, 'tabua'); this.noLado('tabua_solta', q); return { i: q[0] };
  }
  /** O muro entre dois quintais, de ponta a ponta: 4 a 16 m, sem portão nem casa no meio. */
  divisa([i, l]) { const a = l % 2 ? TAM : 1, p = l % 2 ? 2 : 1, j0 = this.v(i, l), f = [[i, l, j0]]; const segue = (n) => { const c = i + n * a, j = j0 + n * a; return this.entre(c, l) === P.muro && this.ar(c) && this.ar(j) && !RUA[this.c.piso[c]] && !RUA[this.c.piso[j]] && !DEGRAU[this.c.piso[c]] && !DEGRAU[this.c.piso[j]] && this.desnivel(c, j) <= 0.6 ? [c, l, j] : null; }; const cruza = (n) => this.entre(i + n * a, p) || this.entre(j0 + n * a, p); let ok = 0; for (const s of [-1, 1]) for (let n = s; f.length <= 17; n += s) { if (cruza(s > 0 ? n - 1 : n)) { ok++; break; } const q = segue(n); if (!q) { if (this.entre(i + n * a, l)) return null; break; } if (s > 0) f.push(q); else f.unshift(q); } return ok && f.length >= 4 && f.length <= 16 ? f : null; }

  // ---- por cima -------------------------------------------------------------------------------------------------
  /** Prancha de laje a laje, com escada de mão para subir. */
  prancha() {
    const c1 = this.s.camadas[1]; if (!c1) return null; const l = []; for (const p of this.casas) { if (p.cobertura !== 'laje') continue; for (const i of this.dentroDe(p)) { if (!this.lajeLivre(i) || this.predioDe(i) !== p) continue; for (let d = 0; d < 4; d++) for (let n = 1; n <= 4; n++) { const j = this.anda(i, d, n); if (j < 0) break; const h = c1.altura[j]; if (h === h) { const o = this.predioDe(j); if (n > 1 && o && o !== p && this.lajeLivre(j) && Math.abs(h - c1.altura[i]) <= 0.55) l.push([i, d, j, n]); break; } if (this.com[j] || !this.semTeto(j)) break; } } }
    for (const [i, d, j, n] of this.r.embaralhar(l).sort((a, b) => a[3] - b[3]).slice(0, 24)) {
      if (!this.longe(i, 10)) continue; const a = this.subida(this.predioDe(i)), b = this.subida(this.predioDe(j), a); if (!a && !b) continue; const ha = c1.altura[i], hb = c1.altura[j]; this.abrirBeira(i, d); this.abrirBeira(j, OPOSTO[d]); for (let q = 1; q < n; q++) { const k = this.anda(i, d, q); c1.altura[k] = ha + ((hb - ha) * q) / n; c1.piso[k] = PISO.tabua_ponte; c1.comodo[k] = 0; c1.parede[k] = 0; c1.acab[k] = 0; } for (const e of [a, b]) if (e) this.escora(e); return { i };
    } return null;
  }
  noQuadro(i) { const x = i % TAM, z = (i / TAM) | 0; if (x < MARGEM || z < MARGEM || x >= TAM - MARGEM || z >= TAM - MARGEM) return false; const p = this.predioDe(i); return !!p && this.casas.includes(p); }
  dentroDe(p) { const l = []; for (let z = Math.max(p.z0 - this.Z0, MARGEM); z < Math.min(p.z1 - this.Z0, TAM - MARGEM); z++) for (let x = Math.max(p.x0 - this.X0, MARGEM); x < Math.min(p.x1 - this.X0, TAM - MARGEM); x++) l.push(z * TAM + x); return l; }
  anda(i, d, n) { let j = i; for (let q = 0; q < n && j >= 0; q++) j = this.v(j, d); return j; }
  lajeLivre(i) { const c = this.s.camadas[1]; if (!c || !(c.altura[i] === c.altura[i]) || c.comodo[i] || DEGRAU[c.piso[i]] || AGUA[c.piso[i]]) return false; for (const k in this.s.camadas) if (+k > 1) { const h = this.s.camadas[k].altura[i]; if (h === h) return false; } if (!this.emCima) { this.emCima = new Uint8Array(AREA); for (const o of this.s.objetos) if (o.k === 1 && o.lado === undefined) for (const q of this.pes(o)) this.emCima[q] = 1; } return !this.emCima[i]; }
  semTeto(i) { for (const k in this.s.camadas) if (+k > 0) { const h = this.s.camadas[k].altura[i]; if (h === h) return false; } return true; }
  abrirBeira(i, d) { const c = this.s.camadas[1], j = this.v(i, d); c.parede[i] &= ~(15 << (d * 4)); if (j >= 0) c.parede[j] &= ~(15 << (OPOSTO[d] * 4)); }
  /** Onde encostar a escada de mão: parede cega da casa, com a laje logo em cima e lugar para a pessoa passar ao lado. */
  subida(p, outra) {
    if (!p) return null; const c1 = this.s.camadas[1], l = []; for (const j of this.dentroDe(p)) { if (!this.lajeLivre(j) || this.predioDe(j) !== p) continue; for (let d = 0; d < 4; d++) { const i = this.v(j, d); if (!this.vazio(i) || this.com[i] || !this.semTeto(i) || this.temVao(i) || this.entre(i, OPOSTO[d]) !== P.parede) continue; const sobe = c1.altura[j] - this.alt[i]; if (sobe < 1.9 || sobe > 3.9) continue; const k = this.v(i, d); if (k < 0 || !this.livre(k) || this.com[k] || this.entre(i, d) || this.desnivel(i, k) > 0.5) continue; if (outra && outra.i === i) continue; l.push({ i, d: OPOSTO[d], j }); } } return l.length ? this.r.um(l) : null;
  }
  escora({ i, d, j }) { this.abrirBeira(j, OPOSTO[d]); this.largar('escada_mao', i, COSTAS.indexOf(d)); }
  /** Laje furada: sobe por fora, desce por dentro, e a porta da frente continua trancada. */
  laje() {
    const c1 = this.s.camadas[1]; if (!c1) return null; for (const p of this.r.embaralhar(this.casas)) {
      if (p.cobertura !== 'laje' || p.pisos !== 1 || p.estado === 'habitada') continue; const l = this.dentroDe(p).filter((i) => this.lajeLivre(i) && this.predioDe(i) === p && this.serve(i) && this.vazio(i) && !this.temVao(i) && [0, 1, 2, 3].filter((d) => this.lajeLivre(this.v(i, d)) && this.com[this.v(i, d)]).length === 4 && this.longe(i, 10)); if (!l.length) continue; const e = this.subida(p); if (!e) continue;
      const bom = l.filter((i) => [0, 1, 2, 3].some((d) => this.w(i, d) === P.parede)), i = this.r.um(bom.length ? bom : l), d = [0, 1, 2, 3].find((q) => this.w(i, q) === P.parede) ?? 0; c1.altura[i] = NaN; c1.piso[i] = 0; c1.parede[i] = 0; for (let q = 0; q < 4; q++) { const j = this.v(i, q); c1.parede[j] &= ~(15 << (OPOSTO[q] * 4)); } this.largar('escada_mao', i, COSTAS.indexOf(d)); this.escora(e); this.bilhete(i, 'laje'); return { i: e.i };
    } return null;
  }

  // ---- escondidas -----------------------------------------------------------------------------------------------
  /** Atrás do guarda-roupa do quarto, ou da estante da sala, da loja e do depósito, a parede está aberta. Quem olha o chão vê o risco dos pés do móvel. */
  armario() {
    const tapa = (c) => (/quarto|barraco/.test(c) ? 'guarda_roupa' : /sala|escritorio|deposito|loja|farmacia/.test(c) ? 'estante' : null);
    const cand = []; for (const o of this.s.objetos) { if ((o.tipo !== 'guarda_roupa' && o.tipo !== 'estante') || o.k !== 0) continue; const l = COSTAS[o.r], q = this.pes(o); if (q.length < 2 || !this.noQuadro(q[0])) continue; const f = OPOSTO[l]; for (const i of this.r.embaralhar(q)) { const j = this.v(i, l), fi = this.v(i, f); if (j < 0 || fi < 0 || this.entre(i, l) !== P.parede || !this.livre(j) || this.desnivel(i, j) > NIVEL || this.com[j] === this.com[i] || !this.serve(i)) continue; if (this.com[j] ? this.predioDe(j) === this.predioDe(i) || !this.serve(j) : RUA[this.c.piso[j]]) continue; const o2 = q.find((c) => c !== i); if (q.length !== 2 || !this.corre(i, o2, fi)) continue; cand.push([i, l, j, null, fi, o2]); break; } } /* o guarda-roupa que já está de costas para o vizinho, ou para o quintal */
    if (!cand.length) for (const [i0, l0, j0] of this.q.casas) for (const [i, l, j] of [[i0, l0, j0], [j0, OPOSTO[l0], i0]]) { if (!tapa(this.comodoDe(i).tipo)) continue; const a = l % 2 ? TAM : 1, f = OPOSTO[l]; for (const s of [a, -a]) { const k = i + s, fi = this.v(i, f), fk = this.v(k, f); if (this.com[k] !== this.com[i] || this.entre(k, l) !== P.parede || !this.passaLivre(i, s) || this.temVao(i) || this.temVao(k) || fi < 0 || fk < 0 || !this.livre(fi) || !this.livre(fk) || this.entre(i, f) || this.entre(k, f) || !this.cedeu(i) || !this.cedeu(k) || !this.corre(i, k, fi)) continue; cand.push([i, l, j, k, fi, k]); } }
    const e = this.escolher(cand, { min: 12, longe: 8 }); if (!e) return null; const [i, l, j, k, fi, o2] = e, c = Math.min(i, k ?? i); this.coisa[2 * o2 - i] = 1; this.romper(e); this.furo(e, 'armario'); if (k === null) { if (!this.coisa[fi]) this.largar('risco_piso', fi, COSTAS.indexOf(l)); this.giz(fi, i); this.esconderijo(j); return { i }; } const movel = tapa(this.comodoDe(i).tipo), velho = this.s.objetos.find((o) => o.tipo === movel && o.k === 0 && this.com[this.i(o)] === this.com[i]); if (velho) { for (const q of this.pes(velho)) { this.sol[q] = 0; this.coisa[q] = 0; } this.fora.add(velho); }
    this.planta.objeto(movel, this.X0 + (c % TAM), this.Z0 + ((c / TAM) | 0), 0, COSTAS.indexOf(l), velho?.variante === undefined ? {} : { variante: velho.variante }); for (const q of [i, k]) { this.sol[q] = 1; this.coisa[q] = 1; } if (!this.coisa[fi]) this.largar('risco_piso', fi, COSTAS.indexOf(l)); this.giz(fi, i); this.esconderijo(j); return { i };
  }
  /** O guarda-roupa que ocupa i e k sai da frente de i? Ou corre um metro de lado (vaga encostada na parede), ou vem um metro para dentro do quarto e se entra por trás dele. Sempre com chão livre para quem empurra. */
  corre(i, k, fi) {
    const s = k - i, f = fi - i, chao = (...l) => l.every((c) => this.com[c] === this.com[i] && this.livre(c) && this.desnivel(c, i) <= NIVEL), vai = (a, d) => this.passaLivre(a, d), n = k + s, m = i - s; if (!chao(fi, fi + s) || !vai(fi, s)) return false;
    return (chao(n) && vai(k, s)) || (chao(fi + f, fi + s + f, m, m + f) && vai(fi, f) && vai(fi + s, f) && vai(i, -s) && vai(m, f) && vai(m + f, f));
  }
  passaLivre(i, s) { const l = Math.abs(s) === 1 ? (s > 0 ? 1 : 3) : s > 0 ? 2 : 0; return !this.entre(i, l); }
  /** Livre, ou ocupada só pelo guarda-roupa que vai mudar de lugar. */
  cedeu(i) { return this.vazio(i); }
  /** Tijolo assentado sem massa: por fora é muro; com alavanca, cede. */
  tijolo() { const e = this.escolher(this.q.quintal, { min: 24, bom: (q) => !this.jaPassa(q) && this.reto(q) && this.vazio(q[0]) && this.vazio(q[2]) }); if (!e) return null; this.noLado('tijolo_solto', e); const [perto, la] = this.r.chance(0.5) ? [e[0], e[2]] : [e[2], e[0]]; this.giz(perto, la); this.esconderijo(la); return { i: e[0] }; }
  esconderijo(i) { const c = this.aoLado(i, 3); if (c >= 0) this.largar(this.r.um(['mochila_largada', 'mala_aberta', 'mochila_largada']), c); this.bilhete(i, 'esconderijo'); }
}
