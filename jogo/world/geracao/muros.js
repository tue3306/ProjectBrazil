// Muros de um setor pronto, pela regra do lote brasileiro: um limite tem um muro só, a sobra de terreno vai para um vizinho,
// e todo quintal tem saída que se enxerga de cima, sem entrar na casa: portão para a rua, corredor com portãozinho, beco ou buraco no muro.
// Só nos mundos do mapa novo. Roda depois de tudo, com sorteio próprio: o que já existia não muda de lugar nem de número; coisa nova entra no fim da lista.
import { TAM, AREA, DX, DZ, OPOSTO, PAREDE as P, PAREDES, PISO, PISOS, DEGRAU, PE_DIREITO } from '../tabelas.js';
import { versaoDe } from '../mapas.js';
import { Sorteio, mistura } from '../../core/sementes.js';
import { solidos, alcance, entradaDe } from './validar.js';
import { beiras } from './passagem.js';
const DI = [-TAM, 1, TAM, -1], COSTAS = [0, 3, 2, 1]; // COSTAS: lado da parede atrás do objeto, por quarto de volta
const ANDA = PAREDES.map((p) => !!p.anda), FORCA = { [P.portao]: 9, [P.muro]: 6, [P.tabuas]: 5, [P.zinco]: 4, [P.grade]: 3, [P.mureta]: 2, [P.cerca]: 1, [P.guarda_corpo]: 1 };
const lista = (...l) => { const a = new Uint8Array(16); for (const t of l) a[t] = 1; return a; };
/** De terreno: o que separa lote. Cheio: tapa a vista e a passagem. De casa: parede de prédio e o que se abre nela. */
const MURO = lista(P.muro, P.tabuas, P.zinco, P.grade, P.mureta, P.cerca), CHEIO = lista(P.muro, P.tabuas, P.zinco, P.grade), CASA = lista(P.parede, P.janela, P.porta, P.vao, P.cobogo, P.vidro), CEGA = lista(P.parede, P.muro, P.tabuas, P.zinco, P.cobogo), COM_ACAB = lista(P.muro, P.mureta), VAO = lista(P.portao, P.quebrada), TERRENO = lista(P.muro, P.tabuas, P.zinco, P.grade, P.mureta, P.cerca, P.portao, P.quebrada);
const PISTA = PISOS.map((n) => /^asfalto|^faixa_/.test(n)), DEGRAUS = PISOS.map((n) => n.startsWith('degrau')), AGUA = PISOS.map((n) => n.startsWith('agua'));
/** Papel, cano e tralha que ficam presos na parede: sem ela, mudam de lado ou saem. */
const PRESO = new Set(['cartaz', 'lambe_lambe', 'cartaz_festa', 'medidores', 'cano_parede', 'azulejo_remendo', 'ar_velho', 'quadro', 'oratorio', 'tapume', 'numero_casa', 'cacos_muro']);
/** Por onde é natural abrir a porta dos fundos. */
/** Para onde o pátio abre a boca larga: lugar de passagem, nunca quarto nem banheiro. */
const BOCA = { corredor: 9, hall: 9, passagem: 9, galpao: 8, loja: 7, garagem: 7, varanda: 7, recepcao: 6, patio: 6, area_servico: 5, cozinha: 5, deposito: 5, oficina: 5, sala: 4, barraco: 3, quarto: -9, quarto_crianca: -9, banheiro: -9, hotel_quarto: -9 };
const GOSTO = { cozinha: 10, area_servico: 10, corredor: 8, deposito: 8, garagem: 7, estoque: 8, copa: 8, barraco: 6, sala: 5, escada: 4, oficina: 6, escritorio: 3, quarto: 1.5, quarto_crianca: 1, banheiro: 0.2 };

/** Desnível que se vence andando, com folga: as alturas ainda são arredondadas depois daqui e o passo do jogo é 0,80 cravado. */
const VENCE = DEGRAU - 0.04, SOBE = DEGRAU + 0.0001; /* SOBE é o passo inteiro: serve para ler o que já existe, não para abrir passagem nova */
export function arrumarMuros(planta, dados, base) { if (versaoDe(dados) < 2 || !planta.s.camadas[0]) return null; return new Muros(planta, dados, base).fazer(); }

/** Segunda olhada, com o setor já vistoriado: o degrau cavado na frente de uma porta pode ter partido um corredor. */
export function religarQuintais(planta, dados, base) { if (versaoDe(dados) < 2 || !planta.s.camadas[0]) return null; const m = new Muros(planta, dados, base); m.sobras(); m.becos(); m.saidas(true); m.patios(); m.frentes(); m.portasTolas(); m.mostrarSaida(); if (m.fora.size) planta.s.objetos = planta.s.objetos.filter((o) => !m.fora.has(o)); return m.conta; }

/** Terceira olhada, depois das passagens: a tábua solta e o muro que o carro derrubou também mostram saída, e o vizinho de quem as ganhou pode passar por ele. */
export function saidasAVista(planta, dados, base) { if (versaoDe(dados) < 2 || !planta.s.camadas[0]) return null; const m = new Muros(planta, dados, base); m.colados(); m.avulsos(); m.mostrarSaida(); if (m.fora.size) planta.s.objetos = planta.s.objetos.filter((o) => !m.fora.has(o)); return m.conta; }

export class Muros {
  constructor(planta, dados, base) { const s = planta.s, c = s.camadas[0]; Object.assign(this, { planta, dados, s, c, par: c.parede, alt: c.altura, com: c.comodo, X0: planta.x0, Z0: planta.z0, sorte: new Sorteio(mistura(base, 'muros')), base, fora: new Set(), conta: {} }); this.antes = c.parede.slice(); this.portas = new Map(); for (const o of s.objetos) if (o.k === 0 && o.lado !== undefined) this.portas.set(this.i(o) * 4 + o.lado, o); }
  fazer() {
    const presas = this.presas(); this.naRua(); this.umLimite(); this.vaos(); this.casaNoLote(); this.sobras(); this.saidas(); this.umDono(); this.pontas(); this.becos(); this.pontas(); this.umDono(); this.sobras(); this.saidas(); this.patios(); this.frentes(); this.arrebentado(); this.avulsos(); this.pendurados(); 
    if (this.fora.size) this.s.objetos = this.s.objetos.filter((o) => !this.fora.has(o)); this.soltar(presas); return this.conta;
  }
  soma(n, q = 1) { this.conta[n] = (this.conta[n] || 0) + q; }
  i(o) { return (o.z - this.Z0) * TAM + o.x - this.X0; }
  w(i, l) { return (this.par[i] >> (l * 4)) & 15; }
  poe(i, l, t) { this.par[i] = (this.par[i] & ~(15 << (l * 4))) | (t << (l * 4)); }
  /** Célula do outro lado, ou -1 fora do setor. */
  v(i, l) { const x = i % TAM; return (l === 1 && x === TAM - 1) || (l === 3 && x === 0) || (l === 0 && i < TAM) || (l === 2 && i >= AREA - TAM) ? -1 : i + DI[l]; }
  ha(i) { return this.alt[i] === this.alt[i]; }
  ar(i) { return i >= 0 && this.ha(i) && !this.com[i]; }
  desnivel(i, j) { return Math.abs(this.alt[i] - this.alt[j]); }
  /** O que há no limite, dos dois lados. */
  entre(i, l) { const j = this.v(i, l); return this.w(i, l) || (j >= 0 ? this.w(j, OPOSTO[l]) : 0); }
  passa(i, l) { const j = this.v(i, l); return j >= 0 && ANDA[this.w(i, l)] && ANDA[this.w(j, OPOSTO[l])]; }
  predioDe(i) { const m = this.s.comodos[this.com[i]]; return m ? this.s.predios[m.predio] : null; }
  dado(i, n) { return mistura(this.base, 'muro', i, n) / 4294967296; }
  /** Tira o muro de um lado só da célula, com o portão que houver. */
  tira(i, l) { if (i < 0) return; const o = this.portas.get(i * 4 + l); if (o) { this.fora.add(o); this.portas.delete(i * 4 + l); } this.poe(i, l, 0); }
  tiraDosDois(i, l) { const j = this.v(i, l); if (TERRENO[this.w(i, l)]) this.tira(i, l); if (j >= 0 && TERRENO[this.w(j, OPOSTO[l])]) this.tira(j, OPOSTO[l]); }
  /** Janela ou porta que deu de cara com outra parede vira parede. */
  cega(i, l) { this.tira(i, l); this.poe(i, l, P.parede); }

  // ---- 0. rua nova que cortou um lote: o muro que ficou no asfalto ou na calçada sai -------------------------------
  naRua() { const rua = (i) => i >= 0 && this.ar(i) && (PISTA[this.c.piso[i]] || this.c.piso[i] === PISO.calcada); for (let i = 0; i < AREA; i++) { if (!rua(i)) continue; const pista = PISTA[this.c.piso[i]]; for (const l of [1, 2]) { const j = this.v(i, l), w = this.entre(i, l); if (w && rua(j) && (pista || PISTA[this.c.piso[j]] || this.c.piso[j] === PISO.calcada) && (MURO[w] || w === P.portao)) { this.tiraDosDois(i, l); this.soma('na_rua'); } } } }

  // ---- 1. um limite, um muro ------------------------------------------------------------------------------------
  umLimite() {
    // corridas de muro dobrado: fica o lado mais forte da corrida inteira, para o muro não trocar de dono a cada metro
    for (const l of [1, 2]) for (let a = 0; a < TAM; a++) for (let b = 0; b < TAM; b++) {
      const cel = (n) => (l === 1 ? n * TAM + a : a * TAM + n), dobro = (n) => { if (n >= TAM) return false; const i = cel(n), j = this.v(i, l); if (j < 0 || !this.ar(i) || !this.ar(j)) return false; const p = this.w(i, l), q = this.w(j, OPOSTO[l]); return !!p && !!q && (MURO[p] || p === P.portao || CASA[p] || p === P.quebrada) && (MURO[q] || q === P.portao || CASA[q] || q === P.quebrada); };
      if (!dobro(b)) continue; let fim = b, eu = 0, outro = 0; while (dobro(fim)) { const i = cel(fim), j = i + DI[l]; eu += FORCA[this.w(i, l)] || 5; outro += FORCA[this.w(j, OPOSTO[l])] || 5; const d = this.alt[i] - this.alt[j]; if (Math.abs(d) > 0.5) { if (d > 0) eu += 20; else outro += 20; } fim++; }
      for (let n = b; n < fim; n++) { const i = cel(n), j = i + DI[l], p = this.w(i, l), q = this.w(j, OPOSTO[l]); const meu = p === P.portao ? true : q === P.portao ? false : eu >= outro; if (meu) this.tira(j, OPOSTO[l]); else this.tira(i, l); this.soma('dobrado'); } b = fim;
    }
    // muro encostado em casa: a parede da casa já separa. Casa com casa: cada uma guarda a sua, mas sem janela nem porta para o tijolo do vizinho.
    for (let i = 0; i < AREA; i++) for (const l of [1, 2]) {
      const j = this.v(i, l); if (j < 0) continue; const p = this.w(i, l), q = this.w(j, OPOSTO[l]); if (!p || !q || !this.ha(i) || !this.ha(j)) continue; const di = !!this.com[i], dj = !!this.com[j]; if (!di && !dj) continue;
      if (di !== dj) { const [d, dl, f, fl, td, tf] = di ? [i, l, j, OPOSTO[l], p, q] : [j, OPOSTO[l], i, l, q, p]; if (!(MURO[tf] || tf === P.portao || CASA[tf])) continue; const teto = this.alt[d] + PE_DIREITO * (this.predioDe(d)?.pisos || 1); if (this.alt[f] > teto - 1.2 && MURO[tf]) continue; /* quintal na altura do telhado de baixo: o muro é o parapeito */ if (CASA[td]) this.tira(f, fl); else if ((FORCA[tf] || 0) > (FORCA[td] || 0)) this.tira(d, dl); else this.tira(f, fl); this.soma('colado'); continue; }
      const A = this.s.comodos[this.com[i]].predio, B = this.s.comodos[this.com[j]].predio; if (A === B) continue; for (const [e, el, r, t] of [[i, l, j, q], [j, OPOSTO[l], i, p]]) { const eu = this.w(e, el), alto = this.alt[r] + PE_DIREITO * (this.predioDe(r)?.pisos || 1), piso = this.alt[e]; if (this.alt[r] > piso + 1.2 || alto < piso + 1.6) continue; if (eu === P.janela && CEGA[t]) { this.cega(e, el); this.soma('janela'); } else if ((eu === P.porta || eu === P.vao) && !ANDA[t]) { this.cega(e, el); this.soma('porta'); } }
    }
  }

  // ---- 2. buracos: vão de 1 a 3 m no meio do muro -----------------------------------------------------------------
  /** Muro que cai deixa entulho; o resto se fecha. Vão ao lado de portão ganha a folha que falta. */
  vaos() {
    for (const l of [0, 3]) for (let a = 0; a < TAM; a++) {
      const cel = (n) => (l === 0 ? a * TAM + n : n * TAM + a), trecho = (n) => { if (n < 0 || n >= TAM) return 0; const i = cel(n), j = this.v(i, l); return j < 0 || !this.ar(i) || !this.ar(j) ? 0 : this.entre(i, l); }; const cruza = (n) => { if (n <= 0 || n >= TAM) return 0; const i = cel(n), t = l === 0 ? 3 : 0, j = this.v(i, l); return (this.ar(i) && this.entre(i, t)) || (j >= 0 && this.entre(j, t)); };
      for (let n = 1; n < TAM; n++) {
        const t0 = trecho(n - 1); if (!t0 || !(MURO[t0] || t0 === P.portao) || trecho(n)) continue; let larg = 0, fim = 0; for (let q = 0; q < 4 && n + q < TAM; q++) { if (q && cruza(n + q)) { larg = q; fim = 0; break; } const t = trecho(n + q); if (t) { larg = q; fim = t; break; } } if (!larg || larg > 3 || cruza(n)) continue; if (fim && !(MURO[fim] || fim === P.portao)) continue;
        const cs = Array.from({ length: larg }, (_, q) => cel(n + q)); if (cs.some((i) => { const j = this.v(i, l); return j < 0 || !this.ar(i) || !this.ar(j) || this.desnivel(i, j) > VENCE || DEGRAUS[this.c.piso[i]] || DEGRAUS[this.c.piso[j]] || PISTA[this.c.piso[i]] || PISTA[this.c.piso[j]]; })) continue;
        const lado = cel(n - 1), k = t0 === P.portao || fim === P.portao; this.fechar(cs, l, lado, k ? P.portao : t0, k ? cel(t0 === P.portao ? n - 1 : n + larg) : -1);
      }
    }
  }
  fechar(cs, l, vizinha, t, portao) {
    const dono = (i) => { const j = this.v(i, l); return this.w(i, l) ? [i, l] : [j, OPOSTO[l]]; }; // o vão fica na mesma célula em que está o muro ao lado
    if (t === P.portao) { const [e, el] = dono(portao), o = this.portas.get(e * 4 + el); if (!o) return; for (const i of cs) { const c = el === l ? i : this.v(i, l); this.portao(c, el, o.tipo, { aberta: true }); } this.soma('folha', cs.length); return; }
    const [m, ml] = dono(vizinha); if (cs.length === 1 && this.dado(cs[0], l) < 0.62) { for (const i of cs) { const c = ml === l ? i : this.v(i, l); this.poe(c, ml, t); if (!this.temMuro(c, ml)) this.c.acab[c] = this.c.acab[m]; } this.soma('fechado', cs.length); return; }
    for (const i of cs) this.derrubar(ml === l ? i : this.v(i, l), ml, t === P.muro); this.soma('caido', cs.length);
  }
  temMuro(i, menos) { for (let l = 0; l < 4; l++) if (l !== menos && this.w(i, l)) return true; return false; }
  /** Trecho caído: o muro acaba em dente, com o tijolo no chão dos dois lados. Separa os terrenos, mas passa. Cerca e grade só somem. */
  derrubar(c, l, muro) { const j = this.v(c, l); this.tiraDosDois(c, l); this.poe(c, l, P.quebrada); if (muro) for (const i of [c, j]) if (i >= 0 && !AGUA[this.c.piso[i]] && !DEGRAUS[this.c.piso[i]]) this.c.piso[i] = PISO.entulho; }
  fenda(i, l) { return this.entre(i, l) === P.quebrada; }
  portao(i, l, tipo = 'portao_ferro', extra = {}) { const j = this.v(i, l); if (j >= 0) this.tira(j, OPOSTO[l]); this.tira(i, l); const x = this.X0 + (i % TAM), z = this.Z0 + ((i / TAM) | 0), o = this.planta.porta(x, z, 0, l, tipo, extra); if (o) this.portas.set(i * 4 + l, o); return o; }

  // ---- 3. terreiros: os pedaços de chão aberto que os muros separam ------------------------------------------------
  terreiros() {
    const de = new Int32Array(AREA).fill(-1), l = []; for (let a = 0; a < AREA; a++) {
      if (de[a] >= 0 || !this.ar(a)) continue; const t = { n: l.length, cel: [a], x0: TAM, z0: TAM, x1: 0, z1: 0, rua: false, agua: 0, beira: 0, aberto: 0, muro: 0 }; de[a] = t.n; for (let q = 0; q < t.cel.length; q++) { const i = t.cel[q], x = i % TAM, z = (i / TAM) | 0; if (x < t.x0) t.x0 = x; if (x >= t.x1) t.x1 = x + 1; if (z < t.z0) t.z0 = z; if (z >= t.z1) t.z1 = z + 1; const p = this.c.piso[i]; if (PISTA[p] || p === PISO.calcada) t.rua = true; if (AGUA[p]) t.agua++; for (let d = 0; d < 4; d++) { const j = this.v(i, d); if (j < 0) { const w = this.w(i, d); if (ANDA[w]) t.aberto += w === P.portao ? 9 : 1; continue; } if (de[j] === t.n) continue; if (de[j] >= 0 || !this.ar(j) || this.entre(i, d) || this.fenda(i, d) || this.desnivel(i, j) > VENCE) { t.beira++; if (this.entre(i, d) || this.com[j] || this.fenda(i, d)) t.muro++; continue; } de[j] = t.n; t.cel.push(j); } } if (t.aberto > 3) t.rua = true; l.push(t);
    }
    for (const t of l) { t.larga = t.cel.length >= 9 && t.cel.some((i) => { for (let b = 0; b < 3; b++) for (let a = 0; a < 3; a++) { const j = i + b * TAM + a; if (j >= AREA || (i % TAM) + a >= TAM || de[j] !== t.n) return false; } return true; }); if (!t.rua) t.dono = this.donoDe(t); t.coberto = !t.rua && t.cel.every((i) => !this.livreDeLaje(i)); }
    return { de, l };
  }
  /** O prédio em cujo lote o terreiro está. */
  donoDe(t) { let m = null, mv = 0.6; for (const p of this.s.predios) { const r = p.lote || p, x0 = r.x0 - this.X0, z0 = r.z0 - this.Z0, x1 = r.x1 - this.X0, z1 = r.z1 - this.Z0; if (t.x1 <= x0 || t.x0 >= x1 || t.z1 <= z0 || t.z0 >= z1) continue; let n = 0; for (const i of t.cel) { const x = i % TAM, z = (i / TAM) | 0; if (x >= x0 && x < x1 && z >= z0 && z < z1) n++; } n /= t.cel.length; if (n > mv) { mv = n; m = p; } } return m; }
  /** Os limites de um terreiro: [célula, lado, vizinha, o que há]. */
  *beira(t, de) { for (const i of t.cel) for (let l = 0; l < 4; l++) { const j = this.v(i, l); if (j >= 0 && de[j] !== t.n) yield [i, l, j, this.entre(i, l)]; } }
  /** Casa com muro próprio dentro de um lote já murado: o de dentro sobra, o quintal é um só. */
  casaNoLote() {
    const { de, l } = this.terreiros(); for (const t of l) { if (t.rua || !t.dono) continue; const r = t.dono.lote || t.dono, viz = new Map(); for (const [i, d, j, w] of this.beira(t, de)) if (w && de[j] >= 0) (viz.get(de[j]) || viz.set(de[j], []).get(de[j])).push([i, d]);
      for (const [n, e] of viz) { const q = l[n]; if (q.rua || (q.dono && q.dono !== t.dono) || q.x0 + this.X0 > r.x0 || q.z0 + this.Z0 > r.z0 || q.x1 + this.X0 < r.x1 || q.z1 + this.Z0 < r.z1) continue; for (const [i, d] of e) this.tiraDosDois(i, d); this.soma('muro_no_lote', e.length); } }
  }

  /** Faixa de 1 ou 2 m que sobrou entre dois lotes: entra no quintal que encosta mais nela. Corredor de casa (parede de um lado) fica como está. */
  sobras() {
    const { de, l } = this.terreiros(); for (const t of l) {
      if (t.larga || t.rua || t.coberto || t.agua || t.cel.length < 2) continue; let muro = 0, casa = 0, todas = 0; const viz = new Map(), mexe = !t.cel.some((i) => this.temPorta(i) || DEGRAUS[this.c.piso[i]] || !this.livreDeLaje(i)); for (const [i, d, j, w] of this.beira(t, de)) { todas++; if (this.com[j]) casa++; if (!MURO[w] && w !== P.quebrada) continue; muro++; if (de[j] >= 0 && !l[de[j]].rua && !l[de[j]].coberto && (this.desnivel(i, j) <= VENCE || (mexe && this.desnivel(i, j) < 3))) (viz.get(de[j]) || viz.set(de[j], []).get(de[j])).push([i, d]); }
      if (muro < todas * 0.5 || casa > todas * 0.25) continue; let m = null; for (const [n, e] of viz) if (!m || e.length > m.length || (e.length === m.length && l[n].cel.length > 0 && e[0][0] < m[0][0])) m = e; if (!m || m.length < Math.max(2, todas * 0.15)) continue; if (m.some(([i, d]) => this.desnivel(i, this.v(i, d)) > VENCE)) { const y = new Map(m.map(([i, d]) => [i, this.alt[this.v(i, d)]])); for (const i of t.cel) { let q = null, qd = 99; for (const [j, h] of y) { const e = Math.abs((i % TAM) - (j % TAM)) + Math.abs(((i / TAM) | 0) - ((j / TAM) | 0)); if (e < qd) { qd = e; q = h; } } this.alt[i] = q; } } for (const [i, d] of m) this.tiraDosDois(i, d); this.soma('sobra_dada');
    }
  }

  // ---- 4. saída para todo mundo -----------------------------------------------------------------------------------
  /** Terreiros a que se chega pela rua sem entrar em casa nenhuma. liga: vizinhos com passagem aberta entre eles. */
  porFora({ de, l }) {
    const liga = l.map(() => new Set()), v = new Uint8Array(l.length), f = []; for (const t of l) for (const [i, d, j] of this.beira(t, de)) if (de[j] >= 0 && this.passa(i, d) && this.desnivel(i, j) <= VENCE) liga[t.n].add(de[j]);
    const espalha = (n) => { if (!v[n]) { v[n] = 1; f.push(n); } while (f.length) for (const q of liga[f.pop()]) if (!v[q]) { v[q] = 1; f.push(q); } }; for (const t of l) if (t.rua) espalha(t.n); return { liga, v, espalha };
  }
  saidas(denovo) {
    const m = this.terreiros(), { de, l } = m, { v, espalha } = this.porFora(m); if (l.every((t) => v[t.n] || t.coberto)) return; const sol = solidos(this.s, this.dados)[0] || new Uint8Array(AREA);
    // de quem já tem saída para quem não tem, sempre pela ligação mais natural
    const pares = new Map(); for (const t of l) { if (v[t.n] || t.coberto || t.agua === t.cel.length || t.muro < t.beira * 0.7) continue; for (const [i, d, j, w] of this.beira(t, de)) { if (de[j] < 0 || this.desnivel(i, j) > VENCE || CASA[w]) continue; const c = `${t.n} ${de[j]}`; let p = pares.get(c); if (!p) pares.set(c, (p = { t, o: l[de[j]], e: [] })); p.e.push([i, d, j, w]); } }
    const lista = [...pares.values()]; for (const p of lista) p.preco = this.preco(p, sol); lista.sort((a, b) => a.preco - b.preco || a.t.n - b.t.n || a.o.n - b.o.n);
    for (;;) { const p = lista.find((q) => !v[q.t.n] && v[q.o.n] && !q.fora); if (!p) break; if (this.ligar(p, sol)) espalha(p.t.n); else p.fora = true; }
    // barranco alto: escadinha apertada entre as casas, ou o pátio sobe (desce) para o nível da viela
    const preso = (t) => !v[t.n] && !t.coberto && t.agua !== t.cel.length && t.muro >= t.beira * 0.7; for (let fez = true; fez;) { fez = false; for (const t of l) { if (!preso(t)) continue; const e = [...this.beira(t, de)].filter(([, , j, w]) => de[j] >= 0 && v[de[j]] && !CASA[w] && !(w === P.guarda_corpo && DEGRAUS[this.c.piso[j]])); if (e.length && (this.escadinha(t, e, de, sol) || this.nivelar(t, e, sol) || this.escadaria(l, e, de, sol))) { espalha(t.n); fez = true; } } }
    if (!denovo) { let fez = false; for (const t of l) if (preso(t) && (this.desfazerEscada(t) || this.baixarEscada(t, de))) fez = true; if (fez) return this.saidas(true); }
    // fundo de lote na divisa do setor, sem outro lado para sair: portão para o terreno de lá
    for (const t of l) { if (!preso(t)) continue; let m = null, mn = -1; for (const i of t.cel) for (let d = 0; d < 4; d++) { if (this.v(i, d) >= 0 || !MURO[this.w(i, d)]) continue; const n = this.dado(i, 53 + d) - (sol[i] ? 1 : 0); if (n > mn) { mn = n; m = [i, d]; } } if (m) { this.portao(m[0], m[1], 'portao_ferro', { aberta: this.dado(m[0], 3) < 0.4 }); this.limpar(m[0], -1, sol); espalha(t.n); this.soma('portao_na_divisa'); } }
    // poço de luz entre casas: não há por onde abrir para fora, então ao menos uma casa abre a porta para ele
    const dentro = this.andar(); for (const t of l) { if (v[t.n] || t.coberto || dentro[t.cel[0]] || t.agua === t.cel.length) continue; const casas = [...this.beira(t, de)].filter((e) => this.com[e[2]]); if (casas.length) this.abrirPorta(casas, { v: dentro, sol }); }
  }
  preco({ t, o, e }, sol) { const livre = e.some(([i, , j]) => !sol[i] && !sol[j]); const n = t.dono && o.dono === t.dono ? 1 : o.rua ? (e.some(([, , j]) => this.c.piso[j] === PISO.calcada || PISTA[this.c.piso[j]]) ? 0 : 0.6) : o.dono ? 3 : 2.2; return n + (livre ? 0 : 1) - Math.min(0.9, e.length * (t.larga ? 0.02 : 0.12)) + this.dado(t.cel[0], 31 + (o.cel[0] & 1023)) * 0.3; }
  ligar({ t, o, e }, sol) {
    if (!t.larga && !t.dono && !o.rua) { const q = e.filter(([i, , j]) => this.desnivel(i, j) <= VENCE); if (q.length) { for (const [i, d] of q) this.tiraDosDois(i, d); this.soma('sobra_junta'); return true; } }
    const irmaos = t.dono && t.dono === o.dono; if (o.rua || irmaos || this.dado(t.cel[0], 17) < 0.4) return this.abrirPortao(e, t.dono, sol, !o.rua) || this.abrirBuraco(e, sol); return this.abrirBuraco(e, sol) || this.abrirPortao(e, t.dono, sol, true);
  }
  /** Porta de casa que dá para esta célula: o chão ali não pode mudar de altura. */
  temPorta(i) { for (let l = 0; l < 4; l++) { const j = this.v(i, l); if (j >= 0 && this.com[j] && this.passa(i, l) && this.desnivel(i, j) <= VENCE) return true; } return false; }
  livreDeLaje(i) { for (const k in this.s.camadas) if (+k > 0) { const h = this.s.camadas[k].altura[i]; if (h === h) return false; } return true; }
  /** Degraus de cimento de uma célula cada, da viela até o chão do pátio, em fila encostada na parede. */
  escadinha(t, e, de, sol) {
    let m = null; for (const [i0, d, j0] of e) {
      const h = this.alt[j0] - this.alt[i0], n0 = Math.max(1, Math.ceil(Math.abs(h) / (DEGRAU - 0.02)) - 1); for (let n = n0; n < n0 + 3 && n <= 8 && n <= t.cel.length; n++) {
      const livre = (i) => de[i] === t.n && !PISTA[this.c.piso[i]] && !this.temPorta(i) && !DEGRAUS[this.c.piso[i]] && this.livreDeLaje(i), anda = (i, c) => { if (!livre(i) || c.includes(i)) return null; const q = [...c, i]; if (q.length === n) return this.inteiro(t, q, i0, j0, h, n) ? q : null; for (const l of [OPOSTO[d], (d + 1) & 3, (d + 3) & 3]) { const j = this.v(i, l); if (j < 0 || this.entre(i, l)) continue; const r = anda(j, q); if (r) return r; } return null; };
      const c = anda(i0, []); if (!c) continue; const nota = n * 1.2 + c.filter((i) => sol[i]).length + (DEGRAUS[this.c.piso[j0]] ? 1.5 : 0) + this.dado(i0, 41); if (!m || nota < m.nota) m = { nota, c, i0, d, j0, h, n }; break; }
    } if (!m) return false; const y = this.alt[m.j0]; this.abrirLado(m.i0, m.d); m.c.forEach((i, q) => { this.limpar(i, -1, sol); this.alt[i] = y - (m.h * (q + 1)) / (m.n + 1); this.c.piso[i] = PISO.degrau_cimento; (this.meus ??= new Set()).add(i); }); this.taparJanelas(m.c); this.soma('escadinha'); return true;
  }
  /** A mesma escadinha, cavada do lado de fora, quando o pátio não tem espaço para ela. */
  escadaria(l, e, de, sol) { const por = new Map(); for (const [i, d, j, w] of e) (por.get(de[j]) || por.set(de[j], []).get(de[j])).push([j, OPOSTO[d], i, w]); for (const [n, q] of por) if (this.escadinha(l[n], q, de, sol)) return true; return false; }
  /** Com esses degraus, o resto do pátio continua inteiro e ligado? */
  inteiro(t, c, i0, j0, h, n) { const y = (i) => { const q = c.indexOf(i); return q < 0 ? this.alt[i] : this.alt[j0] - (h * (q + 1)) / (n + 1); }, v = new Set([i0]), f = [i0]; const meu = new Set(t.cel); while (f.length) { const i = f.pop(); for (let l = 0; l < 4; l++) { const j = this.v(i, l); if (j < 0 || !meu.has(j) || v.has(j) || this.entre(i, l) || Math.abs(y(i) - y(j)) > VENCE) continue; v.add(j); f.push(j); } } return v.size === meu.size; }
  abrirLado(i, d) { const j = this.v(i, d); if (this.entre(i, d) === P.portao) return; this.tira(i, d); if (j >= 0) this.tira(j, OPOSTO[d]); }
  /** Escada de laje com o pé num pátio fechado: ninguém sobe por ela, e ela ainda tapa o único caminho. Sai, e a beira da laje ganha guarda-corpo. */
  desfazerEscada(t) {
    const g = t.cel.filter((i) => DEGRAUS[this.c.piso[i]]); if (!g.length || g.length === t.cel.length || g.some((i) => this.meus?.has(i))) return false; const chao = t.cel.filter((i) => !DEGRAUS[this.c.piso[i]]), dist = (a, b) => Math.abs((a % TAM) - (b % TAM)) + Math.abs(((a / TAM) | 0) - ((b / TAM) | 0)); for (const i of g) { const p = chao.reduce((m, c) => (dist(c, i) < dist(m, i) ? c : m), chao[0]); this.alt[i] = this.alt[p]; this.c.piso[i] = this.c.piso[p]; for (let l = 0; l < 4; l++) { const j = this.v(i, l); if (this.w(i, l) === P.guarda_corpo) this.poe(i, l, 0); if (j >= 0 && this.w(j, OPOSTO[l]) === P.guarda_corpo) this.poe(j, OPOSTO[l], 0); } }
    const s = this.s, em = new Set(t.cel), cima = s.camadas[1]; s.pontos = s.pontos.filter((p) => { if (p.tipo !== 'escada' || p.k !== 0) return true; const i = this.i(p); if (!em.has(i)) return true; for (let n = 3; cima && n < 5; n++) { const x = p.x - this.X0 + DX[p.lado] * n, z = p.z - this.Z0 + DZ[p.lado] * n, j = z * TAM + x; if (x < 0 || z < 0 || x >= TAM || z >= TAM || cima.altura[j] !== cima.altura[j]) continue; const l = OPOSTO[p.lado]; if (!((cima.parede[j] >> (l * 4)) & 15)) cima.parede[j] |= P.guarda_corpo << (l * 4); break; } return false; }); this.soma('escada_inutil'); return true;
  }
  /** Escada de fora que sobe para a laje dentro do único corredor: o patamar tampa a passagem. Os degraus descem para ligar a rua ao pátio, e a laje fecha a beira. */
  baixarEscada(t, de) {
    for (const [i, d, j, w] of this.beira(t, de)) {
      if (de[j] < 0 || (w && w !== P.guarda_corpo) || !DEGRAUS[this.c.piso[j]] || this.meus?.has(j) || this.alt[j] - this.alt[i] < 1.2) continue; const c = [j]; let pe = -1; for (let a = j; pe < 0 && c.length < 6;) { let prox = -1; for (let l = 0; l < 4; l++) { const n = this.v(a, l); if (n < 0 || !this.ar(n) || c.includes(n) || n === i || this.desnivel(a, n) > VENCE || (this.entre(a, l) && this.entre(a, l) !== P.portao)) continue; if (DEGRAUS[this.c.piso[n]]) prox = n; else if (de[n] === de[j]) pe = n; } if (pe >= 0 || prox < 0) break; c.push(prox); a = prox; }
      if (pe < 0) continue; const y0 = this.alt[i], dy = this.alt[pe] - y0, passo = Math.abs(dy) / (c.length + 1); if (passo > DEGRAU - 0.02) continue; const so = this.c.piso[i]; c.forEach((q, n) => { this.alt[q] = y0 + (dy * (n + 1)) / (c.length + 1); if (passo < 0.25) this.c.piso[q] = so; for (let l = 0; l < 4; l++) { const v = this.v(q, l); if (this.w(q, l) === P.guarda_corpo) this.poe(q, l, 0); if (v >= 0 && this.w(v, OPOSTO[l]) === P.guarda_corpo) this.poe(v, OPOSTO[l], 0); } (this.meus ??= new Set()).add(q); });
      const cima = this.s.camadas[1], h = cima?.altura[i]; if (h === h && h !== undefined && !((cima.parede[i] >> (d * 4)) & 15)) cima.parede[i] |= P.guarda_corpo << (d * 4); const em = new Set(c); this.s.pontos = this.s.pontos.filter((p) => p.tipo !== 'escada' || p.k !== 0 || !em.has(this.i(p) + DI[p.lado])); this.soma('escada_baixada'); return true;
    } return false;
  }
  taparJanelas(c) { for (const i of c) for (let l = 0; l < 4; l++) { const j = this.v(i, l); if (j >= 0 && this.com[j] && this.w(j, OPOSTO[l]) === P.janela && this.alt[i] > this.alt[j] + 0.9) this.cega(j, OPOSTO[l]); } }
  nivelar(t, e, sol) {
    if (t.cel.length > 24 || t.aberto || t.cel.some((i) => this.temPorta(i) || DEGRAUS[this.c.piso[i]] || !this.livreDeLaje(i))) return false; let m = null, mn = 1e9; for (const q of e) { const n = Math.abs(this.alt[q[2]] - this.alt[q[0]]) + (DEGRAUS[this.c.piso[q[2]]] ? 1 : 0) + (sol[q[2]] ? 1 : 0) + this.dado(q[0], 43); if (n < mn) { mn = n; m = q; } } const [i0, d, j0, w] = m, y = this.alt[j0]; for (const i of t.cel) this.alt[i] = y; this.taparJanelas(t.cel); this.soma('nivelado');
    if (MURO[w] && this.dado(i0, 47) < 0.6) this.portao(i0, d, this.dado(i0, 4) < 0.5 ? 'portao_madeira' : 'portao_ferro', { aberta: this.dado(i0, 3) < 0.5 }); else this.abrirLado(i0, d); this.limpar(i0, j0, sol); return true;
  }
  /** O que ainda ficou cercado só de casa. Vão pequeno demais para ser quintal ganha laje e vira área de serviço coberta. Pátio de sobrado, de escola e
      miolo de quadra ganham boca larga, sem folha, para o corredor ou o galpão que leva à rua: do alto se vê por onde se sai. */
  patios() {
    const m = this.terreiros(), { de, l } = m, { v } = this.porFora(m); if (l.every((t) => v[t.n] || t.coberto || t.agua === t.cel.length)) return; const sol = solidos(this.s, this.dados)[0] || new Uint8Array(AREA), dentro = this.andar();
    for (const t of l) {
      if (v[t.n] || t.coberto || t.agua === t.cel.length) continue; const viz = [...this.beira(t, de)], porta = t.cel.some((i) => this.temPorta(i)), solto = viz.some(([, , j, w]) => !this.com[j] && !w);
      if (t.cel.length <= 7 && !t.aberto && this.cobrir(t, viz)) continue; if (t.muro < t.beira * 0.7) continue;
      { const y = new Map(); let ok = 0; for (const [i, , j] of viz) if (this.com[j] && dentro[j]) { if (this.desnivel(i, j) <= VENCE) ok++; const h = this.alt[j]; y.set(h, (y.get(h) || 0) + 1); } if (ok < 2 && y.size && !t.cel.some((i) => DEGRAUS[this.c.piso[i]] || !this.livreDeLaje(i))) { const h = [...y].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0]; for (const i of t.cel) this.alt[i] = h; this.taparJanelas(t.cel); this.soma('patio_nivelado'); } } /* pátio fundo demais: sobe para o piso da casa */
      const vale = new Map(); for (const q of viz) { const [i, d, j, w] = q; if (this.com[j] && dentro[j] && this.desnivel(i, j) <= VENCE && !DEGRAUS[this.c.piso[j]] && !DEGRAUS[this.c.piso[i]] && (w === P.parede || w === P.janela || w === P.porta || w === P.cobogo || w === P.vao || w === P.vidro)) vale.set(i * 4 + d, q); }
      let e = null, mn = -99; for (const q of vale.values()) { const [i0, d, j0] = q, a = d % 2 ? TAM : 1, ao = d % 2 ? 2 : 1, c = this.s.comodos[this.com[j0]]; const g = [q]; for (let n = 1; n < 3; n++) { const p = vale.get((i0 + n * a) * 4 + d); if (!p || this.com[p[2]] !== this.com[j0] || this.entre(g[n - 1][0], ao) || this.entre(g[n - 1][2], ao)) break; g.push(p); } if (g.length < 2) continue; if (g.length === 3 && !/loja|galpao|garagem|deposito|oficina|mercado|patio/.test(c.tipo)) g.pop();
        const nota = (BOCA[c.tipo] ?? 3) + (g.some((p) => p[3] === P.porta || p[3] === P.vao) ? 2.5 : 0) + (this.predioDe(j0) === t.dono ? 1 : 0) + this.dado(i0, 61 + d) - g.filter((p) => sol[p[0]]).length * 0.8 - g.filter((p) => sol[p[2]]).length * 5; if (nota > mn) { mn = nota; e = g; } }
      if (e) { const boca = mn > -5 ? P.vao : P.quebrada; /* só dava para quarto: aí é parede arrombada, não porta */ for (const [i, d, j] of e) { this.tira(i, d); this.tira(j, OPOSTO[d]); this.poe(j, OPOSTO[d], boca); this.limpar(i, j, sol, true); } this.soma('boca_de_patio'); continue; }
      if (t.cel.length <= 24 && !solto && this.cobrir(t, viz)) continue; if (!porta) this.soma('patio_sem_jeito');
    }
  }
  /** Laje por cima de um vão apertado entre casas, na altura da laje do vizinho quando ela existe. */
  cobrir(t, viz) {
    if (!viz.some(([, , j]) => { const p = this.predioDe(j); return p && p.tipo !== 'tunel'; })) return false; /* degrau de encosta sem casa em volta não é vão entre casas: a laje ficava solta no ar, como uma mesa */
    const c = this.planta.camada(1); const falta = t.cel.filter((i) => this.livreDeLaje(i)); const y0 = Math.max(...t.cel.map((i) => this.alt[i])); let y = y0 + PE_DIREITO; for (const [, , j] of viz) { const h = c.altura[j]; if (h === h && h > y0 + 2.2 && h < y0 + 3.7) { y = h; break; } }
    const acab = viz.length ? this.c.acab[viz[0][2]] : 0; for (const i of falta) { c.altura[i] = y; c.piso[i] = PISO.laje; c.comodo[i] = 0; c.acab[i] = acab; } this.soma('vao_coberto'); return true;
  }
  /** O que se alcança andando desde a rua, por dentro ou por fora. */
  andar() {
    const v = new Uint8Array(AREA), f = []; const e = (i) => { if (!v[i]) { v[i] = 1; f.push(i); } }; for (let i = 0; i < AREA; i++) { if (!this.ar(i)) continue; const p = this.c.piso[i]; if (PISTA[p] || p === PISO.calcada) { e(i); continue; } for (let l = 0; l < 4; l++) if (this.v(i, l) < 0 && ANDA[this.w(i, l)]) e(i); }
    while (f.length) { const i = f.pop(); for (let l = 0; l < 4; l++) { const j = this.v(i, l); if (j >= 0 && !v[j] && this.ha(j) && this.passa(i, l) && this.desnivel(i, j) <= VENCE) e(j); } } return v;
  }
  /** Toda casa com lote tem passagem própria para a rua, sem depender do quintal do vizinho. */
  frentes() {
    const m = this.terreiros(), { de, l } = m, { liga } = this.porFora(m), sol = solidos(this.s, this.dados)[0] || new Uint8Array(AREA), meus = new Map(), toca = new Map(); for (const t of l) if (t.dono) (meus.get(t.dono.i) || meus.set(t.dono.i, new Set()).get(t.dono.i)).add(t.n);
    for (let i = 0; i < AREA; i++) { if (!this.com[i]) continue; const p = this.predioDe(i); if (!p) continue; for (let d = 0; d < 4; d++) { const j = this.v(i, d); if (j < 0) { if (ANDA[this.w(i, d)]) (toca.get(p.i) || toca.set(p.i, { borda: false, e: [] }).get(p.i)).borda = true; continue; } if (de[j] < 0) continue; const q = toca.get(p.i) || toca.set(p.i, { borda: false, e: [] }).get(p.i); q.e.push([j, OPOSTO[d], i]); if (this.passa(i, d) && this.desnivel(i, j) <= VENCE) (meus.get(p.i) || meus.set(p.i, new Set()).get(p.i)).add(de[j]); } }
    const v = this.andar(); for (const p of this.s.predios) { const q = toca.get(p.i); if (!q || q.borda) continue; const a = [...(meus.get(p.i) || [])], vi = new Set(a); let ok = false; for (let n = 0; n < a.length && !ok; n++) { const t = l[a[n]]; if (t.rua) ok = true; else for (const o of liga[t.n]) if (!vi.has(o) && (!l[o].dono || l[o].dono === p)) { vi.add(o); a.push(o); } } if (ok) continue;
      const e = []; for (const n of a) for (const x of this.beira(l[n], de)) if (de[x[2]] >= 0 && l[de[x[2]]].rua && !CASA[x[3]]) e.push(x); if (e.length && this.abrirPortao(e, p, sol, false)) { this.soma('frente_portao'); continue; } if (this.abrirPorta(q.e.filter((x) => l[de[x[0]]].rua), { v: null, sol })) this.soma('frente_porta'); else { this.soma('sem_frente'); (this.semFrente ??= []).push(p.i); } }
  }
  /** Muro de lote encostado na parede da casa: a parede já é o limite. Só fica quando o quintal está na altura do telhado de baixo e o muro é o parapeito. */
  colados() { for (let i = 0; i < AREA; i++) { if (!this.ar(i)) continue; for (let l = 0; l < 4; l++) { const j = this.v(i, l), w = this.w(i, l); if (j < 0 || !MURO[w] || w === P.portao || !this.com[j] || !CASA[this.w(j, OPOSTO[l])]) continue; if (this.alt[i] > this.alt[j] + PE_DIREITO * (this.predioDe(j)?.pisos || 1) - 1.2) continue; this.tira(i, l); this.soma('colado'); } } }
  /** Células que fazem parte de um quadrado aberto de 3 m: o que se lê como quintal quando se olha de cima. O resto é corredor. */
  largos() {
    const rua = (i) => PISTA[this.c.piso[i]] || this.c.piso[i] === PISO.calcada, largo = new Uint8Array(AREA); for (let z = 0; z < TAM - 2; z++) for (let x = 0; x < TAM - 2; x++) { const c = z * TAM + x; let ok = true; for (let b = 0; b < 3 && ok; b++) for (let a = 0; a < 3 && ok; a++) { const i = c + b * TAM + a; if (!this.ar(i) || rua(i) || AGUA[this.c.piso[i]] || (a < 2 && (this.entre(i, 1) || this.desnivel(i, i + 1) > SOBE)) || (b < 2 && (this.entre(i, 2) || this.desnivel(i, i + TAM) > SOBE))) ok = false; } if (ok) for (let b = 0; b < 3; b++) for (let a = 0; a < 3; a++) largo[c + b * TAM + a] = 1; } return largo;
  }
  /** Quem olha tem de enxergar a saída. O corredor de um metro atrás da casa também leva à rua, mas o telhado o esconde: por isso o quintal largo precisa mostrar, a quatro passos,
      a rua ou o quintal de um vizinho que a mostre. Encostado na calçada ganha portão ali; sem calçada, portãozinho ou muro derrubado para o vizinho que já tem saída à vista. */
  mostrarSaida() {
    const rua = (i) => PISTA[this.c.piso[i]] || this.c.piso[i] === PISO.calcada, largo = this.largos(), de = new Int32Array(AREA).fill(-1), l = []; let sol = null;
    for (let a = 0; a < AREA; a++) { if (!largo[a] || de[a] >= 0) continue; const q = { n: l.length, cel: [a], rua: [], viz: [], perto: new Set(), ve: false, sua: false }; de[a] = q.n; l.push(q); for (let n = 0; n < q.cel.length; n++) for (let d = 0; d < 4; d++) { const i = q.cel[n], j = this.v(i, d); if (j < 0) { if (ANDA[this.w(i, d)]) q.ve = q.sua = true; continue; } if (!this.ar(j) || de[j] === q.n) continue; const w = this.entre(i, d); if (!w && largo[j] && this.desnivel(i, j) <= SOBE) { de[j] = q.n; q.cel.push(j); } else if (w && MURO[w] && w !== P.portao && this.desnivel(i, j) <= VENCE && !DEGRAUS[this.c.piso[i]] && !DEGRAUS[this.c.piso[j]] && !this.s.furos?.has(i * 4 + d)) (rua(j) ? q.rua : q.viz).push([i, d, j, w]); } }
    for (const q of l) { const perto = new Map(q.cel.map((i) => [i, 0])), f = q.cel.slice(); for (let n = 0; n < f.length; n++) for (let d = 0; d < 4; d++) { const j = this.v(f[n], d); if (j < 0 || perto.has(j) || !this.ar(j) || !this.passa(f[n], d) || this.desnivel(f[n], j) > SOBE) continue; if (rua(j)) { q.ve = q.sua = true; continue; } if (de[j] >= 0) q.perto.add(de[j]); const p = perto.get(f[n]) + 1; perto.set(j, p); if (p < 4) f.push(j); } }
    for (const q of l) { if (q.sua || q.rua.length < 3) continue; sol ??= solidos(this.s, this.dados)[0] || new Uint8Array(AREA); if (this.abrirPortao(q.rua, this.donoDe(q), sol, false)) { q.ve = q.sua = true; this.soma('portao_na_rua'); } }
    for (const q of l) for (const n of q.perto) l[n].perto.add(q.n); const fila = l.filter((q) => q.ve), espalha = () => { while (fila.length) for (const n of fila.pop().perto) if (!l[n].ve) { l[n].ve = true; fila.push(l[n]); } }; espalha();
    for (let fez = true; fez;) { fez = false; for (const q of l) { if (q.ve) continue; const e = q.viz.filter(([, , j]) => de[j] >= 0 && l[de[j]].ve); if (e.length < 2) continue; sol ??= solidos(this.s, this.dados)[0] || new Uint8Array(AREA); const p = this.donoDe(q); if (!(this.dado(q.cel[0], 17) < 0.4 ? this.abrirPortao(e, p, sol, true) || this.abrirBuraco(e, sol) : this.abrirBuraco(e, sol) || this.abrirPortao(e, p, sol, true))) continue; this.soma('saida_a_vista'); q.ve = fez = true; fila.push(q); espalha(); } }
  }
  /** Portão no melhor lugar do muro: longe da quina, com os dois lados livres, na frente do lote quando der. fundos: portãozinho entre quintais. */
  abrirPortao(l, dono, sol, fundos) {
    let e = null, mn = -1; for (const [i, d, j, w] of l) { if (this.desnivel(i, j) > VENCE || CASA[w] || this.fenda(i, d)) continue; let n = 4 + this.dado(i, 7 + d) - (sol[i] ? 2.5 : 0) - (sol[j] ? 2.5 : 0); const a = d % 2 ? TAM : 1; for (const s of [-a, a]) if (this.w(i, d) && !this.w(i + s, d)) n -= 1; if (dono?.frente === d) n += 3; const p = this.c.piso[j]; if (p === PISO.calcada || PISTA[p]) n += 1; if (DEGRAUS[this.c.piso[i]] || DEGRAUS[p]) n -= 1.5; if (n > mn) { mn = n; e = [i, d, w]; } } if (!e) return false;
    const [i, d, w] = e; const o = this.portao(i, d, w === P.cerca || w === P.tabuas || (fundos && this.dado(i, 4) < 0.5) ? 'portao_madeira' : 'portao_ferro', { aberta: this.dado(i, 3) < (fundos ? 0.6 : 0.4) }); if (o) this.limpar(i, this.v(i, d), sol); this.soma(fundos ? 'portaozinho' : 'portao_novo'); return !!o;
  }
  /** Porta numa parede da casa. v: por onde já se anda (o cômodo tem de estar no caminho), ou null para a porta da frente. */
  abrirPorta(l, { v, sol }) {
    let e = null, mn = -1; for (const [i, d, j] of l) { const od = OPOSTO[d], w = this.w(j, od); if ((v && !v[j]) || this.desnivel(i, j) > VENCE || !(w === P.parede || w === P.janela || w === P.cobogo) || DEGRAUS[this.c.piso[j]] || sol[j]) continue; const c = this.s.comodos[this.com[j]]; let n = 2 + (v ? (GOSTO[c.tipo] ?? 5) : c.tipo === 'sala' || c.tipo === 'loja' || c.tipo === 'corredor' ? 8 : 10 - (GOSTO[c.tipo] ?? 5)) + this.dado(j, 11 + d) - (sol[i] ? 3 : 0) - (w === P.janela ? 2 : 0); if (this.predioDe(j)?.frente === (v ? d : od)) n += 3; if (DEGRAUS[this.c.piso[i]]) n -= 2; if (n > mn) { mn = n; e = [j, od, i]; } } if (!e) return false;
    const [j, od, i] = e; this.tira(i, OPOSTO[od]); this.tira(j, od); const o = this.planta.porta(this.X0 + (j % TAM), this.Z0 + ((j / TAM) | 0), 0, od, v ? 'porta_metal' : 'porta_madeira', { aberta: this.dado(j, 5) < 0.25 }); if (o) this.portas.set(j * 4 + od, o); this.limpar(i, j, sol); this.soma('porta_nova'); return true;
  }
  /** Alguém derrubou um pedaço do muro para passar. Tem de se ver de cima: dois metros (às vezes três, de carro), longe da quina, com o tijolo no chão dos dois lados. Um metro só onde não cabe mais. */
  abrirBuraco(l, sol) { const largo = this.largos();
    const vale = new Map(); for (const q of l) if (this.desnivel(q[0], q[2]) <= VENCE && !CASA[q[3]] && q[3] !== P.portao) vale.set(q[0] * 4 + q[1], q); let e = null, mn = -99;
    for (const q of vale.values()) { const [i0, d] = q, a = d % 2 ? TAM : 1, ao = d % 2 ? [0, 2] : [3, 1], t = []; for (let n = 1; n <= 3; n++) { const i = i0 + (n - 1) * a, p = d % 2 || ((i / TAM) | 0) === ((i0 / TAM) | 0) ? vale.get(i * 4 + d) : null; if (!p || (n > 1 && ao.length && (this.entre(p[0], ao[0]) || this.entre(p[2], ao[0])))) break; t.push(p);
      let v = (n === 1 ? 0 : n === 2 ? 1.6 : this.dado(l[0][0], 19) < 0.25 && l.length >= 8 ? 1.9 : 0.4) + this.dado(i0, 13 + d) * 0.8; for (const [c, , j] of t) v -= ((sol[c] ? 0.45 : 0) + (sol[j] ? 0.45 : 0) + (largo[c] ? 0 : 0.9) + (largo[j] ? 0 : 0.9) + /* atrás da casa ninguém vê */ (DEGRAUS[this.c.piso[c]] || DEGRAUS[this.c.piso[j]] ? 3 : 0)) / n;
      for (const [k, s] of [[t[0], 0], [t[n - 1], 1]]) for (const c of [k[0], k[2]]) for (let r = 0; r < 3; r++) if (c + (s ? r : -r) * a >= 0 && this.entre(c + (s ? r : -r) * a, ao[s])) { v -= [1.5, 0.7, 0.25][r]; break; }
      if (v > mn) { mn = v; e = t.slice(); } } }
    if (!e) return false; for (const [i, d, j] of e) this.furar(i, d, j, sol); this.monte(e, sol); this.soma('buraco_novo'); return true;
  }
  /** O tijolo que caiu está amontoado do lado, fora do caminho. */
  monte(e, sol) { const [i0, d, j0] = e[0], a = d % 2 ? TAM : 1, fim = e.length; const lugar = [[i0 - a, d], [j0 - a, d], [i0 + fim * a, d], [j0 + fim * a, d]].filter(([i]) => i >= 0 && i < AREA && this.ar(i) && !sol[i] && !AGUA[this.c.piso[i]] && !DEGRAUS[this.c.piso[i]] && !this.temPorta(i) && ![0, 1, 2, 3].some((l) => { const q = this.v(i, l); return q >= 0 && this.temPorta(q); }) /* nem ao lado da soleira, nem em cima de carro */ && !this.s.pontos.some((p) => p.tipo === 'veiculo' && Math.hypot(p.x - this.X0 - (i % TAM) - 0.5, p.z - this.Z0 - ((i / TAM) | 0) - 0.5) < 3) && this.livreDeLaje(i)).filter(([i]) => { const v = i % TAM, u = (i / TAM) | 0; return Math.abs(v - (i0 % TAM)) < 5 && Math.abs(u - ((i0 / TAM) | 0)) < 5; }); if (!lugar.length) return; const [i] = lugar[Math.floor(this.dado(i0, 23) * lugar.length)]; if ([0, 1, 2, 3].some((l) => VAO[this.entre(i, l)] || this.entre(i, l) === P.vao)) return; this.planta.objeto('entulho', this.X0 + (i % TAM), this.Z0 + ((i / TAM) | 0), 0, Math.floor(this.dado(i0, 24) * 4)); }
  furar(i, d, j, sol) { const meu = !!this.w(i, d), w = this.entre(i, d); this.limpar(i, j, sol); if (w) this.derrubar(meu ? i : j, meu ? d : OPOSTO[d], w === P.muro || w === P.mureta); }
  /** Tira o que estiver tapando a passagem nova, do lado de fora da casa. */
  limpar(i, j, sol, casa) { for (const c of [i, j]) { if (c < 0 || !sol[c] || (this.com[c] && !casa)) continue; for (const o of this.s.objetos) { if (o.k !== 0 || o.lado !== undefined || this.fora.has(o)) continue; const m = this.dados.moveis[o.tipo]; if (!m?.solido) continue; const [w, d] = o.r % 2 ? [m.tam[1], m.tam[0]] : m.tam, x = this.X0 + (c % TAM), z = this.Z0 + ((c / TAM) | 0); if (x >= o.x && z >= o.z && x < o.x + w && z < o.z + d) this.fora.add(o); } sol[c] = 0; } }

  // ---- 5. beco sem saída: faixa de 1 ou 2 m entre dois muros ---------------------------------------------------------
  becos() {
    for (const deitada of [true, false]) for (const larg of [1, 2]) for (let n = 1; n + larg < TAM; n++) {
      const cel = (u, q) => (deitada ? (n + q) * TAM + u : u * TAM + n + q), [la, lb] = deitada ? [0, 2] : [3, 1], [pa, pb] = deitada ? [3, 1] : [0, 2]; const bom = (u) => { if (!CHEIO[this.entre(cel(u, 0), la)] || !CHEIO[this.entre(cel(u, larg - 1), lb)]) return false; for (let q = 0; q < larg; q++) { const i = cel(u, q); if (!this.ar(i) || (q && this.entre(i, la))) return false; if (u && q === 0 && 0) return false; } return true; };
      let ini = -1; for (let u = 0; u <= TAM; u++) {
        const b = u < TAM && bom(u) && !(ini >= 0 && Array.from({ length: larg }, (_, q) => q).every((q) => this.entre(cel(u, q), pa))); if (b) { if (ini < 0) ini = u; continue; } if (ini < 0) continue; const fim = u, L = fim - ini; const aberta = (w, lado) => { let a = false; for (let q = 0; q < larg; q++) { const i = cel(w, q), j = this.v(i, lado); if (j < 0 || (this.ar(j) && !this.entre(i, lado) && this.desnivel(i, j) <= VENCE)) a = true; } return a; };
        if (L >= 3) { const a = aberta(ini, pa), z = aberta(fim - 1, pb); if (a !== z) this.dar(cel, ini, fim, larg, a ? ini : fim - 1, a ? pa : pb, la, lb); } ini = -1; if (u < TAM && bom(u)) ini = u;
      }
    }
  }
  /** Dá a faixa para o vizinho que encosta mais: tira o muro do meio e fecha a boca no alinhamento. */
  dar(cel, ini, fim, larg, boca, lb0, la, lb) {
    let m = null, mv = 0; const porta = (i, l) => this.entre(i, l) === P.portao; let mexe = true; for (let u = ini; u < fim && mexe; u++) for (let q = 0; q < larg; q++) { const i = cel(u, q); if (this.temPorta(i) || DEGRAUS[this.c.piso[i]]) mexe = false; } /* faixa em rampa entre dois muros: desce ou sobe para o nível do vizinho */ for (const [q, l] of [[0, la], [larg - 1, lb]]) { const cs = []; let nota = 0; for (let u = ini; u < fim; u++) { const i = cel(u, q), j = this.v(i, l); if (j < 0 || !this.ar(j)) continue; if (DEGRAUS[this.c.piso[j]]) { nota += 0.6; continue; } /* escada do vizinho encostada: o muro fica com ela, a faixa abre para o quintal no pé */ if (this.desnivel(i, j) > (mexe ? 2.6 : VENCE) || porta(i, l)) continue; cs.push([i, l]); nota++; } if (cs.length && nota > mv && (!mexe || this.sobLaje(cel, ini, fim, larg, cs))) { mv = nota; m = cs; } } if (!m || mv < (fim - ini) * 0.5) return;
    const [i0, l0] = m[0], [d, dl] = this.w(i0, l0) ? [i0, l0] : [this.v(i0, l0), OPOSTO[l0]], t = this.w(d, dl), acab = this.c.acab[d]; if (m.some(([i, l]) => this.desnivel(i, this.v(i, l)) > VENCE)) for (let u = ini; u < fim; u++) { const y = this.nivelDe(cel(u, 0), m); for (let q = 0; q < larg; q++) this.alt[cel(u, q)] = y; } for (const [i, l] of m) this.tiraDosDois(i, l); for (let q = 0; q < larg; q++) { const i = cel(boca, q); this.poe(i, lb0, t); this.c.acab[i] = acab; } this.soma('beco_dado');
  }

  /** O chão do vizinho no ponto mais perto desta célula. */
  nivelDe(c, m) { const a = (x) => Math.abs((x % TAM) - (c % TAM)) + Math.abs(((x / TAM) | 0) - ((c / TAM) | 0)); let p = m[0]; for (const e of m) if (a(e[0]) < a(p[0])) p = e; return this.alt[this.v(p[0], p[1])]; }
  /** Onde passa laje por cima, o chão novo ainda deixa a pessoa em pé. */
  sobLaje(cel, ini, fim, larg, m) { for (let u = ini; u < fim; u++) for (let q = 0; q < larg; q++) { const i = cel(u, q), y = this.nivelDe(i, m); for (const k in this.s.camadas) if (+k > 0) { const h = this.s.camadas[k].altura[i]; if (h === h && h - y < 2.1) return false; } } return true; }
  /** Portão para um canto de um metro, ou porta que abre por cima de um barranco: não levam a lugar nenhum. O portão sai e o canto fica aberto; a porta vira parede, se a casa tiver outra. */
  portasTolas() {
    const conta = new Map(); for (const [, o] of this.portas) { if (this.fora.has(o) || !/^porta_/.test(o.tipo)) continue; const i = this.i(o); for (const c of [i, this.v(i, o.lado)]) { const p = c >= 0 && this.com[c] ? this.predioDe(c) : null; if (p) conta.set(p.i, (conta.get(p.i) || 0) + 1); } }
    for (const [ch, o] of [...this.portas]) { if (this.fora.has(o) || !/^port(a|ao)_/.test(o.tipo)) continue; const i = ch >> 2, l = ch & 3, j = this.v(i, l); if (j < 0) continue; for (const [a, volta] of [[i, l], [j, OPOSTO[l]]]) {
      if (!this.ar(a) || PISTA[this.c.piso[a]] || this.c.piso[a] === PISO.calcada) continue; let sai = false; for (let q = 0; q < 4 && !sai; q++) if (q !== volta) { const e = this.v(a, q); if (e < 0 || (this.ha(e) && this.passa(a, q) && this.alt[e] - this.alt[a] <= VENCE)) sai = true; } if (sai) continue; const la = a === i ? j : i;
      if (/^portao_/.test(o.tipo) && this.ar(la)) { this.tiraDosDois(i, l); this.soma('portao_tolo'); break; } const p = this.com[la] ? this.predioDe(la) : null; if (p && this.desnivel(a, la) > 1.2 && (conta.get(p.i) || 0) > 1) { const d = la === i ? l : OPOSTO[l]; if (a === i) this.tira(i, l); this.cega(la, d); this.fora.add(o); this.portas.delete(ch); conta.set(p.i, conta.get(p.i) - 1); this.soma('porta_tola'); break; }
    } }
  }

  // ---- 6. pontas soltas ------------------------------------------------------------------------------------------
  /** O que há em cada ponto da malha: quantos muros ou paredes chegam nele. */
  noPonto(x, z) { const t = (a, b, l) => (a < 0 || b < 0 || a >= TAM || b >= TAM ? 0 : this.entre(b * TAM + a, l)); return [x > 0 ? (z < TAM ? t(x - 1, z, 0) : t(x - 1, z - 1, 2)) : 0, x < TAM ? (z < TAM ? t(x, z, 0) : t(x, z - 1, 2)) : 0, z > 0 ? (x < TAM ? t(x, z - 1, 3) : t(x - 1, z - 1, 1)) : 0, z < TAM ? (x < TAM ? t(x, z, 3) : t(x - 1, z, 1)) : 0]; }
  /** O ponto é beira de um trecho caído? */
  naFenda(x, z) { const i = z * TAM + x; return this.fenda(i, 0) || this.fenda(i, 3) || this.fenda(i - 1, 0) || this.fenda(i - TAM, 3); }
  /** Toco de até 2 m que não encosta em nada, some; ponta que para a até 3 m de outra parede, fecha. */
  pontas() {
    for (let volta = 0; volta < 3; volta++) {
      let fez = 0; for (let z = 1; z < TAM; z++) for (let x = 1; x < TAM; x++) {
        const n = this.noPonto(x, z), q = n.findIndex((t) => t); if (q < 0 || n.filter(Boolean).length !== 1 || !MURO[n[q]]) continue; const [dx, dz] = [[-1, 0], [1, 0], [0, -1], [0, 1]][q], alongo = q < 2; const borda = (a, b) => (alongo ? [b * TAM + a, 0] : [b * TAM + a, 3]); /* limite que sai do ponto (a, b) para leste ou para sul */
        const seg = (s) => (alongo ? [x + (dx > 0 ? s : -s - 1), z] : [x, z + (dz > 0 ? s : -s - 1)]); let L = 0; while (L < 4) { const [a, b] = seg(L); if (a < 0 || b < 0 || a >= TAM || b >= TAM) break; const [i, l] = borda(a, b); if (!MURO[this.entre(i, l)]) break; L++; const [px, pz] = [x + dx * L, z + dz * L], r = this.noPonto(px, pz); if (r.filter(Boolean).length !== 2) break; }
        const fimx = x + dx * L, fimz = z + dz * L, solto = L <= 2 && fimx > 0 && fimz > 0 && fimx < TAM && fimz < TAM && this.noPonto(fimx, fimz).filter(Boolean).length === 1; if (solto) { for (let s = 0; s < L; s++) { const [a, b] = seg(s); this.tiraDosDois(...borda(a, b)); } this.soma('toco'); fez++; continue; }
        // muro em diagonal, um passo para o lado a cada trecho: a quina que falta liga uma ponta à outra
        let quina = 0; for (const s of [-1, 1, -2, 2]) { const [a, b] = alongo ? [x, z + s] : [x + s, z]; if (a < 1 || b < 1 || a >= TAM || b >= TAM) continue; if (s % 2 === 0 && this.noPonto((a + x) / 2, (b + z) / 2).some(Boolean)) continue; const r = this.noPonto(a, b); if (!r.some((w) => MURO[w]) || this.naFenda(x, z) || this.naFenda(a, b)) continue; let sobra = 0; if (r.filter(Boolean).length === 1) { if (!r[q ^ 1]) continue; /* pontas para o mesmo lado fariam um U */ } else { /* o trecho de lá passa do ponto: só vale se ele acaba logo adiante, como no muro da ferrovia */ if (r.filter(Boolean).length !== 2) continue; for (let n = 1; n <= 5 && !sobra; n++) { const [px, pz] = [a + dx * n, b + dz * n]; if (px < 1 || pz < 1 || px >= TAM || pz >= TAM) break; const c = this.noPonto(px, pz).filter(Boolean).length; if (c === 1) sobra = n; else if (c !== 2) break; } if (!sobra) continue; for (let n = 0; n < sobra; n++) this.tiraDosDois(...(alongo ? [b * TAM + (dx > 0 ? a + n : a - n - 1), 0] : [(dz > 0 ? b + n : b - n - 1) * TAM + a, 3])); } const l = alongo ? 3 : 0, passos = [...Array(Math.abs(s))].map((_, n) => (alongo ? (Math.min(z, b) + n) * TAM + x : z * TAM + Math.min(x, a) + n)); if (passos.some((i) => { const j = this.v(i, l); return !this.ar(i) || j < 0 || !this.ar(j) || this.desnivel(i, j) > 1 || PISTA[this.c.piso[i]] || PISTA[this.c.piso[j]] || this.entre(i, l) || this.fenda(i, l); })) continue; const [e, f] = seg(0), [g, gl] = borda(e, f), dg = this.w(g, gl) ? g : this.v(g, gl), tg = this.entre(g, gl); for (const i of passos) { this.poe(i, l, tg); if (!this.temMuro(i, l)) this.c.acab[i] = this.c.acab[dg]; } quina = 1; break; } if (quina) { this.soma('quina_ligada'); fez++; continue; }
        // estende até a parede da frente
        const ok = []; let bate = 0; for (let s = 0; s < 3; s++) { const [a, b] = alongo ? [x + (dx > 0 ? -s - 1 : s), z] : [x, z + (dz > 0 ? -s - 1 : s)]; if (a < 1 || b < 1 || a >= TAM - 1 || b >= TAM - 1) break; const [i, l] = borda(a, b), j = this.v(i, l); if (!this.ar(i) || !this.ar(j) || this.desnivel(i, j) > 1 || DEGRAUS[this.c.piso[i]] || DEGRAUS[this.c.piso[j]] || PISTA[this.c.piso[i]] || PISTA[this.c.piso[j]] || this.fenda(i, l)) break; if (this.c.piso[i] === PISO.calcada && this.c.piso[j] === PISO.calcada) break; ok.push([i, l]); const [px, pz] = [x - dx * (s + 1), z - dz * (s + 1)]; if (this.noPonto(px, pz).some(Boolean)) { bate = s + 1; break; } }
        if (!bate) continue; const [a, b] = seg(0), [i, l] = borda(a, b), t = this.entre(i, l), meu = this.w(i, l) ? i : this.v(i, l), ml = meu === i ? l : OPOSTO[l]; for (const [ci, cl] of ok) { const c = ml === cl ? ci : this.v(ci, cl); this.poe(c, ml, t); if (!this.temMuro(c, ml)) this.c.acab[c] = this.c.acab[meu]; } this.soma('ponta_fechada'); fez++;
      } if (!fez) break;
    }
  }

  /** Muro comprido a que falta um pedaço de 2 a 9 m no meio do mato (o da ferrovia): as duas pontas acabam em dente, com o tijolo no chão, e não cortadas a régua. */
  arrebentado() {
    const fins = []; for (let z = 1; z < TAM; z++) for (let x = 1; x < TAM; x++) { const n = this.noPonto(x, z), q = n.findIndex((t) => t); if (q >= 0 && n[q] === P.muro && n.filter(Boolean).length === 1) fins.push([x, z, q]); }
    for (const [x, z, q] of fins) {
      const [ax, az] = [[1, 0], [-1, 0], [0, 1], [0, -1]][q], alongo = q < 2; if (!fins.some(([a, b, r]) => { const f = (a - x) * ax + (b - z) * az, d = Math.abs(alongo ? b - z : a - x); return r === (q ^ 1) && f >= 2 && f <= 9 && d <= 4; })) continue;
      const borda = (s) => (alongo ? [z * TAM + (ax > 0 ? x + s : x - s - 1), 0] : [(az > 0 ? z + s : z - s - 1) * TAM + x, 3]), [i, l] = borda(0), j = this.v(i, l), [g] = borda(-1); if (!this.ar(i) || !this.ar(j) || this.desnivel(i, j) > 1 || this.entre(i, l) || [i, j].some((c) => PISTA[this.c.piso[c]] || DEGRAUS[this.c.piso[c]] || this.c.piso[c] === PISO.calcada)) continue;
      const meu = this.w(g, l), de = meu ? g : this.v(g, l), c = meu ? i : j; this.derrubar(c, meu ? l : OPOSTO[l], true); if (!this.temMuro(c, meu ? l : OPOSTO[l])) this.c.acab[c] = this.c.acab[de]; this.soma('arrebentado');
    }
  }
  /** Pedaço de menos de 6 m que não encosta em nada, não fecha nada e não segura barranco: ninguém faz um muro assim. Some. Mureta que acompanha escada ou ladeira fica. */
  avulsos() {
    const L = TAM + 1, visto = new Uint8Array(L * L); for (let z = 1; z < TAM; z++) for (let x = 1; x < TAM; x++) {
      if (visto[z * L + x] || !this.noPonto(x, z).some((t) => MURO[t])) continue; const fila = [[x, z]], arestas = new Map(); visto[z * L + x] = 1; let fica = 0, baixa = 1, baixo = 1e9, alto = -1e9; for (let n = 0; n < fila.length; n++) { const [a, b] = fila[n]; if (a <= 0 || b <= 0 || a >= TAM || b >= TAM) { fica = 1; continue; } const r = this.noPonto(a, b); [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([dx, dz], q) => { if (!r[q]) return; if (!MURO[r[q]] || r[q] === P.grade) { fica = 1; return; } if (r[q] !== P.mureta) baixa = 0; const l = q < 2 ? 0 : 3, i = (q === 2 ? b - 1 : b) * TAM + (q === 0 ? a - 1 : a), j = this.v(i, l); arestas.set(i * 4 + l, [i, l]); if (!this.ar(i) || !this.ar(j) || this.desnivel(i, j) > 0.45) fica = 1; for (const k of [i, j]) if (k >= 0) { baixo = Math.min(baixo, this.alt[k]); alto = Math.max(alto, this.alt[k]); } const u = (b + dz) * L + a + dx; if (!visto[u]) { visto[u] = 1; fila.push([a + dx, b + dz]); } }); }
      if (fica || arestas.size >= 6 || arestas.size >= fila.length || (baixa && alto - baixo > 0.45)) continue; for (const [i, l] of arestas.values()) this.tiraDosDois(i, l); this.soma('avulso');
    }
  }

  // ---- 7. um dono, um muro: tipo, lado e acabamento iguais de quina a quina ---------------------------------------
  umDono() {
    const corridas = []; for (const l of [0, 3]) for (let a = 1; a < TAM; a++) {
      let cur = null; for (let n = 0; n <= TAM; n++) {
        const i = n < TAM ? (l === 0 ? a * TAM + n : n * TAM + a) : -1, j = i < 0 ? -1 : this.v(i, l), t = i < 0 ? 0 : this.ar(i) && this.ar(j) ? this.entre(i, l) : 0; const x = l === 0 ? n : a, z = l === 0 ? a : n, r = n < TAM ? this.noPonto(x, z) : [0, 0, 0, 0], cruza = l === 0 ? r[2] || r[3] : r[0] || r[1];
        if (cur && (!t || cruza || !(MURO[t] || VAO[t]))) { corridas.push(cur); cur = null; } if (t && (MURO[t] || VAO[t])) (cur ??= { l, a, n0: n, e: [] }).e.push([i, j, t]);
      }
    }
    // cada trecho vai inteiro para o tipo e o lado da maioria
    const pai = new Int32Array(AREA).map((_, n) => n), raiz = (n) => { while (pai[n] !== n) n = pai[n] = pai[pai[n]]; return n; };
    for (const r of corridas) {
      const { l } = r, nt = {}, na = [0, 0]; for (const [i, , t] of r.e) { if (VAO[t]) { na[this.w(i, l) ? 0 : 1] += 0.1; continue; } nt[t] = (nt[t] || 0) + 1 + (FORCA[t] || 0) * 0.01; na[this.w(i, l) ? 0 : 1]++; } const tipo = +Object.keys(nt).sort((p, q) => nt[q] - nt[p])[0]; if (!tipo) continue; const meu = na[0] >= na[1]; let ant = -1;
      for (const [i, j, t] of r.e) { const c = meu ? i : j, cl = meu ? l : OPOSTO[l]; if (VAO[t]) { const g = this.w(i, l) ? i : j; if (ant >= 0) pai[raiz(g)] = raiz(ant); ant = g; continue; } const de = this.w(i, l) ? i : j; if (de !== c) { const ac = this.c.acab[de]; this.poe(de, de === i ? l : OPOSTO[l], 0); if (!this.temMuro(c, cl)) this.c.acab[c] = ac; } if (t !== tipo) this.soma('tipo_igualado'); this.poe(c, cl, tipo); if (ant >= 0) pai[raiz(c)] = raiz(ant); ant = c; }
    }
    // e quem guarda muro na mesma célula, ou no mesmo trecho, tem o mesmo acabamento
    const grupos = new Map(); for (let i = 0; i < AREA; i++) { if (!this.ar(i)) continue; let tem = 0; for (let l = 0; l < 4; l++) { const t = this.w(i, l); if (COM_ACAB[t]) tem++; } if (!tem) continue; const g = raiz(i); (grupos.get(g) || grupos.set(g, []).get(g)).push([i, tem]); }
    for (const g of grupos.values()) { const n = {}; for (const [i, q] of g) n[this.c.acab[i]] = (n[this.c.acab[i]] || 0) + q; const ks = Object.keys(n); if (ks.length < 2) continue; const m = +ks.sort((a, b) => n[b] - n[a] || a - b)[0]; for (const [i] of g) if (this.c.acab[i] !== m) { this.c.acab[i] = m; this.soma('acab_igualado'); } }
    this.emendar(corridas);
  }
  /** Trecho com menos de 6 m na mesma linha de outro é continuação dele, não remendo: segue o material do vizinho mais comprido. A célula guarda um acabamento só para os quatro lados; o que foge dele vai em s.muros, lado a lado. */
  emendar(corridas) {
    const linhas = new Map(), muros = (this.s.muros = new Map()), topos = (this.s.topos = new Map()), casa = this.lotes(), guarda = (r, [i, j]) => (this.w(i, r.l) ? i : j); for (const r of corridas) { const q = r.e.filter((e) => COM_ACAB[this.entre(e[0], r.l)]); if (!q.length) continue; const m = {}; for (const e of q) { const a = this.c.acab[guarda(r, e)]; m[a] = (m[a] || 0) + 1; } const c = `${r.l} ${r.a}`; (linhas.get(c) || linhas.set(c, []).get(c)).push({ rs: [r], t: this.entre(q[0][0], r.l), mat: +Object.keys(m).sort((p, n) => m[n] - m[p])[0], n0: r.n0, n1: r.n0 + r.e.length }); }
    for (const l of linhas.values()) {
      for (;;) { // junta o que já é igual, depois o trecho mais curto entra no vizinho mais comprido, até não sobrar nenhum curto
        for (let n = 1; n < l.length; n++) if (l[n].n0 === l[n - 1].n1 && l[n].t === l[n - 1].t && l[n].mat === l[n - 1].mat) { l[n - 1].rs.push(...l[n].rs); l[n - 1].n1 = l[n].n1; l.splice(n--, 1); }
        let m = -1, para = null; for (let n = 0; n < l.length; n++) { const q = l[n], c = q.n1 - q.n0; if (c >= 6 || (m >= 0 && c >= l[m].n1 - l[m].n0)) continue; let v = null; for (const o of [l[n - 1], l[n + 1]]) if (o && o.t === q.t && (o.n1 === q.n0 || o.n0 === q.n1) && (!v || o.n1 - o.n0 > v.n1 - v.n0)) v = o; if (v) { m = n; para = v; } } if (m < 0) break; l[m].mat = para.mat; this.soma('emendado');
      }
      for (const q of l) for (const r of q.rs) for (const e of r.e) { const w = this.entre(e[0], r.l); if (!COM_ACAB[w] && w !== P.quebrada) continue; const g = guarda(r, e); const chave = g * 4 + (g === e[0] ? r.l : OPOSTO[r.l]); if (this.c.acab[g] !== q.mat) muros.set(chave, q.mat); if (w === P.muro) { const y = this.cume(casa[g] || casa[g === e[0] ? e[1] : e[0]]); if (y) topos.set(chave, y); } }
    }
  }

  /** Para cada célula, o prédio (número mais um) em cujo lote ela está. */
  lotes() { const q = new Uint16Array(AREA); for (const p of this.s.predios) { const r = p.lote || p, x0 = Math.max(0, r.x0 - this.X0), z0 = Math.max(0, r.z0 - this.Z0), x1 = Math.min(TAM, r.x1 - this.X0), z1 = Math.min(TAM, r.z1 - this.Z0); for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) q[z * TAM + x] = p.i + 1; } return q; }
  /** O que o dono pôs em cima do muro, igual no lote inteiro: 1 caco de vidro, 2 cerca elétrica, 3 arame farpado. */
  cume(n) { const v = this.dado(n * 7 + 3, 61), renda = n ? this.s.predios[n - 1]?.renda ?? 1 : -1; if (renda >= 3) return v < 0.6 ? 2 : v < 0.68 ? 1 : 0; if (renda === 2) return v < 0.26 ? 2 : v < 0.5 ? 1 : 0; if (renda >= 0) return v < 0.27 ? 1 : v < 0.36 ? 3 : 0; return 0; }

  // ---- 8. o que estava pendurado, e a conferência -------------------------------------------------------------------
  pendurados() {
    for (const o of this.s.objetos) { if (o.k !== 0 || o.lado !== undefined || !PRESO.has(o.tipo) || this.fora.has(o)) continue; const i = this.i(o), l = o.preso ?? COSTAS[o.r & 3]; const havia = (this.antes[i] >> (l * 4)) & 15 || (this.v(i, l) >= 0 && (this.antes[this.v(i, l)] >> (OPOSTO[l] * 4)) & 15); if (!havia || this.segura(i, l)) continue; const q = [1, 3, 2].map((n) => (l + n) & 3).find((n) => this.segura(i, n)); if (q === undefined) { this.fora.add(o); this.soma('papel_fora'); continue; } o.r = COSTAS.indexOf(q); if (o.preso !== undefined) o.preso = q; }
  }
  segura(i, l) { const t = this.entre(i, l); return t === P.parede || t === P.muro || t === P.tabuas || t === P.zinco; }
  presas() { const al = alcance(this.s, this.dados, beiras(this.s)); return new Set(this.s.predios.filter((p) => entradaDe(this.s, p, al) === false).map((p) => p.i)); }
  /** Muro fechado aqui não pode ter prendido casa nenhuma. */
  soltar(antes) { const agora = [...this.presas()].filter((n) => !antes.has(n)); if (agora.length) this.soma('casa_presa', agora.length); this.novasPresas = agora; }
}
