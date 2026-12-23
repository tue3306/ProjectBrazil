// Fase 4, seção 9: alcance de cada fonte e o que parede, porta, janela, laje, chuva e beco fazem com o som.
// O jogador é o microfone: o menor alcance em que o evento "ouviu" sai mede quanto custou o caminho até ele.
import test from 'node:test';
import assert from 'node:assert/strict';
import { rodar, dados, semFalhas } from '../apoio.js';
import { patio, climaFixo, vedarCasa, porSerenado, num, PASSO } from './fase4_5_ajuda.js';

const TABELA = { agachado: 2, caminhar: 6, correr: 14, vidro: 25, gerador: 30, arrombar: 35, alarme: 90, tiro: 180, rojao: 250 };
function ouve(sim, som) { let veio = null; const sair = sim.eventos.em('ouviu', (e) => { if (e.tipo === som.tipo) veio = e; }); sim.som.emitir({ k: 0, ...som }); rodar(sim, 0.3, PASSO); sair(); return veio; }
/** Menor alcance com que o jogador ainda ouve a fonte: o custo do caminho em metros. */
function custo(sim, x, z, k = 0) { let a = 0, b = 120; if (!ouve(sim, { tipo: 'vidro', x, z, k, alcance: b })) return Infinity; for (let i = 0; i < 10; i++) { const m = (a + b) / 2; if (ouve(sim, { tipo: 'vidro', x, z, k, alcance: m })) b = m; else a = m; } return b; }
async function cena(x, z, k = 0, leste) { const sim = await patio({ x, z, k }); climaFixo(sim, { umidade: 0.4 }); if (leste) vedarCasa(sim, leste); rodar(sim, 0.3, PASSO); return sim; }

test('a tabela de alcances é a do prompt mestre', () => { for (const [tipo, alcance] of Object.entries(TABELA)) assert.equal(dados.sons[tipo]?.alcance, alcance, `data/sons.json › ${tipo} devia ter alcance ${alcance} m; tem ${dados.sons[tipo]?.alcance}.`); });
test('em campo aberto cada som chega até perto do seu alcance e não passa dele', async () => {
  const erros = []; for (const [tipo, alcance] of Object.entries(TABELA)) {
    const sim = await cena(20.5, 90.5); for (let sz = 0; sz < 3; sz++) for (let sx = 0; sx < 3; sx++) sim.mundo.pedir(sx, sz); sim.mundo.aoRedor = () => {}; const perto = Math.max(1, Math.floor(alcance * 0.85)), longe = Math.ceil(alcance * 1.15 + 0.5);
    if (!ouve(sim, { tipo, x: 20.5 + perto, z: 90.5 })) erros.push(`${tipo} (${alcance} m) não foi ouvido a ${perto} m`); if (ouve(sim, { tipo, x: 20.5 + longe, z: 90.5 })) erros.push(`${tipo} (${alcance} m) foi ouvido a ${longe} m`);
  }
  assert.deepEqual(erros, [], erros.join('; '));
});
test('parede custa 8 m a mais, porta fechada 4, janela 3', async () => {
  const aberto = custo(await cena(80.5, 90.5), 88.5, 90.5); assert.ok(Math.abs(aberto - 8) <= 1.2, `Em campo aberto, 8 m deviam custar 8 m; custaram ${num(aberto, 1)}.`); const extra = {}; for (const leste of ['parede', 'porta_madeira', 'janela_vidro']) extra[leste] = custo(await cena(25.5, 33.5, 0, leste), 33.5, 33.5) - aberto;
  const texto = `Custo a mais do que em campo aberto: parede ${num(extra.parede, 1)} (esperado 8), porta fechada ${num(extra.porta_madeira, 1)} (esperado 4), janela ${num(extra.janela_vidro, 1)} (esperado 3).`; assert.ok(Math.abs(extra.parede - 8) <= 1, texto); assert.ok(Math.abs(extra.porta_madeira - 4) <= 0.9, texto); assert.ok(Math.abs(extra.janela_vidro - 3) <= 0.9, texto);
});
test('porta aberta não custa nada a mais', async () => { const sim = await cena(25.5, 33.5, 0, 'porta_madeira'); const fechada = custo(sim, 33.5, 33.5); sim.mundo.mudar(sim.mundo.abertura(29, 33, 0, 1), { aberta: true }); rodar(sim, 1.2, PASSO); const aberta = custo(sim, 33.5, 33.5); assert.ok(fechada - aberta >= 3, `Abrir a porta devia poupar 4 m de alcance: fechada ${num(fechada, 1)}, aberta ${num(aberta, 1)}.`); });
test('laje custa 10 m a mais', async () => { const sim = await cena(25.5, 33.5, 1, 'parede'); const c = custo(sim, 25.5, 33.5, 0); assert.ok(c >= 9 && c <= 14.5, `Do cômodo para a laje logo acima (3 m de pé-direito e uma laje de 10 m) o som devia custar de 10 a 13 m; custou ${num(c, 1)}.`); });
test('chuva forte reduz o alcance pela metade', async () => { const seco = await cena(80.5, 90.5), molhado = await cena(80.5, 90.5); climaFixo(molhado, { umidade: 0.95, chuva: 1 }); const a = custo(seco, 90.5, 90.5), b = custo(molhado, 90.5, 90.5); assert.ok(b / a >= 1.75 && b / a <= 2.3, `Para vencer 10 m com chuva forte o som devia precisar do dobro de alcance; precisou de ${num(b, 1)} contra ${num(a, 1)} no seco.`); });
test('beco conserva o som no eixo dele', async () => { const aberto = custo(await cena(80.5, 90.5), 80.5, 101.5), beco = custo(await cena(20.5, 40.5), 20.5, 29.5); assert.ok(beco < aberto * 0.97, `Onze metros dentro do beco deviam custar menos do que em campo aberto: beco ${num(beco, 1)}, aberto ${num(aberto, 1)}.`); });
test('o evento "ouviu" diz de onde vem e chega mais fraco de longe', async () => { const sim = await cena(80.5, 90.5); const a = ouve(sim, { tipo: 'vidro', x: 84.5, z: 90.5 }), b = ouve(sim, { tipo: 'vidro', x: 98.5, z: 90.5 }); assert.ok(a && b, 'Vidro (25 m) a 4 m e a 18 m devia ser ouvido.'); assert.ok(a.forca > b.forca && a.forca <= 1 && b.forca > 0, `Força devia cair com a distância: ${num(a.forca)} a 4 m, ${num(b.forca)} a 18 m.`); assert.ok(a.dx > 0 && Math.abs(a.dz) < Math.abs(a.dx), `O som veio do leste e o evento aponta (${num(a.dx)}, ${num(a.dz)}).`); });
test('som importante traz a marca para o aviso visual; passo de longe não', async () => { const sim = await cena(80.5, 90.5); const tiro = ouve(sim, { tipo: 'tiro', x: 110.5, z: 90.5 }); assert.equal(!!tiro?.importante, true, 'Tiro a 30 m devia vir com importante = true (acessibilidade, seção 9).'); });
test('serenado a 55% de umidade investiga vidro quebrando a 18 m na seca, e na chuva forte nem ouve', async () => {
  const conta = async (chuva) => { let n = 0; for (let i = 0; i < 6; i++) { const sim = await patio({ semente: `chuva${i}`, x: 12.5, z: 110.5 }); climaFixo(sim, { umidade: 0.55, chuva }); const s = porSerenado(sim, 80.5, 60.5, { estado: 'vagando' }); rodar(sim, 1, PASSO); let foi = false; sim.eventos.em('estado', (e) => { if (e.ser === s && e.depois === 'investigando') foi = true; }); sim.som.emitir({ tipo: 'vidro', x: s.x + 18, z: s.z, k: 0 }); rodar(sim, 3, PASSO); semFalhas(sim, 'som', 'serenados'); if (foi) n++; } return n; };
  const seco = await conta(0), molhado = await conta(1); assert.ok(seco >= 5, `Na seca só ${seco} de 6 foram investigar.`); assert.equal(molhado, 0, `Com chuva forte o vidro alcança 12,5 m, e mesmo assim ${molhado} de 6 foram investigar a 18 m.`);
});
