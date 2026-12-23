// Ajuda comum de horta, pesca e bichos: achar item à mão, começar ação medida em minutos de jogo, comentar.
import { t } from '../core/texto.js';
export const segundosDe = (sim, minutos) => Math.max(0.4, minutos * sim.tempo.segundosPorMinuto);
export const def = (sim, item) => sim.dados.itens[item?.tipo];
export const tem = (sim, item, etiqueta) => !!def(sim, item)?.etiquetas?.includes(etiqueta);
/** Itens ao alcance: mãos, bolsos, bolsas e recipientes a até 2 m. Os do corpo vêm primeiro. */
export function itensPerto(sim, filtro) {
  const achados = [], vistos = new Set(); const soma = (i) => { if (i && !vistos.has(i.id) && filtro(i)) { vistos.add(i.id); achados.push(i); } };
  const j = sim.jogador; soma(j.maos.dir); soma(j.maos.esq); for (const i of sim.itens.todosDoJogador()) soma(i); for (const { item } of sim.itens.porPerto(filtro)) soma(item); return achados;
}
export const acharItem = (sim, filtro) => itensPerto(sim, filtro)[0] || null;
/** Ainda está ao alcance? (o item veio de uma opção montada um instante antes) */
export const aoAlcance = (sim, item) => !!item && itensPerto(sim, (i) => i.id === item.id).length > 0;
export const ferramenta = (sim, ...etiquetas) => { for (const e of etiquetas) { const i = acharItem(sim, (x) => tem(sim, x, e) && (x.cond ?? 1) > 0.02); if (i) return i; } return null; };
export const litros = (i) => i?.liquido?.litros || 0;
export const ehAgua = (i) => litros(i) > 0.05 && i.liquido.tipo === 'agua' && !i.liquido.salgada;
/** Água para planta e bicho: gasta primeiro a que não serve para beber. */
export function aguaParaGastar(sim) { return itensPerto(sim, ehAgua).sort((a, b) => (a.liquido.quimica ? 2 : a.liquido.tratada ? 1 : 0) - (b.liquido.quimica ? 2 : b.liquido.tratada ? 1 : 0) || litros(b) - litros(a))[0] || null; }
export function pertoDoObjeto(sim, o, raio = 2.1) { if (!sim.mundo.objetos.has(o?.id)) return false; const c = sim.mundo.centro(o), j = sim.jogador; return Math.abs(o.k - j.k) <= 1 && Math.hypot(c.x - j.x, c.z - j.z) <= raio + Math.max(...sim.mundo.tamanho(o)) * 0.4; }
export const pertoDoSer = (sim, s, raio = 2) => !!s && Math.abs(s.k - sim.jogador.k) <= 1 && Math.hypot(s.x - sim.jogador.x, s.z - sim.jogador.z) <= raio + (s.r || 0);
export const pertoDaCelula = (sim, x, z, raio = 2.2) => Math.hypot(x + 0.5 - sim.jogador.x, z + 0.5 - sim.jogador.z) <= raio;
/** Motivo comum a tudo que se faz com as mãos, ou null. */
export function impedido(sim) { const j = sim.jogador; return !j.vivo || j.dormindo ? t('criaturas.motivo.sem_condicao') : j.agarrado ? t('criaturas.motivo.agarrado') : j.veiculo ? t('criaturas.motivo.no_veiculo') : j.montaria ? t('criaturas.motivo.montado') : null; }
/** Começa uma ação de tantos minutos de jogo. aoFim(sim) roda no fim. */
export const agir = (sim, { nome, minutos, pose = 'mexer', som, alvo, aoFim, aoCancelar, parado }) => sim.acoes.comecar({ nome, segundos: segundosDe(sim, minutos), pose, som, alvo, aoFim, aoCancelar, ...(parado === undefined ? {} : { parado }) });
export const frase = (sim, texto, tom = 'mundo') => sim.eventos.emitir('frase', { texto, tom });
export const aviso = (sim, texto, tipo = 'neutro') => sim.eventos.emitir('aviso', { texto, tipo });
export const maiuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const nomeItem = (sim, tipo) => t(sim.dados.itens[tipo]?.nome ?? tipo);
/** Entrega itens: cabe no corpo ou cai no chão. Devolve o texto "7 milhos, 2 sementes". */
export function entregar(sim, itens) { const partes = []; for (const i of itens) { partes.push(`${i.qtd > 1 ? `${i.qtd}× ` : ''}${nomeItem(sim, i.tipo)}`); sim.itens.dar(i); } return partes.join(', '); }
const ROSA = ['norte', 'nordeste', 'leste', 'sudeste', 'sul', 'sudoeste', 'oeste', 'noroeste'];
/** Lado do mundo de (dx, dz): z cresce para o sul. */
export const ladoDe = (dx, dz) => t(`criaturas.lado.${ROSA[Math.round(((Math.atan2(dx, -dz) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4)) % 8]}`);
