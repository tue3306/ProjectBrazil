// Galeria pluvial em que se anda: o esgoto da chuva por baixo da quadra. Desce por uma escada a céu aberto, sai por outra, e no meio há uma casa de comportas.
// Só entra onde as duas bocas dão na rua e nada embaixo (garagem, porão, túnel) atrapalha. Não muda o sorteio de mais ninguém.
import { O, onda, chaveNome } from './obra.js';
import { TAM, PAREDES, DX, DZ } from '../../tabelas.js';
import { Sorteio, mistura } from '../../../core/sementes.js';
const URBANAS = new Set(['cidade_satelite', 'centro_porto', 'suburbio', 'superquadras', 'orla']), L = 4, FUNDO = 3.3, TETO = 2.75;
const SOLTO = (oc) => oc === O.LIVRE || oc === O.PATIO || oc === O.DETALHE;

export function galeriaPluvial(obra, base, regiao) {
  if (!URBANAS.has(regiao)) return false; const s = new Sorteio(mistura(base, 'galeria')); if (!s.chance(0.4)) return false; obra.sincronizar();
  for (let t = 0; t < 260; t++) {
    const emX = s.chance(0.5), comp = s.inteiro(30, 64), a0 = s.inteiro(10, TAM - comp - 11), b0 = s.inteiro(3, TAM - L - 9), g = plano(obra, emX, a0, a0 + comp, b0); if (g) { cavar(obra, g, s, regiao); return true; }
  }
  return false;
}
/** a corre ao longo da galeria, b atravessa. Devolve o plano da obra se couber, ou null. */
function plano(obra, emX, a0, a1, b0) {
  const X = (a, b) => obra.x0 + (emX ? a : b), Z = (a, b) => obra.z0 + (emX ? b : a), c0 = obra.c0, baixo = obra.s.camadas[-1]; const bocas = [];
  const solo = (a, b) => c0.altura[obra.i(X(a, b), Z(a, b))]; const hA = solo(a0 - 5, b0 + 1), hB = solo(a1 + 4, b0 + 1); if (!(Math.abs(hA - hB) < 1.4)) return null; const piso = Math.min(hA, hB) - FUNDO;
  for (const [h, borda, d] of [[hA, a0, -1], [hB, a1 - 1, 1]]) { const n = Math.ceil((h - piso) / 0.75 - 0.001) - 1; for (let q = 1; q <= n + 2; q++) for (let b = -1; b <= L; b++) { const i = obra.i(X(borda + d * q, b0 + b), Z(borda + d * q, b0 + b)); if (i < 0 || !SOLTO(obra.ocup[i]) || c0.parede[i] || c0.comodo[i] || !(Math.abs(c0.altura[i] - h) < 0.45)) return null; } bocas.push({ h, borda, d, n }); }
  const livre = (a, b) => { const i = obra.i(X(a, b), Z(a, b)); return i >= 0 && obra.ocup[i] !== O.AGUA && c0.altura[i] >= piso + TETO && !(baixo && baixo.altura[i] === baixo.altura[i]); };
  for (let a = a0 - 1; a <= a1; a++) for (let b = b0 - 1; b <= b0 + L; b++) if (!livre(a, b)) return null;
  const meio = (a0 + a1) >> 1; let sala = null; for (const lado of [1, -1]) { const s0 = lado > 0 ? b0 + L : b0 - 5; let ok = true; for (let a = meio - 4; a <= meio + 3 && ok; a++) for (let b = s0 - 1; b <= s0 + 5; b++) if (!livre(a, b)) { ok = false; break; } if (ok) { sala = { lado, b0: s0, a0: meio - 3, a1: meio + 3 }; break; } } if (!sala) return null;
  for (const q of bocas) if (!daNaRua(obra, X(q.borda + q.d * (q.n + 1), b0 + 1), Z(q.borda + q.d * (q.n + 1), b0 + 1))) return null;
  return { emX, a0, a1, b0, piso, bocas, sala, X, Z };
}
/** Do alto da escada dá para chegar a uma rua ou calçada sem passar por muro, prédio ou degrau alto? */
function daNaRua(obra, x, z) {
  const c = obra.c0, visto = new Uint8Array(TAM * TAM), fila = [obra.i(x, z)]; if (fila[0] < 0) return false; visto[fila[0]] = 1;
  for (let n = 0; n < fila.length && n < 6000; n++) { const i = fila[n], oc = obra.ocup[i]; if (oc === O.PISTA || oc === O.CALCADA) return true; const a = i % TAM, b = (i / TAM) | 0;
    for (let l = 0; l < 4; l++) { const p = a + DX[l], q = b + DZ[l]; if (p < 0 || q < 0 || p >= TAM || q >= TAM) continue; const j = q * TAM + p; if (visto[j] || obra.ocup[j] === O.OBJETO || obra.ocup[j] === O.LOTE || obra.ocup[j] === O.AGUA || obra.ocup[j] === O.CARRO || !(Math.abs(c.altura[j] - c.altura[i]) < 0.7)) continue; if (!PAREDES[(c.parede[i] >> (l * 4)) & 15].anda || !PAREDES[(c.parede[j] >> (((l + 2) % 4) * 4)) & 15].anda) continue; visto[j] = 1; fila.push(j); } }
  return false;
}
function cavar(obra, g, s, regiao) {
  const { planta: p } = obra, { emX, a0, a1, b0, piso, sala, X, Z } = g; const lado = (l) => (emX ? l : [3, 2, 1, 0][l]); // lados do desenho (0: b menor, 1: a maior, 2: b maior, 3: a menor) para lados do mundo
  const ret = (a, b, w, d) => ({ x0: X(a, b), z0: Z(a, b), x1: X(a, b) + (emX ? w : d), z1: Z(a, b) + (emX ? d : w) }), tudo = ret(a0, Math.min(b0, sala.b0), a1 - a0, L + 5);
  const pr = p.predio({ tipo: 'passagem', nome: chaveNome('Galeria pluvial'), ...tudo, base: piso + 3, pisos: 0, subsolos: 1, cobertura: 'nenhuma', acab: 'concreto', estado: 'mofada', renda: 0, regiao });
  const comodo = (tipo, r) => { const i = obra.s.comodos.length; obra.s.comodos.push({ i, id: `c${obra.sx}_${obra.sz}_${i}`, predio: pr.i, tipo, k: -1, ...r, area: (r.x1 - r.x0) * (r.z1 - r.z0) }); return i; }; const cano = comodo('tunel', ret(a0, b0, a1 - a0, L)), casa = comodo('casa_maquinas', ret(sala.a0, sala.b0, sala.a1 - sala.a0, 5));
  const par = (a, b, k, l, tipo, acab) => p.parede(X(a, b), Z(a, b), k, lado(l), tipo, acab);
  // o canal corre no meio, com um passeio estreito de cada lado
  for (let a = a0; a < a1; a++) for (let b = 0; b < L; b++) { const agua = (b === 1 || b === 2) && a > a0 + 1 && a < a1 - 2 /* patamar seco da largura toda ao pé de cada escada */, lodo = onda(a / 5, b / 2, obra.semente + 71) > 0.6; p.piso(X(a, b0 + b), Z(a, b0 + b), -1, agua ? piso - 0.3 : piso, agua ? 'agua_rasa' : lodo ? 'lama' : 'cimento', cano); if (b === 0) par(a, b0, -1, 0, 'parede', 'mofado'); if (b === L - 1) par(a, b0 + b, -1, 2, 'parede', 'mofado'); }
  // casa de comportas: seca, um degrau acima da água, com uma entrada só
  const de = sala.b0, ate = sala.b0 + 5, viz = sala.lado > 0 ? 0 : 2, junto = sala.lado > 0 ? b0 + L - 1 : b0, meu = sala.lado > 0 ? de : ate - 1;
  for (let b = de; b < ate; b++) for (let a = sala.a0; a < sala.a1; a++) { p.piso(X(a, b), Z(a, b), -1, piso + 0.15, 'cimento', casa); if (b === de) par(a, b, -1, 0, 'parede', 'mofado'); if (b === ate - 1) par(a, b, -1, 2, 'parede', 'mofado'); if (a === sala.a0) par(a, b, -1, 3, 'parede', 'mofado'); if (a === sala.a1 - 1) par(a, b, -1, 1, 'parede', 'mofado'); }
  const boca = sala.a0 + 2; for (const a of [boca, boca + 1]) { par(a, junto, -1, (viz + 2) % 4, 'vao'); par(a, meu, -1, viz, 'vao'); }
  // escadas a céu aberto: mureta dos lados e na beira do buraco
  for (const q of g.bocas) { const passo = (q.h - piso) / (q.n + 1); const x = X(Math.min(q.borda + q.d, q.borda + q.d * (q.n + 2)), b0 - 1), z = Z(Math.min(q.borda + q.d, q.borda + q.d * (q.n + 2)), b0 - 1); obra.tirar(x, z, emX ? q.n + 2 : L + 2, emX ? L + 2 : q.n + 2);
    for (let n = 1; n <= q.n + 2; n++) for (let b = -1; b <= L; b++) { const a = q.borda + q.d * n, fora = b < 0 || b >= L || n > q.n, wx = X(a, b0 + b), wz = Z(a, b0 + b); if (fora) { obra.chao(wx, wz, 'cimento', q.h); obra.marcar(wx, wz, O.PATIO); continue; } p.piso(wx, wz, 0, piso + passo * n, 'degrau_cimento', 0); obra.marcar(wx, wz, O.LOTE); }
    /* a mureta fica em pé no chão da rua, em volta do buraco, e não desce com os degraus */ for (let n = 1; n <= q.n; n++) { par(q.borda + q.d * n, b0 - 1, 0, 2, 'mureta', 'concreto'); par(q.borda + q.d * n, b0 + L, 0, 0, 'mureta', 'concreto'); }
    for (let b = 0; b < L; b++) par(q.borda, b0 + b, 0, q.d > 0 ? 1 : 3, 'mureta', 'concreto'); obra.largar('placa_aviso', X(q.borda + q.d * (q.n + 1), b0 - 1), Z(q.borda + q.d * (q.n + 1), b0 - 1), 0, { textoId: 'mundo.placa.galeria' }); }
  // o que a enxurrada trouxe, quem ficou, e o motivo para descer
  const por = (tipo, a, b, extra) => p.objeto(tipo, X(a, b), Z(a, b), -1, obra.moveis[tipo].tam[1] > 1 ? (emX ? 1 : 0) : s.inteiro(0, 3), extra) /* o que é comprido deita ao longo do passeio */, beira = () => b0 + (s.chance(0.5) ? 0 : L - 1), longe = () => s.inteiro(a0 + 3, a1 - 4), ocupadas = new Set([boca, boca + 1]); const larga = (tipo, extra) => { for (let t = 0; t < 8; t++) { const a = longe(), b = beira(); if (ocupadas.has(a)) continue; ocupadas.add(a); por(tipo, a, b, extra); return; } };
  for (const t of ['mofo', 'mofo', 'mofo', 'mofo', 'mofo', 'lixo_solto', 'lixo_solto', 'lixo_solto', 'garrafas_vazias', 'poca_sangue', 'poca_sangue', 'marca_arrasto', 'ossada', 'sapato_perdido']) larga(t); if (s.chance(0.7)) larga('corpo', { estado: 'podre' });
  const ninho = (a) => { ocupadas.add(a); const b = b0 + (sala.lado > 0 ? 0 : L - 2); por('ninho_sereno', a, b); p.ponto('ninho', X(a, b), Z(a, b), -1, { tam: s.inteiro(3, 6), umido: true }); }; ninho(sala.a0 - 3); if (a1 - a0 > 46) ninho(sala.a1 + 4);
  const fundo = sala.lado > 0 ? ate - 1 : de, perto = sala.lado > 0 ? de + 1 : ate - 2; for (const [t, a] of [['armario_aco', 0], ['caixote', 1], ['prateleira_ferramenta', 3], ['mala_aberta', 5]]) { if (obra.moveis[t].tam[0] === 1 && obra.moveis[t].tam[1] === 1) p.objeto(t, X(sala.a0 + a, fundo), Z(sala.a0 + a, fundo), -1, sala.lado > 0 ? lado(0) : lado(2)); }
  por('mochila_largada', sala.a0 + 5, perto); por('cinzas', sala.a0, perto); por('vela_acesa', sala.a0 + 4, fundo, { ligado: s.chance(0.4) }); por('bilhete', sala.a0 + 1, perto, { textoId: 'mundo.bilhete.galeria' });
}
