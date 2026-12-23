// Queimada: a frente de fogo que anda de longe no cerrado seco e chega sem pedir licença. Longe é conta; perto vira célula em chamas.
import { frase, numero, estacao } from './infra_base.js';
import { limitar } from '../core/contas.js';
import { NADA } from '../world/mundo.js';
import { PISO } from '../world/tabelas.js';

export class Queimadas {
  constructor(fogo) { this.fogo = fogo; this.sim = fogo.sim; this.b = fogo.b.queimada; this.lista = []; this.n = 0; this.ditas = {}; this.pisos = new Set(this.b.pisos.map((p) => PISO[p])); }
  dia() {
    const s = this.sim, j = s.jogador, sorte = this.fogo.sorte; if (this.fogo.opcao <= 0 || this.lista.length >= this.b.max || estacao(s) !== 'seca') return; const f = s.clima.agora(j.x, j.z); if (f.umidade > this.b.umidade_max || f.chuva > 0.02 || s.clima.macro(j.x, j.z) !== 'planalto' || !sorte.chance(this.b.chance_dia * Math.min(1.5, this.fogo.opcao))) return; this.criar(j.x, j.z, sorte.entre(...this.b.dist_m), sorte);
  }
  /** Nasce contra o vento, de frente para quem está lendo o céu. */
  criar(x, z, dist, sorte = this.fogo.sorte) { const v = this.sim.clima.agora(x, z).vento, ang = Math.atan2(v.x || 0.01, v.z || 0.01) + sorte.entre(-0.5, 0.5); const q = { id: ++this.n, x: x - Math.sin(ang) * dist, z: z - Math.cos(ang) * dist, ang, larg: sorte.entre(30, 90), ate: this.sim.tempo.minutos + sorte.entre(...this.b.dura_h) * 60, vista: false }; this.lista.push(q); return q; }
  minuto(m) {
    if (!this.lista.length) return; const s = this.sim, j = s.jogador, sorte = this.fogo.sorte; for (const q of [...this.lista]) {
      const f = s.clima.agora(limitar(q.x, 0, 6143), limitar(q.z, 0, 4095)), v = f.vento; if (m >= q.ate || f.chuva > 0.25) { this.lista.splice(this.lista.indexOf(q), 1); if (q.vista) frase(s, f.chuva > 0.25 ? 'infra.queimada.chuva' : 'infra.queimada.acabou'); continue; }
      const alvo = Math.atan2(v.x || 0.01, v.z || 0.01), d = Math.atan2(Math.sin(alvo - q.ang), Math.cos(alvo - q.ang)); q.ang += d * 0.01; const noite = f.solAltura < 0 ? 0.45 : 1, passo = (this.b.avanca_m_h / 60) * (0.35 + v.forca * 1.6) * noite; q.x += Math.sin(q.ang) * passo; q.z += Math.cos(q.ang) * passo; const dist = Math.hypot(q.x - j.x, q.z - j.z); if (dist > 2600) { this.lista.splice(this.lista.indexOf(q), 1); continue; }
      if (!q.vista && dist < 900 && j.vivo && !j.dormindo) { q.vista = true; frase(s, 'infra.queimada.longe', null, 'medo'); } if (dist < 220 && m - (this.ditas[q.id] ?? -1e9) > 45 && !j.dormindo) { this.ditas[q.id] = m; frase(s, 'infra.queimada.perto', null, 'medo'); } if (dist < q.larg + this.b.perto_m + 60) this.#frente(q, sorte);
    }
  }
  /** A linha de fogo acende o capim que encontra no mundo carregado. */
  #frente(q, sorte) { const m = this.sim.mundo, cx = Math.cos(q.ang), sz = -Math.sin(q.ang), n = Math.ceil(this.b.acende_por_min * Math.min(1.5, this.fogo.opcao)); for (let i = 0; i < n; i++) { const a = sorte.entre(-q.larg, q.larg), b = sorte.entre(-this.b.faixa_m, this.b.faixa_m), x = Math.floor(q.x + cx * a + Math.sin(q.ang) * b), z = Math.floor(q.z + sz * a + Math.cos(q.ang) * b); if (!m.pronto(x, z)) continue; const k = m.camadaAbaixo(x, z, 1e4); if (k === NADA || m.comodo(x, z, k)) continue; if (this.pisos.has(m.piso(x, z, k)) || this.fogo.combustivel(x, z, k).pega > 0.4) this.fogo.acender(x, z, k, 0.4, 'queimada'); } }
  /** Quanto a fumaça delas tapa o céu ali. */
  fumaca(x, z) { let v = 0; for (const q of this.lista) { const d = Math.hypot(q.x - x, q.z - z); v += this.b.fumaca * Math.max(0, 1 - d / 1800); } return Math.min(1, v); }
  salvar() { return { lista: this.lista, n: this.n, ditas: this.ditas }; }
  carregar(d) { this.n = numero(d?.n, 0, 0); this.ditas = {}; for (const [id, m] of Object.entries(d?.ditas || {})) if (Number.isFinite(m)) this.ditas[id] = m; this.lista = (Array.isArray(d?.lista) ? d.lista : []).filter((q) => q && ['x', 'z', 'ang', 'larg', 'ate'].every((n) => Number.isFinite(q[n]))).map((q) => ({ id: numero(q.id, 0), x: q.x, z: q.z, ang: q.ang, larg: q.larg, ate: q.ate, vista: !!q.vista })); }
}
