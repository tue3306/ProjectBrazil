// Miudezas da obra: material ao alcance, ferramenta, ação com tempo, frase e contas de lado de célula.
import { t, temTexto } from '../core/texto.js';
import { limitar } from '../core/contas.js';
import { DX, DZ, OPOSTO, PAREDES, PAREDE } from '../world/tabelas.js';
import { NADA } from '../world/mundo.js';

export const movel = (sim, o) => sim.dados.moveis[o.tipo];
export const marca = (sim, o, m) => !!sim.dados.moveis[o.tipo]?.marcas?.includes(m);
export const existe = (sim, o) => !!o && sim.mundo.objetos.get(o.id) === o;
export const chave = (x, z, k) => (x + z * 8192) * 16 + (k + 2);
export const num = (v, padrao, a = -Infinity, b = Infinity) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : padrao);
export const casas = (v) => Math.round(v * 100) / 100;
export const nomeMovel = (sim, o) => t(movel(sim, o).nome);
export const minusculo = (s) => s.charAt(0).toLowerCase() + s.slice(1);

/** O jogador alcança o objeto? Conta a beirada do móvel, não o centro. */
export function perto(sim, o, alcance = sim.dados['balance/base'].alcance_m) {
  if (!existe(sim, o)) return false; const j = sim.jogador; if (Math.abs(o.k - j.k) > 1) return false; const c = sim.mundo.centro(o), [w, d] = sim.mundo.tamanho(o);
  return Math.hypot(Math.max(0, Math.abs(c.x - j.x) - (w - 1) / 2), Math.max(0, Math.abs(c.z - j.z) - (d - 1) / 2)) < alcance;
}
export const pertoDe = (sim, x, z, k, alcance = sim.dados['balance/base'].alcance_m) => Math.abs(k - sim.jogador.k) <= 1 && Math.hypot(x + 0.5 - sim.jogador.x, z + 0.5 - sim.jogador.z) < alcance;
export const distJogador = (sim, x, z) => Math.hypot(x - sim.jogador.x, z - sim.jogador.z);

export const frase = (sim, c, valores, tom = 'mundo') => sim.eventos.emitir('frase', { texto: t(c, valores), tom });
export const aviso = (sim, c, valores, tipo = 'neutro') => sim.eventos.emitir('aviso', { texto: t(c, valores), tipo });
export const barulho = (sim, tipo, x, z, k, fonte, extra) => sim.som.emitir({ tipo, x, z, k, fonte, ...extra });
/** Outra equipe já registrou esse comando? Então vale o dela. Devolve true se ficou o nosso. */
export function registrar(sim, nome, def) { if (sim.comandos.lista.has(nome)) return false; sim.comandos.registrar(nome, def); return true; }

// ---- material ------------------------------------------------------------------------------------------------------
/** Um item serve para esta chave? A chave é um id ou uma etiqueta; separados por | quando qualquer um serve. */
const OPCOES = new Map(); const opcoes = (c) => { let l = OPCOES.get(c); if (!l) OPCOES.set(c, (l = c.split('|'))); return l; };
const serveUm = (sim, item, um) => item.tipo === um || !!sim.dados.itens[item.tipo]?.etiquetas?.includes(um);
export function serve(sim, item, c) { for (const um of opcoes(c)) if (serveUm(sim, item, um)) return true; return false; }
/** Roupa no corpo, arma na mão e ferramenta não viram material sem querer. */
const poupa = (sim, item, c) => { const e = sim.dados.itens[item.tipo]?.etiquetas || []; return (e.includes('veste') || e.includes('arma')) && !opcoes(c).includes(item.tipo) && !(e.includes('pano') && opcoes(c).includes('pano') && !vestido(sim, item)); };
const vestido = (sim, item) => Object.values(sim.jogador.vestindo || {}).some((v) => v === item || v?.id === item.id);
const estragado = (sim, item) => (item.tipo === 'cimento_saco' && (item.umid || 0) > 0.6) || (item.cond ?? 1) <= 0.03;
/** Quanto há neste item: unidades, usos ou litros de água. */
export function quantidade(sim, item, c) { if (c === 'agua') return item.liquido?.tipo === 'agua' ? item.liquido.litros || 0 : 0; const u = sim.dados.itens[item.tipo]?.usos; return u ? (item.usos ?? u) + ((item.qtd ?? 1) - 1) * u : item.qtd ?? 1; }
/** Fotografia do que está ao alcance, para perguntar muitas vezes sem varrer de novo. Use Estoque.de(sim): vale enquanto nada mudar neste passo. */
export class Estoque {
  static de(sim) { const g = Estoque.guarda.get(sim), v = sim.itens.versao ?? -1; if (g && v >= 0 && g.v === v && g.p === sim.passos && g.m === sim.mundo.versao && g.x === sim.jogador.x && g.z === sim.jogador.z && g.k === sim.jogador.k) return g.e; const e = new Estoque(sim); Estoque.guarda.set(sim, { e, v, p: sim.passos, m: sim.mundo.versao, x: sim.jogador.x, z: sim.jogador.z, k: sim.jogador.k }); return e; }
  static guarda = new WeakMap();
  constructor(sim) { this.sim = sim; this.itens = sim.itens.porPerto(() => true).map((e) => e.item); this.cache = new Map(); }
  tem(c) { let n = this.cache.get(c); if (n !== undefined) return n; n = 0; for (const i of this.itens) if (c === 'agua' ? i.liquido?.tipo === 'agua' : serve(this.sim, i, c) && !poupa(this.sim, i, c) && !estragado(this.sim, i)) n += quantidade(this.sim, i, c); if (c === 'agua' && torneira(this.sim)) n += 60; this.cache.set(c, n); return n; }
  ferramenta(c) { let melhor = null; for (const i of this.itens) if (serve(this.sim, i, c) && (i.cond ?? 1) > 0.03 && (!melhor || (i.cond ?? 1) > (melhor.cond ?? 1))) melhor = i; return melhor; }
  /** Há cimento que já virou pedra? Muda o motivo. */
  empedrado() { return this.itens.some((i) => i.tipo === 'cimento_saco' && estragado(this.sim, i)); }
}
/** Torneira, tanque, poço ou caixa com água ao lado serve para a massa. */
function torneira(sim) { const j = sim.jogador; for (const o of sim.mundo.objetosPerto(j.x, j.z, 3, j.k)) { const m = movel(sim, o).marcas; if (!m || !(m.includes('agua') || m.includes('agua_poco') || m.includes('agua_bica') || m.includes('reservatorio') || m.includes('coletor'))) continue; const a = sim.agua.em?.(o); if (a && a.litros > 0.5) return o; } return null; }
/** Gasta n desta chave do que está ao alcance, na ordem em que as alternativas foram escritas. Devolve a qualidade média do material (0..1), ou null se faltou. */
export function gastar(sim, c, n) {
  let falta = n, soma = 0, usado = 0;
  for (const um of opcoes(c)) {
    if (falta <= 1e-6) break; const l = sim.itens.porPerto((i) => (c === 'agua' ? i.liquido?.tipo === 'agua' : serveUm(sim, i, um) && !poupa(sim, i, c) && !estragado(sim, i))).map((e) => e.item).sort((a, b) => quantidade(sim, a, c) - quantidade(sim, b, c));
    for (const i of l) { if (falta <= 1e-6) break; const q = Math.min(falta, quantidade(sim, i, c)); if (!(q > 0)) continue; soma += q * (i.cond ?? 1) * (1 - 0.5 * (i.umid || 0)); sim.itens.gastar(i, q); usado += q; falta -= q; }
  }
  if (c === 'agua' && falta > 1e-6 && torneira(sim)) { soma += falta; usado += falta; falta = 0; }
  return falta > 1e-6 ? null : usado ? soma / usado : 1;
}
/** Nome legível de uma chave de material ou ferramenta. */
export function nomeDaChave(sim, c) { const l = opcoes(c); if (temTexto(`base.mat.${l.join('_ou_')}`)) return t(`base.mat.${l.join('_ou_')}`); const um = l[0]; const nomes = l.slice(0, 2).map((u) => (sim.dados.itens[u] ? minusculo(t(sim.dados.itens[u].nome)) : temTexto(`base.mat.${u}`) ? t(`base.mat.${u}`) : porEtiqueta(sim, u))); return um === 'agua' ? t('base.mat.agua') : nomes.join(` ${t('base.ou')} `); }
const NOMES_ET = new Map(); function porEtiqueta(sim, e) { let n = NOMES_ET.get(e); if (n) return n; for (const i of Object.values(sim.dados.itens)) if (i.etiquetas?.includes(e)) { n = minusculo(t(i.nome)); break; } NOMES_ET.set(e, n || e); return n || e; }
export const textoDaQuantidade = (sim, c, q) => (c === 'agua' ? t('base.litros', { n: casas(q), nome: nomeDaChave(sim, c) }) : t('base.quantos', { n: casas(q), nome: nomeDaChave(sim, c) }));
/** Põe itens no chão daquela célula. */
export function soltar(sim, tipo, qtd, x, z, k, extra) { if (!(qtd > 0) || !sim.dados.itens[tipo]) return; const i = sim.itens.criar(tipo, { qtd: Math.round(qtd), ...extra }); sim.itens.largar(i, x + 0.5, z + 0.5, k); }
export const sorteado = (s, [a, b]) => s.inteiro(a, b);
/** Uso gasta a ferramenta: quem estiver com ela sente no cabo. */
export function desgastar(sim, item, quanto) { if (!item) return; if (typeof sim.itens.desgastar === 'function') sim.itens.desgastar(item, quanto); else item.cond = Math.max(0, (item.cond ?? 1) - quanto); }

// ---- ação com tempo --------------------------------------------------------------------------------------------------
/** Quanto o serviço demora a mais ou a menos agora: jeito, luz e chuva. */
export function ritmo(sim, habilidade, x, z, k) {
  const b = sim.dados['balance/base'].habilidade; let f = b.tempo_base - b.tempo_nivel * (habilidade ? sim.habilidades.nivel(habilidade) : 3); if (habilidade) f /= sim.habilidades.fator('construir');
  if (sim.energia.claridade(x, z, k) < b.escuro) f *= b.escuro_tempo; if (!sim.mundo.coberto(x, z, k) && sim.clima.agora(x, z).chuva > 0.25) f *= b.chuva_tempo; return Math.max(0.45, f);
}
/** a: { nome, minutos, habilidade?, dificuldade?, pose, som, cada?, alvo, confere?, fim, cancelou?, ferramenta?, parado? }. Devolve a ação em andamento. */
export function agir(sim, a) {
  const B = sim.dados['balance/base'], j = sim.jogador, h = B.habilidade; const f = a.semRitmo ? 1 : ritmo(sim, a.habilidade, j.x, j.z, j.k); const segundos = Math.max(B.minimo_s, a.minutos * sim.tempo.segundosPorMinuto * f);
  const pagar = (parte) => { const m = a.minutos * parte; if (m > 0) { sim.corpo.gastar(Math.min(0.5, m * h.folego_min * (a.peso || 1)), m * h.kcal_min * (a.peso || 1)); if (a.habilidade) sim.habilidades.usar(a.habilidade, m * h.aprende_min, a.dificuldade ?? 0.5); } };
  return sim.acoes.comecar({ nome: a.nome, segundos, pose: a.pose || 'mexer', alvo: a.alvo, parado: a.parado ?? true, som: a.som ? { tipo: a.som, cada: a.cada || 1.7 } : undefined, obra: a.obra,
    aoFim: () => { pagar(1); const m = a.confere?.(); if (m) { sim.eventos.emitir('aviso', { texto: m, tipo: 'ruim' }); return; } if (a.ferramenta) desgastar(sim, a.ferramenta, Math.min(0.03, a.minutos * 0.0006)); a.fim(); },
    aoCancelar: (s, parte) => { pagar(limitar(parte, 0, 1)); a.cancelou?.(limitar(parte, 0, 1)); } });
}

// ---- lados de célula -------------------------------------------------------------------------------------------------
export const valido = (v) => Number.isInteger(v);
export const ladoValido = (l) => l === 0 || l === 1 || l === 2 || l === 3;
/** De quem é a parede daquele lado: esta célula ou a vizinha. { x, z, k, lado, tipo (nome) } — tipo 'nada' fica nesta célula. */
export function donoDoLado(mundo, x, z, k, lado) {
  const t1 = mundo.parede(x, z, k, lado); const xn = x + DX[lado], zn = z + DZ[lado], h = mundo.altura(x, z, k), kn = Number.isNaN(h) ? NADA : mundo.camadaPerto(xn, zn, h); const t2 = kn === NADA ? 0 : mundo.parede(xn, zn, kn, OPOSTO[lado]);
  const forte = (n) => n && n !== PAREDE.nada && n !== PAREDE.quebrada; if (!forte(t1) && forte(t2)) return { x: xn, z: zn, k: kn, lado: OPOSTO[lado], tipo: PAREDES[t2].nome }; if (!t1 && t2) return { x: xn, z: zn, k: kn, lado: OPOSTO[lado], tipo: PAREDES[t2].nome }; return { x, z, k, lado, tipo: PAREDES[t1].nome };
}
/** Objeto com lado (porta, janela, parede levantada, obra, cacos) naquela divisa, visto dos dois lados. */
export function noLado(mundo, x, z, k, lado, fn = () => true) {
  for (const o of mundo.objetosEm(x, z, k)) if (o.lado === lado && fn(o)) return o; const xn = x + DX[lado], zn = z + DZ[lado], kn = mundo.camadaPerto(xn, zn, mundo.altura(x, z, k)); if (kn === NADA) return null;
  for (const o of mundo.objetosEm(xn, zn, kn)) if (o.lado === OPOSTO[lado] && fn(o)) return o; return null;
}
/** Lado da célula para o qual o ponto (px, pz) está mais perto. */
export function ladoPerto(x, z, px, pz) { const dx = px - (x + 0.5), dz = pz - (z + 0.5); return Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 1 : 3) : dz > 0 ? 2 : 0; }
export { DX, DZ, OPOSTO, PAREDES, PAREDE, NADA };
