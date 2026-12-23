// Um servidor de verdade para todas as provas do navegador, sempre em 127.0.0.1:4925, sobre uma CÓPIA do projeto.
// A cópia existe para que nenhuma prova escreva, apague ou suje os salvamentos e o registro de erros do dono.
// Ninguém precisa rodar este arquivo na mão: apoio.js o chama sozinho. Ele se encerra, com o servidor e a cópia, segundos depois da última prova sair.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';

export const PORTA = 4925, URL_BASE = `http://127.0.0.1:${PORTA}/`;
export const ORIGEM = path.resolve(process.env.PB_ORIGEM || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..'));
export const BASE = path.join(process.env.PB_RASCUNHO || os.tmpdir(), 'projectbrazil-provas');
const FICHA = path.join(BASE, 'servidor.json'), TRAVA = path.join(BASE, 'trava'), USO = path.join(BASE, 'uso');
const FORA = new Set(['docs', 'versao-anterior', 'salvos', 'registros', 'tests', '.git', 'node_modules', 'tools/origem']);
const espera = (ms) => new Promise((f) => setTimeout(f, ms));
const vive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
const lerFicha = () => { try { return JSON.parse(fs.readFileSync(FICHA, 'utf8')); } catch { return null; } };
const responde = async () => { try { const r = await fetch(`${URL_BASE}quem`, { signal: AbortSignal.timeout(1500) }); return (await r.text()).trim(); } catch { return null; } };
const emUso = () => { let n = 0; for (const f of fs.existsSync(USO) ? fs.readdirSync(USO) : []) { if (vive(Number(f))) n++; else fs.rmSync(path.join(USO, f), { force: true }); } return n; };

/** Arquivo do projeto mudado por último, para avisar quando a cópia ficou velha. */
export function maisNovo(pasta = path.join(ORIGEM, 'jogo')) { let t = 0; const ver = (p) => { for (const d of fs.readdirSync(p, { withFileTypes: true })) { const c = path.join(p, d.name); if (d.isDirectory()) ver(c); else try { t = Math.max(t, fs.statSync(c).mtimeMs); } catch { /* alguém está trocando o arquivo */ } } }; ver(pasta); return t; }

/** Garante o servidor no ar e segura uma vaga nele enquanto este processo viver. Devolve { url, copia, registro, aviso } */
export async function garantirServidor(limite = 25000) {
  fs.mkdirSync(USO, { recursive: true }); fs.writeFileSync(path.join(USO, String(process.pid)), ''); process.on('exit', soltarServidor);
  const fim = Date.now() + limite; let outro = null;
  while (Date.now() < fim) {
    const f = lerFicha();
    if (f && vive(f.pid)) {
      if (f.origem !== ORIGEM) outro = `outra bateria de provas está usando a porta ${PORTA} com o projeto de ${f.origem}`;
      else if ((await responde()) !== null) return { url: URL_BASE, copia: f.copia, registro: path.join(f.copia, 'registros', 'erros.log'), aviso: maisNovo() > f.maisNovo + 1 ? `a cópia em prova é das ${new Date(f.quando).toLocaleTimeString('pt-BR')}; o projeto já mudou depois disso` : null };
    } else if (!f && !fs.existsSync(TRAVA) && (await responde()) !== null) throw new Error(`a porta ${PORTA} está ocupada por um servidor que não é destas provas`);
    let dono = 0; try { dono = Number(fs.readFileSync(TRAVA, 'utf8')); } catch { /* ninguém */ }
    if (!dono || !vive(dono)) { if (dono) fs.rmSync(TRAVA, { force: true }); spawn(process.execPath, [fileURLToPath(import.meta.url), '--vigia'], { detached: true, stdio: 'ignore', windowsHide: true, env: process.env }).unref(); await espera(500); }
    await espera(150);
  }
  let log = ''; try { log = fs.readFileSync(path.join(BASE, 'servidor.log'), 'utf8').slice(-1500); } catch { /* sem log */ }
  throw new Error(outro || `"node servidor.js" não ficou no ar em ${Math.round(limite / 1000)} s na porta ${PORTA}. O que ele escreveu: ${log || '(nada)'}`);
}
export function soltarServidor() { fs.rmSync(path.join(USO, String(process.pid)), { force: true }); }

async function vigiar() {
  fs.mkdirSync(USO, { recursive: true }); try { fs.writeFileSync(TRAVA, String(process.pid), { flag: 'wx' }); } catch { return; }
  const copia = path.join(BASE, `copia-${process.pid}`); let filho = null, morreu = null;
  try {
    for (const d of fs.readdirSync(BASE)) if (/^copia-\d+$/.test(d) && !vive(Number(d.slice(6)))) fs.rmSync(path.join(BASE, d), { recursive: true, force: true });
    const novo = maisNovo(); fs.cpSync(ORIGEM, copia, { recursive: true, filter: (de) => !FORA.has(path.relative(ORIGEM, de).split(path.sep).join('/')) });
    const log = fs.openSync(path.join(BASE, 'servidor.log'), 'w'); filho = spawn(process.execPath, ['servidor.js'], { cwd: copia, env: { ...process.env, JOGO_PORTA: String(PORTA) }, stdio: ['ignore', log, log], windowsHide: true }); filho.on('exit', (c) => { morreu = c ?? 'sinal'; });
    const ficha = JSON.stringify({ pid: filho.pid, vigia: process.pid, copia, origem: ORIGEM, quando: Date.now(), maisNovo: novo }); const por = () => { fs.writeFileSync(`${FICHA}.tmp`, ficha); fs.renameSync(`${FICHA}.tmp`, FICHA); }; por();
    for (let vazio = 0; morreu === null;) { await espera(400); vazio = emUso() ? 0 : vazio + 1; if (vazio < 5) continue; fs.rmSync(FICHA, { force: true }); if (emUso()) { por(); vazio = 0; continue; } break; }
  } finally {
    fs.rmSync(FICHA, { force: true }); if (filho && morreu === null) { filho.kill(); for (let i = 0; i < 40 && morreu === null; i++) await espera(50); }
    if (process.env.PB_GUARDAR_COPIA !== '1') fs.rmSync(copia, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); fs.rmSync(TRAVA, { force: true });
  }
}
if (process.argv[2] === '--vigia') await vigiar();
