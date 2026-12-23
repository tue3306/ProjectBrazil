// Cruzamento fora da malha registrada: as ruas da capital (Obra.rua e as vias tortas) e as da vila e da pedreira de Minas. A régua é a mesma de cruzamento.js: faixa com guia rebaixada, linha de parar, semáforo morto ou PARE e boca de lobo.
// Quem sabe onde cada rua cruza é a lista de esquinas_lista.js, feita por tools/esquinas.js olhando o mapa pronto; aqui só se pinta o que continua sendo rua. Se uma rua mudar de lugar, a esquina velha não estraga nada: rode a ferramenta de novo.
import { TAM, PISO, PISOS, PAREDE, DX, DZ } from '../tabelas.js';
import { O, dado } from './regioes/obra.js';
import { placa } from './frente.js';
import { ESQUINAS, MEIAS, VILA } from './esquinas_lista.js';
const TINTA = new Uint8Array(256), CHAO = new Uint8Array(256); PISOS.forEach((n, i) => { if (/^faixa_/.test(n)) TINTA[i] = 1; if (/asfalto|^faixa_|^terra$/.test(n)) CHAO[i] = 1; });
const RUA = new Uint8Array(256); for (const q of [O.PISTA, O.DETALHE, O.CARRO, O.OBJETO]) RUA[q] = 1;
/** Direção: 0 norte, 1 leste, 2 sul, 3 oeste. */
const rumo = (dx, dz) => (Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 1 : 3) : dz > 0 ? 2 : 0);
/** Antes das regiões: a rua que corre na divisa de duas regiões só tinha a metade de quem a desenhou. A outra metade entra aqui, com a calçada. */
export function ruasInteiras(obra) {
  for (const [emX, c, de, ate, larg, calc, lado] of MEIAS) { const a = emX ? obra.x0 : obra.z0, b = emX ? obra.z0 : obra.x0; if (ate <= a || de >= a + TAM || c + 9 < b || c - 9 >= b + TAM) continue; obra.rua({ emX: !!emX, c, de, ate, larg, calc, minha: (x, z) => (emX ? z >= c : x >= c) === lado > 0 }); }
}
/** Depois das regiões: pinta e sinaliza as esquinas que tocam este setor. */
export function esquinas(obra) {
  obra.sincronizar();
  for (const [x, z, bracos] of ESQUINAS) if (x > obra.x0 - 30 && z > obra.z0 - 30 && x < obra.x0 + TAM + 30 && z < obra.z0 + TAM + 30) esquina(obra, x, z, bracos);
  for (const [x, z, bracos] of VILA) if (x > obra.x0 - 12 && z > obra.z0 - 12 && x < obra.x0 + TAM + 12 && z < obra.z0 + TAM + 12) for (const b of bracos) placaDaVila(obra, x, z, b);
}
/** Braço: [ângulo de quem sai do cruzamento, distância do centro à beira, largura, calçada, canteiro, sinal (1 PARE, 2 semáforo), faixa?, linha de parar?, bocas de lobo]. */
function esquina(obra, X, Z, bracos) {
  const { c0, ocup } = obra, B = { o: obra, meu: () => true }; const h0 = obra.i(X, Z) >= 0 ? obra.h(X, Z) : null;
  // cada célula do braço, uma vez só, em metros para fora (d) e para o lado (la, positivo na mão de quem chega)
  const varre = (ang, d0, d1, l0, l1, faz) => { const s = Math.sin(ang), c = Math.cos(ang), xs = [], zs = []; for (const d of [d0, d1]) for (const l of [l0, l1]) { xs.push(X + s * d + c * l); zs.push(Z + c * d - s * l); } const ax = Math.max(obra.x0, Math.floor(Math.min(...xs))), bx = Math.min(obra.x0 + TAM, Math.ceil(Math.max(...xs))), az = Math.max(obra.z0, Math.floor(Math.min(...zs))), bz = Math.min(obra.z0 + TAM, Math.ceil(Math.max(...zs))); for (let z = az; z < bz; z++) for (let x = ax; x < bx; x++) { const dx = x + 0.5 - X, dz = z + 0.5 - Z, d = Math.round((dx * s + dz * c) * 100) / 100, l = Math.round((dx * c - dz * s) * 100) / 100; if (d >= d0 && d < d1 && l > l0 && l < l1) { const i = obra.i(x, z); if (h0 === null || Math.abs(c0.altura[i] - h0) < 1.6) faz(i, d, l, x, z); } } };
  const pista = (i) => RUA[ocup[i]] && CHAO[c0.piso[i]];
  for (const [ang, H, larg] of bracos) varre(ang, -1, H + 6, -larg / 2, larg / 2, (i) => { if (pista(i) && TINTA[c0.piso[i]]) c0.piso[i] = PISO.asfalto; }); // a linha do meio não atravessa a esquina
  for (const [ang, H, larg, calc, ilha, sinal, faixa, para, bocas] of bracos) {
    const m = larg / 2, s = Math.sin(ang), c = Math.cos(ang), em = (d, l) => [Math.floor(X + s * d + c * l), Math.floor(Z + c * d - s * l)];
    if (faixa) {
      varre(ang, H + 1, H + 4, -m, m, (i, d, l) => { if (Math.abs(l) < ilha) { if (ocup[i] === O.PATIO) { c0.altura[i] -= 0.12; c0.piso[i] = PISO.cimento; ocup[i] = O.DETALHE; } return; } if (pista(i)) c0.piso[i] = Math.floor(l + m) % 2 === 0 ? PISO.faixa_branca : PISO.asfalto; });
      if (calc >= 2) for (const lado of [-1, 1]) varre(ang, H + 1, H + 4, lado > 0 ? m : -m - 1, lado > 0 ? m + 1 : -m, (i) => { if (ocup[i] === O.CALCADA && c0.piso[i] !== PISO.cimento) { c0.altura[i] -= 0.08; c0.piso[i] = PISO.cimento; } });
    }
    if (para) varre(ang, H + 5, H + 6, ilha ? ilha + 0.2 : 0, m, (i) => { if (pista(i)) c0.piso[i] = PISO.faixa_branca; });
    if (sinal) por: for (const d of [5.5, 6.5, 4.5, 7.5, 8.5]) for (const l of [0.5, 1.5]) { const [x, z] = em(H + d, m + l), i = obra.i(x, z); if (i < 0) continue; if (ocup[i] !== O.CALCADA && ocup[i] !== O.LIVRE) continue; if (sinal === 2 ? obra.largar('semaforo', x, z, rumo(-s, -c), { ligado: false, quebrada: dado(x, z, 5) < 0.3 }) : placa(B, x, z, 'pare', rumo(s, c))) break por; }
    for (const lado of bocas > 1 ? [-1, 1] : bocas ? [1] : []) for (const d of [7.5, 9.5, 11.5]) { const [x, z] = em(H + d, lado * (m - 0.5)), i = obra.i(x, z); if (i < 0) break; if (ocup[i] === O.PISTA && obra.largar('boca_lobo', x, z, [2, 1, 0, 3][rumo(lado * c, -lado * s)])) break; }
  }
}
/** Vila de pedra não tem tinta no chão: quem chega na rua principal encontra a placa, e a água da ladeira desce na boca de lobo. */
function placaDaVila(obra, X, Z, [ang, H, larg, calc, , sinal]) {
  if (!sinal) return; const m = larg / 2, s = Math.sin(ang), c = Math.cos(ang), em = (d, l) => [Math.floor(X + s * d + c * l), Math.floor(Z + c * d - s * l)], B = { o: obra, meu: () => true }; const { c0, planta } = obra; /* o motor da vila não marca rua em ocup: vale o que está livre, longe de porta e de casa aberta */ const livre = (x, z) => obra.i(x, z) >= 0 && (obra.o(x, z) === O.CALCADA || obra.o(x, z) === O.LIVRE) && !c0.comodo[obra.i(x, z)] && ![0, 1, 2, 3].some((l) => { const j = obra.i(x + DX[l], z + DZ[l]); return j < 0 || (c0.comodo[j] && planta.qualParede(x, z, 0, l) !== PAREDE.parede); });
  por: for (const d of [1.5, 2.5, 3.5, 4.5]) for (const l of [calc >= 1 ? 0.5 : 0.3, 1.2]) { const [x, z] = em(H + d, m + l); if (livre(x, z) && placa(B, x, z, 'pare', rumo(s, c))) break por; }
  for (const d of [3.5, 5.5, 7.5]) { const [x, z] = em(H + d, m - 0.5); if (obra.i(x, z) >= 0 && (obra.o(x, z) === O.PISTA || obra.o(x, z) === O.LIVRE) && !c0.comodo[obra.i(x, z)] && /pedra|paralele/.test(PISOS[c0.piso[obra.i(x, z)]]) && obra.largar('boca_lobo', x, z, [2, 1, 0, 3][rumo(c, -s)])) break; }
}
