import test from 'node:test'; import assert from 'node:assert/strict';
import { cena, corpo, ar, rodar, anotar, ate, intocavel, semFalhas } from './apoio_ameaca.js';

/** A mesma rua, os mesmos corpos, a mesma pessoa andando em linha reta por 60 m. Só muda a umidade. */
async function rua(umidade, semente, correr = false) {
  const s = await cena({ umidade, semente, x: 22, z: 47 }), so = s.sementes.para('cena'), j = s.jogador; for (let i = 0; i < 8; i++) s.serenados.criar({ x: so.entre(34, 78), z: so.entre(44, 50), acomodar: true, umid: umidade, tipo: 'comum' });
  let feridas = 0, perseguiram = new Set(); s.eventos.em('ameaca:feriu', () => feridas++); s.eventos.em('estado', (e) => { if (e.depois === 'perseguindo') perseguiram.add(e.ser.id); }); j.querer.x = 1; j.querer.correr = correr;
  for (let i = 0; i < 90 && j.vivo && j.x < 84; i++) { j.querer.z = Math.max(-1, Math.min(1, (47 - j.z) * 0.6)); rodar(s, 0.5, 1 / 30); } semFalhas(s, 'serenados', 'populacao'); return { passou: j.vivo && j.x >= 84 && feridas === 0, feridas, perseguiram: perseguiram.size };
}
test('regra central: a mesma rua a 30% se atravessa a pé, a 80% é perigosa', async () => {
  const conta = async (u) => { let passou = 0, feridas = 0, atras = 0; for (const m of ['a', 'b', 'c', 'd', 'e', 'f']) { const r = await rua(u, m); passou += r.passou; feridas += r.feridas; atras += r.perseguiram; } return { passou, feridas, atras }; };
  const seco = await conta(0.3), umido = await conta(0.8); console.log('6 travessias a pé, 8 infectados: 30%', JSON.stringify(seco), '| 80%', JSON.stringify(umido));
  assert.ok(seco.passou >= 5, `a 30% passa quase sempre: ${seco.passou} de 6`); assert.ok(umido.passou <= 1, `a 80% quase nunca sai inteiro: ${umido.passou} de 6`); assert.ok(umido.atras > seco.atras * 2, 'muito mais gente atrás no úmido'); assert.ok(umido.feridas > 10);
});
test('a atividade segue a curva da regra e a opção de partida', async () => { const s = await cena(); const a = (u) => s.serenados.atividadeDe(u); assert.ok(a(0.3) < 0.05); assert.ok(a(0.25) === 0); assert.ok(Math.abs(a(0.55) - 0.5) < 0.02); assert.ok(a(0.8) > 0.95); assert.equal(a(0.9), 1); });
test('acorda em etapas: treme antes, levanta depois, e a pessoa atenta percebe', async () => {
  const s = await cena({ umidade: 0.3 }), z = s.serenados.criar({ x: 46.5, z: 47, tipo: 'comum', estado: 'dormente', postura: 'caido', umid: 0.3 }), l = anotar(s, 'estado', 'frase'); s.jogador.olharPara(z.x, z.z); rodar(s, 5, 1 / 30); assert.equal(z.estado, 'dormente'); ar(s, 0.85, 0.6);
  assert.ok(ate(s, () => z.estado === 'despertando', 40), 'começa a acordar com a chuva'); assert.ok(l.frase.some((f) => f.tom === 'medo'), 'a pessoa sentiu'); const t0 = s.segundos; assert.ok(ate(s, () => z.estado === 'vagando', 20)); const levou = s.segundos - t0; assert.ok(levou > 1 && levou < 12, `levou ${levou.toFixed(1)} s levantando`);
  const e = l.estado.filter((x) => x.ser === z).map((x) => x.depois); assert.deepEqual(e.slice(0, 2), ['despertando', 'vagando']);
});
test('inércia: encharcado continua horas no seco, recente e comum param antes, ressecado mal levanta', async () => {
  const s = await cena({ umidade: 0.3, x: 5, z: 100 }); const g = ['comum', 'recente', 'encharcado', 'ressecado'].map((tipo, i) => corpo(s, { tipo, x: 60 + i * 9, z: 20, umid: 0.95, estado: 'vagando' })); const parou = {};
  for (let min = 0; min < 300; min += 5) { rodar(s, 12.5, 0.25); for (const z of g) if (z.estado === 'dormente' && parou[z.tipo] === undefined) parou[z.tipo] = min; } console.log('minutos de jogo até parar a 30%:', JSON.stringify(parou));
  assert.ok(parou.comum > 10 && parou.comum < 120, `comum: ${parou.comum}`); assert.ok(parou.recente <= 180); assert.ok(parou.encharcado === undefined || parou.encharcado > parou.comum * 3, 'encharcado aguenta horas'); assert.ok(parou.ressecado <= parou.encharcado || parou.encharcado === undefined);
});
test('ressecado parece morto até molhar', async () => {
  const s = await cena({ umidade: 0.45, x: 5, z: 100 }), z = s.serenados.criar({ x: 60, z: 20, tipo: 'ressecado', estado: 'dormente', postura: 'sentado', umid: 0.2 }); rodar(s, 60, 0.25); assert.equal(z.estado, 'dormente', 'a 45% nem se mexe'); ar(s, 0.6, 0.8); assert.ok(ate(s, () => z.estado !== 'dormente', 60, 0.1), 'choveu, voltou'); assert.ok(ate(s, () => z.atividade > 0.5, 60, 0.1));
});
test('congela no meio do passo no ar seco e retoma na garoa', async () => {
  const s = intocavel(await cena({ umidade: 0.25, x: 5, z: 100 })), z = corpo(s, { x: 60, z: 47, umid: 0.4 }); assert.ok(ate(s, () => z.estado === 'dormente', 300, 0.1)); assert.ok(['congelado', 'caido', 'encostado', 'sentado', 'de_pe', 'debaixo'].includes(z.postura)); const onde = [z.x, z.z]; rodar(s, 30, 0.25); assert.deepEqual([z.x, z.z], onde, 'parado de verdade'); ar(s, 0.7, 0.3); assert.ok(ate(s, () => z.estado === 'vagando', 90, 0.1), 'a garoa devolve');
});
test('correr no seco acorda quem está perto; andar não', async () => {
  const acordou = async (correr) => { let n = 0; for (const m of ['a', 'b', 'c']) { const s = intocavel(await cena({ umidade: 0.3, semente: m, x: 24, z: 47 })); for (let i = 0; i < 6; i++) s.serenados.criar({ x: 32 + i * 5, z: i % 2 ? 44.6 : 49.4, estado: 'dormente', postura: 'caido', tipo: 'comum', umid: 0.3 }); const l = anotar(s, 'estado'); s.jogador.querer.x = 1; s.jogador.querer.correr = correr; rodar(s, correr ? 10 : 22, 1 / 30); n += l.estado.filter((e) => e.depois === 'despertando').length; } return n; };
  const andando = await acordou(false), correndo = await acordou(true); assert.ok(andando <= 2, `andando acordou ${andando}`); assert.ok(correndo >= 9, `correndo acordou ${correndo}`);
});
