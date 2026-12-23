// Ajuda dos testes de gente, grupos e escambo: monta a cena e dá as mesmas ordens que a tela daria.
import assert from 'node:assert/strict';
import { noPatio, noMapa, rodar, semFalhas, dados } from '../apoio.js';
import { t } from '../../jogo/core/texto.js';
export { assert, noPatio, noMapa, rodar, semFalhas, dados, t };
export const QUIETO = { populacao: 0, eventos: 0 };
export const B = dados['balance/sociedade'];
/** Pátio de prova, vazio de perigo. */
export const patio = (semente = 'gente', opcoes = {}) => noPatio({ semente, opcoes: { ...QUIETO, ...opcoes } });
/** Mundo de verdade, na porta da casa de um grupo, com a casa já montada. */
export async function naCasa(id, { semente = 'casa', opcoes = {} } = {}) { const g = dados.grupos.grupos[id]; const sim = await noMapa({ semente, lugar: { x: g.x, z: g.z, procurar: true }, opcoes: { ...QUIETO, ...opcoes } }); rodar(sim, 6, 0.1); const q = sim.grupos.porId(id), casa = sim.npcs.casaDe(sim.npcs.doGrupo(id)[0]); assert.ok(casa, `a casa de ${id} não foi achada no mapa`); return { sim, g: q, casa }; }
/** Põe o jogador num lugar, sem acordo com o espaço. */
export function ir(sim, p) { sim.jogador.por(p.x, p.z, p.k ?? 0); }
/** Do lado da pessoa, olhando para ela. */
export function perto(sim, s, d = 1) { const p = sim.npcs.lugares.livrePerto(s.x + d, s.z, s.k, 30, null, s) || s; sim.jogador.por(p.x, p.z, p.k); sim.jogador.olharPara(s.x, s.z); }
export function dar(sim, tipo, extra) { const i = sim.itens.criar(tipo, extra); sim.itens.dar(i); return sim.itens.todosDoJogador().find((q) => q.id === i.id) || i; }
/** Dá a ordem e deixa a ação acabar. */
export function fazer(sim, nome, args = {}, espera = 0) { const r = sim.comandos.executar(nome, args); assert.ok(r.ok, `${nome}: ${r.motivo}`); if (espera) { let n = 0; do rodar(sim, 0.25, 0.05); while (sim.acoes.atual && n++ < espera * 4); } return r; }
export function gente(sim, extra = {}, dx = 1.4) { const j = sim.jogador; const s = sim.npcs.criar({ x: j.x + dx, z: j.z, k: j.k, ...extra }); assert.ok(s, 'npcs.criar não devolveu ninguém'); return s; }
export const conversa = (sim) => sim.npcs.conversa();
/** Escolhe uma opção da conversa pelo id, folheando as páginas se for preciso. */
export function dizer(sim, id) { for (let n = 0; n < 4; n++) { const c = conversa(sim); assert.ok(c, `a conversa fechou antes de "${id}"`); const o = c.opcoes.find((q) => q.id === id); if (o) { assert.equal(o.motivo, null, `"${o.texto}" negado: ${o.motivo}`); const r = sim.comandos.executar('Responder', { opcao: id }); assert.ok(r.ok, r.motivo); return conversa(sim)?.texto; } if (!c.opcoes.some((q) => q.id === 'mais')) break; sim.comandos.executar('Responder', { opcao: 'mais' }); } assert.fail(`sem a opção "${id}"; há: ${conversa(sim)?.opcoes.map((q) => q.id).join(', ')}`); }
export const tem = (sim, id) => { const c = conversa(sim); if (!c) return false; const a = c.opcoes.map((q) => q.id); if (a.includes(id)) return true; if (!a.includes('mais')) return false; sim.comandos.executar('Responder', { opcao: 'mais' }); const b = conversa(sim).opcoes.map((q) => q.id); sim.comandos.executar('Responder', { opcao: 'mais' }); return b.includes(id); };
/** Escuta as falas do mundo. */
export function escutar(sim) { const l = []; sim.eventos.em('fala', (e) => l.push({ quem: e.ser?.apelido, id: e.ser?.id, texto: e.texto })); return l; }
export const avisos = (sim) => { const l = []; sim.eventos.em('aviso', (e) => l.push(e.texto)); return l; };
/** Passa horas só para a gente e os grupos, sem gastar o resto do mundo. Serve para as contas de longo prazo. */
export function passarDias(sim, dias, { aoDia } = {}) { const n = sim.npcs, g = sim.grupos; for (let d = 0; d < dias; d++) { for (let h = 0; h < 24; h++) { for (let m = 0; m < 60; m++) { sim.tempo.minutos += 1; const M = Math.floor(sim.tempo.minutos); n.minuto(M); g.minuto(M); } n.hora(); g.hora(); sim.escambo.hora?.(); if (Math.round(sim.tempo.minutos) % 1440 === 0) { n.dia(); g.dia(); sim.escambo.dia?.(); } } aoDia?.(d + 1); } }
/** Recarrega o mundo a partir do salvamento, como o botão Continuar. */
export { salvarEContinuar } from '../aceite/apoio_6_8.js';
