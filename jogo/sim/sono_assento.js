// Sentar, levantar e descansar. jogador.sentado = { obj (id ou null, no chão), x0, z0, k0 (de onde veio), alt, desde, descansa (minuto em que o descanso acaba) }.
import { limitar } from '../core/contas.js';
import { t } from '../core/texto.js';

const perto = (sim, obj, m) => { const j = sim.jogador, [w, d] = sim.mundo.tamanho(obj), dx = Math.max(obj.x - j.x, 0, j.x - obj.x - w), dz = Math.max(obj.z - j.z, 0, j.z - obj.z - d); return obj.k === j.k && Math.hypot(dx, dz) <= m; };
const assento = (sim, o) => !!o && sim.mundo.objetos.has(o.id) && !!sim.dados.moveis[o.tipo].marcas?.includes('sentar');
function motivo(sono, { obj } = {}) {
  const { sim, b } = sono, j = sim.jogador, o = typeof obj === 'string' ? sim.mundo.objetos.get(obj) : obj; if (!j.vivo) return t('corpo.motivo.morto'); if (j.agarrado) return t('corpo.motivo.agarrado'); if (j.veiculo) return t('corpo.motivo.desca'); if (j.sentado) return j.sentado.obj === (o?.id ?? null) ? t('corpo.motivo.ja_sentado') : null;
  if (obj && !assento(sim, o)) return t('corpo.motivo.nao_senta'); if (o && !perto(sim, o, b.sono.longe_m)) return t('motivo.longe'); if (o && lugarNo(sono, o) === null) return t('corpo.motivo.ocupado'); return null;
}
/** Vaga do móvel mais perto da pessoa: { x, z } ou null com tudo ocupado. */
function lugarNo(sono, o) {
  const { sim } = sono, j = sim.jogador, [w, d] = sim.mundo.tamanho(o), cama = sim.dados.moveis[o.tipo].marcas.includes('dormir') && !['sofa', 'poltrona', 'banco_praca'].includes(o.tipo); let melhor = null, dist = Infinity;
  for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) { const x = o.x + a + 0.5, z = o.z + b + 0.5; let livre = true; for (const s of sim.npcs.lista) if (s.vivo !== false && s.k === o.k && Math.hypot(s.x - x, s.z - z) < 0.5) livre = false; const q = Math.hypot(x - j.x, z - j.z); if (livre && q < dist) { dist = q; melhor = { x, z }; } }
  if (melhor && cama && w * d <= 2) { const c = sim.mundo.centro(o); melhor.x = (melhor.x + c.x) / 2; melhor.z = (melhor.z + c.z) / 2; } return melhor;
}
/** Virado para onde a cadeira aponta; na beira da cama, para o lado de onde veio. */
function angulo(sim, o, p) { const m = sim.dados.moveis[o.tipo], j = sim.jogador; if (m.marcas.includes('dormir') && !['sofa', 'poltrona', 'banco_praca'].includes(o.tipo)) { const [w, d] = sim.mundo.tamanho(o); return w > d ? (j.z > p.z ? 0 : Math.PI) : j.x > p.x ? Math.PI / 2 : -Math.PI / 2; } return (o.r || 0) * (Math.PI / 2); }

export function sentar(sono, { obj } = {}, descansa = null) {
  const { sim, b } = sono, j = sim.jogador, o = (typeof obj === 'string' ? sim.mundo.objetos.get(obj) : obj) || null; sim.acoes.cancelar('sentou'); if (j.sentado) levantar(sono); const s = { obj: o?.id || null, x0: j.x, z0: j.z, k0: j.k, alt: o ? b.sono.assento[o.tipo] ?? 0.44 : 0, desde: sim.tempo.minutos, descansa };
  if (o) { const p = lugarNo(sono, o) || sim.mundo.centro(o); j.ang = j.anga = angulo(sim, o, p); j.x = j.xa = p.x; j.z = j.za = p.z; } j.vel = 0; Object.assign(j.querer, { x: 0, z: 0, correr: false, agachar: false }); j.sentado = s; j.pose = { acao: 'sentado', t: 0, dur: 0, alt: s.alt }; sono.corpo.mudou(); sim.eventos.emitir('sentou', { obj: o });
}
export function levantar(sono) { const { sim } = sono, j = sim.jogador, s = j.sentado; if (!s) return; j.sentado = null; if (s.obj && !j.veiculo) j.por(s.x0, s.z0, s.k0); if (j.pose.acao === 'sentado') j.pose = { acao: 'parado', t: 0, dur: 0 }; sono.corpo.mudou(); sim.eventos.emitir('levantou', { ser: j }); }
/** Quer andar, foi agarrado ou o móvel sumiu: levanta. */
export function passoSentado(sono, dt) {
  const { sim, b } = sono, j = sim.jogador, s = j.sentado, q = j.querer; if (j.dormindo) return; if (!j.vivo || j.veiculo || j.agarrado || j.desmaiado || j.noChao > 0 || Math.hypot(q.x, q.z) > 0.05 || (s.obj && !sim.mundo.objetos.has(s.obj))) { const qx = q.x, qz = q.z; levantar(sono); q.x = qx; q.z = qz; return; }
  if (j.pose.acao === 'parado') j.pose = { acao: 'sentado', t: 0, dur: 0, alt: s.alt }; const min = dt / sim.tempo.segundosPorMinuto, D = b.descanso; if (sim.tempo.minutos - s.desde >= D.alivio_apos_min && sim.mente.valor?.('panico') < 0.2) { const m = sim.corpo.meio; sim.mente.aliviar({ estresse: D.estresse_min * min * (s.descansa ? 1.6 : 1), tristeza: m.pertoDoFogo ? D.fogo_tristeza_min * min : 0 }); }
  if (s.descansa && sim.tempo.minutos >= s.descansa) { s.descansa = null; sono.corpo.falar('corpo.descansei', 'descanso', 2); sim.eventos.emitir('descansou', { minutos: sim.tempo.minutos - s.desde }); }
}

export function ligarAssento(sono) {
  const { sim } = sono, { comandos, interacoes } = sim, j = () => sim.jogador; comandos.registrar('Sentar', { validar: (s, a) => motivo(sono, a), executar: (s, a) => { sentar(sono, a); } }); comandos.registrar('Levantar', { validar: () => (j().sentado ? null : t('corpo.motivo.ja_de_pe')), executar: () => { levantar(sono); } });
  comandos.registrar('Descansar', { validar: (s, a = {}) => { if (j().sentado) return j().sentado.descansa ? t('corpo.motivo.ja_descansando') : null; return motivo(sono, a); }, executar: (s, a = {}) => { const ate = sim.tempo.minutos + limitar(Number(a.minutos) || sono.b.descanso.minutos, 5, 240); if (j().sentado) j().sentado.descansa = ate; else sentar(sono, a, ate); } });
  interacoes.registrar((s, alvo) => {
    const eu = j(); if (eu.sentado && ((alvo.tipo === 'objeto' && alvo.obj.id === eu.sentado.obj) || alvo.tipo === 'celula')) { const l = [{ texto: t('corpo.acao.levantar'), comando: 'Levantar', args: {}, prioridade: 3 }]; if (!eu.sentado.descansa) l.push({ texto: t('corpo.acao.descansar'), comando: 'Descansar', args: {}, prioridade: 2 }); return l; }
    if (alvo.tipo === 'objeto') return assento(s, alvo.obj) && !eu.sentado ? [{ texto: t(s.dados.moveis[alvo.obj.tipo].marcas.includes('dormir') ? 'corpo.acao.sentar_beira' : 'corpo.acao.sentar'), comando: 'Sentar', args: { obj: alvo.obj }, prioridade: s.dados.moveis[alvo.obj.tipo].marcas.includes('dormir') ? 1 : 4 }] : null;
    if (alvo.tipo === 'celula' && Math.floor(alvo.x) === Math.floor(eu.x) && Math.floor(alvo.z) === Math.floor(eu.z) && !eu.sentado) return [{ texto: t('corpo.acao.sentar_chao'), comando: 'Sentar', args: {}, prioridade: -2 }, { texto: t('corpo.acao.descansar'), comando: 'Descansar', args: {}, prioridade: -2 }]; return null;
  });
}
