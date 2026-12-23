// A tinta da BR-103: faixa branca da beira, tracejada, dupla amarela, seta, zebra e tachão. Não vem da grade de um metro: segue a linha da estrada, por isso a curva sai lisa.
// O que o corpo pisa continua sendo a grade; aqui só entra desenho, meio centímetro acima do asfalto, e só onde ainda há asfalto embaixo.
import { linhasDaBR, linhaLeve, forma, pontoDa, curvaEm } from '../world/geracao/rodovia_forma.js';
import { PISO_VISUAL } from './chao_cores.js';
import { CHAO, lin, mescla } from './caneta.js';
import { B, S, acaso, onda } from './chao_bloco.js';
const BRANCA = lin('#b4b1a5'), AMARELA = lin('#bd8f2c'), PRETA = lin('#4a4a4b'), GATO_B = lin('#d6d8d2'), GATO_A = lin('#e0ac3a');
const indices = new WeakMap(), chave = (x, z) => x * 4096 + z;
/** Que pedaços de que via passam por cada bloco de 32 m. Uma conta só por mapa. */
function indice(dados) {
  let r = indices.get(dados.vias); if (r) return r; r = { br: new Map(), outras: new Map() }; const por = (m, l, larga) => { for (let i = 0; i < l.xs.length; i++) { const x = l.xs[i], z = l.zs[i]; for (let b = Math.floor((z - larga) / B); b <= Math.floor((z + larga) / B); b++) for (let a = Math.floor((x - larga) / B); a <= Math.floor((x + larga) / B); a++) { const c = chave(a, b); let g = m.get(c); if (!g) m.set(c, (g = new Map())); const q = g.get(l); if (!q) g.set(l, [l.c[i] - 7, l.c[i] + 7]); else { q[0] = Math.min(q[0], l.c[i] - 7); q[1] = Math.max(q[1], l.c[i] + 7); } } } };
  const br = linhasDaBR(dados); for (const l of br) por(r.br, l, l.via.larg / 2 + 8); if (br.length) for (const [id, via] of Object.entries(dados.vias)) { if (via.tipo === 'trilho') continue; por(r.outras, br.find((l) => l.id === id) || linhaLeve(id, via), via.larg / 2 + 10); } indices.set(dados.vias, r); return r;
}
const noOutro = (l, m) => (l.via.viadutos || []).some((v) => v.sobre === m.id) || (m.via.viadutos || []).some((v) => v.sobre === l.id); // passa por cima ou por baixo: não há cruzamento
/** Metros do ponto até o eixo da via m. */
function ate(m, x, z) { let d = 1e9; for (let i = 0; i < m.xs.length - 1; i++) { const ax = m.xs[i], az = m.zs[i]; if (Math.abs(ax - x) + Math.abs(az - z) > 60) continue; const dx = m.xs[i + 1] - ax, dz = m.zs[i + 1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); d = Math.min(d, Math.hypot(ax + dx * t - x, az + dz * t - z)); } return d; }

export function tintaDaRodovia(bl, pen) {
  const dados = bl.sim.dados; if (!dados.vias) return; const I = indice(dados), meus = I.br.get(chave(bl.bx, bl.bz)); if (!meus) return; const outras = [...(I.outras.get(chave(bl.bx, bl.bz))?.keys() || [])];
  const dentro = (x, z) => x >= bl.x0 && z >= bl.z0 && x < bl.x0 + B && z < bl.z0 + B;
  /** Camada de asfalto nesta célula: o tabuleiro quando a via passa por cima, senão o chão ou o túnel. */
  const camada = (x, z, alto) => { const i = bl.i(Math.floor(x) - bl.x0, Math.floor(z) - bl.z0); let r = null; for (const k of bl.ks) { const c = bl.cam[k]; if (Number.isNaN(c.h[i]) || !PISO_VISUAL[c.p[i]].rua) continue; if (r === null || (alto ? k > r : Math.abs(k) < Math.abs(r))) r = k; } return r; };
  const altura = (x, z, k, reserva) => { const c = bl.cam[k]; if (k !== 0) { const h = c.h[bl.i(Math.floor(x) - bl.x0, Math.floor(z) - bl.z0)]; return Number.isNaN(h) ? reserva : h; } const a = x - bl.x0 - 0.5, b = z - bl.z0 - 0.5, i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, h = (p, q) => { const y = c.h[bl.i(p, q)]; return Number.isNaN(y) || Math.abs(y - reserva) > 0.6 ? reserva : y; }; return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; };
  for (const [l, [de, ate1]] of meus) {
    const s0 = Math.max(0, Math.floor(de)), s1 = Math.min(l.comprimento, ate1), vizinhas = outras.filter((m) => m !== l && !noOutro(l, m)); const vence = (m) => m.via.br && (m.via.prioridade > l.via.prioridade || (m.via.prioridade === l.via.prioridade && m.id > l.id));
    const coberta = (x, z) => vizinhas.some((m) => vence(m) && ate(m, x, z) < m.via.larg / 2 - 0.4), aberta = (x, z) => vizinhas.some((m) => ate(m, x, z) < m.via.larg / 2 + 0.2); const emCima = (s) => (l.via.viadutos || []).length || (l.via.pontes || []).length;
    /** Um traço pintado de s=a até s=b, a lat metros do eixo, com w de largura. */
    const risco = (a, b, lat, w, cor, vivo = 1) => {
      const p = pontoDa(l, (a + b) / 2, lat); if (!dentro(p.x, p.z)) return; const k = camada(p.x, p.z, emCima(a)); if (k === null || (k === 1 && bl.tombo?.(bl.i(Math.floor(p.x) - bl.x0, Math.floor(p.z) - bl.z0)))) return; if (coberta(p.x, p.z)) return; const gasto = onda(p.x / 5, p.z / 5, 91), falha = acaso(Math.floor(a * 2), Math.round(lat * 10), 92); if (falha > 0.965 || gasto > 0.9) return;
      const hc = bl.cam[k].h[bl.i(Math.floor(p.x) - bl.x0, Math.floor(p.z) - bl.z0)], q = [pontoDa(l, a, lat - w / 2), pontoDa(l, a, lat + w / 2), pontoDa(l, b, lat + w / 2), pontoDa(l, b, lat - w / 2)], alto = k ? Math.max(...q.map((e) => altura(e.x, e.z, k, hc))) : 0; const c = mescla(cor, PRETA, Math.min(0.75, Math.max(0.06, gasto * 0.62 - 0.06 + (1 - vivo)))); pen.tipo = 1 | CHAO; pen.solo = 0; pen.semMancha(); pen.usar('asfalto', c.map((v) => v * (0.9 + falha * 0.16)), 0.72);
      pen.face(...q.map((e) => [e.x - bl.x0, (k ? alto : altura(e.x, e.z, k, hc)) + 0.014, e.z - bl.z0]), [0, 1, 0]);
    };
    const tachao = (s, lat, cor) => { const p = pontoDa(l, s, lat); if (!dentro(p.x, p.z) || acaso(Math.floor(s), Math.round(lat), 94) < 0.18) return; const k = camada(p.x, p.z, emCima(s)); if (k === null || coberta(p.x, p.z) || aberta(p.x, p.z)) return; const y = altura(p.x, p.z, k, bl.cam[k].h[bl.i(Math.floor(p.x) - bl.x0, Math.floor(p.z) - bl.z0)]), x = p.x - bl.x0, z = p.z - bl.z0; pen.tipo = 1; pen.semMancha(); pen.usar('plastico', cor, 0.3, 0, 0.05); pen.caixa(x - 0.07, y - 0.02, z - 0.07, x + 0.07, y + 0.035, z + 0.07, 'cnlso'); };
    for (let s = s0; s < s1; s += 1) {
      const f = forma(l, s + 0.5), dobra = Math.abs(curvaEm(l, s, 30)); const meio = pontoDa(l, s + 0.5); if (Math.abs(meio.x - bl.x0 - 16) > 46 || Math.abs(meio.z - bl.z0 - 16) > 46) continue; const ciclo = ((Math.floor(s) % 12) + 12) % 12;
      for (const lado of [-1, 1]) { const e = pontoDa(l, s + 0.5, lado * (f.b + 1.9)); if (!aberta(e.x, e.z)) risco(s, s + 1, lado * f.b, 0.15, BRANCA); else if (ciclo % 4 < 2) risco(s, s + 1, lado * f.b, 0.15, BRANCA); // na boca de uma saída a linha da beira vira tracejada
        if (f.c > 0) risco(s, s + 1, lado * (f.c + 0.32), 0.13, AMARELA); else if (f.retorno && ciclo % 2) risco(s, s + 1, lado * 0.9, 0.5, AMARELA, 0.8);
        if (f.n === 2 && ciclo < 4) risco(s, s + 1, lado * (f.c + (f.b - f.c + 0.3) / 2), 0.14, BRANCA); if (f.n === 2 && ciclo === 8) tachao(s, lado * (f.c + (f.b - f.c + 0.3) / 2), GATO_B); if (ciclo === 8 && Math.floor(s) % 24 === 8) tachao(s, lado * (f.b + 0.2), GATO_B); }
      if (f.c === 0 && !f.retorno) { if (dobra > 1 / 520 || l.via.canteiro) { risco(s, s + 1, -0.15, 0.11, AMARELA); risco(s, s + 1, 0.15, 0.11, AMARELA); } else if (ciclo < 4) risco(s, s + 1, 0, 0.13, AMARELA); if (ciclo === 8) tachao(s, 0, GATO_A); }
    }
  }
}
