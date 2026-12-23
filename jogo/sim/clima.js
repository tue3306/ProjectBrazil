// Tempo por região com transição, sol, lua, raio, previsão imperfeita e a umidade local que acorda os serenados.
//   agora(x, z)                 → foto do tempo naquele ponto (objeto novo a cada mudança: pode guardar)
//   umidadeEm / temperaturaEm / atividadeEm (x, z, k) → o que vale naquela célula (clima_local.js)
//   chuvaEm / ventoEm (x, z, k) → o que de fato cai e sopra ali; previsao, sinais → clima_sinais.js
//   forcar(e, horas, macro?), fixarUmidade(v | null) → painel de depuração
import { Sistema } from './sistema.js';
import { limitar, misturar, degrauSuave, seguir, TAU } from '../core/contas.js';
import { mistura } from '../core/sementes.js'; import { LARGURA, ALTURA_MAPA, BLOCO, divisaSerra, divisaLitoral } from '../world/tabelas.js'; import { garoaEm } from '../world/geracao/garoa_traco.js'; import { versaoDe } from '../world/mapas.js';
import { Ceu, mesDoDia } from './clima_ceu.js';
import { Local } from './clima_local.js';
import { Sinais } from './clima_sinais.js';
import { Estragos } from './clima_estragos.js';
import { Barro } from './clima_chao.js';
export const MACROS = ['planalto', 'serra', 'litoral'];
const COLUNAS = LARGURA / BLOCO, FILEIRAS = ALTURA_MAPA / BLOCO;
/** O coração do jogo: quanto um serenado consegue se mexer com esta umidade. 0 a 1. */
export const atividade = (umidade) => degrauSuave(0.25, 0.85, umidade);
const FASES = ['nova', 'crescente_fina', 'quarto_crescente', 'crescente_gorda', 'cheia', 'minguante_gorda', 'quarto_minguante', 'minguante_fina'];
const RAD = Math.PI / 180, DIA = 1440;
/** Ruído de uma linha só, 0 a 1, para rajada e pancada. */
const h1 = (s, i) => { let h = Math.imul(i ^ s, 374761393) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const onda = (s, v) => { const i = Math.floor(v), f = v - i, u = f * f * (3 - 2 * f), a = h1(s, i); return a + (h1(s, i + 1) - a) * u; };
const VAR = { nuvens: 0.1, chuva: 0, neblina: 0, ventoForca: 0.15, ventoAng: 0, temp: 0, umidade: 0, regimeTemp: 0, regimeUmid: 0, piso: 0, fumaca: 0, molhado: 0, enxurrada: 0, mm: 0, dentro: 0.4, semChuva: 0 };

export class Clima extends Sistema {
  constructor(sim) {
    super(sim); const d = sim.dados; this.b = d['balance/clima']; this.climas = d.climas; this.local = new Local(sim, this); this.sentidos = new Sinais(sim, this); this.estragos = new Estragos(sim, this); this.barro = new Barro(sim, this);
    this.pesos = new Int8Array(COLUNAS * FILEIRAS).fill(-1); this.regioes = null; this.fotos = null; this.mescla = new Map(); this.versao = 0; this.ultima = -1; this.clarao = 0; this.trovoes = []; this.umidadeFixa = null; this.bordas = [this.b.regioes.planalto.ate_x, this.b.regioes.serra.ate_x];
  }
  ligar() {
    const { eventos } = this.sim; this.sentidos.ligar(); this.estragos.ligar(); eventos.em('objeto:mudou', (e) => { if ('aberta' in e.campos || 'quebrada' in e.campos || 'ligado' in e.campos || 'tabuas' in e.campos) this.local.esquecer(); });
    eventos.em('celula:mudou', () => this.local.esquecer(true)); eventos.em('setor:entrou', () => this.local.esquecer(true));
  }
  comecar() { this.#montar(); }
  #montar() {
    const { tempo, sementes, semente, opcoes } = this.sim, base = mistura(semente, 'clima'), dia0 = (((tempo.diaDoAno - (tempo.dia - 1)) % 365) + 365) % 365, severo = Number.isFinite(opcoes.clima) ? Math.max(0, opcoes.clima) : 1; this.base = base; this.regioes = {};
    for (const macro of MACROS) {
      const ceu = new Ceu({ climas: this.climas, balance: this.b, macro, base, severo, dia0, sorteio: sementes.para(`clima_${macro}`) }); ceu.garantir(tempo.minutos, tempo.minutos + this.b.clima.fila_horas * 60);
      this.regioes[macro] = { macro, ceu, v: { ...VAR }, est: { a: 0, b: 0, u: 0 }, n: {}, s: mistura(base, macro) & 0xffffff, estado: null, sol: 0, solAltura: 0, lua: 0, umid: 0.4, seca: 0.4, temp: 22, media: 22 }; const r = this.regioes[macro]; this.#regiao(r, tempo.minutos, DIA); r.v.ventoAng = onda(r.s + 9, tempo.minutos / 540) * TAU; r.v.molhado = 0; r.estado = this.#nome(r, tempo.minutos);
    }
    this.ultima = tempo.minutos; this.#fotografar();
  }
  /** Quanto as divisas estão a leste do lugar de sempre naquele z: ao sul, o Planalto é mais largo. */
  desvio(z = this.sim.jogador?.z ?? 0) { return [divisaSerra(z) - divisaSerra(0), divisaLitoral(z) - divisaLitoral(0)]; }
  /** 'planalto' | 'serra' | 'litoral'. Sem z, vale o de quem joga. */
  macro(x, z) { const [d0, d1] = this.desvio(z); return x < this.bordas[0] + d0 ? 'planalto' : x < this.bordas[1] + d1 ? 'serra' : 'litoral'; }
  /** Todo o estado de uma região (interno e depuração). */
  regiao(x, z) { return this.regioes[this.macro(x, z)]; }

  // ---- andar do tempo ------------------------------------------------------------------------------------------
  passo(dt) {
    if (!this.regioes) this.#montar(); const { tempo, segundos } = this.sim, dm = tempo.minutos - this.ultima; let foto = false;
    if (dm >= this.b.clima.passo_min || dm < 0) { this.ultima = tempo.minutos; for (const m of MACROS) this.#regiao(this.regioes[m], tempo.minutos, Math.max(0, dm)); this.#raios(Math.max(0, dm)); foto = true; }
    if (this.clarao && segundos >= this.clarao) { this.clarao = 0; foto = true; } if (foto) this.#fotografar();
    if (this.trovoes.length && this.trovoes[0].em <= segundos) { const t = this.trovoes.shift(); this.sim.som.trovao?.(t); } this.barro.passo(dt);
  }
  minuto() { if (!this.regioes) return; this.sentidos.minuto(); this.estragos.minuto(); }
  #nome(r, agora) { const e = r.ceu.segmentoEm(agora).e, g = r.ceu.regimeEm(agora).e; return g !== 'normal' && (e === 'limpo' || (e === 'nublado' && g === 'frente_fria')) ? g : e; }
  #regiao(r, agora, dm) {
    const c = this.b.clima, v = r.v, k = c.ritmo_min, ceu = r.ceu; ceu.garantir(agora, agora + c.fila_horas * 60);
    const seg = ceu.segmentoEm(agora), e = this.climas[seg.e], g = this.climas[ceu.regimeEm(agora).e], ir = (de, para, min) => para + (de - para) * Math.exp(-dm / min);
    if (r.segDe !== seg.de) { r.segDe = seg.de; r.gelo = mistura(this.base, r.macro, 'granizo', Math.round(seg.de)) / 4294967296 < this.b.estragos.granizo_chance; }          // só um ou outro temporal traz pedra
    // para onde cada coisa caminha; a chuva espera o céu fechar
    v.nuvens = ir(v.nuvens, misturar(...e.nuvens, seg.f), k.nuvens); const pancada = 0.7 + 0.6 * onda(r.s, agora / c.chuva_rajada_min), chove = misturar(...e.chuva, seg.f) * degrauSuave(0.45, 0.7, v.nuvens) * (e.molha ? pancada : 1);
    v.chuva = limitar(v.chuva + limitar(ir(v.chuva, limitar(chove, 0, 1), chove > v.chuva ? k.chuva_entra : k.chuva_sai) - v.chuva, -k.chuva_passo * dm, k.chuva_passo * dm), 0, 1); if (v.chuva < 0.01 && !e.molha) v.chuva = 0; v.neblina = ir(v.neblina, e.neblina * (0.7 + 0.3 * seg.f), k.neblina); v.fumaca = ir(v.fumaca, e.fumaca, k.fumaca);
    v.ventoForca = ir(v.ventoForca, limitar(misturar(...e.vento, seg.f) * (g?.vento ?? 1), 0, 1), k.vento); const rumo = g?.sopra ? Math.atan2(g.sopra[0], g.sopra[1]) + (onda(r.s + 9, agora / 180) - 0.5) * c.vento.gira * 2 : onda(r.s + 9, agora / 540) * TAU * 1.5; let gira = (rumo - v.ventoAng) % TAU; if (gira > Math.PI) gira -= TAU; else if (gira < -Math.PI) gira += TAU; v.ventoAng = (v.ventoAng + gira * (1 - Math.exp(-dm / 60))) % TAU;
    v.temp = ir(v.temp, e.temp, k.temp); v.umidade = ir(v.umidade, e.umidade, k.temp); v.regimeTemp = ir(v.regimeTemp, g?.temp ?? 0, k.regime); v.regimeUmid = ir(v.regimeUmid, g?.umidade ?? 0, k.regime); const piso = (e.umidade_min || 0) * (e.molha ? degrauSuave(0, 0.2, v.chuva) : e.neblina ? degrauSuave(0.2, 0.6, v.neblina) : 1); v.piso = ir(v.piso, piso, piso > v.piso ? k.umidade_entra : this.b.regioes[r.macro].seca_umidade_min);
    this.#astros(r, agora);
    // normais do mês e a curva do dia: mais frio e úmido às 5h30, mais quente e seco às 15h
    const n = this.normais(r, agora), h = (agora % DIA) / 60, a = c.hora_fria, q = c.hora_quente, curva = h >= a && h <= q ? (1 - Math.cos((Math.PI * (h - a)) / (q - a))) / 2 : (1 + Math.cos((Math.PI * ((h < a ? h + 24 : h) - q)) / (24 + a - q))) / 2; r.curva = curva;
    const nubla = 1 - 0.35 * degrauSuave(0.5, 1, v.nuvens) * curva; const verao = (1 + Math.cos((TAU * (ceu.dia0 + agora / DIA + 10)) / 365)) / 2;
    // a chuva derruba a tarde, não a madrugada; e frente fria de janeiro não é frente fria de julho
    const ceuT = v.temp < 0 ? v.temp * misturar(c.frio_ceu_noite, 1, curva) : v.temp, regT = v.regimeTemp < 0 ? v.regimeTemp * misturar(1, c.frente_no_verao, verao) : v.regimeTemp; r.temp = misturar(n.t0, n.t1, curva * nubla) + ceuT + regT; r.media = (n.t0 + n.t1) / 2 + regT;
    r.seca = limitar(misturar(n.u1, n.u0, curva) + v.umidade + v.regimeUmid, c.umidade_minima, c.umidade_maxima); r.umid = limitar(Math.max(r.seca, v.piso) + v.molhado * c.chao.umidade * (1 - 0.6 * curva) * (1 - r.seca), c.umidade_minima, c.umidade_maxima);
    v.dentro = ir(v.dentro, r.seca + (r.umid - r.seca) * 0.25, c.dentro.ritmo_min);
    // chão: molha com a chuva, seca com sol, vento e ar seco; enxurrada quando a terra não bebe mais
    const o = c.chao; v.molhado = limitar(v.molhado + dm * (v.chuva * o.molha_min - (v.chuva > 0.05 ? 0 : o.seca_min + o.seca_sol * r.sol + o.seca_vento * v.ventoForca) * (1.3 - r.umid)), 0, 1); v.enxurrada = limitar(v.enxurrada + dm * (v.chuva > o.enxurrada_chuva && v.molhado > o.enxurrada_molhado ? (v.chuva - o.enxurrada_chuva) * o.enxurrada_sobe * 2.5 : -o.enxurrada_desce), 0, 1);
    v.mm = v.mm * Math.exp(-dm / (o.mm_guarda_h * 60)) + (v.chuva * v.chuva * o.mm_h * dm) / 60; if (v.chuva > 0.1) { if (v.semChuva > 45 * DIA) this.sentidos.primeiraChuva(r, Math.round(v.semChuva / DIA)); v.semChuva = 0; } else v.semChuva += dm;
    // o céu mudou de nome: avisa
    const nome = this.#nome(r, agora); if (r.estado && nome !== r.estado) { const antes = r.estado; r.estado = nome; this.sim.eventos.emitir('clima', { macro: r.macro, antes, depois: nome }); this.sentidos.virou(r, antes, nome); this.estragos.virou(r, nome); } r.ceuAgora = seg.e; r.regime = ceu.regimeEm(agora).e;
  }
  /** Médias do mês já misturadas na virada: t0, t1 (°C) e u0 (15 h), u1 (madrugada). */
  normais(r, agora) { const s = r.ceu.estacao(agora, r.est), m = this.b.regioes[r.macro].meses, a = m[s.a], b = m[s.b], n = r.n; n.t0 = misturar(a.t[0], b.t[0], s.u); n.t1 = misturar(a.t[1], b.t[1], s.u); n.u0 = misturar(a.ur[0], b.ur[0], s.u); n.u1 = misturar(a.ur[1], b.ur[1], s.u); return n; }
  #astros(r, agora) {
    const lat = this.b.regioes[r.macro].latitude * RAD, d = r.ceu.dia0 + agora / DIA, ano = (TAU * (d + 10)) / 365, dec = -23.44 * RAD * Math.cos(ano), H = ((agora % DIA) / 60 - 12.1) * 15 * RAD, sl = Math.sin(lat), cl = Math.cos(lat);
    const sen = sl * Math.sin(dec) + cl * Math.cos(dec) * Math.cos(H); r.solAltura = sen; r.solX = -Math.sin(H) * Math.cos(dec); r.solZ = -(Math.sin(dec) * cl - Math.cos(dec) * Math.cos(H) * sl); r.meioDia = Math.acos(limitar(-Math.tan(lat) * Math.tan(dec), -1, 1)) / (15 * RAD);
    r.fase = (((d + (this.base % 2953) / 100) / this.b.clima.lua.ciclo_dias) % 1 + 1) % 1; const Hl = H - r.fase * TAU, dl = -23.44 * RAD * Math.cos(ano + r.fase * TAU), sel = sl * Math.sin(dl) + cl * Math.cos(dl) * Math.cos(Hl); r.luaAltura = sel; r.luaX = -Math.sin(Hl) * Math.cos(dl); r.luaZ = -(Math.sin(dl) * cl - Math.cos(dl) * Math.cos(Hl) * sl);
    const v = r.v, tapa = (1 - 0.35 * v.neblina) * (1 - 0.3 * v.fumaca); r.sol = limitar((sen + 0.1) / 0.88, 0, 1) * (1 - 0.72 * v.nuvens ** 1.6) * tapa; r.lua = ((1 - Math.cos(r.fase * TAU)) / 2) * degrauSuave(-0.03, 0.5, sel) * (1 - 0.92 * v.nuvens) * tapa;
  }
  /** Para desenhar o céu: vetores unitários do chão para o sol e a lua ({ x, y, z }), fase 0..1 (0 nova, 0,5 cheia), nome da fase e horas de nascer e pôr. */
  astros(x = this.sim.jogador.x) { const r = this.regiao(x); return { sol: { x: r.solX, y: r.solAltura, z: r.solZ }, lua: { x: r.luaX, y: r.luaAltura, z: r.luaZ }, fase: r.fase, nomeFase: FASES[Math.round(r.fase * 8) % 8], nasce: 12.1 - r.meioDia, poe: 12.1 + r.meioDia }; }

  // ---- foto do tempo -------------------------------------------------------------------------------------------
  #fotografar() {
    this.versao++; this.mescla.clear(); this.fotos ??= {}; const s = this.b.clima.vento, raio = this.clarao > 0;
    for (const m of MACROS) { const r = this.regioes[m], v = r.v, sopro = limitar(v.ventoForca * (1 + s.rajada * 2 * (onda(r.s + 3, this.ultima / s.rajada_min) - 0.5)), 0, 1); r.sopro = sopro;
      this.fotos[m] = { macro: m, estado: r.estado, ceu: r.ceuAgora, regime: r.regime, temp: r.temp, umidade: this.umidadeFixa ?? r.umid, vento: { x: Math.sin(v.ventoAng), z: Math.cos(v.ventoAng), forca: sopro }, nuvens: v.nuvens, chuva: v.chuva, neblina: v.neblina, raio, sol: r.sol, solAltura: r.solAltura, lua: r.lua, luaFase: r.fase, fumaca: v.fumaca, granizo: this.estragos.granizo(r), molhado: v.molhado, enxurrada: v.enxurrada, seca: r.seca, dentro: v.dentro, media: r.media }; }
    // a mata que desce para o mar segura a nuvem: chove mais, faz menos calor e o chão nunca seca direito
    const l = this.fotos.litoral, q = this.b.clima.mata; this.fotos.mata = { ...l, chuva: Math.min(1, l.chuva * q.chuva), umidade: this.umidadeFixa ?? Math.min(this.b.clima.umidade_maxima, l.umidade + q.umidade), temp: l.temp + q.temp, media: l.media + q.temp, molhado: Math.min(1, l.molhado + q.molhado * (l.molhado > 0.05 ? 1 : 0)), neblina: Math.max(l.neblina, l.chuva * q.neblina) };
    // São Paulo: garoa fina o tempo todo, quase nunca forte e quase nunca seca. Só a tempestade grande da serra passa por cima dela
    const s0 = this.fotos.serra, g = this.b.clima.garoa, vai = 0.5 + 0.5 * Math.sin(this.ultima / 97 + (this.base % 7)), forte = s0.chuva > g.forte ? (s0.chuva - g.forte) / (1 - g.forte) : 0, chuva = misturar(misturar(g.chuva[0], g.chuva[1], vai), s0.chuva, forte), umid = misturar(limitar(s0.umidade, misturar(g.umidade[0], g.umidade[1], vai) - 0.03, g.umidade[1]), s0.umidade, forte);
    this.fotos.garoa = { ...s0, estado: forte > 0.3 ? s0.estado : 'garoa', ceu: forte > 0.3 ? s0.ceu : 'garoa', chuva, umidade: this.umidadeFixa ?? umid, seca: Math.min(s0.seca, umid), dentro: misturar(Math.min(s0.dentro, g.dentro), s0.dentro, forte), nuvens: Math.max(s0.nuvens, g.nuvens), neblina: Math.max(s0.neblina, g.neblina), temp: s0.temp + g.temp, media: s0.media + g.temp, sol: s0.sol * misturar(1, g.sol, 1 - s0.nuvens), molhado: Math.max(s0.molhado, g.molhado) };
  }
  /** { temp °C, umidade 0..1, vento: { x, z (para onde sopra, unitário), forca 0..1 }, nuvens, chuva, neblina 0..1, raio: bool, sol 0..1 (altura e nuvem), lua 0..1 (luz: fase, altura e nuvem), estado (id de climas.json),
      ceu, regime, solAltura (seno), luaFase 0..1, fumaca 0..1, granizo 0..1, molhado 0..1 (chão, poça e lama), enxurrada 0..1 }. Perto da divisa entre regiões, mistura as duas. */
  agora(x, z) {
    if (!this.fotos) this.#montar(); const b = this.#daRegiao(x, z), w = garoaEm(x, z); if (!w || versaoDe(this.sim.dados) < 2) return b; const f = this.fotos; if (w >= 1) return f.garoa; return b === f.serra || b === f.litoral ? this.#misturada(b, f.garoa, w, b === f.serra ? 3 : 4) : w > 0.5 ? f.garoa : b;
  }
  #daRegiao(x, z) {
    const B = this.b.clima.borda_m, f = this.fotos, [d0, d1] = this.desvio(z), b0 = this.bordas[0] + d0, b1 = this.bordas[1] + d1;
    if (x < b0 - B) return f.planalto; if (x < b0 + B) return this.#misturada(f.planalto, f.serra, (x - b0 + B) / (2 * B), 0); if (x < b1 - B) return f.serra; if (x < b1 + B) return this.#misturada(f.serra, f.litoral, (x - b1 + B) / (2 * B), 1); const w = this.#mata(x, z); return w ? this.#misturada(f.litoral, f.mata, w / 32, 2) : f.litoral;
  }
  /** Quanto daquele quarteirão é mata do litoral, 0 a 32, já com a beirada suave. */
  #mata(x, z) {
    const a = Math.floor(x / 32), b = Math.floor(z / 32); if (a < 0 || b < 0 || a >= COLUNAS || b >= FILEIRAS || !this.sim.mapa.regiaoEm) return 0; const i = b * COLUNAS + a; if (this.pesos[i] >= 0) return this.pesos[i]; let n = 0, v = 0;
    for (let e = -3; e <= 3; e++) for (let c = -3; c <= 3; c++) { n++; if (this.sim.mapa.regiaoEm((a + c) * 32 + 16, (b + e) * 32 + 16) === 'serra_mata') v++; } return (this.pesos[i] = Math.round((v / n) * 32));
  }
  #misturada(a, b, u, qual) {
    const q = Math.round(u * 32), ch = qual * 64 + q; let m = this.mescla.get(ch); if (m) return m; const t = degrauSuave(0, 1, q / 32), perto = t < 0.5 ? a : b; m = { ...perto }; for (const c in a) if (typeof a[c] === 'number' && c !== 'luaFase') m[c] = misturar(a[c], b[c], t);
    let vx = misturar(a.vento.x * a.vento.forca, b.vento.x * b.vento.forca, t), vz = misturar(a.vento.z * a.vento.forca, b.vento.z * b.vento.forca, t); const n = Math.hypot(vx, vz) || 1; m.vento = { x: vx / n, z: vz / n, forca: misturar(a.vento.forca, b.vento.forca, t) }; this.mescla.set(ch, m); return m;
  }

  // ---- no lugar exato ------------------------------------------------------------------------------------------
  /** Umidade do ar naquela célula: região, hora, chuva, interior, água por perto, vazamento, ventilação e subsolo. */
  umidadeEm(x, z, k = 0) { return this.umidadeFixa ?? this.local.umidade(x, z, k); }
  /** 0..1: neblina parada daquele lugar, fora a do tempo. Mais grossa à noite e de manhã cedo; de dia afina, mas não some. */
  nevoaEm(x, z) { return Math.max(this.local.nevoa(x, z) * this.b.local.nevoa_ve * misturar(0.4, 1, limitar((0.35 - this.agora(x, z).solAltura) / 0.4, 0, 1)), this.local.serracao(x, z)); }
  temperaturaEm(x, z, k = 0) { return this.local.temperatura(x, z, k); }
  /** Quanto um serenado consegue se mexer ali, 0 a 1, já com a opção de partida influencia_umidade. */
  atividadeEm(x, z, k = 0) { return this.atividade(this.umidadeEm(x, z, k)); }
  atividade(umidade) { const peso = this.sim.opcoes.influencia_umidade ?? 1, a = atividade(umidade); return peso === 1 ? a : limitar(misturar(this.b.atividade.sem_umidade, a, peso), 0, 1); }
  /** Chuva que de fato cai naquela célula: 0 debaixo de teto. */
  chuvaEm(x, z, k = 0) { const c = this.agora(x, z).chuva; return c && k >= 0 && (!this.sim.mundo.coberto(x, z, k) || this.sim.ambiente.aCeuAberto(x, z, k)) ? c : 0; }
  /** Barro ali, 0 a 1: chão de terra encharcado e a céu aberto. */
  lamaEm(x, z, k = 0) { return this.barro.lamaEm(x, z, k); }
  /** Quanto o chão molhado deixa andar, de 1 (firme) para baixo. O jogador já anda assim; gente, serenado e bicho perguntam aqui. */
  andarEm(x, z, k = 0) { return this.barro.andarEm(x, z, k); }
  /** Vento naquela célula, 0 a 1: dentro de casa só o que entra pelas aberturas. */
  ventoEm(x, z, k = 0) { const f = this.agora(x, z).vento.forca, c = this.sim.mundo.comodo(x, z, k); return c ? f * 0.35 * (this.sim.ambiente.comodo(c)?.ventilado ?? 0.3) : k < 0 ? f * 0.1 : f; }
  /** De onde vem a umidade daquele ponto, da causa mais forte para a mais fraca: [{ causa, valor, texto }]. */
  porque(x, z, k = 0) { return this.local.porque(x, z, k); }
  /** Milímetros que a terra ainda guarda dos últimos dias; acima de 1 no risco, a encosta pode descer. */
  chuvaGuardada(x) { const mm = this.regiao(x).v.mm; return { mm, risco: mm / this.b.clima.chao.encosta_mm }; }
  /** Minuto em que a chuva volta (ou voltou) ao Planalto neste ano. */
  get marcoDaChuva() { const c = this.regioes.planalto.ceu; return c.chegadaDaChuva(c.dataDe(this.sim.tempo.minutos).ano); }

  // ---- raio e trovão -------------------------------------------------------------------------------------------
  #raios(dm) {
    const j = this.sim.jogador, r = this.regiao(j.x), e = this.climas[r.ceuAgora]; if (!e?.raios_h || r.v.nuvens < 0.6 || !dm) return; const s = this.sim.sementes.para('raio'), n = (e.raios_h / 60) * Math.min(dm, 1) * (0.4 + r.v.chuva); if (!s.chance(1 - Math.exp(-n))) return;
    const c = this.b.clima.raio, ang = s.n() * TAU, dist = c.perto_m + (c.longe_m - c.perto_m) * s.n() ** 1.6; this.cairRaio(j.x + Math.sin(ang) * dist, j.z + Math.cos(ang) * dist);
  }
  /** Um raio num lugar. O trovão chega depois, na velocidade do som. */
  cairRaio(x, z) {
    const { jogador: j, eventos, segundos, mundo, fogo } = this.sim, c = this.b.clima.raio, dist = Math.hypot(x - j.x, z - j.z); this.clarao = segundos + c.clarao_s; this.#fotografar(); this.trovoes.push({ em: segundos + dist / c.som_m_s, x, z, dist }); this.trovoes.sort((a, b) => a.em - b.em); eventos.emitir('raio', { x, z, dist });
    if (dist < c.fogo_m && mundo.pronto(x, z) && this.umidadeEm(x, z, 0) < c.fogo_umidade && (this.sim.opcoes.fogo ?? 1) > 0) { const a = mundo.objetosPerto(x, z, 5, 0).find((o) => this.sim.dados.moveis[o.tipo].marcas?.some((m) => m === 'arvore' || m === 'capim')); if (a) fogo.acender(a.x, a.z, a.k, 0.6, 'raio'); }
  }

  // ---- previsão, sinais e depuração ----------------------------------------------------------------------------
  /** Nunca perfeita, e pior quanto mais longe: [{ em (horas), estado, certeza 0..1, chance (de chuva) 0..1, temp: [mín, máx], texto }]. Igual até sair a próxima. */
  previsao(x = this.sim.jogador.x, z = 0) { return this.sentidos.previsao(this.regiao(x)); }
  /** O que o corpo e os olhos percebem agora: [frase]. */
  sinais() { return this.sentidos.frases(); }
  /** Muda o céu ou o regime por algumas horas. macro vazio = todas as regiões. */
  forcar(estado, horas = 4, macro = null) { let ok = false; for (const m of macro ? [macro] : MACROS) ok = this.regioes[m].ceu.forcar(this.sim.tempo.minutos, estado, horas) || ok; return ok; }
  fixarUmidade(v) { this.umidadeFixa = Number.isFinite(v) ? limitar(v, 0, 1) : null; this.local.esquecer(); this.#fotografar(); }

  salvar() { if (!this.regioes) return undefined; const regioes = {}; for (const m of MACROS) { const r = this.regioes[m]; regioes[m] = { ...r.ceu.salvar(), v: r.v, estado: r.estado }; } return { regioes, ultima: this.ultima, trovoes: this.trovoes, umidadeFixa: this.umidadeFixa, sinais: this.sentidos.salvar(), estragos: this.estragos.salvar(), barro: this.barro.salvar() }; }
  carregar(d) {
    // montar o céu gasta sorteios: devolve a sorte ao ponto do salvamento, senão o tempo daqui a dias sairia outro
    const sorte = d?.regioes ? MACROS.map((m) => { const s = this.sim.sementes.para(`clima_${m}`); return [s, s.estado]; }) : []; this.#montar(); for (const [s, e] of sorte) s.estado = e; const agora = this.sim.tempo.minutos, seg = this.sim.segundos;
    for (const m of MACROS) { const r = this.regioes[m], g = d?.regioes?.[m]; if (!g) continue; r.ceu.carregar(g); r.ceu.garantir(agora, agora + this.b.clima.fila_horas * 60); for (const c in VAR) if (Number.isFinite(g.v?.[c])) r.v[c] = c === 'mm' || c === 'semChuva' ? Math.max(0, g.v[c]) : c === 'temp' || c === 'regimeTemp' ? limitar(g.v[c], -20, 20) : c === 'ventoAng' ? g.v[c] % TAU : limitar(g.v[c], -1, 1); if (this.climas[g.estado]) r.estado = g.estado; }
    this.ultima = Number.isFinite(d?.ultima) && d.ultima <= agora && agora - d.ultima < 5 ? d.ultima : agora; for (const m of MACROS) this.#regiao(this.regioes[m], this.ultima, 0);
    this.trovoes = (Array.isArray(d?.trovoes) ? d.trovoes : []).slice(0, 20).filter((t) => t && ['em', 'x', 'z', 'dist'].every((c) => Number.isFinite(t[c])) && t.em < seg + 60); this.umidadeFixa = Number.isFinite(d?.umidadeFixa) ? limitar(d.umidadeFixa, 0, 1) : null; this.sentidos.carregar(d?.sinais); this.estragos.carregar(d?.estragos); this.barro.carregar(d?.barro); this.#fotografar();
  }
}
export { mesDoDia, seguir };
