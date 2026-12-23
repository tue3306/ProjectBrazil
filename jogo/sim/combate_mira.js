// Combate: o peso da arma na mão. Cano comprido vira e assenta devagar, bate na parede do corredor; bipé, empunhadura e coronha que dobra ajudam de um lado e cobram do outro.
import { limitar, giro } from '../core/contas.js';
import { t } from '../core/texto.js';
import { caiu, itemDeTiro, nivel, folego, fatores, panico, dor, cansaco, barreira } from './combate_base.js';

// ---- acessórios -------------------------------------------------------------------------------------------------
/** O que está montado nesta arma: { bipe?: cond, empunhadura?: cond, coronha_dobravel?: cond } */
export const montados = (item) => item?.acess || NADA_MONTADO;
const NADA_MONTADO = Object.freeze({});
/** Fator que os acessórios põem num número da arma (inercia, coice, abre, recarga). Bipé tem uma conta com apoio e outra sem. */
export function efeito(c, item, campo, apoio = false) { let v = 1; const m = montados(item); for (const id in m) { const A = c.B.acessorios[id]; if (A) v *= (apoio && A.apoiado?.[campo]) || A[campo] || 1; } return v; }
export function comprimento(c, item) { let v = c.B.fogo[item.tipo]?.comp ?? 0.3; const m = montados(item); for (const id in m) v += c.B.acessorios[id]?.comp || 0; return Math.max(0.15, v); }
const MEIO_ALTO = [0.45, 1.25];
/** Tem onde assentar o cano: agachado e parado, ou móvel de meia altura logo à frente. Só quem montou bipé aproveita. */
export function apoiado(c, ser, item) {
  if (montados(item).bipe === undefined || (ser.vel || 0) > 0.15) return false; if (ser.andar === 'agachado' || ser.querer?.agachar || caiu(c, ser)) return true; const m = c.sim.mundo, x = Math.floor(ser.x + Math.sin(ser.ang) * 0.8), z = Math.floor(ser.z + Math.cos(ser.ang) * 0.8);
  for (const o of m.objetosEm(x, z, ser.k)) { const f = m.dados.moveis[o.tipo]; if (o.lado === undefined && f.solido && f.alto >= MEIO_ALTO[0] && f.alto <= MEIO_ALTO[1]) return true; } return false;
}
const servem = (c, id, arma) => !!c.B.acessorios[id]?.serve.includes(arma.tipo);
export function motivoPorAcessorio(c, arma, item) { if (!arma || !item || !c.B.acessorios[item.tipo] || !servem(c, item.tipo, arma)) return t('combate.motivo.nao_encaixa'); if (montados(arma)[item.tipo] !== undefined) return t('combate.motivo.ja_montado'); const l = c.sim.itens.todosDoJogador(); return l.includes(arma) && l.includes(item) ? null : t('combate.motivo.nao_tenho'); }
export function porAcessorio(c, arma, item) { const { sim } = c; sim.acoes.comecar({ nome: t('combate.acao.montando'), segundos: c.B.acessorios[item.tipo].tempo, pose: 'mexer', som: { tipo: 'tranca', cada: 2 }, aoFim: () => { if (motivoPorAcessorio(c, arma, item)) return; const cond = item.cond ?? 1, tipo = item.tipo; sim.itens.gastar(item, 1); arma.acess = { ...montados(arma), [tipo]: cond }; c.mira = 0; c.pensar(`montei.${tipo}`, 'corpo', 0); sim.eventos.emitir('item:usou', { item: arma }); } }); return null; }
export const motivoTirarAcessorio = (c, arma, id) => (!arma || montados(arma)[id] === undefined ? t('combate.motivo.nada') : c.sim.itens.todosDoJogador().includes(arma) ? null : t('combate.motivo.nao_tenho'));
export function tirarAcessorio(c, arma, id) { const { sim } = c; sim.acoes.comecar({ nome: t('combate.acao.desmontando'), segundos: c.B.acessorios[id].tempo, pose: 'mexer', som: { tipo: 'tranca', cada: 2 }, aoFim: () => { if (motivoTirarAcessorio(c, arma, id)) return; const { [id]: cond, ...resto } = arma.acess; if (Object.keys(resto).length) arma.acess = resto; else delete arma.acess; sim.itens.dar(sim.itens.criar(id, { cond })); c.mira = 0; } }); return null; }
/** Opções de montar e tirar no item, ou de encaixar o acessório na arma que está comigo. */
export function opcoesDeAcessorio(c, item, l) {
  for (const id in montados(item)) l.push({ texto: t('combate.acao.tirar_acessorio', { item: t(c.sim.dados.itens[id].nome) }), comando: 'TirarAcessorio', args: { arma: item, id }, prioridade: 0 });
  if (c.B.acessorios[item.tipo]) for (const arma of c.sim.itens.todosDoJogador()) if (!motivoPorAcessorio(c, arma, item)) l.push({ texto: t('combate.acao.por_acessorio', { arma: c.nomeDe(arma).toLowerCase() }), comando: 'PorAcessorio', args: { arma, item }, prioridade: 4 });
  if (c.B.fogo[item.tipo]) for (const i of c.sim.itens.todosDoJogador()) if (c.B.acessorios[i.tipo] && !motivoPorAcessorio(c, item, i)) l.push({ texto: t('combate.acao.montar', { item: t(c.sim.dados.itens[i.tipo].nome) }), comando: 'PorAcessorio', args: { arma: item, item: i }, prioridade: 1 });
}

// ---- inércia ----------------------------------------------------------------------------------------------------
/** 1 = revólver na mão de gente inteira. Comprimento, peso, braço cansado e braço ferido fazem o cano demorar. */
export function inercia(c, ser, item) { const I = c.B.tiro.inercia, kg = c.sim.dados.itens[item.tipo]?.peso_kg || 1; return limitar((1 + (comprimento(c, item) - I.comp_base) * I.comp + (kg - I.quilo_base) * I.quilo) * efeito(c, item, 'inercia') * (1 + cansaco(c, ser) * I.cansaco) / limitar(fatores(c, ser).mira || 1, 0.4, 1.3), I.limites[0], I.limites[1]); }
const largarMira = (c, m, dt) => { c.mira = Math.max(0, c.mira - dt * 2.5); c.miraAng = m ?? null; c.cano = null; c.semEspaco = false; };
export function passoMira(c, dt) {
  const { sim, B } = c, j = sim.jogador, m = j.querer.mira; /* guarda erguida cansa: o peso da arma conta, e para antes de tirar o fôlego de vez */ if (m !== null && m !== undefined && !j.veiculo && !caiu(c, j) && folego(c, j) > B.cansaco.guarda_ate) { const na = j.maos.dir || j.maos.esq; sim.corpo.gastar((B.cansaco.guarda + (na ? sim.dados.itens[na.tipo]?.peso_kg || 0 : 0) * B.cansaco.guarda_quilo) * dt, 0); } const item = m === null || m === undefined ? null : itemDeTiro(c, j); if (!item || c.golpes.has(j.id) || c.recargas.has(j.id) || caiu(c, j)) { if (c.mira > 0 || c.cano !== null) largarMira(c, m, dt); else c.miraAng = m ?? null; return; }
  const T = B.tiro, F = B.fogo[item.tipo], n = nivel(c, j, 'tiro'), peso = inercia(c, j, item), apoio = apoiado(c, j, item); if (c.cano === null) c.cano = j.ang; const falta = giro(c.cano, m), passo = (T.inercia.gira / peso) * dt; c.cano = Math.abs(falta) <= passo ? m : c.cano + Math.sign(falta) * passo; const longe = Math.abs(giro(c.cano, m)); c.miraAng = m;
  const comp = comprimento(c, item) + 0.25; c.semEspaco = comp > T.inercia.parede_de && !!barreira(sim.mundo, j.x, j.z, j.k, j.x + Math.sin(m) * comp, j.z + Math.cos(m) * comp, 1.38, true); if (c.semEspaco) c.pensar('cano_na_parede', 'corpo', 30);
  const teto = limitar(1 - panico(c, j) * T.panico - dor(c, j) * T.dor - (1 - folego(c, j)) * T.folego - (j.vel > 0.2 ? T.mexendo * efeito(c, item, 'mexendo') : 0) - (c.semEspaco ? T.inercia.parede : 0) + n * T.firme_nivel + (apoio ? T.inercia.apoio : 0), 0.05, 1);
  if (longe > T.inercia.perto) { c.mira = Math.max(0, c.mira - passo * T.vira); return; } c.mira = c.mira > teto ? Math.max(teto, c.mira - dt * 2) : Math.min(teto, c.mira + (dt / (F.tempo_mira * peso)) * (1 + n * T.nivel_tempo) * (apoio ? T.inercia.apoio_tempo : 1) * (fatores(c, j).mira || 1));
}
/** Para onde o cano aponta de verdade quando o dedo aperta antes da hora. */
export const desvioDoCano = (c, ser) => (ser === c.sim.jogador && c.cano !== null && ser.querer.mira !== null && ser.querer.mira !== undefined ? giro(ser.querer.mira, c.cano) : 0);
