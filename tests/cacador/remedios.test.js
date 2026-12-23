// Todo remédio achado faz o que o nome promete, e o que se passa na pele não aparece como coisa de engolir.
import test from 'node:test'; import assert from 'node:assert/strict';
import { noPatio, bancada, comigo, fazer, dados, semFalhas, leve } from '../saude/apoio_saude.js';
const calmo = async (semente) => { const s = await noPatio({ semente, opcoes: { populacao: 0, npcs: 0, eventos: 0, doencas: 0 } }); if (s.acoes.atual) s.acoes.cancelar('prova'); return s; }, opcoes = (s, item) => s.interacoes.opcoes?.({ tipo: 'item', item }) ?? s.interacoes.para?.({ tipo: 'item', item }) ?? [];
test('nenhum remédio do jogo responde "não serve": cada um tem efeito', async () => {
  const s = await calmo('cura'), j = s.jogador; for (const [tipo, d] of Object.entries(dados.itens)) { if (!d.etiquetas?.includes('remedio') || tipo === 'pomada') continue; j.maos.dir = j.maos.esq = null; j.saude.alivio = {}; j.saude.doencas = tipo === 'soro_antiofidico' ? [{ id: 'picada_cobra', t: 100, sev: 0.5, dose: 1, dura: 5000 }] : []; const i = comigo(s, tipo), r = fazer(s, 'TomarRemedio', { item: i }); assert.ok(r.ok, `${tipo}: ${r.motivo}`); assert.ok(Object.values(j.saude.alivio).some((v) => v > 0.05), `${tipo} não aliviou nada`); }
  semFalhas(s, 'saude');
});
test('xarope acalma a tosse, remédio do intestino segura a barriga, sal de fruta tira o enjoo; nenhum cura a doença', async () => {
  const s = await calmo('sintoma'), j = s.jogador; bancada(s); const med = (q) => { s.saude.recalcular(j); return s.saude.cache(j).sintomas[q] || 0; };
  for (const [tipo, doenca, sintoma] of [['xarope', 'gripe', 'tosse'], ['antidiarreico', 'diarreia', 'intestino'], ['sal_fruta', 'intoxicacao', 'enjoo']]) { j.saude.alivio = {}; j.saude.doencas = [{ id: doenca, t: 100, sev: 0.9, dose: 1, dura: 5000 }]; const antes = med(sintoma); assert.ok(antes > 0.2); j.maos.dir = j.maos.esq = null; const i = comigo(s, tipo); assert.ok(fazer(s, 'TomarRemedio', { item: i }).ok); assert.ok(med(sintoma) < antes * 0.75, `${tipo}: ${sintoma} ${antes.toFixed(2)} → ${med(sintoma).toFixed(2)}`); assert.equal(j.saude.doencas.length, 1, 'a doença segue o curso'); }
});
test('pomada passa na queimadura, tira o ardido por horas e não se engole', async () => {
  const s = await calmo('pomada'), j = s.jogador; bancada(s); j.vestindo = {}; const f = s.saude.ferir(j, { tipo: 'queimadura', parte: 'mao_e', gravidade: 0.5 }); assert.ok(f); const i = comigo(s, 'pomada'); s.saude.recalcular(j); const antes = s.saude.cache(j).dorBruta;
  assert.ok(!s.comandos.executar('TomarRemedio', { item: i }).ok); const r = fazer(s, 'TratarFerida', { ferimento: f.id, metodo: 'pomada', item: i }); assert.ok(r.ok, r.motivo); s.saude.recalcular(j); const dor = s.saude.cache(j).dorBruta; assert.ok(dor < antes * 0.85, `dor ${antes.toFixed(2)} → ${dor.toFixed(2)}`); assert.ok(!s.comandos.executar('TratarFerida', { ferimento: f.id, metodo: 'pomada', item: i }).ok, 'não gasta de novo à toa');
  leve(s, 600); if (f.est !== 'cicatriz') assert.ok(!(f.pomada > s.tempo.minutos), 'o efeito acaba'); semFalhas(s, 'saude');
});
test('protetor solar deixa trabalhar mais no sol antes de passar mal', async () => {
  const sol = async (passa) => { const s = await calmo('sol'), j = s.jogador; bancada(s, { temp: 31, sol: 1 }); j.vestindo = {}; s.mundo.coberto = () => false; if (passa) assert.ok(fazer(s, 'UsarProtetor', { item: comigo(s, 'protetor_solar') }).ok); j.saude.sol = 0; leve(s, 90, () => { s.corpo.met = 2.5; }); return j.saude.sol; }; const sem = await sol(false), com = await sol(true); assert.ok(sem > 0.02 && com < sem * 0.75, `sem ${sem.toFixed(3)}, com ${com.toFixed(3)}`);
});
