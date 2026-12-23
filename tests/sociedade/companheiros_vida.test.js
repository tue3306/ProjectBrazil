// Companheiro é gente: come da despensa, dorme na cama, faz turno, segue por porta, briga quando dá e fala pouco.
import test from 'node:test';
import { assert, rodar, semFalhas, B, dados } from './cena.js';
import { casaComTurma, mandar, ate, armario, hora, amigo } from './turma.js';

const DESPENSA = [['feijoada_lata', 4], ['sardinha_lata', 6], ['milho_lata', 3], ['pao_dormido', 1], ['arroz_1kg', 1]].filter(([q]) => dados.itens[q]);
const agua = (sim, n) => { for (let i = 0; i < n; i++) armario(sim).itens.push(sim.itens.criar('garrafa_agua', { liquido: { tipo: 'agua', litros: 2, tratada: true } })); };

test('um dia e uma noite em casa: todos comem e bebem da despensa, dormem em cama ou chão, o vigia fica de pé e a conversa não vira rádio ligado', async () => {
  const { sim, l, falas } = await casaComTurma('vinte_quatro', [{ nome: 'Ana Reis', oficio: 'cozinha' }, { nome: 'Beto Reis', oficio: 'guarda', tracos: { coragem: 0.8, lealdade: 0.7 } }, { nome: 'Caê Reis', oficio: 'obra' }, { nome: 'Dora Reis', oficio: 'saude' }], { despensa: DESPENSA }); agua(sim, 6); const [ana, beto, cae, dora] = l;
  const havia = armario(sim).itens.reduce((n, i) => n + i.qtd, 0); mandar(sim, beto, 'vigiar'); const dormiu = new Map(l.map((s) => [s, 0])), pior = { fome: 0, sede: 0 }; let nin = 0, noite = 0;
  for (let h = 0; h < 48; h++) { rodar(sim, 30 * sim.tempo.segundosPorMinuto, 0.25); const q = sim.tempo.minutos % 1440 / 60, tarde = q >= 23 || q < 4; for (const s of l) { if (s.dormindo) dormiu.set(s, dormiu.get(s) + 0.5); pior.fome = Math.max(pior.fome, s.nec.fome); pior.sede = Math.max(pior.sede, s.nec.sede); } if (tarde) { noite++; if (l.every((s) => s.dormindo)) nin++; } }
  assert.ok(pior.fome < 0.9 && pior.sede < 0.9, `passaram necessidade com a despensa cheia: fome ${pior.fome.toFixed(2)} sede ${pior.sede.toFixed(2)}`); assert.ok(armario(sim).itens.reduce((n, i) => n + i.qtd, 0) < havia, 'a despensa não diminuiu');
  for (const s of [ana, cae, dora]) assert.ok(dormiu.get(s) >= 4, `${s.apelido} dormiu ${dormiu.get(s)} h`); assert.ok(dormiu.get(beto) >= 2, `o vigia dormiu ${dormiu.get(beto)} h`); assert.ok(noite >= 8 && nin <= noite * 0.25, `casa sem ninguém acordado em ${nin} de ${noite} meias-horas da madrugada`);
  assert.ok(falas.length >= 4 && falas.length <= 60, `${falas.length} falas em 24 h`); const vezes = new Map(); for (const f of falas) vezes.set(f.texto, (vezes.get(f.texto) || 0) + 1); assert.ok(Math.max(...vezes.values()) <= 3, 'frase repetida: ' + [...vezes].sort((a, b) => b[1] - a[1])[0]); semFalhas(sim, 'npcs');
});

test('vigia exausto cochila no posto; descansado, vê o serenado chegar, grita e acorda quem dorme', async () => {
  const { sim, j, l: [bia, leo], falas } = await casaComTurma('vigia', [{ nome: 'Bia Reis', oficio: 'guarda', tracos: { coragem: 0.8, lealdade: 0.8 } }, { nome: 'Léo Reis', oficio: 'busca' }]); hora(sim, 23); mandar(sim, bia, 'vigiar'); mandar(sim, leo, 'descansar'); leo.nec.sono = 0.9; assert.ok(ate(sim, () => leo.dormindo, 60) !== null, 'mandou descansar e não deitou');
  bia.nec.sono = 0.3; rodar(sim, 30, 0.1); assert.equal(bia.dormindo, false); const antes = falas.length; for (let i = 0; i < 4; i++) sim.serenados.criar({ x: 22 + i * 0.8, z: 33, k: 0, tipo: 'comum', estado: 'investigando' });
  assert.ok(ate(sim, () => falas.slice(antes).some((f) => f.id === bia.id), 4, 0.05) !== null, 'quatro arrastando do lado de fora e o vigia calado'); assert.ok(ate(sim, () => !leo.dormindo, 4, 0.05) !== null, 'o aviso não acordou ninguém'); assert.ok(j.vivo);
  const outro = await casaComTurma('vigia_dois', [{ nome: 'Nara Reis', oficio: 'guarda' }]); hora(outro.sim, 1); const n = outro.l[0]; mandar(outro.sim, n, 'vigiar'); n.nec.sono = 0.97; assert.ok(ate(outro.sim, () => n.dormindo, 360) !== null, 'com 0,97 de sono ainda montava guarda'); semFalhas(outro.sim, 'npcs');
});

test('segue por porta e volta para perto em segundos, dentro e fora da casa', async () => {
  const { sim, j, l: [ivo, gil] } = await casaComTurma('porta', [{ nome: 'Ivo Reis' }, { nome: 'Gil Reis' }]); for (const s of [ivo, gil]) mandar(sim, s, 'seguir'); const pontos = [[25.5, 26.5], [14.5, 33.5], [34.5, 26.5], [12.5, 35.5]].filter(([x, z]) => sim.npcs.lugares.pisavel(x, z, 0));
  assert.ok(pontos.length >= 3); for (const [x, z] of pontos) { j.por(x, z, 0); const m = ate(sim, () => [ivo, gil].every((s) => Math.hypot(s.x - x, s.z - z) < 5 && s.k === 0), 25, 0.05); assert.ok(m !== null, `não chegou em ${x},${z}: ${[ivo, gil].map((s) => s.x.toFixed(1) + ',' + s.z.toFixed(1))}`); } semFalhas(sim, 'npcs');
});

test('ordem para todos vale para todos, e cada um continua com o próprio bolso', async () => {
  const { sim, l } = await casaComTurma('todos', [{ nome: 'Ari Reis' }, { nome: 'Bel Reis' }, { nome: 'Cid Reis' }]); const r = sim.comandos.executar('Ordenar', { ser: 'todos', tarefa: 'esperar' }); assert.ok(r.ok, r.motivo); assert.ok(l.every((s) => s.tarefa?.id === 'esperar'), l.map((s) => s.tarefa?.id).join()); sim.jogador.por(34.5, 26.5, 0); rodar(sim, 20, 0.1); assert.ok(l.every((s) => Math.hypot(s.x - 34.5, s.z - 26.5) > 8), 'mandou esperar e vieram atrás');
  assert.ok(sim.comandos.executar('Ordenar', { ser: 'todos', tarefa: 'seguir' }).ok); assert.ok(l.every((s) => !s.tarefa)); const bolsos = new Set(l.map((s) => s.bolsos.itens)); assert.equal(bolsos.size, 3); const i = sim.itens.criar('sardinha_lata'); sim.itens.dar(i); const dado = sim.itens.todosDoJogador().find((q) => q.tipo === 'sardinha_lata'); l[1].nec.fome = 0.1; sim.jogador.por(l[1].x, l[1].z, 0); const d = sim.comandos.executar('Dar', { ser: l[1], item: dado }); assert.ok(d.ok, d.motivo); rodar(sim, 3, 0.1); assert.ok(l[1].bolsos.itens.some((q) => q.tipo === 'sardinha_lata')); assert.ok(!l[0].bolsos.itens.some((q) => q === dado)); semFalhas(sim, 'npcs');
});

test('encara um serenado sozinho; diante de uma dúzia, corre', async () => {
  const { sim, j, l: [ruth] } = await casaComTurma('luta', [{ nome: 'Ruth Reis', oficio: 'guarda', tracos: { coragem: 0.75, lealdade: 0.8 }, habilidades: { contusao: 5 } }]); ruth.bolsos.itens.push(sim.itens.criar('porrete')); j.por(34.5, 26.5, 0); assert.ok(ate(sim, () => Math.hypot(ruth.x - j.x, ruth.z - j.z) < 4, 25, 0.05) !== null); const z = sim.serenados.criar({ x: ruth.x + 3, z: ruth.z, k: 0, tipo: 'comum' });
  assert.ok(ate(sim, () => ruth.ia?.meta === 'lutar', 4, 0.05) !== null, `diante de um só: ${ruth.ia?.meta}`); assert.ok(ate(sim, () => !z.vivo || z.vida < 1 || z.noChao > 0, 30, 0.05) !== null, 'brigou e não acertou nada');
  for (let i = 0; i < 12; i++) sim.serenados.criar({ x: ruth.x + 4 + (i % 4) * 0.7, z: ruth.z - 1 + Math.floor(i / 4) * 0.8, k: 0, tipo: 'comum' }); assert.ok(ate(sim, () => ruth.ia?.meta === 'fugir' || !ruth.vivo, 4, 0.05) !== null, `diante de doze: ${ruth.ia?.meta}`); assert.ok(ruth.vivo); semFalhas(sim, 'npcs');
});

test('salvar e carregar devolve a mesma turma: função, bolso, memória, confiança e necessidade', async () => {
  const { sim, l } = await casaComTurma('disco', [{ nome: 'Ema Reis', oficio: 'saude' }, { nome: 'Fred Reis', oficio: 'guarda' }]); mandar(sim, l[1], 'vigiar'); l[0].bolsos.itens.push(sim.itens.criar('sardinha_lata', { qtd: 2 })); rodar(sim, 200, 0.25); const { salvarEContinuar } = await import('./cena.js'); const { sim: novo } = await salvarEContinuar(sim); const olha = (s) => ({ id: s.id, nome: s.nome, segue: s.segue, funcao: s.funcao, tarefa: s.tarefa?.id ?? null, turno: s.turno, op: s.op, nec: s.nec, mem: s.mem, bolso: s.bolsos.itens.map((i) => [i.tipo, i.qtd]), hab: s.habilidades, vinc: s.vinculos, tracos: s.tracos });
  for (const s of l) { const o = novo.npcs.porId(s.id); assert.ok(o, `${s.apelido} não voltou`); assert.deepEqual(JSON.parse(JSON.stringify(olha(o))), JSON.parse(JSON.stringify(olha(s)))); } assert.deepEqual(novo.npcs.grupoDoJogador().map((s) => s.id).sort(), l.map((s) => s.id).sort()); rodar(novo, 20, 0.1); semFalhas(novo, 'npcs');
});
