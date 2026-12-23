// Estômago (volume) e energia (kcal) separados; macros, fibra e vitamina; monotonia, prato quente e comida que lembra casa.
import { limitar, degrauSuave, misturar } from '../core/contas.js';
import { t } from '../core/texto.js';
const MACROS = ['p', 'c', 'g', 'fibra', 'micro'];
export const estomagoVazio = () => ({ solido: 0, liquido: 0, kcal: 0, p: 0, c: 0, g: 0, fibra: 0, micro: 0, gordo: 0 });

/** Gasto basal por dia (Mifflin-St Jeor, 1990). */
export const basal = ({ peso, altura, idade, sexo }) => 10 * peso + 6.25 * altura * 100 - 5 * idade + (sexo === 'f' ? -161 : 5);

/** Gramas de proteína, carboidrato, gordura e fibra, e parte da necessidade diária de vitamina e mineral, naquelas kcal. */
export function nutrientes(dados, b, item, kcal) {
  const d = dados.itens[item.tipo] || {}; const n = item.nutricao; if (n) return { p: n.p || 0, c: n.c || 0, g: n.g || 0, fibra: n.fibra || 0, micro: n.micro || 0 };
  let f = b.por_item[item.tipo]; if (!f) for (const e of ['podre', 'legume', 'fruta', 'peixe', 'carne', 'doce', 'gordura', 'proteina', 'prato', 'base', 'tempero', 'alcool']) if (d.etiquetas?.includes(e)) { f = b.fracao_kcal[e]; break; } f ||= b.fracao_kcal.padrao;
  return { p: (kcal * f[0]) / 4, c: (kcal * f[1]) / 4, g: (kcal * f[2]) / 9, fibra: (kcal * f[3]) / 1000, micro: (kcal * f[4]) / 1000 };
}
/** 0 satisfeito a 1 desesperado. */
export function fomeDe(b, c) { const f = b.energia.fome; const vazio = 1 - limitar((c.estomago.solido + c.estomago.liquido * f.agua_engana) / b.estomago.nada_fome_l, 0, 1); return limitar(f.vazio * vazio + f.reserva * (1 - limitar(c.reserva / b.energia.reserva_max, 0, 1)) + f.falta * limitar(c.falta / f.falta_kcal, 0, 1) ** f.falta_curva, 0, 1); }
/** Quanto a pessoa emagreceu além do saudável, 0..1. */
export const magreza = (b, c) => degrauSuave(b.energia.magro[0], b.energia.magro[1], c.peso / c.pesoInicial);
/** Quanto falta de cada nutriente, 0 (em dia) a 1. */
export function carencia(b, c, qual) { const n = b.nutricao, precisa = qual === 'p' ? n.por_dia.p_kg * c.peso : n.por_dia[qual]; const media = c.dieta[qual] / n.tau_dias[qual] / precisa; const lim = n.falta[qual] ?? 0.4; return limitar((lim - media) / lim, 0, 1); }
export const comecoDaDieta = (b, peso) => { const n = b.nutricao, o = {}; for (const k of MACROS) o[k] = n.tau_dias[k] * (k === 'p' ? n.por_dia.p_kg * peso : n.por_dia[k]) * 0.85; return o; };

const SAIDA = { kcal: 0, agua: 0, solido: 0 };
/** Um minuto de digestão. Devolve { kcal, agua, solido } que saíram do estômago (sempre o mesmo objeto). */
export function digerir(b, c) {
  const e = c.estomago, q = b.estomago, antes = e.solido; let kcal = 0;
  if (e.solido > 0) { const saiu = Math.min(1, (q.solido_min * (1 - q.gordura_atrasa * limitar(e.gordo, 0, 1))) / e.solido); kcal = e.kcal * saiu; e.kcal -= kcal; for (const k of MACROS) { const v = e[k] * saiu; e[k] -= v; c.dieta[k] += v; } e.solido *= 1 - saiu; if (e.solido < 0.002) { e.solido = 0; kcal += e.kcal; e.kcal = 0; } }
  else if (e.kcal > 0) { kcal = Math.min(e.kcal, 6); e.kcal -= kcal; for (const k of MACROS) { c.dieta[k] += e[k]; e[k] = 0; } }
  const agua = e.liquido * (1 - Math.exp(-q.liquido_min)); e.liquido = e.liquido - agua < 0.001 ? 0 : e.liquido - agua;
  for (const k of MACROS) c.dieta[k] *= 1 - 1 / 1440 / b.nutricao.tau_dias[k];
  SAIDA.kcal = kcal; SAIDA.agua = agua; SAIDA.solido = antes - e.solido; return SAIDA;
}
/** Gasta e guarda energia durante um minuto. */
export function energia(b, c, entrou, gastou) {
  const e = b.energia; c.reserva += entrou; if (entrou > 0 && c.falta > 0) c.falta = Math.max(0, c.falta - entrou * 0.6); c.reserva -= gastou;
  if (c.reserva < 0) { const f = -c.reserva; c.reserva = 0; c.falta += f; c.peso -= f / misturar(e.kcal_por_kg, e.kcal_por_kg_magro, limitar(c.falta / e.fome.falta_kcal, 0, 1)); } else if (c.reserva > e.reserva_max) { const s = c.reserva - e.reserva_max; c.reserva = e.reserva_max; if (c.peso < c.pesoInicial * e.engorda_max) c.peso += s / e.kcal_por_kg; }
}
export const espaco = (b, c) => b.estomago.max_l - c.estomago.solido - c.estomago.liquido;
/** Quantas vezes comi isso nos últimos dias. */
export function repetido(b, c, tipo, agora) { let n = 0; for (const r of c.refeicoes) if (agora - r.m >= b.estomago.refeicao_min /* a outra metade é a mesma refeição */ && agora - r.m < b.nutricao.monotonia.horas * 60 && r.tipos.includes(tipo)) n++; return n; }

/** Come uma fração do item. Devolve quanto comeu de verdade (0 a fração pedida). corpo: o sistema. */
export function comer(corpo, item, fracao = 1) {
  const { sim, b, c } = corpo; const d = sim.dados.itens[item.tipo]; if (!d || !(fracao > 0)) return 0; const agora = sim.tempo.minutos; const bebida = d.etiquetas.includes('bebida'); const n = b.nutricao;
  const agua = (item.agua_l ?? d.agua_l ?? (bebida ? d.volume_l : (d.peso_kg || 0) * (d.etiquetas.includes('seco') ? 0 : b.sede.agua_da_comida))) || 0, solido = bebida ? 0 : Math.max(0.01, (d.peso_kg || 0.05) - (d.agua_l || 0) * 0.6);
  const cabe = espaco(b, c), pede = (agua * (bebida ? 1 : 0) + solido) * fracao; if (cabe < 0.03) { corpo.falar('corpo.fome.cheio', 'fome', 2); return 0; } if (pede > cabe) fracao *= cabe / pede;
  const cru = d.etiquetas.includes('precisa_cozinhar') && !item.cozido; const kcal = (item.kcal ?? d.kcal ?? 0) * fracao * (cru ? b.estomago.cru_aproveita : 1); const nu = nutrientes(sim.dados, n, item, (item.kcal ?? d.kcal ?? 0) * (cru ? b.estomago.cru_aproveita : 1)); const e = c.estomago; const antesVazio = corpo.fome();
  e.solido += solido * fracao; e.liquido += agua * fracao * (bebida ? 1 : 0.8); e.kcal += kcal; for (const k of MACROS) e[k] += nu[k] * fracao; e.gordo = e.kcal > 0 ? limitar((e.g * 9) / e.kcal, 0, 1) : 0; c.bebidoHoje += agua * fracao; c.hoje.kcal += kcal; for (const k of MACROS) c.hoje[k] += nu[k] * fracao;
  const sal = d.etiquetas.includes('salgado') ? solido * fracao * b.sede.sal_da_comida : 0; if (sal > 0) { c.sede += sal; corpo.culpar('sede', 'comida_salgada', sal); }
  if (d.cafeina || item.cafeina) corpo.cafeina((item.cafeina ?? d.cafeina) * fracao); if (d.alcool) corpo.alcool(d.alcool * fracao, false); if (d.calma) { c.cha = agora + 150; sim.mente.aliviar({ estresse: 0.04 * d.calma * fracao, panico: 0.05 * d.calma * fracao }); }
  // gosto
  const temp = sim.cozinha.temperatura?.(item) ?? item.temp ?? 24, quente = temp >= n.prazer.quente_de; const vezes = repetido(b, c, item.tipo, agora), mono = n.monotonia; const afeto = item.tipo === c.afeto; const frescor = d.validade_dias ? sim.itens.frescor(item) : 1;
  let gosto = (item.prazer ?? d.prazer ?? (cru ? -1.5 : 1)) * Math.min(1, 0.4 + frescor); if (!afeto && d.etiquetas.includes('comida')) gosto = gosto > 0 ? Math.max(mono.piso, gosto * mono.peso ** vezes - Math.max(0, vezes - mono.enjoa) * 0.4) : gosto; if (quente) { gosto += n.prazer.quente; if (corpo.meio.ar < 20 || c.sente < -0.1) gosto += n.prazer.frio_soma * 0.5; c.temp = Math.min(c.temp + 0.12 * fracao, 37.4); } if (afeto) gosto += n.prazer.afeto; const j = sim.jogador, naMesa = !!j.sentado && solido > 0 && sim.mundo.objetosPerto(j.x, j.z, 1.8, j.k).some((o) => sim.dados.moveis[o.tipo]?.marcas?.includes('mesa')); if (j.sentado) gosto += n.prazer.sentado + (naMesa ? n.prazer.mesa : 0); gosto += antesVazio > 0.55 ? n.prazer.fome : 0; gosto = limitar(gosto, -4, n.prazer.max) * Math.min(1, fracao);
  if (gosto > 0) sim.mente.aliviar({ tristeza: gosto * n.prazer.tristeza, estresse: gosto * n.prazer.estresse, tedio: gosto * n.prazer.tedio }); else if (gosto < 0) sim.mente.abalar({ estresse: -gosto * n.prazer.estresse, tristeza: -gosto * n.prazer.tristeza, motivo: t('corpo.causa.comida_ruim') });
  if (!bebida && (quente || item.aberta || d.etiquetas.includes('proteina'))) sim.cheiro.soltar({ tipo: 'comida', x: j.x, z: j.z, k: j.k, forca: (quente ? 0.4 : 0.18) * Math.min(1, 0.4 + fracao), minutos: 20 });
  // memória do que comi
  if (d.kcal) { const u = c.refeicoes[c.refeicoes.length - 1]; if (u && agora - u.m < b.estomago.refeicao_min) { if (!u.tipos.includes(item.tipo)) u.tipos.push(item.tipo); u.kcal += kcal; u.quente ||= quente; } else { c.refeicoes.push({ m: Math.floor(agora), tipos: [item.tipo], kcal, quente }); if (c.refeicoes.length > b.estomago.refeicoes_guardadas) c.refeicoes.shift(); } }
  const nome = t(d.nome).toLowerCase(); const jaLembrou = c.lembrou || -1e9;
  if (frescor < b.risco_comida.podre_de || d.etiquetas.includes('podre')) corpo.falar('corpo.comi.podre', 'comi', 3); else if (cru && kcal > 20) corpo.falar('corpo.comi.cru', 'comi', 3, { nome }); else if (afeto && agora - jaLembrou > 2880) { c.lembrou = agora; corpo.falar(`corpo.comi.afeto`, 'comi', 3, { nome }); } else if (vezes >= mono.enjoa && !bebida) corpo.falar('corpo.comi.repetido', 'comi', 2, { nome, Nome: nome.charAt(0).toUpperCase() + nome.slice(1) }); else if (quente && !bebida && c.sente < -0.1) corpo.falar('corpo.comi.quente', 'comi', 1, { nome }); else if (sal > 0.12) corpo.falar('corpo.comi.salgado', 'comi', 1, { nome }); else if (antesVazio > 0.68) corpo.falar('corpo.comi.com_fome', 'comi', 1, { nome }); else if (naMesa && kcal > 120 && gosto > 0) corpo.falar('corpo.comi.na_mesa', 'comi', 1, { nome });
  risco(corpo, item, d, fracao, frescor, cru); if (e.solido + e.liquido > b.estomago.vomita_l) corpo.vomitar(0.4, 'cheio'); corpo.mudou(); return fracao;
}
function risco(corpo, item, d, fracao, frescor, cru) {
  const { sim, b } = corpo, r = b.risco_comida, s = sim.sementes.para('corpo'); const forte = 1 - limitar(corpo.efeito('estomago'), -0.9, 0.9); const pega = (chance, id, dose) => { if (chance > 0 && s.chance(1 - (1 - limitar(chance * forte, 0, 0.98)) ** Math.min(1, fracao)) /* em duas metades o risco é o da inteira */) sim.saude.adoecer(id, limitar(dose, 0.05, 1)); };
  if (d.etiquetas.includes('podre') || frescor < r.podre_de) pega(r.podre_chance * (d.etiquetas.includes('podre') ? 1 : 1 - frescor / r.podre_de), 'diarreia', 0.35 + 0.6 * fracao); if (item.contaminada > 0) pega(item.contaminada * r.contaminada, 'diarreia', item.contaminada);
  if (cru) for (const k in r.cru) if (d.etiquetas.includes(k) || item.tipo.startsWith(k)) { pega(r.cru[k], 'diarreia', 0.5); break; } if (d.etiquetas.includes('toxico_cru') && !item.cozido && !item.processada) pega(r.toxico, 'intoxicacao', 0.5 + 0.5 * fracao); if (item.veneno > 0) pega(Math.min(0.98, item.veneno * 1.4), 'intoxicacao', item.veneno);
}
/** Bebe. agua: { tratada, turva, quimica, salgada }. Devolve os litros que couberam. */
export function beber(corpo, litros, agua = {}) {
  const { sim, b, c } = corpo, r = b.risco_comida.agua; const l = Math.min(litros, Math.max(0, espaco(b, c))); if (!(l > 0)) { corpo.falar('corpo.sede.cheio', 'sede', 2); return 0; } const s = sim.sementes.para('corpo'); const antes = c.sede; const forte = 1 - limitar(corpo.efeito('estomago'), -0.9, 0.9);
  c.estomago.liquido += l; c.bebidoHoje += l; c.ultimaAgua = Math.floor(sim.tempo.minutos); const turva = agua.turva === true ? 0.7 : Number(agua.turva) || 0, quimica = agua.quimica === true ? 0.8 : Number(agua.quimica) || 0, sal = agua.salgada === true ? 1 : Number(agua.salgada) || 0;
  if (sal > 0) { c.sede += l * b.sede.salgada * sal; corpo.culpar('sede', 'sal', l * 1.5 * sal); if (l > 0.25) corpo.vomitar(0.5, 'sal'); corpo.falar('corpo.sede.salgada', 'bebi', 3); }
  const risco = (turva * r.turva + (agua.tratada ? 0 : r.crua + corpo.dejetoPerto())) * Math.min(2, l * r.por_litro + 0.25) * forte; if (!agua.tratada && s.chance(limitar(risco, 0, 0.9))) sim.saude.adoecer('diarreia', limitar(0.3 + turva * 0.5, 0, 1)); if (quimica > 0 && s.chance(limitar(quimica * r.quimica * (l + 0.3), 0, 0.95))) sim.saude.adoecer('intoxicacao', limitar(quimica * (0.4 + l * 0.6), 0.1, 1));
  if (!sal) { if (quimica > 0.25) corpo.falar('corpo.sede.quimica', 'bebi', 3); else if (turva > 0.35) corpo.falar('corpo.sede.turva', 'bebi', 2); else if (antes > b.sede.niveis[2]) corpo.falar('corpo.sede.alivio', 'bebi', 2); } corpo.mudou(); return l;
}
