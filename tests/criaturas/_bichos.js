// Ajuda dos testes de bicho: pátio sem fauna sorteada, com quem o teste puser.
import { noPatio, semMorrer } from './_ajuda.js';
export async function campo({ x = 60.5, z = 47.5, ...extra } = {}) { const sim = await noPatio({ lugar: { x, z, k: 0 }, ...extra, opcoes: { fauna: 0, serenados: 0, ...extra.opcoes } }); const A = sim.animais; for (const a of [...A.lista, ...A.guardados]) A.tirar(a); sim.ditos = []; sim.eventos.em('frase', (f) => sim.ditos.push(f.texto)); sim.eventos.em('aviso', (f) => sim.ditos.push(f.texto)); return sim; }
/** Anda a simulação. aCada(sim, i) roda depois de cada passo; devolver true para. */
export function rolar(sim, segundos, aCada, dt = 0.1) { for (let i = 0, n = Math.round(segundos / dt); i < n; i++) { semMorrer(sim); sim.passo(dt); if (aCada?.(sim, i) === true) return true; } return false; }
export const naMao = (sim, tipo, extra) => (sim.jogador.maos.dir = sim.itens.criar(tipo, extra));
export const d = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** Um bicho que já é da casa. */
export const meu = (sim, tipo, extra = {}) => { const j = sim.jogador; return sim.animais.criar({ tipo, x: j.x + 1.5, z: j.z, k: j.k, dono: 'jogador', confianca: 0.8, manso: true, fome: 0.1, sede: 0.1, corpo: 0.7, ...(tipo.startsWith('cachorro') ? { ordem: 'seguir' } : {}), ...extra }); };
/** Só os dias dos bichos, do céu e das coisas, sem o resto do mundo: para semanas caberem no teste. */
export function dias(sim, n, cuidar) { const A = sim.animais; for (let i = 0; i < n * 24; i++) { for (let m = 0; m < 60; m += 1) { sim.tempo.minutos += 1; A.minuto(Math.floor(sim.tempo.minutos)); } sim.clima.passo(0.25); A.hora(); if (sim.tempo.minutos % 1440 < 60) A.dia(); cuidar?.(i); } }
