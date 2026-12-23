// Aceite da fase 4: "a mesma rua fica atravessável na seca e perigosa na chuva". Mesma semente, mesmos 12 serenados nos mesmos lugares, mesmo jogador andando.
import test from 'node:test';
import assert from 'node:assert/strict';
import { rodar, semFalhas } from '../apoio.js';
import { patio, climaFixo, porSerenado, sorteioDaProva, caca, num, ferimentos, relogio, irParaHora, avancarSo, ouvirTextos, sinais, PASSO } from './fase4_5_ajuda.js';

const DE = 50.5, ATE = 116, EIXO = 47;          // a rua do pátio vai de z 43 a 50; as calçadas são z 43 e z 50
const SEMENTES = ['ladeira', 'esquina', 'praça', 'viela', 'ponto de ônibus', 'feira'];
/** Atravessa a rua andando. Devolve quem perseguiu, se chegou, e o que o jogador sofreu. */
async function atravessar(semente, tempo, crono) {
  const sim = await patio({ semente, x: 12.5, z: 35.5 }); climaFixo(sim, { umidade: 0.22 }); const s = sorteioDaProva('rua', semente);
  for (let i = 0; i < 12; i++) porSerenado(sim, 66.5 + i * 4, i % 2 ? 50.5 : 43.5, { ang: s.entre(-Math.PI, Math.PI) });
  rodar(sim, 10, PASSO); if (tempo === 'chuva') climaFixo(sim, { umidade: 0.92, chuva: 0.8 }); rodar(sim, 40, PASSO);
  const j = sim.jogador; j.por(DE, EIXO + 0.5, 0); const cacaram = new Set(); let agarrado = 0, chegou = false;
  for (let t = 0; t < 60 && !chegou && j.vivo; t += PASSO) { j.querer.x = 1; j.querer.z = Math.max(-1, Math.min(1, (EIXO + 0.5 - j.z) * 0.8)); sim.passo(PASSO); for (const z of sim.serenados.lista) if (caca(z)) cacaram.add(z.id); if (j.agarrado) agarrado += PASSO; chegou = j.x >= ATE; }
  crono.confere(`a rua "${semente}" com ${tempo}`); semFalhas(sim, 'serenados', 'som'); return { semente, cacaram: cacaram.size, chegou, vivo: j.vivo, agarrado, feridas: ferimentos(sim).length };
}
const conta = (l) => l.map((r) => `${r.semente}: ${r.cacaram} de 12 perseguiram, ${r.vivo ? (r.chegou ? 'chegou' : 'não chegou') : 'morreu'}, ${r.feridas} ferida(s), ${num(r.agarrado, 1)} s agarrado`).join('\n  ');
test('a mesma rua: na seca se atravessa andando; na chuva vira emergência', async () => {
  const crono = relogio(44); const seca = [], chuva = []; for (const s of SEMENTES) { seca.push(await atravessar(s, 'seca', crono)); chuva.push(await atravessar(s, 'chuva', crono)); }
  const texto = `\nSECA (22% de umidade)\n  ${conta(seca)}\nCHUVA (92%)\n  ${conta(chuva)}`;
  assert.ok(seca.every((r) => r.chegou && r.vivo && !r.feridas && !r.agarrado), `Na seca o jogador devia atravessar inteiro em todas as sementes.${texto}`);
  assert.ok(seca.every((r) => r.cacaram <= 1), `Na seca, com todos a 3,5 m ou mais do caminho, no máximo um devia chegar a perseguir.${texto}`);
  assert.ok(chuva.filter((r) => r.cacaram >= 3).length >= 5, `Na chuva pelo menos 3 deviam perseguir ("três são uma emergência") em 5 das 6 sementes.${texto}`);
  assert.ok(chuva.filter((r) => !r.chegou || r.feridas || r.agarrado > 0).length >= 3, `Perigosa quer dizer que custa: em metade das sementes o jogador devia ser agarrado, ferido ou barrado.${texto}`);
});

/** Clima de verdade, estação chuvosa do Planalto: espera a primeira chuva cair com o jogador na rua e 8 dormentes por perto. */
async function esperarChuva(semente) {
  const sim = await patio({ semente, x: 58.5, z: 47.5, opcoes: { mes: 1 } }); const textos = ouvirTextos(sim); irParaHora(sim, 9);
  const limpou = avancarSo(sim, ['clima', 'ambiente'], 10 * 1440, () => sim.clima.agora(58.5, 47.5).chuva < 0.02); assert.ok(limpou, 'Dez dias de janeiro e a chuva não parou nenhuma vez.');
  const caiu = avancarSo(sim, ['clima', 'ambiente'], 12 * 1440, () => sim.clima.agora(58.5, 47.5).chuva >= 0.3); assert.ok(caiu, 'Doze dias de janeiro no Planalto sem uma pancada de chuva (chuva >= 0,3): a estação chuvosa pede pancadas fortes.');
  const comeco = sim.tempo.minutos; const l = []; for (let i = 0; i < 8; i++) l.push(porSerenado(sim, 74.5 + i * 3, i % 2 ? 50.5 : 43.5, { ang: i })); const estados = []; sim.eventos.em('estado', (e) => { if (l.includes(e.ser)) estados.push(e); });
  rodar(sim, 45 * 2.5, 1 / 15); const daHora = textos.filter((x) => x.minuto >= comeco - 180).map((x) => x.texto).concat(sinais(sim)); return { daHora, estados, u: sim.clima.umidadeEm(80, 47, 0) };
}
test('com o clima de verdade, a chuva acorda a rua e o jogador recebe um sinal do motivo', async () => {
  const r = await esperarChuva('sinal'); assert.ok(r.u >= 0.7, `Chovendo no Planalto a umidade da rua devia passar de 70%; está em ${num(r.u * 100, 0)}%.`); const acordaram = new Set(r.estados.filter((e) => e.antes === 'dormente').map((e) => e.ser.id)).size; assert.ok(acordaram >= 6, `45 minutos de chuva depois, ${acordaram} de 8 dormentes acordaram.`);
  const causa = /chuv|chov|umid|úmid|molhad|sereno|orvalh|garoa|temporal|pingo|goteja|encharc|ar (pesad|gross)|cheiro de terra/i; const achou = r.daHora.filter((x) => causa.test(x)); assert.ok(achou.length, `O jogador devia receber algum sinal (frase, aviso, rádio ou clima.sinais()) de que o ar molhou. Textos das 3 h antes e dos 45 min depois da chuva: ${JSON.stringify(r.daHora.slice(0, 12))}.`);
});
test('o jogador entende que foi a chuva que acordou a rua: algum texto liga uma coisa à outra', async () => {
  const todos = []; for (const s of ['liga1', 'liga2', 'liga3']) { const r = await esperarChuva(s); todos.push(...r.daHora); }
  const agua = /chuv|chov|umid|úmid|molhad|sereno|orvalh|garoa|temporal|\bar\b|água/i, mexer = /acord|levant|mex|despert|agit|and(a|am|ando)\b|v[êe]m\b|vindo|caç|persegu|de pé|gem(e|em|ido)/i, quem = /eles|elas|serenad|infectad|mort[oa]s|corpos?|rua inteira|a rua|coisas/i;
  const liga = todos.filter((x) => agua.test(x) && mexer.test(x) && quem.test(x)); assert.ok(liga.length, `Em três chuvas nenhum texto ligou a umidade aos serenados acordando ("o jogador percebe o motivo"). Vieram: ${JSON.stringify([...new Set(todos)].slice(0, 15))}.`);
});
