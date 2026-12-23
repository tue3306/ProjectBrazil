// Pânico (segundos), estresse (horas), tristeza (dias), tédio e solidão, cada um no seu ritmo; culpa e luto por baixo. O que alivia está em mente_alivio.js.
// Sofrimento é tratado com respeito: pesa no que a pessoa consegue fazer, melhora com gente, descanso, luto e tempo. Sem suicídio e sem automutilação.
import { Sistema } from './sistema.js';
import { limitar } from '../core/contas.js';
import { t } from '../core/texto.js';
import { frase, rodizio, traduzir, faixa } from './saude_texto.js';
import { Alivio } from './mente_alivio.js';

export const DIMENSOES = ['panico', 'estresse', 'tristeza', 'tedio', 'solidao'];
const PENSA = ['tristeza', 'solidao', 'estresse', 'tedio'];
const TUDO = [...DIMENSOES, 'culpa', 'trauma'];
const CHAVES = ['velocidade', 'forca', 'mira', 'percepcao', 'acao', 'folego', 'recuperar', 'aprender'];
const novo = () => ({ panico: 0, estresse: 0.12, tristeza: 0.1, tedio: 0.05, solidao: 0.05, culpa: 0, trauma: 0, calo: 0, marcas: [], lutos: [], mot: {}, uso: {}, conv: {}, contato: null, antes: {}, vistos: [], blocos: [], reza: null, ditas: {}, vi: {} });
const MUSICA = new Set(['violao', 'musica', 'radio']);

export class Mente extends Sistema {
  constructor(sim) { super(sim); this.meio = 0; this.pressao = 0; this.perigo = 0; this.cercado = false; this.fat = new WeakMap(); this.alto = 0; this.ataque = 0; this.ultimoAtaque = -1e9; this.ultimoGrito = -1e9; this.musica = -1; this.falaM = -1; this.versao = 0; this.niveisDe = null; this.niveisV = -1; this.alivio = new Alivio(this); }
  get B() { return this.sim.dados['balance/saude'].mente; }
  de(ser) { const m = ser.mente; if (m && m.lutos) return m; return (ser.mente = novo()); }
  dono(ser) { return ser === this.sim.jogador; }
  ligar() {
    this.r = this.sim.sementes.para('mente'); const E = this.sim.eventos, j = () => this.sim.jogador; const longe = (o) => Math.hypot(o.x - j().x, o.z - j().z); const ev = (id, mult = 1, motivo) => { const e = this.B.eventos[id]; const d = {}; for (const k in e) if (k !== 'raio') d[k] = e[k] * mult; if (motivo) d.motivo = motivo; this.abalar(d); };
    E.em('jogador:nasceu', ({ jogador }) => { const m = this.de(jogador); m.contato ??= this.sim.tempo.minutos; });
    E.em('agarrou', ({ ser, alvo }) => { if (alvo === j()) { const m = this.de(alvo); m.panico = Math.max(m.panico, this.B.panico.agarrado * this.fator('panico')); this.culpar(m, 'panico', 'saude.causa.agarrado', 1); this.versao++; } });
    E.em('membro', (m) => { if (longe(m) < this.B.eventos.membro.raio && m.ser !== j()) ev('membro', 1 - this.de(j()).calo * 0.7, 'saude.causa.pedaco'); });
    E.em('golpe', ({ de, em, letal }) => { if (de !== j() || !em || !letal) return; if (this.sim.saude.ehGente(em) || em.tipo === 'npc') { ev('mata_gente', 1, 'saude.causa.matei'); this.marcar('matei', { nome: em.apelido || em.nome || '', x: em.x, z: em.z }); this.sim.cronica.registrar(t('saude.cronica.matei', { nome: em.nome || t('saude.alguem') }), 0.6, { tipo: 'matei' }); } else if (em.serenado || em.atividade !== undefined) this.#matouSerenado(em, ev); });
    E.em('morte', ({ ser }) => this.#morreu(ser, ev)); E.em('raio', ({ dist }) => { if (dist < 1500) ev('trovao', 1 - dist / 2000); }); E.em('tiro', (s) => { if (s.de !== j() && longe(s) < 60) ev('tiro', 1 - longe(s) / 80, 'saude.causa.tiro'); }); E.em('explosao', (s) => { if (longe(s) < 80) ev('tiro', 2, 'saude.causa.explosao'); }); E.em('jogador:caiu', () => this.abalar({ panico: 0.2, motivo: 'saude.causa.queda' }));
    // quem nasce agora não herda o susto de quem morreu
    E.em('jogador:nasceu', () => { if (this.sim.carregando) return; this.perigo = this.pressao = this.alto = this.ataque = this.meio = 0; this.perto = Infinity; this.cercado = false; this.ultimoAtaque = this.ultimoGrito = -1e9; this.niveisDe = null; this.niveisV = -1; this.versao++; });
    E.em('ouviu', (s) => { if (s.falso) return; if (MUSICA.has(s.tipo)) { const m = Math.floor(this.sim.tempo.minutos); if (m !== this.musica && !j().dormindo && this.pressao < 0.1) { this.musica = m; this.aliviar({ ...this.B.alivio.musica_min, motivo: 'saude.causa.musica' }); } } });
    E.em('fala', ({ ser }) => { const m = Math.floor(this.sim.tempo.minutos); if (!ser || ser === j() || m === this.falaM || !this.sim.saude.ehGente(ser) || longe(ser) > 9) return; this.falaM = m; const eu = this.de(j()); eu.contato = m; this.aliviar({ solidao: this.B.solidao.fala }); });
    E.em('radio', (r) => r?.rua || this.aliviar({ solidao: this.B.solidao.radio, tedio: this.B.solidao.radio })); E.em('acao:fim', () => { const m = this.de(j()); m.tedio = Math.max(0, m.tedio - this.B.tedio.agir); }); this.alivio.ligar();
  }
  comecar() { const j = this.sim.jogador; j.mente = novo(); }
  // ---- quanto pesa para esta pessoa --------------------------------------------------------------------------------
  /** 1 é o comum. Traço e profissão entram aqui. */
  fator(id, ser = this.sim.jogador) { if (this.dono(ser)) return Math.max(0.1, 1 + (this.sim.habilidades.efeito?.(id) || 0)); return id === 'panico' ? limitar(1.45 - (ser.tracos?.coragem ?? 0.5) * 0.9, 0.4, 1.5) : 1; }
  valor(id, alvo = this.sim.jogador) { return alvo.mente?.[id] || 0; }
  /** { panico, estresse, tristeza, tedio, solidao, culpa, trauma, motivo (texto traduzido ou chave) } — soma, em 0..1. Só o jogador, salvo se vier alvo. */
  abalar(d, alvo = this.sim.jogador) { if (!d || !alvo) return; const m = this.de(alvo); for (const k of TUDO) { const v = Number(d[k]); if (!v) continue; const q = v > 0 ? v * (k === 'culpa' || k === 'trauma' ? 1 : this.fator(k, alvo)) * (k === 'panico' ? 1 - m.calo * this.B.panico.calo : 1) : v; m[k] = limitar(m[k] + q * (v > 0 && k !== 'panico' ? 1 - m[k] * 0.55 : 1), 0, 1); if (v > 0 && d.motivo) this.culpar(m, k, d.motivo, q); } this.versao++; }
  /** Mesmo formato: tira. Número negativo põe. */
  aliviar(d, alvo = this.sim.jogador) { if (!d || !alvo) return; const m = this.de(alvo); for (const k of TUDO) { const v = Number(d[k]); if (v) m[k] = limitar(m[k] - v, 0, 1); } if (d.solidao > 0.03) m.contato = this.sim.tempo.minutos; this.versao++; }
  /** Guarda o motivo mais forte de cada coisa, para a tela explicar. */
  culpar(m, dim, motivo, q) { const a = m.mot[dim]; if (!a || q >= a.q * 0.7) m.mot[dim] = { m: motivo, q }; }
  marcar(id, extra) { const m = this.de(this.sim.jogador), D = this.B.marcas[id]; if (!D) return; const ja = m.marcas.find((x) => x.id === id); if (ja) { ja.forca = Math.min(1, ja.forca + D.forca * 0.4); ja.pico = Math.max(ja.pico || 0, ja.forca); delete ja.fica; Object.assign(ja, extra); } else m.marcas.push({ id, desde: Math.floor(this.sim.tempo.minutos), forca: D.forca, pico: D.forca, ...extra }); this.sim.saude.dizer(`marca.${id}`, frase(`saude.marca.${id}`, this.sim.tempo.dia, { nome: extra?.nome || t('saude.alguem') }), 'medo', 2880); this.versao++; }
  marca(id) { return this.sim.jogador.mente?.marcas?.find((x) => x.id === id)?.forca || 0; }
  /** Gente que a pessoa perdeu: [{ id, nome, desde, enterrado, velado, peso }] */
  lutos() { return this.de(this.sim.jogador).lutos; }
  // ---- mortes ---------------------------------------------------------------------------------------------------------
  /** Quanto o jogador era chegado naquela pessoa, 0..1. */
  vinculo(ser) { const o = ser.op; if (o) return limitar(Math.max(o.afeto || 0, (o.conf || 0) * 0.65, ser.segue ? 0.6 : 0), 0, 1); return limitar(ser.vinculo ?? ser.afeto ?? 0, 0, 1); }
  #matouSerenado(s, ev) {
    const m = this.de(this.sim.jogador), luto = m.lutos.find((l) => l.id === s.eraId || (s.nome && l.nome === s.nome)); if (luto || s.era === 'npc') { ev('mata_conhecido', luto ? 0.6 + luto.peso * 0.6 : 0.5, 'saude.causa.matei_conhecido'); this.sim.saude.dizer('matei_conhecido', frase('saude.matei_conhecido', s.id, { nome: s.nome || t('saude.alguem') }), 'medo', 0); this.sim.cronica.registrar(t('saude.cronica.matei_conhecido', { nome: s.nome || t('saude.alguem') }), 0.55, { tipo: 'luto' }); return; }
    if (s.era === 'jogador') { ev('mata_conhecido', 0.4, 'saude.causa.matei_conhecido'); return; } ev('mata_sereno', 1 - m.calo); m.calo = Math.min(1, m.calo + this.B.panico.acostuma * 8);
  }
  #morreu(ser, ev) {
    const j = this.sim.jogador; if (!ser || ser === j || ser.serenado || !this.sim.saude.ehGente(ser)) return; const d = Math.hypot(ser.x - j.x, ser.z - j.z), v = this.vinculo(ser), viu = d < this.B.eventos.ve_morrer.raio && ser.k === j.k; if (viu) ev('ve_morrer', 0.5 + v * 0.7, 'saude.causa.vi_morrer'); this.#largado(ser, d); if (v < 0.3) return;
    const m = this.de(j); m.lutos.push({ id: ser.id, nome: ser.nome || '', desde: Math.floor(this.sim.tempo.minutos), enterrado: false, velado: 0, peso: v }); if (m.lutos.length > 24) m.lutos.shift(); const e = this.B.eventos.perde_amigo; this.abalar({ tristeza: e.tristeza * v, culpa: e.culpa * v * (d < 40 ? 1 : 0.35), trauma: e.trauma * v, motivo: 'saude.causa.perda' }); if (v > 0.45) this.marcar('perda', { nome: ser.apelido || ser.nome || '', x: ser.x, z: ser.z }); this.sim.saude.dizer('perdi', frase(viu ? 'saude.perdi.perto' : 'saude.perdi.longe', ser.id, { nome: ser.nome || t('saude.alguem') }), 'medo', 0); this.sim.cronica.registrar(t('saude.cronica.perdi', { nome: ser.nome || t('saude.alguem') }), 0.5, { tipo: 'luto' });
  }
  /** Morreu quem pediu ajuda, ou estava caído, e eu fui embora. */
  #largado(ser, d) { const m = this.de(this.sim.jogador), v = m.vi[ser.id]; if (!v) return; delete m.vi[ser.id]; const A = this.B.abandono; if (d < A.longe_m || this.sim.tempo.minutos - v > A.horas * 60) return; const nome = ser.apelido || ser.nome || t('saude.alguem'); this.abalar({ ...this.B.eventos.abandona, motivo: 'saude.causa.deixei' }); this.marcar('abandonei', { nome, x: ser.x, z: ser.z }); this.sim.cronica.registrar(t('saude.cronica.abandonei', { nome }), 0.5, { tipo: 'luto' }); }
  /** Anota quem precisava de mim e ficou para trás. */
  #precisa(j, m, min) {
    const A = this.B.abandono; for (const n of this.sim.npcs.lista) { if (n.vivo === false || n.hostil) continue; const d = Math.hypot(n.x - j.x, n.z - j.z), mal = n.agarrado || n.desmaiado || this.sim.saude.gravidade(n) > A.gravidade; if (mal && d < A.perto_m && n.k === j.k) m.vi[n.id] = min; else if (!mal) delete m.vi[n.id]; else if (m.vi[n.id] && d > A.longe_m && !m.vi[`_${n.id}`]) { m.vi[`_${n.id}`] = 1; this.abalar({ culpa: A.culpa_ir, estresse: 0.04, motivo: 'saude.causa.deixei' }); this.sim.saude.dizer('deixei', frase('saude.deixei', n.id, { nome: n.apelido || n.nome || t('saude.alguem') }), 'medo', 30); } }
    for (const k in m.vi) if (k[0] === '_' ? m.vi[k.slice(1)] === undefined : min - m.vi[k] > A.horas * 60) delete m.vi[k];
  }
  /** Situação parecida traz tudo de volta: corpo no chão, lugar onde foi, sangue correndo, alguém caído. */
  #volta(j, m, min) {
    const G = this.B.gatilho; if (this.pressao > 0.3) return; for (const x of m.marcas) { if (x.id === 'sozinho' || x.forca < G.minimo || min - x.desde < G.depois_min || min - (x.gat ?? -1e9) < G.descanso_h * 60) continue; let vale = this.viuMorto === min && (x.id === 'matei' || x.id === 'perda'); if (!vale && x.x !== undefined) vale = (x.x - j.x) ** 2 + (x.z - j.z) ** 2 < G.lugar_m ** 2; if (!vale && x.id === 'quase_morri') vale = this.sim.saude.sangrando(j) > 0.08; if (!vale && x.id === 'abandonei') vale = this.sim.npcs.lista.some((n) => n.vivo && m.vi[n.id]); if (!vale) continue; x.gat = min; this.abalar({ panico: G.panico * x.forca, estresse: 0.05, motivo: `saude.causa.lembrou_${x.id}` }); this.sim.saude.dizer(`volta.${x.id}`, rodizio(m.ditas, `saude.volta.${x.id}`, { nome: x.nome || t('saude.alguem') }), 'medo', 0); return; }
  }
  /** O corpo de alguém se levantou perto daqui. */
  levantou(c, s) { const j = this.sim.jogador; if (!j.vivo || Math.hypot(c.x - j.x, c.z - j.z) > 25 || c.k !== j.k) return; const l = this.de(j).lutos.find((x) => x.id === c.id); this.abalar({ panico: 0.6, estresse: 0.15, tristeza: l ? 0.15 : 0.04, trauma: 0.06, motivo: 'saude.causa.levantou' }); this.sim.saude.dizer('levantou', frase(l ? 'saude.levantou.conhecido' : 'saude.levantou.outro', c.id, { nome: c.nome || t('saude.alguem') }), 'medo', 0); }
  /** Chamado pela saúde quando o jogador se fere. */
  levou(f) { const e = this.B.eventos.mordida; if (f.sereno && f.tipo === 'mordida') this.abalar({ ...e, motivo: 'saude.causa.mordida' }); else this.abalar({ panico: this.B.susto_corpo + f.grav * 0.3, estresse: f.grav * 0.08, motivo: 'saude.causa.ferida' }); }
  levarSusto(tipo) { if (tipo !== 'desmaio') return; this.abalar({ ...this.B.eventos.desmaio, motivo: 'saude.causa.desmaio' }); if (this.sim.saude.sangue() < 0.5) this.marcar('quase_morri'); }
  // ---- segundos: pânico --------------------------------------------------------------------------------------------------
  passo(dt) {
    const j = this.sim.jogador; if (!j.vivo) return; this.meio += dt; if (this.meio < 0.25) return; const h = this.meio; this.meio = 0; const m = this.de(j), P = this.B.panico; if (j.dormindo || j.desmaiado) { m.panico = Math.max(0, m.panico - m.panico * P.desce_s * h); this.pressao = 0; this.ataque = 0; return; }
    const antes = this.pressao; let alvo = this.#perigos(j, P); if (alvo > P.visto_susto && antes < 0.06 && this.perto < P.susto_dist) { this.abalar({ panico: P.visto_susto, estresse: 0.02, motivo: 'saude.causa.susto' }); this.#grito(j, m, P); } if (j.agarrado) alvo = Math.max(alvo, P.agarrado); this.pressao = alvo;
    if (alvo < P.escuro) { this.luzS = (this.luzS || 0) + h; if (this.luzS >= 1) { this.luzS = 0; this.escuro = this.sim.energia.claridade(j.x, j.z, j.k) < P.escuro_abaixo; } if (this.escuro) alvo = Math.max(alvo, P.escuro * (this.gentePerto ? 0.4 : 1)); }
    alvo *= this.fator('panico') * (this.perigo > 0 ? this.fator('medo_mortos') : 1) * (1 - m.calo * P.calo) * (this.gentePerto ? P.companhia : 1); alvo = Math.min(1, alvo); if (alvo > m.panico) { m.panico = Math.min(alvo, m.panico + P.sobe_s * h * (0.25 + alvo)); this.culpar(m, 'panico', this.cercado ? 'saude.causa.cercado' : this.perigo > 0 ? 'saude.causa.serenado' : 'saude.causa.escuro', alvo); } else m.panico = Math.max(alvo, m.panico - m.panico * P.desce_s * h * (this.pressao > 0.1 ? 0.4 : 1));
    if (this.ataque > 0) { this.ataque -= h; if (this.ataque <= 0) { m.panico = Math.min(m.panico, 0.6); if (!j.agarrado) /* ninguém pensa "passou" na mão de um deles */ this.sim.saude.dizer('ataque_fim', frase('saude.panico.passou', this.sim.tempo.dia), 'medo', 0); } } else if (m.panico > P.ataque) { this.alto += h; const agora = this.sim.tempo.minutos; if (this.alto > P.ataque_s && agora - this.ultimoAtaque > P.ataque_descanso_min) this.#ataque(j, P, agora); } else this.alto = Math.max(0, this.alto - h); this.#fatores(j);
  }
  /** Soma do medo pelo que se vê e se ouve, 0..1. Sem alocar. */
  #perigos(j, P) {
    const l = this.sim.serenados.lista, R = P.alcance; let soma = 0, vistos = 0, quadrantes = 0, perto = 1e9; for (let i = 0; i < l.length; i++) {
      const s = l[i]; if (!s.vivo) continue; const dx = s.x - j.x, dz = s.z - j.z; if (dx > R || dx < -R || dz > R || dz < -R) continue; const d = Math.hypot(dx, dz); if (d > R) continue; const peso = (P.pesos[s.costume ? 'dormente' : s.estado] || 0) * (1 - d / R) ** 1.4; if (peso < 0.015) continue; let ve = false; if (vistos < 8) { ve = this.sim.mundo.ve(j.x, j.z, (j.y || 0) + 1.5, s.x, s.z, (s.y || 0) + 1.1); vistos++; } if (!ve && s.estado === 'dormente') continue; soma += ve ? peso : peso * P.ouvido; if (ve && d < perto) perto = d; if (ve && d < P.cerco_raio && P.pesos[s.estado] > 0.3) quadrantes |= 1 << ((dx > 0 ? 1 : 0) + (dz > 0 ? 2 : 0));
    }
    this.perto = perto; this.perigo = soma; const lados = (quadrantes & 1) + ((quadrantes >> 1) & 1) + ((quadrantes >> 2) & 1) + ((quadrantes >> 3) & 1); this.cercado = lados >= 3; let v = 1 - Math.exp(-soma * 1.15); if (this.cercado) { v = Math.min(1, v + P.cerco); this.sim.saude.dizer('cercado', frase('saude.panico.cercado', this.sim.tempo.dia), 'medo', 25); } return v;
  }
  #grito(j, m, P) { const agora = this.sim.tempo.minutos; if (agora - this.ultimoGrito < P.ataque_descanso_min || !this.r.chance(P.grito * this.fator('panico') * (1 - m.calo))) return; this.ultimoGrito = agora; this.sim.som.emitir({ tipo: 'grito', x: j.x, z: j.z, k: j.k, fonte: j, alcance: 11 }); this.sim.saude.dizer('grito', frase('saude.panico.grito', this.sim.tempo.dia), 'medo', 0); }
  #ataque(j, P, agora) { this.ataque = P.ataque_dura_s; this.ultimoAtaque = agora; this.alto = 0; this.sim.acoes.cancelar('panico'); this.sim.eventos.emitir('ataque_panico', { ser: j, dur: P.ataque_dura_s }); this.sim.som.emitir({ tipo: 'gemido', x: j.x, z: j.z, k: j.k, fonte: j, alcance: 6 }); this.sim.saude.dizer('ataque', frase('saude.panico.ataque', this.sim.tempo.dia), 'medo', 0); this.abalar({ estresse: 0.08, trauma: 0.02 }); }
  // ---- minutos --------------------------------------------------------------------------------------------------------------
  minuto(min) {
    const j = this.sim.jogador; if (j.vivo) this.#minuto(j, this.de(j), min); const l = this.sim.npcs.lista; for (let i = 0; i < l.length; i++) { const m = l[i].mente; if (!m?.lutos || l[i].vivo === false) continue; m.panico = Math.max(0, m.panico * 0.75 - 0.01); m.estresse = Math.max(0, m.estresse - 0.0007); m.tristeza = Math.max(0, m.tristeza - 0.00007); if (m.panico > 0 || this.fat.has(l[i])) this.#fatores(l[i]); }
  }
  #minuto(j, m, min) {
    const B = this.B, { mundo, clima } = this.sim, S = this.sim.saude; const seguro = this.perigo < 0.05, dentro = !!mundo.comodo(j.x, j.z, j.k), dorme = !!j.dormindo; const E = B.estresse;
    // Gente e bicho por perto.
    let gente = 0, bicho = 0; for (const n of this.sim.npcs.lista) if (n.vivo && n.k === j.k && !n.desmaiado && !n.hostil && (n.x - j.x) ** 2 + (n.z - j.z) ** 2 < B.solidao.raio ** 2) gente++; for (const a of this.sim.animais.lista) if (a.vivo && BICHO_AMIGO.test(a.tipo + (a.especie || '')) && (a.x - j.x) ** 2 + (a.z - j.z) ** 2 < 100) bicho++; this.gentePerto = gente;
    // Estresse.
    let sobe = m.panico * E.panico_min; if (m.panico > 0.3) this.culpar(m, 'estresse', this.perigo > 0 ? 'saude.causa.serenado' : 'saude.causa.tensao', sobe); const dor = S.dor(j); if (dor > 0.15) { sobe += dor * E.dor_min; this.culpar(m, 'estresse', 'saude.causa.dor', dor * E.dor_min); } let falta = 0; for (const n of this.sim.corpo.niveis()) if (n.id === 'sono' && n.nivel >= 2) falta += n.nivel - 1; if (falta) { sobe += falta * E.falta_min; this.culpar(m, 'estresse', 'saude.causa.falta', falta * E.falta_min); }
    if ((j.aparencia?.sangue || 0) > 0.4) { sobe += E.sujo_min * j.aparencia.sangue; this.culpar(m, 'estresse', 'saude.causa.sangue_em_mim', E.sujo_min); } if (this.escuro && !dorme) sobe += E.escuro_min; if (S.sangrando(j) > 0.05 && this.marca('quase_morri')) sobe += 0.004 * this.marca('quase_morri') * B.marcas.quase_morri.sangrar; sobe *= this.fator('estresse'); let cai = dorme ? E.sono_min : seguro && m.panico < 0.12 ? E.calma_min * (dentro ? E.abrigo : 1) * (1 - Math.min(0.7, dor + falta * 0.12)) : 0; const piso = m.trauma * E.piso_trauma; m.estresse = limitar(m.estresse + sobe * (1 - m.estresse * 0.5) - cai * (m.estresse > piso ? 1 : 0), 0, 1);
    // Tristeza, culpa e trauma: dias.
    const T = B.tristeza; let luto = 0; for (const l of m.lutos) { const dias = (min - l.desde) / 1440; luto = Math.max(luto, l.peso * Math.exp(-dias / 9) * (l.enterrado ? 0.6 : 1) * (1 - Math.min(0.5, l.velado * 0.2))); } const pisoT = Math.min(0.5, T.piso_luto * luto * 3 + this.marca('perda') * B.marcas.perda.tristeza); let dt = -T.cai_h * (gente ? 1.4 : 1); if (m.solidao > 0.55) { dt += T.solidao_h * m.solidao; this.culpar(m, 'tristeza', 'saude.causa.so', T.solidao_h); } if (m.culpa > 0.2) { dt += B.culpa.tristeza_h * m.culpa; this.culpar(m, 'tristeza', 'saude.causa.culpa', B.culpa.tristeza_h * m.culpa); } if (clima.agora(j.x, j.z).chuva > 0.2) dt += T.chuva_h; dt = dt > 0 ? dt * this.fator('tristeza') : dt / this.fator('tristeza'); m.tristeza = limitar(m.tristeza + dt / 60, 0, 1); if (m.tristeza < pisoT) { m.tristeza = Math.min(pisoT, m.tristeza + 0.0006); this.culpar(m, 'tristeza', 'saude.causa.perda', 0.05); } m.culpa = Math.max(0, m.culpa - B.culpa.cai_h / 60); m.trauma = Math.max(0, m.trauma - B.trauma.cai_h / 60);
    // Tédio.
    const D = B.tedio; if (dorme) m.tedio = Math.max(0, m.tedio - D.sono_h / 60); else if (!seguro) m.tedio = Math.max(0, m.tedio - D.perigo_min * Math.min(1, this.perigo * 2)); else m.tedio = limitar(m.tedio + (D.sobe_h / 60) * (this.sim.acoes.atual ? 0.3 : j.vel > 0.3 ? 0.6 : D.parado) * this.fator('tedio'), 0, 1); const bl = `${Math.floor(j.x / 32)}_${Math.floor(j.z / 32)}`; if (!m.blocos.includes(bl)) { m.blocos.push(bl); if (m.blocos.length > 80) m.blocos.shift(); m.tedio = Math.max(0, m.tedio - D.novo); }
    // Solidão.
    const L = B.solidao; m.contato ??= min; if (gente) { m.contato = min; m.solidao = Math.max(0, m.solidao - L.gente_h / 60); } else { if (min - m.contato > L.folga_h * 60) m.solidao = limitar(m.solidao + ((L.sobe_h / 60) * (dorme ? 0.3 : 1) * (this.marca('sozinho') ? B.marcas.sozinho.solidao : 1) * this.fator('solidao')) * (bicho ? 0.35 : 1), 0, 1); if (bicho) m.solidao = Math.max(0, m.solidao - L.bicho_h / 60); if (min - m.contato > B.marcas.sozinho.dias * 1440 && !this.marca('sozinho')) this.marcar('sozinho'); }
    for (let i = m.marcas.length - 1; i >= 0; i--) { const x = m.marcas[i]; if (x.fica) continue; x.forca -= B.trauma.marca_cai_h / 60; if (x.id === 'sozinho' && gente) x.forca -= 0.0008; if (x.forca < B.marca_some && !x.leve && (x.pico || 0) >= B.marca_fica) { x.fica = 1; x.forca = B.marca_some; this.sim.saude.dizer(`fica.${x.id}`, frase('saude.marca.fica', min), 'medo', 0); continue; } if (x.forca < B.marca_some) { m.marcas.splice(i, 1); this.sim.saude.dizer(`passou.${x.id}`, frase(`saude.marca.${x.id}.passou`, min), 'corpo', 0); } }
    for (const k in m.mot) m.mot[k].q *= 0.995; if (min % 30 === 0) { for (const k of DIMENSOES) m.antes[k] = m[k]; for (const k in m.uso) { m.uso[k] -= 1 / (B.repete_volta_dias * 48); if (m.uso[k] <= 0) delete m.uso[k]; } } if (!dorme) { this.#olhar(j, m, min); this.#precisa(j, m, min); this.#volta(j, m, min); } if (min % 20 === 0 && seguro && !dorme && !j.desmaiado) this.#pensar(m, min); this.versao++; this.#fatores(j);
  }
  /** Corpo e poça vistos pela primeira vez. */
  #olhar(j, m, min) {
    const E = this.B.eventos; for (const o of this.sim.mundo.objetosPerto(j.x, j.z, 3, j.k)) { const marcas = this.sim.dados.moveis[o.tipo]?.marcas; if (!marcas) continue; const morto = marcas.includes('cadaver'), sangue = marcas.includes('sangue'); if (morto && o.tipo !== 'corpo_animal') this.viuMorto = min; if ((!morto && !sangue) || m.vistos.includes(o.id)) continue; m.vistos.push(o.id); if (m.vistos.length > 160) m.vistos.shift(); const mult = (1 - m.calo * 0.8) * (morto && o.tipo === 'corpo_animal' ? 0.4 : 1); this.abalar({ ...(morto ? E.cadaver : E.poca), ...(morto ? { culpa: 0 } : {}), motivo: morto ? 'saude.causa.cadaver' : 'saude.causa.sangue' }, j); if (mult < 0.5) { m.estresse = Math.max(0, m.estresse - 0.005); } if (morto && this.r.chance(0.5)) this.sim.saude.dizer('cadaver', frase(o.tipo === 'corpo_animal' ? 'saude.vi.bicho' : m.calo > 0.4 ? 'saude.vi.corpo_calejado' : 'saude.vi.corpo', o.id), 'medo', 45); }
  }
  /** De tempos em tempos a cabeça fala. Quanto pior, mais vezes; e nunca o mesmo assunto duas vezes seguidas se houver outro. */
  #pensar(m, min) {
    const B = this.B, cand = []; let pior = 0;
    for (const k of PENSA) { const n = faixa(m[k], B.niveis); if (n < 2) continue; cand.push(k); pior = Math.max(pior, n); }
    if (m.culpa > 0.4) { cand.push('culpa'); pior = Math.max(pior, 2); } if (this.marca('sozinho')) { cand.push('falo_sozinho'); pior = Math.max(pior, 2); }
    const luto = m.lutos.length ? m.lutos[m.lutos.length - 1] : null; if (luto && (min - luto.desde) / 1440 < 12) { cand.push('luto'); pior = Math.max(pior, 2); }
    if (!cand.length || (this.ultimaFrase !== undefined && min - this.ultimaFrase < (B.frase_h * 60 * 2) / Math.max(1, pior - 1))) return;
    const outros = cand.filter((k) => k !== m.ultimoAssunto); const k = this.r.um(outros.length ? outros : cand); this.ultimaFrase = min; m.ultimoAssunto = k;
    this.sim.eventos.emitir('frase', { texto: rodizio(m.ditas, `saude.penso.${k}`, { nome: luto?.nome || t('saude.alguem') }), tom: k === 'tedio' ? 'mundo' : 'medo' });
  }
  // ---- leitura ------------------------------------------------------------------------------------------------------------------
  #fatores(ser) {
    let f = this.fat.get(ser); if (!f) { f = { correr: true }; for (const k of CHAVES) f[k] = 1; this.fat.set(ser, f); } const m = ser.mente, W = this.B.pesa; for (const k of CHAVES) f[k] = 1; const poe = (d, v) => { if (v <= 0) return; for (const k in d) f[k] *= 1 - d[k] * v; }; poe(W.panico, m.panico); if (this.dono(ser) && this.ataque > 0) poe(W.ataque, 1); poe(W.estresse, Math.max(0, m.estresse - 0.25) / 0.75); poe(W.tristeza, Math.max(0, m.tristeza - 0.35) / 0.65); poe(W.tedio, Math.max(0, m.tedio - 0.5) * 2); poe(W.solidao, Math.max(0, m.solidao - 0.5) * 2); return f;
  }
  /** Mesmo formato de corpo.fatores(); o corpo junta. Não aloca. */
  fatores(alvo = this.sim.jogador) { return this.fat.get(alvo) || NORMAL; }
  /** Para a tela: [{ id, nivel 0..4, tendencia, frase, causa }] */
  niveis() {
    if (this.niveisDe && this.niveisV === this.versao) return this.niveisDe; const m = this.de(this.sim.jogador), sem = `${this.sim.tempo.dia}.${Math.floor(this.sim.tempo.hora / 6)}`; this.niveisV = this.versao;
    return (this.niveisDe = DIMENSOES.map((id) => { const v = m[id], nivel = faixa(v, this.B.niveis), a = m.antes[id] ?? v; return { id, nivel, tendencia: v > a + 0.012 ? 1 : v < a - 0.012 ? -1 : 0, frase: frase(`saude.mente.${id}.${nivel}`, sem), causa: nivel ? this.#causa(m, id) : '' }; }));
  }
  #causa(m, id) { if (id === 'solidao') { const d = (this.sim.tempo.minutos - (m.contato ?? this.sim.tempo.minutos)) / 1440; return d < 0.25 ? t('saude.causa.sol_pouco') : d < 1 ? t('saude.causa.sol_horas') : t(d < 2 ? 'saude.causa.sol_dia' : 'saude.causa.sol_dias', { n: Math.floor(d) }); } const x = m.mot[id]; return x ? traduzir(x.m) : t(`saude.causa.${id}`); }
  /** Além dos níveis: marcas que ficaram, culpa e perdas, em palavras. */
  quadro() { const m = this.de(this.sim.jogador), hoje = this.sim.tempo.minutos; const c = faixa(m.culpa, [0.15, 0.4, 0.7]); return { niveis: this.niveis(), marcas: m.marcas.map((x) => ({ id: x.id, nome: t(`saude.marca.${x.id}.nome`), frase: frase(`saude.marca.${x.id}`, x.desde, { nome: x.nome || t('saude.alguem') }), fica: !!x.fica })), culpa: { nivel: c, frase: c ? frase(`saude.culpa.${c}`, this.sim.tempo.dia) : '' }, lutos: m.lutos.map((l) => ({ nome: l.nome, dias: Math.floor((hoje - l.desde) / 1440), enterrado: l.enterrado, velado: l.velado > 0 })) }; }
  /** Para o sono: quanto a cabeça atrapalha a noite, 0..1. */
  peso(alvo = this.sim.jogador) { const m = alvo.mente; if (!m?.lutos) return 0; return limitar(m.trauma * 0.6 + m.culpa * 0.4 + Math.max(0, m.estresse - 0.4) * 0.5, 0, 1); }
  salvar() { return { ataque: this.ataque, ultimoAtaque: this.ultimoAtaque, ultimoGrito: this.ultimoGrito, frase: this.ultimaFrase ?? null, pressao: this.pressao, alto: this.alto }; }
  carregar(d) { const n = (v, p) => (Number.isFinite(v) ? v : p); this.ataque = limitar(n(d?.ataque, 0), 0, 120); this.ultimoAtaque = n(d?.ultimoAtaque, -1e9); this.ultimoGrito = n(d?.ultimoGrito, -1e9); this.ultimaFrase = Number.isFinite(d?.frase) ? d.frase : undefined; this.pressao = limitar(n(d?.pressao, 0), 0, 1); this.alto = limitar(n(d?.alto, 0), 0, 60); const m = this.de(this.sim.jogador), base = novo(); for (const k of TUDO) m[k] = limitar(n(m[k], base[k]), 0, 1); m.calo = limitar(n(m.calo, 0), 0, 1); for (const k of ['marcas', 'lutos', 'vistos', 'blocos']) if (!Array.isArray(m[k])) m[k] = []; for (const k of ['mot', 'uso', 'conv', 'antes', 'ditas', 'vi']) if (!m[k] || typeof m[k] !== 'object') m[k] = {}; m.marcas = m.marcas.filter((x) => x && this.B.marcas[x.id]); this.#fatores(this.sim.jogador); }
}
const NORMAL = Object.freeze({ velocidade: 1, forca: 1, mira: 1, percepcao: 1, acao: 1, folego: 1, recuperar: 1, aprender: 1, correr: true });
const BICHO_AMIGO = /cachorro|gato|cavalo|cabra|vaca/;
