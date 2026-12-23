// Leitura crua para o conferidor: acha chave repetida dentro do mesmo JSON (o JSON.parse engole a primeira calado) e junta o código do jogo.
import fs from 'node:fs'; import path from 'node:path';
/** [{ caminho: 'itens › faca › nome', linha }] das chaves escritas duas vezes no mesmo objeto. */
export function chavesRepetidas(texto) {
  const achadas = [], pilha = []; let i = 0, linha = 1, esperaChave = false; const topo = () => pilha[pilha.length - 1];
  while (i < texto.length) {
    const c = texto[i]; if (c === '\n') linha++;
    if (c === '"') { let f = i + 1; while (f < texto.length && texto[f] !== '"') f += texto[f] === '\\' ? 2 : 1; const s = texto.slice(i + 1, f); i = f + 1; if (esperaChave && topo()?.obj) { const p = topo(); if (p.vistas.has(s)) achadas.push({ caminho: [...pilha.slice(0, -1).map((x) => x.chave).filter((x) => x !== undefined), s].join(' › '), linha }); p.vistas.add(s); p.chave = s; esperaChave = false; } continue; }
    if (c === '{') { pilha.push({ obj: true, vistas: new Set() }); esperaChave = true; } else if (c === '[') { pilha.push({ obj: false }); esperaChave = false; } else if (c === '}' || c === ']') { pilha.pop(); esperaChave = false; } else if (c === ',') esperaChave = !!topo()?.obj; i++;
  } return achadas;
}
/** Todo o código do jogo: [{ arquivo: 'sim/corpo.js', texto }], sem comentários de linha inteira. */
export function lerCodigo(raiz, pastas = ['core', 'sim', 'actors', 'world', 'ui', 'render', 'audio']) {
  const l = []; const andar = (p) => { for (const e of fs.readdirSync(p, { withFileTypes: true })) { const c = path.join(p, e.name); if (e.isDirectory()) { if (e.name !== 'vendor') andar(c); } else if (e.name.endsWith('.js')) l.push({ arquivo: path.relative(raiz, c).replaceAll('\\', '/'), texto: fs.readFileSync(c, 'utf8').replace(/^\s*\/\/.*$/gm, '') }); } };
  for (const p of pastas) if (fs.existsSync(path.join(raiz, p))) andar(path.join(raiz, p)); if (fs.existsSync(path.join(raiz, 'app.js'))) l.push({ arquivo: 'app.js', texto: fs.readFileSync(path.join(raiz, 'app.js'), 'utf8') }); return l;
}
/** Passa por todo texto de um dado: fn(valor, caminho). */
export function cadaTexto(v, fn, onde = '') { if (typeof v === 'string') fn(v, onde); else if (Array.isArray(v)) v.forEach((x, i) => cadaTexto(x, fn, `${onde}[${i}]`)); else if (v && typeof v === 'object') for (const k in v) cadaTexto(v[k], fn, onde ? `${onde} › ${k}` : k); }
