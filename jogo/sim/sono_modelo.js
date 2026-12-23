// As contas do sono, sem estado: dois processos (pressão S e relógio C), ciclos, profundidade e tempo para adormecer.
// Servem ao jogador e a qualquer pessoa que durma (npcs podem usar as mesmas funções).
import { limitar, degrauSuave, misturar } from '../core/contas.js';
/** S sobe acordado. horas pode ser fração: somar minuto a minuto dá o mesmo resultado que somar de uma vez. */
export const pressaoAcordado = (S, horas, tau = 18.2) => 1 - (1 - S) * Math.exp(-horas / tau);
/** S desce dormindo, mais depressa quanto melhor a qualidade. */
export const pressaoDormindo = (S, horas, qualidade = 1, tau = 4.2) => S * Math.exp((-horas * qualidade) / tau);
/** Relógio do corpo: pico de sono às 4 h. fase: horas somadas ao pico (quem trabalhava de noite). */
export const circadiano = (hora, fase = 0, pico = 4) => Math.cos((2 * Math.PI * (hora - pico - fase)) / 24);
/** 0 a 100. */
export const fadiga = (S, C, peso = 0.12) => limitar(100 * (S + peso * C), 0, 100);
/** 0 descansado, 1 sonolento, 2 cansado, 3 exausto, 4 no limite. */
export const nivelDaFadiga = (f, cortes) => { let n = 0; while (n < cortes.length && f >= cortes[n]) n++; return n; };
/** Em que ponto do ciclo está quem dorme há tantos minutos: { n (0 é o primeiro), parte 0..1, fase: 'leve'|'profundo'|'sonho' } */
export function ciclo(minutos, b, saida = {}) {
  const n = Math.floor(minutos / b.ciclo_min), parte = (minutos % b.ciclo_min) / b.ciclo_min; const sonho = b.sonho_de[Math.min(n, b.sonho_de.length - 1)];
  saida.n = n; saida.parte = parte; saida.fase = parte >= sonho ? 'sonho' : parte > 0.2 && parte < sonho - 0.12 && b.peso_profundo[Math.min(n, b.peso_profundo.length - 1)] > 0.3 ? 'profundo' : 'leve'; return saida;
}
const C0 = {};
/** Quão fundo é o sono, 0..1. S0: pressão ao adormecer. Os dois primeiros ciclos são os mais fundos. */
export function profundidade(minutos, S0, b) {
  const c = ciclo(minutos, b, C0); if (c.fase === 'sonho') return 0.38; const peso = b.peso_profundo[Math.min(c.n, b.peso_profundo.length - 1)]; const sonho = b.sonho_de[Math.min(c.n, b.sonho_de.length - 1)];
  const arco = degrauSuave(0.02, sonho * 0.45, c.parte) * (1 - degrauSuave(sonho * 0.68, sonho, c.parte)); return limitar(0.14 + 0.86 * peso * (0.55 + 0.6 * S0) * arco, 0, 1);
}
/** Minutos entre deitar e apagar. e: { fadiga, estresse, panico, dor, cafeina 0..1, alcool: bool, cha: bool, ruido 0..1, base (conforto do lugar), cochiloLongo: bool, abstinencia 0..1, traco (soma, 0 = comum), susto: bool } */
export function minutosParaDormir(e, a) {
  const vence = 1 - degrauSuave(a.cansaco_vence[0], a.cansaco_vence[1], e.fadiga); let m = a.min * (1 - a.apaga * degrauSuave(a.apaga_de[0], a.apaga_de[1], e.fadiga)) + a.amplitude * Math.exp(-(e.fadiga - a.centro) / a.escala);
  m *= (1 + a.estresse * (e.estresse || 0) * vence) * (1 + a.panico * (e.panico || 0) * vence) * (1 + a.dor * (e.dor || 0) * (0.4 + 0.6 * vence)) * (1 + a.cafeina * (e.cafeina || 0)) * (1 + a.ruido * (e.ruido || 0)) * (1 + a.abstinencia * (e.abstinencia || 0)) * (1 + a.desconforto * Math.max(0, 1 - (e.base ?? 1))) * Math.max(0.3, 1 + (e.traco || 0));
  if (e.alcool) m *= a.alcool; if (e.cha) m *= a.cha; if (e.cochiloLongo) m *= a.cochilo_longo; if (e.susto) m += a.susto_min * vence; return limitar(m, 2, a.teto);
}
/** Limite de pressão em que o corpo acorda sozinho. De manhã, com o relógio e a luz, acorda mesmo devendo sono. */
export const limiteNatural = (C, b) => b.acordar_s + b.acordar_luz * Math.max(0, b.acordar_c - C);
/** Intervalo [bom, ruim] do balanço lido por uma intensidade de 0 a 1. */
export const fatorDe = ([leve, pesado], x) => misturar(leve, pesado, limitar(x, 0, 1));
/** Chance de um som de força 0..1 acordar. limiar já com traço, álcool e profundidade. */
export const chanceDeAcordar = (forca, limiar, faixa) => degrauSuave(limiar - faixa * 0.25, limiar + faixa * 0.75, forca);
/** Duração (min) e força da inércia. prof 0..1, S no momento de acordar. */
export function inercia(prof, S, natural, b) { const x = b.profundo * prof + b.pressao * degrauSuave(0.12, 0.6, S); const min = limitar((b.min[0] + (b.min[1] - b.min[0]) * x * 1.25) * (natural ? b.natural : 1), b.min[0], b.min[1]); return { min, forca: misturar(b.forca[0], b.forca[1], x) * (natural ? 0.6 : 1) }; }
