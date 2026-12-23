// Última olhada nas paredes de um setor pronto: nada pendurado em cima de janela ou porta, e janela tapada por móvel alto vira parede.
// Só nos mundos do mapa novo: no antigo o salvamento guarda as mudanças pelo número do objeto, e a conta não pode mudar.
import { TAM, DX, DZ, PAREDE } from '../tabelas.js';
import { versaoDe } from '../mapas.js';
import { vistoriar } from './vistoria.js';
import { consertarEscadas } from './escadas.js';
const COSTAS = [0, 3, 2, 1]; // lado da parede atrás do objeto, por quarto de volta
const LEVE = new Set(['armario_aereo', 'armario_banheiro', 'quadro', 'quadro_negro', 'oratorio', 'medidores', 'ar_velho', 'cano_parede', 'azulejo_remendo', 'tapume', 'cartaz_festa']);
const FUNDO = new Set(['armario_aereo', 'armario_banheiro']);
export function arrematarParedes(s, dados) {
  if (versaoDe(dados) < 2) return 0; consertarEscadas(s); /* o muro do lote pode ter encostado em meio lance */ vistoriar(s, dados); const { moveis } = dados, vaos = new Map(), chave = (x, z, k, l) => ((x * 8192 + z) * 16 + k + 4) * 4 + l; const janela = (t) => /janela|basculante/.test(t);
  for (const o of s.objetos) { if (o.lado === undefined) continue; if (!janela(o.tipo) && !moveis[o.tipo]?.marcas?.includes('porta')) continue; vaos.set(chave(o.x, o.z, o.k, o.lado), o); vaos.set(chave(o.x + DX[o.lado], o.z + DZ[o.lado], o.k, (o.lado + 2) % 4), o); }
  const apoio = new Set(); for (const o of s.objetos) if (o.sobre) apoio.add(o.sobre); const fora = new Set();
  for (const o of s.objetos) {
    if (o.lado !== undefined || o.sobre) continue; const m = moveis[o.tipo], leve = LEVE.has(o.tipo); if (!leve && !(m?.solido && m.alto > 1.2 && m.tam && m.tam[0] <= 3)) continue; const deitado = o.r & 1, [w, d] = deitado ? [m.tam[1], m.tam[0]] : m.tam, l = COSTAS[o.r & 3], larg = m.tam[0];
    for (let a = 0; a < larg; a++) {
      const x = deitado ? (l === 1 ? o.x + w - 1 : o.x) : o.x + a, z = deitado ? o.z + a : l === 2 ? o.z + d - 1 : o.z; const v = vaos.get(chave(x, z, o.k, l));
      if (v && !fora.has(v)) { if (leve) { if (!apoio.has(o.id)) fora.add(o); } else if (janela(v.tipo) && taparJanela(s, v)) fora.add(v); }
      if (FUNDO.has(o.tipo)) { const p = deitado ? [a === 0 ? 0 : -1, a === larg - 1 ? 2 : -1] : [a === 0 ? 3 : -1, a === larg - 1 ? 1 : -1]; for (const q of p) if (q >= 0) { const e = vaos.get(chave(x, z, o.k, q)); if (e && !fora.has(e)) fora.add(o); } }
    }
  }
  const posto = new Set(); for (const o of s.objetos) if (o.sobre && o.tipo !== 'item_chao') { const c = `${o.sobre} ${o.x} ${o.z} ${o.tipo}`; if (posto.has(c)) fora.add(o); else posto.add(c); } /* duas panelas na mesma boca */
  if (fora.size) s.objetos = s.objetos.filter((o) => !fora.has(o)); return fora.size;
}
/** A janela some e o vão vira parede, na célula que o guarda. Falso se ela guarda coisa de história. */
function taparJanela(s, o) {
  if (o.chave || o.textoId || o.historia) return false; let feito = false; for (const [x, z, l] of [[o.x, o.z, o.lado], [o.x + DX[o.lado], o.z + DZ[o.lado], (o.lado + 2) % 4]]) { const c = s.camadas[o.k], a = x - s.sx * TAM, b = z - s.sz * TAM; if (!c || a < 0 || b < 0 || a >= TAM || b >= TAM) continue; const i = b * TAM + a; if (((c.parede[i] >> (l * 4)) & 15) === PAREDE.janela) { c.parede[i] = (c.parede[i] & ~(15 << (l * 4))) | (PAREDE.parede << (l * 4)); feito = true; } } return feito;
}
