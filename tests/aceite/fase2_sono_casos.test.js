// ACEITE DA FASE 2 (seções 5.1 e 20): os três casos de sono, 65, 84 e 93, com tolerância de ±1, e o que cada nível faz com o corpo.
import test from 'node:test';
import { assert, patio, minutos, ateHora, SEM_FOME, nivelDe, segundos, dar, fazer } from './apoio_fases.js';
import { fadigaEsperada } from './apoio_sono.js'; import { semFalhas } from '../apoio.js';
const f1 = (v) => (typeof v === 'number' ? v.toFixed(1) : String(v));
/** Pessoa comum, sem traço, que só fica acordada. Devolve as leituras de hora em hora. */
async function virarNoite({ dt, minutosPorDia = 60, horas = 40 }) {
  const sim = await patio({ x: 12.5, z: 35.5, opcoes: { ...SEM_FOME, minutosPorDia } }); let cochilou = null; sim.eventos.em('dormiu', (e) => { cochilou ??= `${sim.tempo.relogio} do dia ${sim.tempo.dia} (${e.motivo ?? 'sem motivo'})`; }); const l = [{ h: 0, hora: sim.tempo.hora, f: sim.sono.fadiga() }];
  for (let h = 1; h <= horas; h++) { minutos(sim, 60, { dt }); l.push({ h, hora: sim.tempo.hora, f: sim.sono.fadiga() }); } return { sim, l, cochilou };
}
test('ACEITE: 16 h, 24 h e 40 h acordado dão fadiga 65, 84 e 93 (±1), saindo às 7h com S = 0,093', async () => {
  const { sim, l, cochilou } = await virarNoite({ dt: 0.25 }); assert.equal(l[0].hora, 7, 'O jogo começa às 7h.');
  const casos = [[0, 7, 18, 'ao acordar às 7h (S = 0,093)'], [16, 23, 65, '16 h acordado, às 23h (sonolento)'], [24, 7, 84, '24 h acordado, às 7h (exausto)'], [40, 23, 93, '40 h acordado, às 23h (no limite)']]; const erros = [];
  for (const [h, hora, quer, nome] of casos) { assert.ok(Math.abs(l[h].hora - hora) < 0.02 || Math.abs(l[h].hora - hora) > 23.9, `O relógio devia marcar ${hora}h, marca ${l[h].hora}`); if (!(Math.abs(l[h].f - quer) <= 1)) erros.push(`${nome}: esperava ${quer} ±1, veio ${f1(l[h].f)}`); }
  assert.deepEqual(erros, [], `${erros.join('; ')}${cochilou ? `. Obs.: a pessoa dormiu às ${cochilou}` : ''}`); semFalhas(sim, 'sono', 'corpo');
});
test('a curva inteira segue os dois processos, hora por hora, em qualquer passo de tempo', async () => {
  for (const op of [{ dt: 1 / 15, minutosPorDia: 24 }, { dt: 0.25, minutosPorDia: 24 }]) { const { l } = await virarNoite({ ...op, horas: 39 }); const fora = l.map((p) => ({ ...p, quer: fadigaEsperada(p.h, p.hora) })).filter((p) => !(Math.abs(p.f - p.quer) <= 1)); assert.deepEqual(fora.map((p) => `${p.h} h acordado (${f1(p.hora)}h): esperava ${f1(p.quer)}, veio ${f1(p.f)}`), [], `Com passo de ${op.dt.toFixed(3)} s a fadiga saiu da curva do prompt.`); }
});
test('os quatro níveis aparecem para o jogador em 62, 72, 82 e 92, cada um com a sua frase', async () => {
  const erros = [], frases = new Map(), marcos = [62, 72, 82, 92];
  // Acima de 92 o corpo pode apagar a qualquer momento: tenta com até quatro sementes para ver a tela no nível 4 antes do desmaio.
  for (let n = 0; n < 4 && frases.size < 4 && !erros.length; n++) { const sim = await patio({ x: 12.5, z: 35.5, semente: `niveis${n}`, opcoes: { ...SEM_FOME, minutosPorDia: 24 } }); minutos(sim, 42 * 60, { aCada: (s, m) => { if (s.jogador.dormindo) return true; const f = fadigaEsperada(m / 60, s.tempo.hora); if (f < 91 && m % 10) return false; const quer = marcos.filter((v) => f >= v).length; if (marcos.some((v) => Math.abs(f - v) < (v === 92 ? 0.4 : 1.2))) return false; const l = nivelDe(s, 'sono'); if (l.nivel !== quer) erros.push(`fadiga ${f1(f)} devia ser nível ${quer}, o jogo mostra ${l.nivel}`); if (quer) { if (!frases.has(quer)) frases.set(quer, new Set()); frases.get(quer).add(l.frase); if (!l.causa) erros.push(`nível ${quer} sem causa`); } return erros.length > 8; } }); }
  assert.deepEqual([...new Set(erros)], [], 'Níveis de sono fora do lugar.'); assert.ok(frases.size === 4, `Em 42 h acordado só apareceram os níveis ${[...frases.keys()].join(', ')}.`); const todas = [...frases.values()].map((s) => [...s].join('|')); assert.equal(new Set(todas).size, 4, `Níveis diferentes dizem a mesma coisa: ${todas.join(' / ')}`); for (const f of todas) assert.ok(f.trim() && !/^\w+\.\w+/.test(f), `Frase vazia ou crua: "${f}"`);
});
test('cada nível cobra o seu preço: mira e fôlego no cansado, visão e reação no exausto, bocejo e leitura no sonolento', async () => {
  const sim = await patio({ x: 12.5, z: 35.5, opcoes: { ...SEM_FOME, minutosPorDia: 24 } }); const j = sim.jogador; const frases = []; sim.eventos.em('frase', (e) => frases.push({ h: (sim.tempo.minutos - 420) / 60, texto: e.texto }));
  const recuperar = () => { sim.corpo.gastar(0.6, 0); const antes = nivelDe(sim, 'folego').nivel; let s = 0; assert.ok(antes >= 1, `Gastei 60% do fôlego e o jogo não mostra nada (nível ${antes}).`); segundos(sim, 240, { dt: 1 / 15, aCada: (_, t) => { s = t; return nivelDe(sim, 'folego').nivel === 0; } }); return s; };
  const ler = () => { const r = dar(sim, 'revista'); const t0 = sim.segundos; fazer(sim, 'LerItem', { item: r }, { max: 3600, para: 'medir a leitura' }); return sim.segundos - t0; };
  minutos(sim, 120); const bom = { ...sim.corpo.fatores() }, fBom = recuperar(), lBom = ler(); ateHora(sim, 5); const f = sim.sono.fadiga(); const ruim = { ...sim.corpo.fatores() }, fRuim = recuperar(), lRuim = ler(); assert.ok(f >= 82, `22 h acordado, às 5 da manhã, devia dar mais de 82 de fadiga, veio ${f1(f)}`);
  const erros = []; if (!(ruim.mira < bom.mira)) erros.push(`mira igual (${bom.mira} → ${ruim.mira})`); if (!(ruim.percepcao < bom.percepcao)) erros.push(`visão periférica igual (percepcao ${bom.percepcao} → ${ruim.percepcao})`); if (!(ruim.acao < bom.acao)) erros.push(`reação igual (acao ${bom.acao} → ${ruim.acao})`); if (!(fRuim > fBom * 1.1)) erros.push(`fôlego volta no mesmo tempo (${f1(fBom)} s → ${f1(fRuim)} s)`); if (!(lRuim > lBom * 1.05)) erros.push(`lê na mesma velocidade (${f1(lBom)} s → ${f1(lRuim)} s)`); const sono = frases.filter((x) => x.h > 14 && /sono|bocej|olho|cansa|dormir|pálpebra|cochil|exaust|acordad/i.test(x.texto)); if (!sono.length) erros.push(`nenhuma frase de sono depois de 14 h acordado (frases ouvidas: ${frases.length})`);
  assert.deepEqual(erros, [], `Exausto (fadiga ${f1(f)}) a pessoa continua igual a quem dormiu: ${erros.join('; ')}`); assert.ok(j.vivo);
});
test('no limite o corpo apaga sozinho, onde estiver, e nunca antes de 92', async () => {
  const sim = await patio({ x: 12.5, z: 35.5, opcoes: { ...SEM_FOME, minutosPorDia: 24 } }); let apagou = null; sim.eventos.em('dormiu', (e) => { apagou ??= { f: sim.sono.fadiga(), h: (sim.tempo.minutos - 420) / 60, motivo: e.motivo }; }); minutos(sim, 84 * 60, { aCada: () => !!apagou });
  assert.ok(apagou, `84 h sem dormir (fadiga ${f1(sim.sono.fadiga())}) e a pessoa não desmaiou nem uma vez.`); assert.ok(apagou.f >= 91.5, `Apagou com fadiga ${f1(apagou.f)}, abaixo do limite de 92.`); assert.equal(sim.jogador.dormindo, true, 'O evento diz que dormiu, mas o corpo continua de pé.'); assert.ok(Math.hypot(sim.jogador.x - 12.5, sim.jogador.z - 35.5) < 0.5, 'O desmaio devia deixar a pessoa caída onde estava.');
});
