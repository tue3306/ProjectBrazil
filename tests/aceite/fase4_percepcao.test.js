// Fase 4, seções 8.1 e 10.1: visão em cone, luz e parede; ouvido; e a caçada que vai até a última posição percebida.
import test from 'node:test';
import assert from 'node:assert/strict';
import { rodar, semFalhas } from '../apoio.js';
import { patio, climaFixo, porSerenado, vedarCasa, irParaHora, dist, caca, num, olhando, PASSO } from './fase4_5_ajuda.js';

const N = 8;
/** Serenado acordado e calmo em campo aberto; o jogador surge calado e parado a d metros, na frente ou atrás. Percebeu em ate segundos? */
async function percebe({ semente, d, giro = 0, sol = 0.9, lua = 0.5, hora, ate = 2 }) {
  const sim = await patio({ semente, x: 12.5, z: 110.5 }); if (hora !== undefined) irParaHora(sim, hora); climaFixo(sim, { umidade: 0.9, sol, lua }); const s = porSerenado(sim, 80.5, 90.5, { estado: 'vagando', ang: 1 }); rodar(sim, 2, PASSO); if (caca(s)) return true;
  sim.jogador.por(s.x + Math.sin(s.ang + giro) * d, s.z + Math.cos(s.ang + giro) * d, 0); for (let t = 0; t < ate; t += 0.25) { rodar(sim, 0.25, PASSO); if (caca(s)) return true; } return false;
}
const quantos = async (op) => { let n = 0; for (let i = 0; i < N; i++) if (await percebe({ semente: `olho${i}`, ...op })) n++; return n; };
test('enxerga em cone: vê quem está na frente a 8 m e não vê quem está calado atrás', async () => { const frente = await quantos({ d: 8, ate: 3 }), costas = await quantos({ d: 8, giro: Math.PI }); assert.ok(frente >= 7, `De frente, a 8 m, de dia: só ${frente} de ${N} perceberam o jogador.`); assert.ok(costas <= 2, `Pelas costas, a 8 m, parado e calado: ${costas} de ${N} perceberam; a visão devia ser um cone.`); });
test('no escuro enxerga menos longe do que de dia', async () => {
  const alcance = async (op) => { let soma = 0; for (let i = 0; i < 5; i++) { let longe = 0; for (const d of [2, 4, 6, 8, 11, 14, 18, 23, 28]) if (await percebe({ semente: `luz${i}`, d, ate: 3, ...op })) longe = d; soma += longe; } return soma / 5; };
  const dia = await alcance({ hora: 12, sol: 1 }), noite = await alcance({ hora: 1, sol: 0, lua: 0 }); assert.ok(dia >= 8, `De dia devia ver alguém em campo aberto a pelo menos 8 m; viu até ${num(dia, 1)} m.`); assert.ok(noite < dia * 0.75, `A luz conta: de noite sem lua viu até ${num(noite, 1)} m, e de dia até ${num(dia, 1)} m.`);
});
test('parede tampa: calado dentro da casa fechada, não é percebido por quem está do lado de fora', async () => {
  let dentro = 0, fora = 0; for (let i = 0; i < N; i++) for (const lado of ['dentro', 'fora']) { const sim = await patio({ semente: `parede${i}`, x: 12.5, z: 110.5 }); climaFixo(sim, { umidade: 0.9 }); vedarCasa(sim); const s = porSerenado(sim, 35.5, 33.5, { estado: 'vagando', ang: -Math.PI / 2 }); rodar(sim, 0.5, PASSO); sim.jogador.por(lado === 'dentro' ? 27.5 : 31.5, 33.5, 0); s.ang = olhando(s, sim.jogador); let viu = false; for (let t = 0; t < 4 && !viu; t += 0.25) { rodar(sim, 0.25, PASSO); viu = caca(s); } if (viu) lado === 'dentro' ? dentro++ : fora++; }
  assert.ok(fora >= 7, `Sem parede no meio, a 4 m e de frente, só ${fora} de ${N} perceberam.`); assert.equal(dentro, 0, `Com parede no meio e o jogador calado, ${dentro} de ${N} perseguiram através da parede.`);
});
test('ouvido: agachado a 5 m passa batido; correndo a 9 m chama', async () => {
  const testar = async (d, op) => { let n = 0; for (let i = 0; i < N; i++) { const sim = await patio({ semente: `passo${i}`, x: 12.5, z: 110.5 }); climaFixo(sim, { umidade: 0.55 }); const s = porSerenado(sim, 80.5, 90.5, { estado: 'vagando' }); rodar(sim, 2, PASSO); const j = sim.jogador, a = s.ang + Math.PI; j.por(s.x + Math.sin(a) * d, s.z + Math.cos(a) * d, 0); let viu = false; sim.eventos.em('estado', (e) => { if (e.ser === s && ['investigando', 'perseguindo', 'atacando'].includes(e.depois)) viu = true; }); for (let t = 0; t < 4 && !viu; t += 0.5) { const v = Math.round(t * 2) % 2 ? 1 : -1; Object.assign(j.querer, { x: Math.cos(a) * v, z: -Math.sin(a) * v, ...op }); rodar(sim, 0.5, PASSO); } if (viu) n++; } return n; };
  const agachado = await testar(5, { agachar: true, correr: false }), andando = await testar(4, { agachar: false, correr: false }), correndo = await testar(9, { agachar: false, correr: true });
  assert.ok(agachado <= 2, `Agachado (2 m de alcance) a 5 m, pelas costas: ${agachado} de ${N} notaram.`); assert.ok(andando >= 6, `Andando (6 m) a 4 m, pelas costas: só ${andando} de ${N} notaram.`); assert.ok(correndo >= 6, `Correndo (14 m) a 9 m, pelas costas: só ${correndo} de ${N} notaram.`);
});
test('não têm conhecimento perfeito: vão até a última posição percebida, procuram e desistem', async () => {
  const linhas = []; let foram = 0, adivinharam = 0, desistiram = 0; for (let i = 0; i < 6; i++) {
    const sim = await patio({ semente: `ultima${i}`, x: 70.5 }); climaFixo(sim, { umidade: 0.9 }); const s = porSerenado(sim, 58.5, 90.5, { estado: 'vagando', ang: Math.PI / 2 }); const j = sim.jogador; for (let t = 0; t < 6 && !caca(s); t += 0.25) { s.ang = olhando(s, j); rodar(sim, 0.25, PASSO); } if (!caca(s)) { linhas.push(`${i}: nunca perseguiu (${s.estado})`); continue; }
    const ultima = { x: j.x, z: j.z }; j.por(24.5, 20.5, 0); const longe0 = dist(s, j); let perto = Infinity, chegouNoJogador = Infinity; for (let t = 0; t < 25; t += 0.25) { rodar(sim, 0.25, PASSO); perto = Math.min(perto, dist(s, ultima)); chegouNoJogador = Math.min(chegouNoJogador, dist(s, j)); }
    if (perto <= 2.5) foram++; if (chegouNoJogador < longe0 * 0.6) adivinharam++; rodar(sim, 120, PASSO); const calmo = ['vagando', 'dormente'].includes(s.estado); if (calmo) desistiram++; linhas.push(`${i}: chegou a ${num(perto, 1)} m da última posição e a ${num(chegouNoJogador, 1)} m do jogador escondido (estava a ${num(longe0, 0)}); no fim ${s.estado}`); semFalhas(sim, 'serenados');
  }
  const texto = `\n  ${linhas.join('\n  ')}`; assert.ok(foram >= 5, `Só ${foram} de 6 foram até a última posição percebida.${texto}`); assert.equal(adivinharam, 0, `${adivinharam} de 6 foram na direção do esconderijo sem ter visto nem ouvido nada.${texto}`); assert.ok(desistiram >= 5, `Memória curta: 2 min e meio depois só ${desistiram} de 6 tinham voltado a vagar ou dormir.${texto}`);
});
test('quem perde de vista passa por "procurando" antes de voltar a vagar', async () => {
  const sim = await patio({ semente: 'procura', x: 70.5 }); climaFixo(sim, { umidade: 0.9 }); const s = porSerenado(sim, 60.5, 90.5, { estado: 'vagando', ang: Math.PI / 2 }); const lista = []; sim.eventos.em('estado', (e) => { if (e.ser === s) lista.push(e.depois); }); for (let t = 0; t < 6 && !caca(s); t += 0.25) { s.ang = olhando(s, sim.jogador); rodar(sim, 0.25, PASSO); } assert.ok(caca(s), `A 10 m, de dia e de frente, nem perseguiu; está ${s.estado}.`); sim.jogador.por(24.5, 20.5, 0); rodar(sim, 120, PASSO);
  const p = lista.indexOf('perseguindo'), q = lista.indexOf('procurando', p), v = lista.findIndex((e, i) => i > q && (e === 'vagando' || e === 'dormente')); assert.ok(p >= 0 && q > p && v > q, `Esperado perseguindo → procurando → vagando ou dormente; veio ${lista.join(' → ')}.`);
});
test('o cheiro de sangue corre com o vento', async () => {
  const sim = await patio({ x: 12.5, z: 110.5, opcoes: { cheiro: 'completo' } }); climaFixo(sim, { umidade: 0.6, vento: 0.7 }); for (let i = 0; i < 8; i++) sim.eventos.emitir('sangue', { x: 80.5, y: sim.mundo.altura(80, 90, 0), z: 90.5, k: 0, dx: 0, dz: 0, qtd: 1, tipo: 'poca', ser: sim.jogador }); rodar(sim, 30, 0.1); const l = sim.cheiro.em(90.5, 90.5, 0).forca, o = sim.cheiro.em(70.5, 90.5, 0).forca;
  assert.ok(Math.max(l, o) > 0, 'Oito poças de sangue frescas e cheiro.em() devolve 0 a 10 m dos dois lados.'); assert.ok(Math.abs(l - o) > 0.02, `Com vento de leste a oeste o cheiro devia ser bem mais forte de um lado: leste ${num(l)}, oeste ${num(o)}.`);
});
