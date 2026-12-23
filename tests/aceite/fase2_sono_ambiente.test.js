// Tabela "Modificadores da qualidade do sono" da seção 5.1, parte 1: o que vem do quarto. Cada linha compara duas noites iguais, com e sem a condição.
import test from 'node:test';
import { assert, minutos, dar, tentar, encostar } from './apoio_fases.js'; import { conforto, noite, perto } from './apoio_sono.js';
let ok = null, falhou = null; try { ok = await conforto(); } catch (e) { falhou = e; } const base = () => { if (falhou) throw falhou; return ok; };
const f2 = (v) => (Number.isFinite(v) ? v.toFixed(2) : 'não deu para medir'); const conta = (n) => `${n.acordou ? ` Acordou no meio: ${n.acordou.motivo}.` : ''} Motivos dados: "${n.motivos || 'nenhum'}".`;
const explica = (n, re, oque) => assert.match(n.motivos, re, `A noite rendeu ${f2(n.q)} por causa de ${oque} e o jogo não disse isso. Motivos dados: "${n.motivos || 'nenhum'}".`);

for (const [nome, graus, re] of [['calor', [33, 37], /calor|quente|abafad|suor|suad|suei/i], ['frio', [13, 5], /frio|gelad|tremend/i]]) test(`${nome} desconfortável: 0,75 a 0,95, e a pessoa diz que foi o ${nome}`, async () => {
  const b = base(); const r = []; for (const temp of graus) { const n = await noite({ temp }); r.push(n); const f = n.q / b.q; assert.ok(f >= 0.73 && f <= 0.97, `A ${temp} °C a noite devia render de 0,75 a 0,95 do normal, rendeu ${f2(f)} (${f2(n.q)} contra ${f2(b.q)} a ${b.temp} °C).${conta(n)}`); explica(n, re, nome); } assert.ok(r[1].q <= r[0].q + 0.01, `Quanto pior o ${nome}, pior o sono: ${graus[0]} °C rendeu ${f2(r[0].q)} e ${graus[1]} °C rendeu ${f2(r[1].q)}.`);
});
test('coberta resolve o frio: com cobertor a mesma noite rende mais', async () => {
  const sem = await noite({ temp: 13 }); const com = await noite({ temp: 13, antes: (lab) => { lab.coberta = dar(lab.sim, 'cobertor'); }, args: (lab) => ({ coberta: lab.coberta }) }); assert.ok(com.q > sem.q + 0.02, `A 13 °C o cobertor não mudou nada: ${f2(sem.q)} sem, ${f2(com.q)} com.${conta(com)}`);
});
test('pernilongo sem mosquiteiro, repelente ou ventilador: 0,80, e cada uma das três proteções resolve', async () => {
  const quente = { temp: 27, umid: 0.85, opcoes: { mes: 12 }, mosquiteiro: false }; const sem = await noite(quente); const com = await noite({ ...quente, mosquiteiro: true }); const f = sem.q / com.q; assert.ok(perto(f, 0.8, 0.025), `Noite quente e úmida sem proteção devia render 0,80 da protegida, rendeu ${f2(f)} (${f2(sem.q)} contra ${f2(com.q)}).${conta(sem)}`); explica(sem, /pernilongo|mosquito|muriçoca|picad|zumbid/i, 'pernilongo');
  const vento = await noite({ ...quente, antes: ({ sim }) => { const v = sim.mundo.por({ tipo: 'ventilador', x: 12, z: 30, k: 0, r: 0 }); encostar(sim, v); if (!v.ligado) { const r = tentar(sim, 'Ligar', { obj: v }); assert.ok(r.ok || v.ligado, `Não consegui ligar o ventilador: ${r.motivo}`); } } }); assert.ok(vento.q > sem.q * 1.15, `O ventilador ligado não espantou os pernilongos: ${f2(vento.q)} contra ${f2(sem.q)} sem ele.${conta(vento)}`);
  const pele = await noite({ ...quente, antes: ({ sim }) => { const r = dar(sim, 'repelente'); const l = sim.itens.acoes?.(r, 'bolsos') ?? []; const o = l.find((v) => /passar|repelente|usar/i.test(v.texto) && !v.motivo); assert.ok(o, `Tenho repelente e o jogo não deixa passar. Ações: ${l.map((v) => v.texto).join(', ') || 'nenhuma'}.`); assert.ok(sim.comandos.executar(o.comando, o.args).ok); minutos(sim, 20); } }); assert.ok(pele.q > sem.q * 1.15, `O repelente não adiantou: ${f2(pele.q)} contra ${f2(sem.q)} sem ele.${conta(pele)}`);
});
test('ruído alto: 0,60 a 0,90 enquanto não acorda, e a pessoa diz que foi o barulho', async () => {
  const b = base(); const vistos = []; let bom = null;
  for (const dist of [5, 9, 13, 17, 21, 25]) { const n = await noite({ temp: b.temp, deitando: ({ ar }) => { ar.barulho = true; }, durante: ({ sim }) => { sim.som.emitir({ tipo: 'gerador', x: 11.5, z: 29.5 - dist, k: 0 }); } }); const f = n.q / b.q; vistos.push(`${dist} m: ${n.acordou ? 'acordou' : f2(f)}`); if (Number.isFinite(f) && f <= 0.905) { bom = { n, f, dist }; break; } }
  assert.ok(bom, `Um gerador (alcance 30 m) roncando a noite toda perto da janela não estragou o sono em distância nenhuma: ${vistos.join('; ')}.`); assert.ok(bom.f >= 0.58, `Barulho a ${bom.dist} m rendeu ${f2(bom.f)}; o prompt limita em 0,60. ${vistos.join('; ')}`); explica(bom.n, /barulh|ruído|som|gerador|motor|ronc/i, 'barulho');
});
test('porta trancada e barricada: 1,05', async () => {
  const b = base(); const n = await noite({ temp: b.temp, antes: ({ sim }) => { for (const o of sim.mundo.objetos.values()) { const c = sim.mundo.comodo(o.x, o.z, o.k); if (o.lado === undefined || !(o.x >= 10 && o.x < 20 && o.z >= 30 && o.z < 38) || !c) continue; sim.mundo.mudar(o, { aberta: false, tabuas: 3, ...(o.tipo.startsWith('porta') ? { trancada: true } : {}) }); } } });
  const f = n.q / b.q; assert.ok(perto(f, 1.05, 0.02), `Com tudo trancado e pregado a noite devia render 1,05 do normal, rendeu ${f2(f)} (${f2(n.q)} contra ${f2(b.q)}).${conta(n)}`);
});
