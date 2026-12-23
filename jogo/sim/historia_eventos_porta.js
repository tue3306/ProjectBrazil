// O que chega até a casa: quem bate, quem pede por escrito, quem entrou enquanto ninguém estava, quem anda em cima, e a voz que pede socorro no rádio.
import { t, frases } from '../core/texto.js';
import { variacao, fixo } from './historia_cena.js';
import { batida, sala, vazio } from './historia_eventos_rua.js';
import { DEPOIS_LEITO } from './historia_leito.js';
const AGUA = (i) => (i.liquido ? /agua/.test(i.liquido.tipo) && i.liquido.litros > 0.1 : i.tipo === 'agua_mineral' || i.tipo === 'agua_coco');

/** O item serve para o que pediram? 'agua' | 'comida' | 'remedio' */
export function serve(sim, item, pedido) { const e = sim.dados.itens[item?.tipo]?.etiquetas || []; return pedido === 'agua' ? AGUA(item) || item.tipo === 'refrigerante' : pedido === 'comida' ? e.includes('comida') && !e.includes('podre') : e.includes('remedio'); }

export const PORTA = {
  ferido: {
    pode: (h) => !!portaFechada(h),
    comeca(h, a, e) {
      const p = h.palco, q = portaFechada(h); if (!q) return false; const g = p.alguem(); Object.assign(a, { porta: q.obj.id, x: q.fora.x + 0.5, z: q.fora.z + 0.5, k: q.fora.k, nome: g.nome, sexo: g.sexo, mal: p.s.chance(h.eq.ferido.infectado), est: 'vivo', deu: 0, prox: a.ini + 2, falas: 0 });
      const ser = p.gente({ x: a.x, z: a.z, k: a.k, ...g, ferido: true, evento: 'ferido', espera: true, infectado: a.mal, min: 1.2 }); if (ser) a.ser = ser.id; bater(h, a); p.frase('historia.ev.ferido.bate', 'medo'); h.sim.sono.perturbar(0.6, 'porta'); h.sim.mente.abalar({ panico: 0.12, estresse: 0.06, motivo: t('historia.motivo_mente.porta') }); return true;
    },
    minuto(h, a, m) {
      const o = h.sim.mundo.objetos.get(a.porta); if (!o) { a.fim = 0; return; } if ((o.aberta || o.quebrada) && a.est === 'vivo') return h.portaAbriu(a, o); if (m < a.prox || a.est !== 'vivo') return; const p = h.palco; a.falas++; a.prox = m + p.s.inteiro(...h.eq.ferido.fala_min); if (p.dist(a.x, a.z) > 16) return;
      if (a.falas === 1 || p.s.chance(0.25)) bater(h, a); const perto = a.fim - m < 45; dizer(h, a, perto ? 'historia.ev.ferido.fraco' : a.sexo === 'f' ? 'historia.ev.ferido.pede' : 'historia.ev.ferido.pede_m');
    },
    fim(h, a) {
      const p = h.palco; if (a.est !== 'vivo') return; const perto = p.dist(a.x, a.z) < 25; tirarGente(h, a);
      if (a.mandou || a.deu) { a.est = 'foi'; if (perto && a.deu) p.frase('historia.ev.ferido.embora'); if (a.deu && p.s.chance(h.eq.ferido.presente)) h.marcar(amanhece(h), 'presente', { x: a.x, z: a.z, k: a.k, porta: a.porta }); else if (a.mal) h.marcar(h.sim.tempo.minutos + p.s.inteiro(200, 500), 'volta_mal', { x: a.x, z: a.z, k: a.k, nome: a.nome }); return; }
      a.est = 'morto'; if (perto) p.frase('historia.ev.ferido.silencio', 'medo'); const o = p.escondido(a.x, a.z, a.k, 0.8) ? p.corpo(a.x, a.z, a.k, { nome: a.nome, itens: p.itens([['documento', 1, { nome: a.nome }], ['foto_familia']]) }) : null; p.cronica('historia.ev.ferido.cronica_negou', 0.25, { nome: a.nome }); h.fato('porta_negou'); h.sim.mente.abalar({ culpa: 0.25, tristeza: 0.1, motivo: a.nome }); if (a.mal && o) h.marcar(h.sim.tempo.minutos + p.s.inteiro(60, 240), 'levanta', { obj: o.id, nome: a.nome });
    },
  },
  recado_porta: {
    pode: (h) => !!soleira(h),
    comeca(h, a) { const p = h.palco, q = soleira(h); if (!q || !p.escondido(q.fora.x + 0.5, q.fora.z + 0.5, q.fora.k, 1.5)) return false; const pede = p.s.um(['agua', 'comida', 'remedio']); const chave = `historia.ev.recado_porta.texto.${pede}`, n = p.inedita(chave); const b = p.bilhete(chave, q.fora.x, q.fora.z, q.fora.k, { n }); if (!b) return false; Object.assign(a, { obj: b.id, x: q.fora.x + 0.5, z: q.fora.z + 0.5, k: q.fora.k, pede, porta: q.obj.id }); a.quando = amanhece(h) + p.s.inteiro(780, 1000); a.passou = 0; return true; },
    passo(h, a, dt) { if (!a.viu && batida(a, dt, 0.7) && h.palco.dist(a.x, a.z) < 5) { a.viu = true; h.palco.frase('historia.ev.recado_porta.acha', 'medo'); } },
    // passam de noite, com a rua vazia de testemunha, e levam o que houver na soleira
    minuto(h, a, m) {
      if (m < a.quando || a.feito) return; const p = h.palco, w = h.sim.mundo; if (!p.escondido(a.x, a.z, a.k, 3)) return; const o = w.objetosPerto(a.x, a.z, 3, a.k).find((q) => q.tipo === 'item_chao' && q.item && serve(h.sim, q.item, a.pede)); if (o) { w.tirar(o); const v = w.objetos.get(a.obj); if (v) w.tirar(v); a.feito = 'deu'; a.levou = true; h.fato('recado'); h.ajudou(t('historia.ajuda.tres'), 'recado'); p.por('sapato_perdido', a.x + 1, a.z + 1, a.k); h.vigiar({ frase: 'historia.ev.recado_porta.levou', x: a.x, z: a.z, k: a.k, r: 5 }); if (p.s.chance(h.eq.recado.presente)) h.marcar(m + p.s.inteiro(1300, 2900), 'gratidao', { x: a.x, z: a.z, k: a.k, porta: a.porta }); a.fim = 0; return; }
      if (++a.passou === 1) { a.quando = m + 1440; return; } a.feito = 'negou'; h.vigiar({ frase: 'historia.ev.recado_porta.nada', x: a.x, z: a.z, k: a.k, r: 5 }); if (p.s.chance(h.eq.recado.raiva)) h.marcar(m + p.s.inteiro(700, 2200), 'raiva', { porta: a.porta, pede: a.pede }); a.fim = 0;
    },
  },
  /** Lata, garrafa e gota de sangue largadas em volta de casa são um caminho. Alguém com fome anda por ele. */
  seguiram: {
    pode: (h) => { const q = soleira(h); return !!q && !(q.obj.tabuas > 0) && h.trilhaDaCasa().length >= h.eq.trilha.min; },
    comeca(h, a) {
      const p = h.palco, w = h.sim.mundo, q = soleira(h), pr = p.casa(), T = h.trilhaDaCasa(); if (!p.escondido(q.fora.x, q.fora.z, q.fora.k, 26)) return false; a.levou = levar(h, pr, h.eq.trilha.leva); w.mudar(q.obj, { aberta: true, trancada: false }); Object.assign(a, { x: q.fora.x + 0.5, z: q.fora.z + 0.5, k: q.fora.k });
      const dx = Math.sign(q.fora.x - q.dentro.x), dz = Math.sign(q.fora.z - q.dentro.z); T.filter((o) => o.item).slice(0, 6).forEach((o, i) => { const x = q.fora.x + dx * i, z = q.fora.z + dz * i, { item } = o; if (!w.pronto(x, z) || w.solido(x, z, q.fora.k) || p.aVista(o.x, o.z, o.k)) return; w.tirar(o); h.sim.itens.largar(item, x + 0.5, z + 0.5, q.fora.k); });
      p.pegadas(q.fora.x + dx * 8, q.fora.z + dz * 8, q.fora.x, q.fora.z, q.fora.k); p.pegadas(q.dentro.x, q.dentro.z, q.dentro.x - dx * 4, q.dentro.z - dz * 4, q.dentro.k); p.bilhete('historia.ev.seguiram.bilhete', q.dentro.x, q.dentro.z, q.dentro.k, { n: p.inedita('historia.ev.seguiram.bilhete') }); h.vigiar({ frase: 'historia.ev.seguiram.acha', x: a.x, z: a.z, k: a.k, r: 7 }); h.fato('seguiram'); return true;
    },
    passo(h, a, dt) { if (batida(a, dt, 1) && h.palco.dist(a.x, a.z) < 7) { h.sim.mente.abalar({ panico: 0.12, estresse: 0.12, motivo: t('historia.motivo_mente.porta_aberta') }); a.fim = 0; } },
  },
  porta_aberta: {
    pode: (h) => { const q = soleira(h); return !!q && !q.obj.aberta && !q.obj.tabuas; },
    comeca(h, a) {
      const p = h.palco, w = h.sim.mundo, q = soleira(h), pr = p.casa(); if (!q || !pr || !p.escondido(q.fora.x, q.fora.z, q.fora.k, 40)) return false; w.mudar(q.obj, { aberta: true, trancada: false }); Object.assign(a, { x: q.fora.x + 0.5, z: q.fora.z + 0.5, k: q.fora.k }); const E = h.eq.porta, n = p.s.n(); a.como = n < E.sumiu ? 'sumiu' : n < E.sumiu + E.barro ? 'barro' : n < E.sumiu + E.barro + E.bilhete ? 'bilhete' : 'nada'; const s0 = sala(p, pr, 6), c = s0 && p.noComodo(s0);
      if (a.como === 'sumiu') { a.levou = levar(h, pr, 4); if (!a.levou) a.como = 'nada'; } else if (a.como === 'barro' && c) { p.arrasto(q.dentro.x, q.dentro.z, c.x, c.z, c.k); const s = p.trazer(c.x, c.z, c.k, { raio: 120, postura: 'encostado' }); if (s) a.ser = s.id; } else if (a.como === 'bilhete' && c) p.bilhete('historia.ev.porta_aberta.bilhete', c.x, c.z, c.k, { n: p.inedita('historia.ev.porta_aberta.bilhete') }); return true;
    },
    passo(h, a, dt) { if (!batida(a, dt, 0.7)) return; const p = h.palco; if (!a.viu) { if (p.dist(a.x, a.z) < 14 && p.aVista(a.x, a.z, a.k, 1)) { a.viu = true; p.frase('historia.ev.porta_aberta.ve', 'medo'); h.sim.mente.abalar({ panico: 0.1, estresse: 0.08, motivo: t('historia.motivo_mente.porta_aberta') }); } } else if (!a.disse && h.sim.mundo.predio(p.j.x, p.j.z, p.j.k)?.id === h.casaId()) { a.disse = true; if (a.como === 'sumiu') p.frase('historia.ev.porta_aberta.sumiu'); else if (a.como === 'barro') p.frase('historia.ev.porta_aberta.barro', 'medo'); a.fim = 0; } },
  },
  laje: {
    pode: (h) => !!emCima(h), comeca(h, a) { const c = emCima(h); if (!c) return false; Object.assign(a, { x: c.x, z: c.z, k: c.k, passos: 0 }); return true; },
    // calcanhar, ponta: anda, para, escuta. Se a pessoa subir, não acha ninguém, só a cadeira
    passo(h, a, dt) { const p = h.palco, s = p.s; if (!batida(a, dt, s.chance(0.14) ? s.entre(4, 9) : 0.75)) return; if (p.j.k >= a.k || p.dist(a.x, a.z) > 26) { a.fim = 0; return; } const alvo = [[1, 0], [-1, 0], [0, 1], [0, -1]][s.inteiro(0, 3)]; if (h.sim.mundo.pronto(a.x + alvo[0], a.z + alvo[1]) && !Number.isNaN(h.sim.mundo.altura(a.x + alvo[0], a.z + alvo[1], a.k))) { a.x += alvo[0]; a.z += alvo[1]; } p.som('caminhar', a.x, a.z, a.k, 13); if (++a.passos === 4) { p.frase('historia.ev.laje.ouve', 'medo'); h.sim.mente.abalar({ panico: 0.14, motivo: t('historia.motivo_mente.laje') }); h.sim.sono.perturbar(0.35, 'laje'); } },
    fim(h, a) { const p = h.palco; if (p.escondido(a.x, a.z, a.k, 1.5)) { p.por('cadeira_plastico', a.x, a.z, a.k); p.por('cinzas', a.x + 1, a.z, a.k); h.vigiar({ frase: 'historia.ev.laje.manha', x: a.x, z: a.z, k: a.k, r: 7 }); } },
  },
  caixa_dagua: {
    pode: (h, e) => !!caixa(h, e),
    comeca(h, a, e) { const o = caixa(h, e), p = h.palco; if (!o || !p.escondido(o.x + 1, o.z + 1, o.k, 3)) return false; h.sim.mundo.mudar(o, { bicho: 'corpo' }); Object.assign(a, { obj: o.id, x: o.x + 1, z: o.z + 1, k: o.k }); p.som('agua', a.x, a.z, a.k, 24); if (p.ouve(a.x, a.z, 22)) p.frase('historia.ev.caixa_dagua.barulho', 'medo'); return true; },
    minuto(h, a) { const o = h.sim.mundo.objetos.get(a.obj); if (!o || o.bicho === 'corpo') return; if (h.palco.dist(a.x, a.z) < 6) h.palco.frase('historia.ev.caixa_dagua.limpou', 'corpo'); a.fim = 0; },
  },
  socorro: {
    comeca(h, a, e) {
      const p = h.palco, [d0, d1] = h.eq.socorro.dist_m, l = p.predios(d0, d1, vazio(h)); if (!l.length) return false; const pr = p.s.um(l), n = p.s.n(), x = Math.round((pr.x0 + pr.x1) / 2), z = Math.round((pr.z0 + pr.z1) / 2); const S = h.eq.socorro; Object.assign(a, { x, z, pr: pr.id, caso: n < S.verdade ? 'viva' : n < S.verdade + S.tarde ? 'tarde' : 'cilada', ...p.alguem(), lugar: h.sim.mapa.nomeDoPredio(pr), bairro: h.sim.mapa.bairro(x, z).nome, est: 'no_ar', tipoLugar: pr.tipo }); h.usar(pr.id);
      const v = { lugar: a.lugar, bairro: a.bairro }, voz = (chave, ini, fim) => h.sim.radio.agendar({ estacao: 'aberta', texto: variacao(chave, p.inedita(chave), v), ini, fim, marca: `socorro:${a.id}` }); const pedido = a.caso === 'cilada' ? 'historia.ev.socorro.armadilha' : 'historia.ev.socorro.pede'; voz(pedido, a.ini, a.ini + 700); voz('historia.ev.socorro.repete', a.ini + 500, a.fim); voz('historia.ev.socorro.cala', a.fim, a.fim + 900); return true;
    },
    passo(h, a, dt) {
      if (!batida(a, dt, 0.8)) return; const p = h.palco, d = p.dist(a.x, a.z); if (!a.montou && d < 170 && h.sim.mundo.pronto(a.x, a.z)) a.montou = montarSocorro(h, a); if (!a.montou || a.chegou || d > h.eq.socorro.ativa_m || h.sim.mundo.predio(p.j.x, p.j.z, p.j.k)?.id !== a.pr) return; a.chegou = true; const g = a.ser ? h.sim.npcs.porId(a.ser) : null;
      if (a.caso === 'viva' && g?.vivo) { a.est = 'salvou'; p.fala(g, variacao('historia.ev.socorro.chegou', p.inedita('historia.ev.socorro.chegou'))); h.ajudou(a.nome, 'socorro'); h.sim.npcs.lembrar(g, 'salvou'); } else if (a.caso === 'cilada') { a.est = 'cilada'; p.frase('historia.ev.socorro.cilada', 'medo'); p.som('latas', p.j.x, p.j.z, p.j.k, 60); p.som('rojao', a.x, a.z, 0, 160); h.sim.mente.abalar({ panico: 0.4, motivo: t('historia.motivo_mente.cilada') }); } else { a.est = 'tarde'; p.frase('historia.ev.socorro.tarde'); h.sim.mente.abalar({ tristeza: 0.15, culpa: 0.08, motivo: a.nome }); p.cronica('historia.ev.socorro.cronica_tarde', 0.2, { lugar: a.lugar }); } h.resolver(a); a.fim = 0;
    },
    fim(h, a) { if (a.chegou) return; a.est = 'perdido'; const g = a.ser ? h.sim.npcs.porId(a.ser) : null; if (g && h.palco.escondido(g.x, g.z, g.k, 14)) tirarGente(h, a); if (a.caso !== 'cilada') { a.caso = 'tarde'; h.cena({ tipo: 'socorro_tarde', x: a.x, z: a.z, pr: a.pr, nome: a.nome }); } h.resolver(a); },
  },
};

/** Porta de fora do prédio em que a pessoa está, fechada, com a soleira fora de vista. */
function portaFechada(h) { const p = h.palco, j = p.j, pr = h.sim.mundo.predio(j.x, j.z, j.k); if (!pr || j.dormindo && p.s.chance(0.3)) return null; const l = p.entradas(pr).filter((q) => !q.obj.aberta && !q.obj.quebrada && p.dist(q.fora.x, q.fora.z) < 26 && p.escondido(q.fora.x + 0.5, q.fora.z + 0.5, q.fora.k, 1.2)); return l.length ? l[0] : null; }
function soleira(h) { const pr = h.palco.casa(); if (!pr) return null; return h.palco.entradas(pr).filter((q) => !q.obj.quebrada)[0] || null; }
function caixa(h, e) { const A = h.sim.agua; if (!A.vivos || !A.classe) return null; let m = null, d = e.dist[1]; for (const o of A.vivos.values()) { if (A.classe[o.tipo] !== 'reservatorio' || A.bicho?.(o)) continue; const q = h.palco.dist(o.x, o.z); if (q < d) { d = q; m = o; } } return m; }
function emCima(h) { const { jogador: j, mundo: m } = h.sim, k = j.k + 1; if (j.k < 0) return null; for (let r = 0; r < 5; r++) for (const [a, b] of [[r, 0], [-r, 0], [0, r], [0, -r]]) { const x = Math.floor(j.x) + a, z = Math.floor(j.z) + b, y = m.pronto(x, z) ? m.altura(x, z, k) : NaN; if (!Number.isNaN(y) && y - j.y > 2 && y - j.y < 4.5 && !m.solido(x, z, k)) return { x: x + 0.5, z: z + 0.5, k }; } return null; }
const bater = (h, a) => { h.palco.som('batida_porta', a.x, a.z, a.k, 16); };
export function dizer(h, a, chave) { const p = h.palco, n = p.inedita(chave, false), texto = n < 0 ? null : variacao(chave, n, { nome: a.nome, bairro: h.sim.mapa.bairro(a.x + (fixo(h.sim, a.id).n() - 0.5) * 900, a.z).nome }); if (!texto || h.sim.jogador.dormindo) return; const g = a.ser ? h.sim.npcs.porId(a.ser) : null; p.som('conversa', a.x, a.z, a.k, 8); p.fala(g || { id: `voz_${a.id}`, x: a.x, z: a.z, k: a.k, nome: t('historia.voz.porta') }, texto); }
/** O corpo que esperava do lado de fora sai do mundo pelo sistema de gente, ou fica se ele não souber tirar. */
function tirarGente(h, a) { const N = h.sim.npcs, g = a.ser ? N.porId(a.ser) : null; if (g && typeof N.tirar === 'function' && h.palco.escondido(g.x, g.z, g.k, 0.8)) { N.tirar(g); a.ser = null; } }
const amanhece = (h) => { const m = h.sim.tempo.minutos; return m - (m % 1440) + (m % 1440 > 330 ? 1440 : 0) + 330; };
/** Tira comida e pilha dos armários da casa, com calma. Devolve quantas coisas. */
export function levar(h, pr, max) { const p = h.palco, d = h.sim.dados; let n = 0; for (const o of p.s.embaralhar(p.objetosDo(pr, (q) => d.moveis[q.tipo].recipiente && Array.isArray(q.itens) && q.itens.length && !d.moveis[q.tipo].marcas?.includes('cadaver')))) { const fica = o.itens.filter((i) => { const e = d.itens[i.tipo]?.etiquetas || []; if (n < max && (e.includes('comida') || e.includes('pilha') || e.includes('remedio')) && p.s.chance(0.7)) { n++; return false; } return true; }); if (fica.length !== o.itens.length) h.sim.mundo.mudar(o, { itens: fica, mexido: true }); if (n >= max) break; } return n; }
function montarSocorro(h, a) {
  const p = h.palco, pr = p.predios(0, 1e4, (q) => q.id === a.pr)[0], c = pr && sala(p, pr, 6), q = c && p.noComodo(c); if (!q || !p.escondido(q.x, q.z, q.k, 10)) return false; if (a.caso === 'viva') { const g = p.gente({ x: q.x + 0.5, z: q.z + 0.5, k: q.k, nome: a.nome, sexo: a.sexo, ferido: true, evento: 'socorro', espera: true, min: 8, itens: p.itens([['arroz_1kg'], ['sardinha_lata', 3]]) }); if (g) { a.ser = g.id; p.por('vela_acesa', q.x + 1, q.z, q.k, 0, { ligado: true }); return true; } a.caso = 'tarde'; }
  if (a.caso === 'tarde') { h.cena({ tipo: 'socorro_tarde', x: a.x, z: a.z, pr: a.pr, nome: a.nome }); return true; }
  // a cilada: porta escancarada, latas no fio, e a pilha de mochilas de quem veio antes
  const ent = p.entradas(pr)[0]; if (ent && !ent.obj.quebrada) h.sim.mundo.mudar(ent.obj, { aberta: true, trancada: false }); if (ent) p.por('armadilha_latas', ent.dentro.x, ent.dentro.z, ent.dentro.k); const bolsas = [[['relogio'], ['analgesico'], ['sardinha_lata', 2]], [['lanterna'], ['pilha', 2], ['bandagem']], [['municao_revolver', 3], ['agua_mineral'], ['foto_familia']]]; for (const b of bolsas) p.porPerto('mochila_largada', q.x + p.s.inteiro(-2, 2), q.z + p.s.inteiro(-2, 2), q.k, 0, { itens: p.itens(b) }); p.bilhete('historia.ev.socorro.bilhete_cilada', q.x, q.z, q.k, { n: p.inedita('historia.ev.socorro.bilhete_cilada') }); p.sangue(q.x, q.z, q.k, 5); a.ser = p.gente({ x: q.x + 0.5, z: q.z + 0.5, k: q.k, ...p.alguem(), hostil: true, evento: 'cilada', min: 8 })?.id; return true;
}

/** O que foi marcado para depois. Cada um: (h, d) → true se fez; false tenta de novo no minuto seguinte. */
export const DEPOIS = {
  ...DEPOIS_LEITO,
  /** O ferido da estrada a quem se disse não. Dias depois ele está onde a perna deixou, ou não está mais deitado. */
  estranho_negado(h, d) {
    const p = h.palco, g = h.sim.npcs.porId(d.ser); if (g && (!g.vivo || g.ia || g.segue || g.morador || g.grupo)) return true; if (!p.escondido(d.x, d.z, d.k, 24)) return false; const aparencia = g?.aparencia; if (g) g.vivo = false;
    if (d.vira && h.sim.opcoes.populacao !== 0) h.virar({ x: d.x, z: d.z, k: d.k, nome: d.nome, aparencia }); else p.porPerto('corpo', d.x, d.z, d.k, 0, { nome: d.nome, estado: 'podre', sangue: 0.5, aparencia, itens: p.itens([['documento', 1, { nome: d.nome }]]) }, 2);
    p.bilhete('historia.depois.negado.bilhete', d.x + 1, d.z, d.k, { n: p.s.inteiro(0, 20) }); h.vigiar({ frase: 'historia.depois.negado.acha', x: d.x, z: d.z, k: d.k, r: 5 }); h.fato('negados'); return true;
  },
  /** O ferido de quem se cuidou manda de volta o que pode. */
  estranho_volta(h, d) {
    const p = h.palco, g = h.sim.npcs.porId(d.ser), casa = p.casa(), e = casa && p.entradas(casa)[0]; if (g && (!g.vivo || g.morador || g.segue)) return true; if (!e) return false; const q = e.fora; if (!p.escondido(q.x + 0.5, q.z + 0.5, q.k, 3)) return false;
    p.porPerto('caixa_papelao', q.x, q.z, q.k, 0, { itens: p.itens(p.s.embaralhar([['ovo', 4], ['mandioca', 3], ['vela', 2], ['pilha', 2], ['cafe_po'], ['sabao', 2]]).slice(0, 2)) }, 2); p.bilhete('historia.depois.volta.bilhete', q.x, q.z, q.k, { n: p.s.inteiro(0, 20), valores: { nome: d.nome || '' } }); return true;
  },
  presente(h, d) { const p = h.palco; if (!p.escondido(d.x, d.z, d.k, 2)) return false; const o = p.porPerto('caixa_papelao', d.x, d.z, d.k, 0, { itens: p.itens([[p.s.um(['garrafa_agua']), 1, { liquido: { tipo: 'agua', litros: 0.5 } }], ...p.s.embaralhar([['rapadura', 2], ['banana', 4], ['pilha', 2], ['bandagem', 2], ['vela', 3], ['sardinha_lata', 2], ['cafe_po']]).slice(0, 3)]) }, 2); if (!o) return true; h.vigiar({ frase: 'historia.ev.ferido.presente', x: d.x, z: d.z, k: d.k, r: 5 }); return true; },
  gratidao(h, d) { const p = h.palco; if (!p.escondido(d.x, d.z, d.k, 2)) return false; p.porPerto('caixa_papelao', d.x, d.z, d.k, 0, { itens: p.itens(p.s.embaralhar([['mel'], ['sabao', 2], ['pilha', 3], ['ovo', 6], ['silica_pote', 2], ['cartucho', 3], ['antitermico', 2], ['linguica', 2], ['mandioca', 4]]).slice(0, 4)) }, 2); p.bilhete('historia.ev.recado_porta.volta', d.x, d.z, d.k, { n: p.inedita('historia.ev.recado_porta.volta') }); return true; },
  raiva(h, d) { const p = h.palco, pr = p.casa(); if (!pr) return true; if (p.dist((pr.x0 + pr.x1) / 2, (pr.z0 + pr.z1) / 2) < 40) return false; const m = h.sim.mundo, mv = h.sim.dados.moveis, jan = p.objetosDo(pr, (o) => mv[o.tipo].marcas?.includes('janela') && !o.quebrada && !o.grade && !(o.tabuas > 0)); if (!jan.length) return true; const o = p.s.um(jan); m.mudar(o, { quebrada: true }); p.por('vidro_quebrado', o.x, o.z, o.k); levar(h, pr, 6); h.vigiar({ frase: 'historia.ev.recado_porta.raiva', pr: pr.id }); return true; },
  volta_mal(h, d) { const p = h.palco; if (!p.escondido(d.x, d.z, d.k, 6)) return false; h.virar({ x: d.x, z: d.z, k: d.k, nome: d.nome, aparencia: undefined }); return true; },
  levanta(h, d) { const o = h.sim.mundo.objetos.get(d.obj); if (!o || o.tipo !== 'corpo') return true; if (h.sim.jogador.dormindo ? false : !h.palco.escondido(o.x + 0.5, o.z + 1, o.k, 0.8)) return false; const q = { x: o.x + 0.5, z: o.z + 0.5, k: o.k, nome: d.nome, itens: o.itens, aparencia: o.aparencia }; h.sim.mundo.tirar(o); h.virar(q); return true; },
  virar(h, d) { const g = h.sim.npcs.porId(d.ser); if (!g?.vivo) return true; h.virar(g); return true; },
};
export { tirarGente, frases };
