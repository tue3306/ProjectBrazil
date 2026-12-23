// Obra em etapas, reforço de porta e janela, barricada, conserto, estrutura que cede, armadilha, manutenção e o lugar que se chama de casa.
// Comandos: Construir { receita, x, z, k, r, lado?, obj?, capricho?: 'gambiarra'|'bem_feito' }, ContinuarObra, CancelarObra, AbastecerObra, CobrirObra, MolharObra { obj }, TaparTrinca { x, z, k }, PregarTabua { obj, capricho? }, TirarTabua { obj }, TirarReforco { obj, qual }, TrancarCadeado { obj, item? },
//   ConsertarObj { obj, capricho? }, TratarMadeira { obj }, Espiar { obj }, QuebrarParede { x, z, k, lado }, Arrastar { obj, lado }, BloquearPorta { obj, com? }, Empilhar { obj, em }, Desempilhar { obj }, Subir { obj | veiculo | x, z, k }, PuxarEscada { obj }, RecolherTabua { x, z, k },
//   EnterrarCorpo, EnsacarCorpo, QueimarCorpo, JogarNoLixo, EnterrarLixo { obj }, Dedetizar { x, z, k }, CortarArvore, SerrarTronco { obj }, Rearmar, MontarArma, TirarArma, CarregarTorreta, VirarTorreta, LigarTorreta, ArmarPorta { obj, item? }, Experimentar { item }, DeclararBase { x, z, k, nome? }, RenomearBase { id, nome }, DeixarBase { id }.
// Limpar, vedar goteira e frestas são de ambiente_comandos.js. Os números estão em data/balance/base.json, as receitas em data/construcoes.json.
import { t } from '../core/texto.js';
import { ACAB, TAM } from '../world/tabelas.js';
import { Sistema } from './sistema.js';
import { chave, marca, movel, existe, perto, casas, minusculo, nomeMovel, frase, agir, registrar, distJogador, donoDoLado, Estoque, textoDaQuantidade, nomeDaChave, ladoPerto } from './base_util.js';
import { Estrutura } from './base_estrutura.js';
import { Dano, faltaDe } from './base_dano.js';
import { Reforco } from './base_reforco.js';
import { Arrasto } from './base_arrasto.js';
import { Armadilhas } from './base_armadilha.js';
import { Manter } from './base_manter.js';
import { Alto } from './base_alto.js';
import { Lar } from './base_lar.js';
import { Obras } from './base_obra.js';

export class Construcao extends Sistema {
  constructor(sim) {
    super(sim); this.estrutura = new Estrutura(this); this.dano = new Dano(this); this.reforco = new Reforco(this); this.arrasto = new Arrasto(this); this.armadilhas = new Armadilhas(this); this.manter = new Manter(this); this.alto = new Alto(this); this.obras = new Obras(this); this.lar = new Lar(this);
    this.partes = [this.estrutura, this.dano, this.reforco, this.arrasto, this.armadilhas, this.manter, this.alto, this.obras, this.lar]; /** Combinações que a pessoa já descobriu sozinha. */ this.descobertas = new Set(); /** Olho no buraco: { obj, x, z, k, ate } para a cena mostrar o outro lado. */ this.espiando = null; this.tFresco = 0; this.memoria = { c: '', l: [] };
  }
  get B() { return this.sim.dados['balance/base']; }
  acab(nome) { return ACAB[nome]; }
  acabEm(x, z, k) { const s = this.sim.mundo.setor(x, z), c = s?.camadas[k]; return c ? c.acab[(z - s.z0) * TAM + x - s.x0] : 0; }

  /** Porta fechada que não abre só na mão: móvel encostado, ou escora e ferrolho para quem está do lado de fora. */
  motivoAbrir(o) { if (!marca(this.sim, o, 'porta') || o.aberta) return null; if (this.arrasto.atras(o)) return t('base.motivo.encostado'); const j = this.sim.jogador; return (o.escora > 0 || o.ferrolho > 0) && !this.sim.mundo.comodo(j.x, j.z, j.k) ? t('base.motivo.preso_por_dentro') : null; }
  /** Para a cena: nome do acabamento que alguém passou por dentro nesta célula do cômodo (ver ACABAMENTOS), ou null. */
  tintaEm(x, z, k) { const p = this.obras.pinturas.get(chave(x, z, k)); return p ? this.sim.dados.construcoes[p.receita]?.faz.acab || null : null; }

  ligar() {
    const { sim } = this, { eventos, interacoes } = sim; for (const p of this.partes) p.ligar?.();
    eventos.em('objeto:novo', ({ obj }) => { this.armadilhas.entrar(obj); this.manter.entrar(obj); }); eventos.em('objeto:saiu', ({ obj }) => { if (!this.sim.carregando && marca(this.sim, obj, 'arvore')) this.estrutura.tombou(obj); this.armadilhas.sair(obj); this.manter.sair(obj); this.dano.batidas.delete(obj.id); }); eventos.em('objeto:mudou', ({ obj, campos }) => { if ('feito' in campos || 'queima' in campos || 'pregado' in campos || 'presos' in campos) this.manter.entrar(obj); if ('isca' in campos) this.armadilhas.entrar(obj); });
    eventos.em('setor:entrou', ({ setor, minutosFora }) => { for (const id of [...setor.ids]) { const o = sim.mundo.objetos.get(id); if (!o) continue; this.armadilhas.entrar(o); this.manter.entrar(o); } if (minutosFora >= 1 && !sim.carregando) { this.obras.voltou(setor, minutosFora); this.manter.voltou(setor, minutosFora); } });
    eventos.em('setor:saindo', ({ setor }) => { for (const id of setor.ids) { const o = sim.mundo.objetos.get(id); if (o) { this.armadilhas.sair(o); this.manter.sair(o); } } });
    registrar(sim, 'Experimentar', { validar: (s, { item }) => (!item || !this.combina(item).length ? t('base.motivo.nada_a_juntar') : null), executar: (s, { item }) => { agir(s, { nome: t('base.fazendo.experimentar'), minutos: this.B.descobrir.min, semRitmo: true, pose: 'agachar_mexer', fim: () => this.experimentar(item) }); } });
    interacoes.registrar((s, a) => this.opcoes(a));
  }

  // ---- o que as outras equipes chamam --------------------------------------------------------------------------------------
  /** Dano em porta, janela, móvel, reforço ou parede levantada. tipo: 'batida' | 'corte' | 'fogo' | 'carro' | 'marreta'. Tira tábua primeiro, depois chapa, tranca e grade; no fim quebra (com barulho e estrago no chão). Vários batendo juntos somam pressão. Devolve true se quebrou agora. */
  danificar(obj, dano, quem, tipo = 'batida') { return this.dano.danificar(obj, dano, quem, tipo); }
  /** O mesmo em parede (qualquer uma, do mapa ou levantada), pelo lado da célula. Devolve true se abriu passagem. */
  danificarParede(x, z, k, lado, dano, quem, tipo = 'batida') { return this.dano.danificarParede(x, z, k, lado, dano, quem, tipo); }
  /** Quanto falta para a porta, janela, móvel ou parede ceder, somando reforços: { vida, max, parte 0..1, frase } */
  resistencia(obj) { return this.dano.resistencia(obj); }
  /** Dá para erguer aqui? Motivo em texto ou null. */
  pode(id, x, z, k, r = 0, lado, capricho) { return this.obras.pode(id, x, z, k, r, lado, { gambi: capricho === 'gambiarra' }); }
  /** Obra parada ou em andamento: { nome, etapa (1..etapas), etapas, etapaNome, parte 0..1, falta (frase), precisa: [{ texto, tem, quer, ok }], curando: bool, gambiarra, qualidade, coberta } ou null */
  obra(obj) { return this.obras.quadro(obj); }
  /** Gente ajudando: soma o trabalho de um ser numa obra (ou conserto, ou tábua) por dt segundos. Devolve null ou o motivo de não render. */
  ajudar(ser, obj, dt) { return this.obras.ajudar(ser, obj, dt); }
  /** Quão fechado está o lugar: { nota 0..1, aberturas, frases: [] } */
  seguranca(x, z, k) { return this.lar.seguranca(x, z, k); }
  /** Bichos da casa no cômodo: { ratos 0..1, baratas 0..1, mosquitos 0..1 } */
  pragas(comodo) { return this.manter.pragas(comodo); }
  /** As casas da pessoa, para o mapa e o caderno: ver base_lar.js, quadro(). */
  bases() { return this.lar.quadro(); }
  /** Serviço que falta por perto, para dar a um NPC: [{ tipo: 'obra'|'conserto'|'tabua', obj, x, z, k, texto }] */
  tarefas(x, z, k, raio = 20) {
    const { sim } = this, l = []; const poe = (tipo, obj, texto) => l.push({ tipo, obj, x: obj.x, z: obj.z, k: obj.k, texto, d: Math.hypot(obj.x + 0.5 - x, obj.z + 0.5 - z) }); const casa = sim.mundo.predio(x, z, k);
    for (const o of sim.mundo.objetosPerto(x, z, raio)) {
      if (Math.abs(o.k - k) > 2) continue; if (o.obra) { if (!o.obra.cura) poe('obra', o, t('base.tarefa.obra', { nome: minusculo(t(sim.dados.construcoes[o.obra.receita].nome)) })); continue; }
      const nossa = o.minha || o.feito || o.tabuas > 0 || (casa && o.lado !== undefined && (sim.mundo.predio(o.x, o.z, o.k) === casa)); if (!nossa) continue; if (this.obras.precisaConserto(o) && !this.dano.orcamento(o).motivo) { poe('conserto', o, t('base.tarefa.conserto', { nome: minusculo(this.dano.nome(o)) })); continue; }
      if (this.reforco.tipoDe(o) === 'janela' && !o.tabuas && !o.grade && o.tipo !== 'janela_grade' && !o.aberta && o.k <= 0) poe('tabua', o, t('base.tarefa.tabua'));
    } l.sort((a, b) => a.d - b.d); return l.map(({ d, ...q }) => q);
  }

  // ---- para os módulos daqui ---------------------------------------------------------------------------------------------------
  vigiar(o) { if (o) this.manter.entrar(o); }
  /** Quem é da casa e está ao lado, acordado e livre. */
  ajudantes(x, z, k) { const M = this.B.mutirao, l = []; for (const s of this.sim.npcs.lista) if (s.vivo && !s.dormindo && (s.segue || s.morador || this.sim.npcs.mutirao?.ids?.includes(s.id)) && Math.abs(s.k - k) <= 1 && Math.hypot(s.x - x, s.z - z) <= M.alcance_m && !s.alvo) { l.push(s); if (l.length >= M.max) break; } return l; }
  reforcar(obj, id, capricho) { const r = this.obras.iniciar(id, obj.x, obj.z, obj.k, obj.lado, obj.lado, { obj, gambi: capricho === 'gambiarra' }); return r; }

  // ---- lista da tela -------------------------------------------------------------------------------------------------------------
  /** Para a tela: [{ id, nome, descricao, grupo, grupoId, onde, tempo (minutos), precisa: [{ texto, tem, quer, ok }], ferramentas: [{ texto, ok }], habilidade: { nome, quer, tenho }, conhecida, motivo, aviso, etapas: [nome], gambiarra: { tempo, motivo }, movel }].
   *  Só o que tem onde ficar perto de quem olha (janela perto, terra perto, laje perto). tudo: true traz o catálogo inteiro conhecido, com aqui: false no que não cabe em volta. */
  lista(tudo = false) {
    const { sim } = this, j = sim.jogador, c = `${tudo}|${sim.itens.versao}|${Math.floor(j.x)},${Math.floor(j.z)},${j.k}|${sim.mundo.versao}|${sim.tempo.minutos >> 2}|${this.descobertas.size}`; if (this.memoria.c === c) return this.memoria.l; const est = new Estoque(sim), l = [];
    for (const [id, C] of Object.entries(sim.dados.construcoes)) { if (C.segredo && !this.conhece(id)) continue; const aqui = this.obras.lugar.cabeAqui(C); if (!aqui && !tudo) continue; l.push(this.linha(id, C, est, aqui)); } this.memoria = { c, l }; return l;
  }
  linha(id, C, est, aqui) {
    const { sim, obras: O } = this, usa = {}, fer = new Set(); for (const e of C.etapas) { for (const [c, q] of Object.entries(e.usa || {})) usa[c] = (usa[c] || 0) + q; for (const f of e.ferramentas || []) fer.add(f); } const e = C.etapas[0], sabe = O.sabe(id, C), falta = faltaDe(sim, e.usa, e.ferramentas, est); let depois = null; if (!falta) for (const [c, q] of Object.entries(usa)) if (est.tem(c) + 1e-6 < q) { depois = c; break; }
    const chove = C.cura_h && sim.clima.agora(sim.jogador.x, sim.jogador.z).chuva > 0.15; const g = sabe || faltaDe(sim, O.usa(e, true), O.ferramentas(e, true), est);
    return { id, nome: t(C.nome), descricao: t(C.desc), grupo: t(`base.grupo.${C.grupo}`), grupoId: C.grupo, onde: t(`base.onde.${C.onde}`), tempo: Math.round(O.total(C, false)), precisa: Object.entries(usa).map(([c, q]) => ({ chave: c, texto: textoDaQuantidade(sim, c, q), tem: casas(est.tem(c)), quer: q, ok: est.tem(c) + 1e-6 >= q })), ferramentas: [...fer].map((f) => ({ chave: f, texto: nomeDaChave(sim, f), ok: !!est.ferramenta(f) })), habilidade: { nome: t(sim.dados.habilidades[C.habilidade].nome), quer: C.nivel, tenho: sim.habilidades.nivel(C.habilidade) }, conhecida: !sabe, motivo: !aqui ? t('base.motivo.nao_cabe_perto') : sabe || falta, aviso: chove ? t('base.aviso.chuva') : depois ? t('base.aviso.vai_faltar', { nome: nomeDaChave(sim, depois) }) : C.cura_h ? t('base.aviso.cura', { n: C.cura_h }) : null, etapas: C.etapas.map((q) => t(`base.etapa.${q.id}`)), gambiarra: { tempo: Math.round(O.total(C, true)), motivo: g }, movel: C.movel || null, aqui };
  }

  // ---- o que ninguém ensina ----------------------------------------------------------------------------------------------------------
  conhece(id) { const C = this.sim.dados.construcoes[id]; return !C?.segredo || this.descobertas.has(id) || !!this.sim.jogador.caderno?.receitas?.includes?.(id) || this.sim.habilidades.nivel(C.habilidade) >= C.nivel + this.B.descobrir.folga; }
  descobrir(id) { if (this.descobertas.has(id)) return false; this.descobertas.add(id); const C = this.sim.dados.construcoes[id]; this.sim.eventos.emitir('descobriu', { id, nome: C ? t(C.nome) : null }); return true; }
  /** Segredos em que esta coisa entra e que ainda não são conhecidos. */
  combina(item) { const e = this.sim.dados.itens[item.tipo]?.etiquetas || [], l = []; for (const [id, C] of Object.entries(this.sim.dados.construcoes)) { if (!C.segredo || this.conhece(id)) continue; const pede = C.etapas.flatMap((q) => Object.keys(q.usa || {})); if (pede.some((c) => c.split('|').some((u) => u === item.tipo || e.includes(u)))) l.push(id); } return l; }
  experimentar(item) {
    const { sim } = this, est = new Estoque(sim); for (const id of this.combina(item)) { const C = sim.dados.construcoes[id]; if (this.obras.falta(C) > this.B.habilidade.folga_niveis) continue; if (C.etapas.some((e) => faltaDe(sim, e.usa, [], est))) continue; this.descobrir(id); frase(sim, `base.descobriu.${id}`); return; } frase(sim, 'base.descobriu.nada');
  }

  // ---- interações -----------------------------------------------------------------------------------------------------------------------
  opcoes(a) {
    const { sim } = this, l = []; if (a.tipo === 'item') { if (this.combina(a.item).length) l.push({ texto: t('base.op.experimentar'), comando: 'Experimentar', args: { item: a.item }, prioridade: -7 }); return l; } if (a.tipo === 'veiculo') { this.alto.opcoes(a, l); return l; } if (a.tipo === 'celula') { this.daCelula(a, l); return l; } if (a.tipo !== 'objeto' || !existe(sim, a.obj)) return l;
    const o = a.obj; if (o.obra) { this.obras.opcoes(o, l); return l; } this.armadilhas.opcoes(o, l); this.manter.opcoes(o, l); this.arrasto.opcoes(o, l); this.alto.opcoes(a, l); if (this.reforco.tipoDe(o)) this.daAbertura(o, l); if (o.tipo === 'parede_erguida') this.daParede(o, l); if (o.tipo === 'rachadura') this.daTrinca(o.x, o.z, o.k, l); this.doConserto(o, l); this.obras.opcoesDeTinta(o, l); return l;
  }
  daAbertura(o, l) {
    const { sim, reforco: R } = this, poe = (texto, comando, prioridade, args = {}) => l.push({ texto, comando, args: { obj: o, ...args }, prioridade }); const porta = R.tipoDe(o) !== 'janela';
    if (!(o.aberta && !o.quebrada) && (o.tabuas || 0) < this.B.tabua.max) { poe(t('base.op.tabua', { n: o.tabuas || 0 }), 'PregarTabua', 4); if (R.motivoTabua(o) && !R.motivoTabua(o, true)) poe(t('base.op.tabua_gambiarra'), 'PregarTabua', 3, { capricho: 'gambiarra' }); }
    if (o.tabuas) poe(t('base.op.tirar_tabua'), 'TirarTabua', 1); for (const q of R.presentes(o)) poe(t(`base.op.tirar.${q}`), 'TirarReforco', -2, { qual: q }); if (!o.aberta && !(o.quebrada && !o.tabuas)) poe(t('base.op.espiar'), 'Espiar', 2);
    if (porta && !o.aberta && !o.quebrada) { if (!this.arrasto.atras(o) && !this.arrasto.motivoBloquear(o)) poe(t('base.op.bloquear'), 'BloquearPorta', 1); if (!o.corrente && Estoque.de(sim).tem('cadeado') >= 1) poe(t('base.op.cadeado'), 'TrancarCadeado', 0); }
    // reforço que dá para fazer agora, com o que está à mão
    for (const [id, C] of Object.entries(sim.dados.construcoes)) if (C.onde === 'abertura' && id !== 'tabua_vao' && (!C.segredo || this.conhece(id)) && (C.faz.de ? C.faz.de.includes(o.tipo) : C.faz.em.includes(R.tipoDe(o))) && !this.obras.pode(id, o.x, o.z, o.k, o.lado, o.lado, { obj: o })) l.push({ texto: t(C.nome), comando: 'Construir', args: { receita: id, obj: o, x: o.x, z: o.z, k: o.k, r: o.lado, lado: o.lado }, prioridade: -1 });
  }
  daParede(o, l) { l.push({ texto: t('base.op.quebrar_parede'), comando: 'QuebrarParede', args: { x: o.x, z: o.z, k: o.k, lado: o.lado }, prioridade: -5 }); }
  doConserto(o, l) {
    if (!this.obras.precisaConserto(o) && !(o.feito?.cond < 0.75)) { this.trato(o, l); return; } if (this.dano.orcamento(o).motivo || marca(this.sim, o, 'cadaver')) return; l.push({ texto: t('base.op.consertar'), comando: 'ConsertarObj', args: { obj: o }, prioridade: 2 }); l.push({ texto: t('base.op.remendar'), comando: 'ConsertarObj', args: { obj: o, capricho: 'gambiarra' }, prioridade: 1 }); this.trato(o, l);
  }
  trato(o, l) { const m = o.material || movel(this.sim, o).material; if ((o.feito || o.minha || o.lado !== undefined) && (m === 'madeira' || m === 'metal') && !(o.feito?.tratada > this.sim.tempo.minutos) && Estoque.de(this.sim).tem('oleo_motor|tinta_lata') >= 1) l.push({ texto: t('base.op.tratar'), comando: 'TratarMadeira', args: { obj: o }, prioridade: -4 }); }
  daTrinca(x, z, k, l) { if (this.estrutura.em(x, z, k)?.trinca > 0.05) l.push({ texto: t('base.op.tapar'), comando: 'TaparTrinca', args: { x, z, k }, prioridade: 3 }); }
  daCelula(a, l) {
    const { sim } = this, { x, z, k } = a; if (!Number.isInteger(x) || !Number.isInteger(z)) return; this.alto.opcoes(a, l); this.lar.opcoes(a, l); if (k > 0) this.daTrinca(x, z, k, l); const c = sim.mundo.comodo(x, z, k); if (c) { const p = this.pragas(c); if (p.ratos + p.baratas > 0.15) l.push({ texto: t('base.op.dedetizar'), comando: 'Dedetizar', args: { x, z, k }, prioridade: 0 }); }
    if (distJogador(sim, x + 0.5, z + 0.5) > 2.2) return; const lado = ladoPerto(x, z, a.px ?? sim.jogador.x, a.pz ?? sim.jogador.z), d = donoDoLado(sim.mundo, x, z, k, lado); if (this.B.paredes[d.tipo] && d.tipo !== 'janela' && !this.dano.quebraParede(x, z, k, lado).motivo) l.push({ texto: t('base.op.quebrar_parede'), comando: 'QuebrarParede', args: { x, z, k, lado }, prioridade: -8 });
  }

  // ---- tempo -----------------------------------------------------------------------------------------------------------------------------------
  passo(dt) {
    const { sim } = this; this.armadilhas.passo(dt); this.obras.passo(dt); const j = sim.jogador; if (j.vel > 0.1 && this.estrutura.celulas.size) { const e = this.estrutura.em(Math.floor(j.x), Math.floor(j.z), j.k); if (e?.ponte) this.alto.balanca(j, e, dt); }
    if ((this.tFresco += dt) >= 1) { this.tFresco = 0; for (const o of this.manter.ativos) if (o.obra?.cura && sim.dados.construcoes[o.obra.receita]?.faz.tipo === 'piso') for (const s of sim.seresPerto(o.x + 0.5, o.z + 0.5, 0.55)) if (s.k === o.k && s.vivo !== false) { this.obras.pisouFresco(o, s); break; } if (this.espiando && sim.segundos > this.espiando.ate) this.espiando = null; }
  }
  minuto(m) { this.estrutura.minuto(); this.dano.minuto(); this.obras.minuto(m); this.armadilhas.minuto(m); this.manter.minuto(m); this.lar.minuto(m); }
  hora() { this.manter.hora(); this.lar.hora(); }
  dia() { this.manter.dia(); }
  salvar() { return { estrutura: this.estrutura.salvar(), manter: this.manter.salvar(), obras: this.obras.salvar(), lar: this.lar.salvar(), descobertas: [...this.descobertas] }; }
  carregar(d) { this.estrutura.carregar(d?.estrutura); this.manter.carregar(d?.manter); this.obras.carregar(d?.obras); this.lar.carregar(d?.lar); this.descobertas = new Set(Array.isArray(d?.descobertas) ? d.descobertas.filter((q) => typeof q === 'string') : []); this.memoria = { c: '', l: [] }; }
}
export { nomeMovel, perto };
