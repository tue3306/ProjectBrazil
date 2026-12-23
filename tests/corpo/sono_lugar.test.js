// Seção 5.1 e referência 09: a qualidade da noite é a base do lugar vezes cada condição presente, entre 0,3 e 1,2. Sempre medida por uma noite de verdade.
import test from 'node:test';
import { assert, cena, noite, dar, perto, fazer, junto, B, QUARTO, minutos } from './apoio_corpo.js';
import { qualidade } from '../../jogo/sim/sono_lugar.js';
const NEUTRO = { ate: 6 };

test('cada lugar tem a sua base: chão 0,50, papelão e esteira 0,65, sofá 0,75, rede 0,85, colchão 0,90, cama 1,00', async () => {
  const veio = {}; for (const [local, base] of [[null, 0.5], ['papelao', 0.65], ['esteira', 0.65], ['sofa', 0.75], ['rede', 0.85], ['colchao', 0.9], ['cama_solteiro', 1], ['cama_casal', 1]]) { const n = await noite({ ...NEUTRO, local }); perto(n.q, base, 0.01, `noite em ${local || 'chão'} (${n.u.conta})`); assert.equal(n.u.base, base); veio[local || 'chao'] = n.q; if (base < 0.97) assert.ok(n.u.motivos[0].length > 8, `o motivo de ${local} não aparece`); } console.log(JSON.stringify(veio));
});
test('dorme em banco de carro: base 0,60 e pescoço torto', async () => {
  const lab = await cena(); const { sim } = lab; sim.jogador.veiculo = 'carro_de_prova'; const n = await noite({ ...NEUTRO, lab, local: null }); perto(n.q, 0.6, 0.01, n.u.conta); assert.equal(n.u.lugar, 'banco_carro'); assert.ok(sim.corpo.quadro().dores.pescoco > 0.05, 'dormir sentado cobra no pescoço');
});
test('cama velha vale menos que cama boa', async () => { const n = await noite({ ...NEUTRO, antes: (lab, o) => { o.estado = 'podre'; } }); assert.ok(n.q < 0.9, `cama podre rendeu ${n.q}`); assert.match(n.motivos, /cama|colchão|estrado/i); });
test('temperatura: fora do conforto entre 0,75 e 0,95, pior com a distância; coberta resolve o frio e não ferve no calor', async () => {
  const q = {}; for (const temp of [23, 31, 36, 17, 6]) { const n = await noite({ ...NEUTRO, ar: { temp } }); q[temp] = n.q; if (temp !== 23) { assert.ok(n.q >= 0.745 && n.q <= 0.955, `${temp} °C: ${n.q}`); assert.match(n.motivos, temp > 25 ? /calor|quente|abafad|suor/i : /frio|gelad/i); } } assert.ok(q[23] > 0.99 && q[36] < q[31] && q[6] < q[17], JSON.stringify(q));
  const cobertor = (temp) => noite({ ...NEUTRO, ar: { temp }, antes: (lab) => { lab.c = dar(lab.sim, 'cobertor'); lab.sim.sono.fechou = null; }, args: {} }); const semUsar = await cobertor(6); assert.ok(semUsar.q < 0.8, 'cobertor guardado na mochila não esquenta ninguém'); const usar = async (temp) => { const lab = await cena({ ar: { temp } }); const c = dar(lab.sim, 'cobertor'); lab.sim.tempo.minutos = 23 * 60; return noite({ ...NEUTRO, lab, args: { coberta: c } }); }; const frio = await usar(6), calor = await usar(28); assert.ok(frio.q > 0.97, `com cobertor a 6 °C: ${frio.u.conta}`); assert.ok(calor.q > 0.97, `cobertor na noite quente é só empurrar: ${calor.u.conta}`);
});
test('pernilongo tira 0,80; mosquiteiro, repelente e ventilador resolvem, cada um sozinho', async () => {
  const quente = { ...NEUTRO, ar: { temp: 26, umid: 0.85 } }; const sem = await noite({ ...quente, tela: false }); perto(sem.q, 0.8, 0.01, sem.u.conta); assert.match(sem.motivos, /pernilongo|mosquito|zumb/i);
  const tela = await noite(quente); perto(tela.q, 1, 0.01, 'com mosquiteiro'); const rep = await noite({ ...quente, tela: false, antes: ({ sim }) => { sim.saude.doencas.repelente = sim.tempo.minutos + 600; } }); perto(rep.q, 1, 0.01, 'com repelente');
  const vento = (liga) => async (lab) => { const { sim } = lab; const v = sim.mundo.por({ tipo: 'ventilador', x: 13, z: 32, k: 0 }); v.ligado = true; sim.energia.funcionando = (o) => (o === v && liga ? 1 : 0); }; perto((await noite({ ...quente, tela: false, antes: vento(true) })).q, 1, 0.01, 'com ventilador'); perto((await noite({ ...quente, tela: false, antes: vento(false) })).q, 0.8, 0.01, 'ventilador sem energia não faz nada');
  const forno = { ...NEUTRO, ar: { temp: 33, umid: 0.8 }, tela: false }; const parado = await noite(forno), girando = await noite({ ...forno, antes: vento(true) }); assert.ok(girando.q > parado.q + 0.15, `noite de 33 °C: ventilador ${girando.q}, sem ${parado.q}`);
});
test('ruído contínuo: 0,60 a 0,90 conforme o volume, com o nome do barulho', async () => { const r = []; for (const v of [0, 0.15, 0.4, 0.9]) { const n = await noite({ ...NEUTRO, antes: (lab) => { lab.ruido = v; } }); r.push(n.q); if (v) assert.match(n.motivos, /barulh|ru[ií]do|gerador|chuva|motor/i); } assert.ok(r[0] > 0.99 && r[1] <= 0.9 && r[2] < r[1] && r[3] < r[2] && r[3] >= 0.595, r.join(' ')); });
test('dor 0,95 a 0,60; estresse 0,95 a 0,70; os dois sempre caindo', async () => {
  const d = []; for (const v of [0.2, 0.5, 1]) d.push((await noite({ ...NEUTRO, antes: (lab) => { lab.dor = v; } })).q); assert.ok(d[0] <= 0.955 && d[1] < d[0] && d[2] < d[1] && d[2] >= 0.595, `dor ${d.join(' ')}`);
  const e = []; for (const v of [0.6, 0.8, 1]) e.push((await noite({ ...NEUTRO, mente: { estresse: v }, S0: 0.85 })).q); assert.ok(e[0] <= 0.955 && e[1] < e[0] && e[2] < e[1] && e[2] >= 0.695, `estresse ${e.join(' ')}`); const susto = await noite({ ...NEUTRO, S0: 0.85, antes: ({ sim }) => { sim.sono.ameacaEm = sim.tempo.minutos - 10; }, durante: ({ sim }) => { sim.sono.ameacaEm = sim.tempo.minutos - 10; } }); assert.ok(susto.q < 0.95 && susto.q >= 0.695, `dez minutos depois de um ataque: ${susto.q}`);
});
test('fome e sede fortes 0,80; roupa molhada 0,75; café 0,85 até 6 h; álcool 0,80 e pega antes', async () => {
  const neutra = await noite(NEUTRO); const so = { ...NEUTRO, cuidado: false }; const alimenta = ({ sim }) => { const c = sim.corpo.c; c.sede = 0; c.estomago.solido = 0.3; c.reserva = B.energia.reserva_max; c.falta = 0; };
  const manter = (f) => ({ antes: (lab) => { alimenta(lab); f(lab.sim.corpo.c, lab); }, durante: (lab) => { alimenta(lab); f(lab.sim.corpo.c, lab); } }); const seco = B.sede.niveis[2] + 0.1; const acordaSede = B.sono.despertar.corpo.sede; B.sono.despertar.corpo.sede = 0;
  try { perto((await noite({ ...so, ...manter((c) => { c.sede = seco; }) })).q, 0.8, 0.01, 'sede'); perto((await noite({ ...so, ...manter((c) => { c.estomago.solido = 0; c.reserva = 0; c.falta = 11000; }) })).q, 0.8, 0.012, 'fome'); perto((await noite({ ...so, ...manter((c) => { c.sede = B.sede.niveis[0] + 0.05; }) })).q, 1, 0.01, 'sede leve'); } finally { B.sono.despertar.corpo.sede = acordaSede; }
  const molhado = await noite({ ...NEUTRO, ar: { temp: 29 }, antes: ({ sim }) => sim.corpo.molhar(1), durante: ({ sim }) => sim.corpo.molhar(1) }); perto(molhado.u.fatores.molhado ?? 1, 0.75, 0.01, molhado.u.conta); assert.match(molhado.motivos, /molhad|encharcad|úmid/i);
  const cafe = (h) => noite({ ...NEUTRO, antes: ({ sim }) => { const v = sim.corpo.c.vicio.cafeina; sim.corpo.cafeina(1); v.ultima = sim.tempo.minutos - h * 60; } }); const c1 = await cafe(1), c7 = await cafe(7); perto(c1.q, 0.85, 0.01, c1.u.conta); perto(c7.q, 1, 0.01, c7.u.conta); assert.ok(c1.latencia > neutra.latencia + 1, `café: ${c1.latencia} min para dormir, sem: ${neutra.latencia}`); assert.match(c1.motivos, /caf[eé]/i);
  const pinga = await noite({ ...NEUTRO, antes: ({ sim }) => sim.corpo.alcool(2) }); perto(pinga.q, 0.8, 0.01, pinga.u.conta); assert.ok(pinga.latencia < neutra.latencia, 'álcool devia apagar antes'); assert.match(pinga.motivos, /beb|pinga|álcool/i);
});
test('porta barricada 1,05 e vigia 1,10 somam; o resultado fica entre 0,30 e 1,20', async () => {
  const barrica = ({ sim }) => { const f = sim.sono.fechado(12.5, 31.5, 0); sim.sono.fechado = () => ({ ...f, aberto: false, trancado: true, barricado: true }); }, vigia = ({ sim }) => { sim.npcs.vigia = () => 1; }; const p = await noite({ ...NEUTRO, antes: barrica }), v = await noite({ ...NEUTRO, antes: vigia }), dois = await noite({ ...NEUTRO, local: 'colchao', antes: (l) => { barrica(l); vigia(l); } });
  perto(p.q, 1.05, 0.01, p.u.conta); perto(v.q, 1.1, 0.01, v.u.conta); perto(dois.q, 1.04, 0.01, dois.u.conta); assert.match(v.motivos, /vigia/i); assert.equal(qualidade(B, 1, 0, 1.5), 1.2); assert.equal(qualidade(B, 0.5, 0, 0.1), 0.3);
  const pior = await noite({ ...NEUTRO, local: null, ar: { temp: 40 }, S0: 0.9, antes: (lab) => { lab.dor = 0.55; lab.ruido = 0.5; lab.sim.corpo.alcool(2); } }); perto(pior.u.qualidade, 0.3, 0.01, pior.u.conta);
});
test('goteira, chuva no zinco e cadáver no quarto entram na conta com o próprio nome', async () => {
  const g = await noite({ ...NEUTRO, antes: ({ sim }) => { sim.ambiente.goteiraEm = () => 0.5; } }); assert.ok(g.q < 0.9, g.u.conta); assert.match(g.motivos, /goteira|ping/i); assert.ok(g.sim.corpo.c.molhado > 0.05, 'goteira em cima da cama molha quem dorme');
  const c = await noite({ ...NEUTRO, antes: ({ sim }) => { sim.sono.cadaverPerto = () => true; } }); perto(c.q, 0.9, 0.01, c.u.conta); assert.match(c.motivos, /mort|cad[aá]ver|cheiro/i);
});
