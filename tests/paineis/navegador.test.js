// Painéis no Chrome sem janela, com a simulação de verdade: abre os treze, arrasta, clica duas vezes, busca, constrói e confere o resultado em jogo.sim.
// Sobe um servidor só dele na porta 4909 (ou JOGO_PORTA), com mundos e registros numa pasta temporária: nada vai para salvos/ do dono.
//   node --test tests/paineis/navegador.test.js
import test, { before, after } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { abrir } from '../../tools/foto.js';
const RAIZ = fileURLToPath(new URL('../../', import.meta.url)), PORTA = Number(process.env.JOGO_PORTA) || 4909, URL_JOGO = `http://127.0.0.1:${PORTA}/`; const espera = (ms) => new Promise((f) => setTimeout(f, ms));
let servidor = null, navegador, pagina, erros, pasta; const no = (f, a) => pagina.evaluate(f, a);
const responde = () => fetch(URL_JOGO, { signal: AbortSignal.timeout(1500) }).then((r) => r.ok, () => false);
async function ate(fn, frase, ms = 6000, arg) { const fim = Date.now() + ms; for (;;) { if (await no(fn, arg)) return; if (Date.now() > fim) assert.fail(`em ${ms / 1000} s não aconteceu: ${frase}`); await espera(60); } }
const painel = async (id, args = '() => ({})') => { await no(async ([i, a]) => { await window.jogo.tela.abrirPainel(i, (0, eval)(`(${a})`)(window.jogo.sim)); }, [id, args]); await espera(150); assert.equal(await no(() => window.jogo.tela.painel), id, `o painel ${id} não abriu`); };
const lugares = () => no(() => Object.fromEntries(window.jogo.sim.itens.lugares().map((l) => [l.id, l.itens.map((i) => i.tipo)])));

before(async () => {
  pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'pb-paineis-'));
  if (!(await responde())) { servidor = spawn(process.execPath, ['servidor.js'], { cwd: RAIZ, windowsHide: true, stdio: 'ignore', env: { ...process.env, JOGO_PORTA: String(PORTA), JOGO_SALVOS: path.join(pasta, 'salvos'), JOGO_REGISTROS: path.join(pasta, 'registros') } }); for (let i = 0; i < 60 && !(await responde()); i++) await espera(100); }
  ({ navegador, pagina, erros } = await abrir(URL_JOGO, { largura: 1600, altura: 900 })); await pagina.waitForFunction(() => window.jogo?.estado === 'menu', null, { timeout: 60000 });
  await no(() => { window.jogo.novo({ semente: 'paineis', opcoes: { populacao: 0, npcs: 1 }, pessoa: { nome: 'Dalva Ribeiro' }, lugar: { x: 848, z: 1516, procurar: true } }); }); await pagina.waitForFunction(() => ['jogando', 'menu'].includes(window.jogo.estado), null, { timeout: 90000 }); assert.equal(await no(() => window.jogo.estado), 'jogando', `o mundo não abriu: ${erros.slice(0, 3).join(' | ')}`);
  await no(() => { const s = window.jogo.sim, j = s.jogador; j.vestindo.costas = s.itens.criar('mochila'); for (const [t, e] of [['facao', { sangue: 0.8 }], ['martelo'], ['prego', { qtd: 60 }], ['tabua', { qtd: 4 }], ['pacoca', { qtd: 3 }], ['romance'], ['bandagem', { qtd: 2 }]]) s.itens.dar(s.itens.criar(t, e || {})); s.itens.mexeu(); });
}, { timeout: 170000 });
after(async () => { await navegador?.close().catch(() => {}); servidor?.kill(); fs.rmSync(pasta, { recursive: true, force: true }); });

test('os treze painéis abrem com título, foco dentro, textos escritos e nenhum erro', async () => {
  await no(() => { const s = window.jogo.sim, j = s.jogador; const l = s.npcs.lugares.livrePerto(j.x + 1.4, j.z, j.k, 60) || { x: j.x + 1, z: j.z }; window.__gente = s.npcs.criar({ x: l.x, z: l.z, k: j.k, nome: 'Jurandir Peixoto', sexo: 'm', idade: 52, conf: 0.8, itens: ['feijao_lata', 'garrafa_agua'] }); });
  const args = { conversa: '() => ({ ser: window.__gente })', troca: '() => ({ ser: window.__gente })', recipiente: '(s) => ({ obj: s.mundo.objetosPerto(s.jogador.x, s.jogador.z, 12, s.jogador.k).find((o) => s.dados.moveis[o.tipo]?.recipiente) })' };
  for (const id of ['inventario', 'corpo', 'fabricar', 'construir', 'mapa', 'caderno', 'grupo', 'veiculo', 'dormir', 'cozinhar', 'recipiente', 'conversa', 'troca']) {
    if (id === 'conversa') await no(() => window.jogo.sim.comandos.executar('Conversar', { ser: window.__gente })); await painel(id, args[id]);
    const v = await no(() => { const c = document.querySelector('.camada-painel'); return { texto: c.innerText.trim(), foco: c.contains(document.activeElement), cru: c.innerText.match(/\b[a-z_]+\.[a-z_]+\.[a-z_.]+\b|undefined|NaN|\[object/g) }; }); assert.ok(v.texto.length > 20, `${id} vazio`); assert.ok(v.foco, `${id}: o foco ficou fora do painel`); assert.equal(v.cru, null, `${id}: texto cru ${v.cru}`);
  }
  assert.deepEqual(await no(async () => [...(await import('/core/texto.js')).faltando].filter((x) => String(x).startsWith('paineis.'))), []); assert.deepEqual(erros.filter((e) => /paineis\//.test(e)), []);
});

test('inventário: arrastar larga no chão, duplo clique passa, busca filtra, T pega tudo', async () => {
  await painel('inventario'); const linha = (x) => pagina.locator('.pb-inv .item', { hasText: x }).first(); const chao = pagina.locator('.aba-lugar[data-destino="chao"]'); const temNoChao = (tipo) => no((q) => window.jogo.sim.itens.lugares().find((l) => l.id === 'chao')?.itens.some((i) => i.tipo === q), tipo); await chao.click();
  const a = await linha('Romance').boundingBox(), c = await chao.boundingBox(); await pagina.mouse.move(a.x + 60, a.y + 12); await pagina.mouse.down(); await pagina.mouse.move(a.x + 130, a.y + 30, { steps: 4 }); await pagina.mouse.move(c.x + 20, c.y + 10, { steps: 6 }); await pagina.mouse.up();
  await ate((q) => window.jogo.sim.itens.lugares().find((l) => l.id === 'chao')?.itens.some((i) => i.tipo === q), 'o romance cair no chão', 9000, 'romance'); await linha('Paçoca').dblclick(); await ate((q) => window.jogo.sim.itens.lugares().find((l) => l.id === 'chao')?.itens.some((i) => i.tipo === q), 'a paçoca ir para o chão', 9000, 'pacoca');
  await pagina.keyboard.press('/'); await pagina.keyboard.type('martel'); await espera(250); const achou = await no(() => [...document.querySelectorAll('.pb-inv .item .it-nome')].map((n) => n.textContent)); assert.ok(achou.length >= 1 && achou.every((x) => /martelo/i.test(x)), `busca: ${achou}`);
  await pagina.keyboard.press('Control+A'); await pagina.keyboard.press('Delete'); await pagina.keyboard.press('Escape'); await espera(150); if ((await no(() => window.jogo.tela.painel)) !== 'inventario') await painel('inventario'); await no(() => document.activeElement?.blur()); await pagina.keyboard.press('t'); await ate((q) => !window.jogo.sim.itens.lugares().find((l) => l.id === 'chao')?.itens.some((i) => q.includes(i.tipo)), 'pegar tudo do chão', 15000, ['romance', 'pacoca']); assert.equal(await temNoChao('romance'), false);
  assert.ok(Object.entries(await lugares()).some(([id, l]) => id !== 'chao' && !id.startsWith('obj:') && l.includes('romance')), 'o romance não voltou para mim');
});

test('construir: a busca sem acento acha, e o fantasma aparece e some com Esc', async () => {
  await painel('construir'); const total = await pagina.locator('.pb-construir .receita').count(); assert.ok(total > 100, `só ${total} obras na lista`); await pagina.locator('.pb-construir input').first().fill('tabua'); await espera(200); const l = await no(() => [...document.querySelectorAll('.pb-construir .receita')].map((n) => n.innerText)); assert.ok(l.length > 0 && l.length < total && l.every((x) => /t[aá]bua/i.test(x)), `busca: ${l.length}`);
  await pagina.locator('.pb-construir .receita').first().click(); await pagina.locator('.oficio-folha .botao').first().click(); await espera(300); if (await pagina.locator('.fita-obra').count()) { assert.ok((await pagina.locator('.fita-motivo').innerText()).length > 3); await pagina.keyboard.press('Escape'); await espera(250); assert.equal(await pagina.locator('.fita-obra').count(), 0); assert.equal(await no(() => window.jogo.tela.painel), 'construir'); } else assert.ok((await pagina.locator('.oficio-folha .botao .botao-motivo').first().innerText()).length > 3, 'não abriu o fantasma nem disse por quê');
});

test('painel parado não relê a simulação a cada quadro', async () => {
  await painel('inventario'); const antes = await no(() => window.jogo.tela.painelAberto.obj.estado().vezes); await espera(1500); const depois = await no(() => window.jogo.tela.painelAberto.obj.estado().vezes); assert.ok(depois - antes <= 6, `${depois - antes} leituras em 1,5 s`);
});
