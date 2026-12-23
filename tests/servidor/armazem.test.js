// O lado da página: escrever o mundo em pedaços, esperar o servidor voltar e nunca trocar o novo pelo velho.
import { test } from 'node:test'; import assert from 'node:assert/strict'; import path from 'node:path';
import { armazem, escreverAosPoucos } from '../../jogo/core/armazem.js'; import { criarServidor } from '../../servidor.js'; import { pastaDeTeste, salvoDeProva, dormir, pedir } from './apoio.js';
const subir = async (pasta, porta = 0) => { const s = criarServidor({ pastaSalvos: path.join(pasta, 'salvos'), pastaMods: path.join(pasta, 'mods'), pastaRegistros: path.join(pasta, 'reg') }); await new Promise((ok) => s.listen(porta, '127.0.0.1', ok)); return s; };
/** A página pede '/api/...'; aqui isso vai para o servidor de prova. */
const ligarPagina = (t, onde) => { const real = globalThis.fetch; globalThis.fetch = (u, o) => real(`http://127.0.0.1:${onde.porta}${u}`, o); t.after(() => { globalThis.fetch = real; }); };

test('escrever aos poucos dá o mesmo texto que escrever de uma vez, e solta a tela no meio', async () => {
  const d = salvoDeProva(); d.estado.lista = Array.from({ length: 1000 }, (_, i) => ({ i, t: `linha "${i}"\n` })); d.nada = undefined; d.estado.vazio = {}; d.estado.nulo = null; d.estado.furo = [undefined, 1, null]; for (let i = 0; i < 300; i++) d.blocos[`${i}_90`] = { visto: i, objetos: { [`o${i}`]: { id: `o${i}`, tipo: 'mesa', x: i } }, celulas: {} };
  let relogio = 0, pausas = 0; const texto = await escreverAosPoucos(d, { fatia: 5, agora: () => (relogio += 1), respirar: async () => { pausas++; } }); assert.deepEqual(JSON.parse(texto), JSON.parse(JSON.stringify(d))); assert.ok(pausas > 20, `parou só ${pausas} vezes`);
});
test('servidor caiu: salvar avisa, a partida segue, e quando ele volta o mais novo é guardado sozinho', { timeout: 40000 }, async (t) => {
  const pasta = pastaDeTeste(t); let s = await subir(pasta); const onde = { porta: s.address().port }; ligarPagina(t, onde); t.after(() => s.listening && s.encerrar()); await armazem.guardar('m', salvoDeProva({ dia: 1 })); assert.equal((await armazem.listar())[0].cabecalho.dia, 1); await s.encerrar();
  await assert.rejects(armazem.guardar('m', salvoDeProva({ dia: 2 })), (e) => e.semServidor && /vai sozinho/.test(e.message)); await assert.rejects(armazem.guardar('m', JSON.stringify(salvoDeProva({ dia: 3 }))), /vai sozinho/); assert.equal(armazem.esperando, true); assert.equal((await armazem.abrir('m')).cabecalho.dia, 3, 'continuar sem servidor traz o que está esperando');
  const chegou = new Promise((ok) => armazem.aoGuardarDepois((id, erro) => ok([id, erro]))); await dormir(300); s = await subir(pasta, onde.porta); assert.deepEqual(await chegou, ['m', undefined]); assert.equal(armazem.esperando, false); assert.equal((await pedir(onde.porta, 'GET', '/api/salvos/m')).dados.cabecalho.dia, 3); armazem.aoGuardarDepois(null);
});
test('muitos salvamentos seguidos: fica o último, e apagar não ressuscita', { timeout: 40000 }, async (t) => {
  const pasta = pastaDeTeste(t), s = await subir(pasta); t.after(() => s.encerrar()); ligarPagina(t, { porta: s.address().port }); await Promise.all(Array.from({ length: 12 }, (_, i) => armazem.guardar('m', salvoDeProva({ dia: i + 1 })))); assert.equal((await armazem.abrir('m')).cabecalho.dia, 12); const g = armazem.guardar('m', salvoDeProva({ dia: 20 })); const a = armazem.apagar('m'); await Promise.all([g, a]); assert.deepEqual(await armazem.listar(), []);
});
