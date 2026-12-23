// Todas as receitas de som do jogo e como gravar uma delas. Roda igual no operário, na página e no Node.
//   gravar('passo_brita', 3)      → variação 3 da pisada na brita
//   gravar('nota:viola:62', 1)    → uma nota de instrumento (MIDI)
//   gravar('fala', 0, { texto, sexo, tom, rouca }) → fala enrolada de uma pessoa
import { Bancada } from './base.js'; import { mistura } from '../../core/sementes.js';
import { passos } from './passos.js'; import { carne } from './carne.js'; import { serenado } from './serenado.js'; import { gente, falar } from './gente.js'; import { bichos } from './bichos.js';
import { natureza } from './natureza.js'; import { maquinas } from './maquinas.js'; import { armas } from './armas.js'; import { coisas } from './coisas.js'; import { INSTRUMENTOS, percussao, texturas, interfaceDoJogo } from './instrumentos.js'; import { IMPULSOS } from './salas.js';
import { vozesDoMedo, pancadas, ares, alivios, camas } from './medo.js'; import { arrombo } from './arrombo.js'; import { tropa } from './tropa.js'; import { aparelho } from './aparelho.js'; import { chefes } from './chefes.js'; import { cordao } from './cordao.js'; import { fogo } from './fogo.js'; import { estrada } from './estrada.js';
export { INSTRUMENTOS, IMPULSOS };
const marcar = (grupo, l) => Object.fromEntries(Object.entries(l).map(([id, r]) => [id, { grupo, ...r }]));
/** Cada receita: { n (variações), sr, vol, ref (metros em que soa cheio), grupo, laco?, porSexo?, faz(bancada, variacao) → amostras ou [esquerda, direita] } */
export const RECEITAS = { ...marcar('efeito', passos), ...marcar('efeito', carne), ...marcar('ameaca', serenado), ...marcar('corpo', gente), ...marcar('bicho', bichos), ...marcar('ambiente', natureza), ...marcar('efeito', maquinas), ...marcar('efeito', armas), ...marcar('efeito', coisas), ...marcar('ameaca', vozesDoMedo), ...marcar('efeito', pancadas), ...marcar('ambiente', ares), ...marcar('corpo', alivios), ...marcar('efeito', arrombo), ...marcar('efeito', tropa), ...marcar('efeito', aparelho), ...marcar('ameaca', chefes), ...marcar('ambiente', cordao), ...marcar('efeito', fogo), ...marcar('efeito', estrada), ...percussao, ...texturas, ...camas, ...interfaceDoJogo };
const FALA = { sr: 32000, vol: 0.4, ref: 2.6, grupo: 'corpo', n: 1, faz: falar };
export function receita(id) { if (id === 'fala') return FALA; if (id.startsWith('nota:')) { const [, inst, m] = id.split(':'), q = INSTRUMENTOS[inst]; if (!q) throw new Error(`Instrumento desconhecido: ${inst}`); return { ...q, grupo: 'musica', faz: (o, v) => q.faz(o, +m, v) }; } if (id.startsWith('sala:')) return IMPULSOS[id.slice(5)]; const r = RECEITAS[id]; if (!r) throw new Error(`Som sem receita: ${id}`); return r; }
/** Força que o ouvido sente: trechos de 0,1 s sem o grave que a caixa pequena não toca; vale o trecho mais forte de 0,2 s */
export function sentida(b, sr) { const k = Math.exp((-6.2832 * 300) / sr), T = Math.max(1, Math.floor(sr * 0.1)); let x1 = 0, y = 0, z1 = 0, w = 0, e = 0, antes = 0, maior = 0; for (let i = 0; i < b.length; i++) { const x = b[i]; y = k * (y + x - x1); x1 = x; w = 0.94 * (w + y - z1); z1 = y; e += w * w; if (i % T === T - 1) { maior = Math.max(maior, e + antes); antes = e; e = 0; } } return Math.sqrt(Math.max(maior, e + antes) / (2 * T)); }
/** Todo som sai com a mesma força sentida; quem diz o que é alto e o que é baixo é só o volume da receita. O que passa do teto dobra macio, sem raspar. */
function masterizar(c, sr, laco, nota) {
  let pico = 0, f = 0; for (const b of c) { for (let i = 0; i < b.length; i++) { const a = b[i] < 0 ? -b[i] : b[i]; if (a > pico) pico = a; } f = Math.max(f, sentida(b, sr)); } if (pico < 1e-9) return c; const g = Math.min((laco ? 0.12 : 0.17) / Math.max(f, 1e-9), ((laco ? 1.5 : nota ? 1.25 : 2.8) * 0.92) / pico);
  for (const b of c) for (let i = 0; i < b.length; i++) { const x = b[i] * g, a = x < 0 ? -x : x; b[i] = a < 0.6 ? x : (x < 0 ? -1 : 1) * (0.6 + 0.34 * Math.tanh((a - 0.6) / 0.34)); }
  // a dobra é torta quando a onda é torta (corda de arco): sobra um nível parado, que só empurra o alto-falante
  for (const b of c) { let m = 0; for (let i = 0; i < b.length; i++) m += b[i]; m /= b.length; if (Math.abs(m) > 0.004) { const F = Math.min(b.length >> 1, Math.floor(sr * 0.02)); for (let i = 0; i < b.length; i++) b[i] -= m * (laco ? 1 : Math.min(1, i / F, (b.length - 1 - i) / F)); } } return c;
}
/** → { canais: [Float32Array, ...], sr }. Pico sempre abaixo de 0,95. */
export function gravar(id, v = 0, p) {
  const r = receita(id), o = new Bancada(r.sr || 32000, mistura('som', id, v, p?.texto || '', Math.round((p?.tom || 1) * 1000))); o.anel = !!r.laco; let c = r.faz(o, p || v); if (!Array.isArray(c)) c = [c]; if (r.cru) return { canais: c, sr: o.sr };
  // corrente contínua só gasta caixa de som: laço perde a média (a emenda não muda), som solto perde o que está abaixo de 16 Hz
  for (const b of c) { const N = b.length; if (r.laco) { let m = 0; for (let i = 0; i < N; i++) m += b[i]; m /= N; for (let i = 0; i < N; i++) b[i] -= m; } else { const R = Math.exp(-100.5 / o.sr); let x1 = 0, y = 0; for (let i = 0; i < N; i++) { const x = b[i]; y = x - x1 + R * y; x1 = x; b[i] = y; } const f = Math.min(N, Math.floor(o.sr * 0.006)); for (let i = 0; i < f; i++) b[N - 1 - i] *= i / f; } }
  // caixa pequena não toca abaixo de 100 Hz: o peso sai um pouco de lá e o ganho vai para onde se ouve
  if (r.grupo !== 'musica' && r.grupo !== 'interface') { const db = r.grave ?? (r.laco ? -4 : -8); if (db) for (const b of c) o.filtro(b, 'grave', 105, 0.7, db); }
  return { canais: masterizar(c, o.sr, !!r.laco, id.startsWith('nota:')), sr: o.sr };
}
