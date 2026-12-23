// Ligações: comando que a tela manda e ninguém registrou (botão morto), comando registrado que nada oferece, som sem cadastro.
const junta = (codigo, re) => { const m = new Map(); for (const { arquivo, texto } of codigo) for (const x of texto.matchAll(re)) { if (!m.has(x[1])) m.set(x[1], arquivo); } return m; };
export function conferirLigacoes({ dados, codigo }) {
  const erros = [], avisos = [], doJogo = codigo.filter((c) => c.arquivo !== 'ui/depuracao.js'); const registrados = junta(codigo, /\b(?:registrar|reg|cmd|c|comando)\(\s*(?:\w+,\s*)?'([A-Z][A-Za-z]+)'\s*,/g); for (const [k, a] of junta(codigo, /^\s*([A-Z][A-Za-z]+)\s*(?:\([^)]*\)\s*\{|:\s*\{\s*validar)/gm)) if (!registrados.has(k)) registrados.set(k, a);
  const pedidos = junta(codigo, /(?:comando:\s*|(?:executar|mandar|motivo|comandos\.lista\.get)\(\s*)'([A-Z][A-Za-z]+)'/g); for (const [nome, arq] of pedidos) if (!registrados.has(nome)) erros.push(`codigo ${arq}: usa o comando "${nome}", que ninguém registrou`);
  const todo = doJogo.map((c) => c.texto).join('\n'); for (const [nome, arq] of registrados) { if (nome.startsWith('Depurar') || !/registrar|reg\(|comando\(/.test(doJogo.find((c) => c.arquivo === arq)?.texto || '')) continue; if ((todo.match(new RegExp(`'${nome}'`, 'g')) || []).length < 2 && !JSON.stringify(dados).includes(`"${nome}"`)) avisos.push(`codigo ${arq}: o comando "${nome}" existe e nada no jogo oferece`); }
  for (const [nome, arq] of junta(doJogo, /(?<![\w])(?:sim|this\.sim)\.som\([^;\n]*?'([a-z_]+)'/g)) if (!Object.hasOwn(dados.sons, nome)) avisos.push(`codigo ${arq}: o som "${nome}" não está em sons.json`);
  return { erros, avisos };
}
