// Abre o jogo numa janela própria do Chrome ou do Edge; sem nenhum dos dois, no navegador padrão.
import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process';
export function acharNavegador(env = process.env, existe = fs.existsSync) {
  const { 'ProgramFiles(x86)': x86, ProgramFiles: pf, LOCALAPPDATA: local } = env; const c = 'Google/Chrome/Application/chrome.exe', e = 'Microsoft/Edge/Application/msedge.exe';
  return [pf && path.join(pf, c), x86 && path.join(x86, c), local && path.join(local, c), x86 && path.join(x86, e), pf && path.join(pf, e), '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].filter(Boolean).find((x) => existe(x)) || null;
}
/** Devolve o comando usado. JOGO_JANELA=nao só diz qual seria (testes). */
export function abrirJanela(url, { env = process.env, aoFalhar = () => {} } = {}) {
  const navegador = acharNavegador(env); const [programa, args] = navegador ? [navegador, [`--app=${url}`, '--start-maximized']] : process.platform === 'win32' ? ['explorer.exe', [url]] : ['xdg-open', [url]];
  if (env.JOGO_JANELA !== 'nao') spawn(programa, args, { detached: true, stdio: 'ignore' }).on('error', aoFalhar).unref(); return [programa, ...args].join(' ');
}
