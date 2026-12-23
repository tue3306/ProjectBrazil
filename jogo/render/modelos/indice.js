// Índice de todos os modelos de móvel e objeto do mundo. Quem desenha pede por aqui: modeloDe('sofa', 2) devolve as partes prontas.
// Medidas em metros, Y para cima, frente em +z, origem no centro da base. Porta e janela: origem no meio do vão, espessura em z, dentro de casa é +z.
import { afastarPartes } from '../pecas_rente.js';
import { acabar } from '../acabamento.js';
import * as aberturas from './aberturas.js';
import * as aviacao from './aviacao.js'; import * as aviacaoPatio from './aviacao_patio.js'; import * as aviacaoTerminal from './aviacao_terminal.js';
import * as avulsos from './avulsos.js';
import * as banheiro from './banheiro.js';
import * as casa from './casa.js';
import * as cidade from './cidade.js';
import * as colapso from './colapso.js';
import * as comercio from './comercio.js';
import * as cozinha from './cozinha.js';
import * as cultivos from './cultivos.js'; import * as passagens from './passagens.js'; import * as tombados from './tombados.js';
import * as fogoChao from './fogo_chao.js';
import * as maquinas from './maquinas.js';
import * as miudezas from './miudezas.js';
import * as natureza from './natureza.js';
import * as obra from './obra.js';
import * as oficina from './oficina.js';
import * as quartel from './quartel.js';
import * as praia from './praia.js';
import * as sinais from './sinais.js';
import * as rua from './rua.js';
import * as rodovia from './rodovia.js';
import * as saudeEscola from './saude_escola.js';
import * as televisao from './televisao.js';
import * as mortosCena from './mortos_cena.js'; // por último: troca o corpo ensacado, o coberto, a ossada e a pilha antigos
import { Molde } from '../pecas.js';

let moveis = {};
try { moveis = (await import('/data/moveis.json', { with: { type: 'json' } })).default; } catch { try { moveis = await (await fetch('/data/moveis.json')).json(); } catch { moveis = {}; } }

const FONTES = { aberturas, aviacao, aviacaoPatio, aviacaoTerminal, avulsos, banheiro, casa, cidade, colapso, comercio, cozinha, fogoChao, maquinas, miudezas, natureza, obra, oficina, praia, quartel, rodovia, rua, saudeEscola, sinais, televisao, passagens, tombados, mortosCena };
const MODELOS = {}, VARIANTES = {}, TOTAL = {}, DE_ONDE = {};
for (const [nome, f] of Object.entries(FONTES)) for (const [id, fn] of Object.entries(f.MODELOS || {})) { MODELOS[id] = fn; VARIANTES[id] = f.VARIANTES?.[id] || 1; TOTAL[id] = f.TOTAL?.[id] || VARIANTES[id]; DE_ONDE[id] = nome; }

const prontos = new Map(), semModelo = new Set();
/** Tamanho dos .glb de referência: quanto esticar cada modelo (largura, altura, fundo). Nas árvores vale a média das variantes. */
const MEDIDA = { arvore_copa: 0.83, ipe: 0.86, arvore_cerrado: 1.24, coqueiro: 0.71, bananeira: 1.1, botijao: [1.05, 1.27, 1.05], ventilador: 0.86, radio: 1.72 };
const noTamanho = (tipo, v, l) => { const e = MEDIDA[tipo]; if (e) for (const p of l) { const q = Array.isArray(e) ? (v === 2 ? [e[1], e[0], e[0]] : e) : [e, e, e]; /* o botijão da variante 2 está deitado */ p.geo.scale(...q); p.geo.computeBoundingBox(); p.geo.computeBoundingSphere(); } return l; };
const CAMPOS = ['abre', 'dobradica', 'sentido', 'curso', 'junto', 'nome'];
const CORES = { madeira: ['#6b4a30', 'madeira'], metal: ['#59636a', 'metal'], tecido: ['#6d5a4e', 'papel'], vidro: ['#7d938f', 'vidro'], cimento: ['#8a857b', 'concreto'], ceramica: ['#a9a698', 'ceramica'], papel: ['#a0957a', 'papelao'] };

/** Junta Molde ou lista de partes numa lista só, com a geometria pronta e a caixa que diz de que lado fica a dobradiça. */
function partes(feito, acaba = true) {
  const l = (Array.isArray(feito) ? feito : [{ molde: feito, papel: 'corpo' }]).filter((p) => (p.molde || p.geo) && (!p.molde || p.molde.ind.length)).map((p) => { const r = { geo: p.geo || p.molde.geometria(), papel: p.papel || 'corpo' }; for (const c of CAMPOS) if (p[c] !== undefined) r[c] = p[c]; return r; });
  if (l.length > 1) afastarPartes(l.map((p) => p.geo));
  if (acaba) acabar(l);
  for (const p of l) { if (!p.geo.boundingBox) p.geo.computeBoundingBox(); if (p.abre === 'gira' && p.dobradica && p.dobradica[0] < 0) p.geo.boundingBox.min.x = p.dobradica[0]; }
  return l;
}
/** Caixa do tamanho do móvel, para o que ainda não tem modelo. */
function caixa(tipo) {
  semModelo.add(tipo); const mo = moveis[tipo] || { tam: [1, 1], alto: 0.5 }; const [cor, sup] = CORES[mo.material] || ['#77706a', 'plastico']; const m = new Molde();
  m.bloco(Math.max(0.12, mo.tam[0] - 0.14), Math.max(0.05, mo.alto), Math.max(0.12, mo.tam[1] - 0.14), 0, 0, 0, { cor, sup, base: 0.25 }); return m;
}

/** Quantos desenhos diferentes existem do mesmo tipo. */
export const variantes = (tipo) => VARIANTES[tipo] || 1;
/** Partes prontas de um tipo: [{ geo, papel: 'corpo'|'folha'|'vidro'|'luz'|'tela'|'copa', ... }]. O resultado é guardado: não mexa nele. */
export function modeloDe(tipo, variante = 0) {
  const n = TOTAL[tipo] || 1, v = (((Math.floor(variante) || 0) % n) + n) % n, c = `${tipo}|${v}`; let p = prontos.get(c); if (p) return p;
  const fn = MODELOS[tipo]; if (fn) try { p = noTamanho(tipo, v, partes(fn(v), DE_ONDE[tipo] !== 'natureza')); } catch (e) { console.warn(`Modelo ${tipo} ${v} falhou:`, e.message); } if (!p?.length) p = partes(caixa(tipo));
  prontos.set(c, p); return p;
}
/** Tipos de moveis.json que ainda saem como caixa. */
export function faltando() { for (const id of Object.keys(moveis)) if (!MODELOS[id]) semModelo.add(id); return [...semModelo].sort(); }
/** Todos os tipos com modelo próprio. */
export const tipos = () => Object.keys(MODELOS);
export const arquivoDe = (tipo) => DE_ONDE[tipo] || null;

/** O que se prende por cima de porta e janela: 'tabuas_porta', 'tabuas_janela', 'cortina', 'grade', 'porta_arrombada', 'cacos_moldura', 'cacos_porta'. */
export function acessorio(nome, variante = 0) {
  const fn = aberturas.ACESSORIOS[nome]; if (!fn) return null; const n = aberturas.VARIANTES_ACESSORIO[nome] || 1, c = `+${nome}|${variante % n}`; let p = prontos.get(c); if (!p) prontos.set(c, (p = partes(fn(variante % n)))); return p;
}
export const variantesDoAcessorio = (nome) => aberturas.VARIANTES_ACESSORIO[nome] || 1;
/** Altura do peitoril de cada janela, em metros. */
export const peitoril = (tipo) => aberturas.PEITORIL?.[tipo] ?? 0;
/** Pé de planta para pôr no canteiro, no pneu ou no balde, com os campos que o plantio deixa no objeto: cultivo, estagio (0 a 7) e murcha (0 a 1). */
export function cultivoDe(planta, estagio = 5, murcha = 0) { const e = Math.max(0, Math.min(7, Math.round(estagio) || 0)), w = murcha >= 0.4 ? 1 : 0, c = `@${planta}|${e}|${w}`; let p = prontos.get(c); if (!p) prontos.set(c, (p = partes(cultivos.planta(planta, e, w), false))); return p; }
/** Larga o que estava pronto (troca de partida). */
export function esquecer() { for (const l of prontos.values()) for (const p of l) p.geo.dispose(); prontos.clear(); }

// Altura em que um objeto pequeno pousa quando divide a casa com um móvel de tampo.
const TAMPO = { mesa: 0.76, mesa_centro: 0.42, criado_mudo: 0.52, comoda: 0.9, escrivaninha: 0.76, balcao: 1.0, balcao_cozinha: 0.9, pia_cozinha: 0.9, bancada: 0.9, rack_tv: 0.5, altar: 0.95, mesa_plastico: 0.72, mesa_concreto: 0.76, tambor: 0.88, geladeira: 1.65, fogao: 0.92 };
export const alturaApoio = (tipo) => TAMPO[tipo] ?? 0;
