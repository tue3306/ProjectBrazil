// Serve o jogo só para este computador (127.0.0.1) e guarda os mundos em salvos/.
//   node servidor.js           fica no ar até Ctrl+C
//   node servidor.js --abrir   abre a janela do jogo e se encerra 2 minutos depois de ela fechar
// Variáveis: JOGO_PORTA (padrão 4830), JOGO_SALVOS (outra pasta de mundos: use nos testes, para não misturar com os do dono), JOGO_MODS, JOGO_REGISTROS, JOGO_JANELA=nao (com --abrir, não abre janela), JOGO_ESPERA (ms até se encerrar).
import http from 'node:http'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { CABECALHOS, hostCerto } from './servidor/seguranca.js'; import { Paginas } from './servidor/paginas.js'; import { Salvos } from './servidor/salvos.js'; import { Mods } from './servidor/mods.js'; import { Registro } from './servidor/registro.js'; import { criarApi } from './servidor/api.js'; import { abrirJanela } from './servidor/janela.js';
export const NOME = 'projectbrazil'; const RAIZ = path.dirname(fileURLToPath(import.meta.url)); const PORTA = 4830, NODE_MINIMO = [22, 15];

/** aoEsvaziar: chamado quando ninguém está com o jogo aberto há `espera` ms. Sem ele, o servidor não se encerra sozinho. */
export function criarServidor({ pagina = path.join(RAIZ, 'jogo'), pastaSalvos = process.env.JOGO_SALVOS || path.join(RAIZ, 'salvos'), pastaMods = process.env.JOGO_MODS || path.join(RAIZ, 'mods'), pastaRegistros = process.env.JOGO_REGISTROS || path.join(RAIZ, 'registros'), aoEsvaziar = null, espera = 120000, salvar = {} } = {}) {
  const registro = new Registro(pastaRegistros), paginas = new Paginas(pagina), salvos = new Salvos(pastaSalvos, { anotar: (tipo, texto) => registro.escrever('servidor', tipo, texto), ...salvar }), mods = new Mods(pastaMods); const abertas = new Set(), nasceu = Date.now(); let despedida = null, atendidos = 0;
  const estado = async () => ({ nome: NOME, no_ar_ha: Math.round((Date.now() - nasceu) / 1000), janelas: abertas.size, atendidos, mundos: (await salvos.listar()).length, memoria_mb: Math.round(process.memoryUsage().rss / 1048576), node: process.versions.node, pid: process.pid });
  const api = criarApi({ salvos, mods, registro, estado }); const combinarSaida = () => { clearTimeout(despedida); if (aoEsvaziar && !abertas.size) despedida = setTimeout(aoEsvaziar, espera); };
  const pulso = setInterval(() => { for (const r of abertas) r.write('event: pulso\ndata: 1\n\n'); }, 10000); pulso.unref();
  /** A página fica ligada aqui enquanto está aberta. É assim que o servidor sabe que ainda tem gente jogando. */
  const vivo = (req, res) => { res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store' }); res.write('retry: 2000\ndata: 1\n\n'); abertas.add(res); clearTimeout(despedida); res.on('close', () => { abertas.delete(res); combinarSaida(); }); };
  const texto = (res, codigo, frase, extra = {}) => { res.writeHead(codigo, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', ...extra }).end(frase); };
  async function atender(req, res) {
    atendidos++; for (const [n, v] of Object.entries(CABECALHOS)) res.setHeader(n, v); const porta = servidor.address()?.port;
    if (!hostCerto(req, porta)) return texto(res, 403, 'Este servidor só atende este computador.'); const c = req.url.split('?')[0]; if (c.startsWith('/api/')) return api(req, res, porta);
    if (req.method !== 'GET' && req.method !== 'HEAD') return texto(res, 405, 'Só leitura aqui.', { Allow: 'GET, HEAD' }); if (c === '/quem') return texto(res, 200, NOME); if (c === '/vivo' && req.method === 'GET') return vivo(req, res); if (c === '/favicon.ico') req.url = '/assets/icone.svg'; return paginas.responder(req, res);
  }
  // Pedido com defeito responde erro; nunca derruba o jogo.
  const servidor = http.createServer({ requestTimeout: 60000, headersTimeout: 15000 }, (req, res) => { atender(req, res).catch((e) => { registro.escrever('servidor', 'erro', `${req.method} ${req.url}\n${e.stack || e}`); if (res.headersSent) res.destroy(); else res.writeHead(500).end(); }); });
  servidor.on('clientError', (e, s) => { if (s.writable) s.end(`HTTP/1.1 ${e.code === 'ERR_HTTP_REQUEST_TIMEOUT' ? '408 Request Timeout' : '400 Bad Request'}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`); else s.destroy(); });
  servidor.on('listening', combinarSaida); servidor.on('close', () => { clearInterval(pulso); clearTimeout(despedida); registro.fechar(); });
  return Object.assign(servidor, { salvos, mods, registro, /** Fecha sem cortar uma gravação no meio. */ encerrar: async () => { await salvos.sossegar(); servidor.closeAllConnections(); await new Promise((ok) => servidor.close(ok)); } });
}

/** Nome de quem atende naquela porta, ou ''. */
const quemEsta = (porta) => new Promise((ok) => { const r = http.get({ host: '127.0.0.1', port: porta, path: '/quem', agent: false, timeout: 3000 }, (res) => { let s = ''; res.on('data', (d) => { if (s.length < 200) s += d; }).on('end', () => ok(s)).on('error', () => ok('')); }); r.on('timeout', () => r.destroy()); r.on('error', () => ok('')); });

async function principal() {
  const [maior, menor] = process.versions.node.split('.').map(Number); if (maior < NODE_MINIMO[0] || (maior === NODE_MINIMO[0] && menor < NODE_MINIMO[1])) { console.error(`O jogo precisa do Node.js ${NODE_MINIMO.join('.')} ou mais novo. Este é o ${process.versions.node}.`); process.exit(3); }
  const abrir = process.argv.includes('--abrir'), inicial = Number(process.env.JOGO_PORTA) || PORTA, espera = Number(process.env.JOGO_ESPERA) || 120000; let saindo = false;
  const servidor = criarServidor({ espera, aoEsvaziar: abrir ? () => sair('ninguém mais está com o jogo aberto') : null }); const anotar = (texto) => servidor.registro.escrever('servidor', 'servidor', texto);
  async function sair(motivo, codigo = 0) { if (saindo) return; saindo = true; anotar(`encerrado: ${motivo}`); setTimeout(() => process.exit(codigo || 1), 10000).unref(); await servidor.encerrar().catch(() => {}); process.exit(codigo); }
  for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK']) process.on(s, () => sair(s));
  process.on('unhandledRejection', (e) => servidor.registro.escrever('servidor', 'erro', e?.stack || e)); process.on('uncaughtException', (e) => { console.error(e); servidor.registro.escrever('servidor', 'erro', e?.stack || e); if (!servidor.listening) process.exit(1); });
  const janela = (porta) => { const comando = abrirJanela(`http://127.0.0.1:${porta}/`, { aoFalhar: (e) => anotar(`a janela não abriu: ${e.message}`) }); if (process.env.JOGO_JANELA === 'nao') console.log(`Janela: ${comando}`); };
  const ouvir = (porta) => new Promise((ok, nao) => { const falha = (e) => nao(e); servidor.once('error', falha); servidor.listen(porta, '127.0.0.1', () => { servidor.off('error', falha); ok(); }); });
  // Porta ocupada pelo próprio jogo: só abre a janela. Ocupada por outro programa: com --abrir, tenta as seguintes.
  for (let porta = inicial; ; porta++) {
    try { await ouvir(porta); anotar(`no ar em http://127.0.0.1:${porta}/ (processo ${process.pid})`); console.log(`ProjectBrazil em http://127.0.0.1:${porta}/`); if (abrir) janela(porta); return; } catch (e) {
      if (e.code !== 'EADDRINUSE' && e.code !== 'EACCES') throw e; const quem = await quemEsta(porta);
      if (quem === NOME) { console.log(`O jogo já está aberto em http://127.0.0.1:${porta}/`); if (abrir) janela(porta); return; }
      if (!abrir || porta >= inicial + 9) { console.error(`A porta ${porta} está em uso por outro programa. Defina JOGO_PORTA com outro número.`); process.exitCode = 2; return; } anotar(`a porta ${porta} está com outro programa; tentando a ${porta + 1}`);
    }
  }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) principal().catch((e) => { console.error(e); process.exit(1); });
