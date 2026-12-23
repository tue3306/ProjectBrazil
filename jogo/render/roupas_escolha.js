// Qual pano cada roupa usa e qual estampa cai em cada pessoa. A mesma pessoa veste sempre a mesma estampa (o acaso vem da semente dela).
import { PADRAO } from './roupas_pintura.js';
/** Pano de fábrica de cada peça que não é lisa. */
const DA_PECA = { jaqueta_nylon: 'nylon', sueter: 'sueter', capa_chuva: 'capa', colete_tatico: 'tatico', colete_balistico: 'choque', macacao: 'macacao', avental: 'avental', capa_lona: 'lona', poncho: 'poncho', poncho_cobertor: 'cobertor', colete_revista: 'revista', uniforme_saude: 'saude', calca_social: 'calca_social', calca_trabalho: 'brim', calca_moletom: 'moletom', bermuda: 'bermuda', saia: 'saia', short_jeans: 'jeans_curto', moletom: 'moletom', capa_boiadeiro: 'cru' };
/** O tipo do item manda mais que a peça. */
const DO_ITEM = { uniforme_escola: 'escola', capa_saco: 'saco', camisa_social: 'social', camisa_curta: 'social', camisa_time: 'time' };
const CAMISETAS = ['oficina', 'candidato', 'arraia', 'praia', 'banda', 'terceirao', 'bloco', 'padaria'], TIMES = ['time', 'listra_pe', 'time_faixa'];
const CLARO = [[0.78, 0.72, 0.58], [0.74, 0.7, 0.62]], VIVO = [[0.5, 0.035, 0.03], [0.022, 0.075, 0.24], [0.62, 0.36, 0.03], [0.03, 0.16, 0.07], [0.02, 0.022, 0.028], [0.72, 0.68, 0.56]];
const luz = (c) => c[0] * 0.3 + c[1] * 0.55 + c[2] * 0.15, de = (l, k) => l[Math.min(l.length - 1, Math.floor(k * l.length))];
/** Cor B que se lê ao lado da cor A: clara no escuro, viva ou escura no claro. */
const contraste = (a, k) => (luz(a) < 0.16 ? de([...CLARO, VIVO[2]], k) : de([VIVO[0], VIVO[1], VIVO[3], VIVO[4]], k));
/** h(n): acaso fixo da pessoa. Devolve { pad, b, peca }: peca só quando a estampa pede outro corte. servico: laranja de gari. */
export function estampaDe({ r, V, slot, a, b, h, servico, farda, pedido, larga }) {
  const P = (n, cor) => ({ pad: PADRAO[n] ?? 0, b: cor || b }); if (r.tipo === 'tenis' && !pedido) { const q = h(133); return { ...P('cru'), peca: q < 0.42 ? 'tenis' : q < 0.72 ? 'tenis_lona' : 'tenis_quadra' }; } if (!['tronco', 'casaco', 'pernas', 'cintura_roupa'].includes(slot)) return P('cru');
  const k = h(130 + slot.length), k2 = h(131 + slot.length * 2), k3 = h(141 + slot.length), livre = !r.corB && !V.corB;
  if (farda && slot === 'pernas') return P('camuflado');
  if (r.padrao === 'xadrez' && V.peca === 'manga_longa') return { ...P('xadrez', livre ? contraste(a, k2) : b), peca: 'camisa_social' };
  if (r.padrao && r.padrao !== 'liso') { if (r.padrao === 'time') return P(de(TIMES, k), livre ? contraste(a, k2) : b); if (r.padrao === 'estampa') return P(de(CAMISETAS, k)); if (r.padrao === 'refletivo' && slot === 'pernas') return P('faixas'); return P(r.padrao, livre && /listra|xadrez|faixa|duas/.test(r.padrao) ? contraste(a, k2) : b); }
  if (servico && !r.padrao && !V.raro && /* quem pediu pano liso fica liso, mesmo laranja */ !/^colete|^regata|^vestido|^saia|^avental/.test(r.tipo)) return P('faixas');
  if (DO_ITEM[r.tipo] && !r.padrao) { const n = DO_ITEM[r.tipo]; if (n === 'time') return P(de(TIMES, k), livre ? contraste(a, k2) : b); if (n === 'escola') return P('escola', r.corB ? b : [0.02, 0.07, 0.2]); if (r.tipo === 'camisa_social' && !pedido) { if (k < 0.3) return P('xadrez', contraste(a, k2)); if (k < 0.48) return P('listra_fina', [a[0] * 0.35, a[1] * 0.4, a[2] * 0.55]); } return P(n); }
  if (V.peca === 'vestido') { if (r.padrao === 'liso') return P('vestido'); return k < 0.5 ? P('floral') : k < 0.8 ? P('poa', r.corB ? b : [0.74, 0.7, 0.6]) : P('vestido'); }
  if (V.peca === 'moletom' && !r.padrao) return P(k < 0.45 ? 'moletom' : k < 0.8 ? 'ziper' : 'faculdade');
  if (V.peca === 'calca_moletom') return P('duas_cores', k < 0.5 && r.padrao !== 'liso' ? contraste(a, k2) : a); if (V.peca === 'jaqueta_nylon') return P(!pedido && r.padrao !== 'liso' && k < 0.35 ? 'entrega' : 'nylon', r.padrao === 'liso' && livre ? a : livre ? (k2 < 0.6 ? a.map((v) => v * 0.4) : contraste(a, k3)) : b);
  if (V.peca === 'bermuda') return P('bermuda', livre ? (k < 0.4 || r.padrao === 'liso' ? a : contraste(a, k2)) : b);
  if (DA_PECA[V.peca]) return P(DA_PECA[V.peca], V.peca === 'poncho_cobertor' ? [a[0] * 0.3, a[1] * 0.3, a[2] * 0.32] : V.peca === 'poncho' ? (luz(a) < 0.2 ? CLARO[0] : VIVO[0]) : b); if (V.padrao) return P(V.padrao);
  if (['camiseta', 'regata', 'regata_curta', 'manga_longa'].includes(V.peca) && r.padrao !== 'liso' && !pedido) {
    if (V.peca === 'regata' || V.peca === 'regata_curta') return k < 0.6 ? P('liso') : k < 0.78 ? P('listra', contraste(a, k2)) : k < 0.9 ? P('faixa', contraste(a, k2)) : P(de(['praia', 'bloco', 'candidato'], k3));
    if (k < 0.3) return P('liso'); if (k < 0.62) { const e = de(CAMISETAS, k3); return P(e === 'padaria' && luz(a) < 0.22 ? 'oficina' : e); } return P(k < 0.72 ? 'listra' : k < 0.82 ? 'duas_cores' : k < 0.9 ? 'faixa' : de(TIMES, k3), contraste(a, k2));
  }
  return P(r.padrao || 'liso');
}
