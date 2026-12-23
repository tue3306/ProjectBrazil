// Só para montar a primeira versão de data/moveis.json a partir da tabela curta. Depois disso, edite o JSON.
import fs from 'node:fs';
const saida = {}, nomes = {};
for (const l of fs.readFileSync(new URL('./_base_moveis.txt', import.meta.url), 'utf8').split('\n')) {
  if (!l || l[0] === '#') continue; const [id, nome, tam, alto, f, vida, material, rec, marcas] = l.split('|');
  const m = { nome: `movel.${id}`, tam: tam.split(',').map(Number), alto: +alto, vida: +vida, material }; if (f.includes('s')) m.solido = true; if (f.includes('q')) m.quebra = true; if (f.includes('v')) m.vaza = true; if (f.includes('a')) m.pula = true;
  if (rec) { const [vol, loot] = rec.split(':'); m.recipiente = { vol: +vol, loot }; }
  if (marcas) { m.marcas = []; for (const t of marcas.split(',')) { const [n, v] = t.split(':'); m.marcas.push(n); if (v !== undefined) m[{ dormir: 'conforto', eletrico: 'watts', cozinhar: 'calor', coletor: 'coleta_l', reservatorio: 'reserva_l', seca: 'seca' }[n]] = Number.isNaN(+v) ? v : +v; } }
  saida[id] = m; nomes[`movel.${id}`] = nome;
}
const destino = new URL('../../jogo/data/moveis.json', import.meta.url); if (fs.existsSync(destino)) { console.error('data/moveis.json já existe e cresceu à mão. Esta lista só serve para criar a primeira base: nada foi mudado.'); process.exit(1); }
fs.writeFileSync(destino, `{\n${Object.entries(saida).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n')}\n}\n`);
const arq = new URL('../../jogo/locale/pt_BR/moveis.json', import.meta.url); const t = fs.existsSync(arq) ? JSON.parse(fs.readFileSync(arq, 'utf8')) : {}; Object.assign(t, nomes); fs.writeFileSync(arq, JSON.stringify(t, null, 1) + '\n');
console.log(Object.keys(saida).length, 'móveis');
