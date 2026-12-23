// Miudezas que comandos, oficina e opções dos veículos dividem: achar item, gastar, conferir se dá, começar uma ação.
import { t } from '../core/texto.js';
import { limitar } from '../core/contas.js';

export const nomeItem = (sim, tipo) => t(sim.dados.itens[tipo]?.nome ?? tipo);
export const itensPerto = (sis, filtro) => sis.sim.itens.porPerto(filtro).map((e) => e.item);
export const veiculoDe = (sis, a) => (typeof a?.veiculo === 'string' ? sis.porId(a.veiculo) : a?.veiculo) || null;
const quanto = (sim, i) => (sim.dados.itens[i.tipo]?.usos ? (i.usos ?? sim.dados.itens[i.tipo].usos) + ((i.qtd ?? 1) - 1) * sim.dados.itens[i.tipo].usos : i.qtd ?? 1);
/** Quanto há de um tipo ao alcance da mão (unidades, ou usos de rolo e tubo). */
export function quantoHa(sis, tipo) { let n = 0; for (const i of itensPerto(sis, (q) => q.tipo === tipo)) n += quanto(sis.sim, i); return n; }
export function consumir(sis, tipo, n) { for (const i of itensPerto(sis, (q) => q.tipo === tipo)) { if (n <= 0) return; const q = Math.min(n, quanto(sis.sim, i)); sis.sim.itens.gastar(i, q); n -= q; } }
/** Melhor ferramenta com a etiqueta (ou null). */
export function ferramenta(sis, etiqueta) { let m = null; for (const i of itensPerto(sis, (q) => sis.sim.dados.itens[q.tipo]?.etiquetas.includes(etiqueta) && (q.cond ?? 1) > 0.02)) if (!m || (i.cond ?? 1) > (m.cond ?? 1)) m = i; return m; }
export function gastarFerramenta(sis, item, q) { if (!item) return; if (typeof sis.sim.itens.desgastar === 'function') sis.sim.itens.desgastar(item, q); else item.cond = Math.max(0, (item.cond ?? 1) - q); }
/** Falta alguma ferramenta da lista? Devolve o motivo, ou null. */
export function faltaFerramenta(sis, lista) { for (const e of lista) if (!ferramenta(sis, e)) return t('veiculos.motivo.falta_ferramenta', { ferramenta: t(`veiculos.ferramenta.${e}`) }); return null; }
/** Falta material? { tipo: n }, n 0 = precisa ter, não gasta. */
export function faltaMaterial(sis, com) { for (const [tipo, n] of Object.entries(com)) { const tem = quantoHa(sis, tipo); if (tem < Math.max(1, n)) return n > 1 ? t('veiculos.motivo.falta_material_n', { item: nomeItem(sis.sim, tipo), n, tem: Math.floor(tem) }) : t('veiculos.motivo.falta_material', { item: nomeItem(sis.sim, tipo) }); } return null; }
export function gastarMaterial(sis, com) { for (const [tipo, n] of Object.entries(com)) if (n > 0) consumir(sis, tipo, n); }
/** Entrega na mão, ou no chão do lado se não couber. */
export function entregar(sis, item) { const { sim } = sis, j = sim.jogador; if (!sim.itens.dar(item)) { sim.itens.largar(item, j.x, j.z, j.k); return false; } return true; }

/** O corpo pode mexer em alguma coisa agora? */
export function preso(sis) { const j = sis.sim.jogador; if (!j.vivo) return t('veiculos.motivo.morto'); if (j.dormindo) return t('veiculos.motivo.dormindo'); if (j.agarrado) return t('veiculos.motivo.agarrado'); if (j.pulo || j.caindo) return t('veiculos.motivo.no_ar'); return null; }
/** Motivo comum de quem mexe num veículo pelo lado de fora (dentro: também vale de dentro). */
export function aoPe(sis, v, { dentro = false } = {}) { const m = preso(sis); if (m) return m; if (!v || sis.porId(v.id) !== v) return t('veiculos.motivo.sumiu'); const j = sis.sim.jogador; if (j.veiculo) return dentro && j.veiculo === v.id ? null : t('veiculos.motivo.saia_antes'); if (sis.empurrando && sis.empurrando.v !== v) return t('veiculos.motivo.empurrando'); if (Math.abs(v.vel) > 0.6) return t('veiculos.motivo.andando'); return sis.aoLado(v) ? null : t('veiculos.motivo.longe'); }
/** Motivo comum de quem está ao volante. */
export function aoVolante(sis) { const v = sis.meu; if (!v) return t('veiculos.motivo.fora'); const m = preso(sis); if (m) return m; return v.bancos[0]?.quem === 'jogador' ? null : t('veiculos.motivo.nao_volante'); }
/** Começa uma ação demorada. confere() roda de novo no fim: o carro pode ter saído do lugar. */
export function agir(sis, { nome, valores, segundos, pose = 'mexer', som, v, confere, fim, veiculoAberto, cansa = 0 }) {
  const { sim } = sis; if (sis.empurrando) sis.largar(); const p = v && !sis.dentro(v) ? sis.pontoPerto(v, sim.jogador.x, sim.jogador.z) : null;
  return sim.acoes.comecar({ nome: t(`veiculos.fazendo.${nome}`, valores), segundos, pose, som, veiculoAberto, alvo: p || undefined, aoFim: () => { const m = confere?.(); if (m) { sim.eventos.emitir('aviso', { texto: m, tipo: 'ruim' }); return; } if (cansa) sim.corpo.gastar(cansa, cansa * 20); fim(sim); } });
}
export const nivelMec = (sis) => sis.sim.habilidades.nivel('mecanica');
/** Segundos de um serviço para quem sabe (ou não sabe) mexer. */
export const ritmo = (sis, s) => s * Math.max(0.35, 1 - nivelMec(sis) * sis.b.conserto.nivel_tempo) * (1 - limitar(sis.efeito('reparo_veiculo'), -0.4, 0.5));
/** A lataria está aberta para esta mão? (porta destrancada, sem porta, ou vidro lateral no chão) */
export function abre(sis, v) { const p = v.pecas; if (!v.trancado) return true; return p.porta_esq === null || p.porta_dir === null || p.vidro_esq === 0 || p.vidro_dir === 0 || p.vidro_esq === null || p.vidro_dir === null; }
export const LADOS = { frente: 'vidro_frente', tras: 'vidro_tras', esq: 'vidro_esq', dir: 'vidro_dir' };
