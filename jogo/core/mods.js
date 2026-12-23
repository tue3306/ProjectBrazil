// Junta os mods da pasta mods/ aos dados do jogo, na ordem deles. Mod com dado inválido fica de fora inteiro, com o motivo, e o jogo abre assim mesmo.
// Uso: carregarDados(lerComMods('/')) no lugar de carregarDados(lerPelaRede('/')). Sem mod ligado, é a mesma coisa.
import { lerPelaRede, validar } from './dados.js'; import { ARQUIVOS } from './arquivos.js'; import { AREAS } from './texto.js';
const simples = (v) => !!v && typeof v === 'object' && !Array.isArray(v); const PROIBIDAS = new Set(['__proto__', 'constructor', 'prototype']);
/** Objeto com objeto se mistura campo a campo; número, texto e lista do mod tomam o lugar. Não mexe na base. */
export function misturarDados(base, novo) { if (!simples(base) || !simples(novo)) return structuredClone(novo); const r = { ...base }; for (const k of Object.keys(novo)) { if (PROIBIDAS.has(k)) continue; r[k] = Object.hasOwn(base, k) ? misturarDados(base[k], novo[k]) : structuredClone(novo[k]); } return r; }
/** tudo: { itens: {...}, 'balance/corpo': {...} }. mods: [{ id, nome, arquivos }]. Devolve { tudo, entraram: [ids], recusados: [{ id, nome, motivo }], textos: { pt_BR, en } }. */
export function juntarMods(tudo, mods) {
  const entraram = [], recusados = [], textos = { pt_BR: {}, en: {} }; let atual = tudo; const antes = new Set(validar(tudo));
  for (const m of mods) {
    const tentativa = { ...atual }, arquivos = Object.entries(m.arquivos || {}); let motivo = '';
    for (const [arq, d] of arquivos) { const nome = /^data\/(.+)\.json$/.exec(arq)?.[1]; if (!nome) continue; if (!ARQUIVOS.includes(nome) || !simples(d)) { motivo = `${arq} não é um arquivo de dados do jogo`; break; } tentativa[nome] = misturarDados(tentativa[nome] || {}, d); }
    for (const i of ['pt_BR', 'en']) for (const [k, v] of Object.entries(m.arquivos?.[`locale/${i}.json`] || {})) if (typeof v !== 'string' && !(Array.isArray(v) && v.length && v.every((x) => typeof x === 'string'))) motivo ||= `o texto "${k}" precisa ser um texto ou uma lista de textos`;
    if (!motivo) { const novos = validar(tentativa).filter((e) => !antes.has(e)); if (novos.length) motivo = `${novos[0]}${novos.length > 1 ? ` (e mais ${novos.length - 1})` : ''}`; }
    if (motivo) { recusados.push({ id: m.id, nome: m.nome || m.id, motivo }); continue; } atual = tentativa; entraram.push(m.id); for (const i of ['pt_BR', 'en']) Object.assign(textos[i], m.arquivos?.[`locale/${i}.json`]);
  }
  return { tudo: atual, entraram, recusados, textos };
}
const situacao = { ligados: [], recusados: [] };
/** Ids dos mods que entraram nesta partida (vão no cabeçalho do salvamento). */
export const modsLigados = () => [...situacao.ligados];
/** [{ id, nome, motivo }] dos que ficaram de fora. */
export const modsRecusados = () => [...situacao.recusados];
/** Função de leitura para carregarDados e carregarTextos. pedir(caminho) → JSON da API (trocado nos testes). */
export function lerComMods(raiz = '/', { ler = lerPelaRede(raiz), pedir = async (c) => { const r = await fetch(`${raiz}api/${c}`); const d = await r.json(); if (!r.ok) throw new Error(d.erro || String(r.status)); return d; } } = {}) {
  let pronto = null;
  const preparar = async () => {
    const lista = await pedir('mods').catch(() => []); const fora = lista.filter((m) => m.problema).map((m) => ({ id: m.id, nome: m.nome, motivo: m.problema })); const mods = [];
    for (const m of lista) if (m.ligado && !m.problema) try { mods.push(await pedir(`mods/${m.id}`)); } catch (e) { fora.push({ id: m.id, nome: m.nome, motivo: e.message }); }
    situacao.recusados = fora; if (!mods.length) return null; const tudo = {}; await Promise.all(ARQUIVOS.map(async (n) => { tudo[n] = JSON.parse(await ler(`data/${n}.json`)); }));
    const r = juntarMods(tudo, mods); situacao.ligados = r.entraram; situacao.recusados = [...fora, ...r.recusados]; for (const x of r.recusados) console.warn(`O mod "${x.nome}" ficou de fora: ${x.motivo}`); return r;
  };
  return async (caminho) => {
    const r = await (pronto ??= preparar()); if (!r) return ler(caminho); const d = /^data\/(.+)\.json$/.exec(caminho); if (d && r.tudo[d[1]]) return JSON.stringify(r.tudo[d[1]]);
    // Os textos do mod entram na última área lida, para valer por cima dos do jogo.
    const l = /^locale\/(pt_BR|en)\/(\w+)\.json$/.exec(caminho); return l && l[2] === AREAS.at(-1) && Object.keys(r.textos[l[1]]).length ? JSON.stringify({ ...JSON.parse(await ler(caminho)), ...r.textos[l[1]] }) : ler(caminho);
  };
}
