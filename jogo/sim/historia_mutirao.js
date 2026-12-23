// A cada quinzena o bairro tem um problema novo, e alguém pendura um cartaz pedindo ajuda. Assinar, recusar, cumprir e falhar deixam marca.
// Comandos: AceitarObjetivo { id }, RecusarObjetivo { id }, Depositar { obj, item }, EntregarRecado { obj }.
import { t, frases } from '../core/texto.js';
import { variacao, fixo } from './historia_cena.js';
import { perto } from './infra_base.js';
import { serve } from './historia_eventos_porta.js';
import { saquear, MORADIA, vazio } from './historia_eventos_rua.js';
const PUBLICO = new Set(['associacao', 'escola', 'creche', 'igreja', 'igrejinha', 'posto_saude', 'mercadinho', 'padaria', 'bar', 'clube', 'biblioteca', 'posto_gasolina', 'feira_coberta', 'restaurante', 'farmacia', 'escola_samba', 'comercio_quadra', 'banca', 'lan_house', 'salao_beleza', 'loja', 'estacao_trem', 'oficina']);
/** Etapa em que a promessa está. */
const DITO = 0, LIDO = 1, ASSINOU = 2, JUNTOU = 3, ENTREGOU = 4, CHEGOU = 5, FEITO = 6;
const litrosDe = (i) => (i.liquido && /agua/.test(i.liquido.tipo) ? i.liquido.litros : /^agua_mineral$/.test(i.tipo) ? 0.5 * (i.qtd ?? 1) : 0);

export class Mutiroes {
  constructor(o) { this.o = o; this.zerar(); }
  zerar() { this.ativo = null; this.passados = []; this.n = 0; }
  get sim() { return this.o.sim; } get A() { return this.sim.acontecimentos; } get p() { return this.o.palco; } get E() { return this.sim.dados['balance/historia'].epocas; } get q() { return this.sim.dados['balance/historia'].objetivos.mutirao; }

  /** Começa uma quinzena: o que muda na rua e o pedido de ajuda. */
  epoca(id) {
    this.#encerrarAntigo(); const E = this.E[id]; if (!E) return; const v = {}; this.ativo = { id: `m${++this.n}`, epoca: id, dia: this.o.hoje, ate: this.o.hoje + Math.round(this.q.prazo_dias), etapa: DITO, falta: E.pede.agua_l ?? E.pede.n, v, pronto: false }; this.#mudarRua(id, E); this.#marcarLugar();
  }
  #marcarLugar() {
    const a = this.ativo, p = this.p, { sim } = this; if (!a || a.pr) return; const casa = p.casa(), centro = casa ? { x: (casa.x0 + casa.x1) / 2, z: (casa.z0 + casa.z1) / 2 } : sim.jogador, [d0, d1] = this.q.dist_m; const l = p.predios(d0, d1, (r) => PUBLICO.has(r.tipo) && !this.A.usado(r.id), centro); const lp = l.length ? l : p.predios(d0, d1, (r) => vazio(this.A)(r), centro); if (!lp.length) return; const s = fixo(sim, 'mutirao', a.id), pr = s.um(lp); const l2 = p.predios(40, d1 + 60, (r) => MORADIA.has(r.tipo) && r.id !== pr.id && r.id !== this.A.casaId() && !this.A.usado(r.id), centro); if (!l2.length) return; const b = s.um(l2);
    this.A.usar(pr.id); this.A.usar(b.id); const x = Math.round((pr.x0 + pr.x1) / 2), z = Math.round((pr.z0 + pr.z1) / 2), g = p.alguem(), g2 = p.alguem(); Object.assign(a, { pr: pr.id, pr2: b.id, px: x, pz: z, qx: Math.round((b.x0 + b.x1) / 2), qz: Math.round((b.z0 + b.z1) / 2) }); const via = sim.mapa.viaPerto(a.qx, a.qz, 90)?.nome; const n2 = sim.mapa.nomeDoPredio(b); a.v = { n: a.falta, oque: t(`historia.mutirao.oque.${a.epoca}`), nome: g.nome, nome2: g2.nome.split(' ')[0], lugar: sim.mapa.nomeDoPredio(pr), lugar2: via ? `${n2}, ${via}` : n2, bairro: sim.mapa.bairro(x, z).nome, dia_max: a.ate };
    this.A.cena({ tipo: 'cartaz', x, z, pr: pr.id, mutirao: a.id, firme: true }); this.A.cena({ tipo: 'recado', x: a.qx, z: a.qz, pr: b.id, mutirao: a.id, firme: true });
  }
  /** Mudança de território que se vê: rua fechada, casas vazias, covas, uma coluna deles mais perto, uma voz a menos no rádio. */
  #mudarRua(id, E) {
    const p = this.p, { sim } = this, A = this.A, m = sim.tempo.minutos, cid = `q${this.n}`; if (E.muda === 'bloqueio') { const q = p.naRua(45, 130) || p.naRua(30, 160); if (q) { A.cena({ tipo: 'bloqueio', x: q.x, z: q.z, id: cid, tropa: id === 'tropa' }); sim.mapa.fechar({ id: cid, x: q.x, z: q.z, texto: t('historia.epoca.bloqueio') }); } }
    else if (E.muda === 'covas') { const q = p.ponto(35, 140, (x, z) => p.aoAr(x, z) && !p.ehRua(x, z) && p.livre(x + 5, z) && p.livre(x - 5, z)); if (q) { A.cena({ tipo: 'covas', x: q.x, z: q.z, id: cid }); sim.mapa.anotar({ texto: t('historia.epoca.covas'), x: q.x, z: q.z, tipo: 'pista', marca: cid }); } }
    else if (E.muda === 'saque') for (let i = 0; i < 4; i++) saquear(A, p.predios(30, 170, vazio(A)), 'saque_alheio');
    else if (E.muda === 'horda') { const P = sim.populacao, j = sim.jogador, alvo = P.bloco(j.x + p.s.entre(-60, 60), j.z + p.s.entre(-60, 60)); let falta = E.horda; if (alvo >= 0) for (let r = 3; r <= 14 && falta > 0; r++) for (let i = 0; i < 14 && falta > 0; i++) { const g = (i / 14) * Math.PI * 2, b = P.bloco(j.x + Math.sin(g) * r * 32, j.z + Math.cos(g) * r * 32); if (b >= 0 && b !== alvo) falta -= P.mover(b, alvo, Math.min(falta, 5), { x: j.x, z: j.z, k: 0 }) || 0; } }
    else if (E.muda === 'radio') { const R = sim.radio, est = ['reza', 'turno', 'comboio', 'aberta'].filter((e) => sim.dados.radio[e] && R.viva(e)); if (est.length) { const e = p.s.um(est); R.sobrevida[e] = (R.sobrevida[e] || 0) - (R.fim(e) - sim.tempo.dia); R.cache.clear(); this.calou = { e, m }; } }
  }
  soube() { const a = this.ativo; if (a?.pr && !a.dito) this.#contar(); }
  #contar() { const a = this.ativo; a.dito = this.o.hoje; this.sim.mapa.anotar({ texto: t('historia.mutirao.nota', a.v), x: a.px, z: a.pz, tipo: 'pista', marca: `mutirao:${a.id}` }); this.sim.mapa.conhecer({ id: a.pr, tipo: this.tipo(a.pr) || 'outro', x: a.px, z: a.pz, via: 'gente' }); }
  tipo(id) { return this.p.predios(0, 1e4, (r) => r.id === id)[0]?.tipo; }
  boato() { const a = this.ativo; if (!a?.pr || a.etapa > DITO) return null; const texto = variacao('historia.mutirao.convite', this.p.s, a.v); if (!a.dito) this.#contar(); return texto; }

  ligar() {
    const { sim } = this, c = sim.comandos, este = (id) => (this.ativo && this.ativo.id === id ? this.ativo : null), alcanca = (o) => (!o || !sim.mundo.objetos.has(o.id) ? t('historia.motivo.nota_sumiu') : perto(sim, o, 2.8) ? null : t('motivo.longe'));
    const responde = (id) => { const a = este(id); return !a ? t('historia.motivo.sem_objetivo') : a.etapa >= ASSINOU || a.recusou ? t('historia.motivo.ja_respondi') : a.etapa < LIDO ? t('historia.motivo.nao_assinei') : null; };
    c.registrar('AceitarObjetivo', { validar: (_, { id }) => responde(id), executar: (_, { id }) => { const a = este(id); a.etapa = ASSINOU; this.p.frase('historia.mutirao.assinou', 'mundo', null, { sempre: true }); this.A.fato('assinou'); this.#avisa(a); } });
    c.registrar('RecusarObjetivo', { validar: (_, { id }) => responde(id), executar: (_, { id }) => { const a = este(id); a.recusou = this.o.hoje; this.p.frase('historia.mutirao.recusou', 'mundo', null, { sempre: true }); this.A.fato('recusou'); this.A.fato('vizinhanca', -1); sim.cronica.registrar(variacao('historia.mutirao.recusou_cronica', this.p.s, { titulo: this.titulo(a) }), 0.2, { origem: 'historia' }); sim.mente.abalar({ culpa: 0.1, motivo: t('historia.motivo_mente.recusa') }); this.#avisa(a); } });
    c.registrar('Depositar', { validar: (_, { obj, item }) => { const a = this.ativo; return !a || obj?.mutirao !== a.id || a.caixa !== obj.id ? t('historia.motivo.agora_nao') : a.etapa < ASSINOU ? t('historia.motivo.nao_assinei') : a.etapa > ASSINOU ? t('historia.motivo.ja_acabou') : !item || !this.#quer(a, item) ? t('historia.motivo.caixa_nao_quer') : alcanca(obj); }, executar: (_, { obj, item }) => this.#depositar(this.ativo, obj, item) });
    c.registrar('EntregarRecado', { validar: (_, { obj }) => { const a = this.ativo; return !a || obj?.mutirao !== a.id || a.porta !== obj.id || a.etapa !== JUNTOU ? t('historia.motivo.agora_nao') : alcanca(obj) || (sim.acoes.atual ? t('motivo.ocupado') : null); }, executar: () => sim.acoes.comecar({ nome: t('historia.acao.entregando'), segundos: 2.5, pose: 'mexer', som: { tipo: 'batida_porta', cada: 1.2 }, aoFim: () => { const a = this.ativo; if (!a) return; a.etapa = ENTREGOU; a.volta = sim.tempo.minutos + this.q.volta_h * 60; this.p.frase('historia.mutirao.entregou', 'mundo', null, { sempre: true }); sim.mente.aliviar({ solidao: 0.06 }); this.#avisa(a); } }) });
  }
  titulo(a) { return t(`historia.mutirao.${a.epoca}.titulo`); }
  #avisa(a) { this.sim.eventos.emitir('objetivo', { id: a.id, etapa: a.etapa, texto: this.titulo(a) }); }
  #quer(a, i) { const P = this.E[a.epoca].pede, e = this.sim.dados.itens[i.tipo]?.etiquetas || []; if (P.agua_l) return litrosDe(i) > 0.05; if (P.tipos) return P.tipos.includes(i.tipo); if (P.etiquetas.includes('comida')) return serve(this.sim, i, 'comida'); return P.etiquetas.some((q) => e.includes(q)); }
  #depositar(a, obj, i) {
    const P = this.E[a.epoca].pede, { itens } = this.sim; if (P.agua_l) { const q = Math.min(a.falta, litrosDe(i)); if (i.liquido) { i.liquido.litros = Math.round((i.liquido.litros - q) * 1000) / 1000; if (i.liquido.litros < 0.01) i.liquido = null; } else itens.gastar(i, Math.max(1, Math.ceil(q / 0.5))); a.falta = Math.max(0, Math.round((a.falta - q) * 100) / 100); } else { const q = Math.min(a.falta, i.qtd ?? 1); itens.gastar(i, q); a.falta -= q; }
    this.sim.som.emitir({ tipo: 'caixote', x: obj.x, z: obj.z, k: obj.k, fonte: this.sim.jogador, alcance: 4 }); if (a.falta > 0.01) { this.p.frase('historia.mutirao.pos', 'mundo', { falta: `${String(Math.round(a.falta * 10) / 10).replace('.', ',')} de ${a.v.oque}` }, { sempre: true }); return; }
    a.falta = 0; a.etapa = JUNTOU; this.p.frase('historia.mutirao.completou', 'mundo', a.v, { sempre: true }); const texto = variacao(`historia.mutirao.${a.epoca}.carta`, 0, a.v); this.sim.mapa.anotar({ texto, x: a.qx, z: a.qz, tipo: 'pista', marca: `recado:${a.id}` }); this.#avisa(a);
  }
  /** Leu o cartaz: agora dá para responder. */
  leu(o) { const a = this.ativo; if (!a || o.mutirao !== a.id || o.carta) return; if (!a.dito) a.dito = this.o.hoje; if (a.etapa < LIDO) { a.etapa = LIDO; this.#avisa(a); } }
  opcoes({ tipo, obj: o }) {
    const a = this.ativo; if (tipo !== 'objeto' || !a || o?.mutirao !== a.id) return null; const l = []; if (o.id === a.cartaz && a.etapa === LIDO && !a.recusou) l.push({ texto: t('historia.acao.assinar'), comando: 'AceitarObjetivo', args: { id: a.id }, prioridade: 12 }, { texto: t('historia.acao.recusar'), comando: 'RecusarObjetivo', args: { id: a.id }, prioridade: 5 });
    if (o.id === a.caixa && a.etapa === ASSINOU) { const vistos = new Set(); for (const i of this.sim.itens.todosDoJogador()) if (!vistos.has(i.tipo) && this.#quer(a, i) && vistos.size < 6) { vistos.add(i.tipo); l.push({ texto: t('historia.acao.depositar', { item: this.sim.itens.nome ? this.sim.itens.nome(i) : t(this.sim.dados.itens[i.tipo].nome) }), comando: 'Depositar', args: { obj: o, item: i }, prioridade: 12 }); } } if (o.id === a.porta && a.etapa === JUNTOU) l.push({ texto: t('historia.acao.entregar_recado'), comando: 'EntregarRecado', args: { obj: o }, prioridade: 14 }); return l;
  }

  hora(m) {
    const a = this.ativo; if (!a) return; if (!a.pr) this.#marcarLugar(); if (a.etapa !== ENTREGOU || m < a.volta) return; const p = this.p, o = this.sim.mundo.objetos.get(a.caixa); if (!o || !p.escondido(a.x, a.z, a.k || 0, 4)) return;
    // deixaram a resposta e uma coisa embaixo
    const s = p.s, coisa = s.embaralhar([['mel'], ['cafe_po'], ['sabao', 1, { qtd: 2 }], ['cobertor'], ['pilha', 1, { qtd: 4 }], ['ovo', 1, { qtd: 6 }], ['semente_couve', 1, { qtd: 5 }], ['antibiotico'], ['municao_revolver', 1, { qtd: 6 }], ['silica_pote', 1, { qtd: 2 }]]).slice(0, 3); this.sim.mundo.mudar(o, { revistado: false, historiaVista: true, itens: p.itens([['bilhete_papel', 1, { textoId: `historia.mutirao.${a.epoca}.fim`, n: 0, valores: a.v, mutirao: a.id, carta: 'fim', pista: 'mutirao' }], ...coisa]) }); a.etapa = CHEGOU; this.A.vigiar({ frase: 'historia.mutirao.volta', x: a.x, z: a.z, k: a.k || 0, r: 4 }); this.#avisa(a);
  }
  abriuCaixa(o) {
    const a = this.ativo; if (!a || a.caixa !== o.id || a.etapa !== CHEGOU) return; a.etapa = FEITO; a.feito = this.o.hoje; const A = this.A; A.ajudou(a.v.nome, 'mutirao'); A.fato('mutiroes'); A.fato('vizinhanca', 2); this.sim.cronica.registrar(variacao('historia.mutirao.fim_cronica', this.p.s, { titulo: this.titulo(a), nome: a.v.nome }), 0.5, { origem: 'historia' }); this.sim.mente.aliviar({ culpa: 0.2, tristeza: 0.1, solidao: 0.12 }); this.sim.eventos.emitir('objetivo:feito', { id: a.id }); this.#avisa(a);
    if (this.E[a.epoca].corta_luz_h && this.sim.energia.rede?.cortes) { const n = this.sim.energia.rede.bairro?.(a.px, a.pz); if (n !== undefined && this.sim.energia.rede.cortes[n]) { this.sim.energia.rede.cortes[n] = 0; this.sim.energia.rede.guarda?.clear(); } } if (this.calou) { this.sim.radio.sobrevida[this.calou.e] = (this.sim.radio.sobrevida[this.calou.e] || 0) + 25; this.sim.radio.cache.clear(); this.calou = null; }
  }
  dia() { const a = this.ativo; if (!a) return; if (this.o.hoje >= a.dia + 2 && a.pr && !a.dito) this.#contar(); if (this.o.hoje > a.ate && a.etapa === ASSINOU && !a.falhou) this.#falhar(a); }
  largar() { const a = this.ativo; if (a?.etapa >= ASSINOU && a.etapa < ENTREGOU) this.#falhar(a); else if (a) a.recusou = this.o.hoje; }
  #falhar(a) { a.falhou = this.o.hoje; const A = this.A; A.fato('promessas_quebradas'); A.fato('vizinhanca', -2); const texto = t(`historia.mutirao.${a.epoca}.falha`); this.sim.cronica.registrar(variacao('historia.mutirao.falhou_cronica', this.p.s, { texto }), 0.45, { origem: 'historia' }); this.sim.eventos.emitir('frase', { texto, tom: 'medo' }); this.sim.mente.abalar({ culpa: 0.25, tristeza: 0.1, motivo: t('historia.motivo_mente.promessa') }); this.#avisa(a); }
  #encerrarAntigo() { const a = this.ativo; if (!a) return; if ((a.etapa === ASSINOU || a.etapa === JUNTOU) && !a.falhou) this.#falhar(a); this.A.cenas = this.A.cenas.filter((c) => c.mutirao !== a.id); this.passados.push({ id: a.id, epoca: a.epoca, dia: a.dia, fim: a.etapa === FEITO ? 'feito' : a.falhou ? 'falhou' : a.recusou ? 'recusou' : 'passou', nome: a.v.nome }); if (this.passados.length > 30) this.passados.shift(); this.ativo = null; }

  quadro(l) {
    const a = this.ativo; if (!a) return; const e = a.etapa, v = { ...a.v, falta: a.falta }; const etapas = a.pr ? frases('historia.mutirao.etapas').map((x, i) => ({ texto: x.replace(/\{(\w+)\}/g, (q, n) => v[n] ?? q), feita: [e >= LIDO, e >= ASSINOU, e >= JUNTOU, e >= ENTREGOU, e >= CHEGOU, e >= FEITO][i] })) : []; const fim = a.falhou ? t(`historia.mutirao.${a.epoca}.falha`) : e === FEITO ? variacao(`historia.mutirao.${a.epoca}.fim`, 0, v) : null;
    l.push({ id: a.id, titulo: a.pr ? this.titulo(a) : t('historia.epoca.titulo'), texto: fim || `${frases(`historia.epoca.${a.epoca}`)[0]}${a.pr ? ` ${variacao('historia.mutirao.convite', Number(a.id.slice(1)) || 0, v)}` : ''}`, etapas, feito: e === FEITO, falhou: !!a.falhou, recusado: !!a.recusou, tipo: 'mutirao', opcional: true, epoca: a.epoca, progresso: e >= ASSINOU && e < JUNTOU ? `${a.v.n - a.falta}/${a.v.n}` : undefined, acoes: e === LIDO && !a.recusou ? [{ texto: t('historia.acao.assinar'), comando: 'AceitarObjetivo', args: { id: a.id } }, { texto: t('historia.acao.recusar'), comando: 'RecusarObjetivo', args: { id: a.id } }] : e >= ASSINOU && e < ENTREGOU && !a.falhou ? [{ texto: t('historia.acao.largar'), comando: 'LargarObjetivo', args: { id: a.id } }] : [] });
  }
  salvar() { return { ativo: this.ativo, passados: this.passados, n: this.n, calou: this.calou || null }; }
  carregar(d) { this.zerar(); if (!d || typeof d !== 'object') return; const a = d.ativo; this.ativo = a && this.E[a.epoca] && typeof a.id === 'string' && Number.isFinite(a.ate) && a.v ? a : null; this.passados = Array.isArray(d.passados) ? d.passados.slice(-30).filter((p) => p && typeof p.id === 'string') : []; this.n = Number.isInteger(d.n) ? d.n : 0; this.calou = d.calou && this.sim.dados.radio[d.calou.e] ? d.calou : null; }
}
