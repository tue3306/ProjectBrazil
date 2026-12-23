// Café, cigarro e bebida: efeito, tolerância e a falta que fazem. Sem prêmio e sem sermão: só o corpo cobrando.
import { limitar, degrauSuave } from '../core/contas.js';
import { t } from '../core/texto.js';
const TIPOS = ['cafeina', 'tabaco', 'alcool'];
export const semVicio = () => ({ cafeina: { nivel: 0, dep: 0, ultima: null }, tabaco: { nivel: 0, dep: 0, ultima: null, pulmao: 0 }, alcool: { nivel: 0, dep: 0, ultima: null, pico: 0, ressaca: 0, ressacaAte: 0 } });
/** Quanto a falta aperta agora, 0..1. */
export function falta(b, v, tipo, agora) {
  const x = v[tipo], q = b.vicio[tipo]; if (x.dep < b.vicio.sente_falta || x.nivel > 0.12) return 0; const h = x.ultima === null ? q.falta_h[0] * 0.5 : (agora - x.ultima) / 60; const [a, p, f] = q.falta_h; if (h <= a || h >= f) return 0;
  return limitar(x.dep * q.forca * (h < p ? degrauSuave(a, p, h) : 1 - degrauSuave(p, f, h)), 0, 1);
}
/** 0 sóbrio a 1 caindo. Quem bebe sempre sente menos. */
export const bebado = (b, v) => degrauSuave(b.vicio.alcool.sente[0], b.vicio.alcool.sente[1], v.alcool.nivel * (1 - 0.35 * v.alcool.dep));
export const ressaca = (v, agora) => (agora < v.alcool.ressacaAte ? v.alcool.ressaca : 0);
/** Quanto do sono a cafeína esconde, em pontos de fadiga. */
export const disfarce = (b, v) => { const q = b.vicio.cafeina; return q.tira_sono * limitar(v.cafeina.nivel, 0, 1.3) * (1 - q.tolerancia * v.cafeina.dep); };
export const tremedeira = (b, v, agora) => Math.max(degrauSuave(b.vicio.cafeina.treme_de, b.vicio.cafeina.treme_de * 2, v.cafeina.nivel), falta(b, v, 'alcool', agora));

export function tomarCafeina(corpo, dose) { const { b, c, sim } = corpo, x = c.vicio.cafeina; if (!(dose > 0)) return; x.nivel += dose; x.ultima = Math.floor(sim.tempo.minutos); x.dep = limitar(x.dep + dose * b.vicio.cafeina.dep_dose * (1 - x.dep), 0, 1); if (x.nivel > b.vicio.cafeina.treme_de) corpo.falar('corpo.cafe.demais', 'cafe', 2); corpo.mudou(); }
export function tomarAlcool(corpo, dose) {
  const { b, c, sim } = corpo, x = c.vicio.alcool, q = b.vicio.alcool; if (!(dose > 0)) return; x.nivel += dose; x.pico = Math.max(x.pico, x.nivel); x.ultima = Math.floor(sim.tempo.minutos); x.dep = limitar(x.dep + dose * q.dep_dose * (1 - x.dep), 0, 1); c.sede += dose * q.seca_l; corpo.culpar('sede', 'alcool', dose * 0.5); sim.mente.aliviar({ estresse: Math.min(0.2, dose * q.alivio), panico: Math.min(0.3, dose * q.alivio * 1.5) });
  if (x.nivel > q.vomita_de && sim.sementes.para('corpo').chance(0.45)) corpo.vomitar(0.7, 'alcool'); else if (x.nivel > 1) corpo.falar('corpo.alcool.muito', 'alcool', 2); else corpo.falar('corpo.alcool.pouco', 'alcool', 1); corpo.mudou();
}
export function minutoDosVicios(corpo, m) {
  const { b, c, sim } = corpo, v = c.vicio, q = b.vicio; const caf = v.cafeina, tab = v.tabaco, alc = v.alcool; caf.nivel *= 0.5 ** (1 / 60 / q.cafeina.meia_vida_h); if (caf.nivel < 0.004) caf.nivel = 0; tab.nivel *= 0.5 ** (1 / 60 / q.tabaco.meia_vida_h); if (tab.nivel < 0.004) tab.nivel = 0;
  if (alc.nivel > 0) { alc.nivel = Math.max(0, alc.nivel - q.alcool.some_h / 60); if (alc.nivel > q.alcool.desmaia_de && !sim.jogador.dormindo && sim.sementes.para('corpo').chance(0.05)) sim.sono.desmaiar('alcool', 120 + alc.nivel * 30); if (alc.nivel > q.alcool.desmaia_de * 1.35 && m % 20 === 0) sim.saude.adoecer('intoxicacao', 0.7); if (alc.nivel < 0.15 && alc.pico > 0) { if (alc.pico > q.alcool.ressaca_de) { alc.ressaca = limitar((alc.pico - q.alcool.ressaca_de) / 2.2 + 0.25, 0, 1); alc.ressacaAte = m + q.alcool.ressaca_h * 60 * (0.6 + 0.4 * alc.ressaca); corpo.falar('corpo.alcool.ressaca', 'alcool', 2); } alc.pico = 0; } }
  if (m % 1440 === 0) { for (const k of TIPOS) { v[k].dep *= q[k].dep_dia; if (v[k].dep < 0.01) v[k].dep = 0; } tab.pulmao *= q.tabaco.pulmao_dia; }
  if (m % 10) return; for (const k of TIPOS) { const f = falta(b, v, k, m); if (f <= 0.05) continue; sim.mente.abalar({ estresse: (f * q[k].estresse_h) / 6, motivo: t(`corpo.causa.falta_${k}`) }); if (f > 0.2 && !sim.jogador.dormindo) corpo.falar(f > 0.5 ? `corpo.falta.${k}.2` : `corpo.falta.${k}.1`, `falta_${k}`, 1); }
}
const temFogo = (sim) => sim.itens.todosDoJogador().find((i) => sim.dados.itens[i.tipo]?.etiquetas?.includes('acende') && (i.usos === undefined || i.usos > 0));
export function ligarVicios(corpo) {
  const { sim } = corpo; const ehFumo = (i) => !!i && sim.dados.itens[i.tipo]?.etiquetas?.includes('tabaco');
  sim.comandos.registrar('Fumar', {
    validar: (s, { item }) => { if (!ehFumo(item) || !s.itens.todosDoJogador().includes(item)) return t('corpo.motivo.sem_fumo'); if (s.jogador.dormindo) return t('corpo.motivo.dormindo'); if (s.acoes.atual) return t('motivo.ocupado'); if (corpo.meio.pertoDoFogo) return null; if (!temFogo(s)) return t('corpo.motivo.sem_fogo'); return corpo.meio.chuva > 0.35 ? t('corpo.motivo.chuva_apaga') : null; },
    executar: (s, { item }) => {
      const q = corpo.b.vicio.tabaco; s.acoes.comecar({ nome: t('corpo.fazendo.fumar'), segundos: q.segundos, pose: 'beber', parado: false, aoFim: () => {
        const c = corpo.c, x = c.vicio.tabaco; const fogo = temFogo(s); if (fogo && !corpo.meio.pertoDoFogo) s.itens.gastar(fogo, 1); s.itens.gastar(item, 1); const novato = x.dep < 0.12; x.nivel += q.dose; x.dep = limitar(x.dep + q.dep_dose * (1 - x.dep), 0, 1); x.pulmao = limitar(x.pulmao + q.pulmao_dose, 0, 1); x.ultima = Math.floor(s.tempo.minutos); c.fumou = x.ultima;
        s.mente.aliviar({ estresse: novato ? q.alivio_novo : q.alivio, tedio: 0.05 }); if (novato) { c.folego = Math.max(0, c.folego - 0.35); s.som.emitir({ tipo: 'tosse', x: s.jogador.x, z: s.jogador.z, k: s.jogador.k, fonte: s.jogador }); } corpo.falar(novato ? 'corpo.fumo.novato' : x.dep > 0.5 ? 'corpo.fumo.dependente' : 'corpo.fumo.comum', 'fumo', 2); corpo.mudou(); s.eventos.emitir('item:usou', { item });
      } });
    },
  });
  sim.interacoes.registrar((s, a) => (a.tipo === 'item' && ehFumo(a.item) ? [{ texto: t('corpo.acao.fumar'), comando: 'Fumar', args: { item: a.item }, prioridade: 6 }] : null));
}
/** Para a tela: [{ id, nivel 0..1, dependencia 0..1, falta 0..1, frase }] só do que pesa. */
export function quadroDosVicios(corpo) { const { b, c, sim } = corpo, m = sim.tempo.minutos, l = []; for (const k of TIPOS) { const x = c.vicio[k], f = falta(b, c.vicio, k, m); if (x.dep < 0.1 && x.nivel < 0.05) continue; l.push({ id: k, nome: t(`corpo.vicio.${k}`), nivel: limitar(x.nivel, 0, 1), dependencia: x.dep, falta: f, frase: t(f > 0.5 ? `corpo.vicio.falta_muita` : f > 0.05 ? `corpo.vicio.falta_pouca` : x.nivel > 0.1 ? 'corpo.vicio.no_corpo' : 'corpo.vicio.quieto') }); } return l; }
