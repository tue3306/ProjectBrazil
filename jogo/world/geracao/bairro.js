// Bairro de rua reta: quarteirões, fileiras de lotes, praça, campinho, vila, cemitério, baldio. Base do Subúrbio, do Centro, da Orla e do Sol da Chapada.
import { TAM, AREA, DX, DZ, OPOSTO, PISO } from '../tabelas.js';
import { mistura } from '../../core/sementes.js'; import { versaoDe } from '../mapas.js';
import { Obra, O, CARROS, onda, dado } from './regioes/obra.js';
import { espalhar } from './miudezas.js';
import { Canteiro, DE_FRENTE } from './canteiro.js';
import { soltarPresas } from './passagem.js';
import { CENAS, espalharCenas, marcarCasa, corpo, poca } from './cenas.js';
const LADO = TAM + 12, MARGEM = 6, TAU = Math.PI * 2;
/** Sorteio que não depende da semente do mundo: o desenho das ruas e dos quarteirões é sempre o mesmo. */
export const fixo = (...p) => mistura(...p) / 4294967296;
export const escolher = (v, pesos) => { let t = 0; for (const k in pesos) t += pesos[k]; let r = v * t; for (const k in pesos) if ((r -= pesos[k]) < 0) return k; return Object.keys(pesos)[0]; };

export class Bairro {
  constructor(a, regiao) {
    Object.assign(this, { a, regiao, s: a.sorteio, sx: a.sx, sz: a.sz, x0: a.sx * TAM, z0: a.sz * TAM, planta: a.planta, terreno: a.terreno, dados: a.ctx.dados, minha: a.minha, f: a.terreno.ficha(a.sx, a.sz) }); const { f } = this;
    this.dentro = new Uint8Array(AREA); let n = 0; for (let z = 0; z < TAM; z++) for (let x = 0; x < TAM; x++) if (a.minha(this.x0 + x, this.z0 + z)) { this.dentro[z * TAM + x] = 1; n++; } this.area = n;
    this.o = a.obra || new Obra(a); if (!a.obra) for (let z = 0; z < TAM; z++) for (let x = 0; x < TAM; x++) { const i = z * TAM + x, j = this.j(x, z); if (f.via[j] >= 0 && !f.tunel[j]) this.o.ocup[i] = a.terreno.linhas[f.via[j]].via.tipo === 'trilho' ? O.PATIO : O.PISTA; }
    this.meu = (x, z) => { const i = this.o.i(x, z); return i >= 0 && this.dentro[i] === 1; }; this.casas = []; this.quintais = []; this.nomes = [];
  }
  j(x, z) { return (z + MARGEM) * LADO + x + MARGEM; }
  costa(x, z) { return this.f.costa[this.j(x - this.x0, z - this.z0)]; }
  /** Pinta o chão cru da região. fn(x, z, costa, i) → nome do piso, [piso, altura] ou null (deixa como está). */
  chao(fn) { const { o, f } = this; for (let z = 0; z < TAM; z++) for (let x = 0; x < TAM; x++) { const i = z * TAM + x; if (!this.dentro[i] || o.ocup[i] !== O.LIVRE) continue; const r = fn(this.x0 + x, this.z0 + z, f.costa[this.j(x, z)], i); if (!r) continue; if (typeof r === 'string') o.c0.piso[i] = PISO[r]; else { o.c0.piso[i] = PISO[r[0]]; o.c0.altura[i] = r[1]; if (r[2]) o.ocup[i] = r[2]; } } }
  /** Mão pesada no trilho: rua nenhuma cruza, fora as passagens de nível. */
  perto(x, z, tipo, folga) { const v = this.terreno.via(x, z); void folga; return v?.tipo === tipo; }
  rua(emX, c, op = {}) { const { x0, z0 } = this; const passa = op.cruza ? this.meu : (x, z) => this.meu(x, z) && !(this.trilhos?.(x, z)); this.o.rua({ emX, c, de: (emX ? x0 : z0) + (op.de ?? 0), ate: (emX ? x0 : z0) + (op.ate ?? TAM), larg: 8, calc: 2, minha: (x, z) => passa(x, z) && (!op.minha || op.minha(x, z)), ...op.via }); }
  /** Altura da calçada na frente de um lote (para a porta não ficar num degrau). */
  frenteDo(x0, z0, w, d, lado) { const x = lado === 1 ? x0 + w : lado === 3 ? x0 - 1 : x0 + (w >> 1), z = lado === 2 ? z0 + d : lado === 0 ? z0 - 1 : z0 + (d >> 1); const h = this.o.h(x, z); return h; }
  /** Um prédio num retângulo com a frente para o lado. Encolhe os fundos se for preciso. Devolve a casa ou null. */
  erguer(p, op = {}) {
    const { o } = this; let { x0, z0, w, d } = p; const l = p.frente;
    for (let t = 0; t < 3; t++) {
      if (w > 3 && d > 3) { const base = Math.round(this.frenteDo(x0, z0, w, d, l) * 100) / 100; const r = base === base ? o.erguer({ regiao: this.regiao, ...p, x0, z0, w, d, base: p.base ?? base }, { minha: this.meu, soleira: 0, margem: 2, desnivel: 4.5, ...op }) : null; if (r) { const c = { ...(r.lote || { x0, z0, x1: x0 + w, z1: z0 + d }), p: r, lado: l, tipo: p.tipo, base }; this.casas.push(c); if (p.historia) this.nomear(p.nome, p.historia, c); return c; } }
      if (op.rigido) return null; const c = l % 2 ? w : d, m = Math.floor(c * 0.24); if (l === 0) d -= m; else if (l === 2) { z0 += m; d -= m; } else if (l === 3) w -= m; else { x0 += m; w -= m; }
    } return null;
  }
  nomear(nome, textoId, c) { const x = c.lado === 1 ? c.x1 : c.lado === 3 ? c.x0 - 1 : (c.x0 + c.x1) >> 1, z = c.lado === 2 ? c.z1 : c.lado === 0 ? c.z0 - 1 : (c.z0 + c.z1) >> 1; this.planta.ponto('descoberta', x, z, 0, { nome, textoId }); this.nomes.push(nome); }
  /** Há rua, calçada ou viela na testada deste lote? Olha da frente para fora em três pontos: lote alheio, quintal e água no caminho não servem. */
  temFrente(r, lado, alcance = 9) { let n = 0; for (const q of [0.25, 0.5, 0.75]) { let x = lado === 1 ? r.x0 + r.w : lado === 3 ? r.x0 - 1 : Math.floor(r.x0 + r.w * q), z = lado === 2 ? r.z0 + r.d : lado === 0 ? r.z0 - 1 : Math.floor(r.z0 + r.d * q); for (let d = 0; d < alcance; d++, x += DX[lado], z += DZ[lado]) { if (this.o.i(x, z) < 0) break; const v = this.o.o(x, z); if (v === O.PISTA || v === O.CALCADA || v === O.DETALHE) { n++; break; } if (v === O.LOTE || v === O.PATIO || v === O.AGUA) break; } } return n > 1; }
  /** Prédio solto no terreno: a porta vai para a rua que se vê dali, quando há uma. */
  viradoParaRua(p) { if (!this.exigeFrente) return p; for (const alcance of [9, 20, 44]) { const l = [p.frente, 2, 0, 1, 3].find((q) => this.temFrente(p, q, alcance)); if (l !== undefined) return { ...p, frente: l }; } return p; }
  /** Fileira de lotes ao longo de um lado do quarteirão. escolhe(resta, n, ponta) → { tipo, w, d, recuo?, vao?, ... } ou null para deixar vazio. */
  fileira(b, lado, prof, escolhe, { solta = !this.exigeFrente } = {}) {
    const emX = lado % 2 === 0, ini = emX ? b.x0 : b.z0, fim = emX ? b.x1 : b.z1; let u = ini, n = 0; const feitas = [];
    while (u < fim - 4) {
      const p = escolhe(fim - u, n, u === ini || fim - u < 14); n++; if (!p) { u += 5; continue; } const { w: larg, d: fundos = prof, vao = 0, recuo = 0, vazio, ...resto } = p; const w = fim - u - larg < 5 ? fim - u : Math.min(larg, fim - u), d = Math.min(fundos, prof - recuo);
      const ret = emX ? { x0: u, z0: lado === 0 ? b.z0 + recuo : b.z1 - recuo - d, w, d } : { x0: lado === 3 ? b.x0 + recuo : b.x1 - recuo - d, z0: u, w: d, d: w }; if (vazio) { if (this.o.livre(ret.x0, ret.z0, ret.w, ret.d, { minha: this.meu, desnivel: 6 })) this.quintais.push({ ...ret, lado, tipo: vazio }); u += w + vao; continue; }
      const l = solta || this.temFrente(ret, lado) ? lado : [(lado + 1) % 4, (lado + 3) % 4, (lado + 2) % 4].find((q) => this.temFrente(ret, q)); if (l === undefined) { u += 4; continue; } /* sem rua em lado nenhum: ninguém constrói ali */
      const c = resto.lote ? resto.lote(ret, l) : this.erguer({ ...resto, ...ret, frente: l }); if (c) { feitas.push(c); u += w + vao; } else u += 4;
    } return feitas;
  }
  /** Lote murado com a casa solta dentro e quintal de verdade em volta. c: { tipo, cw, cd, recuo, lateral, muro, portao, casa: {...} } */
  loteComQuintal(r, lado, c) {
    const { o, s } = this; if (!o.livre(r.x0, r.z0, r.w, r.d, { minha: this.meu, desnivel: 3.2 })) return null; const h = this.frenteDo(r.x0, r.z0, r.w, r.d, lado); if (h !== h) return null; const base = Math.round(h * 100) / 100; o.nivelar(r.x0, r.z0, r.w, r.d, base, 2);
    const W = lado % 2 ? r.d : r.w, D = lado % 2 ? r.w : r.d, cw = Math.min(c.cw, W - 2), cd = Math.min(c.cd, D - 3), rec = Math.min(c.recuo, D - cd - 1), lat = Math.min(c.lateral, W - cw); const m = (u, v, w, d) => (lado === 2 ? { x0: r.x0 + u, z0: r.z0 + D - v - d, w, d } : lado === 0 ? { x0: r.x0 + W - u - w, z0: r.z0 + v, w, d } : lado === 1 ? { x0: r.x0 + D - v - d, z0: r.z0 + W - u - w, w: d, d: w } : { x0: r.x0 + v, z0: r.z0 + u, w: d, d: w });
    const meia = Math.max(1, Math.min(W - 2, c.portao ?? Math.floor(W / 2))); if (c.muro !== 'nada') o.murar(r.x0, r.z0, r.w, r.d, { tipo: c.muro, acab: c.acabMuro || 'chapisco', falhas: 0, portao: { lado, pos: lado === 0 || lado === 1 ? W - 1 - meia : meia, tipo: c.portaoTipo || 'portao_madeira' } });
    const k = m(lat, rec, cw, cd); const casa = this.erguer({ ...c.casa, tipo: c.tipo, x0: k.x0, z0: k.z0, w: k.w, d: k.d, frente: lado, base }, { rigido: true, margem: 0, desnivel: 9 }); o.marcarArea(r.x0, r.z0, r.w, r.d, O.PATIO); if (casa) o.marcarArea(k.x0, k.z0, k.w, k.d, O.LOTE);
    const q = { ...r, lado, tipo: 'quintal', falhas: c.muro === 'nada' ? 0 : c.falhas ?? 0.05, casa, m, W, D, base, rec, lat, cw, cd }; this.quintais.push(q); return casa ? Object.assign(casa, { quintal: q }) : q;
  }
  /** Casas grudadas dos dois lados de uma viela com portão: a vila. */
  vila(b, { nome, historia, acab } = {}) {
    const { o, s } = this, emX = b.x1 - b.x0 >= b.z1 - b.z0; const meio = emX ? (b.z0 + b.z1) >> 1 : (b.x0 + b.x1) >> 1, lados = emX ? [2, 0] : [1, 3]; const f1 = versaoDe(this.dados) >= 2 && (emX ? b.z1 - b.z0 : b.x1 - b.x0) >= 24 ? 1 : 0; /* mapa novo: beco de serviço de 1 m atrás de cada fileira, para o quintal ter portão de fundos */ const A = emX ? { ...b, z0: b.z0 + f1, z1: meio - 2 } : { ...b, x0: b.x0 + f1, x1: meio - 2 }, B = emX ? { ...b, z0: meio + 2, z1: b.z1 - f1 } : { ...b, x0: meio + 2, x1: b.x1 - f1 };
    o.patio(emX ? b.x0 : meio - 2, emX ? meio - 2 : b.z0, emX ? b.x1 - b.x0 : 4, emX ? 4 : b.z1 - b.z0, 'paralelepipedo', { falha: 0.2, outro: 'grama_seca' }); if (f1) for (const e of [0, 1]) o.patio(emX ? b.x0 : e ? b.x1 - 1 : b.x0, emX ? (e ? b.z1 - 1 : b.z0) : b.z0, emX ? b.x1 - b.x0 : 1, emX ? 1 : b.z1 - b.z0, 'cimento', { falha: 0.3, outro: 'mato_alto' }); const cor = acab || s.um(['cal', 'amarelo_velho', 'azul_velho', 'rosa_velho']); const p = (emX ? b.z1 - meio - 2 : b.x1 - meio - 2) - f1;
    const f = () => ({ tipo: 'casa_simples', w: 5, d: Math.min(11, p), acab: s.chance(0.8) ? cor : s.um(['mofado', 'reboco_cru']), estado: this.estado(), renda: 1, cobertura: 'telha' }); this.fileira(A, lados[0], Math.min(11, p), f, { solta: true }); this.fileira(B, lados[1], Math.min(11, p), f, { solta: true });
    for (const e of [0, 1]) for (let a = -2; a < 2; a++) { const x = emX ? (e ? b.x1 - 1 : b.x0) : meio + a, z = emX ? meio + a : e ? b.z1 - 1 : b.z0, l = emX ? (e ? 1 : 3) : e ? 2 : 0; if (this.meu(x, z) && o.o(x, z) === O.PATIO) { if (Math.abs(a + 0.5) < 1) this.planta.porta(x, z, 0, l, 'portao_ferro', { aberta: s.chance(0.6) }); else this.planta.parede(x, z, 0, l, 'grade', 'concreto'); } }
    if (nome) this.nomear(nome, historia, { x0: b.x0, z0: meio, x1: b.x1, z1: meio + 1, lado: 0 }); this.vielas = [...(this.vielas || []), emX ? { x0: b.x0, z0: meio - 2, w: b.x1 - b.x0, d: 4 } : { x0: meio - 2, z0: b.z0, w: 4, d: b.z1 - b.z0 }];
  }
  estado() { return this.s.porPeso(this.estados || { abandonada: 48, saqueada: 30, mofada: 10, habitada: 6, queimada: 6 }); }

  // ---- segunda parte: Canteiro ----------------------------------------------------------------------------------
  /** Fecha a parte das obras e abre o canteiro de miudezas. */
  canteiro() {
    const { a, o } = this; const q = (this.q = new Canteiro({ ctx: a.ctx, planta: a.planta, terreno: a.terreno, sorteio: a.sorteio, minha: a.minha, sx: a.sx, sz: a.sz })); q.sincronizar(); const oc = q.camadaDe(q.oc, 0); for (let i = 0; i < AREA; i++) if (o.ocup[i] === O.CARRO) oc[i] = 2; else if (o.ocup[i] === O.AGUA) oc[i] = 1; return q;
  }
  /** Última volta: toda casa tem de ter caminho a pé da borda até a porta. O que estiver no meio sai; barranco vira rampa. */
  conferir() { return (this.presos = soltarPresas(this.planta, this.dados, this.casas.map((c) => c.p))); }
  /** Células por ocupação da Obra, sem casa por cima. */
  celulas(...tipos) { const l = [], { o, q } = this; for (let i = 0; i < AREA; i++) if (this.dentro[i] && tipos.includes(o.ocup[i]) && !o.c0.comodo[i]) l.push([this.x0 + (i % TAM), this.z0 + ((i / TAM) | 0)]); void q; return l; }
  /** Cenas de rua, casa marcada, papel na parede e lixo. */
  vestirRuas({ cenas = 5, pesos, papeis = [], grafites = [], por = 0.11, ruim = 0.6, trocar, marcadas = 0.3 } = {}) {
    const { q, o, s } = this; const rua = this.celulas(O.PISTA, O.CALCADA); const passa = (x, z) => { const v = o.o(x, z); return (v === O.PISTA || v === O.CALCADA || v === O.PATIO || v === O.DETALHE) && q.ocupado(x, z) < 2 && !q.dentroDeCasa(x, z); }; if (rua.length > 200) espalharCenas(q, { celulas: rua, passa }, cenas, pesos || { corredor_de_sangue: 3, barricada_rompida: 3, fuga: 3, brinquedo_sozinho: 2, velorio: 1.4, fila_da_agua: 1.2, triagem: 1, fogueira_de_corpos: 1.2, cachorro_de_guarda: 1.4, linha_de_latas: 1.4 });
    this.papelada(papeis, grafites); this.marcarPortas(marcadas); this.devolver(); espalhar(o, { minha: this.meu, por, ruim, trocar });
  }
  /** Devolve à Obra o que o canteiro sabe: objetos postos, soleiras de porta e quintais já vestidos ficam fora do lixo solto. */
  devolver() { const { o, q } = this; o.vistos = 0; o.sincronizar(); const r = q.res[0]; if (r) for (let i = 0; i < AREA; i++) if (r[i] && o.ocup[i] !== O.LOTE) o.ocup[i] = O.DETALHE; for (const l of this.quintais) if (l.m) o.marcarArea(l.x0, l.z0, l.w, l.d, O.LOTE); }
  papelada(papeis, grafites, chance = 0.035) { const { q, s } = this; if (!papeis.length) return; for (const [x, z] of this.celulas(O.CALCADA, O.PATIO)) { if (!s.chance(chance)) continue; const l = q.encosto(x, z); if (l >= 0) q.cartaz(x, z, 0, l, s.um(grafites.length && s.chance(0.45) ? grafites : papeis)); } }
  marcarPortas(chance) { const { q, s } = this; for (const c of this.casas) { if (!s.chance(chance) || c.p.estado === 'habitada') continue; const p = q.portas.find((v) => v.k === 0 && v.x >= c.x0 && v.x < c.x1 && v.z >= c.z0 && v.z < c.z1 && q.dentroDeCasa(v.x, v.z) && !q.dentroDeCasa(v.x + DX[v.lado], v.z + DZ[v.lado])); if (p) marcarCasa(q, p, s.porPeso({ x: 3, arrombada: 4, bilhete: 3 })); } }
  /** Fio de poste a poste na calçada: postes já saem de Obra.postes. */

  // ---- espaços abertos ------------------------------------------------------------------------------------------
  /** Campo de terra com trave, linha apagada e o que sobrou do último jogo. */
  campo(b, { nome, historia, covas = false } = {}) {
    const { o, q, s } = this; const W = b.x1 - b.x0, D = b.z1 - b.z0; if (!o.livre(b.x0, b.z0, W, D, { minha: this.meu, desnivel: 7 })) return false; o.nivelar(b.x0, b.z0, W, D, undefined, 3); for (let z = b.z0; z < b.z1; z++) for (let x = b.x0; x < b.x1; x++) { const n = onda(x / 9, z / 9, 401); o.chao(x, z, n > 0.66 ? 'mato_alto' : n > 0.48 ? 'grama_seca' : 'terra'); o.marcar(x, z, O.PATIO); }
    this.depois(() => { const { q } = this; const risca = (x, z) => { if (dado(x, z, 402) < 0.72) q.pintar(x, z, 'faixa_branca'); }; for (let x = b.x0 + 3; x < b.x1 - 3; x++) { risca(x, b.z0 + 2); risca(x, b.z1 - 3); } for (let z = b.z0 + 2; z < b.z1 - 2; z++) { risca(b.x0 + 3, z); risca(b.x1 - 4, z); risca((b.x0 + b.x1) >> 1, z); } const cz = ((b.z0 + b.z1) >> 1) - 2; q.por('trave', b.x0 + 3, cz); q.por('trave', b.x1 - 4, cz, 0, 2); const x = (b.x0 + b.x1) >> 1, z = (b.z0 + b.z1) >> 1; q.espalhar(x, z, 0, 14, [['garrafas_vazias', 3], ['sapato_perdido', 4], ['corpo', 2], ['poca_sangue', 4], ['capim', 14], ['lixo_solto', 5]]);
      if (covas) for (let a = x + 3; a < b.x1 - 6; a += 3) for (let c = b.z0 + 4; c < b.z1 - 5; c += 4) if (s.chance(0.7) && Math.abs(c - cz) > 3 && q.por('cova', a, c, 0, 0, { aberta: s.chance(0.12) }) && s.chance(0.8)) q.por('cruz_madeira', a, c - 1, 0, 0, {}, { sobre: true }); for (let a = b.x0 + 6; a < b.x1 - 6; a += 9) q.por('banco_praca', a, b.z0, 0, 0); }); if (nome) this.nomear(nome, historia, { ...b, lado: 0 }); void q; return true;
  }
  /** Praça: piso, bancos, árvore velha, coreto de concreto, brinquedo enferrujado e a feira que não desmontou. */
  praca(b, { nome, historia, piso = 'calcada', igreja } = {}) {
    const { o, s } = this; const W = b.x1 - b.x0, D = b.z1 - b.z0; if (!o.livre(b.x0, b.z0, W, D, { minha: this.meu, desnivel: 7 })) return false; o.nivelar(b.x0, b.z0, W, D, undefined, 3); if (igreja) { const c = this.erguer({ tipo: igreja.tipo || 'igreja', x0: ((b.x0 + b.x1) >> 1) - 7, z0: b.z0 + 1, w: 14, d: Math.min(26, D - 14), frente: 2, estado: 'abandonada', renda: 1, ...igreja }, { base: undefined }); void c; }
    const cx = (b.x0 + b.x1) / 2, cz = igreja ? b.z1 - 8 : (b.z0 + b.z1) / 2; for (let z = b.z0; z < b.z1; z++) for (let x = b.x0; x < b.x1; x++) { if (o.o(x, z) !== O.LIVRE) continue; const r = Math.hypot(x + 0.5 - cx, z + 0.5 - cz), diag = Math.min(Math.abs(Math.abs(x + 0.5 - cx) - Math.abs(z + 0.5 - cz) * (W / D)), 9); const beira = Math.min(x - b.x0, z - b.z0, b.x1 - 1 - x, b.z1 - 1 - z); o.chao(x, z, r < 5 || diag < 1.5 || beira < 2 ? (dado(x, z, 5) < 0.06 ? 'terra' : piso) : onda(x / 6, z / 6, 9) > 0.55 ? 'terra' : 'grama_seca'); o.marcar(x, z, O.PATIO); }
    this.depois(() => { const { q } = this; const x = Math.floor(cx), z = Math.floor(cz); if (!igreja) q.por(s.um(['fonte', 'estatua']), x - 1, z - 1); for (const [a, c, r] of [[-5, -5, 1], [4, -5, 3], [-5, 4, 1], [4, 4, 3], [0, 6, 2], [-1, -7, 0]]) q.por('banco_praca', x + a, z + c, 0, r); for (let n = 0; n < W * D * 0.012; n++) q.por(s.porPeso({ arvore_copa: 5, mangueira: 2, ipe: 2, coqueiro: 1, arvore_seca: 1.5 }), b.x0 + s.inteiro(2, W - 3), b.z0 + s.inteiro(2, D - 3)); q.espalhar(b.x0 + 8, b.z1 - 8, 0, 6, [['escorregador', 1], ['balanco', 1], ['gangorra', 1], ['triciclo', 1], ['boneca_pano', 1], ['poca_sangue', 2]]); q.espalhar(b.x1 - 8, b.z1 - 8, 0, 7, [['barraca_feira', 3], ['caixote', 5], ['carrinho_feira', 1], ['lixo_solto', 6], ['corpo_ensacado', 3], ['poste_ornamental', 2]]); q.espalhar(x, z, 0, 10, [['folhas_secas', 12], ['garrafas_vazias', 3], ['corpo', 1], ['jornal_velho', 3], ['lixeira', 2], ['mesa_concreto', 2]]); q.ponto('bicho', x, z, 0, { especie: s.um(['urubu', 'cachorro_preto', 'gato', 'rato']) }); });
    if (nome) this.nomear(nome, historia, { ...b, lado: 0 }); return true;
  }
  /** Baldio: trilha de quem cortava caminho, lixo, fogueira fria, casebre de catador, carro sem nada. */
  baldio(b) {
    const { o, s } = this; for (let z = b.z0; z < b.z1; z++) for (let x = b.x0; x < b.x1; x++) if (o.o(x, z) === O.LIVRE && this.meu(x, z)) { const n = onda(x / 8, z / 8, 77); o.chao(x, z, n > 0.64 ? 'mato_alto' : n > 0.42 ? 'grama_seca' : n > 0.24 ? 'terra' : 'entulho'); } if (b.x1 - b.x0 > 20 && b.z1 - b.z0 > 14) { o.trilha(b.x0 + 1, b.z0 + 2, b.x1 - 2, b.z1 - 2); if (s.chance(0.5)) this.erguer({ tipo: 'barraco', ...this.viradoParaRua({ x0: b.x0 + s.inteiro(3, b.x1 - b.x0 - 10), z0: b.z0 + s.inteiro(3, b.z1 - b.z0 - 10), w: 5, d: 6, frente: s.inteiro(0, 3) }), estado: s.um(['abandonada', 'habitada', 'mofada']), renda: 0 }); for (let n = 0; n < 2; n++) o.carroQualquer(s.entre(b.x0 + 4, b.x1 - 4), s.entre(b.z0 + 4, b.z1 - 4), s.entre(0, 6), 1); }
    this.depois(() => { const { q } = this; const W = b.x1 - b.x0, D = b.z1 - b.z0, n = W * D; for (let i = 0; i < n * 0.05; i++) { const x = b.x0 + s.inteiro(0, W - 1), z = b.z0 + s.inteiro(0, D - 1); if (o.o(x, z) === O.LIVRE || o.o(x, z) === O.PATIO) q.por(s.porPeso({ capim: 20, arbusto: 9, entulho: 7, pneu_solto: 3, lixo_solto: 9, saco_lixo: 4, garrafas_vazias: 5, bananeira: 3, arvore_copa: 2, arvore_seca: 1.4, sofa: 0.8, geladeira: 0.5, corpo_animal: 1, ossada: 0.7, cova: 0.5, colchao: 0.7, pedra_pequena: 3, folhas_secas: 5, mamona: 0 }), x, z, 0, s.inteiro(0, 3)); } if (n > 400 && s.chance(0.6)) CENAS[s.um(['fogueira_de_corpos', 'covas', 'cachorro_de_guarda', 'fuga'])]?.(q, { celulas: Array.from({ length: 40 }, () => [b.x0 + s.inteiro(3, W - 4), b.z0 + s.inteiro(3, D - 4)]), passa: (x, z) => x > b.x0 && z > b.z0 && x < b.x1 && z < b.z1 }); });
  }
  /** Cemitério: muro de cal, alamedas, túmulos, covas novas sem nome e o portão que não fecha mais. */
  cemiterio(b, { nome, historia } = {}) {
    const { o, s } = this; const W = b.x1 - b.x0, D = b.z1 - b.z0; if (!o.livre(b.x0, b.z0, W, D, { minha: this.meu, desnivel: 7 })) return false; o.nivelar(b.x0, b.z0, W, D, undefined, 3); o.patio(b.x0, b.z0, W, D, 'grama_seca', { falha: 0.35, outro: 'terra' }); o.murar(b.x0, b.z0, W, D, { tipo: 'muro', acab: 'cal', falhas: 0.03, portao: { lado: 2, pos: W >> 1, larg: 3, tipo: 'portao_ferro' } }); o.patio((b.x0 + (W >> 1)) | 0, b.z0 + 2, 3, D - 2, 'paralelepipedo', { soLivre: false }); this.erguer({ tipo: 'igrejinha', nome: 'Capela das Almas', x0: b.x0 + (W >> 1) - 3, z0: b.z0 + 2, w: 8, d: 10, frente: 2, acab: 'cal', estado: 'mofada', renda: 0 }, { aceita: undefined });
    this.depois(() => { const { q } = this; const meio = b.x0 + (W >> 1); for (let z = b.z0 + 3; z < b.z1 - 5; z += 4) for (let x = b.x0 + 2; x < b.x1 - 3; x += 2) { if (x > meio - 5 && x < meio + 7 && z < b.z0 + 14) continue; if (Math.abs(x - meio - 1) < 3) continue; const novo = x > meio && z > b.z0 + D * 0.55; if (s.chance(0.12)) continue; if (novo) { q.por('cova', x, z, 0, 0, { aberta: s.chance(0.2) }); if (s.chance(0.7)) q.por('cruz_madeira', x, z - 1, 0, 0, {}, { sobre: true }); } else q.por('tumulo', x, z); if (s.chance(0.1)) q.por(s.um(['vela_acesa', 'planta_vaso', 'imagem_santo']), x, z + 2, 0, 0, { ligado: false }, { sobre: true }); } q.espalhar(b.x1 - 9, b.z1 - 9, 0, 6, [['corpo_ensacado', 9], ['caixao', 3], ['carrinho_mao', 1], ['cinzas', 2]]); q.ponto('horda', b.x1 - 9, b.z1 - 9, 0, { quantos: s.inteiro(4, 8) }); q.ponto('bicho', meio, b.z0 + 16, 0, { especie: 'urubu' }); }); if (nome) this.nomear(nome, historia, { ...b, lado: 2 }); return true;
  }
  /** Coisas que só podem ser postas depois que o canteiro abrir. */
  depois(fn) { (this.fila ??= []).push(fn); }
  rodarFila() { for (const fn of this.fila || []) fn(); this.fila = []; }
}

/** Quintal de casa simples, feito coisa por coisa. q: de loteComQuintal. */
export function vestirLote(B, l, { arvore = 'mangueira', terra = true } = {}) {
  const { q, s } = B, { W, D, m } = l; const em = (u, v) => { const r = m(u, v, 1, 1); return [r.x0, r.z0]; }; const por = (tipo, u, v, r = s.inteiro(0, 3), extra) => { const [w, d] = q.tam(tipo, r); const p = l.lado % 2 ? m(u, v, d, w) : m(u, v, w, d); return q.por(tipo, p.x0, p.z0, 0, r, extra); }; const fundo = l.rec + l.cd; const vf = Math.max(1, D - fundo - 1);
  if (l.falhas) for (let u = 0; u < W; u++) for (const v of [0, D - 1]) { if (!s.chance(l.falhas)) continue; const [x, z] = em(u, v); if (q.reservado(x, z)) continue; q.planta.parede(x, z, 0, v ? OPOSTO[l.lado] : l.lado, 'nada'); q.por('entulho', x, z); }
  const noFundo = (tipo, extra) => { for (let t = 0; t < 7; t++) { const o = por(tipo, s.inteiro(0, W - 1), fundo + s.inteiro(0, vf), undefined, extra); if (o) return o; } return null; }; const naFrente = (tipo, extra) => { for (let t = 0; t < 7; t++) { const o = por(tipo, s.inteiro(0, W - 1), s.inteiro(0, Math.max(0, l.rec - 1)), undefined, extra); if (o) return o; } return null; };
  if (terra) for (let v = 0; v < D; v++) for (let u = 0; u < W; u++) { const [x, z] = em(u, v); const n = onda(x / 5, z / 5, 303); q.pintar(x, z, n > 0.7 ? 'grama_seca' : n > 0.6 ? 'mato_alto' : 'terra_vermelha'); }
  if (vf >= 4 && s.chance(0.72)) noFundo(arvore === 'mangueira' ? s.porPeso({ mangueira: 6, bananeira: 3, arvore_copa: 1, arvore_seca: 1.4 }) : arvore); if (s.chance(0.6)) noFundo('varal', { roupa: s.inteiro(1, 5) }); if (vf >= 5 && s.chance(0.42)) { const g = noFundo('galinheiro', { vazio: s.chance(0.6) }); if (g && s.chance(0.5)) q.ponto('bicho', g.x + 2.5, g.z + 0.5, 0, { especie: s.um(['galinha', 'galinha', 'galo']) }); if (g) q.por('poca_sangue', g.x, g.z + 2, 0, 0, {}, { sobre: true }); }
  const agua = s.n(); if (agua < 0.32) noFundo('poco', { seco: s.chance(0.4), corda: s.chance(0.5) }); else if (agua < 0.58) noFundo('cisterna', { cheia: +s.entre(0, 0.5).toFixed(2) }); else if (agua < 0.8) noFundo('caixa_dagua', { cheia: +s.entre(0, 0.5).toFixed(2), tampa: s.chance(0.5) }); noFundo('tanque'); if (s.chance(0.5)) noFundo('latrina'); if (s.chance(0.35)) noFundo('fogao_lenha');
  if (vf >= 4 && s.chance(0.6)) { const u = s.inteiro(0, Math.max(0, W - 5)), v = fundo + s.inteiro(1, Math.max(1, vf - 3)); for (let b = 0; b < 3; b += 2) for (let a = 0; a < s.inteiro(3, 5); a++) por('horta_canteiro', u + a, v + b, 0, { estado: s.chance(0.85) ? 'morta' : 'viva' }); if (s.chance(0.3)) por('espantalho', u + 1, v + 1); } else if (s.chance(0.3)) { const u = s.inteiro(1, Math.max(1, W - 4)); por('cova', u, D - 3, 0); por('cruz_madeira', u, D - 4, 0); if (s.chance(0.5)) por('vela_acesa', u + 1, D - 3, 0, { ligado: false }); }
  for (const [t, n, c] of [['vaso_balde', 3, 0.5], ['vaso_pneu', 2, 0.5], ['tambor', 2, 0.35], ['balde_goteira', 2, 0.5], ['pneu_solto', 1, 0.4], ['pilha_lenha', 1, 0.35], ['entulho', 3, 0.4], ['garrafas_vazias', 2, 0.4], ['folhas_secas', 4, 0.6], ['capim', 7, 0.6], ['cadeira_plastico', 2, 0.35], ['roupa_espalhada', 1, 0.4], ['lixo_solto', 3, 0.5], ['caixote', 1, 0.4], ['triciclo', 1, 0.12], ['boneca_pano', 1, 0.1], ['sapato_perdido', 1, 0.25], ['planta_vaso', 2, 0.4], ['arbusto', 2, 0.4], ['carrinho_mao', 1, 0.15]]) for (let i = 0; i < n; i++) if (s.chance(c)) (l.rec >= 2 && s.chance(0.35) ? naFrente : noFundo)(t);
  if (s.chance(0.13)) { const [x, z] = em(s.inteiro(1, W - 2), fundo + s.inteiro(0, vf)); if (corpo(q, x, z)) { poca(q, x + 1, z); poca(q, x, z + 2); } }
}
export { O, CARROS, DE_FRENTE, OPOSTO, TAU, TAM, onda, dado, corpo, poca };
