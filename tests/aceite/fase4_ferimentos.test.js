// Fase 4, seção 6: corpo por partes, dez tipos de ferimento, e cada um evolui: aberto, limpo, coberto, infectado, cicatrizando, cicatriz.
import test from 'node:test';
import assert from 'node:assert/strict';
import { rodar, semFalhas } from '../apoio.js';
import { patio, climaFixo, quadroDoCorpo, ferimentos, semAcento, avancarSo, fazer, num, dist, relogio, PASSO } from './fase4_5_ajuda.js';

const TIPOS = ['arranhao', 'corte', 'perfuracao', 'mordida', 'queimadura', 'contusao', 'entorse', 'fratura', 'bolha', 'corpo_estranho'];
const PARTES = ['cabeca', 'pescoco', 'torax', 'abdome', 'braco', 'mao', 'coxa', 'perna', 'pe'];
const CORPO = ['saude', 'infeccao', 'mente'], DIA_CURTO = { minutosPorDia: 6, letalidade: 'desligada' };
const SEIS = [['cicatrizando', /cicatrizando/], ['cicatriz', /cicatriz/], ['infectado', /infec|inflam/], ['coberto', /cobert|enfaix/], ['limpo', /limp/], ['aberto', /abert/]];
const estado = (f) => (f ? SEIS.find(([, r]) => r.test(semAcento(f.estado)))?.[0] ?? `"${f.estado}"` : 'sumiu');
const ferida = (sim, id) => ferimentos(sim).find((f) => f.id === id);
async function ferido(semente, f, extra = {}) { const sim = await patio({ semente, opcoes: { ...DIA_CURTO, ...extra } }); climaFixo(sim, { umidade: 0.4 }); const w = sim.saude.ferir(sim.jogador, { origem: 'prova', ...f }); assert.ok(w, `saude.ferir(${f.tipo}) num corpo sem roupa devolveu ${w}.`); const l = ferimentos(sim); assert.equal(l.length, 1, `Um ferimento devia aparecer em saude.quadro(); apareceram ${l.length}.`); return { sim, id: l[0].id }; }
function tratar(sim, id, metodo) {
  const f = ferida(sim, id); if (!f) return { ok: false, motivo: 'o ferimento sumiu do quadro' }; const t = (f.tratamentos || []).find((x) => x.metodo === metodo && !x.motivo); if (!t) return { ok: false, motivo: (f.tratamentos || []).find((x) => x.metodo === metodo)?.motivo ?? `o quadro não oferece "${metodo}" (oferece ${(f.tratamentos || []).map((x) => x.metodo)})` };
  const r = fazer(sim, 'TratarFerida', { ferimento: f.id, metodo, item: t.item }); return r.ok ? r : fazer(sim, 'TratarFerida', { ferimento: f, metodo, item: t.item });
}
const maleta = (sim) => { for (const [tipo, qtd] of [['gaze_esteril', 6], ['bandagem', 6], ['antisseptico', 2], ['esparadrapo', 2], ['tala', 1], ['kit_sutura', 1], ['pano_limpo', 3], ['sabao', 1]]) sim.itens.dar(sim.itens.criar(tipo, { qtd })); };

test('o corpo tem as nove regiões do prompt, cada uma com dor, proteção e umidade', async () => { const sim = await patio(); const p = quadroDoCorpo(sim).partes; const nomes = p.map((x) => semAcento(`${x.id} ${x.nome}`).split(/[^a-z]+/)); for (const q of PARTES) assert.ok(nomes.some((n) => n.includes(q)), `Falta a parte "${q}" na tela do corpo; há: ${p.map((x) => x.id)}.`); for (const x of p) assert.ok('protecao' in x && 'molhada' in x && 'dor' in x && Array.isArray(x.ferimentos), `Parte ${x.id} sem dor, protecao, molhada ou ferimentos: ${JSON.stringify(x).slice(0, 200)}.`); });
test('os dez tipos de ferimento existem, começam abertos e doem', async () => {
  const erros = []; for (const tipo of TIPOS) { const sim = await patio({ semente: tipo }); const w = sim.saude.ferir(sim.jogador, { parte: 'perna_e', tipo, gravidade: 0.5, origem: 'prova' }); const f = ferimentos(sim).find((x) => x.tipo === tipo); if (!w || !f) { erros.push(`${tipo}: não apareceu na tela do corpo`); continue; } if (estado(f) !== 'aberto') erros.push(`${tipo}: começou "${f.estado}" em vez de aberto`); if (!f.nome || !f.frase) erros.push(`${tipo}: sem nome ou frase para o jogador ler`); rodar(sim, 5, PASSO); if (!(sim.saude.dor() > 0)) erros.push(`${tipo}: não dói`); semFalhas(sim, 'saude'); } assert.deepEqual(erros, [], erros.join('\n'));
});
test('corte tratado percorre aberto → limpo → coberto → cicatrizando → cicatriz', async () => {
  const { sim, id } = await ferido('tratado', { parte: 'braco_e', tipo: 'corte', gravidade: 0.5 }); maleta(sim); const caminho = [estado(ferida(sim, id))]; const anota = () => { const e = estado(ferida(sim, id)); if (e !== caminho.at(-1)) caminho.push(e); };
  for (const m of ['limpar', 'curativo']) { const r = tratar(sim, id, m); assert.equal(r.ok, true, `TratarFerida "${m}" com maleta cheia foi negado: "${r.motivo}". Caminho até aqui: ${caminho.join(' → ')}.`); anota(); }
  for (let h = 0; h < 24 * 30 && !['cicatriz', 'sumiu'].includes(caminho.at(-1)); h++) { avancarSo(sim, CORPO, 60); anota(); if (h % 24 === 23 && tratar(sim, id, 'trocar').ok) anota(); }
  const sem = caminho.filter((e, i) => caminho.indexOf(e) === i); assert.deepEqual(sem.slice(0, 5), ['aberto', 'limpo', 'coberto', 'cicatrizando', 'cicatriz'], `Caminho visto em até 30 dias: ${caminho.join(' → ')}.`);
});
test('corte sujo e largado infecciona; limpo e coberto, não', async () => {
  const crono = relogio(40); let largado = 0, cuidado = 0; const N = 10; for (let i = 0; i < N; i++) for (const cuida of [false, true]) {
    const { sim, id } = await ferido(`sujo${i}`, { parte: 'coxa_d', tipo: 'corte', gravidade: 0.5, sujo: 1 }); if (cuida) { maleta(sim); for (const m of ['limpar', 'curativo']) assert.equal(tratar(sim, id, m).ok, true, `Não deu para tratar com "${m}" de maleta cheia.`); } let infectou = false; for (let h = 0; h < 24 * 6 && !infectou && sim.jogador.vivo; h++) { avancarSo(sim, CORPO, 60); if (cuida && h % 24 === 23) tratar(sim, id, 'trocar'); infectou = estado(ferida(sim, id)) === 'infectado'; } if (infectou) cuida ? cuidado++ : largado++; crono.confere('os cortes sujos');
  }
  assert.ok(largado >= 5, `Corte sujo sem cuidado devia infeccionar na maioria das vezes em 6 dias; infeccionou em ${largado} de ${N}.`); assert.ok(cuidado <= 2, `Limpo no começo e com curativo trocado, infeccionou em ${cuidado} de ${N}.`);
});
test('corte fundo sangra até alguém cobrir', async () => {
  const perde = async (cuida) => { const { sim, id } = await ferido('sangra', { parte: 'braco_d', tipo: 'corte', gravidade: 0.7 }); maleta(sim); if (cuida) { tratar(sim, id, 'limpar'); assert.equal(tratar(sim, id, 'curativo').ok, true, 'Curativo num corte fundo, com maleta cheia, foi negado.'); } const a = sim.saude.sangue(); avancarSo(sim, CORPO, 60); return a - sim.saude.sangue(); };
  const solto = await perde(false), coberto = await perde(true); assert.ok(solto >= 0.02, `Uma hora com corte fundo aberto devia tirar sangue; tirou ${num(solto * 100, 1)}%.`); assert.ok(coberto < solto * 0.5, `Com curativo devia perder menos da metade: ${num(coberto * 100, 1)}% contra ${num(solto * 100, 1)}%.`);
});
test('cada parte pesa no que ela faz: perna quebrada anda mais devagar, braço quebrado não', async () => {
  const anda = async (parte) => { const sim = await patio({ semente: 'manca' }); if (parte) sim.saude.ferir(sim.jogador, { parte, tipo: 'fratura', gravidade: 0.8, origem: 'prova' }); rodar(sim, 5, PASSO); const de = { x: sim.jogador.x, z: sim.jogador.z }; sim.jogador.querer.x = 1; rodar(sim, 5, PASSO); return dist(sim.jogador, de); };
  const inteiro = await anda(null), perna = await anda('perna_e'), braco = await anda('braco_e'); assert.ok(perna < inteiro * 0.8, `Com a perna quebrada andou ${num(perna, 1)} m em 5 s, e inteiro ${num(inteiro, 1)} m.`); assert.ok(braco > perna + 0.5, `Braço quebrado (${num(braco, 1)} m) não devia atrapalhar o andar tanto quanto a perna (${num(perna, 1)} m).`);
});
test('fratura dói mais que arranhão', async () => { const dor = async (tipo) => { const { sim } = await ferido(`dor_${tipo}`, { parte: 'perna_d', tipo, gravidade: 0.6 }); rodar(sim, 3, PASSO); return sim.saude.dor(); }; const a = await dor('arranhao'), f = await dor('fratura'); assert.ok(f > a * 1.5, `Dor: fratura ${num(f)}, arranhão ${num(a)}.`); });
test('tratamento impossível diz o motivo', async () => { const { sim, id } = await ferido('semnada', { parte: 'braco_e', tipo: 'corte', gravidade: 0.6 }); const f = ferida(sim, id); assert.ok(f.tratamentos?.length, 'O ferimento não oferece nenhum tratamento na tela do corpo.'); const curativo = f.tratamentos.find((t) => t.metodo === 'curativo'); assert.ok(curativo, `Falta "curativo" nos tratamentos: ${f.tratamentos.map((t) => t.metodo)}.`); assert.ok(typeof curativo.motivo === 'string' && curativo.motivo.length > 5, `De bolsos vazios, "curativo" devia vir bloqueado com um motivo; veio motivo = ${JSON.stringify(curativo.motivo)}.`); });
