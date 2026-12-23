// Varredura completa, em pedaços: node tests/predios/varredura.js <de> <ate> [tipos separados por vírgula] [segundos]
// Cada caso: todo cômodo alcançado a pé da rua, com luz, nada fora do lote, nada em cima de móvel sólido, escada e porta livres.
import { TIPOS, varrer } from './ajuda_regras.js';
const [de = 1, ate = 50, quais = '', limite = 50] = process.argv.slice(2); const t0 = Date.now(); let casos = 0; const erros = []; const lista = quais ? quais.split(',') : TIPOS;
fora: for (const tipo of lista) for (let s = +de; s <= +ate; s++) { if (Date.now() - t0 > limite * 1000) { console.log(`PAROU ${tipo} ${s}`); break fora; } const r = varrer(tipo, { de: s, ate: s }); casos += r.casos; erros.push(...r.erros); if (s === +ate) console.log(`FEITO ${tipo} ${de} ${ate}`); }
console.log(`CASOS ${casos} RUINS ${erros.length}`); for (const e of erros.slice(0, 20)) console.log('RUIM', e); process.exitCode = erros.length ? 1 : 0;
