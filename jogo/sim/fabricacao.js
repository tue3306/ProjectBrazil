// Fabricar, adaptar, consertar, desmontar e rasgar. O mesmo trabalho pode sair gambiarra (rápido, barato, com prazo para falhar) ou serviço bem feito.
// Quem decide a qualidade: habilidade, ferramenta, luz, cansaço, pressa e bancada. Trabalho longo vira um item ('obra_pela_metade') que se larga e se retoma.
// Campos que esta oficina escreve no item: q (0..1), feito { r, c }, prazo { de: 'golpe'|'uso'|'hora', resta, total, avisou }, reparos, teto, projeto { r, c, feito, total, q, com }.
import { Sistema } from './sistema.js';
import { limitar, degrauSuave } from '../core/contas.js';
import { t } from '../core/texto.js';
import { estoqueDe, juntar, gastar, gastarAgua, precisaDe, ferramentas, motivoDaFalta, conhece, segundosDe, nomeDoItem, nomeDoTipo, maiuscula, claridade, panico, cercado, efeito, fator, frase, aviso, vivo, alcanca, entregar, aprender, marcas, lugarLivre, inteiro, opcoesDo } from './oficio_comum.js';
import { Prazo } from './oficio_prazo.js';
import { Conserto } from './oficio_conserto.js';
import { Armadilhas } from './armadilhas.js';

const CAPRICHOS = new Set(['gambiarra', 'bem_feito']);
export class Fabricacao extends Sistema {
  constructor(sim) { super(sim); this.b = sim.dados['balance/oficio']; this.memoria = { chave: '', linhas: [] }; this.trabalho = null; this.prazo = new Prazo(this); this.conserto = new Conserto(this); this.armadilhas = new Armadilhas(this); }
  ligar() {
    const { sim } = this, { comandos, interacoes, eventos, dados } = sim; this.est = estoqueDe(sim); this.receitas = Object.entries(dados.receitas).filter(([, r]) => r.tipo === 'fabricar'); this.usos = this.#indice();
    comandos.registrar('Fabricar', { validar: (s, a) => this.motivoFabricar(a), executar: (s, a) => this.fabricar(a) });
    comandos.registrar('ContinuarTrabalho', { validar: (s, { item }) => this.motivoContinuar(item), executar: (s, { item }) => { this.trabalhar(item); } });
    comandos.registrar('Desmanchar', { validar: (s, { item }) => (!item?.projeto ? t('oficio.motivo.nao_existe') : s.acoes.atual ? t('motivo.ocupado') : null), executar: (s, { item }) => { s.acoes.comecar({ nome: t('oficio.fazendo.desmanchar'), segundos: 6, pose: 'mexer', aoFim: () => this.desmancharProjeto(item) }); } });
    eventos.em('acao:cancelou', () => { this.memoria.chave = ''; }); this.conserto.ligar(); this.prazo.ligar(); this.armadilhas.ligar();
    comandos.registrar('CoarAgua', { validar: (s, a) => this.motivoCoar(a), executar: (s, a) => this.coar(a) }); interacoes.registrar((s, a) => (a.tipo === 'item' ? this.opcoesDoItem(a.item) : a.tipo === 'objeto' ? this.opcoesDoObjeto(a.obj) : a.tipo === 'jogador' || a.tipo === 'chao' ? this.opcoesSoltas() : null));
  }
  #indice() { const m = new Map(), { dados } = this.sim; const por = (tipo, id) => { let l = m.get(tipo); if (!l) m.set(tipo, (l = [])); if (!l.includes(id)) l.push(id); }; for (const [id, r] of this.receitas) for (const o of opcoesDo(dados, r.papeis[0])) if (o.modo === 'id') por(o.id, id); else if (o.modo === 'etiqueta') for (const k in dados.itens) if (dados.itens[k].etiquetas.includes(o.id)) por(k, id); return m; }

  // ---- lista para a tela -------------------------------------------------------------------------------------------
  /** → [{ id, nome, descricao, grupo, tempo (min, bem feito), precisa, ferramentas, habilidade, conhecida, projeto, bancada, motivo }] */
  lista() {
    const est = this.est.olhar(); const chave = `${est.v}|${this.sim.acoes.atual ? 1 : 0}|${this.sim.tempo.minutos >> 3}`; if (chave === this.memoria.chave) return this.memoria.linhas; const linhas = this.receitas.map(([id, rec]) => this.linha(id, rec)); this.memoria = { chave, linhas }; return linhas;
  }
  linha(id, rec) {
    const { sim, est, b } = this, j = juntar(sim, est, rec, {}), leve = j.ok ? j : juntar(sim, est, rec, { material: this.material(rec, 'gambiarra') }), f = ferramentas(sim, est, rec); const fer = [...f.linhas]; if (rec.bancada) fer.push({ texto: maiuscula(t('oficio.bancada')), ok: !!this.bancada() }); if (rec.fogo) fer.push({ texto: maiuscula(t('oficio.fogo_aceso')), ok: !!this.fogo(rec) });
    return { id, nome: maiuscula(t(rec.nome)), descricao: t(`oficio.desc.${id}`), grupo: rec.grupo, resultado: rec.resultado ?? null, objeto: rec.objeto ?? null, qtd: rec.qtd ?? 1, tempo: Math.round(this.minutos(rec, 'bem_feito')), precisa: precisaDe(sim, est, rec, j), ferramentas: fer, habilidade: { nome: t(sim.dados.habilidades[rec.habilidade]?.nome ?? rec.habilidade), quer: rec.nivel, tenho: sim.habilidades.nivel(rec.habilidade) }, conhecida: conhece(sim, id, rec), projeto: rec.minutos >= b.projeto_min, gambiarra: !rec.sem_gambiarra, motivo: this.motivoDe(id, rec, leve, f) };
  }
  material(rec, capricho) { return rec.sem_gambiarra ? 1 : this.b.capricho[capricho].material; }
  /** Serra de mesa com força na tomada: corta em minutos o que o serrote leva meia tarde. */
  serra() { const s = this.est.moveis.find((o) => o.tipo === 'serra_mesa' && !o.quebrada); return s && this.sim.energia.renderia(s) > 0.6 ? s : null; }
  bancada() { return this.est.movel('bancada'); }
  fogo(rec) { return this.sim.cozinha.fogoPerto(rec.fogo, 2.4); }
  motivoDe(id, rec, j, f, capricho) {
    const { sim, b } = this; if (!conhece(sim, id, rec)) return this.motivoNaoSei(rec); if (rec.sem_gambiarra && capricho === 'gambiarra') return t('oficio.motivo.sem_gambiarra'); if (j.falta.length) return motivoDaFalta(sim, rec, j); if (!f.ok) return t('oficio.motivo.falta_ferramenta', { o: f.falta.toLowerCase() }); if (rec.bancada && !this.bancada()) return t('oficio.motivo.falta_bancada'); if (rec.fogo && !this.fogo(rec)) return t('oficio.motivo.falta_fogo_lenha');
    if (rec.fora && sim.mundo.coberto(sim.jogador.x, sim.jogador.z, sim.jogador.k)) return t('oficio.motivo.so_fora'); if (rec.objeto && !this.lugarPara(rec)) return t('oficio.motivo.sem_lugar'); if (claridade(sim) < b.escuro_nao_da && rec.minutos > 5) return t('oficio.motivo.escuro'); if (cercado(sim, b.cercado_m * 0.4)) return t('oficio.motivo.cercado'); return sim.acoes.atual ? t('motivo.ocupado') : null;
  }
  motivoNaoSei(rec) { const a = rec.aprende; return t('oficio.motivo.nao_sei_ainda', { o: t(this.sim.dados.habilidades[rec.habilidade].nome), n: a.nivel ?? '?' }); }
  lugarPara(rec) { const [w, d] = this.sim.dados.moveis[rec.objeto].tam; return lugarLivre(this.sim, w, d); }

  // ---- quanto demora e como sai --------------------------------------------------------------------------------------
  minutos(rec, capricho) { const { sim, b } = this, T = b.tempo; const nivel = sim.habilidades.nivel(rec.habilidade); let m = rec.minutos * (rec.sem_gambiarra ? 1 : b.capricho[capricho].tempo) * Math.max(T.minimo, 1 - Math.max(0, nivel - rec.nivel) * T.nivel + Math.max(0, rec.nivel - nivel) * T.falta) * (1 + (efeito(sim, 'fabricar_tempo') || 0)); if (this.bancada() && rec.minutos > 5) m *= T.bancada; if (rec.habilidade === 'carpintaria' && rec.minutos > 5 && this.serra()) m *= T.serra; if (claridade(sim) < b.qualidade.escuro_de) m *= T.escuro; return Math.max(0.5, m); }
  /** Todos os fatores num lugar só: { q, erro, fatores: [{ id, v }] }. gasto: condição média do material e da ferramenta. */
  avaliar(rec, capricho, { ferr = 0.8, mat = 0.8 } = {}) {
    const { sim, b } = this, Q = b.qualidade, E = b.erro, C = b.capricho[rec.sem_gambiarra ? 'bem_feito' : capricho], nivel = sim.habilidades.nivel(rec.habilidade), dif = nivel - rec.nivel; const fatores = []; let q = C.base; const por = (id, v, ver = 0.02) => { q += v; if (Math.abs(v) >= ver) fatores.push({ id: `${id}_${v > 0 ? 'bom' : 'ruim'}`, v }); };
    por('mao', dif >= 0 ? Math.min(0.32, dif * Q.nivel) : dif * Q.abaixo); const luz = claridade(sim); if (luz < Q.escuro_de) por('luz', Q.escuro * (1 - luz / Q.escuro_de)); if (rec.minutos > 5) por('bancada', this.bancada() ? Q.bancada : Q.sem_bancada); const cans = degrauSuave(Q.cansaco_de, 100, sim.sono.fadiga?.() || 0); por('cansaco', Q.cansaco * cans); const dor = limitar(sim.saude.dor?.(sim.jogador) || 0, 0, 1); por('dor', Q.dor * dor); por('corpo', -0.3 * (sim.corpo.desleixo?.() || 0));
    const susto = panico(sim), perto = cercado(sim, b.cercado_m); por('pressa', Q.panico * susto + (perto ? Q.cercado : 0)); if (rec.ferramentas?.length) por('ferramenta', Q.ferramenta * (ferr - 0.6)); if (rec.papeis?.length) por('material', Q.material * (mat - 0.7));
    const erro = limitar((E.base + C.erro + Math.max(0, -dif) * E.abaixo - Math.max(0, dif) * E.nivel + (luz < Q.escuro_de ? E.escuro : 0) + E.cansaco * cans + (perto ? E.cercado : 0) + E.panico * susto) * fator(sim, 'fabricar_erro'), 0.003, E.max); return { q: limitar(q, Q.min, Math.min(C.teto, rec.teto ?? 1)), erro, fatores };
  }
  /** O que esperar antes de gastar material: { minutos, qualidade, falha, fatores } em texto, e { nota, erro, dura } em número. */
  previsao(receita, capricho = 'bem_feito') {
    const { sim } = this, rec = sim.dados.receitas[receita]; if (!rec || rec.tipo !== 'fabricar' || !CAPRICHOS.has(capricho)) return null; const est = this.est.olhar(), j = juntar(sim, est, rec, { material: this.material(rec, capricho) }), f = ferramentas(sim, est, rec); const g = this.gasto(j, f), a = this.avaliar(rec, capricho, g); const real = rec.sem_gambiarra ? 'bem_feito' : capricho; const dura = real === 'gambiarra' ? this.prazo.quanto(rec, a.q) : null;
    return { minutos: Math.round(this.minutos(rec, capricho)), qualidade: t(`oficio.sai.${a.q < 0.3 ? 'pessimo' : a.q < 0.48 ? 'ruim' : a.q < 0.66 ? 'serve' : a.q < 0.84 ? 'bom' : 'otimo'}`), falha: rec.sem_gambiarra ? t('oficio.depois.igual') : dura ? this.prazo.texto(rec, dura) : t(real === 'gambiarra' ? 'oficio.depois.frouxo' : 'oficio.depois.firme'), fatores: [...a.fatores.sort((x, y) => Math.abs(y.v) - Math.abs(x.v)).slice(0, 5).map((x) => t(`oficio.fator.${x.id}`)), ...(a.erro > 0.12 ? [t('oficio.fator.erro', { n: Math.round(a.erro * 100) })] : [])], nota: a.q, erro: a.erro, dura };
  }
  gasto(j, f) { let m = 0, n = 0; for (const p of j.partes) if (!p.d.etiquetas.includes('comida')) { m += p.item.cond ?? 1; n++; } let u = 0; for (const c of f.usa) u += c.item.cond ?? 1; return { mat: n ? m / n : 0.8, ferr: f.usa.length ? u / f.usa.length : 0.6 }; }

  // ---- fabricar --------------------------------------------------------------------------------------------------------
  #conferir({ receita, capricho = 'bem_feito' }) {
    const { sim } = this, rec = sim.dados.receitas[receita]; if (!rec || rec.tipo !== 'fabricar' || !CAPRICHOS.has(capricho)) return { motivo: t('oficio.motivo.nao_existe') }; const est = this.est.olhar(true), f = ferramentas(sim, est, rec), fora = new Set(f.usa.map((c) => c.item.id)); let j = juntar(sim, est, rec, { material: this.material(rec, capricho), fora }); if (!j.ok && f.usa.some((c) => (c.item.qtd ?? 1) > 1)) j = juntar(sim, est, rec, { material: this.material(rec, capricho) });
    return { rec, capricho: rec.sem_gambiarra ? 'bem_feito' : capricho, f, j, motivo: this.motivoDe(receita, rec, j, f, capricho) };
  }
  motivoFabricar(a) { return this.#conferir(a).motivo; }
  fabricar(a) {
    const { sim, b } = this, c = this.#conferir(a), { rec } = c; if (c.motivo) return { ok: false, motivo: c.motivo }; const min = this.minutos(rec, c.capricho); if (rec.minutos >= b.projeto_min) return this.#comecarProjeto(a.receita, c, min);
    sim.acoes.comecar({ nome: t('oficio.fazendo.fazer', { o: t(rec.nome) }), segundos: segundosDe(sim, min), pose: this.pose(rec), som: { tipo: rec.som || 'caminhar', cada: rec.som ? 1.1 : 1e9 }, receita: a.receita, aoFim: () => { const d = this.#conferir(a); if (d.motivo) return aviso(sim, 'oficio.parou', { por: d.motivo }, 'ruim'); const g = this.gasto(d.j, d.f), com = gastar(sim, d.j); if (d.j.agua.litros) gastarAgua(sim, d.j.agua); this.gastarFerramenta(d.f, rec, min); this.#concluir(a.receita, rec, d.capricho, this.avaliar(rec, d.capricho, g), com, min); } });
    return { texto: t('oficio.comecou', { o: t(rec.nome) }) };
  }
  pose(rec) { return rec.som === 'martelo' ? 'pregar' : 'mexer'; }
  gastarFerramenta(f, rec, min) { for (const c of f.usa) { if (c.item.cond !== undefined) c.item.cond = Math.max(0.02, c.item.cond - this.b.ferramenta_gasta_h * Math.max(0.1, min / 60)); this.prazo.usou(c.item, 'uso'); } }
  #concluir(id, rec, capricho, a, com, min) {
    const { sim, b } = this, S = sim.sementes.para('oficio'), E = b.erro; aprender(sim, rec.habilidade, min, rec.dificuldade); const kcal = (min / 60) * b.esforco.kcal_h; if (kcal > 3) sim.corpo.gastar(0, kcal); let q = limitar(a.q + (S.n() * 2 - 1) * b.qualidade.sorte, b.qualidade.min, Math.min(b.capricho[capricho].teto, rec.teto ?? 1));
    if (S.chance(a.erro)) { if (S.chance(E.perde)) { for (const p of com) { const n = inteiro(S, p.unidades * E.salva); if (n > 0 && !sim.dados.itens[p.tipo].usos) entregar(sim, p.tipo, n, { cond: Math.max(0.1, p.cond * 0.8) }); } aviso(sim, 'oficio.errou_tudo', { o: t(rec.nome) }, 'ruim'); sim.mente.abalar({ estresse: b.acerto.estresse * 2, motivo: t('oficio.causa.errou') }); return null; } q = Math.max(b.qualidade.min, q * E.pior); aviso(sim, 'oficio.errou_pouco', { o: t(rec.nome) }, 'ruim'); }
    else aviso(sim, capricho === 'gambiarra' ? 'oficio.feito_gambiarra' : 'oficio.feito', { o: t(rec.nome) }, 'bom'); sim.mente.aliviar({ estresse: b.acerto.estresse, tedio: b.acerto.tedio });
    if (rec.objeto) return this.#porObjeto(id, rec, capricho, q); const d = sim.dados.itens[rec.resultado], extra = {}; const peca = !['material'].includes(rec.grupo) && !d.etiquetas.includes('municao'); if (peca || d.etiquetas.includes('ferramenta')) { extra.cond = Math.round(q * 100) / 100; extra.q = extra.cond; extra.feito = { r: id, c: capricho }; } if (rec.caseira) { extra.caseira = true; extra.cond = Math.round(q * 100) / 100; } if (rec.usos) extra.usos = rec.usos; if (id === 'lata_brasa') { extra.brasa = b.brasa.minutos; extra.brasaVisto = Math.floor(sim.tempo.minutos); } const queima = this.prazo.tipo(rec) === 'queima'; if (queima && d.usos && !extra.brasa) extra.usos = capricho === 'gambiarra' ? Math.min(d.usos, this.prazo.quanto(rec, q)) : Math.round(d.usos * (b.prazo.base + q * (1 - b.prazo.base))); if (d.material === 'metal' || !d.validade_dias) delete extra.validade_dias;
    if (capricho === 'gambiarra' && rec.prazo && !queima) { const n = this.prazo.quanto(rec, q); extra.prazo = { de: this.prazo.tipo(rec), resta: n, total: n, r: id }; } const [i] = entregar(sim, rec.resultado, rec.qtd ?? 1, extra); for (const k in rec.junto) entregar(sim, k, rec.junto[k]); sim.eventos.emitir('fabricou', { receita: id, item: i, capricho, q }); return i;
  }
  #porObjeto(id, rec, capricho, q) { const { sim } = this, l = this.lugarPara(rec); if (!l) return aviso(sim, 'oficio.parou', { por: t('oficio.motivo.sem_lugar') }, 'ruim'); const vida = Math.max(1, Math.round((sim.dados.moveis[rec.objeto].vida ?? 20) * (0.4 + q * 0.7))); const novo = { tipo: rec.objeto, x: l.x, z: l.z, k: l.k, r: 0, vida, q: Math.round(q * 100) / 100, feito: { r: id, c: capricho }, meu: true }; if (rec.queima) { novo.queima = rec.queima; novo.papel = true; } if (capricho === 'gambiarra' && rec.prazo) { const n = this.prazo.quanto(rec, q); novo.prazo = { de: 'hora', resta: n, total: n, r: id }; } const o = sim.mundo.por(novo); sim.eventos.emitir('fabricou', { receita: id, obj: o, capricho, q }); return o; }

  // ---- projeto longo -----------------------------------------------------------------------------------------------------
  #comecarProjeto(id, c, min) {
    const { sim } = this, g = this.gasto(c.j, c.f), com = gastar(sim, c.j); if (c.j.agua.litros) gastarAgua(sim, c.j.agua); let kg = 0; for (const p of com) kg += sim.dados.itens[p.tipo].peso_kg * p.unidades;
    const item = sim.itens.criar('obra_pela_metade', { apelido: t('oficio.projeto_de', { o: t(c.rec.nome) }), projeto: { r: id, c: c.capricho, feito: 0, total: Math.round(min * 10) / 10, mat: Math.round(g.mat * 100) / 100, q: 0, com: com.map(({ tipo, unidades, cond }) => ({ tipo, unidades: Math.round(unidades * 1000) / 1000, cond })), kg: Math.round(kg * 100) / 100 } }); sim.itens.dar(item); this.est.velho = true; this.trabalhar(item); return { texto: t('oficio.comecou_projeto', { o: t(c.rec.nome) }) };
  }
  motivoContinuar(item) { const { sim, b } = this, p = item?.projeto, rec = p && sim.dados.receitas[p.r]; if (!rec) return t('oficio.motivo.nao_existe'); this.est.olhar(true); if (!this.est.itens.some((c) => c.item === item)) return t('motivo.longe'); const f = ferramentas(sim, this.est, rec); if (!f.ok) return t('oficio.motivo.falta_ferramenta', { o: f.falta.toLowerCase() }); if (rec.bancada && !this.bancada()) return t('oficio.motivo.falta_bancada'); if (rec.objeto && !this.lugarPara(rec)) return t('oficio.motivo.sem_lugar'); if (claridade(sim) < b.escuro_nao_da) return t('oficio.motivo.escuro'); if (cercado(sim, b.cercado_m * 0.4)) return t('oficio.motivo.cercado'); return sim.acoes.atual ? t('motivo.ocupado') : null; }
  /** Trabalha até acabar ou ser interrompido. O que já foi feito fica no item, minuto a minuto. */
  trabalhar(item) {
    const { sim } = this, p = item.projeto, rec = sim.dados.receitas[p.r], base = p.feito, falta = p.total - base; const f = ferramentas(sim, this.est.olhar(true), rec), f1 = this.gasto({ partes: [] }, f).ferr; const parcela = (ate) => { const novo = Math.min(p.total, base + ate); if (novo <= p.feito) return; const nota = this.avaliar(rec, p.c, { ferr: f1, mat: p.mat }); p.q = (p.q * p.feito + nota.q * (novo - p.feito)) / novo; p.erro = ((p.erro || 0) * p.feito + nota.erro * (novo - p.feito)) / novo; p.feito = novo; };
    const acao = sim.acoes.comecar({ nome: t('oficio.fazendo.fazer', { o: t(rec.nome) }), segundos: segundosDe(sim, falta), pose: this.pose(rec), som: { tipo: rec.som || 'caminhar', cada: rec.som ? 1.3 : 1e9 }, receita: p.r, projeto: item, aoFim: () => { this.trabalho = null; parcela(falta); this.gastarFerramenta(f, rec, falta); sim.itens.gastar(item, 1); this.#concluir(p.r, rec, p.c, { q: p.q, erro: p.erro || 0 }, p.com, p.total); }, aoCancelar: (s, parte) => { this.trabalho = null; parcela(falta * parte); this.gastarFerramenta(f, rec, falta * parte); frase(sim, 'oficio.projeto_parou', { o: t(rec.nome), n: Math.round((p.feito / p.total) * 100) }, 'mundo'); } });
    this.trabalho = { acao, falta, parcela };
  }
  /** → [{ item, nome, parte 0..1, capricho, falta (min) }] */
  projetos() { const l = []; for (const c of this.est.olhar().itens) if (c.item.projeto) { const p = c.item.projeto; l.push({ item: c.item, nome: maiuscula(t(this.sim.dados.receitas[p.r].nome)), parte: p.feito / p.total, capricho: p.c, falta: Math.round(p.total - p.feito) }); } return l; }
  desmancharProjeto(item) { const { sim, b } = this, p = item.projeto, S = sim.sementes.para('oficio'); this.est.olhar(true); if (!p || !this.est.itens.some((c) => c.item === item)) return; sim.itens.gastar(item, 1); const volta = b.projeto_volta * (1 - (p.feito / p.total) * 0.5); for (const m of p.com) { const d = sim.dados.itens[m.tipo]; if (d.usos || d.etiquetas.includes('comida')) continue; const n = Number.isInteger(m.unidades) ? inteiro(S, m.unidades * volta) : Math.round(m.unidades * volta * 100) / 100; if (n >= 0.05) entregar(sim, m.tipo, n, { cond: Math.round(m.cond * 90) / 100 }); } aviso(sim, 'oficio.desmanchou', null, 'neutro'); }

  // ---- coar água ----------------------------------------------------------------------------------------------------------
  /** O filtro que há por perto, o melhor primeiro: { item, forca }. */
  filtro() { const f = this.est.ferramenta('#filtra_agua'); if (f) return { item: f.item, forca: 1 }; const c = this.est.ferramenta('#coador'); return c ? { item: c.item, forca: this.b.filtro.coador } : null; }
  motivoCoar({ item }) { const q = item?.liquido; if (!q || q.tipo !== 'agua') return t('oficio.motivo.sem_agua_dentro'); if (!this.est.olhar(true).itens.some((c) => c.item === item)) return t('motivo.longe'); if (!(Number(q.turva) > 0.05) && !(Number(q.quimica) > 0.05)) return t('oficio.motivo.ja_filtrada'); return !this.filtro() ? t('oficio.motivo.falta_ferramenta', { o: t('oficio.et.filtra_agua') }) : this.sim.acoes.atual ? t('motivo.ocupado') : null; }
  coar({ item }) {
    const { sim } = this, F = this.b.filtro; sim.acoes.comecar({ nome: t('oficio.fazendo.filtrar'), segundos: Math.max(2, item.liquido.litros * F.segundos_l), pose: 'agachar_mexer', som: { tipo: 'agua', cada: 2 }, aoFim: () => { this.est.olhar(true); const f = this.filtro(), q = item.liquido; if (!f || !q || q.tipo !== 'agua') return; if (Number(q.turva) > 0) q.turva = Math.round(q.turva * (1 - F.tira_turva * f.forca) * 100) / 100; if (Number(q.quimica) > 0) q.quimica = Math.round(q.quimica * (1 - F.contato * f.forca) * 100) / 100; if (f.item.usos !== undefined) sim.itens.gastar(f.item, Math.max(1, Math.round(q.litros))); this.prazo.usou(f.item, 'uso'); sim.itens.mexeu?.(); frase(sim, 'oficio.filtrou', null, 'mundo'); } });
  }

  // ---- telas e menu --------------------------------------------------------------------------------------------------------
  desmonte(alvo) { return this.conserto.desmonte(alvo); }
  consertos(item) { return this.conserto.consertos(item); }
  /** Cabo, lâmina, cano: o estado de cada peça e o que dá para trocar. */
  pecas(item) { const P = this.conserto.partes; return { partes: P.quadro(item), trocas: P.trocas(item) }; }
  descrever(item) { return this.conserto.descrever(item); }
  opcoesDoItem(item) {
    const { sim } = this, l = []; if (!sim.dados.itens[item?.tipo]) return l; if (item.projeto) { const p = item.projeto; l.push({ texto: t('oficio.acao.continuar', { o: t(sim.dados.receitas[p.r].nome), n: Math.round((p.feito / p.total) * 100) }), comando: 'ContinuarTrabalho', args: { item }, prioridade: 9 }, { texto: t('oficio.acao.desmanchar'), comando: 'Desmanchar', args: { item }, prioridade: -3 }); return l; }
    if (item.liquido?.tipo === 'agua' && Number(item.liquido.turva) > 0.05) { this.est.olhar(); if (this.filtro()) l.push({ texto: t('oficio.acao.filtrar'), comando: 'CoarAgua', args: { item }, prioridade: 6 }); } l.push(...this.conserto.opcoesDoItem(item), ...this.armadilhas.opcoesDoItem(item)); const ids = this.usos.get(item.tipo); if (ids) { let n = 0; for (const r of this.lista()) if (!r.motivo && ids.includes(r.id)) { l.push({ texto: t('oficio.acao.fabricar', { o: t(sim.dados.receitas[r.id].nome) }), comando: 'Fabricar', args: { receita: r.id, capricho: r.gambiarra ? 'gambiarra' : 'bem_feito' }, prioridade: -n * 0.1 }); if (++n === 3) break; } } return l;
  }
  opcoesDoObjeto(obj) { const l = [...this.armadilhas.opcoesDoObjeto(obj), ...this.conserto.opcoesDoObjeto(obj)]; if (this.sim.cozinha.tipoDeCalor?.(obj) === 'lenha' && alcanca(this.sim, obj, 2.4)) { this.est.olhar(); const r = this.sim.dados.receitas.lata_brasa; if (this.sim.cozinha.calorDe(obj).aceso) { if (this.est.candidatos(r.papeis[0]).length) l.push({ texto: t('oficio.acao.pegar_brasa'), comando: 'Fabricar', args: { receita: 'lata_brasa', capricho: 'bem_feito' }, prioridade: 2 }); } } return l; }
  opcoesSoltas() { return this.projetos().slice(0, 2).map((p) => ({ texto: t('oficio.acao.continuar', { o: p.nome.toLowerCase(), n: Math.round(p.parte * 100) }), comando: 'ContinuarTrabalho', args: { item: p.item }, prioridade: 2 })); }

  // ---- tempo ------------------------------------------------------------------------------------------------------------------
  passo(dt) { this.armadilhas.passo(dt); }
  minuto(m) { const w = this.trabalho; if (w) { if (this.sim.acoes.atual === w.acao) w.parcela(w.falta * (w.acao.t / w.acao.segundos)); else this.trabalho = null; } this.prazo.minuto(m); }
  hora() { this.prazo.hora(); this.armadilhas.hora(); }
  salvar() { if (this.trabalho && this.sim.acoes.atual === this.trabalho.acao) this.trabalho.parcela(this.trabalho.falta * (this.trabalho.acao.t / this.trabalho.acao.segundos)); return { armadilhas: this.armadilhas.salvar() }; }
  carregar(d) { this.trabalho = null; this.memoria.chave = ''; this.armadilhas.carregar(d?.armadilhas); }
}
export { nomeDoItem, nomeDoTipo, vivo, marcas };
