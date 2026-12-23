// Lê os arquivos de data/, confere cada campo e recusa dado inválido dizendo onde está o erro.
import { esquemas } from './esquemas.js';
import { ARQUIVOS } from './arquivos.js';
import { dadosDoMapa } from '../world/mapas.js';

/* Linguagem dos esquemas (uma string por campo). Um "?" no fim deixa o campo opcional.
   texto | numero | numero>=0 | numero>0 | numero0a1 | inteiro | bool | qualquer
   lista | lista:texto | lista:numero | id:itens | lista:id:itens | mapa:numero | mapa:qualquer | um:a|b|c | lista:um:a|b
   Objeto aninhado: { campo: esquema }. Esquema de arquivo: { forma: 'mapa' | 'objeto', campos: {...}, extra(dados, tudo, erro) } */
const NUM = (v) => typeof v === 'number' && Number.isFinite(v);
function confere(tipo, v, tudo) {
  if (tipo.startsWith('lista:')) { if (!Array.isArray(v)) return 'uma lista'; const i = v.findIndex((e) => confere(tipo.slice(6), e, tudo)); return i < 0 ? null : `na posição ${i}, ${confere(tipo.slice(6), v[i], tudo)}`; }
  if (tipo.startsWith('mapa:')) { if (!v || typeof v !== 'object' || Array.isArray(v)) return 'um objeto { chave: valor }'; for (const k in v) { const r = confere(tipo.slice(5), v[k], tudo); if (r) return `em "${k}", ${r}`; } return null; }
  if (tipo.startsWith('um:')) return tipo.slice(3).split('|').includes(v) ? null : `um destes valores: ${tipo.slice(3).replaceAll('|', ', ')}`;
  if (tipo.startsWith('id:')) { const arq = tipo.slice(3); if (typeof v !== 'string') return `um id de ${arq}`; return tudo[arq] && !Object.hasOwn(tudo[arq], v) ? `um id que exista em ${arq}.json` : null; }
  switch (tipo) {
    case 'texto': return typeof v === 'string' && v ? null : 'um texto';
    case 'numero': return NUM(v) ? null : 'um número';
    case 'numero>=0': return NUM(v) && v >= 0 ? null : 'um número maior ou igual a 0';
    case 'numero>0': return NUM(v) && v > 0 ? null : 'um número maior que 0';
    case 'numero0a1': return NUM(v) && v >= 0 && v <= 1 ? null : 'um número de 0 a 1';
    case 'inteiro': return Number.isInteger(v) ? null : 'um número inteiro';
    case 'bool': return typeof v === 'boolean' ? null : 'verdadeiro ou falso';
    case 'lista': return Array.isArray(v) ? null : 'uma lista';
    case 'qualquer': return null;
    default: throw new Error(`Esquema com tipo desconhecido: ${tipo}`);
  }
}
function conferirCampos(campos, obj, onde, tudo, erros) {
  if (!obj || typeof obj !== 'object') { erros.push(`${onde}: esperava um objeto, veio ${JSON.stringify(obj)}`); return; }
  for (const [campo, tipo] of Object.entries(campos)) {
    const v = obj[campo];
    if (typeof tipo === 'object') { if (v === undefined) erros.push(`${onde} › ${campo}: falta este campo`); else conferirCampos(tipo, v, `${onde} › ${campo}`, tudo, erros); continue; }
    const opcional = tipo.endsWith('?'); const t = opcional ? tipo.slice(0, -1) : tipo;
    if (v === undefined || v === null) { if (!opcional) erros.push(`${onde} › ${campo}: falta este campo`); continue; }
    const r = confere(t, v, tudo); if (r) erros.push(`${onde} › ${campo}: esperava ${r}, veio ${JSON.stringify(v)?.slice(0, 80)}`);
  }
  const conhecidos = new Set(Object.keys(campos)); if (!campos['*']) for (const k in obj) if (!conhecidos.has(k)) erros.push(`${onde} › ${k}: campo desconhecido`);
}
const ID = /^[a-z0-9_]+$/;
export function validar(tudo) {
  const erros = [];
  for (const nome of Object.keys(tudo)) {
    const esq = esquemas[nome]; if (!esq) continue; const arq = `${nome}.json`; const dados = tudo[nome];
    if (esq.forma === 'mapa') for (const [id, linha] of Object.entries(dados)) { if (!ID.test(id)) erros.push(`${arq} › "${id}": id deve ter só letras minúsculas sem acento, números e _`); conferirCampos(esq.campos, linha, `${arq} › ${id}`, tudo, erros); }
    else conferirCampos(esq.campos, dados, arq, tudo, erros);
    esq.extra?.(dados, tudo, (onde, msg) => erros.push(`${arq} › ${onde}: ${msg}`));
  }
  return erros;
}
/** lerJson(caminho) devolve o texto do arquivo. Funciona no navegador, no operário e no Node. */
export async function carregarDados(lerTexto, { conferir = true } = {}) {
  const tudo = {};
  await Promise.all(ARQUIVOS.map(async (nome) => {
    const { leve } = esquemas[nome] || {}; let texto; try { texto = await lerTexto(`data/${nome}.json`); } catch (e) { if (!leve || !conferir) throw e; console.warn(`data/${nome}.json ficou de fora: ${e.message}`); tudo[nome] = leve(null); return; }
    try { tudo[nome] = JSON.parse(texto); } catch (e) { if (!leve || !conferir) throw new Error(`data/${nome}.json não é um JSON válido: ${e.message}`); console.warn(`data/${nome}.json ficou de fora: não é um JSON válido: ${e.message}`); tudo[nome] = leve(null); }
  }));
  /* arquivo de ajuda (esquema com leve): entrada errada some da lista e vira aviso, o jogo abre. tools/validar-dados.js continua acusando */
  if (conferir) for (const nome of Object.keys(tudo)) if (esquemas[nome]?.leve) tudo[nome] = esquemas[nome].leve(tudo[nome], tudo, (m) => console.warn(`${nome}.json › ${m}`));
  if (conferir) { const erros = validar(tudo); if (erros.length) { const e = new Error(`Dados inválidos (${erros.length}):\n- ${erros.slice(0, 40).join('\n- ')}`); e.erros = erros; throw e; } }
  return dadosDoMapa(tudo); /* só o que existe na versão atual do mapa; mundo antigo pede a dele em world/mapas.js */
}
export const lerPelaRede = (raiz = '/') => async (caminho) => { const r = await fetch(raiz + caminho); if (!r.ok) throw new Error(`Não consegui abrir ${caminho} (${r.status})`); return r.text(); };
