// Sono pelo modelo de dois processos (Borbély, 1982): a pressão S sobe acordado e desce dormindo; o relógio do corpo C tem pico às 4 h. fadiga = 100·(S + 0,12·C).
// As contas puras estão em sono_modelo.js; o lugar e os fatores da noite em sono_lugar.js; barulho, pesadelo, ronco, sonambulismo e desmaio em sono_noite.js; palavras em sono_frases.js; sentar em sono_assento.js.
// Comandos: Dormir { obj?, ate?, despertador?, coberta? }, Acordar, Sentar { obj? }, Levantar, Descansar { minutos? }, PendurarMosquiteiro { obj }, RecolherMosquiteiro { obj }.
// jogador.dormindo vale desde que deita; o evento 'dormiu' sai quando apaga de verdade.
import { Sistema } from './sistema.js';
import { limitar } from '../core/contas.js';
import { t } from '../core/texto.js';
import { NADA } from '../world/mundo.js';
import { DX, DZ, PISO } from '../world/tabelas.js';
import { pressaoAcordado, pressaoDormindo, circadiano, fadiga, nivelDaFadiga, profundidade, minutosParaDormir, limiteNatural, inercia } from './sono_modelo.js';
import { lugarDe, condicoes, qualidade, fechamento, porPerto } from './sono_lugar.js';
import { perturbar, minutoDaNoite, minutoSemDormir, aparelho, susto } from './sono_noite.js';
import { linhaDoSono, estimar, resumir, falarAoAcordar } from './sono_frases.js';
import { ligarAssento, passoSentado, levantar } from './sono_assento.js';
import { bebado, falta, disfarce } from './corpo_vicios.js';

const SOZINHO = new Set(['natural', 'hora']); const LIVRES = new Set(['Acordar', 'Anotar', 'ApagarNota', 'Dormir']);
const num = (v, a, b, p) => (typeof v === 'number' && Number.isFinite(v) ? limitar(v, a, b) : p);
const objeto = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : null);
const estadoNovo = (S, fase, m) => ({ S, fase, desde: m, dorme: null, inercia: null, cochilo: null, cochilou: null, traumas: [], ultima: null, noites: [], avisouLimite: null });

export class Sono extends Sistema {
  constructor(sim) { super(sim); /** Sombras que só a pessoa exausta vê: [{ x, y, z, k, ate (sim.segundos) }] */ this.vultos = []; this.piscaAte = -1; this.ameacaEm = -1e9; this.fechou = null; this.guardada = null; this.por = (id, f, motivo) => this.#anotar(id, f, motivo); this.produto = 1; }
  get b() { return this.sim.dados['balance/corpo']; }
  get corpo() { return this.sim.corpo; }
  get e() { return this.sim.jogador.sonoEstado; }
  /** A noite em curso, ou null. */
  get n() { return this.e.dorme || null; }
  /** Pressão de sono, 0..1. */
  get S() { return this.e.S ?? this.b.sono.s_inicial; }
  /** Relógio do corpo, -1..1, pico às 4 h (mais a fase de quem trabalha de noite). */
  get C() { return circadiano(this.sim.tempo.hora, this.e.fase || 0, this.b.sono.pico_h); }
  /** { horas, qualidade 0,3..1,2, motivos: [frase], conta, base, lugar, fatores: { id: média }, motivo, ciclos, fases: [[minuto, fase]] } | null */
  get ultimaNoite() { return this.e.ultima || null; }
  /** Há mosquiteiro em volta de quem dorme agora? */
  get mosquiteiro() { return !!this.n?.mosquiteiro; }
  /** Os olhos fecharam sem querer (microssono)? */
  get piscando() { return this.sim.segundos < this.piscaAte; }
  sorte() { return this.sim.sementes.para('sono'); }

  // ---- contrato --------------------------------------------------------------------------------------------------------
  /** 0 a 100, só dos dois processos. */
  fadiga() { return fadiga(this.S, this.C, this.b.sono.peso_circadiano); }
  /** O que a pessoa sente: a fadiga menos o que o café esconde e o alívio do cochilo. */
  sentida() { const c = this.e.cochilo, m = this.sim.tempo.minutos; let f = this.fadiga() - (this.corpo.c.vicio ? disfarce(this.b, this.corpo.c.vicio) : 0); if (c && m < c.ate) f -= (c.forca * (c.ate - m)) / this.b.sono.cochilo.alivio_min; return limitar(f, 0, 100); }
  nivelPuro() { return nivelDaFadiga(this.fadiga(), this.b.sono.niveis); }
  /** 0 descansado, 1 sonolento, 2 cansado, 3 exausto, 4 no limite. */
  nivel() { return nivelDaFadiga(this.sentida(), this.b.sono.niveis); }
  /** 0..1: lerdeza de quem acabou de acordar; no microssono, total. */
  inerciaAgora() { if (this.piscando) return 1; const i = this.e.inercia; if (!i) return 0; const m = this.sim.tempo.minutos; return m >= i.ate ? 0 : i.forca * Math.min(1, 1.25 * ((i.ate - m) / Math.max(1, i.ate - i.de))); }
  /** Som ou toque chegou em quem dorme. forca 0 a 1; motivo: tipo do som ou 'agarrado', 'choque', 'fogo'... Devolve true se acordou. */
  perturbar(forca, motivo = 'barulho', som) { return perturbar(this, forca, motivo, som); }
  linha() { return linhaDoSono(this); }
  /** Como seria dormir ali (null = no chão, aqui): { conforto, seguranca, tempoParaDormir: frases sem número, motivos: [frase], notas: { conforto 0..1, seguranca 0..1, minutos } }. Só usa o que a pessoa sabe. */
  estimativa(obj = null) { return estimar(this, typeof obj === 'string' ? this.sim.mundo.objetos.get(obj) || null : obj); }
  /** Enquanto deitado: { coberta 0..1, chao: bool }, senão null. A temperatura do corpo usa. */
  leito() { const n = this.n; if (!n) return null; this.cama ??= { coberta: 0, chao: false }; this.cama.coberta = n.coberta || 0; this.cama.chao = !!n.chao; return this.cama; }
  /** 0..1: ataque recente ainda na cabeça. */
  susto() { return susto(this.b, this.sim.tempo.minutos - this.ameacaEm); }
  /** O canto está fechado? Ver fechamento() em sono_lugar.js. Guardado até o mundo mudar. */
  fechado(x, z, k) { const v = this.sim.mundo.versao, id = `${Math.floor(x)},${Math.floor(z)},${k}`; const g = this.fechou; if (g && g.v === v && g.id === id) return g.r; const r = fechamento(this.sim, this.b, x, z, k); this.fechou = { v, id, r }; return r; }
  cadaverPerto(j = this.sim.jogador) { const { sim, b } = this; for (const o of sim.mundo.objetosPerto(j.x, j.z, b.sono.de_quanto.cadaver_m, j.k)) if (sim.dados.moveis[o.tipo].marcas?.includes('cadaver')) return true; return false; }
  /** Pressão em que o corpo acorda sozinho. Cochilo da tarde não vira a noite inteira. */
  limite(n) { const q = this.b.sono; return Math.max(q.acordar_s, Math.min(limiteNatural(this.C, q), n.S0 * q.limite_cochilo)); }

  // ---- começo ------------------------------------------------------------------------------------------------------------
  ligar() {
    const { sim } = this, { eventos, comandos, interacoes } = sim; eventos.em('jogador:nasceu', ({ jogador }) => this.nascer(jogador)); eventos.em('ameaca', () => { this.ameacaEm = sim.tempo.minutos; });
    const j = () => sim.jogador, meu = (s) => s === sim.jogador; const perto = (o, d) => Math.hypot((o.x ?? 1e9) - j().x, (o.z ?? 1e9) - j().z) <= d && Math.abs((o.k ?? j().k) - j().k) <= 1;
    eventos.em('agarrou', ({ alvo }) => { if (meu(alvo)) this.marcar('agarrao'); }); eventos.em('ferido', ({ ser, ferimento: f }) => { if (meu(ser) && (f?.grav ?? 0) >= 0.5) this.marcar('ferida'); }); /* 'ferido' é a hora do machucado; 'ferimento' avisa que a ferida mudou, até quando sara */
    eventos.em('morte', ({ ser }) => { if (!ser || meu(ser)) return; const gente = !ser.serenado && !sim.dados.animais?.[ser.tipo] && ser.maos; if (gente && perto(ser, 18)) this.marcar(ser.mortoPor === 'jogador' || ser.matador === 'jogador' ? 'matei' : 'morte_perto', ser.nome); else if (ser.serenado && perto(ser, 2.5)) this.marcar('carne'); });
    eventos.em('jogador:caiu', ({ altura }) => { if (altura > 3) this.marcar('queda'); if (sim.jogador.dormindo && altura > 0.5) this.perturbar(1, 'queda'); }); eventos.em('explosao', (d) => { if (perto(d, 25)) { this.marcar('explosao'); if (perto(d, 12)) this.perturbar(1, 'explosao'); } }); eventos.em('ferido', ({ ser }) => { if (meu(ser) && sim.jogador.dormindo) this.perturbar(1, 'ferida'); });
    comandos.travas.push((nome) => (sim.jogador.dormindo && !LIVRES.has(nome) && !nome.startsWith('Depurar') ? t(this.n?.desmaio ? 'corpo.motivo.desmaiado' : 'corpo.motivo.dormindo') : null));
    comandos.registrar('Dormir', { validar: (s, a) => this.#motivo(a), executar: (s, a) => this.#deitar(a) });
    comandos.registrar('Acordar', { validar: () => { const n = this.n; if (!sim.jogador.dormindo || !n) return t('corpo.motivo.ja_acordado'); return n.desmaio && sim.tempo.minutos < n.desmaio.ate ? t('corpo.motivo.desmaiado') : null; }, executar: () => { this.acordar('pedido'); } });
    comandos.registrar('PendurarMosquiteiro', { validar: (s, { obj }) => this.#motivoMosquiteiro(obj), executar: (s, { obj }) => { const i = porPerto(sim, 'mosquiteiro'); sim.acoes.comecar({ nome: t('corpo.fazendo.mosquiteiro'), segundos: 3 * sim.tempo.segundosPorMinuto, pose: 'pregar', alvo: sim.mundo.centro(obj), aoFim: () => { if (this.#motivoMosquiteiro(obj)) return; sim.itens.tirar(i); sim.mundo.mudar(obj, { mosquiteiro: { ...i } }); this.corpo.falar('corpo.mosquiteiro', 'mosquiteiro', 2); } }); } });
    comandos.registrar('RecolherMosquiteiro', { validar: (s, { obj }) => (!obj?.mosquiteiro || !sim.mundo.objetos.has(obj.id) ? t('corpo.motivo.sem_mosquiteiro') : this.#longe(obj) ? t('motivo.longe') : null), executar: (s, { obj }) => { const i = obj.mosquiteiro; sim.mundo.mudar(obj, { mosquiteiro: undefined }); sim.itens.dar(objeto(i) || sim.itens.criar('mosquiteiro')); } });
    interacoes.registrar((s, alvo) => this.#opcoes(alvo)); ligarAssento(this);
  }
  #opcoes(alvo) {
    const { sim } = this, j = sim.jogador; if (alvo.tipo === 'veiculo') return j.veiculo && (j.veiculo === alvo.veiculo || j.veiculo === alvo.veiculo?.id) ? [{ texto: t('corpo.acao.dormir_carro'), comando: 'Dormir', args: {}, painel: 'dormir', prioridade: 1 }] : null;
    if (alvo.tipo === 'celula') return Math.floor(j.x) === Math.floor(alvo.x) && Math.floor(j.z) === Math.floor(alvo.z) ? [{ texto: t('corpo.acao.dormir_chao'), comando: 'Dormir', args: {}, painel: 'dormir', prioridade: -3 }] : null; if (alvo.tipo !== 'objeto' || !sim.dados.moveis[alvo.obj.tipo]?.marcas?.includes('dormir')) return null;
    const { obj } = alvo, l = [{ texto: t(obj.tipo === 'rede' ? 'corpo.acao.dormir_rede' : 'corpo.acao.dormir'), comando: 'Dormir', args: { obj }, painel: 'dormir', prioridade: 6 }]; if (obj.mosquiteiro) l.push({ texto: t('corpo.acao.tirar_mosquiteiro'), comando: 'RecolherMosquiteiro', args: { obj }, prioridade: 0 }); else if (porPerto(sim, 'mosquiteiro')) l.push({ texto: t('corpo.acao.mosquiteiro'), comando: 'PendurarMosquiteiro', args: { obj }, prioridade: 2 }); return l;
  }
  #motivoMosquiteiro(obj) { const { sim } = this; if (!obj || !sim.mundo.objetos.has(obj.id) || !sim.dados.moveis[obj.tipo].marcas?.includes('dormir')) return t('corpo.motivo.nao_e_cama'); if (obj.mosquiteiro) return t('corpo.motivo.ja_tem_mosquiteiro'); if (this.#longe(obj)) return t('motivo.longe'); return porPerto(sim, 'mosquiteiro') ? null : t('corpo.motivo.sem_mosquiteiro'); }
  /** Quem nasce acorda descansado; costumes e ofício mudam a dívida e o relógio. */
  nascer(j) { const { sim, b } = this, q = b.sono; j.sonoEstado = estadoNovo(limitar(q.s_inicial + Math.max(0, this.corpo.efeito('fadiga_inicial')), 0.02, 0.95), this.corpo.efeito('relogio_sono') || 0, sim.tempo.minutos); j.sentado = null; this.vultos.length = 0; this.piscaAte = -1; this.ameacaEm = -1e9; this.fechou = null; this.guardada = null; }
  comecar() { if (this.sim.jogador.corpo?.higiene) this.nascer(this.sim.jogador); }
  /** Guarda um fato ruim para a noite. O mesmo fato repetido pesa mais, não ocupa outro lugar. */
  marcar(id, nome = '') { const q = this.b.sono, l = this.e.traumas, peso = q.trauma_peso[id]; if (!l || !peso) return; const m = Math.floor(this.sim.tempo.minutos), ja = l.find((x) => x.id === id && x.nome === (nome || '')); if (ja) { if (m - ja.m > 30) ja.peso = Math.min(1, ja.peso * 0.6 + peso); ja.m = m; return; } l.push({ id, nome: nome || '', peso, m }); if (l.length > q.pesadelo.max_traumas) l.splice(l.reduce((p, x, i) => (x.peso < l[p].peso ? i : p), 0), 1); }

  // ---- deitar ---------------------------------------------------------------------------------------------------------------
  #longe(obj) { const j = this.sim.jogador, [w, d] = this.sim.mundo.tamanho(obj), dx = Math.max(obj.x - j.x, 0, j.x - obj.x - w), dz = Math.max(obj.z - j.z, 0, j.z - obj.z - d); return obj.k !== j.k || Math.hypot(dx, dz) > this.b.sono.longe_m; }
  #motivo({ obj, ate, coberta } = {}) {
    const { sim, b } = this, j = sim.jogador; if (!j.vivo) return t('corpo.motivo.morto'); if (j.dormindo) return t('corpo.motivo.ja_dormindo'); if (j.agarrado) return t('corpo.motivo.agarrado'); if (j.desmaiado) return t('corpo.motivo.desmaiado'); if (ate !== undefined && ate !== null && !Number.isFinite(Number(ate))) return t('corpo.motivo.hora');
    const o = typeof obj === 'string' ? sim.mundo.objetos.get(obj) : obj; if (obj && (!o || !sim.mundo.objetos.has(o.id))) return t('corpo.motivo.sumiu'); if (o) { if (!sim.dados.moveis[o.tipo].marcas?.includes('dormir')) return t('corpo.motivo.nao_e_cama'); if (j.veiculo) return t('corpo.motivo.desca'); if (this.#longe(o)) return t('motivo.longe'); if (this.ocupado(o)) return t('corpo.motivo.ocupado'); }
    if (j.veiculo && (sim.veiculos.lista.find((v) => v === j.veiculo || v.id === j.veiculo)?.vel ?? 0) > 0.3) return t('corpo.motivo.andando'); if (!o && !j.veiculo) { const p = sim.mundo.piso(j.x, j.z, j.k); if (p === PISO.agua_rasa || p === PISO.agua_funda) return t('corpo.motivo.na_agua'); }
    if (coberta && !sim.dados.itens[coberta.tipo]?.etiquetas?.includes('coberta')) return t('corpo.motivo.nao_e_coberta'); if (this.#perseguido()) return t('corpo.motivo.perigo'); if (this.fadiga() < b.sono.sem_sono && bebado(b, this.corpo.c.vicio) < b.sono.bebado_dorme) return t('corpo.motivo.sem_sono'); return null;
  }
  /** Alguém atrás da pessoa e ela sabe disso. */
  #perseguido() { const j = this.sim.jogador; for (const s of this.sim.serenados.lista) if (s.vivo && (s.estado === 'perseguindo' || s.estado === 'atacando') && Math.abs(s.k - j.k) <= 1 && Math.hypot(s.x - j.x, s.z - j.z) < 18) return true; return this.sim.tempo.minutos - this.ameacaEm < 1; }
  /** Outra pessoa ou um corpo em cima do móvel? */
  ocupado(o) { const { sim } = this, [w, d] = sim.mundo.tamanho(o); for (const s of sim.npcs.lista) if (s.vivo !== false && s.k === o.k && s.x > o.x && s.x < o.x + w && s.z > o.z && s.z < o.z + d && w * d < 4) return true; return false; }
  #noite(extra) { const { sim } = this, j = sim.jogador, m = sim.tempo.minutos; return { fase: 'adormecendo', deitou: m, apagaEm: m, inicio: null, minutos: 0, somaQ: 0, q: 1, S0: this.S, obj: null, lugar: 'chao', base: 0.5, chao: true, sentado: false, velha: false, coberta: 0, cobertaId: null, mosquiteiro: false, travesseiro: false, ate: null, pronto: null, alarme: null, contas: {}, ruido: 0, ruidoForca: 0, ruidoDe: null, costume: {}, mexeu: null, fases: [], agora: null, sonhos: 0, pesadelo: null, andando: null, andou: false, portaAberta: false, molhado: false, cafeina: false, alcool: false, cochiloLongo: false, dia: false, insonia: 0, desmaio: null, x0: j.x, z0: j.z, k0: j.k, ang0: j.ang, ...extra }; }
  #deitar({ obj, ate, despertador, coberta } = {}) {
    const { sim, b, corpo } = this, j = sim.jogador, q = b.sono, c = corpo.c, m = sim.tempo.minutos, r = this.sorte(); const o = (typeof obj === 'string' ? sim.mundo.objetos.get(obj) : obj) || null; sim.acoes.cancelar('deitou'); if (j.sentado) levantar(this); const l = lugarDe(sim, b, o); const n = this.#noite({ obj: o?.id || null, lugar: l.id, base: l.base, chao: l.chao, sentado: l.sentado, velha: l.velha });
    if (porPerto(sim, 'travesseiro')) { n.travesseiro = true; n.base = Math.min(1, n.base + (sim.dados.itens.travesseiro?.conforto || 0)); } if (coberta) { n.coberta = sim.dados.itens[coberta.tipo].coberta || 0; n.cobertaId = coberta.id; n.coberta *= 1 - 0.6 * (coberta.umid || 0); } n.mosquiteiro = !!o?.mosquiteiro || (!j.veiculo && !!porPerto(sim, 'mosquiteiro'));
    const h = sim.tempo.hora; n.dia = h >= 7 && h < 17; if (ate !== undefined && ate !== null) { const falta = (((Number(ate) - h) % 24) + 24) % 24 || 24; n.ate = m + falta * 60; if (despertador) { const a = aparelho(sim, b); if (a) n.alarme = { ...a, em: Math.round(n.ate), toques: 0 }; else { const cansado = this.S > 0.78; n.alarme = { id: null, tipo: null, alcance: 0, toques: 0, em: Math.round(n.ate + r.entre(...(cansado ? q.despertar.cabeca_exausto_min : q.despertar.cabeca_min))) }; } } else n.pronto = Math.round(n.ate + r.entre(...q.despertar.sem_alarme_min)); }
    // o que a pessoa leva para a cama vale a noite inteira
    n.molhado = c.molhado >= q.de_quanto.molhado; n.cafeina = c.vicio.cafeina.ultima !== null && m - c.vicio.cafeina.ultima < q.de_quanto.cafeina_h * 60 && c.vicio.cafeina.nivel > 0.05; n.alcool = c.vicio.alcool.nivel >= q.de_quanto.alcool; n.cochiloLongo = !!this.e.cochilou && m - this.e.cochilou < 14 * 60 && (h >= q.cochilo.noite_h || h < 5);
    const mente = (id) => sim.mente.valor?.(id) || 0, tenso = Math.max(mente('estresse') < 0.25 ? 0 : mente('estresse'), this.susto()); let espera = minutosParaDormir({ fadiga: this.fadiga(), estresse: tenso, panico: mente('panico'), dor: Math.max(sim.saude.dor() || 0, corpo.dorDoCorpo()), cafeina: n.cafeina ? limitar(c.vicio.cafeina.nivel, 0.3, 1) : 0, alcool: n.alcool, cha: (c.cha || 0) > m, ruido: sim.som.ruidoEm(j.x, j.z, j.k), base: n.base, cochiloLongo: n.cochiloLongo, abstinencia: Math.max(...['cafeina', 'tabaco', 'alcool'].map((v) => falta(b, c.vicio, v, m))), traco: corpo.efeito('sono_adormecer') }, q.adormecer);
    const I = q.insonia, p = this.S > I.exausto_de || n.dia ? 0 : Math.max(0, tenso - I.estresse_de) * I.estresse + Math.max(0, corpo.efeito('sono_adormecer') - I.traco_de) * I.traco; if (p > 0 && r.chance(p)) { espera = Math.max(espera, r.entre(...I.estica_min) * (corpo.efeito('sono_adormecer') > I.traco_de ? 1 : I.sem_traco)); n.insonia = m + r.entre(...I.reclama_min); } if (n.ate !== null && n.ate - m <= q.cochilo.curto_min) espera = Math.min(espera, (n.ate - m) * q.cochilo.pega); n.apagaEm = m + espera;
    this.e.dorme = n; j.dormindo = true; j.vel = 0; Object.assign(j.querer, { x: 0, z: 0, correr: false, agachar: false, mira: null }); this.#porNaCama(n, o, 'deitado', l.alto); this.fechou = null; corpo.mudou(); sim.eventos.emitir('deitou', { obj: o, lugar: n.lugar }); return { minutos: espera };
  }
  /** Corpo no meio do móvel, de comprido, na altura do colchão. */
  #porNaCama(n, o, acao, alto = 0) { const j = this.sim.jogador; if (o) { const c = this.sim.mundo.centro(o); j.x = j.xa = c.x; j.z = j.za = c.z; const tam = this.sim.dados.moveis[o.tipo].tam; j.ang = j.anga = (o.r || 0) * (Math.PI / 2) + (tam[0] > tam[1] ? Math.PI / 2 : 0); } if (!j.veiculo) j.pose = { acao, t: 0, dur: 0, alt: alto }; }
  /** Volta a ficar de pé ao lado de onde dormia. */
  sairDaCama(n) {
    const { sim } = this, j = sim.jogador, m = sim.mundo, o = n.obj && m.objetos.get(n.obj); if (j.veiculo || n.andou || !o) return; const serve = (x, z, k) => !Number.isNaN(m.altura(x, z, k)) && !m.solido(Math.floor(x), Math.floor(z), k); const c = m.centro(o); if (n.k0 === o.k && serve(n.x0, n.z0, n.k0) && Math.hypot(n.x0 - c.x, n.z0 - c.z) < 4) { j.por(n.x0, n.z0, n.k0); return; }
    const [w, d] = m.tamanho(o); let melhor = null; for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) for (let l = 0; l < 4; l++) { const kn = m.passo(o.x + a, o.z + b, o.k, l, 'corpo'), x = o.x + a + DX[l] + 0.5, z = o.z + b + DZ[l] + 0.5; if (kn === NADA || !serve(x, z, kn)) continue; const dist = Math.hypot(x - n.x0, z - n.z0); if (!melhor || dist < melhor.dist) melhor = { x, z, k: kn, dist }; } if (melhor) j.por(melhor.x, melhor.z, melhor.k); else j.por(c.x, c.z, o.k);
  }
  /** Apaga onde estiver. motivo: 'exaustao' | 'alcool' | ... minutos: antes disso nada além de toque ou estrondo acorda. */
  desmaiar(motivo = 'exaustao', minutos = 40) {
    const { sim, b } = this, j = sim.jogador, m = sim.tempo.minutos; if (!j.vivo || j.dormindo || j.desmaiado) return false; const sentado = j.sentado, o = sentado?.obj ? sim.mundo.objetos.get(sentado.obj) : null; if (sentado && !o) levantar(this); sim.acoes.cancelar('desmaio'); const carro = !!j.veiculo; const n = this.#noite({ lugar: carro ? 'banco_carro' : o ? o.tipo : 'chao', base: carro ? b.sono.base.banco_carro : o ? lugarDe(sim, b, o).base * 0.9 : b.sono.base.chao, chao: !carro && !o, sentado: carro || !!o, desmaio: { motivo, ate: m + minutos }, molhado: this.corpo.c.molhado >= b.sono.de_quanto.molhado, alcool: motivo === 'alcool' });
    if (sentado && o) { n.obj = o.id; n.x0 = sentado.x0; n.z0 = sentado.z0; n.k0 = sentado.k0; j.sentado = null; } this.e.dorme = n; j.dormindo = true; j.vel = 0; Object.assign(j.querer, { x: 0, z: 0, correr: false, agachar: false, mira: null }); if (!carro && !o) { j.pose = { acao: 'dormindo', t: 0, dur: 0, alt: 0 }; sim.som.emitir({ tipo: 'corpo_cai', x: j.x, z: j.z, k: j.k, fonte: j }); if (motivo === 'exaustao') this.corpo.doer('costas', 0.06, 'queda'); } sim.mudarVelocidade(1);
    this.#apagar(n, m, motivo === 'alcool' ? 'desmaio_alcool' : 'desmaio'); sim.cronica.registrar(t(`corpo.cronica.${motivo === 'alcool' ? 'alcool' : 'exaustao'}`), 0.5, { tipo: 'desmaio' }); return true;
  }
  #apagar(n, m, motivo = 'sono') { const { sim } = this; n.fase = 'dormindo'; n.inicio = m; n.S0 = this.S; n.dormiuEm = sim.tempo.hora; const j = sim.jogador; if (!j.veiculo && j.pose.acao !== 'sentado') j.pose = { acao: 'dormindo', t: 0, dur: 0, alt: j.pose.alt || 0 }; this.e.inercia = null; this.#avaliar(n); this.corpo.mudou(); sim.eventos.emitir('dormiu', { motivo, qualidade: n.q, horas: 0, lugar: n.lugar }); }

  // ---- qualidade ---------------------------------------------------------------------------------------------------------------
  #anotar(id, f, motivo) { this.produto *= f; const n = this.n, a = (n.contas[id] ??= { soma: 0, min: 0, motivo, peso: 0, agora: 1 }); a.agora = f; if (Math.abs(1 - f) >= a.peso * 0.95) { a.peso = Math.abs(1 - f); a.motivo = motivo; } }
  #avaliar(n) { for (const id in n.contas) n.contas[id].agora = null; this.produto = 1; condicoes(this, n, this.por); n.q = qualidade(this.b, n.base, this.corpo.efeito('sono_qualidade'), this.produto); }

  // ---- acordar ------------------------------------------------------------------------------------------------------------------
  /** motivo: 'natural' | 'hora' | 'despertador' | 'barulho' | 'pesadelo' | 'agarrado' | 'pedido' | 'sede' | 'frio' | ... dados: { som?: tipo } */
  acordar(motivo = 'barulho', dados = {}) {
    const { sim, b, e, corpo } = this, j = sim.jogador, n = this.n, q = b.sono; if (!n) { j.dormindo = false; return false; } const m = sim.tempo.minutos, dormiu = n.fase === 'dormindo', prof = dormiu ? profundidade(n.minutos, n.S0, q) : 0, horas = n.minutos / 60;
    this.sairDaCama(n); e.dorme = null; j.dormindo = false; j.noChao = 0; this.fechou = null; if (!j.veiculo && j.vivo) j.fazer('levantar', motivo === 'agarrado' ? 0.35 : 0.9); let u = null;
    if (dormiu) {
      u = resumir(this, n, motivo, dados, horas); e.ultima = u; e.desde = m; e.noites.push({ h: Math.round(horas * 10) / 10, q: Math.round(u.qualidade * 100) / 100, dia: sim.tempo.dia }); if (e.noites.length > 7) e.noites.shift();
      const i = inercia(prof, this.S, SOZINHO.has(motivo), q.inercia); const s = motivo === 'agarrado' || motivo === 'vigia' ? q.inercia.susto : 1; if (n.minutos >= 5) e.inercia = { de: m, ate: m + Math.max(q.inercia.min[0], i.min * (0.6 + 0.4 * s)), forca: i.forca * s };
      this.#dores(n, horas); const C = q.cochilo; if (n.minutos >= C.de_min && n.minutos <= C.ate_min) e.cochilo = { ate: m + C.alivio_min, forca: C.alivio * Math.min(1, u.qualidade) }; if (n.minutos >= C.longo_min && sim.tempo.hora >= C.depois_das_h - 1 && sim.tempo.hora < C.noite_h) e.cochilou = m; else if (horas >= q.relogio.minimo_h) e.cochilou = null; if (horas >= q.relogio.minimo_h) this.#acertarRelogio(n, m);
    }
    corpo.mudou(); this.guardada = null; if (j.vivo) falarAoAcordar(this, n, u, motivo, dados); sim.eventos.emitir('acordou', { motivo, qualidade: u ? u.qualidade : 0, horas, som: dados.som, lugar: n.lugar, esperou: dormiu ? n.inicio - n.deitou : m - n.deitou }); return true;
  }
  /** Lugar ruim cobra nas costas; capacete, mochila e poltrona cobram no pescoço. */
  #dores(n, horas) {
    const { b, corpo, sim } = this, v = sim.jogador.vestindo || {}, A = b.sono.costas, P = b.sono.pescoco; if (n.base < A.abaixo_de && horas > A.dorme_h - 1) corpo.doer('costas', limitar((horas - A.dorme_h + 1) * A.por_hora * ((A.abaixo_de - n.base) / (A.abaixo_de - 0.5)) * (1 + Math.max(0, corpo.efeito('dor_costas'))), 0, 0.5), 'sono');
    if (horas < P.dorme_h) return; const f = limitar(horas / 6, 0.3, 1); let q = 0, causa = null; if (n.sentado) { q = P.sentado; causa = 'sentado'; } if (v.costas) { q = P.mochila; causa = 'mochila'; } if (/capacete/.test(v.cabeca?.tipo || '')) { q = P.capacete; causa = 'capacete'; } if (q) corpo.doer('pescoco', q * f, causa);
  }
  /** Quem troca o dia pela noite vai mudando o relógio aos poucos, menos de uma hora por noite. */
  #acertarRelogio(n, m) { const { b, e } = this, q = b.sono.relogio; const meio = (((n.inicio + (m - n.inicio) / 2) / 60) % 24 + 24) % 24; let d = (meio - (q.meio_do_sono_h + e.fase) + 36) % 24 - 12; if (d < -12) d += 24; if (Math.abs(d) <= 1.5) return; e.fase += Math.sign(d) * Math.min(q.adapta_h_por_noite, Math.abs(d) - 1); if (e.fase > 12) e.fase -= 24; if (e.fase < -12) e.fase += 24; }

  // ---- tempo ---------------------------------------------------------------------------------------------------------------------
  passo(dt) { const { sim } = this; if (sim.jogador.sentado) passoSentado(this, dt); if (this.vultos.length && this.vultos[0].ate < sim.segundos) this.vultos.shift(); if (this.piscaAte > 0 && sim.segundos >= this.piscaAte) { this.piscaAte = -1; this.corpo.mudou(); } }
  minuto(m) {
    const { sim, b, e } = this, j = sim.jogador, q = b.sono; if (e.S === undefined || !j.vivo) return; const n = this.n;
    if (n && n.fase === 'dormindo') { e.S = pressaoDormindo(e.S, 1 / 60, n.q, q.tau_dormindo_h); n.minutos++; n.somaQ += n.q; for (const id in n.contas) { const a = n.contas[id]; if (a.agora !== null) { a.soma += a.agora; a.min++; } } if (n.minutos % q.avaliar_cada_min === 0) this.#avaliar(n); minutoDaNoite(this, n, m); return; }
    if (j.desmaiado) { e.S = pressaoDormindo(e.S, 1 / 60, q.qualidade[0], q.tau_dormindo_h); return; }
    e.S = pressaoAcordado(e.S, (Math.max(0, this.corpo.opcao('sono')) * Math.max(0.3, 1 + this.corpo.efeito('sono_necessidade'))) / 60, q.tau_acordado_h); if (e.inercia && m >= e.inercia.ate) { e.inercia = null; this.corpo.mudou(); }
    if (n) { if (!j.dormindo) { e.dorme = null; return; } if (n.insonia && m >= n.insonia) { n.insonia = 0; sim.eventos.emitir('frase', { texto: this.corpo.diz('corpo.sono.rolando'), tom: 'corpo', chave: 'corpo.sono.rolando' }); } if (n.alarme && m >= n.alarme.em) return void this.acordar(n.alarme.alcance ? 'despertador' : 'hora'); if (n.pronto && m >= n.pronto) return void this.acordar('hora'); if (m >= n.apagaEm) this.#apagar(n, m); return; }
    minutoSemDormir(this, m);
  }

  // ---- salvar --------------------------------------------------------------------------------------------------------------------
  salvar() { return { v: 1, ameacaEm: this.ameacaEm, pisca: Math.max(0, this.piscaAte - this.sim.segundos) }; }
  carregar(d) {
    const { sim, b } = this, j = sim.jogador, q = b.sono; if (j.sonoEstado?.S === undefined) this.nascer(j); const e = (j.sonoEstado = { ...estadoNovo(q.s_inicial, 0, sim.tempo.minutos), ...objeto(j.sonoEstado) }); e.S = num(e.S, 0, 1, q.s_inicial); e.fase = num(e.fase, -12, 12, 0); e.traumas = (Array.isArray(e.traumas) ? e.traumas : []).filter((x) => x && q.trauma_peso[x.id] && Number.isFinite(x.peso)); e.noites = Array.isArray(e.noites) ? e.noites : []; e.ultima = objeto(e.ultima); if (e.ultima && !Array.isArray(e.ultima.motivos)) e.ultima = null;
    this.vultos.length = 0; this.ameacaEm = num(d?.ameacaEm, -1e12, 1e12, -1e9); this.piscaAte = num(d?.pisca, 0, 10, 0) > 0 ? sim.segundos + d.pisca : -1; this.fechou = null; this.guardada = null;
    const n = objeto(e.dorme), o = n?.obj ? sim.mundo.objetos.get(n.obj) : null; if (n && j.dormindo && Number.isFinite(n.minutos) && objeto(n.contas)) { if (!j.veiculo) j.pose = { acao: n.fase === 'dormindo' ? 'dormindo' : 'deitado', t: 0, dur: 0, alt: o && !n.andou ? q.deitado[o.tipo] ?? 0.04 : 0 }; } else { e.dorme = null; j.dormindo = false; } if (j.sentado) { if (j.dormindo) j.sentado = null; else j.pose = { acao: 'sentado', t: 0, dur: 0, alt: num(j.sentado.alt, 0, 2, 0) }; }
  }
}
