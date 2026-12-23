// A obra em si: etapas com material e tempo, pausa, mutirão, qualidade, cura do cimento e a entrega no mundo.
import { t } from '../core/texto.js';
import { limitar, anguloPara } from '../core/contas.js';
import { PISO } from '../world/tabelas.js';
import { movel, marca, existe, perto, chave, casas, minusculo, nomeMovel, frase, aviso, barulho, registrar, soltar, gastar, agir, distJogador, noLado, Estoque, textoDaQuantidade, nomeDaChave, quantidade, serve, DX, DZ, OPOSTO, NADA } from './base_util.js';
import { faltaDe } from './base_dano.js';
import { Lugar } from './base_lugar.js';

const PARA_AR = ['agua', 'cimento', 'cola', 'fita', 'tinta', 'areia', 'calcario'];
export class Obras {
  constructor(dono) { this.dono = dono; this.sim = dono.sim; this.lugar = new Lugar(dono); /** Serviço direto parado no meio: "receita:alvo" → minutos feitos. */ this.parados = new Map(); /** Quem está ajudando agora: id da obra → Map(id do ser → segundos) */ this.gente = new Map(); /** Pintura por célula: chave → { receita, dia } */ this.pinturas = new Map(); this.ini = null; }
  get B() { return this.sim.dados['balance/base']; }
  get C() { return this.sim.dados.construcoes; }

  // ---- contas de etapa ------------------------------------------------------------------------------------------------
  usa(e, gambi) { if (!gambi) return e.usa || {}; const u = {}; for (const [c, q] of Object.entries(e.usa || {})) u[c] = c === 'agua' ? casas(q * this.B.gambiarra.material) : Math.max(1, Math.ceil(q * this.B.gambiarra.material)); return u; }
  ferramentas(e, gambi) { const i = this.B.gambiarra.improvisa; return (e.ferramentas || []).map((f) => (gambi && i[f] ? `${f}|${i[f]}` : f)); }
  falta(C) { return Math.max(0, C.nivel - this.sim.habilidades.nivel(C.habilidade)); }
  minutos(C, e, gambi) { return e.minutos * (gambi ? this.B.gambiarra.tempo : 1) * (1 + this.B.habilidade.falta_por_nivel * this.falta(C)); }
  total(C, gambi) { let n = 0; for (const e of C.etapas) n += this.minutos(C, e, gambi); return n; }
  /** Sabe fazer? Motivo ou null. */
  sabe(id, C = this.C[id]) { if (C.segredo && !this.dono.conhece(id)) return t('base.motivo.nao_sei'); const f = this.falta(C), h = this.B.habilidade; return f > h.folga_niveis ? t('base.motivo.sem_jeito', { nome: minusculo(t(this.sim.dados.habilidades[C.habilidade].nome)), quer: C.nivel - h.folga_niveis, tenho: this.sim.habilidades.nivel(C.habilidade) }) : null; }
  /** De 0 a 1: jeito, capricho, luz, chuva, material úmido e ferramenta ruim. */
  qualidade(C, gambi, material, onde, ferramenta) { const { sim } = this, Q = this.B.qualidade; let q = Q.base + Q.nivel * (sim.habilidades.nivel(C.habilidade) - this.falta(C)) + (gambi ? 0 : Q.bem_feito); if (sim.energia.claridade(onde.x + 0.5, onde.z + 0.5, onde.k) < this.B.habilidade.escuro) q -= Q.escuro; if (sim.clima.chuvaEm(onde.x, onde.z, onde.k) > 0.25) q -= Q.chuva; q -= Q.molhado * (1 - limitar(material, 0, 1)); if (ferramenta && (ferramenta.cond ?? 1) < 0.35) q -= Q.ferramenta_ruim; if (gambi) q *= Q.gambiarra; return casas(limitar(q, Q.min, 1)); }
  /** Quanto a qualidade multiplica a vida da peça. */
  peso(q, gambi) { const [a, b] = this.B.qualidade.vida; return (a + (b - a) * q) * (gambi ? this.B.gambiarra.vida : 1); }
  feito(id, q, gambi) { return { receita: id, q, ...(gambi ? { gambi: true } : {}), em: Math.floor(this.sim.tempo.minutos), cond: 1 }; }

  // ---- pode? ------------------------------------------------------------------------------------------------------------
  pode(id, x, z, k, r, lado, { obj, gambi = false } = {}) {
    const C = this.C[id]; if (!C) return t('base.motivo.nada'); const sabe = this.sabe(id, C); if (sabe) return sabe; const a = this.lugar.achar(id, x, z, k, r, lado, obj); if (a.motivo) return a.motivo; const e = C.etapas[0]; return faltaDe(this.sim, this.usa(e, gambi), this.ferramentas(e, gambi));
  }
  iniciar(id, x, z, k, r, lado, { obj, gambi = false } = {}) {
    const C = this.C[id], a = this.lugar.achar(id, x, z, k, r, lado, obj); if (a.motivo) return { ok: false, motivo: a.motivo }; if (a.direta) { this.direta(id, C, a, gambi); return {}; }
    const { posto, obj: arv, ...alvo } = a; if (arv) alvo.arvore = arv.id; const o = this.sim.mundo.por({ ...posto, minha: true, vida: movel(this.sim, posto).vida, obra: { receita: id, gambi, etapa: 0, feito: 0, pago: false, q: [], qm: 1, alvo, guarda: null } }); this.dono.vigiar(o); const m = this.continuar(o); return m ? { ok: false, motivo: m } : { obj: o };
  }

  // ---- serviço direto: prender, trocar, pintar, abrir vão -----------------------------------------------------------------
  direta(id, C, a, gambi) {
    const { sim } = this, e = C.etapas[0], p = `${id}:${a.obj ? a.obj.id : `${a.x},${a.z},${a.k},${a.lado ?? ''}`}`, total = this.minutos(C, e, gambi), ja = Math.min(total * 0.95, this.parados.get(p) || 0), usa = this.usa(e, gambi), fer = this.ferramentas(e, gambi); const est = Estoque.de(sim), f = fer.length ? est.ferramenta(fer[0]) : null;
    const m = a.obj ? sim.mundo.centro(a.obj) : a.lado !== undefined ? { x: a.x + 0.5 + DX[a.lado] * 0.5, z: a.z + 0.5 + DZ[a.lado] * 0.5 } : { x: a.x + 0.5, z: a.z + 0.5 };
    return agir(sim, { nome: t('base.fazendo.obra', { nome: minusculo(t(C.nome)) }), minutos: total - ja, habilidade: C.habilidade, dificuldade: C.nivel / 10, pose: e.pose, som: e.som, alvo: m, ferramenta: f, obra: p, confere: () => this.lugar.achar(id, a.de?.x ?? a.x, a.de?.z ?? a.z, a.de?.k ?? a.k, a.r, a.de?.lado ?? a.lado, a.obj).motivo || faltaDe(sim, usa, fer),
      cancelou: (parte) => { if (this.parados.size > 60) this.parados.delete(this.parados.keys().next().value); this.parados.set(p, casas(ja + (total - ja) * parte)); }, fim: () => { this.parados.delete(p); const q = this.qualidade(C, gambi, this.gastarTudo(usa), a, f); this.entregarDireta(id, C, a, q, gambi); this.festa(C, m, a.k); sim.eventos.emitir('obra:pronta', { receita: id, x: a.x, z: a.z, k: a.k, obj: a.obj || null }); } });
  }
  gastarTudo(usa) { let s = 0, n = 0; for (const [c, q] of Object.entries(usa)) { const v = gastar(this.sim, c, q); s += v ?? 0.5; n++; } return n ? s / n : 1; }
  festa(C, m, k) { const p = this.sim.sementes.para('base'); if (C.nivel >= 2 && p.chance(0.5)) frase(this.sim, 'base.pronto'); }
  entregarDireta(id, C, a, q, gambi) {
    const { sim } = this, m = sim.mundo, F = C.faz, D = this.dono;
    switch (F.tipo) {
      case 'reforco': D.reforco.aplicar(a.obj, F.qual, q, gambi); break;
      case 'troca': { const { id: velho, tipo, vida, ...resto } = a.obj, max = Math.round(sim.dados.moveis[F.para].vida * this.peso(q, gambi)); m.tirar(a.obj); a.obj = m.por({ ...resto, tipo: F.para, vida: max, vidaMax: max, quebrada: false, feito: this.feito(id, q, gambi) }); break; }
      case 'travar': { const o = D.dano.parede(a.de.x, a.de.z, a.de.k, a.de.lado, true); if (o) { m.mudar(o, { travada: Math.round(F.soma * this.peso(q, gambi)), travadaQuem: undefined, feito: o.feito || this.feito(id, q, gambi) }); D.vigiar(o); } break; }
      case 'topo': D.vigiar(m.por({ tipo: F.objeto, x: a.x, z: a.z, k: a.k, r: a.lado, lado: a.lado, qual: F.qual, minha: true, ...(F.qual === 'choque' ? { ligado: true } : {}), feito: this.feito(id, q, gambi) })); break;
      case 'acab': this.pintar(id, C, a, q); break;
      case 'vao': D.dano.abrirVao(a.de.x, a.de.z, a.de.k, a.de.lado); break;
      case 'manta': { const e = D.estrutura.em(a.x, a.z, a.k) || D.estrutura.por(a.x, a.z, a.k, { t: D.estrutura.tipoDoPiso(a.x, a.z, a.k) }); e.manta = true; e.cond = Math.min(1, e.cond + 0.3); const c = m.comodo(a.x, a.z, m.camadaAbaixo(a.x, a.z, m.altura(a.x, a.z, a.k) - 0.9)); if (c) { const s = sim.ambiente.comodo(c); s.furo = casas(Math.max(0, (s.furo || 0) - this.B.manta.tapa * q / Math.sqrt(Math.max(1, c.area || 1)))); } m.mudarCelula(a.x, a.z, a.k, { piso: PISO.cimento }); break; }
      case 'furo': D.estrutura.furar(a.x, a.z, a.k); break;
    }
  }
  /** Tinta, cal ou reboco. Por fora muda a face das paredes daquela célula; por dentro, a cor do canto do cômodo (ver tintaEm). */
  pintar(id, C, { x, z, k, dentro }, q) { const { sim } = this, F = C.faz, m = sim.mundo; if (dentro) this.pinturas.set(chave(x, z, k), { receita: id, dia: sim.tempo.dia }); m.mudarCelula(x, z, k, { acab: dentro ? this.dono.acabEm(x, z, k) : this.dono.acab(F.acab) }); const c = m.comodo(x, z, k); if (c && F.mofo) { const s = sim.ambiente.comodo(c); s.mofo = casas(Math.max(0, (s.mofo || 0) * (1 - (F.mofo * q * 4) / Math.max(4, c.area || 4)))); } if (F.protege) for (let l = 0; l < 4; l++) { const o = m.paredeFeita(x, z, k, l); if (o?.feito) m.mudar(o, { feito: { ...o.feito, protege: Math.max(o.feito.protege || 0, F.protege) } }); } sim.eventos.emitir('pintou', { x, z, k, receita: id, dentro: !!dentro }); }

  /** Tinta em porta, janela ou móvel. */
  motivoPintar(o, id) {
    const { sim } = this, C = this.C[id]; if (!C?.faz.movel || !existe(sim, o)) return t('base.motivo.nada'); if (!perto(sim, o)) return t('motivo.longe'); const M = movel(sim, o); if (!['madeira', 'metal', 'tijolo', 'cimento', 'barro', 'plastico'].includes(M.material) || M.alto < 0.3 || o.obra || o.item || marca(sim, o, 'cadaver') || marca(sim, o, 'arvore')) return t('base.motivo.nao_pinta'); if (o.pintura?.receita === id) return t('base.motivo.ja_pintada');
    return this.sabe(id, C) || faltaDe(sim, this.usaPintura(C), C.etapas[0].ferramentas);
  }
  usaPintura(C) { const u = {}; for (const [c, q] of Object.entries(C.etapas[0].usa)) u[c] = c === 'agua' ? casas(q * this.B.pintura.movel_parte) : Math.max(1, Math.ceil(q * this.B.pintura.movel_parte)); return u; }
  pintarObj(o, id) {
    const { sim } = this, C = this.C[id]; return agir(sim, { nome: t('base.fazendo.pintar'), minutos: this.B.pintura.movel_min, habilidade: C.habilidade, dificuldade: 0.2, pose: 'mexer', alvo: sim.mundo.centro(o), confere: () => this.motivoPintar(o, id), fim: () => { for (const [c, q] of Object.entries(this.usaPintura(C))) gastar(sim, c, q); sim.mundo.mudar(o, { pintura: { receita: id, acab: C.faz.acab, dia: sim.tempo.dia } }); sim.mente.aliviar({ tedio: 0.04, motivo: 'obra' }); sim.eventos.emitir('pintou', { obj: o, x: o.x, z: o.z, k: o.k, receita: id }); } });
  }

  // ---- etapas --------------------------------------------------------------------------------------------------------------
  motivoContinuar(o) {
    if (!existe(this.sim, o) || !o.obra) return t('base.motivo.nada'); if (!perto(this.sim, o)) return t('motivo.longe'); if (o.obra.cura) return t('base.motivo.curando', { n: this.horasDeCura(o) }); const C = this.C[o.obra.receita]; if (!C) return t('base.motivo.nada'); const sabe = this.sabe(o.obra.receita, C); if (sabe) return sabe; const barra = this.barrado(o, C); if (barra) return barra; const e = C.etapas[o.obra.etapa]; return faltaDe(this.sim, o.obra.pago ? {} : this.resta(o, e), this.ferramentas(e, o.obra.gambi));
  }
  /** O lugar mudou enquanto a obra estava parada? */
  barrado(o, C) { const a = o.obra.alvo, m = this.sim.mundo; if (C.onde === 'acima') { if (!Number.isNaN(m.altura(a.x, a.z, a.K))) return t('base.motivo.ja_tem_laje'); const vao = this.dono.estrutura.b.tipos[C.faz.estrutura].vao; if (this.dono.estrutura.apoio(a.x, a.z, a.K, vao, a.H) > vao) return t('base.motivo.sem_apoio'); } if (C.onde === 'arvore' && !m.objetos.get(a.arvore)) return t('base.motivo.sem_arvore'); return null; }
  /** Material que esta etapa ainda pede, descontado o que já foi deixado na obra. */
  resta(o, e) { const u = this.usa(e, o.obra.gambi), g = o.obra.guarda; if (!g) return u; const r = {}; for (const [c, q] of Object.entries(u)) { const n = q - (g[c] || 0); if (n > 1e-6) r[c] = casas(n); } return r; }
  pagar(o, e, tirar = (c, q) => gastar(this.sim, c, q)) {
    const ob = o.obra, u = this.usa(e, ob.gambi); let s = 0, n = 0; for (const [c, q] of Object.entries(u)) { let quer = q; if (ob.guarda?.[c] > 0) { const p = Math.min(quer, ob.guarda[c]); ob.guarda[c] = casas(ob.guarda[c] - p); if (ob.guarda[c] <= 0) delete ob.guarda[c]; quer -= p; } if (quer > 1e-6) { const v = tirar(c, quer); s += v ?? 0.5; } else s += ob.qg ?? 0.9; n++; } if (ob.guarda && !Object.keys(ob.guarda).length) ob.guarda = null; ob.pago = true; ob.qm = n ? casas(s / n) : 1;
  }
  continuar(o) {
    const { sim } = this, ob = o.obra, C = this.C[ob.receita], motivo = this.motivoContinuar(o); if (motivo) return motivo; const e = C.etapas[ob.etapa], fer = this.ferramentas(e, ob.gambi), est = Estoque.de(sim), f = fer.length ? est.ferramenta(fer[0]) : null; if (!ob.pago) this.pagar(o, e); sim.mundo.mudar(o, { obra: ob }); const total = this.minutos(C, e, ob.gambi), ini = Math.min(ob.feito, total * 0.97), centro = sim.mundo.centro(o);
    const acao = agir(sim, { nome: t('base.fazendo.obra', { nome: minusculo(t(C.nome)) }), minutos: Math.max(0.2, total - ini), habilidade: C.habilidade, dificuldade: C.nivel / 10, peso: e.pose === 'cavar' ? 1.7 : 1.2, pose: C.onde === 'acima' ? 'golpe_cima' : e.pose, som: e.som, ferramenta: f, alvo: centro, obra: o.id, confere: () => (existe(sim, o) && o.obra ? this.barrado(o, C) : t('base.motivo.nada')),
      cancelou: (parte) => { if (!existe(sim, o) || !o.obra) return; ob.feito = casas(ini + (total - ini) * parte); sim.mundo.mudar(o, { obra: ob }); }, fim: () => this.fechar(o, f, true) });
    acao.contaObra = { o, ini, total }; return null;
  }
  /** Terminou a etapa: aparece no mundo, e a próxima começa sozinha se houver material. */
  fechar(o, ferramenta, eu) {
    const { sim } = this, ob = o.obra, C = this.C[ob.receita], e = C.etapas[ob.etapa]; ob.q.push(this.qualidade(C, ob.gambi, ob.qm, o, ferramenta)); ob.etapa++; ob.feito = 0; ob.pago = false; if (e.parede && ob.etapa < C.etapas.length) this.meiaParede(o, C, e.parede); sim.eventos.emitir('obra:etapa', { obj: o, receita: ob.receita, etapa: ob.etapa, etapas: C.etapas.length, x: o.x, z: o.z, k: o.k }); const c = sim.mundo.centro(o); if (e.pose === 'pregar' || e.pose === 'cavar') sim.eventos.emitir('poeira', { x: c.x, z: c.z, k: o.k, qtd: 0.4 });
    if (ob.etapa >= C.etapas.length) return this.completar(o, C); sim.mundo.mudar(o, { obra: ob }); if (!eu) return; const m = this.motivoContinuar(o); if (!m) { this.continuar(o); return; } aviso(sim, 'base.obra_parou', { nome: t(C.nome), motivo: m }, 'neutro');
  }
  /** Parede pela metade já segura alguma coisa e já tapa a vista. */
  meiaParede(o, C, tipo) { const { sim } = this, m = sim.mundo, a = o.obra.alvo; const velha = m.paredeFeita(a.x, a.z, a.k, a.lado); if (velha) m.tirar(velha); m.mudarParede(a.x, a.z, a.k, a.lado, tipo); const parte = o.obra.etapa / C.etapas.length, vida = Math.round(C.vida * parte * 0.45 * (o.obra.gambi ? this.B.gambiarra.vida : 1)); m.por({ tipo: 'parede_erguida', x: a.x, z: a.z, k: a.k, r: a.lado, lado: a.lado, parede: tipo, material: C.material, vida, vidaMax: vida, meia: true, kg: Math.round((C.kg || 20) * parte) }); }
  media(o) { const l = o.obra.q; let s = 0; for (const v of l) s += v; return l.length ? casas(s / l.length) : 0.5; }
  completar(o, C) {
    const { sim } = this, ob = o.obra, q = this.media(o), id = ob.receita; if (C.cura_h) { ob.cura = { falta: C.cura_h * 60, total: C.cura_h * 60, q, coberta: false, molhou: 0 }; if (C.faz.tipo === 'parede' || C.faz.tipo === 'laje') { const p = this.entregar(id, C, ob, q, ob.gambi, true, o); if (p?.id) ob.peca = p.id; } sim.mundo.mudar(o, { obra: ob, vida: movel(sim, o).vida }); this.dono.vigiar(o); aviso(sim, sim.clima.chuvaEm(ob.alvo.x, ob.alvo.z, ob.alvo.K ?? o.k) > 0.1 ? 'base.cura_chuva' : 'base.cura', { nome: t(C.nome), n: C.cura_h }); return; }
    sim.mundo.tirar(o); const p = this.entregar(id, C, ob, q, ob.gambi, false, o); this.pronto(id, C, o, p);
  }
  pronto(id, C, o, p) { const { sim } = this, F = C.faz, longe = distJogador(sim, o.x, o.z) > 30; if (F.devolve) for (const [c, n] of Object.entries(F.devolve)) soltar(sim, c, n, ...this.beira(o)); if (o.obra.guarda) this.devolver(o, 1); if (o.obra.cura?.coberta) soltar(sim, 'lona', 1, ...this.beira(o)); if (!longe) aviso(sim, 'base.obra_pronta', { nome: t(C.nome) }, 'bom'); this.festa(C, o, o.k); if (C.nivel >= 4 || ['torre', 'arvore'].includes(F.tipo)) sim.cronica.registrar(t('base.cronica.ergueu', { nome: minusculo(t(C.nome)) }), 0.4); if (!longe) sim.mente.aliviar({ tedio: 0.03, estresse: 0.015, motivo: 'obra' }); sim.eventos.emitir('obra:pronta', { receita: id, x: o.x, z: o.z, k: o.k, obj: p || null }); }
  /** Lugar para largar coisa: os pés de quem trabalha, ou a própria célula. */
  beira(o) { const j = this.sim.jogador; return this.sim.mundo.solido(o.x, o.z, o.k) && distJogador(this.sim, o.x, o.z) < 6 ? [Math.floor(j.x), Math.floor(j.z), j.k] : [o.x, o.z, o.k]; }

  // ---- entrega ----------------------------------------------------------------------------------------------------------------
  entregar(id, C, ob, q, gambi, verde, posto) {
    const { sim } = this, m = sim.mundo, F = C.faz, a = ob.alvo, D = this.dono, x2 = this.peso(q, gambi), feito = this.feito(id, q, gambi);
    switch (F.tipo) {
      case 'parede': { const velha = m.paredeFeita(a.x, a.z, a.k, a.lado); if (velha) m.tirar(velha); m.mudarParede(a.x, a.z, a.k, a.lado, F.parede); const cheia = Math.round(C.vida * x2), o = m.por({ tipo: 'parede_erguida', x: a.x, z: a.z, k: a.k, r: a.lado, lado: a.lado, parede: F.parede, material: C.material, vida: verde ? Math.round(cheia * this.B.cura.vida_ini) : cheia, vidaMax: cheia, ...(F.forte ? { forte: true } : {}), ...(F.farpado ? { farpado: true } : {}), kg: C.kg || 20, minha: true, feito }); if (F.acab) this.acabar(a.x, a.z, a.k, a.lado, F.acab); D.vigiar(o); this.fecharEmVolta(a.x, a.z, a.k, a.lado); return o; }
      case 'abertura': { const velha = m.paredeFeita(a.x, a.z, a.k, a.lado); if (velha) m.tirar(velha); m.mudarParede(a.x, a.z, a.k, a.lado, F.parede); const vida = Math.round(sim.dados.moveis[F.objeto].vida * x2), o = m.por({ tipo: F.objeto, x: a.x, z: a.z, k: a.k, r: a.lado, lado: a.lado, aberta: false, trancada: false, quebrada: false, vida, vidaMax: vida, minha: true, ...(F.campos || {}), feito }); D.vigiar(o); this.fecharEmVolta(a.x, a.z, a.k, a.lado); return o; }
      case 'objeto': { const M = sim.dados.moveis[F.objeto], vida = Math.max(1, Math.round(M.vida * x2)); if (M.solido) this.afastarItens(F.objeto, a); const o = m.por({ tipo: F.objeto, x: a.x, z: a.z, k: a.k, r: a.r, vida, vidaMax: vida, minha: true, ...(M.recipiente ? { itens: [], revistado: true, guardado: true } : {}), ...(M.marcas?.includes('eletrico') ? { ligado: true, queimado: false } : {}), ...(M.reserva_l || M.coleta_l ? { litros: 0 } : {}), ...(F.campos || {}), feito }); D.vigiar(o); D.arrasto.apoiou(o); return o; }
      case 'piso': m.mudarCelula(a.x, a.z, a.k, { piso: PISO[F.piso] }); return null;
      case 'laje': { m.mudarCelula(a.x, a.z, a.K, { altura: a.H, piso: PISO[F.piso], parede: 0, comodo: 0, ...(F.acab ? { acab: D.acab(F.acab) } : {}) }); D.estrutura.por(a.x, a.z, a.K, { t: F.estrutura, q, cura: verde ? 0.05 : 1, ...(gambi ? { gambi: true } : {}) }); D.estrutura.fecharComodo(a.x, a.z, a.k); return null; }
      case 'ponte': { const idp = `p${Math.floor(sim.tempo.minutos)}_${a.x}_${a.z}`; a.cels.forEach(([x, z], n) => { m.mudarCelula(x, z, a.K, { altura: casas(a.H + ((a.HF - a.H) * (n + 1)) / (a.cels.length + 1)), piso: PISO[F.piso], parede: 0, comodo: 0 }); D.estrutura.por(x, z, a.K, { t: F.estrutura, q, ponte: idp, devolve: C.etapas[0].usa.tabua || 1, ...(gambi ? { gambi: true } : {}) }); if (F.corrimao) for (const l of [(a.r + 1) % 4, (a.r + 3) % 4]) m.mudarParede(x, z, a.K, l, 'guarda_corpo'); }); return null; }
      case 'escada': { a.cels.forEach(([x, z], n) => m.mudarCelula(x, z, a.k, { altura: casas(a.h + a.sobe * (n + 1)), piso: PISO[F.piso] })); const s = m.setor(a.x, a.z); s?.pontos?.push({ tipo: 'escada', x: a.x, z: a.z, k: a.k, lado: a.r, feita: true }); return null; }
      case 'torre': D.alto.erguerTorre(a.x, a.z, a.k, a.r, { ...feito, vida: x2 }); return null;
      case 'arvore': D.alto.erguerArvore(a.x, a.z, a.k, a.r, { ...feito, vida: x2 }); return null;
    } return posto;
  }
  acabar(x, z, k, lado, acab) { const m = this.sim.mundo, a = this.dono.acab(acab), xn = x + DX[lado], zn = z + DZ[lado], kn = m.camadaPerto(xn, zn, m.altura(x, z, k)); if (!m.comodo(x, z, k)) m.mudarCelula(x, z, k, { acab: a }); if (kn !== NADA && !m.comodo(xn, zn, kn)) m.mudarCelula(xn, zn, kn, { acab: a }); }
  fecharEmVolta(x, z, k, lado) { const E = this.dono.estrutura, m = this.sim.mundo; if (E.fecharComodo(x, z, k)) return; const xn = x + DX[lado], zn = z + DZ[lado], kn = m.camadaPerto(xn, zn, m.altura(x, z, k)); if (kn !== NADA) E.fecharComodo(xn, zn, kn); }
  /** O que estava no chão vai para os pés de quem fez, e não para dentro do móvel. */
  afastarItens(tipo, a) { const { sim } = this, m = sim.mundo, tam = sim.dados.moveis[tipo].tam, [w, d] = a.r % 2 ? [tam[1], tam[0]] : tam, j = sim.jogador; for (let b = 0; b < d; b++) for (let c = 0; c < w; c++) for (const o of [...m.objetosEm(a.x + c, a.z + b, a.k)]) if (o.tipo === 'item_chao' && o.item) { const { id, ...resto } = o; if (distJogador(sim, a.x, a.z) < 8) { m.tirar(o); sim.itens.largar(resto.item, j.x, j.z, j.k); } } }

  // ---- cura --------------------------------------------------------------------------------------------------------------------
  horasDeCura(o) { return Math.max(1, Math.ceil(o.obra.cura.falta / 60)); }
  /** Minutos de tempo em cima do cimento. longo: a pessoa estava fora, vale a média do mês. */
  curar(o, min, longo = false) {
    const { sim } = this, ob = o.obra, c = ob.cura, C = this.C[ob.receita], V = this.B.cura, a = ob.alvo, m = sim.mundo; if (!c || !C) return; const x = a.x, z = a.z, k = a.K ?? a.k; const ceu = sim.clima.agora(x, z); let chuva = 0; if (!c.coberta && !m.coberto(x, z, k)) chuva = longo ? (sim.tempo.data.mes >= 5 && sim.tempo.data.mes <= 9 ? 0.03 : 0.2) : ceu.chuva;
    const calor = longo ? 24 : ceu.temp ?? 24, parte = 1 - c.falta / c.total; let ritmo = calor < 14 ? V.frio_mult : calor > 29 ? V.calor_mult : 1; if (chuva > V.chuva_min) { ritmo *= 1 - 0.65 * Math.min(1, chuva); const perde = V.chuva_perde * chuva * (min / 60) * (parte < V.lavou_em ? 1.6 : parte < 0.6 ? 0.8 : 0.15); c.q = Math.max(this.B.qualidade.min, c.q - perde); if (!c.lavou && parte < V.lavou_em && !longo) { c.lavou = true; if (distJogador(sim, x, z) < 20) frase(sim, 'base.cura_lavou', undefined, 'medo'); } }
    if (!longo && ceu.sol > 0.6 && calor > 27 && chuva < 0.05 && !(c.molhou > sim.tempo.minutos) && parte < 0.7) c.q = Math.max(this.B.qualidade.min, c.q - V.seco_perde * (min / 60)); c.falta -= min * ritmo; const p = limitar(1 - c.falta / c.total, 0, 1);
    if (C.faz.tipo === 'laje') { const e = this.dono.estrutura.em(x, z, k); if (!e) { m.tirar(o); return; } e.cura = casas(Math.max(0.05, p)); e.q = casas(c.q); } else if (ob.peca) { const w = m.objetos.get(ob.peca); if (!w) { m.tirar(o); return; } const cheia = Math.round(C.vida * this.peso(c.q, ob.gambi)), alvo = cheia * (V.vida_ini + (1 - V.vida_ini) * p), antes = w.vidaMax * (V.vida_ini + (1 - V.vida_ini) * Math.max(0, parte)); w.vida = Math.max(1, Math.round(alvo - Math.max(0, antes - w.vida))); w.vidaMax = cheia; w.feito.q = casas(c.q); m.mudar(w, { vida: w.vida }); }
    if (c.falta > 0) return; c.falta = 0; m.tirar(o); let peca = ob.peca ? m.objetos.get(ob.peca) : null; if (C.faz.tipo === 'laje') { const e = this.dono.estrutura.em(x, z, k); e.cura = 1; } else if (!ob.peca) peca = this.entregar(ob.receita, C, ob, casas(c.q), ob.gambi, false, o); this.pronto(ob.receita, C, o, peca);
  }
  /** Pé no cimento fresco: marca, e a peça nunca mais é a mesma. */
  pisouFresco(o, s) { const c = o.obra?.cura, V = this.B.cura; if (!c || this.C[o.obra.receita]?.faz.tipo !== 'piso' || 1 - c.falta / c.total > V.pisada_ate) return; c.q = Math.max(this.B.qualidade.min, c.q - V.pisada_perde); if (s === this.sim.jogador) frase(this.sim, 'base.cura_pisou'); }
  minuto(m) { for (const o of [...this.dono.manter.ativos]) if (o.obra?.cura && existe(this.sim, o)) this.curar(o, 1); if (this.gente.size) for (const [id, l] of this.gente) if (!this.sim.mundo.objetos.has(id)) this.gente.delete(id); else for (const [q, s] of l) if (this.sim.segundos - s > 3) l.delete(q); return m; }
  voltou(setor, minutos) { if (minutos < 1) return; for (const id of [...setor.ids]) { const o = this.sim.mundo.objetos.get(id); if (o?.obra?.cura) this.curar(o, minutos, minutos > 360); } }

  // ---- mutirão -------------------------------------------------------------------------------------------------------------------
  /** Quanto a mais rende com quem está junto. */
  extra(o) {
    const M = this.B.mutirao, { sim } = this, agora = sim.segundos, ids = new Set(); let v = 0, n = 0; const soma = (s) => { if (n >= M.max || ids.has(s.id)) return; ids.add(s.id); n++; const C = this.C[o.obra?.receita]; v += M.por_pessoa * (1 + M.nivel * sim.habilidades.nivel(C?.habilidade || 'carpintaria', s)); };
    const l = this.gente.get(o.id); if (l) for (const [id, seg] of l) { if (agora - seg > 1.5) continue; const s = sim.npcs.lista.find((q) => q.id === id); if (s?.vivo) soma(s); } for (const s of this.dono.ajudantes(o.x + 0.5, o.z + 0.5, o.k)) if (!s.morador && !s.tarefa) { soma(s); this.batente(s, o); } return Math.min(M.teto - 1, v);
  }
  /** Quem acompanha não fica de braço cruzado: vira para a obra e bate junto. */
  batente(s, o) { if (!s.ia || s.vel > 0.05 || s.ia.rota || !s.pose) return; const { sim } = this, c = sim.mundo.centro(o); s.ia.olha = anguloPara(c.x - s.x, c.z - s.z); s.ia.olhaEm = sim.segundos + 2; if (s.pose.acao === 'parado' || s.pose.acao === 'pregar') s.pose = { acao: 'pregar', t: s.pose.acao === 'pregar' ? s.pose.t % 0.9 : 0, dur: 2 }; }
  passo(dt) { const { sim } = this, a = sim.acoes.atual, c = a?.contaObra; if (!c) return; const o = c.o; if (!o.obra) return; if (c.em === undefined || sim.segundos >= c.em) { c.em = sim.segundos + 0.5; c.x = this.extra(o); } const x = c.x; if (x > 0) a.t = Math.min(a.segundos, a.t + dt * x); o.obra.feito = c.ini + (c.total - c.ini) * Math.min(1, a.t / a.segundos); }
  /** Uma pessoa trabalha dt segundos nesta obra, conserto ou tábua. null, ou por que não rende. */
  ajudar(ser, o, dt) {
    const { sim } = this, M = this.B.mutirao; if (!existe(sim, o)) return t('base.motivo.nada'); if (!ser?.vivo) return t('base.motivo.nada'); if (Math.hypot(ser.x - o.x - 0.5, ser.z - o.z - 0.5) > M.alcance_m + 1 || Math.abs(ser.k - o.k) > 1) return t('motivo.longe'); if (!o.obra) return this.servico(ser, o, dt); if (o.obra.cura) return t('base.motivo.curando', { n: this.horasDeCura(o) }); const C = this.C[o.obra.receita]; if (!C) return t('base.motivo.nada');
    let l = this.gente.get(o.id); if (!l) this.gente.set(o.id, (l = new Map())); l.set(ser.id, sim.segundos); if (sim.acoes.atual?.contaObra?.o === o) return null; const e = C.etapas[o.obra.etapa]; const barra = this.barrado(o, C); if (barra) return barra;
    if (!o.obra.pago) { const d = this.despensa(o), falta = []; for (const [c, q] of Object.entries(this.resta(o, e))) if (d.tem(c) + 1e-6 < q) falta.push(t('base.motivo.falta', { nome: nomeDaChave(sim, c), tem: casas(d.tem(c)), quer: q })); if (falta.length) return falta[0]; this.pagar(o, e, (c, q) => d.gasta(c, q)); sim.mundo.mudar(o, { obra: o.obra }); }
    const total = this.minutos(C, e, o.obra.gambi), antes = Math.floor((o.obra.feito / total) * 8); o.obra.feito += (dt / sim.tempo.segundosPorMinuto) * M.sozinho * (1 + M.nivel * sim.habilidades.nivel(C.habilidade, ser)); this.ruido(e, ser, dt); if (o.obra.feito >= total) this.fechar(o, null, false); else if (Math.floor((o.obra.feito / total) * 8) !== antes) sim.mundo.mudar(o, { obra: o.obra }); return null;
  }
  ruido(e, ser, dt) { if (!e.som) return; ser.baque = (ser.baque || 0) - dt; if (ser.baque > 0) return; ser.baque = 1.9; barulho(this.sim, e.som, ser.x, ser.z, ser.k, ser); }
  /** Conserto e tábua feitos por outra pessoa, com o que houver em volta. */
  servico(ser, o, dt) {
    const { sim } = this, M = this.B.mutirao, D = this.dono; const d = this.despensa(o), tabua = !!D.reforco.tipoDe(o) && !(o.tabuas >= 1) && !o.aberta, quer = tabua && !this.precisaConserto(o) ? 'tabua' : 'conserto'; let usa, minutos; if (quer === 'tabua') { const e = this.C.tabua_vao.etapas[0]; usa = this.usa(e); minutos = e.minutos; } else { const c = D.dano.orcamento(o); if (c.motivo) return c.motivo; usa = c.usa; minutos = c.minutos; } for (const [c, q] of Object.entries(usa)) if (d.tem(c) + 1e-6 < q) return t('base.motivo.falta', { nome: nomeDaChave(sim, c), tem: casas(d.tem(c)), quer: q });
    const s = o.servico?.quer === quer ? o.servico : (o.servico = { quer, feito: 0 }); s.feito += (dt / sim.tempo.segundosPorMinuto) * M.sozinho; this.ruido({ som: 'martelo' }, ser, dt); if (s.feito < minutos) return null; delete o.servico; let q = 0; for (const [c, n] of Object.entries(usa)) q += d.gasta(c, n); const media = q / Math.max(1, Object.keys(usa).length); if (quer === 'tabua') D.reforco.aplicar(o, 'tabua', casas(0.45 * media + 0.05 * sim.habilidades.nivel('carpintaria', ser))); else D.dano.inteirar(o, 0.8 * media); return null;
  }
  precisaConserto(o) { const D = this.dono.dano; if (o.obra || !movel(this.sim, o).quebra && !o.feito) return false; const max = D.max(o); return (o.vida ?? max) < max * 0.7 || !!o.quebrada; }
  /** O que há em caixa aberta e no chão perto da obra, para quem não é o jogador. */
  despensa(o) {
    const { sim } = this, m = sim.mundo, l = []; for (const q of m.objetosPerto(o.x + 0.5, o.z + 0.5, this.B.mutirao.busca_m, o.k)) { if (q.tipo === 'item_chao' && q.item) l.push([q.item, q, null]); else if (q.itens && (q.revistado || q.guardado) && !marca(sim, q, 'cadaver')) for (const i of q.itens) l.push([i, q, q.itens]); } const bom = (i, c) => (c === 'agua' ? i.liquido?.tipo === 'agua' : serve(sim, i, c));
    return { tem: (c) => { let n = 0; for (const [i] of l) if (bom(i, c)) n += quantidade(sim, i, c); return n; }, gasta: (c, n) => { let falta = n, q = 0; for (const [i, onde, lista] of l) { if (falta <= 1e-6) break; if (!bom(i, c)) continue; const tem = quantidade(sim, i, c), tira = Math.min(falta, tem); if (!(tira > 0)) continue; q += tira * (i.cond ?? 1); falta -= tira; const u = sim.dados.itens[i.tipo].usos; if (c === 'agua') { i.liquido.litros = casas(i.liquido.litros - tira); if (i.liquido.litros <= 0.01) delete i.liquido; } else if (u) { const resta = tem - tira; i.qtd = Math.max(1, Math.ceil(resta / u - 1e-6)); i.usos = casas(resta - (i.qtd - 1) * u); if (resta > 1e-6) { /* sobrou uso */ } else i.qtd = 0; } else i.qtd = casas((i.qtd ?? 1) - tira); if (c !== 'agua' && !(i.qtd > 0)) { if (lista) lista.splice(lista.indexOf(i), 1); else m.tirar(onde); } if (m.objetos.has(onde.id)) m.mudar(onde, lista ? { itens: lista } : { item: i }); } sim.itens.mexeu?.(); return n > 0 ? q / n : 1; } };
  }

  // ---- mexer na obra ----------------------------------------------------------------------------------------------------------------
  daObra(s, o, longe = true) { return !existe(s, o) || !o.obra ? t('base.motivo.nada') : longe && !perto(s, o) ? t('motivo.longe') : null; }
  /** Tudo que as etapas seguintes vão pedir. */
  pedido(o) { const ob = o.obra, C = this.C[ob.receita], r = {}; C.etapas.forEach((e, n) => { if (n < ob.etapa || (n === ob.etapa && ob.pago)) return; for (const [c, q] of Object.entries(this.usa(e, ob.gambi))) r[c] = (r[c] || 0) + q; }); for (const c in ob.guarda || {}) if (r[c]) { r[c] = casas(r[c] - ob.guarda[c]); if (r[c] <= 1e-6) delete r[c]; } return r; }
  devolver(o, parte) { const g = o.obra.guarda; if (!g) return; for (const [c, q] of Object.entries(g)) { const tipo = c.split('|')[0]; if (this.sim.dados.itens[tipo]) soltar(this.sim, tipo, Math.floor(q * parte), ...this.beira(o)); } o.obra.guarda = null; }
  cancelar(o) {
    const { sim } = this, ob = o.obra, C = this.C[ob.receita], m = sim.mundo; const parte = this.B.obra.volta; const l = {}; C.etapas.forEach((e, n) => { if (n > ob.etapa || (n === ob.etapa && !ob.pago)) return; for (const [c, q] of Object.entries(this.usa(e, ob.gambi))) { const tipo = c.split('|')[0]; if (PARA_AR.includes(tipo) || !sim.dados.itens[tipo]) continue; l[tipo] = (l[tipo] || 0) + q * parte; } }); this.devolver(o, 1); const onde = this.beira(o); if (!ob.cura) for (const [tipo, q] of Object.entries(l)) soltar(sim, tipo, Math.floor(q), ...onde); if (ob.cura?.coberta) soltar(sim, 'lona', 1, ...onde);
    if (C.faz.tipo === 'parede' || C.faz.tipo === 'abertura') { const a = ob.alvo, w = m.paredeFeita(a.x, a.z, a.k, a.lado); if (w) { m.tirar(w); m.mudarParede(a.x, a.z, a.k, a.lado, a.era === 'quebrada' ? 'quebrada' : 'nada'); this.dono.estrutura.revisar(a.x, a.z, a.k); } } if (ob.cura && C.faz.tipo === 'laje') this.dono.estrutura.ceder(ob.alvo.x, ob.alvo.z, ob.alvo.K); if (m.objetos.has(o.id)) m.tirar(o); sim.eventos.emitir('obra:cancelada', { receita: ob.receita, x: o.x, z: o.z, k: o.k });
  }
  /** Veio carro, fogo ou pancada: a obra desmonta. */
  ruir(o) { const g = o.obra; this.devolver(o, 0.5); const C = this.C[g.receita]; const m = this.sim.mundo; if (C?.material === 'madeira') soltar(this.sim, 'sarrafo', 2, o.x, o.z, o.k); if (m.objetos.has(o.id)) m.tirar(o); }

  ligar() {
    const { sim } = this; const V = this.B.cura; const gambi = (a) => a.capricho === 'gambiarra'; const ocupado = (s) => (s.jogador.dormindo ? t('motivo.ocupado') : null);
    registrar(sim, 'Construir', { validar: (s, a) => ocupado(s) || this.pode(a.receita, a.x, a.z, a.k, a.r, a.lado, { obj: a.obj, gambi: gambi(a) }), executar: (s, a) => this.iniciar(a.receita, a.x, a.z, a.k, a.r, a.lado, { obj: a.obj, gambi: gambi(a) }) });
    registrar(sim, 'Pintar', { validar: (s, { obj, receita }) => ocupado(s) || this.motivoPintar(obj, receita), executar: (s, { obj, receita }) => { this.pintarObj(obj, receita); } });
    registrar(sim, 'ContinuarObra', { validar: (s, { obj }) => ocupado(s) || this.motivoContinuar(obj), executar: (s, { obj }) => { this.continuar(obj); } });
    registrar(sim, 'CancelarObra', { validar: (s, { obj }) => this.daObra(s, obj), executar: (s, { obj }) => { if (s.acoes.atual?.contaObra?.o === obj) s.acoes.cancelar('desistiu'); agir(s, { nome: t('base.fazendo.desmanchar'), minutos: this.B.obra.desmancha_min, semRitmo: true, alvo: s.mundo.centro(obj), confere: () => this.daObra(s, obj), fim: () => this.cancelar(obj) }); } });
    registrar(sim, 'AbastecerObra', { validar: (s, { obj }) => { const m = this.daObra(s, obj); if (m) return m; if (obj.obra.cura) return t('base.motivo.curando', { n: this.horasDeCura(obj) }); const est = Estoque.de(s), p = Object.keys(this.pedido(obj)); if (!p.length) return t('base.motivo.obra_abastecida'); return p.some((c) => est.tem(c) > 0) ? null : t('base.motivo.falta', { nome: nomeDaChave(s, p[0]), tem: 0, quer: this.pedido(obj)[p[0]] }); }, executar: (s, { obj }) => { agir(s, { nome: t('base.fazendo.abastecer'), minutos: this.B.obra.abastece_min, semRitmo: true, peso: 1.5, pose: 'agachar_mexer', alvo: s.mundo.centro(obj), confere: () => this.daObra(s, obj), fim: () => { const est = new Estoque(s), g = { ...(obj.obra.guarda || {}) }; let q = 0, n = 0; for (const [c, quer] of Object.entries(this.pedido(obj))) { const tem = Math.min(quer, c === 'agua' ? est.tem(c) : Math.floor(est.tem(c))); if (!(tem > 0)) continue; q += gastar(s, c, tem) ?? 0.8; n++; g[c] = casas((g[c] || 0) + tem); } obj.obra.guarda = g; obj.obra.qg = n ? casas(q / n) : 0.9; s.mundo.mudar(obj, { obra: obj.obra }); frase(s, 'base.abasteceu'); } }); } });
    registrar(sim, 'CobrirObra', { validar: (s, { obj }) => this.daObra(s, obj) || (!obj.obra.cura ? t('base.motivo.nao_cura') : obj.obra.cura.coberta ? t('base.motivo.ja_tem') : s.mundo.coberto(obj.obra.alvo.x, obj.obra.alvo.z, obj.obra.alvo.K ?? obj.k) ? t('base.motivo.ja_coberta') : Estoque.de(s).tem('lona') >= 1 ? null : t('base.motivo.falta', { nome: nomeDaChave(s, 'lona'), tem: 0, quer: 1 })), executar: (s, { obj }) => { agir(s, { nome: t('base.fazendo.cobrir'), minutos: 3, semRitmo: true, alvo: s.mundo.centro(obj), confere: () => (this.daObra(s, obj) || (obj.obra.cura ? null : t('base.motivo.nada'))), fim: () => { if (gastar(s, 'lona', 1) === null) return; obj.obra.cura.coberta = true; s.mundo.mudar(obj, { obra: obj.obra, coberta: true }); frase(s, 'base.cobriu'); } }); } });
    registrar(sim, 'MolharObra', { validar: (s, { obj }) => this.daObra(s, obj) || (!obj.obra.cura ? t('base.motivo.nao_cura') : obj.obra.cura.molhou > s.tempo.minutos ? t('base.motivo.ja_molhada') : Estoque.de(s).tem('agua') >= 3 ? null : t('base.motivo.falta_agua', { nome: nomeDaChave(s, 'agua'), tem: casas(Estoque.de(s).tem('agua')), quer: 3 })), executar: (s, { obj }) => { agir(s, { nome: t('base.fazendo.molhar'), minutos: 2, semRitmo: true, som: 'agua', alvo: s.mundo.centro(obj), confere: () => this.daObra(s, obj), fim: () => { if (!obj.obra.cura || gastar(s, 'agua', 3) === null) return; const c = obj.obra.cura; c.q = Math.min(1, casas(c.q + V.molhada)); c.molhou = Math.floor(s.tempo.minutos + 720); s.mundo.mudar(obj, { obra: obj.obra }); frase(s, 'base.molhou'); } }); } });
  }
  /** Para a tela. */
  quadro(o) {
    const ob = o?.obra; if (!ob) return null; const C = this.C[ob.receita]; if (!C) return null; const { sim } = this, est = Estoque.de(sim), ult = C.etapas.length, n = Math.min(ob.etapa, ult - 1), e = C.etapas[n]; const nome = t(C.nome); if (ob.cura) { const p = limitar(1 - ob.cura.falta / ob.cura.total, 0, 1); return { nome, etapa: ult, etapas: ult, etapaNome: t('base.etapa.cura'), parte: p, falta: t(ob.cura.q < 0.4 ? 'base.cura_ruim' : 'base.cura_falta', { n: this.horasDeCura(o) }), precisa: [], curando: true, gambiarra: !!ob.gambi, qualidade: casas(ob.cura.q), coberta: !!ob.cura.coberta }; }
    const total = this.total(C, ob.gambi); let ja = Math.min(ob.feito, this.minutos(C, e, ob.gambi)); for (let i = 0; i < ob.etapa; i++) ja += this.minutos(C, C.etapas[i], ob.gambi); const precisa = Object.entries(ob.pago ? {} : this.resta(o, e)).map(([c, q]) => ({ texto: textoDaQuantidade(sim, c, q), tem: casas(est.tem(c)), quer: q, ok: est.tem(c) + 1e-6 >= q })); const f = precisa.filter((q) => !q.ok); return { nome, etapa: ob.etapa + 1, etapas: ult, etapaNome: t(`base.etapa.${e.id}`), parte: limitar(ja / total, 0, 1), falta: f.length ? t('base.falta_para', { itens: f.map((q) => q.texto).join(', ') }) : faltaDe(sim, {}, this.ferramentas(e, ob.gambi)) || '', precisa, curando: false, gambiarra: !!ob.gambi, qualidade: this.media(o), coberta: false };
  }
  opcoes(o, l) {
    if (!o.obra) return; const { sim } = this, poe = (c, comando, prioridade) => l.push({ texto: t(c), comando, args: { obj: o }, prioridade }); if (o.obra.cura) { if (!o.obra.cura.coberta && !sim.mundo.coberto(o.obra.alvo.x, o.obra.alvo.z, o.obra.alvo.K ?? o.k)) poe('base.op.cobrir', 'CobrirObra', 6); poe('base.op.molhar', 'MolharObra', 3); } else { l.push({ texto: t('base.op.continuar', { nome: minusculo(t(this.C[o.obra.receita].nome)) }), comando: 'ContinuarObra', args: { obj: o }, prioridade: 10 }); if (Object.keys(this.pedido(o)).length) poe('base.op.abastecer', 'AbastecerObra', 5); } poe('base.op.desistir', 'CancelarObra', -5);
  }
  /** Cores que dá para passar agora nesta peça da casa. */
  opcoesDeTinta(o, l) { const D = this.dono; if (!(o.minha || o.feito || D.lar.em(o.x + 0.5, o.z + 0.5))) return; for (const [id, C] of Object.entries(this.C)) if (C.faz.movel && !this.motivoPintar(o, id)) l.push({ texto: t('base.op.pintar', { nome: t(C.nome) }), comando: 'Pintar', args: { obj: o, receita: id }, prioridade: -9 }); }
  salvar() { return { parados: [...this.parados], pinturas: [...this.pinturas] }; }
  carregar(d) { this.parados = new Map(Array.isArray(d?.parados) ? d.parados.filter((p) => Array.isArray(p) && this.C[String(p[0]).split(':')[0]]) : []); this.pinturas = new Map(Array.isArray(d?.pinturas) ? d.pinturas : []); this.gente.clear(); }
}
export { noLado, OPOSTO, nomeMovel };