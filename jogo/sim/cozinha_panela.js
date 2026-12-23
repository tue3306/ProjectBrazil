// A panela no fogo: esquenta, cozinha, seca, gruda e queima, minuto a minuto. Contas puras, sem jogo em volta.
import { limitar } from '../core/contas.js';
/* Panela: { id, r (receita), vas (item da vasilha ou null), de: [{ tipo, papel, unidades }], kcal, nu, prazer, agua (L), kg, gordura, temp, feito (1 = no ponto), queimou, sem (min sem mexer), grudou,
   por (porções que restam), total, q, contaminada, veneno, quimica, pressao, fora (tirada do fogo), min, estado } */

/** Um minuto. calor: { aceso, forca, graus }. Devolve o estado novo. */
export function minutoNaPanela(B, rec, p, calor, ambiente) {
  p.min++; const ligado = calor.aceso && !p.fora; const seco = p.agua <= 0.02; const massa = B.massa_fogao + p.kg + Math.max(0, p.agua);
  if (ligado) { const alvo = seco ? calor.graus : p.pressao ? 118 : 100; const u = 1 - Math.exp((-B.aquece * calor.forca) / massa); p.temp += (alvo - p.temp) * (seco ? u : Math.min(1, u * 1.6)); }
  else p.temp += (ambiente - p.temp) * (1 - Math.exp(-1 / (B.esfria_min * Math.sqrt(massa))));
  const precisa = rec.seco ? Math.min(B.frita_de, calor.graus * 0.75) : B.cozinha_de;
  if (p.temp >= precisa && !p.ferve) p.feito += ((ligado ? Math.min(1, 0.55 + calor.forca * 0.45) : 0.35) * (p.pressao ? B.pressao_rapidez : 1)) / rec.fogo;
  if (ligado && p.ferve && p.temp >= B.ferve_de) p.feito += 1 / rec.fogo;
  if (ligado && p.temp >= B.ferve_de && p.agua > 0) p.agua = Math.max(0, p.agua - (p.pressao ? B.evapora_pressao : B.evapora_l_min * calor.forca));
  if (ligado && p.temp > 70) {
    p.sem++; if (rec.mexer && p.sem > rec.mexer) { p.grudou = Math.min(1.5, p.grudou + B.mexer.gruda_min); if (p.grudou > 0.8) p.queimou += B.queima_grudado; }
    const limite = rec.seco ? B.ponto.passa - B.passa_seco : p.agua <= 0.02 ? 1.08 : Infinity; if (p.feito > limite || (p.ferve && seco)) p.queimou += B.queima_min * limitar((p.temp - 100) / 120, 0.15, 1.4) * calor.forca;
  }
  return (p.estado = estadoDaPanela(B, p));
}
export function estadoDaPanela(B, p) { const q = B.ponto; return p.queimou >= B.queimado ? 'queimado' : p.feito < q.cru ? 'cru' : p.feito < q.quase ? 'cozinhando' : p.ferve || p.feito <= q.passa ? 'pronto' : 'passado'; }
/** Quanto falta, em minutos, com este fogo. Serve para a frase da tela. */
export function faltaDaPanela(B, rec, p, calor) { if (!calor.aceso || p.fora) return null; const r = (Math.min(1, 0.55 + calor.forca * 0.45) * (p.pressao ? B.pressao_rapidez : 1)) / rec.fogo; const esquentar = p.temp < B.cozinha_de ? 4 + (p.kg + p.agua) * 5 : 0; return Math.max(0, (B.ponto.quase - p.feito) / r) + esquentar; }
export function mexer(B, p) { p.sem = 0; p.grudou = Math.max(0, p.grudou - B.mexer.solta); }
/** Gosto de uma porção agora. base: prazer do prato na tabela. */
export function gostoDaPanela(B, rec, p, base) {
  const g = B.prazer; let v = base + p.prazer; if (p.estado === 'cozinhando' || p.estado === 'cru') v += g.duro; else if (p.estado === 'passado') v += g.passado * limitar((p.feito - B.ponto.passa) / (B.ponto.desmancha - B.ponto.passa), 0.3, 1); if (p.queimou > 0.12) v += g.grudou * limitar(p.queimou / B.queimado, 0, 1); if (p.grudou > 0.5) v += g.grudou * 0.5; return Math.round(limitar(v, g.min, g.max) * 10) / 10;
}
/** Uma porção pronta para virar item: { tipo, extra } */
export function porcaoDaPanela(B, rec, p, base, agora) {
  const q = p.estado === 'queimado', resta = 1 - limitar(p.queimou * 0.45, 0, 0.7); const parte = (q ? B.queimada_kcal : resta) / p.total; const cru = p.estado === 'cru' || p.estado === 'cozinhando'; const nu = {}; for (const k in p.nu) nu[k] = Math.round(p.nu[k] * parte * 100) / 100;
  const risco = limitar(p.contaminada * (cru ? 1 : B.contamina.fogo_mata) + (cru ? B.contamina.cru * limitar(1 - p.feito, 0, 1) : 0), 0, 1);
  const extra = { kcal: Math.round(p.kcal * parte), nutricao: nu, prazer: q ? B.queimada_prazer : gostoDaPanela(B, rec, p, base), temp: Math.round(Math.min(p.temp, B.prato.sai_a)), tempEm: Math.floor(agora), cozido: !cru, leva: p.de.map((d) => d.tipo).filter((t, i, l) => l.indexOf(t) === i), ponto: p.estado };
  if (risco > 0.03) extra.contaminada = Math.round(risco * 100) / 100; const veneno = limitar(p.veneno + p.quimica * B.contamina.quimica, 0, 1); if (veneno > 0.03) extra.veneno = Math.round(veneno * 100) / 100; if (rec.cafeina_x) extra.cafeina = rec.cafeina_x;
  return { tipo: q ? 'comida_queimada' : rec.resultado, extra };
}
