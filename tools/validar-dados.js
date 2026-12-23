// Confere tudo que é dado: campos e ids de data/, textos, receitas e ligações.
//   node tools/validar-dados.js            tudo (código 0 só sem problema)
//   node tools/validar-dados.js itens      só o que fala de um arquivo
//   node tools/validar-dados.js --avisos   mostra também o que não impede o jogo (texto sobrando, comando sem oferta)
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { carregarDados, validar } from '../jogo/core/dados.js'; import { ARQUIVOS } from '../jogo/core/arquivos.js'; import { dadosCrus } from '../jogo/world/mapas.js'; import { AREAS } from '../jogo/core/texto.js';
import { chavesRepetidas, lerCodigo } from './validar/arquivos.js'; import { conferirTextos } from './validar/textos.js'; import { conferirReceitas } from './validar/receitas.js'; import { conferirLigacoes } from './validar/ligacoes.js';
const JOGO = fileURLToPath(new URL('../jogo/', import.meta.url));
/** Confere uma pasta jogo/ inteira. Devolve { erros, avisos, dados }. dados: para testar com um cadastro estragado em memória. */
export async function conferirTudo({ raiz = JOGO, dados = null } = {}) {
  const erros = [], avisos = []; const ler = (c) => fs.promises.readFile(path.join(raiz, c), 'utf8'); const repetidas = (arq, texto) => { for (const r of chavesRepetidas(texto)) erros.push(`${arq} › ${r.caminho}: escrito duas vezes no mesmo arquivo (linha ${r.linha})`); };
  let tudo = dados; if (!tudo) { for (const n of ARQUIVOS) try { repetidas(`${n}.json`, await ler(`data/${n}.json`)); } catch (e) { erros.push(`data/${n}.json: ${e.message}`); } try { tudo = await carregarDados(ler, { conferir: false }); } catch (e) { erros.push(e.message); return { erros, avisos, dados: null }; } }
  erros.push(...validar(dadosCrus(tudo)));
  const donos = {}, textos = {}, outros = {}; for (const a of AREAS) { let d, s; try { s = await ler(`locale/pt_BR/${a}.json`); d = JSON.parse(s); } catch (e) { erros.push(`locale/pt_BR/${a}.json: ${e.message}`); continue; } repetidas(`locale/pt_BR/${a}.json`, s); for (const k of Object.keys(d)) { if (donos[k]) erros.push(`locale/pt_BR/${a}.json › ${k}: chave repetida (já existe em ${donos[k]}.json)`); donos[k] = a; textos[k] = d[k]; } }
  for (const i of fs.readdirSync(path.join(raiz, 'locale'))) { if (i === 'pt_BR') continue; outros[i] = {}; for (const a of AREAS) try { Object.assign(outros[i], JSON.parse(await ler(`locale/${i}/${a}.json`))); } catch (e) { erros.push(`locale/${i}/${a}.json: ${e.message}`); } }
  const codigo = lerCodigo(raiz); for (const f of [conferirTextos, conferirReceitas, conferirLigacoes]) { const r = f({ dados: tudo, textos, outros, codigo }); erros.push(...r.erros); avisos.push(...r.avisos); }
  return { erros: [...new Set(erros)], avisos: [...new Set(avisos)], dados: tudo };
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2), mostrar = a.includes('--avisos'), so = a.find((x) => !x.startsWith('--')); const r = await conferirTudo(); const fala = (e) => !so || e.startsWith(`${so}.json`) || e.includes(`/${so}.json`) || e.startsWith(`codigo ${so}`) || e.includes(`${so}/`); const l = r.erros.filter(fala), v = r.avisos.filter(fala);
  for (const e of l.slice(0, a.includes('--tudo') ? Infinity : 80)) console.log('-', e); if (l.length > 80 && !a.includes('--tudo')) console.log(`  e mais ${l.length - 80} (use --tudo)`); if (mostrar) for (const e of v) console.log('  aviso:', e); console.log(l.length ? `${l.length} problema(s)` : 'Dados e textos em ordem.'); if (v.length && !mostrar) console.log(`${v.length} aviso(s) que não impedem o jogo (use --avisos)`); process.exitCode = l.length ? 1 : 0;
}
