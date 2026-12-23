// Ajuda dos testes de prédio: ergue num setor limpo, monta o mundo e confere se dá para andar em tudo.
import fs from 'node:fs';
import { setorVazio, Planta } from '../../jogo/world/setor.js';
import { TAM, DX, DZ, PAREDE, PAREDES } from '../../jogo/world/tabelas.js';
import { Mundo, NADA } from '../../jogo/world/mundo.js';
import { Eventos } from '../../jogo/core/eventos.js';
import { Sorteio, mistura } from '../../jogo/core/sementes.js';
import { levantar } from '../../jogo/world/geracao/predios.js';
// só os dados que o gerador usa: assim estes testes não dependem do resto do jogo
const ler = (n) => JSON.parse(fs.readFileSync(new URL(`../../jogo/data/${n}.json`, import.meta.url), 'utf8')); export const dados = Object.fromEntries(['moveis', 'itens', 'predios', 'historias'].map((n) => [n, ler(n)]));
export { TAM, NADA };
const chaoPronto = (() => { const p = new Planta(setorVazio(0, 0), dados); for (let z = 0; z < TAM; z++) for (let x = 0; x < TAM; x++) p.chao(x, z, 9.9, 'calcada'); return p.s.camadas[0]; })();
/** Setor plano só com um prédio. medida: [frente, fundos]. */
export function erguer(tipo, { semente = 1, frente = 2, medida, base = 10, x0 = 12, z0 = 12, ...resto } = {}) {
  const linha = dados.predios[tipo], [f, g] = medida || linha.min; const [w, d] = frente % 2 ? [g, f] : [f, g]; const s = setorVazio(0, 0); const c = new Planta(s, dados).camada(0); for (const n of ['altura', 'piso', 'parede', 'acab', 'comodo']) c[n].set(chaoPronto[n]);
  const planta = new Planta(s, dados); const pedido = { tipo, x0, z0, w, d, frente, base, regiao: 'suburbio', ...resto }; const predio = levantar(planta, pedido, new Sorteio(mistura('predio', tipo, semente, frente, w, d))); return { setor: s, planta, predio, pedido };
}
export function mundoDe(setor) { const m = new Mundo({ dados, eventos: new Eventos(), gerador: { agora: () => setor } }); m.instalar(setor); return m; }
/** Inunda a partir da calçada. Porta trancada, pregada ou fechada conta como passagem. Devolve Set de "x,z,k". */
export function alcancar(m, pedido) {
  for (const o of m.objetos.values()) if (dados.moveis[o.tipo].marcas?.includes('porta')) { o.trancada = false; o.tabuas = 0; o.chave = undefined; }
  const vistos = new Set(); const { x0, z0, w, d } = pedido; const pilha = [[x0 - 2, z0 - 2, 0]]; vistos.add(`${x0 - 2},${z0 - 2},0`);
  while (pilha.length) { const [x, z, k] = pilha.pop(); for (let l = 0; l < 4; l++) { const kn = m.passo(x, z, k, l, 'gente'); if (kn === NADA) continue; const a = x + DX[l], b = z + DZ[l]; if (a < x0 - 3 || b < z0 - 3 || a >= x0 + w + 3 || b >= z0 + d + 3) continue; const c = `${a},${b},${kn}`; if (!vistos.has(c)) { vistos.add(c); pilha.push([a, b, kn]); } } } return vistos;
}
/** Tudo o que não pode acontecer num prédio. Devolve lista de textos (vazia = bom). */
export function conferir({ setor, pedido, predio }) {
  const erros = [], { x0, z0, w, d } = pedido, x1 = x0 + w, z1 = z0 + d; const objetos = setor.objetos; const tam = (o) => { if (o.lado !== undefined) return [1, 1]; const t = dados.moveis[o.tipo].tam; return o.r % 2 ? [t[1], t[0]] : t; };
  if (predio.x0 < x0 || predio.z0 < z0 || predio.x1 > x1 || predio.z1 > z1) erros.push('predio registrado fora do retângulo');
  for (const k in setor.camadas) { const c = setor.camadas[k]; for (let z = 0; z < TAM; z++) for (let x = 0; x < TAM; x++) { if (x >= x0 && x < x1 && z >= z0 && z < z1) continue; const i = z * TAM + x; if (c.comodo[i] || c.parede[i] || (+k !== 0 && !Number.isNaN(c.altura[i])) || (+k === 0 && c.altura[i] !== chaoPronto.altura[i])) { erros.push(`mexeu fora em ${x},${z},${k}`); z = TAM; break; } } }
  const solidos = new Map(); const degraus = new Set(); for (const p of setor.pontos) if (p.tipo === 'escada') for (let n = -1; n <= 3; n++) degraus.add(`${p.x + DX[p.lado] * n},${p.z + DZ[p.lado] * n},${n === 3 ? p.k + 1 : p.k}`);
  for (const o of objetos) { const m = dados.moveis[o.tipo], [a, b] = tam(o); if (o.x < x0 || o.z < z0 || o.x + a > x1 || o.z + b > z1) erros.push(`${o.tipo} fora do retângulo`); if (o.lado !== undefined) continue; for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) { const c = `${o.x + i},${o.z + j},${o.k}`; const cam = setor.camadas[o.k]; if (!cam || Number.isNaN(cam.altura[(o.z + j) * TAM + o.x + i])) erros.push(`${o.tipo} sem piso em ${c}`); if (m.solido && !o.sobre) { if (solidos.has(c)) erros.push(`${o.tipo} em cima de ${solidos.get(c)} em ${c}`); solidos.set(c, o.tipo); if (degraus.has(c)) erros.push(`${o.tipo} tampa a escada em ${c}`); } } }
  for (const o of objetos) { if (o.lado === undefined) continue; const cam = setor.camadas[o.k], t = (cam.parede[o.z * TAM + o.x] >> (o.lado * 4)) & 15; const marca = dados.moveis[o.tipo].marcas; if (marca.includes('janela') ? t !== PAREDE.janela : !(t === PAREDE.porta || t === PAREDE.portao)) erros.push(`${o.tipo} sem vão na parede (${PAREDES[t].nome})`); for (const [x, z] of [[o.x, o.z], [o.x + DX[o.lado], o.z + DZ[o.lado]]]) if (marca.includes('porta') && solidos.has(`${x},${z},${o.k}`)) erros.push(`${solidos.get(`${x},${z},${o.k}`)} tampa ${o.tipo} em ${x},${z},${o.k}`); }
  const m = mundoDe(setor); const al = alcancar(m, pedido); const vistos = new Map();
  for (const k of m.setores.get(0).ks) { const c = setor.camadas[k]; for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) { const n = c.comodo[z * TAM + x]; if (!n) continue; const v = vistos.get(n) || vistos.set(n, { livres: 0, al: 0 }).get(n); if (m.solido(x, z, k)) continue; v.livres++; if (al.has(`${x},${z},${k}`)) v.al++; } }
  const luzes = new Set(); for (const o of objetos.concat([...m.objetos.values()])) if (o.tipo === 'lampada' || o.tipo === 'luz_fria') luzes.add(setor.camadas[o.k].comodo[o.z * TAM + o.x]);
  for (const co of setor.comodos) { if (!co) continue; const v = vistos.get(co.i); if (!v || !v.livres) { erros.push(`${co.tipo} k${co.k} sem lugar para pisar (${co.area} m²)`); continue; } if (!v.al) erros.push(`${co.tipo} k${co.k} inalcançável (${co.x0},${co.z0} ${co.x1 - co.x0}x${co.z1 - co.z0})`); else if (v.al < v.livres) erros.push(`${co.tipo} k${co.k}: ${v.livres - v.al} células presas`); if (!luzes.has(co.i)) erros.push(`${co.tipo} k${co.k} sem luz`); }
  return erros;
}
