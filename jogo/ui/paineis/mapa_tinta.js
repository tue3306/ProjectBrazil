// O mapa pintado: aguada e nanquim feitos na hora a partir de assets/mapa, só no pedaço que a pessoa conhece.
// chao: folha inteira a 4 m por ponto. planta: quadra por quadra a 0,5 m por ponto, com casa, rua e árvore de verdade.
import { TAM, BLOCO, LARGURA, ALTURA_MAPA, PISOS, REGIOES } from '../../world/tabelas.js';
import { sorte } from './tinta.js';
import { completar, L, A } from '../../world/geracao/desenho.js';
export { L, A };
export const ESC = 4, BX = LARGURA / BLOCO, BZ = ALTURA_MAPA / BLOCO;
const R = Object.fromEntries(REGIOES.map((n, i) => [n, i]));
/** Aguada de cada região: cor sobre papel velho. */
const AGUADA = { agua: [92, 112, 112], cerrado: [176, 146, 88], superquadras: [170, 158, 128], esplanada: [196, 180, 144], cidade_satelite: [168, 116, 78], sol_da_chapada: [168, 98, 66], minas_vila: [186, 172, 146], minas_mina: [138, 84, 62], minas_favela: [170, 128, 96], garoa_centro: [146, 142, 140], garoa_fabril: [150, 116, 100], garoa_periferia: [164, 112, 88], serra_mata: [92, 104, 68], suburbio: [150, 142, 104], centro_porto: [138, 122, 112], orla: [204, 178, 128], morro_da_alvorada: [160, 84, 60], rural: [142, 140, 78] };
const CORES = REGIOES.map((n) => AGUADA[n]);
const h2 = (a, b) => { let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const onda = (x, z) => { const x0 = Math.floor(x), z0 = Math.floor(z), u = x - x0, v = z - z0, a = h2(x0, z0), b = h2(x0 + 1, z0), c = h2(x0, z0 + 1), d = h2(x0 + 1, z0 + 1), p = u * u * (3 - 2 * u), q = v * v * (3 - 2 * v); return a + (b - a) * p + (c - a) * q + (a - b - c + d) * p * q; };
const tela = (l, a) => { const c = document.createElement('canvas'); c.width = l; c.height = a; return c; };
const respiro = () => new Promise((r) => setTimeout(r, 0));

let mapas = null, folha = null;
/** Altura e regiões do mapa desenhado, lidas uma vez. */
export async function lerMapas() { return (mapas ??= (async () => { const ler = async (n) => { const r = await fetch(`/assets/mapa/${n}.bin`); if (!r.ok) throw new Error(`mapa ${n}: ${r.status}`); return r.arrayBuffer(); }; const [a, g] = await Promise.all([ler('altura'), ler('regioes')]); return { altura: new Uint16Array(a), regioes: new Uint8Array(g) }; })().catch((e) => { mapas = null; throw e; })); }

/** Pinta a folha inteira em fatias, para não travar o quadro. aoAndar() a cada fatia. versao: a do mapa em que o mundo nasceu. */
export function pintarFolha(aoAndar = () => {}, versao) {
  if (folha?.versao === versao) return folha; const c = tela(L, A), g = c.getContext('2d'); const eu = (folha = { canvas: c, pronta: false, versao });
  (async () => {
    const { altura, regioes: reg } = completar(await lerMapas(), versao); const h = (x, z) => altura[(z < 0 ? 0 : z >= A ? A - 1 : z) * L + (x < 0 ? 0 : x >= L ? L - 1 : x)] * (120 / 65535);
    // distância da água até a margem, para as linhas de onda do nanquim
    const praia = new Uint8Array(L * A).fill(30); for (let i = 0; i < reg.length; i++) if (reg[i]) praia[i] = 0;
    for (let z = 0; z < A; z++) for (let x = 0; x < L; x++) { const i = z * L + x; if (!praia[i]) continue; praia[i] = Math.min(praia[i], (x ? praia[i - 1] : 30) + 1, (z ? praia[i - L] : 30) + 1); } for (let z = A - 1; z >= 0; z--) for (let x = L - 1; x >= 0; x--) { const i = z * L + x; if (!praia[i]) continue; praia[i] = Math.min(praia[i], (x < L - 1 ? praia[i + 1] : 30) + 1, (z < A - 1 ? praia[i + L] : 30) + 1); }
    const FAIXA = 48; for (let z0 = 0; z0 < A; z0 += FAIXA) {
      const n = Math.min(FAIXA, A - z0), im = g.createImageData(L, n), d = im.data;
      for (let z = z0; z < z0 + n; z++) for (let x = 0; x < L; x++) {
        const i = z * L + x, r = reg[i], o = ((z - z0) * L + x) * 4; const c0 = CORES[r] || CORES[1]; const m1 = onda(x / 34, z / 34), m2 = onda(x / 9 + 50, z / 9), gr = h2(x, z); let cr = c0[0], cg = c0[1], cb = c0[2]; let t = 0.86 + m1 * 0.22 + (m2 - 0.5) * 0.1 + (gr - 0.5) * 0.05;
        if (!r) { const p = praia[i]; t -= Math.min(0.22, p * 0.009); if (p === 1) t *= 0.42; else if (p === 5 || p === 10 || p === 16) t *= 0.78 + (m2 > 0.62 ? 0.2 : 0); else if (p > 18 && ((z + Math.round(Math.sin(x / 7 + m1 * 9) * 1.6)) % 19 === 0) && m2 > 0.55) t *= 0.76; }
        else {
          const a = h(x, z), luz = (h(x + 1, z) - h(x - 1, z)) * 0.55 + (h(x, z + 1) - h(x, z - 1)) * 0.7; t += Math.max(-0.34, Math.min(0.2, -luz * 0.05)); const deg = Math.floor(a / 10), v = Math.floor(h(x + 1, z) / 10) !== deg || Math.floor(h(x, z + 1) / 10) !== deg; if (v) t *= r === R.superquadras || r === R.esplanada ? 0.93 : 0.8;
          if (luz > 1.6 && (x + z * 2) % 5 === 0) t *= 0.7; if (r === R.serra_mata) { if (h2(x >> 1, z >> 1) > 0.83 && ((x & 1) ^ (z & 1))) t *= 0.62; } else if (r === R.cerrado && h2(x >> 1, z >> 1) > 0.965) t *= 0.62; else if (r === R.rural && z % 4 === 0 && m1 > 0.45) t *= 0.84;
          const viz = reg[i + 1], bai = reg[i + L]; if ((viz && x < L - 1 && viz !== r) || (bai && bai !== r)) t *= (x + z) % 5 < 3 ? 0.7 : 1; if ((!viz && x < L - 1) || bai === 0 || (x && !reg[i - 1]) || (z && !reg[i - L])) t *= 0.4;
        }
        d[o] = cr * t; d[o + 1] = cg * t; d[o + 2] = cb * t * 0.98; d[o + 3] = 255;
      } g.putImageData(im, 0, z0); aoAndar(); await respiro(); if (folha !== eu) return;
    } folha.pronta = true; aoAndar();
  })().catch((e) => { console.error('Mapa:', e); folha = null; }); return folha;
}

// ---- papel, vinco e máscara do que se conhece --------------------------------------------------------------------
let papel = null;
export function folhaDePapel() {
  if (papel) return papel; const n = 512; papel = tela(n, n); const g = papel.getContext('2d'), im = g.createImageData(n, n), d = im.data; const lisa = (x, z, p) => onda(((x % n) + n) % n / p, ((z % n) + n) % n / p);
  for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) { const o = (z * n + x) * 4; const f = Math.min(x, n - x, z, n - z) / 60, borda = Math.min(1, f); const t = 0.92 + ((lisa(x, z, 64) - 0.5) * 0.16 + (lisa(x, z, 17) - 0.5) * 0.08) * borda + (h2(x, z) - 0.5) * 0.07; d[o] = 190 * t; d[o + 1] = 172 * t; d[o + 2] = 132 * t; d[o + 3] = 255; } g.putImageData(im, 0, 0);
  g.strokeStyle = 'rgba(70,50,24,.16)'; g.lineWidth = 0.7; for (let i = 0; i < 90; i++) { const x = sorte('fibra', i) * n, y = sorte('fibra', i + 200) * n, a = sorte('fibra', i + 400) * 6.28; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9, x + Math.cos(a + 0.7) * 17, y + Math.sin(a + 0.7) * 17); g.stroke(); } return papel;
}
const MS = 6; // pontos da máscara por bloco
/** Máscara com beira de aguada: transparente no que não se conhece, fraca no que só se ouviu falar. */
export function mascara(conhece, reuso) {
  const c = reuso || tela(BX * MS, BZ * MS), g = c.getContext('2d'), im = g.createImageData(c.width, c.height), d = im.data; const v = new Uint8Array((BX + 2) * (BZ + 2)); let tem = 0; for (let b = 0; b < BZ; b++) for (let a = 0; a < BX; a++) { const n = conhece(a, b); if (n) tem++; v[(b + 1) * (BX + 2) + a + 1] = n; }
  if (tem) for (let y = 0; y < c.height; y++) { const fz = (y + 0.5) / MS + 0.5, z0 = Math.floor(fz), q = fz - z0; for (let x = 0; x < c.width; x++) { const fx = (x + 0.5) / MS + 0.5, x0 = Math.floor(fx), p = fx - x0, i = z0 * (BX + 2) + x0; const a = v[i], b = v[i + 1], e = v[i + BX + 2], f = v[i + BX + 3]; if (!(a | b | e | f)) continue; const mist = (k) => ((a >= k) * (1 - p) + (b >= k) * p) * (1 - q) + ((e >= k) * (1 - p) + (f >= k) * p) * q; const r = (onda(x / 3.1, y / 3.1) - 0.5) * 0.55; const lim = (s) => { const t = Math.max(0, Math.min(1, (s + r - 0.32) / 0.22)); return t * t * (3 - 2 * t); }; const s1 = lim(mist(1)), s2 = lim(mist(2)); d[(y * c.width + x) * 4 + 3] = Math.max(s1 * 120, s2 * 255); } }
  g.putImageData(im, 0, 0); c.vazia = !tem; return c;
}

// ---- planta das quadras ------------------------------------------------------------------------------------------
const TIPO_PISO = PISOS.map((n) => (/asfalto|faixa/.test(n) ? 1 : /calcada|portuguesa|paralele|cimento|marmore|degrau_cimento|degrau_pintado|canaleta|laje/.test(n) ? 2 : /agua_funda/.test(n) ? 5 : /agua_rasa|mangue/.test(n) ? 4 : /mato_alto/.test(n) ? 6 : /grama/.test(n) ? 7 : /areia/.test(n) ? 8 : /trilho/.test(n) ? 9 : /terra_vermelha/.test(n) ? 10 : /terra|lama|brita|entulho|pedra/.test(n) ? 3 : 0));
const COR_PISO = [null, [206, 192, 154, 235], [180, 164, 124, 190], [150, 116, 76, 120], [98, 116, 108, 200], [74, 96, 98, 225], [96, 104, 56, 120], [138, 134, 74, 90], [210, 186, 136, 160], [90, 78, 62, 200], [168, 100, 64, 130]];
const DE_SAUDE = /farmacia|posto_saude|hospital/, DE_COMER = /mercad|padaria|bar$|restaurante|feira|distribuidora|quiosque/, DE_TRABALHO = /oficina|borracharia|galpao|deposito|armazem|posto_gasolina|estaleiro|frigorifico/;
/** Desenha um setor (cru do gerador, ou o que já está carregado) numa folha de 256 × 256: 2 pontos por metro. */
export function desenharPlanta(setor, objetos, moveis) {
  const c = tela(TAM * 2, TAM * 2), g = c.getContext('2d'), im = g.createImageData(TAM * 2, TAM * 2), d = im.data, chao = setor.camadas[0]; if (!chao) return c; const tipo = (x, z) => (x < 0 || z < 0 || x >= TAM || z >= TAM ? -1 : TIPO_PISO[chao.piso[z * TAM + x]]);
  for (let z = 0; z < TAM; z++) for (let x = 0; x < TAM; x++) {
    const i = z * TAM + x, q = tipo(x, z), cor = COR_PISO[q]; const dentro = chao.comodo[i]; if (!cor || dentro) continue; const rua = q === 1; const n = tipo(x, z - 1), o = tipo(x - 1, z);
    for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) { const p = ((z * 2 + b) * TAM * 2 + x * 2 + a) * 4; const t = 0.93 + h2(x * 2 + a + setor.sx * 256, z * 2 + b + setor.sz * 256) * 0.14; const linha = (b === 0 && n >= 0 && (n === 1) !== rua && (rua || n === 1)) || (a === 0 && o >= 0 && (o === 1) !== rua && (rua || o === 1)) || (q === 9 && (x + z) % 3 === 0) || ((q >= 4 && q <= 5) !== (n >= 4 && n <= 5) && b === 0 && n >= 0) || ((q >= 4 && q <= 5) !== (o >= 4 && o <= 5) && a === 0 && o >= 0); if (linha) { d[p] = 46; d[p + 1] = 34; d[p + 2] = 24; d[p + 3] = 210; } else { d[p] = cor[0] * t; d[p + 1] = cor[1] * t; d[p + 2] = cor[2] * t; d[p + 3] = cor[3]; } }
  }
  g.putImageData(im, 0, 0); const X0 = setor.sx * TAM, Z0 = setor.sz * TAM; g.save(); g.scale(2, 2); g.lineJoin = 'round';
  for (const p of setor.predios) {
    const x = p.x0 - X0, z = p.z0 - Z0, w = p.x1 - p.x0, h = p.z1 - p.z0; if (w <= 0 || h <= 0 || !(p.pisos > 0)) continue; const cor = DE_SAUDE.test(p.tipo) ? '#8f5a4c' : DE_COMER.test(p.tipo) ? '#a5803f' : DE_TRABALHO.test(p.tipo) ? '#74736a' : p.cobertura === 'telha' ? '#a06a49' : p.cobertura === 'zinco' ? '#8b8a80' : '#b3a27c';
    g.fillStyle = 'rgba(30,20,12,.3)'; g.fillRect(x + 0.9, z + 0.9, w, h); g.fillStyle = cor; g.fillRect(x, z, w, h); if (p.estado === 'queimada' || p.estado === 'mofada') { g.fillStyle = p.estado === 'queimada' ? 'rgba(18,14,12,.6)' : 'rgba(60,72,40,.45)'; g.fillRect(x, z, w, h); }
    g.strokeStyle = 'rgba(28,18,11,.32)'; g.lineWidth = 0.35; g.beginPath(); if (p.cobertura === 'telha') { const deitado = w >= h; const m = (deitado ? h : w) / 2; if (deitado) { g.moveTo(x, z + m); g.lineTo(x + w, z + m); for (let a = 1.5; a < w; a += 1.5) { g.moveTo(x + a, z); g.lineTo(x + a, z + h); } } else { g.moveTo(x + m, z); g.lineTo(x + m, z + h); for (let a = 1.5; a < h; a += 1.5) { g.moveTo(x, z + a); g.lineTo(x + w, z + a); } } } else for (let a = -h; a < w; a += 2.4) { g.moveTo(x + Math.max(0, a), z + Math.max(0, -a)); g.lineTo(x + Math.min(w, a + h), z + Math.min(h, w - a)); } g.stroke();
    g.strokeStyle = '#21150d'; g.lineWidth = p.pisos > 2 ? 1.1 : 0.75; const j = (n) => (sorte(p.id, n) - 0.5) * 0.7; g.beginPath(); g.moveTo(x + j(1), z + j(2)); g.lineTo(x + w + j(3), z + j(4)); g.lineTo(x + w + j(5), z + h + j(6)); g.lineTo(x + j(7), z + h + j(8)); g.closePath(); g.stroke();
  }
  let postos = 0; for (const o of objetos) { const m = moveis[o.tipo]; if (!m || o.k !== 0 || o.lado !== undefined || !m.marcas?.includes('arvore') || ++postos > 700) continue; const x = o.x - X0 + 0.5, z = o.z - Z0 + 0.5, r = 1.3 + h2(o.x, o.z) * 1.1; g.fillStyle = 'rgba(66,76,40,.72)'; g.beginPath(); for (let k = 0; k < 7; k++) { const a = (k / 7) * 6.283, q = r * (0.8 + h2(o.x + k, o.z) * 0.45); k ? g.lineTo(x + Math.cos(a) * q, z + Math.sin(a) * q) : g.moveTo(x + q, z); } g.closePath(); g.fill(); g.strokeStyle = 'rgba(28,24,12,.75)'; g.lineWidth = 0.35; g.stroke(); }
  g.restore(); return c;
}

/** Guarda as plantas já desenhadas e pede as que faltam, uma por vez. */
export class Plantas {
  constructor(sim, aoChegar) { this.sim = sim; this.aoChegar = aoChegar; this.feitas = new Map(); this.fila = []; this.pedindo = false; this.morto = false; }
  de(sx, sz) { const c = sx * 1000 + sz, f = this.feitas.get(c); if (f) { this.feitas.delete(c); this.feitas.set(c, f); return f; } if (!this.fila.some((q) => q.c === c)) this.fila.push({ c, sx, sz }); this.#andar(); return null; }
  esquecerFila() { this.fila.length = 0; }
  #guardar(c, canvas) { this.feitas.set(c, canvas); if (this.feitas.size > 140) this.feitas.delete(this.feitas.keys().next().value); this.aoChegar(); }
  async #andar() {
    if (this.pedindo || this.morto) return; const p = this.fila.pop(); if (!p) return; this.pedindo = true;
    try { const { mundo, dados } = this.sim; const vivo = mundo.setores.get(p.c); if (vivo) this.#guardar(p.c, desenharPlanta(vivo, [...vivo.ids].map((id) => mundo.objetos.get(id)).filter(Boolean), dados.moveis)); else { const cru = mundo.gerador.pedir ? await mundo.gerador.pedir(p.sx, p.sz) : mundo.gerador.agora(p.sx, p.sz); if (!this.morto) this.#guardar(p.c, desenharPlanta(cru, cru.objetos || [], dados.moveis)); } } catch (e) { console.error('Planta do mapa:', p.sx, p.sz, e); this.feitas.set(p.c, tela(2, 2)); }
    await respiro(); this.pedindo = false; this.#andar();
  }
  fechar() { this.morto = true; this.fila.length = 0; }
}

// ---- sinais ------------------------------------------------------------------------------------------------------
/** Riscos de caneta que dizem o que é cada lugar, numa caixa de -1 a 1. */
const SINAIS = {
  casa: 'M-.8 .1L0 -.7L.8 .1M-.55 0V.75H.55V0', cruz: 'M-.25 -.8H.25V-.25H.8V.25H.25V.8H-.25V.25H-.8V-.25H-.25Z', prato: 'M-.8 .1A.8 .8 0 0 0 .8 .1ZM-.3 -.2q.15 -.2 0 -.45M.15 -.2q.15 -.2 0 -.45', chave: 'M-.8 .5L.1 -.35M.1 -.35a.35 .35 0 1 1 .35 .35ZM-.55 .3l.25 .25', escola: 'M-.8 -.2L0 -.6L.8 -.2L0 .2ZM-.45 0V.45Q0 .8 .45 .45V0M.8 -.2V.4', igreja: 'M0 -.95V-.35M-.22 -.75H.22M-.6 .8V.05L0 -.4L.6 .05V.8Z', bomba: 'M-.55 .8V-.7H.2V.8ZM-.4 -.5H.05V-.15H-.4ZM.2 0Q.6 0 .6 .35Q.75 .6 .75 .1V-.35L.5 -.55', agua: 'M0 -.8C.5 -.1 .6 .15 .55 .35A.56 .5 0 0 1 -.55 .35C-.6 .15 -.5 -.1 0 -.8Z', predio: 'M-.5 .8V-.8H.5V.8ZM-.25 -.5H-.1M.1 -.5H.25M-.25 -.1H-.1M.1 -.1H.25M-.25 .3H-.1M.1 .3H.25', trem: 'M-.5 -.7H.5V.4H-.5ZM-.5 -.1H.5M-.5 .8L-.2 .4M.5 .8L.2 .4', estrela: 'M0 -.8L.22 -.25L.8 -.22L.35 .15L.5 .75L0 .4L-.5 .75L-.35 .15L-.8 -.22L-.22 -.25Z', ponto: 'M0 -.4A.4 .4 0 1 1 -.01 -.4Z',
};
export function sinalDe(tipo = '') { if (/farmacia|saude|hospital|necroterio/.test(tipo)) return 'cruz'; if (/mercad|padaria|^bar$|restaurante|feira|distribuidora|quiosque|frigorifico/.test(tipo)) return 'prato'; if (/oficina|borracharia|galpao|deposito|armazem|estaleiro/.test(tipo)) return 'chave'; if (/escola|creche|biblioteca/.test(tipo)) return 'escola'; if (/igrej/.test(tipo)) return 'igreja'; if (/posto_gasolina|pedagio/.test(tipo)) return 'bomba'; if (/agua|lago|poco/.test(tipo)) return 'agua'; if (/bloco|predio|ministerio|palacio|hotel|motel|delegacia/.test(tipo)) return 'predio'; if (/estacao/.test(tipo)) return 'trem'; if (/casa|sobrado|barraco|mansao|sitio|palafita/.test(tipo)) return 'casa'; return REGIOES.includes(tipo) ? 'estrela' : 'ponto'; }
const cacheSinal = {}; export const riscoDe = (nome) => (cacheSinal[nome] ??= new Path2D(SINAIS[nome] || SINAIS.ponto));
