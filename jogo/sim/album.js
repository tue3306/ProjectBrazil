// O álbum da rua: vinte e quatro retratos de seis famílias, espalhados entre as fotos que se acham em gaveta, bolso e mala.
// Cada retrato conta um pedaço. Com os quatro, sabe-se o que houve com a família e onde ela morava: a casa entra no mapa, com o que ela guardou.
import { Sistema } from './sistema.js';
import { t, frases } from '../core/texto.js';
export class Album extends Sistema {
  constructor(sim) { super(sim); this.b = sim.dados['balance/inicio'].album; /** família → [números dos retratos achados] */ this.tem = {}; this.casas = {}; }
  ligar() {
    const e = this.sim.eventos; e.em('item:pegou', ({ item }) => { if (item?.tipo === 'foto_familia') this.#olhar(item); });
    e.em('recipiente:abriu', ({ obj }) => { const c = Object.values(this.casas).find((q) => q.obj === obj?.id && !q.aberto); if (c) { c.aberto = true; this.sim.eventos.emitir('frase', { texto: t('album.achou_guardado'), tom: 'mundo' }); } });
  }
  get quantos() { return Object.values(this.tem).reduce((n, l) => n + l.length, 0); }
  /** Que retrato é este papel. Um que ainda falta, puxando para a família que já começou. */
  #olhar(item) {
    if (item.lembranca || item.album) return; const { sim, b } = this, s = sim.sementes.para('album'), faltam = []; for (let f = 1; f <= b.familias; f++) for (let n = 1; n <= b.retratos; n++) if (!this.tem[f]?.includes(n)) faltam.push([f, n]); if (!faltam.length || !s.chance(b.chance)) return;
    const pesos = {}; faltam.forEach(([f], i) => { pesos[i] = 1 + (this.tem[f]?.length || 0) * b.puxa; }); const [f, n] = faltam[Number(s.porPeso(pesos))]; (this.tem[f] ??= []).push(n); item.album = [f, n]; item.historia = t(`album.${f}.${n}`); sim.itens.mexeu();
    const familia = t(`album.${f}.nome`), l = this.tem[f]; sim.eventos.emitir('aviso', { texto: t('album.aviso', { familia, n: l.length, de: b.retratos }), tipo: 'neutro' }); sim.mente?.abalar?.({ tristeza: 0.015, solidao: -0.02, motivo: t('album.causa') }); const fim = l.length === b.retratos; this.#nota(f); if (fim) this.#fecha(f, familia); sim.eventos.emitir('album', { familia: f, retrato: n, fechou: fim, total: this.quantos });
  }
  /** Uma folha do caderno por família, que cresce a cada retrato. */
  #nota(f) { const l = [...this.tem[f]].sort(), fim = l.length === this.b.retratos, texto = [t('album.folha', { familia: t(`album.${f}.nome`), n: l.length, de: this.b.retratos }), ...l.map((n) => t(`album.${f}.${n}`)), ...(fim ? [t(`album.${f}.fim`)] : [])].join('\n'); const q = this.sim.mapa.anotar({ texto, tipo: 'lembranca', marca: `album:${f}` }); if (q) { q.texto = texto; this.sim.mapa.versao++; } return q; }
  #fecha(f, familia) {
    const { sim, b } = this, s = sim.sementes.para('album'), alvo = sim.celular.casaPerto(s, ...b.casa_m); sim.eventos.emitir('frase', { texto: s.um(frases('album.fechou')).replaceAll('{familia}', familia), tom: 'mundo' }); sim.cronica.registrar(t('album.cronica', { familia }), 0.5, { tipo: 'achado' }); if (!alvo) return;
    const m = sim.mapa, id = alvo.p.id; m.conhecer({ id, tipo: alvo.p.tipo, x: Math.round(alvo.x), z: Math.round(alvo.z), via: 'pista' }).apelido = t('album.casa', { familia }); m.mudou(); const q = this.#nota(f); if (q) { q.x = Math.round(alvo.x); q.z = Math.round(alvo.z); q.k = 0; } this.casas[f] = { id, x: alvo.x, z: alvo.z, obj: null }; this.#guardar(f);
  }
  /** O que a família guardou entra num móvel da casa quando ela está carregada. */
  #guardar(f) {
    const { sim, b } = this, c = this.casas[f]; if (c.obj || !sim.mundo.pronto(c.x, c.z)) return; let o = null; for (const q of sim.mundo.objetosPerto(c.x, c.z, 12)) if (GUARDA.test(q.tipo) && !q.revistado && !sim.saque.trancado(q) && sim.mundo.predio(q.x, q.z, q.k)?.id === c.id) { o = q; break; } if (!o) return void (c.obj = 'nada'); sim.saque.preparar(o); const s = sim.sementes.para('album'); (o.itens ??= []).unshift(...s.um(b.guardou).map(([tipo, qtd]) => sim.itens.criar(tipo, { qtd }))); sim.mundo.mudar(o, { itens: o.itens }); c.obj = o.id;
  }
  minuto() { for (const f in this.casas) if (!this.casas[f].obj) this.#guardar(f); }
  salvar() { return { tem: this.tem, casas: this.casas }; }
  carregar(d) { this.tem = {}; this.casas = {}; for (const [f, l] of Object.entries(d?.tem || {})) if (f >= 1 && f <= this.b.familias && Array.isArray(l)) this.tem[f] = [...new Set(l.filter((n) => Number.isInteger(n) && n >= 1 && n <= this.b.retratos))]; for (const [f, c] of Object.entries(d?.casas || {})) if (this.tem[f] && c && Number.isFinite(c.x) && Number.isFinite(c.z)) this.casas[f] = { id: String(c.id), x: c.x, z: c.z, obj: c.obj ?? null, aberto: !!c.aberto }; }
}
const GUARDA = /^(guarda_roupa|comoda|criado_mudo|armario|bau|estante|cristaleira|gaveteiro)/;
