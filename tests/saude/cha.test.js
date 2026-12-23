import test from 'node:test';
import assert from 'node:assert/strict';
import { noPatio, leve, bancada, sozinho, nu } from './apoio_saude.js';
const pronto = async (op = {}) => { const s = nu(await noPatio(op)); sozinho(s); s.bancada = bancada(s, op.banca); return s; };

test('chá conforta por poucas horas e não muda quem vive nem quem morre', async () => {
  const s = await pronto(), j = s.jogador; for (const tipo of ['cha_boldo', 'cha_cidreira']) { const a = s.saude.de(j).alivio, k = tipo === 'cha_boldo' ? 'enjoo' : 'calma'; s.eventos.emitir('item:usou', { item: s.itens.criar(tipo) }); assert.ok(a[k] > 0.05); leve(s, 240); assert.ok(!(a[k] > 0.02), `${k} ainda ${a[k]} depois de 4 h`); }
  const cem = async (id, cha) => { let vivos = 0; for (let i = 0; i < 100; i++) { j.saude = {}; j.vivo = true; j.desmaiado = false; const st = s.saude.de(j); st.repouso = 0.5; const d = s.saude.adoecer(id, 0.95, j); d.inc = 0; d.dose = 0.6 + 0.4 * (i / 100); const [de, ate] = s.dados.doencas[id].duracao_h; /* os mesmos cem casos, com e sem chá */ const dura = (d.dur = Math.round((de + (ate - de) * (((i * 37) % 100) / 100)) * 60)); if (cha) s.eventos.emitir('item:usou', { item: { tipo: 'cha_boldo' } }); if (cha) s.eventos.emitir('item:usou', { item: { tipo: 'cha_cidreira' } }); for (let m = 1; m <= dura + 60 && j.vivo && st.doencas.length; m++) { if (m === 240) st.alivio = {}; // quatro horas depois o conforto do chá já passou (provado acima)
 s.saude.doencas.minuto(j, st, s.saude.cache(j), m); } if (j.vivo) vivos++; } return vivos; }; for (const id of ['dengue', 'tetano', 'sangue_sujo', 'gripe']) { const sem = await cem(id, false), com = await cem(id, true); assert.ok(Math.abs(sem - com) <= 3, `${id}: ${sem} contra ${com}`); }
});
