// Poste que a casa engoliu sai do mundo. Poste encostado em casa alta: gira até a cruzeta (0,8 m para cada lado) e a luminária (1,5 m para a frente) ficarem fora da parede.
import { TAM, PE_DIREITO } from '../tabelas.js';
import { POSTES } from '../fiacao.js';
const FRENTE = [[0, 1], [1, 0], [0, -1], [-1, 0]];
export function girarPostes(s, x0, z0) {
  const c = s.camadas[0]; if (!c) return 0; let n = 0; for (let i = s.objetos.length - 1; i >= 0; i--) { const o = s.objetos[i]; if (POSTES.has(o.tipo) && !o.k && o.lado === undefined && c.comodo[(o.z - z0) * TAM + o.x - x0]) s.objetos.splice(i, 1); }
  for (const o of s.objetos) { if (!POSTES.has(o.tipo) || o.k || o.lado !== undefined) continue; const x = o.x - x0, z = o.z - z0, y = c.altura[z * TAM + x];
    const casa = (dx, dz) => { const a = x + dx, b = z + dz; if (a < 0 || b < 0 || a >= TAM || b >= TAM) return 0; const cm = s.comodos[c.comodo[b * TAM + a]], p = cm && s.predios[cm.predio]; return p && p.base + PE_DIREITO * p.pisos > y + 4.2 ? 1 : 0; };
    const custo = (r) => { const [fx, fz] = FRENTE[r]; return casa(fx, fz) * 2 + casa(fz, fx) + casa(-fz, -fx); }; const r0 = (o.r || 0) & 3; let melhor = r0, menos = custo(r0); if (!menos) continue; for (const q of [1, 3, 2]) { const r = (r0 + q) & 3, v = custo(r); if (v < menos) { menos = v; melhor = r; } } if (melhor !== r0) { o.r = melhor; n++; } }
  return n;
}
