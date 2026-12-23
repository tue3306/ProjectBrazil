// Encostar o ouvido na porta e parar para escutar na rua.
import test from 'node:test'; import assert from 'node:assert/strict'; import { patioCalmo, parar } from './ouvintes.js'; import { semFalhas } from '../apoio.js';
async function cena(chuva = 0) {
  const s = await patioCalmo({ semente: 'escuta', chuva }); for (const z of [...s.serenados.lista]) s.serenados.tirar(z); s.npcs.lista = []; const m = s.mundo, j = s.jogador; let porta = null;
  for (const o of m.objetosPerto(44, 40, 60)) if (o.k === 0 && o.lado !== undefined && !o.aberta && !o.quebrada && s.dados.moveis[o.tipo]?.marcas?.includes('porta')) { porta = o; break; } assert.ok(porta, 'há porta fechada no pátio'); return { s, m, j, porta };
}
const frases = (s) => { const l = []; s.eventos.em('frase', (f) => l.push(f.texto)); return l; };
const lados = (porta) => { const d = [[0, -1], [1, 0], [0, 1], [-1, 0]][porta.lado]; return { ca: [porta.x + 0.5, porta.z + 0.5], la: [porta.x + d[0] + 0.5, porta.z + d[1] + 0.5], d }; };
test('ouvido na porta: percebe quem está do outro lado, e a chuva forte tapa', async () => {
  const { s, j, porta } = await cena(), { ca, la, d } = lados(porta); j.por(...ca, porta.k); const l = frases(s), ev = []; s.eventos.em('escutou', (e) => ev.push(e)); const ops = s.interacoes.opcoes({ tipo: 'objeto', obj: porta, x: porta.x, z: porta.z, k: porta.k }).map((o) => o.comando); assert.ok(ops.includes('Escutar'), `opção na porta: ${ops}`);
  const faz = () => { const r = s.comandos.executar('Escutar', { obj: porta }); assert.ok(r.ok !== false, JSON.stringify(r)); for (let i = 0; i < 60 * 8 && (i < 5 || s.acoes.atual); i++) s.passo(1 / 60); }; faz(); assert.equal(ev.at(-1).quantos, 0, 'vazio');
  const z = s.serenados.criar({ x: la[0] + d[0] * 2, z: la[1] + d[1] * 2, k: porta.k, umid: 0.9, estado: 'vagando', ang: 0 }); z.atividade = 0; const fica = { x: z.x, z: z.z }; const real = s.serenados.passo; s.serenados.passo = () => { z.x = fica.x; z.z = fica.z; }; faz(); assert.equal(ev.at(-1).quantos, 1, 'ouviu um'); assert.ok(l.length >= 2);
  parar(s, { chuva: 1 }); s.segundos += 5; const seco = s.som.escuta.achar(porta).alcance; parar(s, { chuva: 0 }); s.segundos += 5; const alc = s.som.escuta.achar(porta).alcance; assert.ok(alc > seco * 1.2, `alcance seco ${alc.toFixed(1)} m, na chuva ${seco.toFixed(1)} m`); s.serenados.passo = real; semFalhas(s, 'som');
});
test('longe da porta não dá; na rua dá, com lado', async () => {
  const { s, j, porta } = await cena(); j.por(41.5, 47.5, 0); assert.ok(s.som.escuta.impede(porta), 'longe demais'); assert.equal(s.som.escuta.impede(undefined), null); const setas = []; s.eventos.em('ouviu', (e) => e.escuta && setas.push(e)); const z = s.serenados.criar({ x: 47.5, z: 47.5, k: 0, umid: 0.9, estado: 'vagando', ang: 0 }); s.som.escuta.contar(); assert.equal(setas.length, 1); assert.ok(setas[0].dx > 0.9 && setas[0].fonte === z, 'aponta para quem fez'); z.x = 90; s.segundos += 5; s.som.escuta.contar(); assert.equal(setas.length, 1, 'longe não se ouve');
});
