// O que os moradores penduram na parede das favelas: medidor, cano, ar velho, vaso na grade, azulejo, tapume, cartaz, número, puxadinho e a escada caracol acorrentada.
// Tudo vai na célula de fora, colado na parede, e some para quem está dentro da casa (`fachada`).
import { TAM, DX, DZ, REGIOES, PAREDE, PISO } from '../tabelas.js';
import { O } from './regioes/obra.js'; import { versaoDe } from '../mapas.js';
const DEGRAUS = new Set([PISO.degrau_cimento, PISO.degrau_madeira, PISO.degrau_pintado]);
/** Metros de parede livre por peça em cada região: quanto menor, mais cheia a parede. */
const PASSO = { morro_da_alvorada: 4.2, sol_da_chapada: 9, cidade_satelite: 13, suburbio: 16, minas_favela: 11, garoa_periferia: 6 };
const TIPOS = { morro_da_alvorada: new Set(['casa_morro', 'barraco', 'bar', 'loja', 'mercadinho', 'salao_beleza', 'lan_house', 'oficina_moto', 'padaria', 'restaurante']), outros: new Set(['casa_morro', 'barraco', 'casa_simples', 'casa_geminada', 'bar', 'loja']) };
const PESO = { morro_da_alvorada: { medidores: 5, cano_parede: 7, ar_velho: 4, azulejo_remendo: 3, tapume: 2.4, cartaz_festa: 3.4, numero_casa: 4 }, outros: { medidores: 2, cano_parede: 2, ar_velho: 2, azulejo_remendo: 2, tapume: 4, cartaz_festa: 2, numero_casa: 5 } };
/** Meia largura que a peça toma da parede, em células. */
const LARGO = { azulejo_remendo: 1, tapume: 1, cartaz_festa: 1 };
export function detalheDeFavela(obra, s, quem) {
  const { s: S, planta: p, c0, moveis } = obra, X = obra.x0, Z = obra.z0, c1 = S.camadas[1]; const cel = (x, z) => (x < X || z < Z || x >= X + TAM || z >= Z + TAM ? -1 : (z - Z) * TAM + x - X);
  const fora = (i) => { const c = c0.comodo[i]; return !c || S.comodos[c]?.ar === true; }, livre1 = (i) => !c1 || c1.altura[i] !== c1.altura[i]; const giro = [2, 1, 0, 3];
  /** A escada ocupa 2 x 2: em volta tem de sobrar um metro de passagem até a casa do vizinho e até a divisa do setor, senão ela tranca a viela. */ const novo = versaoDe(obra.ctx.dados) >= 2, folga = (x, z, dono) => { for (let b = -1; b < 3; b++) for (let a = -1; a < 3; a++) { const q = cel(x + a, z + b); if (q < 0) return false; if (!fora(q) && S.comodos[c0.comodo[q]].predio !== dono) return false; } return true; };
  const cheia = new Set(); for (const o of S.objetos) if (o.k === 0) { cheia.add(o.z * 8192 + o.x); const t = moveis[o.tipo]?.tam || [1, 1]; if (t[0] > 1 || t[1] > 1) { const [w, d] = o.r % 2 ? [t[1], t[0]] : t; for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) cheia.add((o.z + b) * 8192 + o.x + a); } }
  for (const pr of S.predios) {
    if (pr.x0 === undefined || pr.estado === 'queimada') continue; const m = cel((pr.x0 + pr.x1) >> 1, (pr.z0 + pr.z1) >> 1); if (m < 0) continue; const reg = REGIOES[quem[m]], passo = PASSO[reg]; if (!passo) continue; const morro = reg === 'morro_da_alvorada'; if (!(morro ? TIPOS[reg] : TIPOS.outros).has(pr.tipo)) continue; const pesos = PESO[reg] || PESO.outros; let numero = false, puxado = false, caracol = false;
    for (let l = 0; l < 4; l++) {
      const emX = l % 2 === 0, de = emX ? pr.x0 : pr.z0, ate = emX ? pr.x1 : pr.z1, linha = l === 0 ? pr.z0 : l === 2 ? pr.z1 - 1 : l === 3 ? pr.x0 : pr.x1 - 1; let livre = 0;
      const olha = (n, cod) => { if (n < de || n >= ate) return -1; const x = emX ? n : linha, z = emX ? linha : n, i = cel(x, z), j = cel(x + DX[l], z + DZ[l]); if (i < 0 || j < 0) return -1; const c = c0.comodo[i]; if (!c || S.comodos[c].predio !== pr.i || !fora(j) || DEGRAUS.has(c0.piso[j]) || !(Math.abs(c0.altura[j] - pr.base) < 0.75) || ((c0.parede[i] >> (l * 4)) & 15) !== cod) return -1; return j; };
      const poe = (tipo, j, extra) => { const x = X + (j & 127), z = Z + (j >> 7); cheia.add(z * 8192 + x); return p.objeto(tipo, x, z, 0, giro[l], { variante: s.inteiro(0, 7), fachada: pr.id, ...extra }); };
      for (let n = de; n < ate; n++) {
        const w = olha(n, PAREDE.janela); if (w >= 0) { if (Math.abs(c0.altura[w] - pr.base) < 0.35 && s.chance(morro ? 0.42 : 0.2)) poe('grade_vaso', w); livre = 0; continue; } const j = olha(n, PAREDE.parede); if (j < 0) { livre = 0; continue; } livre++;
        // puxadinho: três metros de parede cega em cima e nada pendurado no ar da frente
        if (morro && !puxado && pr.pisos >= 2 && n > de && n < ate - 1 && s.chance(0.12)) { let cabe = true; for (let a = -1; a <= 1 && cabe; a++) { const x = emX ? n + a : linha, z = emX ? linha : n + a, i = cel(x, z); if (i < 0 || !c1 || ((c1.parede[i] >> (l * 4)) & 15) !== PAREDE.parede) { cabe = false; break; } for (let b = 1; b <= 2; b++) { const q = cel(x + DX[l] * b, z + DZ[l] * b); if (q < 0 || !fora(q) || !livre1(q) || !(c0.altura[q] - pr.base < 0.6)) cabe = false; } } if (cabe) { puxado = true; p.objeto('puxadinho', X + (j & 127), Z + (j >> 7), 0, giro[l], { variante: s.inteiro(0, 3), fachada: pr.id }); } }
        if (!s.chance(1 / passo)) continue; const x = X + (j & 127), z = Z + (j >> 7); if (cheia.has(z * 8192 + x)) continue; let tipo = s.porPeso(pesos); if (tipo === 'numero_casa') { if (numero) continue; numero = true; } if (LARGO[tipo] && (livre < 2 || olha(n + 1, PAREDE.parede) < 0)) tipo = 'cano_parede'; if (tipo === 'cano_parede') { const alto = pr.pisos >= 2 && c1 && ((c1.parede[cel(emX ? n : linha, emX ? linha : n)] >> (l * 4)) & 15) === PAREDE.parede; poe(tipo, j, { variante: alto ? s.inteiro(1, 2) : s.um([0, 3]) }); } else poe(tipo, j);
      }
      // escada caracol: no canto do quintal, encostada na casa que tem laje em cima
      if (!morro || !c1 || caracol || !s.chance(0.3)) continue; for (let n = de; n < ate - 1 && !caracol; n++) { const a = olha(n, PAREDE.parede), b = olha(n + 1, PAREDE.parede); if (a < 0 || b < 0) continue; const i = cel(emX ? n : linha, emX ? linha : n), h = c1.altura[i]; if (h !== h || c1.comodo[i] || !(Math.abs(h - pr.base - 3) < 0.4)) continue; /* só onde há laje de verdade em cima */
        const x = X + (a & 127) + (l === 3 ? -1 : 0), z = Z + (a >> 7) + (l === 0 ? -1 : 0); let ok = !novo || folga(x, z, pr.i); for (let c = 0; c < 4 && ok; c++) { const q = cel(x + (c & 1), z + (c >> 1)); if (q < 0 || !fora(q) || DEGRAUS.has(c0.piso[q]) || Math.abs(c0.altura[q] - pr.base) > 0.55 || cheia.has((z + (c >> 1)) * 8192 + x + (c & 1))) ok = false; } if (ok && obra.livre(x, z, 2, 2, { aceita: QUINTAL, desnivel: 1 }) && p.objeto('escada_caracol', x, z, 0, giro[l], { variante: s.inteiro(0, 2) })) { caracol = true; obra.marcarArea(x, z, 2, 2, O.OBJETO); } }
    }
  }
}
const QUINTAL = (() => { const l = new Uint8Array(256); l[O.LIVRE] = l[O.PATIO] = 1; return l; })();
