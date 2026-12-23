// Onde fica a ponta da luz que a pessoa segura: a chama da tocha, o pavio da vela, a lente da lanterna. Segue o osso da mão, então acompanha qualquer pose.
import { LACO } from './gente_laco.js';
const MAO = { esq: 8, dir: 12 }, ponto = [0, 0, 0], CABO = Math.PI / 2 + 0.24;
/** Distância da empunhadura até a chama ou a lente, em metros, por item. */
const PONTA = { tocha: 0.39, lanterna: 0.13, lampiao_gas: -0.14, lamparina: -0.03, vela: 0.01, vela_garrafa: 0.03, luz_solar: 0.02, bastao_luminoso: 0.03, lata_brasa: -0.1 };
/** Devolve [x, y, z] (sempre o mesmo vetor: copie se for guardar) ou null se o corpo não está desenhado. */
export function pontaDaLuz(ser, lado, tipo) {
  const b = LACO.figuras?.bonecos.get(ser?.id ?? 'jogador'), i = MAO[lado]; if (!b?.c?.m || !i || b.visto < 0.02) return null; const { P, R } = b.c.esq, r = R[i], s = lado === 'esq' ? 1 : -1, c = PONTA[tipo] ?? 0; let x, y, z;
  if (tipo === 'tocha') { x = -s * 0.024; y = -0.074 + Math.cos(CABO) * c; z = 0.004 + Math.sin(CABO) * c; } else if (tipo === 'lanterna') { /* o modelo é deitado, com a lente em -x, e gente_itens o gira para a frente e para baixo */ x = -s * 0.024; y = -0.074 - 0.33 * c; z = 0.004 + 0.63 * c; } else if (tipo === 'lanterna_moto') { /* o farol fica na frente da tábua, longe da alça */ x = -s * 0.03 + 0.043; y = -0.126; z = 0.108; } else { x = -s * 0.03; y = -0.06 + c; z = 0.012; }
  const a = i * 3; ponto[0] = P[a] + r[0] * x + r[1] * y + r[2] * z; ponto[1] = P[a + 1] + r[3] * x + r[4] * y + r[5] * z; ponto[2] = P[a + 2] + r[6] * x + r[7] * y + r[8] * z; return Number.isFinite(ponto[0]) ? ponto : null;
}
