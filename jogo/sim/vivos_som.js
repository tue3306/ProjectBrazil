// Família do barulho: alguma coisa começou a tocar sozinha e o bairro inteiro escutou. O que toca, onde e quem ficou vem de data/vivos.json.
// Escolha: ir desligar (e ficar com o que há lá), usar o barulho para passar por outro caminho, ou esperar acabar. Fica no mapa a cena e quem se juntou em volta.
import { lugares, rua, quadro, por, pessoa, diz, pensa, cronica, ouve, ve, bate, cercar, larga, ajudou, vaiEmbora, turma, hostil, vivosPerto } from './vivos_base.js';

const D = (h, a) => h.sim.dados.vivos[a.tipo];
/** Onde montar: { l, dentro? }. l é o retângulo do quadro. */
function lugar(h, a, e, d) {
  const p = h.palco, L = lugares(h); if (d.onde === 'rua') { const l = rua(h, e, { comp: d.comp, larg: d.larg }); return l && { l }; }
  const tipos = new Set(d.predios); if (d.onde === 'porta') { const l = L.porta(p.s, tipos, { comp: d.comp, larg: d.larg, dmin: Math.max(16, e.dist[0]), dmax: e.dist[1] }); if (l) h.usar(l.pr.id); return l && { l }; }
  const casa = h.casaId(); for (const pr of p.s.embaralhar(p.predios(...e.dist, (q) => tipos.has(q.tipo) && q.id !== casa && !h.usado(q.id) && L.dentroDoMapa(q.x0, q.z0))).slice(0, 8)) { const cs = p.comodos(pr, (c) => c.k === 0 && c.tipo !== 'quintal' && (!d.comodo || c.tipo === d.comodo) && (c.x1 - c.x0) * (c.z1 - c.z0) >= 6); const c = cs.length ? p.s.um(cs) : null, q = c && p.noComodo(c); if (!q || !p.escondido(q.x + 0.5, q.z + 0.5, 0, 14)) continue; h.usar(pr.id); return { l: { x: q.x + 0.5, z: q.z + 0.5, dx: 1, dz: 0, comp: 3, larg: 3, k: 0, pr }, dentro: true }; }
  return null;
}
function comeca(h, a, e) {
  const d = D(h, a), p = h.palco, s = p.s, o = lugar(h, a, e, d); if (!o) return false; const { l } = o, q = quadro(h, a, l); Object.assign(a, { x: Math.round(l.x * 10) / 10, z: Math.round(l.z * 10) / 10, k: 0, dentro: !!o.dentro });
  if (d.carro) { const v = q.carro(s.um(d.carro), 0, 0, s.sino() * 0.5, { amassado: { frente: 0.6, tras: 0, esq: 0, dir: 0 }, pecas: undefined, farol: true, trancado: false }); if (!v) return false; a.v = v.id; q.banco(v, 0, true); a.objs = []; } else { for (const [tipo, u, w, g] of d.pecas) { const ob = q.por(tipo, u, w, g, {}, 1); if (tipo === d.mexe && ob) { por(a, ob); a.x = ob.x + 0.5; a.z = ob.z + 0.5; } } if (!a.objs?.length) return false; }
  q.solto(d.solto.filter(([t]) => h.sim.dados.moveis[t]), 0, 0, o.dentro ? 1.2 : 2.6); a.quem = s.porPeso(d.quem) || 'ninguem'; const [tx, tz] = q.em(1.5, 0.8);
  if (a.quem === 'morto') q.corpo(1.2, -0.8, { traje: d.traje || 'rua', itens: s.embaralhar(d.premio).slice(0, 2) }); else if (a.quem === 'dormente') q.trazer(0.8, 0.8, { estado: 'dormente' }, 160); else if (a.quem === 'dono') { if (!pessoa(h, a, tx, tz, { espera: 600 })) a.quem = 'morto'; } else if (a.quem === 'isca') { const g = pessoa(h, a, ...q.em(-5, 3.5), { espera: 600 }); if (!g) a.quem = 'ninguem'; }
  const n = s.inteiro(...d.cerco); cercar(h, a.x, a.z, n, o.dentro ? 7 : 3, 13, 170, d.traje ? { traje: d.traje } : {}); return true;
}
function passo(h, a, dt) {
  const d = D(h, a), p = h.palco; if (a.calado) return; if (bate(a, 's', dt, d.cada_s)) { p.som(d.som, a.x, a.z, 0, d.alcance); ouve(h, a, d.alcance * 0.85); if (d.fala && h.palco.dist(a.x, a.z) < 26 && bate(a, 'f', d.cada_s, 14)) pensa(h, `${a.tipo}.diz`, 'mundo'); }
  if (bate(a, 'v', dt, 0.8)) { ve(h, a, a.dentro ? 9 : 24, a.x, a.z, 'medo'); if (a.quem === 'dono' && !a.falou) { const g = turma(h, a)[0]; if (g && p.dist(g.x, g.z) < 9) { a.falou = true; diz(h, g, `${a.tipo}.dono`); } } }
}
const TIPO = {
  comeca, passo,
  opcoes: (h, a) => (a.calado ? null : [{ modo: 'desligar', texto: 'desligar', segundos: 2.5, prioridade: 36 }]),
  agir(h, a) {
    const d = D(h, a), p = h.palco, s = p.s; a.calado = true; if (a.v) { const v = h.sim.veiculos.porId(a.v); if (v) { v.buzinaPresa = 0; v.farol = false; } } pensa(h, 'som.desligou', 'mundo', null, true); h.sim.mente.aliviar({ panico: 0.1, estresse: 0.08 }); const [g] = turma(h, a);
    if (!a.pagou) { a.pagou = true; larga(h, a.x, a.z, s.embaralhar(d.premio).slice(0, a.quem === 'ninguem' ? 2 : 1)); }
    if (g && a.quem === 'dono') { diz(h, g, `${a.tipo}.obrigado`); ajudou(h, a, g); vaiEmbora(h, g); } else if (g && a.quem === 'isca') { diz(h, g, 'som.isca'); hostil(h, [g], 'comida'); } a.fim = Math.min(a.fim, h.sim.tempo.minutos + 30);
  },
  /** Parou por conta própria: quem veio pelo som continua lá. */
  fim(h, a) { if (!a.calado && h.palco.ouve(a.x, a.z, D(h, a).alcance * 0.8)) pensa(h, 'som.parou', 'medo'); for (const g of turma(h, a)) if (!g.papel || g.papel.tipo === 'espera') { if (a.quem === 'dono' && !a.calado && vivosPerto(h, g.x, g.z, 6) > 2) { h.virar(g); cronica(h, 'som.cronica_dono', 0.2, { nome: g.nome }); } else vaiEmbora(h, g); } },
};
export const SOM = Object.fromEntries(['paredao', 'sino_capela', 'alarme_loja', 'buzina_morto', 'sirene_turno', 'alto_falante', 'radio_sitio', 'despertador'].map((id) => [id, TIPO]));
