// Um ano de tempo em três sementes, contra a tabela da seção 4 do prompt mestre.
import test from 'node:test'; import assert from 'node:assert/strict'; import { noPatio, semFalhas } from '../apoio.js';
const X = { planalto: 1000, serra: 2800, litoral: 5000 };
const quantil = (l, p) => [...l].sort((a, b) => a - b)[Math.floor((l.length - 1) * p)];
/** Roda só o clima, de 4 em 4 minutos, por n dias. ver(sim, f por região, hora, mes) */
async function anoInteiro(semente, dias, ver) { const sim = await noPatio({ semente }); for (let d = 0; d < dias; d++) for (let m = 0; m < 1440; m += 4) { sim.tempo.minutos = 420 + d * 1440 + m; sim.segundos += 10; sim.clima.passo(10); ver(sim, sim.tempo.hora, sim.tempo.data.mes); } semFalhas(sim, 'clima'); return sim; }
for (const semente of ['brasil', 'sereno', 'outra']) test(`umidade, chuva e frio de cada região no ano (${semente})`, async () => {
  const T = {}, vistos = new Set(); const g = (r, m) => (T[`${r}${m}`] ??= { tarde: [], chuva: 0, minima: [], neblina: 0 });
  await anoInteiro(semente, 365, (sim, h, mes) => { for (const r in X) { const f = sim.clima.agora(X[r], 0), o = g(r, mes); vistos.add(f.estado); if (Math.abs(h - 15) < 0.034) o.tarde.push(f.umidade); if (Math.abs(h - 5.5) < 0.034) o.minima.push(f.temp); if (f.chuva > 0.05) o.chuva += 4 / 60; if (f.neblina > 0.4) o.neblina += 4 / 60; for (const c of ['umidade', 'nuvens', 'chuva', 'neblina', 'sol', 'lua', 'fumaca', 'molhado', 'enxurrada']) if (!(f[c] >= 0 && f[c] <= 1)) throw new Error(`${r} ${c} = ${f[c]}`); if (!(f.temp > -8 && f.temp < 46)) throw new Error(`temperatura ${f.temp}`); } });
  const seca = [6, 7, 8, 9, 5], aguas = [11, 12, 1, 2, 3, 4]; const tardes = (r, ms) => ms.flatMap((m) => g(r, m).tarde), soma = (r, ms, c) => ms.reduce((s, m) => s + g(r, m)[c], 0);
  const ps = tardes('planalto', seca); assert.ok(ps.filter((u) => u >= 0.14 && u <= 0.36).length / ps.length > 0.85, `tarde seca do Planalto: ${quantil(ps, 0.05).toFixed(2)} a ${quantil(ps, 0.95).toFixed(2)}`);
  const pa = tardes('planalto', aguas); assert.ok(quantil(pa, 0.5) >= 0.58 && quantil(pa, 0.5) <= 0.9, `tarde das águas no Planalto: mediana ${quantil(pa, 0.5).toFixed(2)}`);
  const ls = tardes('litoral', seca), la = tardes('litoral', aguas); assert.ok(ls.filter((u) => u >= 0.57 && u <= 0.83).length / ls.length > 0.8, `litoral maio a setembro ${quantil(ls, 0.1)} a ${quantil(ls, 0.9)}`); assert.ok(quantil(la, 0.5) >= 0.66 && quantil(la, 0.9) <= 0.97, `litoral outubro a abril mediana ${quantil(la, 0.5)}`);
  assert.ok(soma('planalto', aguas, 'chuva') > soma('planalto', seca, 'chuva') * 15, `chove nas águas ${soma('planalto', aguas, 'chuva').toFixed(0)} h, na seca ${soma('planalto', seca, 'chuva').toFixed(0)} h`);
  assert.ok(quantil(g('planalto', 7).minima, 0.5) < 14, 'noite fria no Planalto'); assert.ok(quantil(g('litoral', 7).minima, 0.5) > quantil(g('planalto', 7).minima, 0.5) + 2, 'litoral ameno'); assert.ok(soma('serra', seca, 'neblina') > 120, `neblina na serra: ${soma('serra', seca, 'neblina').toFixed(0)} h`);
  for (const e of ['limpo', 'nublado', 'garoa', 'chuva', 'temporal', 'neblina', 'seca', 'frente_fria', 'onda_de_calor', 'queimada']) assert.ok(vistos.has(e), `nunca apareceu: ${e}`);
});
test('a chuva volta ao Planalto em outubro, depois de dias abafados, com temporal', async () => {
  for (const semente of ['a', 'b', 'c', 'd']) {
    let primeira = null, antes = 0, calor = 0; const frases = []; const sim = await noPatio({ semente, opcoes: { mes: 9 } }); sim.jogador.vivo = true; sim.eventos.em('frase', (f) => frases.push(f.texto)); const marco = sim.clima.marcoDaChuva; const eventos = []; sim.eventos.em('clima', (e) => { if (e.macro === 'planalto') eventos.push([sim.tempo.minutos, e.depois]); });
    for (let m = 420; m < 45 * 1440; m += 2) { sim.tempo.minutos = m; sim.segundos += 5; sim.clima.passo(5); const f = sim.clima.agora(1000, 0), d = sim.tempo.data; if (d.mes === 10 && d.dia === 1) antes = Math.max(antes, f.umidade * (sim.tempo.hora > 12 && sim.tempo.hora < 16)); if (m > marco - 2880 && m < marco - 200 && sim.tempo.hora > 14 && sim.tempo.hora < 16) calor = Math.max(calor, f.temp); if (m > marco - 1 && primeira === null && f.chuva > 0.5) primeira = { m, d: d.dia, mes: d.mes, estado: f.estado }; }
    assert.ok(primeira && primeira.mes === 10 && primeira.d >= 2 && primeira.d <= 9, `primeira chuva ${JSON.stringify(primeira)}`); assert.equal(primeira.estado, 'temporal'); assert.ok(antes < 0.45, `1º de outubro ainda seco: ${antes}`); assert.ok(calor > 31, `calor antes: ${calor}`); assert.ok(eventos.some(([m, e]) => e === 'temporal' && Math.abs(m - marco) < 5)); semFalhas(sim, 'clima');
  }
});
