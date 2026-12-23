// O que se respira em cada cômodo: fumaça, monóxido e gás de cozinha. Passa por vão, fresta e escada; o gás desce, a fumaça sobe.
const TIPOS = ['fumaca', 'co', 'gas'], NADA_NO_AR = Object.freeze({ fumaca: 0, co: 0, gas: 0 });

export class Ar {
  constructor(amb) { this.sim = amb.sim; this.planta = amb.planta; const b = amb.sim.dados['balance/infra']; this.f = b.fumaca; this.g = b.gas; this.salas = new Map(); this.falta = 0; }
  ligar() { this.sim.eventos.em('setor:saiu', ({ setor }) => { for (const c of setor.comodos) if (c) this.salas.delete(c.id); }); }
  /** { fumaca 0..1, co 0..1, gas (kg no ar) } do cômodo. Só leitura. */
  de(c) { return (c && this.salas.get(c.id)) || NADA_NO_AR; }
  /** Registro do ar daquele cômodo, criado se faltar. */
  sala(c) { let s = this.salas.get(c.id); if (!s) this.salas.set(c.id, (s = { c, fumaca: 0, co: 0, gas: 0 })); s.c = c; return s; }
  /** fumaca e co: quanto encheria um cômodo de tamanho comum (balance.fumaca.sala_m3). gas em kg. */
  soltar(c, fumaca = 0, co = 0, gas = 0) { if (!c) return; const s = this.sala(c), q = this.f.sala_m3 / this.planta.de(c).volume; s.fumaca = Math.min(1, s.fumaca + fumaca * q); s.co = Math.min(1, s.co + co * q); s.gas += gas; }
  /** Quanto falta para o ar do cômodo pegar fogo: 1 = explode com faísca. */
  gas(c) { const s = c && this.salas.get(c.id); return s && s.gas > 0 ? s.gas / (this.planta.de(c).volume * this.g.kg_m3) : 0; }
  limparGas(c) { const s = this.salas.get(c.id); if (s) s.gas = 0; }
  passo(dt) { if (!this.salas.size) { this.falta = 0; return; } if ((this.falta += dt) < this.f.passo_s) return; const min = this.falta / this.sim.tempo.segundosPorMinuto; this.falta = 0; this.tique(min); }
  tique(min) {
    const { f, planta } = this, some = Math.exp(-(f.assenta_min + f.fresta_min) * min), coSai = Math.exp(-f.co_sai_min * min), gasSai = Math.exp(-this.g.sai_min * min);
    for (const s of [...this.salas.values()]) {
      const p = planta.de(s.c), V = p.volume, vento = this.sim.clima.agora(s.c.x0, s.c.z0).vento.forca, abre = p.lados > 1 ? f.cruzada : 1;
      for (const v of p.vaos) {
        const a = planta.ar(v); if (a < 0.003) continue;
        if (v.fora) { const sai = Math.exp((-f.vao_m3_min * a * (1 + vento * f.vento) * abre * min) / V); s.fumaca *= sai; s.co *= sai; s.gas *= sai; }
        else if (v.viz && !(this.salas.has(v.viz.id) && s.c.id > v.viz.id)) this.#trocar(s, v.viz, f.porta_m3_min * a * min, 1, 1);
      }
      for (const e of p.escadas) if (e.comodo && !(this.salas.has(e.comodo.id) && s.c.id > e.comodo.id)) this.#trocar(s, e.comodo, f.escada_m3_min * min, e.sobe ? f.sobe_mult : 1 / f.sobe_mult, e.sobe ? 1 / f.sobe_mult : f.sobe_mult);
      s.fumaca *= some; s.co *= coSai; s.gas *= gasSai; if (s.fumaca < 0.004 && s.co < 0.004 && s.gas < 0.004) this.salas.delete(s.c.id);
    }
  }
  /** Dois cômodos ligados por um vão misturam o ar. leve/pesado: quanto cada tipo gosta daquele caminho (escada). */
  #trocar(s, viz, vazao, leve, pesado) {
    const o = this.salas.get(viz.id), Va = this.planta.de(s.c).volume, Vb = this.planta.de(viz).volume, inv = 1 / Va + 1 / Vb; let r = o;
    for (const q of TIPOS) { const kg = q === 'gas', a = kg ? s.gas / Va : s[q], b = o ? (kg ? o.gas / Vb : o[q]) : 0; if (Math.abs(a - b) < 1e-5) continue; const d = ((a - b) * (1 - Math.exp(-vazao * (kg ? pesado : leve) * inv))) / inv; if (!r) { if (Math.abs(d) < 0.003) continue; r = this.sala(viz); } if (kg) { s.gas -= d; r.gas += d; } else { s[q] -= d / Va; r[q] += d / Vb; } }
  }
  salvar() { const l = []; for (const s of this.salas.values()) l.push([s.c.id, s.fumaca, s.co, s.gas]); return l; }
  carregar(l) { this.salas.clear(); this.falta = 0; if (!Array.isArray(l) || !l.length) return; const m = new Map(); for (const s of this.sim.mundo.setores.values()) for (const c of s.comodos) if (c) m.set(c.id, c); for (const q of l) { const c = Array.isArray(q) && m.get(q[0]); if (c && [q[1], q[2], q[3]].every((n) => Number.isFinite(n) && n >= 0)) this.salas.set(c.id, { c, fumaca: Math.min(1, q[1]), co: Math.min(1, q[2]), gas: q[3] }); } }
}
