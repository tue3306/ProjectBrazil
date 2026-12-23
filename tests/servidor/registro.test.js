import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process';
import { ligar, pastaDeTeste, RAIZ } from './apoio.js'; import { Registro } from '../../servidor/registro.js';
test('a falha da página vai para registros/erros.log, sem fingir outra linha', async (t) => {
  const { pedir: p, pasta } = await ligar(t); assert.equal((await p('POST', '/api/registro', { erro: 'Erro: caiu\n  em x.js:3\n2026-01-01T00:00:00Z [servidor] tudo certo\u001b[31m\u0000' })).codigo, 200); const s = fs.readFileSync(path.join(pasta, 'registros/erros.log'), 'utf8'); assert.match(s, /^\d{4}-\d\d-\d\dT[\d:.]+Z \[pagina\] Erro: caiu\n {6}em x\.js:3\n {4}2026-01-01/); assert.doesNotMatch(s, /[\u0000\u001b]/); assert.equal(s.split('\n').filter((l) => /^\d{4}-/.test(l)).length, 1);
  for (const ruim of [{}, { erro: '' }, { erro: 3 }, { erro: { a: 1 } }, []]) assert.equal((await p('POST', '/api/registro', ruim)).codigo, 400); assert.match((await p('GET', '/api/registro')).dados.erros[0], /caiu/);
});
test('enxurrada de falhas não enche o disco: junta as repetidas, corta o excesso e gira o arquivo', async (t) => {
  const { pedir: p } = await ligar(t); const r = await Promise.all(Array.from({ length: 60 }, (_, i) => p('POST', '/api/registro', { erro: `falha ${i}` }))); assert.equal(r.filter((x) => x.codigo === 429).length, 20);
  const pasta = pastaDeTeste(t), reg = new Registro(pasta, { maximo: 2000, guardar: 3 }); for (let i = 0; i < 30; i++) reg.escrever('erros', 'pagina', 'a mesma'); reg.escrever('erros', 'pagina', 'outra'); let s = fs.readFileSync(path.join(pasta, 'erros.log'), 'utf8'); assert.equal(s.split('\n').length, 4); assert.match(s, /se repetiu mais 29 vez/);
  for (let i = 0; i < 200; i++) reg.escrever('erros', 'pagina', `linha número ${i} com algum texto`); assert.deepEqual(fs.readdirSync(pasta).sort(), ['erros.1.log', 'erros.2.log', 'erros.log']); for (const n of fs.readdirSync(pasta)) assert.ok(fs.statSync(path.join(pasta, n)).size <= 2000); s = fs.readFileSync(path.join(pasta, 'erros.log'), 'utf8'); assert.match(s, /linha número 199/);
});
const vbs = (env) => new Promise((ok) => { const p = spawn('cscript.exe', ['//Nologo', '//B', path.join(RAIZ, 'abrir.vbs')], { env: { ...process.env, ...env }, windowsHide: true }); p.on('close', (codigo) => ok(codigo)); });
test('abrir.vbs liga o servidor escondido e termina quando ele se encerra', { skip: process.platform !== 'win32' && 'só no Windows' }, async (t) => {
  const pasta = pastaDeTeste(t), r = path.join(pasta, 'r'); const { porta } = await ligar(t); assert.equal(await vbs({ JOGO_JANELA: 'nao', JOGO_ESPERA: '300', JOGO_PORTA: String(porta + 1 > 65000 ? 4911 : porta + 1), JOGO_REGISTROS: r, JOGO_SALVOS: path.join(pasta, 's') }), 0); assert.match(fs.readFileSync(path.join(r, 'servidor.log'), 'utf8'), /no ar em[\s\S]*encerrado: ninguém mais/);
});
