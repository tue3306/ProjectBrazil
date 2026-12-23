// Armários com senha. Cada senha está num papel, ou se deduz de dois: quem leu ganha as opções certas na hora de digitar. Arrombar também abre, mas demora, chama gente e quebra parte do que está dentro.
// Comandos: DigitarSenha { obj, senha } | ArrombarCofre { obj } | OlharCofre { obj }. O que há em cada um: balance/aeroporto.json › guardados.
import { t } from '../core/texto.js';
import { PAPEL_DO_COFRE, senhaDe } from '../world/geracao/regioes/aeroporto_traco.js';
const FERRAMENTAS = ['alavanca', 'marreta', 'machado'];
export class Cofres {
  constructor(a) { this.a = a; this.sim = a.sim; this.zerar(); }
  /** lidos: papéis de pista já lidos. erros e trava por cofre. */
  zerar() { this.lidos = {}; this.erros = {}; this.trava = {}; this.quebra = 0; }
  get b() { return this.a.b.cofre; }
  senha(id) { return this.a.b.senhas[id] ?? senhaDe(this.sim.semente, id); }
  ligar() {
    const { sim, a } = this, fechado = (o) => !!o?.cofre && !!o.trancada;
    sim.comandos.travas.push((nome, q) => ((nome === 'ForcarRecipiente' || nome === 'AbrirRecipiente') && fechado(q?.obj) ? t('aeroporto.motivo.cofre') : null));
    sim.comandos.registrar('DigitarSenha', { validar: (_, { obj, senha }) => (!fechado(obj) || typeof senha !== 'string' ? t('motivo.longe') : a.impede(obj) || (this.trava[obj.cofre] > sim.tempo.minutos ? t('aeroporto.motivo.cofre_travou') : null)), executar: (_, { obj, senha }) => { sim.acoes.comecar({ nome: t('aeroporto.fazendo.cofre'), segundos: this.b.digita_s, pose: 'mexer', alvo: sim.mundo.centro(obj), som: { tipo: 'tranca', cada: 1.1 }, aoFim: () => this.#digitou(obj, senha) }); } });
    sim.comandos.registrar('ArrombarCofre', { validar: (_, { obj }) => (!fechado(obj) ? t('motivo.longe') : a.impede(obj) || (this.#ferramenta() ? null : t('aeroporto.motivo.sem_alavanca'))), executar: (_, { obj }) => { const f = this.#ferramenta(); sim.acoes.comecar({ nome: t('aeroporto.fazendo.arromba'), segundos: this.b.arromba_s, pose: 'pregar', alvo: sim.mundo.centro(obj), aoFim: () => { this.quebra = 0; sim.itens.desgastar(f, 0.12); sim.corpo.gastar(this.b.cansa, 5); this.#abrir(obj, true); }, aoCancelar: () => { this.quebra = 0; } }); this.quebra = 0.01; this.onde = obj; } });
    sim.comandos.registrar('OlharCofre', { validar: (_, { obj }) => (fechado(obj) ? a.impede(obj) : t('motivo.longe')), executar: (_, { obj }) => { sim.eventos.emitir('frase', { texto: t(this.sabe(obj.cofre).length ? 'aeroporto.cofre.com_pista' : 'aeroporto.cofre.sem_pista'), tom: 'mundo' }); } });
    sim.interacoes.registrar((_, al) => {
      const o = al.tipo === 'objeto' ? al.obj : null; if (!fechado(o)) return null; const l = this.sabe(o.cofre).map((senha, i) => ({ texto: t('aeroporto.op.cofre_digita', { senha }), comando: 'DigitarSenha', args: { obj: o, senha }, prioridade: 14 - i })); l.push({ texto: t('aeroporto.op.cofre_arromba'), comando: 'ArrombarCofre', args: { obj: o }, prioridade: 5 }); if (l.length < 2) l.push({ texto: t('aeroporto.op.cofre_olha'), comando: 'OlharCofre', args: { obj: o }, prioridade: 9 }); return l;
    });
    sim.eventos.em('comando:feito', ({ nome, args }) => { if (nome !== 'LerBilhete') return; const id = args?.obj?.textoId || args?.item?.textoId; if (typeof id !== 'string' || !id.startsWith('aeroporto.') || this.lidos[id]) return; this.lidos[id] = true; if (PAPEL_DO_COFRE[id] || Object.values(a.b.pistas).includes(id)) a.diz('senha_anotada'); });
  }
  /** O que a pessoa tem para tentar neste armário: a senha escrita, ou as candidatas de quem só leu a charada. */
  sabe(cofre) { const papel = Object.keys(PAPEL_DO_COFRE).find((p) => PAPEL_DO_COFRE[p] === cofre); if (papel) return this.lidos[papel] ? [this.senha(cofre)] : []; const { pistas, escolhas } = this.a.b; return pistas[cofre] && this.lidos[pistas[cofre]] ? escolhas[cofre] : []; }
  #ferramenta() { for (const { item } of this.sim.itens.porPerto((i) => (i.cond ?? 1) > 0.08)) if (FERRAMENTAS.some((e) => this.sim.itens.tem(item, e))) return item; return null; }
  #digitou(o, senha) {
    if (this.sim.mundo.objetos.get(o.id) !== o || !o.trancada) return; const id = o.cofre; if (senha === this.senha(id)) return this.#abrir(o, false); this.erros[id] = (this.erros[id] || 0) + 1; if (this.erros[id] < this.b.erros) return this.a.diz('cofre_errou');
    this.erros[id] = 0; this.trava[id] = this.sim.tempo.minutos + this.b.trava_min; const c = this.sim.mundo.centro(o); this.a.som('alarme', c.x, c.z, o.k, this.b.alarme_m); this.a.diz('cofre_alarme', 'medo');
  }
  #abrir(o, forca) {
    if (this.sim.mundo.objetos.get(o.id) !== o || !o.trancada) return; const { sim, a } = this, itens = a.guardado(o.cofre), so = a.sorte; if (forca) for (const i of [...itens]) if (!sim.itens.tem(i, 'chave') && so.chance(this.b.quebra)) { if ((sim.dados.itens[i.tipo].etiquetas || []).some((e) => ['peca_aviao', 'arma', 'radio', 'luz'].includes(e))) i.cond = Math.min(i.cond ?? 1, so.entre(0.25, 0.5)); else itens.splice(itens.indexOf(i), 1); }
    sim.mundo.mudar(o, { trancada: false, itens, preparado: true, ...(forca ? { arrombado: true } : {}) }); a.diz(forca ? 'cofre_forcado' : 'cofre_abriu'); if (!forca) a.cronica('cofre', 2); sim.itens.abrirJa?.(o); sim.eventos.emitir('aeroporto:cofre', { id: o.cofre, forca });
  }
  /** Arrombando: pancada a cada três segundos. */
  passo(dt) { if (!this.quebra) return; if ((this.quebra -= dt) <= 0) { this.quebra = 3; const o = this.onde, c = this.sim.mundo.centro(o); this.a.som('arrombar', c.x, c.z, o.k, this.b.arromba_m); } }
  salvar() { return { lidos: Object.keys(this.lidos), erros: this.erros, trava: this.trava }; }
  carregar(d) { this.zerar(); for (const id of Array.isArray(d?.lidos) ? d.lidos : []) if (typeof id === 'string') this.lidos[id] = true; for (const c of ['erros', 'trava']) for (const [k, v] of Object.entries(d?.[c] || {})) if (Number.isFinite(v)) this[c][k] = v; }
}
