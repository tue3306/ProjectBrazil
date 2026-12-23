// Abre a página de prova no Chrome sem janela. Usa o servidor da porta 4910; se não houver, sobe um e encerra no fim.
import { spawn } from 'node:child_process'; import net from 'node:net'; import { fileURLToPath } from 'node:url'; import { abrir } from '../../tools/foto.js';
const PORTA = 4910, raiz = fileURLToPath(new URL('../../', import.meta.url)), ouve = () => new Promise((sim) => { const s = net.connect(PORTA, '127.0.0.1'); s.once('connect', () => { s.destroy(); sim(true); }); s.once('error', () => sim(false)); });
export async function servidor() { if (await ouve()) return () => {}; const p = spawn(process.execPath, ['servidor.js'], { cwd: raiz, env: { ...process.env, JOGO_PORTA: String(PORTA) }, stdio: 'ignore', windowsHide: true }); for (let i = 0; i < 60 && !(await ouve()); i++) await new Promise((r) => setTimeout(r, 150)); return () => p.kill(); }
/** Roda fn dentro da página de prova (window.prova pronto) e devolve o resultado */
export async function naProva(fn, arg) {
  const larga = await servidor(); let nav; try { const { navegador, pagina, erros } = await abrir(`http://127.0.0.1:${PORTA}/audio/prova.html`, { largura: 900, altura: 600 }); nav = navegador; await pagina.waitForFunction('window.prova', null, { timeout: 25000 }); await pagina.evaluate(() => document.querySelector('#lista').replaceChildren()); const r = await pagina.evaluate(fn, arg); if (erros.length) throw new Error(erros.join('\n')); return r; } finally { await nav?.close(); larga(); }
}
