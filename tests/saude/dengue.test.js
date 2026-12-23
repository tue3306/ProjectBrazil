import test from 'node:test';
import assert from 'node:assert/strict';
import { noPatio, leve, bancada, sozinho, nu } from './apoio_saude.js';
const pronto = async (op = {}) => { const s = nu(await noPatio(op)); sozinho(s); s.bancada = bancada(s, op.banca); return s; };

test('dengue: pneu e balde com água parada a 10 m, contra a mesma casa com tudo virado, em 50 casas por 30 dias', async () => {
  const correr = async (virar) => { let casos = 0, sint = new Set(); for (let i = 0; i < 50; i++) { const s = await pronto({ semente: `casa${i}`, banca: { temp: 28 } }), j = s.jogador; for (const o of [...s.mundo.objetosPerto(j.x, j.z, 24)]) if (s.saude.doencas.ehFoco(o)) s.mundo.tirar(o); const l = [s.mundo.por({ tipo: 'pneus', x: Math.floor(j.x) + 9, z: Math.floor(j.z), k: 0, r: 0, litros: 3 }), s.mundo.por({ tipo: 'vaso_balde', x: Math.floor(j.x), z: Math.floor(j.z) + 9, k: 0, r: 0, litros: 2 })]; if (virar) for (const o of l) s.saude.doencas.virar(o); let pegou = false; s.eventos.em('adoeceu', ({ ser, id }) => { if (ser === j && id === 'dengue') pegou = true; }); for (let h = 0; h < 720 && !pegou; h++) { s.tempo.minutos += 60; s.saude.cache(j).focos = null; s.saude.doencas.hora(j); } if (pegou) { casos++; const d = j.saude.doencas.find((x) => x.id === 'dengue'); d.inc = 0; leve(s, 1500); for (const x of s.saude.quadro().doencas) sint.add(x.id); } } return { casos, sint }; };
  const com = await correr(false), sem = await correr(true); assert.ok(com.casos >= 8, `${com.casos} casos com água parada`); assert.ok(com.casos >= sem.casos * 4, `${com.casos} contra ${sem.casos}`); assert.ok(com.sint.has('febre') && (com.sint.has('dor_corpo') || com.sint.has('dor_olhos')), [...com.sint].join());
});
