// Comer, beber, dormir, curar e acender o fogo: gastando o que existe (bolso, despensa do grupo, armário da base, pia), e quem anda atrás do jogador.
import { limitar, anguloPara } from '../core/contas.js';
import { NADA } from '../world/mundo.js';

/** Tira qtd de um item de uma lista viva. Devolve o que saiu (item novo ou o mesmo). */
export function tirarDaLista(sim, lista, item, qtd = 1) { const i = lista.indexOf(item); if (i < 0) return null; if (item.qtd > qtd + 1e-9) return sim.itens.separar(item, qtd); lista.splice(i, 1); return item; }

export class CorpoDeGente {
  constructor(npcs) { this.n = npcs; this.sim = npcs.sim; }
  get N() { return this.sim.dados['balance/sociedade'].necessidades; }
  // ---- despensa ------------------------------------------------------------------------------------------------------
  /** Recipientes da casa onde a pessoa mora com o jogador: só os que já foram abertos, a até 18 m do meio da casa. */
  caixasDaBase(s) { if (!(s.segue || s.morador)) return []; const b = this.n.tarefa.base(s); if (!b || b.x == null) return []; const c = this.cxs; if (c && Math.abs(c.x - b.x) + Math.abs(c.z - b.z) < 1.5 && this.sim.segundos - c.em < 4 && c.v === this.sim.mundo.versao) return c.l; const l = []; for (const o of this.sim.mundo.objetosPerto(b.x, b.z, 18)) if (o.itens?.length && this.sim.dados.moveis[o.tipo].recipiente && !o.trancada && !this.sim.grupos.porId(o.dono) && !this.n.lugares.marca(o, 'cadaver')) l.push(o); this.cxs = { x: b.x, z: b.z, em: this.sim.segundos, v: this.sim.mundo.versao, l }; return l; }
  /** Melhor item para o que a pessoa precisa: primeiro o que vai estragar. serve(item) → nota ou 0. */
  achar(s, serve) { let m = null, v = 0; for (const i of s.bolsos.itens) { const n = serve(i) * 1.5; if (n > v) { v = n; m = { onde: 'bolso', item: i }; } } if (s.segue || s.morador) for (const o of this.caixasDaBase(s)) for (const i of o.itens) { const n = serve(i); if (n > v) { v = n; m = { onde: 'caixa', item: i, obj: o }; } } return m; }
  tirar(s, f, qtd = 1) { if (f.onde === 'bolso') return tirarDaLista(this.sim, s.bolsos.itens, f.item, qtd); const r = tirarDaLista(this.sim, f.obj.itens, f.item, qtd); if (r) { this.sim.mundo.mudar(f.obj, { itens: f.obj.itens }); this.cxs = null; } return r; }
  notaComida(s, i) { const des = s.nec.fome > this.N.desespero; if (!this.n.vida.comestivel(i, des)) return 0; const k = this.n.vida.sustento(i); return k <= 0 ? 0 : 1.2 - this.sim.itens.frescor(i) * 0.5 + Math.min(k, 0.4) * 0.5 - (this.n.escambo.raro(i) ? 0.4 : 0); }
  notaAgua(s, i) { const q = i.liquido; return q && q.tipo === 'agua' && q.litros >= 0.15 && (q.tratada || s.nec.sede > this.N.desespero) && !(q.quimica > 0.3) ? 1 + Math.min(q.litros, 2) * 0.1 : 0; }
  alimentar(s, item) { const v = this.n.vida.sustento(item); s.nec.fome = Math.max(0, s.nec.fome - v); const d = this.sim.dados.itens[item.tipo]; if (d.agua_l) s.nec.sede = Math.max(0, s.nec.sede - d.agua_l * this.N.por_litro); if (this.sim.itens.frescor(item) < 0.2 && this.n.sorteio.chance(0.3)) this.sim.saude.adoecer('diarreia', 0.5, s); return v; }
  beberDe(s, liquido, litros) { s.nec.sede = Math.max(0, s.nec.sede - litros * this.N.por_litro * 1.4); if (!liquido.tratada && this.n.sorteio.chance(0.25 + (liquido.turva || 0) * 0.3)) { this.sim.saude.adoecer('diarreia', 0.6, s); this.n.registrar('adoeceu', { quem: s.id, motivo: 'agua' }); } }
  comer(s, dt) {
    const ia = s.ia; if (ia.comendo) { if (ia.t < ia.comendo.ate) return; ia.comendo = null; s.pose = { acao: ia.sentado ? 'sentado' : 'parado', t: 0, dur: ia.sentado ? 9999 : 0 }; ia.comeu = this.sim.tempo.minutos; if (s.nec.fome < 0.18) ia.meta = null; return; }
    if (!ia.dado) {
      ia.dado = this.achar(s, (i) => this.notaComida(s, i)); if (!ia.dado && s.grupo && this.sim.grupos.temBem(s.grupo, 'comida')) { const c = this.n.casaDe(s); const o = c && (c.fogoes[0] || c.mesas[0] || c.caixas[0]); ia.dado = { onde: 'grupo', obj: o || null }; } if (!ia.dado && !s.grupo && !s.segue && (s.despensa?.comida ?? 0) > 0.3) ia.dado = { onde: 'despensa' };
      if (!ia.dado) { this.semComida(s); ia.semPrato = this.sim.segundos + this.N.tenta_s; ia.meta = null; ia.susto = undefined; s.ia.fomeEm = this.sim.segundos; return this.n.agir[s.segue ? 'vagar' : 'trabalhar'](s, dt); }
    }
    const f = ia.dado; if (f.obj) { const a = ia.lugar ||= this.n.lugares.acesso(f.obj, s); if (a) { const r = this.n.andar.ir(s, a.x, a.z, a.k, { perto: 0.5 }); if (r === 'indo') return; if (r === 'chegou') { const c = this.sim.mundo.centro(f.obj); ia.olha = anguloPara(c.x - s.x, c.z - s.z); } } } this.n.andar.parar(s);
    if (f.onde === 'grupo') { s.nec.fome = Math.max(0.05, s.nec.fome - 0.5); } else if (f.onde === 'despensa') { s.despensa.comida = Math.max(0, s.despensa.comida - 0.4); s.nec.fome = Math.max(0.05, s.nec.fome - 0.5); }
    else { const vale = f.onde === 'bolso' ? s.bolsos.itens.includes(f.item) : f.obj.itens?.includes(f.item); const i = vale ? this.tirar(s, f) : null; ia.dado = null; ia.lugar = null; if (!i) return; this.alimentar(s, i); this.n.registrar('comeu', { quem: s.id, item: i.tipo }, 0); if (f.obj && s.segue && this.sim.segundos - (ia.falou ?? -99) > 60) this.n.fala.solta(s, 'pega_comida', {}); }
    ia.comendo = { ate: ia.t + 5 }; s.pose = { acao: 'comer', t: 0, dur: 5, sentado: !!ia.sentado }; ia.dado = f.onde === 'grupo' || f.onde === 'despensa' ? null : ia.dado;
  }
  /** Nada para comer: quem tem coragem de pedir, pede; quem segue o jogador avisa e vai perdendo a paciência. */
  semComida(s) { const m = this.sim.tempo.minutos; if (m - (s.pediuEm ?? -999) < 180) return; s.pediuEm = Math.floor(m); this.n.fala.solta(s, 'queixa', {}, { extras: ['npc_faminto'], forca: true }); this.n.registrar('pediu', { quem: s.id, bem: 'comida' }); }
  beber(s, dt) {
    const ia = s.ia; if (ia.comendo) { if (ia.t < ia.comendo.ate) return; ia.comendo = null; s.pose = { acao: 'parado', t: 0, dur: 0 }; if (s.nec.sede < 0.15) ia.meta = null; ia.dado = null; return; }
    if (!ia.dado) { ia.dado = this.achar(s, (i) => this.notaAgua(s, i)); if (!ia.dado && s.grupo && this.sim.grupos.temBem(s.grupo, 'agua')) { const c = this.n.casaDe(s); ia.dado = { onde: 'grupo', obj: c?.fogoes[0] || c?.mesas[0] || null }; } if (!ia.dado) { const o = this.fonte(s); if (o) ia.dado = { onde: 'fonte', obj: o }; } if (!ia.dado && !s.grupo && !s.segue && (s.despensa?.agua ?? 0) > 0.3) ia.dado = { onde: 'despensa' }; if (!ia.dado) { const m = this.sim.tempo.minutos; if (m - (s.pediuEm ?? -999) > 180) { s.pediuEm = Math.floor(m); this.n.fala.solta(s, 'queixa', {}, { extras: ['npc_sedento'], forca: true }); this.n.registrar('pediu', { quem: s.id, bem: 'agua' }); } ia.semAgua = this.sim.segundos + this.N.tenta_s; ia.meta = null; return this.n.agir[s.segue ? 'vagar' : 'trabalhar'](s, dt); } }
    const f = ia.dado; if (f.obj) { const a = ia.lugar ||= this.n.lugares.acesso(f.obj, s); if (a) { const r = this.n.andar.ir(s, a.x, a.z, a.k, { perto: 0.5 }); if (r === 'indo') return; if (r === 'chegou') { const c = this.sim.mundo.centro(f.obj); ia.olha = anguloPara(c.x - s.x, c.z - s.z); } } } this.n.andar.parar(s); ia.lugar = null;
    if (f.onde === 'grupo') s.nec.sede = 0.04; else if (f.onde === 'despensa') { s.despensa.agua = Math.max(0, s.despensa.agua - 0.35); s.nec.sede = 0.05; } else if (f.onde === 'fonte') { const q = this.sim.agua.em(f.obj); const l = Math.min(1, q?.litros || 0); if (l > 0.05) { this.sim.agua.tirar(f.obj, l); this.beberDe(s, q, l); } else { ia.dado = null; return; } }
    else { const vale = f.onde === 'bolso' ? s.bolsos.itens.includes(f.item) : f.obj.itens?.includes(f.item); if (!vale) { ia.dado = null; return; } const l = Math.min(0.8, f.item.liquido.litros); this.beberDe(s, f.item.liquido, l); f.item.liquido.litros = Math.round((f.item.liquido.litros - l) * 1000) / 1000; if (f.item.liquido.litros < 0.02) delete f.item.liquido; if (f.obj) this.sim.mundo.mudar(f.obj, { itens: f.obj.itens }); }
    ia.comendo = { ate: ia.t + 3 }; s.pose = { acao: 'beber', t: 0, dur: 3 }; this.n.registrar('bebeu', { quem: s.id }, 0);
  }
  fonte(s) { const R = s.nec.sede > this.N.desespero ? 30 : 18; let m = null, d0 = Infinity; for (const o of this.sim.mundo.objetosPerto(s.x, s.z, R)) { const q = this.sim.dados.moveis[o.tipo].marcas; if (!q || !(q.includes('agua') || q.includes('agua_filtro') || q.includes('agua_poco') || q.includes('agua_bica') || q.includes('coletor'))) continue; const a = this.sim.agua.em(o); if (!a || a.litros < 0.3 || (a.quimica || 0) > 0.3 || (!a.tratada && s.nec.sede < 0.8)) continue; const d = Math.hypot(o.x - s.x, o.z - s.z) + Math.abs(o.k - s.k) * 6 + (a.tratada ? 0 : 20); if (d < d0) { d0 = d; m = o; } } return m; }

  // ---- cama -----------------------------------------------------------------------------------------------------------
  /** Cama livre da casa; sem cama, um canto do chão coberto. */
  leito(s) {
    const m = this.sim.mundo, j = this.sim.jogador; const livre = (o) => !this.n.lista.some((q) => q !== s && (q.ia?.leito === o.id || q.ia?.lugar?.obj === o.id)); let l; if (s.segue || s.morador) { const b = s.lar?.x != null ? s.lar : j; const p0 = m.predio(Math.floor(b.x), Math.floor(b.z), b.k ?? 0)?.id; l = this.n.lugares.comMarca(b.x, b.z, 16, 'dormir').filter((o) => { if (o.tipo === 'banco_praca') return false; const p = m.predio(o.x, o.z, o.k)?.id; return !p || p === p0; }); } else l = this.n.casaDe(s)?.camas || [];
    for (const o of l) { if (o.quebrada || !livre(o) || (s.ia?.ruins?.[o.id] ?? 0) > this.sim.segundos) continue; const c = m.centro(o); if (Math.hypot(c.x - j.x, c.z - j.z) < 1.1 && j.k === o.k) continue; const a = this.n.lugares.acesso(o, s); if (a) return { ...a, obj: o.id, kCama: o.k, deita: { x: c.x, z: c.z, ang: o.r * (Math.PI / 2) } }; }
    const c = this.n.casaDe(s); const casa = (s.segue || s.morador) && s.lar?.x != null && Math.hypot(s.lar.x - s.x, s.lar.z - s.z) < 30 ? s.lar : null; const ref = casa ? { x: casa.x, z: casa.z, k: casa.k ?? 0 } : c?.porta ? c.porta.dentro : s; return this.n.lugares.livrePerto(ref.x, ref.z, ref.k, 90, (x, z, k) => m.coberto(x, z, k) && !this.passagem(x, z, k), s) || this.n.lugares.livrePerto(s.x, s.z, s.k, 40, null, s);
  }
  passagem(x, z, k) { for (let l = 0; l < 4; l++) if (this.sim.mundo.abertura(x, z, k, l)) return true; return false; }
  /** 0..1: quão bem se dorme ali. */
  conforto(s) { return s.ia?.leito ? (this.sim.mundo.objetos.get(s.ia.leito)?.tipo === 'esteira' ? 0.65 : 0.95) : 0.35; }

  // ---- curar ----------------------------------------------------------------------------------------------------------
  /** Quem cuida faz o que sabe com o que tem. Devolve a qualidade 0..1. */
  curar(quem, alvo, f, item) {
    const q = limitar(0.32 + (quem.habilidades?.primeiros_socorros || 0) * 0.065 + (item ? 0.08 : 0), 0.2, 0.96), S = this.sim.saude; f.limpo = Math.max(f.limpo || 0, q); f.sujo = limitar(f.sujo * (1 - q), 0, 1); f.inf = Math.max(0, f.inf * (1 - q * 0.6)); f.sangra *= 1 - q * 0.85; f.pressao = 0.5; if (f.agora > 0.45 && q > 0.6) f.ponto = Math.max(f.ponto || 0, q); f.cura = { tipo: item?.tipo || 'pano_limpo', q, suja: 0.05, desde: Math.floor(this.sim.tempo.minutos) };
    if (item) { const l = quem.bolsos?.itens?.includes(item) ? quem.bolsos.itens : alvo.bolsos?.itens?.includes(item) ? alvo.bolsos.itens : null; if (l) tirarDaLista(this.sim, l, item, 1); else this.sim.itens.gastar(item, 1); } else if (quem.grupo) this.sim.grupos.tirarBem(quem.grupo, 'remedio', 0.25);
    if (f.sereno && f.oculto) { delete f.oculto; this.sim.eventos.emitir('mordida:descoberta', { ser: alvo, ferimento: f, por: quem }); } S.recalcular?.(alvo); S.versao++; this.sim.som.emitir({ tipo: 'enfaixar', x: alvo.x, z: alvo.z, k: alvo.k, fonte: quem }); this.sim.eventos.emitir('tratou', { ser: alvo, ferimento: f, metodo: 'curativo', qualidade: q, por: quem }); this.n.registrar('curou', { quem: quem.id, alvo: alvo.id }); return q;
  }
  /** Acende fogueira, fogão ou lampião pela regra da equipe do fogo. Lenha sai da despensa da casa; na roda de um grupo, do monte de material dele. Devolve true se ficou aceso. */
  acender(o, s, quem = s) {
    const C = this.sim.fogo.chamas; if (!C?.tipo?.[o.tipo]) return true; if (C.aceso(o) > 0.35) return true; if (C.queima(o) <= 0 && C.tipo[o.tipo] === 'lenha') { let min = 0; if (quem?.grupo && this.sim.grupos.temBem(quem.grupo, 'material', 0.3)) { this.sim.grupos.tirarBem(quem.grupo, 'material', 0.3); min = 200; } else if (quem) { const l = this.n.tarefa.despensa(quem); for (const e of l) { if (min > 90) break; const r = C.recebe(o, e.i); if (!r?.fim || !this.n.tarefa.queima(e.i)) continue; tirarDaLista(this.sim, e.lista, e.i, 1); if (e.obj) this.sim.mundo.mudar(e.obj, { itens: e.obj.itens }); min += this.sim.dados.itens[e.i.tipo].queima_min || 30; } } if (min <= 0 && quem && !quem.grupo && !quem.segue && !quem.morador) min = 90; if (min > 0) this.sim.mundo.mudar(o, { queima: min, umida: 0, papel: true }); }
    if (C.impede(o)) return false; const ok = C.acender(o); if (ok) this.sim.som.emitir({ tipo: 'fogo', x: o.x + 0.5, z: o.z + 0.5, k: o.k, fonte: quem || undefined, alcance: 6 }); return ok !== false;
  }
}

/** Companheiro andando junto: perto, atrás, sem ficar no vão da porta e sem travar. */
export class Seguir {
  constructor(npcs) { this.n = npcs; this.sim = npcs.sim; }
  get C() { return this.sim.dados['balance/sociedade'].companheiro; }
  passo(s, dt) {
    const j = this.sim.jogador, ia = s.ia, C = this.C; const i = this.n.lista.filter((o) => o.segue && !o.tarefa).indexOf(s); const d = Math.hypot(j.x - s.x, j.z - s.z); if (j.veiculo) { ia.olha = anguloPara(j.x - s.x, j.z - s.z); if (d > 3.5 && d < 40) this.n.andar.ir(s, j.x, j.z, 0, { perto: 3, ritmo: 'correr' }); return; }
    if (j.dormindo || j.pose?.acao === 'sentado') { if (this.#acomodar(s, j)) return; } else if (this.#aVontade(s, j, dt)) return; else if (ia.sentado) { this.n.agir.largar(s); }
    if (d > C.segue_m + 0.6 * i || s.k !== j.k || ia.indo) {
      const lado = ((i % 3) - 1) * 0.8, tras = 1.3 + Math.floor(i / 3) * 0.9; const sx = Math.sin(j.ang), cz = Math.cos(j.ang); let x = j.x - sx * tras + cz * lado, z = j.z - cz * tras - sx * lado; const m = this.sim.mundo; const k = j.k; if (Number.isNaN(m.altura(x, z, k)) || !this.n.lugares.pisavel(x, z, k) || !this.n.andar.reta(j.x, j.z, k, x, z)) { x = j.x; z = j.z; }
      const ritmo = j.querer?.agachar || j.agachado ? 'agachar' : d > C.corre_m || j.vel > 2.6 ? 'correr' : 'andar'; const r = this.n.andar.ir(s, x, z, k, { perto: d < C.segue_m && s.k === k ? 9 : 0.7, ritmo: ritmo === 'agachar' && d > 5 ? 'andar' : ritmo, refaz: d > 14 ? 4 : 1.4 }); ia.indo = r === 'indo'; if (r === 'indo') { ia.perdido = 0; if (d > 9) this.n.fala.solta(s, 'espera', {}); return; }
      if (r === 'sem_caminho') { ia.perdido = (ia.perdido || 0) + dt; if (ia.perdido > 12 && d > 6) this.#alcancar(s, j); } else ia.perdido = 0; return;
    }
    ia.indo = false; if (s.vel < 0.05) { ia.olhaEm ??= 0; if (ia.olhaEm < this.sim.segundos) { ia.olhaEm = this.sim.segundos + this.n.sorteio.entre(3, 9); ia.olha = this.n.sorteio.chance(0.4) ? anguloPara(j.x - s.x, j.z - s.z) : j.ang + this.n.sorteio.entre(-1.9, 1.9); this.#sairDoVao(s, j); } } if (ia.rota) return; }
  /** Em casa e com o jogador quieto num canto, ninguém fica plantado atrás dele: senta, anda pela casa, puxa conversa, volta para a função. */
  #aVontade(s, j, dt) {
    const ia = s.ia, b = this.n.base, q = (this.quieto ||= { x: j.x, z: j.z, em: this.sim.segundos }); if (Math.hypot(j.x - q.x, j.z - q.z) > 3) { q.x = j.x; q.z = j.z; q.em = this.sim.segundos; }
    if (!b || this.sim.segundos - q.em < this.C.quieto_s || Math.hypot(j.x - b.x, j.z - b.z) > 16 || Math.hypot(s.x - j.x, s.z - j.z) > 16 || !this.sim.mundo.comodo(j.x, j.z, j.k)) { if (ia.vontade) { ia.vontade = null; ia.lugar = null; if (ia.sentado) this.n.agir.largar(s); } return false; }
    if (this.n.tarefa.retomar(s)) return true; const v = ia.vontade; if (!v || (ia.vontadeT -= dt) <= 0) { if (ia.sentado) this.n.agir.largar(s); const r = this.n.sorteio, o = this.n.lista.filter((x) => x !== s && x.segue && !x.tarefa && !x.dormindo); ia.vontade = r.porPeso({ senta: 5, anda: 3, ...(o.length ? { prosa: 3 } : {}) }); ia.vontadeT = r.entre(35, 110); ia.lugar = null; ia.com = ia.vontade === 'prosa' ? r.um(o).id : null; }
    if (ia.vontade === 'senta') { if (this.#acomodar(s, j)) return true; ia.vontade = 'anda'; }
    if (ia.vontade === 'prosa') { const o = this.n.porId(ia.com); if (!o?.ia || o.dormindo) { ia.vontade = 'anda'; return true; } const d = Math.hypot(o.x - s.x, o.z - s.z); if (d > 1.7) this.n.andar.ir(s, o.x, o.z, o.k, { perto: 1.3 }); else { this.n.andar.parar(s); ia.olha = anguloPara(o.x - s.x, o.z - s.z); s.nec.social = Math.max(0, s.nec.social - dt * 0.002); if (s.pose.acao === 'parado' && this.n.sorteio.chance(dt * 0.25)) s.pose = { acao: 'falar', t: 0, dur: this.n.sorteio.entre(2, 5) }; } return true; }
    if (!ia.lugar) { const p = this.sim.mundo.predio(Math.floor(b.x), Math.floor(b.z), b.k); ia.lugar = p && this.n.lugares.dentroDe(p, null, this.n.sorteio); if (!ia.lugar) return true; } if (this.n.andar.ir(s, ia.lugar.x, ia.lugar.z, ia.lugar.k, { perto: 0.5 }) === 'sem_caminho') ia.lugar = null; return true;
  }
  /** Parado na passagem, sai do caminho. */
  #sairDoVao(s, j) { const x = Math.floor(s.x), z = Math.floor(s.z); if (!this.n.corpoDe.passagem(x, z, s.k)) return; const p = this.n.lugares.livrePerto(s.x, s.z, s.k, 40, (a, b, k) => !this.n.corpoDe.passagem(a, b, k) && Math.hypot(a + 0.5 - j.x, b + 0.5 - j.z) > 0.9, s); if (p) this.n.andar.ir(s, p.x, p.z, p.k, { perto: 0.35 }); }
  /** Sem caminho até o jogador (pulou muro, laje): aparece por outro lado quando ninguém está olhando; olhando, espera e avisa. */
  #alcancar(s, j) { s.ia.perdido = 6; const p = this.n.lugares.livrePerto(j.x, j.z, j.k, 220, (x, z, k) => !this.n.jogadorVe(x + 0.5, z + 0.5, k) && Math.hypot(x - j.x, z - j.z) > 3, s); if (p && !this.n.jogadorVe(s.x, s.z, s.k)) { s.x = s.xa = p.x; s.z = s.za = p.z; s.k = p.k; const y = this.sim.mundo.alturaSuave(p.x, p.z, p.k); s.y = s.ya = y; this.n.andar.parar(s); s.ia.perdido = 0; this.n.fala.solta(s, 'chegou', {}, { forca: true }); return; } if (this.sim.segundos - (s.ia.avisou ?? -99) > 60) { s.ia.avisou = this.sim.segundos; this.n.fala.solta(s, 'espera', {}, { forca: true, alto: true }); } }
  /** O jogador sentou ou dormiu: senta perto, de frente para ele ou para o fogo. */
  #acomodar(s, j) {
    const ia = s.ia; if (ia.sentado) return true; if (!ia.lugar) { const f = this.n.lugares.comMarca(j.x, j.z, 4, 'fogo', j.k)[0]; const c = f ? this.sim.mundo.centro(f) : j; const bancos = this.n.lugares.comMarca(c.x, c.z, 3, 'sentar', j.k).filter((o) => !this.n.lugares.ocupado(this.sim.mundo.centro(o).x, this.sim.mundo.centro(o).z, o.k, s) && !this.n.lista.some((q) => q !== s && q.ia?.lugar?.obj === o.id)); if (bancos[0]) { const q = this.sim.mundo.centro(bancos[0]), a = this.n.lugares.acesso(bancos[0], s); if (a) ia.lugar = { ...a, obj: bancos[0].id, senta: q, olha: c }; } if (!ia.lugar) { const longe = (x, z, m) => Math.hypot(x + 0.5 - j.x, z + 0.5 - j.z) > m && !this.n.lista.some((q) => q !== s && q.ia?.lugar && q.vivo && Math.hypot(x + 0.5 - q.ia.lugar.x, z + 0.5 - q.ia.lugar.z) < m), roda = (m) => (x, z) => { const d = Math.hypot(x + 0.5 - c.x, z + 0.5 - c.z); return d > 1.1 && d < 3 && longe(x, z, m); }; /* primeiro tenta abrir a roda em volta do fogo; sem espaço, aperta */ const p = (f && (this.n.lugares.livrePerto(c.x, c.z, j.k, 40, roda(1.9), s) || this.n.lugares.livrePerto(c.x, c.z, j.k, 40, roda(1.3), s))) || this.n.lugares.livrePerto(c.x, c.z, j.k, 40, roda(0.8), s); if (!p) return false; ia.lugar = { ...p, olha: c }; } }
    const l = ia.lugar, r = this.n.andar.ir(s, l.x, l.z, l.k, { perto: 0.45 }); if (r === 'sem_caminho') { ia.lugar = null; return false; } if (r === 'chegou') { ia.sentado = 'roda'; if (l.senta) { s.x = l.senta.x; s.z = l.senta.z; } s.ang = anguloPara(l.olha.x - s.x, l.olha.z - s.z); ia.olha = s.ang; s.vel = 0; s.pose = { acao: 'sentado', t: 0, dur: 9999 }; } return true;
  }
}
export { NADA };
