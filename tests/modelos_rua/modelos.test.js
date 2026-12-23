// Rua, natureza e cidade: todo id com desenho, malha sem defeito, dentro das casas do móvel, pé no chão.
import test from 'node:test';
import assert from 'node:assert/strict';
import { modelo, moveis, moldes, defeitos, caixa, triangulos } from './apoio.js';
const RUA = 'poste poste_madeira poste_ornamental transformador semaforo placa_rua placa_onibus orelhao cone barreira_concreto lixeira saco_lixo cacamba_lixo bomba_combustivel fio_eletrico trave brinquedo_praca bandeirola antena vergalhoes escada_mao cancela'.split(' ');
const ARVORES = 'arvore_cerrado arvore_copa ipe mangueira coqueiro bananeira buriti pequizeiro arvore_mangue arvore_seca pinheiro'.split(' ');
const MATO = 'arbusto capim samambaia bambu cupinzeiro pedra_grande pedra_pequena tronco'.split(' ');
const CIDADE = 'quiosque barraca_feira conteiner trailer_lanche barco_seco estatua fonte tumulo gaiola_teleferico cabine_pedagio trilho_vagao barraca_campanha caixa_dagua cisterna poco bica elevador_carro'.split(' ');
const BEM_PLANTADO = 0.18; // raiz, sapata e poça entram um pouco na terra de propósito
/* Marcos, letreiros e peças de fachada (ponte, torre, cúpula, placa): maiores que a casa do pé ou presos no alto. Não entram na regra "dentro das casas, base no chão" dos móveis de rua; aqui, quanto cada um pode descer na terra, e por quê. Quem não está na tabela segue o limite de todos. */
const MARCOS = new Set((await Promise.all(['monumentos', 'monumentos_capital', 'monumentos_minas', 'monumentos_garoa', 'letreiros', 'favela_detalhe'].map(modelo))).flatMap((M) => Object.keys(M.MODELOS)));
const DESCE = { borda_espelho: 0.41 /* parede do espelho d'água */, torre_eixo: 0.56, arco_ponte: 0.71, pe_ponte: 1.21, casca_teatro: 0.43, cupula_museu: 0.31, pilar_viaduto: 0.51, arco_pedra: 2.51 /* fundação em terreno torto ou na água */, escada_rolante: 2.54 /* vai ao andar de baixo */ };
const copa = new Set([...ARVORES, 'bambu', 'arbusto', 'capim', 'samambaia']);
for (const [arquivo, ids] of Object.entries({ rua: RUA, natureza: [...ARVORES, ...MATO], cidade: CIDADE })) {
  const M = await modelo(arquivo);
  test(`${arquivo}: tem desenho para cada id da lista`, () => { for (const id of ids) { assert.ok(moveis[id], `${id} não existe em moveis.json`); assert.equal(typeof M.MODELOS[id], 'function', `${id} sem desenho`); } });
  test(`${arquivo}: malhas sem defeito, no chão e dentro das casas`, () => {
    for (const id of Object.keys(M.MODELOS)) for (let v = 0; v < M.VARIANTES[id]; v++) {
      const eu = `${id} ${v}`, mo = moveis[id], l = moldes(M.MODELOS[id](v)), d = l.flatMap(defeitos); assert.deepEqual(d, [], `${eu}: ${d.join('; ')}`); const c = caixa(l, 2.2);
      if (MARCOS.has(id)) { assert.ok(c.y0 > -(DESCE[id] ?? BEM_PLANTADO), `${eu}: base em ${c.y0.toFixed(3)}`); assert.ok(c.y1 < mo.alto * 1.35 + 0.35, `${eu}: ${c.y1.toFixed(2)} m de altura para alto ${mo.alto}`); assert.ok(triangulos(l) < 9000, `${eu}: ${triangulos(l)} triângulos`); continue; }
      assert.ok(c.y0 > -BEM_PLANTADO && c.y0 < 0.06, `${eu}: base em ${c.y0.toFixed(3)}`); assert.ok(c.y1 < mo.alto * 1.35 + 0.35, `${eu}: ${c.y1.toFixed(2)} m de altura para alto ${mo.alto}`);
      const fx = Math.max(-c.x0, c.x1) - mo.tam[0] / 2, fz = Math.max(-c.z0, c.z1) - mo.tam[1] / 2, folga = copa.has(id) ? 3.5 : 0.17; assert.ok(fx <= folga && fz <= folga, `${eu}: passa das casas (x ${fx.toFixed(2)}, z ${fz.toFixed(2)})`);
      const t = triangulos(l); assert.ok(t > 150 && t < 9000, `${eu}: ${t} triângulos`);
    }
  });
  test(`${arquivo}: as variantes são diferentes de verdade`, () => { for (const id of Object.keys(M.MODELOS)) { const vistas = new Set(); for (let v = 0; v < M.VARIANTES[id]; v++) { const l = moldes(M.MODELOS[id](v)); let s = 0; for (const m of l) { for (const x of m.pos) s += Math.abs(x); for (const x of m.cor) s += x * 7; } vistas.add(s.toFixed(3)); } assert.equal(vistas.size, M.VARIANTES[id], `${id} tem variante repetida`); } });
}
const ROUPAS = { ipe: 2 }; /* o ipê tem 4 formas e cada uma aparece de dois jeitos: em flor na seca (0 a 3) e com folha nas águas (4 a 7); quem escolhe é render/objetos.js, pela florada */
test('árvores têm de 3 a 5 formas', async () => { const { VARIANTES } = await modelo('natureza'); for (const id of ARVORES) { const n = VARIANTES[id] / (ROUPAS[id] || 1); assert.ok(Number.isInteger(n) && n >= 3 && n <= 5, `${id}: ${n} formas (${VARIANTES[id]} variantes)`); } });
test('o mesmo id e variante dão sempre a mesma malha', async () => { for (const [a, id] of [['natureza', 'ipe'], ['rua', 'orelhao'], ['cidade', 'fonte']]) { const { MODELOS } = await modelo(a), x = moldes(MODELOS[id](1)), y = moldes(MODELOS[id](1)); assert.deepEqual(x.map((m) => m.pos.length), y.map((m) => m.pos.length)); assert.deepEqual([...x[0].pos.slice(0, 600)], [...y[0].pos.slice(0, 600)]); } });
test('nenhum móvel do jogo ficou sem modelo', async () => { const I = await modelo('indice'); assert.deepEqual(I.faltando(moveis), []); });
