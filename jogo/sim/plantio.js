// Solo, água, estação, luz, praga e colheita. A planta vive de hora em hora quando está por perto e, quando a pessoa
// volta depois de dias fora, a conta é refeita com o tempo que fez na região nesse intervalo.
import { Sistema } from './sistema.js';
import { limitar, degrauSuave } from '../core/contas.js';
import { mistura, Sorteio } from '../core/sementes.js';
import { PISOS } from '../world/tabelas.js';
import { t } from '../core/texto.js';
import { Mato } from './mato.js';
import { registrarPlantio } from './plantio_comandos.js';

export const MACROS = ['planalto', 'serra', 'litoral'];
const REF = { planalto: [1024, 2048], serra: [2816, 2048], litoral: [4864, 2048] };
/** 0 semeado, 1 broto, 2 nova, 3 formada, 4 florindo, 5 madura, 6 passada, 7 morta */
export const ESTAGIOS = ['semeado', 'broto', 'nova', 'formada', 'florindo', 'madura', 'passada', 'morta'];
const HORA = 60, DIA = 1440;
const trapezio = (v, a, b, c, d) => (v <= a || v >= d ? 0 : v < b ? (v - a) / (b - a) : v > c ? (d - v) / (d - c) : 1);

export class Plantio extends Sistema {
  constructor(sim) {
    super(sim); this.b = sim.dados['balance/criaturas'].plantio;
    this.mato = new Mato(sim);
    /** id → objeto de cultivo (canteiro, pneu, balde) no mapa carregado */ this.canteiros = new Map();
    /** Resumo do tempo por dia e região, para refazer a conta de quem ficou sozinho. */ this.tempoPassado = { planalto: [], serra: [], litoral: [] }; this.correndo = {};
    this.gravados = new WeakSet(); this.amb = { temp: 24, umid: 0.5, chuva: 0, sol: 0.5, vento: 0.2, coberto: false, laje: false, mes: 1, macro: 'planalto', viz: null };
    this.semente = {}; for (const [id, c] of Object.entries(sim.dados.cultivos)) for (const s of c.sementes || []) this.semente[s] ??= id;
  }
  comecar() { this.mato.comecar(); }
  dia() { this.mato.dia(); }
  ligar() {
    const e = this.sim.eventos; this.mato.ligar();
    e.em('setor:entrou', ({ setor }) => { for (const id of setor.ids) { const o = this.sim.mundo.objetos.get(id); if (o && this.serve(o)) this.#chegou(o); } });
    e.em('objeto:novo', ({ obj }) => { if (this.serve(obj)) { this.canteiros.set(obj.id, obj); this.#doMapa(obj); this.#garantir(obj); } });
    e.em('objeto:saiu', ({ obj }) => this.canteiros.delete(obj.id));
    e.em('setor:saindo', ({ setor }) => { for (const id of setor.ids) this.canteiros.delete(id); });
    registrarPlantio(this.sim, this);
  }
  serve(o) { return !!this.sim.dados.moveis[o.tipo]?.marcas?.includes('cultivo'); }
  recipiente(o) { return this.b.recipientes[o.tipo] || this.b.recipientes.horta_canteiro; }
  cultivo(id) { return this.sim.dados.cultivos[id]; }
  /** Quantas vezes mais rápido que na vida real. Opção de mundo: tempo_cultivo (1 é o normal, 2 é o dobro da pressa). */
  get pressa() { return this.b.pressa * limitar(this.sim.opcoes.tempo_cultivo ?? 1, 0.1, 20); }
  /** Dias de jogo até o ponto de colheita, em condição boa. */
  diasDe(id) { return this.cultivo(id).dias / this.pressa; }

  // ---- chão ------------------------------------------------------------------------------------------------------------
  terraDe(piso) { return this.b.pisos[PISOS[piso]] || null; }
  soloNovo(terra) { const s = this.b.terras[terra]; return { terra, umid: s.umid, nutri: s.nutri, acidez: s.acidez, calcario: 0, mato: 0, palha: 0, ultimo: null, repetiu: 0 }; }
  #garantir(o) {
    if (o.solo) return o; const m = this.sim.mundo; const piso = this.terraDe(m.piso(o.x, o.z, o.k)); const terra = o.tipo === 'horta_canteiro' && o.k <= 0 && piso ? piso : 'substrato';
    o.solo = this.soloNovo(terra); o.visto = this.sim.tempo.minutos; return o;
  }
  /** O mapa escreve canteiro de jeito simples: { cultura, morta } ou { planta: 'couve', estado: 'viva' }. Vira planta de verdade aqui. */
  #doMapa(o) { const nome = typeof o.planta === 'string' ? o.planta : o.cultura; if (typeof o.planta === 'string') delete o.planta; if (o.solo) return null; const r = { cultura: this.cultivo(nome) ? nome : null, morta: o.morta === true || o.estado === 'morta', viva: o.morta === false || o.estado === 'viva' }; delete o.cultura; delete o.morta; delete o.estado; return r; }
  /** Horta que já estava no mapa: alguém plantou e não voltou. */
  #abandonada(o, veio) {
    const s = new Sorteio(mistura(this.sim.semente, 'horta', o.id)), b = this.b.abandonada; const dias = this.sim.tempo.dia; if (!veio?.cultura && !veio?.viva && s.chance(veio?.morta ? b.vazio * 0.5 : b.vazio)) { o.solo.mato = s.entre(0.3, 1); return; }
    const pode = Object.entries(this.sim.dados.cultivos).filter(([, c]) => c.recipientes.includes(this.recipiente(o).tipo)); const dela = veio?.cultura && this.cultivo(veio.cultura); const [id, c] = dela ? [veio.cultura, dela] : s.um(pode); this.#semear(o, id, s.inteiro(1, 1e9)); const p = o.planta; p.parte = s.entre(0.2, 1.1); p.vigor = p.parte * s.entre(0.4, 0.8); p.saude = s.entre(0.3, 0.8); o.solo.mato = s.entre(0.4, 1); o.solo.umid = s.entre(0.05, 0.5);
    const resiste = 1 - c.agua.seca * 1.6; if (veio?.viva) { p.saude = s.entre(0.55, 0.9); o.solo.umid = s.entre(0.3, 0.6); } else if (veio?.morta || s.chance(limitar(b.morta + dias * b.morta_por_dia, 0, 0.9) * (1.2 - resiste))) { p.morta = true; p.causa = 'seca'; p.saude = 0; } this.#estagio(o);
  }
  #chegou(o) {
    this.canteiros.set(o.id, o); const veio = this.#doMapa(o); if (!o.solo) { this.#garantir(o); if (!o.planta && !this.sim.carregando) this.#abandonada(o, veio); this.#espelhar(o); return; }
    const agora = this.sim.tempo.minutos; if (agora - (o.visto ?? agora) >= HORA) this.recuperar(o, agora);
  }
  // ---- o tempo que passou --------------------------------------------------------------------------------------------
  /** Refaz os dias em que ninguém olhou, com o tempo que fez na região. */
  recuperar(o, agora = this.sim.tempo.minutos) {
    let m = o.visto ?? agora; const a = this.#ambiente(o), macro = a.macro, passo = this.b.passo_fora_h; a.viz = this.#vizinhanca(o); const cercado = o.planta && !o.planta.morta ? this.cercado(o) : true; let dia = -1, w = null;
    while (agora - m >= HORA) {
      const h = Math.min(passo, (agora - m) / HORA); const d = Math.floor(m / DIA) + 1; if (d !== dia) { dia = d; w = this.#tempoDoDia(macro, d); if (!cercado && o.planta && !o.planta.morta) this.#visitaDeBicho(o, d); }
      a.temp = w.temp; a.umid = w.umid; a.chuva = w.chuva; a.sol = w.sol; a.vento = w.vento; a.mes = w.mes; this.crescer(o, h, a, m); m += h * HORA;
    }
    o.visto = m; this.#espelhar(o, true);
  }
  #tempoDoDia(macro, dia) {
    const l = this.tempoPassado[macro]; for (let i = l.length - 1; i >= 0; i--) if (l[i].dia <= dia) return l[i]; if (l.length) return l[0];
    const c = this.sim.clima.agora(...REF[macro]); return { dia, temp: c.temp, umid: c.umidade, chuva: c.chuva, sol: 0.55, vento: c.vento?.forca ?? 0.2, mes: this.sim.tempo.data.mes };
  }
  /** Anota o tempo desta hora em cada região; de dia em dia vira um resumo. */
  #anotarTempo() {
    const { clima, tempo } = this.sim; const h = tempo.hora;
    for (const macro of MACROS) {
      const c = clima.agora(REF[macro][0], REF[macro][1]); const r = (this.correndo[macro] ??= { n: 0, temp: 0, umid: 0, chuva: 0, sol: 0, nSol: 0, vento: 0 });
      r.n++; r.temp += c.temp; r.umid += c.umidade; r.chuva += c.chuva; r.vento += c.vento?.forca ?? 0; if (h >= 6 && h < 18) { r.sol += c.sol; r.nSol++; }
      if (r.n >= 24 || h < 1) { const l = this.tempoPassado[macro]; l.push({ dia: Math.max(1, tempo.dia - (h < 1 ? 1 : 0)), temp: r.temp / r.n, umid: r.umid / r.n, chuva: r.chuva / r.n, sol: r.nSol ? r.sol / r.nSol : 0.5, vento: r.vento / r.n, mes: tempo.data.mes }); if (l.length > this.b.memoria_tempo_dias) l.shift(); delete this.correndo[macro]; }
    }
  }
  /** Luz média das últimas horas de sol daquela região (a planta não para de crescer porque anoiteceu). */
  #luzDoDia(macro) { const l = this.tempoPassado[macro], r = this.correndo[macro]; const ontem = l.length ? l[l.length - 1].sol : 0.6; return r?.nSol > 3 ? (ontem + r.sol / r.nSol) / 2 : ontem; }
  #ambiente(o) { const { mundo, clima, tempo } = this.sim, a = this.amb; a.macro = clima.macro(o.x); a.coberto = mundo.coberto(o.x, o.z, o.k); a.laje = o.k > 0; a.mes = tempo.data.mes; a.cova = this.#pertoDeCova(o); a.viz = null; return a; }
  #pertoDeCova(o) { return this.sim.mundo.objetosPerto(o.x + 0.5, o.z + 0.5, 1.6, o.k).some((q) => q.tipo === 'cova' || q.tipo === 'corpo'); }

  hora() {
    this.#anotarTempo(); if (!this.canteiros.size) return; const { clima, tempo } = this.sim;
    for (const o of this.canteiros.values()) {
      if (!o.solo) this.#garantir(o); const h = (tempo.minutos - (o.visto ?? tempo.minutos)) / HORA; if (h < 0.5) continue; if (h > 3) { this.recuperar(o); continue; }
      const a = this.#ambiente(o), c = clima.agora(o.x + 0.5, o.z + 0.5); a.temp = c.temp; a.umid = c.umidade; a.chuva = c.chuva; a.vento = c.vento?.forca ?? 0; a.sol = this.#luzDoDia(a.macro); a.viz = this.#vizinhanca(o);
      this.crescer(o, h, a, tempo.minutos); o.visto = tempo.minutos; this.#espelhar(o);
    }
  }
  /** Quem está ao redor: aperto, sombra, cheiro que espanta, feijão que aduba e doença que pega. */
  #vizinhanca(o) {
    const v = (this.viz ??= { sombra: 0, iguais: 0, aperto: 0, espanta: false, feijao: false, cobre: false, contagio: null, galinha: false, sapo: false }); v.sombra = v.iguais = v.aperto = 0; v.espanta = v.feijao = v.cobre = v.galinha = v.sapo = false; v.contagio = null; const eu = o.planta?.cultivo, alto = eu ? this.cultivo(eu).porte_m : 0;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      if (!a && !b) continue; for (const q of this.sim.mundo.objetosEm(o.x + a, o.z + b, o.k)) {
        const p = q.planta; if (p?.cultivo && !p.morta && this.serve(q)) { const c = this.cultivo(p.cultivo), grande = Math.min(1, p.parte); if (c.porte_m > alto * 0.8) v.sombra += c.sombra * grande * 0.5; if (p.cultivo === eu) v.iguais++; if (c.espaco) v.aperto += 0.5 * grande; if (c.espanta && p.parte > 0.3) v.espanta = true; if (c.solo.fome < 0) v.feijao = true; if (c.cobre_chao && p.parte > 0.4) v.cobre = true; if (p.doenca && p.cultivo === eu && (!v.contagio || p.doenca.n > v.contagio.n)) v.contagio = p.doenca; }
        else if (this.sim.dados.moveis[q.tipo].marcas?.includes('arvore')) v.sombra += 0.35;
      }
    }
    if (eu && this.cultivo(eu).espaco) v.aperto += v.iguais * 0.12; const bichos = this.sim.animais?.lista; if (bichos) for (const s of bichos) { if (s.especie !== 'galinha' && s.especie !== 'sapo') continue; if (Math.abs(s.x - o.x) < 9 && Math.abs(s.z - o.z) < 9) v[s.especie] = true; }
    v.sombra = Math.min(0.85, v.sombra); return v;
  }

  // ---- a conta ---------------------------------------------------------------------------------------------------------
  /** Avança o solo e a planta h horas. Mesmo resultado para a mesma planta, no mesmo minuto e tempo: o sorteio sai da semente dela. */
  crescer(o, h, a, minuto) {
    const s = o.solo, b = this.b, rec = this.recipiente(o), p = o.planta, viva = p && !p.morta, c = viva ? this.cultivo(p.cultivo) : null, d = h / 24, v = a.viz;
    // água
    if (!a.coberto) s.umid += a.chuva * b.agua.chuva_h * h; const porte = viva ? Math.min(1, p.parte + 0.15) : 0;
    const seca = b.agua.evapora_dia * rec.seca * (0.45 + a.sol) * (1 + Math.max(0, a.temp - 22) * 0.045) * (1.3 - a.umid * 0.8) * (1 + a.vento * 0.4) * (a.laje ? b.agua.laje : 1) * (1 - 0.45 * s.palha) * (v?.cobre ? 0.7 : 1) * (a.coberto ? 0.6 : 1);
    if (s.umid > b.agua.guarda && s.terra !== 'varzea') s.umid = Math.max(b.agua.guarda, s.umid - b.agua.drena_dia * d * rec.seca); s.umid -= (seca + (viva ? c.agua.gasto_dia * porte * (0.5 + a.sol * 0.7) : 0)) * d; if (s.umid > 1) s.umid = 1; if (s.umid < 0) s.umid = 0; s.palha = Math.max(0, s.palha - d * b.agua.palha_gasta_dia);
    // calcário age devagar; mato cresce com água e luz
    if (s.calcario > 0) { const q = Math.min(s.calcario, b.calcario.age_dia * d); s.calcario -= q; s.acidez = Math.max(0.12, s.acidez - q); }
    s.mato = limitar(s.mato + b.mato.dia * d * rec.mato * (0.25 + s.umid) * (0.3 + a.sol) * (1 - 0.7 * s.palha) * (v?.cobre ? 0.4 : 1), 0, 1); if (a.cova) s.nutri = Math.min(0.95, s.nutri + b.cova_nutri_dia * d); if (v?.feijao) s.nutri = Math.min(0.8, s.nutri + b.feijao_nutri_dia * d);
    if (!viva) { if (p?.morta) { p.seca = Math.min(1, (p.seca || 0) + d * 0.2); s.nutri = Math.min(0.9, s.nutri + 0.004 * d); } return; }
    // o que ajuda e o que atrapalha hoje
    const f = this.fatores(o, a, v); p.f = f.total;
    // crescimento
    const antes = p.parte; if (p.parte < 1) { const g = (h / (c.dias * 24 / this.pressa)) * Math.pow(f.total, 0.7) * (p.ciclo ? c.dias / c.perene.dias : 1); p.parte = Math.min(1, p.parte + g); p.vigor += f.total * (p.parte - antes); s.nutri = limitar(s.nutri - c.solo.fome * (p.parte - antes) * (p.ciclo ? c.perene.dias / c.dias : 1), 0, 1); if (p.parte >= 1) p.passa = 0; } else p.passa = (p.passa || 0) + d;
    // saúde: sede, encharcado, fome de terra
    const sofre = f.agua < 0.35 ? (0.35 - f.agua) / 0.35 : 0; p.sede = sofre > 0 ? (p.sede || 0) + h : 0; const afoga = f.alagado; const frio = a.temp < c.temp.min ? 1 : 0;
    const firme = 1 - (p.mao || 0); p.saude = limitar(p.saude + d * (f.total > b.saude.limiar ? b.saude.recupera_dia * f.total : -b.saude.perde_dia * (b.saude.limiar - f.total) * firme) - d * firme * (sofre * b.saude.seca_dia * (1 + a.sol) + afoga * b.saude.alagado_dia * c.agua.sofre_alagado + frio * b.saude.frio_dia), 0, 1);
    this.#males(o, p, c, s, a, v, d, minuto);
    if (p.praga) { p.praga.n = Math.min(1, p.praga.n + d * b.praga.cresce_dia[p.praga.tipo] * (v?.galinha ? 0.25 : 1) * (v?.espanta ? 0.7 : 1)); p.saude -= d * p.praga.n * b.praga.dano_dia * firme; if (v?.galinha && p.praga.n < 0.05) p.praga = null; }
    if (p.doenca) { p.doenca.n = Math.min(1, p.doenca.n + d * b.doenca.cresce_dia * (a.umid > 0.7 ? 1.4 : 0.45)); p.saude -= d * p.doenca.n * b.doenca.dano_dia * firme; }
    if (p.saude <= 0) this.morrer(o, sofre > 0.3 ? 'seca' : afoga > 0.4 ? 'alagada' : p.doenca && p.doenca.n > 0.5 ? 'doenca' : p.praga && p.praga.n > 0.5 ? 'praga' : frio ? 'frio' : 'fraca');
    else if (p.passa > this.diasMadura(c) * 2.6) { if (c.perene && p.ciclo + 1 < c.perene.colheitas) { p.ciclo++; p.parte = 0.55; p.vigor = p.vigor * 0.5; p.passa = 0; } else this.morrer(o, 'velha'); }
  }
  diasMadura(c) { return Math.max(3, (c.maduro_dias / this.pressa) * 2); }
  /** Cada fator de 0 a 1; total é o produto. Também usado pelo exame da planta. */
  fatores(o, a, v) {
    const p = o.planta, s = o.solo, c = this.cultivo(p.cultivo), b = this.b; const r = (this.f ??= {});
    r.agua = s.umid >= c.agua.seca + 0.12 ? 1 : s.umid <= c.agua.seca * 0.3 ? 0 : limitar((s.umid - c.agua.seca * 0.3) / (c.agua.seca * 0.7 + 0.12), 0, 1); r.alagado = s.umid > 0.94 ? (s.umid - 0.94) / 0.06 : 0; r.agua *= 1 - 0.45 * r.alagado * Math.min(1, c.agua.sofre_alagado);
    r.calor = trapezio(a.temp, c.temp.min - 2, c.temp.bom[0], c.temp.bom[1], c.temp.max + 3); const luz = (a.coberto ? b.luz_coberto : 1) * a.sol * (1 - (v?.sombra || 0)); r.luz = degrauSuave(c.luz * 0.12, c.luz * 0.75, luz);
    r.terra = 0.4 + 0.6 * Math.min(1, s.nutri / 0.45); const acima = s.acidez - c.solo.acidez_max; r.acidez = acima > 0 ? Math.max(0.15, 1 - acima * b.acidez_peso) : 1; r.epoca = c.meses[a.macro].includes(a.mes) ? 1 : b.fora_de_epoca;
    r.espaco = limitar(1 - (v?.aperto || 0) * 0.3 - s.mato * 0.45, 0.2, 1); r.vaso = c.raiz > this.recipiente(o).fundo ? 0.55 : 1; r.praga = 1 - (p.praga?.n || 0) * 0.5; r.doenca = 1 - (p.doenca?.n || 0) * 0.6; r.rotacao = s.repetiu > 1 ? Math.max(0.6, 1 - (s.repetiu - 1) * 0.1) : 1;
    r.total = r.agua * r.calor * r.luz * r.terra * r.acidez * r.epoca * r.espaco * r.vaso * r.praga * r.doenca * r.rotacao; return r;
  }
  #males(o, p, c, s, a, v, d, minuto) {
    if (p.parte < 0.1) return; const b = this.b, r = new Sorteio(mistura(p.semente, Math.floor(minuto / HORA)));
    if (!p.praga) { let soma = 0; for (const k in c.pragas) soma += c.pragas[k]; const chance = b.praga.chance_dia * soma * d * (1 + (v?.iguais || 0) * b.praga.monocultura) * (1 + (s.repetiu || 0) * 0.2) * (v?.espanta ? 0.5 : 1) * (v?.galinha ? 0.35 : 1) * (v?.sapo ? 0.7 : 1) * (a.laje ? 0.5 : 1) * (a.temp > 20 ? 1.2 : 0.7) * (1 - (p.mao || 0)); if (soma && r.n() < chance) { p.praga = { tipo: r.porPeso(c.pragas), n: 0.12 }; if (a.laje && p.praga.tipo === 'caracol') p.praga = null; else this.#notar(o, 'praga'); } }
    if (!p.doenca) {
      const molhado = degrauSuave(0.62, 0.95, a.umid) * 0.6 + (a.chuva > 0.2 && !a.coberto ? 0.4 : 0) + (s.umid > 0.92 ? 0.35 : 0); let soma = 0; for (const k in c.doencas) soma += c.doencas[k]; const pega = v?.contagio ? v.contagio.n * b.doenca.contagio_dia * d : 0;
      if (pega && r.n() < pega) { p.doenca = { tipo: v.contagio.tipo, n: 0.08 }; this.#notar(o, 'doenca'); }
      else if (soma && r.n() < b.doenca.chance_dia * soma * molhado * d * (1 - (p.mao || 0))) { let tipo = r.porPeso(c.doencas); if (tipo === 'gota' && !(a.umid > 0.8 && this.#serenoPerto(o))) tipo = Object.keys(c.doencas).find((k) => k !== 'gota'); if (tipo) { p.doenca = { tipo, n: 0.08 }; this.#notar(o, 'doenca'); } }
    }
  }
  /** A gota do sereno só pega onde há corpo, mofo ou ninho perto. */
  #serenoPerto(o) { return this.sim.mundo.objetosPerto(o.x + 0.5, o.z + 0.5, this.b.doenca.gota_m, o.k).some((q) => { const m = this.sim.dados.moveis[q.tipo].marcas; return m && (m.includes('cadaver') || m.includes('ninho') || m.includes('mofo')); }); }
  /** Em um dia sem ninguém por perto e sem cerca, algum bicho pode ter comido. */
  #visitaDeBicho(o, dia) { const p = o.planta, c = this.cultivo(p.cultivo); let soma = 0; for (const k in c.bichos) soma += c.bichos[k]; const r = new Sorteio(mistura(p.semente, 'bicho', dia)); if (soma && p.parte > 0.12 && r.n() < this.b.bicho.fora_dia * soma * (o.k > 0 ? 0.25 : 1)) this.comer(o, r.entre(0.1, 0.45), null); }
  /** Um bicho come a planta. quanto 0..1 do que ela tem. Devolve kcal aproximadas que tirou. */
  comer(o, quanto, quem) {
    const p = o.planta; if (!p || p.morta) return 0; const c = this.cultivo(p.cultivo); p.comido = Math.min(1, (p.comido || 0) + quanto); p.roeu = quem?.especie || p.roeu || 'bicho'; if (p.parte < 0.3) p.saude -= quanto * 1.6; else p.saude -= quanto * 0.5;
    if (p.comido >= 1 || p.saude <= 0) { if (c.perene && c.raiz && p.parte > 0.4) { p.comido = 0; p.parte = 0.3; p.saude = Math.max(0.25, p.saude); } else this.morrer(o, 'comida'); } this.#espelhar(o, true); let kcal = 0; for (const [i, q] of Object.entries(c.colhe)) kcal += (this.sim.dados.itens[i]?.kcal || 0) * q[0]; return Math.max(60, kcal * 0.3 * Math.min(1, p.parte)) * quanto;
  }
  morrer(o, causa) { const p = o.planta; if (!p || p.morta) return; p.morta = true; p.causa = causa; p.saude = 0; p.seca = 0; this.#espelhar(o, true); this.#notar(o, 'morreu'); }
  /** Canteiro fechado por muro, cerca ou parede? Anda pelas células vizinhas até um limite. */
  cercado(o) {
    const m = this.sim.mundo, max = this.b.bicho.cercado_celulas; const vistos = new Set(), fila = [[o.x, o.z, o.k]]; vistos.add(`${o.x},${o.z},${o.k}`);
    while (fila.length) { const [x, z, k] = fila.pop(); if (vistos.size > max) return false; for (let l = 0; l < 4; l++) { const kn = m.passo(x, z, k, l, 'corpo'); if (kn === -99) continue; const a = x + (l === 1) - (l === 3), b = z + (l === 2) - (l === 0), c = `${a},${b},${kn}`; if (!vistos.has(c)) { vistos.add(c); fila.push([a, b, kn]); } } } return true;
  }
  // ---- plantar e colher ------------------------------------------------------------------------------------------------
  #semear(o, id, semente) { const c = this.cultivo(id), s = o.solo; if (s.ultimo === id) s.repetiu = (s.repetiu || 0) + 1; else s.repetiu = 0; s.ultimo = id; o.planta = { cultivo: id, nasc: this.sim.tempo.minutos, parte: 0, vigor: 0, saude: 0.8, semente, ciclo: 0, passa: 0, comido: 0, praga: null, doenca: null, sede: 0, morta: false }; if (c.brava && new Sorteio(mistura(semente, 'brava')).chance(c.brava.chance)) o.planta.brava = true; }
  /** Semeia de verdade (sem ação nem gasto). boa: 0..1, de quem plantou. mao: 0..1, quanto a planta dele aguenta a mais (traço). */
  semear(o, id, boa = 0.6, mao = 0) { this.#garantir(o); this.#semear(o, id, this.sim.sementes.para('plantio').inteiro(1, 1e9)); o.planta.saude = limitar(0.55 + boa * 0.45, 0.3, 1); if (mao) o.planta.mao = mao; o.solo.mato *= 0.4; o.visto = this.sim.tempo.minutos; this.#estagio(o); this.#espelhar(o, true); return o.planta; }
  /** Quanto sai se colher agora: { itens: { id: [min, max] }, fator, ponto: 'verde'|'madura'|'passada' } ou null. */
  rende(o) {
    const p = o.planta; if (!p || p.morta) return null; const c = this.cultivo(p.cultivo), madura = p.parte >= 1, passada = madura && p.passa > this.diasMadura(c); if (!madura && p.parte < this.b.colheita.verde_desde) return null;
    const vigor = limitar(p.vigor / Math.max(0.05, p.parte), 0.15, 1); let f = (0.3 + 0.7 * vigor) * (0.5 + 0.5 * p.saude) * (1 - (p.comido || 0) * 0.8) * this.recipiente(o).rende * (1 - (p.praga?.n || 0) * 0.35) * (1 - (p.doenca?.n || 0) * 0.45); if (!madura) f *= 0.45 * p.parte; if (passada) f *= this.b.colheita.passada; let itens = passada && c.seco ? { ...c.seco } : c.colhe; if (p.brava && c.brava) { const q = Object.values(c.colhe)[0]; itens = { [c.brava.item]: q }; } return { itens, fator: f, ponto: !madura ? 'verde' : passada ? 'passada' : 'madura' };
  }
  /** Tira a colheita da planta e devolve os itens (ainda sem dono). */
  colher(o) {
    const r = this.rende(o); if (!r) return []; const { itens, sementes, habilidades } = this.sim, s = sementes.para('plantio'), p = o.planta, c = this.cultivo(p.cultivo), hab = habilidades.nivel('agricultura'); const saida = []; const cond = limitar(0.55 + 0.45 * p.saude - (r.ponto === 'passada' ? 0.2 : 0), 0.3, 1);
    for (const [id, [a, b]] of Object.entries(r.itens)) { const q = Math.round(s.entre(a, b) * r.fator * (1 + hab * 0.03 + (habilidades.efeito?.('plantio') || 0) * this.b.colheita.mao_boa)); const n = Math.max(r.ponto === 'verde' ? 0 : 1, q); if (n > 0) saida.push(itens.criar(id, { qtd: n, cond, ...(p.doenca?.tipo === 'gota' && p.doenca.n > 0.25 ? { sereno: p.doenca.n } : {}) })); }
    if (c.volta && r.ponto !== 'verde') { const ch = (c.volta.chance + hab * 0.03) * (r.ponto === 'passada' ? 1.4 : 1); if (s.chance(ch)) { const n = s.inteiro(...c.volta.qtd) + (r.ponto === 'passada' ? 1 : 0); saida.push(itens.criar(c.volta.item, { qtd: n, cond: 1 })); } }
    if (c.perene && r.ponto !== 'verde' && p.ciclo + 1 < c.perene.colheitas) { p.ciclo++; p.parte = 0.5; p.vigor = 0.5 * (p.vigor || 0.5); p.passa = 0; p.comido = 0; if (p.praga) p.praga.n *= 0.6; } else { o.planta = null; o.solo.mato = Math.min(1, o.solo.mato + 0.05); }
    this.#estagio(o); this.#espelhar(o, true); return saida;
  }
  arrancar(o) { const p = o.planta; if (!p) return; if (p.morta || p.doenca) o.solo.nutri = Math.min(0.9, o.solo.nutri + (p.doenca ? 0 : 0.04)); o.planta = null; this.#espelhar(o, true); }

  // ---- o que se vê -----------------------------------------------------------------------------------------------------
  #estagio(o) { const p = o.planta; if (!p) return 0; if (p.morta) return 7; if (p.parte >= 1) return p.passa > this.diasMadura(this.cultivo(p.cultivo)) ? 6 : 5; const l = this.b.estagios; for (let i = l.length - 1; i >= 0; i--) if (p.parte >= l[i]) return i + 1; return 0; }
  /** Copia para o objeto o que a tela usa: cultivo, estagio 0..7, murcha 0..1, molhada, praga e doenca 0..1. Avisa o mundo quando muda. */
  #espelhar(o, forcar = false) {
    const p = o.planta, e = p ? this.#estagio(o) : null; const murcha = !p ? 0 : p.morta ? 1 : Math.round(limitar((o.solo.umid < 0.12 ? 0.5 : 0) + (0.6 - p.saude), 0, 1) * 4) / 4; const molhada = o.solo.umid > 0.55, mato = Math.round(o.solo.mato * 4) / 4, praga = p?.praga ? Math.ceil(p.praga.n * 4) / 4 : 0, doenca = p?.doenca ? Math.ceil(p.doenca.n * 4) / 4 : 0, cultivo = p?.cultivo ?? null;
    const mudou = (o.cultivo ?? null) !== cultivo || (o.estagio ?? null) !== e || o.murcha !== murcha || o.molhada !== molhada || o.mato !== mato || o.praga !== praga || o.doenca !== doenca;
    if (e === 5 && o.estagio !== undefined && o.estagio !== null && o.estagio < 5) this.#notar(o, 'madura');
    if (mudou || forcar || !this.gravados.has(o)) { this.gravados.add(o); this.sim.mundo.mudar(o, { cultivo, estagio: e, murcha, molhada, mato, praga, doenca, solo: o.solo, planta: p ?? null, visto: o.visto }); }
  }
  /** Só comenta o que a pessoa tem como ver: perto e sem dormir. */
  #notar(o, que) {
    const j = this.sim.jogador; if (!j.vivo || j.dormindo || !o.meu || o.k !== j.k || Math.hypot(o.x + 0.5 - j.x, o.z + 0.5 - j.z) > this.b.notar_m || (this.ultimoAviso ?? -1e9) > this.sim.tempo.minutos - 30) return; if ((que === 'praga' || que === 'doenca') && this.sim.habilidades.nivel('agricultura') < 1 && o.planta.saude > 0.5) return;
    this.ultimoAviso = this.sim.tempo.minutos; const p = o.planta; this.sim.eventos.emitir('frase', { texto: t(`criaturas.horta.${que}`, { planta: t(`criaturas.cultivo.${p.cultivo}`) }), tom: 'mundo' });
  }
  /** Para a tela: tudo em frases. Quem entende de roça enxerga mais. */
  quadro(o) {
    this.#garantir(o); const s = o.solo, p = o.planta, hab = this.sim.habilidades.nivel('agricultura'), f = (k, v) => t(`criaturas.horta.${k}`, v); const faixa = (v, l) => { let i = 0; while (i < l.length && v >= l[i]) i++; return i; };
    const q = { nome: p ? t(`criaturas.cultivo.${p.cultivo}`) : f('vazio'), estagio: p ? f(`estagio.${ESTAGIOS[this.#estagio(o)]}`) : f('terra_livre'), agua: f(`agua.${faixa(s.umid, [0.08, 0.28, 0.6, 0.93])}`), terra: hab >= 1 ? f(`terra.${faixa(s.nutri, [0.15, 0.35, 0.6])}`) : f('terra_nao_sei'), problemas: [], falta: null, umid: s.umid, saude: p ? p.saude : 0, parte: p ? Math.min(1, p.parte) : 0 };
    if (s.acidez > 0.62) q.problemas.push(hab >= 2 ? f('acida') : f('acida_leigo')); if (s.mato > 0.35) q.problemas.push(f('com_mato')); if (!p) return q; if (p.morta) { q.problemas.unshift(f(`causa.${p.causa}`)); return q; }
    const a = this.#ambiente(o); a.temp = this.sim.clima.agora(o.x, o.z).temp; a.sol = this.#luzDoDia(a.macro); const v = this.#vizinhanca(o), x = this.fatores(o, a, v); if (p.praga) q.problemas.push(hab >= 1 || p.praga.n > 0.4 ? f(`praga.${p.praga.tipo}`) : f('algo_come')); if (p.doenca) q.problemas.push(hab >= 2 || p.doenca.n > 0.45 ? f(`doenca.${p.doenca.tipo}`) : f('folha_feia')); if (p.comido > 0.15) q.problemas.push(f('comida_por', { bicho: p.roeu && p.roeu !== 'bicho' ? t(`criaturas.animal.${p.roeu}`) : t('criaturas.animal.bicho') }));
    if (x.luz < 0.6) q.problemas.push(f('pouca_luz')); if (x.calor < 0.6) q.problemas.push(f(a.temp < 18 ? 'frio' : 'quente')); if (x.epoca < 1 && hab >= 1) q.problemas.push(f('fora_de_epoca')); if (x.espaco < 0.75 && s.mato <= 0.35) q.problemas.push(f('apertada')); if (x.vaso < 1) q.problemas.push(f('vaso_raso')); if (x.rotacao < 1 && hab >= 3) q.problemas.push(f('terra_cansada'));
    if (hab >= 2 && p.parte < 1) { const c = this.cultivo(p.cultivo); const dias = ((1 - p.parte) * c.dias / this.pressa) / Math.max(0.15, Math.pow(x.total, 0.7)) / (p.ciclo ? c.dias / c.perene.dias : 1); q.falta = dias < 1.5 ? f('falta_pouco') : f('falta_dias', { dias: Math.round(dias) }); } return q;
  }
  salvar() { return { tempoPassado: this.tempoPassado, correndo: this.correndo, mato: this.mato.salvar() }; }
  carregar(d) { this.mato.carregar(d?.mato); for (const m of MACROS) { const l = d?.tempoPassado?.[m]; if (Array.isArray(l)) this.tempoPassado[m] = l.filter((x) => x && Number.isFinite(x.temp) && Number.isFinite(x.dia)).slice(-this.b.memoria_tempo_dias); const r = d?.correndo?.[m]; if (r && Number.isFinite(r.n)) this.correndo[m] = r; } }
}
