// O que vem de cima: sirene de encosta e a terra que desce, fogo no capim, e os quatro jeitos de um helicóptero passar por alguém.
import { PISOS } from '../world/tabelas.js';
import { t } from '../core/texto.js';
import { batida } from './historia_eventos_rua.js';
import { emObra } from './historia_terra.js';
const MATO = new Set(['grama_seca', 'grama', 'mato_alto', 'terra_vermelha', 'terra']);
const ENCOSTA = new Set(['morro_da_alvorada', 'serra_mata']);

/** Rota reta que passa a uns metros do jogador. a: x, z, vx, vz por segundo, alto. */
function rota(h, a, e, desvio) { const p = h.palco, s = p.s, v = h.eq.helicoptero, ang = s.n() * Math.PI * 2, L = v.raio_m, d = s.entre(...desvio) * (s.chance(0.5) ? 1 : -1); const dx = Math.sin(ang), dz = Math.cos(ang); Object.assign(a, { x: p.j.x - dx * L - dz * d, z: p.j.z - dz * L + dx * d, vx: dx * v.vel, vz: dz * v.vel, ang, alto: v.altura, resta: 2 * L, t: 0 }); }
function voar(h, a, dt) { const v = h.eq.helicoptero; a.s = (a.s || 0) + dt; a.x += a.vx * dt; a.z += a.vz * dt; a.resta -= v.vel * dt; if (batida(a, dt, 0.8)) { h.palco.som('helicoptero', a.x, a.z, 0); if (!a.ouviu && h.palco.ouve(a.x, a.z, 300)) { a.ouviu = true; h.palco.frase('historia.ev.helicoptero.ouve', 'medo'); } } }
const foi = (h, a) => { if (h.palco.ouve(a.x, a.z, 400)) h.palco.frase('historia.ev.helicoptero.foi'); };

export const CEU = {
  sirene: {
    pode: (h) => h.riscoDeEncosta(h.sim.jogador.x) > 0.25,
    comeca(h, a, e) { const p = h.palco, q = lugarDeEncosta(h, e.dist); if (!q) return false; Object.assign(a, { x: q.x, z: q.z, t: 0, cai: p.s.chance(h.eq.sirene.desliza) }); p.frase('historia.ev.sirene.toca', 'medo'); return true; },
    passo(h, a, dt) { if (batida(a, dt, 6)) h.palco.som('sirene', a.x, a.z, 0, 200); },
    fim(h, a) { if (!a.cai || !h.deslizar({ x: a.x, z: a.z, comSirene: true })) { if (h.palco.ouve(a.x, a.z, 260)) h.palco.frase('historia.ev.sirene.alarme_falso'); } },
  },
  deslizamento: {
    pode: (h) => h.riscoDeEncosta(h.sim.jogador.x) > 0.5 && h.sim.mapa.regiaoEm(h.sim.jogador.x, h.sim.jogador.z) !== 'morro_da_alvorada',
    comeca(h, a, e) { const q = lugarDeEncosta(h, e.dist, true); if (!q || h.sim.mapa.regiaoEm(q.x, q.z) === 'morro_da_alvorada') return false; const b = h.deslizar({ x: q.x, z: q.z }); if (!b) return false; Object.assign(a, { x: b.x, z: b.z, b: b.id }); return true; },
  },
  /** A frente de fogo é da equipe do fogo; aqui se decide quando ela aparece e quando o vento muda de ideia. */
  queimada: {
    pode: (h) => !!h.sim.fogo.queimadas && h.sim.fogo.queimadas.lista.length < 2,
    comeca(h, a, e) { const p = h.palco, m = h.sim.mundo, q = p.ponto(...e.dist, (x, z) => p.aoAr(x, z) && MATO.has(PISOS[m.piso(x, z, 0)])); if (!q) return false; const d = p.dist(q.x, q.z), f = h.sim.fogo.queimadas.criar(p.j.x, p.j.z, Math.max(150, d)); f.vista = true; Object.assign(a, { x: f.x, z: f.z, q: f.id, meio: a.ini + (a.fim - a.ini) * p.s.entre(0.3, 0.55) }); f.ate = Math.max(f.ate, a.fim); p.frase('historia.ev.queimada.ve', 'medo', { direcao: p.direcao(f.x, f.z) }); return true; },
    minuto(h, a, min) { const p = h.palco, f = h.sim.fogo.queimadas.lista.find((q) => q.id === a.q); if (!f) { a.fim = min; return; } a.x = f.x; a.z = f.z; if (a.virou || min < a.meio) return; a.virou = true; f.ang += p.s.entre(1.1, 2.2) * (p.s.chance(0.5) ? 1 : -1); if (p.dist(f.x, f.z) < 500) p.frase('historia.ev.queimada.vira', 'medo'); },
    fim(h, a) { if (h.palco.dist(a.x, a.z) < 400) h.palco.frase('historia.ev.queimada.acaba'); },
  },
  /** Passa alto, procurando. De noite o holofote varre a rua: quem estiver nele vira notícia para o bairro inteiro. */
  heli_busca: {
    comeca(h, a, e) { rota(h, a, e, [0, 45]); a.farol = h.sim.energia.claridade(h.sim.jogador.x, h.sim.jogador.z, 0) < 0.35; return true; },
    passo(h, a, dt) { voar(h, a, dt); const p = h.palco, j = p.j; if (a.farol) { a.fx = a.x + Math.sin(a.s * 1.7) * 6; a.fz = a.z + Math.cos(a.s * 1.1) * 6; if (!a.pegou && !h.sim.mundo.coberto(j.x, j.z, j.k) && !h.sim.mundo.comodo(j.x, j.z, j.k) && p.dist(a.x, a.z) < 13) { a.pegou = true; p.frase('historia.ev.helicoptero.holofote', 'medo'); h.sim.mente.abalar({ panico: 0.3, motivo: t('historia.motivo_mente.holofote') }); for (const s of h.sim.serenados.perto(j.x, j.z, 55)) h.sim.serenados.ouviu(s, { tipo: 'helicoptero', x: j.x, z: j.z, k: j.k, alcance: 120, fonte: null }, 0.9); } } if (a.resta <= 0) a.fim = 0; }, fim: foi,
  },
  /** Alivia o peso: uma caixa com lona cai longe, e todo mundo viu cair. */
  heli_caixa: {
    comeca(h, a, e) { rota(h, a, e, [70, 130]); const q = h.palco.ponto(70, 150, (x, z) => h.palco.aoAr(x, z)); if (!q) return false; a.cx = q.x; a.cz = q.z; return true; },
    passo(h, a, dt) { voar(h, a, dt); if (!a.soltou && a.resta < h.eq.helicoptero.raio_m) { a.soltou = true; h.cena({ tipo: 'caixa_do_ceu', x: a.cx, z: a.cz }); h.palco.som('corpo_cai', a.cx, a.cz, 0, 60); if (h.palco.ouve(a.cx, a.cz, 300)) { h.palco.frase('historia.ev.helicoptero.caixa', 'mundo', { direcao: h.palco.direcao(a.cx, a.cz) }); h.sim.mapa.anotar({ texto: t('historia.ev.helicoptero.caixa_nota'), x: a.cx, z: a.cz, tipo: 'pista', raio: 40 }); } } if (a.resta <= 0) a.fim = 0; }, fim: foi,
  },
  /** Pousa para buscar gente escolhida. Quem fica embaixo é quem não estava na lista. */
  heli_evacua: {
    comeca(h, a, e) { rota(h, a, e, [0, 1]); const q = h.palco.naRua(90, 160); if (!q) return false; const d = Math.hypot(q.x - a.x, q.z - a.z), v = h.eq.helicoptero.vel; a.px = q.x; a.pz = q.z; a.vx = ((q.x - a.x) / d) * v; a.vz = ((q.z - a.z) / d) * v; a.ang = Math.atan2(a.vx, a.vz); a.resta = d; a.fase = 'vem'; return true; },
    passo(h, a, dt) {
      const p = h.palco; if (a.fase !== 'chao') { voar(h, a, dt); const H = h.eq.helicoptero; if (a.fase === 'vem' && a.resta < H.desce_m) a.alto = Math.max(0, (H.altura * a.resta) / H.desce_m); else if (a.fase === 'vai') a.alto = Math.min(H.altura, a.alto + H.sobe_ms * dt); if (a.fase === 'vem' && a.resta <= 0) { a.fase = 'chao'; a.alto = 0; a.x = a.px; a.z = a.pz; a.espera = p.s.entre(35, 60); if (p.ouve(a.x, a.z, 300)) p.frase('historia.ev.helicoptero.pousa', 'medo', { direcao: p.direcao(a.x, a.z) }); } else if (a.fase === 'vai' && a.resta <= 0) a.fim = 0; return; }
      if (batida(a, dt, 0.8)) p.som('helicoptero', a.x, a.z, 0, 260); a.espera -= dt; if (!a.perto && p.dist(a.x, a.z) < 40 && p.aVista(a.x, a.z, 0, 1.5)) { a.perto = true; p.frase('historia.ev.helicoptero.nao_leva', 'mundo'); h.sim.mente.abalar({ tristeza: 0.12, motivo: t('historia.motivo_mente.ficou') }); a.espera = Math.min(a.espera, 6); } if (a.espera <= 0) { a.fase = 'vai'; a.resta = h.eq.helicoptero.raio_m; h.cena({ tipo: 'evacuacao', x: a.px, z: a.pz }); }
    }, fim: foi,
  },
  /** O motor engasga em cima do bairro. */
  heli_cai: {
    comeca(h, a, e) { rota(h, a, e, [60, 110]); const q = h.palco.ponto(80, 150, (x, z) => h.palco.aoAr(x, z)); if (!q) return false; const d = Math.hypot(q.x - a.x, q.z - a.z), v = h.eq.helicoptero.vel; a.vx = ((q.x - a.x) / d) * v; a.vz = ((q.z - a.z) / d) * v; a.ang = Math.atan2(a.vx, a.vz); a.resta = d; a.total = d; a.px = q.x; a.pz = q.z; return true; },
    passo(h, a, dt) { voar(h, a, dt); if (a.resta < a.total * 0.3) a.alto = Math.max(0, (h.eq.helicoptero.altura * a.resta) / (a.total * 0.3)); if (a.resta > 0) return; const p = h.palco; a.x = a.px; a.z = a.pz; h.sim.eventos.emitir('explosao', { x: a.x, y: h.sim.mundo.altura(a.x, a.z, 0) || 0, z: a.z, k: 0, forca: 1, de: null }); p.som('explosao', a.x, a.z, 0); if (p.ouve(a.x, a.z, 300)) { p.frase('historia.ev.helicoptero.cai', 'medo', { direcao: p.direcao(a.x, a.z) }); h.sim.mapa.anotar({ texto: t('historia.ev.helicoptero.cai_nota'), x: a.x, z: a.z, tipo: 'pista', raio: 45 }); } h.cena({ tipo: 'queda', x: a.x, z: a.z, ang: a.ang }); h.fato('helicopteros'); a.fim = 0; },
  },
};
/** Ponto de estrada, beco ou pé de encosta com terreno íngreme por perto. */
function lugarDeEncosta(h, dist, via = false) {
  const p = h.palco, m = h.sim.mundo; const caido = (x, z) => { const y = m.altura(x, z, 0); let v = 0; for (const [dx, dz] of [[10, 0], [-10, 0], [0, 10], [0, -10]]) { const q = m.pronto(x + dx, z + dz) ? m.altura(x + dx, z + dz, 0) : NaN; if (!Number.isNaN(q)) v = Math.max(v, Math.abs(q - y)); } return v; };
  return p.ponto(...dist, (x, z) => { if (!p.aoAr(x, z)) return false; const e = h.eixo(x, z, 6); if (via && (!e || emObra(h.sim, e.id, x, z))) return false; return caido(x, z) > (ENCOSTA.has(h.sim.mapa.regiaoEm(x, z)) ? 2 : 3); }, { tentativas: 140 });
}
export { lugarDeEncosta };
