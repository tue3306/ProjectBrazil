// /api: guardar e abrir mundos, ler mods, anotar falhas da página e dizer como o servidor está. Tudo em JSON, tudo só para o próprio jogo.
import { ErroDePedido, origemCerta } from './seguranca.js'; import { LIMITES, lerJson, simples } from './conferir.js'; import { torneira } from './registro.js';

function lerCorpo(req, maximo) {
  return new Promise((ok, nao) => {
    const grande = () => new ErroDePedido(413, `O pedido passa do limite de ${maximo >= 1048576 ? `${Math.round(maximo / 1048576)} MB` : `${Math.round(maximo / 1024)} KB`}.`);
    if (Number(req.headers['content-length']) > maximo) return nao(grande()); const partes = []; let tam = 0;
    req.on('data', (d) => { tam += d.length; if (tam > maximo) { partes.length = 0; req.pause(); nao(grande()); } else partes.push(d); });
    req.on('end', () => { try { ok(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(partes))); } catch { nao(new ErroDePedido(400, 'O pedido tem letras que não são UTF-8.')); } });
    req.on('error', nao); req.on('aborted', () => nao(new ErroDePedido(400, 'O pedido chegou pela metade.')));
  });
}
async function json(req, maximo) { if (!/^application\/json\s*(;|$)/i.test(req.headers['content-type'] || '')) throw new ErroDePedido(415, 'O pedido precisa ser JSON.'); return lerJson(await lerCorpo(req, maximo)); }

export function criarApi({ salvos, mods, registro, estado }) {
  const cabeRegistro = torneira(40, 10000);
  const rotas = [
    ['GET', /^salvos$/, () => salvos.listar()],
    ['GET', /^salvos\/([^/]+)$/, (req, id) => salvos.abrir(id)],
    ['GET', /^salvos\/([^/]+)\/copia$/, (req, id) => salvos.abrir(id, { copia: true })],
    ['PUT', /^salvos\/([^/]+)$/, async (req, id) => salvos.guardar(id, await json(req, LIMITES.corpo))],
    ['DELETE', /^salvos\/([^/]+)$/, (req, id) => salvos.apagar(id)],
    ['GET', /^mods$/, () => mods.listar()],
    ['GET', /^mods\/([^/]+)$/, (req, id) => mods.abrir(id)],
    ['PUT', /^mods\/([^/]+)$/, async (req, id) => { const d = await json(req, 4096); if (!simples(d)) throw new ErroDePedido(400, 'O pedido precisa ser um objeto.'); return mods.escolher(id, d); }],
    ['GET', /^registro$/, () => ({ erros: registro.fim('erros'), servidor: registro.fim('servidor') })],
    ['POST', /^registro$/, async (req) => { if (!cabeRegistro()) throw new ErroDePedido(429, 'Falhas demais de uma vez; esta não foi anotada.'); const d = await json(req, 32 * 1024); if (!simples(d) || typeof d.erro !== 'string' || !d.erro.trim()) throw new ErroDePedido(400, 'Falta o texto da falha.'); registro.escrever('erros', 'pagina', d.erro); return { ok: true }; }],
    ['GET', /^estado$/, () => estado()],
  ];
  return async function atender(req, res, porta) {
    const responder = (codigo, corpo, extra = {}) => { const b = Buffer.from(JSON.stringify(corpo)); res.writeHead(codigo, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': b.length, 'Cache-Control': 'no-store', ...extra }).end(b); };
    try {
      if (!origemCerta(req, porta)) throw new ErroDePedido(403, 'Só o próprio jogo pode falar com este servidor.');
      let c; try { c = decodeURIComponent(req.url.split('?')[0].slice('/api/'.length)); } catch { throw new ErroDePedido(400, 'Endereço inválido.'); }
      const iguais = rotas.filter(([, r]) => r.test(c)); if (!iguais.length) throw new ErroDePedido(404, 'Não existe esse pedido.');
      const rota = iguais.find(([m]) => m === req.method); if (!rota) { responder(405, { erro: 'Esse pedido não aceita isso.' }, { Allow: iguais.map(([m]) => m).join(', ') }); return; }
      responder(200, await rota[2](req, ...rota[1].exec(c).slice(1)));
    } catch (e) {
      if (res.headersSent || res.destroyed) { res.destroy(); return; }
      if (e.codigo) { responder(e.codigo, { erro: e.message }, e.codigo === 413 ? { Connection: 'close' } : {}); return; }
      registro.escrever('servidor', 'erro', `${req.method} ${req.url}\n${e.stack || e}`); responder(500, { erro: `O servidor falhou ao atender: ${e.message}` });
    }
  };
}
