// Criar, guardar, mover, gastar e estragar itens. Recipientes dentro de recipientes.
// Arquivos da casa: itens_lugares.js (onde cabe), itens_tempo.js (o que estraga), itens_textos.js (o que se lê), itens_mover.js, itens_vestir.js e itens_uso.js (comandos).
import { Sistema } from './sistema.js';
import { t } from '../core/texto.js';
import { limitar } from '../core/contas.js';
import { Lugares } from './itens_lugares.js';
import { Tempo } from './itens_tempo.js';
import { Textos } from './itens_textos.js';
import { ligarMover } from './itens_mover.js';
import { ligarVestir, vestirInicial } from './itens_vestir.js';
import { ligarUso } from './itens_uso.js';
import { aviso } from './itens_base.js';
import { gastarPartes } from './oficio_partes.js';
const LIVRES = new Set(['id', 'qtd', 'cond', 'nasc', 'umid', 'velho', 'visto', 'fat', 'ferrugem']);

export class Itens extends Sistema {
  constructor(sim) { super(sim); this.n = 0; this.versao = 0; this.b = sim.dados['balance/itens']; this.L = new Lugares(this); this.T = new Tempo(this); this.X = new Textos(this); this.chao = new Set(); this.abertos = new Set(); }
  ligar() {
    const { eventos, interacoes } = this.sim; ligarMover(this); ligarVestir(this); ligarUso(this);
    eventos.em('objeto:novo', ({ obj }) => { if (obj.tipo === 'item_chao') this.chao.add(obj.id); }); eventos.em('objeto:saiu', ({ obj }) => { this.chao.delete(obj.id); this.abertos.delete(obj.id); });
    eventos.em('setor:entrou', ({ setor }) => this.entrouSetor(setor)); eventos.em('jogador:nasceu', ({ jogador }) => { this.n = Math.max(this.n, this.maiorId()); vestirInicial(this, jogador); });
    interacoes.registrar((s, a) => { if (a.tipo !== 'objeto' || a.obj.tipo !== 'item_chao' || !a.obj.item) return null; const i = a.obj.item; return [{ texto: t('itens.acao.pegar', { nome: this.nome(i) }), comando: 'Mover', args: { item: i, de: 'chao', para: 'auto' }, prioridade: 9 }, ...this.usos(i, 'chao').filter((o) => o.prioridade >= 6).map((o) => ({ ...o, prioridade: o.prioridade - 3 }))]; });
  }
  // ---- o item --------------------------------------------------------------------------------------------------------
  /** Item vivo: { id, tipo, qtd (0,35 = pouco mais de um terço), cond 0..1, nasc (minuto), umid 0..1, usos?, liquido?: { tipo, litros, tratada, turva, quimica }, carga? (0..1 da pilha), itens?, cor?, ligado? (pilha), aceso? (fogo), aberta?, estufada?, marcado?, sujo?, sangue?, abre?, papel? }
      Também aparecem: velho, visto e fat (idade da comida, ver itens_tempo.js), ferrugem, mofo, dono, texto (frase única do papel). */
  criar(tipo, extra = {}) {
    const d = this.sim.dados.itens[tipo]; if (!d) throw new Error(`Item que não existe em itens.json: ${tipo}`); const i = { id: `i${++this.n}`, tipo, qtd: 1, cond: 1, nasc: Math.floor(this.sim.tempo.minutos), umid: 0 };
    if (d.usos) i.usos = d.usos; if (d.recipiente_l) i.itens = []; if (d.pilhas) i.carga = 1; if (d.cores?.length && !extra.cor) i.cor = this.sorteio().um(d.cores); if (d.vem && !('liquido' in extra)) i.liquido = { tipo: d.vem.tipo, litros: Math.round(d.liquido_l * (d.vem.cheio ?? 1) * 1000) / 1000, tratada: !!d.vem.tratada }; Object.assign(i, extra); if (!i.liquido) delete i.liquido; return i;
  }
  sorteio() { return this.sim.sementes.para('itens'); }
  def(item) { return this.sim.dados.itens[item.tipo]; }
  tem(item, etiqueta) { return !!this.sim.dados.itens[item?.tipo]?.etiquetas.includes(etiqueta); }
  nome(item) { return this.X.nome(item); }
  kg(item) { return this.L.kg(item); }
  volume(item) { return this.L.vol(item); }
  /** Algum item mudou de lugar: as telas que guardam lista olham isto. */
  mexeu() { this.versao++; }
  iguais(a, b) {
    if (a.tipo !== b.tipo || a === b) return false; const d = this.def(a); if (d.veste || d.recipiente_l || a.liquido || b.liquido || a.qtd % 1 > 1e-6 || b.qtd % 1 > 1e-6) return false; if (Math.abs((a.cond ?? 1) - (b.cond ?? 1)) > 0.08 || Math.abs((a.umid || 0) - (b.umid || 0)) > 0.12) return false;
    for (const k in a) if (!LIVRES.has(k) && a[k] !== b[k] && (typeof a[k] !== 'object' || JSON.stringify(a[k]) !== JSON.stringify(b[k]))) return false; for (const k in b) if (!LIVRES.has(k) && !(k in a)) return false; return !d.validade_dias || Math.abs(this.T.frescor(a) - this.T.frescor(b)) < 0.1;
  }
  /** Soma b em a (já conferidos com iguais). */
  juntar(a, b) { const q = a.qtd + b.qtd, p = b.qtd / q; const velho = this.T.idade(a) * (1 - p) + this.T.idade(b) * p; a.cond = (a.cond ?? 1) * (1 - p) + (b.cond ?? 1) * p; a.umid = (a.umid || 0) * (1 - p) + (b.umid || 0) * p; if (this.def(a).validade_dias) { a.velho = velho; a.visto = Math.floor(this.sim.tempo.minutos); } a.qtd = q; return a; }
  /** Tira n unidades de uma pilha e devolve o item novo (ou o próprio, se for tudo). */
  separar(item, n) { if (n >= item.qtd - 1e-9) return item; const novo = JSON.parse(JSON.stringify(item)); novo.id = `i${++this.n}`; novo.qtd = n; delete novo.marcado; item.qtd = Math.round((item.qtd - n) * 1e6) / 1e6; if (item.usos !== undefined) { novo.usos = this.def(item).usos; } return novo; }
  // ---- o que carrego ----------------------------------------------------------------------------------------------------
  /** Tudo que o jogador carrega: mãos, roupa do corpo, bolsos, cintura, costas e o que está dentro das bolsas. */
  todosDoJogador() { const l = []; this.L.andar((i) => { l.push(i); return false; }); return l; }
  /** O mesmo, sem a roupa do corpo e sem o que está dentro de bolsa (quem envelhece bolsa envelhece o conteúdo). */
  soltos() { const l = []; this.L.andar((i, onde, pai) => { if (!pai && !onde.startsWith('vestindo:')) l.push(i); return false; }, false); return l; }
  /** O que carrego e o que já vi nos recipientes e no chão ao alcance da mão. filtro(item) → bool. Devolve [{ item, onde }] */
  porPerto(filtro) {
    const l = [], por = (item, onde) => { if (!filtro || filtro(item)) l.push({ item, onde }); if (item.itens) for (const q of item.itens) por(q, `item:${item.id}`); }; this.L.andar((i, onde) => { if (!filtro || filtro(i)) l.push({ item: i, onde }); return false; });
    for (const o of this.L.chaoPerto()) por(o.item, 'chao'); for (const v of this.L.vizinhos()) if (v.revistado && !v.motivo && !(v.ser?.vivo)) for (const i of v.itens) por(i, v.id); return l;
  }
  /** kg e litros nas costas contra o que o corpo aguenta sem sofrer. Roupa vestida pesa pouco; bolsa boa ajuda. */
  peso() {
    const j = this.sim.jogador, b = this.b; let kg = 0, volume = 0; const p = this.L.presos(); if (j.maos.dir) { kg += this.L.kg(j.maos.dir); volume += this.L.vol(j.maos.dir); } if (j.maos.esq && j.maos.esq !== j.maos.dir) { kg += this.L.kg(j.maos.esq); volume += this.L.vol(j.maos.esq); }
    for (const s in j.vestindo) { const r = j.vestindo[s]; if (!r) continue; if (r.itens) { const q = this.L.soma(r.itens); kg += q.kg + this.def(r).peso_kg * 0.5; volume += q.vol; } else kg += this.L.kg(r) * 0.3; } for (const l of [j.bolsos.itens, p.cintura, p.costas]) { const q = this.L.soma(l); kg += q.kg; volume += q.vol; }
    const f = this.sim.habilidades.fator?.('carga') ?? 1; let maxVolume = this.L.volBolsos() + b.carga.folga_l; if (j.vestindo.costas?.itens) maxVolume += this.def(j.vestindo.costas).recipiente_l; maxVolume *= 1 + (this.sim.habilidades.efeito?.('volume') || 0); return { kg, max: b.carga.base_kg * f, volume, maxVolume };
  }
  lugares() { const m = Math.floor(this.sim.tempo.minutos); if (m !== this.contado) { this.contado = m; const ar = this.T.ar(); for (const o of this.L.chaoPerto()) this.T.marcar(o.item, this.T.ar(o)); for (const i of this.soltos()) this.T.marcar(i, ar); for (const v of this.L.vizinhos()) if (v.obj && v.revistado) this.T.doMovel(v.obj); } return this.L.todos(); }
  descricao(item) { return this.X.descricao(item); }
  /** Tudo que dá para fazer com um item, como interacoes.opcoes. onde: id do lugar (se não vier, descubro). */
  acoes(item, onde) { return this.sim.interacoes.opcoes({ tipo: 'item', item, onde: onde || this.L.onde(item)?.onde || null }); }
  usos(item, onde) { const l = []; for (const f of this.fontesDeUso || []) for (const o of f(this.sim, { tipo: 'item', item, onde }) || []) l.push({ prioridade: 0, ...o }); return l; }
  // ---- mexer sem ação (as outras equipes usam) ------------------------------------------------------------------------
  /** Tira quantidade (ou usos, ou litros) e some com o item se acabar. Lata comida deixa lata vazia. Devolve quanto tirou. */
  gastar(item, quanto = 1) {
    if (!item || !(quanto > 0)) return 0; const d = this.def(item); this.mexeu();
    if (item.liquido) { const l = Math.min(quanto, item.liquido.litros); item.liquido.litros = Math.round((item.liquido.litros - l) * 1e4) / 1e4; if (item.liquido.litros < 0.004) delete item.liquido; this.sujouMovel(item); if (!item.liquido && d.vazio) item.tipo = d.vazio; this.sim.eventos.emitir('item:usou', { item, quanto: l }); return l; }
    if (d.usos) { item.usos = Math.round(((item.usos ?? d.usos) - quanto) * 1e4) / 1e4; while (item.usos <= 1e-6 && item.qtd > 1) { item.qtd -= 1; item.usos += d.usos; if (d.deixa) this.deixarNoLugar(item, 1); } this.sim.eventos.emitir('item:usou', { item, quanto }); if (item.usos <= 1e-6) this.acabar(item); else this.sujouMovel(item); return quanto; }
    const antes = item.qtd, q = Math.min(quanto, antes); item.qtd = Math.round((antes - q) * 1e6) / 1e6; this.sim.eventos.emitir('item:usou', { item, quanto: q }); const acabaram = Math.ceil(antes - 1e-6) - Math.ceil(item.qtd - 1e-6); if (item.qtd <= 0.004) { if (acabaram > 1 && d.deixa) this.deixarNoLugar(item, acabaram - 1); this.acabar(item); } else { if (acabaram > 0 && d.deixa) this.deixarNoLugar(item, acabaram); this.sujouMovel(item); } return q;
  }
  /** Acabou: some, e deixa o casco no mesmo lugar. */
  acabar(item) { const d = this.def(item), onde = this.L.onde(item); this.tirar(item, onde); const resto = item.em || d.deixa; if (!resto || !this.sim.dados.itens[resto]) return null; const casco = this.criar(resto, { sujo: 0.4 }); this.porDeVolta(casco, onde); return casco; }
  deixarNoLugar(item, n) { const casco = this.criar(this.def(item).deixa, { qtd: n }); this.porDeVolta(casco, this.L.onde(item)); }
  porDeVolta(casco, onde) { if (!onde) return; if (onde.mao && !this.sim.jogador.maos[onde.mao]) this.sim.jogador.maos[onde.mao] = casco; else if (onde.lista && !onde.pai) { this.guardarEm(casco, onde.lista); this.sujouMovel(casco); } else if (onde.lista && this.L.cabe(casco, this.L.achar(`item:${onde.pai.id}`) || this.L.achar('costas')).n >= casco.qtd) this.guardarEm(casco, onde.lista); else this.dar(casco); }
  /** Tira o item de onde estiver (mão, corpo, bolsa, móvel, chão). Devolve onde estava, ou null se não achou. */
  tirar(item, onde = this.L.onde(item)) {
    if (!onde) return null; const { sim } = this, j = sim.jogador; if (onde.mao) { j.maos[onde.mao] = null; if (item.aceso === undefined) delete item.empunhado; } else if (onde.slot) { delete j.vestindo[onde.slot]; if (j.aparencia.roupas) delete j.aparencia.roupas[onde.slot]; }
    else if (onde.doChao) { sim.mundo.tirar(onde.obj); } else if (onde.lista) { const i = onde.lista.indexOf(item); if (i >= 0) onde.lista.splice(i, 1); if (item.doCorpo) { const r = onde.obj?.aparencia?.roupas; if (r) { delete r[item.doCorpo]; sim.mundo.mudar(onde.obj, { aparencia: onde.obj.aparencia }); } delete item.doCorpo; } if (onde.obj) sim.mundo.mudar(onde.obj, onde.noChao ? { item: onde.obj.item } : { itens: onde.obj.itens }); } this.mexeu(); return onde;
  }
  sujouMovel(item) { const o = this.L.onde(item); if (o?.obj && vale(this.sim, o.obj)) this.sim.mundo.mudar(o.obj, o.doChao || o.noChao ? { item: o.obj.item } : { itens: o.obj.itens }); }
  guardarEm(item, lista) { for (const i of lista) if (this.iguais(i, item)) return this.juntar(i, item); lista.push(item); return item; }
  /** Põe um item (já solto) num lugar. Não confere se cabe: use L.cabe antes. */
  colocar(item, lugar) {
    const { sim } = this, j = sim.jogador; this.mexeu(); if (lugar.tipo === 'chao') return this.largar(item, j.x + Math.sin(j.ang) * 0.45, j.z + Math.cos(j.ang) * 0.45, j.k); if (!lugar.id.startsWith('mao_')) { if (item.aceso) delete item.aceso; if (item.ligado && this.tem(item, 'luz') && lugar.tipo !== 'cintura') delete item.ligado; }
    this.T.marcar(item, this.T.ar(lugar.obj || null, true)); if (lugar.tipo === 'mao') { j.maos[lugar.lado] = item; return item; } const r = this.guardarEm(item, lugar.itens); if (lugar.obj) { if (lugar.tipo === 'obj') { sim.mundo.mudar(lugar.obj, { itens: lugar.obj.itens, guardado: true }); this.abertos.add(lugar.obj.id); } else if (lugar.obj.tipo === 'item_chao') sim.mundo.mudar(lugar.obj, { item: lugar.obj.item }); else sim.mundo.mudar(lugar.obj, { itens: lugar.obj.itens }); } return r;
  }
  /** Põe no jogador se couber; senão cai no chão. Devolve true se coube tudo. */
  dar(item) {
    let resta = item; for (let n = 0; n < 6; n++) { const m = this.L.melhor(resta); if (!m.lugar || this.L.sobraKg() < this.L.kg(resta) * 0.98) break; const parte = this.separar(resta, m.n); this.colocar(parte, m.lugar); if (parte === resta) { this.sim.eventos.emitir('item:pegou', { item: parte }); return true; } }
    const j = this.sim.jogador; this.largar(resta, j.x, j.z, j.k); aviso(this.sim, 'itens.aviso.caiu_no_chao', { nome: this.nome(resta) }); return false;
  }
  /** Larga no chão da célula (x, z podem ser quebrados: o item fica naquele ponto). */
  largar(item, x, z, k) {
    const { mundo, jogador: j } = this.sim; k ??= j.k; let cx = Math.floor(x), cz = Math.floor(z); if (mundo.solido(cx, cz, k) === 2 || !Number.isFinite(mundo.altura(cx, cz, k))) { cx = Math.floor(j.x); cz = Math.floor(j.z); x = j.x; z = j.z; k = j.k; }
    this.T.marcar(item, this.T.ar({ x: cx, z: cz, k })); if (item.ligado && !this.tem(item, 'luz') && !this.tem(item, 'radio')) delete item.ligado; this.mexeu(); for (const o of mundo.objetosEm(cx, cz, k)) if (o.tipo === 'item_chao' && o.item && this.iguais(o.item, item)) { this.juntar(o.item, item); mundo.mudar(o, { item: o.item }); return o; }
    const s = this.sorteio(); const dx = limitar(x - cx - 0.5 + s.entre(-0.12, 0.12), -0.42, 0.42), dz = limitar(z - cz - 0.5 + s.entre(-0.12, 0.12), -0.42, 0.42); const o = mundo.por({ tipo: 'item_chao', x: cx, z: cz, k, r: 0, item, dx: Math.round(dx * 100) / 100, dz: Math.round(dz * 100) / 100, giro: Math.round(s.entre(0, 6.28) * 100) / 100 }); this.chao.add(o.id); return o;
  }
  frescor(item) { return this.T.frescor(item); }
  /** Desgasta. Devolve true se quebrou de vez (cond 0): quem chamou decide o que sobra. */
  desgastar(item, quanto) { if (!gastarPartes(this.sim.dados, item, quanto)) item.cond = Math.max(0, (item.cond ?? 1) - quanto); this.sujouMovel(item); return item.cond <= 0; }
  /** Fedor que sai do que carrego: { podre, sangue, sujo, total }. Bolsa fechada segura parte. */
  fedor() { const F = this.b.cheiro; let podre = 0, sangue = 0, sujo = 0; this.L.andar((i, onde, pai) => { const f = pai ? F.fechado : 1; if (this.def(i).kcal || this.tem(i, 'podre')) { const q = this.T.frescor(i); if (q < 0.1) podre += F.podre * f * Math.min(2, this.L.kg(i) + 0.3); } if (i.sangue) sangue += i.sangue * F.sangue * f; if (i.sujo) sujo += i.sujo * F.sujo * f; return false; }); return { podre, sangue, sujo, total: Math.min(F.max, podre + sangue + sujo) }; }
  // ---- tempo e mundo --------------------------------------------------------------------------------------------------------
  minuto(m) { this.T.minuto(m); }
  hora() { this.T.hora(); }
  entrouSetor(setor) { if (!setor) return; const l = setor.objetos?.values ? setor.objetos.values() : setor.objetos || []; for (const o of l) { if (o.tipo === 'item_chao') { this.chao.add(o.id); if (o.item) this.sim.saque.completar(o.item); } else if (o.itens?.length && o.revistado) { this.abertos.add(o.id); this.T.doMovel(o); } } }
  /** Quem morreu: o que estava preso na cintura e atravessado nas costas vai junto dos bolsos, para ficar no corpo (quem deixa o corpo é a crônica). */
  soltarPresos(j) { const p = j?.presos; if (!p) return; for (const l of [p.cintura, p.costas]) if (l?.length) j.bolsos.itens.push(...l.splice(0)); }
  maiorId() { let n = 0; const j = this.sim.jogador, ver = (l) => { for (const i of l) if (i) { const v = i.id?.[0] === 'i' ? parseInt(i.id.slice(1), 10) : 0; if (v > n) n = v; if (i.itens) ver(i.itens); } }; ver([j.maos.dir, j.maos.esq, ...Object.values(j.vestindo), ...j.bolsos.itens]); return n; }
  salvar() { return { n: this.n }; }
  carregar(d) { this.n = d?.n || 0; this.leva = null; this.chao.clear(); this.abertos.clear(); for (const o of this.sim.mundo.objetos.values()) if (o.tipo === 'item_chao') this.chao.add(o.id); else if (o.itens?.length && o.revistado) this.abertos.add(o.id); this.mexeu(); }
}
const vale = (sim, o) => sim.mundo.objetos.get(o.id) === o;
