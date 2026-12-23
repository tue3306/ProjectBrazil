// Mandar alguém buscar coisa na cidade: a maioria volta com o que achou, alguns voltam feridos, alguém não volta, e o prédio fica raspado.
import test from 'node:test';
import { assert, noMapa, rodar, semFalhas, QUIETO } from './cena.js';
import { amigo, ate } from './turma.js';

const casa = { x: 4336, z: 1053 };
/** Uma casa vazia no morro, declarada como base. */
async function rua(semente, opcoes = QUIETO) {
  const sim = await noMapa({ semente, lugar: { ...casa, procurar: true }, opcoes }); rodar(sim, 1, 0.1); const m = sim.mundo, j = sim.jogador, donos = new Set([...sim.npcs.gente.values()].map((s) => sim.npcs.casaDe(s)?.predio?.id).filter(Boolean)); let c = null;
  for (let x = Math.floor(j.x) - 60; x < j.x + 60 && !c; x++) for (let z = Math.floor(j.z) - 60; z < j.z + 60 && !c; z++) { const p = m.predio(x, z, 0); if (p?.tipo !== 'casa_morro' || donos.has(p.id) || !m.comodo(x, z, 0) || !sim.npcs.lugares.pisavel(x + 0.5, z + 0.5, 0)) continue; j.por(x + 0.5, z + 0.5, 0); if (!sim.comandos.motivo('DeclararBase', { x, z, k: 0 })) c = { x, z, k: 0 }; }
  assert.ok(c, 'não achei casa para declarar'); const r = sim.comandos.executar('DeclararBase', c); assert.ok(r.ok, r.motivo); rodar(sim, 1, 0.1); return { sim, j, c };
}

test('a ordem de saquear lista prédios de verdade, a pessoa sai de cena, some do mapa e volta com coisa para guardar em casa', async () => {
  const { sim, j, c } = await rua('saque_um'); const s = amigo(sim, { nome: 'Ito Melo', oficio: 'busca', tracos: { coragem: 0.9, lealdade: 0.9 }, habilidades: { furtividade: 9, contusao: 7 } }); const o = sim.npcs.tarefas(s).find((q) => q.id === 'saquear'); assert.equal(o.motivo, null, o.motivo); assert.ok(o.alvos.length >= 1); const alvo = o.alvos[0].alvo; assert.ok(sim.npcs.lugares.achaPredio(alvo.predio) || sim.mapa.fichas?.get(alvo.predio), 'alvo sem prédio');
  const r = sim.comandos.executar('Ordenar', { ser: s, tarefa: 'saquear', alvo }); assert.ok(r.ok, r.motivo); assert.ok(s.viagem && s.viagem.volta - s.viagem.sai >= 30); assert.match(sim.npcs.tarefas(s).find((q) => q.id === 'vigiar').motivo, /./, 'deu para dar outra ordem a quem está longe'); assert.ok(ate(sim, () => !s.ia, 60, 0.1) !== null, 'foi mandado e não saiu de perto');
  const min = ate(sim, () => !s.viagem, 60 * 14, 0.5); assert.ok(min !== null, 'nunca voltou'); if (s.vivo) { const fez = sim.npcs.registro.filter((a) => a.quem === s.id && a.tipo === 'voltou'); assert.equal(fez.length, 1); assert.ok(Array.isArray(fez[0].itens)); } assert.ok(j.vivo && c); semFalhas(sim, 'npcs');
});

test('sessenta viagens: quase todas rendem, umas machucam, poucas matam; de noite e sem jeito é pior', async () => {
  const { sim } = await rua('saque_sessenta', { eventos: 0 }); const alvo = () => ({ x: casa.x + 160, z: casa.z + 40, predio: null }); const conta = (n, extra, h) => { const q = { volta: 0, coisa: 0, ferido: 0, morto: 0, itens: 0 }; for (let i = 0; i < n; i++) { const s = amigo(sim, { nome: `Gente${i} ${h}`, tracos: { coragem: 0.7, lealdade: 0.9, bondade: 0.5 }, ...extra }); sim.tempo.minutos = Math.floor(sim.tempo.minutos / 1440) * 1440 + h * 60; s.tarefa = { id: 'saquear', em: 0, feito: 0 }; sim.npcs.longe.partir(s, 'saquear', alvo()); s.viagem.sai = Math.floor(sim.tempo.minutos); if (s.ia) sim.npcs.longe.sair(s); const antes = s.bolsos.itens.length; sim.npcs.longe.voltar(s); if (!s.vivo) q.morto++; else { q.volta++; const k = s.bolsos.itens.length - antes; if (k > 0) q.coisa++; q.itens += Math.max(0, k); if (sim.npcs.ferida(s) > 0.05 || s.mordida || s.chaga) q.ferido++; } if (s.vivo) { s.segue = s.comigo = false; if (s.ia) sim.npcs.longe.sair(s); sim.npcs.tirarDoMundo(s); } } return q; };
  const dia = conta(60, { habilidades: { furtividade: 6, contusao: 5 } }, 9), noite = conta(60, { habilidades: { furtividade: 0, contusao: 0 } }, 20); console.log('# perigo', sim.populacao.perigo(casa.x + 160, casa.z + 40).toFixed(2), 'viagens de dia, com jeito', JSON.stringify(dia), 'de noite, sem jeito', JSON.stringify(noite));
  assert.ok(dia.coisa >= 42, `só ${dia.coisa} trouxeram algo`); assert.ok(dia.morto <= 4, `${dia.morto} mortos em 60 viagens fáceis`); assert.ok(noite.morto + noite.ferido > dia.morto + dia.ferido, 'noite e falta de jeito não pesaram'); assert.ok(noite.morto + noite.ferido >= 6, 'mandar gente despreparada de noite saiu de graça'); semFalhas(sim, 'npcs');
});
