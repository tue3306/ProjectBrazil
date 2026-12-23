// Os 120 dias de uma vez só, no mesmo mundo: relógio duas vezes mais rápido (3 minutos por dia de jogo), sem salvar no meio.
import test from 'node:test';
import { assert, n1, lista, naPista, rodar, cronometro, defeitos, memoriaMB, MINUTO_POR_PASSO } from './apoio_6_8.js';
import { longoPrazo, provar } from './apoio_120.js';
const nome = '120 dias corridos na cidade-satélite'; let r; try { r = await longoPrazo({ nome, mes: 4, regiao: 'cidade_satelite', dias: 120, minutosPorDia: 3, limite: 42, cortes: 2 }); } catch (erro) { r = { nome, erro }; } provar(r, 120);
test(`${nome}: passar um dia custa pouco`, () => { if (r.erro) throw r.erro; assert.ok(r.ms < 350, `cada dia simulado levou ${n1(r.ms)} ms; a prova inteira tem de caber em menos de 50 s`); });
