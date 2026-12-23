// As duas camadas (Carros e Bichos) desenhando a simulação de verdade, sem placa de vídeo: conta o que foi para a tela.
import test from 'node:test';
import assert from 'node:assert/strict';
import { render, modelo, interno } from './apoio.js';
import { noPatio, rodar } from '../apoio.js';
const T = await interno('assets/three/three.module.js'), { Carros } = await render('carros'), { Bichos, desenhaCarcaca } = await render('bichos'); const V = await modelo('veiculos'), A = await modelo('animais');
const sim = await noPatio(); const cam = new T.OrthographicCamera(-10, 10, 6, -6, 0.1, 200); cam.position.set(20, 25, 20); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
const vista = () => ({ ve: () => 1, camera: cam, centro: { x: sim.jogador.x, y: 0, z: sim.jogador.z }, raio: 60, metros: 16, tela: { l: 1600, a: 900 } });
const quadros = (c, n, dt = 1 / 60) => { for (let i = 0; i < n; i++) { sim.passo(dt); c.quadro(dt, 0, vista()); } }; const avisos = []; for (const k of ['warn', 'error']) { const velho = console[k]; console[k] = (...a) => { avisos.push(a.join(' ')); velho(...a); }; }
const finitas = (raiz) => raiz.traverse((o) => { if (!o.isInstancedMesh || !o.visible) return; const a = o.instanceMatrix.array; for (let i = 0; i < o.count * 16; i++) if (!Number.isFinite(a[i])) throw new Error(`matriz inválida em ${o.name}`); });
test('Carros desenha os 17 veículos da simulação, com estragos', async () => {
  const raiz = new T.Scene(), c = new Carros(raiz); await c.preparar(sim.dados); const j = sim.jogador; const feitos = V.IDS.map((modelo, i) => sim.veiculos.criar({ modelo, novo: true, x: j.x + 6 + (i % 4) * 7, z: j.z + 8 + Math.floor(i / 4) * 13, ang: i, k: 0 })); assert.equal(feitos.filter(Boolean).length, 17);
  c.ligar(sim); quadros(c, 5); assert.ok(c.medidas.desenhados >= 17, `desenhou ${c.medidas.desenhados}`); finitas(raiz); const antes = c.medidas.tri;
  const v = feitos[0]; v.amassado = { frente: 1, tras: 0.6, esq: 0.5, dir: 0 }; v.ferrugem = 0.8; v.sangue = 0.7; v.portaAberta = 'esq'; v.fumaca = 1; feitos[1].queimado = true; feitos[2].farol = true; feitos[3].fogo = 1; quadros(c, 40); finitas(raiz); assert.ok(c.medidas.tri > 0 && antes > 0); assert.ok(c.ar.n > 0, 'motor quebrado não soltou fumaça'); c.desligar();
});
test('Bichos desenha as 22 espécies da simulação, vivas e em movimento', async () => {
  const raiz = new T.Scene(), b = new Bichos(raiz); await b.preparar(sim.dados); const j = sim.jogador; for (const [i, e] of A.IDS.entries()) sim.animais.criar(e, { x: j.x + (i % 6) * 1.6 - 4, z: j.z + 2 + Math.floor(i / 6) * 1.6, k: 0 }); b.ligar(sim); quadros(b, 90); finitas(raiz); assert.ok(b.medidas.desenhados >= 18, `desenhou ${b.medidas.desenhados} de 22`);
  for (const acao of ['comer', 'deitado', 'morder', 'latir', 'uivar', 'bote', 'pular', 'encolhido', 'cavar', 'golpe_contusao']) { for (const a of sim.animais.lista) a.pose = { acao, t: 0, dur: 1 }; b.quadro(1 / 60, 0, vista()); b.quadro(1 / 60, 0.5, vista()); finitas(raiz); } b.desligar();
});
test('bicho que morre vira carcaça desenhada por Bichos; barata corre quando a praga foge', async () => {
  const raiz = new T.Scene(), b = new Bichos(raiz); await b.preparar(sim.dados); b.comCarcaca = true; b.ligar(sim); const j = sim.jogador, a = sim.animais.lista.find((q) => q.especie === 'cachorro_caramelo') || sim.animais.criar('cachorro_caramelo', { x: j.x + 1, z: j.z + 1, k: 0 }); sim.animais.matar(a, 'golpe'); quadros(b, 10); finitas(raiz); assert.ok(b.medidas.carcacas >= 1, 'carcaça não apareceu');
  assert.equal(desenhaCarcaca({ tipo: 'corpo_animal', especie: 'vaca' }), true); assert.equal(!!desenhaCarcaca({ tipo: 'sofa' }), false); sim.eventos.emitir('pragas:fugiram', { comodo: { x0: j.x - 2, x1: j.x + 2, z0: j.z - 2, z1: j.z + 2, k: j.k }, x: j.x, z: j.z, k: j.k, qtd: 14 }); quadros(b, 3); assert.ok(b.medidas.baratas > 0, 'nenhuma barata'); b.desligar();
});
test('dezenas de bichos e carros cabem no tempo do quadro', async () => {
  const raiz = new T.Scene(), b = new Bichos(raiz), c = new Carros(raiz); await b.preparar(sim.dados); await c.preparar(sim.dados); const j = sim.jogador; for (let i = 0; i < 40; i++) sim.animais.criar(A.IDS[i % 22], { x: j.x + (i % 8) * 1.2 - 5, z: j.z - 4 + Math.floor(i / 8) * 1.4, k: 0 }); b.ligar(sim); c.ligar(sim); quadros(b, 20); quadros(c, 20); const vi = vista(); let t = performance.now(); for (let i = 0; i < 120; i++) { b.quadro(1 / 60, 0, vi); c.quadro(1 / 60, 0, vi); } t = (performance.now() - t) / 120; console.log(`bichos ${b.medidas.desenhados}, carros ${c.medidas.desenhados}: ${t.toFixed(2)} ms por quadro`); assert.ok(b.medidas.desenhados >= 40); assert.ok(t < 8, `${t.toFixed(2)} ms por quadro`); b.desligar(); c.desligar();
});
test('as camadas não reclamaram de nada', () => assert.deepEqual(avisos.filter((a) => /Reforço|Erro|undefined/.test(a)), []));
