// Onde as coisas cabem: mãos, bolsos, cintura, atravessado nas costas, bolsas (uma dentro da outra), móveis, chão, porta-malas e gente caída.
// Um "lugar" é { id, tipo, nome, itens, meu, maxKg, maxVol, revistado, item?, obj?, ser?, veiculo?, um?, aceita?, motivo? }. itens é a lista de verdade, menos em mão e chão.
import { t } from '../core/texto.js';
import { maior } from './itens_base.js';

export class Lugares {
  constructor(I) { this.I = I; this.sim = I.sim; this.b = I.b; }
  presos() { const j = this.sim.jogador; if (!j.presos || !j.presos.cintura) j.presos = { cintura: [], costas: [] }; return j.presos; }
  // ---- peso e volume --------------------------------------------------------------------------------------------
  /** Quilos de um item com tudo que leva dentro. */
  kg(item) {
    const d = this.I.def(item); if (!d) return 0; const q = item.qtd ?? 1; let p = d.peso_kg * q; if (item.liquido) p += (item.liquido.litros || 0) * (DENSIDADE[item.liquido.tipo] || 1); if (item.umid > 0.05 && (d.material === 'tecido' || d.material === 'papel')) p *= 1 + item.umid * 0.55;
    if (item.itens) for (const i of item.itens) p += this.kg(i); return p;
  }
  /** Litros que ocupa. Bolsa mole murcha quando está vazia. */
  vol(item) { const d = this.I.def(item); if (!d) return 0; if (item.itens && !d.rigido) { let v = 0; for (const i of item.itens) v += this.vol(i); return Math.max(d.volume_l * this.b.bolsa.vazia, Math.min(d.recipiente_l * 1.1, v) + d.volume_l * this.b.bolsa.vazia); } return d.volume_l * Math.max(0.02, item.qtd ?? 1); }
  soma(l) { let kg = 0, vol = 0; for (const i of l) { kg += this.kg(i); vol += this.vol(i); } return { kg, vol }; }
  volBolsos() { let v = 0; for (const p of Object.values(this.sim.jogador.vestindo)) if (p) v += (this.I.def(p)?.bolso_l || 0) * ((p.cond ?? 1) < this.b.roupa.rasgo[2] ? 0.4 : 1); return v; }
  maxKgDe(item) { const d = this.I.def(item); return (d.recipiente_kg || d.recipiente_l * this.b.bolsa.kg_por_l) * ((item.cond ?? 1) < 0.25 ? 0.6 : 1); }
  // ---- o que eu carrego -------------------------------------------------------------------------------------------
  /** fn(item, onde, pai) para tudo que o jogador carrega. onde: id do lugar. Devolver true para de andar. */
  andar(fn, comVestido = true) {
    const j = this.sim.jogador, dentro = (l, onde, pai, n) => { for (const i of l) { if (fn(i, onde, pai, n)) return true; if (i.itens?.length && dentro(i.itens, `item:${i.id}`, i, n + 1)) return true; } return false; };
    if (j.maos.dir && dentro([j.maos.dir], 'mao_dir', null, 0)) return true; if (j.maos.esq && j.maos.esq !== j.maos.dir && dentro([j.maos.esq], 'mao_esq', null, 0)) return true;
    for (const s in j.vestindo) { const p = j.vestindo[s]; if (!p) continue; if (comVestido && fn(p, `vestindo:${s}`, null, 0)) return true; if (p.itens?.length && dentro(p.itens, `item:${p.id}`, p, 1)) return true; }
    if (dentro(j.bolsos.itens, 'bolsos', null, 0)) return true; const p = this.presos(); return dentro(p.cintura, 'cintura', null, 0) || dentro(p.costas, 'atravessado', null, 0);
  }
  /** Nome aceito para um lugar: 'costas' é a mochila vestida, 'vestindo:x' com bolso é a própria peça. */
  apelido(id) { const m = this.sim.jogador.vestindo.costas; return id === 'costas' && m?.itens ? `item:${m.id}` : id; }
  /** Onde está este item, entre o que carrego e o que alcanço: { onde, lista?, mao?, slot?, obj?, pai? } ou null. */
  onde(item) {
    const j = this.sim.jogador; let r = null; this.andar((i, onde, pai) => { if (i !== item) return false; r = { onde, pai, meu: true }; return true; });
    if (r) { if (r.onde.startsWith('mao_')) r.mao = r.onde.slice(4); else if (r.onde.startsWith('vestindo:')) r.slot = r.onde.slice(9); else r.lista = r.pai ? r.pai.itens : r.onde === 'bolsos' ? j.bolsos.itens : r.onde === 'cintura' ? this.presos().cintura : this.presos().costas; return r; }
    const dentro = (l, onde, base) => { for (const i of l) { if (i === item) return { onde, lista: l, ...base }; if (i.itens?.length) { const q = dentro(i.itens, `item:${i.id}`, { ...base, pai: i }); if (q) return q; } } return null; };
    for (const o of this.chaoPerto()) { if (o.item === item) return { onde: 'chao', obj: o, doChao: true }; if (o.item.itens?.length) { const q = dentro(o.item.itens, `item:${o.item.id}`, { obj: o, noChao: true, pai: o.item }); if (q) return q; } }
    for (const l of this.vizinhos()) { const q = dentro(l.itens, l.id, { obj: l.obj, veiculo: l.veiculo, ser: l.ser }); if (q) return q; } return null;
  }
  /** Para montar o menu: onde está, ou onde a tela diz que está. */
  ondeOu(item, onde) { return this.onde(item) || (onde ? { onde, meu: !/^(chao|obj:|veiculo:|npc:)/.test(onde) } : null); }
  // ---- o que alcanço ------------------------------------------------------------------------------------------------
  distancia(o) { const j = this.sim.jogador, m = this.sim.mundo; const c = m.centro(o), [w, d] = m.tamanho(o); return Math.hypot(Math.max(0, Math.abs(c.x - j.x) - w / 2), Math.max(0, Math.abs(c.z - j.z) - d / 2)); }
  /** Dá para esticar o braço até lá, sem parede no meio? */
  alcanca(o, raio = this.b.alcance_m) {
    const { sim } = this, j = sim.jogador, m = sim.mundo; if (!o || m.objetos.get(o.id) !== o || Math.abs(o.k - j.k) > 1 || this.distancia(o) > raio) return false; const c = m.centro(o); if (Math.abs((c.y || 0) - j.y) > 1.6) return false;
    const a = m.comodo(j.x, j.z, j.k), b = m.comodo(o.x, o.z, o.k); if (a === b && a) return true; const px = Math.min(Math.max(j.x, o.x + 0.1), o.x + m.tamanho(o)[0] - 0.1), pz = Math.min(Math.max(j.z, o.z + 0.1), o.z + m.tamanho(o)[1] - 0.1); return m.ve(j.x, j.z, j.y + 1.2, px, pz, (c.y || 0) + 1.2);
  }
  chaoPerto() { const { sim } = this, j = sim.jogador; const l = []; for (const o of sim.mundo.objetosPerto(j.x, j.z, this.b.chao_m, j.k)) if (o.tipo === 'item_chao' && o.item && this.alcanca(o, this.b.chao_m)) l.push(o); return l; }
  recipiente(o) { return this.sim.dados.moveis[o?.tipo]?.recipiente || null; }
  /** Móveis com coisa dentro, porta-malas e gente caída ao alcance, do mais perto para o mais longe. */
  vizinhos() {
    const { sim } = this, j = sim.jogador, l = []; for (const o of sim.mundo.objetosPerto(j.x, j.z, this.b.alcance_m + 0.6, j.k)) if (this.recipiente(o) && this.alcanca(o)) l.push({ d: this.distancia(o), l: this.doObjeto(o) });
    l.sort((a, b) => a.d - b.d); const r = l.map((x) => x.l); for (const v of [...(sim.veiculos.recipientes?.() || []), ...(sim.avioes?.recipientes() || [])]) r.push(this.doVeiculo(v)); for (const s of this.gente()) r.push(this.doSer(s)); return r;
  }
  gente() { const { sim } = this, j = sim.jogador; const l = []; for (const s of sim.npcs.lista || []) if (s.k === j.k && Math.hypot(s.x - j.x, s.z - j.z) < this.b.alcance_m && (!s.vivo || s.desmaiado || sim.npcs.abreBolsa?.(s))) l.push(s); return l; }
  listaDoSer(s) { if (s.mochila?.itens) return s.mochila.itens; if (s.bolsos?.itens) return s.bolsos.itens; return (s.itens ??= []); }
  doSer(s) { const lista = this.listaDoSer(s); return { id: `npc:${s.id}`, tipo: 'npc', nome: t(s.vivo ? 'itens.lugar.npc' : 'itens.lugar.npc_morto', { nome: s.apelido || s.nome || t('itens.lugar.alguem') }), itens: lista, meu: false, maxKg: 18, maxVol: 40, revistado: true, ser: s }; }
  doVeiculo(v) { return { id: v.id, tipo: 'veiculo', nome: v.nome, itens: v.itens, meu: false, maxKg: v.maxKg, maxVol: v.maxVol, revistado: true, veiculo: v.v, motivo: v.motivo || null }; }
  doObjeto(o) {
    const { b, sim } = this, r = this.recipiente(o); const trancado = sim.saque.trancado(o); const visto = !!o.revistado && !trancado;
    return { id: `obj:${o.id}`, tipo: 'obj', nome: maior(t(sim.dados.moveis[o.tipo].nome)), itens: visto ? o.itens || (o.itens = []) : [], meu: false, maxKg: Math.max(b.movel.kg_min, r.vol * b.movel.kg_por_l), maxVol: r.vol, revistado: visto, obj: o, porAbrir: !trancado && !visto, motivo: trancado ? t('itens.motivo.trancado') : !visto ? t('itens.motivo.abra_antes') : null };
  }
  // ---- achar pelo id ---------------------------------------------------------------------------------------------------
  daBolsa(item, meu, id = `item:${item.id}`) { const d = this.I.def(item); return { id, noCorpo: item === this.sim.jogador.vestindo.costas, tipo: 'bolsa', nome: maior(this.I.nome(item)), itens: item.itens || (item.itens = []), meu, maxKg: this.maxKgDe(item), maxVol: d.recipiente_l * this.b.bolsa.aperta * (meu ? 1 + (this.sim.habilidades.efeito?.('volume') || 0) : 1), revistado: true, item, aceita: d.aceita }; }
  achar(id) {
    const { sim, b } = this, j = sim.jogador; if (!id) return null;
    if (id === 'mao_dir' || id === 'mao_esq') { const lado = id.slice(4), i = j.maos[lado]; return { id, tipo: 'mao', lado, nome: t(`itens.lugar.${id}`), itens: i ? [i] : [], meu: true, um: true, maxKg: b.mao.kg, maxVol: b.mao.l, revistado: true }; }
    if (id === 'bolsos') return { id, tipo: 'bolsos', nome: t('itens.lugar.bolsos'), itens: j.bolsos.itens, meu: true, maxKg: b.bolsos.kg, maxVol: this.volBolsos(), revistado: true };
    if (id === 'cintura') { const cinto = j.vestindo.cintura && this.I.tem(j.vestindo.cintura, 'ferramenta'); const n = j.vestindo.cintura?.tipo === 'cinto_ferramentas' || cinto ? b.cintura.n_cinto : b.cintura.n; return { id, tipo: 'cintura', nome: t('itens.lugar.cintura'), itens: this.presos().cintura, meu: true, n, maxKg: n * b.cintura.item_kg, maxVol: n * b.cintura.item_l, revistado: true }; }
    if (id === 'atravessado') return { id, tipo: 'atravessado', nome: t('itens.lugar.atravessado'), itens: this.presos().costas, meu: true, n: 1, maxKg: b.atravessado.kg, maxVol: b.atravessado.max_l, revistado: true };
    if (id === 'costas') { const m = j.vestindo.costas; return m?.itens ? this.daBolsa(m, true) : null; }
    if (id === 'chao') return { id, tipo: 'chao', nome: t('itens.lugar.chao'), itens: this.chaoPerto().map((o) => o.item), meu: false, maxKg: 9999, maxVol: 9999, revistado: true };
    const p = id.indexOf(':'), tipo = id.slice(0, p), alvo = id.slice(p + 1);
    if (tipo === 'item') { let r = null; this.andar((i) => { if (i.id !== alvo || !this.I.def(i).recipiente_l) return false; r = this.daBolsa(i, true); return true; }); if (r) return r; const dentro = (l) => { for (const i of l) { if (i.id === alvo && this.I.def(i).recipiente_l) return i; if (i.itens?.length) { const q = dentro(i.itens); if (q) return q; } } return null; }; for (const o of this.chaoPerto()) { const q = dentro([o.item]); if (q) return { ...this.daBolsa(q, false), obj: o }; } for (const v of this.vizinhos()) { const q = dentro(v.itens); if (q) return { ...this.daBolsa(q, false), obj: v.obj, veiculo: v.veiculo, ser: v.ser }; } return null; }
    if (tipo === 'obj') { const o = sim.mundo.objetos.get(alvo); return o && this.recipiente(o) ? { ...this.doObjeto(o), longe: !this.alcanca(o) } : null; }
    if (tipo === 'veiculo') { const v = [...(sim.veiculos.recipientes?.() || []), ...(sim.avioes?.recipientes() || [])].find((x) => x.id === id); return v ? this.doVeiculo(v) : null; }
    if (tipo === 'npc') { const s = this.gente().find((x) => x.id === alvo); return s ? this.doSer(s) : null; } return null;
  }
  /** Lista para as telas: primeiro o que carrego, depois o que alcanço. */
  todos() {
    const j = this.sim.jogador, ids = ['mao_dir', 'mao_esq', 'bolsos', 'cintura']; if (this.presos().costas.length) ids.push('atravessado'); if (j.vestindo.costas?.itens) ids.push(`item:${j.vestindo.costas.id}`); const l = ids.map((id) => this.achar(id));
    this.andar((i, onde, pai, n) => { if (i.itens && this.I.def(i).recipiente_l && i !== j.vestindo.costas && n < 3 && (n === 0 || i.itens.length || this.I.def(i).recipiente_l > 2)) l.push(this.daBolsa(i, true)); return false; });
    const chao = this.achar('chao'); l.push(chao); for (const i of chao.itens) if (i.itens && this.I.def(i).recipiente_l) l.push(this.daBolsa(i, false)); for (const v of this.vizinhos()) { l.push(v); for (const i of v.itens) if (i.itens?.length && this.I.def(i).recipiente_l) l.push(this.daBolsa(i, false)); }
    return l.map((x) => { const { kg, vol } = this.soma(x.itens); return { id: x.id, nome: x.nome, itens: x.itens, kg, maxKg: x.maxKg, vol, maxVol: x.maxVol, meu: x.meu, revistado: x.revistado, motivo: x.motivo ?? null, obj: x.obj ?? null }; });
  }
  // ---- cabe? ------------------------------------------------------------------------------------------------------------
  temDentro(bolsa, item) { if (bolsa === item) return true; for (const i of bolsa.itens || []) if (this.temDentro(i, item)) return true; return false; }
  fundura(item) { let n = 0; for (const i of item.itens || []) if (i.itens) n = Math.max(n, 1 + this.fundura(i)); return n; }
  /** Quantas unidades cabem ali e, se nem uma, por quê. sai: item que vai dar lugar. → { n, motivo } */
  cabe(item, lugar, qtd = item.qtd ?? 1, sai = null) {
    const { b, I } = this, nao = (chave, v) => ({ n: 0, motivo: t(`itens.motivo.${chave}`, v) }); if (!lugar) return nao('lugar_sumiu'); if (lugar.motivo && !lugar.porAbrir) return { n: 0, motivo: lugar.motivo }; if (lugar.longe) return { n: 0, motivo: t('motivo.longe') }; const d = I.def(item);
    if (lugar.item && (lugar.item === item || (item.itens && this.temDentro(item, lugar.item)))) return nao('dentro_dela'); if (lugar.tipo === 'chao') return { n: qtd, motivo: null };
    const um = { ...item, qtd: Math.min(1, item.qtd ?? 1) }, kg1 = this.kg(um), vol1 = this.vol(um), presentes = sai ? lugar.itens.filter((i) => i !== sai && i !== item) : lugar.itens.filter((i) => i !== item);
    if (lugar.tipo === 'mao') return presentes.length ? nao('mao_cheia') : kg1 * qtd > b.mao.kg * 1.6 ? nao('pesado_mao') : { n: qtd, motivo: null };
    if (lugar.tipo === 'atravessado') return presentes.length ? nao('costas_ocupadas') : vol1 < b.atravessado.min_l && !I.tem(item, 'duas_maos') ? nao('curto_costas') : kg1 > b.atravessado.kg || vol1 > b.atravessado.max_l ? nao('grande_costas') : { n: 1, motivo: null };
    if (lugar.tipo === 'cintura') { if (presentes.length >= lugar.n) return nao('cintura_cheia'); return kg1 > b.cintura.item_kg || vol1 > b.cintura.item_l || (item.itens && item.itens.length) || I.tem(item, 'duas_maos') ? nao('nao_prende') : { n: 1, motivo: null }; }
    if (lugar.tipo === 'bolsos') { if (lugar.maxVol < 0.05) return nao('sem_bolso'); if (vol1 > b.bolsos.item_l || kg1 > b.bolsos.item_kg) return nao('grande_bolso'); }
    if (lugar.aceita && !d.etiquetas.some((e) => lugar.aceita.includes(e))) return nao('nao_vai_ali', { onde: lugar.nome.toLowerCase() }); if (lugar.item && item.itens && this.fundura(item) + 1 >= b.bolsa.max_dentro) return nao('fundo_demais');
    const s = this.soma(presentes); const nv = Math.floor((lugar.maxVol - s.vol) / Math.max(vol1, 1e-4) + 1e-6), nk = Math.floor((lugar.maxKg - s.kg) / Math.max(kg1, 1e-4) + 1e-6); if (nv < 1 && vol1 > lugar.maxVol) return nao('grande_demais'); const n = Math.min(nv, nk); if (n < 1) return nao(nv < 1 ? 'sem_espaco' : 'pesado_ali', { onde: lugar.nome.toLowerCase() }); return { n: Math.min(qtd, qtd < 1 ? 1 : n), motivo: null };
  }
  /** Quanto ainda aguento levar, em quilos. */
  sobraKg() { const p = this.I.peso(); return p.max * this.b.carga.aguenta - p.kg; }
  /** Melhor lugar meu para guardar um item. fora: ids que não valem. → { lugar, n } ou { motivo } */
  melhor(item, qtd = item.qtd ?? 1, fora = []) {
    const { I } = this, j = this.sim.jogador, d = I.def(item), miudo = this.vol({ ...item, qtd: 1 }) < 0.16 && d.etiquetas.some((e) => BOLSO.has(e)); const arma = d.etiquetas.includes('arma') || d.etiquetas.includes('luz'); const ids = [];
    if (miudo) ids.push('bolsos'); if (arma) ids.push('cintura'); if (d.etiquetas.includes('duas_maos')) ids.push('atravessado'); if (j.vestindo.costas?.itens) ids.push(this.apelido('costas'));
    for (const s in j.vestindo) { const p = j.vestindo[s]; if (p?.itens && s !== 'costas') ids.push(`item:${p.id}`); } for (const m of ['esq', 'dir']) if (j.maos[m]?.itens && I.def(j.maos[m]).recipiente_l) ids.push(`item:${j.maos[m].id}`);
    if (!miudo) ids.push('bolsos'); if (!j.maos.dir) ids.push('mao_dir'); if (!j.maos.esq) ids.push('mao_esq'); let motivo = null, parte = null;
    for (const id of ids) { if (fora.includes(id)) continue; const lugar = this.achar(id); if (!lugar || lugar.item === item) continue; const c = this.cabe(item, lugar, qtd); if (c.n >= qtd) return { lugar, n: qtd }; if (c.n > 0 && !parte) parte = { lugar, n: c.n }; if (lugar.noCorpo || !motivo) motivo = c.motivo; } return parte || { motivo: j.vestindo.costas?.itens ? motivo || t('itens.motivo.sem_lugar') : t('itens.motivo.sem_bolsa') };
  }
}
const DENSIDADE = { gasolina: 0.75, etanol: 0.79, diesel: 0.84, querosene: 0.8, oleo: 0.92 };
const BOLSO = new Set(['chave', 'dinheiro', 'acende', 'pilha', 'municao', 'remedio', 'papel', 'memoria', 'valor', 'tabaco', 'historia', 'ler', 'semente', 'dor', 'medico', 'chave_carro']);
