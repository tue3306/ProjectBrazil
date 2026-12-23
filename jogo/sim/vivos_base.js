// Peças comuns dos acontecimentos vivos novos (sim/vivos_*.js): achar lugar, pôr gente, falar, pedir, pagar e deixar rastro.
// Cada evento segue o contrato de sim/acontecimentos.js e pode ter opcoes(h, a, alvo) → [{ modo, motivo?, valores? }] e agir(h, a, modo, alvo).
// a.gente: quem é da cena; a.objs: objetos dela; a.v: veículo. Só dados simples: o evento vai inteiro para o salvo.
import { t, temTexto, frases } from '../core/texto.js';
import { variacao } from './historia_cena.js';
import { Quadro } from './cenarios_lugar.js';
import { acharItem } from './infra_base.js';

export const E = 'cenarios.ev';
/** Relógio de cada evento: true a cada s segundos. */
export const bate = (a, nome, dt, s) => { const q = (a.rel ??= {}); if ((q[nome] = (q[nome] ?? 0) - dt) > 0) return false; q[nome] = s; return true; };
export const lugares = (h) => h.sim.cenarios.lugares;
/** Trecho de rua fora de vista, do lado para onde a pessoa anda. De carro, mais longe. */
export const rua = (h, e, op = {}) => { const v = h.sim.jogador.veiculo ? 26 : 0; return lugares(h).rua(h.palco.s, { rumo: h.sim.cenarios.rumo, dmin: e.dist[0] + v, dmax: e.dist[1] + v, ...op }); };
export const quadro = (h, a, l) => new Quadro(h.sim.cenarios, l, a.id, h.palco.s);
export const por = (a, o) => { if (o) (a.objs ??= []).push(o.id); return o; };
export const ser = (h, id) => (id ? h.sim.npcs.porId(id) || null : null);
export const bicho = (h, id) => (id ? h.sim.animais.porId(id) : null);
export const turma = (h, a) => (a.gente || []).map((id) => ser(h, id)).filter((s) => s?.vivo);
/** Pessoa nova na cena, fora de vista. */
export function pessoa(h, a, x, z, d = {}) { const s = h.palco.gente({ x, z, k: 0, min: 12, ...h.palco.alguem(), evento: a.tipo, espera: 500, ...d }); if (s) { (a.gente ??= []).push(s.id); a.nome ??= s.nome; } return s; }
export const diz = (h, s, chave, v) => { if (s) h.palco.fala(s, variacao(`${E}.${chave}`, h.palco.s, v)); };
export const pensa = (h, chave, tom = 'mundo', v, sempre = false) => (temTexto(`${E}.${chave}`) || frases(`${E}.${chave}`).length ? h.palco.frase(`${E}.${chave}`, tom, v, { sempre }) : '');
export const cronica = (h, chave, peso, v) => h.palco.cronica(`${E}.${chave}`, peso, v);
/** O começo que se sente de longe, uma vez só. */
export function ouve(h, a, alcance, x = a.x, z = a.z, tom = 'medo') { if (a.ouviu || !h.palco.ouve(x, z, alcance)) return false; a.ouviu = true; pensa(h, `${a.tipo}.ouve`, tom, { rumo: h.palco.direcao(x, z) }); return true; }
export function ve(h, a, d = 26, x = a.x, z = a.z, tom = 'mundo', k = 0, alto = 1.2) { if (a.viu || h.palco.dist(x, z) > d || !h.palco.aVista(x, z, k, alto)) return false; a.viu = true; pensa(h, `${a.tipo}.ve`, tom); return true; }
/** O que a pessoa tem que serve ao pedido. quer: 'comida' | 'bebida' | 'curativo' | tipo de item. */
export function achar(h, quer) { const I = h.sim.dados.itens, npc = h.sim.npcs; if (quer === 'comida') return npc.comidaDoJogador?.() || acharItem(h.sim, (i, et) => et.includes('comida') && !et.includes('podre')); if (I[quer]) return acharItem(h.sim, (i) => i.tipo === quer && !(i.liquido && i.liquido.litros < 0.5)); return acharItem(h.sim, (i, et) => et.includes(quer) && !(i.usos <= 0)); }
/** Tira do bolso e entrega. Devolve o nome do que foi, ou null. */
export function dar(h, s, quer) { const i = achar(h, quer); if (!i) return null; const nome = h.sim.itens.nome(i).toLowerCase(); if (s && typeof h.sim.npcs.receber === 'function' && quer === 'comida') h.sim.npcs.receber(s, i, { conversa: true }); else h.sim.itens.gastar(i, 1); return nome; }
export const falta = (h, quer) => (achar(h, quer) ? null : t(`${E}.falta.${quer}`));
/** Deixa coisas no chão ao lado de alguém. */
export const larga = (h, x, z, l, k = 0) => { for (const [tipo, n = 1, ex] of l) for (let i = 0; i < n; i++) h.palco.item(tipo, x + h.palco.s.entre(-0.8, 0.8), z + h.palco.s.entre(-0.8, 0.8), k, ex); };
/** A ajuda conta: confiança, crônica, alívio, e um dia a pessoa volta. */
export function ajudou(h, a, s, { peso = 0.35, volta = 0.7 } = {}) { a.ajudou = true; const nome = s?.nome || a.nome; if (s) h.sim.npcs.lembrar(s, 'ajudou'); h.ajudou(nome, a.tipo); h.sim.mente.aliviar({ solidao: 0.12, tristeza: 0.06, culpa: 0.08 }); cronica(h, `${a.tipo}.cronica`, peso, { nome }); if (h.palco.s.chance(volta)) h.marcar(h.sim.tempo.minutos + h.palco.s.inteiro(1800, 5400), 'vivo_volta_bem', { nome, tipo: a.tipo }); }
/** O contrário também: quem foi roubado ou deixado na mão guarda o rosto. */
export function magoou(h, a, s, { volta = 0.6, culpa = 0.12 } = {}) { const nome = s?.nome || a.nome; if (s) h.sim.npcs.lembrar(s, 'roubou'); h.fato('magoados'); h.sim.mente.abalar({ culpa, motivo: nome }); if (h.palco.s.chance(volta)) h.marcar(h.sim.tempo.minutos + h.palco.s.inteiro(1400, 4300), 'vivo_volta_mal', { nome, tipo: a.tipo }); }
/** Vai embora a pé e some adiante. */
export function vaiEmbora(h, s, x, z, corre = false) { if (!s?.vivo || s.segue || s.morador) return; const j = h.sim.jogador, a = Math.atan2(s.x - j.x, s.z - j.z); s.papel = { tipo: 'passagem', x: Math.round(x ?? s.x + Math.sin(a) * 80), z: Math.round(z ?? s.z + Math.cos(a) * 80), some: true, corre }; if (s.ia) s.ia.lugar = null; s.evento = null; }
export const espera = (s, min = 400, x = s.x, z = s.z) => { s.papel = { tipo: 'espera', x, z, k: s.k, ate: Math.floor(min), depois: { tipo: 'sumindo' } }; };
export const hostil = (h, l, quer = 'comida') => { const v = l.filter((s) => s?.vivo && !s.segue); return v.length ? h.sim.npcs.assalto.abrirCaso(v, { quer }) : null; };
/** Serenados que já existiam por perto passam a estar em volta de (x, z). Devolve os que vieram. */
export function cercar(h, x, z, n, r0, r1, raio = 150, extra = {}) { const p = h.palco, l = []; for (let i = 0; i < n * 3 && l.length < n; i++) { const g = p.s.n() * 6.283, d = p.s.entre(r0, r1), u = x + Math.sin(g) * d, w = z + Math.cos(g) * d; if (!p.livre(u, w, 0)) continue; const s = p.trazer(u, w, 0, { raio, estado: 'vagando', ...extra }); if (s) l.push(s); } return l; }
export const vivosPerto = (h, x, z, r) => h.sim.serenados.perto(x, z, r, 0).filter((s) => s.estado !== 'dormente').length;
/** Marca no caderno do mapa um lugar que alguém contou. */
export function contou(h, chave, x, z, v) { const j = h.sim.jogador; h.sim.mapa.anotar?.({ texto: variacao(`${E}.${chave}`, h.palco.s, v), x: Math.round(x), z: Math.round(z), k: 0, tipo: 'nota' }); void j; }
/** Um lugar de verdade para virar dica: comércio ou casa ainda não visitados, longe o bastante. */
export function dica(h, tipos, dmin = 60, dmax = 220) { const l = h.palco.predios(dmin, dmax, (q) => tipos.includes(q.tipo) && !h.usado(q.id)); if (!l.length) return null; const p = h.palco.s.um(l); return { x: (p.x0 + p.x1) / 2, z: (p.z0 + p.z1) / 2, nome: p.nome || '', pr: p }; }
/** Clarão no céu para render/cenarios.js e para a luz: { tipo, x, y, z, f, cor }. */
export const chao = (h, x, z) => (h.sim.mundo.pronto(x, z) ? h.sim.mundo.altura(x, z, 0) || 0 : h.sim.jogador.y);
