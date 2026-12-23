// O corpo em palavras: nível, tendência, frase e causa de cada coisa. As frases só trocam quando o estado muda, para a tela não piscar.
import { limitar } from '../core/contas.js';
import { t, frases, temTexto } from '../core/texto.js';
import { nivelDeCalor } from './corpo_calor.js';
import { sujo } from './corpo_higiene.js';
import { magreza } from './corpo_comida.js';
import { bebado, ressaca, falta } from './corpo_vicios.js';
export const cortar = (v, cortes) => { let n = 0; while (n < cortes.length && v >= cortes[n]) n++; return n; };
const br = (v, casas = 1) => v.toFixed(casas).replace('.', ',');
/** "arroz, feijão e ovo" */
export const juntar = (l) => (l.length < 2 ? l[0] || '' : `${l.slice(0, -1).join(', ')} ${t('corpo.e')} ${l[l.length - 1]}`);
const Maiusculo = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/** Valor contínuo de cada medida; serve à tendência. Maior é pior. */
export function medidas(corpo, m) {
  const { b, c, sim } = corpo, agora = sim.tempo.minutos; const mu = c.musculo;
  m.fome = corpo.fome(); m.sede = limitar(c.sede / b.sede.morre_l, 0, 1); m.sono = (sim.sono.sentida?.() ?? 0) / 100; const calor = c.temp - corpo.febre() - 37; m.temperatura = Math.abs(calor) * 0.25 + Math.abs(c.sente) * 0.25; m.folego = c.semFolego ? 1 : 1 - c.folego; m.higiene = sujo(b, c, sim.jogador); m.carga = corpo.carga().parte; m.molhado = c.molhado;
  m.pernas = mu.pernas.dor; m.bracos = mu.bracos.dor; m.costas = mu.costas.dor; m.pescoco = c.dores.pescoco.p; m.dente = c.dores.dente.p; m.colica = c.dores.colica.p; m.ar = corpo.fumaca(); m.vicio = Math.max(falta(b, c.vicio, 'cafeina', agora), falta(b, c.vicio, 'tabaco', agora), falta(b, c.vicio, 'alcool', agora)); m.bebida = Math.max(bebado(b, c.vicio), ressaca(c.vicio, agora) * 0.8);
  m.nutricao = Math.max(corpo.falta('p'), corpo.falta('micro'), corpo.falta('fibra') * 0.6); m.peso = magreza(b, c); m.bexiga = c.banheiro ? c.banheiro.bexiga : 0; m.intestino = c.banheiro ? c.banheiro.intestino : 0; m.ciclo = c.ciclo && c.ciclo.dia < b.ciclo.sangra_dias ? (agora > c.ciclo.ate ? 0.6 : 0.2) + c.ciclo.vazou * 0.4 : 0; return m;
}
const CORTES = { fome: (b) => b.energia.fome.niveis, folego: (b) => b.folego.niveis, higiene: (b) => b.higiene.niveis, carga: (b) => b.carga.niveis, molhado: (b) => b.molhado_niveis, ar: (b) => b.ar.avisa, vicio: (b) => b.vicio_niveis, bebida: (b) => b.dor_niveis, nutricao: (b) => b.nutricao_niveis, peso: (b) => b.magreza_niveis, bexiga: (b) => b.aperto_niveis, intestino: (b) => b.aperto_niveis, ciclo: (b) => b.dor_niveis };
/** Nível 0..4 daquela medida. */
export function nivelDe(corpo, id, v) { const { b, c, sim } = corpo; if (id === 'sede') return cortar(c.sede, b.sede.niveis); if (id === 'sono') return sim.sono.nivel?.() ?? 0; if (id === 'temperatura') return Math.abs(nivelDeCalor(b.calor, c.temp, c.sente, corpo.febre())); return cortar(v, (CORTES[id] || CORTES_DOR)(b)); }
const CORTES_DOR = (b) => b.dor_niveis;
export const SEMPRE = ['fome', 'sede', 'sono', 'temperatura', 'folego', 'higiene', 'carga'];
const AS_VEZES = ['molhado', 'costas', 'pernas', 'bracos', 'pescoco', 'dente', 'colica', 'ar', 'vicio', 'bebida', 'nutricao', 'peso', 'bexiga', 'intestino', 'ciclo'];
export const MEDIDAS = [...SEMPRE, ...AS_VEZES];

// ---- causas ----------------------------------------------------------------------------------------------------------
/** As contas mais pesadas de um assunto, já em palavras: "Está seco e eu corri bastante." */
function razoes(corpo, assunto, max = 2) { const p = corpo.c.porque[assunto]; if (!p) return ''; const minimo = corpo.b.porque.minimo; const l = Object.keys(p).filter((k) => p[k] >= minimo && temTexto(`corpo.porque.${assunto}.${k}`)).sort((x, y) => p[y] - p[x]).slice(0, max).map((k) => corpo.fixa(`corpo.porque.${assunto}.${k}`)); return l.length ? `${Maiusculo(juntar(l))}.` : ''; }
export function ultimaRefeicao(corpo) { const { c, sim } = corpo, u = c.refeicoes[c.refeicoes.length - 1]; if (!u) return null; const nomes = u.tipos.slice(0, 4).map((id) => t(sim.dados.itens[id]?.nome || id).toLowerCase()); const dias = Math.floor(sim.tempo.minutos / 1440) - Math.floor(u.m / 1440), hora = Math.floor((u.m % 1440) / 60); return { nomes, dias, hora, m: u.m, horas: (sim.tempo.minutos - u.m) / 60 }; }
const CAUSA = {
  fome(corpo) { const u = ultimaRefeicao(corpo), r = razoes(corpo, 'fome', 1); const base = !u ? t('corpo.porque.fome_nunca') : t(u.dias === 0 ? 'corpo.porque.comi_hoje' : u.dias === 1 ? 'corpo.porque.comi_ontem' : 'corpo.porque.comi_dias', { comida: Maiusculo(juntar(u.nomes)), h: u.hora, n: u.dias }); return r ? `${base} ${r}` : base; },
  sede(corpo) { const r = razoes(corpo, 'sede', 2), l = corpo.c.bebidoHoje; const base = l < 0.05 ? t('corpo.porque.bebi_nada') : t('corpo.porque.bebi', { l: br(l) }); return r ? `${base} ${r}` : base; },
  temperatura(corpo, nivel) { const lado = corpo.lado() < 0 ? 'frio' : 'calor'; return razoes(corpo, lado, 2) || (nivel ? t(`corpo.porque.${lado}_so`) : t('corpo.porque.ameno')); },
  folego(corpo, nivel) { return razoes(corpo, 'folego', 2) || t(nivel ? 'corpo.porque.folego_so' : 'corpo.porque.folego_bem'); },
  higiene(corpo) { const { c, sim } = corpo, h = c.higiene; const dias = h.banho === null ? null : Math.floor((sim.tempo.minutos - h.banho) / 1440); const r = razoes(corpo, 'higiene', 1); const base = dias === null ? t('corpo.porque.banho_nunca') : dias < 1 ? t('corpo.porque.banho_hoje') : t(dias === 1 ? 'corpo.porque.banho_ontem' : 'corpo.porque.banho_dias', { n: dias }); return r ? `${base} ${r}` : base; },
  carga(corpo) { const p = corpo.carga(); const base = t('corpo.porque.levo', { kg: br(p.kg, p.kg < 10 ? 1 : 0), max: br(p.max, 0) }); return p.torto > 0.4 ? `${base} ${t('corpo.porque.torto')}` : base; },
  molhado(corpo) { return razoes(corpo, 'molhado', 1) || t('corpo.porque.molhado_so'); },
  ar(corpo) { return t(corpo.ar?.motivo ? `corpo.porque.ar_${corpo.ar.motivo}` : 'corpo.porque.ar_so'); },
  vicio(corpo) { const { b, c, sim } = corpo, m = sim.tempo.minutos; let qual = 'cafeina', v = -1; for (const k of ['cafeina', 'tabaco', 'alcool']) { const f = falta(b, c.vicio, k, m); if (f > v) { v = f; qual = k; } } const u = c.vicio[qual].ultima; return u === null ? t(`corpo.porque.sem_${qual}`) : t(`corpo.porque.sem_${qual}_h`, { h: Math.max(1, Math.round((m - u) / 60)) }); },
  bebida(corpo) { return t(bebado(corpo.b, corpo.c.vicio) > 0.05 ? 'corpo.porque.bebi_alcool' : 'corpo.porque.ressaca'); },
  nutricao(corpo) { const p = corpo.falta('p'), v = corpo.falta('micro'), f = corpo.falta('fibra') * 0.6; return t(p >= v && p >= f ? 'corpo.porque.sem_proteina' : v >= f ? 'corpo.porque.sem_vitamina' : 'corpo.porque.sem_fibra'); },
  peso(corpo) { return t('corpo.porque.magro', { kg: br(Math.max(0, corpo.c.pesoInicial - corpo.c.peso)) }); },
  bexiga: () => t('corpo.porque.bexiga'), intestino: () => t('corpo.porque.intestino'), ciclo: (corpo) => t(corpo.sim.tempo.minutos > corpo.c.ciclo.ate ? 'corpo.porque.ciclo_sem' : 'corpo.porque.ciclo', { n: corpo.c.ciclo.dia + 1 }), colica: () => t('corpo.porque.colica'), dente: () => t('corpo.porque.dente'),
};
const causaDaDor = (corpo, id) => { const c = corpo.c, x = c.musculo[id] || c.dores[id]; const chave = `corpo.porque.${id}.${x?.causa}`; return x?.causa && temTexto(chave) ? corpo.diz(chave) : t(`corpo.porque.${id}_so`); };
/** Dor muscular aparece para as telas com o nome inteiro. */
const MUSCULO = { pernas: 'musculo_pernas', bracos: 'musculo_bracos', costas: 'musculo_costas' };
const TOM = { '-1': 'melhora', 1: 'piora' };

/** Uma linha da tela. antes: a mesma linha da última vez, para não trocar a frase à toa. Vinda do salvamento (guardada), só traz nível, lado e horas: o texto é refeito igual. */
export function linha(corpo, id, v, antes) {
  if (id === 'sono') { const s = corpo.sim.sono.linha?.(); if (s) return s; } const nivel = nivelDe(corpo, id, v), tend = corpo.tendenciaDe(id, v, nivel); const lado = id === 'temperatura' ? (corpo.lado() < 0 ? 'frio' : 'calor') : id; const chaveEstado = nivel || id !== 'temperatura' ? `corpo.estado.${lado}.${nivel}` : 'corpo.estado.conforto';
  const agora = corpo.sim.tempo.minutos; if (antes && !antes.guardada && antes.nivel === nivel && antes.tendencia === tend && antes.lado === lado && agora - antes.em < 20) return antes; const mesma = antes && antes.nivel === nivel && antes.lado === lado, desde = mesma ? antes.desde : Math.floor(agora);
  const causa = CAUSA[id] ? CAUSA[id](corpo, nivel) : causaDaDor(corpo, id); const frase = corpo.sorteada(nivel ? `corpo.${lado}.${nivel}` : temTexto(`corpo.bem.${id}`) ? `corpo.bem.${id}` : 'corpo.bem.geral', desde);
  return { id: MUSCULO[id] || id, nome: t(`corpo.nome.${id}`), estado: corpo.diz(chaveEstado), nivel, tendencia: tend, frase: nivel ? `${frase} ${tend ? t(`corpo.tendencia.${TOM[tend]}`) : ''}`.trim() : frase, causa, base: frase, lado, desde, em: mesma && antes.guardada ? antes.em : agora };
}
/** Frase fixa por algumas horas, para a mesma causa não mudar de cara a cada minuto. */
export function escolher(chave, semente) { const l = frases(chave); return l.length ? l[semente % l.length] : t(chave); }
