// Peso das coisas, arrastar móvel palmo a palmo, encostar na porta, empilhar. E a multidão empurrando do outro lado.
import { corpoPuxado } from './mortos.js';
import { t } from '../core/texto.js';
import { limitar } from '../core/contas.js';
import { PISOS } from '../world/tabelas.js';
import { movel, marca, existe, perto, pertoDe, frase, aviso, barulho, agir, registrar, nomeMovel, minusculo, casas, ladoValido, distJogador, DX, DZ, OPOSTO, NADA } from './base_util.js';

export class Arrasto {
  constructor(dono) { this.dono = dono; this.sim = dono.sim; this.base = {}; /** Para a cena: { obj (id), lado, acao } enquanto alguém puxa. */ this.agora = null; }
  get A() { return this.sim.dados['balance/base'].arrasto; }

  // ---- peso --------------------------------------------------------------------------------------------------------
  pesoVazio(tipo) {
    let kg = this.base[tipo]; if (kg !== undefined) return kg; const M = this.sim.dados.moveis[tipo], B = this.sim.dados['balance/base']; kg = M.peso_kg ?? this.A.pesos[tipo] ?? M.tam[0] * M.tam[1] * Math.max(0.1, M.alto) * (B.peso_m3[M.material] ?? B.peso_m3.outro); return (this.base[tipo] = kg);
  }
  pesoItens(l) { let kg = 0; const d = this.sim.dados.itens; for (const i of l) { kg += (d[i.tipo]?.peso_kg || 0) * (i.qtd ?? 1) + (i.liquido?.litros || 0); if (i.itens) kg += this.pesoItens(i.itens); } return kg; }
  pesoDe(o) { let kg = o.kg ?? this.pesoVazio(o.tipo); if (o.tipo === 'botijao') { const cheio = this.sim.dados['balance/infra'].gas.cheio_kg; kg += this.sim.fogo.gas.kg(o) - cheio; } if (o.itens?.length) kg += this.pesoItens(o.itens); kg += this.sim.veiculos?.tamborDe?.(o)?.litros || 0; if (o.litros > 0) kg += o.litros; else if (movel(this.sim, o).reserva_l) kg += this.sim.agua.litros?.(o) || 0; if (o.pilha) for (const p of o.pilha) kg += p.kg; return kg; }
  /** Quanto dá para arrastar agora: força, cansaço e quem está junto. */
  capacidade() { const { sim, A } = this; return A.max_kg * limitar(sim.corpo.fatores().forca || 1, 0.3, 1.8) + this.dono.ajudantes(sim.jogador.x, sim.jogador.z, sim.jogador.k).length * A.carga_ajuda_kg; }

  // ---- mover -------------------------------------------------------------------------------------------------------
  move(o) { const M = movel(this.sim, o); return o.lado === undefined && !o.obra && !this.A.fixos.includes(o.tipo) && !marca(this.sim, o, 'arvore') && !marca(this.sim, o, 'poste') && !marca(this.sim, o, 'combustivel') && (M.solido || this.A.soltos.includes(o.tipo) || o.tipo === 'escada_mao') && !M.fixo; }
  /** Dá para esta coisa ir uma célula para lá? null ou o motivo. ox, oz: posição imaginada (para planejar). */
  livre(o, lado, ox = o.x, oz = o.z, ignora = null) {
    const m = this.sim.mundo, [w, d] = m.tamanho(o), h = m.altura(ox, oz, o.k);
    const n = lado === 1 || lado === 3 ? d : w; for (let i = 0; i < n; i++) {
      const a = lado === 1 ? ox + w - 1 : lado === 3 ? ox : ox + i, b = lado === 2 ? oz + d - 1 : lado === 0 ? oz : oz + i, xn = a + DX[lado], zn = b + DZ[lado]; const kn = m.camadaPerto(xn, zn, h, 0.35); if (kn !== o.k) return kn === NADA ? t('base.motivo.beirada') : t('base.motivo.degrau');
      if (PISOS[m.piso(xn, zn, kn)]?.startsWith?.('degrau')) return t('base.motivo.degrau'); const q = m.passo(a, b, o.k, lado, 'corpo'); if (q === NADA) { const v = m.vao; if (v && v !== o && v.lado === undefined) return t('base.motivo.no_caminho', { nome: minusculo(nomeMovel(this.sim, v)) }); if (v && v.lado !== undefined) return t(v.aberta || v.quebrada ? 'base.motivo.parede_no_caminho' : 'base.motivo.porta_no_caminho'); if (!m.objetosEm(xn, zn, kn).includes(o)) return t('base.motivo.parede_no_caminho'); }
      for (const s of this.sim.seresPerto(xn + 0.5, zn + 0.5, 0.75)) if (s !== ignora && s !== this.sim.jogador && s.vivo !== false && s.k === o.k && Math.floor(s.x) === xn && Math.floor(s.z) === zn) return t('base.motivo.alguem_no_caminho');
    }
    return null;
  }
  ocupa(o, x, z, ox = o.x, oz = o.z) { const [w, d] = this.sim.mundo.tamanho(o); return x >= ox && x < ox + w && z >= oz && z < oz + d; }
  /** Para onde a pessoa vai junto: { x, z } ou null se ficaria esmagada. */
  acompanha(o, lado) {
    const { mundo: m, jogador: j } = this.sim; const x = Math.floor(j.x), z = Math.floor(j.z), xn = x + DX[lado], zn = z + DZ[lado]; const bate = this.ocupa(o, x, z, o.x + DX[lado], o.z + DZ[lado]); if (this.ocupa(o, xn, zn)) return this.ocupa(o, xn, zn, o.x + DX[lado], o.z + DZ[lado]) ? null : { x: j.x + DX[lado], z: j.z + DZ[lado], k: j.k }; const k = m.passo(x, z, j.k, lado, 'corpo'); return k === NADA ? (bate ? null : { x: j.x, z: j.z, k: j.k }) : { x: j.x + DX[lado], z: j.z + DZ[lado], k };
  }
  motivo(o, lado) {
    const { sim } = this; if (!existe(sim, o)) return t('base.motivo.nada'); if (!perto(sim, o, 2.4)) return t('motivo.longe'); if (o.k !== sim.jogador.k) return t('motivo.longe'); if (!this.move(o)) return t('base.motivo.fixo'); if (!ladoValido(lado)) return t('base.motivo.que_lado'); const kg = this.pesoDe(o), cap = this.capacidade(); if (kg > cap) return t(o.itens?.length || o.litros > 20 ? 'base.motivo.pesado_cheio' : 'base.motivo.pesado', { kg: Math.round(kg) }); return this.livre(o, lado, o.x, o.z) || (this.ocupa(o, Math.floor(sim.jogador.x), Math.floor(sim.jogador.z)) || this.acompanha(o, lado) ? null : t('base.motivo.sem_espaco'));
  }
  /** Troca o objeto de lugar de verdade, com tudo dentro. Devolve o objeto novo. */
  por(o, x, z, k = o.k, extra = {}) {
    const { mundo } = this.sim; const { id, ...resto } = o, oleo = this.sim.veiculos?.tamborDe?.(o); if (oleo) resto.combustivel = oleo; if (o.tipo === 'corpo') Object.assign(resto, corpoPuxado(o, x, z)); else if (resto.px !== undefined) { /* corpo ensacado guarda o ponto de quando era corpo */ resto.px += x - o.x; resto.pz += z - o.z; } mundo.tirar(o); return mundo.por({ ...resto, ...(id[0] === 'n' ? { id } : {}), x, z, k, arrastado: true, ...extra });
  }
  arrastar(o, lado, depois) {
    const { sim, A } = this, kg = this.pesoDe(o), ajuda = this.dono.ajudantes(sim.jogador.x, sim.jogador.z, sim.jogador.k).length; const minutos = Math.max(A.min, kg * A.por_kg_min) * (marca(sim, o, 'rodas') || ['carrinho_mao', 'carrinho_mercado', 'carrinho_feira', 'maca'].includes(o.tipo) ? 0.35 : 1) / (1 + ajuda * A.ajuda); let atual = o;
    const acao = agir(sim, { nome: t('base.fazendo.arrastar', { nome: minusculo(nomeMovel(sim, o)) }), minutos, semRitmo: true, peso: 1 + kg / 90, pose: 'empurrar_movel', alvo: sim.mundo.centro(o), confere: () => this.motivo(atual, lado), cancelou: () => { this.agora = null; },
      fim: () => { this.agora = null; const vai = this.acompanha(atual, lado) || { x: sim.jogador.x, z: sim.jogador.z, k: sim.jogador.k }; const saiu = { x: atual.x, z: atual.z, k: atual.k }; atual = this.por(atual, atual.x + DX[lado], atual.z + DZ[lado]); sim.jogador.x = vai.x; sim.jogador.z = vai.z; sim.jogador.k = vai.k; const c = sim.mundo.centro(atual); if (kg > A.som_kg) barulho(sim, 'golpe', c.x, c.z, atual.k, sim.jogador, { alcance: limitar(4 + kg * 0.07, 5, 18) }); if (atual.tipo === 'corpo' && sim.sementes.para('base').chance(0.5)) this.dono.manter.rastro(saiu.x, saiu.z, saiu.k, lado); sim.eventos.emitir('movel:arrastado', { obj: atual, de: saiu, lado }); this.apoiou(atual); depois?.(atual); } });
    this.agora = { obj: o.id, lado, acao }; return acao;
  }
  /** Peso novo em cima de laje: passa a ser vigiado. */
  apoiou(o) { const m = this.sim.mundo, e = this.dono.estrutura; if (this.pesoDe(o) < this.A.som_kg * 3) return; const [w, d] = m.tamanho(o); for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) { const x = o.x + a, z = o.z + b, h = m.altura(x, z, o.k); if (Number.isNaN(h) || m.camadaAbaixo(x, z, h - 0.9) === NADA) continue; const v = e.em(x, z, o.k) || e.por(x, z, o.k, { t: e.tipoDoPiso(x, z, o.k) }); v.vigia = true; } }

  // ---- encostar na porta ---------------------------------------------------------------------------------------------
  /** Móvel encostado nesta porta, de um lado ou do outro. */
  atras(o) { if (!o || o.lado === undefined) return null; const m = this.sim.mundo; const olha = (x, z, k) => { for (const q of m.objetosEm(x, z, k)) if (q.arrastado && q.lado === undefined && !q.quebrada && !q.atravessa && movel(this.sim, q).solido && movel(this.sim, q).alto >= this.A.encosta_alto) return q; return null; }; const a = olha(o.x, o.z, o.k); if (a) return a; const xn = o.x + DX[o.lado], zn = o.z + DZ[o.lado], kn = m.camadaPerto(xn, zn, m.altura(o.x, o.z, o.k)); return kn === NADA ? null : olha(xn, zn, kn); }
  /** Parte da pancada que o móvel segura no lugar da folha. */
  encosto(q) { const A = this.A, segura = (1 + this.pesoDe(q) / A.encosta_kg) * (1 + (q.pilha?.length || 0) * A.encosta_pilha); return Math.min(A.encosta_max, 1 - 1 / segura); }
  /** Passos para levar um móvel até a frente da porta: [lados] ou null. */
  caminho(o, porta) {
    const m = this.sim.mundo, A = this.A; const doLado = (x, z) => m.comodo(x, z, porta.k); const xn = porta.x + DX[porta.lado], zn = porta.z + DZ[porta.lado], kn = m.camadaPerto(xn, zn, m.altura(porta.x, porta.z, porta.k)); const aqui = doLado(o.x, o.z); const alvos = [[porta.x, porta.z, porta.k], [xn, zn, kn]].filter(([x, z, k]) => k === o.k && (m.comodo(x, z, k) || null) === (aqui || null)); if (!alvos.length) return null;
    const chega = (x, z) => alvos.some(([a, b]) => this.ocupa(o, a, b, x, z)); if (chega(o.x, o.z)) return []; let frente = [{ x: o.x, z: o.z, l: [] }]; const vistos = new Set([`${o.x},${o.z}`]); for (let n = 0; n < A.passos; n++) { const prox = []; for (const f of frente) for (let l = 0; l < 4; l++) { const x = f.x + DX[l], z = f.z + DZ[l], c = `${x},${z}`; if (vistos.has(c) || this.livre(o, l, f.x, f.z)) continue; vistos.add(c); const p = { x, z, l: [...f.l, l] }; if (chega(x, z)) return p.l; prox.push(p); } frente = prox; } return null;
  }
  /** O melhor móvel ao alcance da mão para segurar esta porta. */
  melhorPara(porta) { const { sim } = this, j = sim.jogador; let melhor = null, nota = -1; for (const o of sim.mundo.objetosPerto(j.x, j.z, 3, j.k)) { if (!this.move(o) || !movel(sim, o).solido || movel(sim, o).alto < this.A.encosta_alto || this.pesoDe(o) > this.capacidade() || !perto(sim, o, 2.4)) continue; const c = this.caminho(o, porta); if (!c || !c.length) continue; const n = this.pesoDe(o) - c.length * 14; if (n > nota) { nota = n; melhor = { o, c }; } } return melhor; }
  bloquear(porta, com) {
    const { sim } = this; const r = com ? { o: com, c: this.caminho(com, porta) } : this.melhorPara(porta); if (!r?.c) return; const passo = (o, l) => { if (!l.length) { aviso(sim, 'base.encostou', { nome: nomeMovel(sim, o) }, 'bom'); return; } this.arrastar(o, l[0], (novo) => { if (!this.motivo(novo, l[1] ?? l[0]) || l.length === 1) passo(novo, l.slice(1)); }); }; passo(r.o, r.c);
  }
  motivoBloquear(porta, com) {
    const { sim } = this; if (!existe(sim, porta) || !marca(sim, porta, 'porta')) return t('base.motivo.nao_e_porta'); if (porta.aberta) return t('base.motivo.feche'); if (this.atras(porta)) return t('base.motivo.ja_encostado'); if (com) { if (!existe(sim, com) || !this.move(com) || !movel(sim, com).solido) return t('base.motivo.fixo'); if (!perto(sim, com, 2.4)) return t('motivo.longe'); if (this.pesoDe(com) > this.capacidade()) return t('base.motivo.pesado', { kg: Math.round(this.pesoDe(com)) }); return this.caminho(com, porta) ? null : t('base.motivo.sem_caminho'); } const c = sim.mundo.centro(porta); if (distJogador(sim, c.x, c.z) > 6) return t('motivo.longe'); return this.melhorPara(porta) ? null : t('base.motivo.nada_para_encostar');
  }

  // ---- empilhar ------------------------------------------------------------------------------------------------------
  motivoEmpilhar(o, em) { const { sim, A } = this; if (!existe(sim, o) || !existe(sim, em) || o === em) return t('base.motivo.nada'); if (!this.move(o) || o.pilha || o.litros > 1) return t('base.motivo.fixo'); if (!perto(sim, o, 2.6) || !perto(sim, em, 2.8) || o.k !== em.k) return t('motivo.longe'); if (!movel(sim, em).solido || em.quebrada || marca(sim, em, 'arvore') || !(this.move(em) || marca(sim, em, 'barricada'))) return t('base.motivo.nao_empilha'); if ((em.pilha?.length || 0) >= A.empilha_max) return t('base.motivo.pilha_alta'); const kg = this.pesoDe(o); if (kg > A.empilha_kg * limitar(sim.corpo.fatores().forca || 1, 0.4, 1.6) + this.dono.ajudantes(sim.jogador.x, sim.jogador.z, sim.jogador.k).length * A.carga_ajuda_kg) return t('base.motivo.pesado_erguer', { kg: Math.round(kg) }); return null; }
  empilhar(o, em) {
    const { sim, A } = this; agir(sim, { nome: t('base.fazendo.empilhar'), minutos: A.empilha_min, semRitmo: true, peso: 3, pose: 'erguer', alvo: sim.mundo.centro(em), confere: () => this.motivoEmpilhar(o, em), fim: () => { const M = movel(sim, o), { id, x, z, k, r, ...resto } = o; const kg = casas(this.pesoDe(o)); sim.mundo.tirar(o); sim.mundo.mudar(em, { pilha: [...(em.pilha || []), { tipo: o.tipo, material: M.material, vida: Math.round((o.vida ?? M.vida) * A.empilha_soma), kg, guarda: resto }], arrastado: true }); const c = sim.mundo.centro(em); barulho(sim, 'golpe', c.x, c.z, em.k, sim.jogador, { alcance: 12 }); this.apoiou(em); frase(sim, 'base.empilhou'); } });
  }
  lugarVago(o) { const { mundo: m, jogador: j } = this.sim, x = Math.floor(j.x), z = Math.floor(j.z); for (const l of [0, 1, 2, 3]) { const a = x + DX[l], b = z + DZ[l], k = m.passo(x, z, j.k, l, 'corpo'); if (k !== j.k || m.objetosEm(a, b, k).some((q) => q.lado === undefined && movel(this.sim, q).solido) || this.ocupa(o, a, b)) continue; return { x: a, z: b, k }; } return null; }
  desempilhar(o) { const { sim, A } = this; agir(sim, { nome: t('base.fazendo.desempilhar'), minutos: A.empilha_min * 0.7, semRitmo: true, peso: 2, pose: 'erguer', alvo: sim.mundo.centro(o), confere: () => (existe(sim, o) && o.pilha?.length ? (this.lugarVago(o) ? null : t('base.motivo.sem_espaco')) : t('base.motivo.nada')), fim: () => { const p = o.pilha.at(-1), v = this.lugarVago(o); const resta = o.pilha.slice(0, -1); sim.mundo.mudar(o, { pilha: resta.length ? resta : undefined }); sim.mundo.por({ ...p.guarda, tipo: p.tipo, ...v, vida: Math.max(1, Math.round(p.vida / A.empilha_soma)), arrastado: true }); } }); }

  // ---- eles empurram ---------------------------------------------------------------------------------------------------
  /** Muita gente contra móvel solto: ele desliza. Devolve true se andou. */
  empurrado(o, quem, n) {
    const { sim, A } = this; if (!quem || quem === sim.jogador || !this.move(o)) return false; const forca = n * A.empurra_kg, kg = this.pesoDe(o); if (forca < kg) return false; o.cedeu = (o.cedeu || 0) + 1; if (o.cedeu < A.empurra_pancadas) return false; o.cedeu = 0; const c = sim.mundo.centro(o); const dx = c.x - quem.x, dz = c.z - quem.z, lado = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 1 : 3) : dz > 0 ? 2 : 0; if (this.livre(o, lado, o.x, o.z, null)) return false; const j = sim.jogador; if (this.ocupa(o, Math.floor(j.x), Math.floor(j.z), o.x + DX[lado], o.z + DZ[lado])) { if (sim.mundo.passo(Math.floor(j.x), Math.floor(j.z), j.k, lado, 'corpo') === NADA) return false; j.x += DX[lado] * 0.6; j.z += DZ[lado] * 0.6; }
    const novo = this.por(o, o.x + DX[lado], o.z + DZ[lado]); barulho(sim, 'golpe', c.x, c.z, novo.k, quem, { alcance: limitar(6 + kg * 0.08, 8, 20) }); if (distJogador(sim, c.x, c.z) < 12) frase(sim, 'base.movel_cede', { nome: minusculo(nomeMovel(sim, novo)) }, 'medo'); sim.eventos.emitir('movel:arrastado', { obj: novo, de: { x: o.x, z: o.z, k: o.k }, lado, quem }); return true;
  }

  ligar() {
    const { sim } = this;
    registrar(sim, 'Arrastar', { validar: (s, { obj, lado }) => this.motivo(obj, lado), executar: (s, { obj, lado }) => { this.arrastar(obj, lado); } });
    registrar(sim, 'BloquearPorta', { validar: (s, { obj, com }) => this.motivoBloquear(obj, com), executar: (s, { obj, com }) => this.bloquear(obj, com) });
    registrar(sim, 'Empilhar', { validar: (s, { obj, em }) => this.motivoEmpilhar(obj, em), executar: (s, { obj, em }) => this.empilhar(obj, em) });
    registrar(sim, 'Desempilhar', { validar: (s, { obj }) => (!existe(s, obj) || !obj.pilha?.length ? t('base.motivo.nada') : !perto(s, obj) ? t('motivo.longe') : this.lugarVago(obj) ? null : t('base.motivo.sem_espaco')), executar: (s, { obj }) => this.desempilhar(obj) });
  }
  /** Lado do objeto para longe da pessoa. */
  ladoLonge(o) { const c = this.sim.mundo.centro(o), j = this.sim.jogador, dx = c.x - j.x, dz = c.z - j.z; return Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 1 : 3) : dz > 0 ? 2 : 0; }
  opcoes(o, l) {
    const { sim } = this; if (o.pilha?.length) l.push({ texto: t('base.op.desempilhar', { nome: minusculo(t(sim.dados.moveis[o.pilha.at(-1).tipo].nome)) }), comando: 'Desempilhar', args: { obj: o }, prioridade: -2 }); if (!this.move(o) || !perto(sim, o, 2.4)) return; const nome = minusculo(nomeMovel(sim, o)), f = this.ladoLonge(o); const poe = (texto, lado, p) => { if (!this.livre(o, lado)) l.push({ texto: t(texto, { nome }), comando: 'Arrastar', args: { obj: o, lado }, prioridade: p }); }; poe('base.op.empurrar', f, -3); poe('base.op.puxar', OPOSTO[f], -3); poe('base.op.esquerda', (f + 3) % 4, -4); poe('base.op.direita', (f + 1) % 4, -4);
    if (movel(sim, o).solido && movel(sim, o).alto >= this.A.encosta_alto) for (const q of sim.mundo.objetosPerto(o.x + 0.5, o.z + 0.5, 5, o.k)) if (q.lado !== undefined && marca(sim, q, 'porta') && !q.aberta && !q.quebrada && !this.atras(q) && this.caminho(o, q)?.length) { l.push({ texto: t('base.op.encostar'), comando: 'BloquearPorta', args: { obj: q, com: o }, prioridade: -1 }); break; }
    for (const q of sim.mundo.objetosPerto(o.x + 0.5, o.z + 0.5, 2, o.k)) if (q !== o && q.arrastado && !this.motivoEmpilhar(o, q)) { l.push({ texto: t('base.op.empilhar', { nome: minusculo(nomeMovel(sim, q)) }), comando: 'Empilhar', args: { obj: o, em: q }, prioridade: -3 }); break; }
  }
}
export { pertoDe };
