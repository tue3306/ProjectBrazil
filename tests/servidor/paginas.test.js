import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import http from 'node:http'; import { spawn } from 'node:child_process';
import { ligar, cru, dormir, pastaDeTeste, RAIZ } from './apoio.js'; import { escolherAperto } from '../../servidor/paginas.js'; import { acharNavegador, abrirJanela } from '../../servidor/janela.js';

test('entrega o jogo com tipo, etag, compressão e cabeçalhos de proteção', async (t) => {
  const { pedir } = await ligar(t); const certo = fs.readFileSync(path.join(RAIZ, 'jogo/core/sementes.js'));
  const r = await pedir('GET', '/core/sementes.js?v=1', undefined, { bruto: true }); assert.equal(r.codigo, 200); assert.ok(r.dados.equals(certo)); assert.match(r.cab['content-type'], /javascript/); assert.equal(r.cab['content-encoding'], undefined);
  for (const [n, v] of [['x-content-type-options', 'nosniff'], ['x-frame-options', 'DENY'], ['cross-origin-opener-policy', 'same-origin'], ['cross-origin-resource-policy', 'same-origin'], ['referrer-policy', 'no-referrer'], ['cache-control', 'no-cache']]) assert.equal(r.cab[n], v, n);
  const csp = r.cab['content-security-policy']; assert.match(csp, /default-src 'self'/); assert.match(csp, /script-src 'self';/); assert.match(csp, /worker-src 'self' blob:/); assert.match(csp, /img-src 'self' data: blob:/); assert.doesNotMatch(csp, /unsafe-eval|https?:|\*/);
  for (const [aperto, abrir] of [['br', zlib.brotliDecompressSync], ['gzip', zlib.gunzipSync]]) { const a = await pedir('GET', '/core/sementes.js', undefined, { bruto: true, headers: { 'accept-encoding': aperto } }); assert.equal(a.cab['content-encoding'], aperto); assert.ok(a.dados.length < certo.length); assert.ok(abrir(a.dados).equals(certo)); assert.equal(a.cab.vary, 'Accept-Encoding'); }
  const igual = await pedir('GET', '/core/sementes.js', undefined, { headers: { 'if-none-match': r.cab.etag } }); assert.equal(igual.codigo, 304); assert.equal(igual.dados, ''); assert.equal((await pedir('GET', '/core/sementes.js', undefined, { headers: { 'if-none-match': r.cab.etag, 'accept-encoding': 'br' } })).codigo, 200, 'a etag de uma forma não vale para a outra');
  const so = await pedir('HEAD', '/core/sementes.js'); assert.equal(so.codigo, 200); assert.equal(so.dados, ''); assert.equal(Number(so.cab['content-length']), certo.length); assert.match((await pedir('GET', '/')).dados, /<title>/); assert.equal((await pedir('GET', '/quem')).dados, 'projectbrazil');
});
test('arquivo que muda no disco chega novo; arquivo que some vira 404', async (t) => {
  const pagina = pastaDeTeste(t); fs.writeFileSync(path.join(pagina, 'index.html'), 'velho'); const { pedir } = await ligar(t, { pagina }); const a = await pedir('GET', '/'); assert.equal(a.dados, 'velho'); fs.writeFileSync(path.join(pagina, 'index.html'), 'novíssimo'); const b = await pedir('GET', '/', undefined, { headers: { 'if-none-match': a.cab.etag } }); assert.equal(b.codigo, 200); assert.equal(b.dados, 'novíssimo'); fs.rmSync(path.join(pagina, 'index.html')); assert.equal((await pedir('GET', '/')).codigo, 404);
});
test('só atende este computador e só leitura fora da API', async (t) => {
  const { pedir, porta } = await ligar(t);
  for (const host of ['site-ruim.com', `site-ruim.com:${porta}`, '127.0.0.1', `127.0.0.1:${porta + 1}`, `127.0.0.1.nip.io:${porta}`]) for (const c of ['/core/contas.js', '/api/salvos']) assert.equal((await pedir('GET', c, undefined, { headers: { host } })).codigo, 403, `${host} ${c}`);
  assert.equal((await pedir('GET', '/core/contas.js', undefined, { headers: { host: `localhost:${porta}` } })).codigo, 200); for (const m of ['POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH']) assert.equal((await pedir(m, '/core/contas.js')).codigo, 405, m);
  const { address } = (await ligar(t)).s.address(); assert.equal(address, '127.0.0.1');
});
test('caminho malicioso não sai da pasta e nada derruba o servidor', async (t) => {
  const { porta, pedir } = await ligar(t);
  for (const alvo of ['/../servidor.js', '/../package.json', '/%2e%2e/servidor.js', '/..%2fservidor.js', '/..%5cservidor.js', '/..\\servidor.js', '/core/../../servidor.js', '/core/%2e%2e/%2e%2e/package.json', '/core/contas.js.', '/core/contas.js%20', '/core/contas.js::$DATA', '/core/contas.js%00.png', '/C:/Windows/win.ini', '//servidor/x.js', '///x', '/core', '/core/', '/.env', '/assets/three/LICENSE', '/core/Contas.js', '/CORE/contas.js', '/%', '/%ff', '/%00', '/__proto__', '/constructor', '/?a=%', '*', 'http://', '/' + 'a'.repeat(5000) + '.js']) { const r = await cru(porta, alvo); assert.ok(alvo === '/?a=%' ? r.codigo === 200 : [400, 404].includes(r.codigo), `${alvo.slice(0, 60)} → ${r.codigo}`); assert.doesNotMatch(r.texto, /criarServidor|"projectbrazil"|\[fonts\]/); }
  assert.equal((await pedir('GET', '/quem')).codigo, 200);
});
test('atalho dentro da pasta que aponta para fora não é seguido', async (t) => {
  const fora = pastaDeTeste(t), pagina = pastaDeTeste(t); fs.writeFileSync(path.join(fora, 'segredo.json'), '{}'); fs.mkdirSync(path.join(pagina, 'a')); fs.symlinkSync(fora, path.join(pagina, 'a', 'b'), 'junction'); const { pedir } = await ligar(t, { pagina }); assert.equal((await pedir('GET', '/a/b/segredo.json')).codigo, 404);
});
test('escolhe o aperto que o navegador aceita', () => { assert.equal(escolherAperto('gzip, deflate, br, zstd'), 'br'); assert.equal(escolherAperto('gzip;q=0.5, br;q=0'), 'gzip'); assert.equal(escolherAperto('identity'), null); assert.equal(escolherAperto(undefined), null); });

/** Fica olhando /vivo como a página faz. Devolve como fechar. */
const olhar = (porta) => new Promise((ok) => { const r = http.get({ host: '127.0.0.1', port: porta, path: '/vivo', agent: false }, (res) => { res.resume(); res.on('error', () => {}); ok(() => r.destroy()); }); r.on('error', () => {}); });
test('encerra sozinho só quando ninguém mais está jogando', async (t) => {
  let saiu = 0; const { porta } = await ligar(t, { espera: 80, aoEsvaziar: () => { saiu++; } }); const f1 = await olhar(porta), f2 = await olhar(porta); await dormir(200); assert.equal(saiu, 0); f1(); await dormir(200); assert.equal(saiu, 0, 'ainda há uma janela'); f2(); await dormir(20); const f3 = await olhar(porta); await dormir(200); assert.equal(saiu, 0, 'recarregar a página não encerra'); f3(); await dormir(300); assert.equal(saiu, 1);
});
const rodar = (args, env) => new Promise((ok) => { const p = spawn(process.execPath, ['servidor.js', ...args], { cwd: RAIZ, env: { ...process.env, ...env }, windowsHide: true }); let texto = ''; for (const s of [p.stdout, p.stderr]) s.on('data', (d) => { texto += d; }); p.on('close', (codigo) => ok({ codigo, texto })); });
test('porta ocupada: reconhece o próprio jogo, não insiste com estranho e, com --abrir, acha outra porta e se encerra sem janela', async (t) => {
  const pasta = pastaDeTeste(t), env = { JOGO_REGISTROS: path.join(pasta, 'r'), JOGO_SALVOS: path.join(pasta, 's'), JOGO_JANELA: 'nao', JOGO_ESPERA: '300' }; const { porta } = await ligar(t); const nosso = await rodar([], { ...env, JOGO_PORTA: String(porta) }); assert.equal(nosso.codigo, 0); assert.match(nosso.texto, /já está aberto/); assert.doesNotMatch(nosso.texto, /Janela:/);
  const outro = http.createServer((q, r) => r.end('outra coisa')); await new Promise((ok) => outro.listen(0, '127.0.0.1', ok)); t.after(() => { outro.closeAllConnections(); outro.close(); }); const p = outro.address().port; const estranho = await rodar([], { ...env, JOGO_PORTA: String(p) }); assert.equal(estranho.codigo, 2); assert.match(estranho.texto, /JOGO_PORTA/);
  const abriu = await rodar(['--abrir'], { ...env, JOGO_PORTA: String(p) }); assert.equal(abriu.codigo, 0, abriu.texto); assert.match(abriu.texto, /ProjectBrazil em http:\/\/127\.0\.0\.1:\d+\//); assert.match(abriu.texto, /Janela: .*http:\/\/127\.0\.0\.1/); assert.match(fs.readFileSync(path.join(pasta, 'r/servidor.log'), 'utf8'), /está com outro programa[\s\S]*no ar em[\s\S]*encerrado: ninguém mais/);
});
test('acha o navegador instalado e cai no padrão quando não há', () => { const env = { ProgramFiles: 'P', LOCALAPPDATA: 'L', JOGO_JANELA: 'nao' }; assert.match(acharNavegador(env, (c) => c.includes('msedge')), /msedge\.exe$/); assert.equal(acharNavegador(env, () => false), null); assert.match(abrirJanela('http://127.0.0.1:1/', { env }), /http:\/\/127\.0\.0\.1:1\/$|--app=http:\/\/127\.0\.0\.1:1\//); });
test('a página inicial não pede nada que o servidor não entregue', async (t) => {
  const { pedir } = await ligar(t); const vistos = new Set(['/index.html']), fila = ['/index.html'], faltam = []; const achar = /(?:from\s*|import\s*\(?\s*|src=|href=|url\(\s*|new URL\(\s*)['"]?(\.{0,2}\/[\w./-]+\.(?:js|css|woff2|ico|png|svg|webp))(?![\w])/g;
  while (fila.length) { const n = fila.pop(); const r = await pedir('GET', n); if (r.codigo !== 200) { faltam.push(n); continue; } if (!/\.(js|css|html)$/.test(n) || n.includes('/three/')) continue; for (const [, alvo] of String(r.dados).replace(/\/\*[\s\S]*?\*\//g, '').matchAll(achar)) { const c = alvo[0] === '/' ? alvo : path.posix.join(path.posix.dirname(n), alvo); if (!vistos.has(c)) { vistos.add(c); fila.push(c); } } }
  assert.deepEqual(faltam, []); assert.ok(vistos.size > 50, `só ${vistos.size} arquivos`);
});
