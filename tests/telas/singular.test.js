// "Faltam umas 1 horas" não pode aparecer: quando a conta dá 1, a frase vai para o singular.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import { carregarTextos, t } from '../../jogo/core/texto.js';
await carregarTextos(async (c) => fs.promises.readFile(new URL(`../../jogo/${c}`, import.meta.url), 'utf8'));
test('conta que dá 1 sai no singular', () => {
  assert.equal(t('base.cura_falta', { n: 1 }), 'Secando. Falta 1 hora.'); assert.equal(t('base.cura_falta', { n: 3 }), 'Secando. Faltam umas 3 horas.');
  assert.equal(t('corpo.porque.banho_dias', { n: 1 }), 'O último banho faz 1 dia.'); assert.equal(t('pessoa.criar.falta_ponto', { n: 1 }), 'Falta 1 ponto.'); assert.equal(t('pessoa.heranca.dias', { n: 11 }), '11 dias'); assert.equal(t('pessoa.heranca.dias', { n: 21 }), '21 dias');
});
test('nenhuma frase do jogo fica com "1 dias", "1 horas"... quando o número é 1', () => {
  const ruins = []; for (const f of fs.readdirSync(new URL('../../jogo/locale/pt_BR/', import.meta.url))) { const d = JSON.parse(fs.readFileSync(new URL(`../../jogo/locale/pt_BR/${f}`, import.meta.url), 'utf8')); for (const k of Object.keys(d)) for (const v of [].concat(d[k])) if (typeof v === 'string' && /\{(n|dias|horas|min|minutos|metros)\} \p{L}+s\b/u.test(v)) for (let i = 0; i < 6; i++) { const s = t(k, { n: 1, dias: 1, horas: 1, min: 1, minutos: 1, metros: 1, nome: 'Ana' }); if (/(^|[^\d.,])1 (dias|horas|minutos|metros|pontos|balas|pessoas|litros)\b/.test(s)) ruins.push(k + ': ' + s); } } assert.deepEqual([...new Set(ruins)], []);
});
