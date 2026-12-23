// A beira do calçadão com a areia no mapa novo: faixa de arremate na pedra, areia que o vento jogou por cima da mureta em línguas compridas, rampa e escadinha para descer à praia.
// A mureta em si é desenho (render/chao_piso.js): onde o calçadão encosta em areia mais baixa ela aparece sozinha, lisa, e some onde há rampa, escada ou monte de areia.
import { TAM } from '../../tabelas.js';
import { O, onda } from './obra.js';
import { ehPraia } from './orla_enseada.js';
const BORDA = 34, PASSO = 48, RAMPA = [10, 13], ESCADA = [26, 29], DESCE = 0.45, LONGE = 7; // ao longo da praia, a cada 48 m; entre coqueiro (de 8 em 8 m) e banco (de 16 em 16 m)
const suave = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }, resto = (a, b) => ((a % b) + b) % b;
/** Quantos metros a areia avança pelo calçadão neste ponto da beira. Perto de rampa e de escada alguém ainda varreu. */
function lingua(ao) { const r = resto(ao, PASSO); if ((r > RAMPA[0] - 3 && r < RAMPA[1] + 3) || (r > ESCADA[0] - 3 && r < ESCADA[1] + 3)) return 0; const livre = Math.min(...[RAMPA, ESCADA].map(([a, b]) => Math.min(Math.abs(r - a + 2), Math.abs(r - b - 2), Math.abs(r - PASSO - a + 2), Math.abs(r + PASSO - b - 2)))); return Math.max(0, onda(ao / 11, 3.5, 861) * 0.75 + onda(ao / 4.7, 9.5, 862) * 0.25 - 0.5) * 11 * suave(livre / 5); }

export function beiraDaPraia(B) {
  const { o, x0, z0 } = B, ponto = (ao, v) => (B.sul ? [ao, v] : [v, ao]), a0 = B.sul ? x0 : z0, v0 = B.sul ? z0 : x0; const vale = (x, z) => o.i(x, z) >= 0 && B.meu(x, z) && ehPraia(x, z) && o.o(x, z) !== O.PISTA; // a rua que corta a beira (ladeira do forte) segue no nível dela
  for (let z = z0; z < z0 + TAM; z++) for (let x = x0; x < x0 + TAM; x++) {
    const c = B.costa(x, z); if (c < BORDA - LONGE || c > BORDA + 6 || !vale(x, z)) continue; const ao = (B.sul ? x : z) + 0.5, l = lingua(ao), i = o.i(x, z), forca = suave(l / 1.4), cima = altoAqui(B, x, z); if (c >= BORDA) { if (o.ocup[i] !== O.AGUA && cima > o.c0.altura[i]) o.c0.altura[i] = cima; if (c < BORDA + l) o.chao(x, z, 'areia', o.c0.altura[i] + 0.05 * forca); else if (c < BORDA + 1.3) o.chao(x, z, 'pedra_portuguesa'); continue; }
    if (o.ocup[i] === O.CALCADA) continue; /* calçada de rua que passa por cima da areia também não desce */ if (o.ocup[i] !== O.AGUA) o.c0.altura[i] += (cima - DESCE - o.c0.altura[i]) * suave((c - BORDA + LONGE) / (LONGE - 2)); // o barranco da praia nem sempre cai na beira da pedra: aqui ele encosta nela, sempre com a mesma altura
    if (forca > 0.05) { const h = o.c0.altura[i]; if (cima > h) o.c0.altura[i] = h + (cima + 0.03 - h) * forca * suave((c - BORDA + 4.5) / 4.5); } // o monte de areia encosta na pedra e cobre o degrau
  }
  for (let n = Math.floor(a0 / PASSO) - 1; n * PASSO < a0 + TAM; n++) for (const [[a, b], escada] of [[RAMPA, false], [ESCADA, true]]) {
    const de = n * PASSO + a, ate = n * PASSO + b; if (de < a0 || ate >= a0 + TAM) continue; const pe = []; for (let ao = de; ao <= ate; ao++) { let v = v0; for (; v < v0 + TAM; v++) { const [x, z] = ponto(ao, v); if (vale(x, z) && B.costa(x, z) < BORDA && B.costa(x, z) > BORDA - 3) break; } pe.push(v); }
    const fim = Math.max(...pe), comeco = Math.min(...pe); if (fim >= v0 + TAM - 8 || comeco < v0 + 2 || fim - comeco > 3) continue; const [xa, za] = ponto(de, comeco - 1), alto = o.h(xa, za), funda = escada ? 1 : 5; /* um metro só: arrematarEscadas junta degraus com menos de 27 cm entre si */ let ok = true; for (let ao = de; ao <= ate && ok; ao++) for (let v = comeco - 1; v < fim + funda; v++) { const [x, z] = ponto(ao, v); if (!vale(x, z) || o.o(x, z) === O.AGUA || o.o(x, z) === O.LOTE) { ok = false; break; } } if (!ok) continue;
    const [xb, zb] = ponto(de, fim + funda), baixo = o.h(xb, zb); if (!(alto - baixo > 0.2)) continue; for (let ao = de; ao <= ate; ao++) for (let v = pe[ao - de]; v < fim + funda; v++) { const [x, z] = ponto(ao, v), t = (v - fim + 0.5) / funda, i = o.i(x, z); o.chao(x, z, v < fim ? 'cimento' : escada ? 'degrau_cimento' : 'cimento', v < fim ? alto : alto + (baixo - alto) * t); o.ocup[i] = O.CALCADA; }
    for (let ao = de; ao <= ate; ao++) o.c0.altura[o.i(...ponto(ao, fim + funda))] = baixo; // pé do lance no mesmo nível, para os degraus não saírem desencontrados
  }
}
/** Altura do calçadão, já fora do barranco, na direção de quem sai da areia. Pergunta ao terreno, para dar o mesmo dos dois lados da divisa de setor. */
function altoAqui(B, x, z) { let p; for (let n = 0; n < 18; n++) { p = B.terreno.cru(B.sul ? x : x - n, B.sul ? z - n : z); if (p.costa >= BORDA + 4) break; } return p.h; }
