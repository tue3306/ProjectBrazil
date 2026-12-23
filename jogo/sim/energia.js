// Rede elétrica por região, gerador, painel, bateria, tensão, disjuntor e todas as luzes.
import { Sistema } from './sistema.js';
import { Rede } from './energia_rede.js';
import { Luz } from './energia_luz.js';
import { ligarComandosDeEnergia } from './energia_comandos.js';
import { Maquinas } from './infra_maquina.js';
import { TAM } from '../world/tabelas.js';
import { fixo, marca, frase, aviso, barulho, movel, numero } from './infra_base.js';
import { limitar } from '../core/contas.js';
const INTERESSA = new Set(['ligado', 'queimado', 'quebrada', 'cabo', 'litros', 'tensao', 'transf', 'volt', 'eletrificada', 'x', 'z', 'k']);
/** O que cada tipo de móvel é para a fiação: 1 aparelho, 2 fonte, 4 dá luz. */
const APARELHO = 1, FONTE = 2, LUZ = 4;

export class Energia extends Sistema {
  constructor(sim) {
    super(sim); this.b = sim.dados['balance/infra'].energia; this.rede = new Rede(sim); this.luz = new Luz(sim, this); this.maquinas = new Maquinas(sim, this);
    this.casas = {}; this.frios = {}; this.circ = new Map(); this.ap = new Map(); this.fontes = new Map(); this.telas = new Set(); this.vistos = {}; this.cont = { gerador: 0, tela: 0, choque: 0 }; this.ultima = null;
    this.bivolt = new Set(this.b.bivolt); this.motor = new Set(this.b.motor); this.classe = {};
    for (const [id, m] of Object.entries(sim.dados.moveis)) { const ma = m.marcas || []; let c = 0; if (ma.includes('eletrico') || id === 'bomba_dagua') c |= APARELHO; if (ma.includes('gerador') || ma.includes('solar') || ma.includes('bateria')) c |= FONTE; if (this.luz.b.tipos[id]) c |= LUZ; if (c) this.classe[id] = c; }
  }
  ligar() {
    const e = this.sim.eventos;
    e.em('setor:entrou', ({ setor }) => { for (const id of setor.ids) { const o = this.sim.mundo.objetos.get(id); if (o && (this.classe[o.tipo] || o.eletrificada)) this.#entrar(o); } });
    e.em('setor:saindo', ({ setor }) => { for (const id of setor.ids) { const o = this.sim.mundo.objetos.get(id); if (o && (this.classe[o.tipo] || o.eletrificada)) this.#sair(o); } for (const p of setor.predios) this.circ.delete(p.id); });
    e.em('objeto:novo', ({ obj }) => { if (this.classe[obj.tipo]) this.#entrar(obj); });
    e.em('objeto:saiu', ({ obj }) => { if (this.classe[obj.tipo] || obj.eletrificada) this.#sair(obj); });
    e.em('objeto:mudou', ({ obj, campos }) => { if (!this.classe[obj.tipo] && !obj.eletrificada) return; for (const c in campos) if (INTERESSA.has(c)) { if (!this.ap.has(obj.id) && !this.fontes.has(obj.id) || 'x' in campos) this.#entrar(obj); this.#sujar(obj); this.luz.versao++; return; } });
    e.em('raio', (r) => this.#raio(r));
    e.em('objeto:golpe', ({ obj, quem }) => { if (obj.eletrificada && quem && this.funcionando(obj) > 0.4) this.choque(quem, 1, 'cerca'); });
    e.em('comando:feito', ({ nome, args }) => { if ((nome === 'AbrirPorta' || nome === 'FecharPorta') && args.obj?.eletrificada && this.funcionando(args.obj) > 0.4) this.choque(this.sim.jogador, 1, 'cerca'); });
    ligarComandosDeEnergia(this); this.maquinas.ligar();
  }
  // ---- quem está ligado em quê ---------------------------------------------------------------------------------
  tensaoDe(x) { return this.b.tensao[this.sim.clima.macro(x)] ?? 127; }
  /** Tensão que está na etiqueta do aparelho. Uns poucos vieram de outro estado, na mudança de alguém. */
  tensaoDoAparelho(o) { if (o.volt) return o.volt; const x = o.id[0] === 'o' ? (parseInt(o.id.slice(1), 10) || 0) * TAM + 1 : o.x; const v = this.tensaoDe(x); return this.#trocado(o) ? (v === 220 ? 127 : 220) : v; }
  #trocado(o) { return !o.volt && fixo(this.sim, 'volt', o.id) < this.b.tensao_trocada; }
  /** De fábrica, aparelho de outra tensão está fora da tomada: ligado, já teria queimado antes de a pessoa chegar. Quem liga sem olhar a etiqueta é que queima. */
  ligado(o) { if (o.ligado !== undefined) return !!o.ligado; const p = this.b.ligado_de_fabrica[o.tipo]; return p !== undefined ? fixo(this.sim, 'ligado', o.id) < p && (this.bivolt.has(o.tipo) || !this.#trocado(o)) : marca(this.sim, o, 'bateria') || marca(this.sim, o, 'poste') || !!o.eletrificada; }
  queimado(o) { return o.queimado !== undefined ? !!o.queimado : fixo(this.sim, 'queimado', o.id) < this.b.queimado_de_fabrica; }
  /** Quadro de luz de um prédio, com o que já dá para saber sem ninguém ter mexido. */
  casa(p) {
    let c = this.casas[p.id]; if (c) return c; const b = this.b.casa, u = (n) => fixo(this.sim, n, p.id); const area = (p.x1 - p.x0) * (p.z1 - p.z0);
    c = { disj: !((p.estado ?? 'habitada') !== 'habitada' && u('disj') > 1 - b.desarmado), ponte: p.renda === 0 && u('ponte') < b.ponte_pobre, cap: Math.round((b.cap_w[p.renda] ?? b.cap_w[1]) + b.cap_por_piso_w * Math.max(0, (p.pisos || 1) - 1) * Math.max(1, area / 90)), fiacao: limitar((b.fiacao[p.estado ?? 'habitada'] ?? b.fiacao.abandonada) + (u('fiacao') - 0.5) * b.fiacao_varia, 0.05, 1), sobre: 0 };
    return (this.casas[p.id] = c);
  }
  mudarCasa(p, campos) { const c = this.casa(p); Object.assign(c, campos); c.alt = true; const q = this.circ.get(p.id); if (q) q.sujo = true; this.luz.versao++; return c; }
  /** Aparelhos na calçada ou encostados na parede contam como da casa vizinha quando ficam a até 1 m dela. */
  predioDe(o) { const m = this.sim.mundo; const p = m.predio(o.x, o.z, o.k); if (p) return p; if (o.k > 0) { const b = m.predio(o.x, o.z, o.k - 1); if (b) return b; } return null; }
  #circuito(p) { let c = this.circ.get(p.id); if (!c) this.circ.set(p.id, (c = { id: p.id, predio: p, x: (p.x0 + p.x1) / 2, z: (p.z0 + p.z1) / 2, ap: new Set(), fontes: new Set(), sujo: true, v: 0, w: 0, cap: 0, fonte: null, r: null })); return c; }
  #entrar(o) {
    this.#sair(o); const cl = this.classe[o.tipo] || 0, p = this.predioDe(o);
    if (cl & APARELHO || o.eletrificada) { const c = p && this.#circuito(p); const a = { obj: o, c: c || null, w: o.eletrificada ? this.b.cerca.w : movel(this.sim, o).watts || 60, volt: this.tensaoDoAparelho(o), bivolt: this.bivolt.has(o.tipo) || !!o.eletrificada, motor: this.motor.has(o.tipo), q: 0, f: 0, src: null }; this.ap.set(o.id, a); if (o.tipo === 'televisao' || o.tipo === 'rack_tv') this.telas.add(o); if (c) { c.ap.add(a); c.sujo = true; } }
    if (cl & FONTE) { const tipo = marca(this.sim, o, 'gerador') ? 'gerador' : marca(this.sim, o, 'solar') ? 'solar' : 'bateria'; const f = { obj: o, tipo, w: 0, serve: 0, alvo: null }; this.fontes.set(o.id, f); this.#prender(f, p); }
    if (cl & LUZ) this.luz.entrar(o);
  }
  #prender(f, p = this.predioDe(f.obj)) { if (f.alvo) { f.alvo.fontes.delete(f); f.alvo.sujo = true; f.alvo = null; } const cabo = f.obj.cabo; const q = cabo === null ? null : cabo ? this.predioPorId(cabo.predio) : p; if (q) { f.alvo = this.#circuito(q); f.alvo.fontes.add(f); f.alvo.sujo = true; } }
  #sair(o) { const a = this.ap.get(o.id); if (a) { a.c?.ap.delete(a); if (a.c) a.c.sujo = true; this.ap.delete(o.id); this.telas.delete(o); } const f = this.fontes.get(o.id); if (f) { f.alvo?.fontes.delete(f); if (f.alvo) f.alvo.sujo = true; this.fontes.delete(o.id); } this.luz.sair(o); }
  #sujar(o) { const a = this.ap.get(o.id); if (a?.c) a.c.sujo = true; const f = this.fontes.get(o.id); if (f) this.#prender(f); }
  predioPorId(id) { const c = this.circ.get(id); if (c) return c.predio; for (const s of this.sim.mundo.setores.values()) for (const p of s.predios) if (p.id === id) return p; return null; }
  // ---- conta da energia ----------------------------------------------------------------------------------------
  /** Fontes que alcançam esta casa: as dela e as que chegam por fio esticado de outra casa, até três casas adiante. */
  fontesDe(c, fundo = 0, l = []) { for (const f of c.fontes) if (!l.includes(f)) l.push(f); const v = this.casas[c.id]?.vem, q = v && fundo < 3 && this.circ.get(v.predio); if (q && q !== c) this.fontesDe(q, fundo + 1, l); return l; }
  #serve(f, a, onde) { if (onde && f.alvo !== onde) { const v = this.casas[onde.id]?.vem; return !!v && Math.hypot(a.obj.x - v.x, a.obj.z - v.z) <= this.b.cabo.serve_m && Math.abs(a.obj.k - v.k) <= 1; } const c = f.obj.cabo; return !c || (Math.hypot(a.obj.x - c.x, a.obj.z - c.z) <= this.b.cabo.serve_m && Math.abs(a.obj.k - c.k) <= 1); }
  /** Tensão que chega no aparelho → quanto ele rende. */
  #render(a, volts) {
    const o = a.obj; if (volts < 1) { a.q = 0; a.f = 0; return; } if (o.transf) volts = a.volt * Math.min(1, volts / (volts > 170 ? 220 : 127)); a.q = a.bivolt ? 1 : volts / a.volt;
    a.f = !this.ligado(o) || this.queimado(o) || o.quebrada ? 0 : a.bivolt ? limitar((volts - 45) / 65, 0, 1) : a.q >= 0.92 ? 1 : Math.max(0, a.q * a.q * 1.05 - 0.05);
  }
  #calcular(c) {
    c.sujo = false; const r = (c.r = this.rede.em(c.x, c.z)), casa = this.casa(c.predio), nominal = this.tensaoDe(c.x); const antes = c.v; c.w = 0; c.cap = casa.cap; c.fonte = null; c.v = 0; let quer = 0; const rua = casa.disj && r.v > 0.02;
    for (const a of c.ap) { a.src = null; a.q = 0; a.f = 0; a.quer = this.ligado(a.obj) && !this.queimado(a.obj) && !a.obj.quebrada && a.obj.tipo !== 'chuveiro'; if (a.quer) quer += a.w; }
    if (rua) { c.v = r.v; c.fonte = 'rede'; c.w = quer; for (const a of c.ap) { a.src = 'rede'; this.#render(a, nominal * r.v); } }
    const fontes = this.fontesDe(c); for (const f of c.usou || []) if (!fontes.includes(f)) f.por?.delete(c.id); c.usou = fontes; for (const f of fontes) { f.por ??= new Map(); f.por.delete(c.id); f.w = 0; for (const w of f.por.values()) f.w += w; }
    if (!rua && fontes.length) this.#porFontes(c, nominal, fontes);
    for (const a of c.ap) if (a.quer && !a.bivolt && a.q > this.b.aparelho.queima_acima) this.#queimar(a, 'tensao'); else if (a.quer && a.obj.transf && a.w > this.b.transformador_w && a.f > 0) { this.sim.mundo.mudar(a.obj, { transf: false }); this.#queimar(a, 'transformador'); }
    if ((antes > 0.02) !== (c.v > 0.02)) this.#mudouLuz(c, antes, r); if (antes !== c.v) this.luz.versao++;
  }
  #porFontes(c, nominal, fontes) {
    let sol = 0; for (const f of fontes) if (f.tipo === 'solar') sol += this.potenciaSolar(f.obj);
    for (const tipo of ['gerador', 'bateria', 'solar']) for (const f of fontes) {
      if (f.tipo !== tipo) continue; let teto = 0, volts = f.obj.tensao ?? nominal;
      if (tipo === 'gerador') { if (!f.obj.ligado || !(this.litros(f.obj) > 0)) continue; teto = f.obj.max_w > 0 ? f.obj.max_w : this.b.gerador.max_w; volts = this.tensaoDoGerador(f.obj); }
      else if (tipo === 'bateria') { if (!this.ligado(f.obj) || this.carga(f.obj) <= 0) continue; teto = this.b.bateria.max_w; }
      else { if (sol < 20) continue; teto = sol; volts = nominal; }
      let meu = 0; for (const a of c.ap) { if (a.src || !this.#serve(f, a, c)) continue; a.src = f; if (a.quer) meu += a.w; } f.por.set(c.id, meu); f.w += meu;
      const falta = tipo === 'solar' && f.w > teto ? Math.max(0.3, teto / f.w) : 1; for (const a of c.ap) if (a.src === f) this.#render(a, volts * falta);
      c.w += f.w; c.cap = teto; c.v = Math.max(c.v, volts / nominal > 1.2 ? 1 : falta); c.fonte ??= tipo; if (tipo === 'solar') break;
    }
  }
  potenciaSolar(o) { if (o.quebrada) return 0; const b = this.b.solar, cl = this.sim.clima.agora(o.x, o.z); if (o.k <= 0 && this.sim.mundo.coberto(o.x, o.z, o.k)) return 0; return b.w * limitar(cl.sol, 0, 1) * (1 - numero(o.sujeira, fixo(this.sim, 'po', o.id) * 0.8, 0, 1) * b.perde_sujo); }
  litros(o) { return numero(o.litros, fixo(this.sim, 'tanque', o.id) ** 2 * 0.5 * this.b.gerador.tanque_l, 0, this.b.gerador.tanque_l); }
  tensaoDoGerador(o) { return o.tensao ?? (fixo(this.sim, 'chave_v', o.id) < 0.5 ? 127 : 220); }
  capacidade(o) { return o.deCarro ? this.b.bateria.wh_carro : this.b.bateria.wh; }
  carga(o) { return numero(o.carga, fixo(this.sim, 'carga', o.id) * 0.4 * this.capacidade(o), 0, this.capacidade(o)); }
  // ---- o que os outros perguntam -------------------------------------------------------------------------------
  /** Tem luz naquele cômodo (pela rua, gerador, bateria ou painel)? */
  temEnergia(x, z, k) {
    x = Math.floor(x); z = Math.floor(z); const p = this.sim.mundo.predio(x, z, k); if (!p) return this.rede.em(x, z).v > 0.4; const c = this.#circuito(p); if (c.sujo) this.#calcular(c); if (c.fonte === 'rede') return c.v > 0.4; if (!c.fonte) return false;
    for (const f of this.fontesDe(c)) if ((f.tipo === 'gerador' ? f.obj.ligado && this.litros(f.obj) > 0 : f.tipo === 'bateria' ? this.ligado(f.obj) && this.carga(f.obj) > 0 : c.fonte === 'solar') && this.#serve(f, { obj: { x, z, k } }, c)) return true; return false;
  }
  /** Quanto o aparelho está rendendo agora: 0 (parado) a 1 (tensão certa). Meia fase e tensão errada dão valores no meio. */
  funcionando(o) { const a = this.ap.get(o.id); if (!a) return marca(this.sim, o, 'poste') ? this.luz.poste(o) : 0; if (!a.c) return 0; if (a.c.sujo) this.#calcular(a.c); return a.f; }
  /** Daria para usar agora se eu ligasse? Para chuveiro, bancada e ferramenta. 0 a 1. */
  renderia(o) { const a = this.ap.get(o.id); if (!a?.c || this.queimado(o) || o.quebrada) return 0; if (a.c.sujo) this.#calcular(a.c); return a.src ? (a.bivolt ? 1 : a.q > this.b.aparelho.queima_acima ? 0 : a.q >= 0.92 ? 1 : a.q * a.q) : 0; }
  /** Frio guardado dentro da geladeira ou freezer, 0 (temperatura do cômodo) a 1 (gelado). Segue frio por horas depois que a luz cai. */
  frio(o) {
    const m = this.sim.tempo.minutos; let g = this.frios[o.id]; if (!g) { const v0 = this.ligado(o) && !this.queimado(o) ? this.rede.fracao(o.x, o.z, Math.max(0, m - 600), m) : 0; g = this.frios[o.id] = { v: v0, m }; } const h = (m - g.m) / 60; if (h <= 0) return g.v;
    const f = h > 3 && this.funcionando(o) < 0.05 && this.ligado(o) && !this.queimado(o) && this.casaDoObjeto(o)?.disj ? this.rede.fracao(o.x, o.z, g.m, m) : this.funcionando(o); const taxa = f > 0.05 ? 1 / this.b.frio.esfria_h : 1 / (this.b.frio.esquenta_h[o.tipo] ?? 7); g.v = f + (g.v - f) * Math.exp(-taxa * h * (f > 0.05 ? 2 : 1)); g.m = m; return g.v;
  }
  casaDoObjeto(o) { const p = this.predioDe(o); return p ? this.casa(p) : null; }
  /** Fontes de luz acesas por perto: [{ x, y, z, cor: '#hex', alcance, forca 0..1, tipo: 'lampada'|'fogo'|'vela'|'poste'|'farol'|'lanterna'|'tela', ang?, abertura?, pisca? , id }]. A lista é reaproveitada: leia e não guarde. */
  luzes(x, z, raio) { return this.luz.perto(x, z, raio); }
  /** Claridade de 0 a 1 naquele ponto: sol, lua e lâmpadas. Usada pelos sentidos. */
  claridade(x, z, k) { return this.luz.claridade(x, z, k); }
  // ---- o tempo passando ----------------------------------------------------------------------------------------
  minuto(m) {
    const s = this.sim, sorte = s.sementes.para('energia'), b = this.b;
    for (const f of this.fontes.values()) if (f.tipo === 'gerador') this.#gerador(f, sorte);
    for (const c of this.circ.values()) {
      if (!c.ap.size && !c.fontes.size) { c.sujo = true; continue; } const r = this.rede.em(c.x, c.z); if (c.sujo || !c.r || r.v !== c.r.v || r.fase !== c.r.fase || c.fontes.size || this.casas[c.id]?.vem) this.#calcular(c);
      if (c.fontes.size) this.#guardarSol(c); if (c.v <= 0.02) continue; const casa = this.casa(c.predio);
      if (c.fonte === 'rede') { const carga = c.w / (casa.cap * Math.max(0.3, c.v)); if (carga > 1) this.#sobrecarga(c, casa, carga, sorte); else if (casa.sobre > 0) casa.sobre = Math.max(0, casa.sobre - 1); }
      if (r.v < b.aparelho.fraco_abaixo && c.fonte === 'rede') for (const a of c.ap) if (a.motor && a.quer && a.q < b.aparelho.fraco_abaixo && sorte.chance(b.aparelho.motor_fraco_queima_h / 60)) this.#queimar(a, 'fraca');
    }
    this.maquinas.minuto(); this.#curtos(sorte); if (this.ultima && !this.circ.has(this.ultima)) this.ultima = null;
  }
  hora() { for (const id in this.casas) if (!this.casas[id].alt && !this.circ.has(id)) delete this.casas[id]; const m = this.sim.tempo.minutos; for (const id in this.frios) { const o = this.sim.mundo.objetos.get(id); if (!o) { if (m - this.frios[id].m > 60 * 72) delete this.frios[id]; } else this.frio(o); } }
  dia() { for (const f of this.fontes.values()) { const o = f.obj; if (f.tipo === 'solar') { const cl = this.sim.clima.agora(o.x, o.z); const suja = this.b.solar.sujeira_dia[cl.umidade > 0.6 ? 'chuvosa' : 'seca'], lava = cl.molhado > 0.45 ? 1 - this.b.solar.chuva_lava : 1; this.sim.mundo.mudar(o, { sujeira: limitar(numero(o.sujeira, fixo(this.sim, 'po', o.id) * 0.8, 0, 1) * lava + suja, 0, 1) }); } else if (f.tipo === 'bateria' && o.carga > 0) this.sim.mundo.mudar(o, { carga: Math.max(0, o.carga * (1 - this.b.bateria.vaza_dia)) }); } }
  #gerador(f, sorte) {
    const o = f.obj, b = this.b.gerador, m = this.sim.mundo; if (!o.ligado) return; const gasta = ((b.litros_h_base + (b.litros_h_por_kw * f.w) / 1000) * (o.etanol ? b.etanol_mult : 1)) / 60; const resta = Math.max(0, this.litros(o) - gasta), cond = Math.max(0, numero(o.cond, 0.35 + fixo(this.sim, 'ger', o.id) * 0.6, 0, 1) - b.desgaste_h / 60);
    m.mudar(o, { litros: resta, cond }); const c = m.comodo(o.x, o.z, o.k); if (c) this.sim.ambiente.soltarFumaca(c, b.fumaca, b.co);
    if (resta <= 0) return this.#pararGerador(o, 'seco'); if (f.w > (o.max_w > 0 ? o.max_w : b.max_w)) { if (sorte.chance(0.35)) m.mudar(o, { cond: Math.max(0, cond - 0.08) }); return this.#pararGerador(o, 'peso'); } if (cond < 0.2 && sorte.chance((0.2 - cond) * 0.12)) return this.#pararGerador(o, 'velho');
    if (f.alvo && f.alvo.fonte === 'rede') { if (sorte.chance(0.5)) { m.mudar(o, { ligado: false, queimado: true }); if (this.#ouve(o, 30)) aviso(this.sim, 'infra.gerador.retorno', null, 'ruim'); this.sim.fogo.acender(o.x, o.z, o.k, 0.35, 'curto'); } }
  }
  #pararGerador(o, motivo) { this.sim.mundo.mudar(o, { ligado: false }); if (this.#ouve(o, 34)) frase(this.sim, `infra.gerador.parou_${motivo}`); }
  #ouve(o, d) { return Math.hypot(o.x - this.sim.jogador.x, o.z - this.sim.jogador.z) < d; }
  /** Painel enche bateria; aparelho esvazia. Uma vez por minuto de jogo. */
  #guardarSol(c) {
    let sol = 0, gasto = 0, baterias = 0; for (const f of c.fontes) { if (f.tipo === 'solar') sol += this.potenciaSolar(f.obj); else if (f.tipo === 'bateria') { gasto += f.w; baterias++; } else if (f.obj.ligado && f.w < (f.obj.max_w > 0 ? f.obj.max_w : this.b.gerador.max_w)) sol += Math.min(this.b.bateria.carga_max_w, (f.obj.max_w > 0 ? f.obj.max_w : this.b.gerador.max_w) - f.w) * 0.7; } if (!baterias) return;
    if (c.fonte === 'rede') { sol += this.b.bateria.carga_max_w * 0.6; gasto = 0; }
    for (const f of c.fontes) { if (f.tipo !== 'bateria') continue; const max = this.capacidade(f.obj), antes = this.carga(f.obj); const nova = limitar(antes + (Math.min(sol / baterias, this.b.bateria.carga_max_w) - f.w) / 60, 0, max); if (Math.abs(nova - antes) > 0.01) this.sim.mundo.mudar(f.obj, { carga: nova }); if (nova <= 0 && antes > 0) { c.sujo = true; if (this.#ouve(f.obj, 20)) frase(this.sim, 'infra.bateria.acabou'); } }
  }
  #sobrecarga(c, casa, carga, sorte) {
    const b = this.b.sobrecarga; if (casa.ponte) { casa.alt = true; if (sorte.chance(b.curto_por_min * b.ponte_mult * (carga - 0.8) * (1.4 - casa.fiacao))) this.#curto(c, null, sorte); return; }
    casa.sobre = (casa.sobre || 0) + 1; casa.alt = true; if (carga >= b.na_hora || casa.sobre >= b.tolera_min) { this.mudarCasa(c.predio, { disj: false, sobre: 0 }); this.#calcular(c); if (this.#dentro(c)) { frase(this.sim, 'infra.disjuntor.caiu'); barulho(this.sim, 'tranca', { x: c.x, z: c.z, k: 0 }, null); } } else if (sorte.chance(b.curto_por_min * (1.2 - casa.fiacao))) this.#curto(c, null, sorte);
  }
  #dentro(c) { const j = this.sim.jogador, p = c.predio; return j.x > p.x0 - 4 && j.x < p.x1 + 4 && j.z > p.z0 - 4 && j.z < p.z1 + 4; }
  /** Fio velho, goteira em cima da luz, aparelho amassado: é daí que sai o curto. */
  #curtos(sorte) {
    const b = this.b.curto; for (const c of this.circ.values()) { if (c.v <= 0.3 || c.fonte === 'solar' || !c.ap.size) continue; const casa = this.casa(c.predio); let p = (b.por_hora * (1.3 - casa.fiacao)) / 60, pior = null; for (const a of c.ap) { if (!a.quer || a.f <= 0) continue; const d = (a.obj.vida ?? 1e9) < movel(this.sim, a.obj).vida * 0.4 ? b.aparelho_ruim / 60 : 0; const g = this.sim.ambiente.goteiraEm(a.obj.x, a.obj.z, a.obj.k) * (b.goteira / 60); if (d + g > 0 && (!pior || d + g > pior.p)) pior = { a, p: d + g }; p += d + g; } if (sorte.chance(p)) this.#curto(c, pior?.a, sorte); }
  }
  #curto(c, a, sorte) {
    if (!a) { const l = [...c.ap].filter((x) => x.obj.tipo !== 'chuveiro'); if (!l.length) return; a = sorte.um(l); } const casa = this.casa(c.predio), o = a.obj; const tinhaPonte = casa.ponte; this.mudarCasa(c.predio, { disj: tinhaPonte, fiacao: Math.max(0.05, casa.fiacao - 0.12) }); this.sim.mundo.mudar(o, { queimado: true, ligado: false });
    if (this.#dentro(c)) { frase(this.sim, 'infra.curto', null, 'medo'); this.sim.mente.abalar({ panico: 0.12, motivo: 'infra.causa.curto' }); } barulho(this.sim, 'vidro', o, o, { alcance: 12 });
    if (sorte.chance(tinhaPonte ? this.b.curto.incendio_com_ponte : this.b.curto.incendio * (1.3 - casa.fiacao))) this.sim.fogo.acender(o.x, o.z, o.k, 0.45, 'curto');
  }
  #queimar(a, motivo) {
    const o = a.obj; a.f = 0; a.quer = false; this.sim.mundo.mudar(o, { queimado: true, ligado: false }); const lampada = marca(this.sim, o, 'luz'); if (this.#ouve(o, 14)) aviso(this.sim, lampada ? 'infra.queimou.lampada' : `infra.queimou.${motivo}`, { nome: this.sim.dados.moveis[o.tipo] ? this.nome(o) : '' }, 'ruim');
    barulho(this.sim, 'vidro', o, o, { alcance: lampada ? 7 : 4 }); if (!lampada && this.sim.sementes.para('energia').chance(this.b.aparelho.incendio_ao_queimar)) this.sim.fogo.acender(o.x, o.z, o.k, 0.3, 'aparelho'); else { const c = this.sim.mundo.comodo(o.x, o.z, o.k); if (c) this.sim.ambiente.soltarFumaca(c, 0.03, 0); }
  }
  #mudouLuz(c, antes, r) {
    if (this.sim.carregando || !this.#dentro(c) || !c.ap.size) return; const m = this.sim.tempo.minutos, id = c.v > 0.02 ? (r.fase === 'voltou' ? 'voltou' : 'acendeu') : r.v > 0.02 || c.fontes.size ? null : r.fase === 'apagada' && !r.corte ? 'acabou' : 'caiu'; if (!id || this.vistos[id] > m - 90) return; this.vistos[id] = m;
    frase(this.sim, `infra.luz.${id}`, null, id === 'voltou' || id === 'acabou' ? 'medo' : 'mundo'); if (id === 'voltou') this.sim.mente.abalar({ panico: 0.08, motivo: 'infra.causa.luz_voltou' });
  }
  /** Raio perto de poste ou transformador: o bairro apaga e o que estava ligado pode queimar. */
  #raio({ x, z }) {
    if (!(this.rede.em(x, z).v > 0)) return; const m = this.sim.mundo; if (!m.pronto(x, z)) return; let poste = null, dist = this.b.raio_alcance_m; for (const l of this.luz.fixas.values()) if (marca(this.sim, l.obj, 'poste')) { const d = Math.hypot(l.obj.x - x, l.obj.z - z); if (d < dist) { dist = d; poste = l.obj; } } if (!poste) return;
    const sorte = this.sim.sementes.para('energia'), cal = this.rede.calendario(this.sim.clima.macro(x)), agora = this.sim.tempo.minutos; if (!sorte.chance(1 - dist / this.b.raio_alcance_m)) return; const bairro = this.rede.bairro(poste.x, poste.z);
    for (const c of this.circ.values()) if (this.rede.bairro(c.x, c.z) === bairro && c.fonte === 'rede') for (const a of [...c.ap]) if (a.quer && sorte.chance(this.b.raio_queima)) this.#queimar(a, 'raio');
    this.rede.cortar(poste.x, poste.z, agora > cal.pisca ? 1e9 : agora + sorte.entre(...this.b.raio_corta_d) * 1440); for (const c of this.circ.values()) c.sujo = true; this.luz.versao++;
    m.mudar(poste, { queimado: true }); barulho(this.sim, 'explosao', poste, poste, { alcance: 110 }); if (this.#ouve(poste, 160)) frase(this.sim, 'infra.transformador_estourou', null, 'medo');
  }
  /** Corpo tomando choque. forca 0 a 1. */
  choque(ser, forca, motivo) {
    const b = this.b.choque, s = this.sim; if (ser === s.jogador) { if (!ser.vivo) return; forca *= Math.max(0.2, 1 + (s.habilidades.efeito?.('choque') || 0)); s.acoes.cancelar('choque'); s.saude.ferir(ser, { tipo: 'queimadura', gravidade: b.gravidade * forca, origem: 'choque', parte: motivo === 'agua' ? 'pe_d' : 'mao_d' }); s.mente.abalar({ panico: 0.2 * forca, motivo: 'infra.causa.choque' }); ser.fazer('tremer', 0.9); if (s.jogador.dormindo) s.sono.perturbar(1, 'choque'); frase(s, 'infra.choque', null, 'corpo'); }
    else { if (ser.pose) ser.pose = { acao: 'tremer', t: 0, dur: 0.9 }; if (s.serenados.lista.includes(ser)) s.serenados.ferir(ser, { parte: 'tronco', dano: b.dano_serenado * forca * (motivo === 'cerca' ? this.b.cerca.dano / b.dano_serenado : 1), tipo: 'fogo', dx: 0, dz: 0, de: null, arma: 'choque' }); }
    barulho(s, 'vidro', { x: ser.x, z: ser.z, k: ser.k }, null, { alcance: 8 });
  }
  /** Água no nível da tomada com o quadro ligado: ou o disjuntor cai, ou a poça vira armadilha para quem pisar. */
  #poca(dt) {
    if ((this.cont.choque -= dt) > 0) return; this.cont.choque = this.b.choque.cada_s; const s = this.sim, fundo = this.b.choque.agua_cm / 100; const olhar = (ser) => { if (s.agua.nivel(ser.x, ser.z, ser.k) < fundo) return; const p = s.mundo.predio(ser.x, ser.z, ser.k), c = p && this.circ.get(p.id); if (!c || c.v < 0.3) return; const casa = this.casa(p); if (c.fonte === 'rede' && !casa.ponte) { this.mudarCasa(p, { disj: false }); if (ser === s.jogador) frase(s, 'infra.disjuntor.agua', null, 'medo'); return; } this.choque(ser, 0.7, 'agua'); };
    if (s.jogador.vivo) olhar(s.jogador); for (const z of s.serenados.lista) if (z.vivo && z.k < 1) olhar(z);
  }
  passo(dt) {
    const j = this.sim.jogador; this.luz.passo(dt); this.maquinas.passo(dt); this.#poca(dt);
    if ((this.cont.gerador -= dt) <= 0) { this.cont.gerador = this.b.gerador.som_cada_s; for (const f of this.fontes.values()) if (f.tipo === 'gerador' && f.obj.ligado) barulho(this.sim, 'gerador', f.obj); }
    if ((this.cont.tela -= dt) <= 0) { this.cont.tela = 6; for (const o of this.telas) if (Math.abs(o.x - j.x) < 60 && Math.abs(o.z - j.z) < 60 && this.funcionando(o) > 0.2) barulho(this.sim, 'radio', o); }
    const p = this.sim.mundo.predio(j.x, j.z, j.k); if (p && this.ultima !== p.id) { this.ultima = p.id; const c = this.#circuito(p); if (c.sujo) this.#calcular(c); }
  }
  reindexar(o) { this.#entrar(o); this.luz.versao++; }
  nome(o) { return this.luz.nome(o); }
  /** Prédio mais perto de um ponto, até d metros: { predio, dist, x, z } */
  predioPerto(x, z, d, fora) { let melhor = null; for (const s of this.sim.mundo.setores.values()) { if (x < s.x0 - d || z < s.z0 - d || x > s.x0 + TAM + d || z > s.z0 + TAM + d) continue; for (const p of s.predios) { if (p === fora) continue; const px = limitar(x, p.x0 + 0.5, p.x1 - 0.5), pz = limitar(z, p.z0 + 0.5, p.z1 - 0.5), n = Math.hypot(px - x, pz - z); if (n <= d && (!melhor || n < melhor.dist)) melhor = { predio: p, dist: n, x: Math.floor(px), z: Math.floor(pz) }; } } return melhor; }
  /** O que a pessoa consegue saber da luz dali: { frases, rede, volts, watts, max, disjuntor, ponte, fonte, tem, fontes: [{ id, tipo, nome, frase, parte }], aparelhos: [{ id, nome, ligado, queimado, rende, watts }] } */
  quadro(x, z, k = this.sim.jogador.k) {
    const p = this.sim.mundo.predio(x, z, k), r = this.rede.em(x, z), frases = [this.luz.texto(`infra.rede.${r.queda ? 'queda' : r.fase}`)]; const q = { frases, rede: r.v > 0.02, fase: r.fase, volts: Math.round(this.tensaoDe(x) * r.v), watts: 0, max: 0, disjuntor: null, ponte: false, fonte: null, tem: r.v > 0.4, fontes: [], aparelhos: [] }; if (!p) return q;
    const c = this.#circuito(p), casa = this.casa(p); if (c.sujo) this.#calcular(c); Object.assign(q, { tem: c.v > 0.4, watts: Math.round(c.w), max: Math.round(c.cap), disjuntor: casa.disj, ponte: casa.ponte, fonte: c.fonte }); if (!casa.disj) frases.push(this.luz.texto('infra.quadro.desarmado')); if (casa.ponte) frases.push(this.luz.texto('infra.quadro.ponte')); if (casa.fiacao < 0.35) frases.push(this.luz.texto('infra.quadro.fiacao_ruim')); if (c.cap && c.w > c.cap * 0.85) frases.push(this.luz.texto('infra.quadro.no_limite'));
    if (casa.vem) frases.push(this.luz.texto('infra.quadro.vem_fio')); for (const f of this.fontesDe(c)) { const o = f.obj; const parte = f.tipo === 'gerador' ? this.litros(o) / this.b.gerador.tanque_l : f.tipo === 'bateria' ? this.carga(o) / this.capacidade(o) : this.potenciaSolar(o) / this.b.solar.w; q.fontes.push({ id: o.id, tipo: f.tipo, nome: this.nome(o), parte, watts: Math.round(f.w), ligado: f.tipo === 'solar' ? parte > 0.05 : this.ligado(o), frase: this.luz.texto(`infra.fonte.${f.tipo}.${parte < 0.05 ? 0 : parte < 0.35 ? 1 : parte < 0.75 ? 2 : 3}`) }); }
    for (const a of c.ap) if (Math.abs(a.obj.k - k) <= 0) q.aparelhos.push({ id: a.obj.id, nome: this.nome(a.obj), ligado: this.ligado(a.obj), queimado: this.queimado(a.obj), rende: a.f, watts: a.w, volts: a.bivolt ? 0 : a.volt }); return q;
  }
  salvar() { const casas = {}; for (const [id, c] of Object.entries(this.casas)) if (c.alt) casas[id] = { disj: c.disj, ponte: c.ponte, cap: c.cap, fiacao: c.fiacao, sobre: c.sobre || 0, ...(c.vem ? { vem: c.vem } : {}) }; return { casas, frios: this.frios, cortes: this.rede.salvar(), vistos: this.vistos }; }
  carregar(d) {
    this.casas = {}; this.frios = {}; this.vistos = {}; if (!d || typeof d !== 'object') return; for (const [id, c] of Object.entries(d.casas || {})) if (c && typeof c === 'object') this.casas[id] = { disj: !!c.disj, ponte: !!c.ponte, cap: numero(c.cap, this.b.casa.cap_w[1], 500, 1e6), fiacao: numero(c.fiacao, 0.6, 0, 1), sobre: numero(c.sobre, 0, 0, 1e4), alt: true, ...(c.vem && c.vem.predio !== undefined && ['x', 'z', 'k', 'dx', 'dz', 'dk', 'fios'].every((q) => Number.isFinite(c.vem[q])) ? { vem: c.vem } : {}) };
    for (const [id, f] of Object.entries(d.frios || {})) if (f && Number.isFinite(f.v) && Number.isFinite(f.m)) this.frios[id] = { v: limitar(f.v, 0, 1), m: Math.min(f.m, this.sim.tempo.minutos) }; for (const [id, m] of Object.entries(d.vistos || {})) if (Number.isFinite(m)) this.vistos[id] = m; this.rede.carregar(d.cortes); for (const c of this.circ.values()) c.sujo = true; this.luz.versao++;
  }
}
