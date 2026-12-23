// Combate: consultas usadas por todos os golpes. Quem é o alvo, que arma é, o que há no caminho, como está o corpo de quem bate.
import { limitar, giro, anguloPara } from '../core/contas.js';
import { DX, DZ, PAREDES, PAREDE, PISOS, OPOSTO } from '../world/tabelas.js';
import { NADA } from '../world/mundo.js';
export const GRAU = Math.PI / 180;
export const PARTES = ['cabeca', 'tronco', 'braco_e', 'braco_d', 'perna_e', 'perna_d'];
/** Família da parte, para as tabelas: 'braco_e' → 'braco'. */
export const familia = (p) => (p[0] === 'b' ? 'braco' : p[0] === 'p' ? 'perna' : p);
/** Altura aproximada da parte acima do piso, em metros. */
export const ALTURA_PARTE = { cabeca: 1.58, tronco: 1.15, braco_e: 1.2, braco_d: 1.2, perna_e: 0.5, perna_d: 0.5 };

/** 'jogador' | 'serenado' | 'npc' | 'bicho' */
export function especie(sim, ser) { if (ser === sim.jogador) return 'jogador'; if (ser.serenado) return 'serenado'; if (ser.tipo === 'npc' || sim.npcs.lista.includes(ser)) return 'npc'; return 'bicho'; }
export const ehGente = (e) => e === 'jogador' || e === 'npc';
/** Derrubado agora? O chão do jogador é dele (jogador.noChao); o dos outros o combate guarda. */
export const caiu = (c, s) => c.chao.has(s.id) || s.noChao > 0.45;
export const noChao = (c, s) => (s.serenado ? s.estado === 'caido' || !!s.rasteja || !s.vivo || ((s.estado === 'dormente' || s.estado === 'despertando') && s.postura !== 'de_pe') : c.chao.has(s.id) || s.noChao > 0 || !!s.dormindo || s.pose?.acao === 'caido' || s.pose?.acao === 'deitado');

/** Ficha de combate de um tipo de item. O que não está em balance/combate.json sai do peso e do material. */
export function fichaDaArma(c, tipo) {
  let d = c.fichas.get(tipo); if (d) return d; const B = c.B, linha = B.armas[tipo]; const item = c.sim.dados.itens[tipo];
  if (linha) d = { id: tipo, peso: item?.peso_kg ?? 0, ...linha };
  else { const G = B.generico, kg = Math.min(G.max_quilos, item?.peso_kg ?? 0.3); d = { id: tipo, peso: kg, tipo: item?.golpe === 'corte' ? 'corte' : item?.golpe?.startsWith('perfura') ? 'perfura' : 'contusao', dano: G.dano + G.dano_quilo * Math.sqrt(kg), alcance: G.alcance, comp: 0.25, arco: 45, alvos: 1, preparo: G.preparo + G.preparo_quilo * kg, recuo: G.recuo + G.preparo_quilo * kg, folego: G.folego + G.folego_quilo * kg, empurra: G.empurra[0] + kg * G.empurra[1], derruba: G.derruba[0] + kg * G.derruba[1], decepa: 0, esmaga: G.esmaga[kg > G.esmaga_quilos ? 1 : 0], prende: 0, desgaste: G.desgaste, ruido: G.ruido, maos: kg > G.duas_maos ? 2 : 1, objeto: G.objeto }; }
  c.fichas.set(tipo, d); return d;
}
const DURO = ['arma', 'arma_leve', 'ferramenta', 'metal', 'madeira', 'tijolo', 'bloco', 'caco', 'pedra', 'vidro'];
/** O item com que este ser bateria agora, ou null (mão limpa). Pano, comida e papel na mão não viram arma. */
export function itemDeBater(c, ser) { const m = ser.maos; if (!m) return null; for (const i of [m.dir, m.esq]) { if (!i) continue; if (c.B.armas[i.tipo]) return i; const e = c.sim.dados.itens[i.tipo]?.etiquetas; if (e?.some((x) => DURO.includes(x))) return i; } return null; }
export const itemDeTiro = (c, ser) => { const m = ser.maos; if (!m) return null; return m.dir && c.B.fogo[m.dir.tipo] ? m.dir : m.esq && c.B.fogo[m.esq.tipo] ? m.esq : null; };
export function tiraDaMao(c, ser, item) { const m = ser.maos; if (!m) return; if (ser === c.sim.jogador) c.sim.itens.mexeu?.(); if (m.dir === item) m.dir = null; if (m.esq === item) m.esq = null; }

export function nivel(c, ser, qual) { const id = c.B.habilidades[qual] ?? qual; if (ser === c.sim.jogador) return c.sim.habilidades.nivel(id) || 0; const h = ser.habilidades?.[id]; return typeof h === 'number' ? h : typeof h?.nivel === 'number' ? h.nivel : ser.nivelCombate ?? 2; }
/** Fôlego 0..1. No jogador é o do corpo; nos outros o combate guarda. */
export function folego(c, ser) { if (ser === c.sim.jogador) return ser.corpo?.folego ?? 1; const f = c.folegos.get(ser.id); return f ? Math.min(1, f.v + (c.sim.segundos - f.em) * c.B.cansaco.por_segundo * 6) : 1; }
export function gastarFolego(c, ser, quanto) { if (ser === c.sim.jogador) { c.sim.corpo.gastar(quanto, quanto * 12); return; } c.folegos.set(ser.id, { v: Math.max(0, folego(c, ser) - quanto), em: c.sim.segundos }); }
/** Braço cansado, 0..1. Volta devagar: é o que impede de bater para sempre. */
export function cansaco(c, ser) { const f = c.cansados.get(ser.id); return f ? Math.max(0, f.v - (c.sim.segundos - f.em) * c.B.cansaco.por_segundo) : 0; }
export function cansar(c, ser, quanto) { c.cansados.set(ser.id, { v: limitar(cansaco(c, ser) + quanto, 0, 1), em: c.sim.segundos }); }
const UM = Object.freeze({ velocidade: 1, forca: 1, mira: 1, percepcao: 1, acao: 1, correr: true });
/** Multiplicadores do corpo de quem luta. */
export function fatores(c, ser) {
  if (ser === c.sim.jogador) return c.sim.corpo.fatores() || UM; const e = especie(c.sim, ser); if (e !== 'npc') return UM;
  const a = c.sim.saude.fatores?.(ser) || UM, b = c.sim.mente.fatores?.(ser) || UM; const f = ser.forca ?? 1; return { velocidade: a.velocidade * b.velocidade, forca: a.forca * b.forca * f, mira: a.mira * b.mira, percepcao: 1, acao: a.acao * b.acao, correr: true };
}
export const panico = (c, ser) => (especie(c.sim, ser) === 'serenado' ? 0 : limitar(c.sim.mente.valor?.('panico', ser) ?? 0, 0, 1));
export const dor = (c, ser) => (especie(c.sim, ser) === 'serenado' ? 0 : limitar(c.sim.saude.dor(ser) || 0, 0, 1));
export const semBraco = (ser, lado) => !!ser.aparencia?.faltando?.includes(`braco_${lado}`);
/** Duas mãos livres para arma de duas mãos? */
export function duasMaos(ser, item) { if (semBraco(ser, 'e') || semBraco(ser, 'd')) return false; const m = ser.maos; if (!m) return true; const outra = m.dir === item ? m.esq : m.dir; return !outra || outra === item; }
export const roupa = (ser, slot) => ser.vestindo?.[slot]?.tipo ?? ser.aparencia?.roupas?.[slot]?.tipo ?? null;
export function vesteAlgo(c, ser, slot, etiqueta) { const t = roupa(ser, slot); if (!t) return false; return !etiqueta || !!c.sim.dados.itens[t]?.etiquetas.includes(etiqueta); }
const SLOTS = { cabeca: ['cabeca'], tronco: ['casaco', 'tronco'], braco: ['casaco'], perna: ['pernas'] };
/** Quanto a roupa segura do golpe, 0..1. Motoboy serenado de capacete é outro problema. */
export function protecao(c, ser, parte, tipo) { let p = 0; const itens = c.sim.dados.itens; for (const s of SLOTS[familia(parte)] || []) { const t = roupa(ser, s); if (t) p = Math.max(p, itens[t]?.protege || 0); } return p * (c.B.protecao[tipo === 'tiro' ? 'fogo' : tipo] ?? 0.5); }

export const claro = (c, ser) => { const v = c.sim.energia.claridade(ser.x, ser.z, ser.k); return Number.isFinite(v) ? limitar(v, 0, 1) : 1; };
/** Chuva 0..1 caindo em cima deste ponto (0 debaixo de telhado). */
export function chuvaEm(sim, x, z, k) { const ch = sim.clima.agora(x, z)?.chuva || 0; return ch > 0.02 && !sim.mundo.coberto(x, z, k) ? ch : 0; }
const LISO = new Set(['ceramica_clara', 'ceramica_vermelha', 'azulejo_piso', 'cimento_queimado', 'marmore', 'taco', 'metal', 'pedra_portuguesa', 'laje', 'cimento']);
export const nomeDoPiso = (sim, x, z, k) => PISOS[sim.mundo.piso(x, z, k)] || 'nada';
/** Chance de perder o pé num golpe, antes de contar força e erro. */
export function chanceDeEscorregar(c, ser) {
  const E = c.B.golpe.escorrega, { sim } = c, p = nomeDoPiso(sim, ser.x, ser.z, ser.k); let v = E.base; const ch = chuvaEm(sim, ser.x, ser.z, ser.k);
  if (p === 'agua_rasa' || p === 'agua_funda') v += E.agua; else if (p === 'lama' || p === 'lama_mangue' || p === 'areia_molhada') v += E.lama; else if (ch > 0) v += E.molhado * ch * (LISO.has(p) ? E.piso_liso : E.piso_aspero);
  if (LISO.has(p) && c.naPoca(ser.x, ser.z, ser.k)) v += E.sangue;
  if (vesteAlgo(c, ser, 'pes', 'protege')) v *= E.bota; return v / (1 + E.nivel * nivel(c, ser, 'maos'));
}

const passaPonta = new Set([PAREDE.cobogo, PAREDE.grade, PAREDE.cerca]);
/** Primeiro obstáculo entre dois pontos, na altura h acima do piso, ou null. fura: ponta estreita passa por grade, cobogó e janela aberta. Devolve { x, z, k, lado, tipo, obj, px, pz } */
export function barreira(m, ax, az, k, bx, bz, h, fura = false) {
  let x = Math.floor(ax), z = Math.floor(az); const x1 = Math.floor(bx), z1 = Math.floor(bz), dx = bx - ax, dz = bz - az, ix = Math.sign(dx), iz = Math.sign(dz); const tdx = ix ? Math.abs(1 / dx) : Infinity, tdz = iz ? Math.abs(1 / dz) : Infinity; let tx = ix ? (ix > 0 ? x + 1 - ax : ax - x) * tdx : Infinity, tz = iz ? (iz > 0 ? z + 1 - az : az - z) * tdz : Infinity;
  for (let n = 0; n < 300; n++) {
    if (x === x1 && z === z1) return null; const t = Math.min(tx, tz); if (t > 1) return null;
    const lado = tx < tz ? (ix > 0 ? 1 : 3) : iz > 0 ? 2 : 0, xn = x + DX[lado], zn = z + DZ[lado], alt = m.altura(x, z, k); let kn = m.camadaPerto(xn, zn, alt, 1.6), t2 = 0; const px = ax + dx * t, pz = az + dz * t;
    if (kn === NADA) { kn = m.camadaAbaixo(xn, zn, alt + 0.5); if (kn === NADA) return { x, z, k, lado, tipo: PAREDE.parede, obj: null, px, pz }; } else t2 = m.parede(xn, zn, kn, OPOSTO[lado]);
    const t1 = m.parede(x, z, k, lado); const tipo = t1 || t2;
    if (tipo) { const p = PAREDES[tipo]; let tapa = !p.anda && p.alt > h, obj = null;
      if (tipo === PAREDE.porta || tipo === PAREDE.portao) { obj = m.abertura(x, z, k, lado); tapa = !!obj && !obj.quebrada && !obj.aberta && !(fura && m.dados.moveis[obj.tipo].vaza && obj.tipo !== 'porta_vidro'); }
      else if (tipo === PAREDE.janela) { obj = m.abertura(x, z, k, lado); tapa = !obj || !(fura && (obj.quebrada || obj.aberta) && (obj.tabuas || 0) < 3); }
      else if (tapa && fura && passaPonta.has(tipo)) tapa = false;
      if (tapa) return { x, z, k, lado, tipo, obj, px, pz }; }
    if (tx < tz) tx += tdx; else tz += tdz; x = xn; z = zn; k = kn;
    if ((x !== x1 || z !== z1) && m.solido(x, z, k) === 2 && h < 1.9) { let obj = null; for (const o of m.objetosEm(x, z, k)) if (o.lado === undefined && m.dados.moveis[o.tipo].solido) obj = o; return { x, z, k, lado: OPOSTO[lado], tipo: 0, obj, px, pz }; }
  }
  return null;
}
/** Golpe pelas costas: o alvo olha para o mesmo lado para onde a força vai. */
export const pelasCostas = (alvo, ang) => Math.abs(giro(alvo.ang || 0, ang)) < 1.05;
export const angDe = (a, b) => anguloPara(b.x - a.x, b.z - a.z);
/** Junta duas listas de campos num sorteio de parte do corpo. */
export function sortearParte(c, sorteio, pesos, alvo, { nivelBate = 0, medo = 0, pedida = null } = {}) {
  const P = c.B.partes, falta = alvo.aparencia?.faltando || []; let total = 0; const v = [];
  for (const p of PARTES) { let w = pesos[p] || 0; if (falta.includes(p) || (alvo.partes && alvo.partes[p] === 0 && p !== 'tronco')) w = 0; if (p === 'cabeca') w *= 1 + P.nivel_cabeca * nivelBate * (1 - medo); if (pedida && (p === pedida || familia(p) === pedida)) { const Q = P.pedida; w = (w + Q.soma) * Q.vezes * (Q.base + nivelBate * Q.nivel) * (1 - medo * Q.medo); }; v.push(w); total += w; }
  if (total <= 0) return 'tronco'; let n = sorteio.n() * total; for (let i = 0; i < PARTES.length; i++) { n -= v[i]; if (n < 0) return PARTES[i]; } return 'tronco';
}
