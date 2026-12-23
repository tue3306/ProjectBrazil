// Ajuda dos testes de companheiros: casa declarada, gente que já confia e despensa cheia do que o teste pede.
import { assert, patio, gente, rodar, escutar, avisos } from './cena.js';

export const CASA = { x: 14, z: 33, k: 0 };
export async function casaComTurma(semente, pessoas, { opcoes = {}, despensa = [] } = {}) {
  const sim = await patio(semente, { fome: 0, sede: 0, ...opcoes }), j = sim.jogador; j.por(14.5, 33.5, 0); const falas = escutar(sim), lidos = avisos(sim);
  const r = sim.comandos.executar('DeclararBase', CASA); assert.ok(r.ok, r.motivo); const l = pessoas.map((p, i) => amigo(sim, p, 1 + i * 0.4)); if (despensa.length) guardar(sim, despensa); return { sim, j, l, falas, lidos };
}
/** Alguém que o jogador já salvou e que anda com ele. */
export function amigo(sim, extra, dx = 1.4) { const s = gente(sim, { idade: 32, ...extra }, dx); for (const m of ['salvou', 'salvou', 'tratou']) sim.npcs.lembrar(s, m); s.op.conf = 0.8; s.op.afeto = 0.6; sim.npcs.comunidade.recrutar(s, 'convite'); assert.ok(s.segue, 'não entrou no grupo'); return s; }
export function armario(sim) { const o = sim.mundo.objetosPerto(CASA.x, CASA.z, 8).find((q) => q.tipo === 'guarda_roupa'); assert.ok(o, 'a casa do pátio perdeu o guarda-roupa'); return o; }
export function guardar(sim, tipos) { const o = armario(sim); sim.mundo.mudar(o, { itens: [...(o.itens || []), ...tipos.map((q) => (Array.isArray(q) ? sim.itens.criar(q[0], { qtd: q[1] }) : sim.itens.criar(q)))], revistado: true }); return o; }
export const quantos = (l, tipo) => (l || []).reduce((n, i) => n + (i.tipo === tipo ? i.qtd : 0), 0);
export function mandar(sim, s, tarefa, alvo) { const r = sim.comandos.executar('Ordenar', { ser: s, tarefa, alvo }); assert.ok(r.ok, `${tarefa}: ${r.motivo}`); return r; }
/** Roda até a condição valer ou o prazo (em minutos de jogo) estourar. Devolve quantos minutos levou, ou null. */
export function ate(sim, cond, minutos, dt = 0.1) { const ini = sim.tempo.minutos; while (sim.tempo.minutos - ini < minutos) { if (cond()) return sim.tempo.minutos - ini; rodar(sim, 1, dt); } return cond() ? sim.tempo.minutos - ini : null; }
export function hora(sim, h) { sim.tempo.minutos = Math.floor(sim.tempo.minutos / 1440) * 1440 + h * 60; }
