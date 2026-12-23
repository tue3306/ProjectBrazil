// Quem joga por nós: um lutador com reflexo e juízo de gente, para medir a luta sem dedo no controle.
import { noPatio, rodar } from '../apoio.js';
import { anguloPara } from '../../jogo/core/contas.js';
import { fichaDaArma } from '../../jogo/sim/combate_base.js';
export { noPatio, rodar };
/** Lugar aberto do pátio, longe de porta e parede. */ export const RUA = { x: 20.5, z: 47.5, k: 0 };
/** Habilidade e calma de cada pessoa. acerta: chance de puxar na hora certa quando agarrado. reflexo: segundos até reagir. */
export const GENTE = {
  novato: { nivel: 0, acerta: 0.5, reflexo: 0.42, recua: 0.35, forte: 0.05, empurra: 0.3 },
  experiente: { nivel: 6, acerta: 0.75, reflexo: 0.24, recua: 0.8, forte: 0.2, empurra: 0.6 },
};
/** Arena limpa: sem população, dia claro, jogador inteiro. */
export async function arena(semente, { nivel = 0, arma = null, opcoes } = {}) {
  const sim = await noPatio({ semente, lugar: RUA, opcoes }); for (const s of [...sim.serenados.lista]) sim.serenados.tirar?.(s); const j = sim.jogador; j.por(RUA.x, RUA.z, 0); treinar(sim, nivel); const veste = new Set(Object.values(j.vestindo)); for (const i of sim.itens.todosDoJogador()) if (!veste.has(i)) sim.itens.tirar(i); if (arma) j.maos.dir = sim.itens.criar(arma); else j.maos.dir = null; j.maos.esq = null; return sim;
}
/** Serenado parado de pé, que não reage: serve de alvo. op: { dist, lado (rad), ...criar } */
export function alvo(sim, { dist = 0.9, giro = 0, parado = true, ...op } = {}) { const j = sim.jogador, s = sim.serenados.criar({ x: j.x + Math.sin(giro) * dist, z: j.z + Math.cos(giro) * dist, k: j.k, tipo: 'comum', umid: 0.97, estado: 'vagando', ang: giro + Math.PI, ...op }); if (parado) s.tonto = 1e6; return s; }
/** Gente de verdade (a mesma que o jogo cria) para as provas de luta entre vivos. Sem cabeça própria (ia: null) quando parada, para medir só o combate. op: { parada, hostil, id?, ...campos } */
export function pessoa(sim, { parada = true, hostil = false, x, z, k, nome = 'Célio', ...op } = {}) { const j = sim.jogador, n = sim.npcs.criar({ evento: 'prova', nome, x: x ?? j.x, z: z ?? j.z + 0.9, k: k ?? j.k }); n.x = x ?? j.x; n.z = z ?? j.z + 0.9; n.k = k ?? j.k; n.y = sim.mundo.altura(n.x, n.z, n.k) || 0; n.ang = Math.PI; n.dormindo = false; n.maos.dir = n.maos.esq = null; n.bolsos.itens = []; n.vestindo = {}; n.papel = null; n.conheceu = true; Object.assign(n, op); if (hostil) n.inimigo = sim.tempo.minutos + 1e5; if (parada) n.ia = null; if (!sim.npcs.lista.includes(n)) sim.npcs.lista.push(n); return n; }
/** Tira da cena os bichos soltos do bairro e põe um parado. */
export function bicho(sim, tipo, op = {}) { const j = sim.jogador; for (const a of [...sim.animais.lista]) sim.animais.tirar(a); const a = sim.animais.criar(tipo, { x: j.x, z: j.z + 0.8, k: j.k, porte: 1, ang: Math.PI, ...op }); a.dormindo = false; /* preso no cabresto: não anda sozinho */ a.atrelado = true; return a; }
/** Anota os eventos numa lista por nome. */
export function anotar(sim, ...nomes) { const ev = {}; for (const n of nomes) { ev[n] = []; sim.eventos.em(n, (e) => { ev[n].push({ ...e, em_s: sim.segundos }); }); } return ev; }
/** Um golpe inteiro, do comando ao fim do recuo. */
export function bater(sim, op = {}) { const r = sim.comandos.executar('Atacar', { ang: 0, ...op }); for (let i = 0; i < 400 && sim.combate.golpes.has('jogador'); i++) sim.passo(1 / 60); return r; }
/** Deixa o acaso de lado: tudo o que tem chance p acontece (sim) ou não acontece (não). */
export function sorte(sim, valor) { const S = sim.combate.sorteio; S.chance = (p) => (typeof valor === 'function' ? valor(p) : valor ? p > 0 : p >= 1); return S; }
/** Põe o mesmo nível em todas as habilidades de luta. */
export function treinar(sim, nivel) { const h = sim.jogador.habilidades; if (typeof sim.habilidades.por === 'function') { for (const id of LUTA) sim.habilidades.por(id, nivel); return; } const antes = sim.habilidades.nivel.bind(sim.habilidades); sim.habilidades.nivel = (id) => (LUTA.includes(id) ? nivel : antes(id)); h.teste = nivel; }
const LUTA = ['corte', 'contusao', 'perfuracao', 'desarmado', 'pontaria'];
/** Luta até alguém vencer ou o tempo acabar. Devolve { venceu, morreu, tempo, mordidas, arranhoes, golpes, arma, sangue }. */
export async function lutar({ semente, quem = 'novato', arma = null, quantos = 1, tipo = 'comum', limite = 90, distancia = 4, opcoes, cena, foge = false } = {}) {
  const sim = await arena(semente, { nivel: GENTE[quem].nivel, arma, opcoes }); return briga(sim, quem, quantos, { tipo, limite, distancia, cena, foge });
}
/** A mesma luta num jogo que já está andando. */
export async function briga(sim, quem, quantos, { tipo = 'comum', limite = 90, distancia = 4, cena, foge = false } = {}) {
  const P = GENTE[quem], j = sim.jogador, so = sim.sementes.para('piloto'), solta = []; const em = (n, f) => solta.push(sim.eventos.em(n, f)); const r = { venceu: false, morreu: false, tempo: 0, mordidas: 0, arranhoes: 0, golpes: 0, agarroes: 0, quebrou: false, feridas: 0 };
  em('ameaca:feriu', ({ tipo: q }) => { if (q === 'mordida') r.mordidas++; else r.arranhoes++; }); em('golpe', ({ de }) => { if (de === j) r.golpes++; }); em('agarrou', ({ alvo }) => { if (alvo === j) r.agarroes++; }); em('arma:quebrou', () => { r.quebrou = true; });
  const l = []; for (let i = 0; i < quantos; i++) { const a = (i - (quantos - 1) / 2) * 0.9 + (foge ? -Math.PI / 2 : 0); const s = sim.serenados.criar({ x: j.x + Math.sin(a) * (distancia + i * 0.6), z: j.z + Math.cos(a) * (distancia + i * 0.6), k: 0, tipo, umid: 0.97, estado: 'perseguindo', ang: a + Math.PI, mem: { vale: true, x: j.x, z: j.z, k: 0, certeza: 1, origem: 'visao' } }); if (s) l.push(s); } if (cena) cena(sim, l);
  const dt = 1 / 30; let pensa = 0, plano = null; for (let n = 0; n < limite / dt; n++) {
    r.tempo += dt; pensa -= dt; if (!j.vivo) { r.morreu = true; break; } const vivos = l.filter((s) => s.vivo); if (!vivos.length) { r.venceu = true; break; } if (foge && !j.agarrado && vivos.every((s) => Math.hypot(s.x - j.x, s.z - j.z) > 14)) { r.escapou = true; break; } if (pensa <= 0) { plano = foge && !j.agarrado ? fugir(sim, j, vivos) : decidir(sim, j, vivos, P, so); pensa = plano.espera; } mover(sim, j, vivos, plano); sim.passo(dt);
  }
  for (const f of solta) f?.(); j.querer.x = j.querer.z = 0; j.querer.correr = false; j.querer.mira = null; r.vida = j.vivo ? 1 : 0; r.cond = j.maos.dir?.cond ?? null; r.sangue = j.aparencia.sangue; r.feridas = (sim.saude.quadro?.(j)?.partes || []).reduce((n, p) => n + (p.ferimentos?.length || 0), 0); r.falhas = sim.falhas.filter((f) => f.sistema === 'combate').length; r.sim = sim; return r;
}
function decidir(sim, j, vivos, P, so) {
  const c = sim.combate; if (j.agarrado) { const q = c.luta; if (j.maos.dir && fichaDaArma(c, j.maos.dir.tipo).curta && !c.ocupado(j) && so.chance(0.2)) { sim.comandos.executar('Atacar', { ang: j.ang }); return { espera: 0.2, tipo: 'preso' }; } const certo = q && q.ponteiro >= q.janela[0] && q.ponteiro <= q.janela[1]; if (q && (certo ? so.chance(P.acerta) : so.chance((1 - P.acerta) * 0.18))) sim.comandos.executar('SoltarSe', {}); return { espera: 0.08, tipo: 'preso' }; }
  if (c.ocupado(j)) return { espera: 0.08, tipo: 'nada' }; const perto = vivos.map((s) => ({ s, d: Math.hypot(s.x - j.x, s.z - j.z), chao: c.caido(s) })).sort((a, b) => a.d + (a.chao ? 0.8 : 0) - b.d - (b.chao ? 0.8 : 0)); const a = perto[0], alc = c.alcance(j) + a.s.r, outros = perto.filter((q) => !q.chao && q.d < 2.2).length; const ang = anguloPara(a.s.x - j.x, a.s.z - j.z); const cansado = c.cansacoDe(j) > 0.6 || (j.corpo.folego ?? 1) < 0.2;
  if (a.chao && a.d < 1.35 && !outros && sim.comandos.executar('Finalizar', { ser: a.s }).ok) { return { espera: P.reflexo, tipo: 'nada' }; } if (cansado && so.chance(P.recua) && !a.chao) return { espera: 0.5, tipo: 'foge', de: a.s };
  const mao = !j.maos.dir, empurra = 1.02 + a.s.r; if (a.d < (mao && !a.chao ? empurra * 0.95 : alc * 0.98)) { if (!a.chao && so.chance(mao ? 0.75 : a.d < 1.05 && a.s.estado === 'atacando' ? P.empurra : 0)) sim.comandos.executar('Empurrar', { ang }); else sim.comandos.executar('Atacar', { ang, forte: so.chance(P.forte) }); return { espera: P.reflexo * so.entre(0.7, 1.3), tipo: so.chance(P.recua) ? 'recua' : 'nada', de: a.s }; } return { espera: 0.1, tipo: a.chao ? 'chega' : a.d > alc + 1.2 ? 'nada' : 'espera', de: a.s };
}
/** Não quer briga: empurra quem está em cima e corre para longe do meio deles. */
function fugir(sim, j, vivos) { let x = 0, z = 0, d0 = 9, perto = null; for (const s of vivos) { const d = Math.hypot(s.x - j.x, s.z - j.z); x += s.x / vivos.length; z += s.z / vivos.length; if (d < d0) { d0 = d; perto = s; } } if (perto && d0 < 0.9 && !sim.combate.caido(perto) && !sim.combate.ocupado(j)) sim.comandos.executar('Empurrar', { ang: anguloPara(perto.x - j.x, perto.z - j.z) }); return { espera: 0.2, tipo: 'foge', de: { x, z } }; }
function mover(sim, j, vivos, plano) { const q = j.querer; q.x = q.z = 0; q.correr = false; const s = plano?.de; q.mira = null; if (!s) return; const dx = s.x - j.x, dz = s.z - j.z, d = Math.hypot(dx, dz) || 1; if (plano.tipo === 'recua' || plano.tipo === 'foge') { q.x = -dx / d; q.z = -dz / d; q.correr = plano.tipo === 'foge'; if (!q.correr) q.mira = anguloPara(dx, dz); } else if (plano.tipo === 'chega') { if (d > 0.8) { q.x = dx / d; q.z = dz / d; } } }
/** Várias lutas iguais com sementes diferentes. Devolve médias. */
export async function serie(n, op) { const m = { vitorias: 0, mortes: 0, mordido: 0, mordidas: 0, arranhoes: 0, tempo: 0, golpes: 0, quebrou: 0, agarrado: 0, escapou: 0, falhas: 0 }; for (let i = 0; i < n; i++) { const r = await lutar({ ...op, semente: `${op.semente || 'tabela'}${i}` }); m.vitorias += r.venceu ? 1 : 0; m.mortes += r.morreu ? 1 : 0; m.mordido += r.mordidas > 0 ? 1 : 0; m.agarrado += r.agarroes > 0 ? 1 : 0; m.mordidas += r.mordidas; m.arranhoes += r.arranhoes; m.tempo += r.tempo; m.golpes += r.golpes; m.quebrou += r.quebrou ? 1 : 0; m.escapou += r.escapou ? 1 : 0; m.falhas += r.falhas; } for (const k in m) m[k] = Math.round((m[k] / n) * 100) / 100; return m; }
