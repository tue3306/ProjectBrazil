// Combate: o corpo a corpo de verdade. Finalizar caído, luta para se soltar do agarrão, porta na cara e móvel tombado em cima.
import { limitar, giro } from '../core/contas.js';
import { t } from '../core/texto.js';
import { DX, DZ } from '../world/tabelas.js';
import { caiu, especie, ehGente, familia, noChao, fichaDaArma, itemDeBater, nivel, gastarFolego, folego, cansaco, cansar, fatores, panico, semBraco, pelasCostas, angDe, chuvaEm, nomeDoPiso } from './combate_base.js';
import { ferir, respingar, derrubar, impulso, pose, sangrar } from './combate_corpo.js';
import { impedido, gastarArma, empurrao, largarNoCorpo } from './combate_golpe.js';

// ---- finalizar --------------------------------------------------------------------------------------------------
const APOIO = new Set(['calcada', 'degrau_cimento', 'degrau_madeira', 'degrau_pintado', 'pedra', 'trilho']);
/** Está no chão, dormente ou de costas sem saber de nada? Devolve 'caido' | 'dormente' | 'costas' | null. */
export function exposto(c, ser, alvo, d) { if (!alvo?.vivo) return null; if (alvo.estado === 'dormente') return 'dormente'; if (noChao(c, alvo)) return 'caido'; if (d.curta && d.id !== 'maos_vazias' && especie(c.sim, alvo) === 'serenado' && ['vagando', 'procurando', 'despertando'].includes(alvo.estado) && pelasCostas(alvo, angDe(ser, alvo))) return 'costas'; return null; }
/** Jeitos possíveis com a arma da mão neste lugar. */
export function finalizacoes(c, ser, alvo) {
  const item = itemDeBater(c, ser), id = item ? item.tipo : 'maos_vazias', d = fichaDaArma(c, id); const pos = exposto(c, ser, alvo, d); if (!pos) return []; const m = c.sim.mundo, l = [];
  for (const [nome, f] of Object.entries(c.B.finalizacoes)) {
    if (f.armas && !f.armas.includes(id)) continue; if (!f.armas && f.tipo !== d.tipo) continue; if (!f.armas && (d.curta ? f.longa : f.curta)) continue; if (pos === 'costas' && !f.costas) continue; if (f.so_em_pe && pos !== 'costas') continue;
    if (alvo.aparencia?.faltando?.includes('cabeca') && f.parte === 'cabeca') continue;
    if (f.precisa === 'quina') { let ha = false; for (const o of m.objetosPerto(alvo.x, alvo.z, 1.1, alvo.k)) { const x = c.sim.dados.moveis[o.tipo]; if (o.lado === undefined && x.solido && x.alto < 1.3 && x.material !== 'pano') ha = true; } if (!ha) continue; }
    if (f.precisa === 'meio_fio') { let ha = false; for (let n = 0; n < 4 && !ha; n++) ha = APOIO.has(nomeDoPiso(c.sim, alvo.x + DX[n] * 0.8, alvo.z + DZ[n] * 0.8, alvo.k)); if (!ha) continue; }
    l.push([nome, f]);
  }
  return l;
}
export function motivoFinalizar(c, ser, alvo) {
  if (!alvo?.vivo) return t('combate.motivo.ja_morto'); const ruim = impedido(c, ser); if (ruim) return ruim; if (caiu(c, ser)) return t('combate.motivo.caido'); if (ser.agarrado) return t('combate.motivo.agarrado'); if (c.golpes.has(ser.id)) return t('combate.motivo.no_meio'); if (Math.hypot(alvo.x - ser.x, alvo.z - ser.z) > c.B.finalizar.alcance + 0.15 || Math.abs((alvo.y || 0) - (ser.y || 0)) > 1.1) return t('motivo.longe'); const id = itemDeBater(c, ser)?.tipo ?? 'maos_vazias'; if (!exposto(c, ser, alvo, fichaDaArma(c, id))) return t('combate.motivo.em_pe'); return finalizacoes(c, ser, alvo).length ? null : t('combate.motivo.sem_jeito');
}
export function finalizar(c, ser, alvo, qual) {
  const ruim = motivoFinalizar(c, ser, alvo); if (ruim) return ruim; const F = c.B.finalizar, op = finalizacoes(c, ser, alvo), S = c.sorteio; let par = op.find(([n]) => n === qual); if (!par) { const pesos = Object.fromEntries(op.map(([n, f]) => [n, f.peso ?? 1])); const n = S.porPeso(pesos); par = op.find(([x]) => x === n); } const [nome, f] = par;
  const item = itemDeBater(c, ser), d = fichaDaArma(c, item ? item.tipo : 'maos_vazias'), n = nivel(c, ser, d.maos === 0 ? 'maos' : d.tipo), corpo = fatores(c, ser); const tempo = ((1 + cansaco(c, ser) * F.cansaco_tempo) * (folego(c, ser) < c.B.golpe.sem_folego.limite ? F.sem_folego : 1)) / Math.max(0.35, corpo.acao || 1) / (1 + n * F.nivel_tempo); const pos = exposto(c, ser, alvo, d), quieto = pos !== 'caido' && d.curta;
  const batidas = f.golpes.map((x) => x * tempo), g = { ser, item, d, modo: 'finalizar', forte: true, ang: angDe(ser, alvo), t: 0, preparo: batidas[0], dur: batidas.at(-1) + f.fim * tempo, feito: false, forca: corpo.forca, n, lado: 'd', fila: null, freio: 0.05, acao: 'finalizar', alvo, nome, feitas: 0 };
  gastarFolego(c, ser, d.folego * F.folego); cansar(c, ser, c.B.cansaco.base * f.golpes.length);
  segurar(c, alvo, batidas[0]);
  g.passo = () => {
    if (pos === 'caido' && g.feitas < batidas.length && alvo.vivo && !noChao(c, alvo)) { c.largarGolpe(ser); return; } // levantou antes do fim
    if (Math.hypot(alvo.x - ser.x, alvo.z - ser.z) > F.alcance + 0.7) { c.largarGolpe(ser); return; } if (g.feitas < batidas.length && g.t >= batidas[g.feitas]) { g.feitas++; batida(c, g, f, g.feitas === batidas.length, quieto); }
  };
  c.comecarGolpe(ser, g); pose(ser, 'finalizar', g.dur, { arma: item?.tipo ?? null, jeito: nome, batidas: batidas.map((b) => b / g.dur), impacto: batidas[0] / g.dur }); c.sim.eventos.emitir('finalizar', { de: ser, em: alvo, jeito: nome, arma: d.id, dur: g.dur }); return null;
}
/** Joelho em cima e pancada seguida: quem está no chão demora a levantar. Uma preparação longa demais ainda dá tempo a ele. */
function segurar(c, alvo, espera) { const S = c.B.finalizar.segura; if (alvo.vivo && alvo.estado === 'caido') alvo.dur = Math.max(alvo.dur || 0, (alvo.t || 0) + S + Math.min(espera, S)); }
function batida(c, g, f, ultima, quieto) {
  const { sim, sorteio: S } = c, { ser, alvo, item, d } = g, dx = Math.sin(g.ang), dz = Math.cos(g.ang), e = especie(sim, alvo); if (ultima && panico(c, ser) > 0.5 && S.chance(panico(c, ser) * c.B.finalizar.panico_erro)) { g.feitas--; g.t -= 0.35; ser.pose.t -= 0.35; sim.eventos.emitir('erro_golpe', { de: ser, arma: d.id, motivo: 'tremeu' }); return; }
  const parte = f.parte === 'cabeca' && alvo.aparencia?.faltando?.includes('cabeca') ? 'tronco' : f.parte; const tipo = f.como || d.tipo, resta = alvo.partes?.[parte] ?? c.B.vida[familia(parte)]; const dano = ultima ? Math.max(d.dano * f.dano, resta + 2) : Math.min(d.dano * f.dano * c.B.finalizar.abertura, Math.max(1, resta * 0.45)); const vivo = alvo.vivo;
  const r = ferir(c, alvo, { parte, dano, tipo, dx: dx * 0.4, dz: dz * 0.4, de: ser, arma: d.id, item, decepa: ultima && !!f.decepa, esmaga: ultima && !!f.esmaga, osso: true, finaliza: g.nome });
  if (ultima && vivo && alvo.vivo) { if (ehGente(e)) sim.saude.matar(alvo, t('combate.causa.finalizado')); else if (e === 'serenado') ferir(c, alvo, { parte: 'cabeca', dano: (alvo.partes?.cabeca ?? 40) + 60, tipo, dx, dz, de: ser, arma: d.id, esmaga: true }); else ferir(c, alvo, { parte: 'cabeca', dano: 400, tipo, dx, dz, de: ser, arma: d.id }); }
  if (!ultima) segurar(c, alvo, 0);
  respingar(c, ser, alvo, item, dano * (ultima ? 1.3 : 0.7), tipo, e); sangrar(c, alvo, (alvo.y || 0) + 0.2, { dx: S.entre(-1, 1), dz: S.entre(-1, 1) }, ultima ? 1 : 0.5); sim.som.emitir({ tipo: f.som || 'golpe', x: alvo.x, z: alvo.z, k: alvo.k, alcance: (f.ruido ?? d.ruido) * (quieto ? c.B.finalizar.silencio : 1), fonte: ser });
  if (item && gastarArma(c, ser, item, d, c.B.desgaste.finaliza) && !ultima) { c.largarGolpe(ser); return; } if (!ultima) return; if (ser === sim.jogador && r) { c.pensar(`fim.${g.nome}`, e === 'npc' ? 'medo' : 'corpo', 0); sim.habilidades.usar(c.B.habilidades[d.maos === 0 ? 'maos' : d.tipo], c.B.aprende.morte * 0.5, 0.25); }
  if (f.prende && item && (ser.maos?.dir === item || ser.maos?.esq === item) && S.chance(f.prende)) largarNoCorpo(c, ser, alvo, item);
}

// ---- agarrão ----------------------------------------------------------------------------------------------------
/* Agarrado, ninguém anda. A saída é no tempo: o ponteiro vai e volta, e o puxão só vale inteiro dentro da janela. Errar cansa e aperta. Cada mão a mais segura mais. Arma curta fura quem segura. */
export function passoLuta(c, dt) {
  const { sim, B } = c, j = sim.jogador, A = B.agarrao, quem = c.quemSegura(j); if (!quem.length || !j.vivo) { c.luta = null; return; }
  const medo = panico(c, j), n = nivel(c, j, 'maos'); let l = c.luta;
  if (!l) { l = c.luta = { parte: 0, ponteiro: 0, janela: [0, 0], quantos: 0, pe: false, fase: c.sorteio.n(), centro: c.sorteio.entre(0.35, 0.65), t: 0, espera: 0, apertos: 0 }; sim.mente.abalar({ panico: B.medo.agarrado, motivo: t('combate.motivo_mental.agarrado') }); c.largarGolpe(j); for (const s of quem) if (s.tMorde !== undefined && !semBraco(j, 'e') && !semBraco(j, 'd')) s.tMorde += A.primeira_defesa * limitar(fatores(c, j).forca * (fatores(c, j).reacao ?? 1), 0.2, 1.2); /* o braço sobe sozinho na frente do rosto */ sim.acoes.cancelar('agarrado'); if (c.recarga) c.pararRecarga('agarrado'); c.pensar(j.agarrado?.pe ? 'agarrado_pe' : 'agarrado', 'medo', 0); }
  if (quem.length > l.quantos && l.quantos) { sim.mente.abalar({ panico: B.medo.agarrado * 0.6, motivo: t('combate.motivo_mental.agarrado') }); c.pensar('agarrado_mais', 'medo', 0); } l.quantos = quem.length; l.pe = !!j.agarrado?.pe; l.t += dt; l.espera = Math.max(0, l.espera - dt); l.fase = (l.fase + dt * A.giro * (1 + medo * A.giro_panico) * 0.5) % 1; l.ponteiro = l.fase < 0.5 ? l.fase * 2 : 2 - l.fase * 2;
  const meia = limitar(A.janela + n * A.janela_nivel - medo * A.janela_panico - (quem.length - 1) * A.janela_agarrador, 0.1, 0.5) / 2; l.janela[0] = limitar(l.centro - meia, 0, 1); l.janela[1] = limitar(l.centro + meia, 0, 1); l.parte = Math.max(0, l.parte - dt * A.decai * (1 + (quem.length - 1) * A.por_agarrador)); j.vel = 0; if (l.quantos > 1) gastarFolego(c, j, A.sufoco * (l.quantos - 1) * dt); if (j.pose.acao === 'parado' || j.pose.acao === 'tremer') pose(j, 'tremer', 0.6);
}
export function soltarSe(c) {
  const { sim, B } = c, j = sim.jogador, A = B.agarrao; if (!j.agarrado) return t('combate.motivo.solto'); const ruim = impedido(c, j); if (ruim) return ruim; if (!c.luta) passoLuta(c, 0); const l = c.luta; if (!l) return t('combate.motivo.solto'); if (l.espera > 0) return null; l.espera = A.espera;
  const f = fatores(c, j).forca, fol = folego(c, j), dentro = l.ponteiro >= l.janela[0] && l.ponteiro <= l.janela[1]; let ganho = (dentro ? A.ganho : A.erro) * f * (0.35 + 0.65 * limitar(fol * 3, 0, 1)) * (sim.habilidades.fator?.('soltar') ?? 1) * (1 + nivel(c, j, 'maos') * A.nivel) * (1 + chuvaEm(sim, j.x, j.z, j.k) * A.molhado); ganho /= 1 + (l.quantos - 1) * A.por_agarrador; if (semBraco(j, 'e') || semBraco(j, 'd')) ganho *= A.sem_braco;
  gastarFolego(c, j, A.folego * (dentro ? 1 : A.folego_erro)); cansar(c, j, A.cansa); l.parte = limitar(l.parte + ganho, 0, 1); l.centro = c.sorteio.entre(0.22, 0.78); pose(j, 'empurrar', 0.3); sim.eventos.emitir('puxao', { ser: j, dentro, parte: l.parte }); if (!dentro) l.apertos++; else for (const s of c.quemSegura(j)) if (s.tMorde !== undefined) s.tMorde = Math.min(A.afasta_boca * 3, s.tMorde + A.afasta_boca * limitar(f, 0.4, 1.3)); /* puxão bem dado empurra a boca para longe */
  if (l.parte >= 1) escapar(c); return null;
}
function escapar(c) {
  const { sim, B } = c, j = sim.jogador, A = B.agarrao, quem = c.quemSegura(j); const f = fatores(c, j).forca; for (const s of quem) { const ang = angDe(j, s); sim.serenados.lista.includes(s) ? sim.serenados.soltar(s, 'escapou') : (s.agarrando = null); empurrao(c, j, s, ang, f * (c.sorteio.chance(A.derruba + nivel(c, j, 'maos') * A.nivel) ? A.empurra : 1), nivel(c, j, 'maos')); impulso(c, s, Math.sin(ang), Math.cos(ang), A.afasta, j); }
  c.luta = null; if (quem.length && c.quemSegura(j).length === 0 && j.agarrado) j.agarrado = null; pose(j, 'empurrar', 0.35); c.pensar('escapou', 'corpo', 6); sim.habilidades.usar(B.habilidades.maos, 1, 0.8);
}

// ---- porta e móvel ----------------------------------------------------------------------------------------------
const marca = (sim, o, m) => sim.dados.moveis[o.tipo]?.marcas?.includes(m);
/** Quem está no vão ou logo depois da porta, do outro lado de quem bate. */
export function noVao(c, ser, obj) { const { sim } = c, o = sim.mundo.centro(obj), nx = DX[obj.lado], nz = DZ[obj.lado], meu = Math.sign((ser.x - o.x) * nx + (ser.z - o.z) * nz) || 1; const l = []; for (const s of sim.seres()) { if (s === ser || !s.vivo || Math.abs((s.y || 0) - o.y) > 1.2) continue; const a = (s.x - o.x) * nx + (s.z - o.z) * nz, b = Math.abs((s.x - o.x) * nz + (s.z - o.z) * nx); if (b < 0.75 && a * meu < 0.32 && Math.abs(a) < c.B.porta.alcance) l.push(s); } return { l, meu, nx, nz, o }; }
export function motivoPorta(c, ser, obj) { const { sim } = c; if (!obj || !marca(sim, obj, 'porta')) return t('combate.motivo.nada'); if (obj.quebrada) return t('motivo.quebrada'); if (!obj.aberta) return t('combate.motivo.ja_fechada'); const ruim = impedido(c, ser); if (ruim) return ruim; if (ser.agarrado) return t('combate.motivo.agarrado'); if (c.golpes.has(ser.id)) return t('combate.motivo.no_meio'); const o = sim.mundo.centro(obj); if (Math.hypot(o.x - ser.x, o.z - ser.z) > 1.9 || Math.abs(o.y - ser.y) > 1.2) return t('motivo.longe'); return null; }
export function baterPorta(c, ser, obj) {
  const ruim = motivoPorta(c, ser, obj); if (ruim) return ruim; const { sim, B } = c, P = B.porta, f = fatores(c, ser); const v = noVao(c, ser, obj); gastarFolego(c, ser, P.folego); const ang = Math.atan2(v.o.x - ser.x, v.o.z - ser.z); pose(ser, 'bater_porta', 0.45); ser.ang = ang; const ficha = sim.dados.moveis[obj.tipo], peso = ficha.material === 'metal' ? P.metal : ficha.material === 'vidro' ? P.vidro : 1; let preso = false;
  for (const s of v.l) {
    const dx = -v.nx * v.meu, dz = -v.nz * v.meu, dentro = Math.abs((s.x - v.o.x) * v.nx + (s.z - v.o.z) * v.nz) < 0.42; const braco = c.sorteio.chance(P.braco) && s.partes; const parte = braco ? c.sorteio.um(['braco_e', 'braco_d'].filter((p) => !s.aparencia?.faltando?.includes(p))) || 'tronco' : c.sorteio.chance(P.cabeca) ? 'cabeca' : 'tronco'; const dano = P.dano * peso * f.forca * c.sorteio.entre(B.golpe.variacao[0], B.golpe.variacao[1]) * (braco ? P.dano_braco : 1);
    const podre = s.aparencia?.podre || 0; const r = ferir(c, s, { parte, dano, tipo: 'contusao', dx, dz, de: ser, arma: 'porta', osso: braco, decepa: !!braco && ficha.material === 'metal' && podre > P.podre && c.sorteio.chance(podre * P.arranca) }); if (braco && ser === sim.jogador) c.pensar(r.arrancou ? 'braco_porta_solto' : 'braco_porta', 'medo', 6); sim.construcao.danificar(obj, P.vida * peso * 0.5, ser, 'batida');
    if (s.vivo) { if (c.sorteio.chance(P.derruba * peso * f.forca)) derrubar(c, s, null, dx, dz, ser); else if (sim.serenados.lista.includes(s)) sim.serenados.empurrar(s, dx, dz, 0.5); else pose(s, 'atingido', 0.5); } const alvo = P.afasta * peso + (dentro ? 0.5 : 0); const x0 = s.x, z0 = s.z; sim.mundo.mover(s, dx * Math.min(alvo, 0.7), dz * Math.min(alvo, 0.7)); if (dentro && Math.hypot(s.x - x0, s.z - z0) < 0.15) preso = true;
  }
  if (obj.quebrada) preso = true; if (!preso) sim.mundo.mudar(obj, { aberta: false }); sim.som.emitir({ tipo: 'batida_porta', x: v.o.x, z: v.o.z, k: obj.k, alcance: P.ruido, fonte: ser }); if (!v.l.length) return null; c.conta.portas++; return null;
}
export function motivoTombar(c, ser, obj) {
  const { sim, B } = c, T = B.tombar, f = obj && sim.dados.moveis[obj.tipo]; if (!f || obj.lado !== undefined || !f.solido || !f.quebra || (f.alto || 0) < T.alto || f.fixo || f.marcas?.includes('arvore') || f.material === 'planta' || f.material === 'concreto' || f.material === 'alvenaria' || f.tam[0] * f.tam[1] > 2) return t('combate.motivo.nao_tomba'); if (obj.tombado || obj.quebrada) return t('combate.motivo.ja_tombado'); const ruim = impedido(c, ser); if (ruim) return ruim; const o = sim.mundo.centro(obj); if (Math.hypot(o.x - ser.x, o.z - ser.z) > 1.9) return t('motivo.longe'); if (ser.agarrado) return t('combate.motivo.agarrado'); if (c.golpes.has(ser.id)) return t('combate.motivo.no_meio'); if (folego(c, ser) < T.folego) return t('combate.motivo.sem_folego'); return null;
}
/** Lado para onde o móvel cai: para longe de quem empurra. */
export function ladoDaQueda(c, ser, obj) { const o = c.sim.mundo.centro(obj), dx = o.x - ser.x, dz = o.z - ser.z; return Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 1 : 3) : dz > 0 ? 2 : 0; }
export function tombar(c, ser, obj) {
  const { sim, B } = c, T = B.tombar, lado = ladoDaQueda(c, ser, obj), m = sim.mundo, dx = DX[lado], dz = DZ[lado]; gastarFolego(c, ser, T.folego); cansar(c, ser, T.cansa); const [w, d] = m.tamanho(obj), f = sim.dados.moveis[obj.tipo]; const cel = []; for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) cel.push([obj.x + a + dx * (lado === 1 || lado === 3 ? w : 1), obj.z + b + dz * (lado === 0 || lado === 2 ? d : 1)]); let r = null;
  for (const s of sim.seres()) { if (s === ser || !s.vivo || s.k !== obj.k) continue; if (!cel.some(([x, z]) => s.x > x - 0.25 && s.x < x + 1.25 && s.z > z - 0.25 && s.z < z + 1.25)) continue; const kg = limitar((f.peso ?? T.quilos) / T.quilos, 0.5, 2); ferir(c, s, { parte: c.sorteio.um(['tronco', 'cabeca', 'perna_e', 'perna_d']), dano: T.dano * kg * c.sorteio.entre(B.golpe.variacao[0], B.golpe.variacao[1]), tipo: 'contusao', dx, dz, de: ser, arma: obj.tipo, osso: true }); if (s.vivo) derrubar(c, s, T.prende, dx, dz, ser); r = s; }
  m.mudar(obj, { tombado: lado + 1, vida: (obj.vida ?? f.vida) * T.vida }); sim.som.emitir({ tipo: f.material === 'vidro' ? 'vidro' : 'quebra_madeira', x: obj.x + 0.5, z: obj.z + 0.5, k: obj.k, alcance: T.ruido, fonte: ser }); if (r && ser === sim.jogador) c.pensar('tombou_em_cima', 'corpo', 0); return null;
}
