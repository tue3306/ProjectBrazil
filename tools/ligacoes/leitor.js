// Leitor de JavaScript e JSON do fiscal, sem biblioteca externa. Separa o código em peças (palavra, texto, modelo, regex, sinal), acha funções,
// chamadas e declarações, e diz que valores uma expressão pode ter: textos exatos, moldes de texto com buraco, ou parâmetros de função.
import path from 'node:path';

const LETRA = /[A-Za-z_$\u00aa-\uffff]/, PALAVRA = /[\w$\u00aa-\uffff]/;
const SINAIS = ['>>>=', '...', '===', '!==', '**=', '<<=', '>>=', '>>>', '&&=', '||=', '??=', '=>', '==', '!=', '<=', '>=', '&&', '||', '??', '?.', '++', '--', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<', '>>', '**'];
const ANTES_DE_REGEX = new Set(['return', 'typeof', 'case', 'in', 'of', 'delete', 'void', 'throw', 'new', 'else', 'do', 'instanceof', 'yield', 'await']);
const CONTROLE = new Set(['if', 'for', 'while', 'switch', 'catch', 'with', 'return', 'typeof', 'await', 'function', 'super', 'import', 'new', 'of', 'in', 'else', 'do', 'void', 'delete', 'case', 'throw', 'yield']);
const ESCAPES = { n: '\n', t: '\t', r: '\r', b: '\b', f: '\f', v: '\v', 0: '\0' };
function semEscape(s) { return s.replace(/\\(u\{([0-9a-fA-F]+)\}|u([0-9a-fA-F]{4})|x([0-9a-fA-F]{2})|\r?\n|[\s\S])/g, (tudo, c, a, b, d) => { const n = a || b || d; if (n) return String.fromCodePoint(parseInt(n, 16)); if (c[0] === '\n' || c[0] === '\r') return ''; return ESCAPES[c] ?? c; }); }

/** Peças: { t: 'id'|'num'|'str'|'tpl'|'re'|'p', v, l (linha) }. Modelo com ${} vira tpl, '${', peças, '$}', ..., '`fim'. Comentário sai em notas. */
export function fatiar(src) {
  const pecas = [], notas = [], modelos = [], chaves = [], parenteses = []; let i = src.startsWith('#!') ? src.indexOf('\n') : 0, l = 1; const n = src.length;
  const por = (t, v, extra) => { const p = { t, v, l, ...extra }; pecas.push(p); return p; };
  const contar = (a, b) => { for (let j = a; j < b; j++) if (src[j] === '\n') l++; };
  /** Lê o pedaço fixo de um modelo, a partir de i, até ` ou ${ */
  const trecho = (m) => { const a = i; while (i < n && src[i] !== '`' && !(src[i] === '$' && src[i + 1] === '{')) i += src[i] === '\\' ? 2 : 1; m.textos.push(semEscape(src.slice(a, i))); contar(a, i); if (src[i] === '`' || i >= n) { i++; if (m.textos.length === 1) { pecas.length = m.onde; pecas.push({ t: 'str', v: m.textos[0], l: m.l }); } else por('p', '`fim'); return false; } i += 2; por('p', '${'); modelos.push(m); chaves.push('$'); return true; };
  const podeRegex = () => { const p = pecas[pecas.length - 1]; if (!p) return true; if (p.t === 'id') return ANTES_DE_REGEX.has(p.v); if (p.t !== 'p') return false; if (p.v === ')') return p.controle; if (p.v === '}') return /^\/(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\\n[*])+\/[a-z]*\s*\.(?:test|exec)\b/.test(src.slice(i, i + 400)); return p.v !== ']' && p.v !== '`fim' && p.v !== '++' && p.v !== '--'; };
  while (i < n) {
    const c = src[i];
    if (c === '\n') { l++; i++; continue; } if (c === ' ' || c === '\t' || c === '\r' || c === '\ufeff') { i++; continue; }
    if (c === '/' && src[i + 1] === '/') { let f = src.indexOf('\n', i); if (f < 0) f = n; notas.push({ v: src.slice(i + 2, f).replace(/\r$/, ''), l }); i = f; continue; }
    if (c === '/' && src[i + 1] === '*') { let f = src.indexOf('*/', i + 2); if (f < 0) f = n; notas.push({ v: src.slice(i + 2, f), l }); contar(i, f); i = f + 2; continue; }
    if (LETRA.test(c) || (c === '#' && LETRA.test(src[i + 1] || ''))) { let f = i + 1; while (f < n && PALAVRA.test(src[f])) f++; por('id', src.slice(i, f)); i = f; continue; }
    if (/\d/.test(c) || (c === '.' && /\d/.test(src[i + 1] || ''))) { const m = /^(?:0[xXbBoO][\da-fA-F_]+n?|(?:\d[\d_]*)?\.?\d*(?:[eE][+-]?\d+)?n?)/.exec(src.slice(i, i + 60))[0]; por('num', m); i += m.length; continue; }
    if (c === '"' || c === "'") { let f = i + 1; while (f < n && src[f] !== c && src[f] !== '\n') f += src[f] === '\\' ? 2 : 1; por('str', semEscape(src.slice(i + 1, f))); contar(i, f); i = f + 1; continue; }
    if (c === '`') { i++; const m = { textos: [], onde: pecas.length, l }; por('tpl', '`', { textos: m.textos }); trecho(m); continue; }
    if (c === '/' && podeRegex()) { let f = i + 1, classe = false; while (f < n && src[f] !== '\n' && (classe || src[f] !== '/')) { if (src[f] === '\\') f++; else if (src[f] === '[') classe = true; else if (src[f] === ']') classe = false; f++; } f++; while (/[a-z]/.test(src[f] || '')) f++; por('re', src.slice(i, f)); i = f; continue; }
    if (c === '}' && chaves[chaves.length - 1] === '$') { chaves.pop(); por('p', '$}'); i++; trecho(modelos.pop()); continue; }
    if (c === '{') chaves.push('{'); if (c === '}') chaves.pop();
    let s = c; if (c === '?' && src[i + 1] === '.' && /\d/.test(src[i + 2] || '')) s = '?'; else for (const x of SINAIS) if (src.startsWith(x, i)) { s = x; break; }
    if (s === '(') { const a = pecas[pecas.length - 1], b = pecas[pecas.length - 2]; parenteses.push(a?.t === 'id' && ['if', 'while', 'for', 'with'].includes(a.v) && b?.v !== '.'); }
    por('p', s, s === ')' ? { controle: parenteses.pop() } : undefined); i += s.length;
  }
  return { pecas, notas };
}

const ABRE = new Set(['(', '[', '{', '${', '`']), FECHA = new Set([')', ']', '}', '$}', '`fim']);
const OPERADOR_ID = new Set(['instanceof', 'in', 'of', 'typeof', 'new', 'await', 'void', 'delete', 'return', 'case', 'extends', 'default', 'else', 'yield']);
const vazio = () => ({ exatos: [], moldes: [], params: [], solto: false });

/** Um arquivo .js já lido. Índices são posições em .p (peças); faixa é [a, b), com b fora. */
export class Codigo {
  constructor(caminho, texto) {
    this.caminho = caminho; this.linhas = texto.split('\n').length; const { pecas, notas } = fatiar(texto); this.p = pecas; this.notas = notas; this.par = new Int32Array(pecas.length).fill(-1); this.dono = new Int32Array(pecas.length).fill(-1);
    const pilha = []; for (let i = 0; i < pecas.length; i++) { const k = pecas[i]; if (k.t !== 'p' && k.t !== 'tpl') { this.dono[i] = pilha.at(-1) ?? -1; continue; } if (FECHA.has(k.v)) { const a = pilha.pop(); if (a !== undefined) { this.par[a] = i; this.par[i] = a; } } this.dono[i] = pilha.at(-1) ?? -1; if (k.t === 'tpl' || ABRE.has(k.v)) pilha.push(i); }
    this.quebrado = pilha.length ? pecas[pilha.at(-1)].l : 0; this.#funcoes(); this.#declaracoes(); this.#modulos();
  }
  eh(i, v) { const k = this.p[i]; return !!k && k.v === v && k.t !== 'str' && k.t !== 're'; }
  linha(i) { return this.p[i]?.l ?? 0; }
  /** Salta o grupo que começa em i. */
  pular(i) { const f = this.par[i]; return f > i ? f + 1 : i + 1; }
  /** Fim da expressão que começa em a: vírgula, ponto e vírgula, fecho do grupo de fora ou quebra de linha que encerra. */
  fimDe(a, limite = this.p.length) {
    let i = a; while (i < limite) { const k = this.p[i]; if (k.t === 'p' && (k.v === ',' || k.v === ';' || FECHA.has(k.v))) return i; if (i > a && k.l > this.p[i - 1].l && !(k.t === 'p') && !(k.t === 'tpl') && !(k.t === 'id' && OPERADOR_ID.has(k.v))) { const ant = this.p[i - 1]; if (ant.t === 'p' ? FECHA.has(ant.v) || ant.v === '++' || ant.v === '--' : !(ant.t === 'id' && OPERADOR_ID.has(ant.v))) return i; } i = this.pular(i); } return i;
  }
  /** Faixas separadas por vírgula dentro do grupo aberto em i. */
  partes(i) { const f = this.par[i], l = []; let a = i + 1; for (let j = i + 1; j < f;) { if (this.p[j].t === 'p' && this.p[j].v === ',') { l.push([a, j]); a = j + 1; j++; } else j = this.pular(j); } if (a < f) l.push([a, f]); return l; }
  // ---- funções e chamadas --------------------------------------------------------------------------------------
  #funcoes() {
    this.funcoes = []; this.chamadas = []; const p = this.p;
    for (let i = 0; i < p.length; i++) {
      if (p[i].t === 'p' && p[i].v === '=>') {
        let ini = i - 1, params; if (this.eh(ini, ')')) { ini = this.par[ini]; params = this.partes(ini); } else params = [[ini, ini + 1]];
        const assincrona = this.eh(ini - 1, 'async') ? 1 : 0; const antes = ini - 1 - assincrona; let nome = null, forma = 'solta'; if ((this.eh(antes, '=') || this.eh(antes, ':')) && (p[antes - 1]?.t === 'id' || p[antes - 1]?.t === 'str')) { nome = p[antes - 1].v; forma = this.eh(antes, ':') ? 'metodo' : this.eh(antes - 2, '.') || (this.eh(antes - 2, '?.')) ? 'membro' : ['const', 'let', 'var', ','].includes(p[antes - 2]?.v) ? 'local' : 'campo'; }
        const bloco = this.eh(i + 1, '{'); const corpo = bloco ? [i + 2, this.par[i + 1]] : [i + 1, this.fimDe(i + 1)]; this.funcoes.push({ nome, forma, ini, params, corpo, bloco, seta: true, exportada: forma === 'local' && this.eh(antes - 3, 'export'), l: p[antes >= 0 && nome ? antes - 1 : ini].l });
      } else if (p[i].t === 'p' && p[i].v === '(' && i > 0 && this.par[i] > 0) {
        const a = p[i - 1], f = this.par[i]; const temNome = a.t === 'id' || a.t === 'str';
        if (this.eh(f + 1, '{') && !(a.t === 'id' && CONTROLE.has(a.v) && a.v !== 'function') && (temNome || this.eh(i - 1, ']'))) {
          const declarada = this.eh(i - 2, 'function') || (this.eh(i - 2, '*') && this.eh(i - 3, 'function')); const anonima = a.t === 'id' && a.v === 'function';
          if (anonima || declarada || !(this.eh(i - 2, '.') || this.eh(i - 2, '?.') || this.eh(i - 2, 'new'))) {
            let q = i - (declarada ? 2 : 1); if (this.eh(q - 1, 'async')) q--; const nome = anonima || !temNome ? null : a.v; const marcas = new Set(); for (let j = i - 2; j >= 0 && p[j].t === 'id' && ['get', 'set', 'static', 'async'].includes(p[j].v); j--) marcas.add(p[j].v);
            this.funcoes.push({ nome, forma: declarada ? 'local' : anonima ? 'solta' : 'metodo', ini: i, params: this.partes(i), corpo: [f + 2, this.par[f + 1]], bloco: true, seta: false, exportada: declarada && (this.eh(q - 1, 'export') || this.eh(q - 1, 'default')), l: a.l, marcas }); continue;
          }
        }
        if (a.t === 'id' && !CONTROLE.has(a.v) || this.eh(i - 1, '?.')) { const q = a.t === 'id' ? i - 1 : i - 2; if (p[q]?.t === 'id') this.chamadas.push({ nome: p[q].v, i: q, abre: i, args: this.partes(i), membro: this.eh(q - 1, '.') || this.eh(q - 1, '?.'), novo: this.eh(q - 1, 'new'), l: p[q].l }); }
      }
    }
    // Classe de cada método, para dizer onde ele mora.
    this.classes = []; for (let i = 0; i < p.length; i++) if (p[i].t === 'id' && p[i].v === 'class' && !this.eh(i - 1, '.') && p[i + 1]?.t === 'id') { let j = i + 1; const nome = p[j].v === 'extends' ? null : p[j].v; let pai = null; while (j < p.length && !this.eh(j, '{')) { if (this.eh(j, 'extends')) pai = p[j + 1]?.v; j++; } if (this.par[j] > 0) this.classes.push({ nome, pai, abre: j, fecha: this.par[j], l: p[i].l, vazia: this.par[j] === j + 1 }); }
    for (const f of this.funcoes) if (f.forma === 'metodo') { const d = this.dono[f.ini]; f.classe = this.classes.find((c) => c.abre === d) || null; }
  }
  /** Menor função que contém a peça i no corpo ou nos parâmetros. */
  funcaoEm(i) { let m = null; for (const f of this.funcoes) if (f.ini <= i && i < f.corpo[1] && (!m || f.ini > m.ini)) m = f; return m; }
  // ---- declarações ---------------------------------------------------------------------------------------------
  #bloco(i) { let d = this.dono[i]; while (d >= 0 && !this.eh(d, '{')) d = this.dono[d]; return d < 0 ? [0, this.p.length] : [d, this.par[d]]; }
  #declaracoes() {
    this.decl = new Map(); const p = this.p; const por = (nome, d) => { let l = this.decl.get(nome); if (!l) this.decl.set(nome, (l = [])); l.push(d); };
    /** Nomes de um padrão { a, b: c } ou [a, b], cada um com a chave ou posição que recebe. */
    const abrir = (i, fn) => { if (this.eh(i, '{')) for (const [a, b] of this.partes(i)) { if (this.eh(a, '...')) continue; const chave = p[a].v; let q = a; if (this.eh(a + 1, ':')) q = a + 2; if (p[q]?.t === 'id') fn(p[q].v, { chave }, this.eh(q + 1, '=') ? [q + 2, b] : null); } else if (this.eh(i, '[')) { let n = 0, a = i + 1; const f = this.par[i]; for (let j = i + 1; j <= f;) { if (j === f || this.eh(j, ',')) { if (p[a]?.t === 'id' && a < j) fn(p[a].v, { posicao: n }, null); n++; a = j + 1; j++; } else j = this.pular(j); } } };
    for (let i = 0; i < p.length; i++) {
      if (p[i].t !== 'id' || !['const', 'let', 'var'].includes(p[i].v) || this.eh(i - 1, '.')) continue; const emFor = this.eh(i - 1, '(') && (this.eh(i - 2, 'for') || this.eh(i - 2, 'await'));
      let q = i + 1; const fimAlvo = this.eh(q, '{') || this.eh(q, '[') ? this.par[q] : q;
      if (emFor && this.eh(fimAlvo + 1, 'of')) { const fecha = this.par[i - 1]; const corpoFim = this.eh(fecha + 1, '{') ? this.par[fecha + 1] : this.#fimInstrucao(fecha + 1); const base = { tipo: 'elemento', expr: [fimAlvo + 2, fecha], escopo: [i, corpoFim] }; if (fimAlvo === q) por(p[q].v, base); else abrir(q, (nome, onde) => por(nome, { ...base, ...onde })); continue; }
      const escopo = emFor ? [i, this.#fimInstrucao(this.par[i - 1] + 1)] : this.#bloco(i);
      for (let guarda = 0; guarda < 400; guarda++) { const fa = this.eh(q, '{') || this.eh(q, '[') ? this.par[q] : q; if (this.eh(fa + 1, '=')) { const fim = this.fimDe(fa + 2); if (fa === q) por(p[q].v, { tipo: 'valor', expr: [fa + 2, fim], escopo, i: q }); else abrir(q, (nome, onde, padrao) => por(nome, { tipo: 'parte', expr: [fa + 2, fim], escopo, padrao, ...onde })); q = fim; } else { if (p[q]?.t === 'id') por(p[q].v, { tipo: 'valor', expr: null, escopo, i: q }); q = fa + 1; } if (this.eh(q, ',') && p[q + 1] && (p[q + 1].t === 'id' || this.eh(q + 1, '{') || this.eh(q + 1, '['))) q++; else break; }
    }
    for (const f of this.funcoes) f.params.forEach(([a, b], n) => { const base = { tipo: 'param', fn: f, n, escopo: [f.ini, f.corpo[1]] }; if (this.eh(a, '...')) return; if (p[a]?.t === 'id') por(p[a].v, { ...base, padrao: this.eh(a + 1, '=') ? [a + 2, b] : null }); else abrir(a, (nome, onde, padrao) => por(nome, { ...base, ...onde, padrao })); });
    // Atribuição depois: nome = valor
    this.atrib = new Map(); for (let i = 1; i < p.length; i++) if (p[i].t === 'p' && ['=', '??=', '||='].includes(p[i].v) && p[i - 1].t === 'id' && !['.', '?.', 'const', 'let', 'var'].includes(p[i - 2]?.v)) { let l = this.atrib.get(p[i - 1].v); if (!l) this.atrib.set(p[i - 1].v, (l = [])); l.push([i + 1, this.fimDe(i + 1), i - 1]); }
  }
  #fimInstrucao(a) { let i = a; while (i < this.p.length) { if (this.eh(i, ';')) return i; if (this.p[i].t === 'p' && FECHA.has(this.p[i].v)) return i; if (this.eh(i, '{') && !['=', '(', ',', ':', '=>', 'return', '?', '||', '??', '&&'].includes(this.p[i - 1]?.v)) return this.par[i]; i = this.pular(i); } return i; }
  /** Declaração de nome que vale na posição i (a de escopo mais apertado). */
  achar(nome, i) { let m = null; for (const d of this.decl.get(nome) || []) if (d.escopo[0] <= i && i <= d.escopo[1] && (!m || d.escopo[1] - d.escopo[0] < m.escopo[1] - m.escopo[0])) m = d; return m; }
  // ---- módulos -------------------------------------------------------------------------------------------------
  #modulos() {
    /** [{ de, l, nomes: [{ de, para }], tudo?: nome, dinamico? }] */
    this.importa = []; this.exporta = new Set(); this.reexporta = []; const p = this.p;
    const chaves = (i) => this.partes(i).map(([a, b]) => ({ de: p[a].v, para: b - a >= 3 && this.eh(a + 1, 'as') ? p[a + 2].v : p[a].v }));
    for (let i = 0; i < p.length; i++) {
      if (p[i].t !== 'id' || this.eh(i - 1, '.') || this.eh(i - 1, '?.')) continue;
      if (p[i].v === 'import') {
        if (this.eh(i + 1, '(')) { const s = p[i + 2]; if (s?.t === 'str' && this.eh(i + 3, ')')) this.importa.push({ de: s.v, l: s.l, nomes: [], dinamico: true }); continue; } if (this.eh(i + 1, '.')) continue;
        const m = { nomes: [], l: p[i].l }; let j = i + 1; if (p[j]?.t === 'str') { m.de = p[j].v; this.importa.push(m); continue; }
        for (; j < p.length && !this.eh(j, 'from'); j = this.pular(j)) { if (this.eh(j, '{')) m.nomes.push(...chaves(j)); else if (this.eh(j, '*')) { m.tudo = p[j + 2]?.v; j += 2; } else if (p[j].t === 'id') m.nomes.push({ de: 'default', para: p[j].v }); }
        if (p[j + 1]?.t === 'str') { m.de = p[j + 1].v; this.importa.push(m); }
      } else if (p[i].v === 'export') {
        const j = i + 1; if (this.eh(j, 'default')) { this.exporta.add('default'); continue; }
        if (this.eh(j, '*')) { const s = this.eh(j + 1, 'as') ? j + 4 : j + 2; if (this.eh(j + 1, 'as')) this.exporta.add(p[j + 2].v); else this.reexporta.push(p[s]?.v); this.importa.push({ de: p[s]?.v, l: p[i].l, nomes: [] }); continue; }
        if (this.eh(j, '{')) { const ns = chaves(j); for (const x of ns) this.exporta.add(x.para); if (this.eh(this.par[j] + 1, 'from')) this.importa.push({ de: p[this.par[j] + 2]?.v, l: p[i].l, nomes: ns.map((x) => ({ de: x.de, para: `${x.de}*` })) }); else for (const x of ns) for (const f of this.funcoes) if (f.nome === x.de && f.forma === 'local') f.exportada = true; continue; }
        let q = j; while (['async', 'function', 'class', 'const', 'let', 'var', '*'].includes(p[q]?.v)) q++; if (['const', 'let', 'var'].includes(p[j]?.v)) { for (;;) { if (this.eh(q, '{') || this.eh(q, '[')) { const f = this.par[q]; for (let k = q + 1; k < f; k++) if (p[k].t === 'id' && !this.eh(k + 1, ':')) this.exporta.add(p[k].v); q = f; } else this.exporta.add(p[q].v); let f = q + 1; if (this.eh(f, '=')) f = this.fimDe(f + 1); if (this.eh(f, ',')) q = f + 1; else break; } } else this.exporta.add(p[q]?.v);
      }
    }
    for (const f of this.funcoes) if (f.forma === 'local' && this.exporta.has(f.nome) && this.dono[f.ini] < 0) f.exportada = true;
  }
}

/** Todos os .js do projeto juntos, para seguir valores de um arquivo a outro. */
export class Projeto {
  /** codigos: Map caminho → Codigo. resolver(caminho, de) → caminho do arquivo importado, ou null */
  constructor(codigos, resolver) { this.codigos = codigos; this.resolver = resolver; this.porNome = new Map(); for (const c of codigos.values()) for (const k of c.chamadas) { let l = this.porNome.get(k.nome); if (!l) this.porNome.set(k.nome, (l = [])); l.push([c, k]); } }
  /** Começa uma busca de valor. O orçamento corta expressão que se refaz sem parar (s = s + x num laço), que senão dobraria a cada volta. */
  novaBusca() { this.orcamento = 2500; return new Set(); }
  /** Onde o nome importado em c foi declarado: [Codigo, declaração], ou null. */
  origem(c, nome, passos = 0) { for (const m of c.importa) for (const x of m.nomes) if (x.para === nome) { const alvo = this.codigos.get(this.resolver(c.caminho, m.de)); if (!alvo || passos > 6) return null; const d = (alvo.decl.get(x.de) || []).find((e) => e.escopo[0] === 0 && e.tipo === 'valor'); if (d) return [alvo, d]; const f = alvo.funcoes.find((g) => g.nome === x.de && g.exportada); if (f) return [alvo, { tipo: 'funcao', fn: f }]; return this.origem(alvo, `${x.de}*`, passos + 1); } return null; }

  /** Valores que a expressão [a, b) pode ter: { exatos: [{ v, c, l }], moldes: [{ partes: [texto|null], c, l }], params: [{ c, fn, n, modo, chave }], solto } */
  valores(c, a, b, visto = this.novaBusca()) {
    const r = vazio(); const p = c.p; while (b > a && c.eh(b - 1, ';')) b--; if (a >= b) return r; const marca = `${c.caminho}:${a}:${b}`; if (visto.has(marca) || visto.size > 300 || --this.orcamento < 0) { r.solto = true; return r; } visto.add(marca);
    const junta = (...faixas) => { for (const [x, y, k = c] of faixas) somar(r, this.valores(k, x, y, visto)); return r; };
    while (c.eh(a, 'await')) a++; if (c.eh(a, '(') && c.par[a] === b - 1) return junta([a + 1, b - 1]);
    let interroga = -1, logico = -1, mais = [], compara = false; let fundo = 0, dois = -1;
    for (let i = a; i < b; i = c.pular(i)) { const k = p[i]; if (k.t === 'id' && (k.v === 'instanceof' || k.v === 'in')) compara = true; if (k.t !== 'p') continue; if (k.v === ',') return junta([i + 1, b]); if (k.v === '=>') { r.solto = true; return r; } if (['=', '??=', '||='].includes(k.v)) return junta([i + 1, b]); if (k.v === '?') { if (interroga < 0) interroga = i; else fundo++; } else if (k.v === ':' && interroga >= 0 && dois < 0) { if (fundo) fundo--; else dois = i; } else if (interroga < 0 && ['||', '??', '&&'].includes(k.v)) logico = i; else if (['===', '!==', '==', '!=', '<', '>', '<=', '>=', '-', '*', '/', '%'].includes(k.v) || (k.v === '!' && i === a)) compara = true; else if (k.v === '+' && i > a) mais.push(i); }
    if (interroga >= 0 && dois > 0) return junta([interroga + 1, dois], [dois + 1, b]);
    if (logico >= 0) { if (p[logico].v === '&&') return junta([logico + 1, b]);
      if (p[logico - 1].v === 'nome' && (c.eh(logico - 2, '.') || c.eh(logico - 2, '?.')) && p[logico + 1].t === 'id' && logico + 2 === b) return junta([a, logico]); /* dados.itens[x]?.nome ?? x: o id cru só sai se o item não existir, e isso já é outro achado */
      const e = this.valores(c, a, logico, visto); if (p[logico].v === '||') e.exatos = e.exatos.filter((x) => x.v !== ''); /* '' || 'sem' nunca dá '' */ somar(r, e); return junta([logico + 1, b]); }
    if (compara) { r.solto = true; return r; }
    if (mais.length) { const lim = [a, ...mais.flatMap((i) => [i, i + 1]), b]; const partes = []; for (let i = 0; i < lim.length; i += 2) partes.push(this.valores(c, lim[i], lim[i + 1], new Set(visto))); if (partes.every((x) => !x.moldes.length && x.exatos.every((e) => e.numero)) && partes.some((x) => x.exatos.length)) { r.solto = true; return r; } /* n + 1 é conta, não é texto colado */ return this.#colar(partes, c, p[a].l, r); }
    const k = p[a];
    if (k.t === 'str' && b === a + 1) { r.exatos.push({ v: k.v, c, l: k.l }); return r; }
    if (k.t === 'tpl' && c.par[a] === b - 1) { const partes = []; let i = a + 1; k.textos.forEach((s, n) => { if (s) partes.push({ ...vazio(), exatos: [{ v: s, c, l: k.l }] }); if (n < k.textos.length - 1) { partes.push(this.valores(c, i + 1, c.par[i], new Set(visto))); i = c.par[i] + 1; } }); return this.#colar(partes, c, k.l, r); }
    if (k.t === 'num' && b === a + 1) { r.exatos.push({ v: k.v, c, l: k.l, numero: true }); return r; }
    if (k.t === 'id' && b === a + 1) return this.#nome(c, a, r, visto);
    // Tabela na mão: [..][i], { .. }[i], TABELA[i], TABELA.x
    const fim = b - 1;
    if (c.eh(fim, ']') && c.par[fim] > a) { const q = c.par[fim]; const el = c.eh(q + 1, "'") ? null : p[q + 1]; const so = el?.t === 'str' && fim === q + 2 ? el.v : null; const t = this.#tabela(c, a, q, so, visto); if (t) { somar(r, t); return r; } r.solto = true; return r; }
    if (k.t === 'id' && b === a + 3 && c.eh(a + 1, '.')) { const t = this.#tabela(c, a, a + 1, p[a + 2].v, visto); if (t) { somar(r, t); return r; } }
    // Chamada de função que devolve texto
    if (c.eh(fim, ')') && c.par[fim] > a && p[c.par[fim] - 1]?.t === 'id') { const q = c.par[fim] - 1, nome = p[q].v; const f = this.#funcao(c, q, nome, c.eh(q - 1, '.') || c.eh(q - 1, '?.')); if (f) { const [k2, fn] = f; for (const [x, y] of retornos(k2, fn)) somar(r, this.valores(k2, x, y, visto)); return r; } }
    r.solto = true; return r;
  }
  #funcao(c, q, nome, membro) { if (membro && !(c.eh(q - 2, 'this'))) return null; const f = c.funcoes.filter((g) => g.nome === nome && (membro ? g.forma === 'metodo' || g.forma === 'campo' : g.forma === 'local')); if (f.length === 1) return [c, f[0]]; if (!f.length && !membro) { const o = this.origem(c, nome); if (o?.[1].tipo === 'funcao') return [o[0], o[1].fn]; if (o?.[1].tipo === 'valor' && o[1].expr) { const g = o[0].funcoes.find((x) => x.seta && x.nome === nome && x.exportada); if (g) return [o[0], g]; } } return null; }
  #nome(c, i, r, visto) {
    const nome = c.p[i].v; const d = c.achar(nome, i); if (['undefined', 'null', 'true', 'false'].includes(nome)) return r;
    if (!d) { const o = this.origem(c, nome); if (o?.[1].tipo === 'valor' && o[1].expr) somar(r, this.valores(o[0], ...o[1].expr, visto)); else r.solto = true; return r; }
    if (d.tipo === 'valor' && this.#conta(c, nome, d)) { r.solto = true; return r; }
    if (d.tipo === 'valor') { if (d.expr) somar(r, this.valores(c, ...d.expr, visto)); for (const [x, y, onde] of c.atrib.get(nome) || []) if (x !== d.expr?.[0] /* const a = 1, NOME = 'x': a própria declaração, não outro valor */ && d.escopo[0] <= onde && onde <= d.escopo[1] && c.achar(nome, onde) === d) somar(r, this.valores(c, x, y, visto)); if (!d.expr && !r.exatos.length && !r.moldes.length) r.solto = true; return r; }
    if (d.tipo === 'elemento') { somar(r, this.elementos(c, ...d.expr, d.posicao, d.chave, visto)); return r; }
    if (d.tipo === 'param') { if (d.padrao) somar(r, this.valores(c, ...d.padrao, visto)); const lista = this.#daLista(c, d); if (lista) { somar(r, this.elementos(c, lista[0], lista[1], d.posicao, d.chave, visto)); return r; } r.params.push({ c, fn: d.fn, n: d.n, modo: d.chave !== undefined ? 'chave' : d.posicao !== undefined ? 'posicao' : 'valor', chave: d.chave ?? d.posicao }); return r; }
    r.solto = true; return r;
  }
  /** Contador: o nome muda com ++, --, += ou -=. O valor inicial não diz nada sobre ele. */
  #conta(c, nome, d) { const M = (c.contadores ??= new Map()); let l = M.get(nome); if (!l) { l = []; for (let i = 0; i < c.p.length; i++) if (c.p[i].t === 'id' && c.p[i].v === nome && !c.eh(i - 1, '.') && (['++', '--', '-='].some((s) => c.eh(i + 1, s)) || c.eh(i - 1, '++') || c.eh(i - 1, '--') || (c.eh(i + 1, '+=') && c.p[i + 2]?.t === 'num'))) l.push(i); M.set(nome, l); } return l.some((i) => c.achar(nome, i) === d); }
  /** Se a função é o recado de LISTA.forEach(fn), .map(fn)..., devolve a faixa de LISTA. */
  #daLista(c, d) { if (d.n !== 0) return null; let ini = d.fn.ini; if (c.eh(ini - 1, 'async')) ini--; if (!c.eh(ini - 1, '(') || !['forEach', 'map', 'flatMap', 'filter', 'some', 'every', 'find'].includes(c.p[ini - 2]?.v) || !c.eh(ini - 3, '.')) return null; const f = ini - 3; let a = f - 1; for (;;) { if (c.par[a] >= 0 && c.par[a] < a) { a = c.par[a]; if (c.eh(a, '[') && !(c.p[a - 1]?.t === 'id' && !OPERADOR_ID.has(c.p[a - 1].v)) && !c.eh(a - 1, ')') && !c.eh(a - 1, ']')) break; if (c.p[a - 1]?.t === 'id' && !OPERADOR_ID.has(c.p[a - 1].v)) a--; else break; } if (c.eh(a - 1, '.') || c.eh(a - 1, '?.')) a -= 2; else break; } return [a, f]; }
  /** Valores dos elementos de uma lista. posicao/chave: só aquela parte de cada elemento. */
  elementos(c, a, b, posicao, chave, visto = this.novaBusca()) {
    const r = vazio(); while (b > a && c.eh(b - 1, ';')) b--; while (c.eh(a, '(') && c.par[a] === b - 1) { a++; b--; } const marca = `e${c.caminho}:${a}:${b}:${posicao}:${chave}`; if (a >= b || visto.has(marca)) { r.solto = true; return r; } visto.add(marca);
    if (c.eh(a, '[') && c.par[a] === b - 1) { for (const [x, y] of c.partes(a)) { if (c.eh(x, '...')) { somar(r, this.elementos(c, x + 1, y, posicao, chave, visto)); continue; } if (posicao !== undefined) { if (c.eh(x, '[') && c.partes(x)[posicao]) somar(r, this.valores(c, ...c.partes(x)[posicao], visto)); } else if (chave !== undefined) { const v = campo(c, x, chave); if (v) somar(r, this.valores(c, ...v, visto)); } else somar(r, this.valores(c, x, y, visto)); } return r; }
    if (c.eh(a, 'Object') && c.eh(a + 1, '.') && c.eh(a + 3, '(')) { const [x, y] = c.partes(a + 3)[0] || []; const q = c.p[a + 2].v; if (x !== undefined && c.par[a + 3] === b - 1) { if (q === 'keys' || (q === 'entries' && posicao === 0)) return this.chaves(c, x, y, visto); if (q === 'values' || (q === 'entries' && posicao === 1)) return this.valoresDoObjeto(c, x, y, visto); } }
    if (c.eh(b - 1, ')') && ['filter', 'slice', 'sort', 'concat', 'reverse'].includes(c.p[c.par[b - 1] - 1]?.v) && c.par[b - 1] - 2 > a) return this.elementos(c, a, c.par[b - 1] - 2, posicao, chave, visto);
    if (c.p[a].t === 'id' && b === a + 1) { const d = c.achar(c.p[a].v, a); if (d?.tipo === 'valor' && d.expr) return this.elementos(c, ...d.expr, posicao, chave, visto); if (d?.tipo === 'param') { r.params.push({ c, fn: d.fn, n: d.n, modo: posicao === undefined && chave === undefined ? 'elementos' : 'elementos-parte', chave: posicao ?? chave, porPosicao: posicao !== undefined }); return r; } if (!d) { const o = this.origem(c, c.p[a].v); if (o?.[1].tipo === 'valor' && o[1].expr) return this.elementos(o[0], ...o[1].expr, posicao, chave, visto); } }
    let q = -1, f = 0; for (let i = a; i < b; i = c.pular(i)) { if (c.eh(i, '?')) q = q < 0 ? i : q; else if (c.eh(i, ':') && q >= 0) { f = i; break; } } if (q > 0 && f) { somar(r, this.elementos(c, q + 1, f, posicao, chave, visto)); somar(r, this.elementos(c, f + 1, b, posicao, chave, visto)); return r; }
    r.solto = true; return r;
  }
  /** Faixa do objeto literal a que a expressão leva, ou null. */
  objeto(c, a, b, passos = 0) { while (b > a && c.eh(b - 1, ';')) b--; while (c.eh(a, '(') && c.par[a] === b - 1) { a++; b--; } if (c.eh(a, 'Object') && c.eh(a + 2, 'freeze') && c.eh(a + 3, '(')) return this.objeto(c, a + 4, c.par[a + 3], passos); if (c.eh(a, '{') && c.par[a] === b - 1) return [c, a]; if (passos > 6 || c.p[a]?.t !== 'id' || b !== a + 1) return null; const d = c.achar(c.p[a].v, a); if (d?.tipo === 'valor' && d.expr) return this.objeto(c, ...d.expr, passos + 1); if (!d) { const o = this.origem(c, c.p[a].v); if (o?.[1].tipo === 'valor' && o[1].expr) return this.objeto(o[0], ...o[1].expr, passos + 1); } return null; }
  chaves(c, a, b, visto = this.novaBusca()) { const r = vazio(); const o = this.objeto(c, a, b); if (!o) { const d = c.p[a]?.t === 'id' && b === a + 1 ? c.achar(c.p[a].v, a) : null; if (d?.tipo === 'param') r.params.push({ c, fn: d.fn, n: d.n, modo: 'chaves' }); else r.solto = true; return r; } const [k, i] = o; for (const [x, y] of k.partes(i)) { if (k.eh(x, '...')) { somar(r, this.chaves(k, x + 1, y, visto)); continue; } const n = nomeDoCampo(k, x); if (n !== null) r.exatos.push({ v: n, c: k, l: k.p[x].l }); } return r; }
  valoresDoObjeto(c, a, b, visto = this.novaBusca()) { const r = vazio(); const o = this.objeto(c, a, b); if (!o) { r.solto = true; return r; } const [k, i] = o; for (const [x, y] of k.partes(i)) { const v = faixaDoCampo(k, x, y); if (v) somar(r, this.valores(k, ...v, visto)); } return r; }
  #tabela(c, a, b, so, visto) { if (c.eh(a, '[') && c.par[a] === b - 1) return so === null ? this.elementos(c, a, b, undefined, undefined, visto) : null; const o = this.objeto(c, a, b); if (!o) { if (c.p[a]?.t === 'id' && b === a + 1 && so === null) { const d = c.achar(c.p[a].v, a) || {}; const fora = d.tipo ? null : this.origem(c, c.p[a].v); const [k, e] = d.expr ? [c, d.expr] : fora?.[1].expr ? [fora[0], fora[1].expr] : []; if (e && k.eh(e[0], '[')) return this.elementos(k, ...e, undefined, undefined, visto); } return null; } const [k, i] = o; if (so !== null) { const v = campo(k, i, so); return v ? this.valores(k, ...v, visto) : null; } return this.valoresDoObjeto(k, i, k.par[i] + 1, visto); }
  /** Cola pedaços de texto: se cada um tem poucos valores conhecidos, sai a lista; senão, um molde com buracos (null). */
  #colar(partes, c, l, r) { let lista = ['']; let exato = true; for (const x of partes) { if (x.moldes.length || x.params.length || x.solto || !x.exatos.length || lista.length * x.exatos.length > 80) { exato = false; break; } lista = lista.flatMap((s) => x.exatos.map((e) => s + e.v)); } if (exato) { for (const v of lista) r.exatos.push({ v, c, l }); return r; } let moldes = [[]]; for (const x of partes) { const op = !x.solto && !x.params.length && x.exatos.length && x.exatos.length <= 12 && !x.moldes.length ? x.exatos.map((e) => [e.v]) : !x.solto && !x.params.length && x.moldes.length && x.moldes.length + x.exatos.length <= 6 ? [...x.moldes.map((m) => m.partes), ...x.exatos.map((e) => [e.v])] : [[null]]; moldes = moldes.length * op.length > 60 ? moldes.map((m) => [...m, null]) : moldes.flatMap((m) => op.map((o) => [...m, ...o])); } for (const m of moldes) r.moldes.push({ partes: m.length > 24 ? [...m.slice(0, 24), null] : m, c, l }); return r; }

  /** Segue um ponto de uso até os textos: sementes = [[Codigo, a, b]]. Quando o valor vem de um parâmetro, vai atrás de quem chama a função.
      Devolve { exatos: [{ v, c, l, longe }], moldes, soltos: [{ c, l }] }. longe: veio por chamada de método achado só pelo nome. */
  seguir(sementes) {
    const saida = { exatos: [], moldes: [], soltos: [], elos: [] }; const fila = sementes.map(([c, a, b, modo, longe = false]) => [c, a, b, modo, longe]); const feitos = new Set(), funcoes = new Set();
    while (fila.length) {
      const [c, a, b, modo, longe] = fila.shift(); const marca = `${c.caminho}:${a}:${b}:${modo ? `${modo.modo}:${modo.chave}:${modo.porPosicao}` : ''}`; if (feitos.has(marca)) continue; feitos.add(marca); let r;
      if (!modo || modo.modo === 'valor') r = this.valores(c, a, b); else if (modo.modo === 'chaves') r = this.chaves(c, a, b); else if (modo.modo === 'elementos') r = this.elementos(c, a, b); else if (modo.modo === 'elementos-parte') r = this.elementos(c, a, b, modo.porPosicao ? modo.chave : undefined, modo.porPosicao ? undefined : modo.chave); else if (modo.modo === 'chave') { const o = this.objeto(c, a, b); const v = o && campo(o[0], o[1], modo.chave); r = v ? this.valores(o[0], ...v) : { ...vazio(), solto: !o }; } else r = { ...vazio(), solto: true };
      for (const e of r.exatos) saida.exatos.push({ ...e, longe }); for (const m of r.moldes) saida.moldes.push({ ...m, longe }); if (r.solto) saida.soltos.push({ c, l: c.p[a]?.l });
      for (const q of r.params) { const id = `${q.c.caminho}:${q.fn.ini}:${q.n}:${q.modo}:${q.chave}`; if (funcoes.has(id)) continue; funcoes.add(id); if (!q.fn.nome) { saida.soltos.push({ c: q.c, l: q.fn.l }); continue; } saida.elos.push({ c: q.c, nome: q.fn.nome, l: q.fn.l }); for (const [k, ch, solta] of this.quemChama(q.c, q.fn)) if (ch.args[q.n]) fila.push([k, ...ch.args[q.n], q, longe || solta]); }
    }
    return saida;
  }
  /** Chamadas da função: [Codigo, chamada, porNome]. Função local só no arquivo; exportada, em quem importa; método, por nome em qualquer lugar. */
  quemChama(c, f) { const todas = this.porNome.get(f.nome) || []; if (f.nome === 'constructor') return f.classe?.nome ? (this.porNome.get(f.classe.nome) || []).filter(([, k]) => k.novo).map(([k, x]) => [k, x, true]) : []; if (f.forma === 'local') return todas.filter(([k, x]) => (k === c ? !x.membro : f.exportada && (k.importa.some((m) => (m.nomes.some((n) => n.para === f.nome || n.de === f.nome) || (m.tudo && x.membro)) && this.resolver(k.caminho, m.de) === c.caminho)))).map(([k, x]) => [k, x, false]); if (f.nome[0] === '#') return todas.filter(([k]) => k === c).map(([k, x]) => [k, x, false]); return todas.filter(([, x]) => x.membro).map(([k, x]) => [k, x, !(k === c && k.eh(x.i - 2, 'this'))]); }
}
/** Junta dois resultados. Teto por lista: expressão que se refaz num laço dobrava os valores a cada volta até acabar a memória. */
function somar(r, x) { for (const [k, teto] of [['exatos', 3000], ['moldes', 300], ['params', 300]]) { if (r[k].length + x[k].length > teto) r.solto = true; for (let i = 0; i < x[k].length && r[k].length < teto; i++) r[k].push(x[k][i]); } r.solto ||= x.solto; return r; }
/** Expressões que a função devolve. */
export function retornos(c, f) { if (!f.bloco) { let [a, b] = f.corpo; return [[a, b]]; } const l = []; for (let i = f.corpo[0]; i < f.corpo[1]; i++) if (c.eh(i, 'return') && c.funcaoEm(i) === f) { const fim = c.fimDe(i + 1); if (fim > i + 1) l.push([i + 1, fim]); } return l; }
/** Nome do campo que começa em x num objeto literal, ou null (chave calculada). */
export function nomeDoCampo(c, x) { while (c.p[x]?.t === 'id' && ['get', 'set', 'async', 'static'].includes(c.p[x].v) && ['id', 'str'].includes(c.p[x + 1]?.t)) x++; const k = c.p[x]; return k && (k.t === 'id' || k.t === 'str' || k.t === 'num') ? k.v : null; }
function faixaDoCampo(c, x, y) { return c.eh(x + 1, ':') ? [x + 2, y] : y === x + 1 && c.p[x].t === 'id' ? [x, y] : null; }
/** Faixa do valor de um campo do objeto literal aberto em i, ou null. */
export function campo(c, i, chave) { if (!c.eh(i, '{')) return null; for (const [x, y] of c.partes(i)) if (nomeDoCampo(c, x) === String(chave)) { const v = faixaDoCampo(c, x, y); if (v) return v; } return null; }

/** JSON com a linha de cada campo. Devolve { valor, folhas: [{ caminho: [...], v, l }], campos: [{ caminho, chave, l }], erro }. */
export function lerJson(texto) {
  let i = texto.charCodeAt(0) === 0xfeff ? 1 : 0, l = 1; const folhas = [], campos = []; const erro = (m) => { throw new Error(`linha ${l}: ${m}`); };
  const pula = () => { while (i < texto.length && /\s/.test(texto[i])) { if (texto[i] === '\n') l++; i++; } };
  const textoJ = () => { const a = i++; while (i < texto.length && texto[i] !== '"') { if (texto[i] === '\n') erro('texto sem fechar aspas'); i += texto[i] === '\\' ? 2 : 1; } i++; try { return JSON.parse(texto.slice(a, i)); } catch (e) { return erro(e.message); } };
  const valor = (cam) => {
    pula(); const c = texto[i];
    if (c === '{') { i++; const o = {}; pula(); if (texto[i] === '}') { i++; return o; } for (;;) { pula(); if (texto[i] !== '"') erro('esperava um nome de campo entre aspas'); const la = l, k = textoJ(); if (Object.hasOwn(o, k)) erro(`campo repetido: ${k}`); campos.push({ caminho: cam, chave: k, l: la }); pula(); if (texto[i++] !== ':') erro('esperava dois-pontos'); o[k] = valor([...cam, k]); pula(); if (texto[i] === ',') { i++; continue; } if (texto[i] === '}') { i++; return o; } erro('esperava vírgula ou }'); } }
    if (c === '[') { i++; const o = []; pula(); if (texto[i] === ']') { i++; return o; } for (;;) { o.push(valor([...cam, o.length])); pula(); if (texto[i] === ',') { i++; continue; } if (texto[i] === ']') { i++; return o; } erro('esperava vírgula ou ]'); } }
    const la = l; let v; if (c === '"') v = textoJ(); else { const m = /^(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null)/.exec(texto.slice(i, i + 40)); if (!m) erro(`não entendi "${texto.slice(i, i + 12)}"`); i += m[0].length; v = JSON.parse(m[0]); } folhas.push({ caminho: cam, v, l: la }); return v;
  };
  try { const v = valor([]); pula(); if (i < texto.length) erro('sobrou texto depois do fim'); return { valor: v, folhas, campos }; } catch (e) { return { valor: {}, folhas, campos, erro: e.message }; }
}
export const normal = (c) => path.posix.normalize(c.replaceAll('\\', '/'));
