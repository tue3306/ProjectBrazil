// O que se lê de um item: nome, linha de detalhe e frases. As frases são fixas para cada item (não ficam trocando enquanto a pessoa olha).
import { frases, t, temTexto } from '../core/texto.js';
import { Sorteio, mistura } from '../core/sementes.js';
import { maior, nivel } from './itens_base.js'; import { nomesSoltos } from './saque.js';
const num = (v) => String(Math.round(v * 100) / 100).replace('.', ',');
const soma = (s) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };

export class Textos {
  constructor(I) { this.I = I; this.sim = I.sim; this.b = I.b; }
  /** Uma frase da lista, sempre a mesma para o mesmo item. */
  fixa(chave, item, v) { const l = frases(chave); if (!l.length) return ''; let s = l[soma(item.id + chave) % l.length]; if (v) s = s.replace(/\{(\w+)\}/g, (tudo, n) => v[n] ?? tudo); return s; }
  nome(item) {
    if (item.apelido) return item.apelido; const d = this.I.def(item); if (!d) return item.tipo; if (item.presente) return t('itens.nome.presente'); let n = t(d.nome); const l = item.liquido; if (l && !d.vem) n = t('itens.nome.com_liquido', { nome: n, liquido: this.liquido(l) }); if (item.aberta) n = t('itens.nome.aberta', { nome: n }); if (item.papel?.nome && COM_DONO.has(item.tipo)) n = t('itens.nome.de', { nome: n, dono: item.papel.nome }); return n;
  }
  liquido(l) { const c = `itens.liquido.${l.tipo}`; if (l.tipo === 'agua' && !l.salgada) return t(this.grau(l.quimica) > 0.35 ? 'itens.liquido.agua_quimica' : this.grau(l.turva) > 0.35 ? 'itens.liquido.agua_turva' : 'itens.liquido.agua'); return temTexto(c) ? t(c) : l.tipo; }
  grau(v) { return v === true ? 0.8 : Number(v) || 0; }
  /** Conteúdo de papel, já com os nomes no lugar. null se não tem o que ler. */
  papel(item) {
    const d = this.I.def(item), p = item.papel, cat = p?.c || d.texto; if (!cat) return null; const chave = `itens.papel.${cat}`; if (!temTexto(chave)) return null; if (item.borrado) return this.fixa('itens.ler.borrado', item); const l = frases(chave); let s = l[(p?.n ?? soma(item.id)) % l.length]; /* papel que uma cena deixou no chão não passou pelo saque e não tem de quem é: a gente do nome sai do próprio item, sempre a mesma */ let gente = null; return s.replace(/\{(\w+)\}/g, (tudo, n) => p?.[n] ?? (gente ??= nomesSoltos(this.sim, new Sorteio(mistura(this.sim.semente, 'papel', item.id))))[n] ?? tudo);
  }
  jaLi(item) { const d = this.I.def(item), l = this.sim.jogador.caderno.lidos; if (d.ensina) return this.parte(item) >= 1; return l.includes(`papel:${item.id}`); }
  /** Quanto do livro já li, 0 a 1. */
  parte(item) { return this.sim.habilidades.parteLida?.(item) ?? (this.sim.jogador.caderno.lidos.includes(item.tipo) ? 1 : 0); }
  detalhe(item) {
    const d = this.I.def(item), l = [], b = this.b; if (item.qtd > 1) l.push(t('itens.detalhe.qtd', { n: Math.round(item.qtd * 10) / 10 }).replace('.', ',')); else if (item.qtd < 0.97) l.push(t(item.qtd > 0.7 ? 'itens.detalhe.quase_todo' : item.qtd > 0.4 ? 'itens.detalhe.metade' : item.qtd > 0.15 ? 'itens.detalhe.pouco' : 'itens.detalhe.resto'));
    if (item.liquido) l.push(t('itens.detalhe.liquido', { tem: num(item.liquido.litros), cabe: num(d.liquido_l || item.liquido.litros), qual: this.liquido(item.liquido) })); else if (d.liquido_l) l.push(t('itens.detalhe.vazia', { cabe: num(d.liquido_l) }));
    if (this.come(item) && d.validade_dias) l.push(t(`itens.frescor.${nivel(b.frescor.niveis, this.I.T.frescor(item))}`)); else if (d.golpe || d.etiquetas.includes('ferramenta') || d.pilhas || d.veste) { const n = nivel(b.cond, item.cond ?? 1); if (n) l.push(t(`itens.cond.${n}`)); }
    if (d.pilhas) l.push(t(`itens.carga.${item.carga <= 0 ? 4 : nivel([0.7, 0.35, 0.12], item.carga ?? 1)}`)); if (d.usos && (item.usos ?? d.usos) < d.usos * 0.98) { const p = item.usos / d.usos; l.push(d.etiquetas.includes('luz_fogo') ? t(p > 0.6 ? 'itens.usos.vela_boa' : p > 0.25 ? 'itens.usos.vela_meia' : 'itens.usos.vela_fim') : t(p > 0.6 ? 'itens.usos.bastante' : p > 0.25 ? 'itens.usos.metade' : 'itens.usos.fim')); }
    if (item.aceso || item.ligado) l.push(t(item.aceso ? 'itens.detalhe.aceso' : 'itens.detalhe.ligado')); if ((item.umid || 0) > 0.25 && d.material !== 'comida') l.push(t(item.umid > 0.65 ? 'itens.detalhe.encharcado' : 'itens.detalhe.umido')); if (item.sangue > 0.12) l.push(t('itens.detalhe.sangue')); if (d.ensina) l.push(t('itens.detalhe.livro', { li: Math.floor(this.parte(item) * d.paginas + 1e-6), tem: d.paginas })); if (item.marcado) l.push(t('itens.detalhe.marcado')); if (!l.length) l.push(t(d.etiquetas.includes('podre') ? 'itens.frescor.4' : `itens.cond.${nivel(b.cond, item.cond ?? 1)}`)); return l.join(', ');
  }
  come(item) { const d = this.I.def(item); return d.etiquetas.includes('comida') || (d.etiquetas.includes('bebida') && !d.recipiente_l); }
  descricao(item) {
    const { I, b } = this, d = I.def(item), l = [], por = (chave, v) => { const s = this.fixa(chave, item, v); if (s) l.push(s); }; const base = `item.${item.tipo}.d`; const lido = this.papel(item) || d.ensina ? this.jaLi(item) : undefined;
    if (item.presente) por('itens.estado.presente'); else if (temTexto(base)) por(base); else if (d.etiquetas.includes('prato')) por('itens.prato');
    if (item.era && I.sim.dados.itens[item.era]) por('itens.estado.era', { nome: t(I.sim.dados.itens[item.era].nome) });
    if (this.come(item) && d.validade_dias) {
      const f = I.T.frescor(item), n = nivel(b.frescor.niveis, f); if (I.T.lataFechada(item)) { if (item.estufada) por('itens.estado.estufada'); else if ((item.cond ?? 1) < 0.45) por('itens.estado.lata_amassada'); } else if (n >= 2) { const jeito = d.etiquetas.includes('carne') ? 'carne' : d.etiquetas.includes('peixe') ? 'peixe' : d.etiquetas.includes('seco') ? 'seco' : d.etiquetas.includes('fruta') || d.etiquetas.includes('legume') ? 'fruta' : 'comida'; por(`itens.cheiro.${jeito}.${Math.min(n, 4)}`); }
      if ((item.umid || 0) > b.frescor.molhada_de) por('itens.estado.comida_molhada'); if (item.aberta && n < 3) por('itens.estado.lata_aberta'); if (d.etiquetas.includes('precisa_cozinhar') && !item.cozido) por('itens.estado.cru'); if (d.etiquetas.includes('toxico_cru') && !item.processada) por('itens.estado.brava');
    }
    if (item.liquido) { const q = item.liquido; if (q.salgada) por('itens.agua.salgada'); else if (q.tipo === 'agua') por(this.grau(q.quimica) > 0.35 ? 'itens.agua.quimica' : this.grau(q.turva) > 0.35 ? 'itens.agua.turva' : q.tratada ? 'itens.agua.tratada' : 'itens.agua.duvida'); }
    if (d.veste && PANO.has(d.material)) { const n = 3 - nivel([...b.roupa.sujo].reverse(), item.sujo || 0); if (n) por(`itens.roupa.sujo.${n}`); const s = 3 - nivel([...b.roupa.sangue].reverse(), item.sangue || 0); if (s) por(`itens.roupa.sangue.${s}`); const r = nivel(b.roupa.rasgo, item.cond ?? 1); if (r) por(`itens.roupa.rasgo.${r}`); if (item.umid > 0.5) por('itens.roupa.molhada'); if (item.mofo) por('itens.roupa.mofo'); if (item.sujo > 0.55 && item.umid > 0.3) por('itens.roupa.cheiro'); if (item.mancha && !(item.sangue > 0.12)) por('itens.roupa.mancha'); }
    else { if (item.ferrugem > 0.15) por(item.ferrugem > 0.5 ? 'itens.estado.muita_ferrugem' : 'itens.estado.ferrugem'); if (item.sangue > 0.25) por(d.golpe ? 'itens.estado.arma_sangue' : 'itens.estado.sangue'); if (d.golpe && (item.cond ?? 1) < 0.3) por('itens.estado.vai_quebrar'); }
    if (d.etiquetas.includes('celular') || (d.etiquetas.includes('bateria_bolso') && Number.isFinite(item.carga))) l.push(t('item.celular_estado', { n: Math.round((item.carga ?? 0) * 100) })); if (d.pilhas && item.carga <= 0) por('itens.estado.sem_pilha'); if (item.abre && item.deOnde) por('itens.estado.chave_serve', { onde: item.deOnde }); if (item.dono && !item.lembranca) por('itens.estado.dono', { dono: item.dono }); if (item.itens) { if (item.itens.length) l.push(t('itens.estado.dentro', { lista: this.lista(item.itens, 4) })); else por('itens.estado.bolsa_vazia'); }
    if (d.material === 'papel' && item.borrado) por('itens.estado.borrado'); if (lido) l.push(t(d.ensina ? 'itens.estado.livro_lido' : 'itens.estado.ja_li')); if (item.historia) l.push(item.historia); if (item.lembranca) por('itens.estado.memoria');
    try { for (const s of this.sim.cozinha.descrever?.(item) || []) if (s && !l.includes(s)) l.push(s); } catch { /* cozinha sem opinião sobre este item */ }
    return { nome: maior(this.nome(item)), detalhe: this.detalhe(item), frases: l, kg: I.L.kg(item), vol: I.L.vol(item), ...(lido === undefined ? {} : { lido }) };
  }
  /** "duas latas de milho, isqueiro e mais 3 coisas" */
  lista(l, max = 5) { const n = l.slice(0, max).map((i) => (i.qtd > 1 ? t('itens.lista.varios', { n: Math.round(i.qtd), nome: this.nome(i) }) : this.nome(i))); const resto = l.length - max; if (resto > 0) n.push(t(resto === 1 ? 'itens.lista.mais_um' : 'itens.lista.mais', { n: resto })); return n.length < 2 ? n[0] || '' : `${n.slice(0, -1).join(', ')} ${t('itens.lista.e')} ${n[n.length - 1]}`; }
}
const PANO = new Set(['tecido', 'couro', 'palha', 'borracha', 'papel']);
const COM_DONO = new Set(['documento', 'prontuario', 'receita_medica', 'bloco_ocorrencia']);
