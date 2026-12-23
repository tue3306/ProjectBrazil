// Rato e barata: vivem de sujeira e lixo, roem o que está à mão, correm quando a luz acende.
import { fixo, frase, barulho } from './infra_base.js';
import { limitar } from '../core/contas.js';
const DURO = new Set(['metal', 'vidro', 'louca', 'ceramica']), SEGURO = new Set(['geladeira', 'freezer', 'geladeira_bebida', 'armario_aco', 'cofre']);
const noite = (h) => h >= 21 || h < 5;

export class Pragas {
  constructor(amb) { this.amb = amb; this.sim = amb.sim; this.r = amb.b.ratos; this.b = amb.b.baratas; this.disse = {}; this.roido = 0; this.gatos = []; this.contei = -1; }
  get sorte() { return this.sim.sementes.para('pragas'); }
  /** Uma vez por conta do cômodo: a população vai para o tamanho que a sujeira aguenta. */
  avancar(s, c, q, dias, umid) {
    const come = Math.min(1, s.sujeira * 0.8 + q.lixo * 0.15 + q.podre * 0.1 + q.cadaver * 0.25 + (q.comida.length ? 0.15 : 0)); const gato = this.#gato(c) ? this.r.gato_dia : 0; const cresce = (v, teto, sobe, desce) => (v < teto && v > 0 ? Math.min(teto, v + sobe * dias * (0.4 + v)) : v > teto ? Math.max(teto, v - desce * dias) : v);
    const dia = Math.floor(s.t / 1440), chega = (p) => (dias <= 1 ? p : 1 - (1 - p) ** dias); /* um sorteio por dia, não por minuto */ if (!s.ratos && come > this.r.chega_acima && fixo(this.sim, 'chega_rato', c.id, dia) < chega(come * this.r.chega_dia)) s.ratos = 0.12; if (!s.baratas && come > this.b.chega_acima && fixo(this.sim, 'chega_barata', c.id, dia) < chega(come * this.b.chega_dia)) s.baratas = 0.15;
    s.ratos = limitar(cresce(s.ratos, come > 0.35 ? come : 0, this.r.sobe_dia, this.r.desce_dia) - gato * dias, 0, 1); s.baratas = limitar(cresce(s.baratas, come > 0.2 ? Math.min(1, come + umid * 0.3 - 0.1) : 0, this.b.sobe_dia, this.b.desce_dia), 0, 1);
  }
  #gato(c) { const m = Math.floor(this.sim.tempo.minutos); if (m !== this.contei) { this.contei = m; this.gatos.length = 0; for (const a of this.sim.animais.lista) if (a.tipo === 'gato' || a.especie === 'gato') this.gatos.push(a); } for (const a of this.gatos) if (a.vivo !== false && a.k === c.k && a.x > c.x0 - 8 && a.x < c.x1 + 8 && a.z > c.z0 - 8 && a.z < c.z1 + 8) return true; return false; }
  /** Luz acesa de repente em cozinha suja. */
  acendeu(c) {
    const s = this.amb.comodo(c), m = this.sim.tempo.minutos; if (s.baratas < this.b.ve_em || !noite(this.sim.tempo.hora) || m - (this.disse[c.id] ?? -1e9) < 240) return; this.disse[c.id] = m; this.sim.eventos.emitir('pragas:fugiram', { tipo: 'barata', comodo: c, x: (c.x0 + c.x1) / 2, z: (c.z0 + c.z1) / 2, k: c.k, qtd: Math.round(4 + s.baratas * 22) }); frase(this.sim, 'infra.barata.luz', null, 'medo'); this.sim.mente.abalar({ estresse: 0.02 * s.baratas });
  }
  minuto(m) { if (m % 7 || !noite(this.sim.tempo.hora)) return; const j = this.sim.jogador; for (const c of this.amb.perto) { const s = this.amb.comodo(c); if (s.ratos < this.r.ve_em || c.k !== j.k) continue; if (this.sorte.chance(((this.r.som_h * 7) / 60) * s.ratos)) { const p = { x: this.sorte.entre(c.x0 + 0.5, c.x1 - 0.5), z: this.sorte.entre(c.z0 + 0.5, c.z1 - 0.5), k: c.k }; barulho(this.sim, 'agachado', p, null, { alcance: 5 }); if (c === this.amb.onde && m - (this.disse.rato ?? -1e9) > 360) { this.disse.rato = m; frase(this.sim, 'infra.rato.ouve', null, 'medo'); } } } }
  hora() {
    const h = Math.floor(this.sim.tempo.hora); for (const id in this.disse) if (this.sim.tempo.minutos - this.disse[id] > 1440) delete this.disse[id];
    if (noite(h)) for (const c of this.amb.perto) { const s = this.amb.comodo(c); if (s.ratos <= 0.05) continue; const q = this.amb.conta(c); for (const o of q.ratoeira) if (!o.pegou && this.sorte.chance(s.ratos * 0.35)) { this.sim.mundo.mudar(o, { pegou: true }); s.ratos = Math.max(0, s.ratos - 0.22); barulho(this.sim, 'golpe', o, o, { alcance: 6 }); break; } if (s.ratos >= this.r.ve_em && q.comida.length && this.sorte.chance((this.r.roe_noite / 8) * (0.5 + s.ratos))) this.#roer(this.sorte.um(q.comida)); }
    if (h === 6 && this.roido > 0) { if (this.amb.onde) frase(this.sim, 'infra.rato.roeu', null, 'medo'); this.roido = 0; }
  }
  /** Lata e vidro o rato não abre; o resto ele fura, come um pouco e deixa a marca. */
  #roer(o) { if (SEGURO.has(o.tipo) || !this.sim.mundo.objetos.has(o.id)) return; const d = this.sim.dados.itens, alvo = o.itens.find((i) => d[i.tipo]?.etiquetas.includes('comida') && !DURO.has(d[i.tipo].material) && !d[i.tipo].etiquetas.includes('precisa_abrir')); if (!alvo) return; let itens = o.itens; if ((alvo.qtd || 1) > 1) alvo.qtd -= 1; else if ((alvo.cond ?? 1) > 0.35) alvo.cond = Math.max(0, (alvo.cond ?? 1) - 0.4); else itens = o.itens.filter((i) => i !== alvo); alvo.roido = true; this.roido++; this.sim.mundo.mudar(o, { itens }); }
  salvar() { return { disse: this.disse, roido: this.roido }; }
  carregar(d) { this.disse = {}; for (const [id, m] of Object.entries(d?.disse || {})) if (Number.isFinite(m)) this.disse[id] = m; this.roido = Number(d?.roido) || 0; }
}
