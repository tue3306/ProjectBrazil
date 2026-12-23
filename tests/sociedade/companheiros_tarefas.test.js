// O que se manda um companheiro fazer dentro de casa acontece de verdade: gasta material, muda o mundo e volta para o armário.
import test from 'node:test';
import { assert, rodar, semFalhas, dados } from './cena.js';
import { casaComTurma, mandar, ate, armario, guardar, quantos, CASA } from './turma.js';

const semMotivo = (sim, s, id) => sim.npcs.tarefas(s).find((q) => q.id === id)?.motivo;

test('cozinhar pede comida e fogo; com lenha no armário sai prato quente, some o ingrediente e ninguém queima a muleta', async () => {
  const { sim, l: [ana] } = await casaComTurma('cozinha', [{ nome: 'Ana Prado', oficio: 'cozinha', habilidades: { cozinha: 6 } }]); assert.match(semMotivo(sim, ana, 'cozinhar'), /cozinhar/);
  const { x, z, k } = CASA; sim.mundo.por({ tipo: 'fogao_lenha', x: x + 3, z: z + 1, k }); for (const o of sim.mundo.objetosPerto(x, z, 18)) if (o.tipo === 'fogao') sim.mundo.tirar(o);
  guardar(sim, [['arroz_1kg', 2], ['feijao_cru_1kg', 2], 'sal', 'feijoada_lata', 'panela', 'muleta', 'porrete']); const c = armario(sim); const agua = sim.itens.criar('garrafa_agua', { liquido: { tipo: 'agua', litros: 1.5, tratada: true } }); c.itens.push(agua); assert.ok(semMotivo(sim, ana, 'cozinhar'), 'aceitou cozinhar sem nada para queimar');
  guardar(sim, [['lenha', 3]]); assert.equal(semMotivo(sim, ana, 'cozinhar'), null); const antes = c.itens.reduce((n, i) => n + i.qtd, 0); let feito = null; mandar(sim, ana, 'cozinhar');
  const min = ate(sim, () => (feito = sim.mundo.objetosPerto(x, z, 18).flatMap((o) => o.itens || []).concat(ana.bolsos.itens).find((i) => i.feitoPor === ana.apelido)), 240); assert.ok(min !== null, 'quatro horas e nenhum prato'); assert.ok(feito.quente > 0 || dados.itens[feito.tipo].kcal, 'o que saiu não é comida');
  assert.ok(c.itens.filter((i) => i.feitoPor !== ana.apelido).reduce((n, i) => n + i.qtd, 0) < antes, 'cozinhou sem gastar nada'); assert.equal(quantos(c.itens, 'lenha') < 3, true, 'fogo sem lenha'); assert.equal(quantos(c.itens, 'muleta'), 1); assert.equal(quantos(c.itens, 'porrete'), 1); semFalhas(sim, 'npcs');
});

test('construir prega tábua na janela da casa e gasta tábua e prego do armário', async () => {
  const { sim, l: [davi] } = await casaComTurma('obra', [{ nome: 'Davi Prado', oficio: 'obra', habilidades: { carpintaria: 5 } }]); assert.ok(semMotivo(sim, davi, 'construir'), 'aceitou obra sem material'); guardar(sim, [['tabua', 3], ['prego', 12]]); rodar(sim, 5, 0.1); assert.equal(semMotivo(sim, davi, 'construir'), null);
  const janelas = () => sim.mundo.objetosPerto(CASA.x, CASA.z, 14).reduce((n, o) => n + (o.tabuas || 0), 0), a = janelas(), hab = davi.habilidades.carpintaria; mandar(sim, davi, 'construir'); const min = ate(sim, () => janelas() >= a + 2, 240); assert.ok(min !== null, `pregou ${janelas() - a} de 2`);
  const c = armario(sim); assert.ok(quantos(c.itens, 'tabua') <= 1 && quantos(c.itens, 'prego') <= 8, 'pregou sem gastar material'); assert.ok(davi.habilidades.carpintaria > hab, 'trabalhou e não aprendeu nada'); semFalhas(sim, 'npcs');
});

test('limpar tira sangue do chão e leva o corpo para fora da casa; enterrar abre cova e deixa a casa sem morto', async () => {
  const { sim, l: [cel] } = await casaComTurma('limpeza', [{ nome: 'Célia Prado', oficio: 'cuidado', tracos: { bondade: 0.4, coragem: 0.7, genio: 0.2 } }]); const { x, z, k } = CASA;
  sim.mundo.por({ tipo: 'poca_sangue', x: x + 1, z: z + 1, k }); const fora = () => sim.mundo.objetosPerto(x, z, 28).filter((o) => /^corpo/.test(o.tipo) && !sim.mundo.comodo(o.x, o.z, o.k)), havia = fora().length; const morto = sim.mundo.por({ tipo: 'corpo', x: x + 3, z: z + 2, k }); mandar(sim, cel, 'limpar'); const dentro = () => sim.mundo.objetosPerto(x, z, 12).filter((o) => /^corpo/.test(o.tipo) && sim.mundo.comodo(o.x, o.z, o.k)); const sangue = () => sim.mundo.objetosPerto(x, z, 12).some((o) => o.tipo === 'poca_sangue' && sim.mundo.comodo(o.x, o.z, o.k));
  assert.ok(ate(sim, () => !sangue() && !dentro().length, 240) !== null, 'a sala continua com sangue ou com o morto'); assert.equal(sim.mundo.objetos.has(morto.id), false); assert.equal(fora().length, havia + 1, 'o corpo sumiu em vez de ir para fora');
  mandar(sim, cel, 'enterrar'); assert.ok(ate(sim, () => !fora().length, 360) !== null, 'ninguém enterrou'); assert.ok(sim.mundo.objetosPerto(x, z, 40).some((o) => /cova|sepultura|tumulo/.test(o.tipo)), 'enterro sem cova'); semFalhas(sim, 'npcs');
});

test('cuidar de ferido estanca o sangue de outro companheiro com a bandagem do armário', async () => {
  const { sim, l: [eva, rui] } = await casaComTurma('enfermaria', [{ nome: 'Eva Prado', oficio: 'saude', habilidades: { primeiros_socorros: 7 } }, { nome: 'Rui Prado', oficio: 'busca', habilidades: { primeiros_socorros: 0 } }], { despensa: [['bandagem', 3]] });
  const panos = () => [armario(sim).itens, eva.bolsos.itens, rui.bolsos.itens].flat().filter((i) => sim.itens.tem(i, 'curativo')).reduce((n, i) => n + i.qtd * (i.usos ?? 1), 0), tinha = panos(); sim.saude.ferir(rui, { parte: 'braco', tipo: 'corte', gravidade: 0.6 }); rodar(sim, 0.5); const s0 = sim.saude.sangrando(rui); assert.ok(s0 > 0, 'o corte não sangra'); assert.equal(semMotivo(sim, eva, 'cuidar'), null); mandar(sim, eva, 'cuidar');
  assert.ok(ate(sim, () => rui.saude.f.some((f) => f.cura), 90) !== null, 'ninguém fez o curativo'); assert.ok(sim.saude.sangrando(rui) < s0 * 0.5, 'enfaixou e continua sangrando igual'); assert.ok(panos() < tinha, 'curou sem gastar curativo'); semFalhas(sim, 'npcs');
});
