// Liga um servidor de verdade numa porta livre, com pastas próprias que somem no fim.
import fs from 'node:fs'; import http from 'node:http'; import net from 'node:net'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { criarServidor } from '../../servidor.js';
export const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const dormir = (ms) => new Promise((ok) => setTimeout(ok, ms));
export function pastaDeTeste(t, nome = 'pb') { const p = fs.mkdtempSync(path.join(os.tmpdir(), `${nome}-`)); t.after(() => fs.rmSync(p, { recursive: true, force: true, maxRetries: 5 })); return p; }
export async function ligar(t, opcoes = {}) {
  const pasta = pastaDeTeste(t); const s = criarServidor({ pastaSalvos: path.join(pasta, 'salvos'), pastaMods: path.join(pasta, 'mods'), pastaRegistros: path.join(pasta, 'registros'), ...opcoes });
  await new Promise((ok) => s.listen(0, '127.0.0.1', ok)); t.after(async () => { if (s.listening) await s.encerrar(); }); const porta = s.address().port; return { s, porta, pasta, salvos: path.join(pasta, 'salvos'), pedir: (metodo, caminho, corpo, extra) => pedir(porta, metodo, caminho, corpo, extra) };
}
/** Pedido cru pelo http do Node: deixa forjar Host e Origin, coisa que o fetch não deixa. */
export const pedir = (porta, metodo, caminho, corpo, { headers = {}, bruto = false } = {}) => new Promise((ok, nao) => {
  const dados = corpo === undefined ? null : Buffer.from(typeof corpo === 'string' ? corpo : JSON.stringify(corpo)); const h = { host: `127.0.0.1:${porta}`, ...(dados ? { 'content-type': 'application/json', 'content-length': dados.length } : {}), ...headers }; for (const k in h) if (h[k] === undefined) delete h[k];
  const r = http.request({ host: '127.0.0.1', port: porta, method: metodo, path: caminho, headers: h, agent: false }, (res) => { const p = []; res.on('data', (d) => p.push(d)).on('end', () => { const b = Buffer.concat(p); let d = b; if (!bruto) { d = b.toString('utf8'); if (/json/.test(res.headers['content-type'] || '')) try { d = JSON.parse(d); } catch { /* fica o texto */ } } ok({ codigo: res.statusCode, dados: d, cab: res.headers }); }).on('error', nao); });
  r.on('error', nao); if (dados) r.write(dados); r.end();
});
/** Escreve a primeira linha à mão: o http do Node arruma os caminhos tortos que interessam aqui. */
export const cru = (porta, alvo, metodo = 'GET') => new Promise((ok) => { let r = ''; const c = net.connect(porta, '127.0.0.1', () => c.write(`${metodo} ${alvo} HTTP/1.1\r\nHost: 127.0.0.1:${porta}\r\nConnection: close\r\n\r\n`)); c.on('data', (d) => { r += d; }).on('close', () => ok({ codigo: Number(r.split(' ')[1]), texto: r })).on('error', () => {}); });
export { salvoDeProva } from './salvo.js';
