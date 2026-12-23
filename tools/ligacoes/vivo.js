// Parte viva do fiscal: monta o jogo sem janela, num processo à parte, e conta o que está ligado de verdade.
//   node tools/ligacoes/vivo.js <raiz do projeto>   → última linha da saída: JSON com o que achou
// Nada daqui conserta ou muda o projeto: só importa, liga, anda um pouco e pergunta.
import fs from 'node:fs'; import path from 'node:path'; import { registerHooks } from 'node:module'; import { pathToFileURL, fileURLToPath } from 'node:url';
const raiz = path.resolve(process.argv[2]); const jogo = path.join(raiz, 'jogo'); const base = pathToFileURL(raiz + path.sep).href; const inicio = Date.now(); const LIMITE = Number(process.env.FISCAL_VIVO_MS) || 150000;
registerHooks({ resolve: (alvo, ctx, segue) => (alvo.startsWith('/') && !/^\/[a-z]:/i.test(alvo) ? { url: pathToFileURL(path.join(jogo, alvo)).href, shortCircuit: true } : segue(alvo, ctx)) });
for (const m of ['log', 'info', 'warn', 'error', 'debug']) console[m] = () => {};
const s = { ligou: false, erros: [], comandos: [], ouvintes: [], emitidos: {}, sistemas: {}, interacoes: [], falhas: [], faltando: [], modelos: {}, modelosRuins: [], tempos: {}, ms: 0 };
const vai = async (rel) => import(pathToFileURL(path.join(jogo, rel)).href); const curto = (e) => String(e?.message || e).split('\n')[0].slice(0, 240);
/** Arquivo e linha de quem chamou, pulando os arquivos de base. */
const deOnde = (pula, e = new Error()) => { for (const l of (e.stack || '').split('\n').slice(1)) { const m = /(file:\/\/\/[^)]+?):(\d+):\d+\)?$/.exec(l); if (!m || !m[1].startsWith(base)) continue; const c = path.relative(raiz, fileURLToPath(m[1])).replaceAll('\\', '/'); if (!c.startsWith('tools/') && !pula.some((p) => c.endsWith(p))) return { arquivo: c, linha: +m[2] }; } return { arquivo: '', linha: 0 }; };
const estourou = () => Date.now() - inicio > LIMITE;

async function modelos() {
  const pasta = path.join(jogo, 'render/modelos'); if (!fs.existsSync(pasta)) return;
  for (const f of fs.readdirSync(pasta).filter((n) => n.endsWith('.js')).sort()) {
    let m; try { m = await vai(`render/modelos/${f}`); } catch (e) { s.modelosRuins.push({ arquivo: `jogo/render/modelos/${f}`, id: f, erro: `não importa: ${curto(e)}` }); continue; }
    for (const [id, fn] of Object.entries(m.MODELOS || {})) { s.modelos[id] ??= `jogo/render/modelos/${f}`; if (estourou()) continue; try { const r = typeof fn === 'function' ? fn(0) : fn; const l = [r].flat().filter(Boolean); if (!l.length) throw new Error('devolveu nada'); } catch (e) { s.modelosRuins.push({ arquivo: `jogo/render/modelos/${f}`, id, erro: curto(e) }); } }
  }
}
async function simulacao() {
  const { Comandos } = await vai('core/comandos.js'); const { Eventos } = await vai('core/eventos.js'); const { carregarDados } = await vai('core/dados.js'); const texto = await vai('core/texto.js');
  const registrar = Comandos.prototype.registrar; Comandos.prototype.registrar = function (nome, def) { const o = deOnde(['core/comandos.js']); if (def && typeof def.executar !== 'function') s.erros.push({ ...o, texto: `o comando ${nome} foi registrado sem a função executar` }); s.comandos.push({ nome, ...o }); return registrar.call(this, nome, def); };
  const em = Eventos.prototype.em; Eventos.prototype.em = function (nome, fn) { s.ouvintes.push({ nome, ...deOnde(['core/eventos.js']) }); return em.call(this, nome, fn); };
  const ler = async (c) => fs.promises.readFile(path.join(jogo, c), 'utf8'); const dados = await carregarDados(ler, { conferir: false }); await texto.carregarTextos(ler);
  const { Simulacao } = await vai('sim/simulacao.js'); const { gerarPatio, PATIO } = await vai('world/geracao/patio.js'); const semente = 'fiscal';
  const sim = new Simulacao({ dados, semente, opcoes: {}, gerador: { agora: (sx, sz) => gerarPatio({ semente, dados, mapas: null }, sx, sz) } }); await sim.comecar({ pessoa: { nome: 'Fiscal' }, lugar: PATIO }); s.ligou = true;
  const membros = (o) => { const l = new Set(); for (let q = o; q && q !== Object.prototype; q = Object.getPrototypeOf(q)) for (const n of Object.getOwnPropertyNames(q)) if (n !== 'constructor') l.add(n); return [...l]; };
  for (const n of [...(sim.nomes || []), 'jogador', 'mundo', 'nav', 'tempo', 'comandos', 'eventos']) if (sim[n]) s.sistemas[n] = membros(sim[n]);
  s.tempos.montar = Date.now() - inicio; const ate = Date.now() + 8000; for (let i = 0; i < 300 && Date.now() < ate; i++) sim.passo(1 / 60); for (let i = 0; i < 3000 && Date.now() < ate; i++) sim.passo(1 / 15);   // 5 s no passo normal e mais de uma hora de jogo no acelerado
  s.tempos.andar = Date.now() - inicio; s.minutosDeJogo = sim.tempo?.minutos ?? null;
  // O que cada coisa do mundo oferece: põe um de cada móvel ao lado da pessoa e pergunta.
  const j = sim.jogador; j.vivo = true; const x = Math.floor(j.x) + 1, z = Math.floor(j.z); const guardados = new Map();
  const perguntar = (alvo, id) => { for (const fonte of sim.interacoes.fontes) { let l; try { l = fonte(sim, alvo); } catch (e) { const o = deOnde([], e); const c = `${o.arquivo}:${o.linha}:${curto(e)}`; if (!guardados.has(c)) guardados.set(c, { ...o, id, erro: curto(e), quantos: 0 }); guardados.get(c).quantos++; continue; } for (const o of l || []) if (o) s.interacoes.push({ alvo: id, comando: o.comando, texto: typeof o.texto === 'string' ? o.texto : null }); } };
  for (const [tipo, m] of Object.entries(dados.moveis)) { if (estourou()) break; const naParede = m.marcas?.some((q) => q === 'porta' || q === 'janela'); for (const estado of [{}, { aberta: true, ligado: true }, { trancada: true, tabuas: 1 }, { quebrada: true, vida: 0 }]) { let o; try { o = sim.mundo.por({ tipo, x, z, k: j.k, ...(naParede ? { lado: 3 } : {}), ...estado }); } catch { break; } perguntar({ tipo: 'objeto', obj: o }, `móvel ${tipo}`); sim.mundo.tirar(o); } }
  perguntar({ tipo: 'celula', x, z, k: j.k }, 'chão');
  for (const lista of ['serenados', 'npcs', 'animais']) for (const ser of (sim[lista]?.lista || []).slice(0, 40)) perguntar({ tipo: 'ser', ser }, `ser ${ser.especie || ser.tipo || lista}`);
  for (const v of (sim.veiculos?.lista || []).slice(0, 40)) perguntar({ tipo: 'veiculo', veiculo: v }, `veículo ${v.modelo}`);
  for (const tipo of Object.keys(dados.itens)) { if (estourou()) break; let item; try { item = sim.itens.criar(tipo); } catch (e) { const o = deOnde([], e); guardados.set(`criar${curto(e)}`, { ...o, id: `item ${tipo}`, erro: `criar: ${curto(e)}`, quantos: 1 }); continue; } perguntar({ tipo: 'item', item, onde: 'bolsos' }, `item ${tipo}`); if (typeof sim.itens.acoes === 'function') try { for (const o of sim.itens.acoes(item, 'bolsos') || []) s.interacoes.push({ alvo: `item ${tipo}`, comando: o.comando, texto: typeof o.texto === 'string' ? o.texto : null }); } catch (e) { const o = deOnde([], e); const c = `acoes${o.linha}${curto(e)}`; if (!guardados.has(c)) guardados.set(c, { ...o, id: `item ${tipo}`, erro: curto(e), quantos: 0 }); guardados.get(c).quantos++; } }
  s.tempos.perguntar = Date.now() - inicio; s.interacoesRuins = [...guardados.values()]; s.emitidos = { ...sim.eventos.contagem }; s.falhas = (sim.falhas || []).map((f) => ({ sistema: f.sistema, metodo: f.metodo, vezes: f.vezes, erro: curto(f.erro), ...deOnde([], f.erro) })); s.faltando = [...(texto.faltando || [])]; s.comandosVivos = [...sim.comandos.lista.keys()];
}
try { await simulacao(); } catch (e) { s.erros.push({ ...deOnde([], e), fatal: !s.ligou, texto: curto(e) }); }
try { await modelos(); } catch (e) { s.erros.push({ ...deOnde([], e), texto: `modelos: ${curto(e)}` }); }
s.estourou = estourou(); s.ms = Date.now() - inicio; const vistos = new Map(); for (const o of s.interacoes) { const c = `${o.comando}|${o.texto}`; if (!vistos.has(c)) vistos.set(c, o); } s.interacoes = [...vistos.values()];
process.stdout.write(`\n${JSON.stringify(s)}\n`, () => process.exit(0));
