// Fase 5, critério: 7 dias de jogo estáveis. Semana B: quem anda pelo morro de dia e de noite nas chuvas de janeiro, briga, morre, volta como outra pessoa, e salva e reabre no 4º dia.
import test from 'node:test';
import assert from 'node:assert/strict';
import { semana } from './fase5_semana_ajuda.js';
import { num } from './fase4_5_ajuda.js';

const r = await semana({ semente: 'semana2', modo: 'andarilho', opcoes: { mes: 1 }, salvarNoDia: 4 }).catch((erro) => ({ erro })); const ok = () => { if (r.erro) throw r.erro; return r; };
test('a semana chega ao fim dentro do tempo de um jogo a 120x', () => { ok(); assert.equal(r.lento, null, `A semana ${r.lento}.`); assert.equal(r.dias, 7, `Rodaram ${r.dias} dias.`); assert.ok(r.andou > 1500, `O andarilho só andou ${num(r.andou, 0)} m na semana: a prova não exercitou o mapa.`); });
test('sete dias e sim.falhas vazio', () => { ok(); assert.ok(r.dias >= 7, `Só ${r.dias} dias rodaram.`); assert.deepEqual(r.falhas, [], r.falhas.map((f) => `${f.c} (${f.vezes}x) em ${f.onde}`).join('\n')); assert.equal(r.eventosQuebrados, 0, `${r.eventosQuebrados} avisos (eventos) quebraram em quem os ouvia; o erro completo sai no console.`); });
test('nenhum número quebrado e nenhuma quantidade negativa', () => { ok(); assert.ok(r.dias >= 7, `Só ${r.dias} dias rodaram.`); assert.deepEqual(r.ruins, []); });
test('salvar no 4º dia e reabrir devolve a mesma hora, lugar, bolsos, infectados e vizinhos', () => { ok(); assert.ok(r.salvou, `Não chegou ao 4º dia (parou no ${r.dias}).`); assert.deepEqual(r.salvou.depois, r.salvou.antes); });
test('com a população padrão, a cena não passa dos 300 serenados que a meta de desempenho cobre', () => { ok(); assert.ok(r.dias >= 7, `Só ${r.dias} dias rodaram.`); assert.ok(r.cena > 0, 'Uma semana inteira no morro sem nenhum serenado em cena.'); assert.ok(r.cena <= 300, `Chegou a ${r.cena} serenados vivos em cena (completos + reduzidos).`); });
test('toda morte tem causa escrita', () => { ok(); assert.ok(r.dias >= 7, `Só ${r.dias} dias rodaram.`); assert.ok(r.mortes.every((m) => m.causa !== 'sem causa' && m.causa.length > 1), `Mortes: ${r.mortes.map((m) => `dia ${m.dia}, ${m.causa}`).join('; ')}.`); });
