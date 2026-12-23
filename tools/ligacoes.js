// O fiscal das ligações: prova que as peças do jogo estão ligadas umas nas outras, lendo o código e montando a simulação sem janela.
//   node tools/ligacoes.js                         tudo, em português, com arquivo e linha
//   node tools/ligacoes.js --tipo comando_sem_registro,texto_ausente     só estes tipos (node tools/ligacoes.js --tipos lista todos)
//   node tools/ligacoes.js --arquivo jogo/sim/     só achados destes caminhos
//   node tools/ligacoes.js --todos                 não corta a lista de cada tipo em 40
//   node tools/ligacoes.js --json                  a mesma coisa para outro programa ler
//   node tools/ligacoes.js --sem-vivo              só lê o código, não monta a simulação
//   node tools/ligacoes.js --raiz <pasta>          confere outra cópia do projeto
// Código de saída: 0 sem problema, 1 com problema, 2 se o próprio fiscal não conseguiu trabalhar.
// Exceção: uma linha em docs/exigencias/excecoes_ligacoes.txt, "tipo | id | motivo". Sem motivo não vale, e vira problema.
import fs from 'node:fs'; import path from 'node:path'; import { execFile } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { abrir, RAIZ_PADRAO } from './ligacoes/projeto.js'; import * as codigo from './ligacoes/codigo.js'; import * as textos from './ligacoes/textos.js'; import * as dados from './ligacoes/dados.js';
const AQUI = path.dirname(fileURLToPath(import.meta.url));

export const TIPOS = {
  arquivo_ilegivel: 'Arquivo que não dá para ler', simulacao: 'A simulação sem janela dá erro', import_quebrado: 'Importa o que não existe', arquivo_solto: 'Arquivo que nenhuma página carrega',
  comando_sem_registro: 'Comando usado ou combinado que ninguém registrou', comando_sem_alcance: 'Comando que nenhuma tela, tecla ou interação alcança',
  evento_sem_emissor: 'Evento que ninguém emite', evento_sem_ouvinte: 'Evento que ninguém ouve', leitura_ausente: 'Leitura combinada entre sistemas que não existe',
  texto_ausente: 'Chave de texto sem texto', texto_sem_uso: 'Texto que ninguém usa', conteudo_proibido: 'Marca, jogo, facção, partido ou termo proibido', provisorio: 'Obra por terminar',
  funcao_vazia: 'Função vazia, sistema oco ou fachada', fora_do_lugar: 'Simulação usando sorteio, relógio, página ou three.js',
  dado_ausente: 'Conteúdo pedido que não está nos dados', dado_sem_leitor: 'Traço, profissão, habilidade, doença ou opção que nenhum sistema lê',
  sem_modelo: 'Móvel, veículo ou animal sem modelo', item_sem_origem: 'Item que nunca aparece no jogo', item_sem_uso: 'Item que não serve para nada',
  receita_impossivel: 'Receita que ninguém consegue fazer', construcao_impossivel: 'Construção que ninguém consegue erguer',
  som_sem_sintese: 'Som emitido que não toca', predio_sem_mapa: 'Tipo de prédio que o mapa não usa', excecao_invalida: 'Exceção escrita errado',
};

/** Exceções: "tipo | id | motivo". No id, * vale por qualquer pedaço, mas sozinho não: exceção é para um caso, não para calar uma conferência. */
export function lerExcecoes(texto, arquivo = 'docs/exigencias/excecoes_ligacoes.txt') {
  const lista = [], erros = []; texto.split(/\r?\n/).forEach((s, i) => {
    if (!s.trim() || s.trim().startsWith('#')) return; const [tipo, id, ...m] = s.split('|').map((x) => x.trim()); const motivo = m.join(' | '); const erro = (t) => erros.push({ tipo: 'excecao_invalida', id: `linha ${i + 1}`, arquivo, linha: i + 1, texto: t });
    if (!TIPOS[tipo] || tipo === 'excecao_invalida') return erro(`tipo desconhecido: "${tipo}". Use: tipo | id | motivo`); if (!id || id.replaceAll('*', '').length < 3) return erro('falta o id do achado, ou ele libera tudo de uma vez'); if (motivo.length < 20 || motivo.split(/\s+/).length < 4) return erro(`exceção sem motivo que explique (${tipo} | ${id}): escreva uma frase dizendo por que não é defeito`);
    lista.push({ tipo, id, motivo, linha: i + 1, re: new RegExp(`^${id.split('*').map((x) => x.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`), usos: 0 });
  }); return { lista, erros };
}
/** O jogo cresceu: montar e jogar uma hora leva perto de um minuto com a máquina ocupada. O filho para sozinho em FISCAL_VIVO_MS (padrão 150 s); o pai espera um pouco mais. */
function montarVivo(raiz, tempo = (Number(process.env.FISCAL_VIVO_MS) || 150000) + 12000) {
  return new Promise((ok) => execFile(process.execPath, [path.join(AQUI, 'ligacoes/vivo.js'), raiz], { timeout: tempo, maxBuffer: 1 << 28, windowsHide: true }, (erro, saida) => {
    try { ok(JSON.parse(saida.trim().split('\n').at(-1))); } catch { ok({ ligou: false, erros: [{ arquivo: '', linha: 0, fatal: true, texto: erro?.killed ? `não terminou em ${tempo / 1000} s` : `o processo parou antes de responder: ${String(erro?.message || 'sem saída').split('\n').slice(0, 2).join(' ')}` }], comandos: [], ouvintes: [], emitidos: {}, sistemas: {}, interacoes: [], faltando: [], modelos: {}, modelosRuins: [] }); }
  }));
}
/** Confere tudo. Devolve { ok, achados: [{ tipo, id, arquivo, linha, texto }], permitidos: [{ ..., motivo }], sobrando: [exceções que não casaram], numeros }. */
export async function analisar({ raiz = RAIZ_PADRAO, semVivo = false } = {}) {
  const t0 = Date.now(); let vivo = semVivo ? null : await montarVivo(raiz); if (vivo && !vivo.ligou && /Cannot find module|does not provide an export|Unexpected|SyntaxError|missing/i.test(vivo.erros[0]?.texto || '')) { await new Promise((r) => setTimeout(r, 1500)); vivo = await montarVivo(raiz); }   // alguém pode estar gravando o arquivo agora
  const P = abrir(raiz); const achados = [], vistos = new Set(); const achar = (tipo, id, arquivo, linha, texto) => { const c = `${tipo}|${id}|${arquivo}|${linha}`; if (vistos.has(c)) return; vistos.add(c); achados.push({ tipo, id: String(id), arquivo, linha: linha || 0, texto }); };
  for (const p of P.problemas) achar(p.tipo, p.id, p.arquivo, p.linha, p.texto); const ctx = { P, vivo, achar }; const numeros = {};
  for (const [nome, fn] of Object.entries({ simulacao: codigo.viva, imports: codigo.imports, soltos: codigo.soltos, comandos: codigo.comandos, eventos: codigo.eventos, leituras: codigo.leituras, textos: textos.textos, conteudo: textos.conteudo, funcoes: codigo.vazias, limites: codigo.limites, ...dados.CONFERENCIAS })) numeros[nome] = fn(ctx) || {};
  const arq = path.join(raiz, 'docs/exigencias/excecoes_ligacoes.txt'); const { lista, erros } = lerExcecoes(fs.existsSync(arq) ? fs.readFileSync(arq, 'utf8') : ''); achados.push(...erros);
  const ficam = [], permitidos = []; for (const a of achados) { const e = lista.find((x) => x.tipo === a.tipo && x.re.test(a.id)); if (e) { e.usos++; permitidos.push({ ...a, motivo: e.motivo }); } else ficam.push(a); }
  const ordem = Object.keys(TIPOS); ficam.sort((a, b) => ordem.indexOf(a.tipo) - ordem.indexOf(b.tipo) || a.arquivo.localeCompare(b.arquivo) || a.linha - b.linha);
  return { ok: !ficam.length, achados: ficam, permitidos, sobrando: lista.filter((e) => !e.usos).map(({ tipo, id, linha }) => ({ tipo, id, linha })), numeros, ms: Date.now() - t0 };
}
export const onde = (a) => (a.linha ? `${a.arquivo}:${a.linha}` : a.arquivo);
const porArquivo = (g, n = 8) => { const m = new Map(); for (const a of g) m.set(a.arquivo, (m.get(a.arquivo) || 0) + 1); const l = [...m].sort((a, b) => b[1] - a[1]); return l.slice(0, n).map(([a, q]) => `${a} ${q}`).join(', ') + (l.length > n ? ` e outros ${l.length - n} arquivos` : ''); };
/** Texto para gente ler. */
export function relatar(r, { limite = 40 } = {}) {
  const l = []; for (const tipo of Object.keys(TIPOS)) { const g = r.achados.filter((a) => a.tipo === tipo); if (!g.length) continue; l.push('', `${TIPOS[tipo]} (${tipo}): ${g.length}`); for (const a of g.slice(0, limite)) l.push(`  ${onde(a)}  ${a.texto}  [${a.id}]`); if (g.length > limite) l.push(`  … e mais ${g.length - limite} (use --todos): ${porArquivo(g.slice(limite))}`); }
  l.push('', r.achados.length ? `${r.achados.length} problema(s) de ligação.` : 'Tudo ligado: nenhum problema.'); if (r.permitidos.length) l.push(`${r.permitidos.length} caso(s) permitido(s) por exceção justificada.`); for (const e of r.sobrando) l.push(`Aviso: a exceção da linha ${e.linha} (${e.tipo} | ${e.id}) não casa com nada; pode sair.`); l.push(`Conferido em ${(r.ms / 1000).toFixed(1)} s.`); return l.join('\n').trimStart();
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2); const tem = (n) => a.includes(n), op = (n) => { const i = a.indexOf(n); return i < 0 ? null : a[i + 1]; };
  if (tem('--tipos')) { for (const [t, n] of Object.entries(TIPOS)) console.log(`${t.padEnd(24)}${n}`); process.exit(0); }
  try {
    const so = op('--tipo')?.split(','); for (const t of so || []) if (!TIPOS[t]) { console.error(`Tipo desconhecido: ${t}. Veja a lista com --tipos.`); process.exit(2); }
    const r = await analisar({ raiz: path.resolve(op('--raiz') || RAIZ_PADRAO), semVivo: tem('--sem-vivo') }); const caminho = op('--arquivo'); r.achados = r.achados.filter((x) => (!so || so.includes(x.tipo)) && (!caminho || x.arquivo.startsWith(caminho))); r.ok = !r.achados.length;
    const saida = tem('--json') ? JSON.stringify({ ok: r.ok, total: r.achados.length, porTipo: Object.fromEntries(Object.keys(TIPOS).map((t) => [t, r.achados.filter((x) => x.tipo === t).length]).filter(([, n]) => n)), ...r }, null, 1) : relatar(r, { limite: tem('--todos') ? Infinity : 40 }); process.stdout.write(`${saida}\n`); process.exitCode = r.ok ? 0 : 1;
  } catch (e) { console.error(`O fiscal não conseguiu trabalhar: ${e.stack}`); process.exitCode = 2; }
}
