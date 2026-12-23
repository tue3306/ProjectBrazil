// Mesa de trabalho de um setor: sabe o que já está ocupado, assenta prédio, rua, carro, poste e miudeza sem sobrepor nada.
import { TAM, AREA, PISO, DX, DZ } from '../../tabelas.js';
import { levantar } from '../predios.js';
import { onda, dado } from '../terreno.js';
import { mistura } from '../../../core/sementes.js'; import { versaoDe } from '../../mapas.js';
/** O que ocupa cada célula do térreo. */
export const O = { LIVRE: 0, PISTA: 1, CALCADA: 2, LOTE: 3, OBJETO: 4, AGUA: 5, CARRO: 6, DETALHE: 7, PATIO: 8 };
/** Meio comprimento e meia largura de cada veículo, em metros. */
export const CARROS = { hatch: [2, 0.9], sedan: [2.3, 0.9], picape: [2.6, 1], van: [2.6, 1.05], perua: [2.3, 0.9], viatura: [2.3, 0.9], ambulancia: [2.8, 1.1], onibus: [5.8, 1.35], onibus_escolar: [4.6, 1.25], caminhao: [3.8, 1.25], caminhao_carga: [6.2, 1.35], moto: [1, 0.45], bicicleta: [0.9, 0.35], carroca: [1.7, 0.85], barco_pesca: [3.6, 1.3], canoa: [2.2, 0.55], trator: [1.8, 1.1], caminhao_exercito: [3.8, 1.25], jabuti: [3, 1.2] };
export const CORES_CARRO = ['#d9d6cd', '#8c8f92', '#2e3134', '#7a2620', '#2d4a66', '#4d5a3c', '#a3a7a8', '#b98a2f', '#5b3a2a', '#e4e1d8', '#3a5f58', '#6b6e70'];
const FROTA_CIDADE = { hatch: 34, sedan: 20, perua: 10, picape: 10, van: 7, moto: 12, bicicleta: 6 };
const TAU = Math.PI * 2;

export class Obra {
  constructor({ ctx, planta, terreno, sorteio, sx, sz }) { Object.assign(this, { ctx, planta, terreno, sorteio, sx, sz, s: planta.s, x0: planta.x0, z0: planta.z0, moveis: ctx.dados.moveis }); this.c0 = planta.camada(0); this.ocup = new Uint8Array(AREA); this.semente = mistura(String(ctx.semente), 'obra') | 0; this.vistos = 0; }
  i(x, z) { return this.planta.i(x, z); }
  o(x, z) { const i = this.i(x, z); return i < 0 ? 255 : this.ocup[i]; }
  marcar(x, z, v) { const i = this.i(x, z); if (i >= 0) this.ocup[i] = v; }
  marcarArea(x, z, w, d, v) { for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) this.marcar(x + a, z + b, v); }
  h(x, z) { const i = this.i(x, z); return i < 0 ? this.terreno.altura(x, z) : this.c0.altura[i]; }
  nomePiso(x, z) { const i = this.i(x, z); return i < 0 ? 0 : this.c0.piso[i]; }
  chao(x, z, piso, h) { const i = this.i(x, z); if (i < 0) return; this.c0.piso[i] = PISO[piso]; if (h !== undefined) this.c0.altura[i] = h; }
  /** Área inteira no setor, sem nada em cima? aceita: lista de ocupações toleradas. desnivel máximo entre células. */
  livre(x, z, w = 1, d = 1, { aceita = SO_LIVRE, desnivel = 0.6, minha } = {}) {
    if (x < this.x0 || z < this.z0 || x + w > this.x0 + TAM || z + d > this.z0 + TAM) return false; let lo = Infinity, hi = -Infinity;
    for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) { const i = this.i(x + a, z + b); if (!aceita[this.ocup[i]]) return false; const h = this.c0.altura[i]; if (h !== h) return false; if (h < lo) lo = h; if (h > hi) hi = h; if (minha && !minha(x + a, z + b)) return false; } return hi - lo <= desnivel;
  }
  tam(tipo, r = 0) { const m = this.moveis[tipo]; return r % 2 ? [m.tam[1], m.tam[0]] : m.tam; }
  /** Põe um objeto do térreo se couber. Devolve o objeto ou null. */
  por(tipo, x, z, r = 0, extra, op) { const m = this.moveis[tipo]; if (!m) return null; const [w, d] = r % 2 ? [m.tam[1], m.tam[0]] : m.tam; if (!this.livre(x, z, w, d, op)) return null; const o = this.planta.objeto(tipo, x, z, 0, r, extra); if (o) this.marcarArea(x, z, w, d, m.solido ? O.OBJETO : O.DETALHE); return o; }
  /** Miudeza em cima de rua, calçada ou pátio. */
  largar(tipo, x, z, r = 0, extra) { return this.por(tipo, x, z, r, extra, EM_TUDO); }
  /** Marca tudo o que os módulos de outras equipes puseram direto na planta. */
  sincronizar() { const { objetos, predios } = this.s; for (; this.vistos < objetos.length; this.vistos++) { const o = objetos[this.vistos]; if (o.k !== 0 || o.lado !== undefined) continue; const [w, d] = this.tam(o.tipo, o.r); for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) { const i = this.i(o.x + a, o.z + b); if (i >= 0 && this.ocup[i] !== O.LOTE) this.ocup[i] = this.moveis[o.tipo].solido ? O.OBJETO : O.DETALHE; } } for (const p of predios) if (!p.visto) { p.visto = true; } const c = this.c0.comodo; for (let i = 0; i < AREA; i++) if (c[i] && this.ocup[i] !== O.AGUA) this.ocup[i] = O.LOTE; for (const p of predios) delete p.visto; }

  // ---- terreno -------------------------------------------------------------------------------------------------
  media(x, z, w, d) { let s = 0, n = 0; for (let b = 0; b < d; b += 2) for (let a = 0; a < w; a += 2) { s += this.h(x + a, z + b); n++; } return s / n; }
  /** Deixa o retângulo no nível h e emenda com o que há em volta. Não mexe em via nem em prédio. */
  nivelar(x, z, w, d, h = this.media(x, z, w, d), margem = 4) {
    for (let b = -margem; b < d + margem; b++) for (let a = -margem; a < w + margem; a++) { const i = this.i(x + a, z + b); if (i < 0) continue; const t = Math.max(-a, a - w + 1, -b, b - d + 1, 0); const oc = this.ocup[i]; if (oc === O.LOTE || oc === O.AGUA || oc === O.PISTA || oc === O.CALCADA) continue; const u = t / (margem + 1); this.c0.altura[i] += (h - this.c0.altura[i]) * (1 - u); } return h;
  }
  /** Tira o que é solto (lixo, mato, placa) de dentro de um retângulo que vai virar prédio. */
  tirar(x, z, w, d) {
    let tem = false; for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) { const i = this.i(x + a, z + b); if (i >= 0 && (this.ocup[i] === O.OBJETO || this.ocup[i] === O.DETALHE)) { tem = true; this.ocup[i] = O.LIVRE; } } if (!tem) return;
    const l = this.s.objetos; let n = 0, antes = 0; for (let q = 0; q < l.length; q++) { const o = l[q], t = o.k === 0 && this.tam(o.tipo, o.r); if (t && o.x < x + w && o.x + t[0] > x && o.z < z + d && o.z + t[1] > z) { if (q < this.vistos) antes++; continue; } l[n++] = o; } l.length = n; this.vistos -= antes;
  }
  /** Encolhe um retângulo até ele sair de cima das ruas e calçadas: avenida larga come a frente do quarteirão. */
  aparar(x, z, w, d) {
    const rua = (a, b) => { const o = this.o(a, b); return o === O.PISTA || o === O.CALCADA || o === O.AGUA; }; const conta = (n, f) => { let c = 0; for (let q = 1; q < n; q += 2) if (f(q)) c++; return c > n * 0.06; };
    for (let volta = 0; volta < 30 && w > 8 && d > 8; volta++) { let mexeu = false; if (conta(d, (q) => rua(x, z + q))) { x++; w--; mexeu = true; } if (conta(d, (q) => rua(x + w - 1, z + q))) { w--; mexeu = true; } if (conta(w, (q) => rua(x + q, z))) { z++; d--; mexeu = true; } if (conta(w, (q) => rua(x + q, z + d - 1))) { d--; mexeu = true; } if (!mexeu) break; } return { x, z, w, d };
  }
  /** Procura, em volta de um ponto, um lugar livre do tamanho pedido. */
  vaga(x, z, w, d, op = {}, passos = VAGAS) { for (const [a, b] of passos) if (this.livre(x + a, z + b, w, d, op)) return [x + a, z + b]; return null; }
  /** Assenta e ergue um prédio (tipos em data/predios.json). Devolve o prédio ou null se não couber. aceita: ocupações toleradas. */
  erguer(p, { minha, margem = 3, soleira = 0.15, folga = 0, aceita = SO_LIVRE, desnivel = 5 } = {}) {
    const linha = this.ctx.dados.predios?.[p.tipo]; let { x0, z0, w, d } = p; if (linha?.min && linha?.max) { const deita = p.frente % 2 === 1; const [mw, md] = deita ? [linha.min[1], linha.min[0]] : linha.min, [xw, xd] = deita ? [linha.max[1], linha.max[0]] : linha.max; if (w < mw || d < md) return null; if (w > xw) { x0 += p.frente === 1 ? w - xw : p.frente === 3 ? 0 : (w - xw) >> 1; w = xw; } if (d > xd) { z0 += p.frente === 2 ? d - xd : p.frente === 0 ? 0 : (d - xd) >> 1; d = xd; } }
    if (!this.livre(x0 - folga, z0 - folga, w + folga * 2, d + folga * 2, { minha, aceita: comMiudeza(aceita), desnivel })) return null; this.tirar(x0, z0, w, d);
    const base = Math.round((p.base ?? this.media(x0, z0, w, d) + soleira) * 100) / 100; this.nivelar(x0, z0, w, d, base - soleira, margem);
    const antes = this.s.objetos.length; const predio = levantar(this.planta, { estado: 'abandonada', renda: 1, ...p, x0, z0, w, d, base }, this.sorteio); this.marcarArea(x0, z0, w, d, O.LOTE); this.vistos = Math.max(this.vistos, antes); return predio;
  }

  // ---- ruas de malha -------------------------------------------------------------------------------------------
  /** Rua reta. emX: corre ao longo de x, com eixo em z = c. minha: células permitidas. */
  rua({ emX, c, de, ate, larg = 8, calc = 2, piso = 'asfalto_velho', passeio = 'calcada', faixa = null, traco = null, minha }) {
    const m = larg / 2, t = m + calc; const a0 = Math.max(de, emX ? this.x0 : this.z0), a1 = Math.min(ate, (emX ? this.x0 : this.z0) + TAM);
    for (let u = a0; u < a1; u++) for (let v = Math.floor(c - t); v < c + t; v++) {
      const x = emX ? u : v, z = emX ? v : u, i = this.i(x, z); if (i < 0 || (minha && !minha(x, z))) continue; const d = Math.abs(v + 0.5 - c), oc = this.ocup[i]; if (oc === O.AGUA || oc === O.LOTE || oc === O.OBJETO) continue;
      if (d < m) { if (oc === O.PISTA) continue; if (oc === O.CALCADA) this.c0.altura[i] -= 0.12; const pintada = (faixa && d < 0.5 && u % 7 < 4) || (traco && v === Math.floor(c) && u % 7 < 4); const gasto = onda(x / 6, z / 6, this.semente + 3); this.c0.piso[i] = PISO[pintada ? faixa || traco : gasto > 0.86 && piso === 'asfalto_velho' ? 'terra' : piso]; this.ocup[i] = O.PISTA; }
      else if (oc === O.LIVRE) { this.c0.piso[i] = PISO[onda(x / 4, z / 4, this.semente + 4) > 0.88 ? 'terra' : passeio]; this.c0.altura[i] += 0.12; this.ocup[i] = O.CALCADA; }
    }
  }
  /** Faixa de pedestre atravessando a rua. */
  zebra({ emX, c, u, larg = 8 }) { for (let v = Math.ceil(c - larg / 2); v < c + larg / 2; v++) for (let q = 0; q < 3; q++) { const x = emX ? u + q : v, z = emX ? v : u + q; if (this.o(x, z) === O.PISTA && v % 2 === 0) this.chao(x, z, 'faixa_branca'); } }
  /** Fileira de postes com fio dos dois lados ou de um só. desvia: conta também o poste da esquina (sem isso o quarteirão curto fica com um poste só, longe demais para o fio) e, na vaga ocupada, procura lugar até tantos metros ao lado. */
  postes({ emX, c, de, ate, larg = 8, passo = 32, lado = 1, tipo = 'poste', minha = null, desvia = 0 }) {
    for (let u0 = Math.ceil((desvia ? de - 6 : de) / passo) * passo + 6; u0 < ate; u0 += passo) { const v = lado > 0 ? Math.ceil(c + larg / 2) : Math.floor(c - larg / 2) - 1; let u = u0; const livre = (w) => { const q = this.o(emX ? w : v, emX ? v : w); return q === O.CALCADA || q === O.LIVRE; }; if (!livre(u)) for (let n = 1; n <= desvia; n++) if (u0 + n < ate && livre(u0 + n)) { u = u0 + n; break; } else if (u0 - n > de && livre(u0 - n)) { u = u0 - n; break; } const x = emX ? u : v, z = emX ? v : u; if (minha && !minha(x, z)) continue; if (this.o(x, z) !== O.CALCADA && this.o(x, z) !== O.LIVRE) continue; const o = this.largar(tipo, x, z, emX ? (lado > 0 ? 0 : 2) : lado > 0 ? 1 : 3); if (o) { this.planta.ponto('fio', x, z, 0, { rumo: emX ? 1 : 2, vao: passo }); if (dado(x, z, this.semente) < 0.16) this.largar('transformador', x + (emX ? 1 : 0), z + (emX ? 0 : 1)); if (dado(x, z, this.semente + 1) < 0.1) this.caido(x, z, emX); } }
  }
  caido(x, z, emX) { for (let n = 1; n < 4; n++) this.largar('fio_eletrico', x + (emX ? n : 0), z + (emX ? 0 : n)); }

  // ---- veículos ------------------------------------------------------------------------------------------------
  /** Estaciona, bate ou queima um veículo. ang: para onde ele aponta. Devolve true se coube. */
  carro(modelo, x, z, ang, estado = 'abandonado', extra = {}) {
    const [c, l] = CARROS[modelo], sn = Math.sin(ang), cs = Math.cos(ang), cel = []; for (let u = -c; u <= c + 0.01; u += Math.min(0.8, c)) for (let v = -l; v <= l + 0.01; v += Math.min(0.8, l)) { const i = this.i(Math.floor(x + sn * u + cs * v), Math.floor(z + cs * u - sn * v)); if (i < 0 || !EM_TUDO.aceita[this.ocup[i]] || this.ocup[i] === O.DETALHE) return false; cel.push(i); }
    const h = this.c0.altura[cel[cel.length >> 1]]; for (const i of cel) if (!(Math.abs(this.c0.altura[i] - h) < 1.1)) return false; for (const i of cel) this.ocup[i] = O.CARRO; const s = this.sorteio;
    this.planta.ponto('veiculo', x, z, 0, { modelo, ang: ((ang % TAU) + TAU) % TAU, estado, cor: extra.cor ?? (modelo === 'viatura' || modelo === 'ambulancia' || modelo === 'onibus_escolar' ? undefined : s.um(CORES_CARRO)), ...extra }); return true;
  }
  /** Vaga de rua ou de pátio que cai dentro de uma avenida, no cruzamento: ali ninguém estaciona, quem para na avenida é vias.js. */
  #noMeioDaVia(x, z, ang) { return [-2.4, 0, 2.4].some((a) => { const v = this.terreno.via(x + Math.sin(ang) * a, z + Math.cos(ang) * a); return !!v && v.tipo !== 'tunel' && v.dist < v.larg / 2; }); }
  /** Sorteia um carro comum e o estado dele. ruim 0..1. */
  carroQualquer(x, z, ang, ruim = 0.4, frota = FROTA_CIDADE) { if (versaoDe(this.ctx.dados) >= 2 && this.#noMeioDaVia(x, z, ang)) return false; const s = this.sorteio, B = this.ctx.dados['balance/mundo'].carros; const e = s.n(); if (B.vezes < 1 && !s.chance(B.vezes)) return false; return this.carro(s.porPeso(frota), x, z, ang + (s.n() - 0.5) * (e < ruim ? 0.5 : 0.08), e < ruim * B.queimado ? 'queimado' : e < ruim * B.batido ? 'batido' : e < ruim ? 'depenado' : 'abandonado'); }
  /** Fileira de árvores na calçada ou no canteiro, com raiz que levantou o piso. */
  aleia({ emX, c, de, ate, passo = 9, tipos = { ipe: 5, mangueira: 3, arvore_copa: 5, arvore_seca: 2 }, falha = 0.25 }) { const s = this.sorteio; for (let u = Math.ceil(de / passo) * passo + 3; u < ate; u += passo) { if (s.chance(falha)) continue; const x = emX ? u : c, z = emX ? c : u; if (this.o(x, z) === O.PISTA) continue; if (this.largar(s.porPeso(tipos), x, z, s.inteiro(0, 3)) && s.chance(0.4)) this.largar(s.um(['rachadura', 'folhas_secas', 'folhas_secas', 'mato_rachadura']), x + (emX ? 1 : 0), z + (emX ? 0 : 1)); } }
  /** Carros parados junto ao meio-fio. */
  estacionar({ emX, c, de, ate, larg = 8, chance = 0.3, ruim = 0.4 }) { const s = this.sorteio; for (const l of [-1, 1]) for (let u = de + 6 + s.n() * 5; u < ate - 6; u += 6.4 + s.n() * 3) { if (!s.chance(chance * this.ctx.dados['balance/mundo'].carros.vezes)) continue; const v = c + l * (larg / 2 - 1.15), a = emX ? (l > 0 ? TAU / 4 : -TAU / 4) : l > 0 ? 0 : TAU / 2; const x = emX ? u : v, z = emX ? v : u; if (this.o(Math.floor(x), Math.floor(z)) === O.PISTA) this.carroQualquer(x, z, a, ruim); } }

  // ---- muros e cercas ------------------------------------------------------------------------------------------
  /** Muro em volta do lote, com vão ou portão. portao: { lado, pos }. */
  murar(x, z, w, d, { tipo = 'muro', acab = 'chapisco', portao, falhas = 0, lados = [0, 1, 2, 3] } = {}) {
    const { planta: p, sorteio: s } = this; const um = (a, b, l, n) => { if (!this.planta.dentro(a, b) || p.qualParede(a, b, 0, l)) return; if (portao && portao.lado === l && n === portao.pos) { p.porta(a, b, 0, l, portao.tipo || 'portao_ferro', { aberta: s.chance(0.35), trancada: s.chance(0.3) }); return; } if (portao && portao.lado === l && portao.larg && n > portao.pos && n < portao.pos + portao.larg) { return; } if (falhas && s.chance(falhas)) { if (s.chance(0.5)) this.largar('entulho', a, b); return; } p.parede(a, b, 0, l, tipo, acab); };
    for (const l of lados) for (let n = 0; n < (l % 2 ? d : w); n++) um(l === 1 ? x + w - 1 : l === 3 ? x : x + n, l === 0 ? z : l === 2 ? z + d - 1 : z + n, l, n);
  }
  /** Caminho de pé batido entre dois pontos, contornando o que está ocupado. */
  trilha(x0, z0, x1, z1, piso = 'terra', larg = 1.2) { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0)); for (let i = 0; i <= n; i++) { const t = i / n, x = x0 + (x1 - x0) * t + Math.sin(t * 9 + x0) * 2 * Math.sin(t * Math.PI), z = z0 + (z1 - z0) * t + Math.cos(t * 7 + z0) * 2 * Math.sin(t * Math.PI); for (let b = Math.floor(z - larg); b <= z + larg; b++) for (let a = Math.floor(x - larg); a <= x + larg; a++) if ((a + 0.5 - x) ** 2 + (b + 0.5 - z) ** 2 <= larg * larg && this.o(a, b) === O.LIVRE) { this.chao(a, b, piso); this.marcar(a, b, O.PATIO); } } }
  /** Pinta um pátio retangular e reserva para coisas de pátio. */
  patio(x, z, w, d, piso, { falha = 0, outro = 'terra', soLivre = true } = {}) { for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) { const i = this.i(x + a, z + b); if (i < 0 || (soLivre && this.ocup[i] !== O.LIVRE && this.ocup[i] !== O.PATIO)) continue; this.c0.piso[i] = PISO[falha && onda((x + a) / 4, (z + b) / 4, this.semente + 8) < falha ? outro : piso]; if (this.ocup[i] === O.LIVRE) this.ocup[i] = O.PATIO; } }
  /** Mancha irregular no chão. */
  mancha(x, z, raio, piso, { so, marca } = {}) { for (let b = Math.floor(z - raio); b <= z + raio; b++) for (let a = Math.floor(x - raio); a <= x + raio; a++) { const i = this.i(a, b); if (i < 0) continue; const d = Math.hypot(a + 0.5 - x, b + 0.5 - z) / raio + (onda(a / 3, b / 3, this.semente + 5) - 0.5) * 0.7; if (d > 1 || this.ocup[i] === O.AGUA || this.ocup[i] === O.LOTE || (so && !so[this.ocup[i]])) continue; this.c0.piso[i] = PISO[piso]; if (marca && this.ocup[i] === O.LIVRE) this.ocup[i] = marca; } }
}
/** Nome próprio de prédio vira chave de texto: 'Posto Boa Subida' → 'mundo.nome.posto_boa_subida'. */
export const chaveNome = (n) => (n ? `mundo.nome.${n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')}` : undefined);
const lista = (...l) => { const a = new Uint8Array(256); for (const v of l) a[v] = 1; return a; };
const soltos = new Map(); const comMiudeza = (a) => { let b = soltos.get(a); if (!b) { b = Uint8Array.from(a); b[O.OBJETO] = b[O.DETALHE] = 1; soltos.set(a, b); } return b; };
const VAGAS = [[0, 0], [-3, 0], [3, 0], [0, -3], [0, 3], [-6, 0], [6, 0], [0, -6], [0, 6], [-10, 0], [10, 0], [-14, 0], [14, 0], [-10, 6], [10, 6], [-10, -6], [10, -6], [-18, 0], [18, 0]];
export const SO_LIVRE = lista(O.LIVRE); export const QUALQUER_CHAO = lista(O.LIVRE, O.PATIO, O.CALCADA, O.PISTA);
export const EM_TUDO = { aceita: QUALQUER_CHAO, desnivel: 0.9 }; export const LIVRE_OU_PATIO = lista(O.LIVRE, O.PATIO);
export { DX, DZ, onda, dado, TAU };
