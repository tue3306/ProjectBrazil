// O que qualquer bicho sabe fazer: ir, fugir, atacar, comer, beber, dormir, se abrigar. A cabeça de cada espécie escolhe entre estes atos.
import { limitar, giro, anguloPara, seguir } from '../core/contas.js';
import { PISO } from '../world/tabelas.js';
import { NADA } from '../world/mundo.js';
import { irPara, livre, melhorFuga, naAgua, andar, rapidez, saltar } from './animais_corpo.js';

export const CAPIM = { [PISO.grama]: 1, [PISO.mato_alto]: 0.85, [PISO.grama_seca]: 0.55, [PISO.lama]: 0.15 };
/** Começa um ato. op: { x, z, k, segue (ser), ritmo, perto, ate (segundos de limite), dura (depois de chegar), pose, chega(), em(dt), fim(porque) } */
export function fazer(sis, a, estado, op = {}) { const seg = sis.sim.segundos; a.estado = estado; a.rota = null; a.trava = 0; a.faz = { ritmo: 'andar', perto: 0.4, ...op, la: op.x === undefined && !op.segue, desde: seg, ateSeg: seg + (op.ate ?? 40) }; if (a.faz.la) { a.faz.chega?.(); if (op.pose) sis.pose(a, op.pose); } else if (a.pose.acao !== 'parado' && !a.pose.dur) sis.pose(a, 'parado'); return true; }
export function largar(sis, a, porque = 'largou') { const f = a.faz; a.faz = null; a.estado = 'parado'; if (!a.pose.dur) sis.pose(a, 'parado'); f?.fim?.(porque); }
export function agir(sis, a, dt) {
  const f = a.faz, seg = sis.sim.segundos; if (!f) { a.vel = seguir(a.vel, 0, 10, dt); return; } if (f.tique) { f.tique(dt); if (a.faz !== f) return; } if (seg > f.ateSeg) return largar(sis, a, 'tempo');
  if (f.segue) { const s = f.segue; if (s.vivo === false || s.fora) return largar(sis, a, 'sumiu'); f.x = s.x + (f.dx || 0); f.z = s.z + (f.dz || 0); f.k = undefined; if (f.la && Math.hypot(f.x - a.x, f.z - a.z) > f.perto * 1.5 + 0.3) { f.la = false; if (!a.pose.dur) sis.pose(a, 'parado'); } }
  if (!f.la) { const r = irPara(sis, a, f.x, f.z, f.k, f.ritmo, dt, f.perto); if (r === 'chegou') { f.la = true; f.desde = seg; f.chega?.(); if (a.faz === f && f.pose) sis.pose(a, f.pose); } else if (r === 'preso') { if (f.segue && (f.tentou = (f.tentou || 0) + 1) < 3) return; return largar(sis, a, 'preso'); } return; }
  a.vel = seguir(a.vel, 0, 12, dt); if (f.olha) a.ang += limitar(giro(a.ang, anguloPara(f.olha.x - a.x, f.olha.z - a.z)), -dt * a.vira, dt * a.vira); f.em?.(dt); if (a.faz === f && f.dura && seg - f.desde > f.dura) largar(sis, a, 'fim');
}
export function amedrontar(sis, a, x, z, q) { a.medo = Math.min(1, a.medo + q); a.perigo = { ser: null, x, z, d: Math.hypot(a.x - x, a.z - z), nota: q, quando: sis.sim.segundos, como: 'ouviu' }; a.tPensa = Math.min(a.tPensa, 0.05); }

/** Foge do perigo. Encurralado, quem tem dente ou casco usa. */
export function fugir(sis, a, estado = 'fugindo') {
  const p = a.perigo; if (!p) return false; const f = a.faz; if (f && a.estado === estado && !f.la && sis.sim.segundos - f.desde < 1.1) return true; if (a.pulo) return true; const ang = melhorFuga(sis, a, p.x, p.z); const l = a.livreFuga; if (l < 1.1) { if (p.ser && p.d < 3 && a.ficha.ataque && a.porte > 0.6 && sis.r.chance(0.35 + a.perso.coragem * 0.5)) return atacar(sis, a, p.ser, 4); for (let i = 0; i < 4 && a.ficha.pula_m; i++) { a.bateu = { lado: i, x: 0, z: 0 }; const lx = i === 1 ? 1 : i === 3 ? -1 : 0, lz = i === 2 ? 1 : i === 0 ? -1 : 0; if (lx * (a.x - p.x) + lz * (a.z - p.z) >= -0.3 && saltar(sis, a, 0.4)) return true; } a.estado = 'acuado'; a.faz = null; a.vel = 0; sis.pose(a, 'encolhido', 1.2); return true; }
  a.foge = ang; return fazer(sis, a, estado, { x: a.x + Math.sin(ang) * l, z: a.z + Math.cos(ang) * l, ritmo: 'correr', perto: 0.6, ate: 6 });
}
/** Anda sem pressa dentro do território. */
export function passear(sis, a, raio = 9, ritmo = 'andar', estado = 'andando') {
  const s = sis.r, c = a.lar && Math.hypot(a.lar.x - a.x, a.lar.z - a.z) > raio * 1.4 ? anguloPara(a.lar.x - a.x, a.lar.z - a.z) : null; for (let i = 0; i < 5; i++) { const ang = c === null ? s.entre(-Math.PI, Math.PI) : c + s.entre(-0.9, 0.9); const l = Math.min(livre(sis, a, ang, raio), s.entre(1.5, raio)); if (l < 1.2) continue; return fazer(sis, a, estado, { x: a.x + Math.sin(ang) * l, z: a.z + Math.cos(ang) * l, ritmo, ate: 30, dura: s.entre(0.5, 3) }); } return parar(sis, a, 2);
}
export const parar = (sis, a, seg = 3, estado = 'parado', pose) => fazer(sis, a, estado, { dura: seg * sis.r.entre(0.6, 1.4), pose });

/** Vai para cima e bate com o que tem: dente, chifre, casco, bico. */
export function atacar(sis, a, alvo, ate = 8) { if (!alvo || alvo.vivo === false) return false; if (a.faz?.presa === alvo && a.estado === 'atacando') return true; const at = a.ficha.ataque; if (alvo === sis.sim.jogador) sis.sim.eventos.emitir('ameaca', { ser: a }); return fazer(sis, a, 'atacando', { segue: alvo, presa: alvo, ritmo: 'correr', perto: (at?.alcance_m ?? 0.8) + (alvo.r || 0.28) * 0.6, ate, em: () => bater(sis, a, alvo) }); }
const NOME_GOLPE = { mordida: 'mordida', contusao: 'coice', corte: 'unhada', arranhao: 'unhada', picada: 'picada' }; const DE_FRENTE = { vaca: 'chifrada', cabra: 'chifrada', galo: 'bicada', caranguejo: 'bicada' };
export function bater(sis, a, alvo) {
  const at = a.ficha.ataque, { sim } = sis; if (!at || a.tGolpe > 0 || !alvo.vivo) return false; a.tGolpe = at.intervalo_s * sis.r.entre(0.85, 1.3); a.ang = anguloPara(alvo.x - a.x, alvo.z - a.z); sim.eventos.emitir('animal:atacou', { ser: a, alvo }); if (sis.r.chance(0.5)) sis.som(a, 'baixo');
  if (alvo.animal && alvo.ficha.massa_kg < a.ficha.massa_kg * 1.2) { sis.pose(a, 'morder', 0.4); const r = sis.ferir(alvo, { parte: sis.r.chance(0.4) ? 'cabeca' : 'tronco', dano: at.dano * sis.r.entre(0.7, 1.4), tipo: 'perfura', de: a, dx: Math.sin(a.ang), dz: Math.cos(a.ang) }); if (r?.letal) a.pegou = { especie: alvo.especie, quando: sim.segundos }; return true; }
  const tipo = DE_FRENTE[a.especie] ?? NOME_GOLPE[at.tipo ?? 'mordida'] ?? 'mordida'; const motivo = sim.combate.natural(a, alvo, tipo); if (motivo) { a.tGolpe = 0.3; return false; } if (a.infectado && (alvo === sim.jogador || alvo.tipo === 'npc')) a.contagia = { ser: alvo, em: sim.segundos + 0.4 }; return true;
}
/** Bote de peçonha: a saúde resolve bota, veneno e remédio. */
export function bote(sis, a, alvo) { if (a.tGolpe > 0) return false; const at = a.ficha.ataque, { sim } = sis; a.tGolpe = at.intervalo_s; a.ang = anguloPara(alvo.x - a.x, alvo.z - a.z); sis.pose(a, 'bote', 0.35); sim.eventos.emitir('animal:atacou', { ser: a, alvo }); if (alvo.animal) { sis.ferir(alvo, { parte: 'tronco', dano: at.dano + 25 * (at.veneno?.dose ?? 0.5), tipo: 'perfura', de: a }); return true; } if (alvo === sim.jogador) sim.eventos.emitir('ameaca', { ser: a }); const partes = at.partes || { pe_e: 1, pe_d: 1 }; sim.saude.picar(alvo, a.especie, sis.r.porPeso(partes)); return true; }

// ---- comer e beber --------------------------------------------------------------------------------------------------
/** Carniça, resto e comida largada: o que este bicho comeria em volta, do mais perto. { tipo: 'cocho'|'corpo'|'chao'|'planta'|'lixo'|'capim', obj?, x, z, k } */
export function acharComida(sis, a, raio = 14) {
  const { sim } = sis, m = sim.mundo, q = a.ficha.dieta; let melhor = null, nota = Infinity; const testa = (tipo, o, x, z, k, peso) => { const d = Math.hypot(x - a.x, z - a.z) * peso; if (d < nota) { nota = d; melhor = { tipo, obj: o, x, z, k }; } };
  for (const o of m.objetosPerto(a.x, a.z, raio, a.k)) {
    const f = sim.dados.moveis[o.tipo]; if (!f) continue; const c = m.centro(o); if (o.tipo === 'cocho' && (o.comida > 0 || o.itens?.some((i) => sis.gosta(a, i)))) testa('cocho', o, c.x, c.z, o.k, 0.5); else if (q.cadaver && f.marcas?.includes('cadaver') && o.tipo !== 'ossada' && !(o.comido >= 1) && !(o.pessoa && o.pessoa === a.dono)) testa('corpo', o, c.x, c.z, o.k, 0.8); else if (o.tipo === 'item_chao' && (o.itens || (o.item ? [o.item] : [])).some((i) => sis.gosta(a, i))) testa('chao', o, c.x, c.z, o.k, 0.6); else if (q.lixo && f.recipiente?.loot === 'lixo' && !(o.revirado > sim.tempo.minutos - 720)) testa('lixo', o, c.x, c.z, o.k, 1.1);
    else if (o.planta && !o.planta.morta && o.planta.parte > 0.12) { const cu = sim.dados.cultivos[o.planta.cultivo]; const w = cu.bichos?.[a.especie] ?? (q.pasto && a.ficha.massa_kg > 20 && cu.porte_m < 2.2 ? 0.6 : 0); if (w > 0) testa('planta', o, c.x, c.z, o.k, 1 / Math.max(0.3, w)); }
  }
  if (q.pasto) { const s = sis.r; for (let i = 0; i < 10; i++) { const r = i === 0 ? 0 : s.entre(1, 9), g = s.entre(-Math.PI, Math.PI), x = a.x + Math.sin(g) * r, z = a.z + Math.cos(g) * r; const v = CAPIM[m.piso(x, z, a.k)]; if (v && !m.solido(Math.floor(x), Math.floor(z), a.k) && livre(sis, a, g, r) >= r - 0.6) testa('capim', null, x, z, a.k, 1.2 / v); } } return melhor;
}
/** Comida que a pessoa jogou para ele: { tipo: 'chao', obj, x, z, k } ou null. */
export function acharOferta(sis, a, raio = 9) { let m = null, d0 = raio; for (const o of sis.sim.mundo.objetosPerto(a.x, a.z, raio, a.k)) { if (!o.oferta || o.tipo !== 'item_chao' || !(o.itens || [o.item]).some((i) => i && sis.gosta(a, i))) continue; const c = sis.sim.mundo.centro(o), d = Math.hypot(c.x - a.x, c.z - a.z); if (d < d0) { d0 = d; m = { tipo: 'chao', obj: o, x: c.x, z: c.z, k: o.k }; } } return m; }
/** Começa a comer aquilo. Devolve true se foi. */
export function irComer(sis, a, c, op = {}) {
  if (!c) return false; const { sim } = sis, V = sis.B.vida; const passo = (dt) => dt / sim.tempo.segundosPorMinuto; let conta = 0, som = 0; const gole = (dt, f) => { conta += dt; som += dt; if (som > 2.4) { som = 0; sis.som(a, 'mastigar', c.tipo === 'capim' ? 2 : 6); } if (conta > 0.6) { const min = passo(conta); conta = 0; f(min); } };
  if (c.tipo === 'capim') { let anda = 0; return fazer(sis, a, 'pastando', { x: c.x, z: c.z, k: c.k, ate: 60, dura: op.dura ?? sis.r.entre(8, 20), pose: 'comer', ...op, em: (dt) => gole(dt, (min) => { const v = CAPIM[sim.mundo.piso(a.x, a.z, a.k)] || 0; a.fome = Math.max(0, a.fome - V.pasto_h * v * min / 60); a.sede = Math.max(0, a.sede - 0.01 * min / 60); if (a.fome < 0.08 || !v) largar(sis, a, 'cheio'); else if ((anda += min) > 3) { anda = 0; const g = a.ang + sis.r.entre(-0.8, 0.8); if (livre(sis, a, g, 1) > 0.8) andar(sis, a, g, 0.4, 0.3); } }) }); }
  const o = c.obj, vivo = () => sim.mundo.objetos.has(o.id); const perto = c.tipo === 'cocho' ? 1.1 + a.r : 0.7 + a.r; const fim = () => { a.tComida = sim.segundos + 3; };
  return fazer(sis, a, 'comendo', { x: c.x, z: c.z, k: c.k, perto, ritmo: a.fome > 0.8 ? 'trotar' : 'andar', ate: 90, dura: op.dura ?? 22, pose: 'comer', olha: { x: c.x, z: c.z }, fim, em: (dt) => gole(dt, (min) => {
    if (!vivo()) return largar(sis, a, 'acabou'); const pede = a.ficha.kcal_dia * V.come_dia_h / 60 * min * (0.4 + 0.6 * a.porte); if (a.fome < 0.05) return largar(sis, a, 'cheio');
    if (c.tipo === 'cocho') { if (o.comida > 0) { const k = Math.min(o.comida, pede); sis.comer(a, k); sim.mundo.mudar(o, { comida: Math.max(0, o.comida - k) }); } else { const i = o.itens?.find((q) => sis.gosta(a, q)); if (!i) return largar(sis, a, 'acabou'); morde(sis, a, o, i, pede); } }
    else if (c.tipo === 'corpo') { const massa = o.especie ? sim.dados.animais[o.especie].massa_kg * (o.porte || 1) : 62; const kg = pede / 1500; sis.comer(a, pede); const antes = o.comido || 0, agora = Math.min(1, antes + kg / (massa * 0.45)); o.comido = agora; if (Math.floor(antes * 8) !== Math.floor(agora * 8)) { sim.mundo.mudar(o, { comido: agora }); sim.eventos.emitir('sangue', { x: a.x + Math.sin(a.ang) * 0.4, y: a.y + 0.1, z: a.z + Math.cos(a.ang) * 0.4, k: a.k, dx: Math.sin(a.ang), dz: Math.cos(a.ang), qtd: 0.25, tipo: 'pingo', ser: a }); a.aparencia.sangue = Math.min(1, (a.aparencia.sangue || 0) + 0.12); } if (agora >= 1) { sis.fauna.virarOssada(o); largar(sis, a, 'acabou'); } }
    else if (c.tipo === 'chao') { const i = (o.itens || [o.item]).find((q) => q && sis.gosta(a, q)); if (!i) return largar(sis, a, 'acabou'); morde(sis, a, o, i, pede); }
    else if (c.tipo === 'planta') { const k = sim.plantio.comer(o, 0.06 * min, a); sis.comer(a, k); if (!o.planta || o.planta.morta || o.planta.parte < 0.15) largar(sis, a, 'acabou'); }
    else if (c.tipo === 'lixo') { sis.comer(a, pede * 0.4); if (sis.r.chance(0.25)) sis.som(a, 'latas', a.ficha.massa_kg > 5 ? 9 : 4); if (sis.r.chance(0.1 * min)) { sim.mundo.mudar(o, { revirado: sim.tempo.minutos, aberta: true }); largar(sis, a, 'acabou'); } }
  }) });
}
function morde(sis, a, o, i, pede) { const { sim } = sis, k = sis.kcalDe(i), q = Math.min(i.qtd || 1, Math.max(0.05, pede / k)); sis.comer(a, q * k); if (o.oferta && !a.infectado) { delete o.oferta; sis.cativar(a, sis.B.trato.ganha.oferta * (0.4 + a.fome)); if (sis.distancia(a) < 25) sis.dizer('comeu_oferta', { nome: sis.nomeDe(a) }, 'mundo', 20); } i.comido = (i.comido || 0) + q; while (i.comido >= 1 && (i.qtd || 1) > 0) { i.comido -= 1; i.qtd = (i.qtd || 1) - 1; } if (i.qtd <= 0) { if (o.itens) { const itens = o.itens.filter((x) => x !== i); if (!itens.length && o.tipo === 'item_chao') sim.mundo.tirar(o); else sim.mundo.mudar(o, { itens }); } else sim.mundo.tirar(o); } else sim.mundo.mudar(o, o.itens ? { itens: o.itens } : { item: i }); }
/** Água ao alcance: { x, z, k, obj? } ou null. */
export function acharAgua(sis, a, raio = 22) {
  const { sim } = sis, m = sim.mundo; if (a.agua && sim.segundos - a.agua.quando < 40 && Math.hypot(a.agua.x - a.x, a.agua.z - a.z) < raio * 1.5) return a.agua; for (const o of m.objetosPerto(a.x, a.z, Math.min(raio, 14), a.k)) { const l = o.tipo === 'cocho' ? o.agua_l || 0 : BEBE.has(o.tipo) ? sim.agua.litros(o) || 0 : 0; if (l > 0.3) { const c = m.centro(o); return { x: c.x, z: c.z, k: o.k, obj: o, quando: -99 }; } }
  const cx = Math.floor(a.x), cz = Math.floor(a.z); for (let r = 0; r <= raio; r += 2) for (let i = 0, n = Math.max(1, r * 3); i < n; i++) { const g = (i / n) * Math.PI * 2, x = Math.floor(cx + Math.sin(g) * r) + 0.5, z = Math.floor(cz + Math.cos(g) * r) + 0.5; const p = m.piso(x, z, 0); if (p === PISO.agua_rasa || (p === PISO.agua_funda && a.ficha.nada)) return (a.agua = { x, z, k: 0, quando: sim.segundos }); } return null;
}
const BEBE = new Set(['tambor', 'balde_goteira']);
export function irBeber(sis, a) {
  const g = acharAgua(sis, a); if (!g) { a.tAgua = sis.sim.segundos + 15; return false; } const { sim } = sis; let conta = 0; return fazer(sis, a, 'bebendo', { x: g.x, z: g.z, k: g.k, perto: g.obj ? 1 + a.r : 0.9 + a.r, ritmo: a.sede > 0.75 ? 'trotar' : 'andar', ate: 60, dura: 14, pose: 'beber', olha: g, fim: () => { a.tAgua = sim.segundos + 4; }, em: (dt) => { if ((conta += dt) < 0.7) return; const min = conta / sim.tempo.segundosPorMinuto; conta = 0; const L = a.ficha.agua_dia_l * 0.35 * min; if (g.obj) { const o = g.obj; if (!sim.mundo.objetos.has(o.id)) return largar(sis, a); if (o.tipo === 'cocho') { const q = Math.min(L, o.agua_l || 0); sis.beber(a, q); sim.mundo.mudar(o, { agua_l: Math.max(0, (o.agua_l || 0) - q) }); if (q < L * 0.5) return largar(sis, a, 'secou'); } else { const r = sim.agua.tirar(o, L); if (!r?.litros) return largar(sis, a, 'secou'); sis.beber(a, r.litros); } } else { if (a.k !== g.k) return largar(sis, a); sis.beber(a, L); } if (a.sede < 0.03) largar(sis, a, 'cheio'); } });
}

// ---- descanso e abrigo ------------------------------------------------------------------------------------------------
export const hora = (sis) => sis.sim.tempo.hora;
export function ativo(sis, a) { const h = hora(sis), { de, ate } = a.ficha.ativo; return de < ate ? h >= de && h < ate : h >= de || h < ate; }
export function dormir(sis, a, estado = 'dormindo') { const l = a.lar; const longe = l && !(a.semLar > sis.sim.segundos) && Math.hypot(l.x - a.x, l.z - a.z) > 3 && Math.hypot(l.x - a.x, l.z - a.z) < 45; return fazer(sis, a, estado, { ...(longe ? { x: l.x, z: l.z, k: l.k, perto: 1.6 } : {}), ate: 400, dura: 60, pose: 'dormindo', fim: (p) => { if (p === 'preso') a.semLar = sis.sim.segundos + 180; } }); }
/** Teto mais perto, ou copa de árvore. */
export function acharAbrigo(sis, a, raio = 16) {
  const m = sis.sim.mundo; if (m.coberto(a.x, a.z, a.k)) return { x: a.x, z: a.z, k: a.k }; for (let r = 1; r <= raio; r += 1.5) for (let i = 0, n = Math.ceil(r * 3); i < n; i++) { const g = (i / n) * Math.PI * 2 + r, x = Math.floor(a.x + Math.sin(g) * r) + 0.5, z = Math.floor(a.z + Math.cos(g) * r) + 0.5; const k = m.camadaPerto(Math.floor(x), Math.floor(z), m.altura(a.x, a.z, a.k)); if (k !== NADA && m.coberto(x, z, k) && !m.solido(Math.floor(x), Math.floor(z), k) && livre(sis, a, g, r) >= r - 1.2) return { x, z, k }; }
  for (const o of m.objetosPerto(a.x, a.z, 12, a.k)) if (sis.sim.dados.moveis[o.tipo]?.marcas?.includes('arvore')) return { x: o.x + 0.5, z: o.z + 1.4, k: o.k, copa: true }; return null;
}
export function abrigar(sis, a) { if (a.semAbrigo > sis.sim.segundos) return false; const q = acharAbrigo(sis, a); if (!q) { a.semAbrigo = sis.sim.segundos + 30; return false; } if (Math.hypot(q.x - a.x, q.z - a.z) < 1.2) return fazer(sis, a, 'abrigado', { dura: 12, pose: 'deitado' }); return fazer(sis, a, 'abrigado', { x: q.x, z: q.z, k: q.k, perto: 0.7, ritmo: 'trotar', ate: 60, dura: 30, pose: 'deitado', fim: (p) => { if (p === 'preso') a.semAbrigo = sis.sim.segundos + 30; } }); }
/** Fome, sede, chuva e sono: o que não espera. Devolve true se já está cuidando disso. */
export function cuidarDeSi(sis, a, { raio = 14, chuva = 0.25, dorme = true, fome = 0.35, sede = 0.35 } = {}) {
  const seg = sis.sim.segundos, e = a.estado, c = sis.sim.clima.agora(a.x, a.z); if ((e === 'comendo' || e === 'pastando' || e === 'bebendo') && a.faz) return true; if (a.fome > 0.12 && seg > a.tComida) { const o = acharOferta(sis, a); if (o && irComer(sis, a, o)) return true; } if (chuva !== null && c.chuva > chuva) { if (e === 'abrigado' && a.faz) return true; if (abrigar(sis, a)) return true; } if (a.sede > sede && seg > a.tAgua && (a.sede >= a.fome || a.sede > 0.7) && irBeber(sis, a)) return true;
  if (a.fome > fome && seg > a.tComida) { const q = acharComida(sis, a, raio); if (q && irComer(sis, a, q)) return true; a.tComida = seg + sis.r.entre(6, 14); } if (a.sede > sede && seg > a.tAgua && irBeber(sis, a)) return true; if (dorme && !ativo(sis, a) && a.medo < 0.12) { if (e === 'dormindo' && a.faz) return true; return dormir(sis, a); } return false;
}
/** Segue o bando sem grudar. */
export function acompanhar(sis, a, lider, dist = 4) { if (!lider || lider === a || Math.hypot(lider.x - a.x, lider.z - a.z) < dist) return false; const s = sis.r; return fazer(sis, a, 'seguindo', { segue: lider, dx: s.entre(-1.6, 1.6), dz: s.entre(-1.6, 1.6), perto: dist * 0.55, ritmo: lider.vel > 1.4 || Math.hypot(lider.x - a.x, lider.z - a.z) > dist * 2.2 ? 'trotar' : 'andar', ate: 14, dura: 1 }); }
export { naAgua, rapidez, livre, andar };
