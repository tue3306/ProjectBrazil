// O que se prende numa porta ou janela que já existe: tábua, chapa, grade, tranca, corrente, pano, sino. E espiar por onde der.
import { t } from '../core/texto.js';
import { marca, movel, existe, perto, frase, aviso, barulho, soltar, gastar, agir, registrar, casas, minusculo, nomeMovel, Estoque, num, NADA, DX, DZ } from './base_util.js';
import { faltaDe } from './base_dano.js';

/** Reforço → campo do objeto que diz se ele está lá. */
export const CAMPO = { tabua: 'tabuas', chapa: 'chapa', grade: 'grade', ferrolho: 'ferrolho', corrente: 'corrente', escora: 'escora', olho: 'olho', veda: 'vedada', lona: 'lona', cortina: 'pano', plastico: 'plastico', sino: 'sino', latas: 'latas' };
const FECHADO = new Set(['tabua', 'chapa', 'ferrolho', 'escora', 'corrente', 'veda']), QUEBRADO = new Set(['tabua', 'chapa', 'grade', 'lona', 'plastico', 'vidro']);
/** O que volta quando se arranca. */
const VOLTA = { chapa: [['chapa_zinco', 1], ['sarrafo', 1]], grade: [['vergalhao', 3]], ferrolho: [['sucata_metal', 1], ['parafuso', 3]], corrente: [['corrente', 1]], escora: [['sarrafo', 2]], lona: [['lona', 1]], cortina: [['lencol', 1]], plastico: [['saco_plastico', 1]], sino: [['sucata_metal', 1]], latas: [['lata_vazia', 3], ['barbante', 1]], veda: [], olho: [] };

export class Reforco {
  constructor(dono) { this.dono = dono; this.sim = dono.sim; this.calado = new Map(); }
  get B() { return this.sim.dados['balance/base']; }
  tipoDe(o) { return marca(this.sim, o, 'janela') ? 'janela' : marca(this.sim, o, 'portao') ? 'portao' : marca(this.sim, o, 'porta') ? 'porta' : null; }
  /** O jogador está do lado de dentro desta porta? Na rua dos dois lados, vale a célula dona da porta. */
  porDentro(o) { const { sim } = this, j = sim.jogador, m = sim.mundo; const x = Math.floor(j.x), z = Math.floor(j.z); if (m.comodo(x, z, j.k)) return true; return x === o.x && z === o.z; }
  /** Por que este reforço não vai aqui, ou null. Não olha material. */
  naoCabe(o, qual, em) {
    const { sim, B } = this; if (!existe(sim, o)) return t('base.motivo.nada'); const tipo = this.tipoDe(o); if (!tipo || (em && !em.includes(tipo))) return t(`base.motivo.so_em.${em?.[0] || 'porta'}`); if (!perto(sim, o)) return t('motivo.longe');
    if (o.quebrada && !QUEBRADO.has(qual)) return t('motivo.quebrada'); if (o.aberta && FECHADO.has(qual)) return t('base.motivo.feche');
    switch (qual) {
      case 'tabua': return (o.tabuas || 0) >= B.tabua.max ? t('base.motivo.tabua_cheia') : null;
      case 'grade': return o.grade || o.tipo === 'janela_grade' ? t('base.motivo.ja_tem') : null;
      case 'ferrolho': case 'escora': return o[qual] ? t('base.motivo.ja_tem') : !this.porDentro(o) ? t('base.motivo.por_dentro') : null;
      case 'corrente': return o.corrente ? t('base.motivo.ja_tem') : null;
      case 'fechadura': return o.tipo === 'cerca_curral' ? t('base.motivo.sem_fechadura') : o.trancada && !sim.portas.temChave(o) && !this.porDentro(o) ? t('motivo.trancada') : null;
      case 'olho': return o.olho ? t('base.motivo.ja_tem') : movel(sim, o).vaza ? t('base.motivo.ja_ve') : null;
      case 'plastico': return !o.quebrada ? t('base.motivo.tem_vidro') : o.plastico ? t('base.motivo.ja_tem') : null;
      case 'vidro': return movel(sim, o).material !== 'vidro' ? t('base.motivo.nao_e_vidro') : !o.quebrada ? t('base.motivo.tem_vidro') : null;
      default: return o[CAMPO[qual]] ? t('base.motivo.ja_tem') : null;
    }
  }
  /** Prende. q: qualidade 0..1. */
  aplicar(o, qual, q = 0.6, gambi = false) {
    const { sim, B } = this, m = sim.mundo, R = B.reforco, forca = (0.7 + 0.45 * q) * (gambi ? B.gambiarra.vida : 1); const agora = Math.floor(sim.tempo.minutos); const c = m.centro(o);
    if (qual === 'tabua') { const n = (o.tabuas || 0) + 1; const antes = o.pregado?.q ?? q; m.mudar(o, { tabuas: n, vidaTabua: Math.max(o.vidaTabua ?? 0, Math.round(B.tabua.vida * Math.min(1, forca))), pregado: { q: casas((antes * (n - 1) + q) / n), cond: casas(Math.max(o.pregado?.cond ?? 0, 0.6 + 0.4 * q)), visto: agora, gambi: gambi || undefined }, trancada: o.trancada }); this.dono.vigiar(o); if (n === B.tabua.max) frase(sim, 'base.tabua.cheia'); return; }
    if (qual === 'chapa' || qual === 'escora' || qual === 'ferrolho') m.mudar(o, { [qual]: Math.round(R[qual] * forca), ...(qual === 'chapa' ? {} : { trancada: true }) });
    else if (qual === 'grade') m.mudar(o, { grade: true, vidaGrade: Math.round(R.grade * forca) });
    else if (qual === 'corrente') { const chave = this.novaChave(o); m.mudar(o, { corrente: Math.round(R.corrente * forca), trancada: true, chave }); barulho(sim, 'tranca', c.x, c.z, o.k, sim.jogador); }
    else if (qual === 'fechadura') { m.mudar(o, { chave: this.novaChave(o, 2), trancada: false }); frase(sim, 'base.fechadura.trocada'); }
    else if (qual === 'lona') m.mudar(o, { lona: true, cortina: true, tecido: true, vedada: o.quebrada ? true : o.vedada }); else if (qual === 'cortina') m.mudar(o, { pano: true, tecido: true, cortina: true });
    else if (qual === 'plastico') m.mudar(o, { plastico: true, vedada: true }); else if (qual === 'veda') m.mudar(o, { vedada: true });
    else if (qual === 'vidro') m.mudar(o, { quebrada: false, vida: this.dono.dano.max(o), plastico: false, aberta: false });
    else m.mudar(o, { [CAMPO[qual]]: true });
    const cond = casas(0.55 + 0.45 * q); m.mudar(o, { presos: { ...(o.presos || {}), [qual]: { cond, visto: agora, gambi: gambi || undefined } } }); this.dono.vigiar(o); aviso(sim, `base.preso.${qual}`, undefined, 'bom');
  }
  novaChave(o, copias = 1) { const { sim } = this; const id = `f_${o.id}_${Math.floor(sim.tempo.minutos)}`; for (let i = 0; i < copias; i++) sim.itens.dar(sim.itens.criar('chave', { abre: id })); return id; }
  /** Tira tábua por tábua; o prego entorta. */
  tirarTabua(o) {
    const { sim, B } = this, T = B.tabua, f = Estoque.de(sim).ferramenta('alavanca|martelo'); agir(sim, { nome: t('base.fazendo.tirar_tabua'), minutos: T.tirar_min, habilidade: 'carpintaria', dificuldade: 0.15, pose: 'pregar', som: 'quebra_madeira', cada: 4, ferramenta: f, alvo: sim.mundo.centro(o), confere: () => (existe(sim, o) && o.tabuas ? null : t('base.motivo.sem_tabua')),
      fim: () => { const s = sim.sementes.para('base'), n = o.tabuas - 1; sim.mundo.mudar(o, { tabuas: n, vidaTabua: n ? T.vida : undefined, ...(n ? {} : { pregado: undefined }) }); const boa = (o.pregado?.cond ?? 1) > 0.35 && s.chance(T.volta_tabua); const j = sim.jogador; soltar(sim, boa ? 'tabua' : 'sarrafo', 1, Math.floor(j.x), Math.floor(j.z), j.k); soltar(sim, 'prego', Math.round(T.pregos * T.volta_prego), Math.floor(j.x), Math.floor(j.z), j.k); } });
  }
  tirar(o, qual) {
    const { sim, B } = this; const min = qual === 'grade' ? B.reforco.tirar_min * 3 : B.reforco.tirar_min; agir(sim, { nome: t('base.fazendo.tirar_reforco'), minutos: min, pose: 'mexer', som: qual === 'grade' || qual === 'chapa' ? 'martelo' : undefined, alvo: sim.mundo.centro(o), confere: () => (existe(sim, o) && o[CAMPO[qual]] ? null : t('base.motivo.nada')),
      fim: () => { const { [qual]: foi, ...resto } = o.presos || {}; const campos = { [CAMPO[qual]]: false, presos: Object.keys(resto).length ? resto : undefined }; if (qual === 'chapa' || qual === 'escora' || qual === 'ferrolho' || qual === 'corrente') campos[CAMPO[qual]] = 0; if (qual === 'lona' || qual === 'cortina') campos.cortina = false; if (qual === 'plastico' || (qual === 'lona' && o.quebrada)) campos.vedada = false; if (qual === 'corrente') { campos.trancada = false; campos.chave = undefined; } if (qual === 'grade') campos.vidaGrade = undefined; sim.mundo.mudar(o, campos); const j = sim.jogador; for (const [tipo, n] of VOLTA[qual]) if ((foi?.cond ?? 1) > 0.3) soltar(sim, tipo, n, Math.floor(j.x), Math.floor(j.z), j.k); if (qual === 'corrente') soltar(sim, 'cadeado', 1, Math.floor(j.x), Math.floor(j.z), j.k); } });
  }
  presentes(o) { return Object.keys(VOLTA).filter((q) => q !== 'olho' && o[CAMPO[q]] && !(q === 'corrente' && !this.temChaveOuFerro(o)) && !((q === 'escora' || q === 'ferrolho') && !this.porDentro(o))); }
  temChaveOuFerro(o) { return this.sim.portas.temChave(o) || !!Estoque.de(this.sim).ferramenta('alavanca'); }

  // ---- espiar --------------------------------------------------------------------------------------------------------
  /** Olho mágico, fresta de tábua, beira de cortina ou buraco de fechadura. { vejo: [{ ser, dist }], frases } */
  oQueHa(o) {
    const { sim, B } = this, m = sim.mundo, j = sim.jogador, E = B.espiar; const deDentro = Math.floor(j.x) === o.x && Math.floor(j.z) === o.z ? true : ((j.x - (o.x + 0.5 + DX[o.lado] * 0.5)) * DX[o.lado] + (j.z - (o.z + 0.5 + DZ[o.lado] * 0.5)) * DZ[o.lado]) < 0; const xf = deDentro ? o.x + DX[o.lado] : o.x, zf = deDentro ? o.z + DZ[o.lado] : o.z; const kf = deDentro ? m.camadaPerto(xf, zf, m.altura(o.x, o.z, o.k)) : o.k; if (kf === NADA) return { vejo: [], escuro: false, x: xf, z: zf, k: o.k, bom: true };
    const bom = !!o.olho || marca(sim, o, 'janela') || !!movel(sim, o).vaza; const olho = m.altura(xf, zf, kf) + 1.5, vejo = []; const alcance = bom ? E.alcance_m : E.raio_m * 0.6;
    for (const s of sim.seresPerto(xf + 0.5, zf + 0.5, alcance)) { if (s === j || s.vivo === false) continue; const d = Math.hypot(s.x - xf - 0.5, s.z - zf - 0.5); if (d > 1.2 && sim.energia.claridade(s.x, s.z, s.k) < 0.07) continue; if (d > 0.8 && !m.ve(xf + 0.5, zf + 0.5, olho, s.x, s.z, (m.altura(s.x, s.z, s.k) || 0) + 1.3)) continue; vejo.push({ ser: s, dist: d }); }
    return { vejo: vejo.sort((a, b) => a.dist - b.dist), escuro: sim.energia.claridade(xf + 0.5, zf + 0.5, kf) < 0.07, x: xf, z: zf, k: kf, bom };
  }
  espiar(o) {
    const { sim } = this; agir(sim, { nome: t('base.fazendo.espiar'), minutos: this.B.espiar.min, semRitmo: true, pose: 'mexer', alvo: sim.mundo.centro(o), confere: () => (existe(sim, o) ? null : t('base.motivo.nada')),
      fim: () => { const r = this.oQueHa(o); const eles = r.vejo.filter((v) => sim.serenados.lista.includes(v.ser)), gente = r.vejo.filter((v) => sim.npcs.lista.includes(v.ser)); this.dono.espiando = { obj: o.id, x: r.x, z: r.z, k: r.k, ate: sim.segundos + 6 }; const n = eles.length;
        if (n) { const perto = eles[0].dist < 1.3; frase(sim, perto ? 'base.espiar.encostado' : n === 1 ? 'base.espiar.um' : n < 5 ? 'base.espiar.alguns' : 'base.espiar.muitos', { n, m: Math.round(eles[0].dist) }, 'medo'); sim.mente.abalar({ panico: perto ? 0.08 : 0.03, motivo: 'espiou' }); } else if (gente.length) frase(sim, 'base.espiar.gente', { n: gente.length }); else frase(sim, r.escuro ? 'base.espiar.breu' : 'base.espiar.nada'); sim.eventos.emitir('espiou', { obj: o, vejo: r.vejo }); } });
  }

  // ---- alarme de porta -------------------------------------------------------------------------------------------------
  tocar(o, quem) { const { sim } = this, A = this.B.alarme; const antes = this.calado.get(o.id) ?? -99; if (sim.segundos - antes < A.espera_s) return; if (this.calado.size > 40) this.calado.clear(); this.calado.set(o.id, sim.segundos); const c = sim.mundo.centro(o); barulho(sim, 'latas', c.x, c.z, o.k, quem ?? null, { alcance: o.sino ? A.sino_m : A.latas_m }); if (sim.jogador.dormindo && Math.hypot(c.x - sim.jogador.x, c.z - sim.jogador.z) < 20) sim.sono.perturbar(A.acorda, 'alarme'); }

  motivoTabua(o, gambi = false) { const d = this.sim.dados.construcoes.tabua_vao?.etapas[0], O = this.dono.obras; return this.naoCabe(o, 'tabua', ['porta', 'janela', 'portao']) || (d ? faltaDe(this.sim, O.usa(d, gambi), O.ferramentas(d, gambi)) : null); }
  ligar() {
    const { sim } = this; const ab = (o) => existe(sim, o) && !!this.tipoDe(o);
    registrar(sim, 'PregarTabua', { validar: (s, { obj, capricho }) => this.motivoTabua(obj, capricho === 'gambiarra'), executar: (s, { obj, capricho }) => this.dono.reforcar(obj, 'tabua_vao', capricho) });
    registrar(sim, 'TirarTabua', { validar: (s, { obj }) => (!ab(obj) ? t('base.motivo.nada') : !perto(s, obj) ? t('motivo.longe') : !obj.tabuas ? t('base.motivo.sem_tabua') : Estoque.de(s).ferramenta('alavanca|martelo') ? null : t('base.motivo.falta_arrancar')), executar: (s, { obj }) => this.tirarTabua(obj) });
    registrar(sim, 'TirarReforco', { validar: (s, { obj, qual }) => (!ab(obj) || !(qual in VOLTA) || !obj[CAMPO[qual]] ? t('base.motivo.nada') : !perto(s, obj) ? t('motivo.longe') : qual === 'corrente' && !this.temChaveOuFerro(obj) ? t('base.motivo.falta_chave') : (qual === 'escora' || qual === 'ferrolho') && !this.porDentro(obj) ? t('base.motivo.por_dentro') : null), executar: (s, { obj, qual }) => this.tirar(obj, qual) });
    registrar(sim, 'TrancarCadeado', { validar: (s, { obj, item }) => (!ab(obj) || marca(s, obj, 'janela') ? t('base.motivo.so_em.porta') : !perto(s, obj) ? t('motivo.longe') : obj.quebrada ? t('motivo.quebrada') : obj.aberta ? t('base.motivo.feche') : obj.corrente ? t('base.motivo.ja_tem') : item ? (item.tipo === 'cadeado' ? null : t('base.motivo.nao_e_cadeado')) : Estoque.de(s).tem('cadeado') >= 1 ? null : t('base.motivo.falta_cadeado')),
      executar: (s, { obj, item }) => agir(s, { nome: t('base.fazendo.cadeado'), minutos: 0.6, semRitmo: true, som: 'tranca', alvo: s.mundo.centro(obj), confere: () => (existe(s, obj) && !obj.aberta && !obj.quebrada ? null : t('base.motivo.feche')), fim: () => { if (item && s.itens.porPerto((i) => i.id === item.id).length) s.itens.gastar(item, 1); else if (gastar(s, 'cadeado', 1) === null) return; const abre = this.novaChave(obj); s.mundo.mudar(obj, { corrente: Math.round(this.B.reforco.corrente * 0.5), trancada: true, chave: abre, presos: { ...(obj.presos || {}), corrente: { cond: 1, visto: Math.floor(s.tempo.minutos) } } }); this.dono.vigiar(obj); aviso(s, 'base.preso.corrente', undefined, 'bom'); } }) });
    registrar(sim, 'Espiar', { validar: (s, { obj }) => (!ab(obj) ? t('base.motivo.nada') : !perto(s, obj) ? t('motivo.longe') : obj.aberta || (obj.quebrada && !obj.tabuas) ? t('base.motivo.ja_aberta') : obj.chapa && !obj.olho ? t('base.motivo.chapa_tapa') : null), executar: (s, { obj }) => this.espiar(obj) });
    sim.eventos.em('objeto:golpe', ({ obj, quem }) => { if (obj.sino || obj.latas) this.tocar(obj, quem); });
    sim.eventos.em('objeto:mudou', ({ obj, campos }) => { if (!('aberta' in campos) || sim.carregando) return; if (obj.sino || obj.latas) this.tocar(obj, null); if (campos.aberta && (obj.escora || obj.vedada)) { const tem = obj.escora; sim.mundo.mudar(obj, { escora: 0, ...(marca(sim, obj, 'porta') ? { vedada: false } : {}) }); if (tem) { soltar(sim, 'sarrafo', 2, obj.x, obj.z, obj.k); const c = sim.mundo.centro(obj); barulho(sim, 'golpe', c.x, c.z, obj.k, sim.jogador); } } if (campos.aberta && obj.ferrolho) sim.mundo.mudar(obj, { ferrolho: num(obj.ferrolho, this.B.reforco.ferrolho) }); });
  }
  nome(o) { return minusculo(nomeMovel(this.sim, o)); }
}
