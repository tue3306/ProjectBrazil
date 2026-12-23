// A sala do menu: uma mesa com vela, a parede escura e uma janela com grade. Lá fora é noite, chove, e de vez em quando um deles vem até a grade.
// A janela vai de x 5,15 a 7,05 e de y 0,92 a 2,42, na parede z = 1. A rua fica do lado de menos z; a câmera, dentro da sala.
import * as T from '/assets/three/three.module.js';
import { Obra } from './cenario.js';
const PAREDE = { cor: '#43544f', sup: 'reboco', varia: 0.02 }, RODAPE = { cor: '#2f3b3a', sup: 'reboco', varia: 0.02 }, MADEIRA = { cor: '#5a3d28', sup: 'madeira' }, FERRO = { cor: '#2c2f2e', sup: 'metal' };
/** Onde a vela queima. */
export const VELA = [4.1, 1.5, 2.15];
/** Quem está na rua. casa: onde fica longe, quase só silhueta. vidro: onde para quando chega na grade. */
export const GENTE = [
  { traje: 'vestido', s: 12, tipo: 'recente', casa: [6.4, -6.2], vidro: [5.72, 0.5], v: 0.5 }, { traje: 'motoboy', s: 31, tipo: 'comum', casa: [5.2, -4.4], vidro: [6.45, 0.46], v: 0.46 }, { traje: 'gari', s: 5, tipo: 'comum', casa: [6.9, -8.4], vidro: [5.6, 0.48], v: 0.44 },
  { traje: 'rua', s: 77, tipo: 'encharcado', casa: [5.7, -10.6], vidro: [6.2, 0.44], v: 0.52 }, { traje: 'enfermagem', s: 21, tipo: 'comum', casa: [4.6, -13.2], v: 0.4 }, { traje: 'policial', s: 18, tipo: 'comum', casa: [6.2, -16], v: 0.4 }, { traje: 'pedreiro', s: 48, tipo: 'ressecado', casa: [5, -19.5], v: 0.4 },
];
/** Monta a sala e as luzes dela. Devolve { vela, atras }. */
export function montarSala(cena, sombra) {
  const o = new Obra(9), m = o.m, g = new T.Group(); cena.add(g);
  m.caixa(6, 4, 0.16, 2.15, 2, 1, PAREDE); m.caixa(3, 4, 0.16, 8.55, 2, 1, PAREDE); m.caixa(1.9, 0.92, 0.16, 6.1, 0.46, 1, PAREDE); m.caixa(1.9, 1.6, 0.16, 6.1, 3.22, 1, PAREDE); m.caixa(10.4, 0.6, 0.004, 5, 0.6, 1.082, RODAPE); m.caixa(10.4, 0.05, 5, 5, 0.28, 3.4, { cor: '#6a2f24', sup: 'ceramica' });
  for (const [w, h, x, y] of [[2.1, 0.08, 6.1, 0.9], [2.06, 0.08, 6.1, 2.44], [0.08, 1.56, 5.13, 1.67], [0.08, 1.56, 7.07, 1.67], [0.045, 1.46, 6.1, 1.67], [1.9, 0.035, 6.1, 1.9]]) m.caixa(w, h, 0.2, x, y, 1.02, MADEIRA); for (let i = 0; i < 9; i++) m.vara([5.3 + i * 0.2, 0.92, 0.9], [5.3 + i * 0.2, 2.42, 0.9], 0.009, FERRO);
  for (const [tipo, ...onde] of [['mesa', 3.55, 0.3, 1.75, 0], ['filtro_barro', 3, 1.06, 1.6, 0], ['vela_acesa', 4.1, 1.06, 2, 0], ['quadro', 4.55, 1.75, 1.12, 0], ['cadeira', 4.6, 0.3, 2.3, 2.4], ['oratorio', 7.62, 1.35, 1.2, 0]]) try { o.modelo(tipo, ...onde); } catch (e) { console.warn('Sala do menu:', tipo, e.message); }
  o.fechar(g); const vela = new T.PointLight('#ff9d50', 7, 8, 1.6); vela.position.set(...VELA); vela.castShadow = true; vela.shadow.mapSize.set(sombra ? 1024 : 512, sombra ? 1024 : 512); vela.shadow.bias = -0.004; vela.shadow.normalBias = 0.02;
  const atras = new T.SpotLight('#ffbd76', 90, 14, 0.9, 0.8, 1.5); atras.position.set(6.6, 4.6, -4.5); atras.target.position.set(6.1, 1, 0.6); atras.castShadow = true; atras.shadow.mapSize.set(1024, 1024); atras.shadow.bias = -0.002; cena.add(vela, atras, atras.target); return { vela, atras };
}
/** A chama respira devagar e às vezes engasga. Devolve de 0,25 a 1,1. */
export function chama(t) { const calma = 0.93 + 0.05 * Math.sin(t * 7.3) + 0.035 * Math.sin(t * 13.1 + 1) + 0.03 * Math.sin(t * 2.1), s = Math.sin(t * 0.37) * Math.sin(t * 0.173 + 2); return s > 0.86 ? calma * (1 - (s - 0.86) * 4.2 * (0.7 + 0.3 * Math.sin(t * 23))) : calma; }
/** Quem vem até a grade, um de cada vez. Os outros ficam longe, balançando no mesmo lugar. */
export class Visitas {
  constructor(gente, sorte = Math.random) { this.gente = gente; this.sorte = sorte; this.vez = 0; this.falta = 0; this.atual = null; const g = gente[0]; g.x = 5.95; g.z = -1.3; g.fase = 'vem'; this.atual = g; }
  passo(dt) {
    if (!this.atual && (this.falta -= dt) <= 0) { const l = this.gente.filter((g) => g.q.vidro); this.vez = (this.vez + 1 + Math.floor(this.sorte() * (l.length - 1))) % l.length; const g = l[this.vez]; if (g.fase === 'longe') { g.fase = 'vem'; this.atual = g; } else this.falta = 2; }
    const g = this.atual; if (!g) return; if (g.fase === 'vem' && g.chegou) { g.fase = 'olha'; g.resta = 16 + this.sorte() * 12; } else if (g.fase === 'olha' && (g.resta -= dt) <= 0) { g.fase = 'volta'; } else if (g.fase === 'volta' && g.z < -2.5) { this.atual = null; this.falta = 5 + this.sorte() * 9; }
  }
  /** Para onde esta pessoa quer ir, ou null se está parada. */
  destino(g) { return g.fase === 'vem' || g.fase === 'olha' ? g.q.vidro : g.q.casa; }
}
