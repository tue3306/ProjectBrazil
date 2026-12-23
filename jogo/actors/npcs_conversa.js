// Conversa: o que dá para dizer a cada pessoa, neste momento, e o que cada resposta muda no mundo.
import { limitar, anguloPara } from '../core/contas.js';
import { t, temTexto } from '../core/texto.js';
import { Favores } from './npcs_favores.js';
import { tirarDaLista } from './npcs_corpo.js';

const ORIGEM = { sertao: 'nordeste', litoral_nordeste: 'nordeste', amazonia: 'norte', minas: 'minas', goias: 'goias', planalto: 'df', suburbio_rio: 'rio', morro: 'rio', sao_paulo: 'sp', sul: 'sul', pantanal: 'goias' };
const ETAPAS = [['historia', 0, 0], ['mania', 0.22, 0], ['historia', 0.28, 1], ['desejo', 0.36, 0], ['medo', 0.42, 0], ['historia', 0.48, 2], ['segredo', 0.62, 0]];

export class Conversar {
  constructor(npcs) { this.n = npcs; this.sim = npcs.sim; this.atual = null; this.favores = new Favores(npcs); }
  get B() { return this.sim.dados['balance/sociedade']; }
  get r() { return this.n.sorteio; }
  com(s) { return !!this.atual && this.atual.ser === s; }

  // ---- começar e acabar -------------------------------------------------------------------------------------------------
  motivo(s) {
    const { sim } = this, j = sim.jogador; if (!s || !sim.npcs.lista.includes(s)) return t('sociedade.motivo.nao_ouve'); if (!s.vivo) return t('sociedade.motivo.morto'); if (!j.vivo || j.dormindo || j.desmaiado) return t('sociedade.motivo.lutando'); if (Math.hypot(s.x - j.x, s.z - j.z) > 3.4 || Math.abs(s.k - j.k) > 1) return t('sociedade.motivo.nao_ouve');
    if (s.desmaiado || sim.combate.caido(s)) return t('sociedade.motivo.lutando'); if (j.agarrado || s.agarrado || this.n.ameacas(s, 5).n > 0) return t('sociedade.motivo.lutando'); if (s.papel?.tipo === 'hostil' && s.papel.fase === 'ataca') return t('sociedade.motivo.nao_quer'); return null;
  }
  abrir(s) {
    const { sim } = this, j = sim.jogador; if (this.atual && this.atual.ser !== s) this.fechar(true); if (s.dormindo) { this.n.agir.acordar(s); s.estresse = limitar(s.estresse + 0.05, 0, 1); }
    const no = s.papel?.tipo === 'hostil' ? 'hostil' : s.rendido ? 'rendido' : 'inicio'; this.atual = { ser: s, no, texto: '', desde: sim.segundos, passos: 0 }; j.olharPara?.(s.x, s.z); s.ia.olha = anguloPara(j.x - s.x, j.z - s.z); this.n.andar.parar(s);
    let texto = null; if (no === 'hostil') texto = this.n.fala.escolher(s, 'hostil', this.valores(s)) || ''; else if (no === 'rendido') texto = this.n.fala.escolher(s, 'rendicao', {}); else { const pr = s.fixo && !s.falouHoje.saudou && this.r.chance(0.5) ? this.n.fala.propria(s, 'saudar', this.r.inteiro(0, 1)) : null; texto = pr || this.n.fala.escolher(s, s.conheceu ? 'saudar' : 'saudar', this.valores(s)); }
    if (this.fedor() > 0.6 && no === 'inicio' && !s.falouHoje.cheiro) { s.falouHoje.cheiro = 1; const x = this.n.fala.escolher(s, 'cheiro', {}); if (x) { texto = x; s.op.conf = Math.max(0, s.op.conf - 0.01); } }
    if (!s.conheceu) { s.conheceu = Math.floor(sim.tempo.minutos); this.n.vida.lembrar(s, 'conheceu'); s.op.conf = Math.max(-1, Math.min(1, s.op.conf + (sim.habilidades.efeito('carisma') || 0) * 0.35 - (sim.crises?.medo(s.x, s.z) || 0) * 0.25)); /* primeira impressão */ sim.grupos.conhecer(s.grupo); sim.cronica.registrar(t('sociedade.cronica.conheci', { nome: s.apelido }), 0.12, { tipo: 'gente', ser: s.id }); } if (!s.falouHoje.saudou) { s.falouHoje.saudou = 1; this.n.vida.lembrar(s, 'conversa'); sim.mente.aliviar({ solidao: 0.1, tedio: 0.04 }); sim.habilidades.usar('conversa', 0.4, 0.3); } s.visto = Math.floor(sim.tempo.minutos); s.nec.social = Math.max(0, s.nec.social - 0.15);
    this.diz(texto || this.n.fala.escolher(s, 'reservado', {}) || ''); sim.eventos.emitir('dialogo', { ser: s, no }); return this.atual;
  }
  fechar(calado) { const a = this.atual; if (!a) return; this.atual = null; a.ser.ia && (a.ser.ia.olha = null); if (!calado) this.sim.eventos.emitir('dialogo:fim', { ser: a.ser }); }
  diz(texto) { const a = this.atual; if (!a || !texto) return; a.texto = texto; a.passos++; this.n.fala.dizer(a.ser, texto); }
  /** Fala da categoria; sem frase que caiba, uma de reserva. */
  cat(c, v, extras, op) { return this.n.fala.escolher(this.atual.ser, c, { ...this.valores(this.atual.ser), ...v }, extras, op) || this.n.fala.escolher(this.atual.ser, 'reservado', {}); }
  valores(s) { const j = this.sim.jogador; const v = { nome: j.apelido || j.nome || '', ...this.n.valoresLuto(s) }; if (s.visto !== null) v.dias = Math.max(1, Math.round((this.sim.tempo.minutos - s.visto) / 1440)); if (s.grupo) v.grupo = this.sim.grupos.nome(s.grupo); return v; }
  /** 0..1: quanto o jogador fede ou está coberto de sangue. */
  fedor() { const a = this.sim.jogador.aparencia || {}; return limitar(Math.max((a.sujeira || 0) * 0.9, (a.sangue || 0) * 0.8, this.n.nivelJog('sujeira')), 0, 1); }

  // ---- o que dá para dizer -----------------------------------------------------------------------------------------------
  /** No máximo nove por vez: o que passa disso fica atrás de "tem mais uma coisa". */
  opcoes() {
    const a = this.atual; if (!a) return []; const l = this.#todas(a), M = this.B.conversa_opcoes; if (l.length <= M) return l; if (a.pagDe !== a.no) { a.pagDe = a.no; a.pag = 0; } const ult = l.pop(), por = M - 2, n = Math.ceil(l.length / por), p = a.pag % n; return [...l.slice(p * por, (p + 1) * por), { id: 'mais', texto: t('sociedade.opcao.mais'), motivo: null }, ult];
  }
  #todas(a) {
    const s = a.ser; if (a.no === 'tarefas') return [...this.n.tarefa.lista(s).map((o) => ({ id: `t_${o.id}`, texto: o.texto, motivo: o.motivo })).sort((x, y) => !!x.motivo - !!y.motivo), { id: 't_volta', texto: t('sociedade.opcao.t_volta'), motivo: null }];
    if (a.no === 'alvos') return [...a.alvos.map((o, i) => ({ id: `a_${i}`, texto: o.texto, motivo: o.motivo || null })), { id: 't_volta', texto: t('sociedade.opcao.t_volta'), motivo: null }]; if (a.no === 'escolha') return a.escolhas.map((e) => ({ id: e.id, texto: e.texto, motivo: e.motivo || null }));
    const l = []; for (const [id, o] of Object.entries(this.sim.dados.dialogos.opcoes)) { if (o.no !== a.no || !this.n.fala.passa(s, o.quando || [], null)) continue; const v = this.detalhe(s, id); if (v === false) continue; l.push([o.ordem, { id, texto: this.textoDa(id, v), motivo: this.porque(s, id) }]); } return l.sort((x, y) => x[0] - y[0]).map((x) => x[1]);
  }
  /** Quem veio do sertão não fala igual a quem veio do sul: a opção muda conforme a origem da pessoa que joga. */
  textoDa(id, v) { const reg = ORIGEM[this.sim.jogador.origem], c = `sociedade.opcao.${id}`; return t(reg && temTexto(`${c}.${reg}`) ? `${c}.${reg}` : c, v || undefined); }
  /** Valores do texto da opção, ou false se ela não faz sentido agora. */
  detalhe(s, id) {
    const n = this.n, nome = (i) => this.sim.itens.nome(i).toLowerCase(); switch (id) {
      case 'dar_comida': { const i = n.comidaDoJogador(); return i ? { item: nome(i) } : false; } case 'tratar': { const o = this.tratamento(s); return o ? { item: o.texto.toLowerCase() } : false; } case 'g_doar': { const i = n.doacao(s.grupo); return i ? { item: nome(i) } : false; }
      case 'recado': { const f = this.favores.recadoPara(s); return f ? { nome: f.de.apelido } : false; } case 'recado_volta': { const p = n.porId(s.favor?.para); return p ? { nome: p.apelido } : false; } case 'ensina': { const h = this.materia(s); return h ? { habilidade: t(this.sim.dados.habilidades[h].nome).toLowerCase() } : false; }
      case 'consolar': return { morto: s.luto?.nome || '' }; case 'confrontar_mentira': return { lugar: s.dica?.nome || '' }; case 'grupo': return { grupo: this.sim.grupos.nome(s.grupo) }; case 'g_votar_sim': case 'g_votar_nao': case 'g_discursar_nao': return { pauta: this.sim.grupos.civico.pautaTexto(s.grupo) }; case 'g_mediar': { const o = this.sim.grupos.brigadoCom(s.grupo); return o ? { outro: this.sim.grupos.nome(o) } : false; }
    } return null;
  }
  porque(s, id) {
    const hoje = s.falouHoje[id]; if (hoje && ['novidades', 'dica', 'lugar', 'pedir_comida', 'desculpa', 'como_vai', 'g_racao'].includes(id)) return t('sociedade.motivo.hoje_nao'); if (id === 'trocar') return this.sim.escambo.motivo(s); if (id === 'convidar' && s.falouHoje.convidar) return t('sociedade.motivo.hoje_nao'); if (id === 'tratar' || id === 'dar_comida') return this.sim.acoes.atual ? t('motivo.ocupado') : null;
    if (id === 'ensina') { if (s.op.conf < this.B.ensinar.conf) return t('sociedade.motivo.rep_baixa_pessoa'); return this.sim.comandos.motivo('PedirAula', { ser: s, habilidade: this.materia(s) }); } if (id === 'g_votar_sim' || id === 'g_votar_nao') return this.sim.grupos.civico.motivoVoto(s.grupo); if (id === 'pedir_curativo') return this.sim.acoes.atual ? t('motivo.ocupado') : null; return null;
  }
  vale(s, q) {
    const n = this.n, G = this.sim.grupos, f = s.favor; switch (q) {
      case 'sinal_mordida': return n.vida.sinalFebre(s) && !s.mordidaSabida; case 'roubou_de_mim': return !!s.roubou && !s.roubou.resolvido; case 'mentira_descoberta': return !!s.dica?.mentira && !s.dica.cobrada && this.descobriu(s); case 'favor_pronto_trazer': return f?.estado === 'aceito' && f.tipo === 'trazer' && this.favores.tenho(f); case 'favor_pronto_limpar': return f?.estado === 'aceito' && f.tipo === 'limpar' && f.feitos >= f.qtd; case 'favor_pronto_recado': return f?.estado === 'aceito' && f.tipo === 'recado' && !!f.entregue; case 'favor_aberto': return f?.estado === 'aceito';
      case 'tenho_recado': return !!this.favores.recadoPara(s); case 'sabe_ensinar': return !!this.materia(s); case 'jog_precisa_curativo': return !!n.feridaAberta(this.sim.jogador); case 'sabe_curar': return (s.habilidades.primeiros_socorros || 0) >= 4; case 'magoado': return s.op.conf < s.base - 0.06 && s.mem.some((m) => this.B.memorias[m.tipo].conf < 0 && !m.boato); case 'segredo_sabido': return !!s.segredoSabido && !s.segredoGuardado;
      case 'tem_encontro': return n.encontros.tem(s); case 'tem_assunto': return n.comunidade.assunto?.quem === s.id; case 'brigando': return !!n.comunidade.emBriga(s); case 'lei_agua': return !!G.def(s.grupo)?.leis.includes('agua') && G.porId(s.grupo)?.permissao !== this.sim.tempo.dia; case 'lei_portao': return !!G.def(s.grupo)?.leis.includes('portao'); case 'convidado': return !!G.porId(s.grupo)?.convite; case 'grupo_fraco': { const g = G.porId(s.grupo); return !!g && !g.fim && !g.tropa && (G.bocas(g) <= G.B.minimo_gente || (G.dias(g, 'comida') < 3 && g.moral < 0.5)); }
      case 'membro': return !!s.grupo && G.meu === s.grupo; case 'grupo_grande': return !!s.grupo && !G.def(s.grupo)?.bando; case 'tenho_doacao': return !!n.doacao(s.grupo); case 'lei_sem_armas': return !!G.def(s.grupo)?.leis.includes('sem_armas'); case 'jog_tem_arma': return G.leis.armasDoJogador().length > 0; case 'armas_guardadas': return (G.porId(s.grupo)?.armas?.length || 0) > 0;
      case 'grupo_vota': return !!G.def(s.grupo)?.vota; case 'assembleia_agora': return !!G.emAssembleia(s.grupo); case 'grupo_mutirao': return !!G.def(s.grupo)?.mutirao; case 'grupo_carimba': return !!G.def(s.grupo)?.carimba; case 'grupo_caravana': return !!G.def(s.grupo)?.caravana; case 'grupo_brigado': return !!s.grupo && !!G.brigadoCom(s.grupo);
    } return !!this.sim.aliados?.vale(s, q) || !!this.sim.aeroporto?.vale(s, q);
  }
  /** O que ela sabe bem mais do que o jogador. */
  materia(s) { const E = this.B.ensinar; let m = null, d = E.vantagem - 1; for (const h in s.habilidades) { const v = Math.floor(s.habilidades[h]); if (v < E.minimo || !this.sim.dados.habilidades[h]) continue; const q = v - this.sim.habilidades.nivel(h); if (q > d) { d = q; m = h; } } return m; }
  tratamento(s) { const f = this.n.feridaAberta(s); if (!f || !this.sim.saude.tratar?.opcoes) return null; return this.sim.saude.tratar.opcoes(s, f).find((o) => !o.motivo && o.metodo !== 'mito' && o.metodo !== 'estancar') || this.sim.saude.tratar.opcoes(s, f).find((o) => !o.motivo && o.metodo !== 'mito') || null; }
  descobriu(s) { const f = this.sim.mapa.fichas?.get(s.dica.predio); return !!f && f.via === 'esteve'; }

  // ---- responder -----------------------------------------------------------------------------------------------------------
  responder(id) {
    const a = this.atual, s = a.ser; a.desde = this.sim.segundos; if (id === 'mais') { a.pag = (a.pag || 0) + 1; return null; } s.visto = Math.floor(this.sim.tempo.minutos); if (id.startsWith('t_') || id.startsWith('a_')) return this.#tarefa(s, id); if (a.no === 'escolha') { const e = a.escolhas.find((x) => x.id === id); a.no = 'inicio'; return e.faz(this, s); }
    if (id === 'encontro') return this.n.encontros.falar(this, s); if (id === 'assunto') { s.falouHoje.assunto = 1; return this.n.comunidade.falar(this, s); } if (id === 'apartar') return this.n.comunidade.apartar(this, s);
    const f = this[`_${id}`]; if (f) return f.call(this, s, a); if (id.startsWith('g_')) return this.sim.grupos.responder(this, s, id); if (id.startsWith('h_')) return this.n.assalto.responder(this, s, id); if (id.startsWith('r_')) return this.n.assalto.rendido(this, s, id); if (id.startsWith('mordida_')) return this.#mordida(s, id); return null;
  }
  _sair(s) { const x = this.cat('despedir'); this.diz(x); this.fechar(); }
  _voltar(s, a) { a.no = 'inicio'; } _voltar_p(s, a) { a.no = 'inicio'; } _voltar_d(s, a) { a.no = 'inicio'; } _perguntar(s, a) { a.no = 'perguntar'; } _pedir(s, a) { a.no = 'pedir'; } _grupo(s, a) { a.no = 'grupo'; this.diz(this.sim.grupos.apresentacao(s)); }
  _como_vai(s) { s.falouHoje.como_vai = 1; this.diz(this.cat('como_vai')); const pior = s.nec.fome > 0.62 || this.n.feridaAberta(s) || s.luto; if (pior) s.op.afeto = limitar(s.op.afeto + 0.015, -1, 1); }
  /** Conta de si aos poucos, conforme confia. */
  _conhecer(s) { const i = s.contou || 0; if (i >= ETAPAS.length) return this.diz(this.cat('reservado', {}, ['conhecido'])); const [tipo, conf, n] = ETAPAS[i]; if (s.op.conf < conf) return this.diz(this.cat('reservado')); const x = this.n.fala.propria(s, tipo, n); s.contou = i + 1; if (!x) return this._conhecer(s); if (tipo === 'segredo') { s.segredoSabido = true; this.sim.cronica.registrar(t('sociedade.cronica.segredo', { nome: s.apelido }), 0.1, { tipo: 'gente' }); } if (i % 2 === 0) this.n.vida.lembrar(s, 'conversa', { peso: 0.6 }); this.sim.mente.aliviar({ solidao: 0.06 }); const v = i === 2 ? this.vinculoEmFala(s) : null; this.diz(v ? `${x} ${v}` : x); }
  /** Cita alguém de quem gosta ou com quem brigou. */
  vinculoEmFala(s) { const l = Object.entries(s.vinculos).map(([id, v]) => [this.n.porId(id), v]).filter(([o]) => o?.vivo).sort((a, b) => Math.abs(b[1].v) - Math.abs(a[1].v)); if (!l.length) return null; const [o, v] = l[0]; const c = v.tipo === 'familia' || v.tipo === 'familia_escolhida' ? 'familia' : v.tipo === 'amor' || v.tipo === 'paixao' ? 'amor' : v.v < 0 ? 'desafeto' : 'amigo'; return t(`sociedade.vinculo.${c}.${this.r.inteiro(1, 2)}`, { nome: o.apelido }); }
  _aeroporto(s) { this.sim.aeroporto.gente.conversar(this, s); }
  _cena(s) { this.sim.acontecimentos.conversaDeCena(this, s); } _suspeita(s) { this.sim.aliados.papo.suspeita(this, s); } _perdoar(s) { this.sim.aliados.papo.traidor(this, s); }
  /** Deixa pouca coisa na mão dela e vê se volta. */
  _testar(s) { const q = this.sim.aliados.trama.testar(s); if (q) this.diz(t(`aliados.teste.guarda.${this.r.inteiro(0, 2)}`, { item: q.nome })); }
  _novidades(s) { s.falouHoje.novidades = 1; const aviso = !s.segue && this.sim.aliados?.trama.denuncia(s); if (aviso) return this.diz(aviso); const crise = this.sim.crises?.boato(s); if (crise) return this.diz(crise); const b = this.sim.grupos.boato(s); this.diz(this.cat('boato', b?.valores, null, { sub: b?.tipo || 'nada' })); }
  _tempo(s) { const p = this.sim.clima.previsao(s.x) || [], agora = this.sim.tempo.minutos; const sabe = limitar(0.35 + Math.max(s.habilidades.agricultura || 0, s.habilidades.pesca || 0) * 0.07, 0.35, 0.95); let q = null; for (const x of p) if (x.alvo > agora && x.alvo - agora < 1440 && (x.chance || 0) > 0.45 && (!q || x.alvo < q.alvo)) q = x; if (!this.r.chance(sabe)) return this.diz(this.cat('previsao', {}, null, { sub: 'incerto' })); this.diz(this.cat('previsao', { horas: q ? Math.max(1, Math.round((q.alvo - agora) / 60)) : 24 }, null, { sub: q ? 'chuva' : 'seco' })); }
  _dica(s) { s.falouHoje.dica = 1; this.diz(this.cat('dica')); this.n.vida.lembrar(s, 'conversa', { peso: 0.4 }); }
  _trocar(s) { const G = this.sim.grupos, b = s.grupo ? G.faltas(s.grupo)[0] : this.sim.escambo.desejo(s); this.diz(b ? this.cat('quer', { bem: t(`sociedade.bem.${b}`) }) : this.cat('troca', {}, null, { sub: 'abre' })); this.sim.eventos.emitir('troca:abrir', { ser: s }); }
  _dar_comida(s) { const i = this.n.comidaDoJogador(); this.n.receber(s, i, { conversa: true }); }
  _tratar(s) { const o = this.tratamento(s); if (!o) return; const r = this.sim.comandos.executar(o.comando, o.args); if (!r.ok) this.sim.eventos.emitir('aviso', { texto: r.motivo, tipo: 'ruim' }); }
  _consolar(s) { if (!s.falouHoje.consolar) { s.falouHoje.consolar = 1; this.n.vida.lembrar(s, 'consolou', { sobre: s.luto?.quem }); s.tristeza = Math.max(0, s.tristeza - 0.12); this.sim.mente.aliviar({ solidao: 0.08 }); } this.diz(this.cat('consolo') || this.cat('luto')); }
  _desculpa(s) {
    s.falouHoje.desculpa = 1; const grave = s.mem.some((m) => ['matou', 'expulsou', 'deixou'].includes(m.tipo) && !m.boato); const chance = 0.25 + s.tracos.bondade * 0.45 + this.sim.habilidades.nivel('conversa') * 0.03 - (grave ? 0.45 : 0) - (s.desculpas || 0) * 0.2; s.desculpas = (s.desculpas || 0) + 1; const ok = this.r.chance(chance);
    if (ok) { s.op.conf = limitar(s.op.conf + 0.07, 0, 1); s.op.afeto = limitar(s.op.afeto + 0.06, -1, 1); s.op.medo *= 0.7; for (const m of s.mem) if (this.B.memorias[m.tipo].marca < 0) m.f = Math.round(m.f * 70) / 100; this.sim.mente.aliviar({ culpa: 0.15 }); } this.diz(this.cat('desculpa', {}, null, { sub: ok ? 'sim' : 'nao' }));
  }
  /** Mostra com o que dá para quitar; quem escolhe o que entrega é o jogador. */
  _pagar(s, a) {
    const E = this.sim.escambo, l = E.acertos(s); if (!l.length) return this.diz(t('sociedade.pagar.falta')); this.diz(this.cat('divida', {}, null, { sub: 'cobra' })); a.no = 'escolha';
    a.escolhas = [...l.map((o, i) => ({ id: `p_${i}`, texto: t('sociedade.opcao.pagar_com', { itens: o.texto }), faz: (c) => { const r = E.pagar(s, o.itens); c.diz(r === 'pago' ? c.cat('divida', {}, null, { sub: 'paga' }) : t(r === 'parte' ? 'sociedade.pagar.parte' : 'sociedade.pagar.falta')); } })), { id: 'p_volta', texto: t('sociedade.opcao.pagar_depois'), faz: () => {} }];
  }
  _confrontar_roubo(s) { const R = s.roubou; if (this.r.chance(0.35 + s.tracos.honestidade * 0.4 + s.op.medo * 0.3)) { R.resolvido = true; const volta = R.itens.filter((i) => s.bolsos.itens.includes(i)); for (const i of volta) { tirarDaLista(this.sim, s.bolsos.itens, i, i.qtd); this.sim.itens.dar(i); } s.estresse = limitar(s.estresse + 0.1, 0, 1); s.base = Math.max(s.base, 0.1); this.diz(this.cat('confronto', {}, null, { sub: 'roubo' })); } else { R.negou = true; if (R.vezes === undefined) R.vezes = 0; if (++R.vezes > 1) { s.op.conf = Math.max(0, s.op.conf - 0.05); } this.diz(this.cat('confronto', {}, null, { sub: 'nega' })); } }
  _confrontar_mentira(s) { s.dica.cobrada = true; s.op.conf = Math.max(0, s.op.conf - 0.03); s.honesto = true; this.diz(this.cat('confronto', { lugar: s.dica.nome }, null, { sub: 'mentira' })); this.n.registrar('mentira_descoberta', { quem: s.id, lugar: s.dica.predio }); }
  _confrontar_mordida(s, a) { if (this.r.chance(0.3 + s.op.conf * 0.6 + s.tracos.honestidade * 0.2)) { this.n.revelarMordida(s); a.no = 'mordida'; this.diz(this.cat('confronto', {}, null, { sub: 'mordida' })); } else { s.estresse = limitar(s.estresse + 0.15, 0, 1); this.diz(t('sociedade.mordida.nega')); } }
  #mordida(s, id) { const a = this.atual; a.no = 'inicio'; if (id === 'mordida_ficar') { this.n.vida.lembrar(s, 'ajudou'); s.vigiado = true; this.diz(t('sociedade.mordida.fica')); } else if (id === 'mordida_amarrar') { s.amarrado = true; s.vigiado = true; this.diz(t('sociedade.mordida.amarra')); } else { this.diz(t('sociedade.mordida.vai')); this.n.vida.lembrar(s, 'expulsou'); this.sim.mente.abalar({ culpa: 0.12, tristeza: 0.1 }); this.fechar(); this.n.comunidade.partir(s, 'expulso'); } }
  _contar_segredo(s) { s.segredoGuardado = true; this.n.vida.lembrar(s, 'guardou_segredo'); this.diz(this.cat('segredo') || t('sociedade.segredo.gratidao')); }
  _pedir_comida(s) { s.falouHoje.pedir_comida = 1; const i = s.bolsos.itens.find((x) => this.n.vida.comestivel(x)); const tem = s.grupo ? this.sim.grupos.temBem(s.grupo, 'comida', 3) : !!i; const ok = tem && s.op.conf + s.tracos.bondade * 0.45 > 0.5 && (s.nec.fome < 0.6 || s.tracos.bondade > 0.8); if (!ok) return this.diz(this.cat('pedido_negado')); let item = i; if (i) tirarDaLista(this.sim, s.bolsos.itens, i, 1); else { item = this.sim.grupos.sacar(s.grupo, 'comida'); } if (item) { if (i && i.qtd > 1) item = this.sim.itens.criar(i.tipo, { cond: i.cond, nasc: i.nasc }); this.sim.itens.dar(item); this.n.registrar('deu', { quem: s.id, item: item.tipo }); } this.diz(this.cat('pedido_aceito')); }
  _pedir_curativo(s) {
    const { sim } = this, j = sim.jogador; if (s.grupo && sim.grupos.def(s.grupo).leis.includes('sem_armas') && sim.grupos.leis.armasDoJogador().length && sim.grupos.leis.dentro(s.grupo, j)) return this.diz(t('sociedade.curativo.arma')); const f = this.n.feridaAberta(j); if (!f) return this.diz(t('sociedade.curativo.nada')); const it = this.n.itemCom(s, 'curativo') || sim.itens.todosDoJogador().find((i) => sim.itens.tem(i, 'curativo')); const grupo = !it && sim.grupos.temBem(s.grupo, 'remedio'); if (!it && !grupo) return this.diz(this.cat('curativo', {}, null, { sub: 'sem_material' }));
    s.pose = { acao: 'agachar_mexer', t: 0, dur: 8 }; sim.acoes.comecar({ nome: t('sociedade.fazer.tratado', { nome: s.apelido }), segundos: 8, pose: 'parado', alvo: s, som: { tipo: 'enfaixar', cada: 2.5 }, aoFim: () => { if (!s.vivo) return; this.n.corpoDe.curar(s, j, f, it || null); const x = this.n.fala.escolher(s, 'curativo', {}, null, { sub: 'feito' }); if (this.com(s)) this.diz(x); else this.n.fala.dizer(s, x); sim.mente.aliviar({ panico: 0.1, solidao: 0.08 }); } });
  }
  _ensina(s) { const h = this.materia(s); const r = this.sim.comandos.executar('PedirAula', { ser: s, habilidade: h }); if (r.ok) { this.diz(this.cat('ensina', {}, null, { sub: 'sim' })); this.n.registrar('ensinou', { quem: s.id, habilidade: h }); } else this.diz(this.cat('ensina', {}, null, { sub: 'nao' })); }
  _favor(s) { this.favores.pedir(this, s); } _favor_entregar(s) { this.favores.entregar(this, s); } _favor_feito(s) { this.favores.concluir(this, s); } _recado_volta(s) { this.favores.concluir(this, s); } _recado(s) { this.favores.darRecado(this, s); }
  /** Pelo comando, para a crônica, as conquistas e quem espera por um convite ficarem sabendo. Ele mesmo fala. */
  _convidar(s) { const q = this.sim.comandos.motivo('Convidar', { ser: s }); if (q) return this.diz(q); this.sim.comandos.executar('Convidar', { ser: s }); }
  _tarefa(s, a) { a.no = 'tarefas'; }
  #tarefa(s, id) {
    const a = this.atual; if (id === 't_volta') { a.no = 'inicio'; return; } let tarefa = a.tarefa, alvo; if (id.startsWith('a_')) alvo = a.alvos[+id.slice(2)]?.alvo; else { tarefa = id.slice(2); const o = this.n.tarefa.lista(s).find((x) => x.id === tarefa); if (o?.alvos?.length) { a.no = 'alvos'; a.alvos = o.alvos; a.tarefa = tarefa; return; } } a.no = 'inicio'; const r = this.n.tarefa.ordenar(s, tarefa, alvo); this.diz(r.fala || this.cat('ordem_sim'));
  }
  _dispensar(s) { this.diz(this.cat('dispensa')); this.fechar(); this.n.comunidade.dispensar(s); }
  _sentar(s) { this.sim.comandos.executar('SentarNaRoda', { ser: s }); this.fechar(); }
  _ameacar(s) { this.n.assalto.ameacar(this, s); }
  /** Conta de um lugar com coisa. Quem não presta, ou não confia, manda para o lugar errado. */
  _lugar(s) {
    s.falouHoje.lugar = 1; const { sim } = this; const l = this.n.lugaresDeSaque(s, 45, 240); if (!l.length) return this.diz(t('sociedade.lugar.nada')); const bons = l.filter((p) => p.perigo < 0.35 && p.cheio > 0.5), ruins = l.filter((p) => p.perigo >= 0.35 || p.cheio < 0.2); const mente = !s.honesto && ruins.length > 0 && this.r.chance(limitar((1 - s.tracos.honestidade) * 0.75 - s.op.conf * 0.7 + (s.op.medo > 0.3 ? 0.15 : 0), 0, 0.85)); const p = mente ? this.r.um(ruins) : bons.length ? bons[0] : null; if (!p) return this.diz(t('sociedade.lugar.nada'));
    const nome = sim.mapa.nomeDoPredio(p.predio), onde = `${nome.toLowerCase()} ${sim.mapa.direcao(s.x, s.z, p.x, p.z)}`; s.dica = { predio: p.predio.id, nome: nome.toLowerCase(), x: Math.round(p.x), z: Math.round(p.z), mentira: mente, em: Math.floor(sim.tempo.minutos), perigo: p.perigo, cheio: p.cheio }; sim.mapa.conhecer({ id: p.predio.id, nome: p.predio.nome || null, tipo: p.predio.tipo, x: Math.round(p.x), z: Math.round(p.z), k: 0, via: 'gente' }); sim.mapa.anotar({ texto: t('sociedade.nota.dica', { nome: s.apelido, lugar: nome.toLowerCase() }), x: p.x, z: p.z, tipo: 'pista', marca: `dica:${s.id}:${p.predio.id}` }); if (mente) this.n.registrar('mentiu', { quem: s.id, lugar: p.predio.id }); this.diz(this.cat(mente ? 'mentira' : 'verdade', { lugar: onde }));
  }
}
