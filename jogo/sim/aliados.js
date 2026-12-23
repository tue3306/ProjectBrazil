// Quem anda com você, e por quê: a índole que ninguém mostra, chamar por assobio, rádio e recado, o preço da ajuda, e o amigo bom na hora ruim.
// De cada dez que oferecem ajuda na rua, sete são o que parecem, duas são interesseiras e uma quer o que é seu; o colapso e a sua fama mudam a conta. Números em data/balance/aliados.json.
// Sinais, traição e teste: aliados_trama.js. As conversas: aliados_conversa.js. "Segura a porta" e "me cobre": actors/npcs_ajuda.js.
import { Sistema } from './sistema.js';
import { limitar } from '../core/contas.js';
import { t } from '../core/texto.js';
import { variacao } from './historia_cena.js';
import { Trama } from './aliados_trama.js';
import { Papo } from './aliados_conversa.js';

const DIA = 1440, NUNCA = -99999, ESCREVE = new Set(['caneta', 'giz_cera', 'carvao']), num = (v, p) => (Number.isFinite(v) ? v : p);
export class Aliados extends Sistema {
  constructor(sim) { super(sim); this.trama = new Trama(this); this.papo = new Papo(this); this.zerar(); }
  zerar() { /** Quem vem a caminho: [{ ser, chega, desde, como: 'radio'|'recado', x?, z? } | { bando, chega, desde }] */ this.vindo = []; this.assobiou = this.salvou = this.voltou = this.dividiu = NUNCA; this.relogio = 0; this.trama.zerar(); }
  get B() { return this.sim.dados['balance/aliados']; }
  get n() { return this.sim.npcs; }
  get r() { return this.sim.sementes.para('aliados'); }
  get agora() { return Math.floor(this.sim.tempo.minutos); }
  pensar(chave, v, tom = 'mundo') { const texto = variacao(chave, this.r, v); this.sim.eventos.emitir('frase', { texto, tom }); return texto; }
  diz(s, chave, v, op) { const x = variacao(chave, this.r, v); if (this.n.conversar.com(s)) this.n.conversar.diz(x); else this.n.fala.dizer(s, x, op); return x; }
  avisar(chave, v, tipo = 'neutro') { this.sim.eventos.emitir('aviso', { texto: t(chave, v), tipo }); }
  perto(s, m) { const j = this.sim.jogador; return !!s.ia && s.k === j.k && Math.hypot(s.x - j.x, s.z - j.z) < m; }
  /** Dá para falar com calma agora? */
  calma(s) { const j = this.sim.jogador; return !!s.ia && s.vivo && !s.dormindo && !s.desmaiado && !s.agarrado && j.vivo && !j.dormindo && !j.desmaiado && !j.agarrado && !j.veiculo && !this.n.conversar.atual && this.n.ameacas(j, 9).n === 0; }

  // ---- índole --------------------------------------------------------------------------------------------------------------------
  /** -1..1: como você tem tratado os outros. Sai do que as pessoas viram, não de um placar. */
  fama() { const h = Math.floor(this.agora / 60); if (this.famaEm === h) return this.famaV; let v = 0; const M = this.sim.dados['balance/sociedade'].memorias, F = this.B.fama; for (const s of this.n.gente.values()) for (const m of s.mem) { const c = M[m.tipo]?.conf ?? 0; if (!m.boato && Math.abs(c) >= 0.06) v += c > 0 ? c * m.f * 5 : c * m.f * 5 * F.mau; } this.famaEm = h; return (this.famaV = Math.tanh(v / F.divide)); }
  /** Peso de cada índole para quem aparece aqui e agora. */
  pesos(x, z) { const I = this.B.indole, c = num(this.sim.colapso?.em(x, z), 0), f = this.fama(), p = {}; for (const i in I.pesos) p[i] = Math.max(I.minimo, I.pesos[i] + I.colapso[i] * c + I.fama[i] * f); return p; }
  /** Estranho que oferece ajuda: sorteia por que ele veio, e o jeito dele passa a combinar com isso. */
  sortear(s) { if (!s || s.indole) return s?.indole; s.indole = this.r.porPeso(this.pesos(s.x, s.z)); this.moldar(s); return s.indole; }
  moldar(s) { for (const [q, [a, b]] of Object.entries(this.B.indole.tracos[s.indole])) s.tracos[q] = Math.round((a + (b - a) * limitar(s.tracos[q] ?? 0.5, 0, 1)) * 100) / 100; }
  /** Quem já existia: a índole sai do que a pessoa é. */
  indole(s) { if (s.indole) return s.indole; const D = this.B.indole.deduz, v = ((s.tracos.honestidade ?? 0.5) + (s.tracos.lealdade ?? 0.5)) / 2; return (s.indole = v < D.falso ? 'falso' : v < D.interesseiro ? 'interesseiro' : 'firme'); }
  /** Passou a andar com o jogador (comunidade.recrutar avisa). */
  entrou(s, como) { this.indole(s); if (como !== 'chamado' && como !== 'volta') this.trama.comecar(s); }

  // ---- comandos --------------------------------------------------------------------------------------------------------------------
  ligar() {
    const { sim } = this, c = sim.comandos, j = () => sim.jogador; const inteiro = () => (!j().vivo || j().dormindo || j().desmaiado || j().agarrado ? t('sociedade.motivo.lutando') : null);
    c.registrar('Assobiar', { validar: () => inteiro() || (sim.segundos - num(this.assobioS, -99) < this.B.assobio.folga_s ? t('motivo.ocupado') : null), executar: () => this.#assobiar() });
    c.registrar('ChamarAmigo', { validar: (_, { ser }) => inteiro() || this.motivoRadio() || (this.podeVir(ser) ? (sim.acoes.atual ? t('motivo.ocupado') : null) : t('aliados.motivo.nao_vem')), executar: (_, { ser }) => { const i = this.#radio(); sim.acoes.comecar({ nome: t('aliados.fazendo.radio', { nome: ser.apelido }), segundos: 5, pose: 'falar', som: { tipo: 'conversa', cada: 2 }, aoFim: () => this.#chamou(ser, i) }); } });
    c.registrar('DeixarRecado', { validar: (_, { obj, ser }) => inteiro() || (!obj || !sim.mundo.objetos.has(obj.id) || Math.hypot(sim.mundo.centro(obj).x - j().x, sim.mundo.centro(obj).z - j().z) > 2.3 ? t('motivo.longe') : !this.#risca() ? t('aliados.motivo.sem_riscar') : !this.podeVir(ser) ? t('aliados.motivo.nao_vem') : sim.acoes.atual ? t('motivo.ocupado') : null), executar: (_, { obj, ser }) => sim.acoes.comecar({ nome: t('aliados.fazendo.recado'), segundos: 6, pose: 'mexer', alvo: sim.mundo.centro(obj), som: { tipo: 'agachado', cada: 3 }, aoFim: () => this.#recado(obj, ser) }) });
    sim.interacoes.registrar((_, a) => this.#opcoes(a)); sim.eventos.em('jogador:nasceu', () => { if (!sim.carregando) this.zerar(); });
    sim.eventos.em('morte', ({ ser }) => { if (ser?.id) this.vindo = this.vindo.filter((v) => v.ser !== ser.id); });
  }
  #opcoes(a) {
    if (a.tipo === 'jogador') return [{ texto: t('aliados.acao.assobiar'), comando: 'Assobiar', args: {}, prioridade: -3 }];
    if (a.tipo === 'item' && a.item?.tipo === 'radio_comunicador') return this.amigos(true).slice(0, 3).map((ser, i) => ({ texto: t('aliados.acao.radio', { nome: ser.apelido }), comando: 'ChamarAmigo', args: { ser }, prioridade: 7 - i }));
    if (a.tipo === 'objeto' && a.obj.lado !== undefined && this.sim.dados.moveis[a.obj.tipo].marcas?.includes('porta')) { const ser = this.#deQuem(a.obj); return ser ? [{ texto: t('aliados.acao.recado', { nome: ser.apelido }), comando: 'DeixarRecado', args: { obj: a.obj, ser }, prioridade: -4 }] : null; } return null;
  }
  /** Linhas a mais no menu de ordens (tecla de ordens): valem mesmo para quem anda só. */
  rapidas() { const C = this.sim.comandos, l = [], por = (texto, comando, args) => l.push({ texto, comando, args, motivo: C.motivo(comando, args) }); por(t('aliados.acao.assobiar'), 'Assobiar', {}); if (this.#radio()) for (const ser of this.amigos(true).slice(0, 2)) por(t('aliados.acao.radio', { nome: ser.apelido }), 'ChamarAmigo', { ser }); return l; }

  // ---- chamar --------------------------------------------------------------------------------------------------------------------------
  #radio() { return this.sim.itens.todosDoJogador().find((i) => i.tipo === 'radio_comunicador') || null; }
  #risca() { return this.sim.itens.todosDoJogador().find((i) => ESCREVE.has(i.tipo)) || null; }
  motivoRadio() { const i = this.#radio(); return !i ? t('historia.motivo.sem_comunicador') : this.sim.radio.carga({ item: i }) > this.B.chamar.gasta_carga ? null : t('historia.motivo.sem_pilha'); }
  podeVir(s) { const C = this.B.chamar; return !!s?.vivo && !s.segue && !s.morador && !!s.conheceu && !s.traiu && !s.lider && !s.rendido && !s.viagem && !s.mordida && s.idade >= 16 && s.op.conf >= C.conf && s.papel?.tipo !== 'caravana' && !this.n.hostil(s) && this.agora - num(s.chamadoEm, NUNCA) > C.folga_h * 60 && !this.vindo.some((v) => v.ser === s.id); }
  /** Quem viria se fosse chamado, do mais amigo ao menos. radio: só quem tem como ouvir (grupo com rádio, ou quem já andou com você). */
  amigos(radio) { const l = []; for (const s of this.n.gente.values()) if (this.podeVir(s) && (!radio || s.grupo || s.entrou)) l.push(s); return l.sort((a, b) => b.op.conf - a.op.conf); }
  onde(s) { const g = s.grupo && this.sim.grupos.porId(s.grupo); return s.ia ? s : g && !g.fim ? g : s.lar?.x != null ? s.lar : s; }
  #demora(s) { const C = this.B.chamar, p = this.onde(s), j = this.sim.jogador; return Math.round(limitar(Math.hypot(p.x - j.x, p.z - j.z) / C.anda_m_min, 0, C.max_min) + this.r.entre(...C.demora_min)); }

  /** Dois dedos na boca. Quem anda junto vem; quem está por perto escuta; e quem dorme de pé também. */
  #assobiar() {
    const { sim, n } = this, j = sim.jogador, A = this.B.assobio, dose = sim.opcoes.npcs ?? 1; this.assobioS = sim.segundos; j.fazer('falar', 0.8); sim.som.emitir({ tipo: 'assobio', x: j.x, z: j.z, k: j.k, fonte: j, alcance: A.alcance_m }); let meus = 0, outros = 0;
    for (const s of n.lista) {
      if (!s.vivo || !s.ia || s.desmaiado || Math.hypot(s.x - j.x, s.z - j.z) > A.ouve_m) continue;
      if (s.segue || s.morador) { if (s.dormindo) n.agir.acordar(s); if (s.tarefa && !s.viagem && !['cuidar', 'vigiar'].includes(s.tarefa.id)) n.tarefa.ordenar(s, 'seguir'); s.quieto = false; if (s.ia) s.ia.ataque = null; if (!meus++) this.diz(s, 'aliados.assobio.meu'); continue; }
      if (s.grupo || s.dormindo || s.papel?.tipo === 'hostil' || n.hostil(s) || s.op.medo > 0.5 || s.traiu) continue; s.papel = { tipo: 'passagem', x: Math.round(j.x), z: Math.round(j.z), depois: { tipo: 'espera', ate: this.agora + 60, chama: 'chama', depois: { tipo: 'sumindo' } } }; s.ia.meta = null; outros++;
    }
    let veio = false; if (!meus && !outros && !n.encontros.atual && dose > 0 && n.lista.length < 26 && this.agora - this.assobiou > A.espera_h * 60) { this.assobiou = this.agora; if (this.r.chance(A.vem * Math.min(1.3, dose) * (1 + this.fama() * 0.3))) veio = !!n.encontros.criar('oferta'); }
    if (veio) this.pensar('aliados.assobio.resposta'); else if (!meus && !outros) this.pensar('aliados.assobio.nada'); return { meus, outros, veio };
  }
  /** Falou no rádio: o amigo responde. E a faixa é aberta: às vezes outro alguém também anotou onde você está. */
  #chamou(s, item) {
    if (!this.podeVir(s) || !item) return; const C = this.B.chamar, { sim } = this, j = sim.jogador, m = this.#demora(s); item.carga = Math.max(0, sim.radio.carga({ item }) - C.gasta_carga); s.chamadoEm = this.agora; this.vindo.push({ ser: s.id, chega: this.agora + m, desde: this.agora, como: 'radio' });
    sim.eventos.emitir('radio', { texto: variacao('aliados.radio.vem', this.r, { nome: s.apelido }), voz: 'aberta', estacao: s.apelido, id: 'aberta', sinal: 0.8 }); this.avisar(m < 60 ? 'aliados.aviso.vem_min' : 'aliados.aviso.vem_h', { nome: s.apelido, n: m < 60 ? Math.ceil(m / 5) * 5 : Math.round(m / 60) }, 'bom');
    if (this.n.assalto.dose > 0 && this.r.chance((C.escuta + C.escuta_colapso * num(sim.colapso?.em(j.x, j.z), 0)) * this.n.assalto.dose)) { this.vindo.push({ bando: true, chega: this.agora + this.r.inteiro(20, 70), desde: this.agora }); this.pensar('aliados.radio.escuta', null, 'medo'); }
  }
  /** Porta de alguém que se conhece, ou a da própria casa (aí o recado é para o mais chegado). */
  #deQuem(o) { const n = this.n, b = n.base; if (b && Math.hypot(o.x - b.x, o.z - b.z) < 14) return this.amigos()[0] || null; const g = o.dono && this.sim.grupos.porId(o.dono); if (g) return this.amigos().find((s) => s.grupo === g.id) || null; for (const s of n.gente.values()) if (this.podeVir(s) && s.lar?.x != null && !s.grupo && Math.hypot(s.lar.x - o.x, s.lar.z - o.z) < 24) return s; return null; }
  #recado(o, s) {
    const { sim } = this, b = this.n.base || sim.jogador, m = sim.mundo; if (!this.podeVir(s)) return; const [a, z] = this.B.chamar.recado_h, dia = Math.floor(this.agora / DIA) + 1; s.chamadoEm = this.agora; this.vindo.push({ ser: s.id, chega: dia * DIA + this.r.inteiro(a * 60, z * 60), desde: this.agora, como: 'recado', x: Math.round(b.x), z: Math.round(b.z) });
    const p = this.n.lugares.livrePerto(sim.jogador.x, sim.jogador.z, sim.jogador.k, 14, (x, q, k) => !m.objetosEm(x, q, k).length); if (p) m.por({ tipo: 'bilhete', x: Math.floor(p.x), z: Math.floor(p.z), k: p.k, r: 0, texto: t('aliados.bilhete', { nome: s.apelido, eu: sim.jogador.apelido || sim.jogador.nome || '' }) }); this.avisar('aliados.aviso.recado', { nome: s.apelido }, 'bom');
  }

  // ---- chegar, ficar e ir -----------------------------------------------------------------------------------------------------------------
  /** Traz uma pessoa para o lado do jogador, sem ninguém ver de onde. Devolve true se chegou (ou se não vem mais). */
  #chegar(v) {
    const { sim, n } = this, j = sim.jogador, C = this.B.chamar; if (!j.vivo || j.dormindo || j.veiculo) return false; if (v.bando) { const p = n.encontros.ponto(...C.aparece_m); return !!p && !!this.bando(this.r.inteiro(1, 2), { p }); }
    const s = n.porId(v.ser); if (!s?.vivo || s.segue || s.morador) return true; if (v.x !== undefined && Math.hypot(v.x - j.x, v.z - j.z) > 110) return false; if (!s.ia) { const p = n.encontros.ponto(...C.aparece_m); if (!p || !this.porEmCena(s, p)) return false; } this.emprestar(s, 'chamado', C.fica_h); s.ia.chegou = true; this.diz(s, `aliados.chegou.${v.como}`, { nome: sim.jogador.apelido || sim.jogador.nome || '' }); return true;
  }
  porEmCena(s, p) { const { n } = this; if (s.ia) return true; s.papel = null; s.dormindo = false; return n.longe.entrar(s, p, { forcar: true }); }
  /** Vem por umas horas e volta para a vida dela: a ajuda tem prazo e custo. */
  emprestar(s, como, horas) { this.n.comunidade.recrutar(s, como); s.combinado = { modo: como === 'volta' ? 'graca' : 'favor', ate: this.agora + horas * 60 }; }
  devolver(s) { const l = s.bolsos.itens.filter((i) => i.meu); for (const i of l) { s.bolsos.itens.splice(s.bolsos.itens.indexOf(i), 1); delete i.meu; this.sim.itens.dar(i); } return l.length; }
  #despedir(s) { const { n } = this, C = this.B.chamar, modo = s.combinado?.modo; if (s.ia && this.perto(s, 14)) { this.diz(s, modo === 'graca' ? 'aliados.despede_graca' : 'aliados.despede'); this.devolver(s); } s.combinado = null; if (modo === 'favor') { this.sim.escambo.dever(s, C.custo_h, C.custo_dias); this.avisar('aliados.aviso.devo', { nome: s.apelido }); } n.comunidade.desligar(s); n.comunidade.irEmbora(s); if (!s.ia) s.papel = null; }
  /** O trato com quem ofereceu ajuda na rua. modo: 'comida' (paga na hora) | 'parte' (divide o que achar) */
  contratar(s, modo) { const T = this.B.trato, n = this.n; if (n.encontros.de(s)) n.encontros.atual = null; n.comunidade.recrutar(s, 'oferta'); s.combinado = { modo, ate: this.agora + (modo === 'comida' ? T.comida_dias : T.parte_dias) * DIA, dia: this.sim.tempo.dia }; }
  #combinado(s, m) {
    const c = s.combinado, T = this.B.trato, h = (m % DIA) / 60; if (c.modo === 'favor' || c.modo === 'graca') { if (m >= c.ate && (!s.ia || this.calma(s) || m > c.ate + 180)) this.#despedir(s); return; }
    if (c.dia !== this.sim.tempo.dia && h >= 18.5 && this.calma(s) && this.perto(s, 12)) { c.dia = this.sim.tempo.dia; if (c.modo === 'parte') { const v = T.parte_dia_h * (this.indole(s) === 'firme' ? 1 : T.interesseiro_cobra); this.sim.escambo.dever(s, v, 3); this.diz(s, this.indole(s) === 'firme' ? 'aliados.trato.parte' : 'aliados.trato.parte_maior'); } else if (s.nec.fome > T.fome) { s.op.conf = Math.max(0, s.op.conf - T.falha_conf); this.diz(s, 'aliados.trato.fome'); } }
    if (m >= c.ate) { s.combinado = null; if (s.op.conf < T.fica_conf && !s.trama?.hora) this.n.comunidade.partir(s, 'confianca'); else if (s.ia && this.perto(s, 14)) this.diz(s, 'aliados.trato.fica'); }
  }
  /** Gente armada que chega sabendo onde você está. Devolve o caso aberto, ou null. */
  bando(quantos, { p = null, quer = null, com = null } = {}) {
    const { n, r } = this; p ||= n.encontros.ponto(...this.B.chamar.aparece_m); if (!p || !(n.assalto.dose > 0)) return null; const l = com ? [com] : []; for (let i = 0; i < quantos; i++) { const q = n.lugares.livrePerto(p.x + r.entre(-3, 3), p.z + r.entre(-3, 3), p.k, 40) || p; const s = n.criar({ x: q.x, z: q.z, k: q.k, conf: 0.05, evento: 'comparsa' }); if (!s) continue; s.tracos.coragem = Math.max(0.45, s.tracos.coragem); s.indole = 'falso'; if (!n.armaDe(s)) s.maos.dir = this.sim.itens.criar(r.um(['facao', 'pe_de_cabra', 'taco']), { cond: 0.6 }); l.push(s); }
    if (l.length < (com ? 2 : 1)) return null; const j = this.sim.jogador; return n.assalto.abrirCaso(l, { quer: quer || r.um(['comida', 'agua', 'remedio']), x: Math.round(j.x), z: Math.round(j.z) });
  }

  // ---- o amigo bom -----------------------------------------------------------------------------------------------------------------------------
  /** O dente ia chegar. Quem está a dois passos e gosta de você entra na frente. true = não mordeu. */
  salvaDaMordida(z) {
    const A = this.B.amigo, { sim, n } = this, j = sim.jogador; if (this.agora - this.salvou < A.salva_dias * DIA) return false; let q = null, d0 = A.salva_m; for (const s of n.lista) { if (!s.segue || !s.vivo || s.dormindo || s.desmaiado || s.agarrado || s.k !== j.k || s.op.conf < A.salva_conf || this.indole(s) !== 'firme' || sim.combate.caido(s)) continue; const d = Math.hypot(s.x - j.x, s.z - j.z); if (d < d0) { d0 = d; q = s; } }
    if (!q || !this.r.chance(A.salva_chance + n.agir.laco(q, j) * 0.4)) return false; this.salvou = this.agora; const dx = z.x - j.x, dz = z.z - j.z, d = Math.hypot(dx, dz) || 1; for (const o of sim.serenados.quemAgarra(j)) if (o !== z) sim.serenados.soltar(o, 'empurrao'); sim.serenados.empurrar(z, dx / d, dz / d, 1.4); q.ia.ataque = { quem: z, ate: sim.segundos + 12 }; q.ia.pensar = 0; q.ang = Math.atan2(z.x - q.x, z.z - q.z); q.pose = { acao: 'empurrar', t: 0, dur: 0.6 };
    this.diz(q, 'aliados.salva', { nome: j.apelido || j.nome || '' }, { alto: true }); n.vida.lembrar(q, 'lutou_junto'); sim.mente.aliviar({ solidao: 0.2, panico: 0.15 }); sim.cronica.registrar(t('aliados.cronica.salvou', { nome: q.apelido }), 0.7, { tipo: 'gente', ser: q.id }); n.registrar('salvou_jogador', { quem: q.id }, 0.4); if (this.r.chance(A.salva_mordido)) { n.vida.morder(q); this.mordeu = { ser: q.id, em: sim.segundos + 6 }; } return true;
  }
  /** Você com fome e sem nada; ele com uma lata só. */
  #divide() {
    const A = this.B.amigo, { n, sim } = this, j = sim.jogador; if (this.agora - this.dividiu < A.divide_dias * DIA || n.nivelJog('fome') < A.divide_fome || n.comidaDoJogador()) return; for (const s of n.lista) { if (!(s.segue || s.morador) || s.op.conf < A.divide_conf || this.indole(s) === 'falso' || !this.perto(s, 8) || !this.calma(s)) continue; const i = s.bolsos.itens.find((x) => !x.meu && n.vida.comestivel(x)); if (!i) continue;
      const u = i.qtd > 1 ? sim.itens.separar(i, 1) : (s.bolsos.itens.splice(s.bolsos.itens.indexOf(i), 1), i); sim.itens.dar(u); this.dividiu = this.agora; s.pose = { acao: 'mexer', t: 0, dur: 1.2 }; this.diz(s, 'aliados.divide', { item: sim.itens.nome(u).toLowerCase() }); sim.mente.aliviar({ solidao: 0.15, tristeza: 0.08 }); sim.cronica.registrar(t('aliados.cronica.dividiu', { nome: s.apelido, item: sim.itens.nome(u).toLowerCase() }), 0.4, { tipo: 'gente', ser: s.id }); return; }
  }
  /** Cercado, no chão ou com gente em cima: alguém que você ajudou um dia aparece por trás deles. */
  #resgate() {
    const A = this.B.amigo, { n, sim } = this, j = sim.jogador; if (!j.vivo || j.dormindo || j.veiculo || this.agora - this.voltou < A.volta_dias * DIA) return; const caso = n.assalto.casoPerto(), am = n.ameacas(j, 7), aperto = (j.agarrado?.de?.length || 0) >= 2 || ((j.noChao > 0 || sim.combate.caido(j)) && am.n > 0) || (caso?.fase === 'ataca' && n.ferida(j) > 0.2); if (!aperto) return;
    let q = null; for (const s of n.gente.values()) if (s.vivo && !s.ia && !s.segue && !s.morador && s.conheceu && !s.traiu && !s.mordida && s.idade >= 16 && s.op.conf >= A.volta_conf && this.indole(s) === 'firme' && (!q || s.op.conf > q.op.conf)) q = s; if (!q) return; this.voltou = this.agora - (A.volta_dias - 0.5) * DIA; /* se a sorte negar, só tenta de novo daqui a meio dia */ if (!this.r.chance(A.volta_chance)) return;
    const p = n.encontros.ponto(...A.volta_m); if (!p || !this.porEmCena(q, p)) return; this.voltou = this.agora; this.emprestar(q, 'volta', A.volta_fica_h); const alvo = sim.serenados.quemAgarra(j)[0] || am.quem || (caso && n.assalto.gente(caso)[0]) || null; if (alvo) q.ia.ataque = { quem: alvo, ate: sim.segundos + 45 }; q.vigor = 1; q.ia.pensar = 0; if (!n.armaDe(q)) q.maos.dir = sim.itens.criar('facao', { cond: 0.7 });
    this.diz(q, 'aliados.volta', { nome: j.apelido || j.nome || '' }, { alto: true }); sim.cronica.registrar(t('aliados.cronica.voltou', { nome: q.apelido }), 0.75, { tipo: 'gente', ser: q.id }); sim.mente.aliviar({ solidao: 0.25, panico: 0.2 });
  }

  // ---- o tempo ------------------------------------------------------------------------------------------------------------------------------------
  passo(dt) {
    if ((this.relogio -= dt) > 0) return; this.relogio = 0.5; if (this.mordeu && this.sim.segundos > this.mordeu.em) { const s = this.n.porId(this.mordeu.ser); this.mordeu = null; if (s?.ia && s.vivo && !s.dormindo) this.diz(s, s.mordida?.esconde ? 'aliados.mordido_esconde' : 'aliados.mordido_conta'); } this.#resgate(); this.trama.passo();
  }
  minuto(m) {
    if (!this.sim.jogador.vivo) return; for (let i = this.vindo.length - 1; i >= 0; i--) { const v = this.vindo[i]; if (m < v.chega) continue; if (m - v.desde > this.B.chamar.desiste_dias * DIA || this.#chegar(v)) this.vindo.splice(i, 1); else v.chega = m + 6; }
    if (m % 5) return; for (const s of this.n.comunidade.turma()) { if (s.combinado) this.#combinado(s, m); this.trama.minuto(s, m); } this.trama.andar(m); this.#divide();
  }
  // ---- o que as conversas perguntam -------------------------------------------------------------------------------------------------------------------
  vale(s, q) { switch (q) { case 'tem_cena': return !!s.cena; case 'tem_sinal': return !!(s.segue || s.morador) && (s.trama?.feitos.length > 0); case 'em_teste': return !!s.teste; case 'me_traiu': return !!s.traiu && !s.segue; case 'a_testar': return !!(s.segue || s.morador) && !s.teste && !s.provado && !!this.trama.isca(); } return false; }
  salvar() { return { vindo: this.vindo, assobiou: this.assobiou, salvou: this.salvou, voltou: this.voltou, dividiu: this.dividiu, sumidos: this.trama.sumidos }; }
  carregar(d) { this.zerar(); if (!d || typeof d !== 'object') return; const l = (v) => (Array.isArray(v) ? v.filter((q) => q && typeof q === 'object') : []); this.vindo = l(d.vindo).filter((v) => Number.isFinite(v.chega)).map((v) => ({ ...v, desde: num(v.desde, v.chega) })); for (const q of ['assobiou', 'salvou', 'voltou', 'dividiu']) this[q] = num(d[q], NUNCA); this.trama.sumidos = l(d.sumidos).filter((v) => typeof v.ser === 'string' && Number.isFinite(v.volta)); }
}
