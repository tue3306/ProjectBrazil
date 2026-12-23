// Roda fora da linha principal: gera setores sem travar a tela.
import { carregarDados, lerPelaRede } from '../core/dados.js';
import { gerarSetor } from './geracao/indice.js'; import { fiosDoSetor } from './fiacao.js'; import { dadosDoMapa } from './mapas.js'; import { preparoDoMapa, guardarPreparo } from './geracao/terreno.js';
let ctx = null; const fila = [];
const responder = ({ n, sx, sz }) => { try { const s = gerarSetor(ctx, sx, sz); try { s.fios = fiosDoSetor(s, ctx.dados); } catch (e) { console.error('Fiação do setor', sx, sz, e); /* sem isto o desenho calcula na hora */ } const pesados = Object.values(s.camadas).flatMap((c) => [c.altura.buffer, c.piso.buffer, c.parede.buffer, c.acab.buffer, c.comodo.buffer]); postMessage({ n, setor: s }, pesados); } catch (e) { postMessage({ n, erro: `${e.message}\n${e.stack}` }); } };
let base = null, preparo = null, falha = null; const bin = async (n) => (await fetch(`/assets/mapa/${n}.bin`)).arrayBuffer();
const carregar = () => (base ??= Promise.all([carregarDados(lerPelaRede('/'), { conferir: false }), bin('altura'), bin('regioes')]).then(([dados, a, r]) => ({ dados, mapas: { altura: new Uint16Array(a), regioes: new Uint8Array(r) } })));
/** O terreno de uma versão do mapa leva segundos e é igual para todos: um faz e manda pelas portas (irmaos); os outros esperam pela sua (espera). */
async function preparar({ preparar: mapa, irmaos = [], espera }) {
  const veio = espera && new Promise((ok) => { espera.onmessage = ({ data }) => ok(data); }); let p = null; try { const { mapas } = await carregar(); if (veio) { p = await veio; if (p) guardarPreparo(mapas, mapa, p); } else p = preparoDoMapa(mapas, mapa); } finally { for (const i of irmaos) i.postMessage(p); if (!espera) postMessage({ pronto: true }); }
}
async function comecar(data) {
  try { await preparo?.catch(() => {}); const { dados, mapas } = await carregar(); ctx = { semente: data.semente, mapa: data.mapa, dados: dadosDoMapa(dados, data.mapa), mapas }; for (const p of fila.splice(0)) responder(p); } catch (e) { falha = e; for (const p of fila.splice(0)) postMessage({ n: p.n, erro: `${e.message}\n${e.stack}` }); }
}
onmessage = ({ data }) => { if (data.preparar) preparo = preparar(data); else if (data.semente !== undefined) comecar(data); else if (ctx) responder(data); else if (falha) postMessage({ n: data.n, erro: falha.message }); else fila.push(data); };
