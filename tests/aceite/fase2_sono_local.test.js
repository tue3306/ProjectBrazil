// Tabela "Qualidade do sono, base do local" da seção 5.1, linha por linha. Uma noite medida para cada lugar, tudo o mais igual e confortável.
import test from 'node:test';
import { assert, dados, minutos, acharObjeto, ateHora, encostar } from './apoio_fases.js';
import { conforto, noite, perto, medir, pegarNoSono, ateDeitar, quarto } from './apoio_sono.js';
let ok = null, falhou = null; try { ok = await conforto(); } catch (e) { falhou = e; }
const base = () => { if (falhou) throw falhou; return ok; };
const f2 = (v) => (Number.isFinite(v) ? v.toFixed(2) : 'não deu para medir'); const porque = (n) => (n.acordou ? ` Acordou no meio (${n.acordou.motivo}).` : '') + (n.motivos ? ` O jogo explicou: "${n.motivos}".` : ' O jogo não deu motivo.');

test('cama boa = 1,00, em noite confortável, sem barulho, sem fome e sem dor', () => { const b = base(); assert.ok(perto(b.q, 1, 0.025), `Cama boa a ${b.temp} °C devia render 1,00; o cansaço caiu como se fosse ${f2(b.q)}.${porque(b)}`); });
const LINHAS = [['chão', null, 0.5], ['papelão', 'papelao', 0.65], ['esteira', 'esteira', 0.65], ['sofá', 'sofa', 0.75], ['rede', 'rede', 0.85], ['colchão no chão', 'colchao', 0.9], ['cama de casal', 'cama_casal', 1]];
for (const [nome, local, quer] of LINHAS) test(`${nome} = ${quer.toFixed(2).replace('.', ',')}`, async () => { const b = base(); if (local) assert.ok(dados.moveis[local], `Falta "${local}" em moveis.json`); const n = await noite({ local, temp: b.temp }); assert.ok(perto(n.q, quer, 0.025), `Dormir em ${nome} devia render ${quer}, rendeu ${f2(n.q)} (cama boa na mesma noite: ${f2(b.q)}).${porque(n)}`); });
test('banco de carro = 0,60', async () => {
  const b = base(); const lab = await quarto({ local: null, temp: b.temp, pontos: [{ tipo: 'veiculo', modelo: 'sedan', x: 30, z: 46, ang: Math.PI / 2, estado: 'bom' }] }); const { sim } = lab;
  const carro = sim.veiculos.lista[0]; assert.ok(carro, 'O gerador pediu um sedan parado na rua (ponto { tipo: "veiculo" }) e nenhum carro apareceu em sim.veiculos.lista.'); ateHora(sim, 22); const p = sim.veiculos.pontoPerto(carro, 30, 48.5); sim.jogador.por(p.x, p.z + 0.6, 0); sim.jogador.olharPara(carro.x, carro.z);
  const l = sim.interacoes.opcoes({ tipo: 'veiculo', veiculo: carro }); const o = l.find((v) => v.comando === 'EntrarVeiculo' && !v.motivo); assert.ok(o, `Não dá para entrar no carro. Opções: ${l.map((v) => `${v.texto} (${v.motivo ?? 'pode'})`).join(', ') || 'nenhuma'}.`); assert.ok(sim.comandos.executar(o.comando, o.args).ok); minutos(sim, 2); assert.ok(sim.jogador.veiculo, 'Entrei no carro e jogador.veiculo continua vazio.');
  ateDeitar(lab); pegarNoSono(lab); const n = medir(lab); assert.ok(perto(n.q, 0.6, 0.025), `Banco de carro devia render 0,60, rendeu ${f2(n.q)}.${porque({ ...n, motivos: '' })}`);
});
test('dormir em lugar ruim aparece na explicação e deixa dor nas costas; em cama boa, não', async () => {
  const b = base(); const passar = async (local) => { const lab = await quarto({ local, temp: b.temp }); ateDeitar(lab); pegarNoSono(lab); minutos(lab.sim, 7 * 60, { aCada: (s) => !s.jogador.dormindo }); if (lab.sim.jogador.dormindo) lab.sim.comandos.executar('Acordar'); minutos(lab.sim, 5); return { dor: lab.sim.saude.dor(), motivos: (lab.sim.sono.ultimaNoite?.motivos ?? []).join(' '), quadro: JSON.stringify(lab.sim.saude.quadro?.()?.partes?.filter((p) => p.dor > 0).map((p) => p.nome) ?? []) }; };
  const chao = await passar(null), cama = await passar('cama_solteiro'); assert.match(chao.motivos, /chão|duro|colch|costas|lugar ruim/i, `Dormiu no chão e o jogo não disse que foi isso: "${chao.motivos}"`); assert.ok(chao.dor > cama.dor, `Uma noite no chão devia doer mais que na cama: ${chao.dor} contra ${cama.dor} (partes doendo: ${chao.quadro}).`);
});
test('a pessoa sabe antes de deitar: a estimativa vem em palavras, muda com o lugar e não mostra número', async () => {
  const { sim, obj } = await quarto({}); const chao = sim.sono.estimativa?.(null), cama = sim.sono.estimativa?.(obj); assert.ok(chao && cama, 'sim.sono.estimativa(obj) não existe: a tela de dormir não tem o que mostrar.'); for (const [nome, e] of [['chão', chao], ['cama', cama]]) { for (const c of ['conforto', 'seguranca', 'tempoParaDormir']) { assert.equal(typeof e[c], 'string', `estimativa(${nome}).${c} devia ser frase, veio ${JSON.stringify(e[c])}`); assert.ok(e[c].trim().length > 1 && !/^\w+(\.\w+)+$/.test(e[c]), `estimativa(${nome}).${c} está crua: "${e[c]}"`); } assert.doesNotMatch(e.conforto + e.seguranca, /\d/, `A estimativa devia ser em palavras: "${e.conforto} ${e.seguranca}"`); assert.ok(Array.isArray(e.motivos), 'estimativa().motivos devia ser lista de frases.'); }
  assert.notEqual(chao.conforto, cama.conforto, 'Chão e cama prometem o mesmo conforto.'); acharObjeto(sim, 'geladeira'); encostar(sim, obj);
});
