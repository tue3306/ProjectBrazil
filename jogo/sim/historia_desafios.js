// A lista da última página: doze coisas que ninguém pediu. Riscar todas menos uma não dá nada; riscar a última muda a soleira da casa para sempre.
import { t, frases } from '../core/texto.js';
import { variacao } from './historia_cena.js';
const LISTA = ['noites', 'longe', 'mapa', 'lidos', 'ajudas', 'noticias', 'enterros', 'mutirao', 'descoberta', 'longo', 'ar', 'dias'];

export class Desafios {
  constructor(o) { this.o = o; this.zerar(); }
  zerar() { this.feitos = {}; this.premiado = 0; this.longe = 0; this.voltou = 0; this.comida = 0; this.t = 0; }
  get sim() { return this.o.sim; } get b() { return this.sim.dados['balance/historia'].desafios; }
  /** Quanto já foi: { n, de }. Sai de fatos do mundo, não de contador próprio. */
  progresso(id) {
    const { sim, b } = this, f = sim.acontecimentos.fatos, D = this.o.d, vivido = Math.max(0, Math.floor((sim.tempo.minutos - (sim.jogador.nascidoEm || 0)) / 1440)); const sim1 = (v) => ({ n: v ? 1 : 0, de: 1 });
    switch (id) {
      case 'noites': return { n: vivido, de: b.noites }; case 'dias': return { n: vivido, de: b.dias }; case 'longe': return { n: Math.round(this.voltou), de: b.longe_m }; case 'mapa': return { n: Math.floor(sim.mapa.parteConhecida() * 1000) / 10, de: Math.round(b.mapa * 1000) / 10 }; case 'lidos': return { n: f.lidos || 0, de: b.lidos };
      case 'ajudas': return { n: sim.acontecimentos.gente.length, de: b.ajudas }; case 'noticias': return { n: D.lista.avisos, de: b.noticias }; case 'enterros': return { n: f.enterros || 0, de: b.enterros }; case 'mutirao': return sim1(f.mutiroes); case 'descoberta': return sim1(D.navio.fim || D.laboratorio.fim || D.trem.fim || D.leito.fim); case 'longo': return sim1(D.agua_do_morro.fim || D.rota_da_serra.fim || D.radio_no_ar.fim || D.levar_para_casa.fim || D.lista.fim); case 'ar': return { n: D.radio_no_ar.dias, de: b.ar_dias }; default: return { n: 0, de: 1 };
    }
  }
  passo() {
    if (--this.t > 0) return; this.t = 6; const { sim } = this, j = sim.jogador, casa = sim.mapa.seguros()[0]; if (casa) { const d = Math.hypot(casa.x - j.x, casa.z - j.z); if (d > this.longe) this.longe = d; if (d < 25 && this.longe > this.voltou) { this.voltou = this.longe; this.longe = 0; } }
    if (this.premiado) return; for (const id of LISTA) { if (this.feitos[id]) continue; const p = this.progresso(id); if (p.n >= p.de) this.riscar(id); }
  }
  /** Risca uma linha. Só a última traz alguma coisa. */
  riscar(id) {
    if (this.feitos[id] || !LISTA.includes(id)) return false; this.feitos[id] = this.o.hoje; const falta = LISTA.filter((q) => !this.feitos[q]).length; if (falta) { this.o.palco.frase('historia.desafio.riscou', 'humor', { n: falta }); this.sim.eventos.emitir('objetivo', { id: 'desafios', etapa: LISTA.length - falta, texto: t('historia.obj.desafios.titulo') }); return true; }
    this.premiado = this.o.hoje; this.comida = this.o.hoje; this.o.palco.frase('historia.desafio.premio', 'mundo', null, { sempre: true }); this.sim.cronica.registrar(variacao('historia.desafio.cronica', this.o.palco.s), 0.6, { origem: 'historia' }); this.sim.mapa.anotar({ texto: t('historia.desafio.carta'), tipo: 'lembranca', marca: 'desafios' }); this.sim.mente.aliviar({ solidao: 0.5, tristeza: 0.4, culpa: 0.3, tedio: 0.3 }); this.#deixar(true); this.sim.eventos.emitir('objetivo:feito', { id: 'desafios' }); return true;
  }
  /** Comida na soleira de casa, posta por quem ninguém vê. */
  #deixar(primeira) { const A = this.sim.acontecimentos, p = this.o.palco, casa = p.casa(), e = casa && p.entradas(casa)[0], q = e ? e.fora : { x: this.sim.jogador.x, z: this.sim.jogador.z, k: this.sim.jogador.k }; if (!primeira && (!e || !p.escondido(q.x + 0.5, q.z + 0.5, q.k, 2))) return false; const P = this.o.eq.premio.itens, s = p.s, itens = p.itens(primeira ? [...P.map(([tipo, n]) => [tipo, 1, { qtd: n * 2 }]), ['bilhete_papel', 1, { textoId: 'historia.desafio.carta', n: 0, premio: 'desafios' }]] : s.embaralhar([...P]).slice(0, 2).map(([tipo, n]) => [tipo, 1, { qtd: n }])); const o = p.porPerto('caixa_papelao', q.x, q.z, q.k, 0, { itens, presente: true, historiaVista: true }, 4); if (!o) return false; if (!primeira) A.vigiar({ frase: 'historia.desafio.comida', x: o.x, z: o.z, k: o.k, r: 5 }); return true; }
  dia() { if (this.premiado && this.o.hoje - this.comida >= this.o.eq.premio.cada_dias && this.#deixar(false)) this.comida = this.o.hoje; }
  quadro(l) {
    const etapas = LISTA.map((id) => { const p = this.progresso(id), n = Math.min(p.n, p.de); return { texto: t(`historia.desafio.${id}`, { n: String(n).replace('.', ','), de: String(p.de).replace('.', ',') }), feita: !!this.feitos[id], parte: p.de ? Math.min(1, p.n / p.de) : 0 }; }); const feitas = etapas.filter((e) => e.feita).length; l.push({ id: 'desafios', titulo: t('historia.obj.desafios.titulo'), texto: this.premiado ? variacao('historia.desafio.carta', 0) : t('historia.obj.desafios.texto'), etapas, feito: !!this.premiado, tipo: 'desafios', opcional: true, progresso: `${feitas}/${etapas.length}`, acoes: [] });
  }
  salvar() { return { feitos: this.feitos, premiado: this.premiado, longe: this.longe, voltou: this.voltou, comida: this.comida }; }
  carregar(d) { this.zerar(); if (!d || typeof d !== 'object') return; for (const [k, v] of Object.entries(d.feitos || {})) if (LISTA.includes(k) && Number.isFinite(v)) this.feitos[k] = v; for (const c of ['premiado', 'longe', 'voltou', 'comida']) if (Number.isFinite(d[c])) this[c] = d[c]; }
}
export { LISTA, frases };
