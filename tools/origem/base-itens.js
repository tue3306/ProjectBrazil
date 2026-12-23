// Só para montar a primeira versão de data/itens.json a partir da tabela curta. Depois disso, edite o JSON.
import fs from 'node:fs';
const saida = {}, nomes = {}; const NUM = { kcal: 'kcal', validade: 'validade_dias', usos: 'usos', agua: 'agua_l', cafeina: 'cafeina', alcool: 'alcool', prazer: 'prazer', calma: 'calma', calor: 'calor', protege: 'protege', mascara: 'filtra', curativo: 'curativo', recipiente: 'recipiente_l', recipiente_liquido: 'liquido_l', luz: 'luz_m', pilhas: 'pilhas', queima: 'queima_min', lazer: 'lazer', coberta: 'coberta', seca_chuva: 'seca_chuva', combustivel_l: 'combustivel_l' }; const TXT = { arma: 'golpe', veste: 'veste', municao: 'municao', fogo: 'calibre', semente: 'semente', ensina: 'ensina' };
for (const l of fs.readFileSync(new URL('./_base_itens.txt', import.meta.url), 'utf8').split('\n')) {
  if (!l || l[0] === '#') continue; const [id, nome, kg, vol, marcas] = l.split('|'); const m = { nome: `item.${id}`, peso_kg: +kg, volume_l: +vol, etiquetas: [] };
  for (const t of marcas.split(',')) { const [n, v] = t.split(':'); if (v === undefined) { m.etiquetas.push(n); continue; } m.etiquetas.push(n); if (NUM[n]) m[NUM[n]] = +v; else if (TXT[n]) m[TXT[n]] = v; else throw new Error(l); }
  m.etiquetas = m.etiquetas.filter((e) => !['kcal', 'validade', 'prazer', 'agua', 'usos', 'pilhas'].includes(e)); if (saida[id]) throw new Error('repetido ' + id); saida[id] = m; nomes[`item.${id}`] = nome;
}
const destino = new URL('../../jogo/data/itens.json', import.meta.url); if (fs.existsSync(destino)) { console.error('data/itens.json já existe e cresceu à mão. Esta lista só serve para criar a primeira base: nada foi mudado.'); process.exit(1); }
fs.writeFileSync(destino, `{\n${Object.entries(saida).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n')}\n}\n`);
const arq = new URL('../../jogo/locale/pt_BR/itens.json', import.meta.url); const t = JSON.parse(fs.readFileSync(arq, 'utf8')); Object.assign(t, nomes); fs.writeFileSync(arq, JSON.stringify(t, null, 1) + '\n');
console.log(Object.keys(saida).length, 'itens');
