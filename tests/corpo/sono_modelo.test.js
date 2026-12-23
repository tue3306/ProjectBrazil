// Seção 5.1: dois processos (Borbély, 1982). S sobe acordado, cai dormindo; C tem pico às 4 h. Tudo medido pela simulação, minuto a minuto.
import test from 'node:test';
import { assert, cena, noite, minutos, nivel, perto, ok, B, semFalhas } from './apoio_corpo.js';
import { circadiano, fadiga, pressaoAcordado, pressaoDormindo } from '../../jogo/sim/sono_modelo.js';

test('16, 24 e 40 horas acordado: fadiga 65, 84 e 93 (±1), saindo das 7h com S = 0,093', async () => {
  // Semente sem desmaio antes das 40 h; o microssono não muda a conta.
  const lab = await cena({ semente: 'quarenta', opcoes: { fome: 0, sede: 0 } }), { sim } = lab; sim.tempo.minutos = 420; /* o jogo novo começa às 8:30; a tabela é de quem se levanta às 7 */ perto(sim.sono.S, 0.093, 0.001, 'S ao nascer'); perto(sim.tempo.hora, 7, 0.02, 'hora'); sim.sono.desmaiar = () => false; const veio = [];
  for (const [h, alvo, S, n] of [[16, 65, 0.623, 1], [24, 84, 0.757, 3], [40, 93, 0.899, 4]]) { minutos(sim, h * 60 - (sim.tempo.minutos - 420)); veio.push(sim.sono.fadiga().toFixed(2)); perto(sim.sono.fadiga(), alvo, 1, `fadiga com ${h} h`); perto(sim.sono.S, S, 0.005, `S com ${h} h`); assert.equal(sim.sono.nivelPuro(), n, `nível com ${h} h acordado`); }
  console.log(`fadiga às 23h, 7h e 23h: ${veio.join(' / ')}`); semFalhas(sim);
});
test('dormindo, S = S0·exp(-horas·qualidade/4,2): 8 h rendem conforme a qualidade', async () => {
  for (const [q, alvo] of [[1, 0.093], [0.5, 0.241], [0.3, 0.352]]) { let S = 0.623; for (let i = 0; i < 480; i++) S = pressaoDormindo(S, 1 / 60, q, B.sono.tau_dormindo_h); perto(S, alvo, 0.005, `S depois de 8 h a ${q}`); }
  const n = await noite({ local: 'cama_solteiro' }), h = n.u.horas; perto(n.S, 0.623 * Math.exp((-h * n.q) / 4.2), 0.02, `S na cama depois de ${h} h`); assert.ok(h > 6.5 && h < 9, `noite solta de ${h} h`); const chao = await noite({ local: null, ate: 7 }); perto(chao.q, 0.5, 0.01, 'qualidade no chão'); assert.ok(chao.S > n.S + 0.08, `chão deixa ${chao.S.toFixed(3)}, cama ${n.S.toFixed(3)}`);
});
test('o relógio do corpo tem pico às 4h, fundo às 16h e vale 24 pontos', async () => {
  const { sim } = await cena(); let max = [-1, 0], min = [999, 0]; for (let m = 0; m < 1440; m += 5) { sim.tempo.minutos = 1440 * 3 + m; sim.jogador.sonoEstado.S = 0.5; const f = sim.sono.fadiga(); if (f > max[0]) max = [f, m]; if (f < min[0]) min = [f, m]; } assert.deepEqual([max[1], min[1]], [240, 960]); perto(max[0] - min[0], 24, 0.1, 'diferença');
  perto(circadiano(10, 0, 4), 0, 1e-9); assert.equal(fadiga(0.02, circadiano(16, 0, 4), 0.12), 0); assert.equal(fadiga(0.99, circadiano(4, 0, 4), 0.12), 100); perto(fadiga(0.5, circadiano(10, 0, 4), 0.12), 50, 0.5); perto(pressaoAcordado(0.093, 16, 18.2), 0.623, 0.001);
});
test('níveis em 62, 72, 82 e 92, cada um com palavra própria e efeito maior', async () => {
  const { sim } = await cena(); sim.tempo.minutos = 1440 + 600; const f = []; const ver = (v) => { sim.jogador.sonoEstado.S = v / 100; sim.corpo.mudou(); return nivel(sim, 'sono'); }; for (const [v, n] of [[61, 0], [62.1, 1], [72.1, 2], [82.1, 3], [92.1, 4]]) { const l = ver(v); assert.equal(l.nivel, n, `fadiga ${v}`); assert.ok(l.frase && l.causa && l.estado, `nível ${n} sem palavras`); f.push({ v, estado: l.estado, ...sim.corpo.fatores() }); }
  assert.equal(new Set(f.map((x) => x.estado)).size, 5, 'cada nível tem o seu nome'); const m = [58, 67, 77, 88, 97].map((v) => { ver(v); return { ...sim.corpo.fatores() }; });
  assert.ok(m[1].leitura < m[0].leitura, 'sonolento lê devagar'); assert.ok(m[2].mira < m[0].mira && m[2].recuperar < m[0].recuperar, 'cansado: mira e fôlego'); assert.ok(m[3].visao < 1 && m[3].reacao < m[0].reacao, 'exausto: visão e reação'); for (const k of ['mira', 'percepcao', 'acao', 'reacao', 'leitura']) for (let i = 1; i < m.length; i++) assert.ok(m[i][k] <= m[i - 1][k] + 1e-9, `${k} não pode melhorar com mais sono`); assert.ok(m[4].mira < 0.75 * m[0].mira, 'no limite a mão não obedece');
});
test('a opção de sono muda a velocidade do cansaço, e no normal nada muda', async () => { const hora = async (sono) => { const { sim } = await cena({ opcoes: { sono, fome: 0, sede: 0 } }); return minutos(sim, 40 * 60, () => sim.sono.fadiga() >= 62) / 60; }; const [meia, um, dobro] = [await hora(0.5), await hora(1), await hora(2)]; assert.ok(dobro < um - 3 && um < meia - 5, `62 de fadiga em ${dobro.toFixed(1)} h, ${um.toFixed(1)} h e ${meia.toFixed(1)} h`); });
test('Dormir acelera a noite rodando a simulação, e acordar devolve o relógio normal', async () => {
  const { sim } = await cena(); sim.tempo.minutos = 23 * 60; sim.jogador.sonoEstado.S = 0.623; const cama = sim.mundo.objetosEm(10, 30, 0).find((o) => o.tipo === 'cama_solteiro'); sim.jogador.por(12.5, 31.5, 0); ok(sim, 'Dormir', { obj: cama, ate: 7, despertador: true }); let s = 0; const passos = sim.passos; while (sim.jogador.dormindo && s < 90) { sim.avancar(1 / 60); s += 1 / 60; } assert.ok(s < 60 && !sim.jogador.dormindo, `a noite levou ${s.toFixed(0)} s de tela`); assert.ok(sim.passos - passos > 4000, `${sim.passos - passos} passos: a noite tem de ser simulada`); const m = sim.tempo.minutos; for (let i = 0; i < 150; i++) sim.avancar(1 / 60); perto(sim.tempo.minutos - m, 1, 0.12, 'minutos em 2,5 s acordado');
});
