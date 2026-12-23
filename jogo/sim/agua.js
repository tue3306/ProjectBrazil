// Encanamento por gravidade, caixa, cisterna, calha, poço, bomba, filtro, água que apodrece parada, porão que alaga e rua que vira rio.
// Todo objeto que guarda água usa os mesmos campos: litros, turva 0..1, quimica 0..1, tratadaAte (minuto), bicho ('rato'|'pombo'|'corpo').
import { Sistema } from './sistema.js';
import { Sorteio, mistura } from '../core/sementes.js';
import { limitar } from '../core/contas.js';
import { t } from '../core/texto.js';
import { PISO } from '../world/tabelas.js';
import { fixo, faixa, existe, frase, barulho, numero, estacao } from './infra_base.js';
import { Enxurrada } from './agua_chuva.js';
import { ligarComandosDeAgua } from './agua_comandos.js';
const DIA = 1440, CLASSES = ['reservatorio', 'agua_filtro', 'agua_poco', 'agua_bica', 'agua_vaso', 'coletor', 'agua'];

export class Agua extends Sistema {
  constructor(sim) {
    super(sim); this.b = sim.dados['balance/infra'].agua; this.casas = {}; this.cal = {}; this.vivos = new Map(); /** O que muda sozinho a cada minuto: coletor, filtro, bomba, poço, caixa com mangueira. Pia e vaso ficam de fora. */ this.andam = new Map(); this.caixas = new Map(); this.donos = new WeakMap(); this.geracao = 0; this.predios = new Map(); this.pend = new Map(); this.saiu = { litros: 0 }; this.enx = new Enxurrada(sim, this); this.classe = {};
    for (const [id, m] of Object.entries(sim.dados.moveis)) { const c = CLASSES.find((q) => m.marcas?.includes(q)) || (id === 'bomba_dagua' || id === 'roda_dagua' ? 'bomba' : this.b.chuva.area_m2[id] ? 'coletor' : null); if (c) this.classe[id] = c; }
  }
  ligar() {
    const e = this.sim.eventos, m = this.sim.mundo;
    e.em('setor:entrou', ({ setor, minutosFora }) => { for (const p of setor.predios) this.predios.set(p.id, { p, fundo: 0, caixa: undefined, pias: [], vaza: undefined }); for (const c of setor.comodos) if (c && c.k < 0) { const q = this.predios.get(setor.predios[c.predio]?.id); if (q) q.fundo = Math.min(q.fundo, c.k); } this.geracao++; this.entrando = true; for (const id of setor.ids) { const o = m.objetos.get(id); if (o && this.classe[o.tipo]) this.#entrar(o); } this.entrando = false; for (const q of this.predios.values()) if (q.p.x1 >= setor.x0 - 4 && q.p.x0 <= setor.x0 + 132 && q.p.z1 >= setor.z0 - 4 && q.p.z0 <= setor.z0 + 132) q.caixa = undefined; if (minutosFora > 2) this.#recuperar(setor, minutosFora); });
    e.em('setor:saindo', ({ setor }) => { this.geracao++; for (const id of setor.ids) { this.#firmar(id); this.#sair(id); } for (const p of setor.predios) { this.predios.delete(p.id); if (this.casas[p.id]) this.casas[p.id].m = Math.floor(this.sim.tempo.minutos); } });
    e.em('objeto:novo', ({ obj }) => { if (this.classe[obj.tipo]) this.#entrar(obj); }); e.em('objeto:saiu', ({ obj }) => { if (!this.classe[obj.tipo]) return; this.#sair(obj.id); this.pend.delete(obj.id); this.#esquecerCaixa(obj); });
    ligarComandosDeAgua(this);
  }
  #sair(id) { this.vivos.delete(id); this.andam.delete(id); this.caixas.delete(id); }
  #entrar(o) { if (o.tipo === 'tambor' && this.sim.veiculos?.tamborDe?.(o)) return; this.vivos.set(o.id, o); const cl = this.classe[o.tipo]; if (cl === 'reservatorio') this.caixas.set(o.id, o); if (cl === 'reservatorio' || cl === 'agua_filtro' || cl === 'bomba' || cl === 'agua_poco' || this.b.chuva.area_m2[o.tipo]) this.andam.set(o.id, o); if (!this.entrando) this.#esquecerCaixa(o); if (this.classe[o.tipo] === 'agua') { const p = this.sim.mundo.predio(o.x, o.z, o.k), q = p && this.predios.get(p.id); if (q && !q.pias.includes(o)) q.pias.push(o); } }
  #esquecerCaixa(o) { if (this.classe[o.tipo] === 'reservatorio') for (const q of this.predios.values()) if (o.x >= q.p.x0 - 3 && o.x <= q.p.x1 + 3 && o.z >= q.p.z0 - 3 && o.z <= q.p.z1 + 3) q.caixa = undefined; if (this.classe[o.tipo] === 'agua') for (const q of this.predios.values()) if (q.pias.includes(o) && !existe(this.sim, o)) q.pias.splice(q.pias.indexOf(o), 1); }
  // ---- a rua ---------------------------------------------------------------------------------------------------
  /** A água da rua morre depois da energia: sem luz, a estação para de bombear. Minutos: { baixa, suja, seca } */
  calendario(macro) { let c = this.cal[macro]; if (c) return c; const n = Number(this.sim.opcoes.queda_agua ?? 1), q = Number.isFinite(n) && n >= 0 ? n : 1, s = new Sorteio(mistura(this.sim.semente, 'agua', macro)), b = this.b.rede; const baixa = this.sim.energia.rede.calendario(macro).fim + b.baixa_d * DIA * q, suja = baixa + s.entre(...b.suja_d) * DIA * q; return (c = this.cal[macro] = { baixa, suja, seca: suja + s.entre(...b.seca_d) * DIA * q }); }
  /** { fase: 'normal'|'baixa'|'suja'|'seca', pressao 0..1, sobe (m que ela alcança), turva 0..1 } */
  rede(x, z, m = this.sim.tempo.minutos) {
    const c = this.calendario(this.sim.clima.macro(x)), b = this.b.rede, r = (this.redeAgora ??= {}); r.turva = 0.05; const h = (m % DIA) / 60;
    if (m < c.baixa) { r.fase = 'normal'; r.pressao = this.sim.energia.rede.em(x, z, m).v > 0.4 ? 1 : 0.6; r.sobe = b.sobe_m.normal * r.pressao; }
    else if (m < c.suja) { const [a, z1] = b.horas_baixa; r.fase = 'baixa'; r.pressao = h >= a || h < z1 ? 0.5 : 0; r.sobe = b.sobe_m.baixa; r.turva = 0.18; }
    else if (m < c.seca) { r.fase = 'suja'; r.pressao = mistura(this.sim.semente, 'jorro', this.sim.energia.rede.bairro(x, z), Math.floor(m / 120)) / 4294967296 < 0.38 ? 0.35 : 0; r.sobe = b.sobe_m.suja; r.turva = 0.75; }
    else { r.fase = 'seca'; r.pressao = 0; r.sobe = 0; } const topo = m === this.sim.tempo.minutos && r.pressao < b.morro_ate && this.#doAlto(x, z); if (topo > 0) { r.fase = 'morro'; r.pressao = this.b.morro.pressao; r.sobe = topo; r.turva = this.b.morro.turva; } return this.sim.crises?.rede(x, z, r) || r;
  }
  /** Com a bomba do Reservatório do Alto trabalhando, a água desce por gravidade: quantos metros ela sobe na casa dali, ou 0. */
  #doAlto(x, z) { const O = this.sim.objetivos; if (!O?.d?.agua_do_morro?.energia) return 0; const w = O.def.agua_do_morro.lugares[0]; if (Math.hypot(x - w.x, z - w.z) > this.b.morro.raio_m) return 0; const cima = this.sim.mundo.altura(w.x, w.z, 0); if (Number.isFinite(cima)) this.altoDoMorro = cima; const y = this.sim.mundo.altura(x, z, 0); return Number.isFinite(this.altoDoMorro) && Number.isFinite(y) ? Math.max(0, this.altoDoMorro + 2 - y) : this.b.rede.sobe_m.normal; }
  /** Mar, baía e mangue. */
  salgada(x, z) { return this.sim.clima.macro(x) === 'litoral' && this.sim.mundo.altura(x, z, 0) < this.b.mar_ate_m; }
  /** Água solta no chão daquela célula (rio, lago, mar), ou null. */
  naCelula(x, z, k = 0) { const p = this.sim.mundo.piso(x, z, k); if (p !== PISO.agua_rasa && p !== PISO.agua_funda) return null; const s = this.salgada(x, z), chuva = this.sim.clima.agora(x, z).chuva; return { litros: 9999, tratada: false, turva: limitar(0.25 + chuva * 0.4, 0, 1), quimica: 0, salgada: s, de: s ? 'mar' : 'rio' }; }
  // ---- o que cada coisa guarda ---------------------------------------------------------------------------------
  maximo(o) { const d = this.sim.dados.moveis[o.tipo]; return d.reserva_l ?? d.coleta_l ?? (this.classe[o.tipo] === 'agua_filtro' ? this.b.filtro.cabe_l : this.classe[o.tipo] === 'agua_poco' ? this.b.poco.max_l : this.classe[o.tipo] === 'agua_vaso' ? this.b.vaso_l : this.classe[o.tipo] === 'agua_bica' ? this.b.bica.litros : 8); }
  bicho(o) { if (o.bicho !== undefined) return o.bicho; if (this.classe[o.tipo] !== 'reservatorio' || fixo(this.sim, 'bicho', o.id) >= this.b.caixa.bicho) return null; const p = this.b.caixa.bicho_tipos; let v = fixo(this.sim, 'qual', o.id) * (p.rato + p.pombo + p.corpo); for (const k in p) if ((v -= p[k]) < 0) return k; return 'rato'; }
  litros(o) {
    if (o.tipo === 'tambor' && this.sim.veiculos?.tamborDe?.(o)) return 0;
    if (typeof o.litros === 'number') return limitar(o.litros + (this.pend.get(o.id) || 0), 0, this.maximo(o)); const u = fixo(this.sim, 'litros', o.id), max = this.maximo(o), cl = this.classe[o.tipo];
    if (cl === 'reservatorio') { const p = this.#predioDa(o); if (p && this.rede(o.x, o.z).fase === 'normal') return max * 0.93; if (p && this.#vazaDeFabrica(p)) return 0; const f = !p || p.estado === 'saqueada' || p.estado === 'queimada' ? this.b.caixa.nivel_saqueada : this.b.caixa.nivel_ini; return max * faixa(u, f); }
    if (cl === 'agua_filtro') return max * faixa(u, this.b.filtro.nivel_ini); if (cl === 'agua_vaso') return u < 0.7 ? max : max * u * 0.3; if (cl === 'agua_poco') return max * (estacao(this.sim) === 'seca' ? this.b.poco.seca_min + u * 0.35 : 0.6 + u * 0.4); if (cl === 'agua_bica') return max * (o.tipo === 'fonte' ? 0.45 : estacao(this.sim) === 'seca' ? this.b.bica.seca_corta : 1);
    return cl === 'coletor' && !this.sim.mundo.coberto(o.x, o.z, o.k) ? max * u * (estacao(this.sim) === 'seca' ? 0.08 : 0.5) : 0;
  }
  turva(o) { if (typeof o.turva === 'number') return limitar(o.turva, 0, 1); const u = fixo(this.sim, 'turva', o.id), cl = this.classe[o.tipo]; return cl === 'reservatorio' ? 0.08 + u * 0.4 : cl === 'agua_filtro' ? 0 : cl === 'agua_vaso' ? 0.3 + u * 0.4 : cl === 'agua_poco' ? limitar(this.b.poco.turva * u + this.sim.clima.agora(o.x, o.z).chuva * 0.35, 0, 1) : cl === 'agua_bica' ? (o.tipo === 'fonte' ? 0.75 : 0.08 + this.sim.clima.agora(o.x, o.z).chuva * 0.4) : 0.35 + u * 0.4; }
  quimica(o) { if (typeof o.quimica === 'number') return limitar(o.quimica, 0, 1); return this.classe[o.tipo] === 'agua_poco' && fixo(this.sim, 'quimica', o.id) < this.b.poco.quimica ? 0.6 : 0; }
  tratada(o) { const cl = this.classe[o.tipo]; if (cl === 'agua_filtro') return numero(o.vela, 1, 0, 1) > 0.05; const m = this.sim.tempo.minutos; if (o.tratadaAte !== undefined) return o.tratadaAte > m && this.turva(o) < 0.55 && !this.bicho(o); return cl === 'reservatorio' && !!this.#predioDa(o) && m < this.calendario(this.sim.clima.macro(o.x, o.z)).seca + this.b.caixa.sem_trato_d * DIA && this.turva(o) < 0.4 && !this.bicho(o); }
  /** Junta tudo num retrato só. */
  retrato(o, de) { const b = this.bicho(o), corpo = b === 'corpo'; return { litros: this.litros(o), tratada: this.tratada(o), turva: limitar(this.turva(o) + (b ? 0.25 : 0), 0, 1), quimica: this.quimica(o), contaminada: !!b, sereno: corpo, de }; }
  // ---- da caixa até a torneira ---------------------------------------------------------------------------------
  #predioDa(o) { let g = this.donos.get(o); if (g && g.ger === this.geracao && g.x === o.x && g.z === o.z) return g.p; const p = this.#acharPredio(o); this.donos.set(o, { ger: this.geracao, x: o.x, z: o.z, p }); return p; }
  #acharPredio(o) { for (const q of this.predios.values()) { const p = q.p; if (o.x + 1 >= p.x0 && o.x <= p.x1 && o.z + 1 >= p.z0 && o.z <= p.z1) return p; } return null; }
  /** A caixa que alimenta o prédio: a mais alta em cima dele ou encostada. */
  caixaDe(p) { const q = this.predios.get(p.id); if (!q) return null; if (q.caixa !== undefined && (q.caixa === null || existe(this.sim, q.caixa))) return q.caixa; let melhor = null, alto = -1e9; for (const o of this.caixas.values()) { if (o.x < p.x0 - 3 || o.x > p.x1 + 1 || o.z < p.z0 - 3 || o.z > p.z1 + 1) continue; const h = this.sim.mundo.altura(o.x, o.z, o.k); if (h > alto) { alto = h; melhor = o; } } return (q.caixa = melhor); }
  casa(p) { return (this.casas[p.id] ??= { registro: true, cano: this.b.cano_l * (p.pisos || 1), alag: this.#alagDeFabrica(p), m: Math.floor(this.sim.tempo.minutos), vaza: null, consertado: false }); }
  /** Só lê, sem criar registro para todo prédio que alguém olhar. */
  #ver(p) { return this.casas[p.id] || null; }
  #alagDeFabrica(p) { const q = this.predios.get(p.id); if (!q || q.fundo >= 0) return 0; const u = fixo(this.sim, 'porao', p.id), mar = this.sim.clima.macro(p.x0, p.z0) === 'litoral'; return u < (mar ? 0.4 : 0.15) ? 4 + (u * 997) % (mar ? 42 : 20) : 0; }
  #vazaDeFabrica(p) { const q = this.predios.get(p.id); if (!q) return null; if (q.vaza === undefined) q.vaza = p.estado !== 'habitada' && fixo(this.sim, 'cano', p.id) < 0.07; return q.vaza; }
  /** Onde o cano está jorrando neste prédio: { x, z, k } ou null. */
  vazamento(p) { const c = this.#ver(p), q = this.predios.get(p.id); if (c && (c.vaza || c.consertado)) return c.vaza; if (!this.#vazaDeFabrica(p) || !q.pias.length) return null; const o = q.pias[Math.floor(fixo(this.sim, 'qual_cano', p.id) * q.pias.length)]; return o ? { x: o.x, z: o.z, k: o.k } : null; }
  /** O cano estourado está molhando o chão agora? */
  jorrando(p) { const v = this.vazamento(p); if (!v) return null; const c = this.#ver(p); if (c && !c.registro) return null; const r = this.rede(v.x, v.z); if (r.pressao > 0.2) return v; const cx = this.caixaDe(p); return cx && this.litros(cx) > 1 && this.sim.mundo.altura(cx.x, cx.z, cx.k) > this.sim.mundo.altura(v.x, v.z, v.k) ? v : null; }
  #torneira(o) {
    const m = this.sim.mundo, p = m.predio(o.x, o.z, o.k), y = m.altura(o.x, o.z, o.k) + (o.tipo === 'chuveiro' ? 2 : 0.8); const r = this.rede(o.x, o.z); if (p) { const c = this.#ver(p); if (c && !c.registro) return null; const cx = this.caixaDe(p); if (cx && this.litros(cx) > 0.3 && m.altura(cx.x, cx.z, cx.k) + this.b.caixa.queda_m >= y) return { ...this.retrato(cx, 'caixa'), obj: cx }; const base = p.base; if (r.pressao > 0 && y - base <= r.sobe) return { litros: 120 * r.pressao, tratada: r.fase !== 'suja', turva: r.turva, quimica: 0, contaminada: false, de: 'rua' }; const resta = c ? c.cano : this.b.cano_l * (p.pisos || 1) * (this.#vazaDeFabrica(p) ? 0 : fixo(this.sim, 'resto', o.id) * 0.8); return resta > 0.05 && o.k <= 1 ? { litros: resta, tratada: false, turva: 0.45, quimica: 0, contaminada: false, de: 'cano' } : null; }
    return r.pressao > 0 ? { litros: 120 * r.pressao, tratada: r.fase !== 'suja', turva: r.turva, quimica: 0, contaminada: false, de: 'rua' } : null;
  }
  /** Água que sai de uma torneira, vaso, filtro, poço...: { litros, tratada, turva 0..1, quimica 0..1, contaminada, sereno, de } ou null */
  em(obj) { if (!obj || obj.quebrada) return null; if (obj.jorra) return this.sim.improviso?.rua.agua(obj) || null; const cl = this.classe[obj.tipo]; if (!cl || cl === 'bomba') return null; if (cl === 'agua') return this.#torneira(obj); const l = this.litros(obj); return l > 0.02 ? this.retrato(obj, cl === 'reservatorio' ? 'caixa' : cl === 'agua_filtro' ? 'filtro' : cl === 'agua_poco' ? 'poco' : cl === 'agua_vaso' ? 'vaso' : cl === 'agua_bica' ? 'bica' : 'chuva') : null; }
  /** Tira litros de verdade dali (torneira puxa da caixa). Devolve o mesmo retrato com os litros que saíram, ou null. */
  tirar(obj, litros) {
    const a = this.em(obj); if (!a) return null; const q = Math.min(Math.max(0, litros), a.litros); a.litros = q; if (q <= 0) return a; if (a.de === 'rua') return a; if (a.de === 'cano') { const c = this.casa(this.sim.mundo.predio(obj.x, obj.z, obj.k)); c.cano = Math.max(0, c.cano - q); return a; } const alvo = a.obj || obj; delete a.obj; if (a.de === 'bica' && obj.tipo !== 'fonte') return a;
    this.por(alvo, -q); if (a.de === 'vaso') { const p = this.sim.mundo.predio(obj.x, obj.z, obj.k), s = p && this.#torneira({ tipo: 'pia', id: obj.id, x: obj.x, z: obj.z, k: obj.k }); if (s && s.de !== 'cano') { if (s.obj) this.por(s.obj, -q); this.por(alvo, q); } } return a;
  }
  /** Soma (ou tira) litros de um objeto, misturando a qualidade do que entra. */
  por(o, litros, qual) {
    const antes = this.litros(o), max = this.maximo(o), novo = limitar(antes + litros, 0, max), c = { litros: novo }; this.pend.delete(o.id); if (litros > 0 && qual) { const p = litros / Math.max(0.001, antes + litros); c.turva = limitar(this.turva(o) * (1 - p) + numero(qual.turva === true ? 0.7 : qual.turva, 0, 0, 1) * p, 0, 1); c.quimica = limitar(this.quimica(o) * (1 - p) + numero(qual.quimica === true ? 0.8 : qual.quimica, 0, 0, 1) * p, 0, 1); if (!qual.tratada && this.classe[o.tipo] !== 'agua_filtro' && this.tratada(o) && p > 0.12) c.tratadaAte = 0; }
    this.sim.mundo.mudar(o, c); return novo - antes;
  }
  /** Mudança pequena e constante: guarda e só grava quando soma o bastante para alguém notar. */
  #pingar(o, litros, turva) { const max = this.maximo(o), antes = this.litros(o); if (typeof o.litros !== 'number') this.sim.mundo.mudar(o, { litros: antes, turva: this.turva(o) }); const v = limitar(antes + litros, 0, max); if (v === antes) return antes + litros - v; const p = v - o.litros; if (Math.abs(p) >= Math.min(max * 0.02, 5) || v === 0 || v === max) { const c = { litros: v }; if (turva !== undefined) c.turva = limitar(this.turva(o) + (turva - this.turva(o)) * Math.min(1, Math.abs(p) / Math.max(1, v)), 0, 1); this.pend.delete(o.id); this.sim.mundo.mudar(o, c); } else this.pend.set(o.id, p); return antes + litros - v; }
  /** Goteira caindo em um balde, gota a gota. */
  pingar(o, litros, turva = 0.2) { return this.#pingar(o, litros, turva); }
  #firmar(id) { const p = this.pend.get(id); if (!p) return; const o = this.vivos.get(id) || this.sim.mundo.objetos.get(id); this.pend.delete(id); if (o && typeof o.litros === 'number') this.sim.mundo.mudar(o, { litros: limitar(o.litros + p, 0, this.maximo(o)) }); }
  // ---- o tempo passando ----------------------------------------------------------------------------------------
  minuto(m) {
    const s = this.sim, b = this.b, chuvas = {}; const chuva = (o) => { const k = s.clima.macro(o.x, o.z); return (chuvas[k] ??= s.clima.agora(o.x, o.z).chuva); };
    for (const o of this.andam.values()) {
      const cl = this.classe[o.tipo]; const area = b.chuva.area_m2[o.tipo]; if (area && !o.quebrada) { const c = chuva(o); if (c > 0.02 && !(o.k <= 0 && s.mundo.coberto(o.x, o.z, o.k)) && !(o.k > 0 && s.mundo.comodo(o.x, o.z, o.k))) { const sobra = this.#pingar(o, (area * b.chuva.mm_h * c) / 60, 0.12); if (sobra > 0 && o.tipo === 'calha') this.#transbordar(o, sobra); } }
      if (cl === 'agua_filtro') this.#filtrar(o); else if (cl === 'bomba') this.#bombear(o); else if (cl === 'reservatorio' && o.mangueira) this.#descer(o); else if (cl === 'agua_poco' && typeof o.litros === 'number' && o.litros < this.maximo(o)) this.#pingar(o, (b.poco.volta_lh / 60) * (estacao(s) === 'seca' ? 0.5 : 1));
    }
    for (const q of this.predios.values()) { const cx = this.caixaDe(q.p); if (cx && typeof cx.litros === 'number') { const r = this.rede(cx.x, cx.z), c = this.#ver(q.p); if (r.pressao > 0 && (!c || c.registro) && s.mundo.altura(cx.x, cx.z, cx.k) - q.p.base <= r.sobe + 3 && this.litros(cx) < this.maximo(cx) * 0.93) this.#pingar(cx, (b.rede.enche_lh / 60) * r.pressao, r.turva); } if (q.fundo < 0) this.#porao(q, chuva(q.p.x1 ? { x: q.p.x0, z: q.p.z0 } : q.p), 1); if (q.vaza || this.casas[q.p.id]?.vaza) { const v = this.jorrando(q.p); if (v && cx) this.#pingar(cx, -b.cano.perde_lh / 60); if (v && (m + v.x) % 3 === 0 && Math.abs(v.x - s.jogador.x) < 25 && Math.abs(v.z - s.jogador.z) < 25) barulho(s, 'agua', { x: v.x + 0.5, z: v.z + 0.5, k: v.k }); } }
    this.enx.minuto(m);
  }
  /** Chuva que sobra da calha corre para a cisterna ou caixa encostada. */
  #transbordar(o, sobra) { let alvo = null, d0 = 25; for (const r of this.caixas.values()) { const d = (r.x - o.x) ** 2 + (r.z - o.z) ** 2; if (d < d0 && this.sim.mundo.altura(r.x, r.z, r.k) <= this.sim.mundo.altura(o.x, o.z, o.k) + 1.2) { d0 = d; alvo = r; } } if (alvo) this.#pingar(alvo, sobra, 0.15); }
  #filtrar(o) { const cru = o.cru; if (!(cru > 0)) return; const b = this.b.filtro, vela = numero(o.vela, 1, 0, 1), q = Math.min(cru, (b.litros_h / 60) * (0.25 + 0.75 * vela), this.maximo(o) - this.litros(o)); if (q <= 0.0005) return; const suja = numero(o.cruTurva, 0.2, 0, 1); this.sim.mundo.mudar(o, { cru: Math.max(0, cru - q), litros: this.litros(o) + q, turva: suja * (1 - vela) * 0.6, quimica: limitar(this.quimica(o) * 0.8 + numero(o.cruQuimica, 0, 0, 1) * 0.2, 0, 1), vela: Math.max(0, vela - (q / b.vela_l) * (1 + suja * b.vela_turva)) }); }
  /** De onde a bomba puxa: poço, cisterna ou água solta por perto. */
  origemDaBomba(o) { const b = this.b.bomba; let melhor = null, d0 = b.alcance_m ** 2; const destino = this.destinoDaBomba(o); for (const r of [...this.andam.values(), ...this.bicas()]) { const cl = this.classe[r.tipo]; if ((cl !== 'agua_poco' && cl !== 'reservatorio' && cl !== 'agua_bica') || r === destino || this.litros(r) < 1) continue; const d = (r.x - o.x) ** 2 + (r.z - o.z) ** 2; if (d < d0 && this.sim.mundo.altura(r.x, r.z, r.k) < (destino ? this.sim.mundo.altura(destino.x, destino.z, destino.k) + 0.5 : 1e9)) { d0 = d; melhor = r; } } if (melhor) return { obj: melhor }; for (let r = 1; r <= 9; r++) for (let l = 0; l < 8; l++) { const x = o.x + Math.round(Math.sin((l * Math.PI) / 4) * r), z = o.z + Math.round(Math.cos((l * Math.PI) / 4) * r); if (this.naCelula(x, z, 0)) return { x, z }; } return null; }
  *bicas() { for (const o of this.vivos.values()) if (this.classe[o.tipo] === 'agua_bica') yield o; }
  destinoDaBomba(o) { const p = this.sim.energia.predioDe(o) || this.sim.energia.predioPerto(o.x, o.z, this.b.bomba.alcance_m)?.predio; return p ? this.caixaDe(p) : null; }
  #bombear(o) {
    if (o.quebrada) return; const b = this.b.bomba, m = this.sim.mundo; const roda = o.tipo === 'roda_dagua', f = roda ? (this.naBeira(o) ? 1 : 0) : this.sim.energia.funcionando(o); if (f <= 0.05) return; if (!roda) barulho(this.sim, 'motor', o, o, { alcance: 13 });
    const p = m.predio(o.x, o.z, o.k); if (p && o.k < 0 && (this.casas[p.id]?.alag ?? 0) > 0.5) return; /* no porão alagado ela trabalha em #porao */ const d = this.destinoDaBomba(o), de = this.origemDaBomba(o); if (!d || !de || this.litros(d) >= this.maximo(d) - 0.5) return; if (m.altura(d.x, d.z, d.k) - m.altura(o.x, o.z, o.k) > b.sobe_m) return;
    let q = ((roda ? b.roda_lh : b.lh) / 60) * f, turva = 0.3; if (de.obj) { turva = this.turva(de.obj); q = Math.min(q, this.litros(de.obj)); this.#pingar(de.obj, -q); if (this.quimica(de.obj) > this.quimica(d)) m.mudar(d, { quimica: limitar(this.quimica(d) + 0.02, 0, 1) }); } else if (this.salgada(de.x, de.z)) return; else turva = this.naCelula(de.x, de.z, 0)?.turva ?? 0.3; this.#pingar(d, q, turva); if (d.tratadaAte !== 0 && turva > 0.15) m.mudar(d, { tratadaAte: 0 });
  }
  naBeira(o) { for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (this.naCelula(o.x + a, o.z + b, 0)) return true; return false; }
  /** Mangueira ou cano: quem está em cima abastece quem está embaixo. */
  #descer(o) { const d = this.sim.mundo.objetos.get(o.mangueira.id); if (!d) return; const m = this.sim.mundo; if (m.altura(o.x, o.z, o.k) + 0.2 < m.altura(d.x, d.z, d.k)) return; const q = Math.min(this.b.mangueira.lh / 60, this.litros(o), this.maximo(d) - this.litros(d)); if (q <= 0) return; this.#pingar(o, -q); this.#pingar(d, q, this.turva(o)); }
  #porao(q, chuva, minutos) {
    const b = this.b.alaga, p = q.p; let c = this.casas[p.id]; if (!c) { if (chuva < 0.25 && !this.#alagDeFabrica(p)) return; c = this.casa(p); } const mar = this.sim.clima.macro(p.x0, p.z0) === 'litoral' ? b.litoral_mult : 1, facil = 0.35 + fixo(this.sim, 'ralo', p.id) * 0.9; let v = c.alag + ((chuva > 0.25 ? (chuva - 0.15) * b.entra_cm_h * mar * facil : -b.sai_cm_h * (estacao(this.sim) === 'seca' ? 1 : 0.4)) / 60) * minutos;
    if (v > 0.5) for (const o of this.andam.values()) if (o.tipo === 'bomba_dagua' && o.k < 0 && o.x >= p.x0 && o.x < p.x1 && o.z >= p.z0 && o.z < p.z1) v -= (b.bomba_cm_h / 60) * minutos * this.sim.energia.funcionando(o); c.alag = limitar(v, 0, b.max_cm);
  }
  /** Fundura da água em metros naquela célula: porão alagado ou rua em enxurrada. */
  nivel(x, z, k) { if (k >= 0) return k === 0 ? this.enx.fundura(x, z) : 0; const m = this.sim.mundo, p = m.predio(x, z, k); if (!p) return 0; const c = this.casas[p.id], a = c ? c.alag : this.#alagDeFabrica(p); if (a <= 0) return 0; return Math.max(0, a / 100 + p.base + (this.predios.get(p.id)?.fundo ?? k) * 3 - m.altura(x, z, k)); }
  alagado(x, z, k) { return this.nivel(x, z, k) > this.b.alaga.molha_cm / 100; }
  /** { forca 0..1, dx, dz }: para onde e com que força a água corre naquela rua. Objeto reaproveitado. */
  enxurrada(x, z) { return this.enx.em(x, z); }
  /** 0..1: quanto criadouro de mosquito há em volta (conta da equipe da saúde). */
  mosquitos(x, z) { return limitar((this.sim.saude.doencas?.focos?.(x, z) || 0) / this.b.criadouro_cheio, 0, 1); }
  hora() { const s = this.sim, sorte = s.sementes.para('agua'); for (const q of this.predios.values()) { if (!q.pias.length || this.vazamento(q.p)) continue; const p = (this.b.cano.estoura_dia / 24) * (q.p.estado === 'habitada' ? 0.6 : 1); const r = this.rede(q.p.x0, q.p.z0); if (r.pressao <= 0 && !(this.caixaDe(q.p) && this.litros(this.caixaDe(q.p)) > 5)) continue; if (sorte.chance(p)) this.estourar(q.p, sorte.um(q.pias)); } }
  estourar(p, o) { const c = this.casa(p); c.vaza = { x: o.x, z: o.z, k: o.k }; c.consertado = false; const s = this.sim; barulho(s, 'agua', { x: o.x + 0.5, z: o.z + 0.5, k: o.k }, null, { alcance: 14 }); if (s.mundo.predio(s.jogador.x, s.jogador.z, s.jogador.k) === p) frase(s, 'infra.cano.estourou', null, 'medo'); }
  dia() {
    const b = this.b, seca = estacao(this.sim) === 'seca'; for (const o of this.vivos.values()) { if (typeof o.litros !== 'number') continue; const cl = this.classe[o.tipo], c = {}; if (cl === 'coletor' && o.litros > 0 && !this.sim.mundo.comodo(o.x, o.z, o.k)) c.litros = Math.max(0, this.litros(o) - b.chuva.evapora_l_dia * (seca ? 1.6 : 0.6) * Math.min(1.5, this.maximo(o) / 40 + 0.3)); if (o.litros > 0.5 && cl !== 'agua_filtro' && cl !== 'agua_bica') c.turva = limitar(this.turva(o) + b.caixa.turva_dia * (cl === 'reservatorio' ? 1 : 3) * (this.bicho(o) ? 6 : 1), 0, 1); if (Object.keys(c).length) { this.pend.delete(o.id); this.sim.mundo.mudar(o, c); } }
  }
  /** O bloco voltou depois de um tempo: chuva média, evaporação, porão e filtro feitos por conta. */
  #recuperar(setor, fora) {
    const b = this.b, m = this.sim.mundo, macro = this.sim.clima.macro(setor.x0, setor.z0), est = estacao(this.sim), mm = ((b.chuva_media_mm_dia[macro] || b.chuva_media_mm_dia.serra)[est] * fora) / DIA;
    for (const id of setor.ids) { const o = m.objetos.get(id); if (!o || !this.classe[o.tipo]) continue; const cl = this.classe[o.tipo], area = b.chuva.area_m2[o.tipo]; if (area && typeof o.litros === 'number' && !m.coberto(o.x, o.z, o.k)) m.mudar(o, { litros: limitar(o.litros + area * mm - ((b.chuva.evapora_l_dia * fora) / DIA) * (est === 'seca' ? 1.6 : 0.6), 0, this.maximo(o)) }); if (cl === 'agua_filtro') for (let i = 0; i < 12 && o.cru > 0; i++) { const q = Math.min(o.cru, this.maximo(o) - this.litros(o), (b.filtro.litros_h * fora) / 60 / 12); if (q <= 0.001) break; m.mudar(o, { cru: o.cru - q, litros: this.litros(o) + q }); } if (cl === 'agua_poco' && typeof o.litros === 'number') m.mudar(o, { litros: Math.min(this.maximo(o), o.litros + (b.poco.volta_lh * fora) / 60) }); }
    for (const p of setor.predios) { const c = this.casas[p.id], q = this.predios.get(p.id); if (!c || !q) continue; if (q.fundo < 0) { const alvo = est === 'chuvosa' ? 12 + fixo(this.sim, 'ralo', p.id) * 30 : 0; c.alag = alvo + (c.alag - alvo) * Math.exp(-fora / (60 * 20)); } if (this.vazamento(p) && c.registro) { const cx = this.caixaDe(p); if (cx) m.mudar(cx, { litros: Math.max(0, this.litros(cx) - (b.cano.perde_lh * fora) / 60) }); } }
  }
  passo(dt) { this.enx.passo(dt); }
  // ---- telas ---------------------------------------------------------------------------------------------------
  frasesDaAgua(a) { const l = []; if (!a) return [t('infra.agua.nada')]; if (a.sereno) l.push(t('infra.agua.sereno')); else if (a.contaminada) l.push(t('infra.agua.bicho')); if (a.quimica > 0.3) l.push(t('infra.agua.quimica')); if (a.turva > 0.55) l.push(t('infra.agua.barrenta')); else if (a.turva > 0.25) l.push(t('infra.agua.turva')); if (a.salgada) l.push(t('infra.agua.salgada')); if (!l.length) l.push(t(a.tratada ? 'infra.agua.boa' : 'infra.agua.duvidosa')); return l; }
  /** O que a pessoa consegue saber da água dali: { frases, rede: fase, pressao, caixa: { id, litros, max, parte } | null, registro, vazamento, alagado (m), fonte } */
  quadro(x, z, k = this.sim.jogador.k) {
    const m = this.sim.mundo, r = this.rede(x, z), p = m.predio(x, z, k), frases = [t(`infra.agua.rede.${r.fase}`)], q = { frases, rede: r.fase, pressao: r.pressao, caixa: null, registro: true, vazamento: false, alagado: this.nivel(x, z, k) }; if (q.alagado > 0.03) frases.push(t(q.alagado > 0.4 ? 'infra.agua.alagado_fundo' : 'infra.agua.alagado')); if (!p) return q;
    const c = this.#ver(p), cx = this.caixaDe(p); if (c && !c.registro) { q.registro = false; frases.push(t('infra.agua.registro_fechado')); } if (this.jorrando(p)) { q.vazamento = true; frases.push(t('infra.agua.vazando')); } if (cx) { const l = this.litros(cx), max = this.maximo(cx), parte = l / max; q.caixa = { id: cx.id, litros: Math.round(l), max, parte }; frases.push(t(`infra.agua.caixa.${parte < 0.02 ? 0 : parte < 0.25 ? 1 : parte < 0.65 ? 2 : 3}`)); } return q;
  }
  salvar() { for (const id of [...this.pend.keys()]) this.#firmar(id); return { casas: this.casas, enx: this.enx.salvar() }; }
  carregar(d) { this.casas = {}; this.pend.clear(); for (const [id, c] of Object.entries(d?.casas || {})) { if (!c || typeof c !== 'object') continue; const v = c.vaza && ['x', 'z', 'k'].every((n) => Number.isInteger(c.vaza[n])) ? { x: c.vaza.x, z: c.vaza.z, k: c.vaza.k } : null; this.casas[id] = { registro: c.registro !== false, cano: numero(c.cano, 0, 0, 200), alag: numero(c.alag, 0, 0, this.b.alaga.max_cm), m: numero(c.m, 0, 0), vaza: v, consertado: !!c.consertado }; } this.enx.carregar(d?.enx); for (const q of this.predios.values()) q.caixa = undefined; }
}
