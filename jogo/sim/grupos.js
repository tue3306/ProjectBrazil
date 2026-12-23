// Os grupos: gente de verdade, estoque, território, leis, comércio e conflito. Correm sem o jogador, um passo por dia.
// Arquivos da casa: grupos_dia.js (economia e política), grupos_lei.js (regras da porta), grupos_civico.js (assembleia, mutirão, carimbo), grupos_caravana.js (estrada).
// Comandos daqui: EntregarArmas { grupo }, PegarArmas { grupo }, Votar { voto: 'sim'|'nao' }, PedirMutirao { x, z, k }, PedirCarimbo, AjudarMutirao { grupo }.
// Eventos daqui: 'reputacao' { id, de, para, motivo }, 'grupo' { id, tipo, ... }, 'assembleia' { grupo, fase, pauta }.
import { TAM } from '../world/tabelas.js';
import { Sistema } from './sistema.js';
import { limitar } from '../core/contas.js';
import { t, temTexto } from '../core/texto.js';
import { Dia } from './grupos_dia.js';
import { Leis } from './grupos_lei.js';
import { Civico } from './grupos_civico.js';
import { Caravanas } from './grupos_caravana.js';

import { Tomada } from './grupos_tomar.js';
import { Festas } from './grupos_festa.js';
const MAX_DIARIO = 46;
export class Grupos extends Sistema {
  /** Map id → estado do grupo { id, x, z, k, rep -1..1, estoque: { bem: quantidade }, moral 0..1, diario: [{ dia, tipo, ... }] } */
  constructor(sim) { super(sim); this.lista = new Map(); /** id do grupo em que o jogador mora, ou null */ this.meu = null; /** Lugares disputados: { id: { dono, desde } } */ this.pontos = {}; this.contador = 0; this.conta = new Dia(this); this.leis = new Leis(this); this.civico = new Civico(this); this.caravanas = new Caravanas(this); this.tomada = new Tomada(this); this.festas = new Festas(this); }
  get B() { return this.sim.dados['balance/sociedade'].grupos; }
  get R() { return this.sim.dados['balance/sociedade'].reputacao; }
  get D() { return this.sim.dados.grupos; }
  get r() { return this.sorteio; }
  ligar() {
    this.sorteio = this.sim.sementes.para('grupos'); this.leis.ligar(); this.civico.ligar(); this.caravanas.ligar(); this.tomada.ligar(); this.sim.eventos.em('setor:entrou', ({ setor }) => this.#entrou(setor)); this.sim.eventos.em('corpo:enterrado', ({ id, por }) => { const m = id && this.sim.npcs.porId(id); if (m?.grupo && !por) this.mudarRep(m.grupo, 0.03, 'enterrou'); });
    this.sim.eventos.em('jogador:nasceu', () => { if (this.sim.carregando || !this.jaTeve) { this.jaTeve = true; if (!this.sim.carregando) this.#origem(); return; } this.meu = null; this.civico.esquecer(); for (const g of this.lista.values()) { g.rep = this.def(g.id).rep; g.conhecido = false; g.sabe = {}; g.repDita = g.rep; g.barrado = 0; g.convite = false; } this.#origem(); });
  }
  comecar() { this.montar(); }
  /** Quem vem da cidade começa mal com a Vereda; quem vem da roça, melhor. */
  #origem() { const O = this.B.origem?.[this.sim.jogador?.origem]; if (O) for (const id in O) { const g = this.lista.get(id); if (g) { g.rep = limitar(g.rep + O[id], -1, 1); g.repDita = g.rep; } } }
  /** Os grupos passam a existir. Pode ser chamado antes, por quem depende deles. */
  montar() {
    if (this.lista.size || (this.sim.opcoes.npcs ?? 1) <= 0) return; const r = this.sorteio, B = this.B, hostis = this.sim.opcoes.hostis ?? 1; for (const [id, d] of Object.entries(this.D.grupos)) {
      if ((d.bando || d.tropa) && hostis <= 0) continue; const e = {}; for (const b in this.D.bens) { const dias = d.estoque[b]; const n = d.gente; let q = dias !== undefined ? dias * n * (B.consumo[b] >= 0.5 ? B.consumo[b] : 1) : (B.base_estoque[b] || 0) * n; if (dias === undefined) q *= d.precisa.includes(b) ? 0.35 : d.sobra.includes(b) ? 1.7 : 1; e[b] = arr(q * r.entre(0.85, 1.15)); }
      this.lista.set(id, { id, x: d.x, z: d.z, k: 0, rep: d.rep, repDita: d.rep, estoque: e, moral: 0.62, diario: [], racao: 1, racaoAgua: 1, tregua: 0, armas: [], furto: [], bando: !!d.bando, tropa: !!d.tropa, fim: false, predio: null, montada: false, conhecido: false, sabe: {}, defesa: d.tropa ? 0.7 : 0.3, sujeira: 0.2, gasto: 0, chuva: 0, rel: {}, banca: null, despensa: [], fome: 0, ultimo: {}, barrado: 0, dono: null });
    }
    for (const g of this.lista.values()) { const d = this.def(g.id); for (const o of this.lista.values()) if (o !== g) g.rel[o.id] = d.rel[o.id] ?? this.def(o.id).rel[g.id] ?? (d.bando || this.def(o.id).bando ? -0.15 : 0); } for (const [id, p] of Object.entries(this.D.pontos || {})) this.pontos[id] = { dono: this.lista.has(p.dono) ? p.dono : null, desde: 1 };
  }

  // ---- quem, onde -------------------------------------------------------------------------------------------------------------
  porId(id) { return this.lista.get(id) || null; }
  def(id) { return this.D.grupos[id] || null; }
  nome(id) { return t(`sociedade.grupo_curto.${id}`); }
  nomeInteiro(id) { return t(this.def(id).nome); }
  gente(g) { return this.sim.npcs.doGrupo(g.id).filter((s) => s.vivo); }
  bocas(g) { let n = 0; for (const s of this.sim.npcs.gente.values()) if (s.vivo && s.grupo === g.id) n++; return n + (this.meu === g.id ? 1 : 0); }
  lider(id) { let m = null; for (const s of this.sim.npcs.gente.values()) if (s.vivo && s.grupo === id && (s.lider || !m || (!m.lider && (s.tracos.ambicao ?? 0.4) + (s.habilidades.lideranca || 0) * 0.05 > (m.tracos.ambicao ?? 0.4) + (m.habilidades.lideranca || 0) * 0.05))) { m = s; if (s.lider) break; } return m; }
  /** Grupo dono daquele ponto, ou null. */
  doLugar(x, z) { let m = null, d0 = Infinity; for (const g of this.lista.values()) { if (g.fim) continue; const d = Math.hypot(g.x - x, g.z - z); if (d < this.def(g.id).raio && d < d0) { d0 = d; m = g; } } return m; }
  conhecer(id) { const g = this.lista.get(id); if (!g || g.conhecido) return; g.conhecido = true; this.sim.eventos.emitir('grupo', { id, tipo: 'conheceu' }); }

  // ---- reputação --------------------------------------------------------------------------------------------------------------------
  /** -1..1 */
  rep(id) { return this.lista.get(id)?.rep ?? 0; }
  mudarRep(id, quanto, motivo) {
    const g = this.lista.get(id); if (!g || !Number.isFinite(quanto) || !quanto) return; const de = g.rep; g.rep = limitar(de + quanto * (quanto > 0 ? 1 - Math.max(0, de) * 0.6 : 1), -1, 1); if (g.rep === de) return; this.sim.eventos.emitir('reputacao', { id, de, para: g.rep, motivo }); if (Math.abs(g.rep - g.repDita) >= 0.1 && g.conhecido) { this.sim.npcs.contar(() => this.sim.eventos.emitir('aviso', { texto: t(`sociedade.aviso.rep_${g.rep > g.repDita ? 'sobe' : 'desce'}`, { grupo: this.nomeInteiro(id) }), tipo: g.rep > g.repDita ? 'bom' : 'ruim' })); g.repDita = g.rep; }
    if (de > this.R.inimigo && g.rep <= this.R.inimigo && this.meu === id) this.#expulsarJogador(id); // amigo de amigo ouve falar
    if (Math.abs(quanto) >= 0.1) for (const o of this.lista.values()) { const rel = o.rel[id] || 0; if (o.id !== id && !o.fim && Math.abs(rel) > 0.2) o.rep = limitar(o.rep + quanto * rel * 0.25, -1, 1); }
  }
  #expulsarJogador(id) { this.meu = null; this.sim.eventos.emitir('aviso', { texto: t('sociedade.aviso.barrado', { grupo: this.nomeInteiro(id) }), tipo: 'ruim' }); }
  doou(id, horas) { this.mudarRep(id, Math.min(this.R.doar_teto, horas * this.R.doar_por_hora), 'doou'); this.anotar(id, 'doacao', { horas: Math.round(horas) }); }
  relacaoDe(g) { const R = this.R; return this.meu === g.id ? 'membro' : g.rep <= R.inimigo ? 'inimigo' : g.rep <= R.barra ? 'ruim' : g.rep < -0.08 ? 'fria' : g.rep >= R.amiga ? 'amiga' : g.rep >= R.boa ? 'boa' : 'neutra'; }

  // ---- estoque ------------------------------------------------------------------------------------------------------------------------
  /** Quantas unidades de estoque há numa unidade deste item: comida e água em dias de uma pessoa, o resto em peças. */
  quanto(i) { const B = this.B, d = this.sim.dados.itens[i.tipo], b = this.sim.escambo.bemDe(i); if (!b) return 0; if (b === 'comida') return (d.kcal * Math.max(0, this.sim.itens.frescor(i))) / B.kcal_dia * (d.usos ? (i.usos ?? d.usos) / d.usos : 1); if (b === 'agua') return (i.liquido?.litros || 0) / B.litros_dia; if (b === 'combustivel') return i.liquido ? i.liquido.litros / B.litros_combustivel : d.liquido_l ? 0 : 1; return (B.unidade[i.tipo] ?? 1) * (d.usos ? (i.usos ?? d.usos) / d.usos : 1); }
  temBem(id, bem, q = 0.5) { const g = this.lista.get(id); return !!g && !g.fim && (g.estoque[bem] || 0) >= q; }
  tirarBem(id, bem, q) { const g = this.lista.get(id); if (!g) return 0; const s = Math.min(g.estoque[bem] || 0, q); g.estoque[bem] = arr((g.estoque[bem] || 0) - s); return s; }
  porBem(id, bem, q) { const g = this.lista.get(id); if (g && q > 0 && Number.isFinite(q)) g.estoque[bem] = arr((g.estoque[bem] || 0) + q); }
  /** Entra na despensa. O que não é bem de estoque fica com quem é dono da banca. */
  porItem(id, item) { const g = this.lista.get(id); if (!g || !item) return; const b = this.sim.escambo.bemDe(item); if (item.itens?.length) for (const i of item.itens.splice(0)) this.porItem(id, i); if (b) this.porBem(id, b, this.quanto(item) * item.qtd); else { g.banca ||= { dia: this.sim.tempo.dia, itens: [] }; if (g.banca.itens.length < 24) g.banca.itens.push(item); } }
  /** Um item de verdade tirado do estoque, ou null. */
  sacar(id, bem, r = this.sorteio) {
    const g = this.lista.get(id), B = this.D.bens[bem]; if (!g || !B) return null; const tem = g.estoque[bem] || 0; const ops = {}; for (const [tipo, p] of Object.entries(B.itens)) { const i = this.#cheio(tipo, true); if (i && this.quanto(i) > 0 && this.quanto(i) <= tem + 1e-6) ops[tipo] = p; } if (!Object.keys(ops).length) return null; const i = this.#cheio(r.porPeso(ops)); this.tirarBem(id, bem, this.quanto(i)); return i;
  }
  /** molde: item de mentira, só para medir (não gasta número de item). */
  #cheio(tipo, molde) { const d = this.sim.dados.itens[tipo]; const extra = d.liquido_l ? { liquido: this.sim.escambo.bens?.get(tipo) === 'combustivel' || d.etiquetas.includes('combustivel') ? { tipo: 'gasolina', litros: Math.min(d.liquido_l, 5) } : d.vem ? undefined : { tipo: 'agua', litros: d.liquido_l, tratada: true, turva: 0, quimica: 0 } } : {}; if (extra.liquido === undefined) delete extra.liquido; if (molde) { this.moldes ||= new Map(); let m = this.moldes.get(tipo); if (!m) { m = { id: `m_${tipo}`, tipo, qtd: 1, cond: 1, nasc: 1e9, umid: 0, ...(d.usos ? { usos: d.usos } : {}), ...extra }; if (d.vem && !m.liquido) m.liquido = { tipo: d.vem.tipo, litros: d.liquido_l * (d.vem.cheio ?? 1) }; this.moldes.set(tipo, m); } return m; } return this.sim.itens.criar(tipo, { cond: 0.9, ...extra }); }
  /** Para quantos dias o que há dá. */
  dias(g, bem) { const c = (this.B.consumo[bem] || 0.01) * Math.max(1, this.bocas(g)); return (g.estoque[bem] || 0) / c; }
  /** Bens em falta, do pior para o menos pior. */
  faltas(id) { const g = this.lista.get(id); if (!g) return []; const d = this.def(id), l = []; for (const b in this.D.bens) { if (b === 'semente' && !d.oficios.includes('plantio')) continue; const f = this.dias(g, b) / (this.B.alvo_dias[b] || 30) / (d.precisa.includes(b) ? 1.4 : 1) / (b === 'comida' || b === 'agua' ? 1.5 : 1); if (f < this.B.falta) l.push([f, b]); } return l.sort((a, b) => a[0] - b[0]).map((q) => q[1]); }
  sobras(id) { const g = this.lista.get(id); if (!g) return []; const l = []; for (const b in this.D.bens) { const f = this.dias(g, b) / (this.B.alvo_dias[b] || 30); if (f > 1.3) l.push([f, b]); } return l.sort((a, b) => b[0] - a[0]).map((q) => q[1]); }
  /** O que o bando levou de alguém: fica na casa dele, em caixa, até alguém ir buscar. */
  guardarFurto(id, item) { const g = this.lista.get(id); if (!g) return; g.furto.push(item); if (g.furto.length > 30) this.porItem(id, g.furto.shift()); this.#porCaixa(g); }

  // ---- banca da troca ---------------------------------------------------------------------------------------------------------------------
  /** O que o grupo põe na mesa hoje: itens vivos tirados do estoque de manhã, do que sobra. Ninguém vende a última lata. */
  banca(id) {
    const g = this.lista.get(id), d = this.def(id); if (!g || g.fim || !d.aceita) return []; if (d.dificil && this.meu !== id && g.rep < this.R.entra * 0.3 && !g.convite) return g.banca?.itens || []; const dia = this.sim.tempo.dia; if (g.banca?.dia === dia) return g.banca.itens; if (g.banca) { const l = g.banca.itens; g.banca.itens = []; for (const i of l) this.porItem(id, i); } g.banca = { dia, itens: g.banca?.itens || [] };
    const r = this.sim.npcs.cartorio.sorteioDe('banca', id, dia), E = this.sim.dados['balance/sociedade'].escambo; const quer = r.inteiro(...E.banca) + (d.caravana ? E.banca_comboio : 0), pesos = {}; for (const b in this.D.bens) { const f = this.dias(g, b) / (this.B.alvo_dias[b] || 30); const sobra = f - (d.sobra.includes(b) ? 0.15 : b === 'comida' || b === 'agua' ? 0.3 : 0.25); if (sobra > 0) pesos[b] = Math.min(2, sobra) * (d.sobra.includes(b) ? 2 : 1) + 0.15; }
    for (let i = 0; i < quer * 2 && g.banca.itens.length < quer && Object.keys(pesos).length; i++) { const b = r.porPeso(pesos); const it = this.sacar(id, b, r); if (!it) { delete pesos[b]; continue; } g.banca.itens.push(it); pesos[b] *= 0.75; } return g.banca.itens;
  }
  recebeNaBanca(id, item) { this.banca(id); const g = this.lista.get(id); g.banca ||= { dia: this.sim.tempo.dia, itens: [] }; g.banca.itens.push(item); }
  tiraDaBanca(id, item) { const l = this.lista.get(id)?.banca?.itens, i = l ? l.indexOf(item) : -1; if (i >= 0) l.splice(i, 1); return i >= 0; }

  // ---- casa e despensa de verdade ------------------------------------------------------------------------------------------------------------
  /** A casa apareceu no mapa: a despensa enche móveis, o portão tranca, o armário das armas fica na entrada. */
  casaMontada(g, c) {
    const d = this.def(g.id), m = this.sim.mundo; const caixas = c.caixas.filter((o) => !o.itens?.length || !o.revistado).slice(0, 3); if (!caixas.length) { const p = this.sim.npcs.lugares.dentroDe(c.predio, null, this.sorteio); if (p) caixas.push(m.por({ tipo: 'caixote', x: Math.floor(p.x), z: Math.floor(p.z), k: p.k, r: 0, itens: [], preparado: true })); } g.despensa = caixas.map((o) => o.id); for (const o of caixas) m.mudar(o, { dono: g.id, itens: [], preparado: true, revistado: false }); this.encher(g);
    if (d.leis.includes('portao')) for (const o of c.portas) { const x = c.porta?.obj; if (o === x || !m.comodo(o.x, o.z, o.k)) m.mudar(o, { trancada: true, aberta: false, dono: g.id, chave: `grupo_${g.id}` }); } if (g.furto.length) this.#porCaixa(g);
  }
  /** Devolve ao estoque o que ficou nos móveis e põe comida fresca. */
  encher(g) {
    const m = this.sim.mundo, l = g.despensa.map((id) => m.objetos.get(id)).filter(Boolean); if (!l.length) return; for (const o of l) { for (const i of o.itens || []) { if (i.furto) continue; this.porItem(g.id, i); } o.itens = (o.itens || []).filter((i) => i.furto); } const r = this.sim.npcs.cartorio.sorteioDe('despensa', g.id, this.sim.tempo.dia); let vol = 0; const peso = { comida: 6, agua: 3, remedio: 1.4, material: 1, cafe: 0.8, sal: 0.8, pilha: 0.7, roupa: 0.6, absorvente: 0.6, semente: 0.4, ferramenta: 0.5, municao: 0.4 };
    for (let i = 0, n = 0; i < 60 && n < this.B.despensa_itens; i++) { const o = l[n % l.length], cabe = this.sim.dados.moveis[o.tipo].recipiente?.vol || 20; const it = this.sacar(g.id, r.porPeso(peso), r); if (!it) continue; const v = this.sim.itens.volume(it); if (vol + v > Math.min(this.B.despensa_l, cabe * l.length * 0.8)) { this.porItem(g.id, it); break; } vol += v; n++; o.itens.push(it); } for (const o of l) m.mudar(o, { itens: o.itens }); this.leis.contarDespensa(g);
  }
  #entrou(setor) { for (const g of this.lista.values()) { if (g.furto.length && !g.fim) this.#porCaixa(g); if (g.fim && !g.largou && g.montada && g.x >= setor.x0 && g.x < setor.x0 + TAM && g.z >= setor.z0 && g.z < setor.z0 + TAM) this.largarBens(g); } this.conta.marcas(setor); }
  /** O que foi roubado do jogador está numa caixa na casa de quem levou. */
  #porCaixa(g) { if (!g.despensa.length) return; const o = g.despensa.map((id) => this.sim.mundo.objetos.get(id)).find(Boolean); if (!o) return; for (const i of g.furto.splice(0)) { i.furto = true; o.itens.push(i); } this.sim.mundo.mudar(o, { itens: o.itens }); this.leis.contarDespensa(g); }
  /** Ninguém mais mora ali: o que sobrou fica largado pela casa, e as armas guardadas voltam a ser de quem achar. */
  largarBens(g) { g.largou = true; const n = this.sim.npcs, p = n.lugares.livrePerto(g.x, g.z, 0, 400, null); if (!p) return; const itens = [...g.armas.splice(0), ...(g.banca?.itens || []), ...g.furto.splice(0)]; if (g.banca) g.banca.itens = []; for (let i = 0; i < 26; i++) { const b = this.sorteio.um(Object.keys(this.D.bens)); const it = this.sacar(g.id, b); if (it) itens.push(it); } for (let i = 0; i < itens.length; i += 7) { const q = n.lugares.livrePerto(p.x, p.z, p.k, 200, (x, z, k) => !this.sim.mundo.objetosEm(x, z, k).length); if (!q) break; this.sim.mundo.por({ tipo: 'caixote', x: Math.floor(q.x), z: Math.floor(q.z), k: q.k, r: 0, itens: itens.slice(i, i + 7), preparado: true }); } for (const id of g.despensa) { const o = this.sim.mundo.objetos.get(id); if (o) this.sim.mundo.mudar(o, { dono: null }); } }

  // ---- diário e notícia ---------------------------------------------------------------------------------------------------------------------------
  /** Guarda um fato do grupo. Alguns tipos viram boato: troca, ataque, fome, sem_remedio, doenca, roubo, conflito, acordo, morte, chegada, partida, amor, briga, fartura, assembleia, patrulha, ponto, expurgo. */
  anotar(id, tipo, dados = {}) { const g = this.lista.get(id); if (!g) return null; const f = { n: ++this.contador, dia: this.sim.tempo.dia, tipo, ...dados }; g.diario.push(f); if (g.diario.length > MAX_DIARIO) g.diario.splice(0, g.diario.length - MAX_DIARIO); this.sim.eventos.emitir('grupo', { id, tipo, ...dados }); return f; }
  brigadoCom(id) { const g = this.lista.get(id); let m = null, v = this.B.briga_rel; if (g) for (const o in g.rel) if (g.rel[o] <= v && this.lista.get(o) && !this.lista.get(o).fim) { v = g.rel[o]; m = o; } return m; }
  mudarRel(a, b, q) { const A = this.lista.get(a), C = this.lista.get(b); if (!A || !C || a === b) return; A.rel[b] = arr(limitar((A.rel[b] || 0) + q, -1, 1), 1000); C.rel[a] = A.rel[b]; }
  /** Quando foi, do jeito que se fala. */
  quando(dia) { const n = this.sim.tempo.dia - dia; return n <= 0 ? t('sociedade.dias.hoje') : n === 1 ? t('sociedade.dias.ontem') : n === 2 ? t('sociedade.dias.anteontem') : n < 20 ? t('sociedade.dias.semana', { n }) : t('sociedade.dias.mes'); }
  /** Uma notícia que esta pessoa pode ter ouvido e ainda não contou. { tipo, valores } */
  boato(s) {
    const agora = this.sim.tempo.dia, l = []; for (const g of this.lista.values()) for (const f of g.diario) { const p = this.B.boato_peso[f.tipo]; if (!p || agora - f.dia > 9 || f.n <= (s.ouviu ?? 0) && f.n !== undefined && (s.contadas || []).includes(f.n)) continue; if ((s.contadas || []).includes(f.n)) continue; const perto = g.id === s.grupo ? 1.3 : 1; l.push([g, f, p * perto * (1 - (agora - f.dia) * 0.08)]); } if (!l.length) return null; let v = this.sim.npcs.sorteio.n() * l.reduce((a, q) => a + q[2], 0), i = 0; while (i < l.length - 1 && (v -= l[i][2]) > 0) i++; const [g, f] = l[i]; s.contadas = [...(s.contadas || []).slice(-12), f.n]; this.conhecer(g.id); if (f.com && this.lista.has(f.com)) this.conhecer(f.com);
    const gente = (id) => this.sim.npcs.porId(id)?.apelido || t('sociedade.lugar.alguem'); if (f.tipo === 'fome') g.sabe.falta = 'comida'; if (f.tipo === 'sem_remedio') g.sabe.falta = 'remedio'; if (f.tipo === 'fartura') g.sabe.sobra = f.bem; if (f.tipo === 'conflito' || f.tipo === 'ataque_grupo') g.sabe.conflito = true; if (f.tipo === 'ponto') g.sabe.pontos = true; return { tipo: f.tipo, valores: { grupo: this.nome(g.id), outro: f.com ? this.nome(f.com) : '', bem: f.bem ? t(`sociedade.bem.${f.bem}`) : '', nome: f.nome || (f.quem ? gente(f.quem) : ''), outro_nome: f.outro ? gente(f.outro) : '', dias: this.quando(f.dia), pauta: f.pauta || '', resultado: f.resultado ? t(`sociedade.resultado.${f.resultado}`).toLowerCase() : '', lugar: f.ponto ? this.nomeDoPonto(f.ponto) : '' } };
  }
  nomeDoPonto(id) { return t(`sociedade.ponto.${id}`); }
  apresentacao(s) { this.conhecer(s.grupo); const g = this.lista.get(s.grupo); if (this.meu !== s.grupo && this.relacaoDe(g) === 'ruim') return this.sim.npcs.fala.escolher(s, 'guarda', {}, null, { sub: 'barra' }); const c = `sociedade.apresenta.${s.grupo}`; return temTexto(c) ? t(c) : t('sociedade.apresenta.geral', { grupo: this.nomeInteiro(s.grupo) }); }
  /** Só os que o jogador conhece: [{ id, nome, relacao: frase, sei: [frases] }] */
  quadro() {
    const l = []; for (const g of this.lista.values()) {
      if (!g.conhecido) continue; const d = this.def(g.id), k = this.relacaoDe(g), sei = [], diz = (c, v) => sei.push(t(`sociedade.sei.${c}`, v)); if (g.fim) { l.push({ id: g.id, nome: this.nomeInteiro(g.id), relacao: t('sociedade.relacao.fim'), sei: g.dono === 'jogador' ? [t('sociedade.sei.tomei')] : [t('sociedade.sei.acabou')], x: g.x, z: g.z }); continue; } if (g.dono) sei.push(t('sociedade.sei.mudou')); if (g.sabe.gente || this.meu === g.id) diz('gente', { quantos: this.bocas(g) }); const li = this.lider(g.id); if (li?.conheceu || g.sabe.lider) if (li) diz('lider', { nome: li.apelido }); if (g.sabe.leis) for (const q of d.leis) if (temTexto(`sociedade.sei.lei.${q}`)) sei.push(t(`sociedade.sei.lei.${q}`)); const f = this.meu === g.id ? this.faltas(g.id)[0] : g.sabe.falta; if (f) diz('falta', { bem: t(`sociedade.bem.${f}`) }); const so = this.meu === g.id ? this.sobras(g.id)[0] : g.sabe.sobra; if (so && so !== f) diz('sobra', { bem: t(`sociedade.bem.${so}`) });
      if (g.sabe.pontos || this.meu === g.id) for (const p in this.pontos) if (this.pontos[p].dono === g.id) diz('ponto', { lugar: this.nomeDoPonto(p) }); const br = this.brigadoCom(g.id); if (br && (g.sabe.conflito || this.meu === g.id)) diz('conflito', { outro: this.nome(br) }); if (g.acordo && this.lista.has(g.acordo.com)) diz('acordo', { outro: this.nome(g.acordo.com) }); for (const s of this.gente(g)) { const v = this.sim.escambo.divida(s.id); if (v) diz('divida', { quanto: t('sociedade.divida.horas', { n: Math.max(1, Math.round(v.valor)) }), nome: s.apelido }); } if (g.armas.length) diz('armas'); if (d.carimba) this.civico.sei(sei); if (g.id === this.civico.obra?.grupo) diz('mutirao'); if (k === 'ruim' || k === 'inimigo') diz('barrado'); l.push({ id: g.id, nome: this.nomeInteiro(g.id), relacao: t(`sociedade.relacao.${k}`), sei, x: g.x, z: g.z, rep: g.rep });
    } return l;
  }

  // ---- conversa sobre o grupo -------------------------------------------------------------------------------------------------------------------------
  emAssembleia(id) { return this.civico.agora(id); }
  /** Opções 'g_*' de quem fala pelo grupo. */
  responder(cv, s, id) {
    const g = this.lista.get(s.grupo), d = g && this.def(g.id), { sim } = this; if (!g) return null; switch (id) {
      case 'g_leis': g.sabe.leis = true; return cv.diz(t(d.lei)); case 'g_precisa': { g.sabe.gente = g.sabe.lider = true; const f = this.faltas(g.id)[0]; if (!f) return cv.diz(t('sociedade.precisa.ok')); g.sabe.falta = f; return cv.diz(t('sociedade.precisa.lista', { bem: t(`sociedade.bem.${f}`), dias: Math.max(1, Math.round(this.dias(g, f))) })); }
      case 'g_doar': { const i = sim.npcs.doacao(g.id); if (!i) return cv.diz(t('sociedade.precisa.nada')); const v = sim.escambo.valor(i, s) * i.qtd; sim.itens.tirar(i); sim.itens.mexeu(); this.porItem(g.id, i); this.doou(g.id, v); sim.npcs.vida.lembrar(s, 'presente', { peso: limitar(v / 14, 0.4, 1.3) }); sim.mente.aliviar({ solidao: 0.04, culpa: 0.05 }); return cv.diz(t(v > 30 ? 'sociedade.doar.muito' : 'sociedade.doar.obrigado')); }
      case 'g_entrar': return this.#entrar(cv, s, g, d); case 'g_sair': this.sair(); return cv.diz(t('sociedade.sair.ok')); case 'g_racao': return this.#racao(cv, s, g); case 'g_agua': g.permissao = sim.tempo.dia; this.mudarRep(g.id, 0.01, 'pediu'); return cv.diz(t('sociedade.agua.pode'));
      case 'g_visita': { const ok = g.convite || s.op.conf >= this.R.convida || g.rep >= this.R.entra; s.falouHoje.g_visita = 1; if (ok) { g.convite = true; sim.eventos.emitir('aviso', { texto: t('sociedade.aviso.convidado', { grupo: this.nomeInteiro(g.id) }), tipo: 'bom' }); this.leis.abrirPortao(g); } return cv.diz(t(ok ? 'sociedade.visita.sim' : 'sociedade.visita.nao')); }
      case 'g_armas': { const r = sim.comandos.executar('EntregarArmas', { grupo: g.id }); return r.ok ? cv.diz(cv.cat('lei', {}, null, { sub: 'arma_obrigada' })) : cv.diz(r.motivo); } case 'g_pegar_armas': { const r = sim.comandos.executar('PegarArmas', { grupo: g.id }); return cv.diz(r.ok ? t('sociedade.armas.volta') : r.motivo); }
      case 'g_escolta': return this.caravanas.pedirEscolta(cv, s); case 'g_mediar': { const o = this.brigadoCom(g.id); if (!o) return cv.diz(t('sociedade.mediar.nao')); const p = 0.18 + g.rep * 0.5 + this.rep(o) * 0.35 + sim.habilidades.nivel('conversa') * 0.04 + sim.habilidades.nivel('lideranca') * 0.03; if (s.falouHoje.g_mediar) return cv.diz(t('sociedade.mediar.nao')); s.falouHoje.g_mediar = 1; if (this.sorteio.chance(p)) { this.mudarRel(g.id, o, 0.35); this.anotar(g.id, 'acordo', { com: o, bem: this.sobras(o)[0] || 'comida', motivo: 'mediacao' }); this.mudarRep(g.id, 0.05, 'mediou'); this.mudarRep(o, 0.05, 'mediou'); sim.habilidades.usar('conversa', 5, 0.8); sim.cronica.registrar(t('sociedade.cronica.mediei', { grupo: this.nome(g.id), outro: this.nome(o) }), 0.45, { tipo: 'gente' }); return cv.diz(t('sociedade.mediar.sim')); } return cv.diz(t('sociedade.mediar.nao')); }
      case 'g_ceder': return this.#ceder(cv, s, g); default: return this.civico.responder(cv, s, id, g);
    }
  }
  #entrar(cv, s, g, d) { if (d.bando || d.tropa) return cv.diz(t('sociedade.entrar.nao')); const quer = this.R.boa + (d.dificil ? 0.2 : 0) - this.sim.habilidades.nivel('conversa') * 0.01; if (g.rep < quer) return cv.diz(t('sociedade.entrar.nao')); if (this.bocas(g) >= this.B.maximo_gente + 3) return cv.diz(t('sociedade.entrar.cheio')); if (this.meu) this.sair(); this.meu = g.id; g.convite = true; this.conhecer(g.id); this.leis.abrirPortao(g); this.sim.eventos.emitir('aviso', { texto: t('sociedade.aviso.membro', { grupo: this.nomeInteiro(g.id) }), tipo: 'bom' }); this.sim.cronica.registrar(t('sociedade.cronica.membro', { grupo: this.nomeInteiro(g.id) }), 0.5, { tipo: 'gente' }); this.anotar(g.id, 'jogador_entrou'); return cv.diz(t(d.dificil ? 'sociedade.entrar.sim_seco' : 'sociedade.entrar.sim')); }
  sair() { const g = this.lista.get(this.meu); this.meu = null; if (g) { this.mudarRep(g.id, -0.05, 'saiu'); this.anotar(g.id, 'jogador_saiu'); } }
  #racao(cv, s, g) { const dia = this.sim.tempo.dia; if (g.racaoDada === dia) return cv.diz(t('sociedade.racao.ja')); if ((g.estoque.comida || 0) < 2 || this.dias(g, 'comida') < 1) return cv.diz(t('sociedade.racao.vazia')); g.racaoDada = dia; let q = 0; for (let i = 0; i < 4 && q < g.racao; i++) { const it = this.sacar(g.id, 'comida'); if (!it) break; const v = this.quanto(it); if (q > 0 && q + v > g.racao * 1.6) { this.porItem(g.id, it); break; } q += v; this.sim.itens.dar(it); } if (this.dias(g, 'agua') > 1) { const a = this.sacar(g.id, 'agua'); if (a) this.sim.itens.dar(a); } return cv.diz(t('sociedade.racao.ok')); }
  /** Acordo: um grupo quase no fim entrega o lugar a quem o jogador trouxer. */
  #ceder(cv, s, g) { const n = this.bocas(g), li = this.lider(g.id); if (this.meu === g.id || !li) return cv.diz(t('sociedade.ceder.nao')); const fraco = (n <= this.B.minimo_gente ? 0.3 : 0) + (this.dias(g, 'comida') < 3 ? 0.25 : 0) + (0.5 - g.moral) * 0.5; const p = fraco + g.rep * 0.6 + this.sim.habilidades.mando() * 0.05 + (this.sim.npcs.comunidade.diasDeComida() > 5 ? 0.15 : 0) - 0.35; if (s.falouHoje.g_ceder || !this.sorteio.chance(limitar(p, 0, 0.95))) { s.falouHoje.g_ceder = 1; return cv.diz(t('sociedade.ceder.nao')); } cv.diz(t('sociedade.ceder.sim')); cv.fechar(); for (const o of this.gente(g)) { o.grupo = null; o.origemGrupo = g.id; this.sim.npcs.comunidade.recrutar(o, 'acordo'); o.morador = true; o.lar = { x: g.x, z: g.z, k: g.k }; } this.tomado(g, 'acordo'); }
  /** O lugar passou para o jogador, por força, acordo ou abandono. */
  tomado(g, como) { if (g.dono === 'jogador') return; g.dono = 'jogador'; g.fim = true; g.como = como; for (const p in this.pontos) if (this.pontos[p].dono === g.id) this.pontos[p] = { dono: 'jogador', desde: this.sim.tempo.dia }; if (g.montada) this.largarBens(g); this.sim.cronica.registrar(t(`sociedade.cronica.tomei_${como}`, { grupo: this.nome(g.id) }), 0.7, { tipo: 'gente' }); this.sim.eventos.emitir('grupo', { id: g.id, tipo: 'tomado', como }); for (const o of this.lista.values()) if (!o.fim && (o.rel[g.id] || 0) > 0.2 && como === 'forca') this.mudarRep(o.id, -0.15, 'tomou'); }

  // ---- o tempo ------------------------------------------------------------------------------------------------------------------------------------------------
  passo(dt) { this.leis.passo(dt); }
  minuto(m) { this.festas.minuto(m); this.caravanas.minuto(m); this.civico.minuto(m); }
  hora() { this.festas.hora(Math.floor(this.sim.tempo.hora)); this.conta.hora(); this.civico.hora(); this.caravanas.hora(); this.leis.hora(); }
  dia() { this.conta.dia(); this.caravanas.dia(); }
  salvar() { return { grupos: [...this.lista.values()], meu: this.meu, pontos: this.pontos, contador: this.contador, conta: this.conta.salvar(), leis: this.leis.salvar(), civico: this.civico.salvar(), caravanas: this.caravanas.salvar(), festas: this.festas.salvar() }; }
  carregar(d) { this.lista = new Map(); for (const g of Array.isArray(d?.grupos) ? d.grupos : []) if (g?.id && this.def(g.id) && g.estoque) this.lista.set(g.id, g); this.meu = this.lista.has(d?.meu) ? d.meu : null; this.pontos = d?.pontos || {}; this.contador = Number(d?.contador) || 0; this.jaTeve = true; this.conta.carregar(d?.conta); this.leis.carregar(d?.leis); this.civico.carregar(d?.civico); this.caravanas.carregar(d?.caravanas); this.festas.carregar(d?.festas); }
}
export const arr = (v, c = 100) => Math.round(v * c) / c;
