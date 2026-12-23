// Planta o que cresce sozinho: cerrado, vereda, mata da serra, pasto e gramado de cidade abandonada.
import { TAM, PISO, divisaSerra } from '../tabelas.js';
import { O, onda, dado } from './regioes/obra.js';
/** Chão natural de uma célula. Devolve o nome do piso. incl: maior desnível até a vizinha; c: metros até a água. */
export function chaoNatural(regiao, x, z, h, incl, c, sem) {
  if (c < 5 && c > -30 && regiao !== 'agua') return x > divisaSerra(z) && c < 3 ? 'areia_molhada' : c < 2 ? 'lama' : x > divisaSerra(z) ? 'areia' : 'terra';
  const a = onda(x / 14, z / 14, sem + 31), b = onda(x / 5, z / 5, sem + 32), f = onda(x / 60, z / 60, sem + 33);
  switch (regiao) {
    case 'cerrado': if (incl > 0.95) return 'pedra'; return a * 0.7 + b * 0.3 > 0.69 ? 'terra_vermelha' : f > 0.62 && b > 0.35 ? 'mato_alto' : b > 0.9 ? 'terra' : 'grama_seca';
    case 'serra_mata': if (incl > 1.05) return 'pedra'; if (incl > 0.85 && b > 0.5) return 'pedra'; return a > 0.72 ? 'terra' : f + b * 0.3 > 0.72 ? 'mato_alto' : 'grama';
    case 'rural': if (incl > 1) return 'pedra'; return a > 0.76 ? 'terra' : f > 0.6 ? 'grama_seca' : b > 0.84 ? 'mato_alto' : 'grama';
    case 'superquadras': case 'esplanada': return a * 0.6 + b * 0.4 > 0.72 ? 'terra_vermelha' : f > 0.64 && b > 0.5 ? 'mato_alto' : 'grama_seca';
    case 'cidade_satelite': return a * 0.6 + b * 0.4 > 0.58 ? 'terra_vermelha' : b > 0.7 ? 'mato_alto' : 'grama_seca';
    case 'minas_vila': case 'minas_favela': if (incl > 1.05) return 'pedra'; return a > 0.76 ? 'terra' : f + b * 0.3 > 0.86 ? 'mato_alto' : 'grama';
    case 'minas_mina': return incl > 0.9 ? 'pedra' : a > 0.5 ? 'terra_vermelha' : 'grama_seca';
    case 'sol_da_chapada': return b > 0.84 ? 'terra' : 'terra_vermelha';
    case 'orla': return c < 70 ? 'areia' : a > 0.6 ? 'terra' : 'grama';
    case 'garoa_centro': case 'garoa_fabril': return a > 0.6 ? 'cimento' : b > 0.66 ? 'terra' : 'grama_seca';
    case 'garoa_periferia': return incl > 1.05 ? 'pedra' : a > 0.7 ? 'terra' : f + b * 0.3 > 0.86 ? 'mato_alto' : 'grama_seca';
    case 'centro_porto': return a > 0.5 ? 'cimento' : b > 0.6 ? 'terra' : 'mato_alto';
    case 'morro_da_alvorada': return a > 0.5 ? 'terra' : b > 0.6 ? 'mato_alto' : 'grama';
    default: return a > 0.7 ? 'terra' : b > 0.8 ? 'mato_alto' : 'grama';
  }
}
/** Onde o cerrado pegou fogo: 0 inteiro, 1 cinza. */
export const queimada = (x, z) => { const v = onda(x / 170, z / 170, 61) + (onda(x / 22, z / 22, 62) - 0.5) * 0.12; return v > 0.71 ? Math.min(1, (v - 0.71) * 14) : 0; };
/** Linha de vereda (olho d'água com buriti): 1 no meio do brejo, 0 fora. */
export const vereda = (x, z) => { const forca = Math.min(1, (onda(x / 420, z / 420, 63) - 0.44) * 9, (1930 - x + (onda(x / 60, z / 60, 66) - 0.5) * 90) / 190); if (forca <= 0) return 0; const v = Math.abs(onda(x / 260, z / 260, 64) - 0.5) + (onda(x / 18, z / 18, 65) - 0.5) * 0.02, l = 0.05 * (0.25 + 0.75 * forca); return v < l ? (1 - v / l) * Math.min(1, 0.35 + forca) : 0; };

/** Cada bioma: malha de sorteio (m), chance por malha, clareira (ruído acima disso fica aberto) e pesos. */
const BIOMAS = {
  cerrado: [{ passo: 4, chance: 0.62, claro: 0.66, escala: 38, pesos: { arvore_cerrado: 30, pequizeiro: 7, arbusto: 16, cupinzeiro: 8, arvore_seca: 6, pedra_pequena: 4, ipe: 1.2, tronco: 1 } }, { passo: 3, chance: 0.42, claro: 0.8, escala: 17, pesos: { capim: 60, arbusto: 12, pedra_pequena: 4, folhas_secas: 5, ossada: 0.25, corpo_animal: 0.2 } }],
  queimada: [{ passo: 4, chance: 0.5, claro: 0.8, escala: 30, pesos: { tronco_queimado: 30, arvore_seca: 10, cinzas: 26, cupinzeiro: 6, tronco: 4, pedra_pequena: 4, corpo_animal: 1.4, ossada: 0.6 } }, { passo: 3, chance: 0.34, claro: 0.9, escala: 12, pesos: { cinzas: 40, capim: 5 } }],
  vereda: [{ passo: 4, chance: 0.6, claro: 0.85, escala: 20, pesos: { buriti: 26, arbusto: 10, capim: 14, arvore_copa: 3 } }, { passo: 2, chance: 0.42, claro: 0.85, escala: 9, pesos: { taboa: 40, capim: 30, samambaia: 8 } }],
  mata: [{ passo: 4, chance: 0.86, claro: 0.71, escala: 46, pesos: { arvore_copa: 58, bananeira: 7, bambu: 6, pinheiro: 5, arvore_seca: 4, tronco: 5, pedra_pequena: 4, mangueira: 2, coqueiro: 2 } }, { passo: 3, chance: 0.62, claro: 0.86, escala: 15, pesos: { samambaia: 42, arbusto: 26, capim: 22, folhas_secas: 9, pedra_pequena: 5, ossada: 0.2, corpo_animal: 0.12 } }],
  alto: [{ passo: 4, chance: 0.66, claro: 0.6, escala: 34, pesos: { pinheiro: 22, arvore_copa: 12, pedra_pequena: 14, arbusto: 16, arvore_seca: 10, tronco: 3 } }, { passo: 3, chance: 0.56, claro: 0.84, escala: 14, pesos: { capim: 40, samambaia: 24, pedra_pequena: 9, arbusto: 20 } }],
  pasto: [{ passo: 8, chance: 0.34, claro: 0.7, escala: 50, pesos: { mangueira: 10, arvore_copa: 16, ipe: 4, arbusto: 12, cupinzeiro: 9, pedra_pequena: 7, tronco: 3, arvore_seca: 5 } }, { passo: 3, chance: 0.3, claro: 0.76, escala: 16, pesos: { capim: 60, arbusto: 6, corpo_animal: 0.5, ossada: 0.5, folhas_secas: 3 } }],
  quadra: [{ passo: 6, chance: 0.6, claro: 0.74, escala: 34, pesos: { ipe: 13, mangueira: 12, arvore_cerrado: 7, arvore_copa: 17, arbusto: 9, arvore_seca: 5, buriti: 1, coqueiro: 1 } }, { passo: 3, chance: 0.46, claro: 0.86, escala: 13, pesos: { capim: 60, arbusto: 7, folhas_secas: 22, lixo_solto: 7, saco_lixo: 1.4, garrafas_vazias: 1.6, corpo: 0.8, poca_sangue: 1.2, roupa_espalhada: 0.6, ossada: 0.3 } }],
  gramado: [{ passo: 7, chance: 0.4, claro: 0.62, escala: 40, pesos: { ipe: 12, mangueira: 8, arvore_cerrado: 12, arvore_copa: 9, arbusto: 9, arvore_seca: 6, buriti: 1 } }, { passo: 3, chance: 0.42, claro: 0.84, escala: 13, pesos: { capim: 60, arbusto: 5, folhas_secas: 14, lixo_solto: 7, saco_lixo: 1.4, garrafas_vazias: 1.6, corpo: 0.7, poca_sangue: 1.2, roupa_espalhada: 0.6, ossada: 0.3 } }],
};
/** Planta um bioma nas células livres. minha(x, z) filtra; densidade multiplica. */
export function plantar(obra, bioma, { minha, densidade = 1 } = {}) {
  const s = obra.sorteio, camadas = BIOMAS[bioma]; densidade *= obra.ctx.dados['balance/mundo'].plantas.vezes; let n = 0; camadas.forEach(({ passo, chance, claro, escala, pesos }, q) => {
    for (let z = obra.z0; z < obra.z0 + TAM; z += passo) for (let x = obra.x0; x < obra.x0 + TAM; x += passo) {
      if (s.n() > chance * densidade) continue; const a = x + Math.floor(s.n() * passo), b = z + Math.floor(s.n() * passo); const i = obra.i(a, b); if (i < 0 || obra.ocup[i] !== O.LIVRE || (minha && !minha(a, b))) continue;
      const aberto = onda(a / escala, b / escala, obra.semente + 70 + q); if (aberto > claro && s.n() < 0.88) continue; if (obra.por(s.porPeso(pesos), a, b, s.inteiro(0, 3), undefined, { desnivel: 1.6, aceita: LIVRE })) n++;
    } }); return n;
}
const LIVRE = new Uint8Array(256); LIVRE[O.LIVRE] = 1;
/** Paredão: blocos soltos no pé e no alto de encosta íngreme. */
export function pedreira(obra, { minha } = {}) { const s = obra.sorteio; for (let z = obra.z0 + 1; z < obra.z0 + TAM - 2; z += 3) for (let x = obra.x0 + 1; x < obra.x0 + TAM - 2; x += 3) { const i = obra.i(x, z); if (obra.c0.piso[i] !== PISO.pedra || !s.chance(0.34) || (minha && !minha(x, z))) continue; obra.por(s.chance(0.45) ? 'pedra_grande' : 'pedra_pequena', x, z, s.inteiro(0, 3), undefined, { desnivel: 2.4, aceita: LIVRE }); } }
export { dado };
