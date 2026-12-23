// Comida que se guarda sem fogo aceso debaixo: varal no sol, jirau na fumaça e pote que trabalha sozinho.
// Estado: obj.penduradas = [{ item, r, parte 0..1, mofo 0..1, mosca 0..1 }]; pote = item 'pote_repouso' com { repouso: { r, de, ate, n, tipo, unidades, vas, extra } }.
import { limitar } from '../core/contas.js';
import { t } from '../core/texto.js';
import { segundosDe, nomeDoItem, nomeDoTipo, maiuscula, efeito, frase, aviso, vivo, alcanca, entregar, aprender, marcas, opcoesDo } from './oficio_comum.js';

const VASILHA = { balde: ['balde', 'bacia', 'garrafao_20l', 'jarra', 'panela', 'panela_pressao'], garrafa: ['garrafa_pet', 'garrafa_vidro', 'garrafa_agua', 'vidro_conserva', 'garrafao_20l', 'balde'] };
export class Cura {
  constructor(cozinha) { this.c = cozinha; this.sim = cozinha.sim; this.varais = new Map(); this.b = this.sim.dados['balance/oficio'].cura; }
  get est() { return this.c.est; }
  ligar() {
    const { sim, b } = this, { comandos, dados } = { comandos: this.sim.comandos, dados: this.sim.dados }; this.receitas = Object.entries(dados.receitas).filter(([, r]) => r.tipo === 'cura');
    comandos.registrar('Pendurar', { validar: (s, { obj, item }) => { const q = this.receitaPara(item, obj); if (!q) return t(item && this.receitaPara(item) ? 'oficio.motivo.so_jirau' : 'oficio.motivo.nao_pendura'); return this.motivoLugar(obj, q[1], item) || (s.acoes.atual ? t('motivo.ocupado') : null); }, executar: (s, { obj, item }) => { const q = this.receitaPara(item, obj); return this.pendurar(obj, item, q[0], q[1]); } });
    comandos.registrar('RecolherVaral', { validar: (s, { obj }) => (!obj?.penduradas?.length ? t('oficio.motivo.varal_vazio') : !alcanca(s, obj, 2.6) ? t('motivo.longe') : s.acoes.atual ? t('motivo.ocupado') : null), executar: (s, { obj }) => { s.acoes.comecar({ nome: t('oficio.fazendo.recolher'), segundos: b.recolher_s, pose: 'mexer', alvo: s.mundo.centro(obj), aoFim: () => { if (vivo(s, obj)) this.recolher(obj); } }); } });
    comandos.registrar('AbrirPote', { validar: (s, { item }) => (!item?.repouso ? t('oficio.motivo.nao_existe') : s.acoes.atual ? t('motivo.ocupado') : null), executar: (s, { item }) => { s.acoes.comecar({ nome: t('oficio.fazendo.abrir_pote'), segundos: 4, pose: 'mexer', aoFim: () => this.abrirPote(item) }); } });
  }
  /** [id, receita] que serve para este item neste lugar; sem lugar, a primeira que existir. */
  receitaPara(item, obj) { if (!item || item.itens?.length) return null; const m = obj ? marcas(this.sim, obj) : null; const fumo = m?.includes('defumar') && this.fogoEmbaixo(obj); let outra = null; for (const q of this.receitas) { if (!opcoesDo(this.sim.dados, q[1].papeis[0]).some((o) => o.id === item.tipo)) continue; if (!m) return q; if (q[1].como === 'defumar' ? m.includes('defumar') : m.includes('secar')) { if ((q[1].como === 'defumar') === !!fumo) return q; outra ??= q; } } return outra; }
  cabe(obj) { return this.b[obj.tipo === 'jirau' ? 'jirau_kg' : 'varal_kg']; }
  peso(obj) { let kg = 0; for (const h of obj.penduradas || []) kg += (h.item.qtd ?? 1) * this.sim.dados.itens[h.item.tipo].peso_kg; return kg; }
  motivoLugar(obj, rec, item) { const { sim } = this; if (!obj || !vivo(sim, obj)) return t(rec.como === 'defumar' ? 'oficio.motivo.sem_jirau' : 'oficio.motivo.sem_varal'); if (!alcanca(sim, obj, 2.6)) return t('motivo.longe'); if (!marcas(sim, obj).includes(rec.como)) return t(rec.como === 'defumar' ? 'oficio.motivo.sem_jirau' : 'oficio.motivo.sem_varal'); return this.peso(obj) + Math.min(1, item?.qtd ?? 1) * (sim.dados.itens[item?.tipo]?.peso_kg || 0.1) > this.cabe(obj) ? t('oficio.motivo.varal_cheio') : null; }
  lugar(rec, item) { let quase = null; for (const o of this.est.moveis) if (marcas(this.sim, o).includes(rec.como)) { quase ??= o; if (!this.motivoLugar(o, rec, item)) return o; } return quase; }
  motivoReceita(id, rec, item) { item ??= this.est.candidatos(rec.papeis[0], { comida: true })[0]?.item; const m = this.motivoLugar(this.lugar(rec, item), rec, item); return m || (this.sim.acoes.atual ? t('motivo.ocupado') : null); }
  pendurarReceita(id, rec, item) { return this.pendurar(this.lugar(rec, item), item, id, rec); }
  pendurar(obj, item, id, rec) {
    const { sim, b } = this, kg = sim.dados.itens[item.tipo].peso_kg; const n = Math.max(1, Math.min(item.qtd ?? 1, Math.floor((this.cabe(obj) - this.peso(obj)) / kg + 1e-6)));
    sim.acoes.comecar({ nome: t('oficio.fazendo.pendurar', { o: nomeDoItem(sim, item) }), segundos: b.pendurar_s, pose: 'mexer', alvo: sim.mundo.centro(obj), aoFim: () => {
      if (!vivo(sim, obj) || (item.qtd ?? 1) < Math.min(1, n)) return; const { id: velho, ...resto } = item; const preso = { ...resto, id: sim.itens.criar(item.tipo).id, qtd: n }; sim.itens.gastar(item, n); sim.mundo.mudar(obj, { penduradas: [...(obj.penduradas || []), { item: preso, r: id, parte: 0, mofo: 0, mosca: 0 }] }); this.varais.set(obj.id, obj); aprender(sim, rec.habilidade, 12, rec.dificuldade); this.c.memoria.chave = '';
      if (rec.como === 'defumar' && !this.fogoEmbaixo(obj)) aviso(sim, 'oficio.defumar_sem_fogo', null, 'ruim'); else if (rec.como === 'secar' && sim.mundo.coberto(obj.x, obj.z, obj.k)) aviso(sim, 'oficio.secar_coberto', null, 'neutro'); } }); return { texto: t('oficio.pendurou', { o: nomeDoItem(sim, item) }) };
  }
  fogoEmbaixo(obj) { const { sim, b } = this, c = sim.mundo.centro(obj); for (const o of sim.mundo.objetosPerto(c.x, c.z, b.fumaca_m + 0.6, obj.k)) if (o !== obj && this.c.tipoDeCalor(o) === 'lenha' && this.c.calorDe(o).aceso) return o; return null; }
  // ---- tempo -----------------------------------------------------------------------------------------------------
  minuto() { for (const o of this.varais.values()) this.passar(o, 1); }
  voltou(obj, fora) { this.varais.set(obj.id, obj); const n = Math.min(4320, Math.floor(fora)); for (let i = 0; i < n; i += 10) this.passar(obj, 10, true, i - n); }
  /** Quanto anda por hora agora: { secar, defumar, chuva, umido } */
  ritmo(obj) {
    const { sim, b } = this, a = sim.clima.agora(obj.x + 0.5, obj.z + 0.5), fechado = sim.mundo.coberto(obj.x, obj.z, obj.k), um = sim.clima.umidadeEm(obj.x, obj.z, obj.k), chuva = fechado ? 0 : a.chuva || 0; const vento = (a.vento?.forca || 0) * (fechado ? b.coberto : 1); const seco = limitar(1 - (um - b.umido_de) / (b.umido_ate - b.umido_de), 0, 1); const sol = (a.sol || 0) * (fechado ? 0 : 1);
    return { secar: chuva > 0.03 ? 0 : (sol * b.sol + (sol > 0.05 ? vento * b.vento : 0)) * seco, defumar: marcas(sim, obj).includes('defumar') && this.fogoEmbaixo(obj) ? b.fumaca : 0, chuva, umido: um };
  }
  passar(obj, minutos, calado) {
    const { sim, b } = this, l = obj.penduradas; if (!l?.length) { this.varais.delete(obj.id); return; } const r = this.ritmo(obj), h = minutos / 60; let virou = false;
    for (const p of l) {
      const rec = sim.dados.receitas[p.r]; if (!rec) continue; if (p.parte >= 1) { if (r.chuva > 0.1 && rec.como === 'secar') p.parte = Math.max(0, p.parte - b.chuva_volta * r.chuva * h); continue; } const antes = p.parte, fumo = r.defumar > 0, ritmo = rec.como === 'defumar' ? r.defumar : Math.max(r.secar, r.defumar * 0.5); const jeito = 1 + sim.habilidades.nivel('conservacao') * 0.03; p.parte = Math.min(1, p.parte + (ritmo * jeito * h) / rec.horas); if (r.chuva > 0.03) p.parte = Math.max(0, p.parte - (b.chuva_volta * r.chuva * h) / Math.max(4, rec.horas * 0.3));
      if (!fumo && r.umido > b.mofo_de) p.mofo = Math.min(1, p.mofo + b.mofo_h * h * (1 - p.parte * 0.6)); const carne = sim.dados.itens[p.item.tipo].etiquetas.some((e) => e === 'proteina' || e === 'salgado'); if (carne && !fumo && p.parte < 0.9) p.mosca = Math.min(1, p.mosca + b.mosca_h * h * (sim.dados.itens[p.item.tipo].etiquetas.includes('salgado') ? b.mosca_salgado : 1)); if (antes < 1 && p.parte >= 1) { virou = true; if (!calado && Math.hypot(sim.jogador.x - obj.x, sim.jogador.z - obj.z) < 9) frase(sim, 'oficio.varal_pronto', { o: t(rec.nome) }); }
    }
    if (virou) sim.mundo.mudar(obj, { penduradas: l }); if (!calado && r.defumar > 0) this.c.exalar(obj, this.c.B.cheiro.varal * 2, 'comida');
  }
  recolher(obj) {
    const { sim, b } = this; const jeito = limitar((efeito(sim, 'conservar') + sim.habilidades.nivel('conservacao') * 0.03) * b.conservar, 0, 0.6);
    for (const p of obj.penduradas) {
      const rec = sim.dados.receitas[p.r], d = sim.dados.itens[rec.resultado]; if (p.mofo > 0.75 || p.mosca > 0.75) { entregar(sim, 'comida_podre', Math.max(1, Math.round(p.item.qtd ?? 1))); frase(sim, p.mosca > p.mofo ? 'oficio.varal_bicho' : 'oficio.varal_mofo', { o: nomeDoItem(sim, p.item) }, 'corpo'); continue; }
      if (p.parte < 0.95) { const i = p.item; const est = p.parte * 0.4; if (sim.dados.itens[i.tipo].validade_dias && est > 0.05) i.validade_dias = Math.round((i.validade_dias ?? sim.dados.itens[i.tipo].validade_dias) * (1 + est) * 10) / 10; sim.itens.dar(i); continue; } const risco = Math.max(p.mofo, p.mosca, (p.item.contaminada || 0) * 0.5); const extra = {}; if (risco > 0.2) extra.contaminada = Math.round(risco * 60) / 100; if (d.validade_dias && jeito > 0) extra.validade_dias = Math.round(d.validade_dias * (1 + jeito)); entregar(sim, rec.resultado, Math.max(0.1, Math.round((p.item.qtd ?? 1) * rec.rende * 100) / 100), extra); aviso(sim, 'oficio.feito', { o: t(rec.nome) }, 'bom');
    }
    sim.mundo.mudar(obj, { penduradas: [] }); this.varais.delete(obj.id); this.c.memoria.chave = ''; this.est.velho = true;
  }
  // ---- pote --------------------------------------------------------------------------------------------------------
  vasilhaDoPote(rec) { for (const tipo of VASILHA[rec.vasilha] || VASILHA.balde) for (const c of this.est.tipos.get(tipo) || []) if (!c.item.itens?.length && !(c.item.liquido?.litros > 0.05 && c.item.liquido.tipo !== 'agua') && (c.d.liquido_l || 0) >= (rec.agua_l || 0.3)) return c.item; return null; }
  motivoPote(rec) { return !this.vasilhaDoPote(rec) ? t(`oficio.motivo.sem_${rec.vasilha === 'garrafa' ? 'garrafa' : 'balde'}`) : this.sim.acoes.atual ? t('motivo.ocupado') : null; }
  fecharPote(id, rec, b) {
    const { sim } = this, v = this.vasilhaDoPote(rec); if (!v) return aviso(sim, 'oficio.parou', { por: this.motivoPote(rec) }, 'ruim'); sim.itens.gastar(v, 1); const agora = Math.floor(sim.tempo.minutos), calor = limitar(1 + (sim.clima.temperaturaEm(sim.jogador.x, sim.jogador.z, sim.jogador.k) - 25) * 0.02, 0.7, 1.4); const extra = { q: b.q }; if (b.contaminada > 0.05) extra.contaminada = Math.min(1, b.contaminada);
    const pote = sim.itens.criar('pote_repouso', { apelido: t('oficio.pote_de', { o: t(rec.nome) }), repouso: { r: id, de: agora, ate: agora + Math.round((rec.horas * 60) / calor), n: rec.qtd, tipo: b.de[0].tipo, unidades: b.de[0].unidades, vas: v.tipo, ...extra } }); sim.itens.dar(pote); aviso(sim, 'oficio.pote_fechado', { o: t(rec.nome), h: Math.round(rec.horas / calor) }, 'bom');
  }
  /** Abrir antes da hora devolve o que entrou, quase tudo, do jeito que estava: a brava continua brava. */
  abrirPote(item) {
    const { sim } = this, p = item.repouso, rec = p && sim.dados.receitas[p.r]; if (!rec) return; const m = sim.tempo.minutos; this.est.olhar(true); if (!this.est.itens.some((c) => c.item === item)) return; sim.itens.gastar(item, 1); sim.itens.dar(sim.itens.criar(p.vas)); if (m < p.ate) { entregar(sim, p.tipo, Math.max(0.2, Math.round((p.unidades || 1) * 80) / 100), { contaminada: 0.15 }); aviso(sim, rec.tira_veneno ? 'oficio.pote_cedo_brava' : 'oficio.pote_cedo', { o: t(rec.nome) }, 'ruim'); return; }
    const d = sim.dados.itens[rec.resultado], extra = {}; if (p.contaminada) extra.contaminada = p.contaminada * 0.6; const velho = (m - p.ate) * 0.5; if (d.validade_dias && velho > 60) { extra.velho = Math.round(velho); extra.visto = Math.floor(m); } if (rec.kcal) extra.kcal = Math.round(rec.kcal * (0.85 + p.q * 0.2)); entregar(sim, rec.resultado, p.n, extra); aviso(sim, 'oficio.feito', { o: t(rec.nome) }, 'bom');
  }
  // ---- leitura -----------------------------------------------------------------------------------------------------
  descrever(item) { if (!item.repouso) return []; const { r, ate, de } = item.repouso, m = this.sim.tempo.minutos, rec = this.sim.dados.receitas[r]; if (!rec) return []; const falta = ate - m; return [falta <= 0 ? t('oficio.pote.pronto') : t(falta > (ate - de) * 0.5 ? 'oficio.pote.longe' : 'oficio.pote.quase', { h: Math.max(1, Math.round(falta / 60)) })]; }
  /** O que está pendurado, para a tela: [{ nome, parte, mofo, mosca, ritmo }] */
  pendurados(obj) { if (!obj?.penduradas?.length) return []; const r = this.ritmo(obj); return obj.penduradas.map((p) => { const rec = this.sim.dados.receitas[p.r]; return { nome: maiuscula(t(rec.nome)), parte: p.parte, mofo: p.mofo, mosca: p.mosca, ritmo: rec.como === 'defumar' ? r.defumar : r.secar, falta: rec.horas * (1 - p.parte), motivo: r.chuva > 0.03 && rec.como === 'secar' ? t('oficio.varal.chuva') : (rec.como === 'defumar' ? r.defumar : r.secar) <= 0.01 ? t(rec.como === 'defumar' ? 'oficio.varal.sem_fumaca' : 'oficio.varal.sem_sol') : null }; }); }
  opcoesDoObjeto(obj) {
    const m = marcas(this.sim, obj); if (!m.includes('secar') && !m.includes('defumar')) return []; const l = [], n = obj.penduradas?.length; if (n) { const prontas = obj.penduradas.filter((p) => p.parte >= 0.95).length; l.push({ texto: t(prontas === n ? 'oficio.acao.recolher' : 'oficio.acao.recolher_cedo', { n, p: Math.round((obj.penduradas.reduce((s, p) => s + p.parte, 0) / n) * 100) }), comando: 'RecolherVaral', args: { obj }, prioridade: prontas === n ? 9 : 0 }); }
    if (!alcanca(this.sim, obj, 2.6)) return l; let k = 0; for (const c of this.est.olhar().itens) if (!c.veste && this.receitaPara(c.item, obj)) { l.push({ texto: t('oficio.acao.pendurar', { o: nomeDoItem(this.sim, c.item) }), comando: 'Pendurar', args: { obj, item: c.item }, prioridade: 5 - k * 0.1 }); if (++k === 4) break; } return l;
  }
  opcoesDoItem(item) { const l = []; if (item.repouso) { const pronto = this.sim.tempo.minutos >= item.repouso.ate; l.push({ texto: t(pronto ? 'oficio.acao.abrir_pote' : 'oficio.acao.abrir_pote_cedo'), comando: 'AbrirPote', args: { item }, prioridade: pronto ? 8 : -1 }); } if (this.receitaPara(item)) { let i = 0; for (const o of this.est.moveis) if ((marcas(this.sim, o).includes('secar') || marcas(this.sim, o).includes('defumar')) && this.receitaPara(item, o)) { l.push({ texto: t('oficio.acao.pendurar_no', { o: nomeDoTipoMovel(this.sim, o) }), comando: 'Pendurar', args: { obj: o, item }, prioridade: 3 - i * 0.1 }); if (++i === 2) break; } } return l; }
}
const nomeDoTipoMovel = (sim, o) => t(sim.dados.moveis[o.tipo].nome);
export { nomeDoTipo };
