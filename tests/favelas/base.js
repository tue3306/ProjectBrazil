// Só o que a geração precisa: dados, mapas e um jeito de erguer um setor de uma região. Não depende da simulação.
import fs from 'node:fs';
import { carregarDados } from '../../jogo/core/dados.js';
import { Sorteio, mistura } from '../../jogo/core/sementes.js';
import { setorVazio, Planta } from '../../jogo/world/setor.js';
import { TAM } from '../../jogo/world/tabelas.js';
import { Obra } from '../../jogo/world/geracao/regioes/obra.js';
import { pintarVias, mobiliarVias } from '../../jogo/world/geracao/vias.js';
import { criarTerreno } from '../../jogo/world/geracao/terreno.js';
const raiz = new URL('../../jogo/', import.meta.url); const bin = (n) => { const b = fs.readFileSync(new URL(`assets/mapa/${n}.bin`, raiz)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
export const dados = await carregarDados((c) => fs.promises.readFile(new URL(c, raiz), 'utf8'), { conferir: false });
export const mapas = { altura: new Uint16Array(bin('altura')), regioes: new Uint8Array(bin('regioes')) };
export const ctx = (semente = 'teste') => ({ semente, dados, mapas });
/** Ergue um setor de uma região na mesma ordem do índice: chão cru, vias, a região, mobília das vias. */
export async function erguer(regiao, sx, sz, semente = 'teste', c = ctx(semente)) {
  const M = await import(`../../jogo/world/geracao/regioes/${regiao}.js`); const terreno = criarTerreno(c), s = setorVazio(sx, sz), planta = new Planta(s, dados); terreno.ficha(sx, sz); const minha = (x, z) => terreno.regiao(x, z) === regiao;
  for (let z = planta.z0; z < planta.z0 + TAM; z++) for (let x = planta.x0; x < planta.x0 + TAM; x++) { const a = terreno.agua(x, z); planta.chao(x, z, terreno.altura(x, z), a === 2 ? 'agua_funda' : a ? 'agua_rasa' : 'grama_seca'); }
  const sorteio = new Sorteio(mistura(semente, regiao, sx, sz)), a = { ctx: c, planta, terreno, sorteio, sx, sz, minha }; a.obra = new Obra(a); pintarVias(a.obra);
  const t0 = performance.now(); const obra = M.gerar(a), ms = performance.now() - t0; mobiliarVias(a.obra); return { s, obra, ms, minha, terreno };
}
