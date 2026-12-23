// Pedaços usados por mais de um arquivo de prova (os arquivos se dividem para rodar em paralelo e caber em 50 s).
import { roteiro, confere, S, Falha, dorme } from './apoio.js';
const combina = (alvo, e) => (alvo.nome || alvo).test(e.nome) && (!alvo.papel || alvo.papel.includes(e.papel));

/** Vai do menu até a tela que contém algum destes alvos, avançando pela criação. Devolve os que achou. */
export async function ateATela(v, alvos, { passos = 8, preparar } = {}) {
  await v.menu(); await v.clicar(S.menu.novo); const telas = [];
  for (let i = 0; i < passos; i++) { await dorme(150); if ((await v.estado()) !== 'menu') break; const l = await v.olhar(); const a = l.filter((e) => alvos.some((x) => combina(x, e))); if (a.length) return a; telas.push((await v.ler(() => window.__qa.titulos()))[0] || '(sem título)'); if (preparar) await preparar(v); const ir = (await v.ver(S.avancar, { ms: 300, todos: true })).filter((e) => !e.desligado && !S.menu.novo.nome.test(e.nome)).at(-1); if (!ir) break; await v.clicarEm(ir); await dorme(200); }
  throw new Falha(`nenhuma tela da criação oferece ${alvos.map((a) => `/${(a.nome || a).source}/`).slice(0, 4).join(', ')}. Telas vistas: ${telas.join(' → ') || 'nenhuma'}. Clicáveis agora: ${(await v.olhar()).map((e) => e.nome.slice(0, 30)).slice(0, 15).join(', ')}`);
}

/** Cada lugar de início abre um mundo na região que o nome promete. fatia i de n. */
export async function lugares(i, n) {
  const r = roteiro(`Novo mundo: lugares de início (parte ${i + 1} de ${n})`, { limite: 47 }); const meus = S.lugares.filter((_, a) => a % n === i);
  if (i === 0) r.prova('a tela oferece o Planalto, a Serra e o Litoral, e as duas favelas (prompt, 3.2 e 3.6)', async (v) => { const l = await ateATela(v, S.lugares.map((x) => ({ nome: x.nome, papel: ['button', 'option', 'radio', 'tab', 'clicavel', 'menuitem', 'link', 'checkbox'] }))); const tem = (id) => l.some((e) => S.lugares.find((x) => x.id === id).nome.test(e.nome)); const falta = [['morro', 'Morro da Alvorada'], ['chapada', 'Sol da Chapada']].filter(([id]) => !tem(id)).map((x) => x[1]); if (!['superquadras', 'satelite', 'esplanada'].some(tem)) falta.push('um lugar do Planalto'); if (!['serra', 'rural'].some(tem)) falta.push('um lugar da Serra'); if (!['orla', 'suburbio', 'centro'].some(tem)) falta.push('um lugar do Litoral'); confere(!falta.length, 'todos esses lugares na lista', `falta ${falta.join(', ')}; há: ${l.map((e) => e.nome.slice(0, 30)).join(', ')}`); await v.pagina.reload(); });
  for (const lugar of meus) r.prova(`começar em /${lugar.nome.source}/ acorda na região certa, com chão, teto e sem susto`, async (v) => {
    if ((await v.estado()) !== 'menu') { await v.pagina.reload(); await v.menu(); } await v.novoMundo({ lugar: { nome: lugar.nome }, nome: `Prova ${lugar.id}` });
    const d = await v.ler(async () => { const s = window.jogo.sim, j = s.jogador, m = s.mundo; const { REGIOES } = await import('/world/tabelas.js'); const r = new Uint8Array(await (await fetch('/assets/mapa/regioes.bin')).arrayBuffer()); const perto = {}; for (let b = -50; b <= 50; b += 2) for (let a = -50; a <= 50; a += 2) { const x = Math.floor(j.x / 4) + a, z = Math.floor(j.z / 4) + b; if (x < 0 || z < 0 || x >= 1536 || z >= 1024) continue; const nome = REGIOES[r[z * 1536 + x]], d = Math.hypot(a, b) * 4; if (!(perto[nome] <= d)) perto[nome] = Math.round(d); } return { vivo: j.vivo, x: Math.round(j.x), z: Math.round(j.z), k: j.k, chao: m.altura(j.x, j.z, j.k), solido: m.solido(Math.floor(j.x), Math.floor(j.z), j.k), dentro: !!m.comodo(j.x, j.z, j.k), perto, hora: s.tempo.relogio, serenadoColado: s.serenados.lista.some((q) => q.vivo && Math.hypot(q.x - j.x, q.z - j.z) < 3) }; });
    confere(d.vivo && Number.isFinite(d.chao) && !d.solido, 'pessoa viva, em pé sobre chão livre', d); const dist = Math.min(...lugar.regioes.map((x) => d.perto[x] ?? 9999)); confere(dist <= 100, `acordar a até 100 m de ${lugar.regioes.join(' ou ')}`, `em ${d.x}, ${d.z}, a ${dist === 9999 ? 'mais de 200' : dist} m; por perto: ${JSON.stringify(d.perto)}`); confere(d.dentro, 'acordar dentro de uma casa', `ao relento em ${d.x}, ${d.z}`); confere(!d.serenadoColado, 'nenhum serenado a menos de 3 m na hora de acordar', d);
  });
  await r.rodar();
}

/** Predefinição escolhida na tela vale na simulação. */
export async function predefinicoes(ids) {
  const r = roteiro(`Novo mundo: predefinições (${ids.join(', ')})`, { limite: 47 }); const lidas = {};
  for (const id of ids) r.prova(`"${id.replace(/_/g, ' ')}" abre um mundo com as regras dela`, async (v) => {
    if ((await v.estado()) !== 'menu') { await v.pagina.reload(); await v.menu(); } await v.novoMundo({ predefinicao: S.predefinicoes[id], nome: `Prova ${id}` }); const { o, d } = await v.ler(() => ({ o: window.jogo.sim.opcoes || {}, d: { dia: window.jogo.sim.tempo.segundosPorMinuto, mes: window.jogo.sim.tempo.data.mes } })); lidas[id] = o; const n = (c) => o[c] ?? 1;
    if (id === 'vida_dura') { confere(d.dia === 2.5, '1 minuto do jogo = 2,5 segundos reais (prompt, seção 4)', `${d.dia} s`); confere(d.mes === 6, 'começar em junho, na seca', `mês ${d.mes}`); confere(n('populacao') === 1, 'população normal (1) no padrão', o); confere(!o.banheiro || o.banheiro === 'desligado', 'banheiro desligado de fábrica (prompt, 5.7)', o.banheiro); }
    if (id === 'primeira_viagem') confere(n('populacao') < 1 || n('velocidade_serenados') < 1 || n('saque') > 1, 'um mundo acessível: menos serenados, mais lentos ou mais saque que o normal', o);
    if (id === 'sem_choro') confere(n('populacao') > 1 && (n('saque') < 1 || n('resistencia_serenados') > 1 || n('velocidade_serenados') > 1), 'um mundo brutal: mais serenados e menos saque, ou serenados mais fortes', o);
    if (id === 'construcao') confere(n('populacao') <= 0.5, 'poucas ameaças: no máximo metade da população normal', o);
  });
  r.prova('a predefinição já escolhida quando a tela abre é Vida Dura (prompt, seção 21)', async (v) => { await v.pagina.reload(); const l = await ateATela(v, Object.values(S.predefinicoes)); confere(l.length >= 4, 'as quatro predefinições na mesma tela', l.map((e) => e.nome.slice(0, 30))); const m = l.filter((e) => e.marcado); confere(m.length === 1 && S.predefinicoes.vida_dura.nome.test(m[0].nome), 'Vida Dura marcada (aria-checked, aria-selected ou aria-pressed)', m.map((e) => e.nome).join(', ') || 'nenhuma marcada'); });
  if (ids.length > 1) r.prova('as predefinições não são iguais entre si', async () => { const l = Object.entries(lidas); confere(l.length === ids.length, `ler as opções de ${ids.length} mundos`, `${l.length} abriram`); confere(new Set(l.map(([, o]) => JSON.stringify(o))).size === l.length, 'opções diferentes em cada uma', lidas); });
  await r.rodar();
}
