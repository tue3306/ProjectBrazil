// Família do céu: o que desce sem pedir licença. Balão junino aceso, sinalizador no mar ou na mata, papel jogado de avião.
import { MATO_SECO } from './vivos_ceu_dados.js';
import { VERDE, AREIA } from './cenarios_lugar.js';
import { lugares, rua, quadro, por, pessoa, turma, diz, pensa, cronica, ouve, bate, cercar, larga, ajudou, vaiEmbora, chao, dar, falta } from './vivos_base.js';

export const CEU_VIVO = {
  /** Balão de junho: bonito até o vento mudar. Onde ele cair, pega. */
  balao: {
    pode: (h) => { const m = h.sim.tempo.data.mes; return m >= 5 && m <= 7; },
    comeca(h, a, e) { const p = h.palco, j = h.sim.jogador, g = p.s.n() * 6.283, d = p.s.entre(...e.dist), v = g + Math.PI + p.s.sino() * 0.5; Object.assign(a, { x: j.x + Math.sin(g) * d, z: j.z + Math.cos(g) * d, k: 0, vx: Math.sin(v) * 1.5, vz: Math.cos(v) * 1.5, alto: p.s.entre(26, 34) }); a.ar = { tipo: 'balao', id: a.id, x: a.x, y: chao(h, a.x, a.z) + a.alto, z: a.z, f: 1, cor: '#ffb35a' }; pensa(h, 'balao.ve', 'mundo', { rumo: p.direcao(a.x, a.z) }, true); a.viu = true; return true; },
    passo(h, a, dt) {
      if (a.caiu) return; a.x += a.vx * dt; a.z += a.vz * dt; a.alto -= dt * (a.alto > 12 ? 0.42 : 0.9); const y = chao(h, a.x, a.z); Object.assign(a.ar, { x: a.x, z: a.z, y: y + a.alto, f: a.alto < 8 ? 1.25 : 1 }); if (!a.baixo && a.alto < 13) { a.baixo = true; pensa(h, 'balao.desce', 'medo', { rumo: h.palco.direcao(a.x, a.z) }, true); } if (a.alto > 0.4) return;
      a.caiu = true; a.ar = null; if (!h.sim.mundo.pronto(a.x, a.z) || !lugares(h).dentroDoMapa(a.x, a.z)) return void (a.fim = 0); const seco = MATO_SECO.has(h.sim.mundo.piso(a.x, a.z, 0)), chuva = h.sim.clima.agora(a.x, a.z).chuva || 0; h.palco.por('lixo_solto', a.x, a.z, 0, 0); if (chuva < 0.1) for (let i = 0; i < (seco ? 5 : 2); i++) h.sim.fogo.acender(a.x + h.palco.s.sino() * 2, a.z + h.palco.s.sino() * 2, 0, seco ? 0.75 : 0.5, 'balao'); a.pegou = chuva < 0.1; if (h.palco.dist(a.x, a.z) < 90) pensa(h, a.pegou ? 'balao.pegou' : 'balao.apagou', a.pegou ? 'medo' : 'mundo', { rumo: h.palco.direcao(a.x, a.z) }, true); a.fim = Math.min(a.fim, h.sim.tempo.minutos + 40);
    },
    fim: (h, a) => { a.ar = null; },
  },
  /** Luz vermelha sobe, pendura e desce devagar. Alguém gastou a última. */
  sinalizador: {
    comeca(h, a, e) {
      const p = h.palco, s = p.s, l = lugares(h).chao(s, h.sim.mapa.regiaoEm(h.sim.jogador.x, h.sim.jogador.z) === 'orla' ? AREIA : VERDE, { comp: 6, larg: 6, dmin: e.dist[0], dmax: e.dist[1], rumo: h.sim.cenarios.rumo }) || rua(h, e, { comp: 6, larg: 4, terra: true }); if (!l) return false; Object.assign(a, { x: l.x, z: l.z, k: 0, alto: 2, pede: 'curativo', quem: s.porPeso({ ferido: 3, morto: 2 }) }); const q = quadro(h, a, l); if (a.quem === 'ferido') { const g = pessoa(h, a, l.x, l.z, { espera: 700, ferido: 0.55 }); if (!g) a.quem = 'morto'; } if (a.quem === 'morto') q.corpo(0, 0, { traje: 'fuga', itens: [['mapa_bairro'], ['bandagem'], ['garrafa_agua']] }); q.solto([['mala_fechada', 1]], 1, 0.6, 0.6); a.ar = { tipo: 'sinal', id: a.id, x: a.x, y: chao(h, a.x, a.z) + 2, z: a.z, f: 1, cor: '#ff3a24' }; p.som('rojao', a.x, a.z, 0, 170); pensa(h, 'sinalizador.sobe', 'medo', { rumo: p.direcao(a.x, a.z) }, true); a.viu = true; cercar(h, a.x, a.z, s.inteiro(2, 5), 12, 26, 220); return true;
    },
    passo(h, a, dt) { if (a.ar) { a.t = (a.t || 0) + dt; a.alto = a.t < 2.2 ? 2 + a.t * 15 : a.alto - dt * 1.5; Object.assign(a.ar, { y: chao(h, a.x, a.z) + a.alto, x: a.x + Math.sin(a.t * 0.4) * a.t * 0.2, f: a.alto < 5 ? a.alto / 5 : 1 }); if (a.alto < 0.6 && a.t > 3) a.ar = null; } if (!bate(a, 'v', dt, 0.8)) return; const [g] = turma(h, a); if (!a.achou && h.palco.dist(a.x, a.z) < 9) { a.achou = true; if (g) diz(h, g, 'sinalizador.pede'); else pensa(h, 'sinalizador.morto', 'triste', null, true); } },
    opcoes: (h, a, q) => (a.resolvido || q.tipo !== 'ser' || !a.gente?.includes(q.ser.id) ? null : [{ modo: 'ajudar', texto: 'dar_curativo', motivo: falta(h, 'curativo'), segundos: 5 }, { modo: 'boa_sorte' }]),
    agir(h, a, modo) { const [g] = turma(h, a); if (!g) return; a.resolvido = true; if (modo === 'ajudar') { if (!dar(h, null, 'curativo')) return; diz(h, g, 'sinalizador.obrigado'); larga(h, g.x, g.z, [['mapa_bairro'], ['sardinha_lata', 2], ['corda']]); ajudou(h, a, g, { peso: 0.45, volta: 0.8 }); vaiEmbora(h, g); } else diz(h, g, 'sinalizador.tchau'); },
    fim(h, a) { a.ar = null; for (const g of turma(h, a)) if (!a.resolvido && h.palco.escondido(g.x, g.z, 0, 14)) h.virar(g); else vaiEmbora(h, g); },
  },
  /** Avião alto, e depois uma chuva de papel com ordem carimbada de quem já não manda. */
  panfletos: {
    comeca(h, a, e) { const p = h.palco, j = h.sim.jogador, g = p.s.n() * 6.283; Object.assign(a, { x: j.x, z: j.z, k: 0, g, conta: p.s.inteiro(12, 18), vez: p.s.inteiro(0, 3) }); p.som('helicoptero', j.x - Math.sin(g) * 90, j.z - Math.cos(g) * 90, 0, 260); pensa(h, 'panfletos.ouve', 'mundo', { rumo: p.direcao(j.x - Math.sin(g) * 90, j.z - Math.cos(g) * 90) }, true); a.ouviu = true; return true; },
    passo(h, a, dt) { const p = h.palco, j = h.sim.jogador; a.t = (a.t || 0) + dt; if (a.t < 5 || a.conta <= 0 || !bate(a, 'p', dt, 0.5)) return; a.conta--; const u = a.x + p.s.sino() * 26, w = a.z + p.s.sino() * 26; if (p.livre(u, w, 0) && p.aoAr(u, w)) p.bilhete('cenarios.ev.panfletos.papel', u, w, 0, { n: a.vez }); if (!a.viu) { a.viu = true; pensa(h, 'panfletos.cai', 'mundo', null, true); cronica(h, 'panfletos.cronica', 0.2); } if (a.conta <= 0) a.fim = 0; void j; },
  },
};
void por; void ouve;
