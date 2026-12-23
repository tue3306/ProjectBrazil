// Combate: as outras saídas com gente viva. Mandar largar a arma, revistar, amarrar, desacordar. E o jogador amarrado, que se solta aos poucos, no braço dele.
import { limitar } from '../core/contas.js';
import { t } from '../core/texto.js';
import { caiu, especie, noChao, fichaDaArma, itemDeBater, itemDeTiro, nivel, gastarFolego, folego, cansar, fatores, panico, dor, pelasCostas, angDe, semBraco } from './combate_base.js';
import { ferir, pose } from './combate_corpo.js';
import { impedido, mover } from './combate_golpe.js';

const PRENDE = ['corda', 'fita', 'barbante'];
const longe = (a, b, m) => Math.hypot(a.x - b.x, a.z - b.z) > m || Math.abs((a.y || 0) - (b.y || 0)) > 1.2;
const pessoaViva = (c, s) => (!s || especie(c.sim, s) !== 'npc' ? t('combate.motivo.nada') : !s.vivo ? t('combate.motivo.ja_morto') : null);
/** Não oferece mais perigo agora: rendida, desmaiada ou amarrada. */
export const entregue = (s) => !!(s.rendido || s.desmaiado || s.atado);
const minutos = (c) => Math.floor(c.sim.tempo.minutos);
/** O que tenho que serve para amarrar, do mais firme ao mais fraco: { item, com } | null */
export function oQuePrende(c) { const { itens, jogador } = c.sim, veste = Object.values(jogador.vestindo || {}), l = itens.todosDoJogador().filter((i) => !veste.includes(i)); for (const com of PRENDE) { const item = l.find((i) => itens.tem(i, com)); if (item) return { item, com }; } return null; }

// ---- mandar se render -------------------------------------------------------------------------------------------
/** De 0 para cima: quanto esta pessoa quer largar a arma e viver. Conta arma, ferida, quantos somos e quem ela é. */
export function vontadeDeSeRender(c, s) {
  const { sim, B } = c, R = B.vivos.render, j = sim.jogador, fogo = itemDeTiro(c, j), arma = fogo ? null : itemDeBater(c, j); const meus = sim.npcs.lista.filter((o) => o !== s && o.vivo && o.segue && !longe(o, j, R.aliado_m)).length, dela = sim.npcs.aliadosPerto?.(s, R.aliado_m) ?? 0;
  const ferida = limitar(Math.max(dor(c, s), 1 - (s.saude?.sangue ?? 1)) * 1.4, 0, 1); return R.base + (fogo ? (B.fogo[fogo.tipo].tipo === 'fogo' ? R.fogo : R.arma) : arma ? R.arma : 0) + ferida * R.ferida + (caiu(c, s) ? R.caida : 0) + limitar(meus - dela, -3, 3) * R.aliados - ((s.tracos?.coragem ?? 0.5) - 0.5) * R.coragem - (s.maos?.dir ? R.arma_dela : 0) + nivel(c, j, fogo ? 'tiro' : 'maos') * R.nivel;
}
export function motivoRender(c, s) {
  const p = pessoaViva(c, s); if (p) return p; const { sim, B } = c, j = sim.jogador, R = B.vivos.render, ruim = impedido(c, j); if (ruim) return ruim; if (caiu(c, j)) return t('combate.motivo.caido'); if (j.agarrado) return t('combate.motivo.agarrado'); if (s.segue) return t('combate.motivo.e_dos_meus'); if (entregue(s)) return t('combate.motivo.ja_entregue');
  const fogo = itemDeTiro(c, j), arma = itemDeBater(c, j); if (!fogo && !arma) return t('combate.motivo.sem_ameaca'); if (longe(s, j, fogo ? R.longe_fogo : R.longe)) return t('motivo.longe'); if (!sim.mundo.ve(j.x, j.z, j.y + 1.5, s.x, s.z, (s.y || 0) + 1.2)) return t('combate.motivo.nao_vejo'); return (c.ordens.get(s.id) ?? -99) + R.espera > sim.segundos ? t('combate.motivo.ja_mandei') : null;
}
export function mandarRender(c, s) {
  const m = motivoRender(c, s); if (m) return m; const { sim, B, sorteio: S } = c, R = B.vivos.render, j = sim.jogador, hostil = c.hostil(s); c.ordens.set(s.id, sim.segundos); j.olharPara?.(s.x, s.z); sim.som.emitir({ tipo: 'grito', x: j.x, z: j.z, k: j.k, fonte: j, alcance: R.voz }); c.pensar('mandei_largar', 'medo', 0);
  if (!hostil) { sim.npcs.lembrar?.(s, 'ameacou'); sim.mente.abalar({ culpa: R.culpa, motivo: t('combate.motivo_mental.ameacei') }); } const v = vontadeDeSeRender(c, s) + S.entre(-R.acaso, R.acaso);
  if (v >= R.cede) { if (sim.npcs.assalto?.render) sim.npcs.assalto.render(s); else { s.rendido = minutos(c); s.pose = { acao: 'rezar', t: 0, dur: 9999 }; if (s.maos?.dir) { c.soltarNoChao(s.maos.dir, s); s.maos.dir = null; } } sim.eventos.emitir('rendeu', { ser: s, de: j }); c.pensar('rendeu', 'medo', 0, { nome: c.nomeDaGente(s) }); return null; }
  c.pensar('nao_rendeu', 'medo', 0, { nome: c.nomeDaGente(s) }); if (!hostil && v < R.reage) s.inimigo = minutos(c) + R.briga_min; else if (!hostil && s.ia) { s.ia.susto = sim.segundos + 6; s.evita = minutos(c) + R.evita_min; } return null;
}

// ---- revistar, amarrar, soltar ----------------------------------------------------------------------------------
const aoAlcance = (c, s) => pessoaViva(c, s) || impedido(c, c.sim.jogador) || (caiu(c, c.sim.jogador) ? t('combate.motivo.caido') : c.sim.jogador.agarrado ? t('combate.motivo.agarrado') : longe(s, c.sim.jogador, c.B.vivos.alcance) ? t('motivo.longe') : null);
const parada = (c, s) => (entregue(s) || (noChao(c, s) && c.hostil(s)) ? null : t('combate.motivo.nao_deixa'));
export const motivoRevistar = (c, s) => aoAlcance(c, s) || parada(c, s);
export function revistar(c, s) {
  const V = c.B.vivos, { sim } = c; sim.acoes.comecar({ nome: t('combate.acao.revistando'), segundos: V.revistar.tempo, pose: 'agachar_mexer', alvo: s, som: { tipo: 'agachado', cada: 1.2 }, aoFim: () => {
    if (motivoRevistar(c, s)) return; const l = []; for (const m of ['dir', 'esq']) if (s.maos?.[m]) { if (!l.includes(s.maos[m])) l.push(s.maos[m]); s.maos[m] = null; } if (s.bolsos?.itens?.length) { l.push(...s.bolsos.itens); s.bolsos.itens = []; }
    s.despido = true; if (!l.length) { c.pensar('bolso_vazio', 'corpo', 0); return; } for (const i of l) sim.itens.dar(i); sim.npcs.registrar?.('tomou', { quem: s.id }, 0.1); if (!c.hostil(s) && !s.inimigo) sim.mente.abalar({ culpa: V.revistar.culpa, motivo: t('combate.motivo_mental.revistei') }); if (!s.desmaiado) sim.npcs.lembrar?.(s, 'roubou'); c.pensar('revistei', 'corpo', 0, { itens: l.slice(0, 3).map((i) => c.nomeDe(i).toLowerCase()).join(', ') });
  } }); return null;
}
export const motivoAmarrar = (c, s) => aoAlcance(c, s) || (s.atado ? t('combate.motivo.ja_atado') : parada(c, s)) || (oQuePrende(c) ? null : t('combate.motivo.sem_corda'));
export function amarrar(c, s) {
  const V = c.B.vivos.amarrar, { sim } = c; sim.acoes.comecar({ nome: t('combate.acao.amarrando'), segundos: V.tempo * (s.desmaiado ? V.desmaiado : 1), pose: 'agachar_mexer', alvo: s, som: { tipo: 'agachado', cada: 1.5 }, aoFim: () => {
    if (motivoAmarrar(c, s)) return; const { item, com } = oQuePrende(c), guarda = com === 'corda' ? { tipo: item.tipo, cond: item.cond ?? 1 } : null; sim.itens.gastar(item, 1); prender(c, s, com, guarda); sim.eventos.emitir('amarrou', { de: sim.jogador, ser: s, com }); if (!c.hostil(s) && !s.inimigo) sim.mente.abalar({ culpa: V.culpa, motivo: t('combate.motivo_mental.amarrei') }); c.pensar('amarrei', 'corpo', 0, { nome: c.nomeDaGente(s) });
  } }); return null;
}
function prender(c, s, com, item) { s.atado = com; s.rendido ||= minutos(c); c.presos.set(s.id, { com, item, em: minutos(c) }); if (s.maos?.dir) { c.soltarNoChao(s.maos.dir, s); s.maos.dir = null; } if (!s.desmaiado) s.pose = { acao: 'rezar', t: 0, dur: 9999 }; }
export const motivoDesamarrar = (c, s) => aoAlcance(c, s) || (s.atado ? null : t('combate.motivo.nao_atado'));
export function desamarrar(c, s) {
  const { sim } = c; sim.acoes.comecar({ nome: t('combate.acao.desamarrando'), segundos: c.B.vivos.amarrar.soltar, pose: 'agachar_mexer', alvo: s, aoFim: () => { if (motivoDesamarrar(c, s)) return; const p = largarPreso(c, s); if (p?.item) sim.itens.dar(sim.itens.criar(p.item.tipo, { cond: p.item.cond })); sim.npcs.lembrar?.(s, 'poupou'); sim.mente.aliviar({ culpa: c.B.vivos.amarrar.culpa }); c.pensar('desamarrei', 'corpo', 0, { nome: c.nomeDaGente(s) }); irEmbora(c, s); } }); return null;
}
function largarPreso(c, s) { const p = c.presos.get(s.id); c.presos.delete(s.id); s.atado = null; return p; }
function irEmbora(c, s) { if (s.segue) { s.rendido = null; s.pose = { acao: 'levantar', t: 0, dur: 1.2 }; } else if (c.sim.npcs.assalto?.libertar && s.ia) c.sim.npcs.assalto.libertar(s); else { s.rendido = null; s.pose = { acao: 'levantar', t: 0, dur: 1.2 }; } }
/** Quem está amarrado trabalha o nó o tempo todo. */
export function minutoPresos(c) {
  const V = c.B.vivos.amarrar, { sim } = c; for (const [id, p] of c.presos) {
    const s = sim.npcs.lista.find((n) => n.id === id); if (!s) { if (minutos(c) - p.em > V.esquece_min) c.presos.delete(id); continue; } if (!s.vivo) { largarPreso(c, s); if (p.item) sim.itens.largar(sim.itens.criar(p.item.tipo, { cond: p.item.cond }), s.x, s.z, s.k); continue; }
    s.atado = p.com; s.rendido = minutos(c); if (!s.desmaiado && s.pose.acao !== 'rezar') s.pose = { acao: 'rezar', t: 0, dur: 9999 }; const vigia = !longe(s, sim.jogador, V.vigia_m) && !sim.jogador.dormindo; if (!s.desmaiado && !vigia && c.sorteio.chance(V.escapa[p.com] * (0.6 + (s.forca ?? 1) * 0.4))) { largarPreso(c, s); if (p.item) sim.itens.largar(sim.itens.criar(p.item.tipo, { cond: p.item.cond }), s.x, s.z, s.k); sim.npcs.lembrar?.(s, 'ameacou'); irEmbora(c, s); sim.eventos.emitir('escapou_da_corda', { ser: s }); if (!longe(s, sim.jogador, V.ouve_m)) c.pensar('fugiu_da_corda', 'medo', 0, { nome: c.nomeDaGente(s) }); }
  }
}

// ---- desacordar --------------------------------------------------------------------------------------------------
/** Arma que dá para usar com medida: contusão, cabo de lâmina curta ou a mão. Machado, não. */
const comMedida = (c, item) => { if (!item) return true; const d = fichaDaArma(c, item.tipo); return d.tipo === 'contusao' || !!d.curta; };
export function motivoDesacordar(c, s) { const m = aoAlcance(c, s); if (m) return m; const j = c.sim.jogador; if (s.desmaiado) return t('combate.motivo.ja_apagado'); if (semBraco(j, 'd')) return t('combate.motivo.sem_bracos'); if (c.golpes.has(j.id)) return t('combate.motivo.no_meio'); if (!comMedida(c, itemDeBater(c, j))) return t('combate.motivo.sem_medida'); return entregue(s) || noChao(c, s) || s.dormindo || pelasCostas(s, angDe(j, s)) ? null : t('combate.motivo.em_guarda'); }
export function desacordar(c, s) {
  const m = motivoDesacordar(c, s); if (m) return m; const { sim, B, sorteio: S } = c, D = B.vivos.desacordar, j = sim.jogador, item = itemDeBater(c, j), d = fichaDaArma(c, item?.tipo ?? 'maos_vazias'), n = nivel(c, j, item ? 'contusao' : 'maos'), hostil = c.hostil(s), quieta = entregue(s) || s.dormindo; gastarFolego(c, j, D.folego); cansar(c, j, B.empurrar.cansa);
  mover(c, j, { acao: 'golpe_cima', preparo: D.preparo, recuo: D.recuo, ang: angDe(j, s), extra: { arma: item?.tipo ?? null }, impacto: () => {
    if (!s.vivo || longe(s, j, B.vivos.alcance + 0.3)) { sim.eventos.emitir('erro_golpe', { de: j, arma: d.id, motivo: 'vazio' }); return; } const p = limitar(D.base + n * D.nivel - panico(c, j) * D.panico + (item ? 0 : -D.mao) + (quieta ? D.quieta : 0), 0.05, 0.97), certo = S.chance(p), demais = S.chance(D.demais * (item ? limitar(d.dano / D.dano_medido, 0.5, 2) : 0.4) / (1 + n * D.nivel_medida)); const faixa = demais ? D.gravidade_ruim : D.gravidade;
    sim.som.emitir({ tipo: 'golpe', x: j.x, z: j.z, k: j.k, alcance: D.ruido, fonte: j }); ferir(c, s, { parte: 'cabeca', tipo: 'contusao', dano: B.vida.cabeca * S.entre(faixa[0], faixa[1]), dx: 0, dz: 0, de: j, arma: d.id }); if (!s.vivo) return;
    if (certo || demais || s.desmaiado) { const quanto = S.entre(D.minutos[0], D.minutos[1]) * (demais ? 2 : 1); if (!s.desmaiado) sim.saude.desmaiar(s, quanto, 'pancada'); else if (sim.saude.de) sim.saude.de(s).desmaio = Math.max(sim.saude.de(s).desmaio || 0, quanto); if (s.maos?.dir) { c.soltarNoChao(s.maos.dir, s); s.maos.dir = null; } c.pensar(demais ? 'bati_demais' : 'apagou', demais ? 'medo' : 'corpo', 0, { nome: c.nomeDaGente(s) }); return; }
    if (s.dormindo) s.dormindo = false; if (!s.atado) { s.rendido = null; pose(s, 'atingido', 0.5); if (!hostil && !s.segue) s.inimigo = minutos(c) + D.briga_min; } c.pensar('nao_apagou', 'medo', 0, { nome: c.nomeDaGente(s) });
  } }); return null;
}

// ---- o jogador amarrado ------------------------------------------------------------------------------------------
export function prenderJogador(c, com = 'corda') { const j = c.sim.jogador; if (!j.vivo || c.atado) return; c.atado = { com, parte: 0, espera: 0, puxoes: 0, em: minutos(c) }; c.largarGolpe(j); c.sim.acoes.cancelar('amarrado'); c.sim.mente.abalar({ panico: c.B.vivos.preso.panico, motivo: t('combate.motivo_mental.amarrado') }); c.pensar('me_amarraram', 'medo', 0); c.sim.cronica.registrar(t('combate.cronica.amarrado'), 0.5, { tipo: 'gente' }); }
export function passoAtado(c, dt) {
  const a = c.atado, { sim, B } = c, j = sim.jogador; if (!j.vivo) { c.atado = null; return; } a.espera = Math.max(0, a.espera - dt); if (!j.desmaiado) j.noChao = Math.max(j.noChao || 0, 0.6); // deitado enquanto a corda segura
  const amigo = sim.npcs.lista.find((n) => n.vivo && n.segue && !n.desmaiado && !longe(n, j, 1.6)); if (amigo) { a.parte += dt / B.vivos.preso.amigo_s; if (a.parte >= 1) { soltarJogador(c); c.pensar('me_soltaram', 'corpo', 0, { nome: c.nomeDaGente(amigo) }); } }
}
const temLamina = (c) => c.sim.itens.todosDoJogador().some((i) => c.sim.itens.tem(i, 'faca') || i.tipo === 'caco_vidro' || i.tipo === 'tesoura' || i.tipo === 'gargalo');
/** Um puxão na corda. Devolve motivo ou null. */
export function puxarCorda(c) {
  const a = c.atado, { sim, B, sorteio: S } = c, P = B.vivos.preso, j = sim.jogador; if (a.espera > 0) return null; if (folego(c, j) < P.folego) return t('combate.motivo.sem_folego'); a.espera = P.espera; a.puxoes++; gastarFolego(c, j, P.folego); const lamina = temLamina(c); a.parte = limitar(a.parte + P.ganho[a.com] * fatores(c, j).forca * (lamina ? P.lamina : 1) * S.entre(B.golpe.variacao[0], B.golpe.variacao[1]) * (1 + nivel(c, j, 'maos') * P.nivel), 0, 1);
  sim.som.emitir({ tipo: 'agachado', x: j.x, z: j.z, k: j.k, alcance: P.ruido, fonte: j }); sim.eventos.emitir('puxao', { ser: j, dentro: true, parte: a.parte, corda: true }); if (!lamina && S.chance(P.fere)) { sim.saude.ferir(j, { parte: 'mao', tipo: 'arranhao', gravidade: S.entre(P.gravidade[0], P.gravidade[1]), sujo: 0.4, origem: t('combate.causa.corda') }); c.pensar('corda_corta', 'corpo', 20); } else c.pensar(lamina ? 'serrando' : 'corda_cede', 'corpo', 9);
  if (a.parte >= 1) { soltarJogador(c); c.pensar('me_soltei', 'corpo', 0); } return null;
}
function soltarJogador(c) { const { sim } = c, j = sim.jogador, com = c.atado.com; c.atado = null; j.noChao = Math.min(j.noChao || 0, 0.6); if (com === 'corda') sim.itens.largar(sim.itens.criar('corda', { cond: 0.6 }), j.x, j.z, j.k); sim.eventos.emitir('soltou', { alvo: j, motivo: 'corda' }); }
/** Bando que leva tudo e larga a pessoa amarrada. */
export function talvezAmarrem(c, d) { const j = c.sim.jogador; if (d.tipo !== 'roubou' || d.alvo !== 'jogador' || !j.vivo || c.atado || !(j.desmaiado || caiu(c, j))) return; if (c.sorteio.chance(c.B.vivos.preso.chance)) prenderJogador(c, 'corda'); }
