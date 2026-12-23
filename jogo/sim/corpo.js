// O corpo do jogador minuto a minuto: fome, sede, temperatura, fôlego, músculo, carga, higiene e vícios. O sono mora em sono.js e a ferida em saude.js.
// Contas: comida em corpo_comida.js, calor em corpo_calor.js, banho e roupa em corpo_higiene.js, vício em corpo_vicios.js, multiplicadores em corpo_estado.js, palavras em corpo_niveis.js.
import { Sistema } from './sistema.js';
import { limitar, misturar } from '../core/contas.js';
import { t, temTexto } from '../core/texto.js';
import { mistura } from '../core/sementes.js';
import { PISO } from '../world/tabelas.js';
import { PARTES_ROUPA, meio, agasalho, balanco, minutoDaTemperatura, minutoDaUmidade, nivelDeCalor } from './corpo_calor.js';
import { estomagoVazio, basal, fomeDe, carencia, comecoDaDieta, digerir, energia, comer, beber } from './corpo_comida.js';
import { semVicio, tomarCafeina, tomarAlcool, minutoDosVicios, ligarVicios, quadroDosVicios } from './corpo_vicios.js';
import { comecoDaHigiene, sujo, odor, minutoDaHigiene, sujar, ligarHigiene, secarVaral, riscoDoDejeto, dejetoPerto } from './corpo_higiene.js';
import { fatoresNovos, intensidades, somar } from './corpo_estado.js';
import { MEDIDAS, SEMPRE, medidas, nivelDe, linha, escolher, cortar, ultimaRefeicao } from './corpo_niveis.js';

const LADOS = { pernas: 1, bracos: 1, costas: 1 };
const num = (v, a, b, p) => (typeof v === 'number' && Number.isFinite(v) ? limitar(v, a, b) : p);
const objeto = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});

export class Corpo extends Sistema {
  constructor(sim) {
    super(sim); this.f = fatoresNovos(); this.q = {}; this.meio = { ar: 24, umid: 0.55, vento: 0, sol: 0, chuva: 0, fogo: 0 }; this.roupa = { clo: 0.5, molhado: 0, seca_chuva: 0 }; this.saldo = {}; this.m = {}; this.peso = { kg: 0, max: 15, parte: 0, torto: 0 };
    /** Varal com roupa: id do objeto → minuto em que secou pela última vez. */
    this.varais = new Map(); this.vigia = { sujo: true, quando: -9, minuto: -1 }; this.metSoma = 0; this.metTempo = 0; this.kcalPontual = 0; this.custo = 1; this.ganho = 1; this.sobe = 0; this.yAntes = null; this.linhas = []; this.linhaDe = {}; this.linhasSujas = true; this.quadroGuardado = null; this.fila = []; this.ditas = {}; this.fixas = {}; this.ar = null; this.falouEm = -1e9;
  }
  get b() { return this.sim.dados['balance/corpo']; }
  get c() { return this.sim.jogador.corpo; }
  efeito(id) { return this.sim.habilidades.efeito?.(id) || 0; }
  opcao(id) { const v = this.sim.opcoes[id]; return typeof v === 'number' ? v : 1; }
  sorte() { return this.sim.sementes.para('corpo'); }

  // ---- começo ------------------------------------------------------------------------------------------------------
  ligar() {
    const { eventos } = this.sim; eventos.em('jogador:nasceu', ({ jogador }) => this.nascer(jogador)); ligarVicios(this); ligarHigiene(this);
    const suja = () => { this.vigia.sujo = true; }; for (const e of ['item:pegou', 'item:usou', 'ferimento', 'ferido', 'sarou', 'adoeceu', 'dormiu', 'acordou', 'desmaiou', 'voltou_a_si']) eventos.em(e, suja);
    eventos.em('comando:feito', () => { this.mudou(); });
    eventos.em('jogador:caiu', ({ altura }) => { if (altura > 1.6) { this.doer('pernas', limitar((altura - 1.6) * 0.06, 0, 0.3), 'queda'); this.doer('costas', limitar((altura - 2) * 0.04, 0, 0.25), 'queda'); } });
    eventos.em('golpe', ({ de, tipo }) => { if (de === this.sim.jogador && tipo !== 'tiro') this.culpar('folego', 'golpe', 0.25); });
  }
  /** Corpo novo, com a altura, o peso, a idade e os costumes de quem nasceu. */
  nascer(j) {
    const { b, sim } = this, a = j.aparencia, r = this.sorte(); const peso = b.energia.imc * a.altura ** 2 * limitar(a.massa || 1, 0.7, 1.6); const v = semVicio();
    for (const k of ['cafeina', 'tabaco', 'alcool']) if (this.efeito(k) >= 1) { v[k].dep = b.vicio.comeca_dependente; v[k].ultima = sim.tempo.minutos - b.vicio[k].falta_h[0] * 30; if (k === 'tabaco') v[k].pulmao = 0.3; }
    if (!v.cafeina.dep && r.chance(b.vicio.cafe_comum)) { v.cafeina.dep = r.entre(...b.vicio.cafe_comum_dep); v.cafeina.ultima = sim.tempo.minutos - 120; }
    const e = b.nutricao.afeto_por_origem, macro = sim.dados.regioes[j.origem]?.macro; const lista = e[j.origem] || (macro === 'planalto' ? e.centro_oeste : macro ? e.sudeste : e.qualquer); const musculo = () => ({ uso: 0, dano: 0, meio: 0, dor: 0, causa: null });
    j.corpo = {
      v: 1, peso, pesoInicial: peso, folego: 1, semFolego: false, condicao: limitar(b.condicao.inicial + (r.n() - 0.5) * 0.2 - this.efeito('folego_gasto') * 0.4, 0.05, 0.9), estomago: estomagoVazio(), reserva: b.energia.reserva_inicial, falta: 0, dieta: comecoDaDieta(b, peso), refeicoes: [], afeto: j.prato && sim.dados.itens[j.prato] ? j.prato : r.um(lista), lembrou: null,
      sede: 0, bebidoHoje: 0, ultimaAgua: null, hoje: { kcal: 0, p: 0, c: 0, g: 0, fibra: 0, micro: 0, gasto: 0, perdeu: 0, suor: 0 }, ontem: null, temp: 37, sente: 0, pele: 0, molhado: 0, higiene: comecoDaHigiene(),
      banheiro: sim.opcoes.banheiro ? { bexiga: 0.1, intestino: 0.2 } : null, ciclo: this.#temCiclo(a) ? { dia: r.inteiro(0, b.ciclo.dias - 1), ate: 0, vazou: 0, forca: r.entre(0.3, 1.2) } : null, dejetos: [],
      musculo: { pernas: musculo(), bracos: musculo(), costas: musculo() }, dores: { dente: { p: 0, causa: null }, colica: { p: 0, causa: null }, pescoco: { p: 0, causa: null } }, vicio: v, co: 0, cha: 0, refrescou: 0, fumou: null, media: {}, visto: {}, caiu: {}, porque: {},
    };
    this.linhaDe = {}; this.linhas = []; this.fila = []; this.ditas = {}; this.fixas = {}; this.yAntes = null; this.metSoma = this.metTempo = this.kcalPontual = 0; this.ar = null; this.mudou();
  }
  #temCiclo(a) { const o = this.sim.opcoes; return !!(o.ciclo ?? o.banheiro) && a.sexo === 'f' && a.idade >= this.b.ciclo.idade[0] && a.idade <= this.b.ciclo.idade[1]; }

  // ---- contrato ----------------------------------------------------------------------------------------------------
  /** Multiplicadores do estado do corpo: { velocidade, forca, mira, percepcao, acao, correr: bool } e mais: visao, reacao, leitura, capricho, recuperar, equilibrio, cicatrizar, imunidade, aprender. Já traz ferida (saude) e pânico (mente). Sempre o mesmo objeto: leia, não guarde. */
  fatores() { const v = this.vigia, s = this.sim.segundos; if ((v.sujo || s - v.quando >= this.b.recalcula_s) && this.c.higiene) this.#recalcular(v, s); return this.f; }
  #recalcular(v, s) {
    v.sujo = false; v.quando = s; const { b, c, sim } = this, q = b.folego; this.#pesar(); intensidades(this, this.q); somar(this, this.q, this.f); const sf = sim.saude.fatores().folego ?? 1, z = this.q; const nivel = sim.habilidades.nivel('corrida') || 0; const pulmao = 1 - c.vicio.tabaco.pulmao * b.vicio.tabaco.pulmao_folego;
    this.custo = Math.max(0.35, 1 + this.efeito('folego_gasto')) * (1 + q.carga * z.carga) * (1 + q.calor * Math.max(z.calor, z.calor_grave)) * (1 + q.sono * z.sono) * (1 + q.fome * z.fome) * (1 - q.condicao * c.condicao) * Math.max(0.5, 1 - q.corrida_nivel * nivel) / Math.max(0.3, sf * pulmao);
    this.ganho = Math.max(q.minimo_ganho, this.f.recuperar) * Math.max(0.3, 1 + this.efeito('folego_recupera')) * sf * pulmao;
  }
  #pesar() { const { sim } = this, p = sim.itens.peso(), j = sim.jogador, q = this.b.carga; const d = j.maos?.dir, e = j.maos?.esq; let torto = 0; if (d !== e) torto = Math.abs(this.kgDe(d) - this.kgDe(e)); this.peso.kg = p.kg || 0; this.peso.max = p.max || 15; this.peso.parte = this.peso.kg / Math.max(1, this.peso.max); this.peso.torto = limitar((torto - 1) / (q.torto_kg * 2.5), 0, 1); }
  /** 0..1: quanto o corpo estraga serviço fino das mãos (frio, bebida, tremedeira, fome, sede). Sono, dor e pânico ficam de fora: cada ofício já os pesa. */
  desleixo() { this.fatores(); const e = this.b.efeitos; let bom = 1; for (const n in e) if (e[n].capricho && !/^sono|^inercia/.test(n)) bom *= 1 - e[n].capricho * (this.q[n] || 0); return 1 - bom; }
  /** { kg, max, parte: kg / max, torto 0..1: peso todo de um lado }. Sempre o mesmo objeto. */
  carga() { return this.peso; }
  kgDe(i) { if (!i) return 0; const d = this.sim.dados.itens[i.tipo]; let kg = (d?.peso_kg || 0) * (d?.etiquetas?.includes('recipiente_liquido') ? 1 : i.qtd || 1) + (i.liquido?.litros || 0); if (i.itens) for (const f of i.itens) kg += this.kgDe(f); return kg; }

  /** Movimento contínuo: 'parado' | 'agachado' | 'agachar' | 'andar' | 'correr'. Gasta ou recupera fôlego e soma calorias. */
  esforco(tipo, dt) {
    const { b, c, sim } = this, q = b.folego, j = sim.jogador; if (!c.higiene) return; this.fatores(); const e = b.energia, porMin = sim.tempo.segundosPorMinuto; let met = e.met[tipo] ?? 1.3, r = q.taxa[tipo] ?? 0; const acao = sim.acoes.atual;
    if (tipo === 'parado' || tipo === 'agachado') { if (acao) met = e.pose_trabalho.includes(acao.pose) ? e.met.trabalho : e.met.mexer; else if (j.sentado) { met = e.met.sentado; r *= b.descanso.folego; } } else met *= 1 + e.carga_met * Math.min(1.5, this.peso.parte);
    if (this.yAntes === null || Math.abs(j.y - this.yAntes) > 1) this.yAntes = j.y; const dy = j.y - this.yAntes; this.yAntes = j.y; this.sobe = Math.max(0, this.sobe - dt);
    if (dy > 0.0005 && !j.caindo) { this.sobe = q.sobe_espera_s; c.folego -= dy * q.sobe_m * this.custo; c.musculo.pernas.uso += dy * b.musculo.escada_por_m; this.kcalPontual += dy * c.peso * b.energia.escada_kcal; if (dy > 0.002) this.culpar('folego', 'escada', dy * 0.35); } else if (dy < -0.0005 && !j.caindo) { c.folego -= -dy * q.desce_m * this.custo; c.musculo.pernas.uso += -dy * b.musculo.escada_por_m * 0.6; }
    if (tipo === 'andar' || tipo === 'agachar') { if (r < 0 && this.sobe > 0) r = 0; if (this.peso.parte > 1) { const x = q.carga_andar * (this.peso.parte - 1); r += x; this.culpar('folego', 'carga', x * dt); } } c.folego -= r * dt * (r > 0 ? this.custo : this.ganho);
    if (tipo === 'correr') { const m = dt / porMin; c.musculo.pernas.uso += m * b.musculo.corre_por_min; c.condicao = Math.min(b.condicao.max, c.condicao + m * b.condicao.sobe_min); this.culpar('folego', 'correr', dt * 0.12); this.culpar('sede', 'esforco', m * 0.02); this.culpar('fome', 'esforco', m * 0.012); } else if (tipo === 'andar') c.musculo.pernas.uso += (dt / porMin) * b.musculo.anda_por_min;
    this.metSoma += met * dt; this.metTempo += dt; this.#limiteDoFolego();
  }
  #limiteDoFolego() { const { b, c, sim } = this, q = b.folego; if (c.folego > 1) c.folego = 1; if (c.folego <= 0) { c.folego = 0; if (!c.semFolego) { c.semFolego = true; this.vigia.sujo = true; this.falar('corpo.folego.4', 'folego', 2); this.culpar('folego', this.peso.parte > 0.8 ? 'carga' : 'correr', 0.2); } } else if (c.semFolego && c.folego >= q.volta_em) { c.semFolego = false; this.vigia.sujo = true; } sim.jogador.ofegante = 1 - c.folego > q.avisa_de; const n = cortar(1 - c.folego, q.niveis); if (n !== this.nFolego) { this.nFolego = n; this.linhasSujas = true; } }
  /** Gasto pontual: folego 0 a 1, kcal. */
  gastar(folego, kcal = 0) { const { b, c } = this; if (!c.higiene) return; if (!Number.isFinite(folego) || !Number.isFinite(kcal)) throw new TypeError(`gastar pede (fôlego de 0 a 1, kcal), veio (${folego}, ${kcal})`); this.fatores(); if (folego > 0) { c.folego -= folego * this.custo; c.musculo.bracos.uso += folego * b.musculo.braco_por_folego; this.culpar('folego', 'golpe', folego); } this.kcalPontual += Math.max(0, kcal); this.#limiteDoFolego(); }
  /** Come uma parte do item (0 a 1). Quem chama gasta o item. Devolve quanto comeu de verdade: com a barriga cheia, menos. */
  comer(item, fracao = 1) { return comer(this, item, limitar(Number(fracao) || 0, 0, 1)); }
  /** litros; agua: { tratada, turva, quimica, salgada }. Devolve os litros que couberam. */
  beber(litros, agua = {}) { return beber(this, Math.max(0, Number(litros) || 0), agua || {}); }
  /** Molha a pele e a roupa. quanto 0..1. parte: 'pes' molha só da canela para baixo. */
  molhar(quanto, parte) {
    const { c, sim } = this, q = limitar(Number(quanto) || 0, 0, 1); if (!q || !c.higiene) return; const so = parte === 'pes'; c.pele = limitar(c.pele + q * (so ? 0.15 : 1), 0, 1);
    for (const p of PARTES_ROUPA) { if (so && p !== 'pes' && p !== 'pernas') continue; const it = sim.jogador.vestindo?.[p]; if (!it) continue; const veda = sim.dados.itens[it.tipo]?.etiquetas?.includes('impermeavel') && q < 0.4 ? 0.9 : 0; it.umid = limitar((it.umid || 0) + q * (1 - veda) * (so && p === 'pernas' ? 0.4 : 1), 0, 1); }
    this.culpar('molhado', 'agua', q); this.mudou();
  }
  /** Para a tela: [{ id, nome, estado, nivel: 0 a 4, tendencia: -1 melhorando | 0 | 1 piorando, frase, causa }] */
  niveis() { if (!this.c.higiene) return this.linhas; if (this.linhasSujas) this.#refazerLinhas(); return this.linhas; }
  #refazerLinhas() { this.linhasSujas = false; const c = this.c, m = medidas(this, this.m), l = []; for (const id of MEDIDAS) { const v = m[id]; if (!SEMPRE.includes(id) && !(c.banheiro && (id === 'bexiga' || id === 'intestino')) && nivelDe(this, id, v) === 0) { delete this.linhaDe[id]; continue; } l.push((this.linhaDe[id] = linha(this, id, v, this.linhaDe[id]))); } this.linhas = l; }
  /** Para a tela do corpo: { peso, kcal (energia que sobra ou falta para gastar, já com o que está na barriga), kcalHoje (comidas hoje), gasto, macros: { proteina, carboidrato, gordura, fibra (g), micronutriente (parte do dia) }, estomago 0..1, barriga: { solido, liquido, frase }, agua: { bebeu, perdeu, deve }, temperatura, molhado, sujeira, vicios, dores, ... } */
  quadro() {
    if (!this.c.higiene) return { peso: 0, kcal: 0, macros: {}, estomago: 0, temperatura: 37, molhado: 0, sujeira: 0, vicios: [] }; const agora = Math.floor(this.sim.tempo.minutos); if (this.quadroGuardado && this.quadroGuardado.minuto === agora && !this.quadroSujo) return this.quadroGuardado; this.quadroSujo = false; const { b, c, sim } = this, j = sim.jogador, e = c.estomago, h = c.hoje, n = nivelDeCalor(b.calor, c.temp, c.sente, this.febre()); const cheio = limitar((e.solido + e.liquido) / b.estomago.cheio_l, 0, 1.4), u = ultimaRefeicao(this);
    return (this.quadroGuardado = {
      minuto: agora, peso: c.peso, pesoInicial: c.pesoInicial, kcal: c.reserva - c.falta + e.kcal, kcalHoje: h.kcal, gasto: h.gasto, basal: this.basal(), macros: { proteina: h.p, carboidrato: h.c, gordura: h.g, fibra: h.fibra, micronutriente: h.micro }, carencias: { p: this.falta('p'), fibra: this.falta('fibra'), micro: this.falta('micro') },
      estomago: Math.min(1, cheio), barriga: { solido: e.solido, liquido: e.liquido, frase: t(`corpo.estomago.${cheio < 0.06 ? 0 : cheio < 0.4 ? 1 : cheio < 0.85 ? 2 : 3}`) }, agua: { bebeu: c.bebidoHoje, perdeu: h.perdeu, deve: c.sede }, temperatura: c.temp, estadoTemperatura: n <= -3 ? 'hipotermia' : n < 0 ? 'frio' : n >= 3 ? 'insolacao' : n > 0 ? 'calor' : 'confortavel', sente: c.sente, molhado: c.molhado, pele: c.pele, sujeira: sujo(b, c, j), odor: odor(this), vicios: quadroDosVicios(this), carga: { ...this.peso }, folego: c.folego, condicao: c.condicao, fumaca: this.fumaca(),
      dores: { pernas: c.musculo.pernas.dor, bracos: c.musculo.bracos.dor, costas: c.musculo.costas.dor, torax: c.musculo.costas.dor, pescoco: c.dores.pescoco.p, dente: c.dores.dente.p, colica: c.dores.colica.p }, ultimaRefeicao: u, ciclo: c.ciclo ? { dia: c.ciclo.dia + 1, protegida: agora < c.ciclo.ate } : null, banheiro: c.banheiro ? { ...c.banheiro } : null, agasalho: this.roupa.clo, lugar: { temperatura: this.meio.ar, umidade: this.meio.umid, vento: this.meio.vento },
    });
  }

  // ---- para os auxiliares e as outras equipes ------------------------------------------------------------------------
  fome() { return fomeDe(this.b, this.c); }
  falta(qual) { return this.c.higiene ? carencia(this.b, this.c, qual) : 0; }
  febre() { return this.sim.saude.febre?.() || 0; }
  /** kcal por dia parado, sem esforço nenhum. */
  basal() { const a = this.sim.jogador.aparencia; return basal({ peso: this.c.peso, altura: a.altura, idade: a.idade, sexo: a.sexo }); }
  /** 0..1 de fumaça e gás no sangue. O ar do cômodo é de ambiente.js; aqui só se lê. */
  fumaca() { return limitar(Math.max(this.c.co || 0, this.sim.jogador.saude?.fumaca || 0), 0, 1); }
  lado() { const n = nivelDeCalor(this.b.calor, this.c.temp, this.c.sente, this.febre()); return n || this.c.sente || this.c.temp - 37 || 1; }
  odor() { return this.c.higiene ? odor(this) : 0; }
  sujar(quanto, tipo) { if (this.c.higiene) { sujar(this, quanto, tipo); this.culpar('higiene', tipo === 'sangue' ? 'sangue' : tipo === 'lixo' ? 'lixo' : 'lama', quanto * 2); } }
  cafeina(dose) { tomarCafeina(this, dose); }
  alcool(dose) { tomarAlcool(this, dose); }
  /** Risco a mais de beber perto de dejeto mal descartado. */
  dejetoPerto() { return dejetoPerto(this); }
  /** Água que se perde por doença. */
  perderAgua(litros, motivo = 'diarreia') { const { c } = this; if (!c.higiene || !(litros > 0)) return; c.sede += litros; c.hoje.perdeu += litros; this.culpar('sede', motivo, litros * 1.5); }
  /** Dor que não é ferida: 'pernas' | 'bracos' | 'costas' | 'pescoco' | 'dente' | 'colica'. */
  doer(id, quanto, causa) { const { b, c } = this; if (!c.higiene || !(quanto > 0)) return; const x = LADOS[id] ? c.musculo[id] : c.dores[id]; if (!x) return; if (LADOS[id]) x.dor = Math.min(b.musculo.max, 1 - (1 - x.dor) * (1 - quanto)); else x.p = Math.min(0.9, 1 - (1 - x.p) * (1 - quanto)); x.causa = causa || x.causa; this.mudou(); }
  aliviarDores(parte) { const { c } = this; for (const k in c.musculo) { c.musculo[k].dor *= 1 - parte; c.musculo[k].dano *= 1 - parte * 0.3; c.musculo[k].meio *= 1 - parte * 0.3; } c.dores.pescoco.p *= 1 - parte; c.dores.colica.p *= 1 - parte; }
  /** A pior dor do corpo que não é ferida, 0..1. */
  dorDoCorpo() { const { c } = this; if (!c.higiene) return 0; const m = c.musculo, d = c.dores; return Math.max(m.pernas.dor, m.bracos.dor, m.costas.dor, d.pescoco.p, d.dente.p, d.colica.p); }
  vomitar(forca = 0.6, motivo = 'enjoo') {
    const { c, sim } = this, e = c.estomago, j = sim.jogador; if (!c.higiene || e.solido + e.liquido < 0.05) return; const fica = 1 - limitar(forca, 0, 1); this.perderAgua(e.liquido * (1 - fica) * 0.5 + 0.1, 'vomito'); for (const k of ['solido', 'liquido', 'kcal', 'p', 'c', 'g', 'fibra', 'micro']) e[k] *= fica;
    sim.acoes.cancelar('vomito'); if (j.dormindo) sim.sono.acordar?.('enjoo'); if (!j.dormindo && j.vivo) j.fazer('engasgar', 2.2); sim.som.emitir({ tipo: 'tosse', x: j.x, z: j.z, k: j.k, fonte: j }); sujar(this, 0.06); sim.mente.abalar({ estresse: 0.04, motivo: t('corpo.causa.vomito') }); this.falar(temTexto(`corpo.vomito.${motivo}`) ? `corpo.vomito.${motivo}` : 'corpo.vomito.enjoo', 'vomito', 3); sim.eventos.emitir('vomitou', { ser: j, motivo });
  }
  /** Tira a peça de onde estiver no jogador (mão, corpo, bolso, bolsa) sem destruir. */
  tirarDoJogador(item) {
    const j = this.sim.jogador; let achou = false; for (const m of ['dir', 'esq']) if (j.maos[m] === item) { j.maos[m] = null; achou = true; } for (const p in j.vestindo) if (j.vestindo[p] === item) { j.vestindo[p] = null; achou = true; } if (achou) return true;
    const tirar = (l) => { if (!l) return false; const i = l.indexOf(item); if (i >= 0) { l.splice(i, 1); return true; } for (const f of l) if (f.itens && tirar(f.itens)) return true; return false; }; if (tirar(j.bolsos.itens)) return true; for (const p in j.vestindo) if (j.vestindo[p]?.itens && tirar(j.vestindo[p].itens)) return true; for (const m of ['dir', 'esq']) if (j.maos[m]?.itens && tirar(j.maos[m].itens)) return true; return false;
  }
  nivelDe(id, v) { return nivelDe(this, id, v); }
  mudou() { this.vigia.sujo = true; this.linhasSujas = true; this.quadroSujo = true; }
  /** Guarda por que uma coisa piorou, para a tela contar. */
  culpar(assunto, motivo, peso) { const p = this.c.porque; if (!p) return; const a = (p[assunto] ??= {}); a[motivo] = Math.min(this.b.porque.maximo, (a[motivo] || 0) + peso); }
  /** t() com a concordância de quem fala: {o} vira "a" ou "o". */
  diz(chave, valores) { const o = this.sim.jogador.aparencia?.sexo === 'f' ? 'a' : 'o'; return t(chave, valores ? { o, ...valores } : { o }); }
  /** A variação do texto que cabe a este começo: abrir o jogo de novo mostra a mesma frase. */
  sorteada(chave, desde) { return escolher(chave, mistura('corpo', chave, desde)).replaceAll('{o}', this.sim.jogador.aparencia?.sexo === 'f' ? 'a' : 'o'); }
  fixa(chave) { return (this.fixas[chave] ??= this.sorteada(chave, Math.floor(this.sim.tempo.minutos / 300))); }
  tendenciaDe(id, v, nivel) { const a = this.c.media[id]; if (a === undefined) return 0; const d = v - a; return d > this.b.tendencia.folga ? 1 : d < -this.b.tendencia.folga && (nivel || d < 0) ? -1 : 0; }

  // ---- fala --------------------------------------------------------------------------------------------------------
  /** Pensamento em primeira pessoa. prioridade 1 espera a vez, 2 passa na frente, 3 sai agora. Devolve se foi aceita. */
  falar(chave, assunto, prioridade = 1, valores) {
    const j = this.sim.jogador, q = this.b.frases, agora = this.sim.tempo.minutos; if (j.dormindo || !j.vivo || j.desmaiado) return false; const u = this.ditas[assunto]; const vezes = q.vezes[assunto] || 1, descanso = prioridade >= 3 ? 0 : (prioridade === 2 ? q.repete_min / 3 : q.repete_min) * vezes; if (u && agora - u.m < descanso && !(prioridade > u.p && chave !== u.k)) return false; if (u && u.k === chave && agora - u.m < 1) return false;
    this.ditas[assunto] = { m: agora, p: prioridade, k: chave }; if (prioridade >= 3 || agora - this.falouEm >= q.espera_min) { this.#dizer(chave, valores); return true; } const velha = this.fila.findIndex((f) => f.a === assunto); if (velha >= 0) this.fila.splice(velha, 1); if (this.fila.length >= q.fila) { const i = this.fila.findIndex((f) => f.p < prioridade); if (i < 0) return false; this.fila.splice(i, 1); } this.fila.push({ a: assunto, k: chave, v: valores, p: prioridade, m: agora }); this.fila.sort((a, b) => b.p - a.p); return true;
  }
  #dizer(chave, valores) { this.falouEm = this.sim.tempo.minutos; const texto = this.diz(chave, valores); this.sim.eventos.emitir('frase', { texto, tom: 'corpo', chave }); }
  /** Aviso que ficou na fila e já não vale: bebeu, comeu, chegou perto do fogo. */
  #passou(f) { const n = Number(f.k.slice(-1)); return n > 0 && this.m[f.a] !== undefined && f.k.startsWith('corpo.') && nivelDe(this, f.a, this.m[f.a]) < n; }
  #andarFila(agora) { const q = this.b.frases; while (this.fila.length && agora - this.fila[0].m > q.vale_min) this.fila.shift(); while (this.fila.length && agora - this.falouEm >= q.espera_min && !this.sim.jogador.dormindo) { const f = this.fila.shift(); if (this.#passou(f)) continue; this.#dizer(f.k, f.v); return; } }

  // ---- tempo -------------------------------------------------------------------------------------------------------
  passo(dt) { const j = this.sim.jogador; if (j.vivo && j.ofegante && !j.dormindo && !j.desmaiado) { this.ofega = (this.ofega ?? 0) - dt; if (this.ofega <= 0) { this.ofega = this.b.folego.ofega_s; if (this.efeito('tosse') > 0.3) this.falar('corpo.folego.asma', 'folego', 1); } } }
  minuto(m) {
    const { b, c, sim } = this, j = sim.jogador; if (!c.higiene) return; if (m % b.higiene.varal.cada_min === 0) this.#varais(m); if (!j.vivo) return; const dormindo = j.dormindo, parado = dormindo || j.desmaiado; const u = meio(sim, b.calor, j.x, j.z, j.k, this.meio);
    let met = this.metTempo > 0 ? this.metSoma / this.metTempo : parado ? b.energia.met.dormindo : j.veiculo ? b.energia.met.dirigindo : b.energia.met.parado; if (parado) met = b.energia.met.dormindo; this.metSoma = this.metTempo = 0; this.met = met;
    // água e temperatura
    const pisa = sim.mundo.piso(j.x, j.z, j.k); if (!j.veiculo && (pisa === PISO.agua_rasa || pisa === PISO.agua_funda)) { const funda = pisa === PISO.agua_funda; this.molhar(funda ? b.calor.agua.funda : b.calor.agua.rasa, funda ? null : 'pes'); }
    minutoDaUmidade(sim, b.calor, c, u, j.vestindo, met); const r = agasalho(sim, b.calor, j.vestindo, c.pele, this.roupa); c.molhado = r.molhado; j.aparencia.molhado = Math.round(Math.max(r.molhado, c.pele) * 50) / 50; if (u.chuva > 0.05) this.culpar('molhado', 'chuva', u.chuva * 0.1);
    const febre = this.febre(), cama = sim.sono.leito?.() || null; const s = balanco(b.calor, u, r, met, { coberta: cama?.coberta || 0, deitado: !!cama, chaoFrio: !!cama?.chao, calorTraco: this.efeito('calor'), frioTraco: this.efeito('frio') }, this.saldo); c.sente = misturar(c.sente, s.sente, 0.2);
    const treme = minutoDaTemperatura(b.calor, c, s, 37 + febre * b.calor.febre_soma + c.sente * b.calor.desloca, this.efeito('frio'), this.efeito('calor')); this.#porQueCalor(u, r, s, met, febre); const suor = Math.min(s.suor, s.suorMax) * b.sede.suor_l_por_w * Math.max(0.4, 1 + this.efeito('suor') * 0.4);
    // comida
    const d = digerir(b, c); const gasto = ((this.basal() * met) / 1440 + treme * b.calor.kcal_por_w + this.kcalPontual) * this.opcao('fome') * Math.max(0.3, 1 + this.#fomeDoTraco()); this.kcalPontual = 0; energia(b, c, d.kcal, gasto); c.hoje.gasto += gasto; if (treme > 20) { this.culpar('fome', 'frio', 0.004); if (m % 15 === 0 && !dormindo && !sim.acoes.atual && j.vel < 0.1 && !j.sentado) j.fazer('tremer', 1.4); } if (m % 60 === 0) j.aparencia.massa = Math.round((c.peso / (b.energia.imc * j.aparencia.altura ** 2)) * 200) / 200;
    // sede
    const seco = limitar((b.sede.ar_seco[0] - u.umid) / (b.sede.ar_seco[0] - b.sede.ar_seco[1]), 0, 1); const perde = ((b.sede.litros_dia / 1440) * (1 + b.sede.ar_seco_soma * seco) * (1 + febre * b.sede.febre_por_grau) + suor) * this.opcao('sede') * Math.max(0.4, 1 + this.efeito('sede')); c.sede = Math.max(b.sede.sobra_l, c.sede + perde - d.agua); c.hoje.perdeu += perde; c.hoje.suor += suor; if (c.banheiro) { const w = b.banheiro; const x = c.banheiro, sai = (x.rim || 0) / w.rim_demora_min; x.rim = (x.rim || 0) - sai + d.agua * (c.sede < w.sobra_de ? w.agua_vira : w.agua_vira_seco); x.bexiga += (sai + w.rim_l_min * (dormindo ? w.rim_dormindo : 1) * limitar(1.2 - c.sede / b.sede.niveis[1], 0.3, 1)) / w.bexiga_l; c.banheiro.intestino += d.solido * b.banheiro.intestino_por_l * (1 - b.banheiro.fibra_ajuda * this.falta('fibra')); }
    if (seco > 0.15) this.culpar('sede', 'seco', seco * 0.003); if (suor > 0.0006) { this.culpar('sede', met > 2.4 ? 'esforco' : 'calor', suor * 1.4); this.culpar('higiene', 'suor', suor); c.pele = Math.min(1, c.pele + suor * b.calor.suor_na_pele); } if (febre > 0.4) this.culpar('sede', 'febre', febre * 0.002);
    minutoDaHigiene(this, m, suor); minutoDosVicios(this, m); this.#musculos(met, dormindo); if (parado) { c.folego = Math.min(1, c.folego + 0.2 * this.ganho); if (c.folego >= b.folego.volta_em) c.semFolego = false; j.ofegante = false; } if (m % 60 === 0) riscoDoDejeto(this, m);
    this.#fim(m, febre); if (!j.vivo) return; this.#desgastar(m, dormindo); this.mudou(); this.#acompanhar(m, dormindo); this.#andarFila(m); if (m % 1440 === 0) this.#virarDia();
  }
  /** Só ofício e traço: altura, peso e idade já estão na conta de Mifflin-St Jeor. */
  #fomeDoTraco() { const { dados, jogador: j } = this.sim; let v = dados.profissoes[j.profissao]?.efeitos?.fome || 0; for (let i = 0; i < j.tracos.length; i++) v += dados.tracos[j.tracos[i]]?.efeitos?.fome || 0; return v; }
  #porQueCalor(u, r, s, met, febre) {
    const { c, b } = this, p = c.porque; const f = (p.frio ??= {}), q = (p.calor ??= {}); for (const k in f) f[k] = 0; for (const k in q) q[k] = 0; if (s.sente < -0.08) { f.roupa = r.molhado * 1.6; f.vento = u.vento * 1.1; f.chuva = u.chuva; f.ar = limitar((19 - u.ar) / 12, 0, 1.5); f.pouca = r.clo < 0.45 ? 0.5 : 0; } else if (s.sente > 0.08) { q.sol = u.sol * (r.sombra ? 0.5 : 1); q.ar = limitar((u.ar - 26) / 8, 0, 1.5); q.abafado = u.umid > 0.7 && u.ar > 24 ? (u.umid - 0.6) * 2.5 : 0; q.esforco = limitar((met - 2) / 3, 0, 1.2); q.roupa = r.clo > 1.1 ? 0.6 : 0; q.fogo = limitar(u.fogo / 90, 0, 1.4); q.febre = febre * 0.4; }
    if (c.temp - 37 > 0.8 && febre > 0.4) q.febre = 1; if (b.calor.clo_base > r.clo) f.pouca = 1;
  }
  #musculos(met, dormindo) {
    const { b, c, sim } = this, q = b.musculo, k = 1 / 60; const p = this.peso.parte; if (p > q.carga_de && !dormindo && !sim.jogador.sentado && !sim.jogador.veiculo) c.musculo.costas.uso += q.carga_por_min * ((p - q.carga_de) / (1 - q.carga_de)) * (sim.jogador.vel > 0.1 ? 1.5 : 0.7) * (1 + this.efeito('dor_costas')) * (1 + this.peso.torto * b.carga.torto_soma); if (met >= b.energia.met.trabalho * 0.7 && sim.acoes.atual) { c.musculo.bracos.uso += 0.02; c.musculo.costas.uso += 0.014 * (1 + Math.max(0, this.efeito('dor_costas'))); }
    const descansa = dormindo ? q.dorme_ajuda : sim.jogador.sentado ? b.descanso.musculo : 1;
    for (const id in c.musculo) { const x = c.musculo[id], livre = q.livre_dia[id] * (1 + q.folga_condicao * c.condicao); if (x.uso > livre) { x.dano = Math.min(1.2, x.dano + (x.uso - livre) * q.por_unidade); x.uso = livre; x.causa = id === 'costas' ? 'peso' : id === 'pernas' ? 'andei' : 'trabalho'; } x.uso = Math.max(0, x.uso - livre / 1440); if (x.dano > 0 || x.meio > 0) { const lento = 1 - Math.exp(-k / q.vira_dor_h), v = x.dano * lento, w = x.meio * lento; x.dano = x.dano < 0.0005 ? 0 : x.dano - v; x.meio = x.meio + v - w < 0.0005 ? 0 : x.meio + v - w; x.dor = Math.min(q.max, x.dor + w * q.quanto_doi * (1 - x.dor)); } if (x.dor > 0) { x.dor *= Math.exp((-k * descansa) / q.some_h); if (x.dor < 0.004 && !x.dano && !x.meio) { x.dor = 0; x.causa = null; } } }
    const d = c.dores; d.pescoco.p *= Math.exp(-k / q.desce_dor_pescoco_h); if (d.pescoco.p < 0.01) d.pescoco.p = 0; d.dente.p *= Math.exp(-k / q.desce_dor_dente_h); if (d.dente.p < 0.03) d.dente.p = 0; if (!c.ciclo) d.colica.p *= Math.exp(-k / q.desce_colica_h); if (d.colica.p < 0.01) d.colica.p = 0; c.condicao = Math.max(0.05, c.condicao - b.condicao.desce_dia / 1440);
  }
  /** O corpo desiste: sede, fome, frio, calor. Sempre com aviso muito antes. */
  #fim(m, febre) {
    const { b, c, sim } = this, j = sim.jogador, s = this.sorte(); let causa = null; if (c.sede >= b.sede.morre_l) causa = 'sede'; else if (c.peso <= c.pesoInicial * b.energia.morre_peso) causa = 'fome'; else if (c.temp <= b.calor.morre_frio) causa = 'frio'; else if (c.temp - febre * 0.5 >= b.calor.morre_calor) causa = 'calor'; if (causa) { sim.saude.matar(j, t(`corpo.morte.${causa}`)); return; }
    if (j.desmaiado || j.dormindo) return; const p = c.sede >= b.sede.desmaia_l ? 0.012 : c.temp < 31.5 ? 0.03 : c.temp - febre > 41 ? 0.03 : 0; if (p && s.chance(p)) sim.saude.desmaiar?.(j, s.entre(6, 25), 'fraqueza');
  }
  #desgastar(m, dormindo) { const { b, c, sim } = this; if (dormindo || m % 30) return; const f = this.m.fome ?? 0, nf = nivelDe(this, 'fome', f), ns = nivelDe(this, 'sede', 0); if (nf >= 2) sim.mente.abalar({ estresse: 0.006 * (nf - 1), tristeza: 0.004 * (nf - 1), motivo: t('corpo.causa.fome') }); if (ns >= 2) sim.mente.abalar({ estresse: 0.008 * (ns - 1), motivo: t('corpo.causa.sede') }); const temp = nivelDe(this, 'temperatura', 0); if (temp >= 2) sim.mente.abalar({ estresse: 0.006 * (temp - 1), motivo: t(this.lado() < 0 ? 'corpo.causa.frio' : 'corpo.causa.calor') }); if (c.molhado > 0.5) sim.mente.abalar({ estresse: 0.005, motivo: t('corpo.causa.molhado') }); const d = this.dorDoCorpo(); if (d > b.dor_niveis[2]) sim.mente.abalar({ estresse: 0.004, motivo: t('corpo.causa.dor') }); }
  /** Tendência, primeiras vezes e bocejo. */
  #acompanhar(m, dormindo) {
    const { b, c, sim } = this, v = medidas(this, this.m), k = 1 - 0.5 ** (1 / b.tendencia.meia_vida_min), cai = 0.5 ** (1 / 60 / b.porque.meia_vida_h), rapido = 0.5 ** (1 / 25); for (const id of MEDIDAS) { const a = c.media[id]; c.media[id] = a === undefined ? v[id] : a + (v[id] - a) * k; }
    for (const a in c.porque) if (a !== 'frio' && a !== 'calor') { const q = a === 'folego' ? rapido : cai; for (const x in c.porque[a]) { c.porque[a][x] *= q; if (c.porque[a][x] < 0.002) delete c.porque[a][x]; } } if (m % 300 === 0) this.fixas = {};
    if (dormindo || sim.jogador.desmaiado) return; for (const id of MEDIDAS) { if (id === 'folego') continue; const n = nivelDe(this, id, v[id]), antes = c.visto[id] || 0, u = this.ditas[id]; const lembra = n >= 3 && n === antes && b.frases.lembra.includes(id) && u && m - u.m >= b.frases.lembra_min / (n - 2);
      if (n > antes || lembra) { const lado = id === 'temperatura' ? (this.lado() < 0 ? 'frio' : 'calor') : id; if (temTexto(`corpo.${lado}.${n}`)) this.falar(`corpo.${lado}.${n}`, id, n >= 3 ? 2 : 1); }
      if (n >= antes) { c.visto[id] = n; delete c.caiu[id]; } else if (m - (c.caiu[id] ??= m) >= b.frases.volta_min) { c.visto[id] = n; delete c.caiu[id]; } }
    if ((v.sono * 100) >= b.sono.niveis[0] && m - (c.bocejou ?? -99) > b.bocejo.espera_min && this.sorte().chance(b.bocejo.por_min * (1 + v.sono))) this.bocejar(m);
  }
  bocejar(m = Math.floor(this.sim.tempo.minutos)) { const { b, c, sim } = this, j = sim.jogador; c.bocejou = m; if (sim.acoes.atual || j.vel > 0.1 || j.sentado || j.agarrado || j.pose.dur > 0) { sim.som.emitir({ tipo: 'bocejo', x: j.x, z: j.z, k: j.k, fonte: j, alcance: b.bocejo.alcance }); return; } j.fazer('bocejar', b.bocejo.segundos); sim.som.emitir({ tipo: 'bocejo', x: j.x, z: j.z, k: j.k, fonte: j, alcance: b.bocejo.alcance }); }
  #virarDia() { const { c } = this; c.ontem = { ...c.hoje, bebeu: c.bebidoHoje }; for (const k in c.hoje) c.hoje[k] = 0; c.bebidoHoje = 0; this.quadroSujo = true; }
  #varais(m) { for (const [id, antes] of this.varais) { const o = this.sim.mundo.objetos.get(id); if (!o) continue; if (!o.roupa?.length) { this.varais.delete(id); continue; } this.varais.set(id, m); if (secarVaral(this, o, limitar(m - antes, 1, 2880), m) && Math.hypot(o.x - this.sim.jogador.x, o.z - this.sim.jogador.z) < 14) this.falar('corpo.varal.pronta', 'varal', 1); } }

  // ---- salvar ------------------------------------------------------------------------------------------------------
  salvar() { const { metSoma, metTempo, kcalPontual, sobe, falouEm } = this; return { v: 1, varais: [...this.varais], ditas: this.ditas, fila: this.fila, falouEm, metSoma, metTempo, kcalPontual, sobe, ofega: this.ofega ?? 0, meio: { ar: this.meio.ar, umid: this.meio.umid }, linhas: Object.fromEntries(Object.entries(this.linhaDe).filter(([id, l]) => id !== 'sono' && l.lado).map(([id, l]) => [id, [l.nivel, l.lado, l.desde, l.em]])) }; }
  carregar(d) {
    const { b, sim } = this, j = sim.jogador; if (!j.corpo?.higiene) this.nascer(j); const c = j.corpo; for (const [k, a, z, p] of [['peso', 20, 260, 65], ['pesoInicial', 25, 260, 65], ['folego', 0, 1, 1], ['condicao', 0, 1, 0.35], ['reserva', 0, b.energia.reserva_max, 1000], ['falta', 0, 1e6, 0], ['sede', -1, 20, 0.5], ['bebidoHoje', 0, 40, 0], ['temp', 24, 44, 37], ['sente', -1, 1, 0], ['pele', 0, 1, 0], ['molhado', 0, 1, 0], ['co', 0, 1, 0]]) c[k] = num(c[k], a, z, p);
    c.dores = objeto(c.dores); for (const k of ['dente', 'colica', 'pescoco']) { const x = (c.dores[k] = objeto(c.dores[k])); x.p = num(x.p, 0, 0.9, 0); x.causa ??= null; }
    c.estomago = { ...estomagoVazio(), ...objeto(c.estomago) }; for (const k in c.estomago) c.estomago[k] = num(c.estomago[k], 0, 1e4, 0); c.vicio = Object.assign(semVicio(), objeto(c.vicio)); c.refeicoes = (Array.isArray(c.refeicoes) ? c.refeicoes : []).filter((r) => r && Array.isArray(r.tipos) && Number.isFinite(r.m)); c.media = objeto(c.media); c.visto = objeto(c.visto); c.caiu = objeto(c.caiu); c.porque = objeto(c.porque); c.dejetos = Array.isArray(c.dejetos) ? c.dejetos : []; if (sim.opcoes.banheiro && !c.banheiro) c.banheiro = { bexiga: 0.1, intestino: 0.2 }; if (!sim.opcoes.banheiro) c.banheiro = null;
    this.varais = new Map((Array.isArray(d?.varais) ? d.varais : []).filter((x) => Array.isArray(x) && typeof x[0] === 'string')); this.ditas = objeto(d?.ditas); this.fila = Array.isArray(d?.fila) ? d.fila : []; this.falouEm = num(d?.falouEm, -1e12, 1e12, -1e9); this.metSoma = num(d?.metSoma, 0, 1e6, 0); this.metTempo = num(d?.metTempo, 0, 1e6, 0); this.kcalPontual = num(d?.kcalPontual, 0, 1e5, 0); this.sobe = num(d?.sobe, 0, 10, 0); this.ofega = num(d?.ofega, -10, 60, 0); this.yAntes = null; this.fixas = {}; meio(sim, b.calor, j.x, j.z, j.k, this.meio); agasalho(sim, b.calor, j.vestindo, c.pele, this.roupa); this.#pesar(); this.mudou();
    this.linhaDe = Object.fromEntries(Object.entries(objeto(d?.linhas)).filter(([, l]) => Array.isArray(l) && Number.isFinite(l[2]) && Number.isFinite(l[3])).map(([id, [nivel, lado, desde, em]]) => [id, { nivel, lado, desde, em, guardada: true }]));
  }
}
