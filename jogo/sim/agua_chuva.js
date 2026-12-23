// Enxurrada: na chuva forte a rua em descida vira rio, o beco vira cano, e o que está no caminho desce junto.
import { DX, DZ, PISOS, PAREDE } from '../world/tabelas.js';
import { NADA } from '../world/mundo.js';
import { chave, frase, barulho, numero } from './infra_base.js';
import { limitar, degrauSuave } from '../core/contas.js';
import { t } from '../core/texto.js'; import { noCorrego } from '../world/geracao/garoa_traco.js'; import { versaoDe } from '../world/mapas.js';
const SEGURA = new Set(['parede', 'muro', 'janela', 'porta', 'portao', 'zinco', 'vidro'].map((n) => PAREDE[n]).filter((n) => n)); // o que segura a água nos lados e faz da viela um cano
const PARADA = Object.freeze({ forca: 0, dx: 0, dz: 0 });
/** Córrego do Jardim Nova Aurora: na chuva forte ele sai da calha e a margem vira correnteza, numa faixa que alarga com a cheia. 0..1. */
const CALHA = 4, VARZEA = 13; const transborda = (x, z, e) => { if (e < 0.25 || x < 3990 || x > 4610 || z < 6460 || z > 6950) return 0; const { d } = noCorrego(x, z); return d < CALHA ? e : limitar(1 - (d - CALHA) / (VARZEA * e), 0, 1) * e; };

export class Enxurrada {
  constructor(sim, agua) { this.sim = sim; this.novo = versaoDe(sim.dados) >= 2; this.b = agua.b.enxurrada; this.agua = agua; this.leito = new Map(); this.r = { forca: 0, dx: 0, dz: 0 }; this.leva = new Set(agua.b.leva); this.piso = PISOS.map((n) => this.b.piso[n] ?? 0.4); this.avisou = -1e9; this.somEm = 0; }
  /** Quanto de água corre no geral: 0 seco a 1 temporal que não para. */
  cheia(x, z) { return numero(this.sim.clima.agora(x, z).enxurrada, 0, 0, 1); }
  /** Forma do chão naquela célula: para onde desce, quanto inclina, se é beco. Guarda enquanto chove. */
  #forma(x, z) {
    const id = chave(x, z, 0); let q = this.leito.get(id); if (q) return q; const m = this.sim.mundo, h = m.altura(x, z, 0); const em = (a, b) => { const k = m.camadaPerto(a, b, h, 2.4); return k === NADA ? null : m.altura(a, b, k); }; let gx = 0, gz = 0; for (let n = 1; n <= 3; n++) { const l = em(x + n, z), o = em(x - n, z), s = em(x, z + n), r = em(x, z - n); if (l !== null && o !== null) gx += (o - l) / (2 * n); if (s !== null && r !== null) gz += (r - s) / (2 * n); } gx /= 3; gz /= 3; const g = Math.hypot(gx, gz);
    let fechado = 0; for (const [a, b] of [[0, 2], [1, 3]]) { let n = 0; for (const l of [a, b]) for (let d = 1; d <= 3; d++) { const xn = x + DX[l] * (d - 1), zn = z + DZ[l] * (d - 1), k = m.camadaPerto(xn, zn, h, 1.5); if (k === NADA || m.comodo(xn + DX[l], zn + DZ[l], 0) || SEGURA.has(m.parede(xn, zn, 0, l))) { n++; break; } } if (n === 2) fechado = 1; }
    if (this.leito.size > 5000) this.leito.clear(); q = { rampa: degrauSuave(this.b.rampa[0], this.b.rampa[1], g), dx: g > 0.001 ? gx / g : 0, dz: g > 0.001 ? gz / g : 0, beco: fechado, piso: this.piso[m.piso(x, z, 0)] ?? 0.4, baixo: g < this.b.rampa[0] ? 1 : 0 }; this.leito.set(id, q); return q;
  }
  em(x, z) {
    x = Math.floor(x); z = Math.floor(z); const e = this.cheia(x, z), m = this.sim.mundo; if (e < 0.05 || !m.pronto(x, z) || m.coberto(x, z, 0) || m.comodo(x, z, 0)) return PARADA; const f = this.#forma(x, z), r = this.r; /* mato e capim seguram a água até a terra encharcar: em ladeira forte ela passa por cima */ const solto = f.piso < 1 ? f.piso + (1 - f.piso) * this.b.encharca * e * f.rampa : f.piso; r.forca = limitar(e * f.rampa * solto * (f.beco ? this.b.beco_mult : 1), 0, 1); r.dx = f.dx; r.dz = f.dz;
    const c = this.novo ? transborda(x, z, e) : 0; if (c > r.forca) { const q = noCorrego(x, z); r.forca = c; r.dx = q.dx; r.dz = q.dz; } return r;
  }
  /** Lâmina d'água na rua, em metros. No plano ela para; na ladeira corre rasa. */
  fundura(x, z) { x = Math.floor(x); z = Math.floor(z); const e = this.cheia(x, z), m = this.sim.mundo; if (e < 0.1 || !m.pronto(x, z) || m.coberto(x, z, 0)) return 0; const f = this.#forma(x, z), c = this.novo ? transborda(x, z, e) : 0; return Math.max(c * 0.6, 0) + e * f.piso * (f.baixo ? this.b.fundo_plano_m : this.b.fundo_rampa_m * (f.beco ? this.b.beco_mult : 1)); }
  passo(dt) {
    const s = this.sim, j = s.jogador; if (this.cheia(j.x, j.z) < 0.1) { if (this.leito.size) this.leito.clear(); return; } const b = this.b, sorte = s.sementes.para('enxurrada');
    if (j.vivo && !j.veiculo && j.k === 0) { const r = this.em(j.x, j.z); if (r.forca > 0.12) { const f = r.forca, dx = r.dx, dz = r.dz; this.r = { forca: 0, dx: 0, dz: 0 }; if (!(j.noChao > 0) && f > b.derruba && sorte.chance(b.derruba_s * dt * (j.andar === 'correr' ? 2 : j.querer?.agachar ? 0.6 : 1) * (f / b.derruba))) { j.cairNoChao(1.6 + f, 'enxurrada'); frase(s, 'infra.enxurrada.derrubou', null, 'medo'); s.saude.ferir(j, { parte: sorte.um(['perna', 'braco', 'tronco']), tipo: 'contusao', gravidade: 0.15 + f * 0.2, sujo: 0.8, origem: 'enxurrada' }); } s.mundo.mover(j, dx * f * b.empurra_ms * dt * (j.noChao > 0 ? 1.7 : 0.6), dz * f * b.empurra_ms * dt * (j.noChao > 0 ? 1.7 : 0.6)); s.corpo.molhar(b.molha_s * f * dt * (j.noChao > 0 ? 4 : 1), j.noChao > 0 ? undefined : 'pes'); if (sorte.chance(dt * 0.5)) s.corpo.sujar?.(b.suja_s * f, 'lama'); } }
    for (const z of s.serenados.lista) { if (!z.vivo || z.k !== 0 || Math.abs(z.x - j.x) > 55 || Math.abs(z.z - j.z) > 55) continue; const r = this.em(z.x, z.z); if (r.forca < 0.3) continue; const f = r.forca, dx = r.dx, dz = r.dz; if (f > b.derruba * 0.85 && z.estado !== 'caido' && !z.agarra && sorte.chance(b.derruba_s * 1.6 * dt)) s.serenados.derrubar(z, sorte.entre(2, 5), dx, dz); s.mundo.mover(z, dx * f * b.empurra_ms * dt * (z.estado === 'caido' ? 1.6 : 0.5), dz * f * b.empurra_ms * dt * (z.estado === 'caido' ? 1.6 : 0.5)); }
    if ((this.somEm -= dt) <= 0) { this.somEm = 3; const r = this.em(j.x, j.z); if (r.forca > 0.2 && j.k === 0) barulho(s, 'agua', { x: j.x + r.dx * 3, z: j.z + r.dz * 3, k: 0 }, null, { alcance: 6 + r.forca * 12 }); }
  }
  minuto(m) {
    const s = this.sim, j = s.jogador, e = this.cheia(j.x, j.z); if (e < 0.25) return; const aqui = j.k === 0 ? this.em(j.x, j.z).forca : 0; if (aqui > 0.3 && m - this.avisou > 240) { this.avisou = m; frase(s, this.#forma(Math.floor(j.x), Math.floor(j.z)).beco ? 'infra.enxurrada.beco' : 'infra.enxurrada.rua', null, 'medo'); s.mente.abalar({ panico: 0.06, motivo: 'infra.causa.enxurrada' }); } if (e < 0.4) return;
    const sorte = s.sementes.para('enxurrada'), mu = s.mundo; let n = 0; for (const o of mu.objetosPerto(j.x, j.z, this.b.leva_raio_m, 0)) { if (n >= this.b.leva_por_min) break; if (!this.leva.has(o.tipo) || o.fixo) continue; const r = this.em(o.x, o.z); if (r.forca < 0.35 || !sorte.chance(r.forca * 0.6)) continue; const p = this.#rio(o, r.forca > 0.7 ? 3 : 2); if (!p) continue; n++; this.arrastar(o, p); }
  }
  /** Desce célula a célula até achar parede ou fim da rampa. */
  #rio(o, passos) { const m = this.sim.mundo; let x = o.x, z = o.z, foi = false; for (let i = 0; i < passos; i++) { const r = this.em(x, z); if (r.forca < 0.15) break; const l = Math.abs(r.dx) > Math.abs(r.dz) ? (r.dx > 0 ? 1 : 3) : r.dz > 0 ? 2 : 0; if (m.passo(x, z, 0, l) !== 0) break; const xn = x + DX[l], zn = z + DZ[l]; if (!m.pronto(xn, zn) || m.comodo(xn, zn, 0) || m.objetosEm(xn, zn, 0).some((q) => q.tipo === o.tipo && q.lado === undefined)) break; x = xn; z = zn; foi = true; } return foi ? { x, z } : null; }
  arrastar(o, p) { const resto = { ...o }, m = this.sim.mundo; delete resto.id; m.tirar(o); return m.por({ ...resto, x: p.x, z: p.z, molhado: 1 }); }
  salvar() { return { avisou: this.avisou, somEm: this.somEm }; }
  carregar(d) { this.avisou = numero(d?.avisou, -1e9); this.somEm = numero(d?.somEm, 0, 0, 10); this.leito.clear(); }
}
