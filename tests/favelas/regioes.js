// Varre uma região inteira (ou uma fatia dela) e cobra o mesmo de todo setor: porta que se alcança, texto que existe, rua com coisa dentro.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { dados, ctx, erguer } from './base.js';
import { problemasDoSetor } from '../../jogo/world/geracao/validar.js';
import { criarTerreno } from '../../jogo/world/geracao/terreno.js';
import { TAM } from '../../jogo/world/tabelas.js';
const pasta = new URL('../../jogo/locale/pt_BR/', import.meta.url); export const textos = Object.assign({}, ...fs.readdirSync(pasta).map((f) => JSON.parse(fs.readFileSync(new URL(f, pasta), 'utf8'))));
export function setoresDe(regiao, c = ctx('varredura')) { const t = criarTerreno(c), l = []; for (let sz = 0; sz < 32; sz++) for (let sx = 0; sx < 48; sx++) { let n = 0; for (let z = 8; z < TAM; z += 16) for (let x = 8; x < TAM; x += 16) if (t.regiao(sx * TAM + x, sz * TAM + z) === regiao) n++; if (n > 3) l.push([sx, sz, n]); } return l; }
/** op: { semente, passo, comeco, nomes: lugares que têm de existir } */
export function varrer(regiao, { semente = 'varredura', passo = 1, comeco = 0, nomes = [] } = {}) {
  const c = ctx(semente), lista = setoresDe(regiao, c).filter((_, n) => n % passo === comeco), achados = new Set(), semLugar = [];
  test(`${regiao}: ${lista.length} setores com a semente ${semente}`, async () => {
    const ruins = [], semTexto = new Set(), vazios = []; let predios = 0; for (const [sx, sz, n] of lista) { const { s, minha, obra } = await erguer(regiao, sx, sz, semente, c); for (const e of problemasDoSetor(s, dados, { minha })) ruins.push(`${sx},${sz}: ${e}`); for (const o of [...s.objetos, ...s.pontos]) if (o.textoId && !(o.textoId in textos)) semTexto.add(o.textoId); for (const p of s.pontos) if (p.tipo === 'descoberta') achados.add(p.nome); semLugar.push(...(obra?.semLugar || [])); predios += s.predios.length; const minimo = (n / 64) * 420; if (n > 20 && s.objetos.length < minimo) vazios.push(`${sx},${sz}: ${s.objetos.length} objetos`); }
    assert.deepEqual(ruins, []); assert.deepEqual([...semTexto], [], 'texto que não existe'); assert.deepEqual(vazios, [], 'setor vazio demais'); assert.ok(predios > lista.length, 'região sem prédio'); assert.deepEqual(semLugar, [], 'lugar com nome que não coube'); assert.deepEqual(nomes.filter((n) => !achados.has(n)), [], 'lugar com nome que faltou');
  });
}
