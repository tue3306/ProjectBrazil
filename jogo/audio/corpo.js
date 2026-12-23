// O corpo de quem joga: coração, fôlego, dor, barriga, garganta seca, dente batendo, choro. Sem barra na tela, é por aqui que ele avisa. Corpo bem não faz barulho.
// Tosse e bocejo também atraem serenado, então saem da simulação (acontecimentos.js toca).
import { vozDe } from './acontecimentos.js'; import { limitar, degrauSuave } from '../core/contas.js';
export class Corpo {
  constructor(motor, seres) { this.m = motor; this.seres = seres; this.t = 0; this.zerar(); }
  zerar() { this.prox = {}; this.le = 0; this.bate = 0; this.sopro = 0; this.n = {}; this.menteN = {}; this.pan = 0; this.dor = 0; this.febre = 0; this.folego = 1; this.bpm = 66; this.calorSangue = 0; }
  ligar(sim) { this.sim = sim; this.zerar(); this.v = vozDe(sim.jogador); this.quem = sim.jogador; }
  desligar() { this.sim = null; }
  /** Lê o estado duas vezes por segundo */
  #ler() {
    const { sim } = this, j = sim.jogador; if (this.quem !== j) { this.zerar(); this.quem = j; this.v = vozDe(j); } for (const l of sim.corpo.niveis?.() || []) this.n[l.id] = l.nivel; for (const id of ['fome', 'sede', 'sono', 'temperatura']) if (!(sim.corpo.niveis?.() || []).some((l) => l.id === id)) this.n[id] = 0; for (const l of sim.mente.niveis?.() || []) this.menteN[l.id] = l.nivel; const m = j.mente || {}; this.panico = typeof m.panico === 'number' ? m.panico : (this.menteN.panico || 0) / 4; this.tristeza = typeof m.tristeza === 'number' ? m.tristeza : (this.menteN.tristeza || 0) / 4;
    this.folego = sim.corpo.c?.folego ?? 1; const q = sim.saude.quadro?.() || {}; this.dor = q.dor ?? 0; this.sangue = q.sangue ?? 1; this.febre = limitar(sim.saude.febre?.(j) ?? 0, 0, 1); this.temp = sim.corpo.c?.temp ?? 37; this.delirio = limitar(Math.max(sim.infeccao?.delirando?.(j) ? 0.85 : 0, (this.temp - 39.2) / 1.6, (this.menteN.panico || 0) >= 4 ? 0.3 : 0), 0, 1);
  }
  de(chave, min, max) { const p = this.prox[chave]; if (p === undefined) { this.prox[chave] = this.t + min * 0.35 + this.m.s.n() * (max - min) * 0.6; return false; } if (this.t < p) return false; this.prox[chave] = this.t + min + this.m.s.n() * (max - min); return true; }
  larga(chave) { delete this.prox[chave]; }
  diz(id, op = {}) { const j = this.sim.jogador, r = { x: j.x, z: j.z, k: j.k, fonte: j, canal: 'corpo', taxa: this.v.taxa, sexo: this.v.sexo, iguais: 1, ...op }; const v = this.m.tocar(id, r); if (v) this.ocupada = this.t + v.src.buffer.duration * 0.9; return v; }
  quadro(dt) {
    const { sim, m } = this; if (!sim) return; this.t += dt; const j = sim.jogador, e = m.estado; if (!j.vivo) { e.panico = 0; e.delirio *= 1 - dt; m.estado.sono = Math.min(0.7, e.sono + dt * 0.4); return; } if (this.t > this.le) { this.le = this.t + 0.5; this.#ler(); } const S = m.s, livre = this.t > (this.ocupada || 0), dorme = j.dormindo; if (!dorme) { /* sem sangue o mundo vai ficando longe */ const longe = 0.45 * degrauSuave(0.32, 0.6, 1 - (this.sangue ?? 1)); if (longe > e.surdo) e.surdo = longe; }
    const quer = dorme ? 0.8 : 0; e.sono += (quer - e.sono) * Math.min(1, dt * (dorme ? 0.8 : 2.6)); const pan = dorme ? 0 : degrauSuave(0.55, 1, this.panico || 0); e.panico += (pan - e.panico) * Math.min(1, dt * 1.4); e.delirio += ((dorme ? this.delirio * 0.4 : this.delirio || 0) - e.delirio) * Math.min(1, dt * 0.5);
    // coração: só se ouve quando está pesado de verdade
    const cansado = 1 - this.folego, corre = j.andar === 'correr' ? 0.25 : 0, medo = this.panico || 0, alvo = 64 + 70 * Math.max(cansado * 0.9, 0) + 58 * medo + 18 * (this.febre || 0) + (this.sangue < 0.7 ? 30 : 0) + corre * 30; this.bpm += (alvo - this.bpm) * Math.min(1, dt * 0.45); const bate = Math.max(degrauSuave(0.35, 0.9, medo), degrauSuave(0.62, 0.98, cansado) * 0.7, degrauSuave(0.3, 0.75, 1 - (this.sangue ?? 1)), this.seres.ameacaPerto > 0.6 && j.andar !== 'correr' ? 0.4 : 0);
    if (bate > 0.03 && this.t >= this.bate) { this.bate = this.t + (60 / this.bpm) * (0.97 + S.n() * 0.06); m.tocar('coracao', { canal: 'corpo', vol: (dorme ? 0.3 : 0.85) * bate, taxa: 0.92 + this.bpm / 900, iguais: 3, prio: 0.4, motivo: 'coracao', seco: true }); }
    if (dorme) { if (this.t >= this.sopro) { this.sopro = this.t + 3.6 + S.n() * 0.8; this.diz('respira_calmo', { vol: 0.8 }); } return; }
    // fôlego: sem ar, ofega; escondido e com medo, segura e solta tremendo
    const escondido = (j.andar === 'agachado' || j.andar === 'agachar' || j.escondido) && this.seres.ameacaPerto > 0.55, ofega = degrauSuave(0.42, 0.9, cansado), treme = Math.max(degrauSuave(0.4, 0.85, medo), escondido ? 0.28 : 0); if ((ofega > 0.05 || treme > 0.1) && this.t >= this.sopro && livre) { const medroso = treme > ofega; this.sopro = this.t + (medroso ? 1.6 : 1.45 - 0.75 * ofega) + S.n() * 0.2; this.diz(medroso ? 'respira_medo' : 'respira_forte', { vol: medroso ? 0.35 + 0.65 * treme : 0.3 + 0.8 * ofega, taxa: this.v.taxa * (0.95 + 0.2 * ofega), motivo: medroso ? 'medo' : 'sem_folego' }); }
    if ((m.respiro || 0) > m.t && this.respirou !== m.respiro && livre && ofega < 0.5) { this.respirou = m.respiro; this.diz('alivio', { vol: 0.95, motivo: 'passou' }); return; }
    if (!livre) return; const calmo = this.seres.ameacaPerto < 0.25, dor = this.dor || 0;
    if (dor > 0.3) { if (this.de('dor', 26 - 16 * dor, 60 - 34 * dor)) this.diz(j.vel > 0.3 && S.n() < 0.4 ? 'dor_curta' : 'geme_dor', { vol: 0.45 + 0.6 * dor, motivo: 'dor' }); } else this.larga('dor');
    if ((this.n.fome || 0) >= 2) { if (this.de('fome', 34 - 6 * this.n.fome, 80 - 12 * this.n.fome)) this.diz('barriga', { vol: 0.4 + 0.18 * this.n.fome, taxa: 0.95 + S.n() * 0.1, motivo: 'fome' }); } else this.larga('fome'); if ((this.n.sede || 0) >= 2) { if (this.de('sede', 40, 95)) this.diz('engole', { vol: 0.6, motivo: 'sede' }); } else this.larga('sede');
    if (this.temp < 35.6 || ((this.n.temperatura || 0) >= 3 && this.temp < 36.6)) { if (this.de('frio', 6, 15)) this.diz('dentes', { vol: 0.9, motivo: 'frio' }); } else this.larga('frio'); if ((this.tristeza || 0) > 0.72 && calmo && j.vel < 0.1) { if (this.de('choro', 70, 190)) this.diz('choro', { vol: 0.7, motivo: 'tristeza' }); } else this.larga('choro');
    if (e.delirio > 0.25) { if (this.de('delirio', 9 - 5 * e.delirio, 24 - 12 * e.delirio)) m.tocar('sussurro', { canal: 'corpo', vol: 0.5 + 0.8 * e.delirio, pan: S.n() * 1.6 - 0.8, taxa: 0.85 + S.n() * 0.3, motivo: 'delirio', seco: true }); } else this.larga('delirio');
  }
}
