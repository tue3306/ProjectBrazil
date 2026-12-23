// Favor pedido e favor cumprido: trazer uma coisa, levar um recado, limpar a volta da casa. Tem prazo, tem quem espere, e quem some fica devendo.
import { t } from '../core/texto.js';
import { limitar } from '../core/contas.js';
import { tirarDaLista } from './npcs_corpo.js';

export class Favores {
  constructor(npcs) { this.n = npcs; this.sim = npcs.sim; }
  get r() { return this.n.sorteio; }
  itens(f) { return this.sim.itens.todosDoJogador().filter((i) => (f.item && i.tipo === f.item) || (f.etiqueta && this.sim.itens.tem(i, f.etiqueta))); }
  tenho(f) { let n = 0; for (const i of this.itens(f)) n += i.qtd; return n >= (f.qtd || 1); }
  /** O que esta pessoa pediria agora. Elenco: o pedido da história dela, uma vez; depois, o que falta. */
  proposta(s) {
    const d = this.sim.dados.npcs.elenco[s.id]?.favor; if (d && !s.fezFavor && (d.tipo !== 'recado' || this.n.porId(d.para)?.vivo)) return { ...d, qtd: d.qtd || 1, proprio: true }; const r = this.r; if (s.mem.filter((m) => m.tipo === 'favor_feito').length > 6) return null;
    if (this.n.feridaAberta(s) || s.doente) return { tipo: 'trazer', item: 'gaze_esteril', etiqueta: 'curativo', qtd: 1 }; const b = s.grupo ? this.sim.grupos.faltas(s.grupo)[0] : this.sim.escambo.desejo(s); if (b && r.chance(0.65)) { const itens = Object.keys(this.sim.dados.grupos.bens[b]?.itens || {}); if (itens.length) return { tipo: 'trazer', item: r.um(itens), etiqueta: this.sim.dados.grupos.bens[b].etiquetas[0], qtd: r.inteiro(1, 2), bem: b }; }
    if (r.chance(0.5)) return { tipo: 'limpar', qtd: r.inteiro(3, 6) }; const outro = [...this.n.gente.values()].filter((o) => o !== s && o.vivo && o.fixo && o.grupo && o.grupo !== s.grupo); return outro.length ? { tipo: 'recado', para: r.um(outro).id, qtd: 1 } : null;
  }
  textoDe(s, f) { const d = f.item ? this.sim.dados.itens[f.item] : null; return f.tipo === 'trazer' ? t('sociedade.favor.trazer', { qtd: f.qtd, item: t(d.nome).toLowerCase() }) : f.tipo === 'recado' ? t('sociedade.favor.recado', { para: this.n.porId(f.para)?.apelido || '' }) : t('sociedade.favor.limpar', { qtd: f.qtd }); }
  pedir(c, s) {
    const p = this.proposta(s); if (!p) return c.diz(c.cat('favor_pedido', {}, null, { sub: 'nada' })); const item = p.item ? t(this.sim.dados.itens[p.item].nome).toLowerCase() : '', fala = p.proprio && this.n.fala.propria(s, 'favor') || c.cat('favor_pedido', { coisa: item, nome: this.n.porId(p.para)?.apelido, quantos: p.qtd, qtd: p.qtd }, null, { sub: p.tipo }); c.diz(fala); const a = c.atual; a.no = 'escolha';
    a.escolhas = [{ id: 'favor_aceito', texto: t('sociedade.opcao.favor_aceito', { texto: this.textoDe(s, p) }), faz: () => this.aceitar(c, s, p) }, { id: 'favor_recusado', texto: t('sociedade.opcao.favor_recusado'), faz: () => { this.n.vida.lembrar(s, 'recusou', { peso: s.tracos.bondade > 0.7 ? 0.4 : 1 }); c.diz(c.cat('reservado')); } }];
  }
  aceitar(c, s, p) {
    const agora = Math.floor(this.sim.tempo.minutos); s.favor = { estado: 'aceito', ...p, feitos: 0, em: agora, ate: agora + 1440 * (p.tipo === 'recado' ? 20 : 10) }; const texto = this.textoDe(s, p), alvo = p.tipo === 'recado' ? this.n.porId(p.para) : s; if (p.leva && this.sim.dados.itens[p.leva]) { const l = s.bolsos.itens.find((i) => i.tipo === p.leva); if (l) this.sim.itens.dar(tirarDaLista(this.sim, s.bolsos.itens, l, l.qtd)); else this.sim.itens.dar(this.sim.itens.criar(p.leva)); }
    this.sim.mapa.anotar({ texto: t('sociedade.nota.favor', { nome: s.apelido, texto }), x: alvo?.x, z: alvo?.z, tipo: 'pista', marca: `favor:${s.id}:${agora}` }); c.diz(c.cat('favor_sim')); this.n.registrar('favor_pedido', { quem: s.id, tipo: p.tipo });
  }
  entregar(c, s) { const f = s.favor; let falta = f.qtd; for (const i of this.itens(f).sort((a, b) => (b.tipo === f.item) - (a.tipo === f.item))) { if (falta <= 0) break; const q = Math.min(falta, i.qtd); const parte = i.qtd > q ? this.sim.itens.separar(i, q) : (this.sim.itens.tirar(i), i); falta -= q; if (s.grupo && f.bem) this.sim.grupos.porItem(s.grupo, parte); else s.bolsos.itens.push(parte); } this.concluir(c, s); }
  concluir(c, s) {
    const f = s.favor; f.estado = 'feito'; if (f.proprio) s.fezFavor = true; const x = f.proprio && this.n.fala.propria(s, 'favor_feito') || c.cat('favor_feito', { nome: this.n.porId(f.para)?.apelido }); this.n.vida.lembrar(s, 'favor_feito', { peso: f.proprio ? 1.3 : 1 }); s.credito = limitar((s.credito || 0) + 12, 0, 40); s.favor = null; this.sim.cronica.registrar(t('sociedade.cronica.favor', { nome: s.apelido }), 0.25, { tipo: 'gente', ser: s.id }); this.sim.mente.aliviar({ tristeza: 0.06, solidao: 0.08 }); this.n.registrar('favor_feito', { quem: s.id }); c.diz(x);
  }
  /** Quem mandou recado para esta pessoa e ainda espera? */
  recadoPara(s) { for (const g of this.n.gente.values()) if (g.favor?.estado === 'aceito' && g.favor.tipo === 'recado' && g.favor.para === s.id && !g.favor.entregue) return { de: g, f: g.favor }; return null; }
  darRecado(c, s) { const r = this.recadoPara(s); if (!r) return; r.f.entregue = true; if (r.f.leva) { const i = this.sim.itens.todosDoJogador().find((x) => x.tipo === r.f.leva); if (i) { this.sim.itens.tirar(i); s.bolsos.itens.push(i); } } s.vinculos[r.de.id] ??= { tipo: 'amigo', v: 0.3 }; s.vinculos[r.de.id].v = limitar(s.vinculos[r.de.id].v + 0.12, -1, 1); this.n.vida.lembrar(s, 'ajudou', { peso: 0.6 }); s.tristeza = Math.max(0, s.tristeza - 0.1); c.diz(c.cat('recado', { nome: r.de.apelido }, null, { sub: 'entregue' })); }
  /** Serenado morto pelo jogador perto da casa de quem pediu. */
  matou(x, z) { for (const g of this.n.gente.values()) { const f = g.favor; if (f?.estado !== 'aceito' || f.tipo !== 'limpar' || f.feitos >= f.qtd) continue; const c = g.lar && g.lar.x != null ? g.lar : g; if (Math.hypot(c.x - x, c.z - z) < 85 || Math.hypot(g.x - x, g.z - z) < 85) f.feitos++; } }
  dia() { const agora = this.sim.tempo.minutos; for (const g of this.n.gente.values()) { const f = g.favor; if (f?.estado === 'aceito' && agora > f.ate) { g.favor = null; this.n.vida.lembrar(g, 'favor_falhou'); g.cobraFavor = true; } } }
}
