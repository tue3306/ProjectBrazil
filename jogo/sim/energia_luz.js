// Toda luz do mundo numa lista só (lâmpada, poste, vela, fogo, tela, lanterna, farol) e a claridade de cada célula, com memória curta.
import { t } from '../core/texto.js';
import { limitar } from '../core/contas.js';
import { fixo, chave } from './infra_base.js';
const BITS = 14, N = 1 << BITS, DESCE = 32 - BITS, PERTO = 96;
export class Luz {
  constructor(sim, energia) {
    this.sim = sim; this.e = energia; this.b = sim.dados['balance/infra'].luz; this.fixas = new Map(); this.ativas = []; this.saida = []; this.grade = new Map(); /** Luz que anda (lanterna, farol): lista reaproveitada, só os primeiros nMoveis valem. */ this.moveis = []; this.nMoveis = 0; /** Fixas perto do jogador, refeita quando ele anda 16 m ou a mobília muda. */ this.vizinhas = []; this.vx = 1e9; this.vz = 0; this.mexeu = 0; this.vista = -1; this.fogos = []; this.versao = 0; this.feita = -1; this.espera = 0; this.velho = 0;
    this.ck = new Int32Array(N).fill(-1); this.cv = new Float32Array(N); this.ct = new Float64Array(N); this.cver = new Int32Array(N); this.ceus = {}; this.tipos = new Set(Object.keys(this.b.tipos)); this.emerg = new Set(energia.b.emergencia_predios);
  }
  texto(c, v) { return t(c, v); }
  nome(o) { return t(this.sim.dados.moveis[o.tipo].nome); }
  entrar(o) { const d = this.b.tipos[o.tipo]; if (!d) return; const c = this.sim.mundo.centro(o); this.fixas.set(o.id, { obj: o, d, id: o.id, x: c.x, y: (c.y || 0) + d.y, z: c.z, k: o.k, cor: d.cor, alcance: d.alcance, base: d.forca, forca: 0, tipo: d.tipo, pisca: false, ruim: fixo(this.sim, 'ruim', o.id) < d.ruim }); this.versao++; this.mexeu++; }
  sair(o) { if (this.fixas.delete(o.id)) { this.versao++; this.mexeu++; } }
  /** Poste: acende sozinho no escuro enquanto a rua tem energia. */
  poste(o) { const r = this.e.rede.em(o.x, o.z); if (r.v < 0.05 || this.e.queimado(o) || o.quebrada) return 0; const c = this.#ceu(o.x, o.z); /* tempo fechado escurece a rua, mas quem acende o poste é o fim do dia: com o sol alto ele não acende às dez da manhã */ return c.sol < this.b.acende_postes_abaixo && c.alt < this.b.postes_sol_ate ? limitar(r.v * 1.05, 0, 1) : 0; }
  dia(x, z) { return this.#ceu(x, z).sol; }
  /** Claridade a céu aberto, sem lâmpada. */
  ceu(x, z) { return this.#ceu(x, z).v; }
  #ceu(x, z) {
    const m = this.sim.clima.macro(x), agora = this.sim.segundos; let c = this.ceus[m]; if (c && agora - c.t < 0.5 && agora >= c.t) return c; const a = this.sim.clima.agora(x, z); c ??= this.ceus[m] = { t: 0, v: 0, sol: 0, alt: 0 };
    c.t = agora; c.sol = a.sol; c.alt = a.solAltura ?? -1; const noite = this.b.noite_min + this.b.lua * (a.lua ?? 0.5) * (1 - 0.85 * (a.nuvens ?? 0)); c.v = limitar(Math.max(Math.sqrt(Math.max(0, a.sol)), noite) * (1 - 0.3 * (a.neblina ?? 0)) * (1 - 0.35 * this.sim.fogo.fumacaNoCeu(x, z)), 0, 1); return c;
  }
  passo(dt) { this.espera -= dt; if (this.espera > 0) { if (this.sim.veiculos?.ativos.size || this.sim.lume?.mao.cache.acesa) this.#naMao(); return; } this.espera = this.b.refaz_s; this.velho += this.b.refaz_s; const mudou = this.versao !== this.feita || this.velho >= this.b.velha_s || this.sim.fogo.focos.length > 0; if (mudou) this.refazer(); else this.#naMao(); }
  #forca(l) {
    const o = l.obj, d = l.d; l.cor = d.cor; l.alcance = d.alcance; l.pisca = l.ruim; if (o.quebrada) return 0; if (d.tipo === 'poste') { const f = this.poste(o); if (f && this.e.rede.em(o.x, o.z).pisca) l.pisca = true; return f; }
    if (d.tipo === 'vela' || d.tipo === 'fogo') return this.sim.fogo.aceso(o); const f = this.e.funcionando(o); if (f > 0) { const a = this.e.ap.get(o.id); if (a.src === 'rede' && a.c.r?.pisca) l.pisca = true; if (f < 0.6) l.cor = d.tipo === 'lampada' ? '#ff9d4a' : d.cor; return f; }
    if (o.tipo === 'luz_fria' && this.#emergencia(o)) { l.cor = this.b.emergencia.cor; l.alcance = this.b.emergencia.alcance; l.pisca = false; return this.b.emergencia.forca; } return 0;
  }
  /** Luz vermelha de emergência: segura umas horas depois que o bairro apaga de vez. */
  #emergencia(o) { const p = this.sim.mundo.predio(o.x, o.z, o.k); if (!p || !this.emerg.has(p.tipo)) return false; const m = this.sim.tempo.minutos, fim = this.e.rede.fimDoBairro(o.x, o.z); return m >= fim && m < fim + this.e.b.emergencia_h * 60 && fixo(this.sim, 'emerg', o.id) < this.e.b.emergencia_parte; }
  refazer() {
    const j = this.sim.jogador, l = this.ativas; if (this.versao !== this.feita) this.feita = this.versao; this.velho = 0; l.length = 0; for (const v of this.grade.values()) v.length = 0;
    if (this.vista !== this.mexeu || Math.abs(j.x - this.vx) > 16 || Math.abs(j.z - this.vz) > 16) { this.vista = this.mexeu; this.vx = j.x; this.vz = j.z; this.vizinhas.length = 0; for (const e of this.fixas.values()) if (Math.abs(e.x - j.x) <= PERTO + 16 && Math.abs(e.z - j.z) <= PERTO + 16) this.vizinhas.push(e); }
    for (const e of this.vizinhas) { const dx = e.x - j.x, dz = e.z - j.z; if (dx > PERTO || dx < -PERTO || dz > PERTO || dz < -PERTO) continue; const f = this.#forca(e); e.forca = f * e.base; if (e.forca > 0.02) l.push(e); }
    this.#incendio(); this.#naMao(); for (const e of l) this.#naGrade(e); if (this.grade.size > 900) this.grade.clear();
  }
  #naGrade(e) { const r = e.alcance; for (let b = Math.floor((e.z - r) / 16); b <= Math.floor((e.z + r) / 16); b++) for (let a = Math.floor((e.x - r) / 16); a <= Math.floor((e.x + r) / 16); a++) { const c = a * 1000 + b; let v = this.grade.get(c); if (!v) this.grade.set(c, (v = [])); v.push(e); } }
  #incendio() {
    const b = this.b.incendio, mapa = new Map(); let n = 0; for (const f of this.sim.fogo.focos) { const c = `${Math.floor(f.x / b.junta_m)},${Math.floor(f.z / b.junta_m)},${f.k}`; let e = mapa.get(c); if (!e) { e = this.fogos[n] ??= { id: '', x: 0, y: 0, z: 0, k: 0, cor: b.cor, alcance: 0, forca: 0, tipo: 'fogo', pisca: true }; n++; mapa.set(c, e); e.id = `fogo_${c}`; e.x = e.z = e.soma = 0; e.k = f.k; e.y = (this.sim.mundo.altura(f.x, f.z, f.k) || 0) + 0.8; } const w = f.forca + 0.05; e.x += (f.x + 0.5) * w; e.z += (f.z + 0.5) * w; e.soma += w; }
    for (const e of mapa.values()) { e.x /= e.soma; e.z /= e.soma; e.forca = Math.min(1, 0.35 + e.soma * 0.35); e.alcance = Math.min(16, b.alcance * (0.5 + e.soma * 0.35)); this.ativas.push(e); }
  }
  /** Lanterna na mão e farol: seguem quem carrega. Os objetos da lista são reaproveitados. */
  #naMao() {
    const s = this.sim; let n = 0; const novo = (id, tipo) => { const e = this.moveis[n] ??= { id: '', x: 0, y: 0, z: 0, k: 0, cor: '', alcance: 0, forca: 0, tipo: '', pisca: false, ang: 0, abertura: 0, dono: null, lado: '', modo: '', halo: false, deChao: false }; n++; e.id = id; e.halo = e.deChao = false; e.tipo = tipo; e.pisca = false; e.ang = 0; e.abertura = 0; e.dono = null; e.lado = ''; e.modo = ''; return e; };
    // Na mão, na cabeça ou presa no cinto. Lanterna faz feixe; tocha, vela, lampião e bastão clareiam em volta. O jeito de cada uma está em balance/lume (mao).
    const M = s.lume?.mao, B = s.dados['balance/lume']?.mao; const acende = (ser, i, lado) => {
      if (!i || !(i.ligado || i.aceso)) return; const d = s.dados.itens[i.tipo]; if (!d?.luz_m || !M) return; const q = M.jeito(i), feixe = q.modo === 'feixe', f = M.rende(i); if (f < 0.02) return; const e = novo(`luz_${i.id}`, feixe ? 'lanterna' : q.modo === 'fogo' ? 'fogo' : q.modo === 'vela' || q.modo === 'lampiao' ? 'vela' : 'lampada'), ang = ser.ang ?? 0, cinto = lado === 'cinto';
      e.x = ser.x + (feixe ? 0 : Math.sin(ang) * 0.35); e.z = ser.z + (feixe ? 0 : Math.cos(ang) * 0.35); e.y = (ser.y || 0) + (lado === 'cabeca' ? B.cabeca_y : cinto ? B.cinto.y : q.y || B.y); e.k = ser.k; e.ang = ang; e.cor = q.cor; e.abertura = feixe ? (cinto ? B.cinto.abertura : q.abertura) : 0; e.alcance = d.luz_m * (cinto ? B.cinto.alcance : 1); e.forca = q.forca * f * (cinto ? B.cinto.forca : 1); e.dono = ser; e.lado = lado; e.modo = q.modo;
    };
    const mao = (ser) => { if (!ser.vivo || !ser.maos) return; acende(ser, ser.maos.dir, 'dir'); acende(ser, ser.maos.esq, 'esq'); acende(ser, ser.vestindo?.cabeca, 'cabeca'); if (ser === s.jogador) for (const i of ser.presos?.cintura || []) acende(ser, i, 'cinto'); };
    mao(s.jogador); for (const p of s.npcs.lista) mao(p);
    for (const v of s.veiculos.lista) if (v.farol && !v.farol_quebrado) { const b = this.b.farol, e = novo(`farol_${v.id}`, 'farol'); e.x = v.x + Math.sin(v.ang || 0) * 1.8; e.z = v.z + Math.cos(v.ang || 0) * 1.8; e.y = (v.y || 0) + b.y; e.k = v.k || 0; e.ang = v.ang || 0; e.cor = b.cor; e.forca = b.forca; e.alcance = b.alcance; e.abertura = b.abertura; }
    for (const l of s.veiculos.luzesExtras?.() || []) Object.assign(novo(l.id, l.tipo), l);
    for (const l of s.combate?.luzes?.() || []) Object.assign(novo(l.id, l.tipo), l); for (const l of s.celular?.luzes() || []) Object.assign(novo(l.id, l.tipo), l); for (const l of s.forcar?.luzes() || []) Object.assign(novo(l.id, l.tipo), l); for (const l of s.lume?.luzes() || []) Object.assign(novo(l.id, l.tipo), l); for (const l of s.cenarios?.luzes() || []) Object.assign(novo(l.id, l.tipo), l); for (const l of s.aeroporto?.luzes() || []) Object.assign(novo(l.id, l.tipo), l);
    const h = s.acontecimentos?.noCeu; if (h?.farol && Number.isFinite(h.fx)) { const e = novo('holofote_do_ceu', 'poste'); e.x = h.fx; e.z = h.fz; e.y = (s.mundo.pronto(h.fx, h.fz) ? s.mundo.altura(h.fx, h.fz, 0) || 0 : 0) + 7; e.k = 0; e.ang = 0; e.cor = '#d4e0ff'; e.forca = 1.7; e.alcance = 13; e.abertura = 0; }
    this.nMoveis = n;
  }
  perto(x, z, raio) { if (this.feita !== this.versao) this.refazer(); const l = this.saida; l.length = 0; for (const e of this.ativas) { const r = raio + e.alcance; if ((e.x - x) ** 2 + (e.z - z) ** 2 <= r * r) l.push(e); } for (let i = 0; i < this.nMoveis; i++) { const e = this.moveis[i], r = raio + e.alcance; if ((e.x - x) ** 2 + (e.z - z) ** 2 <= r * r) l.push(e); } return l; }
  // ---- claridade -----------------------------------------------------------------------------------------------
  claridade(x, z, k) {
    x = Math.floor(x); z = Math.floor(z); const c = chave(x, z, k), i = Math.imul(c, 0x9e3779b1) >>> DESCE, agora = this.sim.segundos; if (this.ck[i] === c && this.cver[i] === this.versao && agora - this.ct[i] < this.b.cache_s && agora >= this.ct[i]) return this.cv[i];
    const v = this.#medir(x, z, k); this.ck[i] = c; this.cv[i] = v; this.ct[i] = agora; this.cver[i] = this.versao; return v;
  }
  #medir(x, z, k) {
    const m = this.sim.mundo, c = m.comodo(x, z, k), ceu = this.ceu(x, z); let v;
    if (!c) v = m.coberto(x, z, k) ? ceu * this.b.coberto : ceu; else { v = ceu * this.deJanela(c, x + 0.5, z + 0.5); const b = this.sim.ambiente.buraco(c); if (b) { const q = this.sim.ambiente.b_furo, d = Math.max(0, Math.hypot(x - b.x, z - b.z) - b.raio); v = Math.max(v, (ceu * q.luz) / (1 + (d / q.luz_m) ** 2)); } /* o céu entra pelo rombo do telhado */ }
    const l = this.grade.get(Math.floor(x / 16) * 1000 + Math.floor(z / 16)); if ((l && l.length) || this.nMoveis) { const h = m.altura(x, z, k); if (l) for (const e of l) { if (v >= 0.98) break; v = this.#soma(v, e, x + 0.5, z + 0.5, h, c); } for (let i = 0; i < this.nMoveis && v < 0.98; i++) v = this.#soma(v, this.moveis[i], x + 0.5, z + 0.5, h, c); }
    const fum = this.sim.fogo.fumaca(x, z, k); return limitar(v * (1 - fum * 0.6), 0, 1);
  }
  #soma(v, e, px, pz, h, c) { const dx = px - e.x, dz = pz - e.z; if (dx > e.alcance || dx < -e.alcance || dz > e.alcance || dz < -e.alcance) return v; const dy = (e.y - h - 1) * 0.35, d = Math.sqrt(dx * dx + dz * dz + dy * dy); if (d >= e.alcance) return v; if (e.abertura) { const a = Math.abs(((Math.atan2(dx, dz) - e.ang + Math.PI * 3) % (Math.PI * 2)) - Math.PI); if (a > e.abertura && d > 1.2) return v; } const f = e.forca * (1 - d / e.alcance) ** 1.4; return f < 0.02 || (d > 0.9 && !this.#alcanca(e, px, pz, h, c)) ? v : v + f * (1 - v); }
  #alcanca(e, px, pz, h, c) { const m = this.sim.mundo; if (e.k !== undefined && c) { const outro = m.comodo(e.x, e.z, e.k); if (outro === c) return true; } const base = m.altura(e.x, e.z, e.k); return m.ve(e.x, e.z, Math.min(e.y, (Number.isNaN(base) ? e.y : base) + (e.tipo === 'poste' ? 2.2 : 1.7)), px, pz, h + 1.2); }
  /** Quanto da luz de fora chega neste ponto do cômodo, 0 a 1. */
  deJanela(c, x, z) {
    const p = this.sim.ambiente.planta.de(c), b = this.b.janela, fundo = c.k < 0, alc = fundo ? b.subsolo_m : b.alcance_m, a2 = alc * alc; let s = 0; for (const v of p.vaos) { const q = v.fora ? this.sim.ambiente.planta.luz(v, b) : this.sim.ambiente.planta.ar(v) * b.vizinho * this.#media(v.viz); if (q <= 0.004) continue; const dx = x - v.x - 0.5, dz = z - v.z - 0.5; s += (q * 0.95 * (fundo ? b.subsolo : 1)) / (1 + (dx * dx + dz * dz) / (a2 * 2.2)); if (s > 0.95) return 0.95; } return s;
  }
  #media(c) { const p = this.sim.ambiente.planta.de(c); if (p.luzT !== undefined && this.sim.segundos - p.luzT < 2 && this.sim.segundos >= p.luzT) return p.luz; let s = 0; for (const v of p.vaos) if (v.fora) s += this.sim.ambiente.planta.luz(v, this.b.janela); p.luz = limitar(s / Math.max(1, Math.sqrt(p.celulas.length / 2) * 0.5), 0, 1); p.luzT = this.sim.segundos; return p.luz; }
}
