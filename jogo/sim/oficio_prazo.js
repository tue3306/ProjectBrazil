// A gambiarra tem dia para acabar. O prazo nasce com a peça, é conhecido antes de fazer e avisa antes de falhar. Também cuida da brasa carregada na lata.
import { limitar } from '../core/contas.js';
import { t } from '../core/texto.js';
import { nomeDoItem, maiuscula, efeito, frase, aviso, entregar } from './oficio_comum.js';

export class Prazo {
  constructor(oficina) { this.o = oficina; this.sim = oficina.sim; this.b = this.sim.dados['balance/oficio']; this.fim = []; this.obras = new Map(); }
  ligar() {
    const { eventos } = this.sim; eventos.em('golpe', (g) => { const j = this.sim.jogador; if (g.de !== j) return; const i = j.maos.dir?.tipo === g.arma ? j.maos.dir : j.maos.esq?.tipo === g.arma ? j.maos.esq : null; if (i) this.usou(i, 'golpe'); });
    eventos.em('objeto:novo', ({ obj }) => { if (obj.prazo) this.obras.set(obj.id, obj); }); eventos.em('objeto:saiu', ({ obj }) => this.obras.delete(obj.id)); eventos.em('setor:saindo', ({ setor }) => { for (const id of setor.ids) this.obras.delete(id); });
    eventos.em('setor:entrou', ({ setor, minutosFora }) => { for (const id of setor.ids) { const o = this.sim.mundo.objetos.get(id); if (o?.prazo) { this.obras.set(id, o); if (minutosFora >= 60) this.usouObra(o, Math.floor(minutosFora / 60)); } } });
    eventos.em('golpe', (g) => { if (g.em !== this.sim.jogador || !(g.dano > 0)) return; for (const i of Object.values(this.sim.jogador.vestindo || {})) if (i?.prazo?.de === 'hora') this.usou(i, 'hora', this.b.prazo.pancada_h); });
  }
  /** 'golpe' para arma, 'uso' para ferramenta que não bate, 'queima' para o que se consome aceso, 'hora' para o que se veste, carrega ou fica montado. */
  tipo(rec) { return rec.grupo === 'arma' ? 'golpe' : rec.grupo === 'ferramenta' || rec.grupo === 'agua' ? 'uso' : rec.grupo === 'luz' && this.sim.dados.itens[rec.resultado]?.usos ? 'queima' : 'hora'; }
  quanto(rec, q) { const P = this.b.prazo; return rec.prazo ? Math.max(1, Math.round(rec.prazo * (P.base + q * P.qualidade) * Math.max(0.4, 1 + efeito(this.sim, 'gambiarra')))) : 0; }
  texto(rec, n) { const de = this.tipo(rec); return de === 'hora' ? (n >= 40 ? t('oficio.dura.dias', { n: Math.round(n / 24) }) : t('oficio.dura.horas', { n })) : t(`oficio.dura.${de}s`, { n }); }
  /** Gastou um tanto. Avisa quando está perto e desmancha quando chega a hora. */
  usou(item, de, n = 1) {
    const p = item?.prazo; if (!p || p.de !== de) return false; if (this.sim.dados.receitas[p.r]?.resultado !== item.tipo) { delete item.prazo; return false; } p.resta = Math.max(0, Math.round((p.resta - n) * 1000) / 1000); if (p.resta <= 0) { this.falhar(item); return true; } if (!p.avisou && p.resta <= Math.max(1, p.total * this.b.prazo.avisa)) { p.avisou = true; const rec = this.sim.dados.receitas[p.r]; frase(this.sim, `oficio.avisa.${rec?.falha || 'solta'}`, { o: nomeDoItem(this.sim, item) }, 'corpo'); this.sim.eventos.emitir('gambiarra:avisou', { item }); } return false;
  }
  falhar(item) {
    const { sim } = this, rec = sim.dados.receitas[item.prazo.r], S = sim.sementes.para('oficio'), j = sim.jogador; const o = nomeDoItem(sim, item), tipo = item.tipo; const era = Object.values(j.vestindo || {}).includes(item) || j.maos.dir === item || j.maos.esq === item; if (item.itens?.length) { for (const i of item.itens.splice(0)) sim.itens.largar(i, Math.floor(j.x), Math.floor(j.z), j.k); }
    delete item.prazo; sim.itens.gastar(item, item.qtd ?? 1); for (const k in rec?.volta) { const n = Math.floor(rec.volta[k] * this.b.prazo.sobra + S.n()); if (n > 0) for (const i of [sim.itens.criar(k, { qtd: Math.min(n, Math.max(1, Math.round(rec.volta[k]))), cond: 0.4 })]) sim.itens.largar(i, Math.floor(j.x), Math.floor(j.z), j.k); }
    aviso(sim, `oficio.falha.${rec?.falha || 'solta'}`, { o: maiuscula(o) }, 'ruim'); sim.som.emitir({ tipo: ['racha', 'solta'].includes(rec?.falha) ? 'quebra_madeira' : 'golpe', x: j.x, z: j.z, k: j.k, alcance: 6, fonte: j }); sim.eventos.emitir('gambiarra:falhou', { tipo, receita: rec ? item.feito?.r : null, noCorpo: era });
  }
  /** O que ficou montado (jirau, varal, rede, armadilha) também cede, com aviso para quem estiver perto. */
  usouObra(o, n = 1) {
    const { sim } = this, p = o.prazo, rec = sim.dados.receitas[p.r], falha = rec?.falha || 'solta', nome = t(sim.dados.moveis[o.tipo].nome), perto = Math.hypot(o.x - sim.jogador.x, o.z - sim.jogador.z) < 12 && o.k === sim.jogador.k; const resta = Math.max(0, Math.round((p.resta - n) * 1000) / 1000);
    if (resta <= 0) { this.obras.delete(o.id); const c = sim.mundo.centro(o), S = sim.sementes.para('oficio'); const v = this.o.conserto.comoDesmontar({ ...o, itens: undefined, panelas: undefined, penduradas: undefined }, true)?.volta || {}; sim.mundo.tirar(o); for (const k in v) { const q = Math.floor(v[k] * this.b.prazo.sobra + S.n()); if (q > 0) sim.itens.largar(sim.itens.criar(k, { qtd: q, cond: 0.4 }), c.x, c.z, o.k); } if (perto) aviso(sim, `oficio.falha.${falha}`, { o: maiuscula(nome) }, 'ruim'); sim.som.emitir({ tipo: 'quebra_madeira', x: c.x, z: c.z, k: o.k, alcance: 7, fonte: o }); sim.eventos.emitir('gambiarra:falhou', { tipo: o.tipo, receita: p.r, obj: o, noCorpo: false }); return; }
    const avisa = !p.avisou && resta <= Math.max(1, p.total * this.b.prazo.avisa); sim.mundo.mudar(o, { prazo: { ...p, resta, ...(avisa && perto ? { avisou: true } : {}) } }); if (avisa && perto) { frase(sim, `oficio.avisa.${falha}`, { o: maiuscula(nome) }, 'corpo'); sim.eventos.emitir('gambiarra:avisou', { obj: o }); }
  }
  hora() { for (const o of [...this.obras.values()]) this.usouObra(o); }
  minuto(m) {
    const { sim } = this, j = sim.jogador; if (!j.vivo) return; if (m % 10 === 0) { const l = this.fim; l.length = 0; const v = j.vestindo || {}; for (const s in v) if (v[s]?.prazo) l.push(v[s]); for (const s of ['dir', 'esq']) if (j.maos[s]?.prazo && !l.includes(j.maos[s])) l.push(j.maos[s]); if (j.maos.dir?.ligado || !l.length) for (const i of sim.itens.todosDoJogador()) if (i.prazo && (i.ligado || i.aceso) && !l.includes(i)) l.push(i); for (const i of [...l]) this.usou(i, 'hora', 1 / 6); }
    this.brasa(m);
  }
  /** A brasa come a lata: esfria com o tempo e com a chuva; no fim sobra lata e cinza. */
  brasa() {
    const { sim } = this, j = sim.jogador, B = this.b.brasa; const l = this.fim; l.length = 0; for (const q of sim.itens.todosDoJogador()) { const i = q?.item ?? q; if (i?.brasa > 0) l.push(i); } if (!l.length) return; const chuva = sim.mundo.coberto(j.x, j.z, j.k) ? 0 : sim.clima.agora(j.x, j.z).chuva || 0;
    const agora = Math.floor(sim.tempo.minutos); for (const i of l) { const antes = i.brasa, parada = Math.max(1, agora - (i.brasaVisto ?? agora - 1)); i.brasaVisto = agora; i.brasa = Math.max(0, antes - parada - chuva * B.chuva); const max = sim.dados.itens.lata_brasa.usos || 1; i.usos = Math.max(0, Math.ceil((i.brasa / B.minutos) * max)); if (antes > B.minutos * B.aviso && i.brasa <= B.minutos * B.aviso) frase(sim, chuva > 0.05 ? 'oficio.brasa.chuva' : 'oficio.brasa.fraca', null, 'mundo'); if (i.brasa <= 0) { delete i.brasa; delete i.brasaVisto; sim.itens.gastar(i, i.usos > 0 ? i.usos : i.qtd ?? 1); if (sim.itens.todosDoJogador().some((q) => (q?.item ?? q) === i)) { i.usos = 0; sim.itens.gastar(i, 1); } entregar(sim, 'cinza', 1); frase(sim, 'oficio.brasa.apagou', null, 'mundo'); } }
  }
}
export { limitar };
