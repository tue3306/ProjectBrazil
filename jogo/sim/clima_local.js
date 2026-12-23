// Umidade e temperatura em cada célula. Perguntado por centenas de corpos: guarda a resposta por 1,5 s numa tabela fixa, sem alocar.
import { limitar, degrauSuave } from '../core/contas.js';
import { PISO } from '../world/tabelas.js';
import { t } from '../core/texto.js';
const N = 1 << 14, MASC = N - 1;
const AGUA = new Float32Array(256); AGUA[PISO.agua_rasa] = AGUA[PISO.agua_funda] = 1; AGUA[PISO.lama_mangue] = 0.85; AGUA[PISO.areia_molhada] = 0.5; AGUA[PISO.lama] = 0.3;
const MATO = new Float32Array(256); MATO[PISO.mato_alto] = 1; MATO[PISO.lama_mangue] = 1; MATO[PISO.grama] = 0.4; MATO[PISO.terra_arada] = 0.3;
const MOLHADOS = { banheiro: 1, area_servico: 1, bueiro: 2, tunel: 1.6, casa_maquinas: 1, cozinha: 0.5, frigorifico: 1, necroterio: 0.6 };
const VOLTA = [[1, 0], [0.7, 0.7], [0, 1], [-0.7, 0.7], [-1, 0], [-0.7, -0.7], [0, -1], [0.7, -0.7]];
const molha = (m, x, z, k) => AGUA[m.piso(x, z, k)] || 0, verde = (m, x, z) => MATO[m.piso(x, z, 0)] || 0;                   // fora do mapa não há piso
const SEM = Object.freeze({ umidade: 0, calor: 0, ventilado: 0.3, goteira: 0 });
const PARTES = ['chuva', 'fechado', 'aberto', 'subsolo', 'comodo', 'poca', 'vazamento', 'seca', 'agua', 'baixada', 'mato', 'coberto', 'costa', 'nevoa'];

export class Local {
  constructor(sim, clima) {
    this.sim = sim; this.clima = clima; this.b = clima.b.local; this.deManha = new WeakMap(); this.ger = 1; this.gerLugar = 1; this.balde = -1; this.baldeLugar = -1; this.focos = []; this.calculos = 0;
    this.uCh = new Float64Array(N).fill(-1); this.uGer = new Int32Array(N); this.uVal = new Float32Array(N); this.tCh = new Float64Array(N).fill(-1); this.tGer = new Int32Array(N); this.tVal = new Float32Array(N);
    this.lCh = new Float64Array(N).fill(-1); this.lGer = new Int32Array(N); this.lAgua = new Float32Array(N); this.lBaixa = new Float32Array(N); this.lMato = new Float32Array(N); this.lNevoa = new Float32Array(N); this.p = {}; for (const n of PARTES) this.p[n] = 0;
  }
  /** Algo mudou no mundo (porta, obra, setor novo): refaz tudo na próxima pergunta. */
  esquecer(lugar) { this.ger++; if (lugar) this.gerLugar++; }
  #relogio() { const s = this.sim.segundos, b = Math.floor(s / this.b.guarda_s); if (b !== this.balde) { this.balde = b; this.ger++; this.focos = this.sim.fogo.focos || []; const l = Math.floor(s / this.b.guarda_lugar_s); if (l !== this.baldeLugar) { this.baldeLugar = l; this.gerLugar++; } } }
  umidade(x, z, k) {
    x = Math.floor(x); z = Math.floor(z); this.#relogio(); const ch = (x + z * 8192) * 16 + k + 2, i = (Math.imul(x, 73856093) ^ Math.imul(z, 19349663) ^ Math.imul(k + 2, 83492791)) & MASC; if (this.uCh[i] === ch && this.uGer[i] === this.ger) return this.uVal[i];
    const v = this.#umidade(x, z, k); this.uCh[i] = ch; this.uGer[i] = this.ger; this.uVal[i] = v; return this.uVal[i];
  }
  temperatura(x, z, k) {
    x = Math.floor(x); z = Math.floor(z); this.#relogio(); const ch = (x + z * 8192) * 16 + k + 2, i = (Math.imul(x, 73856093) ^ Math.imul(z, 19349663) ^ Math.imul(k + 2, 83492791)) & MASC; if (this.tCh[i] === ch && this.tGer[i] === this.ger) return this.tVal[i];
    const v = this.#temperatura(x, z, k); this.tCh[i] = ch; this.tGer[i] = this.ger; this.tVal[i] = v; return this.tVal[i];
  }
  /** O que não muda com a hora: água por perto, baixada que junta sereno e mato. Devolve a posição na tabela. */
  #lugar(x, z, k, c) {
    const i = (Math.imul(x, 73856093) ^ Math.imul(z, 19349663) ^ Math.imul(k + 2, 83492791)) & MASC, ch = (x + z * 8192) * 16 + k + 2; if (this.lCh[i] === ch && this.lGer[i] === this.gerLugar) return i;
    const m = this.sim.mundo, b = this.b; let agua = molha(m, x, z, k), mato = 0, baixa = 0;
    if (c) { if (agua < 1) for (let n = 0; n < 8 && agua < 1; n++) for (let d = 1.5; d < 5; d += 1.5) { const a = x + 0.5 + VOLTA[n][0] * d, e = z + 0.5 + VOLTA[n][1] * d; if (m.comodo(a, e, k) !== c) break; agua = Math.max(agua, molha(m, a, e, k) * (1 - d / 9)); } }
    else {
      const q = k > 0 ? 0 : k, alto = k > 0 ? 0.6 : 1; agua *= alto; for (let n = 0; n < 8 && agua < 0.95; n++) for (let d = 2; d <= b.agua_m; d += 2.3) agua = Math.max(agua, molha(m, x + 0.5 + VOLTA[n][0] * d, z + 0.5 + VOLTA[n][1] * d, q) * (1 - (d - 1) / b.agua_m) * alto);
      if (k === 0) { const h = m.altura(x, z, 0); let s = 0, v = 0; mato = verde(m, x, z) * 0.5; for (let n = 0; n < 8; n += 2) { const a = m.altura(x + VOLTA[n][0] * b.baixada_raio_m, z + VOLTA[n][1] * b.baixada_raio_m, 0); if (a > -1e4) { s += a; v++; } mato += verde(m, x + VOLTA[n][0] * 4, z + VOLTA[n][1] * 4) * 0.125; } if (v > 1) baixa = degrauSuave(b.baixada_m * 0.3, b.baixada_m * 2.5, s / v - h); }
    }
    this.lCh[i] = ch; this.lGer[i] = this.gerLugar; this.lAgua[i] = agua; this.lBaixa[i] = baixa; this.lMato[i] = mato; this.lNevoa[i] = c || k < 0 ? 0 : this.nevoa(x, z); return i;
  }
  /** Bolsão de neblina marcado no mapa (serra, várzea, ilha): 0..1, sem contar a hora. */
  nevoa(x, z) { const s = this.sim.mundo.setor(x, z); let v = 0; if (s?.pontos) for (const p of s.pontos) if (p.tipo === 'nevoa' && !p.manha) v = Math.max(v, (Number(p.forca) || 0.5) * degrauSuave(this.b.nevoa_raio_m, this.b.nevoa_raio_m * 0.45, Math.hypot(p.x - x, p.z - z))); return limitar(v, 0, 1); }
  /** Neblina da serra, que tem hora: enche a rua de madrugada, acorda todos e some ao meio-dia. Marcada com { manha: true }. */
  serracao(x, z) { const s = this.sim.mundo.setor(x, z); if (!s?.pontos) return 0; let l = this.deManha.get(s); if (!l) this.deManha.set(s, (l = s.pontos.filter((p) => p.tipo === 'nevoa' && p.manha))); if (!l.length) return 0; const h = this.sim.tempo.hora, T = this.b.nevoa_horas; let i = 1; while (i < T.length - 1 && T[i][0] < h) i++; const f = T[i - 1][1] + (T[i][1] - T[i - 1][1]) * limitar((h - T[i - 1][0]) / (T[i][0] - T[i - 1][0]), 0, 1); if (f <= 0) return 0; let v = 0; for (const p of l) v = Math.max(v, (Number(p.forca) || 0.5) * degrauSuave(this.b.nevoa_raio_m * 1.5, this.b.nevoa_raio_m * 0.8, Math.hypot(p.x - x, p.z - z))); return limitar(v * f, 0, 1); }
  #umidade(x, z, k) {
    this.calculos++; const f = this.clima.agora(x, z), m = this.sim.mundo, b = this.b, p = this.p; for (let i = 0; i < PARTES.length; i++) p[PARTES[i]] = 0; const costa = degrauSuave(b.costa_x, 6144, x) * b.costa; if (!m.pronto(x, z)) return limitar(f.umidade + costa, 0, 0.99);
    const c = m.comodo(x, z, k), l = this.#lugar(x, z, k, c); let u;
    if (!c && k >= 0) {
      const noite = degrauSuave(0.25, -0.1, f.solAltura); p.agua = this.lAgua[l] * b.agua_fora; p.baixada = this.lBaixa[l] * b.baixada * (0.25 + 0.75 * noite); p.mato = this.lMato[l] * b.mato; p.costa = costa; p.nevoa = Math.max(this.lNevoa[l] * b.nevoa * (0.35 + 0.65 * noite), this.serracao(x, z) * b.nevoa_manha); p.chuva = Math.max(0, f.umidade - f.seca); if (k > 0 || m.coberto(x, z, k)) p.coberto = m.coberto(x, z, k) ? b.coberto * (1 + 2 * f.chuva) : 0;
      u = f.umidade + p.agua + p.baixada + p.mato + p.costa + p.nevoa + p.coberto;
    } else {
      const a = (c && this.sim.ambiente.comodo(c)) || SEM, v = limitar(a.ventilado ?? 0.3, 0, 1), ab = this.clima.b.clima.dentro.abertura_min, abre = ab + (1 - ab) * v; u = f.dentro + (f.umidade - f.dentro) * abre; p[f.umidade > f.dentro ? 'aberto' : 'fechado'] = (f.umidade - f.dentro) * abre; p.chuva = Math.max(0, f.umidade - f.seca) * abre;
      p.comodo = (MOLHADOS[c?.tipo] || 0) * b.comodo_molhado; p.poca = this.lAgua[l] > 0 ? b.poca_dentro * this.lAgua[l] : 0; u += p.comodo + p.poca + costa * abre;
      if (k < 0) { const antes = u, galeria = !c || c.tipo === 'tunel' || c.tipo === 'bueiro'; u = Math.max(u + b.subsolo * (1 - 0.5 * v), (galeria ? b.galeria_piso : b.subsolo_piso) - b.subsolo_seca_vento * v) + (k < -1 ? 0.04 : 0); p.subsolo = u - antes; }
      const e = a.umidade || 0; p[e < 0 ? 'seca' : 'vazamento'] = e; u += e;
    }
    const crise = this.sim.crises?.umidade(x, z) || 0; if (crise) { p[crise < 0 ? 'seca' : 'vazamento'] = (p[crise < 0 ? 'seca' : 'vazamento'] || 0) + crise; u += crise; }
    const jato = this.sim.improviso?.umidade(x, z) || 0; if (jato) { p.poca += jato; u += jato; }
    const fogo = this.sim.lume?.umidade(x, z, k, u) || 0; if (fogo) { p.seca += fogo; u += fogo; } /* a fogueira seca o ar em volta */
    return limitar(u, 0.03, 0.99);
  }
  #temperatura(x, z, k) {
    const f = this.clima.agora(x, z), m = this.sim.mundo, b = this.b; if (!m.pronto(x, z)) return f.temp; const c = m.comodo(x, z, k); let g;
    if (!c && k >= 0) { const l = this.#lugar(x, z, k, null); g = f.temp + this.lAgua[l] * b.temp_agua * f.sol + this.lMato[l] * b.temp_mato * f.sol; if (f.sol > 0.02 && !m.coberto(x, z, k)) g += f.sol * b.temp_sol; }
    else {
      const a = (c && this.sim.ambiente.comodo(c)) || SEM, v = limitar(a.ventilado ?? 0.3, 0, 1), segue = k < 0 ? (1 - b.subsolo_temp) * (0.6 + v) : b.temp_ritmo + (0.95 - b.temp_ritmo) * v; g = f.media + (f.temp - f.media) * segue + (a.calor || 0);
      const p = k >= 0 && c ? m.predio(x, z, k) : null; if (p && k >= (p.pisos || 1) - 1) { const noite = f.solAltura < 0 ? 1 : 0, fresco = 1 - 0.6 * v; g += (p.cobertura === 'zinco' ? f.sol * b.temp_zinco_dia + noite * b.temp_zinco_noite : p.cobertura === 'telha' ? f.sol * b.temp_telha_dia : f.sol * b.temp_laje_dia + noite * b.temp_laje_noite) * fresco; }
    }
    const fogos = this.focos; if (fogos.length) { let calor = 0; for (let i = 0; i < fogos.length && i < 400; i++) { const q = fogos[i]; if (q.k !== k) continue; const d = Math.hypot(q.x + 0.5 - x - 0.5, q.z + 0.5 - z - 0.5); if (d >= b.fogo_m || m.comodo(q.x, q.z, q.k) !== c) continue; calor = Math.max(calor, (q.forca ?? 0.5) * b.fogo_c * (1 - d / b.fogo_m) * (c ? b.fogo_dentro : 1)); } g += calor; }
    return g;
  }
  /** Por que o ar daquele ponto está assim: [{ causa, valor, texto }], do mais forte para o mais fraco. */
  porque(x, z, k) {
    x = Math.floor(x); z = Math.floor(z); const total = this.#umidade(x, z, k), f = this.clima.agora(x, z), l = [], p = this.p; const base = f.umidade >= 0.62 ? 'ar_umido' : f.umidade <= 0.38 ? 'ar_seco' : 'ar_medio'; l.push({ causa: base, valor: f.umidade });
    for (const n of PARTES) { const v = p[n]; if (Math.abs(v) >= 0.025) l.push({ causa: n, valor: v }); } l.sort((a, b) => (a.causa === base ? -1 : b.causa === base ? 1 : Math.abs(b.valor) - Math.abs(a.valor)));
    for (const i of l) i.texto = t(`clima.porque.${i.causa}`); return Object.assign(l, { total });
  }
}
