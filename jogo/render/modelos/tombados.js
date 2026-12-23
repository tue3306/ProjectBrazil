// Coisas altas que tombaram: o mesmo modelo de pé, partido na base e deitado no chão. Frente em +z; a ponta cai para -z.
import { Molde } from '../pecas.js';
import { MODELOS as RUA } from './rua.js';
/** Deita um modelo de altura alto: gira roda em volta do próprio eixo, deita para -z e apoia a ponta em ponta metros do chão. */
const deitar = (fn, v, alto, { roda = 0.6, ponta = 0.42, base = 0.14 } = {}) => {
  const l = [].concat(fn(v)).filter((p) => (p.papel || 'corpo') !== 'luz').map((p) => (p.molde ? p : { molde: p, papel: 'corpo' })), c = Math.cos(roda), s = Math.sin(roda), incl = (ponta - base) / alto;
  const gira = (a, i, solto) => { const x = a[i] * c + a[i + 2] * s, z = -a[i] * s + a[i + 2] * c, y = a[i + 1]; a[i] = x; a[i + 1] = solto ? Math.max(0.015, z + base + y * incl) : z; a[i + 2] = solto ? alto / 2 - y : -y; };
  for (const { molde: m } of l) { for (let i = 0; i < m.pos.length; i += 3) gira(m.pos, i, true); for (let i = 0; i < m.nor.length; i += 3) gira(m.nor, i, false); } return l;
};
/** Poste caído: 0 a 2 de madeira, 3 e 4 de concreto; lascas e pó onde partiu. */
function posteCaido(v) {
  const l = v < 3 ? deitar(RUA.poste_madeira, v, 6.8) : deitar(RUA.poste, v - 3, 7.7, { roda: -0.7, ponta: 0.36, base: 0.17 }); const m = new Molde(), z = v < 3 ? 3.4 : 3.8, cor = v < 3 ? '#a58a5e' : '#9a958a';
  for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.1 + (i % 4) * 0.12; m.caixa(0.03 + (i % 3) * 0.02, 0.03, 0.16 + (i % 4) * 0.07, Math.cos(a) * r, 0.03 + (i % 3) * 0.05, z - 0.1 + Math.sin(a) * r, { cor, sup: v < 3 ? 'madeira' : 'concreto', ry: a, rx: 0.2 * (i % 3) }); } return [...l, { molde: m, papel: 'corpo' }];
}
export const MODELOS = { poste_caido: posteCaido };
export const VARIANTES = { poste_caido: 5 };
