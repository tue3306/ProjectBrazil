// Entrega os arquivos da pasta jogo/. Só tipos conhecidos, só de dentro da pasta, com etag (o navegador só baixa de novo o que mudou) e compressão guardada na memória.
import fs from 'node:fs/promises'; import path from 'node:path'; import zlib from 'node:zlib'; import { promisify } from 'node:util';
export const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.bin': 'application/octet-stream', '.glb': 'model/gltf-binary' };
const APERTA = new Set(['.html', '.js', '.css', '.json', '.svg', '.bin', '.glb']); const MINIMO = 1024, MAXIMO_NA_MEMORIA = 96 * 1024 * 1024;
const br = promisify(zlib.brotliCompress), gz = promisify(zlib.gzip); const APERTOS = { br: (d) => br(d, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: d.length } }), gzip: (d) => gz(d, { level: 6 }) };
const PEDACO = /^[A-Za-z0-9_][A-Za-z0-9_.-]*$/;

/** Qual aperto o navegador aceita, na nossa ordem de gosto. */
export function escolherAperto(aceita = '') { const q = {}; for (const p of String(aceita).toLowerCase().split(',')) { const [nome, ...r] = p.trim().split(';'); const peso = r.map((x) => /^\s*q=([\d.]+)/.exec(x)?.[1]).find(Boolean); q[nome] = peso === undefined ? 1 : Number(peso); } return ['br', 'gzip'].find((n) => (q[n] ?? q['*'] ?? 0) > 0) || null; }

export class Paginas {
  constructor(raiz) { this.raiz = path.resolve(raiz); this.apertados = new Map(); this.naMemoria = 0; this.verdadeiros = new Map(); }
  /** Caminho do pedido (já sem ?...) → { arq, ext, st } ou null. Ponto, dois-pontos, barra invertida e nome escondido não passam. */
  async achar(pedido) {
    let c; try { c = decodeURIComponent(pedido); } catch { return null; } if (c === '/') c = '/index.html'; if (c[0] !== '/') return null; const partes = c.slice(1).split('/'); if (!partes.length || partes.some((p) => !PEDACO.test(p) || p.endsWith('.') || p.includes('..'))) return null;
    const ext = path.extname(partes.at(-1)); if (!Object.hasOwn(TIPOS, ext)) return null; const arq = path.join(this.raiz, ...partes); if (!arq.startsWith(this.raiz + path.sep)) return null;
    const st = await fs.stat(arq).catch(() => null); if (!st?.isFile()) return null;
    // O Windows acha "App.js" quando pedem "app.js"; o Linux não. Exige a grafia certa e que nenhum atalho leve para fora.
    let real = this.verdadeiros.get(arq); if (real === undefined) { this.base ??= await fs.realpath(this.raiz); real = path.join(this.base, ...partes) === (await fs.realpath(arq).catch(() => '')); this.verdadeiros.set(arq, real); } return real ? { arq, ext, st } : null;
  }
  async responder(req, res) {
    const a = await this.achar(req.url.split('?')[0]); if (!a) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }).end(req.method === 'HEAD' ? undefined : 'Não achei.'); return; }
    const aperto = APERTA.has(a.ext) && a.st.size >= MINIMO ? escolherAperto(req.headers['accept-encoding']) : null; const marca = `${a.st.size.toString(36)}-${Math.round(a.st.mtimeMs * 1000).toString(36)}`, etag = `"${marca}${aperto ? `-${aperto}` : ''}"`;
    const cab = { ETag: etag, 'Cache-Control': 'no-cache', ...(APERTA.has(a.ext) ? { Vary: 'Accept-Encoding' } : {}) };
    if ((req.headers['if-none-match'] || '').split(',').some((e) => e.trim().replace(/^W\//, '') === etag)) { res.writeHead(304, cab).end(); return; }
    let dados = aperto ? await this.#apertado(a.arq, marca, aperto) : await fs.readFile(a.arq); res.writeHead(200, { ...cab, 'Content-Type': TIPOS[a.ext], 'Content-Length': dados.length, ...(aperto ? { 'Content-Encoding': aperto } : {}) }).end(req.method === 'HEAD' ? undefined : dados);
  }
  async #apertado(arq, marca, aperto) {
    const chave = `${arq}|${aperto}`, g = this.apertados.get(chave); if (g?.marca === marca) return g.dados; const fazendo = fs.readFile(arq).then(APERTOS[aperto]); this.apertados.set(chave, { marca, dados: fazendo, tam: 0 });
    try { const dados = await fazendo; this.naMemoria += dados.length - (g?.tam || 0); this.apertados.set(chave, { marca, dados, tam: dados.length }); if (this.naMemoria > MAXIMO_NA_MEMORIA) { this.apertados.clear(); this.naMemoria = 0; } return dados; } catch (e) { this.apertados.delete(chave); throw e; }
  }
}
