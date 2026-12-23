// Esqueleto próprio dos bonecos. Sem three.js: só contas. Corpo padrão de 1,757 m olhando para +z; a esquerda DELE é +x.
export const ALTURA_PADRAO = 1.757;
export const OSSOS = ['quadril', 'abdome', 'peito', 'pescoco', 'cabeca', 'mandibula', 'braco_e', 'antebraco_e', 'mao_e', 'dedos_e', 'braco_d', 'antebraco_d', 'mao_d', 'dedos_d', 'coxa_e', 'canela_e', 'pe_e', 'coxa_d', 'canela_d', 'pe_d', 'cabelo', 'solto'];
export const O = Object.fromEntries(OSSOS.map((n, i) => [n, i]));
export const N_OSSOS = OSSOS.length;
export const PAI = [-1, 0, 1, 2, 3, 4, 2, 6, 7, 8, 2, 10, 11, 12, 0, 14, 15, 0, 17, 18, 4, 1];
/** Onde cada junta fica com o corpo em pé e neutro. */
export const JUNTA = [[0, 0.95, 0], [0, 1.05, -0.005], [0, 1.2, -0.012], [0, 1.475, -0.01], [0, 1.56, 0.004], [0, 1.615, 0.008], [0.178, 1.425, -0.008], [0.178, 1.14, -0.008], [0.178, 0.888, -0.008], [0.178, 0.803, -0.004], [-0.178, 1.425, -0.008], [-0.178, 1.14, -0.008], [-0.178, 0.888, -0.008], [-0.178, 0.803, -0.004], [0.092, 0.925, 0], [0.092, 0.505, 0], [0.092, 0.085, 0], [-0.092, 0.925, 0], [-0.092, 0.505, 0], [-0.092, 0.085, 0], [0, 1.665, -0.085], [0, 1.03, 0.085]];
/** Na malha parada, braços e pernas ficam afastados do tronco: assim ferida de um não pinta o outro. */
export const AFASTA_BRACO = 0.15, AFASTA_PERNA = 0.06;
export const REPOUSO = JUNTA.map(([x, y, z], i) => { const n = OSSOS[i]; const s = Math.sign(x); return [x + (/braco|mao|dedos/.test(n) ? s * AFASTA_BRACO : /coxa|canela|pe_/.test(n) ? s * AFASTA_PERNA : 0), y, z]; });
/** Deslocamento de cada junta em relação à do pai. O ombro cai um pouco: assim ele desce do pescoço em rampa. */
export const DESLOC = JUNTA.map((j, i) => { const p = PAI[i] < 0 ? [0, 0, 0] : JUNTA[PAI[i]]; const ombro = i === 6 || i === 10; return [j[0] - p[0] - (ombro ? Math.sign(j[0]) * 0.006 : 0), j[1] - p[1] - (ombro ? 0.02 : 0), j[2] - p[2]]; });
export const COXA = 0.42, CANELA = 0.42, BRACO = 0.285, ANTEBRACO = 0.252, TORNOZELO = 0.085;
/** Códigos de membro que o material usa para cortar: t é a distância em metros desde a raiz do membro. */
/** Centro do cabo na mão fechada, a partir do osso da mão com o braço solto: [para a palma, para os dedos, para o polegar]. */
export const PEGA = [0.024, -0.074, 0.004];
export const MEMBRO = { tronco: 0, cabeca: 1, braco_e: 2, braco_d: 3, perna_e: 4, perna_d: 5, olho_e: 6, olho_d: 7 };
export const MEMBROS = ['tronco', 'cabeca', 'braco_e', 'braco_d', 'perna_e', 'perna_d'];
/** Centro da cabeça no repouso. */
export const CABECA = [0, 1.64, 0.004];
