// O que seca: pó químico do extintor e sal grosso na soleira. Serenado vive de umidade, então o que rouba água dele o cala por uns segundos.
// extintor: usos são jatos. linha_cal com sal > 0 é a linha riscada; cada um que pisa gasta uma passada, e o ar molhado come o resto.
import { t } from '../core/texto.js';
import { giro, anguloPara, limitar } from '../core/contas.js';
import { PAREDE, DX, DZ } from '../world/tabelas.js';
import { existe, barulho, marca } from './base_util.js';
const PASSA = new Set([0, PAREDE.vao, PAREDE.porta, PAREDE.portao, PAREDE.quebrada]);
export class Po {
  constructor(dono) { this.d = dono; this.sim = dono.sim; this.e = dono.b.extintor; this.s = dono.b.sal; this.zerar(); }
  zerar() { /** id → linha de sal no chão */ this.linhas = new Map(); this.pisou = new Map(); this.t = 0; }
  extintor() { const { maos } = this.sim.jogador; for (const i of [maos.dir, maos.esq]) if (i?.tipo === 'extintor') return i; return null; }
  ligar() {
    const { sim, d, s: S } = this, C = sim.comandos, e = sim.eventos;
    C.registrar('UsarExtintor', { validar: () => { const i = this.extintor(); return !i ? t('improviso.motivo.sem_extintor') : (i.usos ?? 1) <= 0 ? t('improviso.motivo.extintor_vazio') : sim.jogador.agarrado ? null : d.impede(); }, executar: (_, a) => this.jato(this.extintor(), Number.isFinite(a?.ang) ? a.ang : sim.jogador.ang) });
    C.registrar('RiscarSal', { validar: (_, { x, z }) => d.impede() || this.#motivoSal(x, z), executar: (_, { x, z }) => { sim.acoes.comecar({ nome: t('improviso.fazendo.sal'), segundos: S.risca_s, pose: 'agachar_mexer', alvo: { x: x + 0.5, z: z + 0.5 }, som: { tipo: 'vasculhar', cada: 3 }, aoFim: () => { const i = d.achar(['sal']); if (!i || this.#motivoSal(x, z)) return; sim.itens.gastar(i, S.gasta); this.riscar(x, z, sim.jogador.k); d.diz(sim.clima.umidadeEm(x, z, sim.jogador.k) > S.umido ? 'improviso.sal.umido' : 'improviso.sal.riscou', 'corpo'); } }); } });
    // com o extintor na mão, atacar é soltar o pó
    const golpe = C.lista.get('Atacar'); if (golpe) { const v = golpe.validar, x = golpe.executar, vale = () => (this.extintor()?.usos ?? 0) > 0; golpe.validar = (s, a) => (vale() ? C.lista.get('UsarExtintor').validar(s, a) : v?.(s, a) || null); golpe.executar = (s, a) => (vale() ? C.lista.get('UsarExtintor').executar(s, a) : x(s, a)); }
    sim.interacoes.registrar((_, a) => {
      const l = []; if (this.extintor() && (a.tipo === 'jogador' || (a.tipo === 'ser' && a.ser.serenado && a.ser.vivo))) l.push({ texto: t('improviso.op.extintor', { n: this.extintor().usos }), comando: 'UsarExtintor', args: a.ser ? { ang: anguloPara(a.ser.x - sim.jogador.x, a.ser.z - sim.jogador.z) } : {}, prioridade: 12 });
      if (a.tipo === 'objeto' && marca(sim, a.obj, 'porta') && d.achar(['sal'])) { const j = sim.jogador, x = Math.floor(j.x), z = Math.floor(j.z), dono = (a.obj.x === x && a.obj.z === z) || (a.obj.x + DX[a.obj.lado] === x && a.obj.z + DZ[a.obj.lado] === z); if (dono && !this.#motivoSal(x, z)) l.push({ texto: t('improviso.op.sal'), comando: 'RiscarSal', args: { x, z }, prioridade: 1 }); }
      if (a.tipo === 'celula' && a.k === sim.jogador.k && d.achar(['sal']) && !this.#motivoSal(a.x, a.z) && this.#vao(a.x, a.z, a.k)) l.push({ texto: t('improviso.op.sal'), comando: 'RiscarSal', args: { x: a.x, z: a.z }, prioridade: 0 }); return l;
    });
    const olha = (o) => { if (o?.tipo === 'linha_cal' && o.sal > 0) this.linhas.set(o.id, o); }; e.em('objeto:novo', ({ obj }) => olha(obj)); e.em('setor:entrou', ({ setor }) => { for (const id of setor.ids) olha(sim.mundo.objetos.get(id)); }); e.em('setor:saiu', ({ setor }) => { for (const id of setor.ids) this.linhas.delete(id); }); e.em('objeto:saiu', ({ obj }) => this.linhas.delete(obj.id));
  }

  // ---- extintor ------------------------------------------------------------------------------------------------------
  jato(i, ang) {
    const { sim, e: E, d } = this, j = sim.jogador, sx = Math.sin(ang), cz = Math.cos(ang), arco = ((E.arco / 2) * Math.PI) / 180, m = sim.mundo; j.ang = ang; i.usos = Math.max(0, (i.usos ?? sim.dados.itens.extintor.usos) - 1); sim.itens.mexeu(); j.fazer('apontar', E.fim_s); barulho(sim, 'sibilo', j.x, j.z, j.k, j, { alcance: E.som_m }); sim.eventos.emitir('po:quimico', { x: j.x, z: j.z, y: j.y + 1.1, k: j.k, dx: sx, dz: cz, dist: E.alcance_m, dura: E.nuvem_s });
    let n = 0; for (const s of sim.serenados.perto(j.x + sx * E.alcance_m * 0.5, j.z + cz * E.alcance_m * 0.5, E.alcance_m, j.k)) { const dx = s.x - j.x, dz = s.z - j.z, q = Math.hypot(dx, dz); if (!s.vivo || q > E.alcance_m || (q > 0.8 && Math.abs(giro(ang, anguloPara(dx, dz))) > arco)) continue; const y = (m.altura(s.x, s.z, s.k) || 0) + 1.2; if (q > 0.8 && !m.ve(j.x, j.z, j.y + 1.3, s.x, s.z, y)) continue; this.resseca(s, E.seca, E.tonto_s, E.zonzo_s); if (s.agarra) sim.serenados.soltar(s, 'po'); s.fogo = 0; n++; }
    for (let q = 1; q <= E.alcance_m; q += 1.3) sim.fogo.abafar(j.x + sx * q, j.z + cz * q, j.k, E.fogo_m * (0.5 + (q / E.alcance_m) * 0.5), E.fogo, false); if (j.queimando > 0) j.queimando = 0;
    if (m.comodo(j.x, j.z, j.k) && d.sorte.chance(E.tosse)) { sim.som.emitir({ tipo: 'tosse', x: j.x, z: j.z, k: j.k, fonte: j }); d.diz('improviso.extintor.tosse', 'corpo'); } else if (n) d.diz('improviso.extintor.pegou', 'mundo'); if (i.usos <= 0) d.diz('improviso.extintor.acabou', 'corpo'); return { n };
  }
  /** Tira água do serenado: perde ritmo, para onde está e deixa de enxergar por uns segundos. Encharcado sente menos. */
  resseca(s, seca, tonto, zonzo) { const f = s.tipo === 'encharcado' ? 0.5 : s.tipo === 'ressecado' ? 0.35 : 1; s.umid = Math.max(0.04, s.umid * (1 - seca * f)); s.agito *= 0.6; s.tonto = Math.max(s.tonto || 0, tonto * f); s.zonzo = Math.max(s.zonzo || 0, zonzo * f); if (zonzo) s.nota = 0; s.aparencia.seco = Math.min(1, (s.aparencia.seco || 0) + 0.25 * f); s.aparencia.molhado = Math.max(0, (s.aparencia.molhado || 0) - 0.4); }

  // ---- sal -----------------------------------------------------------------------------------------------------------
  /** Soleira ou corredor de um passo: linha em campo aberto não segura nada. */
  #vao(x, z, k) { const m = this.sim.mundo; let p = 0; for (let l = 0; l < 4; l++) { const q = m.parede(x, z, k, l); if (q === PAREDE.porta || q === PAREDE.portao || q === PAREDE.vao) return true; if (!PASSA.has(q)) p++; } return p >= 2; }
  #motivoSal(x, z) { const { sim } = this, k = sim.jogador.k, m = sim.mundo; if (!Number.isInteger(x) || !Number.isInteger(z) || Math.hypot(x + 0.5 - sim.jogador.x, z + 0.5 - sim.jogador.z) > 2.1) return t('motivo.longe'); if (Number.isNaN(m.altura(x, z, k)) || m.solido(x, z, k)) return t('improviso.motivo.sem_chao'); for (const o of this.linhas.values()) if (o.x === x && o.z === z && o.k === k) return t('improviso.motivo.ja_tem_sal'); return this.d.achar(['sal']) ? null : t('improviso.motivo.sem_sal'); }
  riscar(x, z, k) { const m = this.sim.mundo, parede = (l) => !PASSA.has(m.parede(x, z, k, l)), r = [0, 2].some((l) => [PAREDE.porta, PAREDE.portao, PAREDE.vao].includes(m.parede(x, z, k, l))) || (parede(1) && parede(3)) ? 0 : 1; const o = m.por({ tipo: 'linha_cal', x, z, k, r, sal: this.s.passadas }); this.linhas.set(o.id, o); return o; }
  passo(dt) {
    if (!this.linhas.size || (this.t -= dt) > 0) return; this.t = 0.2; const { sim, s: S, d } = this, seg = sim.segundos; if (this.pisou.size > 200) this.pisou.clear();
    for (const o of this.linhas.values()) { if (!existe(sim, o)) { this.linhas.delete(o.id); continue; } for (const s of sim.serenados.perto(o.x + 0.5, o.z + 0.5, S.raio_m, o.k)) { if (!s.vivo || s.estado === 'dormente' || seg - (this.pisou.get(s.id) ?? -99) < S.folga_s) continue; this.pisou.set(s.id, seg); this.resseca(s, S.seca, S.tonto_s, 0); s.manca = Math.max(s.manca || 0, S.manca_s); barulho(sim, 'sibilo', o.x + 0.5, o.z + 0.5, o.k, s, { alcance: 4 }); sim.eventos.emitir('sal:queimou', { x: s.x, z: s.z, k: s.k }); if (Math.hypot(s.x - sim.jogador.x, s.z - sim.jogador.z) < 9 && !this.dito) { this.dito = true; d.diz('improviso.sal.pisou', 'medo'); } this.#gastar(o, 1); if (!existe(sim, o)) break; } }
  }
  #gastar(o, q) { const { sim } = this, resta = Math.round((o.sal - q) * 1e4) / 1e4; if (resta > 0) { sim.mundo.mudar(o, { sal: resta }); return; } this.linhas.delete(o.id); sim.mundo.tirar(o); if (Math.hypot(o.x - sim.jogador.x, o.z - sim.jogador.z) < 10) this.d.diz('improviso.sal.acabou', 'corpo'); }
  minuto() { if (!this.linhas.size) return; const { sim, s: S } = this; for (const o of [...this.linhas.values()]) { const chuva = sim.mundo.coberto(o.x, o.z, o.k) ? 0 : sim.clima.agora(o.x, o.z).chuva || 0, u = sim.clima.umidadeEm(o.x, o.z, o.k), q = chuva * S.chuva_min + (u > S.umido ? (S.derrete_h / 60) * limitar((u - S.umido) / (1 - S.umido) + 0.3, 0, 1) : 0); if (q > 0.001) this.#gastar(o, q); } }
  carregar() { this.zerar(); for (const o of this.sim.mundo.objetos.values()) if (o.tipo === 'linha_cal' && o.sal > 0) this.linhas.set(o.id, o); }
}
