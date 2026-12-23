// Operário da bancada: guarda os pedidos que chegam antes de a geração terminar de carregar e só então responde.
const fila = []; let ctx = null, gerar = null, semente = null;
const responder = ({ n, sx, sz }) => { try { const s = gerar(ctx, sx, sz); postMessage({ n, setor: s }, Object.values(s.camadas).flatMap((c) => [c.altura.buffer, c.piso.buffer, c.parede.buffer, c.acab.buffer, c.comodo.buffer])); } catch (e) { postMessage({ n, erro: `${e.message}\n${e.stack}` }); } };
self.onmessage = ({ data }) => { if (data.semente !== undefined) semente = data.semente; else if (ctx) responder(data); else fila.push(data); };
const [{ gerarSetor }, { carregarDados, lerPelaRede }] = await Promise.all([import('../world/geracao/indice.js'), import('../core/dados.js')]); gerar = gerarSetor; const bin = (n) => fetch(`/assets/mapa/${n}.bin`).then((x) => x.arrayBuffer()); const [dados, a, r] = await Promise.all([carregarDados(lerPelaRede('/'), { conferir: false }), bin('altura'), bin('regioes')]);
ctx = { semente: semente ?? 'teste', dados, mapas: { altura: new Uint16Array(a), regioes: new Uint8Array(r) } }; for (const p of fila.splice(0)) responder(p);
