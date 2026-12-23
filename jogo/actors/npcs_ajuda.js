// Ajuda de quem está do lado: "me cobre" (guarda as costas) e "segura a porta" (o corpo contra a folha). Entram em npcs_tarefas.js como tarefas comuns.
import { anguloPara, giro } from '../core/contas.js';
import { t } from '../core/texto.js';

const conta = (n) => n.sim.dados['balance/aliados'].tarefas;
/** Porta inteira mais perto do jogador, ou null. */
export function portaPerto(n) { const { sim } = n, j = sim.jogador; let m = null, d0 = conta(n).porta_m; for (const o of sim.mundo.objetosPerto(j.x, j.z, d0, j.k)) { const M = sim.dados.moveis[o.tipo].marcas; if (o.lado === undefined || o.quebrada || !M?.includes('porta') || M.includes('portao')) continue; const c = sim.mundo.centro(o), d = Math.hypot(c.x - j.x, c.z - j.z); if (d < d0) { d0 = d; m = o; } } return m; }
export const AJUDAS = {
  /** Um passo e meio atrás, virado para onde o jogador não olha. Vê primeiro, avisa, e vai em cima do que chegar pelas costas. */
  _cobrir(s, dt, a, ia) {
    const n = this.n, { sim } = this, j = sim.jogador, C = conta(n); const x = j.x - Math.sin(j.ang) * C.cobre_m, z = j.z - Math.cos(j.ang) * C.cobre_m, d = Math.hypot(j.x - s.x, j.z - s.z); if (d > 24 && !n.lista.includes(s)) return;
    const la = n.lugares.pisavel(x, z, j.k) && n.andar.reta(j.x, j.z, j.k, x, z) ? { x, z } : j; if (Math.hypot(la.x - s.x, la.z - s.z) > 1.1 || s.k !== j.k) n.andar.ir(s, la.x, la.z, j.k, { perto: la === j ? 1.4 : 0.6, ritmo: d > 6 || j.vel > 2.6 ? 'correr' : j.agachado ? 'agachar' : 'andar', refaz: 1.2 }); else { n.andar.parar(s); if ((ia.olhaEm ?? 0) < sim.segundos) { ia.olhaEm = sim.segundos + n.sorteio.entre(1.5, 4); ia.olha = j.ang + Math.PI + n.sorteio.entre(-0.9, 0.9); } }
    if ((ia.cobreEm ?? 0) > sim.segundos) return; ia.cobreEm = sim.segundos + 0.5; const am = n.ameacas(j, C.cobre_ve_m); if (!am.n || !am.quem || Math.abs(giro(j.ang, anguloPara(am.quem.x - j.x, am.quem.z - j.z))) < 1.2) return; ia.olha = anguloPara(am.quem.x - s.x, am.quem.z - s.z); if ((ia.gritouEm ?? -99) + C.cobre_avisa_s < sim.segundos) { ia.gritouEm = sim.segundos; n.fala.dizer(s, t(`aliados.cobre.${n.sorteio.inteiro(0, 2)}`), { alto: am.dist < 4 }); } if (am.dist < 4.5) ia.ataque = { quem: am.quem, ate: sim.segundos + C.cobre_ataque_s };
  },
  /** Fecha a folha e encosta o ombro. Enquanto aguenta, a pancada de fora rende pouco. */
  _porta(s, dt, a, ia) {
    const n = this.n, { sim } = this, m = sim.mundo, C = conta(n); let o = a.porta && m.objetos.get(a.porta); if (!o) { o = portaPerto(n); if (!o) return this.acabar(s, false); a.porta = o.id; const c = m.centro(o), sala = m.comodo(sim.jogador.x, sim.jogador.z, sim.jogador.k); const p = n.lugares.livrePerto(sim.jogador.x, sim.jogador.z, o.k, 60, (x, z, k) => Math.hypot(x + 0.5 - c.x, z + 0.5 - c.z) < 1.35 && m.comodo(x, z, k) === sala, s); if (!p) return this.acabar(s, false); a.x = p.x; a.z = p.z; a.k = p.k; }
    ia.segura = null; if (o.quebrada) { n.fala.dizer(s, t('aliados.porta.cedeu'), { alto: true }); return this.acabar(s, false); } if (n.andar.ir(s, a.x, a.z, a.k, { perto: 0.4, ritmo: 'correr' }) !== 'chegou') return; const c = m.centro(o); ia.olha = anguloPara(c.x - s.x, c.z - s.z); if (o.aberta) { if (sim.portas.alguemNoVao(o)) return; m.mudar(o, { aberta: false }); sim.som.emitir({ tipo: 'porta', x: c.x, z: c.z, k: o.k, fonte: s }); } ia.segura = o.id; ia.fecha = null; if (s.pose.acao !== 'empurrar') s.pose = { acao: 'empurrar', t: 0, dur: 9999 }; if (s.vigor < 0.12) { n.fala.dizer(s, t('aliados.porta.cansou'), { alto: true }); s.pose = { acao: 'parado', t: 0, dur: 0 }; return this.acabar(s, false); }
  },
  /** Quanto da pancada passa nesta porta: 1 = tudo. Quem segura cansa. */
  segura(o) { for (const s of this.n.lista) if (s.ia?.segura === o.id && s.vivo && s.tarefa?.id === 'porta') { const C = conta(this.n); s.vigor = Math.max(0, s.vigor - C.porta_cansa); return C.porta_dano; } return 1; },
};
