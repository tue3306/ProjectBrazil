// A forma da BR-103 (vias com "br" em data/vias.json): largura da pista, canteiro, acostamento, retorno e quilometragem. Função pura: a geração, o desenho da tinta, o mapa e o rádio leem daqui.
import { alisar } from './terreno.js';
const suave = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
/** Meia largura de uma faixa de rolamento e do acostamento de asfalto, em metros. */
export const FAIXA = 3.5, ACOSTAMENTO = 2, ABERTURA = 10;
/** Metros do começo da linha até o ponto dela mais perto de [x, z]. */
export function sPerto(l, [x, z]) { let m = 0, d = Infinity; for (let i = 0; i < l.xs.length; i++) { const q = (l.xs[i] - x) ** 2 + (l.zs[i] - z) ** 2; if (q < d) { d = q; m = i; } } return l.c[m]; }
const abertas = new WeakMap(), retornosDe = (l) => { let r = abertas.get(l); if (!r) abertas.set(l, (r = (l.via.retornos || []).map((p) => sPerto(l, p)))); return r; };
/** O corte da pista a s metros do começo da via: m = meia pista (com acostamento de asfalto), c = meio canteiro (0 = sem canteiro), b = onde passa a linha branca da beira, n = faixas por sentido, retorno = abertura no canteiro. */
export function forma(l, s) {
  const v = l.via, meia = v.larg / 2; if (!v.canteiro) { const b = Math.min(FAIXA + 0.3, meia - 0.8); return { m: meia, c: 0, b, n: 1, retorno: false, t: 0 }; }
  const [a = 0, z = 0] = v.estreita || []; let t = 1; if (a) t = Math.min(t, suave(s / a)); if (z) t = Math.min(t, suave((l.comprimento - s) / z)); const m = 6.5 + (meia - 6.5) * t, retorno = t > 0.99 && retornosDe(l).some((r) => Math.abs(r - s) < ABERTURA);
  const c = retorno ? 0 : v.canteiro * t < 0.35 ? 0 : v.canteiro * t; return { m, c, b: m - 0.75 - 1.3 * Math.min(1, t + 0.55), n: t > 0.6 ? 2 : 1, retorno, t };
}
const prontas = new WeakMap();
/** As linhas da BR, leves (sem relevo): [{ id, via, xs, zs, c, ang, comprimento }]. */
export function linhasDaBR(dados) {
  const chave = dados.vias; let r = prontas.get(chave); if (r) return r; r = []; for (const [id, via] of Object.entries(chave)) if (via.br) r.push(linhaLeve(id, via)); prontas.set(chave, r); return r;
}
export function linhaLeve(id, via) {
  const { xs, zs } = alisar(via.pontos), n = xs.length, c = new Float64Array(n), ang = new Float64Array(n); for (let i = 0; i < n - 1; i++) { const dx = xs[i + 1] - xs[i], dz = zs[i + 1] - zs[i]; c[i + 1] = c[i] + Math.hypot(dx, dz); ang[i] = Math.atan2(dx, dz); } ang[n - 1] = ang[n - 2]; return { id, via, xs, zs, c, ang, comprimento: c[n - 1] };
}
/** Ponto a s metros do começo, com o rumo passando de um trecho para o outro sem quina. */
export function pontoDa(l, s, lat = 0) {
  s = s < 0 ? 0 : s > l.comprimento ? l.comprimento : s; let a = 0, b = l.c.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (l.c[m] <= s) a = m; else b = m; } const t = (s - l.c[a]) / (l.c[b] - l.c[a] || 1); let dif = l.ang[b] - l.ang[a]; if (dif > Math.PI) dif -= Math.PI * 2; if (dif < -Math.PI) dif += Math.PI * 2; const volta = a > 0 ? (t < 0.5 ? angMeio(l, a, t) : l.ang[a] + dif * (t - 0.5)) : l.ang[a] + dif * Math.max(0, t - 0.5);
  return { x: l.xs[a] + (l.xs[b] - l.xs[a]) * t + Math.cos(volta) * lat, z: l.zs[a] + (l.zs[b] - l.zs[a]) * t - Math.sin(volta) * lat, ang: volta };
}
const angMeio = (l, a, t) => { let d = l.ang[a] - l.ang[a - 1]; if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return l.ang[a] - d * (0.5 - t); };
/** Quanto a via dobra perto de s, em radianos por metro: serve para placa de curva, defensa e faixa contínua. Positivo dobra para o lado +lat. */
export function curvaEm(l, s, vao = 36) { const a = pontoDa(l, s - vao).ang, b = pontoDa(l, s + vao).ang; let d = b - a; if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d / (vao * 2); }

// ---- quilometragem ----------------------------------------------------------------------------------------------
const kms = new WeakMap();
/** A BR inteira, na ordem do quilômetro: [{ l, de, ate, km0, sobe, ramal }], com de e ate em metros da via e sobe = +1 quando o quilômetro cresce junto com s. Lida de balance/rodovia.volta. O primeiro trecho é o ramal do porto; do trevo da serra em diante a estrada dá a volta e fecha no mesmo trevo. */
export function volta(dados) {
  const chave = dados.vias; let r = kms.get(chave); if (r) return r; r = []; const L = Object.fromEntries(linhasDaBR(dados).map((l) => [l.id, l])); let km = 0; r.ramal = 0;
  for (const t of dados['balance/rodovia']?.volta || []) { const l = L[t.via]; if (!l) continue; const a = t.de ? sPerto(l, t.de) : 0, b = t.ate ? sPerto(l, t.ate) : l.comprimento, de = Math.min(a, b), ate = Math.max(a, b), sobe = t.inverte ? -1 : 1; r.push({ l, de, ate, km0: km, sobe, ramal: !!t.ramal }); km += ate - de; if (t.ramal) r.ramal = km; }
  r.total = km; kms.set(chave, r); return r;
}
const trechoDe = (dados, id, s) => volta(dados).find((t) => t.l.id === id && s >= t.de - 0.5 && s <= t.ate + 0.5);
/** Metros desde o quilômetro zero, ou null fora da volta. */
export function kmDe(dados, id, s) { const t = trechoDe(dados, id, s); return t ? t.km0 + (t.sobe > 0 ? s - t.de : t.ate - s) : null; }
/** O contrário: que via e que ponto dela ficam nesse metro da estrada. */
export function noKm(dados, m) { for (const t of volta(dados)) { const q = m - t.km0; if (q >= 0 && q <= t.ate - t.de) return { l: t.l, s: t.sobe > 0 ? t.de + q : t.ate - q, sobe: t.sobe }; } return null; }
/** Metros pela BR do ponto (id, s) até cada cidade de balance/rodovia.cidades, para quem vai no sentido para (+1: s cresce). A estrada é uma volta: sempre se chega. */
export function distancias(dados, id, s, para) {
  const V = volta(dados), t = trechoDe(dados, id, s); if (!t) return []; const aqui = kmDe(dados, id, s), sobe = t.sobe * para, T = V.total - V.ramal, R = V.ramal, r = [];
  for (const [nome, c] of Object.entries(dados['balance/rodovia'].cidades)) { const l = V.find((q) => q.l.id === c.via)?.l; if (!l) continue; const la = kmDe(dados, c.via, sPerto(l, c.em)); if (la === null) continue; let m;
    if (t.ramal) m = sobe < 0 ? (la <= aqui ? aqui - la : Infinity) : la >= aqui ? la - aqui : Infinity; else if (la < R) m = (sobe > 0 ? V.total - aqui : aqui - R) + R - la; else m = (((la - aqui) * sobe) % T + T) % T; if (m < 1e6) r.push({ nome, m }); }
  return r.sort((a, b) => a.m - b.m);
}
