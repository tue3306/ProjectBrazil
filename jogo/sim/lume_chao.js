// Luz posta no chão: tocha fincada, lamparina, vela na garrafa, luz de jardim que carrega no sol, refletor e holofote no cabo do gerador, e o que caiu da mão ainda aceso.
// No objeto: usos em queima (chama), deItem (luz de jardim), ligado (refletor).
import { t } from '../core/texto.js';
import { perto, existe, trabalhar } from './infra_base.js';
import { celulaLivre } from './energia_comandos.js';
const CABO = new Set(['refletor_obra', 'holofote']), LADO = Math.PI / 2;
export class LumeChao {
  constructor(l) { this.l = l; this.sim = l.sim; this.b = l.b.luz_de_chao; this.postas = new Set(); this.acesos = []; this.t = 0; this.saida = []; this.fio = new Map(); this.deItem = {}; for (const [id, m] of Object.entries(this.b.tipos)) if (m.modo === 'chama') this.deItem[id] = m.item; }
  meu(o) { return o.tipo === 'luz_jardim' || CABO.has(o.tipo); }
  ligar() {
    const { sim } = this, e = sim.eventos, C = sim.comandos, m = sim.mundo; const entra = (o) => { if (o && this.meu(o)) this.postas.add(o); }; e.em('objeto:novo', ({ obj }) => entra(obj)); e.em('objeto:saiu', ({ obj }) => this.postas.delete(obj)); e.em('setor:entrou', ({ setor }) => { for (const id of setor.ids) entra(m.objetos.get(id)); });
    const lig = (o) => (!o || !CABO.has(o.tipo) || !existe(sim, o) ? t('infra.motivo.nao_serve') : perto(sim, o) ? null : t('motivo.longe'));
    C.registrar('LigarRefletor', { validar: (s, { obj }) => lig(obj) ?? (obj.ligado || this.energia(obj, true) ? null : t('lume.motivo.sem_gerador', { m: this.b.cabo_m })), executar: (s, { obj }) => { m.mudar(obj, { ligado: !obj.ligado }); this.fio.clear(); sim.som.emitir({ tipo: 'tranca', x: obj.x + 0.5, z: obj.z + 0.5, k: obj.k, fonte: sim.jogador, alcance: 3 }); if (obj.ligado) this.l.diz('lume.refletor.ligou'); } });
    C.registrar('VirarRefletor', { validar: (s, { obj }) => lig(obj), executar: (s, { obj }) => { m.mudar(obj, { r: ((obj.r || 0) + 1) % 4 }); } });
    C.registrar('PorRefletor', { validar: (s, { item }) => (!item || this.sim.dados.itens[item.tipo]?.poe !== 'refletor_obra' ? t('infra.motivo.nao_serve') : celulaLivre(s) ? this.l.impede() : t('infra.motivo.sem_espaco')), executar: (s, { item }) => trabalhar(s, { nome: 'lume.fazendo.refletor', segundos: 3, pose: 'agachar_mexer', confere: () => (celulaLivre(s) ? null : t('infra.motivo.sem_espaco')), fim: () => { const p = celulaLivre(s), r = ((Math.round((sim.jogador.ang || 0) / LADO) % 4) + 4) % 4; sim.itens.gastar(item, 1); m.por({ tipo: 'refletor_obra', ...p, r, ligado: false }); this.l.diz('lume.refletor.armou'); } }) });
    C.registrar('PegarRefletor', { validar: (s, { obj }) => (obj?.tipo !== 'refletor_obra' ? t('infra.motivo.nao_serve') : lig(obj)), executar: (s, { obj }) => { m.tirar(obj); sim.itens.dar(sim.itens.criar('refletor')); } });
    sim.interacoes.registrar((s, a) => {
      if (a.tipo === 'item') { const d = s.dados.itens[a.item.tipo]; return d?.poe === 'refletor_obra' ? [{ texto: t('lume.op.armar_refletor'), comando: 'PorRefletor', args: { item: a.item }, prioridade: 7 }] : null; } if (a.tipo !== 'objeto' || !CABO.has(a.obj.tipo)) return null; const arg = { obj: a.obj }, l = [{ texto: t(a.obj.ligado ? 'lume.op.desligar_refletor' : 'lume.op.ligar_refletor'), comando: 'LigarRefletor', args: arg, prioridade: 9 }]; if (a.obj.tipo === 'refletor_obra') l.push({ texto: t('lume.op.virar_refletor'), comando: 'VirarRefletor', args: arg, prioridade: 6 }, { texto: t('lume.op.pegar_refletor'), comando: 'PegarRefletor', args: arg, prioridade: 2 }); return l;
    });
  }
  /** O refletor tem de onde puxar: gerador ligado no alcance do cabo, ou casa com energia ali perto. */
  energia(o, agora = false) {
    const seg = this.sim.segundos; let q = this.fio.get(o.id); if (!agora && q && seg - q.t < 1.5 && seg >= q.t) return q.v; const E = this.sim.energia, m = this.sim.mundo; let v = 0, g = null; for (const f of m.objetosPerto(o.x + 0.5, o.z + 0.5, this.b.cabo_m, o.k)) if (f.tipo === 'gerador' && f.ligado && E.litros(f) > 0) { v = 1; g = f; break; }
    if (!v) for (const [dx, dz] of [[0, 0], [4, 0], [-4, 0], [0, 4], [0, -4], [8, 0], [-8, 0], [0, 8], [0, -8]]) if (m.predio(o.x + dx, o.z + dz, o.k) && E.temEnergia(o.x + dx, o.z + dz, o.k)) { v = 1; break; } this.fio.set(o.id, { v, t: seg, g }); return v;
  }
  /** Luz que entra na lista do mundo: { id, tipo, x, y, z, k, cor, alcance, forca, ang?, abertura?, pisca? }. */
  luzes() {
    const { sim } = this, seg = sim.segundos; if (seg - this.t < 0.2 && seg >= this.t) return this.saida; this.t = seg; const l = this.saida; l.length = 0; const j = sim.jogador, M = this.l.mao, m = sim.mundo; const longe = (x, z) => Math.abs(x - j.x) > 70 || Math.abs(z - j.z) > 70, noite = sim.energia.luz.ceu(j.x, j.z) < 0.4;
    for (const o of this.postas) { if (o.quebrada || longe(o.x, o.z)) continue; const y = m.altura(o.x, o.z, o.k) || 0; if (o.tipo === 'luz_jardim') { const c = o.deItem?.carga ?? 0.7; if (noite && c > 0.01) l.push({ id: `chao_${o.id}`, tipo: 'lampada', x: o.x + 0.5, y: y + 0.42, z: o.z + 0.5, k: o.k, cor: '#dfeaff', alcance: 4, forca: 0.55 * Math.min(1, 0.4 + c * 2), pisca: false, halo: true }); } else if (o.ligado && this.energia(o)) l.push({ id: `chao_${o.id}`, tipo: 'farol', x: o.x + 0.5, y: y + (o.tipo === 'holofote' ? 2.8 : 1.35), z: o.z + 0.5, k: o.k, cor: '#eaf0ff', alcance: 24, forca: 1.05, ang: (o.r || 0) * LADO, abertura: 0.85, pisca: false, halo: true, deChao: true }); }
    for (const o of this.#noChao()) { const i = o.item, q = M.jeito(i), d = M.def(i), x = o.x + 0.5 + (o.dx || 0), z = o.z + 0.5 + (o.dz || 0), feixe = q.modo === 'feixe', f = q.forca * M.rende(i); if (longe(x, z) || f < 0.02) continue; l.push({ id: `caida_${i.id}`, tipo: feixe ? 'farol' : q.modo === 'fogo' || q.modo === 'vela' ? q.modo : 'lampada', x, y: (m.altura(o.x, o.z, o.k) || 0) + (feixe ? 0.16 : 0.3), z, k: o.k, cor: q.cor, alcance: (d.luz_m || 4) * (feixe ? 0.75 : 0.9), forca: f * (feixe ? 0.6 : 0.85), ang: o.giro || 0, abertura: feixe ? q.abertura : 0, pisca: false, halo: q.modo !== 'fogo', deChao: feixe }); }
    return l;
  }
  /** Itens acesos caídos perto da pessoa. */
  #noChao() { const { sim } = this, l = this.acesos; l.length = 0; for (const id of sim.itens.chao) { const o = sim.mundo.objetos.get(id), i = o?.item; if (i && (i.ligado || i.aceso) && this.l.mao.ehLuz(i)) l.push(o); } return l; }
  minuto() {
    const { sim } = this, S = this.l.b.mao.solar, M = this.l.mao, L = sim.dados['balance/itens'].luz; for (const o of this.postas) { if (o.tipo !== 'luz_jardim' || !o.deItem) continue; const c = sim.clima.agora(o.x, o.z), sol = sim.mundo.coberto(o.x, o.z, o.k) ? 0 : c.sol || 0, i = o.deItem; if (sol > S.sol_de) i.carga = Math.min(1, (i.carga ?? 0) + sol / S.enche_min); else if (sim.energia.luz.ceu(o.x, o.z) < 0.4) i.carga = Math.max(0, (i.carga ?? 0) - 1 / M.dura(i)); }
    for (const o of [...this.#noChao()]) { const i = o.item, d = M.def(i), ch = sim.mundo.coberto(o.x, o.z, o.k) ? 0 : sim.clima.agora(o.x, o.z).chuva || 0; if (d.pilhas) { i.carga = Math.max(0, (i.carga ?? 1) - 1 / M.dura(i)); if (i.carga <= 0) delete i.ligado; } else { if (!d.quimica && ch > L.chuva_apaga && !this.l.b.mao.abriga_chuva.includes(i.tipo)) { delete i.aceso; sim.mundo.mudar(o, { item: i }); continue; } i.usos = (i.usos ?? d.usos ?? 60) - 1; if (i.usos <= 0) { sim.mundo.tirar(o); continue; } if (i.tipo === 'tocha' && this.l.sorte.chance(0.12) && sim.fogo.combustivel(o.x, o.z, o.k).pega > 0.3) sim.fogo.acender(o.x, o.z, o.k, 0.25, 'brasa'); } sim.mundo.mudar(o, { item: i }); }
    for (const [id, q] of this.fio) if (q.g && q.v) { const o = sim.mundo.objetos.get(id); if (o?.ligado && existe(sim, q.g)) sim.mundo.mudar(q.g, { litros: Math.max(0, sim.energia.litros(q.g) - (sim.dados['balance/infra'].energia.gerador.litros_h_por_kw * this.b.refletor_w) / 60000) }); }
  }
  carregar() { this.postas.clear(); this.fio.clear(); for (const o of this.sim.mundo.objetos.values()) if (this.meu(o)) this.postas.add(o); }
}
