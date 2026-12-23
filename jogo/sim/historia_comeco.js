// A primeira hora, dentro da casa que sim/inicio.js arrumou: a gaveta meio puxada, a torneira que acaba no meio do copo e alguém seco, de pé, virado para a janela.
// Só ouve 'inicio:pronto' (modo de vida). Números em balance/cenas_gente.json › comeco. Quem ensina as teclas é ui/primeiro_dia.js.
import { DX, DZ } from '../world/tabelas.js';
import { anguloPara } from '../core/contas.js';
import { doLar } from './historia_eventos_gente.js';

const C = 'cenas_gente.comeco', num = Number.isFinite, GAVETA = ['criado_mudo', 'comoda'];
export class Comeco {
  constructor(h) { this.h = h; this.zerar(); }
  /** agua: { x, z, k, pr, est: 'corre'|'fina'|'acabou'|'voltou', ate } ; vulto: { ser, onde: 'janela'|'corredor', viu, perto } */
  zerar() { this.agua = null; this.vulto = null; this.casa = null; this.t = 0; }
  get sim() { return this.h.sim; } get B() { return this.sim.dados['balance/cenas_gente'].comeco; } get p() { return this.h.palco; }
  ligar() { this.sim.eventos.em('inicio:pronto', ({ casa }) => { this.zerar(); if (!casa) return; const m = this.sim.tempo.minutos; this.casa = { ...casa, ate: Math.floor(m + 360) }; this.#gaveta(); this.agua = { x: Math.round(casa.x), z: Math.round(casa.z), k: casa.k, est: 'arma', ate: Math.floor(m + this.p.s.entre(...this.B.agua_volta_h) * 60) }; this.#parar(true); }); }
  #gaveta() { const { sim } = this, j = sim.jogador; let m = null, d0 = 9; for (const o of sim.mundo.objetosPerto(j.x, j.z, 9, j.k)) { if (!GAVETA.includes(o.tipo) || o.trancada || sim.mundo.predio(o.x, o.z, o.k)?.id !== this.casa.id) continue; const d = Math.hypot(o.x + 0.5 - j.x, o.z + 0.5 - j.z); if (d < d0) { d0 = d; m = o; } } if (!m) return; sim.mundo.mudar(m, { variante: 1 }); this.h.vigiar({ frase: `${C}.gaveta`, x: m.x + 0.5, z: m.z + 0.5, k: m.k, r: 2.2 }); }

  // ---- a torneira ---------------------------------------------------------------------------------------------------
  /** A rua desta casa está sem pressão agora? (crises.js pergunta) */
  semAgua(x, z) { const a = this.agua; return !!a && a.est !== 'voltou' && a.est !== 'nada' && Math.hypot(x - a.x, z - a.z) < this.B.agua_raio_m; }
  #resta(p) { const A = this.sim.agua, cx = A.caixaDe(p); return cx ? A.litros(cx) : A.casa(p).cano; }
  #torneira(m) {
    const a = this.agua, { sim } = this, A = sim.agua, L = this.B.agua_l; if (!a || a.est === 'voltou' || a.est === 'nada' || !sim.mundo.pronto(a.x, a.z)) return; const p = sim.mundo.predio(a.x, a.z, a.k), perto = p && !sim.jogador.dormindo && sim.mundo.predio(sim.jogador.x, sim.jogador.z, sim.jogador.k)?.id === p.id; if (!p) { a.est = 'nada'; return; }
    if (a.est === 'arma') { if (!A.predios.has(p.id)) return; const cx = A.caixaDe(p), n = this.#resta(p); if (!(n > 0.5)) { a.est = 'nada'; return; } if (n > L) { if (cx) A.por(cx, L - n); else A.casa(p).cano = L; } a.est = 'corre'; return; }
    if (m >= a.ate) { a.est = 'voltou'; if (perto) this.p.frase(`${C}.agua_voltou`); return; } const n = this.#resta(p); if (a.est === 'corre' && n < L * 0.6) { a.est = 'fina'; if (perto) this.p.frase(`${C}.agua_fina`); } else if (a.est === 'fina' && n < 0.35) { a.est = 'acabou'; if (perto) { this.p.frase(`${C}.agua_acabou`); this.sim.som.emitir({ tipo: 'agua', x: a.x, z: a.z, k: a.k, alcance: 6, fonte: null }); } }
  }

  // ---- quem está parado lá fora -------------------------------------------------------------------------------------------
  /** Nada alto entre ele e quem olha de cima (a vista começa de +x +z)? Atrás de parede ou de sobrado ninguém o veria. */
  #aparece(x, z, k) { const m = this.sim.mundo; for (let i = 1; i <= 14; i++) { const q = m.predio(x + i, z + i, k), alto = !q ? 0 : q.id === this.casa.id ? 3.1 : (q.pisos || 1) * 3.1 + 1; if (alto - 0.7 > (i - 0.5) * this.B.vista_sobe) return false; } return true; }
  /** Do lado de fora de uma janela no chão; em andar alto, no patamar da escada, de frente para a porta. */
  #ponto() {
    const { sim } = this, m = sim.mundo, j = sim.jogador, c = this.casa, k = c.k, pr = m.predio(c.x, c.z, k); if (!pr) return null; const lar = doLar(this.h, Math.floor(c.x), Math.floor(c.z), k, pr); let melhor = null, d0 = 1e9; const serve = (x, z, y) => this.p.livre(x, z, k) && Math.abs(m.altura(x, z, k) - y) < 1.1;
    for (const o of m.objetosPerto(j.x, j.z, this.B.janela_m, k)) {
      const M = sim.dados.moveis[o.tipo]?.marcas || [], jan = M.includes('janela'); if (o.lado === undefined || (!jan && !M.includes('porta'))) continue; const A = { x: o.x, z: o.z, sx: DX[o.lado], sz: DZ[o.lado] }, b = { x: o.x + DX[o.lado], z: o.z + DZ[o.lado], sx: -DX[o.lado], sz: -DZ[o.lado] };
      for (const [de, fora] of [[A, b], [b, A]]) {
        const dentro = m.comodo(de.x, de.z, k), la = m.comodo(fora.x, fora.z, k); if (!dentro || !lar.tem(de.x, de.z) || (jan ? la : !la || lar.tem(fora.x, fora.z))) continue; const y = m.altura(de.x, de.z, k), dist = Math.hypot(de.x - j.x, de.z - j.z); let q = null;
        if (jan) for (const n of [1, 0, 2, 3, 4, 5]) { const x = fora.x + de.sx * n, z = fora.z + de.sz * n; if (m.comodo(x, z, k) || !m.pronto(x, z)) break; if (!serve(x, z, y)) continue; const ve = m.ve(de.x + 0.5, de.z + 0.5, y + 1.55, x + 0.5, z + 0.5, m.altura(x, z, k) + 1.5), v = dist + Math.abs(n - 1) * 1.5 + (o.tipo === 'basculante' ? (ve ? 4 : 25) : ve ? 0 : 4) + (this.#aparece(x, z, k) ? 0 : 30); if (!q || v < q.nota) q = { x, z, nota: v }; }
        else for (let a = -5; a <= 5; a++) for (let e = -5; e <= 5; e++) { const x = fora.x + a, z = fora.z + e, d = Math.hypot(a, e); if (d < 2 || m.comodo(x, z, k)?.id !== la.id || !serve(x, z, y) || (q && Math.abs(d - 3) >= Math.abs(q.d - 3))) continue; q = { x, z, d, nota: 40 + dist }; }
        if (q && q.nota < d0) { d0 = q.nota; melhor = { x: q.x + 0.5, z: q.z + 0.5, k, ang: anguloPara(fora.x - q.x || -de.sx, fora.z - q.z || -de.sz), onde: jan ? 'janela' : 'corredor' }; }
      }
    } return melhor;
  }
  /** Só com o ar seco: no úmido ele não estaria parado. agora: a pessoa acabou de acordar e ainda não olhou em volta. */
  #parar(agora) { const { sim } = this; if (this.vulto || !this.casa || sim.opcoes.populacao === 0 || sim.clima.agora(this.casa.x, this.casa.z).umidade > 0.62) return; const q = this.#ponto(); if (!q || (!agora && !this.p.escondido(q.x, q.z, q.k, 4))) return; const s = sim.serenados.criar({ x: q.x, z: q.z, k: q.k, ang: q.ang, estado: 'dormente', postura: 'de_pe', umid: 0.04, atividade: 0 }); if (s) this.vulto = { ser: s.id, onde: q.onde, viu: false, perto: false }; }
  passo(dt) { if ((this.t -= dt) > 0) return; this.t = 0.6; const v = this.vulto; if (!v || v.perto || this.sim.jogador.dormindo) return; const s = this.sim.serenados.ids.get(v.ser); if (!s?.vivo || s.estado !== 'dormente') { if (!s?.vivo || v.viu) this.vulto = { ...v, perto: true }; return; } const d = this.p.dist(s.x, s.z), mesmo = s.k === this.sim.jogador.k; if (!v.viu && mesmo && d < this.B.janela_ve_m && this.p.aVista(s.x, s.z, s.k, 1.5)) { v.viu = true; this.p.frase(`${C}.${v.onde}`, 'medo'); } else if (v.viu && mesmo && d < 2) { v.perto = true; this.p.frase(`${C}.janela_perto`, 'medo'); } }
  minuto(m) { if (this.agua) this.#torneira(m); if (this.casa && !this.vulto && m < this.casa.ate && m % 5 === 0) this.#parar(false); }
  salvar() { return { agua: this.agua, vulto: this.vulto, casa: this.casa }; }
  carregar(d) { this.zerar(); if (!d || typeof d !== 'object') return; if (d.agua && num(d.agua.x) && num(d.agua.z) && num(d.agua.ate)) this.agua = d.agua; if (d.vulto && typeof d.vulto === 'object') this.vulto = d.vulto; if (d.casa && num(d.casa.x) && num(d.casa.ate)) this.casa = d.casa; }
}
