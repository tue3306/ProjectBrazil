// Sangue, ferida, comida quente, cadáver, fumaça e corpo sujo no vento. O vento leva, a chuva lava, a porta fechada segura.
//   em(x, z, k, tipos?, exceto?) → { forca 0..1, x, z, k, tipo } do cheiro mais forte ali. Sem tipos: só o que atrai serenado (sangue, ferida, comida, gente). tipos: 'todos', um id ou lista de ids. exceto: ser que não conta
//   soltar({ tipo, x, z, k, forca 0..1, minutos? (meia-vida) }) → quem cozinha, sangra ou queima põe cheiro no mundo
//   rastroEm(x, z, k) → a pegada mais fresca do jogador ao alcance do faro: lama e mato guardam, asfalto quase não, água corta
//   percebe() → o que o nariz do jogador diz agora; fedorEm(x, z, k) → 0..1 de carne podre
import { Sistema } from './sistema.js';
import { limitar, misturar, degrauSuave } from '../core/contas.js';
import { PAREDE, PISOS, DX, DZ, OPOSTO } from '../world/tabelas.js';
import { t } from '../core/texto.js';
import { ladoDe } from './clima_sinais.js';
const NADA = Object.freeze({ forca: 0, x: 0, z: 0, k: 0, tipo: null }), G = 36, DIA = 1440, TIPOS = ['sangue', 'ferida', 'comida', 'cadaver', 'fumaca', 'corpo', 'lixo'];
const PASSA = new Set([PAREDE.nada, PAREDE.vao, PAREDE.quebrada, PAREDE.cobogo, PAREDE.grade, PAREDE.mureta, PAREDE.guarda_corpo, PAREDE.cerca]);

export class Cheiro extends Sistema {
  constructor(sim) { super(sim); this.b = sim.dados['balance/clima'].cheiro; this.atrai = new Set(this.b.atrai); this.fontes = []; this.corpos = new Map(); this.mortes = {}; this.vivos = []; this.fumos = []; this.grade = new Map(); this.guarda = new Map(); this.balde = -1; this.vaos = new Map(); this.versaoVaos = -1; this.falou = {}; this.rastro = []; this.andou = null; const r = this.b.rastro; this.guardaRastro = PISOS.map((n) => r.pisos[n] ?? r.piso); }
  ligar() {
    const { eventos, dados } = this.sim, cadaver = (o) => dados.moveis[o.tipo]?.marcas?.includes('cadaver');
    eventos.em('setor:entrou', ({ setor }) => { for (const id of setor.ids) { const o = this.sim.mundo.objetos.get(id); if (o && cadaver(o)) this.corpos.set(o.id, o); } }); eventos.em('setor:saindo', ({ setor }) => { for (const id of setor.ids) this.corpos.delete(id); });
    eventos.em('objeto:novo', ({ obj }) => { if (cadaver(obj)) { this.corpos.set(obj.id, obj); this.mortes[obj.id] ??= this.sim.tempo.minutos; } else if (obj.tipo === 'poca_sangue') this.soltar({ tipo: 'sangue', x: obj.x + 0.5, z: obj.z + 0.5, k: obj.k, forca: 0.7 }); });
    eventos.em('objeto:saiu', ({ obj }) => { this.corpos.delete(obj.id); delete this.mortes[obj.id]; });
    eventos.em('sangue', (e) => { if (!e.ser?.serenado && e.qtd > 0.02) this.soltar({ tipo: 'sangue', x: e.x, z: e.z, k: e.k ?? 0, forca: limitar(0.25 + e.qtd * 0.75, 0, 1) }); });
    eventos.em('morte', ({ ser }) => { if (ser && Number.isFinite(ser.x)) this.soltar(ser.serenado ? { tipo: 'cadaver', x: ser.x, z: ser.z, k: ser.k, forca: 0.5, minutos: DIA } : { tipo: 'sangue', x: ser.x, z: ser.z, k: ser.k, forca: 1 }); });
    eventos.em('explosao', (e) => this.soltar({ tipo: 'fumaca', x: e.x, z: e.z, k: e.k ?? 0, forca: limitar(e.forca ?? 0.8, 0.3, 1), minutos: 40 }));
  }
  get #peso() { const o = this.sim.opcoes.cheiro ?? 'completo'; return o === 'desligado' ? 0 : o === 'sutil' ? this.b.sutil : 1; }

  // ---- pôr cheiro no mundo -------------------------------------------------------------------------------------
  /** { tipo, x, z, k, forca 0..1, minutos? (tempo para cair à metade) }. Junta com o que já houver do mesmo tipo a até 2 m. */
  soltar({ tipo, x, z, k = 0, forca = 1, minutos }) {
    if (!this.b.alcance[tipo] || !(forca > 0) || !Number.isFinite(x) || !Number.isFinite(z)) return null; const agora = this.sim.tempo.minutos, meia = minutos ?? this.b.meia_vida_min[tipo] ?? 60, j2 = this.b.junta_m ** 2; forca = Math.min(1, forca);
    for (const f of this.fontes) if (f.tipo === tipo && f.k === k && (f.x - x) ** 2 + (f.z - z) ** 2 < j2) { const v = this.#agora(f, agora); if (forca >= v * 0.8) { f.x = x; f.z = z; } f.forca = Math.min(1, Math.max(v, forca) + Math.min(v, forca) * 0.25); f.em = agora; f.meia = Math.max(meia, f.meia * 0.5); return f; }
    if (this.fontes.length >= this.b.max_fontes) { let pior = 0, menor = Infinity; for (let i = 0; i < this.fontes.length; i++) { const v = this.#agora(this.fontes[i], agora); if (v < menor) { menor = v; pior = i; } } this.fontes.splice(pior, 1); }
    const f = { tipo, x, z, k, forca, em: agora, meia }; this.fontes.push(f); this.balde = -1; return f;
  }
  #agora(f, agora) { return f.forca * 0.5 ** ((agora - f.em) / f.meia); }
  /** Quanto fede um corpo parado: nada na primeira hora, cheio em dia e meio, osso em três semanas. Calor apressa. */
  #podre(o) {
    const c = this.b.cadaver_dias; if (o.tipo === 'ossada') return this.b.ossada; const morreu = this.mortes[o.id], pressa = limitar(1 + this.b.cadaver_calor * (this.sim.clima.temperaturaEm(o.x, o.z, o.k) - 22), 0.4, 1.9), dias = morreu === undefined ? (o.estado === 'novo' ? 0.6 : 2) + (this.sim.tempo.minutos / DIA) * 0.6 : ((this.sim.tempo.minutos - morreu) / DIA) * pressa;
    const v = degrauSuave(c.comeca, c.cheio, dias) * misturar(1, this.b.ossada, degrauSuave(c.some * 0.4, c.some, dias)); return (o.tipo === 'corpo_ensacado' ? v * this.b.ensacado : o.tipo === 'corpo_animal' ? v * 0.7 : v);
  }
  /** O caminho do jogador fica no chão: uma pegada a cada poucos metros, com a força que aquele piso segura. */
  passo() {
    const j = this.sim.jogador, r = this.b.rastro, a = this.andou; if (!j.vivo || j.veiculo || j.dormindo) { this.andou = null; return; } if (a && a.k === j.k && (a.x - j.x) ** 2 + (a.z - j.z) ** 2 < r.cada_m ** 2) return; this.andou = { x: j.x, z: j.z, k: j.k };
    const piso = this.guardaRastro[this.sim.mundo.piso(j.x, j.z, j.k)] ?? r.piso, forca = piso * (r.limpo + (1 - r.limpo) * limitar(this.sim.corpo.odor?.() || 0, 0, 1)) * (this.sim.serenados.disfarcado?.() ? 0.1 : 1); if (forca < this.b.minimo) return;
    this.rastro.push({ x: j.x, z: j.z, k: j.k, forca, em: this.sim.tempo.minutos, meia: r.meia_min }); if (this.rastro.length > r.max) this.rastro.shift();
  }
  /** A pegada mais nova que ainda cheira perto dali, ou nada. Quem segue vai de pegada em pegada; onde houve água, o fio se perde. */
  rastroEm(x, z, k = 0) {
    const peso = this.#peso, r = this.b.rastro, l = this.rastro; if (!peso || !l.length) return NADA; const agora = this.sim.tempo.minutos;
    for (let i = l.length - 1; i >= 0; i--) { const f = l[i], d = Math.hypot(f.x - x, f.z - z), v = this.#agora(f, agora); if (Math.abs(f.k - k) > 1 || v < this.b.minimo || d > r.alcance * peso * (0.4 + 0.6 * v)) continue; return d < r.perto_m ? NADA : { forca: v * r.forca, x: f.x, z: f.z, k: f.k, tipo: 'rastro' }; } return NADA;
  }
  minuto() {
    if (this.rastro.length) { const r = this.b.rastro, m = this.sim.tempo.minutos; this.rastro = this.rastro.filter((f) => { const c = this.sim.clima.chuvaEm(f.x, f.z, f.k); if (c) f.forca *= 1 - r.chuva * c; return this.#agora(f, m) >= this.b.minimo; }); }
    const { clima, tempo, jogador: j, npcs, habilidades } = this.sim, b = this.b, agora = tempo.minutos; let n = 0;
    for (const f of this.fontes) { const chuva = clima.chuvaEm(f.x, f.z, f.k); if (chuva) f.forca *= 1 - Math.min(0.9, b.lava_por_min * chuva * (f.tipo === 'cadaver' ? 0.3 : 1)); if (this.#agora(f, agora) >= b.minimo) this.fontes[n++] = f; } this.fontes.length = n;
    this.vivos.length = 0; this.#gente(j, 1 + (habilidades.efeito?.('cheiro') || 0), this.sim.serenados.disfarcado?.() ? 0.1 : 1); for (const p of npcs.lista) if (p.vivo !== false) this.#gente(p, 1, 1); this.balde = -1; this.#sentir();
  }
  /** Ferida aberta e corpo sujo de sangue e suor. */
  #gente(s, fator, disfarce) {
    if (!s.vivo) return; const b = this.b, sangra = limitar(this.sim.saude.sangrando?.(s) || 0, 0, 1), a = s.aparencia || {}; if (sangra > 0.02) this.vivos.push({ tipo: 'ferida', ser: s, forca: limitar(0.45 + sangra, 0, 1) * (disfarce < 1 ? 0.6 : 1) });
    const lava = this.sim.clima.chuvaEm(s.x, s.z, s.k), pele = (a.sujeira || 0) * b.corpo_sujeira + (a.sangue || 0) * b.corpo_sangue, meu = s === this.sim.jogador ? this.sim.corpo.odor?.() || 0 : 0;      // o corpo já soma suor, roupa suja e fumo
    const sujo = limitar(Math.max(pele, meu) * fator * (1 - 0.6 * lava), 0, 1) * disfarce; if (sujo > 0.08) this.vivos.push({ tipo: 'corpo', ser: s, forca: sujo });
  }

  // ---- sentir --------------------------------------------------------------------------------------------------
  #preparar() {
    const v = Math.floor(this.sim.segundos / this.b.guarda_s); if (v === this.balde) return; this.balde = v; this.guarda.clear(); this.grade.clear(); const agora = this.sim.tempo.minutos, por = (tipo, x, z, k, forca, ser) => { if (forca < this.b.minimo) return; const c = Math.floor(x / G) * 4096 + Math.floor(z / G); let l = this.grade.get(c); if (!l) this.grade.set(c, (l = [])); l.push({ tipo, x, z, k, forca, ser, comodo: this.sim.mundo.comodo(x, z, k) }); };
    for (const f of this.fontes) por(f.tipo, f.x, f.z, f.k, this.#agora(f, agora), null); for (const s of this.vivos) por(s.tipo, s.ser.x, s.ser.z, s.ser.k, s.forca, s.ser); for (const o of this.corpos.values()) { const p = this.#podre(o); if (p >= this.b.minimo) por('cadaver', o.x + 0.5, o.z + 0.5, o.k, p, null); }
    this.fumos.length = 0; const focos = this.sim.fogo.focos || []; for (let i = 0; i < focos.length; i++) { const q = focos[i], a = this.fumos.find((f) => Math.abs(f.x - q.x) < 8 && Math.abs(f.z - q.z) < 8 && f.k === q.k); if (a) a.forca = Math.min(1, a.forca + (q.forca ?? 0.5) * 0.1); else if (this.fumos.length < 24) this.fumos.push({ tipo: 'fumaca', x: q.x + 0.5, z: q.z + 0.5, k: q.k, forca: 0.35 + 0.4 * (q.forca ?? 0.5), ser: null, comodo: this.sim.mundo.comodo(q.x, q.z, q.k) }); }
  }
  /** Quanto o ar de um cômodo troca com o resto: porta fechada segura quase tudo. Relembrado enquanto nada muda de lugar. */
  vazao(c) {
    if (!c) return 1; const m = this.sim.mundo, b = this.b; if (this.versaoVaos !== m.versao) { this.versaoVaos = m.versao; this.vaos.clear(); } let v = this.vaos.get(c); if (v !== undefined) return v; v = b.porta_fechada;
    const olhar = (x, z, l) => { const xn = x + DX[l], zn = z + DZ[l], kn = m.camadaPerto(xn, zn, m.altura(x, z, c.k)), t1 = m.parede(x, z, c.k, l), t2 = kn === -99 ? 0 : m.parede(xn, zn, kn, OPOSTO[l]), p = t1 || t2; if (kn !== -99 && m.comodo(xn, zn, kn) === c) return; if (PASSA.has(p) && (kn !== -99 || p === PAREDE.nada)) { v = Math.max(v, 0.9); return; } if (p !== PAREDE.porta && p !== PAREDE.portao && p !== PAREDE.janela) return; const o = m.abertura(x, z, c.k, l), livre = o && (o.aberta || o.quebrada) && (o.tabuas || 0) < 3; if (p === PAREDE.janela) { if (livre) v = Math.max(v, b.janela_aberta); } else if (!o || livre || p === PAREDE.portao) v = Math.max(v, b.porta_aberta); };
    for (let x = c.x0; x < c.x1; x++) { olhar(x, c.z0, 0); olhar(x, c.z1 - 1, 2); } for (let z = c.z0; z < c.z1; z++) { olhar(c.x0, z, 3); olhar(c.x1 - 1, z, 1); } this.vaos.set(c, v); return v;
  }
  /** Força de uma fonte num ponto, 0..1. */
  #chega(f, x, z, k, c, tempo, peso) {
    const b = this.b, dx = x - f.x, dz = z - f.z; let d = Math.hypot(dx, dz), passa = 1; if (f.comodo !== c) passa = this.vazao(f.comodo) * this.vazao(c); if (f.k !== k) { passa *= f.comodo || c ? b.laje ** Math.abs(f.k - k) : 0.8; d += Math.abs(f.k - k) * 3; }
    if (f.comodo === c && c) d *= 0.8; else { if (d > 0.5) { const w = tempo.vento.forca * b.vento, cos = (tempo.vento.x * dx + tempo.vento.z * dz) / d; d *= cos > 0 ? 1 - w * 0.55 * cos : 1 - w * b.contra_vento * cos; } }
    let alc = b.alcance[f.tipo] * (0.4 + 0.6 * f.forca) * peso * (1 + b.umido * (tempo.umidade - 0.5)) * (0.35 + 0.65 * passa); if (!f.comodo && f.k >= 0) alc *= 1 - b.chuva * tempo.chuva; return d >= alc ? 0 : limitar((1 - d / alc) * passa * (0.35 + 0.65 * f.forca), 0, 1);
  }
  /** Intensidade 0..1 e de onde vem: { forca, x, z, k, tipo }. Sem tipos, só o que chama serenado. */
  em(x, z, k = 0, tipos, exceto) {
    const peso = this.#peso; if (!peso) return NADA; this.#preparar(); if (!this.grade.size && !this.fumos.length) return NADA; const simples = tipos === undefined && !exceto, ch = simples ? (Math.floor(x) + Math.floor(z) * 8192) * 16 + k + 2 : 0; if (simples) { const g = this.guarda.get(ch); if (g) return g; }
    const { mundo, clima } = this.sim, c = mundo.comodo(x, z, k), tempo = clima.agora(x, z), cx = Math.floor(x / G), cz = Math.floor(z / G); let melhor = null, maior = this.b.minimo, morto = 0;
    const serve = (f) => (tipos === undefined ? this.atrai.has(f.tipo) : tipos === 'todos' || tipos === f.tipo || (Array.isArray(tipos) && tipos.includes(f.tipo)));
    for (let a = cx - 1; a <= cx + 1; a++) for (let e = cz - 1; e <= cz + 1; e++) { const l = this.grade.get(a * 4096 + e); if (!l) continue; for (let i = 0; i < l.length; i++) { const f = l[i]; if (exceto && f.ser === exceto) continue; const s = serve(f); if (!s && (f.tipo !== 'cadaver' || tipos !== undefined)) continue; const v = this.#chega(f, x, z, k, c, tempo, peso); if (!s) { if (v > morto) morto = v; } else if (v > maior) { maior = v; melhor = f; } } }
    for (let i = 0; i < this.fumos.length; i++) { const f = this.fumos[i]; if (!serve(f)) continue; const v = this.#chega(f, x, z, k, c, tempo, peso); if (v > maior) { maior = v; melhor = f; } }
    // carne podre por perto confunde o faro
    const r = melhor ? { forca: maior * (1 - this.b.cadaver_encobre * morto), x: melhor.x, z: melhor.z, k: melhor.k, tipo: melhor.tipo } : NADA; if (simples) this.guarda.set(ch, r); return r;
  }
  /** Carne podre no ar, 0..1: enjoo, conforto do lugar e urubu. */
  fedorEm(x, z, k = 0) { return this.em(x, z, k, 'cadaver').forca; }
  /** O que o nariz da pessoa diz agora, do mais forte para o mais fraco: [{ tipo, forca, dx, dz (para onde está) }]. O próprio cheiro vem com tipo 'proprio'. */
  percebe() {
    const j = this.sim.jogador, l = [], faro = Math.max(0.2, 1 + (this.sim.habilidades.efeito?.('olfato') || 0)); for (const tipo of TIPOS) { const e = this.em(j.x, j.z, j.k, tipo, j), f = limitar(e.forca * faro, 0, 1); if (f < this.b.sentir) continue; const d = Math.hypot(e.x - j.x, e.z - j.z) || 1; l.push({ tipo, forca: f, dx: (e.x - j.x) / d, dz: (e.z - j.z) / d }); }
    const meu = this.vivos.find((v) => v.ser === j && v.tipo === 'corpo'); if (meu && meu.forca > 0.6 && this.#peso) l.push({ tipo: 'proprio', forca: meu.forca, dx: 0, dz: 0 }); return l.sort((a, b) => b.forca - a.forca);
  }
  #sentir() {
    const { jogador: j, tempo, eventos } = this.sim; if (!j.vivo || j.dormindo || tempo.minutos % 3 || !this.#peso || tempo.minutos - (this.falou.ultima ?? -1e9) < 25) return; let p = null, rumo = 0;
    for (const q of this.percebe()) { rumo = Math.round(Math.atan2(q.dx, q.dz) / (Math.PI / 4)); const igual = this.falou[`rumo_${q.tipo}`] === rumo; if (tempo.minutos - (this.falou[q.tipo] ?? -1e9) >= (igual ? this.b.frase_igual_min : this.b.frase_cada_min)) { p = q; break; } } if (!p) return;              // o mesmo cheiro do mesmo lado, o nariz já acostumou
    this.falou[p.tipo] = this.falou.ultima = tempo.minutos; this.falou[`rumo_${p.tipo}`] = rumo; eventos.emitir('frase', { texto: t(`clima.cheiro.${p.tipo}`, { lado: t(`clima.lado.${ladoDe(-p.dx, -p.dz)}`) }), tom: p.tipo === 'proprio' ? 'corpo' : 'mundo' });
  }
  salvar() { return { rastro: this.rastro, fontes: this.fontes, mortes: this.mortes, falou: this.falou }; }
  carregar(d) {
    const n = Number.isFinite; this.fontes = (Array.isArray(d?.fontes) ? d.fontes : []).slice(0, this.b.max_fontes).filter((f) => f && this.b.alcance[f.tipo] && n(f.x) && n(f.z) && Number.isInteger(f.k) && n(f.forca) && n(f.em) && f.meia > 0).map((f) => ({ tipo: f.tipo, x: f.x, z: f.z, k: f.k, forca: limitar(f.forca, 0, 1), em: f.em, meia: f.meia }));
    this.andou = null; this.rastro = (Array.isArray(d?.rastro) ? d.rastro : []).slice(-this.b.rastro.max).filter((f) => f && n(f.x) && n(f.z) && Number.isInteger(f.k) && n(f.forca) && n(f.em) && f.meia > 0).map((f) => ({ x: f.x, z: f.z, k: f.k, forca: limitar(f.forca, 0, 1), em: f.em, meia: f.meia }));
    this.mortes = {}; for (const [id, m] of Object.entries(d?.mortes || {})) if (n(m)) this.mortes[id] = m; this.falou = {}; for (const [k, v] of Object.entries(d?.falou || {})) if (n(v)) this.falou[k] = v;
    for (const o of this.sim.mundo.objetos.values()) if (this.sim.dados.moveis[o.tipo]?.marcas?.includes('cadaver')) this.corpos.set(o.id, o); this.balde = -1;
  }
}
