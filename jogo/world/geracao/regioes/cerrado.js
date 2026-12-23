// Cerrado: árvore torta, cupinzeiro, vereda com buriti, mancha de queimada, cerca caída, trilha e rede elétrica cruzando o nada.
import { O, onda, dado, TAU } from './obra.js';
import { espalhar, historias, CENAS, sangrar } from '../miudezas.js';
import { plantar, queimada, vereda, pedreira } from '../vegetacao.js';
import { TAM, PISO } from '../../tabelas.js';
export function gerar({ obra, minha, sorteio: s, sx, sz, terreno }) {
  const X = obra.x0, Z = obra.z0, p = obra.planta, c0 = obra.c0; let brejo = 0, cinza = 0;
  // vereda e queimada mexem no chão antes de plantar
  for (let z = 0; z < TAM; z++) for (let x = 0; x < TAM; x++) { const i = z * TAM + x; if (obra.ocup[i] !== O.LIVRE) continue; const a = X + x, b = Z + z; if (!minha(a, b)) continue; const v = vereda(a, b); if (v > 0) { if (terreno.costa(a, b) < 40) continue; c0.altura[i] -= v * 0.9; const ing = x > 0 && x < 127 ? Math.abs(terreno.altura(a + 1, b) - terreno.altura(a - 1, b)) / 2 : 0; c0.piso[i] = PISO[v > 0.6 && ing > 0.45 ? 'pedra' : v > 0.82 ? 'agua_rasa' : v > 0.6 ? 'lama' : v > 0.25 ? 'mato_alto' : 'grama']; brejo++; if (v > 0.82) obra.ocup[i] = O.AGUA; continue; } const q = queimada(a, b); if (q > 0) { cinza++; c0.piso[i] = PISO[onda(a / 5, b / 5, 95) < 0.35 + q * 0.4 ? 'terra' : onda(a / 3, b / 3, 96) > 0.6 ? 'grama_seca' : 'terra_vermelha']; } }
  linhaDeTransmissao(obra, minha, s); cercaDeFazenda(obra, minha, s, sx, sz); trilhas(obra, minha, s, sx, sz);
  if (brejo > 60) { plantar(obra, 'vereda', { minha: (x, z) => minha(x, z) && vereda(x, z) > 0.05 }); p.ponto('bicho', X + 64, Z + 64, 0, { especie: s.um(['capivara', 'garca', 'sapo']), qtd: s.inteiro(2, 5) }); if (s.chance(0.4)) p.ponto('ninho', X + 60, Z + 60, 0, { tam: 3, umido: true }); }
  if (cinza > 80) { plantar(obra, 'queimada', { minha: (x, z) => minha(x, z) && queimada(x, z) > 0.1 }); for (let n = 0; n < 5; n++) { const x = X + s.inteiro(4, 122), z = Z + s.inteiro(4, 122); if (queimada(x, z) > 0.3 && minha(x, z)) obra.por('corpo', x, z, s.inteiro(0, 3), { estado: 'podre', queimado: true }); } }
  pedreira(obra, { minha }); plantar(obra, 'cerrado', { minha: (x, z) => minha(x, z) && vereda(x, z) <= 0.05 && queimada(x, z) <= 0.1 });
  if (dado(sx, sz, 301) < 0.34) p.ponto('bicho', X + s.inteiro(20, 108), Z + s.inteiro(20, 108), 0, { especie: s.um(['lobo_guara', 'seriema', 'tatu', 'cascavel'].slice(0, 3)), qtd: s.inteiro(1, 2) }); if (dado(sx, sz, 302) < 0.2) p.ponto('bicho', X + 40, Z + 90, 0, { especie: 'jararaca', qtd: 1 });
  historias(obra, { minha, onde: 'mato', quantas: dado(sx, sz, 303) < 0.5 ? 1 : 0 }); if (dado(sx, sz, 304) < 0.16) queda(obra, minha, s); espalhar(obra, { minha, por: 0.05, ruim: 0.35, trocar: { saco_lixo: 2 } }); void CENAS; void TAU;
}
/** Linha de alta tensão de norte a sul, com fio no chão onde a torre cedeu. */
function linhaDeTransmissao(obra, minha, s) { for (const lx of [348, 1980]) { if (lx < obra.x0 || lx >= obra.x0 + TAM - 3) continue; for (let z = Math.ceil(obra.z0 / 90) * 90 + 20; z < obra.z0 + TAM - 4; z += 90) if (minha(lx, z)) { if (obra.por('torre_energia', lx, z, 0, { caida: dado(lx, z, 7) < 0.15 }, { desnivel: 2.5 })) { obra.planta.ponto('fio', lx + 1, z + 1, 0, { rumo: 2, vao: 90, alto: true }); for (let n = 0; n < 4; n++) obra.por('capim', lx + s.inteiro(-3, 5), z + s.inteiro(-3, 5)); if (s.chance(0.4)) obra.por('corpo_animal', lx + 4, z + 2); } } } }
/** Cerca de arame acompanhando a malha de 256 m, com mourão podre e trecho no chão. */
function cercaDeFazenda(obra, minha, s, sx, sz) {
  const p = obra.planta; if (sx % 2 === 0 && dado(sx, sz >> 1, 311) < 0.6) for (let z = obra.z0; z < obra.z0 + TAM; z++) { const x = obra.x0 + 1; if (onda(z / 10, sx, 312) > 0.68 || obra.o(x, z) !== O.LIVRE || !minha(x, z)) continue; p.parede(x, z, 0, 3, 'cerca', 'madeira'); if (z % 9 === 0 && s.chance(0.15)) obra.por('corpo_animal', x + 1, z); }
  if (sz % 2 === 0 && dado(sx >> 1, sz, 313) < 0.6) for (let x = obra.x0; x < obra.x0 + TAM; x++) { const z = obra.z0 + 1; if (onda(x / 10, sz, 314) > 0.68 || obra.o(x, z) !== O.LIVRE || !minha(x, z)) continue; p.parede(x, z, 0, 0, 'cerca', 'madeira'); }
}
/** Trilha de gado e de gente em ziguezague, sempre a mesma linha de um setor para o outro. */
function trilhas(obra, minha, s, sx, sz) { const linha = (z) => 64 + Math.sin(z / 47) * 22 + Math.sin(z / 19 + 2) * 7; if (sx % 3 === 1) for (let z = obra.z0; z < obra.z0 + TAM; z++) { const c = obra.x0 + linha(z); for (let q = -1; q <= 1; q++) { const x = Math.floor(c + q * 0.8); if (obra.o(x, z) === O.LIVRE && minha(x, z)) { obra.chao(x, z, onda(x / 4, z / 4, 97) > 0.7 ? 'terra' : 'terra_vermelha'); obra.marcar(x, z, O.PATIO); } } } if (sx % 3 === 1 && sz % 2 && s.chance(0.6)) { const z = obra.z0 + s.inteiro(30, 100); CENAS[s.um(['cruz_na_estrada', 'fuga', 'covas'])].fazer(obra, Math.floor(obra.x0 + linha(z)) + 3, z, s); } }
/** Carro que saiu da estrada e ninguém achou. */
function queda(obra, minha, s) { const x = obra.x0 + s.inteiro(20, 108), z = obra.z0 + s.inteiro(20, 108); if (!minha(x, z) || !obra.carro(s.um(['hatch', 'picape', 'moto', 'perua']), x, z, s.n() * TAU, s.um(['batido', 'queimado']))) return; obra.largar('corpo', x + 3, z + 1, 0, { estado: 'podre' }); sangrar(obra, x + 3, z + 2, s); obra.largar('mala_aberta', x - 3, z - 1); obra.largar('ossada', x + 5, z + 4); }
