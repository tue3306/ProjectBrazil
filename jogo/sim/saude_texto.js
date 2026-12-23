// Frases da saúde: escolhe uma variante que não pisca. A mesma situação dá sempre a mesma frase; situação nova dá outra.
import { t, temTexto } from '../core/texto.js';
import { mistura } from '../core/sementes.js';
const contagem = new Map();
/** Quantas variantes numeradas existem: base.1, base.2... */
function quantas(base) { let n = contagem.get(base); if (n === undefined) { n = 0; while (temTexto(`${base}.${n + 1}`)) n++; if (n) contagem.set(base, n); } return n; }
/** Frase estável: base.1, base.2... conforme a semente (texto ou número). */
export function frase(base, semente, valores) { const n = quantas(base); return n ? t(`${base}.${1 + (mistura('frase', semente) % n)}`, valores) : t(base, valores); }
/** Roda as variantes em ordem, sem repetir a última. conta: objeto guardado no estado { base: vezes }. */
export function rodizio(conta, base, valores) { const n = quantas(base), i = (conta[base] = (conta[base] || 0) + 1); return n ? t(`${base}.${1 + ((mistura('roda', base) + i) % n)}`, valores) : t(base, valores); }
export const temFrase = (base) => quantas(base) > 0 || temTexto(base);
/** Motivo ou origem: chave de texto vira texto; texto pronto passa direto. */
export const traduzir = (s) => (!s ? '' : temTexto(s) ? t(s) : s);
/** Faixa 0 a 4 de um valor 0 a 1. */
export function faixa(v, cortes) { let n = 0; while (n < cortes.length && v >= cortes[n]) n++; return n; }
