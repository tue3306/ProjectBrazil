// Tabela "Modificadores da qualidade do sono" da seção 5.1, parte 2: o que a pessoa leva para a cama.
import test from 'node:test';
import { assert, dados, minutos, dar, consumir, tentar, nivelDe, SEM_FOME, ateHora } from './apoio_fases.js'; import { conforto, noite, perto, quarto, pegarNoSono, medir } from './apoio_sono.js';
let ok = null, falhou = null; try { ok = await conforto(); } catch (e) { falhou = e; } const base = () => { if (falhou) throw falhou; return ok; };
const f2 = (v) => (Number.isFinite(v) ? v.toFixed(2) : 'não deu para medir'); const conta = (n) => `${n.acordou ? ` Acordou no meio: ${n.acordou.motivo}.` : ''} Motivos dados: "${n.motivos || 'nenhum'}".`;
const explica = (n, re, oque) => assert.match(n.motivos, re, `A noite rendeu ${f2(n.q)} por causa de ${oque} e o jogo não disse isso. Motivos dados: "${n.motivos || 'nenhum'}".`);
/** Uma linha da tabela: fator medido contra a noite boa. */
const linha = (n, [a, b], oque) => { const f = n.q / base().q; assert.ok(f >= a && f <= b, `Dormir com ${oque} devia render ${a === b ? a : `de ${a} a ${b}`} do normal, rendeu ${f2(f)} (${f2(n.q)} contra ${f2(base().q)}).${conta(n)}`); return f; };
const machucar = (sim, gravidade) => { const tipo = Object.keys(dados.ferimentos).find((t) => /contus/.test(t)) ?? 'contusao'; sim.saude.ferir(sim.jogador, { tipo, gravidade, origem: 'prova' }); minutos(sim, 1); assert.ok(sim.saude.dor() > 0.05, `Uma contusão de gravidade ${gravidade} não dói: saude.dor() = ${sim.saude.dor()}.`); };

test('dor: 0,60 a 0,95, pior quanto mais dói, e a pessoa diz que foi a dor', async () => {
  const b = base(); const [leve, forte] = [await noite({ temp: b.temp, deitando: ({ sim }) => machucar(sim, 0.35) }), await noite({ temp: b.temp, deitando: ({ sim }) => { machucar(sim, 1); machucar(sim, 1); } })]; linha(leve, [0.58, 0.97], 'dor leve'); linha(forte, [0.58, 0.97], 'dor forte'); assert.ok(forte.q <= leve.q, `Dor forte rendeu mais (${f2(forte.q)}) que dor leve (${f2(leve.q)}).`); explica(forte, /dor\b|doe|doí|doendo|machuc|lateja/i, 'dor');
});
for (const [id, re] of [['sede', /sede|água|boca seca|garganta/i], ['fome', /fome|estômago|barriga|vazi/i]]) test(`${id} forte: 0,80, e a pessoa diz que foi a ${id}`, async () => {
  const b = base(); const lab = await quarto({ temp: b.temp, opcoes: { ...SEM_FOME, [id]: 4 } }); const { sim } = lab; ateHora(sim, 21); minutos(sim, 40 * 60, { aCada: (s) => nivelDe(s, id).nivel >= 3 || !s.jogador.vivo }); assert.ok(sim.jogador.vivo && nivelDe(sim, id).nivel >= 3, `Com ${id} em 4x e sem consumir nada, a ${id} não chegou ao nível forte (3): está em ${nivelDe(sim, id).nivel} às ${sim.tempo.relogio} do dia ${sim.tempo.dia}.`);
  sim.opcoes[id] = 0.05; pegarNoSono(lab); const n = medir(lab); tentar(sim, 'Acordar'); minutos(sim, 1); n.motivos = (sim.sono.ultimaNoite?.motivos ?? []).join(' '); const f = n.q / b.q; assert.ok(perto(f, 0.8, 0.03), `Dormir com ${id} forte devia render 0,80 do normal, rendeu ${f2(f)}.${conta(n)}`); explica(n, re, id);
});
test('estresse ou pânico recente: 0,70 a 0,95', async () => {
  const b = base(); const n = await noite({ temp: b.temp, deitando: ({ sim }) => { sim.mente.abalar({ panico: 0.9, estresse: 0.8, motivo: 'susto da prova' }); } }); linha(n, [0.68, 0.97], 'susto e estresse'); explica(n, /medo|susto|nervos|estress|tens[oã]|cabeça|pânico|preocup|pesadelo/i, 'estresse');
});
test('roupa molhada: 0,75', async () => {
  const b = base(); const molhar = ({ sim }) => sim.corpo.molhar(1); const n = await noite({ temp: b.temp, antes: ({ sim }) => { for (const tipo of ['camiseta', 'calca_jeans']) { const slot = dados.itens[tipo].veste; if (!sim.jogador.vestindo[slot]) { const r = tentar(sim, 'Vestir', { item: dar(sim, tipo) }); assert.ok(r.ok, `Não consegui vestir ${tipo}: ${r.motivo}`); } } }, deitando: molhar, durante: (lab, m) => { if (m % 10 === 0) molhar(lab); } });
  linha(n, [0.7, 0.775], 'roupa molhada (0,75, com folga se der frio)'); explica(n, /molhad|encharcad|úmid/i, 'roupa molhada');
});
test('cafeína nas últimas 6 h: 0,85 e demora mais a pegar no sono; 7 h antes já não conta', async () => {
  const b = base(); const cafe = (sim) => consumir(sim, dar(sim, 'cafe_coado')); const tarde = await noite({ temp: b.temp, antes: ({ sim }) => cafe(sim) }); linha(tarde, [0.825, 0.875], 'café tomado às 21h30'); explica(tarde, /café|cafeína|ligad/i, 'café'); assert.ok(tarde.latencia > b.latencia, `Com café demorou ${tarde.latencia} min para dormir; sem café, ${b.latencia} min.`);
  const lab = await quarto({ temp: b.temp }); ateHora(lab.sim, 15.5); cafe(lab.sim); ateHora(lab.sim, 23); pegarNoSono(lab); const cedo = medir(lab); assert.ok(perto(cedo.q / b.q, 1, 0.025), `Café tomado 7 h antes de deitar ainda estraga o sono: rendeu ${f2(cedo.q / b.q)} do normal.`);
});
test('álcool: adormece antes, mas rende 0,80', async () => {
  const b = base(); const n = await noite({ temp: b.temp, antes: ({ sim }) => { ateHora(sim, 22.4); for (let i = 0; i < 2; i++) consumir(sim, dar(sim, 'cerveja')); } }); linha(n, [0.775, 0.825], 'álcool'); assert.ok(n.latencia < b.latencia || b.latencia <= 2, `Bebeu e não dormiu mais rápido: ${n.latencia} min contra ${b.latencia} min.`); explica(n, /beb|álcool|cerveja|cacha/i, 'álcool');
});
test('tudo de ruim junto não passa do limite: a qualidade nunca cai abaixo de 0,30', async () => {
  base(); const ruim = ({ sim }) => { sim.corpo.molhar(1); }; const n = await noite({ local: null, temp: 5, deitando: (lab) => { machucar(lab.sim, 1); machucar(lab.sim, 1); lab.sim.mente.abalar({ panico: 0.9, estresse: 0.9, motivo: 'prova' }); ruim(lab); }, durante: (lab, m) => { if (m % 10 === 0) ruim(lab); } }); assert.ok(n.q >= 0.27 && n.q <= 0.36, `No chão, molhado, com frio, dor e medo a conta passaria do piso; o prompt para em 0,30 e o jogo rendeu ${f2(n.q)}.${conta(n)}`);
});
