// Por onde passa a linha do cordão: o gás verde que fecha o mapa. Função pura do mapa: a mesma linha em todo mundo daquela versão.
// folga(x, z) = metros até o ar que mata: positivo do lado de dentro, zero na linha, negativo depois dela. A linha nunca chega a menos de recuo_m do fim do mapa,
// ondula, entra mais pelos vales e pelas estradas (o gás é pesado e a estrada é um corredor) e arredonda os cantos: ninguém repara num quadrado.
import { LARGURA, ALTURA_MAPA } from './tabelas.js';
import { versaoDe } from './mapas.js';
import { onda } from './geracao/terreno.js';
import { limitar } from '../core/contas.js';

/** Malha da folga: um ponto a cada 16 m, com a última coluna e a última fileira na beira. */
export const G = 16, GL = LARGURA / G + 1, GA = ALTURA_MAPA / G + 1, LONGE = 900;
const BL = LARGURA / 32, BA = ALTURA_MAPA / 32, FAIXA = LONGE + 330;
/** Metros até a beira de verdade do mapa. Fora dele, negativo. */
export const beira = (x, z) => Math.min(x, LARGURA - x, z, ALTURA_MAPA - z);
/** O mesmo, com o canto arredondado. */
function beiraRedonda(x, z, R) { const a = Math.min(x, LARGURA - x), b = Math.min(z, ALTURA_MAPA - z); return a < R && b < R ? R - Math.hypot(R - a, R - b) : Math.min(a, b); }
/** Distância até um traço de pontos (um ponto só também vale). */
function ateTraco(x, z, P) { let m = Math.hypot(P[0][0] - x, P[0][1] - z); for (let q = 0; q + 1 < P.length; q++) { const [ax, az] = P[q], dx = P[q + 1][0] - ax, dz = P[q + 1][1] - az, t = limitar(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1); m = Math.min(m, Math.hypot(ax + dx * t - x, az + dz * t - z)); } return m; }
const maiorMacio = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; };

export class Linha {
  /** recuos: [{ x, z, r } ou { pontos, r }]: ilhas e corredores de ar bom que a linha contorna (lugar da história; casa: true é casa salva antes do cordão existir). */
  constructor(dados, recuos = []) { const base = traco(dados); this.B = dados['balance/cordao']; this.recuos = []; this.versao = 0; this.campo = recuos.length ? base.slice() : base; this.dono = recuos.length > 0; for (const r of recuos) this.#abrir(r); }
  folga(x, z) {
    const a = limitar(x / G, 0, GL - 1.001), b = limitar(z / G, 0, GA - 1.001), i = Math.floor(a), l = Math.floor(b), u = a - i, v = b - l, c = this.campo, p = l * GL + i; const fora = Math.min(0, beira(x, z));
    return (c[p] * (1 - u) + c[p + 1] * u) * (1 - v) + (c[p + GL] * (1 - u) + c[p + GL + 1] * u) * v + fora;
  }
  /** Direção para dentro (onde a folga cresce), em saida.x e saida.z, com tamanho 1. */
  paraDentro(x, z, saida = { x: 0, z: 0 }) { const p = 12, a = this.folga(x + p, z) - this.folga(x - p, z), b = this.folga(x, z + p) - this.folga(x, z - p), n = Math.hypot(a, b); if (n < 0.01) { const dx = LARGURA / 2 - x, dz = ALTURA_MAPA / 2 - z, m = Math.hypot(dx, dz) || 1; saida.x = dx / m; saida.z = dz / m; } else { saida.x = a / n; saida.z = b / n; } return saida; }
  /** Traz um ponto para dentro até ter pelo menos min metros de folga. Quem já tem fica onde está. */
  puxar(x, z, min) { const d = { x: 0, z: 0 }; for (let i = 0; i < 60; i++) { const f = this.folga(x, z); if (f >= min) break; this.paraDentro(x, z, d); const p = Math.max(6, Math.min(80, min - f)); x = limitar(x + d.x * p, 2, LARGURA - 2); z = limitar(z + d.z * p, 2, ALTURA_MAPA - 2); } return { x, z }; }
  abrir(r) { if (!this.dono) { this.campo = this.campo.slice(); this.dono = true; } this.#abrir(r); this.versao++; }
  /** Dentro do recuo o ar é bom; em volta a linha dá a volta. recuo: { x, z, r } ou { pontos: [[x, z], ...], r }. Perto da beira de verdade ela fica colada no fim do mapa. */
  #abrir(q) {
    const P = q.pontos || [[q.x, q.z]], gas = this.B.faixa.gas_m, /* a linha nunca chega a menos de recuo_m do fim do mapa; só para salvar a casa de alguém ela chega */ fim = q.casa ? this.B.linha.fim_da_casa_m : this.B.linha.recuo_m, sobe = q.casa ? 7 : 1, R = q.r + gas + 90, c = this.campo; let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; this.recuos.push(q); for (const [x, z] of P) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    for (let l = Math.max(0, Math.floor((z0 - R) / G)); l <= Math.min(GA - 1, Math.ceil((z1 + R) / G)); l++) for (let i = Math.max(0, Math.floor((x0 - R) / G)); i <= Math.min(GL - 1, Math.ceil((x1 + R) / G)); i++) {
      const px = i * G, pz = l * G, d = ateTraco(px, pz, P); if (d > R) continue; const quer = Math.min(q.r + gas + 12 - d, (beira(px, pz) - fim) * sobe), p = l * GL + i; if (quer > c[p] - 40) c[p] = maiorMacio(c[p], quer, 40);
    }
  }
}
const tracos = new WeakMap();
/** A malha da linha para estes dados (uma vez só por versão do mapa). */
export function traco(dados) {
  const chave = dados.vias || dados; let c = tracos.get(chave); if (c) return c; const B = dados['balance/cordao'].linha; c = new Float32Array(GL * GA).fill(LONGE); const fundo = baixadas(dados.blocos?.relevo), vias = new Float32Array(GL * GA); rasgar(vias, dados, B);
  for (let l = 0; l < GA; l++) for (let i = 0; i < GL; i++) {
    const x = i * G, z = l * G; if (Math.min(x, LARGURA - x, z, ALTURA_MAPA - z) > FAIXA) { i = Math.max(i, Math.floor((LARGURA - FAIXA) / G) - 1); continue; } const p = l * GL + i, b = beiraRedonda(x, z, B.canto_m); if (b - B.recuo_m > LONGE + 260) continue;
    let s = vias[p] * B.via_m + fundo[Math.min(BA - 1, z >> 5) * BL + Math.min(BL - 1, x >> 5)] * B.vale_m, n = 0; for (const [comp, alt] of B.ondas) s += alt * onda(x / comp + 3.7 * ++n, z / comp + 1.3 * n, 7411 + n * 97); c[p] = Math.min(LONGE, b - B.recuo_m - Math.max(0, s));
  } amaciar(c); tracos.set(chave, c); return c;
}
/** Quanto cada bloco de 32 m é baixada em relação à volta: -0,5 no alto a 1 no fundo do vale. */
function baixadas(relevo) {
  const h = new Uint8Array(BL * BA), f = new Float32Array(BL * BA); if (!relevo) return f; for (let z = 0; z < BA; z++) for (let x = 0; x < BL; x++) h[z * BL + x] = parseInt(relevo[z]?.[x] ?? '0', 36) || 0;
  for (let z = 0; z < BA; z++) for (let x = 0; x < BL; x++) { if (Math.min(x, BL - 1 - x, z, BA - 1 - z) > 40) continue; let m = 0, n = 0; for (let b = -5; b <= 5; b += 5) for (let a = -5; a <= 5; a += 5) { const q = z + b, p = x + a; if (q < 0 || p < 0 || q >= BA || p >= BL) continue; m += h[q * BL + p]; n++; } f[z * BL + x] = limitar((m / n - h[z * BL + x]) * 0.33, -0.5, 1); } return f;
}
/** Uma passada de média: tira o degrau do relevo em blocos sem mexer na forma. */
function amaciar(c) { const f = c.slice(); for (let l = 1; l < GA - 1; l++) for (let i = 1; i < GL - 1; i++) { const p = l * GL + i; if (f[p] >= LONGE) continue; c[p] = (f[p] * 4 + f[p - 1] + f[p + 1] + f[p - GL] + f[p + GL]) / 8; } }
function rasgar(m, dados, B) {
  const R = B.via_larga_m * 2; for (const v of Object.values(dados.vias || {})) { const P = v?.pontos; if (!Array.isArray(P)) continue; for (let q = 0; q + 1 < P.length; q++) { const [ax, az] = P[q], [bx, bz] = P[q + 1], dx = bx - ax, dz = bz - az, n = dx * dx + dz * dz || 1; if (Math.min(beira(ax, az), beira(bx, bz)) > 460) continue;
    for (let l = Math.max(0, Math.floor((Math.min(az, bz) - R) / G)); l <= Math.min(GA - 1, Math.ceil((Math.max(az, bz) + R) / G)); l++) for (let i = Math.max(0, Math.floor((Math.min(ax, bx) - R) / G)); i <= Math.min(GL - 1, Math.ceil((Math.max(ax, bx) + R) / G)); i++) { const x = i * G - ax, z = l * G - az, t = limitar((x * dx + z * dz) / n, 0, 1), d = Math.hypot(x - dx * t, z - dz * t); if (d < R) { const f = Math.exp(-((d / B.via_larga_m) ** 2)); if (f > m[l * GL + i]) m[l * GL + i] = f; } } } }
}
const linhas = new WeakMap();
const daHistoria = (dados) => dados['balance/cordao'].recuos || [];
/** Mundo sem cordão: mapa antigo, pátio de prova, mapa pequeno. O ar é bom em todo lugar. */
export const SEM_LINHA = Object.freeze({ campo: null, versao: 0, recuos: Object.freeze([]), folga: () => LONGE, paraDentro: (x, z, s = { x: 0, z: 0 }) => { s.x = 0; s.z = 0; return s; }, puxar: (x, z) => ({ x, z }), abrir: () => {} });
/** A linha de fábrica do mapa 2, já dando a volta nos lugares da história. É a que a geração usa. O mapa 1 não tem cordão. */
export function linhaDoMapa(dados) { if (versaoDe(dados) < 2) return SEM_LINHA; const chave = dados.vias || dados; let l = linhas.get(chave); if (!l) linhas.set(chave, (l = new Linha(dados, daHistoria(dados)))); return l; }
/** Uma linha só desta partida: a de fábrica e mais os recuos dela. */
export const linhaDaPartida = (dados, recuos = []) => new Linha(dados, [...daHistoria(dados), ...recuos]);
