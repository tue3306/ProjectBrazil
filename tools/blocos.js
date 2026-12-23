// Resume o mapa desenhado: região dominante e altura média por bloco de 32 m (data/blocos.json) e a grade de regiões de 64 m (data/lugares.json). A população e o mapa de papel usam isto longe do jogador, onde o setor não está carregado.
//   node tools/blocos.js          grava os dois
//   node tools/blocos.js confere  só confere se estão em dia (código 1 se não estiverem)
// regiao_1, relevo_1 e grade_1 são do mapa 1 inteiro, para os mundos salvos antes da capital nova.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { completar, L as W, A as H, AV } from '../jogo/world/geracao/desenho.js';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), SAIDA = path.join(RAIZ, 'jogo/data/blocos.json'), LUGARES = path.join(RAIZ, 'jogo/data/lugares.json');
const P = 8, L = W / P, A = H / P; // 1 pixel = 4 m, então um bloco tem 8 × 8 pixels
const maior = (conta) => { let m = 0; for (let i = 1; i < conta.length; i++) if (conta[i] > conta[m]) m = i; return m; };
function resumirMapa({ altura, regioes }) {
  const regiao = [], relevo = []; for (let bz = 0; bz < A; bz++) { let r = '', h = '';
    for (let bx = 0; bx < L; bx++) { const conta = new Uint8Array(36); let soma = 0; for (let b = 0; b < P; b++) for (let a = 0; a < P; a++) { const i = (bz * P + b) * W + bx * P + a; conta[regioes[i]]++; soma += altura[i]; }
      r += maior(conta).toString(36); h += Math.min(35, Math.round((soma / 64 / 65535) * 120 / 4)).toString(36); }
    regiao.push(r); relevo.push(h); } return { regiao, relevo };
}
function grade({ regioes }) {
  let s = '', antes = null, n = 0; const fim = () => { if (n) s += (n > 1 ? n : '') + String.fromCharCode(97 + antes); }; const Q = 16;
  for (let z = 0; z < H / Q; z++) for (let x = 0; x < W / Q; x++) { const conta = new Uint16Array(26); for (let b = 0; b < Q; b++) for (let a = 0; a < Q; a++) conta[regioes[(z * Q + b) * W + x * Q + a]]++; const m = maior(conta); if (m === antes) n++; else { fim(); antes = m; n = 1; } } fim(); return s;
}
export function resumir() {
  const bin = (n) => { const b = fs.readFileSync(path.join(RAIZ, `jogo/assets/mapa/${n}.bin`)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); }; const cru = { altura: new Uint16Array(bin('altura')), regioes: new Uint8Array(bin('regioes')) }; if (cru.altura.length !== W * AV || cru.regioes.length !== W * AV) throw new Error('Mapa técnico com tamanho inesperado');
  const novo = completar(cru, 2), velho = completar(cru, 1), a = resumirMapa(novo), b = resumirMapa(velho); return { blocos: { ...a, regiao_1: b.regiao, relevo_1: b.relevo }, grade: grade(novo), grade_1: grade(velho) };
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const r = resumir(), novo = JSON.stringify(r.blocos, null, 1), l = JSON.parse(fs.readFileSync(LUGARES, 'utf8')); const g = { ...l.grade, larg: W / 16, alt: H / 16 }, lugares = { ...l, grade: { ...g, mapa: r.grade }, grade_1: { ...g, mapa: r.grade_1 } };
  if (process.argv[2] === 'confere') { const ok = fs.existsSync(SAIDA) && fs.readFileSync(SAIDA, 'utf8').trim() === novo && l.grade.mapa === r.grade && l.grade_1?.mapa === r.grade_1; console.log(ok ? 'blocos.json e lugares.json em dia' : 'blocos.json ou lugares.json está velho: rode node tools/blocos.js'); process.exitCode = ok ? 0 : 1; }
  else { fs.writeFileSync(SAIDA, novo + '\n'); fs.writeFileSync(LUGARES, JSON.stringify(lugares, null, 1) + '\n'); console.log(`Gravado ${SAIDA} (${(novo.length / 1024).toFixed(0)} KB) e a grade de ${LUGARES}`); }
}
