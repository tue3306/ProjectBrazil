// Caminhos do navegador (/assets, /data) valendo dentro do Node, e contas de geometria usadas pelos testes desta pasta.
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const raiz = new URL('../../jogo/', import.meta.url).href;
registerHooks({ resolve(e, c, n) { return n(/^\/(assets|data|render|core)\//.test(e) ? raiz + e.slice(1) : e, c); } });
export const moveis = JSON.parse(readFileSync(fileURLToPath(raiz + 'data/moveis.json'), 'utf8')), animais = JSON.parse(readFileSync(fileURLToPath(raiz + 'data/animais.json'), 'utf8')), veiculos = JSON.parse(readFileSync(fileURLToPath(raiz + 'data/veiculos.json'), 'utf8'));
export const modelo = (n) => import(raiz + 'render/modelos/' + n + '.js'), render = (n) => import(raiz + 'render/' + n + '.js'), interno = (n) => import(raiz + n);
/** Molde ou lista de partes → moldes. */
export const moldes = (feito) => (Array.isArray(feito) ? feito.map((p) => p.molde).filter(Boolean) : [feito]);
/** Tudo o que pode estar quebrado numa malha: número inválido, índice fora, normal torta, tamanho de lista errado. */
export function defeitos(m) {
  const n = m.pos.length / 3, l = []; if (!n || !m.ind.length) l.push('vazio'); if (m.nor.length !== n * 3 || m.cor.length !== n * 3 || m.sup.length !== n || m.aux.length !== n * 4) l.push('listas de tamanho diferente'); if (m.ind.length % 3) l.push('triângulo pela metade');
  for (const [nome, a] of [['pos', m.pos], ['nor', m.nor], ['cor', m.cor], ['aux', m.aux], ['sup', m.sup]]) for (let i = 0; i < a.length; i++) if (!Number.isFinite(a[i])) { l.push(`${nome} inválido`); break; }
  for (let i = 0; i < m.ind.length; i++) if (!(m.ind[i] >= 0 && m.ind[i] < n)) { l.push('índice fora'); break; } let tortas = 0; for (let i = 0; i < n * 3; i += 3) if (Math.abs(Math.hypot(m.nor[i], m.nor[i + 1], m.nor[i + 2]) - 1) > 0.05) tortas++; if (tortas > n * 0.01) l.push(`${tortas} de ${n} normais sem tamanho 1`); return l;
}
/** Caixa de vários moldes; ate = só o que está abaixo desta altura. */
export function caixa(lista, ate = 1e9) { const c = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, z0: 1e9, z1: -1e9 }; for (const m of lista) for (let i = 0; i < m.pos.length; i += 3) { const y = m.pos[i + 1]; c.y0 = Math.min(c.y0, y); c.y1 = Math.max(c.y1, y); if (y > ate) continue; c.x0 = Math.min(c.x0, m.pos[i]); c.x1 = Math.max(c.x1, m.pos[i]); c.z0 = Math.min(c.z0, m.pos[i + 2]); c.z1 = Math.max(c.z1, m.pos[i + 2]); } return c; }
export const triangulos = (lista) => lista.reduce((n, m) => n + m.ind.length / 3, 0);
