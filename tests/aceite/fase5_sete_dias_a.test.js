// Fase 5, critério: 7 dias de jogo estáveis. Semana A: quem fica em casa, come, bebe e dorme, na seca de junho.
import test from 'node:test';
import assert from 'node:assert/strict';
import { semana } from './fase5_semana_ajuda.js';
import { num } from './fase4_5_ajuda.js';

const r = await semana({ semente: 'semana1', modo: 'caseiro', opcoes: { mes: 6 } }).catch((erro) => ({ erro })); const ok = () => { if (r.erro) throw r.erro; return r; }; const recusas = () => Object.entries(r.recusas).map(([m, n]) => `${n}x "${m}"`).slice(0, 6).join('; ');
test('a semana chega ao fim dentro do tempo de um jogo a 120x', () => { ok(); assert.equal(r.lento, null, `A semana ${r.lento}.`); assert.equal(r.dias, 7, `Rodaram ${r.dias} dias.`); });
test('sete dias e sim.falhas vazio', () => { ok(); assert.ok(r.dias >= 7, `Só ${r.dias} dias rodaram.`); assert.deepEqual(r.falhas, [], r.falhas.map((f) => `${f.c} (${f.vezes}x) em ${f.onde}`).join('\n')); assert.equal(r.eventosQuebrados, 0, `${r.eventosQuebrados} avisos (eventos) quebraram em quem os ouvia; o erro completo sai no console.`); });
test('nenhum número quebrado e nenhuma quantidade negativa', () => { ok(); assert.ok(r.dias >= 7, `Só ${r.dias} dias rodaram.`); assert.deepEqual(r.ruins, []); });
test('comer, beber e dormir funcionam a semana toda', () => { ok(); const horas = r.dormiu / r.sim.tempo.segundosPorMinuto / 60; assert.ok(horas >= 28, `Em 7 noites, deitando às 22 h em casa fechada, dormiu ${num(horas, 0)} h ao todo. Recusas: ${recusas() || 'nenhuma'}.`); const negados = Object.entries(r.recusas).filter(([m]) => /^(ComerItem|BeberItem)/.test(m)).reduce((s, [, n]) => s + n, 0); assert.ok(negados <= 12, `De cerca de 100 vezes em que levou bolacha ou água à boca, ${negados} foram negadas: ${recusas()}.`); });
test('quem come, bebe e dorme em casa fechada não morre de necessidade', () => { ok(); const l = r.mortes.filter((m) => /fome|inani|sede|desidrat|frio|hipoterm|calor|insola|sono|exaust|sem causa/i.test(m.causa)); assert.deepEqual(l, [], `Mortes na semana: ${r.mortes.map((m) => `dia ${m.dia}, ${m.causa}`).join('; ')}.`); assert.ok(r.dias >= 7, `Só ${r.dias} dias rodaram.`); });
test('todo dia acontece algo que o jogador percebe', () => { ok(); assert.ok(r.dias >= 7, `Só ${r.dias} dias rodaram.`); assert.ok(r.textosPorDia.every((n) => n >= 3), `Textos diferentes por dia (pensamentos, avisos, falas, rádio): ${r.textosPorDia.join(', ')}. Pelo menos 3 em cada dia.`); });
test('o salvamento não incha sem parar', () => { ok(); const [, dois] = r.tamanhos, fim = r.tamanhos.at(-1); assert.ok(r.dias >= 7, `Só ${r.dias} dias rodaram.`); assert.ok(fim < dois * 3, `Tamanho do salvo por dia, em KB: ${r.tamanhos.map((n) => Math.round(n / 1024)).join(', ')}.`); });
