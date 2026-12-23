// Fotografa uma página do jogo no Chrome sem janela, com a placa de vídeo. Uso:
//   node tools/foto.js <url> <saida.png> [largura] [altura] [--espera "expressão JS"] [--antes "JS para rodar"] [--ms 1500]
// Também pode ser importado: import { abrir } from '../tools/foto.js' → { navegador, pagina, erros }
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const base = path.join(process.env.LOCALAPPDATA || '', 'npm-cache', '_npx'); const pasta = fs.existsSync(base) && fs.readdirSync(base).map((d) => path.join(base, d, 'node_modules', 'playwright-core')).find((d) => fs.existsSync(d));
export async function abrir(url, { largura = 1600, altura = 900 } = {}) {
  if (!pasta) throw new Error('playwright-core não encontrado no cache do npx'); const { chromium } = createRequire(import.meta.url)(pasta); const navegador = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
  // O servidor proíbe eval na página, e o waitForFunction com texto precisa dele. FOTO_CSP=sim fotografa com a proibição valendo.
  const pagina = await navegador.newPage({ viewport: { width: largura, height: altura }, bypassCSP: process.env.FOTO_CSP !== 'sim' }); const erros = []; pagina.on('console', (m) => { if (m.type() === 'error') erros.push(m.text()); }); pagina.on('pageerror', (e) => erros.push(`${e.message}\n${e.stack?.split('\n').slice(0, 4).join('\n')}`)); await pagina.goto(url); return { navegador, pagina, erros };
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2); const op = (n) => { const i = a.indexOf(n); if (i < 0) return null; const v = a[i + 1]; a.splice(i, 2); return v; }; const espera = op('--espera'), antes = op('--antes'), ms = Number(op('--ms') || 800); const [url, saida, l, h] = a;
  const { navegador, pagina, erros } = await abrir(url, { largura: +l || 1600, altura: +h || 900 }); try { if (espera) await pagina.waitForFunction(espera, null, { timeout: Number(process.env.FOTO_ESPERA) || 25000 }); if (antes) console.log(JSON.stringify(await pagina.evaluate(antes))); await pagina.waitForTimeout(ms); await pagina.screenshot({ path: saida }); console.log('foto em', saida); } catch (e) { console.log('FALHOU', e.message.split('\n')[0]); } for (const e of erros.slice(0, 15)) console.log('ERRO NA PÁGINA:', e); await navegador.close();
}
