// Peças do item: cabo e lâmina, cano e mecanismo, cada uma com a condição e o teto dela. A condição do item é a da pior peça.
import { limitar } from '../core/contas.js';
import { t } from '../core/texto.js';
import { juntar, gastar, ferramentas, motivoDaFalta, segundosDe, nomeDoItem, nomeDoPapel, aviso, aprender, entregar } from './oficio_comum.js';

const soma = (s) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };
const cem = (v) => Math.round(v * 1000) / 1000; const num = (v, p) => (typeof v === 'number' && Number.isFinite(v) ? limitar(v, 0, 1) : p);

/** As peças deste tipo de item: { cabo: { gasta }, lamina: { gasta } } ou null, para o que é uma peça só. */
export const conjunto = (dados, tipo) => { const B = dados['balance/oficio'].partes; return B.conjuntos[B.itens[tipo]] || null; };
/** → [{ id, c, t }] na ordem do conjunto, ou null. Só lê: item nunca usado ganha peças coerentes com a condição que ele já tem. */
export function lerPartes(dados, item) {
  const C = item && conjunto(dados, item.tipo); if (!C) return null; const ids = Object.keys(C), cond = num(item.cond, 1), teto = num(item.teto, 1); let l;
  if (item.partes && ids.every((id) => Array.isArray(item.partes[id]))) l = ids.map((id) => { const c = num(item.partes[id][0], cond); return { id, c, t: Math.max(c, num(item.partes[id][1], 1)) }; });
  else { const h = soma(String(item.id || item.tipo)), ruim = ids[h % 3 === 0 ? 0 : ids.length - 1]; l = ids.map((id, i) => ({ id, c: id === ruim ? cond : cem(cond + (1 - cond) * (0.25 + ((h >> (i + 3)) % 5) / 10)), t: Math.max(teto, id === ruim ? cond : 0) })); for (const p of l) p.c = Math.min(p.c, Math.max(p.t, cond)); }
  // quem mexeu só na condição geral (chuva, ferrugem, queda) mexeu na peça mais fraca
  const pior = l.reduce((a, b) => (b.c < a.c ? b : a)); if (Math.abs(pior.c - cond) > 0.004) { pior.c = cond; pior.t = Math.max(pior.t, cond); for (const p of l) if (p.c < cond) p.c = cond; } return l;
}
export function porPartes(item, l) { item.partes = {}; for (const p of l) item.partes[p.id] = [cem(p.c), cem(p.t)]; const pior = l.reduce((a, b) => (b.c < a.c ? b : a)); item.cond = cem(pior.c); item.teto = cem(pior.t); if (item.teto >= 1) delete item.teto; }
/** Uso normal: a peça que trabalha gasta inteiro, a outra gasta a parte dela. Devolve false se o item não tem peças. */
export function gastarPartes(dados, item, quanto) { const l = lerPartes(dados, item); if (!l) return false; const C = conjunto(dados, item.tipo); for (const p of l) p.c = Math.max(0, p.c - quanto * C[p.id].gasta); porPartes(item, l); return true; }
export const nomeDaParte = (id) => t(`oficio.parte.${id}`);
const estado = (c) => (c <= 0.1 ? 'fim' : c < 0.35 ? 'ruim' : c < 0.7 ? 'gasta' : 'boa');

export class Partes {
  constructor(conserto) { this.c = conserto; this.sim = conserto.sim; this.b = this.sim.dados['balance/oficio'].partes; }
  ligar() {
    this.sim.comandos.registrar('TrocarParte', { validar: (s, { item, parte, jeito }) => { if (!item || !s.dados.itens[item.tipo]) return t('oficio.motivo.nao_existe'); const j = this.trocas(item).find((x) => x.parte === parte && (!jeito || x.jeito === jeito)); return !j ? t('oficio.motivo.sem_jeito') : j.motivo || (s.acoes.atual ? t('motivo.ocupado') : this.c.est.olhar(true).itens.some((x) => x.item === item) ? null : t('motivo.longe')); }, executar: (s, a) => this.trocar(a) });
  }
  ler(item) { return lerPartes(this.sim.dados, item); }
  /** Em qual peça este jeito de consertar mexe: afiar é na lâmina, amarrar é no cabo; sem dono certo, vai na pior que ainda melhora. */
  doJeito(item, id) { const l = this.ler(item); if (!l) return null; const certa = l.find((p) => (this.b.conserta[id] || []).includes(p.id)); if (certa) return certa; return [...l].sort((a, b) => a.c - b.c).find((p) => p.c < p.t - 0.1) || l.reduce((a, b) => (b.c < a.c ? b : a)); }
  /** Outro item igual, à mão, que empresta a peça melhor. */
  doador(item, parte) { let m = null; const minha = this.ler(item).find((p) => p.id === parte); for (const { item: o, veste } of this.c.est.itens) { if (o === item || veste || o.tipo !== item.tipo || o.projeto || o.memoria || o.id === this.sim.jogador.memoria) continue; const p = this.ler(o)?.find((x) => x.id === parte); if (p && p.c > minha.c + 0.08 && (!m || p.c > m.p.c)) m = { item: o, p }; } return m; }
  /** Tudo o que dá para trocar: → [{ parte, jeito: 'nova'|'outra', texto, precisa, minutos, motivo }] */
  trocas(item) {
    const l = this.ler(item); if (!l || item.projeto) return []; const { sim } = this, est = this.c.est; est.olhar(); const s = [];
    for (const p of l) {
      if (p.c > 0.93 && p.t > 0.95) continue; const T = this.b.troca[p.id], nome = nomeDaParte(p.id);
      if (T?.papeis) { const j = juntar(sim, est, T, { fora: new Set([item.id]) }), f = ferramentas(sim, est, T), nivel = sim.habilidades.nivel(T.habilidade); s.push({ parte: p.id, jeito: 'nova', texto: t('oficio.troca.nova', { parte: nome }), precisa: T.papeis.map((x) => nomeDoPapel(sim.dados, x)), minutos: T.minutos, motivo: nivel < T.nivel ? t('oficio.troca.nivel', { n: T.nivel, o: t(sim.dados.habilidades[T.habilidade].nome) }) : !j.ok ? motivoDaFalta(sim, T, j) : f.ok ? null : t('oficio.motivo.falta_ferramenta', { o: f.falta.toLowerCase() }) }); }
      const d = this.doador(item, p.id); if (d || !T?.papeis) s.push({ parte: p.id, jeito: 'outra', texto: t('oficio.troca.outra', { parte: nome }), precisa: [nomeDoItem(sim, item)], minutos: this.b.doador_min, motivo: d ? null : t('oficio.troca.sem_outra', { o: nomeDoItem(sim, item) }) });
    } return s.sort((a, b) => !!a.motivo - !!b.motivo);
  }
  trocar({ item, parte, jeito }) {
    const { sim } = this, q = this.trocas(item).find((x) => x.parte === parte && (!jeito || x.jeito === jeito) && !x.motivo), T = this.b.troca[parte] || {}, nome = nomeDoItem(sim, item); const hab = T.habilidade || 'mecanica';
    sim.acoes.comecar({ nome: t('oficio.fazendo.trocar_parte', { o: nome }), segundos: segundosDe(sim, q.minutos * Math.max(this.c.b.tempo.minimo, 1 - sim.habilidades.nivel(hab) * this.c.b.tempo.nivel)), pose: 'pregar', som: { tipo: 'martelo', cada: 1.2 }, aoFim: () => {
      this.c.est.olhar(true); const vale = this.trocas(item).find((x) => x.parte === parte && x.jeito === q.jeito); if (!vale || vale.motivo || !this.c.est.itens.some((x) => x.item === item)) return aviso(sim, 'oficio.parou', { por: vale?.motivo || t('motivo.longe') }, 'ruim'); const l = this.ler(item), p = l.find((x) => x.id === parte);
      if (q.jeito === 'nova') { const j = juntar(sim, this.c.est, T, { fora: new Set([item.id]) }), f = ferramentas(sim, this.c.est, T); gastar(sim, j); this.c.o.gastarFerramenta(f, T, T.minutos); p.c = 1; p.t = 1; }
      else { const d = this.doador(item, parte); p.c = d.p.c; p.t = d.p.t; sim.itens.gastar(d.item, 1); entregar(sim, 'sucata_metal', 1); }
      porPartes(item, l); if (item.corpo !== undefined) item.corpo = Math.max(item.corpo, item.cond); item.trocas = (item.trocas || 0) + 1; aprender(sim, hab, q.minutos, T.dificuldade ?? 0.3); aviso(sim, 'oficio.trocou_parte', { o: nome, parte: nomeDaParte(parte).toLowerCase() }, 'bom'); sim.eventos.emitir('consertou', { item, jeito: 'trocar_parte', capricho: 'bem_feito' });
    } }); return { texto: t('oficio.comecou_conserto', { o: nome }) };
  }
  /** "Cabo: firme. Lâmina: gasta; já não volta a mais de 70%." */
  descrever(item) { const l = this.ler(item); if (!l) return []; return l.map((p) => { const s = t(`oficio.parte.${estado(p.c)}`, { parte: nomeDaParte(p.id) }); return p.t < 0.97 ? `${s} ${t('oficio.parte.teto', { n: Math.round(p.t * 100) })}` : s; }); }
  /** Para a tela: [{ id, nome, cond, teto }] */
  quadro(item) { return (this.ler(item) || []).map((p) => ({ id: p.id, nome: nomeDaParte(p.id), cond: p.c, teto: p.t })); }
  opcoes(item) { return this.trocas(item).filter((q) => { const p = this.ler(item).find((x) => x.id === q.parte); return p.c < 0.6 || p.t < 0.75; }).slice(0, 2).map((q) => ({ texto: `${q.texto} (${nomeDoItem(this.sim, item)})`, comando: 'TrocarParte', args: { item, parte: q.parte, jeito: q.jeito }, prioridade: q.motivo ? -2.2 : 2.5 })); }
}
