// Chefes: serenados com nome, regra própria, fraqueza que se descobre olhando, um jeito de vencer sem bater e uma recompensa que ninguém mais tem.
// Quem é cada um: data/chefes.json. Números: data/balance/chefes.json. Comportamento: actors/chefe_mentes.js. Lugares: sim/chefes_lugares.js.
// Ganchos: pensar(sis, s, dt, perto) no fim de viver(); empurrao(s, dx, dz, forca) em empurrar(); descricao(s); abre(porta) em portas.temChave().
// O escudo é o de sim/combate_tropa.js (item na mão esquerda). Daqui sai só o jeito de abrir a guarda: s.guarda = segundo até quando ele fica aberto.
// Eventos: chefe:venceu { id, x, z, jeito: 'luta' | 'paz' }, chefe:tela { nome, estado } | null (barra do alto), chefe:avisa { ser, golpe, dura }.
import { Sistema } from './sistema.js';
import { limitar } from '../core/contas.js';
import { PISO } from '../world/tabelas.js';
import { t, temTexto } from '../core/texto.js';
import { Palco, variacao } from './historia_cena.js';
import { MENTES } from '../actors/chefe_mentes.js';
import { montarLugar } from './chefes_lugares.js';
import { adormecer, pose, agitar } from '../actors/serenado_mente.js';
import { compacto, deCompacto } from '../actors/serenado_corpo.js';
import { perto as pertoDe } from './infra_base.js';
import { pontosDe, predioDaAncora, lugarDe } from './ancoras.js';

const num = Number.isFinite, LISO = new Set([PISO.agua_rasa, PISO.agua_funda, PISO.lama, PISO.lama_mangue]), PARTES = ['cabeca', 'tronco', 'braco_e', 'braco_d', 'perna_e', 'perna_d'], FARDA = new Set(['tropa', 'policial', 'militar', 'vigilante']);

export class Chefes extends Sistema {
  constructor(sim) { super(sim); this.palco = new Palco(sim); this.zerar(); }
  zerar() { /** Um por chefe que já apareceu: { estado: 'vivo'|'calmo'|'vencido', x, z, k, corpo (compacto), premiado, ... }. */ this.reg = {}; /** Lugares já montados: id → { x, z, ... } */ this.lugares = {}; this.sabe = {}; /** Âncora de cada lugar: id → { i (qual ponto), n (tentativas) } */ this.onde = {}; this.pontos = {}; this.t = 0; this.tLugar = 0; this.naTela = null; this.alarme = null; this.ditas = {}; this.usos = {}; this.tentou = {}; }
  get D() { return this.sim.dados.chefes; }
  get B() { return this.sim.dados['balance/chefes']; }
  get s() { return this.sim.sementes.para('chefes'); }
  ser(id) { return this.sim.serenados.porId(`chefe_${id}`); }

  ligar() {
    const { sim } = this, { eventos: e, comandos: c, interacoes } = sim; e.em('morte', ({ ser, por }) => { if (ser?.chefe) this.#caiu(ser, por); });
    e.em('leu', ({ textoId }) => { const m = /^chefes\.([a-z_]+)\.pista/.exec(textoId || ''); if (m && this.D.chefes[m[1]]) this.sabe[m[1]] = 1; }); e.em('som', (som) => this.#ouviu(som)); e.em('mundo:pronto', () => { this.tLugar = 0; });
    c.registrar('FalarComChefe', { validar: (_, { ser }) => this.#motivoPaz(ser), executar: (_, { ser }) => this.#fazerPaz(ser) });
    c.registrar('TirarDoChefe', { validar: (_, { ser }) => (!ser?.chefe || !this.#tiravel(ser) ? t('chefes.motivo.agora_nao') : Math.hypot(ser.x - sim.jogador.x, ser.z - sim.jogador.z) > 1.9 ? t('motivo.longe') : sim.acoes.atual ? t('motivo.ocupado') : null), executar: (_, { ser }) => sim.acoes.comecar({ nome: t('chefes.acao.tirando'), segundos: this.B.tirar_s, pose: 'mexer', alvo: ser, aoFim: () => this.#tirou(ser) }) });
    c.registrar('RenderPlantao', { validar: (_, { obj }) => (!pertoDe(sim, obj, 2.3) ? t('motivo.longe') : this.reg.plantonista?.estado !== 'vivo' ? t('chefes.motivo.agora_nao') : sim.acoes.atual ? t('motivo.ocupado') : null), executar: (_, { obj }) => sim.acoes.comecar({ nome: t('chefes.acao.rendendo'), segundos: 6, pose: 'mexer', alvo: sim.mundo.centro(obj), aoFim: () => { const s = this.ser('plantonista'), r = this.reg.plantonista; if (r.estado !== 'vivo') return; if (s) this.acalmar(r, s, 'sentado'); else { r.estado = 'calmo'; this.#paz('plantonista', r); } } }) });
    c.registrar('SairDaCela', { validar: (_, { obj }) => (!obj?.cela || !obj.trancada ? t('chefes.motivo.agora_nao') : !pertoDe(sim, obj, 2.2) ? t('motivo.longe') : sim.acoes.atual ? t('motivo.ocupado') : null), executar: (_, { obj }) => sim.acoes.comecar({ nome: t('chefes.acao.soltando_pino'), segundos: this.B.carcereiro.sair_s, pose: 'mexer', alvo: sim.mundo.centro(obj), som: { tipo: 'largar_metal', cada: 3, alcance: 9 }, aoFim: () => { sim.mundo.mudar(obj, { trancada: false, aberta: true }); sim.som.emitir({ tipo: 'porta', x: obj.x + 0.5, z: obj.z + 0.5, k: obj.k, fonte: sim.jogador }); } }) });
    c.registrar('UsarDoChefe', { validar: (_, { item }) => this.#motivoUso(item), executar: (_, { item }) => this.#usar(item) });
    interacoes.registrar((_, a) => {
      if (a.tipo === 'ser' && a.ser.chefe && a.ser.vivo) { const l = [], D = this.D.chefes[a.ser.chefe], r = this.reg[a.ser.chefe]; if (this.#tiravel(a.ser)) l.push({ texto: t(`chefes.${a.ser.chefe}.tirar`), comando: 'TirarDoChefe', args: { ser: a.ser }, prioridade: 22 }); if (D.paz?.acao && r?.estado === 'vivo' && this.sabe[a.ser.chefe]) l.push({ texto: t(`chefes.${a.ser.chefe}.paz_acao`), comando: 'FalarComChefe', args: { ser: a.ser }, prioridade: 24 }); return l; }
      if (a.tipo === 'objeto') { const o = a.obj; if (o.cela && o.trancada && !this.temMestra()) return [{ texto: t('chefes.acao.soltar_pino'), comando: 'SairDaCela', args: { obj: o }, prioridade: 14 }]; if (o.plantao && this.reg.plantonista?.estado === 'vivo') return [{ texto: t('chefes.acao.render_plantao'), comando: 'RenderPlantao', args: { obj: o }, prioridade: 16 }]; return null; }
      if (a.tipo === 'item' && a.item.unico && this.B.unicos[a.item.unico]) return [{ texto: t(`chefes.unico.${a.item.unico}.usar`), comando: 'UsarDoChefe', args: { item: a.item }, prioridade: 12 }]; return null;
    });
  }

  // ---- pedir coisas ao resto do jogo ------------------------------------------------------------------------------------------------
  som(tipo, ser, alcance) { this.sim.som.emitir({ tipo, x: ser.x, z: ser.z, k: ser.k ?? 0, fonte: ser, ...(alcance ? { alcance } : {}) }); }
  dizer(chave, tom = 'medo', cada = 8) { const c = `chefes.${chave}`, agora = this.sim.segundos; if (!temTexto(c) || agora < (this.ditas[c] ?? -1)) return; this.ditas[c] = agora + cada; this.palco.frase(c, tom, null, { sempre: true }); }
  /** Fardados em volta (sem contar ele). */
  fardados(s, raio) { return this.sim.serenados.perto(s.x, s.z, raio).filter((q) => q !== s && !q.chefe && FARDA.has(q.traje)); }
  coro(s, raio) { return this.sim.serenados.perto(s.x, s.z, raio).filter((q) => q !== s && !q.chefe && (q.tipo === 'coro' || q.canta)); }
  cheia(s, parte) { const f = parte.startsWith('braco') ? 'braco' : parte.startsWith('perna') ? 'perna' : parte, B = this.sim.serenados.B; return B.partes[f] * B.tipos[s.tipo].vida * (s.chefe ? this.D.chefes[s.chefe].vida : 1); }
  /** 0..1: o que falta nele, olhando cabeça e tronco (o que o derruba de vez). */
  inteireza(s) { return limitar(Math.min(s.partes.cabeca / this.cheia(s, 'cabeca'), s.partes.tronco / this.cheia(s, 'tronco')), 0, 1); }
  /** A cela (de porta fechada) onde a pessoa está, ou null. */
  celaDe(r, j) { for (const c of r.celas || []) if (j.x >= c.x0 && j.x < c.x0 + c.w && j.z >= c.z0 && j.z < c.z0 + c.d) { const o = this.sim.mundo.objetos.get(c.porta); return o && !o.aberta && !o.quebrada ? c : null; } return null; }
  temMestra() { return this.sim.itens.todosDoJogador().some((i) => i.unico === 'mestra'); }
  /** O cofre do banco, de porta fechada, é o lugar mais seco da cidade. Quanto tira da umidade do ar. */
  seco(x, z) { const l = this.lugares.banco, q = l?.seco; if (!q || x < q.x0 || x >= q.x1 || z < q.z0 || z >= q.z1) return 0; const o = this.sim.mundo.objetos.get(l.porta); return o && !o.aberta && !o.quebrada ? this.B.cofre.seca : 0; }
  /** Molho do carcereiro abre porta de ferro e de repartição; não abre casa de gente nem porta com chave de história. */
  abre(o) { return !o.cofre && !o.lacre && (this.B.mestra.portas.includes(o.tipo) || o.cela) && this.temMestra(); }

  // ---- entrar em cena ------------------------------------------------------------------------------------------------------------------
  /** Põe o chefe no mundo pela primeira vez. */
  nascer(id, x, z, k = 0, extra = {}) {
    const { sim } = this, D = this.D.chefes[id]; if (!D || this.reg[id]) return null; const r = (this.reg[id] = { estado: 'vivo', x, z, k, casa: [x, z], ...extra }); const s = sim.serenados.criar({ id: `chefe_${id}`, tipo: D.tipo, traje: D.traje, semente: D.semente, nome: t(D.nome), x: Math.floor(x) + 0.5, z: Math.floor(z) + 0.5, k, ang: extra.ang, estado: D.acordado ? 'vagando' : 'dormente', postura: D.postura || 'de_pe', umid: D.umid ?? 0.4, arma: D.arma ? [...D.arma] : null }); if (!s) { delete this.reg[id]; return null; }
    const ap = s.aparencia; s.propria = true; Object.assign(ap, D.corpo || {}); ap.roupas = { ...ap.roupas, ...(D.roupas || {}) }; for (const p of PARTES) s.partes[p] = Math.round(s.partes[p] * D.vida); s.itens = this.palco.itens(D.bolso || []); this.#vestir(s, id); this.#guardar(r, s); return s;
  }
  #vestir(s, id) { s.chefe = id; s.ch = {}; }
  #guardar(r, s) { r.corpo = compacto(s, this.sim.segundos); delete r.corpo.m; delete r.corpo.al; delete r.corpo.vv; if (r.corpo.e !== 'dormente') r.corpo.e = 'vagando'; r.x = Math.round(s.x * 10) / 10; r.z = Math.round(s.z * 10) / 10; r.k = s.k; }
  #voltar(id, r) { const v = deCompacto(r.corpo); if (!v || !this.sim.mundo.pronto(v.x, v.z)) return null; const s = this.sim.serenados.criar(v); if (s) { this.#vestir(s, id); if (r.estado === 'calmo') this.#sentar(s, r.postura); } return s; }

  // ---- ganchos do corpo ------------------------------------------------------------------------------------------------------------------
  pensar(sis, s, dt, perto) { const r = this.reg[s.chefe]; if (!r) return false; if (r.estado === 'calmo') { if (s.estado !== 'dormente') this.#sentar(s, r.postura); s.umid = Math.min(s.umid, 0.2); s.agito = 0; return true; } if (s.agarra && s.ch.prep) s.ch.prep = null; return MENTES[s.chefe]?.(this, sis, s, r, dt, perto) || false; }
  /** Quem confia na placa não olha para trás: golpe por trás pesa mais. */
  pelasCostas(s, g) { const dx = g.dx || 0, dz = g.dz || 0, n = Math.hypot(dx, dz); if (!s.vivo || n < 0.01 || s.maos.esq.tipo !== 'escudo_balistico' || (Math.sin(s.ang) * dx + Math.cos(s.ang) * dz) / n < this.B.escudo.frente) return g; return { ...g, dano: (Number(g.dano) || 0) * this.B.escudo.costas }; }
  /** Empurrão de frente quase não mexe quem tem escudo, a não ser no molhado, na lama ou de guarda aberta: aí ele abre inteiro. */
  empurrao(s, dx, dz, forca) {
    if (s.maos?.esq?.tipo !== 'escudo_balistico' || s.rasteja || s.estado === 'caido') return forca; const E = this.B.escudo, agora = this.sim.segundos, n = Math.hypot(dx, dz) || 1, frente = -(Math.sin(s.ang) * dx + Math.cos(s.ang) * dz) / n, p = this.sim.mundo.piso(s.x, s.z, s.k), liso = LISO.has(p), aberto = (s.guarda || 0) > agora || !!s.ch?.prep;
    if (frente >= E.frente && !liso && !aberto && forca < 1) { this.dizer('escudo.firme', 'corpo', 12); return forca * E.firme; } s.guarda = agora + E.aberto_s; if (s.ch?.prep) s.ch.prep = null; this.dizer(liso ? 'escudo.escorregou' : 'escudo.abriu', 'corpo', 10); return liso ? 1 : Math.max(forca, E.abre);
  }
  descricao(s) { const r = this.reg[s.chefe], q = `chefes.${s.chefe}.olhar`; if (r?.estado === 'calmo') return t(`chefes.${s.chefe}.calmo`); return `${t(q)} ${s.estado === 'dormente' ? t('chefes.olhar.dorme') : t(`chefes.olhar.${this.inteireza(s) > 0.6 ? 'inteiro' : this.inteireza(s) > 0.25 ? 'ferido' : 'fim'}`)}`; }

  // ---- vencer ------------------------------------------------------------------------------------------------------------------------------
  #sentar(s, postura = 'sentado') { const sis = this.sim.serenados; if (s.agarra) sis.soltar(s, 'largou'); s.ch.prep = null; s.fogo = 0; if (s.estado !== 'dormente') adormecer(sis, s); s.postura = postura; pose(s, postura === 'sentado' ? 'sentado' : 'parado'); s.alvo = null; s.mem.vale = false; }
  /** Venceu sem bater: o chefe para de vez onde está. */
  acalmar(r, s, postura = 'sentado') { if (r.estado !== 'vivo') return; const id = s.chefe; r.estado = 'calmo'; r.postura = postura; this.#sentar(s, postura); this.#guardar(r, s); r.corpo.e = 'dormente'; r.corpo.o = postura; this.#paz(id, r); }
  #paz(id, r) { this.palco.frase(`chefes.${id}.paz`, 'mundo', null, { sempre: true }); this.palco.cronica(`chefes.${id}.cronica_paz`, 0.8); this.sim.mente.aliviar({ panico: 0.4, estresse: 0.3 }); this.#venceu(id, r, 'paz'); }
  #caiu(s, por) { const id = s.chefe, r = this.reg[id]; if (!r || r.estado === 'vencido') return; const calmo = r.estado === 'calmo'; r.estado = 'vencido'; r.corpo = null; if (!r.premiado) { r.premiado = true; s.itens = [...(s.itens || []), ...this.#premio(id)]; } if (calmo) return; this.palco.frase(`chefes.${id}.morte`, 'corpo', null, { sempre: true }); this.palco.cronica(`chefes.${id}.cronica_morte`, 0.9); this.#venceu(id, r, 'luta', por); }
  #venceu(id, r, jeito) { const { sim } = this; if (r.venceu) return; r.venceu = true; /* quem já cedeu a chave não conta outra vez se cair depois */ r.x = r.x ?? 0; sim.eventos.emitir('chefe:venceu', { id, x: r.x, z: r.z, jeito }); sim.mapa.fechar?.({ id: `chefe:${id}`, x: r.x, z: r.z, texto: t(`chefes.${id}.nota_fim`) }); const T = this.D.chefes[id].premio?.traco; if (T) sim.habilidades.ganharTraco(T, t(`chefes.${id}.cronica_${jeito === 'paz' ? 'paz' : 'morte'}`)); for (const [lugar, chave] of this.D.chefes[id].premio?.mapa || []) { const l = lugarDe(sim, lugar); if (l) sim.mapa.anotar({ texto: t(chave), x: l.x, z: l.z, k: 0, raio: 60, tipo: 'pista', marca: `chefe:${id}:${lugar}` }); } }
  /** A coisa única dele, mais o que ele guardava. */
  #premio(id) { const P = this.D.chefes[id].premio || {}, l = this.palco.itens(P.itens || []); if (P.unico) { const U = this.B.unicos[P.unico] || this.D.unicos[P.unico], d = this.D.unicos[P.unico]; const i = this.sim.itens.criar(d.item, { apelido: t(`chefes.unico.${P.unico}.nome`), unico: P.unico, ...(d.extra || {}) }); if (U && i) l.unshift(i); } return l; }
  #tiravel(s) { const r = this.reg[s.chefe]; if (!r || r.premiado) return false; return r.estado === 'calmo' || (!!this.D.chefes[s.chefe].distrai && (s.estado === 'dormente' || !!s.ch?.conta)); }
  #tirou(s) {
    const { sim } = this, r = this.reg[s.chefe]; if (!r || r.premiado || !s.vivo) return; if (Math.hypot(s.x - sim.jogador.x, s.z - sim.jogador.z) > 2.4) return; r.premiado = true; const l = this.#premio(s.chefe); for (const i of l) sim.itens.dar(i); this.palco.frase(`chefes.${s.chefe}.tirou`, 'corpo', null, { sempre: true }); if (r.estado !== 'vivo') return;
    if (s.estado === 'dormente' && this.s.chance(this.B.acorda_ao_tirar)) { agitar(sim.serenados, s, 1); sim.serenados.empurrar(s, 0, 0.1, 0.1); } this.palco.cronica(`chefes.${s.chefe}.cronica_furto`, 0.6); this.#venceu(s.chefe, r, 'paz');
  }
  #motivoPaz(s) { const id = s?.chefe, P = id && this.D.chefes[id].paz; if (!P || this.reg[id]?.estado !== 'vivo') return t('chefes.motivo.agora_nao'); const { sim } = this, j = sim.jogador; if (!this.sabe[id]) return t('chefes.motivo.nao_sei'); if (Math.hypot(s.x - j.x, s.z - j.z) > (P.de_m || 12)) return t('motivo.longe'); if (P.item && !sim.itens.todosDoJogador().some((i) => i.tipo === P.item)) return t(`chefes.${id}.falta`); return sim.acoes.atual ? t('motivo.ocupado') : j.agarrado ? t('chefes.motivo.agora_nao') : null; }
  #fazerPaz(s) { const id = s.chefe, P = this.D.chefes[id].paz, j = this.sim.jogador; if (id === 'comandante') for (const q of this.fardados(s, 40)) { if (q.agarra) this.sim.serenados.soltar(q, 'largou'); q.tonto = Math.max(q.tonto || 0, P.segundos * 0.6); } this.sim.acoes.comecar({ nome: t(`chefes.${id}.paz_fazendo`), segundos: P.segundos, pose: P.pose || 'falar', alvo: s, som: { tipo: P.som, cada: P.som_cada || 1, alcance: P.som_m || 30 }, aoFim: () => { const r = this.reg[id]; if (!s.vivo || r?.estado !== 'vivo' || j.agarrado) return; for (const q of id === 'comandante' ? this.fardados(s, 60) : id === 'regente' ? this.coro(s, 60) : []) { if (q.agarra) this.sim.serenados.soltar(q, 'largou'); q.agito = 0; q.umid = Math.min(q.umid, 0.22); q.guarda = 0; adormecer(this.sim.serenados, q, true); } this.acalmar(r, s, P.postura || 'de_pe'); } }); }
  /** Barulho forte perto do Regente apaga o canto; o sinal de perigo do mundo também conta. */
  #ouviu(som) {
    if (som?.tipo === 'arrombar' || som?.tipo === 'golpe') { const l = this.lugares.banco, o = l && this.sim.mundo.objetos.get(l.porta); if (o?.trancada && !l.tocou && Math.hypot(o.x + 0.5 - som.x, o.z + 0.5 - som.z) < 2.2) { l.tocou = 1; this.alarme = { ate: this.sim.segundos + this.B.cofre.alarme_s, t: 0, x: o.x + 0.5, z: o.z + 0.5 }; this.palco.frase('chefes.gerente.alarme', 'medo', null, { sempre: true }); } }
    if (!som || !(som.alcance >= this.B.regente.surdo_m) || som.tipo === 'coro' || som.tipo === 'apito' && som.fonte?.chefe) return; const s = this.ser('regente'); if (!s?.vivo || this.reg.regente?.estado !== 'vivo' || s.estado === 'dormente' || som.fonte === s) return; const d = Math.hypot(s.x - som.x, s.z - som.z); if (d > som.alcance * 0.5 || this.sim.segundos < (s.ch?.surdo || 0)) return; s.ch.surdo = this.sim.segundos + 9; s.ch.prep = null; s.tonto = Math.max(s.tonto, this.B.regente.surdo_s); this.dizer('regente.surdo', 'corpo'); for (const q of this.coro(s, 40)) { q.tonto = Math.max(q.tonto || 0, 3); q.mem.vale = false; } }
  /** O carcereiro não morde: arrasta para a cela livre mais perto e fecha. */
  prender(r, s) {
    const { sim } = this, j = sim.jogador; const livres = (r.celas || []).filter((c) => { const o = sim.mundo.objetos.get(c.porta); return o && !o.quebrada; }); if (!livres.length) return; livres.sort((a, b) => Math.hypot(a.x0 - s.x, a.z0 - s.z) - Math.hypot(b.x0 - s.x, b.z0 - s.z)); const c = livres[0], o = sim.mundo.objetos.get(c.porta); if (s.agarra) sim.serenados.soltar(s, 'largou'); sim.combate.derrubar(j, 2.5, 0, 0, s); sim.saude.ferir(j, { parte: 'braco', tipo: 'contusao', gravidade: 0.16, sujo: 0.1, origem: s }); j.por(c.x0 + c.w / 2, c.z0 + c.d / 2, 0); sim.mundo.mudar(o, { aberta: false, trancada: true }); this.som('batida_porta', s, 40); s.alvo = null; s.mem.vale = false; r.contas = 0; this.palco.frase('chefes.carcereiro.prendeu', 'medo', null, { sempre: true }); sim.eventos.emitir('chefe:prendeu', { x: j.x, z: j.z });
  }

  // ---- o que cada coisa única faz ----------------------------------------------------------------------------------------------------------
  #motivoUso(i) { const U = this.B.unicos[i?.unico], { sim } = this; if (!U) return t('chefes.motivo.agora_nao'); if (sim.tempo.minutos < (this.usos[i.unico] || 0)) return t('chefes.motivo.ainda_nao', { minutos: Math.ceil(this.usos[i.unico] - sim.tempo.minutos) }); return sim.acoes.atual ? t('motivo.ocupado') : null; }
  #usar(i) {
    const { sim } = this, U = this.B.unicos[i.unico], j = sim.jogador, S = sim.serenados; sim.acoes.comecar({ nome: t(`chefes.unico.${i.unico}.usando`), segundos: U.segundos, pose: U.pose || 'falar', som: U.som ? { tipo: U.som, cada: U.som_cada || 1, alcance: U.som_m } : undefined, aoFim: () => {
      this.usos[i.unico] = Math.floor(sim.tempo.minutos) + U.espera_min; let n = 0;
      if (i.unico === 'apito') { for (const q of S.perto(j.x, j.z, U.raio_m)) if (FARDA.has(q.traje) && q.estado !== 'dormente' && !q.chefe) { if (q.agarra) S.soltar(q, 'largou'); q.mira = null; q.guarda = sim.segundos + U.dura_s; q.tonto = Math.max(q.tonto || 0, U.dura_s); q.alvo = null; q.mem.vale = false; n++; } }
      else if (i.unico === 'canto') { S.disfarce = Math.max(S.disfarce, sim.tempo.minutos + U.dura_min); n = 1; for (const q of S.perto(j.x, j.z, 12)) if (q.agarra) S.soltar(q, 'largou'); }
      else if (i.unico === 'trem') { const p = this.lugares.patio_trem || { x: 3860, z: 3000 }; sim.som.emitir({ tipo: 'buzina', x: p.x, z: p.z, k: 0, alcance: U.alcance_m, fonte: { tipo: 'trem', id: 'trem' } }); if (Math.hypot(p.x - j.x, p.z - j.z) > U.alcance_m * 0.6) n = 1; for (const q of S.perto(j.x, j.z, 90)) if (q.estado !== 'dormente') { Object.assign(q.mem, { vale: true, x: p.x, z: p.z, k: 0, t: sim.segundos + 30, certeza: 0.8, origem: 'som', vx: 0, vz: 0 }); if (!q.agarra) { q.alvo = null; if (q.estado !== 'caido') q.estado = 'investigando'; } n++; } }
      this.palco.frase(`chefes.unico.${i.unico}.${n ? 'deu' : 'nada'}`, 'corpo', null, { sempre: true });
    } });
  }

  // ---- relógio -------------------------------------------------------------------------------------------------------------------------------
  passo(dt) {
    if ((this.t -= dt) > 0) return; this.t = 0.25; const { sim } = this, j = sim.jogador, P = sim.dados['balance/ameaca'].populacao; let foco = null, df = this.B.tela_m;
    for (const [id, r] of Object.entries(this.reg)) { if (r.estado === 'vencido') continue; let s = this.ser(id); const d = Math.hypot((s?.x ?? r.x) - j.x, (s?.z ?? r.z) - j.z); if (s && !s.vivo) continue; if (s && d > P.desmonta_m - 4) { this.#guardar(r, s); sim.serenados.tirar(s); continue; } if (!s && r.corpo && d < P.monta_m - 6) s = this.#voltar(id, r); if (!s) continue; if (s.chefe !== id) this.#vestir(s, id); if (r.estado === 'vivo' && s.estado !== 'dormente' && d < df && ((d < 14 && s.alvo) || this.palco.aVista(s.x, s.z, s.k))) { df = d; foco = s; } if (!r.visto && d < 26 && this.palco.aVista(s.x, s.z, s.k)) { r.visto = true; this.palco.frase(`chefes.${id}.ve`, 'medo', null, { sempre: true }); sim.mapa.anotar({ texto: t(`chefes.${id}.nota`), x: r.x, z: r.z, k: r.k, raio: 25, tipo: 'pista', marca: `chefe:${id}` }); } }
    const q = foco ? Math.ceil(this.inteireza(foco) * 20) / 20 : null, ch = foco ? `${foco.chefe}:${q}` : null; if (ch !== this.naTela) { this.naTela = ch; sim.eventos.emitir('chefe:tela', foco ? { nome: foco.nome, estado: q } : null); }
    const A = this.alarme; if (A) { if (sim.segundos > A.ate) this.alarme = null; else if ((A.t -= 0.25) <= 0) { A.t = 1; sim.som.emitir({ tipo: 'alarme', x: A.x, z: A.z, k: 0, fonte: { tipo: 'alarme', id: 'alarme_banco' } }); } }
    if ((this.tLugar -= 0.25) <= 0) { this.tLugar = 1.5; this.#lugares(); }
  }
  /** Monta um lugar por vez, enquanto a pessoa ainda está longe demais para ver. Se ela chegou antes, espera virar as costas.
      Lugar de prédio usa o prédio que já está carregado; lugar de terreno tem pontos possíveis, e quando não cabe num, vai para o seguinte. */
  #lugares() {
    const { sim } = this, j = sim.jogador; for (const [id, L] of Object.entries(this.D.lugares)) {
      if (this.lugares[id] || (this.tentou[id] || 0) > sim.segundos || (L.dia && sim.tempo.dia < L.dia) || (L.opcao && !(Number(sim.opcoes[L.opcao] ?? 1) > 0))) continue; let q;
      if (L.ancora.predio) { q = this.pontos[id]; if (!q || !sim.mundo.pronto(q.x, q.z)) { const p = predioDaAncora(this.palco, L.ancora, id, 24, 190); if (!p) continue; q = { x: (p.x0 + p.x1) / 2, z: (p.z0 + p.z1) / 2 }; } } else { q = this.ponto(id); if (!q) continue; }
      const d = Math.hypot(q.x - j.x, q.z - j.z); if (d > (L.monta_m || 200) || d < 20 || !sim.mundo.pronto(q.x, q.z)) continue; this.tentou[id] = Infinity; /* se quebrar no meio, não monta por cima */ const f = montarLugar(this, id, { ...L, x: q.x, z: q.z }); this.tentou[id] = sim.segundos + this.B.tenta_s;
      if (f) { this.lugares[id] = { x: Math.round(f.x), z: Math.round(f.z), ...(f.guarda || {}) }; sim.eventos.emitir('lugar:montado', { id, x: f.x, z: f.z }); return; }
      if (!L.ancora.predio && d < 110) { const o = (this.onde[id] ??= { i: 0, n: 0 }); if (++o.n >= this.B.desiste) { o.n = 0; o.i++; } }
    }
  }
  /** Onde um lugar de terreno deve ficar neste mundo. */
  ponto(id) { const L = this.D.lugares[id]; if (!L || L.ancora.predio) return null; const l = (this.pontos[id] ??= pontosDe(this.sim, L.ancora, id)); return l.length ? l[(this.onde[id]?.i || 0) % l.length] : null; }
  minuto(m) { if (m % 2) return; for (const [id, r] of Object.entries(this.reg)) { const s = this.ser(id); if (s?.vivo && r.estado !== 'vencido') this.#guardar(r, s); if (r.estado === 'calmo' && r.corpo) { r.corpo.e = 'dormente'; r.corpo.o = r.postura; } } }

  salvar() { for (const [id, r] of Object.entries(this.reg)) { const s = this.ser(id); if (s?.vivo && r.estado !== 'vencido') this.#guardar(r, s); } return { reg: this.reg, lugares: this.lugares, onde: this.onde, sabe: this.sabe, usos: this.usos }; }
  carregar(d) {
    this.zerar(); if (!d || typeof d !== 'object') return; const mapa = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {}); for (const [id, r] of Object.entries(mapa(d.reg))) if (this.D.chefes[id] && r && num(r.x) && num(r.z) && ['vivo', 'calmo', 'vencido'].includes(r.estado)) this.reg[id] = { ...r, k: num(r.k) ? r.k : 0, celas: Array.isArray(r.celas) ? r.celas.filter((c) => num(c?.x0) && num(c?.z0) && num(c?.fx) && num(c?.fz)) : undefined, leitos: Array.isArray(r.leitos) ? r.leitos.filter((c) => num(c?.[0]) && num(c?.[1])) : undefined, reforco: undefined };
    for (const [id, l] of Object.entries(mapa(d.lugares))) if (this.D.lugares[id] && num(l?.x)) this.lugares[id] = l; for (const [id, o] of Object.entries(mapa(d.onde))) if (this.D.lugares[id] && num(o?.i)) this.onde[id] = { i: Math.max(0, Math.floor(o.i)), n: 0 }; for (const c of ['sabe', 'usos']) for (const [k, v] of Object.entries(mapa(d[c]))) if (num(v)) this[c][k] = v;
  }
}
