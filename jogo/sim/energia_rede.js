// O calendário da rede elétrica de cada região: normal, piscadas, meia fase, bairro a bairro e escuro. Tudo sai de contas com a semente,
// então dá para saber se havia luz numa casa longe sem simular a casa.
import { Sorteio, mistura } from '../core/sementes.js';
import { faixa } from './infra_base.js';
import { naCurva } from './colapso.js';
const DIA = 1440;
export class Rede {
  constructor(sim) { this.sim = sim; this.b = sim.dados['balance/infra'].energia; this.calendarios = {}; this.cortes = {}; this.guarda = new Map(); this.guardaM = -1; }
  /** Datas em minutos: { pisca, meia, bairros, fim, voltas: [{ de, ate }] }. A opção multiplica o prazo: 0 = já caiu, 100 = praticamente nunca. */
  calendario(macro) {
    let c = this.calendarios[macro]; if (c) return c; const n = Number(this.sim.opcoes.queda_energia ?? 1), q = Number.isFinite(n) && n >= 0 ? n : 1, b = this.b.queda;
    const s = new Sorteio(mistura(this.sim.semente, 'rede', macro)); const f = DIA * q; const pisca = s.entre(...(b[macro] || b.serra)) * f, meia = pisca + s.entre(...b.piscadas_d) * f, bairros = meia + s.entre(...b.meia_fase_d) * f, fim = bairros + s.entre(...b.bairros_d) * f;
    // Semanas depois de tudo apagado, alguém ou alguma coisa religa uma subestação. Sempre de noite, sempre por pouco tempo.
    const voltas = []; let t = fim; for (let i = 0; i < b.voltas; i++) { t += s.entre(...b.volta_d) * DIA * (1 + i * 0.35); const de = Math.floor(t / DIA) * DIA + ((s.inteiro(20, 28) % 24) * 60 + s.inteiro(0, 59)); voltas.push({ de, ate: de + s.inteiro(...b.volta_min) }); }
    return (c = this.calendarios[macro] = { pisca, meia, bairros, fim, voltas });
  }
  bairro(x, z) { const n = this.b.queda.bairro_m; return Math.floor(x / n) * 1000 + Math.floor(z / n); }
  /** Quando este bairro apaga de vez. */
  fimDoBairro(x, z) { const c = this.calendario(this.sim.clima.macro(x, z)); return c.bairros + (mistura(this.sim.semente, 'apaga', this.bairro(x, z)) / 4294967296) * (c.fim - c.bairros); }
  /** Rede naquele ponto e minuto: { v (fração da tensão certa, 0 = sem luz), fase: 'normal'|'piscando'|'meia_fase'|'bairros'|'apagada'|'voltou', pisca } */
  em(x, z, m = this.sim.tempo.minutos) {
    m = Math.floor(m); if (m !== this.guardaM && this.guarda.size > 400) this.guarda.clear(); this.guardaM = m; const n = this.bairro(x, z), macro = this.sim.clima.macro(x, z); const id = n * 3 + (macro === 'planalto' ? 0 : macro === 'serra' ? 1 : 2);
    const g = this.guarda.get(id); if (g && g.m === m) return g; let r = this.#calcular(macro, n, m); if (r.v > 0 && this.caiu(x, z, n, m)) r = { v: 0, fase: 'apagada', pisca: false }; r.m = m; this.guarda.set(id, r); return r;
  }
  /** Região que desandou perde a rede antes do calendário, bairro por bairro. Mundo com a luz garantida por opção fica como estava. m no passado olha como a região estava naquele minuto. */
  caiu(x, z, n = this.bairro(x, z), m = this.sim.tempo.minutos) { const c = this.sim.colapso; if (!c?.pronto || (this.sim.opcoes.queda_energia ?? 1) >= 50) return false; if (this.sim.crises?.semLuz(x, z, m)) return true; return mistura(this.sim.semente, 'desandou', n) / 4294967296 < naCurva(c.B.efeitos.sem_luz, c.pressaoQuando(c.regiaoEm(x, z), m)); }
  #calcular(macro, n, m) {
    const c = this.calendario(macro), b = this.b, u = (nome, j) => mistura(this.sim.semente, nome, n, j) / 4294967296;
    if ((this.cortes[n] ?? -1) > m) return { v: 0, fase: 'apagada', pisca: false, corte: true };
    if (m < c.pisca) return { v: 1, fase: 'normal', pisca: false };
    if (m >= c.bairros && m >= c.bairros + (mistura(this.sim.semente, 'apaga', n) / 4294967296) * (c.fim - c.bairros)) { for (const v of c.voltas) if (m >= v.de && m < v.ate) return u('nao_volta', v.de) < 0.25 ? { v: 0, fase: 'apagada', pisca: false } : { v: 0.82, fase: 'voltou', pisca: true }; return { v: 0, fase: 'apagada', pisca: false }; }
    const p = b.piscada, j = Math.floor(m / p.janela_min), avanco = Math.min(1, (m - c.pisca) / Math.max(1, c.bairros - c.pisca)); const fase = m < c.meia ? 'piscando' : m < c.bairros ? 'meia_fase' : 'bairros';
    if (u('pisca', j) < p.chance_ini + (p.chance_fim - p.chance_ini) * avanco) { const ini = u('ini', j) * (p.janela_min - 1), dura = faixa(u('dura', j) ** 2, p.dura_min) * (0.5 + avanco); const d = (m % p.janela_min) - ini; if (d >= 0 && d < dura) return { v: 0, fase, pisca: false, queda: true }; }
    if (fase === 'piscando') return { v: 1, fase, pisca: u('treme', j) < 0.35 };
    const g = b.meia_fase, w = Math.floor(m / g.janela_min); if (fase === 'bairros' && u('apagao', w) < g.chance_apagao) return { v: 0, fase, pisca: false, queda: true };
    const meia = u('meia', w) < (fase === 'bairros' ? 0.75 : 0.55); return { v: meia ? faixa(u('tensao', w), g.tensao) : 0.92, fase, pisca: meia };
  }
  /** Parte do tempo com luz entre dois minutos, 0 a 1, contando o calendário, os cortes e a região que desandou. Para comida e máquinas de quem estava longe. */
  fracao(x, z, m0, m1) { if (m1 <= m0) return this.em(x, z, m1).v > 0.4 ? 1 : 0; const macro = this.sim.clima.macro(x, z), n = this.bairro(x, z), passos = Math.min(240, Math.max(1, Math.ceil((m1 - m0) / 10))); let s = 0; for (let i = 0; i < passos; i++) { const m = Math.floor(m0 + ((i + 0.5) / passos) * (m1 - m0)); if (this.#calcular(macro, n, m).v > 0.4 && !this.caiu(x, z, n, m)) s++; } return s / passos; }
  /** O transformador do poste estourou: o bairro fica sem luz por um tempo, ou para sempre se já não há quem conserte. */
  cortar(x, z, ateMinuto) { const n = this.bairro(x, z); this.cortes[n] = Math.max(this.cortes[n] ?? 0, ateMinuto); this.guarda.clear(); }
  salvar() { const m = this.sim.tempo.minutos; return Object.fromEntries(Object.entries(this.cortes).filter(([, a]) => a > m)); }
  carregar(d) { this.cortes = {}; for (const [k, v] of Object.entries(d || {})) if (Number.isFinite(v)) this.cortes[k] = v; this.guarda.clear(); }
}
