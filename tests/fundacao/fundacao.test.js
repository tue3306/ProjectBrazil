import test from 'node:test';
import assert from 'node:assert/strict';
import { noPatio, rodar, rodarMinutos, dados } from '../apoio.js';
import { validar } from '../../jogo/core/dados.js';
import { Sorteio, mistura } from '../../jogo/core/sementes.js';
import { Simulacao } from '../../jogo/sim/simulacao.js';
import { gerarPatio } from '../../jogo/world/geracao/patio.js';
import { NADA } from '../../jogo/world/mundo.js';

test('dado inválido diz o arquivo, o id, o campo e o que esperava', () => {
  const ruim = { ...dados, moveis: { ...dados.moveis, mesa_ruim: { nome: 'x', tam: [1, 1], alto: 'alto', vida: 10, material: 'madeira' } } };
  assert.deepEqual(validar(ruim), ['moveis.json › mesa_ruim › alto: esperava um número maior ou igual a 0, veio "alto"']);
});
test('a mesma semente dá a mesma sequência', () => { const a = new Sorteio(mistura('x', 1)), b = new Sorteio(mistura('x', 1)); for (let i = 0; i < 50; i++) assert.equal(a.n(), b.n()); });
test('um dia tem 60 minutos reais e começa em 1º de junho', async () => { const s = await noPatio(); assert.equal(s.tempo.data.nomeMes, 'junho'); const m = s.tempo.minutos; rodar(s, 2.5 * 10); assert.ok(Math.abs(s.tempo.minutos - m - 10) < 1e-6); });
test('sobe do beco à laje pela escada e entra na casa pela porta', async () => {
  const s = await noPatio({ lugar: { x: 26.5, z: 42.5, k: 0 } }); const j = s.jogador; j.querer.z = -1; rodar(s, 3); assert.equal(j.k, 1); assert.ok(Math.abs(j.y - 13) < 0.1, `altura ${j.y}`);
  j.por(12.5, 39.5, 0); j.querer.z = -1; rodar(s, 1.5); assert.ok(j.z > 38, 'porta fechada segura'); j.querer.z = 0;
  const porta = s.mundo.abertura(12, 37, 0, 2); assert.equal(s.comandos.executar('AbrirPorta', { obj: porta }).ok, true); j.querer.z = -1; rodar(s, 1.5); assert.ok(j.z < 37, `entrou: ${j.z}`); assert.equal(s.mundo.comodo(j.x, j.z, j.k).tipo, 'sala');
});
test('não atravessa parede em nenhuma direção', async () => { const s = await noPatio(); const j = s.jogador; for (let a = 0; a < 40; a++) { j.por(12.5, 35.5, 0); const ang = (a / 40) * Math.PI * 2; j.querer.x = Math.sin(ang); j.querer.z = Math.cos(ang); j.querer.correr = true; rodar(s, 4); assert.ok(s.mundo.comodo(j.x, j.z, j.k)?.tipo === 'sala', `saiu em ${j.x},${j.z}`); } });
test('correndo cai da laje; andando para na beirada', async () => { const s = await noPatio({ lugar: { x: 24.5, z: 36.5, k: 1 } }); const j = s.jogador; let caiu = 0; s.eventos.em('jogador:caiu', (e) => { caiu = e.altura; }); j.querer.x = -1; rodar(s, 3); assert.equal(j.k, 1); j.querer.correr = true; rodar(s, 2); assert.equal(j.k, 0); assert.ok(caiu > 2.5, `altura ${caiu}`); });
test('pula o vão entre duas lajes', async () => { const s = await noPatio({ lugar: { x: 22.5, z: 34.5, k: 1 } }); assert.equal(s.comandos.executar('Passar', { lado: 3 }).ok, true); rodar(s, 2); assert.equal(s.jogador.k, 1); assert.ok(s.jogador.x < 20); });
test('desce ao subsolo', async () => { const s = await noPatio({ lugar: { x: 44.5, z: 50.5, k: 0 } }); s.jogador.querer.z = 1; rodar(s, 3); assert.equal(s.jogador.k, -1); assert.ok(s.jogador.y < 7.2); });
test('parede e porta fechada tampam a visão; janela não', async () => { const { mundo: m } = await noPatio(); assert.equal(m.ve(12.5, 40.5, 11.6, 12.5, 35.5, 11.6), false); assert.equal(m.ve(14.5, 40.5, 11.6, 14.5, 35.5, 11.6), true); m.mudar(m.abertura(12, 37, 0, 2), { aberta: true }); assert.equal(m.ve(12.5, 40.5, 11.6, 12.5, 35.5, 11.6), true); assert.equal(m.ve(20.5, 40.5, 11.6, 20.5, 28.5, 11.6), true); });
test('o campo de direções leva da rua ao quarto e à laje', async () => { const s = await noPatio(); const c = s.nav.campo(12, 31, 0); assert.ok(c.distancia(20.5, 40.5, 0) < 80); const c2 = s.nav.campo(24, 34, 1); assert.ok(c2.distancia(20.5, 40.5, 0) < Infinity); assert.ok(s.nav.caminho({ x: 20.5, z: 40.5, k: 0 }, { x: 12.5, z: 31.5, k: 0 })?.length > 10); });
test('salvar e carregar devolve o mesmo mundo', async () => {
  const s = await noPatio(); const porta = s.mundo.abertura(12, 37, 0, 2); s.mundo.mudar(porta, { aberta: true }); s.mundo.por({ tipo: 'mesa', x: 21, z: 38, k: 0 }); s.mundo.tirar(s.mundo.objetosEm(23, 36, 0)[0]); s.mundo.mudarParede(29, 33, 0, 1, 'quebrada'); rodarMinutos(s, 30);
  const d = s.salvar(); const n = await Simulacao.carregar(JSON.parse(JSON.stringify(d)), { dados, gerador: { agora: (x, z) => gerarPatio({ dados }, x, z) } }); assert.equal(n.mundo.abertura(12, 37, 0, 2).aberta, true); assert.equal(n.mundo.objetosEm(21, 38, 0)[0].tipo, 'mesa'); assert.equal(n.mundo.objetosEm(23, 36, 0).length, 0); assert.notEqual(n.mundo.passo(29, 33, 0, 1), NADA); const d2 = n.salvar(); delete d.cabecalho.quando; delete d2.cabecalho.quando; for (const b of [...Object.values(d.blocos), ...Object.values(d2.blocos)]) delete b.visto; assert.deepEqual(d2, d);
});
