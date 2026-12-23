// O que fica em cima da cabeça: apoio, carga, trinca, desabamento e cômodo que a pessoa fechou com as próprias mãos.
import { t } from '../core/texto.js';
import { limitar } from '../core/contas.js';
import { PISO, PISOS, PE_DIREITO } from '../world/tabelas.js';
import { movel, marca, chave, frase, aviso, barulho, distJogador, soltar, num, gastar, agir, registrar, DX, DZ, OPOSTO, PAREDES, PAREDE, NADA } from './base_util.js';
import { faltaDe } from './base_dano.js';

/** Paredes que seguram laje. Zinco e tábua seguram pouco, mas seguram. */
const SEGURA = new Set(['parede', 'janela', 'porta', 'vao', 'cobogo', 'tabuas', 'zinco', 'muro'].map((n) => PAREDE[n]));
/** Divisas que fecham um cômodo. */
const FECHA = new Set(['parede', 'janela', 'porta', 'vao', 'cobogo', 'tabuas', 'zinco', 'vidro', 'quebrada'].map((n) => PAREDE[n]));
const DE_PISO = { [PISO.laje]: 'existente', [PISO.tabua]: 'tabua', [PISO.tabua_ponte]: 'ponte', [PISO.metal]: 'zinco', [PISO.carpete]: 'lona' };

export class Estrutura {
  constructor(dono) { this.dono = dono; this.sim = dono.sim; /** chave da célula → { x, z, k, t (tipo), q, cond 0..1, cura 0..1, trinca 0..3, solta, feita } */ this.celulas = new Map(); this.frageis = new Map(); /** Cômodos fechados pela pessoa, por setor: { [setor]: { predio, comodos: [...] } } */ this.feitos = {}; this.fila = []; this.povo = new Map(); this.vez = 0; }
  get b() { return this.sim.dados['balance/base'].estrutura; }
  ligar() { const { sim } = this, { eventos } = sim; registrar(sim, 'TaparTrinca', { validar: (s, a) => this.motivoTapar(a), executar: (s, a) => this.tapar(a) }); eventos.em('celula:mudou', () => { this.vez++; }); const pilar = ({ obj }) => { if (marca(this.sim, obj, 'pilar') || marca(this.sim, obj, 'arvore')) this.vez++; }; eventos.em('objeto:novo', pilar); eventos.em('objeto:saiu', pilar); eventos.em('setor:entrou', ({ setor }) => { this.repor(setor); this.vez++; }); }
  tipo(e) { return this.b.tipos[e.t] || this.b.tipos.existente; }
  tipoDoPiso(x, z, k) { return DE_PISO[this.sim.mundo.piso(x, z, k)] || 'existente'; }
  em(x, z, k) { return this.celulas.get(chave(x, z, k)) || null; }
  por(x, z, k, dados) { const e = { x, z, k, t: 'existente', q: 0.8, cond: 1, cura: 1, trinca: 0, ...dados }; const c = chave(x, z, k); this.celulas.set(c, e); if (this.tipo(e).fragil) this.frageis.set(c, e); else this.frageis.delete(c); return e; }
  tirar(x, z, k) { const c = chave(x, z, k); this.celulas.delete(c); this.frageis.delete(c); }

  // ---- apoio -------------------------------------------------------------------------------------------------------
  /** Esta célula de cima tem parede, pilar ou barranco logo abaixo dela? h: altura do piso de cima. */
  sustenta(x, z, h) {
    const m = this.sim.mundo, kb = m.camadaAbaixo(x, z, h - 0.9);
    if (kb !== NADA) {
      const hb = m.altura(x, z, kb); if (h - hb < 1) return true;
      if (h - hb < PE_DIREITO + 0.7) {
        for (let l = 0; l < 4; l++) { if (SEGURA.has(m.parede(x, z, kb, l))) return true; const xn = x + DX[l], zn = z + DZ[l], kn = m.camadaPerto(xn, zn, hb); if (kn !== NADA && SEGURA.has(m.parede(xn, zn, kn, OPOSTO[l]))) return true; }
        for (const o of m.objetosEm(x, z, kb)) if (o.lado === undefined && !o.quebrada && (marca(this.sim, o, 'pilar') || marca(this.sim, o, 'arvore'))) return true;
      }
    }
    // barranco ou chão no mesmo nível, encostado
    for (let l = 0; l < 4; l++) { const xn = x + DX[l], zn = z + DZ[l], kn = m.camadaPerto(xn, zn, h, 0.45); if (kn !== NADA && m.camadaAbaixo(xn, zn, m.altura(xn, zn, kn) - 0.9) === NADA) return true; }
    return false;
  }
  /** Quantas células até o apoio mais perto (0 = em cima dele), andando pelo próprio piso. Infinity se não há dentro do limite. h: altura, para célula que ainda não existe. */
  apoio(x, z, k, limite, h = this.sim.mundo.altura(x, z, k)) {
    if (Number.isNaN(h)) return Infinity; const m = this.sim.mundo, vistos = new Set([chave(x, z, k)]); let frente = [x, z];
    for (let d = 0; d <= limite; d++) {
      for (let i = 0; i < frente.length; i += 2) if (this.sustenta(frente[i], frente[i + 1], h)) return d; if (d === limite) break; const prox = [];
      for (let i = 0; i < frente.length; i += 2) for (let l = 0; l < 4; l++) { const xn = frente[i] + DX[l], zn = frente[i + 1] + DZ[l]; const c = chave(xn, zn, k); if (vistos.has(c)) continue; vistos.add(c); const a = m.altura(xn, zn, k); if (Math.abs(a - h) < 0.2) { const e = this.celulas.get(c); if (e && (e.trinca >= this.b.trinca_cede || e.cura < 0.2)) continue; prox.push(xn, zn); } } frente = prox; if (!frente.length) break;
    }
    return Infinity;
  }
  /** Uma parede ou pilar saiu daqui (camada de baixo): o que estava em cima perdeu apoio? */
  revisar(x, z, k) {
    const m = this.sim.mundo, r = this.b.revisa_raio; let caiu = 0;
    for (let q = k; q <= k + 1; q++) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) {
      const X = x + a, Z = z + b, h = m.altura(X, Z, q); if (Number.isNaN(h) || m.camadaAbaixo(X, Z, h - 0.9) === NADA || this.degrau(X, Z, q)) continue; const e = this.em(X, Z, q); const tipo = e ? e.t : DE_PISO[m.piso(X, Z, q)] || 'existente'; const vao = this.b.tipos[tipo].vao;
      if (this.apoio(X, Z, q, vao, h) <= vao) { if (e?.solta) e.solta = false; continue; }
      const n = e || this.por(X, Z, q, { t: tipo }); if (!n.solta) { n.solta = true; n.trinca = Math.max(n.trinca, 0.6); caiu++; }
    }
    if (caiu) this.estalo(x, z, k + 1, 'base.estrutura.perdeu_apoio');
    return caiu;
  }
  /** A árvore que segurava a casa veio abaixo: o que só tinha ela não espera a madeira estalar. */
  tombou(o) { for (let q = o.k + 1; q <= o.k + 2; q++) { this.revisar(o.x, o.z, q - 1); for (const e of [...this.celulas.values()]) if (e.solta && e.k === q && Math.abs(e.x - o.x) <= 2 && Math.abs(e.z - o.z) <= 2) this.ceder(e.x, e.z, e.k); } }
  degrau(x, z, k) { const p = PISOS[this.sim.mundo.piso(x, z, k)]; return p === 'degrau_cimento' || p === 'degrau_madeira' || p === 'degrau_pintado'; }
  estalo(x, z, k, texto) { barulho(this.sim, 'quebra_madeira', x + 0.5, z + 0.5, k, null, { alcance: 16 }); if (texto && distJogador(this.sim, x, z) < 14) frase(this.sim, texto, undefined, 'medo'); }

  // ---- carga -------------------------------------------------------------------------------------------------------
  /** Quilos sobre uma célula: gente, móveis e água guardada. */
  peso(x, z, k) {
    const { sim } = this; let kg = 0; for (const o of sim.mundo.objetosEm(x, z, k)) { if (o.tipo === 'rachadura' || (o.lado !== undefined && (o.tipo !== 'parede_erguida' || this.emPrumo(x, z, k, o.lado)))) continue; const [w, d] = sim.mundo.tamanho(o); kg += this.dono.arrasto.pesoDe(o) / (w * d); }
    return kg;
  }
  /** Parede bem em cima de outra parede descarrega nela, e não na laje. */
  emPrumo(x, z, k, l) { const m = this.sim.mundo, q = m.camadaAbaixo(x, z, m.altura(x, z, k) - 0.6); if (q === NADA || m.altura(x, z, k) - m.altura(x, z, q) > PE_DIREITO + 0.8) return false; const xn = x + DX[l], zn = z + DZ[l], kn = m.camadaPerto(xn, zn, m.altura(x, z, q)); return !!m.parede(x, z, q, l) || (kn !== NADA && !!m.parede(xn, zn, kn, OPOSTO[l])); }
  /** Quem está em pé onde, contado uma vez por minuto. */
  contarGente() { const { sim, b, povo } = this; povo.clear(); for (const s of sim.seres()) { if (s.vivo === false || s.k < 1) continue; const c = chave(Math.floor(s.x), Math.floor(s.z), s.k); povo.set(c, (povo.get(c) || 0) + b.corpo_kg * (s.aparencia?.massa || 1)); } }
  gente(x, z, k) { return this.povo.get(chave(x, z, k)) || 0; }
  /** Distância até o apoio, guardada até a obra mudar em volta. */
  distancia(e) { if (e.vez !== this.vez) { e.d = this.apoio(e.x, e.z, e.k, this.tipo(e).vao); e.vez = this.vez; } return e.d; }
  /** Quanto esta célula aguenta agora. */
  aguenta(e) { const T = this.tipo(e), d = this.distancia(e); const longe = d === Infinity ? T.vao + 1 : d; return T.kg * (0.55 + 0.55 * e.q) * Math.max(0.15, e.cond) * Math.max(0.12, e.cura) * Math.max(0.25, 1 - this.b.perda_vao * longe * (T.fragil ? 0.3 : 1)); }
  carga(e, gente = true) { let kg = this.peso(e.x, e.z, e.k) + (gente ? this.gente(e.x, e.z, e.k) : 0); for (let l = 0; l < 4; l++) { const x = e.x + DX[l], z = e.z + DZ[l]; if (Number.isNaN(this.sim.mundo.altura(x, z, e.k))) continue; kg += (this.peso(x, z, e.k) + (gente ? this.gente(x, z, e.k) : 0)) * this.b.vizinho; } return kg; }
  /** A cada minuto: carga demais vira estalo, trinca e depois buraco. */
  minuto() {
    const { sim, b } = this, m = sim.mundo; if (!this.celulas.size) return; this.contarGente();
    for (const e of [...this.celulas.values()]) {
      if (!m.pronto(e.x, e.z)) continue; if (Number.isNaN(m.altura(e.x, e.z, e.k))) { this.tirar(e.x, e.z, e.k); continue; } const T = this.tipo(e);
      if (e.solta) { const antes = e.trinca; e.trinca += (b.trinca_cede - 0.6) / T.sem_apoio_min; this.sinal(e, antes); if (e.trinca >= b.trinca_cede) this.fila.push(e); continue; }
      if (e.t === 'existente' && !e.trinca && !e.vigia) continue;
      const cabe = this.aguenta(e), tem = this.carga(e), u = tem / Math.max(1, cabe);
      // o primeiro minuto de peso demais só avisa; depois a trinca anda, nunca tão depressa que não dê tempo de sair de baixo
      if (u > b.avisa_em && !e.avisada) { e.avisada = true; this.gemer(e, u); continue; }
      if (u > 1) { const antes = e.trinca; e.trinca += Math.min(b.trinca_cede / b.aviso_min, (u - 1) * b.trinca_min + 0.03); this.sinal(e, antes); if (e.trinca >= b.trinca_cede) this.fila.push(e); } else if (u < b.avisa_em * 0.7) e.avisada = false;
    }
    let n = 0; while (this.fila.length && n++ < 3) { const e = this.fila.shift(); if (this.em(e.x, e.z, e.k) === e) this.ceder(e.x, e.z, e.k); }
  }
  /** Primeiro aviso de peso demais: gemido, pó do teto e quanto passou da conta. */
  gemer(e, u) { this.estalo(e.x, e.z, e.k, 'base.estrutura.no_limite'); if (u > 1 && distJogador(this.sim, e.x, e.z) < 14) aviso(this.sim, 'base.estrutura.peso_demais', { n: Math.max(1, Math.round((this.carga(e) - this.aguenta(e)) / 10) * 10) }, 'ruim'); this.sim.eventos.emitir('estrutura:trincou', { x: e.x, z: e.z, k: e.k, trinca: Math.max(0.3, e.trinca) }); }
  sinal(e, antes) { const nivel = Math.floor(e.trinca), novo = nivel > Math.floor(antes); if (novo || antes === 0) this.estalo(e.x, e.z, e.k, nivel >= 2 ? 'base.estrutura.vai_cair' : 'base.estrutura.trincou'); if (novo && nivel === 2 && distJogador(this.sim, e.x, e.z) < 14) aviso(this.sim, 'base.estrutura.saia', undefined, 'ruim'); if (novo || antes === 0) this.marcar(e); this.sim.eventos.emitir('estrutura:trincou', { x: e.x, z: e.z, k: e.k, trinca: e.trinca }); }
  /** A trinca fica desenhada no piso de cima e no chão de quem está embaixo, para quem não ouviu o estalo. */
  marcar(e) { const m = this.sim.mundo; if (this.tipo(e).material !== 'cimento' || m.objetosEm(e.x, e.z, e.k).some((o) => o.tipo === 'rachadura')) return; m.por({ tipo: 'rachadura', x: e.x, z: e.z, k: e.k, r: (e.x + e.z) % 4 }); }
  /** Serviço de tapar trinca: massa por cima. A laje volta quase ao que era. */
  motivoTapar({ x, z, k }) { const { sim } = this, e = this.em(x, z, k); if (!e || !(e.trinca > 0.05)) return t('base.motivo.sem_trinca'); if (e.solta) return t('base.motivo.trinca_solta'); if (distJogador(sim, x + 0.5, z + 0.5) > 3.4 || Math.abs(sim.jogador.k - k) > 1) return t('motivo.longe'); if (this.carga(e) > this.aguenta(e)) return t('base.motivo.trinca_peso'); return faltaDe(sim, this.usaTapar(e), this.tipo(e).material === 'cimento' ? ['pedreiro|pa|faca'] : ['martelo|marreta|pedra']); }
  usaTapar(e) { return this.tipo(e).material === 'cimento' ? { cimento: 1, areia: 1, agua: 2 } : { 'sarrafo|tabua': 1, prego: 3 }; }
  tapar({ x, z, k }) { const { sim } = this, e = this.em(x, z, k); agir(sim, { nome: t('base.fazendo.tapar'), minutos: this.b.tapar_min, habilidade: 'alvenaria', dificuldade: 0.3, pose: 'agachar_mexer', alvo: { x: x + 0.5, z: z + 0.5 }, confere: () => this.motivoTapar({ x, z, k }), fim: () => { for (const [c, q] of Object.entries(this.usaTapar(e))) gastar(sim, c, q); e.trinca = 0; e.avisada = false; e.cond = Math.min(1, e.cond + 0.25); for (const o of sim.mundo.objetosEm(x, z, k).slice()) if (o.tipo === 'rachadura') sim.mundo.tirar(o); aviso(sim, 'base.estrutura.tapou', undefined, 'bom'); } }); }
  /** Alguém pisou em telha, zinco ou lona. Agachado, o peso espalha. */
  pisou(ser, x, z, k, dt) {
    const e = this.frageis.get(chave(x, z, k)); if (!e) return; const { sim, b } = this; const agacha = ser === sim.jogador && (ser.andar === 'agachar' || ser.andar === 'agachado'); const kg = b.corpo_kg * (ser.aparencia?.massa || 1) * (agacha ? b.agachado : 1); const u = kg / Math.max(1, this.aguenta(e)); if (u <= 1) return;
    if (!e.range) { e.range = true; barulho(sim, 'quebra_madeira', x + 0.5, z + 0.5, k, ser, { alcance: 12 }); if (ser === sim.jogador) frase(sim, 'base.estrutura.telha', undefined, 'medo'); }
    e.trinca += (dt / b.fragil_s) * b.trinca_cede * Math.min(2, u - 0.4); if (e.trinca >= b.trinca_cede) this.ceder(x, z, k);
  }

  // ---- queda -------------------------------------------------------------------------------------------------------
  /** A célula de piso vem abaixo com tudo que está nela. */
  ceder(x, z, k) {
    const { sim, b } = this, m = sim.mundo, h = m.altura(x, z, k); if (Number.isNaN(h)) return this.tirar(x, z, k); const e = this.em(x, z, k) || this.por(x, z, k, {}), T = this.tipo(e); const kb = m.camadaAbaixo(x, z, h - 0.9);
    const emCima = [], embaixo = []; for (const s of sim.seres()) if (s.vivo !== false && Math.floor(s.x) === x && Math.floor(s.z) === z) { if (s.k === k) emCima.push(s); else if (s.k === kb) embaixo.push(s); }
    const coisas = m.objetosEm(x, z, k).slice(); this.tirar(x, z, k); m.mudarCelula(x, z, k, { altura: null, parede: 0, comodo: 0 });
    for (const o of coisas) this.despencar(o, x, z, kb);
    for (const s of emCima) this.cair(s, kb, h);
    if (kb !== NADA) {
      for (const s of embaixo) this.esmagar(s, T, x, z);
      if (T.cai && !m.solido(x, z, kb) && !m.objetosEm(x, z, kb).some((o) => o.lado === undefined && movel(sim, o).solido)) m.por({ tipo: T.cai, x, z, k: kb, estado: 'novo' }); else if (T.material === 'madeira') soltar(sim, 'sarrafo', 1 + (sim.sementes.para('base').n() * 2 | 0), x, z, kb); else if (T.material === 'metal') soltar(sim, 'sucata_metal', 1, x, z, kb); else if (e.t === 'telha') soltar(sim, 'telha', 1, x, z, kb);
    }
    if (T.dano > 0) barulho(sim, T.material === 'madeira' ? 'quebra_madeira' : 'arrombar', x + 0.5, z + 0.5, k, null, { alcance: T.dano > 60 ? 45 : 26 });
    sim.eventos.emitir('desabou', { x, z, k, y: h, tipo: e.t }); const perto = distJogador(sim, x, z); if (perto < 18 && T.dano > 0) { aviso(sim, T.dano > 60 ? 'base.estrutura.desabou' : 'base.estrutura.cedeu', undefined, 'ruim'); sim.mente.abalar({ panico: 0.18, estresse: 0.1, motivo: 'desabamento' }); }
    if (perto < 25) sim.cronica.registrar(t('base.cronica.desabou'), 0.35); this.abrirComodo(x, z, k - 1); this.abrirComodo(x, z, kb); this.revisar(x, z, k - 1);
  }
  /** Buraco feito de propósito na laje: cai entulho embaixo, e o que se apoiava ali volta a ser conferido. */
  furar(x, z, k) {
    const { sim } = this, m = sim.mundo, h = m.altura(x, z, k); if (Number.isNaN(h)) return; const e = this.em(x, z, k) || { x, z, k, t: this.tipoDoPiso(x, z, k), q: 0.8, cond: 1, cura: 1 }, T = this.tipo(e), kb = m.camadaAbaixo(x, z, h - 0.9); for (const o of m.objetosEm(x, z, k).slice()) this.despencar(o, x, z, kb); const embaixo = kb === NADA ? [] : sim.seresPerto(x + 0.5, z + 0.5, 0.8).filter((s) => s.vivo !== false && s.k === kb && Math.floor(s.x) === x && Math.floor(s.z) === z);
    this.tirar(x, z, k); m.mudarCelula(x, z, k, { altura: null, parede: 0, comodo: 0 }); for (const s of embaixo) this.esmagar(s, T, x, z); if (kb !== NADA && T.cai && !m.solido(x, z, kb)) m.por({ tipo: T.cai, x, z, k: kb }); barulho(sim, T.material === 'madeira' ? 'quebra_madeira' : 'arrombar', x + 0.5, z + 0.5, k, sim.jogador); this.revisar(x, z, k - 1);
  }
  despencar(o, x, z, kb) {
    const { sim } = this, m = sim.mundo; if (!m.objetos.has(o.id)) return; const M = movel(sim, o);
    if (o.tipo === 'item_chao' && kb !== NADA) { const { id, ...resto } = o; m.tirar(o); m.por({ ...resto, k: kb }); return; }
    if (o.itens) for (const i of o.itens) if (kb !== NADA) sim.itens.largar(i, x + 0.5, z + 0.5, kb); if (o.itens) o.itens = []; o.quebrada = true; m.tirar(o);
    if (kb !== NADA && M.material === 'madeira' && M.solido) soltar(sim, 'sarrafo', 2, x, z, kb); else if (kb !== NADA && M.material === 'metal' && M.solido) soltar(sim, 'sucata_metal', 1, x, z, kb);
  }
  cair(s, kb, h) { const { sim } = this; if (kb === NADA) return; s.k = kb; if (s === sim.jogador) { s.y = Math.max(s.y, h); frase(sim, 'base.estrutura.cai', undefined, 'medo'); return; } const alt = h - (sim.mundo.altura(s.x, s.z, kb) || 0); if (sim.serenados.lista.includes(s)) sim.serenados.ferir(s, { parte: 'perna_d', dano: 14 * alt, tipo: 'contusao', dx: 0, dz: 0, de: null }); else sim.saude.ferir(s, { parte: 'perna', tipo: 'contusao', gravidade: limitar(alt * 0.18, 0.2, 0.9), origem: t('base.origem.queda') }); }
  esmagar(s, T, x, z) {
    const { sim } = this; if (!T.dano) return; const so = sim.sementes.para('base'); if (sim.serenados.lista.includes(s)) { sim.serenados.ferir(s, { parte: so.chance(0.6) ? 'cabeca' : 'tronco', dano: T.dano * so.entre(0.7, 1.2), tipo: 'contusao', dx: 0, dz: 0, de: null }); sim.eventos.emitir('sangue', { x: s.x, y: (s.y || 0) + 0.2, z: s.z, k: s.k, dx: 0, dz: 0, qtd: 0.6, tipo: 'poca', ser: s }); return; }
    sim.saude.ferir(s, { parte: so.chance(0.5) ? 'cabeca' : 'tronco', tipo: 'contusao', gravidade: limitar(T.gravidade * so.entre(0.6, 1.1), 0, 1), origem: t('base.origem.laje') }); if (s === sim.jogador) sim.cronica.registrar(t('base.cronica.laje_em_cima'), 0.7);
  }

  // ---- cômodo ------------------------------------------------------------------------------------------------------
  /** Fechou parede e teto em volta desta célula? Então vira cômodo: som, umidade e sono passam a valer como dentro de casa. */
  fecharComodo(x, z, k) {
    const { sim } = this, m = sim.mundo; if (k < 0 || !m.pronto(x, z) || Number.isNaN(m.altura(x, z, k)) || m.comodo(x, z, k)) return null; const max = sim.dados['balance/base'].comodo.max_celulas; const s0 = m.setor(x, z); const vistos = new Set([chave(x, z, k)]), l = [[x, z, k]];
    for (let i = 0; i < l.length; i++) {
      const [a, b, q] = l[i]; if (!this.teto(a, b, q)) return null; if (l.length > max) return null; const h = m.altura(a, b, q);
      for (let d = 0; d < 4; d++) { if (FECHA.has(m.parede(a, b, q, d))) continue; const xn = a + DX[d], zn = b + DZ[d], kn = m.camadaPerto(xn, zn, h, 0.5); if (kn === NADA) { if (m.parede(a, b, q, d) && PAREDES[m.parede(a, b, q, d)].alt > 2) continue; return null; } if (FECHA.has(m.parede(xn, zn, kn, OPOSTO[d]))) continue; if (kn !== q || m.setor(xn, zn) !== s0 || m.comodo(xn, zn, kn)) return null; const c = chave(xn, zn, kn); if (!vistos.has(c)) { vistos.add(c); l.push([xn, zn, kn]); } }
    }
    const c = this.#novoComodo(s0, l, k); for (const [a, b] of l) m.mudarCelula(a, b, k, { comodo: c.i }); sim.eventos.emitir('comodo:novo', { comodo: c, predio: s0.predios[c.predio] }); aviso(sim, 'base.comodo.fechou', undefined, 'bom'); return c;
  }
  teto(x, z, k) { const m = this.sim.mundo, h = m.altura(x, z, k); for (let q = k + 1; q <= 8; q++) { const a = m.altura(x, z, q); if (a > h + 1.8 && a < h + 5) return true; } return false; }
  #novoComodo(s, l, k) {
    const cs = s.sx * 1000 + s.sz; const f = (this.feitos[cs] ??= { predio: null, comodos: [] }); let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity; for (const [a, b] of l) { x0 = Math.min(x0, a); z0 = Math.min(z0, b); x1 = Math.max(x1, a + 1); z1 = Math.max(z1, b + 1); }
    if (!f.predio) { f.predio = { i: s.predios.length, id: `pf${s.sx}_${s.sz}`, tipo: 'barraco', nome: t('base.comodo.predio'), x0, z0, x1, z1, base: this.sim.mundo.altura(l[0][0], l[0][1], k), pisos: 1, subsolos: 0, cobertura: 'zinco', estado: 'habitada', renda: 0, acab: 'madeira', feito: true, setor: cs }; s.predios[f.predio.i] = f.predio; }
    const i = s.comodos.length; const c = { i, id: `cf${s.sx}_${s.sz}_${i}`, predio: f.predio.i, tipo: 'barraco', k, x0, z0, x1, z1, area: l.length, setor: cs, feito: true }; s.comodos[i] = c; f.comodos.push(c); return c;
  }
  /** Perdeu o teto: o cômodo levantado volta a ser rua. */
  abrirComodo(x, z, k) { const m = this.sim.mundo, c = k >= -2 ? m.comodo(x, z, k) : null; if (!c?.feito || this.teto(x, z, k)) return; for (let b = c.z0; b < c.z1; b++) for (let a = c.x0; a < c.x1; a++) if (m.comodo(a, b, c.k) === c) m.mudarCelula(a, b, c.k, { comodo: 0 }); }
  /** O setor voltou à memória: devolve os cômodos levantados aos mesmos números de antes. */
  repor(s) { const f = this.feitos[s.sx * 1000 + s.sz]; if (!f) return; if (f.predio) s.predios[f.predio.i] = f.predio; for (const c of f.comodos) { while (s.comodos.length < c.i) s.comodos.push(null); s.comodos[c.i] = c; } }

  salvar() { return { celulas: [...this.celulas.values()].map((e) => { const { range, avisada, d: longe, vez, ...d } = e; return d; }), feitos: this.feitos }; }
  carregar(d) {
    this.celulas.clear(); this.frageis.clear(); this.feitos = {}; for (const e of Array.isArray(d?.celulas) ? d.celulas : []) if (Number.isInteger(e?.x) && Number.isInteger(e?.z) && Number.isInteger(e?.k)) this.por(e.x, e.z, e.k, { ...e, t: this.b.tipos[e.t] ? e.t : 'existente', q: num(e.q, 0.8, 0, 1), cond: num(e.cond, 1, 0, 1), cura: num(e.cura, 1, 0, 1), trinca: num(e.trinca, 0, 0, 3) });
    for (const [c, f] of Object.entries(d?.feitos || {})) if (f && Array.isArray(f.comodos)) this.feitos[c] = { predio: f.predio || null, comodos: f.comodos.filter((o) => Number.isInteger(o?.i) && o.i > 0) }; for (const s of this.sim.mundo.setores.values()) this.repor(s);
  }
}
