// O que alivia a cabeça: música, conversa, reza, dominó, futebol, cozinhar, bicho, lembrança, luto e enterro.
// Nada zera nada: repetir a mesma coisa cansa, jogo de mesa sozinho rende pouco, e a dor de perder alguém tem o próprio tempo.
// Eventos daqui: 'corpo:enterrado' { id, nome, x, z, k, obj }, 'lazer' { tipo, junto: [seres] }.
import { limitar } from '../core/contas.js';
import { t } from '../core/texto.js';
import { PISOS } from '../world/tabelas.js';
import { frase, temFrase } from './saude_texto.js';

const CAVAVEL = new Set(['terra_vermelha', 'terra', 'terra_arada', 'grama_seca', 'grama', 'mato_alto', 'areia', 'areia_molhada', 'lama', 'lama_mangue']);
const COZINHOU = /^(Cozinhar|Preparar|FazerComida)/;
const AFAGO = /^(Afagar|Brincar|CarinhoBicho|Acariciar)/;

export class Alivio {
  constructor(mente) { this.mente = mente; this.sim = mente.sim; }
  get B() { return this.mente.B; }
  ligar() {
    const { eventos, comandos, interacoes } = this.sim;
    eventos.em('comando:feito', ({ nome, args }) => {
      if (nome === 'Conversar') this.conversou(args.ser);
      else if (COZINHOU.test(nome)) this.sentir('cozinhar', 'cozinhar');
      else if (AFAGO.test(nome)) this.sentir('bicho', 'bicho');
    });
    eventos.em('tratou', ({ ser }) => { if (ser && ser !== this.sim.jogador) this.sentir('cuidar', 'cuidar'); });
    const reg = (nome, d) => { if (!comandos.lista.has(nome)) comandos.registrar(nome, d); };
    reg('Lazer', { validar: (s, a) => this.motivoLazer(a), executar: (s, a) => this.lazer(a) });
    reg('Rezar', { validar: (s, a) => this.motivoRezar(a), executar: (s, a) => this.rezar(a) });
    reg('Velar', { validar: (s, a) => this.motivoVelar(a), executar: (s, a) => this.velar(a) });
    reg('Enterrar', { validar: (s, a) => this.motivoEnterrar(a), executar: (s, a) => this.enterrar(a) });
    reg('Lembrar', { validar: (s, a) => this.motivoLembrar(a), executar: (s, a) => this.lembrar(a) });
    reg('Respirar', { validar: () => this.motivoRespirar(), executar: () => this.respirar() });
    interacoes.registrar((s, a) => this.opcoes(a));
  }

  // ---- regras comuns ----------------------------------------------------------------------------------------------
  marcas(o) { return this.sim.dados.moveis[o?.tipo]?.marcas || []; }
  tem(item, e) { return !!this.sim.dados.itens[item?.tipo]?.etiquetas?.includes(e); }
  impedido(perigo = 0.12) {
    const j = this.sim.jogador;
    if (!j.vivo) return t('saude.motivo.morto');
    if (j.dormindo) return t('saude.motivo.dormindo');
    if (j.agarrado || this.mente.perigo > perigo) return t('saude.motivo.luta');
    return null;
  }
  longe(o) { if (!o) return null; const j = this.sim.jogador, c = this.sim.mundo.centro(o); return o.k !== j.k || Math.hypot(c.x - j.x, c.z - j.z) > 2.8 ? t('motivo.longe') : null; }
  comigo(item) { return !item || this.sim.itens.todosDoJogador().some((i) => i.id === item.id) ? null : t('saude.motivo.sem_item'); }
  escuro() { const j = this.sim.jogador; return this.sim.energia.claridade(j.x, j.z, j.k) < this.B.panico.escuro_abaixo; }
  /** Repetir enjoa: 1 na primeira vez, menos a cada nova, e volta com os dias. */
  graca(tipo) { const m = this.mente.de(this.sim.jogador), n = m.uso[tipo] || 0; m.uso[tipo] = n + 1; return 1 / (1 + n * this.B.repete); }
  sentir(id, uso = id, mult = 1) {
    const base = this.B.alivio[id], q = this.graca(uso) * mult, d = {};
    for (const k in base) d[k] = base[k] * (base[k] > 0 ? q : 1);
    this.mente.aliviar(d); return q;
  }
  juntos() { const j = this.sim.jogador, r2 = this.B.raio_junto ** 2; return this.sim.npcs.lista.filter((n) => n.vivo && !n.dormindo && !n.desmaiado && !n.hostil && n.k === j.k && (n.x - j.x) ** 2 + (n.z - j.z) ** 2 < r2); }
  fazer(a) { const s = this.B.segundos; this.sim.acoes.comecar({ parado: true, ...a, segundos: a.segundos ?? s[a.id] }); }
  dizer(id, base, semente, valores, tom = 'corpo') { this.sim.saude.dizer(`alivio.${id}`, frase(base, semente, valores), tom, 1); }

  // ---- conversa ----------------------------------------------------------------------------------------------------
  /** Papo com a mesma pessoa vale de novo depois de algumas horas. Quem matou gente conversa pela metade. */
  conversou(ser) {
    if (!ser) return; const m = this.mente.de(this.sim.jogador), agora = Math.floor(this.sim.tempo.minutos), u = m.conv[ser.id];
    m.contato = agora; if (u !== undefined && agora - u < 180) return; m.conv[ser.id] = agora;
    const ids = Object.keys(m.conv); if (ids.length > 40) delete m.conv[ids.sort((a, b) => m.conv[a] - m.conv[b])[0]];
    const peso = this.mente.marca('matei') > 0.3 ? this.B.marcas.matei.conversa : 1, d = {}, base = this.B.alivio.conversa;
    for (const k in base) d[k] = base[k] * peso; this.mente.aliviar(d); for (const x of m.marcas) this.aliviarMarca(x.id, this.B.marca_conversa);
    if (ser.mente?.lutos) this.mente.aliviar({ estresse: 0.03, tristeza: 0.02 }, ser);
  }

  // ---- lazer ---------------------------------------------------------------------------------------------------------
  tipoLazer({ item, obj }) { const id = item?.tipo || obj?.tipo; if (!id) return null; if (this.B.lazer[id]) return id; return item && this.tem(item, 'lazer') ? 'outro' : null; }
  motivoLazer(a) {
    const id = this.tipoLazer(a); if (!id) return t('saude.motivo.nao_serve'); const L = this.B.lazer[id], j = this.sim.jogador;
    return this.impedido() || this.longe(a.obj) || this.comigo(a.item) || (L.luz && this.escuro() ? t('saude.motivo.escuro_ler') : null) || (L.fora && this.sim.mundo.comodo(j.x, j.z, j.k) ? t('saude.motivo.la_fora') : null) || (L.folego && (j.corpo?.folego ?? 1) < 0.35 ? t('saude.motivo.sem_folego') : null);
  }
  lazer(a) {
    const id = this.tipoLazer(a), L = this.B.lazer[id], c = a.obj ? this.sim.mundo.centro(a.obj) : null;
    this.fazer({ nome: t(`saude.lazer.${id}`), segundos: L.segundos, pose: L.pose, alvo: c, som: L.som ? { tipo: L.som, cada: L.som === 'violao' ? 3 : 4 } : undefined, aoFim: () => {
      const junto = this.juntos(), social = L.social ? (junto.length ? this.B.junto_social : this.B.sozinho_social) : 1, q = this.graca(id) * social, d = {};
      for (const k of ['tedio', 'estresse', 'tristeza', 'solidao']) if (L[k]) d[k] = L[k] < 0 ? L[k] : L[k] * q * (k === 'solidao' && L.social && !junto.length ? 0.15 : 1);
      this.mente.aliviar(d); if (L.folego) this.sim.corpo.gastar(L.folego, L.kcal || 0);
      for (const n of junto) if (n.mente?.lutos) this.mente.aliviar({ estresse: 0.05 * social, tristeza: 0.03 }, n);
      this.sim.eventos.emitir('lazer', { tipo: id, junto });
      const nome = junto[0]?.apelido || junto[0]?.nome, base = `saude.lazer.${id}.${q < 0.45 ? 'enjoou' : L.social ? (junto.length ? 'junto' : 'so') : 'bom'}`;
      this.dizer(id, temFrase(base) ? base : `saude.lazer.${q < 0.45 ? 'enjoou' : 'bom'}`, Math.floor(this.sim.tempo.minutos / 30), { nome: nome || '' });
    } });
  }

  // ---- reza --------------------------------------------------------------------------------------------------------------
  motivoRezar(a) { if (a.silencio && this.mente.valor('estresse') < this.B.silencio_acima && this.mente.valor('panico') < 0.15) return t('saude.motivo.estou_calmo'); if (a.item && !this.tem(a.item, 'rezar')) return t('saude.motivo.nao_serve'); if (a.obj && !this.marcas(a.obj).includes('rezar')) return t('saude.motivo.nao_serve'); return this.impedido(0.3) || this.longe(a.obj) || this.comigo(a.item); }
  /** Vale inteiro uma vez por turno; rezar de novo logo em seguida acalma só o susto. */
  rezar(a) {
    const m = this.mente.de(this.sim.jogador), c = a.obj ? this.sim.mundo.centro(a.obj) : null;
    this.fazer({ id: 'rezar', nome: t(a.silencio ? 'saude.fazendo.silencio' : 'saude.fazendo.rezar'), pose: a.silencio ? 'sentado' : 'rezar', alvo: c, aoFim: () => {
      const agora = this.sim.tempo.minutos, h = m.reza === null ? 99 : (agora - m.reza) / 60, q = limitar(h / this.B.rezar_cheio_h, 0.15, 1) * (a.obj ? 1.15 : 1), base = this.B.alivio.rezar;
      m.reza = Math.floor(agora); this.mente.aliviar({ estresse: base.estresse * q, tristeza: base.tristeza * q, culpa: base.culpa * q, panico: base.panico });
      const luto = m.lutos.find((l) => !l.velado); this.dizer('rezar', a.silencio ? 'saude.silencio' : luto ? 'saude.reza.morto' : 'saude.reza', Math.floor(agora / 60), { nome: luto?.nome || t('saude.alguem') });
    } });
  }

  // ---- luto e enterro --------------------------------------------------------------------------------------------------------
  /** Quem está neste corpo ou nesta cova. */
  pessoaDe(o) { const id = o.pessoa ?? o.eraId ?? o.ser ?? null; const l = this.mente.de(this.sim.jogador).lutos.find((x) => (id !== null && x.id === id) || (o.nome && x.nome === o.nome)); return { id, nome: o.nome || l?.nome || '', luto: l || null }; }
  motivoVelar({ obj }) {
    if (!obj) return t('saude.motivo.nao_serve'); const m = this.marcas(obj); if (!m.includes('tumulo') && !m.includes('cadaver')) return t('saude.motivo.nao_serve');
    const p = this.pessoaDe(obj), agora = this.sim.tempo.minutos; if (p.luto?.velouEm !== undefined && agora - p.luto.velouEm < 720) return t('saude.motivo.ja_velei');
    return this.impedido() || this.longe(obj);
  }
  velar({ obj }) {
    this.fazer({ id: 'velar', nome: t('saude.fazendo.velar'), pose: 'rezar', alvo: this.sim.mundo.centro(obj), aoFim: () => {
      const p = this.pessoaDe(obj), conhecido = !!p.luto; this.sentir('velar', 'velar', conhecido ? 1 : 0.35);
      if (p.luto) { p.luto.velado = Math.min(3, p.luto.velado + 1); p.luto.velouEm = Math.floor(this.sim.tempo.minutos); this.aliviarMarca('perda'); }
      this.dizer('velar', conhecido ? 'saude.velei.conhecido' : p.nome ? 'saude.velei.nome' : 'saude.velei.ninguem', this.sim.tempo.dia + obj.x, { nome: p.nome }, 'medo');
    } });
  }
  /** Falar, velar e enterrar tiram peso da marca, e a que foi cuidada não fica para sempre. */
  aliviarMarca(id, q = this.B.marca_alivia * 2) { const x = this.mente.de(this.sim.jogador).marcas.find((y) => y.id === id); if (x) { x.forca = Math.max(0, x.forca - q); x.leve = 1; } }
  /** Pá abre a cova num tempo; enxada quase igual; à mão, no triplo e só em terra mole. */
  ferramenta() { const l = this.sim.itens.todosDoJogador(); return l.find((i) => this.tem(i, 'pa')) || l.find((i) => this.tem(i, 'enxada')) || null; }
  motivoEnterrar({ obj }) {
    if (!obj || !this.marcas(obj).includes('cadaver')) return t('saude.motivo.nao_serve'); const imp = this.impedido() || this.longe(obj); if (imp) return imp;
    if (!CAVAVEL.has(PISOS[this.sim.mundo.piso(obj.x, obj.z, obj.k)]) || this.sim.mundo.comodo(obj.x, obj.z, obj.k)) return t('saude.motivo.chao_duro');
    if ((this.sim.jogador.corpo?.folego ?? 1) < 0.3) return t('saude.motivo.sem_folego'); return null;
  }
  enterrar({ obj }) {
    const f = this.ferramenta(), B = this.B; const lento = f ? (this.tem(f, 'pa') ? 1 : 1.25) : 3;
    this.fazer({ id: 'enterrar', nome: t('saude.fazendo.enterrar'), segundos: B.segundos.enterrar * lento, pose: 'cavar', alvo: this.sim.mundo.centro(obj), som: { tipo: 'cavar', cada: 2.4 }, aoFim: () => {
      const { mundo, eventos, corpo, cronica } = this.sim; if (!mundo.objetos.has(obj.id)) return;
      const p = this.pessoaDe(obj), sereno = !!obj.serenado || obj.tipo === 'corpo_animal'; mundo.tirar(obj);
      const cova = mundo.por({ tipo: 'cova', x: obj.x, z: obj.z, k: obj.k, r: obj.r || 0, nome: p.nome, pessoa: p.id, enterradoEm: Math.floor(this.sim.tempo.minutos) });
      corpo.gastar(B.enterro_folego * (f ? 1 : 1.5), B.enterro_kcal * (f ? 1 : 1.4)); if (f) this.sim.itens.gastar(f, 1);
      eventos.emitir('corpo:enterrado', { id: p.id, nome: p.nome, x: obj.x, z: obj.z, k: obj.k, obj: cova });
      this.sentir(sereno && !p.luto ? 'enterrar_sereno' : 'enterrar', 'enterrar', p.luto ? 1.3 : 1);
      if (p.luto) { p.luto.enterrado = true; this.aliviarMarca('perda'); this.aliviarMarca('matei'); cronica.registrar(t('saude.cronica.enterrei', { nome: p.nome || t('saude.alguem') }), 0.5, { tipo: 'luto' }); }
      this.dizer('enterrar', p.luto ? 'saude.enterrei.conhecido' : obj.tipo === 'corpo_animal' ? 'saude.enterrei.bicho' : sereno ? 'saude.enterrei.sereno' : 'saude.enterrei.outro', obj.x + obj.z, { nome: p.nome || t('saude.alguem') }, 'medo');
    } });
  }

  // ---- lembrança e fôlego ------------------------------------------------------------------------------------------------------
  motivoLembrar({ item }) { if (!item || !this.tem(item, 'memoria')) return t('saude.motivo.nao_serve'); return this.impedido() || this.comigo(item) || (this.escuro() ? t('saude.motivo.escuro_ler') : null); }
  /** A lembrança conforta a solidão e dói um pouco. A que a pessoa trouxe de casa pesa mais. */
  lembrar({ item }) {
    this.fazer({ id: 'lembrar', nome: t('saude.fazendo.lembrar'), pose: 'ler', aoFim: () => {
      const j = this.sim.jogador, minha = item.meu || item.tipo === j.pessoa?.memoria || item.tipo === j.memoria; this.sentir('lembrar', `lembrar.${item.tipo}`, minha ? 1.4 : 0.8);
      const base = `saude.lembrei.${item.tipo}`; this.dizer('lembrar', minha ? 'saude.lembrei.meu' : temFrase(base) ? base : 'saude.lembrei.outro', item.id, {}, 'medo');
    } });
  }
  motivoRespirar() { const j = this.sim.jogador; if (!j.vivo || j.dormindo) return t('saude.motivo.dormindo'); if (j.agarrado) return t('saude.motivo.luta'); return this.mente.valor('panico') < 0.15 ? t('saude.motivo.estou_calmo') : null; }
  /** Encostar e respirar: corta o pânico, mas com o perigo ainda ali ele volta. */
  respirar() {
    this.fazer({ id: 'respirar', nome: t('saude.fazendo.respirar'), pose: 'parado', aoFim: () => {
      const q = this.mente.pressao > 0.3 ? 0.4 : 1, b = this.B.alivio.respirar; this.mente.aliviar({ panico: b.panico * q, estresse: b.estresse * q });
      if (this.mente.ataque > 0 && q === 1) this.mente.ataque = Math.min(this.mente.ataque, 1); this.dizer('respirar', q < 1 ? 'saude.respirei.perigo' : 'saude.respirei', this.sim.tempo.dia);
    } });
  }

  // ---- o que dá para fazer com cada coisa -----------------------------------------------------------------------------------------
  opcoes(a) {
    if (a.tipo === 'objeto') {
      const o = a.obj, m = this.marcas(o), l = [];
      if (this.B.lazer[o.tipo]) l.push({ texto: t(`saude.acao.lazer.${o.tipo}`), comando: 'Lazer', args: { obj: o }, prioridade: 4 });
      if (m.includes('rezar')) l.push({ texto: t('saude.acao.rezar'), comando: 'Rezar', args: { obj: o }, prioridade: 4 });
      if (m.includes('cadaver')) { l.push({ texto: t('saude.acao.enterrar'), comando: 'Enterrar', args: { obj: o }, prioridade: 1 }); if (o.tipo !== 'corpo_animal' && this.pessoaDe(o).luto) l.push({ texto: t('saude.acao.velar'), comando: 'Velar', args: { obj: o }, prioridade: 2 }); }
      if (m.includes('tumulo')) l.push({ texto: t('saude.acao.velar'), comando: 'Velar', args: { obj: o }, prioridade: 2 });
      return l;
    }
    if (a.tipo === 'item') {
      const i = a.item, l = [], id = this.tipoLazer({ item: i });
      if (id) l.push({ texto: t(`saude.acao.lazer.${id}`), comando: 'Lazer', args: { item: i }, prioridade: 5 });
      if (this.tem(i, 'rezar')) l.push({ texto: t('saude.acao.rezar'), comando: 'Rezar', args: { item: i }, prioridade: 5 });
      if (this.tem(i, 'memoria')) l.push({ texto: t('saude.acao.lembrar'), comando: 'Lembrar', args: { item: i }, prioridade: 4 });
      return l;
    }
    if (a.tipo !== 'celula') return null;
    if (this.mente.valor('panico') > 0.35) return [{ texto: t('saude.acao.respirar'), comando: 'Respirar', args: {}, prioridade: 6 }];
    const j = this.sim.jogador; if (this.mente.valor('estresse') >= this.B.silencio_acima && Math.hypot(a.x + 0.5 - j.x, a.z + 0.5 - j.z) < 1.2) return [{ texto: t('saude.acao.silencio'), comando: 'Rezar', args: { silencio: true }, prioridade: 0 }];
    return null;
  }
}
