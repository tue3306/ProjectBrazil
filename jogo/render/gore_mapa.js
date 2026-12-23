// Marcas que já estavam no mundo: sangue seco, arrasto, óleo, borracha de freada, pegada de barro e mofo de chão. Eram polígonos chapados, um lote por desenho;
// agora são manchas do mesmo quadro do sangue da luta, numa chamada só. O lugar decide o desenho: corpo perto faz poça, parede perto faz mão e respingo que escorre,
// arrasto do lado emenda, chão aberto fica com pingo, passo ou uma mancha velha. Quase tudo é sangue de dias: marrom, fosco, sem brilho.
import { Manchas } from './gore_manchas.js';
import { DESENHO } from './gore_atlas.js';
import { tapa, area, chao, naParede } from './gore_lugar.js';
export const MARCAS = new Set(['poca_sangue', 'marca_arrasto', 'mancha_oleo', 'marca_pneu', 'pegadas', 'mofo']);
const DX = [0, 1, 0, -1], DZ = [-1, 0, 1, 0], MAX = 1600; const CORPO = /^(corpo|pilha_corpos|maca|mesa_cirurgica|ossada|gancho)/; const sorte = (n, i) => { const v = Math.sin((n * 9973 + i * 78.233) * 12.9898) * 43758.5453; return v - Math.floor(v); };
export class MarcasDoMapa {
  constructor(raiz) { this.manchas = new Manchas(raiz, MAX); this.manchas.malha.name = 'marcas do mapa'; this.manchas.malha.renderOrder = 0.5; this.feitas = new Map(); this.vista = []; this.cara = -1; this.vezes = 0; }
  preparar() { this.manchas.preparar(); }
  opcoes(a) { this.manchas.uni.uForcaS.value = a.sangue === 'minimo' ? 0.7 : 1; }
  limpar() { this.feitas.clear(); this.vista.length = 0; this.cara = -1; this.base = undefined; this.manchas.limpar(); }
  /** Entra na lista do que está à vista. `ver` muda quando a coisa muda de lugar ou de estado. */
  por(o, num, ver) { let f = this.feitas.get(o.id); if (!f || f.ver !== ver) this.feitas.set(o.id, (f = { ver, nasceu: f?.nasceu ?? null, l: null, o, num, n: ++this.vezes })); this.vista.push(f); }
  /** Fecha a lista: só reescreve o buffer quando mudou o que está à vista. */
  fechar(sim) {
    const v = this.vista, agora = Math.floor(sim.tempo.minutos); let h = v.length; for (const f of v) h = (Math.imul(h, 31) + f.n) | 0; if (h !== this.cara) { this.cara = h; this.base ??= agora; const M = this.manchas; M.n = M.prox = 0; (M.sujas ??= []).length = 0; for (const f of v) { f.nasceu ??= agora; f.l ??= this.#desenhar(sim.mundo, f); for (const m of f.l) if (M.n < MAX - 1) M.por({ ...m, min: f.nasceu - m.idade - this.base }); } }
    v.length = 0; this.manchas.enviar(agora - (this.base ?? agora), 0, 0); if (this.feitas.size > 4000) { this.feitas.clear(); this.cara = -1; }
  }
  #desenhar(m, f) {
    const { o, num } = f, c = m.centro(o), k = o.k, giro = (o.r || 0) * (Math.PI / 2), r = (i) => sorte(num, i), entre = (i, a, b) => a + r(i) * (b - a), um = (l, i) => l[Math.floor(r(i) * l.length)]; const l = []; const idade = r(1) < 0.09 ? 30 : r(1) < 0.45 ? 420 + r(2) * 500 : 1500 + r(2) * 900;
    const noChao = (desenho, x, z, larg, comp, ang, forca, op = {}) => { if (Number.isNaN(m.altura(Math.floor(x), Math.floor(z), k))) return; const p = chao(m, x, z, k); if (!p) return; l.push({ x, z, ang, l: larg, a: comp, d: um(DESENHO[desenho], 40 + l.length), f: forca, vira: r(60 + l.length) < 0.5, idade, seg: -1e3, ceu: false, ...p, lim: area(m, x, z, k), ...op }); };
    const parede = (desenho, lado, t, y, forca, ang = 0, larg = t) => { const h = m.altura(o.x, o.z, k), u = entre(30 + l.length, 0.3, 0.7), p = naParede(m, DX[lado] ? o.x + 0.5 : o.x + u, h + y, DZ[lado] ? o.z + 0.5 : o.z + u, k, lado, t); if (p) l.push({ ang, l: larg, d: um(DESENHO[desenho], 44 + l.length), lado, f: forca, vira: r(61 + l.length) < 0.5, idade, seg: -1e3, ceu: false, ...p }); };
    if (o.tipo === 'mancha_oleo') noChao('oleo', c.x, c.z, entre(3, 0.9, 1.7), entre(4, 0.8, 1.5), r(5) * 6.28, entre(6, 0.55, 1), { escuro: 3 });
    else if (o.tipo === 'marca_pneu') { const curva = (r(3) - 0.5) * 0.12; for (const s of [-0.66, 0.66]) noChao('pneu', c.x + Math.cos(giro) * s, c.z - Math.sin(giro) * s, 0.2, entre(4, 2.8, 4.2), giro + curva, entre(5 + s, 0.55, 0.95), { escuro: 4 }); }
    else if (o.tipo === 'mofo') noChao('colonia', c.x, c.z, entre(3, 1, 1.7), entre(4, 1, 1.7), r(5) * 6.28, entre(6, 0.6, 0.95), { escuro: 6 });
    else if (o.tipo === 'pegadas') this.#passos(noChao, c.x, c.z, giro + (r(3) - 0.5) * 0.5, 3, 'bota', 0.8, { escuro: 5 }, r);
    else if (o.tipo === 'marca_arrasto') { const e = Math.sin(giro), g = Math.cos(giro), perto = [...m.objetosPerto(c.x, c.z, 3, k)].filter((q) => q !== o && (q.tipo === 'marca_arrasto' || q.tipo === 'poca_sangue' || CORPO.test(q.tipo))); let sinal = r(3) < 0.5 ? 1 : -1; const q = perto.find((p) => p.tipo !== 'marca_arrasto'); if (q) { const p = m.centro(q); sinal = (p.x - c.x) * e + (p.z - c.z) * g > 0 ? -1 : 1; } const emenda = perto.some((p) => p.tipo === 'marca_arrasto'); noChao(emenda || r(4) < 0.5 ? 'esfrega' : 'arrasto', c.x + e * 0.15 * sinal, c.z + g * 0.15 * sinal, entre(5, 0.8, 1.05), emenda ? 2.9 : entre(6, 1.9, 2.5), giro + (sinal < 0 ? Math.PI : 0) + (r(7) - 0.5) * 0.12, entre(8, 0.7, 1), { idade: Math.max(idade, 420) }); if (!emenda && r(9) < 0.35) for (const s of [-0.2, 0.19]) noChao('mao', c.x + e * sinal * 1.05 + g * s, c.z + g * sinal * 1.05 - e * s, 0.21, 0.21, giro + (sinal < 0 ? Math.PI : 0) + s, 0.75); }
    else {
      const perto = [...m.objetosPerto(c.x, c.z, 2.2, k)], corpo = perto.find((q) => CORPO.test(q.tipo)), vizinha = perto.some((q) => q.tipo === 'poca_sangue' && q !== o && q.id < o.id), rastro = perto.some((q) => q.tipo === 'marca_arrasto'); let lado = -1; for (let i = 0; i < 4 && lado < 0; i++) { const q = (i + Math.floor(r(3) * 4)) % 4; if (tapa(m, o.x, o.z, k, q, 1.8)) lado = q; } const a = r(4) * 6.28, sai = lado >= 0 ? Math.atan2(-DX[lado], -DZ[lado]) + (r(5) - 0.5) * 1.6 : a;
      if (corpo) { const p = m.centro(corpo), t = entre(6, 1.05, 1.75); noChao('velha', c.x + (p.x - c.x) * 0.45, c.z + (p.z - c.z) * 0.45, t * 1.15, t, a, 1); if (r(7) < 0.4) noChao('respingo', c.x, c.z, 0.7, 0.7, a + 2, 0.55); }
      else if (vizinha) { if (r(6) < 0.55) noChao('pingos', c.x, c.z, 1.5, 1.8, a, 0.75); else noChao('gota', c.x + (r(7) - 0.5) * 0.6, c.z + (r(8) - 0.5) * 0.6, entre(9, 0.2, 0.42), entre(9, 0.2, 0.42), a, 0.7); }
      else if (rastro) noChao('velha', c.x, c.z, entre(6, 1, 1.5), entre(7, 0.95, 1.4), a, 1);
      else if (lado >= 0 && r(6) < 0.72) { const q = r(7); if (q < 0.42) { const t = entre(8, 0.7, 1.25); parede('parede', lado, t * 1.15, entre(9, 0.95, 1.35), 0.95, 0, t); noChao('velha', o.x + 0.5 + DX[lado] * 0.22, o.z + 0.5 + DZ[lado] * 0.22, entre(10, 0.5, 0.85), entre(11, 0.45, 0.75), sai, 0.9); } else if (q < 0.74) { parede('mao_arrastada', lado, 0.44, entre(9, 0.95, 1.4), 0.9, (r(12) - 0.5) * 0.3, 0.23); if (r(13) < 0.5) parede('mao', lado, 0.22, entre(14, 1.1, 1.5), 0.8, (r(15) - 0.5) * 0.8); noChao('pingos', c.x, c.z, 1.3, 1.5, sai, 0.8); } else { noChao('velha', o.x + 0.5 + DX[lado] * 0.18, o.z + 0.5 + DZ[lado] * 0.18, entre(8, 0.85, 1.3), entre(9, 0.75, 1.1), sai, 1); parede('esfrega', lado, 0.95, 0.62, 0.8, Math.PI, 0.6); } }
      else { const q = r(7); if (q < 0.3) { const t = entre(8, 0.75, 1.15); noChao('velha', c.x, c.z, t * 1.1, t, a, 1); this.#passos(noChao, c.x + Math.sin(a) * 0.5, c.z + Math.cos(a) * 0.5, a, 4, r(9) < 0.6 ? 'bota' : 'pe', 0.95, {}, r); } else if (q < 0.55) noChao('pingos', c.x, c.z, 1.7, 2.3, a, 0.9); else if (q < 0.72) noChao('jorro', c.x, c.z, 1, 1.45, a, 0.8); else if (q < 0.86) { noChao('velha', c.x, c.z, 0.8, 0.72, a, 0.95); noChao('esfrega', c.x + Math.sin(a) * 0.75, c.z + Math.cos(a) * 0.75, 0.62, 1.4, a, 0.8); } else { const t = entre(8, 0.9, 1.5); noChao('velha', c.x, c.z, t, t * 0.85, a, 1); } }
    }
    return l;
  }
  /** Passos de quem pisou na poça e foi embora: pé esquerdo e direito, cada um mais fraco. */
  #passos(noChao, x, z, ang, n, desenho, forca, op, r) { const s = Math.sin(ang), g = Math.cos(ang); for (let i = 0; i < n; i++) { const d = 0.1 + i * 0.58, b = i % 2 ? 0.1 : -0.1; noChao(desenho, x + s * d + g * b, z + g * d - s * b, 0.34, 0.34, ang + b * 0.9 + (r(20 + i) - 0.5) * 0.12, forca * (1 - i * 0.17), { ...op, vira: i % 2 === 0 }); } }
}
