// Seção 4: "A chuva de outubro é o grande marco de dificuldade." De 1º de setembro a 31 de outubro, dia a dia.
import test from 'node:test';
import { assert, anotarClima, mediasDoDia, media, n1, pct } from './apoio_6_8.js';
const c = await anotarClima({ mes: 9, dias: 61 }); const inteiro = () => assert.equal(c.faltou, null, c.faltou);
const tarde = mediasDoDia(c.planalto, 'umidade', 13, 17), dia = mediasDoDia(c.planalto, 'umidade'), chuva = Object.values(c.planalto.reduce((o, a) => ((o[a.dia] = Math.max(o[a.dia] || 0, a.chuva)), o), {}));
test('setembro ainda é seco no Planalto; outubro já é molhado', () => { inteiro(); const s = media(tarde.slice(0, 25)), o = media(dia.slice(35)); assert.ok(s <= 0.35, `setembro, à tarde: esperava até 35%; veio ${pct(s)}`); assert.ok(o >= 0.6, `outubro, média do dia: esperava 60% ou mais; veio ${pct(o)}`); });
test('a chuva chega em outubro', () => { inteiro(); const s = chuva.slice(0, 30).filter((v) => v > 0.3).length, o = chuva.slice(30).filter((v) => v > 0.3).length; assert.ok(o >= 8 && o >= s * 3, `esperava ao menos 8 dias de chuva em outubro, e 3 vezes mais que em setembro; veio ${o} contra ${s}`); });
test('o calendário acompanha', () => { inteiro(); assert.equal(c.sim.tempo.data.nomeMes, 'novembro', `depois de 61 dias desde 1º de setembro esperava novembro; veio ${c.sim.tempo.data.nomeMes}`); });
