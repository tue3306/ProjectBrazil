// Mundo e simulação mínimos para as camadas de gente e de sangue rodarem no Node, sem placa de vídeo.
import './_three.js';
import fs from 'node:fs';
const J = new URL('../../jogo/', import.meta.url); export const de = (c) => import(new URL(c, J).href);
export const itens = JSON.parse(fs.readFileSync(new URL('data/itens.json', J), 'utf8'));
const NADA = -99, DX = [0, 1, 0, -1], DZ = [-1, 0, 1, 0];
/** Chão plano a 10 m. paredes: Set de "x,z,lado" (os dois lados da divisa são marcados sozinhos). */
export function mundo(paredes = []) {
  const P = new Set(); for (const p of paredes) { const [x, z, l] = p.split(',').map(Number); P.add(p); P.add(`${x + DX[l]},${z + DZ[l]},${(l + 2) % 4}`); }
  return { objetos: new Map(), alturaSuave: () => 10, altura: () => 10, camadaPerto: () => 0, camadaAbaixo: () => 0, coberto: () => false, parede: (x, z, k, l) => (P.has(`${Math.floor(x)},${Math.floor(z)},${l}`) ? 1 : 0), passo(x, z, k, l) { return this.parede(x, z, k, l) ? NADA : 0; }, objetosEm: () => [], centro: (o) => ({ x: o.x + 0.5, y: 10, z: o.z + 0.5 }) };
}
export function eventos() { const m = new Map(); return { em(n, f) { if (!m.has(n)) m.set(n, new Set()); m.get(n).add(f); return () => m.get(n).delete(f); }, emitir(n, d) { for (const f of m.get(n) || []) f(d); }, quantos: (n) => m.get(n)?.size || 0 }; }
export function simulacao(m = mundo()) { return { mundo: m, eventos: eventos(), tempo: { minutos: 5000, hora: 12, segundosPorMinuto: 2.5 }, clima: { chuva: 0, agora() { return { chuva: this.chuva }; } }, jogador: { id: 'jogador', x: 0.5, z: 0.5, y: 10, k: 0, xa: 0.5, za: 0.5, ya: 10, ang: 0, anga: 0, vel: 0, vivo: true, andar: 'parado', pose: { acao: 'parado', t: 0, dur: 0 }, maos: {}, aparencia: { sexo: 'm', idade: 30, altura: 1.75, massa: 1, pele: '#8a5737', cabelo: { tipo: 'curto', cor: '#111111' }, roupas: {}, sangue: 0, sujeira: 0, faltando: [] }, querer: {} }, serenados: { lista: [] }, npcs: { lista: [] }, veiculos: { ativos: [] }, dados: { itens } }; }
export const vista = (o = {}) => ({ ve: () => 1, centro: { x: 0.5, y: 10, z: 0.5 }, raio: 40, metros: 15, tela: { a: 900, l: 1600 }, ...o });
export async function serenado(i, x = 0.5, z = 0.5, tipo = 'comum') { const { vestir, TRAJES } = await de('actors/serenado_corpo.js'); const tr = Object.keys(TRAJES); return { id: `s${i}`, serenado: true, tipo, semente: i * 7919 + 13, x, z, y: 10, k: 0, xa: x, za: z, ya: 10, ang: 0, anga: 0, vel: 0, vivo: true, estado: 'vagando', postura: null, quebrado: [], pose: { acao: 'parado', t: 0, dur: 0 }, aparencia: vestir({ itens }, i * 7919 + 13, tr[i % tr.length], tipo) }; }
