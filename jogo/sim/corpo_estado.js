// Junta tudo o que pesa no corpo (fome, sede, sono, carga, temperatura, dor, bebida...) e devolve um multiplicador para cada capacidade.
// Cada condição vira uma força de 0 a 1; a tabela "efeitos" do balanço diz em que ela mexe. Ferida e pânico vêm prontos das equipes deles.
import { limitar, degrauSuave } from '../core/contas.js';
import { magreza } from './corpo_comida.js';
import { bebado, ressaca, falta, tremedeira } from './corpo_vicios.js';
import { sujo } from './corpo_higiene.js';
/** Tudo o que fatores() devolve além de correr. Os seis primeiros são os do contrato. */
export const CHAVES = ['velocidade', 'forca', 'mira', 'percepcao', 'acao', 'visao', 'reacao', 'leitura', 'capricho', 'recuperar', 'equilibrio', 'cicatrizar', 'imunidade', 'aprender'];
export const fatoresNovos = () => { const f = { correr: true }; for (const k of CHAVES) f[k] = 1; return f; };
const faixa = (q, v) => degrauSuave(q[0], q[1], v);

/** Força de cada condição agora, 0..1. Reaproveita o objeto q. */
export function intensidades(corpo, q) {
  const { b, c, sim } = corpo, i = b.intensidade, j = sim.jogador, m = sim.tempo.minutos, sono = sim.sono; const f = sono.sentida?.() ?? 0;
  q.fome = faixa(i.fome, corpo.fome()); q.magreza = magreza(b, c); q.sede = faixa(i.sede, c.sede); q.sono_leve = faixa(i.sono_leve, f); q.sono = faixa(i.sono, f); q.sono_grave = faixa(i.sono_grave, f); q.inercia = sono.inerciaAgora?.() ?? 0;
  const p = corpo.carga(); q.carga = faixa(i.carga, p.parte); q.torto = p.torto;
  q.frio = Math.max(faixa(i.frio_sente, -c.sente) * i.frio_sente[2], 1 - degrauSuave(i.frio[1], i.frio[0], c.temp)); q.frio_grave = 1 - degrauSuave(i.frio_grave[1], i.frio_grave[0], c.temp); const quente = c.temp - corpo.febre(); q.calor = Math.max(faixa(i.calor_sente, c.sente) * i.calor_sente[2], faixa(i.calor, quente)); q.calor_grave = faixa(i.calor_grave, quente);
  q.folego = c.semFolego ? 1 : faixa(i.folego, 1 - c.folego); q.pernas = c.musculo.pernas.dor; q.bracos = c.musculo.bracos.dor; q.costas = c.musculo.costas.dor; q.pescoco = c.dores.pescoco.p; q.dente = c.dores.dente.p; q.colica = c.dores.colica.p;
  q.alcool = bebado(b, c.vicio); q.ressaca = ressaca(c.vicio, m); q.abstinencia = Math.max(falta(b, c.vicio, 'cafeina', m), falta(b, c.vicio, 'tabaco', m), falta(b, c.vicio, 'alcool', m)); q.tremedeira = tremedeira(b, c.vicio, m);
  q.fumaca = faixa(i.fumaca, corpo.fumaca()); q.molhado = faixa(i.molhado, c.molhado); q.sujeira = faixa(i.sujeira, sujo(b, c, j)); q.estufado = faixa(i.estufado, c.estomago.solido + c.estomago.liquido); q.aperto = c.banheiro ? faixa(i.aperto, Math.max(c.banheiro.bexiga, c.banheiro.intestino)) : 0;
  q.sem_proteina = corpo.falta('p'); q.sem_vitamina = corpo.falta('micro'); q.sem_fibra = corpo.falta('fibra'); return q;
}
/** Refaz f no lugar. q: saída de intensidades. */
export function somar(corpo, q, f) {
  const { b, c, sim } = corpo, h = sim.tempo.hora, i = b.intensidade; for (const k of CHAVES) f[k] = 1;
  for (const nome in b.efeitos) { const v = q[nome]; if (!(v > 0.001)) continue; const e = b.efeitos[nome]; for (const k in e) f[k] *= 1 - e[k] * v; }
  f.acao *= 1 + b.cafeina_acao * limitar(c.vicio.cafeina.nivel, 0, 1) * (1 - c.vicio.cafeina.dep); for (const k of CHAVES) if (f[k] < b.minimo_fator) f[k] = b.minimo_fator;
  f.forca *= Math.max(0.4, 1 + corpo.efeito('forca')); f.acao *= Math.max(0.4, 1 + corpo.efeito('acao')); f.mira *= Math.max(0.4, 1 + corpo.efeito('mira')); f.percepcao *= Math.max(0.4, 1 + corpo.efeito('percepcao') + (h >= 19 || h < 5 ? corpo.efeito('percepcao_noite') : 0) + (sim.habilidades.medos?.claro < 0.25 ? corpo.efeito('visao_noturna') : 0)); f.visao *= Math.max(0.45, 1 + corpo.efeito('visao')); if (sim.jogador.vestindo?.casaco?.capuz) f.percepcao *= corpo.b.calor.capuz_tapa;
  const s = sim.saude.fatores(), a = sim.mente.fatores(), g = sim.cordao?.fatores() || a; for (const k of CHAVES) { const vs = s[k] ?? 1, va = (a[k] ?? 1) * (g === a ? 1 : g[k] ?? 1); f[k] *= vs * va; if (f[k] < b.piso_total && vs > 0 && va > 0) f[k] = b.piso_total; }
  f.correr = s.correr !== false && a.correr !== false && g.correr !== false && !c.semFolego && corpo.carga().parte < i.correr_carga && c.temp > i.correr_frio && q.alcool < i.corre_bebado; return f;
}
