// Lê o Morro da Alvorada já gerado, só pelas perguntas públicas do mundo (altura, piso, passo, comodo, abertura) e pelas listas do setor.
// Nada aqui pergunta ao gerador como ele fez: a rua, o beco e a laje são medidos no chão, como o jogador os encontra.
import { noMapa, mapas, dados } from '../apoio.js';
import { TAM, DX, DZ, PISOS, K_MIN, K_MAX } from '../../jogo/world/tabelas.js';
import { NADA } from '../../jogo/world/mundo.js';

const ALVORADA = 10, CAMADAS = K_MAX - K_MIN + 1;
export const daRegiao = (x, z) => mapas.regioes[(z >> 2) * 1536 + (x >> 2)] === ALVORADA;
const CALCADO = new Set(['asfalto', 'asfalto_velho', 'paralelepipedo', 'cimento', 'pedra_portuguesa', 'calcada', 'faixa_branca', 'faixa_amarela', 'brita', 'pedra']);
const RUA = new Uint8Array(PISOS.length).map((_, i) => (CALCADO.has(PISOS[i]) ? 1 : 0));
export const ehPorta = (o) => o.lado !== undefined && !!dados.moveis[o.tipo]?.marcas?.includes('porta');

/** Gera o morro inteiro (ou só os setores pedidos) e mede: rua principal, tudo o que se alcança a pé, prédios. */
export async function montarMorro(semente, so) {
  const sim = await noMapa({ semente, lugar: { x: 4372, z: 1050, k: 0 }, opcoes: { populacao: 0, npcs: 0 } }); const m = sim.mundo; m.aoRedor = () => {}; const nomes = new Set();
  for (let z = 0; z < 1024; z++) for (let x = 0; x < 1536; x++) if (mapas.regioes[z * 1536 + x] === ALVORADA) nomes.add(`${x >> 5}_${z >> 5}`); const setores = [...nomes].map((n) => n.split('_').map(Number)).filter(([a, b]) => !so || so(a, b)); for (const [a, b] of setores) m.pedir(a, b);
  const x0 = Math.min(...setores.map((s) => s[0])) * TAM, z0 = Math.min(...setores.map((s) => s[1])) * TAM, W = (Math.max(...setores.map((s) => s[0])) + 1) * TAM - x0, D = (Math.max(...setores.map((s) => s[1])) + 1) * TAM - z0, N = W * D; const i = (x, z) => (z - z0) * W + x - x0;
  const predios = []; for (const [a, b] of setores) for (const p of m.setores.get(a * 1000 + b).predios) { const cx = (p.x0 + p.x1) / 2, cz = (p.z0 + p.z1) / 2; if (daRegiao(cx, cz)) predios.push(Object.assign(p, { cx, cz })); }
  // porta trancada ou pregada continua sendo porta alcançável: destranca para medir
  for (const o of m.objetos.values()) if (o.lado !== undefined) { if (o.trancada) o.trancada = false; if (o.tabuas) o.tabuas = 0; }
  // rua principal: a maior mancha contínua de chão calçado, ao ar livre, com pelo menos 4 m de largura (passa carro)
  const alt = new Float32Array(N).fill(NaN), dp = new Uint8Array(N), larga = new Uint8Array(N); for (let z = z0; z < z0 + D; z++) for (let x = x0; x < x0 + W; x++) { const c = i(x, z); alt[c] = m.altura(x, z, 0); if (!RUA[m.piso(x, z, 0)] || m.comodo(x, z, 0)) continue; dp[c] = 1; if (x > x0 && z > z0 && Math.abs(alt[c] - alt[c - 1]) <= 0.8 && Math.abs(alt[c] - alt[c - W]) <= 0.8) dp[c] = 1 + Math.min(dp[c - 1], dp[c - W], dp[c - W - 1], 3); if (dp[c] >= 4) for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) larga[c - a - b * W] = 1; }
  const grupo = new Int32Array(N); let melhor = { n: 0, id: 0 }, id = 0; const pilha = []; for (let c = 0; c < N; c++) { if (!larga[c] || grupo[c]) continue; id++; let n = 0; pilha.push(c); grupo[c] = id; while (pilha.length) { const q = pilha.pop(); n++; for (const v of [q - 1, q + 1, q - W, q + W]) if (v >= 0 && v < N && larga[v] && !grupo[v] && Math.abs(alt[v] - alt[q]) <= 0.8) { grupo[v] = id; pilha.push(v); } } if (n > melhor.n) melhor = { n, id }; }
  const rua = new Uint8Array(N); const daRua = []; for (let c = 0; c < N; c++) if (melhor.id && grupo[c] === melhor.id) { rua[c] = 1; daRua.push(c); }
  // distância em linha de quadra até a rua, até 40 m
  const longe = new Uint8Array(N).fill(255); let fila = daRua.slice(); for (const c of fila) longe[c] = 0; for (let d = 1; d <= 40; d++) { const nova = []; for (const c of fila) for (const v of [c - 1, c + 1, c - W, c + W]) if (v >= 0 && v < N && longe[v] === 255) { longe[v] = d; nova.push(v); } fila = nova; }
  // tudo o que uma pessoa alcança andando a partir da rua, abrindo portas, em todas as camadas
  const visto = Array.from({ length: CAMADAS }, () => new Uint8Array(N)); const f = []; for (const c of daRua) { visto[-K_MIN][c] = 1; f.push(c, 0); } for (let q = 0; q < f.length; q += 2) { const c = f[q], k = f[q + 1], x = x0 + (c % W), z = z0 + Math.floor(c / W); for (let l = 0; l < 4; l++) { const a = x + DX[l], b = z + DZ[l]; if (a < x0 || b < z0 || a >= x0 + W || b >= z0 + D) continue; const kn = m.passo(x, z, k, l, 'gente'); if (kn === NADA) continue; const v = visto[kn - K_MIN], j = i(a, b); if (v[j]) continue; v[j] = 1; f.push(j, kn); } }
  const alcanca = (x, z, k) => x >= x0 && z >= z0 && x < x0 + W && z < z0 + D && !!visto[k - K_MIN]?.[i(x, z)];
  return { sim, m, setores, predios, x0, z0, W, D, i, rua, tamRua: melhor.n, longeDaRua: (x, z) => longe[i(x, z)] ?? 255, alcanca, alcancadas: f.length / 2 };
}
/** Portas de um prédio (objetos com lado). fora: só as que dão para fora dele. */
export function portasDe(g, p, fora = true) { const l = []; for (const o of g.m.objetos.values()) { if (!ehPorta(o) || o.x < p.x0 || o.x >= p.x1 || o.z < p.z0 || o.z >= p.z1) continue; const a = o.x + DX[o.lado], b = o.z + DZ[o.lado], dentro = a >= p.x0 && a < p.x1 && b >= p.z0 && b < p.z1; if (!fora || !dentro) l.push(o); } return l; }

/** Rede de lajes: que casas se ligam andando ou com um pulo permitido pelo comando Passar. Devolve grupos de prédios e as ligações. */
export function lajes(g) {
  const { m, sim } = g, de = new Map(), ch = (x, z, k) => (x + z * 8192) * 16 + k; const casas = g.predios.filter((p) => p.cobertura === 'laje');
  for (const p of casas) { const topo = p.base + 3 * p.pisos; for (let z = p.z0; z < p.z1; z++) for (let x = p.x0; x < p.x1; x++) for (let k = 1; k <= K_MAX; k++) if (Math.abs(m.altura(x, z, k) - topo) < 0.3 && !m.comodo(x, z, k)) { de.set(ch(x, z, k), p); break; } }
  const pai = new Map(casas.map((p) => [p, p])); const raiz = (p) => { while (pai.get(p) !== p) p = pai.get(p); return p; }; const pares = new Map(), ligacoes = []; const j = sim.jogador;
  for (const [c, p] of de) { const k = c % 16, r = Math.floor(c / 16), x = r % 8192, z = Math.floor(r / 8192); if (m.solido(x, z, k)) continue; for (let l = 0; l < 4; l++) { if (de.get(ch(x + DX[l], z + DZ[l], k)) === p) continue; let q = null, tipo; const kn = m.passo(x, z, k, l, 'gente'); if (kn !== NADA) { q = de.get(ch(x + DX[l], z + DZ[l], kn)); tipo = 'andando'; } if (!q) { j.por(x + 0.5, z + 0.5, k); const d = sim.portas.destino(l); if (d) { q = de.get(ch(Math.floor(d.x), Math.floor(d.z), d.k)); tipo = 'pulo'; } } if (!q || q === p) continue; const par = [p.id, q.id].sort().join(); if (pares.has(par)) continue; const lig = { de: p, para: q, x, z, k, lado: l, tipo }; pares.set(par, lig); ligacoes.push(lig); pai.set(raiz(p), raiz(q)); } }
  const grupos = new Map(); for (const p of casas) { const r = raiz(p); if (!grupos.has(r)) grupos.set(r, []); grupos.get(r).push(p); } return { grupos: [...grupos.values()].sort((a, b) => b.length - a.length), ligacoes, celulas: de, casas };
}
/** Trechos de beco: caminho ao ar livre, alcançável, com 1 ou 2 m de largura livre e pelo menos 4 m de comprimento. */
export function becos(g) {
  const { m, x0, z0, W, D } = g, N = W * D, eh = new Uint8Array(N); const vai = (x, z, l) => { let n = 0; for (; n < 3; n++) { if (m.passo(x, z, 0, l) === NADA) break; x += DX[l]; z += DZ[l]; } return n; };
  for (let z = z0 + 1; z < z0 + D - 1; z++) for (let x = x0 + 1; x < x0 + W - 1; x++) { if (!g.alcanca(x, z, 0) || m.comodo(x, z, 0)) continue; const n = vai(x, z, 0), l = vai(x, z, 1), s = vai(x, z, 2), o = vai(x, z, 3); if ((l + o + 1 <= 2 && n + s >= 3) || (n + s + 1 <= 2 && l + o >= 3)) eh[g.i(x, z)] = 1; }
  return manchas(eh, W, 4);
}
/** Escadarias ao ar livre: degraus contínuos que vencem pelo menos 3 m. */
export function escadarias(g) { const { m, x0, z0, W, D } = g, eh = new Uint8Array(W * D); for (let z = z0; z < z0 + D; z++) for (let x = x0; x < x0 + W; x++) if (g.alcanca(x, z, 0) && !m.comodo(x, z, 0) && PISOS[m.piso(x, z, 0)].startsWith('degrau')) eh[g.i(x, z)] = 1; return manchas(eh, W, 4).filter((l) => { const h = l.map((c) => m.altura(x0 + (c % W), z0 + Math.floor(c / W), 0)); return Math.max(...h) - Math.min(...h) >= 2.2; }); }
function manchas(eh, W, minimo) { const l = [], N = eh.length; for (let c = 0; c < N; c++) { if (eh[c] !== 1) continue; const g = [], p = [c]; eh[c] = 2; while (p.length) { const q = p.pop(); g.push(q); for (const v of [q - 1, q + 1, q - W, q + W]) if (v >= 0 && v < N && eh[v] === 1) { eh[v] = 2; p.push(v); } } if (g.length >= minimo) l.push(g); } return l; }
/** Saídas de um setor: pontos separados da borda por onde se passa a pé para o vizinho, todos ligados à mesma malha. */
export function saidas(g, sx, sz) {
  const X = sx * TAM, Z = sz * TAM, l = []; for (let lado = 0; lado < 4; lado++) { let ultimo = -99; for (let a = 0; a < TAM; a++) { const x = lado === 1 ? X + TAM - 1 : lado === 3 ? X : X + a, z = lado === 2 ? Z + TAM - 1 : lado === 0 ? Z : Z + a; let passa = false; if (g.alcanca(x, z, 0) && g.m.pronto(x + DX[lado], z + DZ[lado])) passa = g.m.passo(x, z, 0, lado, 'gente') !== NADA; if (!passa) continue; if (a - ultimo > 4) l.push({ lado, x, z }); ultimo = a; } } return l;
}
