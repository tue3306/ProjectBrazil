// O que cada crise faz enquanto dura: água, luz, bicho, gente e quem anda de noite. Uma entrada por tipo de surto.
// sinal(c, s, n), comeca(c, s), hora(c, s, h), minuto(c, s, m), fim(c, s). hora, minuto e passo só correm com o jogador dentro da região.
// c = sistema Crises; s = surto { id, tipo, regiao, de, ate, forca }. Regra: ninguém é criado morto-vivo; quem chega já andava por outro quarteirão.
import { eixoDaVia, emObra } from './historia_terra.js';

const noite = (h) => h >= 19 || h < 5;
/** Lugar de rua perto do jogador e fora da vista dele. */
const naRua = (c, de, ate) => c.palco.naRua(de, ate);
/** Terra que desce na via mais perto do meio da região (ou do jogador, se ele estiver nela). */
function descer(c, s, forca) {
  const { sim, palco: p } = c, h = sim.acontecimentos, [mx, mz] = sim.colapso.meio?.[s.regiao] || [0, 0]; for (let i = 0; i < 14; i++) { const a = c.s.n() * 6.283, d = c.s.entre(60, 420), x = mx + Math.sin(a) * d, z = mz + Math.cos(a) * d; if (sim.colapso.regiaoEm(x, z) !== s.regiao || p.dist(x, z) < 34) continue; const e = eixoDaVia(sim, x, z, 90, (id, v) => v.tipo !== 'trilho' && !emObra(sim, id, x, z)); if (!e) continue; const b = h.deslizar({ x: e.x, z: e.z, comSirene: false, forca }); if (b) { b.crise = s.id; return b; } } return null;
}
/** Gente viva que passa carregando o que sobrou. Vai de um lado a outro e segue. */
function passante(c, extra = {}) { const { palco: p, sim } = c, q = naRua(c, 42, 74); if (!q) return null; const j = sim.jogador, a = Math.atan2(j.x - q.x, j.z - q.z) + c.s.entre(-0.7, 0.7); return p.gente({ x: q.x, z: q.z, min: 30, ...p.alguem(), viagem: { x: q.x + Math.sin(a) * 260, z: q.z + Math.cos(a) * 260 }, ...extra }); }

export const EFEITOS = {
  cano_mestre: { comeca(c, s) { if (c.dentro(s)) c.palco.som('agua', c.sim.jogador.x + 20, c.sim.jogador.z + 9, 0, 40); }, hora(c, s, h) { if (h % 6 === 2) c.fala(s, 'dura', 'mundo'); } },

  /** O mês inteiro de frio e chuva em poucos dias. Renova o tempo enquanto durar, sem deixar o céu aberto demais. */
  frente_fria: { hora(c, s, h) { if (h % 7 === 0) c.sim.clima.forcar(c.s.um(['garoa', 'chuva', 'frente_fria', 'nublado']), c.s.entre(4, 8), c.sim.dados.regioes[s.regiao].macro); } },

  queimada_grande: { hora(c, s) { const { sim } = c, Q = sim.fogo.queimadas, j = sim.jogador; if (Q && Q.lista.length < 2 && c.s.chance(0.34)) Q.criar(j.x, j.z, c.s.entre(420, 900), c.s); if (c.s.chance(0.3)) { const q = naRua(c, 46, 76); if (q) for (let i = 0; i < 3; i++) c.palco.bicho(c.s.um(['capivara', 'tatu', 'seriema', 'lobo_guara']), q.x + i * 1.5, q.z, { assustado: true }); c.fala(s, 'dura'); } } },

  barragem: { comeca(c, s) { for (let i = 0; i < 2; i++) descer(c, s, 1); if (c.dentro(s) || c.vizinho(s)) { const j = c.sim.jogador; c.palco.som('explosao', j.x + 70, j.z - 60, 0, 220); } } },
  encosta: { sinal(c, s, n) { if (n === 2 && c.dentro(s)) c.palco.som('sirene', c.sim.jogador.x + 60, c.sim.jogador.z - 50, 0, 200); }, comeca(c, s) { descer(c, s, 0.9); if (c.s.chance(0.6)) descer(c, s, 0.6); }, hora(c, s) { if (c.sim.acontecimentos.riscoDeEncosta(c.sim.jogador.x) > 0.6 && c.s.chance(0.12)) descer(c, s, 0.6); } },

  /** De noite a maré devolve quem ela levou. */
  ressaca: { hora(c, s, h) { if (!noite(h)) return; const p = c.palco, { sim } = c, q = p.ponto(34, 78, (x, z) => p.aoAr(x, z) && sim.mundo.altura(x, z, 0) < c.B.ressaca.ate_m); if (!q) return; const n = c.trazer(c.s.inteiro(2, 4), q.x, q.z); if (!n) return; for (const z of sim.serenados.perto(q.x, q.z, 14, 0)) sim.serenados.molhar(z, 1); if (c.s.chance(0.5)) c.fala(s, 'noite'); } },

  trem: {
    sinal(c, s, n) { if (n === 2 && (c.dentro(s) || c.vizinho(s))) c.palco.som('buzina', c.sim.jogador.x + 90, c.sim.jogador.z - 90, 0, 240); },
    comeca(c, s) { const { sim } = c, [mx, mz] = sim.colapso.meio?.[s.regiao] || [0, 0], e = eixoDaVia(sim, mx, mz, 1400, (_, v) => v.tipo === 'trilho'); if (!e) return; const n = Math.round(c.B.trem.gente * (0.8 + s.forca)); const veio = c.trazer(n, e.x, e.z); if (veio) sim.eventos.emitir('horda', { id: `trem:${s.id}`, x: e.x, z: e.z, n: veio, fase: 'juntou' }); }, hora(c, s, h) { if (h % 5 === 0) c.fala(s, 'dura'); },
  },

  apagao: { comeca(c, s) { c.sim.energia.rede?.guarda?.clear?.(); if (c.dentro(s)) { const j = c.sim.jogador; c.palco.som('explosao', j.x - 40, j.z + 40, 0, 120); } }, hora(c, s, h) { if (h === 20) c.fala(s, 'noite'); } },

  pipa_disputado: { hora(c, s, h) { if (h > 6 && h < 19 && c.s.chance(0.25)) passante(c, { itens: ['garrafao_20l', 'garrafa_agua'] }); } },
  mosquito: { hora(c, s, h) { if (h === 18 || h === 6) c.fala(s, 'dura'); c.sim.saude.cache?.(c.sim.jogador) && (c.sim.saude.cache(c.sim.jogador).focos = null); } },

  /** Morreram cantando na chuva e continuam na mesma procissão. Quem fica quieto e no escuro deixa passar. */
  romaria: { hora(c, s, h) { const v = c.vindos; if (h !== 20 && h !== 3) return; if (v[s.id] >= 3) return; const g = c.sim.populacao.hordas.juntar(0.6); if (!g) return; v[s.id] = (v[s.id] || 0) + 1; g.romaria = true; c.fala(s, 'noite'); }, minuto(c, s, m) { if (m % 4) return; const g = c.sim.populacao.hordas.lista.find((q) => q.romaria); if (g && c.palco.dist(g.x, g.z) < 170) c.palco.som('coro', g.x, g.z, 0, 170); } },

  sirene_presa: { hora(c, s, h) { const q = c.pontos.find((p) => p.tipo === 'sirene' && p.crise === s.id); if (q) c.trazer(c.s.inteiro(1, 4), q.x + c.s.entre(-14, 14), q.z + c.s.entre(-14, 14)); if (h % 8 === 0) c.fala(s, 'dura'); }, comeca(c, s) { const { sim } = c; for (const q of sim.colapso.vizinhas(s.regiao)) sim.colapso.rastro[q] = Math.min(sim.colapso.B.rastro.teto, (sim.colapso.rastro[q] || 0) + 0.02); } },

  carga_de_sal: { hora(c, s, h) { if (h > 6 && h < 20 && c.s.chance(0.3)) passante(c, { itens: ['sal', 'sal', 'peixe_salgado'] }); } },
  gente_a_pe: { hora(c, s, h) { if (h < 5 || h > 21 || !c.s.chance(0.6)) return; const n = c.s.inteiro(1, 3); for (let i = 0; i < n; i++) passante(c, { itens: c.s.um([['cobertor', 'foto_familia'], ['bolacha', 'garrafa_agua'], ['roupa_crianca', 'mamadeira'], ['terco', 'rapadura']]), ferido: c.s.chance(0.25), infectado: c.s.chance(0.1) }); if (n > 1) c.fala(s, 'dura', 'mundo'); } },

  matilha: { hora(c, s, h) { const F = c.sim.animais.fauna; if (!noite(h) || F.g || !c.s.chance(0.5) || !(Number(c.sim.opcoes.matilha ?? 1) > 0)) return; if (F.chamarMatilha(c.s.inteiro(3, 5))) c.fala(s, 'noite'); }, sinal(c, s, n) { if (n === 2 && c.dentro(s)) c.palco.som('uivo', c.sim.jogador.x + 60, c.sim.jogador.z + 50, 0, 160); } },

  helicoptero: { sinal(c, s, n) { if (n === 1 && c.dentro(s)) c.sim.acontecimentos.comecarEvento('heli_busca'); }, comeca(c, s) { if (c.dentro(s)) c.sim.acontecimentos.comecarEvento('heli_cai') || c.sim.acontecimentos.comecarEvento('heli_evacua'); }, hora(c, s, h) { if (h % 6 === 1) c.sim.acontecimentos.comecarEvento(c.s.um(['heli_busca', 'heli_caixa'])); } },
};
