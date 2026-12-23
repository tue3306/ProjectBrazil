// ACEITE DA FASE 0 (seção 20): abre sem erro, testes rodam por linha de comando, dado inválido gera mensagem clara.
// Mais 18.2 (sementes, comandos, passo fixo) e 19 (dados: ids únicos, referências válidas, texto em pt-BR para tudo).
import test from 'node:test';
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { spawnSync } from 'node:child_process';
import { assert, dados, patio, minutos, segundos, CALMO, diferencas } from './apoio_fases.js';
import { lerTexto, semFalhas } from '../apoio.js';
import { carregarDados, validar } from '../../jogo/core/dados.js'; import { ARQUIVOS } from '../../jogo/core/arquivos.js'; import { temTexto } from '../../jogo/core/texto.js';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const copia = (v) => JSON.parse(JSON.stringify(v));
/** Carrega como o jogo carrega, trocando o texto de um arquivo. Devolve a mensagem de erro, ou null se aceitou. */
const abrirCom = async (arquivo, texto) => { try { await carregarDados((c) => (c === `data/${arquivo}.json` ? Promise.resolve(texto) : lerTexto(c))); return null; } catch (e) { return e.message; } };
const node = (args, op = {}) => { const env = { ...process.env }; delete env.NODE_TEST_CONTEXT; return spawnSync(process.execPath, args, { cwd: RAIZ, encoding: 'utf8', timeout: 25000, env, windowsHide: true, ...op }); };

test('abre sem erro: um mundo novo roda 30 minutos de jogo sem falha em nenhum sistema', async () => {
  const sim = await patio(); minutos(sim, 30); semFalhas(sim); assert.equal(sim.eventos.falhas, 0, `${sim.eventos.falhas} ouvinte(s) de evento deram erro (veja o texto acima).`); assert.equal(sim.jogador.vivo, true);
});

test('o jogo só abre com dados e textos válidos, e os de hoje são válidos', async () => {
  const erro = await carregarDados(lerTexto).then(() => null, (e) => e.message); assert.equal(erro, null, `O jogo não abriria hoje: ${erro}`);
  const r = node(['tools/validar-dados.js']); assert.equal(r.status, 0, `node tools/validar-dados.js reprovou os dados:\n${r.stdout}${r.stderr}`);
});

test('os testes rodam por linha de comando e a fundação passa', () => {
  const p = JSON.parse(fs.readFileSync(path.join(RAIZ, 'package.json'), 'utf8')); assert.match(p.scripts?.test || '', /node --test/, 'package.json não tem "npm test" com node --test.');
  const r = node(['--test', '--test-reporter=tap', 'tests/fundacao/*.test.js']); const n = Number(/# pass (\d+)/.exec(r.stdout)?.[1] || 0); assert.ok(r.status === 0 && n > 0, `Os testes da fundação falharam (código ${r.status}, ${n} passaram):\n${r.stdout.split('\n').filter((l) => /^\s*not ok|error:/.test(l)).slice(0, 12).join('\n')}${r.stderr.slice(0, 800)}`);
});

// ---- dado inválido ------------------------------------------------------------------------------------------------
/** Mensagem clara = diz o arquivo, a linha (id), o campo e o que há de errado, em português. */
function clara(msg, { arquivo, partes }) { const faltou = [`${arquivo}.json`, ...partes].filter((p) => !msg.includes(p)); if (faltou.length) return `a mensagem não diz ${faltou.join(' nem ')}`; if (!/esperava|falta|desconhecido|não existe|repetid|deve|precisa|inválid/i.test(msg)) return 'a mensagem não diz o que há de errado'; return null; }
const CASOS = [
  ['itens', (d) => { d.arroz_1kg.peso_kg = 'pesado'; }, ['arroz_1kg', 'peso_kg'], 'peso escrito como texto'],
  ['itens', (d) => { d.arroz_1kg.peso_kg = -1; }, ['arroz_1kg', 'peso_kg'], 'peso negativo'],
  ['itens', (d) => { delete d.arroz_1kg.peso_kg; }, ['arroz_1kg', 'peso_kg'], 'item sem peso'],
  ['itens', (d) => { d.arroz_1kg.volume_l = null; }, ['arroz_1kg', 'volume_l'], 'item sem volume'],
  ['itens', (d) => { d.arroz_1kg.etiquetas = 'comida'; }, ['arroz_1kg', 'etiquetas'], 'etiquetas fora de lista'],
  ['itens', (d) => { d.arroz_1kg.peso_kgg = 1; }, ['arroz_1kg', 'peso_kgg'], 'campo com o nome digitado errado'],
  ['itens', (d) => { d['Arroz Ótimo'] = copia(d.arroz_1kg); }, ['Arroz Ótimo'], 'id com maiúscula, espaço e acento'],
  ['itens', (d) => { d.arroz_1kg = 'um quilo'; }, ['arroz_1kg'], 'item que não é objeto'],
  ['moveis', (d) => { d.geladeira.alto = 'alta'; }, ['geladeira', 'alto'], 'altura escrita como texto'],
  ['moveis', (d) => { d.geladeira.tam = [1]; }, ['geladeira', 'tam'], 'tamanho com um número só'],
  ['sons', (d) => { d.tiro.alcance = 'longe'; }, ['tiro', 'alcance'], 'alcance escrito como texto'],
  ['sons', (d) => { d.tiro.alcance = -5; }, ['tiro', 'alcance'], 'alcance negativo'],
];
for (const [arquivo, estraga, partes, caso] of CASOS) test(`dado inválido gera mensagem clara: ${caso} em ${arquivo}.json`, async () => {
  const d = copia(dados[arquivo]); estraga(d); const msg = await abrirCom(arquivo, JSON.stringify(d)); assert.ok(msg, `O jogo aceitou calado ${caso} (${arquivo}.json › ${partes.join(' › ')}).`); const linha = msg.split('\n').find((l) => partes.every((p) => l.includes(p))) || msg; const defeito = clara(linha, { arquivo, partes }); assert.equal(defeito, null, `${defeito}. Mensagem: ${linha.slice(0, 300)}`);
});
test('JSON quebrado diz qual arquivo não abre', async () => { const msg = await abrirCom('itens', '{ "arroz": { "peso_kg": 1, }'); assert.ok(msg, 'O jogo aceitou um JSON quebrado.'); assert.match(msg, /itens\.json/, `A mensagem não diz o arquivo: ${msg}`); assert.match(msg, /JSON/, `A mensagem não diz que o JSON está quebrado: ${msg}`); });

/** Acha um número dentro da linha e devolve o caminho até ele. */
function achaNumero(v, caminho = []) { if (typeof v === 'number') return caminho; if (v && typeof v === 'object') for (const k of Object.keys(v)) { const r = achaNumero(v[k], [...caminho, k]); if (r) return r; } return null; }
const poe = (o, caminho, valor) => { const u = caminho.at(-1); let a = o; for (const c of caminho.slice(0, -1)) a = a[c]; a[u] = valor; };
test('todo arquivo de dados tem esquema de verdade: número trocado por texto é recusado em todos', () => {
  const base = new Set(validar(dados)); const cegos = [], vazios = [];
  for (const nome of ARQUIVOS) { const d = copia(dados[nome]); const c = achaNumero(d); if (!Object.keys(d).length) { vazios.push(nome); continue; } if (!c) continue; poe(d, c, 'isto não é número'); const novos = validar({ ...dados, [nome]: d }).filter((e) => !base.has(e)); if (!novos.some((e) => e.includes(`${nome}.json`) && e.includes(c[0]))) cegos.push(`${nome}.json › ${c.join(' › ')}`); }
  assert.ok(ARQUIVOS.length - vazios.length > 5, `Quase todos os arquivos de dados estão vazios (${vazios.length} de ${ARQUIVOS.length}): ${vazios.join(', ')}`);
  assert.deepEqual(cegos, [], `Estes arquivos aceitam texto no lugar de número sem reclamar:\n${cegos.join('\n')}`);
});
test('campo inventado é recusado em todo arquivo de dados', () => {
  const base = new Set(validar(dados)); const cegos = [];
  for (const nome of ARQUIVOS) { const d = copia(dados[nome]); const id = Object.keys(d)[0]; if (!id) continue; const alvo = d[id] && typeof d[id] === 'object' && !Array.isArray(d[id]) ? d[id] : d; alvo.campo_inventado_na_prova = 'x'; if (!validar({ ...dados, [nome]: d }).some((e) => !base.has(e) && e.includes('campo_inventado_na_prova'))) cegos.push(nome); }
  assert.deepEqual(cegos, [], `Nestes arquivos um campo digitado errado passa sem aviso: ${cegos.join(', ')}`);
});
test('os dados das fases 0 a 3 existem e todo nome tem texto em português', () => {
  const precisa = ['itens', 'receitas', 'loot', 'moveis', 'sons', 'climas', 'partes', 'ferimentos', 'doencas', 'profissoes', 'tracos', 'habilidades', 'opcoes', 'balance/corpo', 'balance/itens']; const vazios = precisa.filter((n) => !Object.keys(dados[n] || {}).length); assert.deepEqual(vazios, [], `Arquivos de dados ainda vazios: ${vazios.join(', ')}`);
  const sem = []; for (const n of precisa) for (const [id, l] of Object.entries(dados[n])) if (typeof l?.nome === 'string' && !temTexto(l.nome)) sem.push(`${n}.json › ${id} › ${l.nome}`); assert.deepEqual(sem.slice(0, 20), [], `${sem.length} nome(s) sem texto em locale/pt_BR.`);
});

// ---- comandos, sementes, passo fixo ---------------------------------------------------------------------------------
test('comando desconhecido ou impossível é recusado com motivo e não muda nada', async () => {
  const sim = await patio({ x: 20.5, z: 40.5 }); const negados = []; sim.eventos.em('comando:negado', (e) => negados.push(e)); const antes = sim.salvar(); const porta = sim.mundo.abertura(12, 33, 0, 2);
  const a = sim.comandos.executar('NaoExisteEsteComando', {}), b = sim.comandos.executar('AbrirPorta', { obj: porta }); assert.equal(a.ok, false); assert.ok(a.motivo, 'Comando desconhecido foi negado sem dizer por quê.'); assert.equal(b.ok, false, 'Abriu uma porta a 10 metros de distância.'); assert.match(b.motivo || '', /longe/i, `O motivo não explica a distância: "${b.motivo}"`); assert.equal(negados.length, 2, 'A tela não foi avisada (evento comando:negado).');
  const d = diferencas(antes, sim.salvar(), { pular: (c) => c === 'cabecalho.quando' }); assert.deepEqual(d, [], 'Um comando recusado mudou o jogo.');
});
test('a mesma semente e as mesmas vontades dão exatamente o mesmo jogo', async () => {
  const jogar = async (semente) => { const s = await patio({ semente, opcoes: { minutosPorDia: 24 } }); s.jogador.querer.x = 0.4; s.jogador.querer.z = 1; segundos(s, 4); s.jogador.querer.x = s.jogador.querer.z = 0; minutos(s, 180); const d = s.salvar(); delete d.cabecalho.quando; return d; };
  const a = await jogar('igual'), b = await jogar('igual'); assert.deepEqual(diferencas(a, b), [], 'Dois jogos com a mesma semente e os mesmos comandos acabaram diferentes.');
});
test('nenhuma regra depende do FPS: 20, 60 e 144 quadros por segundo dão o mesmo resultado', async () => {
  const jogar = async (fps) => { const s = await patio({ x: 20.5, z: 46.5, semente: 'fps' }); const andar = (seg, x, z, correr) => { Object.assign(s.jogador.querer, { x, z, correr }); for (let i = 0, n = Math.round(seg * fps); i < n; i++) s.avancar(1 / fps); }; andar(4, 1, 0, false); andar(5, 0.7, 0.7, true); andar(1, 0, 0, false); return { x: s.jogador.x, z: s.jogador.z, min: s.tempo.minutos }; };
  const [a, b, c] = [await jogar(20), await jogar(60), await jogar(144)]; for (const [fps, o] of [[20, a], [144, c]]) { assert.ok(Math.hypot(o.x - b.x, o.z - b.z) < 0.15, `A ${fps} FPS o jogador parou em ${o.x.toFixed(2)},${o.z.toFixed(2)}; a 60 FPS, em ${b.x.toFixed(2)},${b.z.toFixed(2)}.`); assert.ok(Math.abs(o.min - b.min) < 0.05, `A ${fps} FPS o relógio andou diferente: ${o.min} contra ${b.min}.`); }
});
test('1 dia de jogo dura 60 minutos reais por padrão e a duração é configurável', async () => {
  const a = await patio({ opcoes: { ...CALMO } }), b = await patio({ opcoes: { ...CALMO, minutosPorDia: 120 } }); const m0 = a.tempo.minutos; for (const s of [a, b]) for (let i = 0; i < 25 * 60; i++) s.avancar(1 / 60);
  assert.ok(Math.abs(a.tempo.minutos - m0 - 10) < 0.05, `25 s reais deviam dar 10 minutos de jogo, deram ${(a.tempo.minutos - m0).toFixed(2)}.`); assert.ok(Math.abs(b.tempo.minutos - m0 - 5) < 0.05, `Com dia de 120 minutos, 25 s reais deviam dar 5 minutos, deram ${(b.tempo.minutos - m0).toFixed(2)}.`);
});
test('a velocidade 5x e 20x anda mais rápido e qualquer ameaça volta para 1x', async () => {
  const s = await patio(); for (const v of [5, 20]) { s.mudarVelocidade(v); const m = s.tempo.minutos; for (let i = 0; i < 120; i++) s.avancar(1 / 60); const deu = s.tempo.minutos - m; assert.ok(Math.abs(deu - (2 * v) / 2.5) < 0.4, `Em ${v}x, 2 s reais deviam dar ${(2 * v) / 2.5} minutos de jogo, deram ${deu.toFixed(2)}.`); }
  s.eventos.emitir('ameaca', { ser: s.jogador }); assert.equal(s.velocidade, 1, 'Apareceu uma ameaça e o jogo continuou acelerado.');
});
test('simulação e núcleo não tocam em página, three.js, relógio do computador nem sorteio solto', () => {
  const ruins = []; for (const pasta of ['core', 'world', 'sim', 'actors']) for (const f of fs.readdirSync(path.join(RAIZ, 'jogo', pasta), { recursive: true })) { if (!String(f).endsWith('.js')) continue; const nome = `${pasta}/${String(f).replaceAll('\\', '/')}`; if (['core/texto.js', 'core/armazem.js', 'world/operario.js', 'world/geradores.js'].includes(nome)) continue; const c = fs.readFileSync(path.join(RAIZ, 'jogo', pasta, String(f)), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1'); for (const [re, oque] of [[/Math\.random/, 'Math.random'], [/\bdocument\.\w/, 'document'], [/\bwindow\.\w/, 'window'], [/three/, 'three.js'], [/performance\.now/, 'performance.now']]) if (re.test(c)) ruins.push(`${nome}: ${oque}`); if (/Date\.now/.test(c) && nome !== 'sim/simulacao.js') ruins.push(`${nome}: Date.now`); }
  assert.deepEqual(ruins, [], 'Estes arquivos quebram a regra de rodar sem janela e com semente.');
});
