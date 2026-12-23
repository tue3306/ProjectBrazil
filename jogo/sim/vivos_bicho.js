// Família dos bichos: o animal chega antes da notícia. Cavalo sem dono, boiada estourada, matilha, papagaio que repete, revoada que avisa.
import { anguloPara } from '../core/contas.js';
import { PAREDE } from '../world/tabelas.js';
import { fazer } from '../actors/animais_atos.js';
import { lugares, rua, quadro, por, bicho, pensa, cronica, ouve, ve, bate, cercar, larga, contou, dica, dar, falta } from './vivos_base.js';
import { VERDE } from './cenarios_lugar.js';

const bichos = (h, a) => (a.bichos || []).map((id) => bicho(h, id)).filter((b) => b?.vivo);
const novo = (h, a, tipo, x, z, extra = {}) => { const b = h.palco.livre(x, z, 0) ? h.palco.bicho(tipo, x, z, extra) : null; if (b) (a.bichos ??= []).push(b.id); return b; };
const corre = (h, b, x, z, ritmo = 'correr') => { b.perigo = null; b.tPensa = 2.2; fazer(h.sim.animais, b, 'fugindo', { x, z, k: 0, ritmo, perto: 3, ate: 30 }); };

export const BICHO = {
  /** Cavalo selado, sangue na sela, sem ninguém em cima. O rastro volta até o dono. */
  cavalo_sela: {
    comeca(h, a, e) {
      const p = h.palco, s = p.s, l = rua(h, e, { comp: 8, larg: 5, terra: true }) || lugares(h).chao(s, VERDE, { comp: 8, larg: 6, dmin: e.dist[0], dmax: e.dist[1], rumo: h.sim.cenarios.rumo }); if (!l) return false; const b = novo(h, a, 'cavalo', l.x, l.z, { manso: 0.55, sela: true, coleira: true, sede: 0.8, fome: 0.7, medo: 0.4 }); if (!b) return false; b.aparencia.sangue = 0.7; b.sangrou = true;
      const j = h.sim.jogador, g = Math.atan2(l.x - j.x, l.z - j.z) + s.sino() * 0.8; let fx = l.x, fz = l.z; for (let d = 5; d < 46; d += 3) { const x = l.x + Math.sin(g) * d, z = l.z + Math.cos(g) * d; if (!p.livre(x, z, 0)) continue; fx = x; fz = z; p.por(s.chance(0.6) ? 'poca_sangue' : 'pegadas', x, z, 0, s.inteiro(0, 3)); }
      const o = p.corpo(fx, fz, 0, { traje: 'roca', itens: p.itens(s.embaralhar([['facao'], ['corda'], ['garrafa_agua'], ['fumo_corda'], ['rapadura', 2], ['chave'], ['mapa_bairro'], ['cartucho', 4]]).slice(0, 4)) }); Object.assign(a, { x: l.x, z: l.z, fx, fz, corpo: o?.id, k: 0 }); return true;
    },
    passo(h, a, dt) { if (!bate(a, 'v', dt, 1)) return; const [b] = bichos(h, a); if (b) { a.x = b.x; a.z = b.z; if (bate(a, 's', 1, 9)) h.palco.som('relincho', b.x, b.z, 0, 48); ouve(h, a, 50, b.x, b.z, 'mundo'); ve(h, a, 24, b.x, b.z); } if (a.viu && !a.achou && h.palco.dist(a.fx, a.fz) < 6) { a.achou = true; pensa(h, 'cavalo_sela.dono', 'triste'); cronica(h, 'cavalo_sela.cronica', 0.3); } },
  },
  /** Boiada estourada: atravessa tudo, derruba quem estiver na frente, dos dois lados. */
  boiada: {
    comeca(h, a, e) {
      const p = h.palco, s = p.s, j = h.sim.jogador, L = lugares(h); for (let i = 0; i < 30; i++) { const g = s.n() * 6.283, d = s.entre(...e.dist), x = j.x + Math.sin(g) * d, z = j.z + Math.cos(g) * d; if (!h.sim.mundo.pronto(x, z) || !L.dentroDoMapa(x, z) || !p.livre(x, z, 0) || !p.aoAr(x, z) || !p.escondido(x, z, 0, 22)) continue; const lado = s.chance(0.5) ? 1 : -1, px = j.x + Math.cos(g) * lado * s.entre(5, 12), pz = j.z - Math.sin(g) * lado * s.entre(5, 12), v = Math.hypot(px - x, pz - z), ux = (px - x) / v, uz = (pz - z) / v; a.bichos = []; const n = s.inteiro(7, 12); for (let q = 0; q < n * 2 && a.bichos.length < n; q++) novo(h, a, s.chance(0.85) ? 'vaca' : 'cavalo', x + s.sino() * 5, z + s.sino() * 5, { medo: 0.9 }); if (a.bichos.length < 4) { for (const b of bichos(h, a)) h.sim.animais.tirar(b); a.bichos = []; continue; } Object.assign(a, { x, z, ux, uz, k: 0 }); return true; } return false;
    },
    passo(h, a, dt) {
      const p = h.palco, { sim } = h, j = sim.jogador; if (!bate(a, 'p', dt, 0.35)) return; const l = bichos(h, a); if (!l.length) return void (a.fim = 0); let mx = 0, mz = 0; for (const b of l) { mx += b.x; mz += b.z; if (!b.faz || b.estado !== 'fugindo' || bate(a, `c${b.id}`, 0.35, 2)) corre(h, b, b.x + a.ux * 26 + p.s.sino() * 4, b.z + a.uz * 26 + p.s.sino() * 4); if (b.vel < 2) continue; for (const s of sim.serenados.perto(b.x, b.z, 1, 0)) if (s.estado !== 'caido') sim.serenados.derrubar(s, 4, a.ux * 3, a.uz * 3); if (!a.pisou && j.vivo && !j.veiculo && j.k === 0 && Math.hypot(j.x - b.x, j.z - b.z) < 0.95) { a.pisou = true; sim.saude.ferir(j, { parte: p.s.um(['costas', 'torax', 'perna_d']), tipo: 'contusao', gravidade: 0.4, origem: 'queda' }); pensa(h, 'boiada.pisou', 'dor', null, true); } for (let k = 0; k < 4; k++) if (sim.mundo.parede(Math.floor(b.x), Math.floor(b.z), 0, k) === PAREDE.cerca) { sim.mundo.mudarParede(Math.floor(b.x), Math.floor(b.z), 0, k, 'nada'); p.som('quebra_madeira', b.x, b.z, 0, 24); } }
      a.x = mx / l.length; a.z = mz / l.length; if (bate(a, 's', 0.35, 0.9)) p.som('casco', a.x, a.z, 0, 70); if (bate(a, 'm', 0.35, 3)) p.som('mugido', a.x, a.z, 0, 75); ouve(h, a, 75); ve(h, a, 24, a.x, a.z, 'medo'); a.andou = (a.andou || 0) + 0.35; if (a.andou > 24) a.fim = 0;
    },
    fim(h, a) { const l = bichos(h, a); if (l.length > 3) { const b = l[0]; b.manco = 0.9; b.sangra = 0.2; } if (a.viu) { pensa(h, 'boiada.passou', 'mundo'); cronica(h, 'boiada.cronica', 0.25); } },
  },
  /** Quatro ou cinco magros, de longe, na mesma velocidade que você. Comida jogada compra a rua. */
  matilha_segue: {
    pode: (h) => (h.sim.opcoes.matilha ?? 1) > 0,
    comeca(h, a, e) { const p = h.palco, s = p.s, q = p.naRua(...e.dist) || p.ponto(...e.dist, (x, z) => p.aoAr(x, z)); if (!q || !lugares(h).dentroDoMapa(q.x, q.z)) return false; const n = s.inteiro(4, 6); for (let i = 0; i < n; i++) novo(h, a, s.chance(0.5) ? 'cachorro_preto' : 'cachorro_caramelo', q.x + s.sino() * 3, q.z + s.sino() * 3, { fome: 0.92, corpo: 0.3, confianca: 0, medo: 0 }); if ((a.bichos?.length || 0) < 3) return false; Object.assign(a, { x: q.x, z: q.z, k: 0, raiva: 0 }); return true; },
    passo(h, a, dt) {
      if (!bate(a, 'p', dt, 1)) return; const p = h.palco, { sim } = h, j = sim.jogador, l = bichos(h, a); if (l.length < 2 || !j.vivo) return void (a.fim = 0); a.x = l[0].x; a.z = l[0].z; const d = p.dist(a.x, a.z); if (bate(a, 's', 1, 11)) p.som('rosnado', a.x, a.z, 0, 24); ouve(h, a, 24); ve(h, a, 20, a.x, a.z, 'medo'); if (a.solto) return;
      for (const b of l) { if (b.estado === 'comendo') { a.raiva = 0; a.comeu = (a.comeu || 0) + 1; continue; } if (j.veiculo || j.k !== 0) continue; const D = Math.hypot(b.x - j.x, b.z - j.z), g = anguloPara(b.x - j.x, b.z - j.z), r = a.raiva > 55 ? 2 : 11; if (D > r + 3) { b.tPensa = 1.4; fazer(sim.animais, b, 'andando', { x: j.x + Math.sin(g) * r, z: j.z + Math.cos(g) * r, k: 0, ritmo: D > 20 ? 'correr' : 'trotar', perto: 1.5, ate: 6 }); } }
      if (d < 16) a.raiva += j.agachado ? 0.4 : j.vel > 3 ? 2 : 1; if (a.raiva > 55 && !a.foi) { a.foi = true; pensa(h, 'matilha_segue.bote', 'medo', null, true); for (const b of l) { b.matilha = `mv${a.id}`; b.fome = 1; } a.solto = true; } if (a.comeu > 3) { a.solto = true; pensa(h, 'matilha_segue.comeu', 'mundo'); a.fim = Math.min(a.fim, sim.tempo.minutos + 5); }
    },
  },
  /** Papagaio solto que ainda repete a casa inteira. Uma das frases serve para alguma coisa. */
  papagaio: {
    comeca(h, a, e) {
      const p = h.palco, s = p.s, l = lugares(h).porta(s, new Set(['casa_simples', 'casa_media', 'sobrado', 'casa_sitio', 'casa_morro', 'sobrado_colonial']), { comp: 5, larg: 5, dmin: Math.max(16, e.dist[0]), dmax: e.dist[1] }); if (!l) return false; h.usar(l.pr.id); const q = quadro(h, a, l), o = q.por('caixa_papelao', 1.2, 1.3, 0, {}, 1); if (!o) return false; por(a, o); Object.assign(a, { x: o.x + 0.5, z: o.z + 0.5, k: 0, pr: l.pr.id, n: 0 }); q.solto([['lixo_solto', 2]], 0, 0, 2); return true;
    },
    passo(h, a, dt) { const p = h.palco; if (a.foi) return; if (bate(a, 's', dt, 12)) p.som('grasnado', a.x, a.z, 0, 34); ouve(h, a, 34, a.x, a.z, 'mundo'); if (bate(a, 'f', dt, 9) && p.dist(a.x, a.z) < 13) { a.n++; pensa(h, 'papagaio.diz', 'mundo'); if (a.n === 3 && !a.contou) { a.contou = true; const d = dica(h, ['mercadinho', 'farmacia', 'bar', 'padaria', 'casa_media', 'casa_simples', 'armazem'], 25, 170); if (d) { contou(h, 'papagaio.nota', d.x, d.z); pensa(h, 'papagaio.dica', 'mundo', { rumo: p.direcao(d.x, d.z) }, true); d.pr && h.usar(d.pr.id); larga(h, d.x, d.z, [['dinheiro', 2]]); } } } },
    opcoes: (h, a) => (a.foi ? null : [{ modo: 'dar_comida', motivo: falta(h, 'comida'), segundos: 1.5 }, { modo: 'soltar', segundos: 2 }, { modo: 'calar', segundos: 1.5 }]),
    agir(h, a, modo) { if (modo === 'dar_comida') { dar(h, null, 'comida'); a.n = 2; pensa(h, 'papagaio.comeu', 'mundo', null, true); return; } a.foi = true; pensa(h, `papagaio.${modo}`, modo === 'soltar' ? 'mundo' : 'triste', null, true); if (modo === 'soltar') h.sim.mente.aliviar({ tristeza: 0.08 }); a.fim = 0; },
  },
  /** Os pássaros sabem primeiro. Meio minuto depois vem o que os espantou. */
  revoada: {
    comeca(h, a, e) { const p = h.palco, j = h.sim.jogador, g = p.s.n() * 6.283, d = p.s.entre(...e.dist); Object.assign(a, { x: j.x + Math.sin(g) * d, z: j.z + Math.cos(g) * d, k: 0, conta: p.s.entre(22, 36) }); if (!h.sim.mundo.pronto(a.x, a.z)) return false; p.som('grasnado', a.x, a.z, 0, 110); for (let i = 0; i < 5; i++) { const u = a.x + p.s.sino() * 6, w = a.z + p.s.sino() * 6; if (p.escondido(u, w, 0, 14)) h.sim.animais.criar('garca', { x: u, z: w, k: 0, voando: true, medo: 1 }); } pensa(h, 'revoada.ve', 'medo', { rumo: p.direcao(a.x, a.z) }, true); a.viu = true; return true; },
    passo(h, a, dt) { if (a.veio) return; if (bate(a, 's', dt, 6)) h.palco.som('grasnado', a.x, a.z, 0, 70); if ((a.conta -= dt) > 0) return; a.veio = true; const j = h.sim.jogador, l = cercar(h, a.x, a.z, h.palco.s.inteiro(4, 8), 0, 9, 260); for (const s of l) { s.mem.vale = true; s.mem.x = a.x + (j.x - a.x) * 1.6; s.mem.z = a.z + (j.z - a.z) * 1.6; s.mem.k = 0; s.mem.t = h.sim.segundos; s.mem.origem = 'som:passo'; } if (l.length) pensa(h, 'revoada.veio', 'medo', { rumo: h.palco.direcao(a.x, a.z) }); },
  },
  /** Família inteira atravessando a rua, sem pressa. Nada de errado acontece. */
  capivaras: {
    comeca(h, a, e) { const p = h.palco, s = p.s, l = rua(h, e, { comp: 7, larg: 5, terra: true }); if (!l) return false; const n = s.inteiro(4, 7); for (let i = 0; i < n; i++) novo(h, a, 'capivara', l.x - l.dz * (-3 - i * 0.9), l.z + l.dx * (-3 - i * 0.9), { porte: i > 2 ? 0.45 : 1, medo: 0 }); if ((a.bichos?.length || 0) < 3) return false; Object.assign(a, { x: l.x, z: l.z, vx: l.x + l.dz * -14, vz: l.z + l.dx * 14, k: 0 }); return true; },
    passo(h, a, dt) { if (!bate(a, 'p', dt, 2)) return; const l = bichos(h, a); if (!l.length) return void (a.fim = 0); a.x = l[0].x; a.z = l[0].z; const ja = ve(h, a, 24, a.x, a.z); if (ja) h.sim.mente.aliviar({ estresse: 0.12, tristeza: 0.08, panico: 0.05 }); if (h.palco.dist(a.x, a.z) < 30) for (const [i, b] of l.entries()) if (b.estado !== 'fugindo') { b.tPensa = 2.4; fazer(h.sim.animais, b, 'andando', { x: a.vx + i * 0.8, z: a.vz + i * 0.5, k: 0, ritmo: 'andar', perto: 1, ate: 12 }); } },
  },
};
