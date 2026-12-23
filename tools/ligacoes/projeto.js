// Abre o projeto inteiro para o fiscal: código lido, dados com linha, textos com linha e as listas combinadas no contrato.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { Codigo, Projeto, lerJson, normal } from './leitor.js';

const FORA = /^(?:jogo\/assets|versao-anterior|ferramentas-ia|salvos|docs|\.git)(?:\/|$)|(?:^|\/)node_modules(?:\/|$)/; // ferramentas-ia é um projeto à parte, guardado na mesma pasta
function andar(raiz, pasta, fn) { let l; try { l = fs.readdirSync(path.join(raiz, pasta), { withFileTypes: true }); } catch { return; } for (const e of l) { const c = pasta ? `${pasta}/${e.name}` : e.name; if (FORA.test(c)) continue; if (e.isDirectory()) andar(raiz, c, fn); else fn(c); } }
/** Lê um arquivo que outra equipe pode estar gravando neste instante: se sumir ou vier vazio, tenta de novo. */
function ler(p) { for (let n = 0; ; n++) { try { const s = fs.readFileSync(p, 'utf8'); if (s || n >= 2) return s; } catch (e) { if (n >= 2) throw e; } Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 120); } }

export function abrir(raiz) {
  const codigos = new Map(), paginas = [], dados = {}, estilos = [], problemas = [];
  andar(raiz, '', (c) => {
    if (c.endsWith('.js') || c.endsWith('.mjs')) { const k = new Codigo(c, ler(path.join(raiz, c))); codigos.set(c, k); if (k.quebrado) problemas.push({ tipo: 'arquivo_ilegivel', id: c, arquivo: c, linha: k.quebrado, texto: `o código abre um parêntese, colchete ou chave na linha ${k.quebrado} e não fecha` }); }
    else if (c.endsWith('.html')) paginas.push({ caminho: c, texto: ler(path.join(raiz, c)) }); else if (c.endsWith('.css')) estilos.push({ caminho: c, texto: ler(path.join(raiz, c)) });
    else if (c.startsWith('jogo/data/') && c.endsWith('.json')) { const j = lerJson(ler(path.join(raiz, c))); if (j.erro) problemas.push({ tipo: 'arquivo_ilegivel', id: c, arquivo: c, linha: +/linha (\d+)/.exec(j.erro)?.[1] || 1, texto: `não é um JSON válido: ${j.erro}` }); dados[c.slice(10, -5)] = { ...j, caminho: c }; }
  });
  const textos = { pt_BR: new Map(), en: new Map() };
  for (const idioma of Object.keys(textos)) andar(raiz, `jogo/locale/${idioma}`, (c) => { const j = lerJson(ler(path.join(raiz, c))); if (j.erro) problemas.push({ tipo: 'arquivo_ilegivel', id: c, arquivo: c, linha: +/linha (\d+)/.exec(j.erro)?.[1] || 1, texto: `não é um JSON válido: ${j.erro}` }); for (const k of j.campos) if (!k.caminho.length) textos[idioma].set(k.chave, { v: j.valor[k.chave], arquivo: c, linha: k.l }); });
  const existe = (c) => fs.existsSync(path.join(raiz, c)) && fs.statSync(path.join(raiz, c)).isFile();
  /** Caminho do arquivo importado, relativo à raiz. null se não é arquivo (node: ou pacote). */
  const resolver = (de, alvo) => { if (typeof alvo !== 'string') return null; if (alvo.startsWith('.')) return normal(path.posix.join(path.posix.dirname(de), alvo.split('?')[0])); if (alvo.startsWith('/')) return normal(`jogo${alvo.split('?')[0]}`); return null; };
  /** Pacotes que o package.json mais perto do arquivo declara. */
  const pacotes = (c) => { for (let p = path.posix.dirname(c); ; p = path.posix.dirname(p)) { const a = p === '.' ? 'package.json' : `${p}/package.json`; if (existe(a)) { try { const j = JSON.parse(ler(path.join(raiz, a))); return new Set([...Object.keys(j.dependencies || {}), ...Object.keys(j.devDependencies || {})]); } catch { return new Set(); } } if (p === '.') return new Set(); } };
  const contrato = lerContrato(fs.existsSync(path.join(raiz, 'docs/CONTRATO.md')) ? ler(path.join(raiz, 'docs/CONTRATO.md')) : '');
  const projeto = new Projeto(codigos, resolver);
  return { raiz, codigos, projeto, paginas, estilos, dados, textos, contrato, existe, pacotes, resolver, problemas, jogo: [...codigos.values()].filter((c) => c.caminho.startsWith('jogo/')) };
}
export const RAIZ_PADRAO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

/** Listas combinadas em docs/CONTRATO.md, com a linha de cada nome. */
export function lerContrato(md) {
  const linhas = md.split(/\r?\n/); const eventos = new Map(), comandos = new Map(), leituras = new Map(); const listas = { predios: new Map(), veiculos: new Map(), animais: new Map(), sons: new Map(), opcoes: new Map() }; let sec = '';
  linhas.forEach((s, i) => {
    const l = i + 1; const h = /^## (\d+)\./.exec(s); if (h) sec = h[1];
    if (sec === '4' && s.startsWith('|') && !/^\|\s*(nome|-)/.test(s)) for (const grupo of s.split('|')[1].split(',')) { let prefixo = ''; for (const cru of grupo.split('/')) { let n = cru.trim(); if (!/^[a-z_]+(:[a-z_]+)?$/.test(n)) continue; if (n.includes(':')) prefixo = n.split(':')[0]; else if (prefixo) n = `${prefixo}:${n}`; eventos.set(n, l); } }
    if (sec === '6' && /^- [a-zç]+:/.test(s)) for (const m of s.matchAll(/`([A-Z][a-zA-Z]+)(?:\s*\{[^`]*\})?`/g)) comandos.set(m[1], l);
    if (sec === '10') { const q = /comando ((?:`[^`]+`(?:, )?)+)/.exec(s); if (q) for (const m of q[1].matchAll(/`([A-Z][a-zA-Z]+)\s*\{/g)) comandos.set(m[1], l); if (s.startsWith('- `sim.')) for (const m of s.matchAll(/`sim\.([a-z]\w*)\.([a-z]\w*)(\()?/gi)) leituras.set(`${m[1]}.${m[2]}`, { l, metodo: !!m[3] }); }
    if (sec === '9') {
      const nomes = { 'Tipos de prédio': 'predios', Veículos: 'veiculos', Animais: 'animais', Sons: 'sons', 'Opções de partida': 'opcoes' }; const m = /^- \*\*([^*]+)\*\*/.exec(s); const qual = m && nomes[m[1]]; if (!qual) return;
      let resto = s.slice(m[0].length); if (qual === 'predios') resto = resto.slice(resto.lastIndexOf('suja): ') + 7).split('. ')[0]; else { resto = resto.replace(/^\s*\((?:[^()]|\([^)]*\))*\)\s*:/, ''); if (qual === 'opcoes') resto = resto.split('. ')[0].replace(/\((?:[^()])*\)/g, ''); }
      for (const n of resto.split(/[,.]/)) if (/^\s*[a-zA-Z_]\w*\s*$/.test(n)) listas[qual].set(n.trim(), l);
    }
  });
  // Os nove sons da tabela do prompt mestre valem mesmo que a lista do contrato só os cite.
  if (listas.sons.size) { const l = [...listas.sons.values()][0]; for (const n of ['agachado', 'caminhar', 'correr', 'vidro', 'gerador', 'arrombar', 'alarme', 'tiro', 'rojao']) if (!listas.sons.has(n)) listas.sons.set(n, l); }
  return { eventos, comandos, leituras, ...listas };
}
