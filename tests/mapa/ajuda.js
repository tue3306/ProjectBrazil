// Ajuda dos testes do mapa: só dados, gerador e mundo, sem os sistemas da simulação.
import fs from 'node:fs'; import { carregarDados } from '../../jogo/core/dados.js'; import { carregarTextos } from '../../jogo/core/texto.js'; import { Mundo } from '../../jogo/world/mundo.js'; import { gerarSetor } from '../../jogo/world/geracao/indice.js'; import { TAM, PISOS } from '../../jogo/world/tabelas.js'; import { criarTerreno } from '../../jogo/world/geracao/terreno.js'; import { geradorNaHora } from '../../jogo/world/geradores.js';
const raiz = new URL('../../jogo/', import.meta.url); const lerTexto = async (c) => fs.promises.readFile(new URL(c, raiz), 'utf8'); export const dados = await carregarDados(lerTexto, { conferir: false }); await carregarTextos(lerTexto);
const bin = (n) => { const b = fs.readFileSync(new URL(`assets/mapa/${n}.bin`, raiz)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); }; const mapas = { altura: new Uint16Array(bin('altura')), regioes: new Uint8Array(bin('regioes')) };
const guardados = new Map(); export const ctx = (semente = 'teste') => { let c = guardados.get(semente); if (!c) guardados.set(semente, (c = { semente, dados, mapas })); return c; };
export async function mundoEm(x, z, semente = 'teste') { const m = new Mundo({ dados, eventos: { emitir() {}, em() {} }, gerador: geradorNaHora(ctx(semente)) }); await m.esperar(x, z); return m; }
export const inicios = Object.entries(dados.regioes).flatMap(([regiao, r]) => r.inicios.map((i) => ({ ...i, regiao })));
/** Anda pelo eixo de cada via, metro a metro, trocando de camada em túnel e ponte. Devolve o que deu errado. */
export function andarVias(quais) {
  const t = criarTerreno(ctx()), guarda = new Map(), falhas = []; const setor = (sx, sz) => { const k = sx * 100 + sz; let s = guarda.get(k); if (!s) { const g = gerarSetor(ctx(), sx, sz); s = { c: g.camadas, p: g.predios.filter((p) => p.tipo !== 'tunel' && p.tipo !== 'passagem') }; guarda.set(k, s); if (guarda.size > 60) guarda.delete(guarda.keys().next().value); } return s; };
  for (const l of t.linhas) { if (!quais(l)) continue;
    let k = 0, antes = null, tuneis = 0, pontes = 0; for (let s = 2; s < l.comprimento - 2; s += 1) {
      const q = t.naVia(l.id, s), x = Math.floor(q.x), z = Math.floor(q.z); if (x < 0 || z < 0 || x >= 6144 || z >= 4096) { antes = null; continue; } const g = setor(Math.floor(x / TAM), Math.floor(z / TAM)), i = (z % TAM) * TAM + (x % TAM); let melhor = null; for (const n of [k, 0, 1, -1]) { const h = g.c[n]?.altura[i]; if (h === undefined || h !== h) continue; const d = Math.abs(h - (antes ?? q.altura)); if (!melhor || d < melhor.d - 0.01) melhor = { d, h, n }; }
      if (!melhor) { falhas.push(`${l.id} s=${s}: sem chão`); antes = null; continue; } if (melhor.d > (antes === null ? 1.2 : 0.8)) falhas.push(`${l.id} s=${s} (${x},${z}) k=${melhor.n}: degrau ${melhor.d.toFixed(2)}`); if (melhor.n !== k) { if (melhor.n === -1) tuneis++; if (melhor.n === 1) pontes++; } k = melhor.n; antes = melhor.h;
      const piso = PISOS[g.c[k].piso[i]]; if (/^agua_funda/.test(piso) || (piso === 'agua_rasa' && k === 0)) falhas.push(`${l.id} s=${s} (${x},${z}): ${piso} na pista`); if (k === 0 && g.p.some((p) => x >= p.x0 && x < p.x1 && z >= p.z0 && z < p.z1)) falhas.push(`${l.id} s=${s} (${x},${z}): prédio na pista`);
    } if (l.tuneis.length && !(tuneis >= l.tuneis.length)) falhas.push(`${l.id}: passou por ${tuneis} de ${l.tuneis.length} túneis`);
  } return falhas;
}


