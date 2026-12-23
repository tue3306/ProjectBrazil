// Gravar sem estragar: escreve num arquivo temporário, força para o disco, relê, confere e só então troca o nome.
import fs from 'node:fs/promises'; import { createHash } from 'node:crypto'; import path from 'node:path';

export const resumir = (texto) => createHash('sha256').update(texto).digest('hex').slice(0, 24);
const dormir = (ms) => new Promise((ok) => setTimeout(ok, ms));
/** O Windows segura arquivo por instantes (antivírus, indexador). Insiste um pouco antes de desistir. */
export async function insistir(fazer, vezes = 9) {
  for (let i = 1; ; i++) try { return await fazer(); } catch (e) { if (i >= vezes || !['EPERM', 'EBUSY', 'EACCES', 'EMFILE', 'ENFILE'].includes(e.code)) throw e; await dormir(6 * 2 ** i); }
}
let contador = 0;
/** Grava texto em destino de uma vez só: ou fica o arquivo velho inteiro, ou o novo inteiro. */
export async function gravar(destino, texto, { conferir = true } = {}) {
  const tmp = `${destino}.${process.pid}-${++contador}.tmp`; const dados = Buffer.from(texto, 'utf8');
  try {
    const arq = await insistir(() => fs.open(tmp, 'wx')); try { await arq.writeFile(dados); await arq.sync(); } finally { await arq.close(); }
    if (conferir && !(await fs.readFile(tmp)).equals(dados)) throw Object.assign(new Error(`O disco não guardou direito ${path.basename(destino)}`), { code: 'EIO' });
    await insistir(() => fs.rename(tmp, destino));
  } catch (e) { await fs.rm(tmp, { force: true }).catch(() => {}); throw e; }
}
export const lerSeHouver = async (arq) => { try { return await insistir(() => fs.readFile(arq, 'utf8')); } catch (e) { if (e.code === 'ENOENT' || e.code === 'ENOTDIR') return null; throw e; } };
/** Roda fn para cada item, no máximo n ao mesmo tempo. */
export async function emLotes(lista, n, fn) { let i = 0; const erros = []; await Promise.all(Array.from({ length: Math.min(n, lista.length) }, async () => { while (i < lista.length && !erros.length) { const x = lista[i++]; try { await fn(x); } catch (e) { erros.push(e); } } })); if (erros.length) throw erros[0]; }

/** Tranca por arquivo, para dois servidores não gravarem o mesmo mundo juntos. Tranca de quem morreu (ou com mais de 30 s) não vale. */
export async function comTranca(arquivo, fn, { espera = 8000, validade = 30000 } = {}) {
  const limite = Date.now() + espera;
  for (;;) {
    try { const a = await fs.open(arquivo, 'wx'); await a.writeFile(String(process.pid)); await a.close(); break; } catch (e) {
      if (e.code === 'ENOENT') throw e; if (!['EEXIST', 'EPERM', 'EBUSY', 'EACCES'].includes(e.code)) throw e;
      const [dono, st] = await Promise.all([lerSeHouver(arquivo).catch(() => null), fs.stat(arquivo).catch(() => null)]); const pid = Number(dono);
      if (st && (Date.now() - st.mtimeMs > validade || (pid > 0 && pid !== process.pid && !vivo(pid)))) { await fs.rm(arquivo, { force: true }).catch(() => {}); continue; }
      if (Date.now() > limite) throw Object.assign(new Error('Este mundo está sendo gravado por outra janela do jogo. Tente de novo em alguns segundos.'), { codigo: 409 }); await dormir(25);
    }
  }
  try { return await fn(); } finally { await insistir(() => fs.rm(arquivo, { force: true })).catch(() => {}); }
}
function vivo(pid) { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } }
