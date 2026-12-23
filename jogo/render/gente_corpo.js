// Um corpo em cena: aparência montada, animação, queda e a linha dele no palco. Usado pelo jogo, pelo retrato e pela vitrine.
import { novoAnimado, novoEsqueleto, calcularEsqueleto, escreverOssos, animar, balancar, I, N_POSE } from './poses.js';
import { curvaDosDedos } from './gente_cinematica.js';
import { LINHA_MORTE } from './mortos_pintura.js';
import { Queda } from './gente_queda.js';
import { montar } from './gente_visual.js';
import { VESTE, COR_PADRAO, RESERVA, PADRAO, estampaDe } from './roupas.js';
import { lugarNaPele, PECAS_CORPO } from './corpos.js';
import { LARG_DADOS, LARG_OSSOS, geometriaDa } from './gente_lote.js';
import { assentar } from './gente_camadas.js';
const GEO = (n) => geometriaDa(n, 1);
const FORCA = /^(golpe_|finaliz|empurr|arromb|arrast|carreg|segur.*porta|pular|escalar|lutando|cavar|arremess|puxar)/;
const BRANCO = [1, 1, 1], LISO = [0, 0, 0.5, 0];
const TABELAS = { VESTE, COR_PADRAO, RESERVA, PADRAO, estampaDe, lugar: lugarNaPele };
export const pedido = () => ({ acao: 'parado', t: 0, dur: 0, impacto: 0, vel: 0, dist: 0, dt: 1 / 60, tempo: 0, zumbi: false, caca: 0, ativo: 0, agachado: false, postura: null, alt: 0, piso: null, olharY: 0, olharX: 0, espelha: false, volante: 0, semPernas: false, dormente: false, ang: 0 });
export class Corpo {
  constructor(palco, semente) { this.palco = palco; this.semente = semente; this.linha = -1; this.nivel = -1; this.pecas = []; this.an = novoAnimado(semente * 997 + 1); this.esq = novoEsqueleto(); this.x = this.y = this.z = this.ang = 0; this.m = null; this.itens = []; this.visto = 0; this.desvio = null; this.vira = { x: 0, y: 0, z: 0, ang: 0 }; palco.entrar(this); }
  montar(ap, op) { const m = (this.m = montar(ap, { semente: this.semente, ...op }, TABELAS)); const a = this.an; a.esc = m.esc; a.grosso = m.grosso; a.ombro = m.ombro; a.quadril = m.quadril; a.gordo = m.gordo; a.mandibula = m.mandibula; a.esmaga = m.esmaga; a.velho = m.velho; this.pecas = assentar(m.pecas, GEO); a.volume = this.pecas.volume || 0; a.fundo = this.pecas.fundo; a.lado = this.pecas.lado; if (this.itens.length) this.pecas.push(...this.itens); m.d[8 * 4 + 1] = this.visto; const o = this.linha * LARG_DADOS * 4; const v = this.palco.dados; const ol = v.slice(o, o + LARG_DADOS * 4); v.set(m.d, o); if (this.montado) { v[o + 80] = ol[80]; v[o + 81] = Math.max(ol[81], m.d[81]); } this.montado = true; this.palco.orcar(this); this.palco.dadosSujos = true; this.palco.mudou = true; return this; }
  dado(texel, i, v) { const o = (this.linha * LARG_DADOS + texel) * 4 + i, m = this.palco.dados; if (Math.abs(m[o] - v) < 0.004 && (v !== 0 || m[o] === 0)) return; m[o] = v; this.palco.dadosSujos = true; }
  /** Humor no rosto, 0 a 1: { medo, dor, cansaco }. Muda sobrancelha, pálpebra e canto da boca. */
  sentir(h) { this.dor = h.dor || 0; this.dado(24, 0, h.medo || 0); this.dado(24, 1, Math.max(this.dor, (this.forca || 0) * 0.62)); this.dado(24, 2, h.cansaco || 0); }
  ver(v) { if (v === this.visto) return; this.visto = v; const o = (this.linha * LARG_DADOS + 8) * 4 + 1; this.palco.dados[o] = v; this.palco.dadosSujos = true; }
  porNivel(n) { if (n !== this.nivel) { this.nivel = n; this.palco.mudou = true; } }
  /** Peças presas ao corpo além da roupa: item na mão, violão, faca cravada. nomes: peças já registradas. */
  porItens(nomes) { const l = this.itens; if (l.length === nomes.length && nomes.every((n, i) => l[i].n === n)) return; this.pecas = this.pecas.filter((q) => !l.includes(q)); this.itens = nomes.map((n) => ({ n, a: BRANCO, b: BRANCO, p: LISO, r: 'item', ate: 1 })); this.pecas.push(...this.itens); this.palco.mudou = true; }
  porEm(x, y, z, ang) { this.x = x; this.y = y; this.z = z; this.ang = ang; }
  /** Calcula a pose e o esqueleto. Devolve o esqueleto no mundo. */
  mexer(q) { const a = this.an; q.ang = this.ang; const d = this.desvio; if (d && (d.k -= q.dt / 0.5) <= 0) this.desvio = null; animar(a, q); if (!q.zumbi) { /* quem faz força fecha a cara */ const f = (this.forca || 0) + ((FORCA.test(q.acao) ? 1 : 0) - (this.forca || 0)) * Math.min(1, q.dt * 7); if (f > 0.01 || this.forca > 0) { this.forca = f < 0.01 ? 0 : f; this.dado(24, 1, Math.max(this.dor || 0, this.forca * 0.62)); } } this.esqueleto(); }
  esqueleto() { const a = this.an; let c = a.queda ? a.queda.c : this; const d = this.desvio; if (d && !a.queda) { const v = this.vira, k = d.k * d.k * (3 - 2 * d.k); v.x = this.x + d.x * k; v.y = this.y + d.y * k; v.z = this.z + d.z * k; v.ang = this.ang + d.ang * k; c = v; } a.x = c.x; a.y = c.y; a.z = c.z; a.ang = c.ang; calcularEsqueleto(this.esq, a.pose, a); }
  balancar(dt, ax, az, giro) { balancar(this.an, dt, ax, az, giro); }
  /** Quanto cada mão fecha e se o indicador está no gatilho. */
  dedos() { const a = this.an, p = a.pose, t = LINHA_MORTE + 2; this.dado(t, 0, curvaDosDedos(p[I.ed])); this.dado(t, 1, curvaDosDedos(p[I.dd])); this.dado(t, 2, a.gatilhoE || -(a.largoE || 0)); this.dado(t, 3, a.gatilho || -(a.largoD || 0)); }
  escrever() { this.dedos(); const g = this.palco.grupo.position, P = this.esq.P; const a = this.an; if (g.x || g.y || g.z) { for (let i = 0; i < P.length; i += 3) { P[i] -= g.x; P[i + 1] -= g.y; P[i + 2] -= g.z; } } escreverOssos(this.esq, this.palco.ossos, this.linha * LARG_OSSOS * 4, a); if (g.x || g.y || g.z) { for (let i = 0; i < P.length; i += 3) { P[i] += g.x; P[i + 1] += g.y; P[i + 2] += g.z; } } this.palco.ossosSujos = true; }
  cair(golpe, chao, limites, sorte, vel, voo) { this.an.queda = new Queda(this.esq, { x: this.x, y: this.y, z: this.z, ang: this.ang, esc: this.an.esc }, golpe, chao, limites, sorte, vel, voo); this.an.baque.t = 9; return this.an.queda; }
  /** Sai do chão: a pose emenda na queda e o lugar volta aos poucos para onde a simulação diz. */
  erguer() { const c = this.an.queda?.c; if (!c) return; let g = (c.ang - this.ang) % (Math.PI * 2); if (g > Math.PI) g -= Math.PI * 2; else if (g < -Math.PI) g += Math.PI * 2; this.desvio = { x: c.x - this.x, y: c.y - this.y, z: c.z - this.z, ang: g, k: 1 }; this.an.queda = null; }
  sair() { this.palco.sair(this); }
}
export { I, N_POSE, PECAS_CORPO };
