// Divide um retângulo em cômodos com lógica de casa brasileira: sala na rua, serviço no fundo, quartos afastados, banheiro na parede de fora.
// Tudo em medidas locais: u ao longo da rua, v da rua para os fundos. Peça: { tipo, u, v, w, d, suite?, mais?: [[u, v, w, d]] }.
const ALVO = { sala: 15, jantar: 10, cozinha: 8, quarto: 9.5, quarto_crianca: 8, banheiro: 4, area_servico: 4, deposito: 3.5, escritorio: 8, garagem: 16, varanda: 6 };
const lim = (v, a, b) => Math.max(a, Math.min(b, v));
/** Comprimento bom para um cômodo numa faixa de largura e. */
function quer(t, e, s) { const a = (ALVO[t] || 6) * s.entre(0.85, 1.2); if (t === 'banheiro') return e >= 3 && s.chance(0.35) ? 1 + (e < 3) : 2; if (t === 'area_servico' || t === 'deposito') return lim(Math.round(a / e), e >= 3 ? 1 : 2, 3); return lim(Math.round(a / e), t.startsWith('quarto') ? 3 : 2, 5); }
const minimo = (t, e) => (t === 'banheiro' ? (e >= 3 ? 1 : 2) : t.startsWith('quarto') ? (e >= 4 ? 2 : 3) : t === 'cozinha' && e < 3 ? 3 : t === 'area_servico' || t === 'deposito' ? (e >= 3 ? 1 : 2) : 2);
/** Enche uma faixa (largura e, comprimento L) com os cômodos da fila, na ordem. Devolve [{ tipo, a, n }] cobrindo tudo. */
export function encher(e, L, fila, s) {
  const sai = []; let r = L; for (let q = 0; q < fila.length && r > 0; ) { const t = fila[q]; const m = minimo(t, e); if (m > r) { q++; continue; } let n = Math.min(r, Math.max(m, quer(t, e, s))); if (r - n === 1) n = n > m && s.chance(0.4) ? n - 1 : n + 1; sai.push({ tipo: t, n }); r -= n; fila.splice(q, 1); }
  if (r > 0) { if (!sai.length) sai.push({ tipo: L * e >= 6 && e >= 2 ? 'quarto' : 'deposito', n: L }); else while (r > 0) { const el = sai.filter((p) => p.tipo !== 'banheiro' && p.tipo !== 'area_servico' && p.tipo !== 'deposito'); if (!el.length || (r >= 2 && el.every((p) => p.n * e >= 16))) { sai.push({ tipo: e >= 3 && r >= 3 ? 'escritorio' : 'deposito', n: r }); r = 0; } else { el.sort((a, b) => a.n - b.n); el[0].n++; r--; } } }
  let a = 0; for (const p of sai) { p.a = a; a += p.n; } return sai;
}
/** Tira de uma faixa o cômodo de 1 m: a despensa some no vizinho, o banheiro (e o que mais houver) ganha 1 m do vizinho que tem folga. */
export function semFinos(l) {
  for (let q = 0; q < l.length; q++) { if (l[q].n !== 1 || l.length < 2) continue; const viz = [l[q - 1], l[q + 1]].filter((x) => x && x.tipo !== 'banheiro').sort((a, b) => b.n - a.n)[0] || l[q - 1] || l[q + 1]; if (l[q].tipo === 'deposito') { viz.n++; l.splice(q--, 1); } else if (viz.n >= 3) { viz.n--; l[q].n++; } }
  let a = 0; for (const x of l) { x.a = a; a += x.n; } return l;
}
const vira = (modo, p) => (modo === 'em_pe' ? { ...p, u: p.b, v: p.a, w: p.lb, d: p.la } : { ...p, u: p.a, v: p.b, w: p.la, d: p.lb });

/** Um cômodo só, com banheiro num canto do fundo. */
export function plantaKitnet(w, d, s, tipo = 'barraco') {
  const p = []; if (w * d < 9 || w < 3 || d < 3) { p.push({ tipo, u: 0, v: 0, w, d }); return p; }
  const bw = w >= 4 || d >= 4 ? 2 : 1, bd = bw === 1 ? 2 : w * d >= 16 ? 2 : d >= w ? 2 : 1; const bu = s.chance(0.5) ? 0 : w - bw; p.push({ tipo, u: 0, v: 0, w, d }); p.push({ tipo: 'banheiro', u: bu, v: d - bd, w: bw, d: bd }); return p;
}
/** Sala na frente e duas colunas atrás, sem corredor: a casa pequena que cresceu para o fundo. */
export function plantaColunas(w, d, prog, s) {
  const f = lim(Math.round((w <= 4 ? 13 : 16) * s.entre(0.8, 1.15) / w), 3, Math.max(3, d - 4)), r = d - f; const p = []; let salaW = w;
  if (w >= 7 && s.chance(0.6)) salaW = w - 3; p.push({ tipo: 'sala', u: 0, v: 0, w: salaW, d: f });
  const quartos = prog.quartos, fq = []; for (let q = 0; q < quartos; q++) fq.push(q === 1 ? 'quarto_crianca' : 'quarto');
  if (salaW < w) p.push({ tipo: prog.garagem && f >= 4 ? 'garagem' : fq.shift() || 'escritorio', u: salaW, v: 0, w: w - salaW, d: f });
  if (w === 4) { const col = encher(2, r, ['cozinha', 'banheiro', 'area_servico'], s), col2 = encher(2, r, fq.length ? [...fq] : ['quarto'], s); for (const c of col) p.push({ tipo: c.tipo, u: 0, v: f + c.a, w: 2, d: c.n }); for (const c of col2) p.push({ tipo: c.tipo, u: 2, v: f + c.a, w: 2, d: c.n }); return p; }
  const cw = w <= 5 ? 2 : lim(Math.round(w * 0.42), 2, 4); const serv = encher(cw, r, r >= 6 ? ['cozinha', 'banheiro', 'area_servico', 'deposito'] : r >= 4 ? ['cozinha', 'banheiro'] : ['cozinha'], s); const inti = encher(w - cw, r, r >= 4 || !serv.every((x) => x.tipo !== 'banheiro') ? [...(fq.length ? fq : ['quarto'])] : [...(fq.length ? fq : ['quarto'])], s);
  for (const c of serv) p.push({ tipo: c.tipo, u: 0, v: f + c.a, w: cw, d: c.n }); for (const c of inti) p.push({ tipo: c.tipo, u: cw, v: f + c.a, w: w - cw, d: c.n });
  if (!p.some((x) => x.tipo === 'banheiro') && w >= 6 && r < 4 && w - cw < 5) { const g = p.findIndex((x) => x.v === 0 && x.u > 0); if (g > 0) p.splice(g, 1); p[0].w = w - 2; p.push({ tipo: 'banheiro', u: w - 2, v: 0, w: 2, d: f }); } else if (!p.some((x) => x.tipo === 'banheiro')) { const q = p.find((x) => x.tipo === 'quarto' && x.w * x.d >= 12 && x.d >= 4) || p.find((x) => x.tipo === 'cozinha' && x.w * x.d >= 8 && x.d >= 4) || p.find((x) => x.tipo.startsWith('quarto') && x.w >= 5); if (q) { if (q.d >= 4) { q.d -= 2; p.push({ tipo: 'banheiro', u: q.u, v: q.v + q.d, w: q.w, d: 2 }); } else { q.w -= 2; p.push({ tipo: 'banheiro', u: q.u + q.w, v: q.v, w: 2, d: q.d }); } } }
  return p;
}
/** Corredor com cômodos dos dois lados. modo 'em_pe': corredor da rua para o fundo; 'deitado': corredor ao longo da rua (casa larga, apartamento). */
export function plantaCorredor(w, d, prog, s, modo) {
  const L = modo === 'em_pe' ? d : w, E = modo === 'em_pe' ? w : d; const p = [], poe = (tipo, a, b, la, lb, op) => p.push(vira(modo, { tipo, a, b, la, lb, ...op }));
  const fq = []; for (let q = 0; q < prog.quartos; q++) fq.push(q === 1 && prog.quartos > 2 ? 'quarto_crianca' : 'quarto');
  let c = E <= 5 ? (s.chance(0.5) ? 0 : E - 1) : E === 6 ? s.um([2, 3]) : lim(Math.round((E - 1) * s.entre(0.42, 0.58)), 3, E - 4); if (E > 5 && E - c - 1 < 2) c = E - 3;
  if (modo === 'em_pe') {
    const f = lim(Math.round(16 * s.entre(0.85, 1.25) / Math.min(w, 6)), 3, Math.max(3, L - 5)); const t = L - f >= 7 && s.chance(0.75) ? lim(Math.round(9 / E) + 1, 2, 3) : 0; const M = L - f - t; let salaB = 0, salaL = E;
    if (prog.garagem && E >= 7 && f >= 5) { const g = 3; if (c >= E / 2) { poe('garagem', 0, 0, f, g); salaB = g; salaL = E - g; } else { poe('garagem', 0, E - g, f, g); salaL = E - g; } }
    else if (E >= 8 && prog.quartos > 1) { const g = E >= 10 ? 4 : 3; const t2 = prog.escritorio ? 'escritorio' : fq.shift(); if (c >= E / 2) { poe(t2, 0, 0, f, g); salaB = g; salaL = E - g; } else { poe(t2, 0, E - g, f, g); salaL = E - g; } }
    if (prog.varanda && f >= 5) { poe('varanda', 0, salaB, 2, salaL); poe('sala', 2, salaB, f - 2, salaL); } else poe('sala', 0, salaB, f, salaL);
    poe('corredor', f, c, M, 1); const servico = t ? [] : ['cozinha', 'area_servico'];
    if (t) { const ar = E >= 5 ? 2 : 0; const lado = c < E / 2; poe('cozinha', f + M, lado ? 0 : ar, t, E - ar); if (ar) poe('area_servico', f + M, lado ? E - ar : 0, t, ar); }
    faixas(c, M, f, 0, E - c - 1, c + 1, fq, servico, prog, s, poe, c >= E / 2);
  } else {
    const f = lim(Math.round(15 * s.entre(0.85, 1.2) / lim(E * 0.55, 3, 6)), 3, Math.max(3, L - 5)); const M = L - f; let sB = lim(c + 1 + s.inteiro(0, 1), 3, E - 2); if (E <= 5) sB = E - 2; if (E - sB < 2) sB = E; if (E <= 5 && c === 0) c = E - 1;
    poe('sala', 0, 0, f, sB); if (sB < E) poe('cozinha', 0, sB, f, E - sB); poe('corredor', f, c, M, 1);
    const servico = sB < E ? ['area_servico'] : ['cozinha', 'area_servico']; faixas(c, M, f, 0, E - c - 1, c + 1, fq, servico, prog, s, poe, false, true);
  }
  return p;
}
/** Enche as faixas dos dois lados do corredor. */
function faixas(e1, M, a0, b1, e2, b2, fq, servico, prog, s, poe, servicoNaPrimeira, fundoServico) {
  const banhos = Math.max(1, prog.banheiros); const f1 = [], f2 = []; const tem1 = e1 >= 2, tem2 = e2 >= 2; const serv = fundoServico ? f2 : servicoNaPrimeira || !tem2 ? f1 : f2, outra = serv === f1 ? f2 : f1;
  if (fundoServico) { serv.push(...servico, 'banheiro'); outra.push(...fq.splice(0, Math.ceil(fq.length * 0.6))); serv.push(...fq.splice(0)); } else { if (tem1 && tem2) { serv.push('banheiro'); outra.push(...fq.splice(0, Math.ceil(fq.length * 0.6))); serv.push(...fq.splice(0), ...servico); } else serv.push(...entrelacar(fq.splice(0), ['banheiro']), ...servico); }
  for (let q = 1; q < Math.min(banhos, (tem1 && e1 >= 4) || (tem2 && e2 >= 4) ? banhos - 1 : banhos); q++) (q % 2 ? outra : serv).push('banheiro'); if (prog.escritorio) outra.push('escritorio'); if (prog.deposito) serv.push('deposito'); if (!tem1 && serv === f1) f2.push(...f1.splice(0)); if (!tem2 && serv === f2) f1.push(...f2.splice(0));
  for (const [e, b, f, tem] of [[e1, b1, f1, tem1], [e2, b2, f2, tem2]]) { if (!tem) { if (e === 1) poe('deposito', a0, b, M, 1); continue; }
    if (!f.length) f.push('quarto'); const ps = encher(e, M, f, s); const dentro = b === b1 ? 1 : -1; // lado do corredor
    for (let q = 0; q < ps.length; q++) { const x = ps[q]; if (x.tipo === 'banheiro' && e >= 4) { const viz = ps[q - 1]?.tipo.startsWith('quarto') ? ps[q - 1] : ps[q + 1]?.tipo.startsWith('quarto') ? ps[q + 1] : null; if (x.n < 2 && viz && viz.n > 2) { x.n++; viz.n--; if (ps.indexOf(viz) < q) x.a--; else viz.a++; } const social = 2, resto = e - social; const bs = dentro === 1 ? b + resto : b, br = dentro === 1 ? b : b + social; poe('banheiro', a0 + x.a, bs, x.n, social); poe(viz && resto >= 2 ? 'banheiro' : 'deposito', a0 + x.a, br, x.n, resto, viz && resto >= 2 ? { suite: true } : { closet: !!viz }); continue; } poe(x.tipo, a0 + x.a, b, x.n, e); }
  }
}
const entrelacar = (a, b) => { const r = []; for (let i = 0; i < Math.max(a.length, b.length); i++) { if (a[i]) r.push(a[i]); if (b[i]) r.push(b[i]); } return r; };

/** Casa térrea: tenta alguns partidos e fica com o melhor. */
export function plantaCasa(w, d, prog, s) {
  if (w * d < 20 || w < 4 || d < 5) { if (w * d < 20 || w < 3 || d < 4) return plantaKitnet(w, d, s); }
  let melhor = null, nota = -Infinity; for (let q = 0; q < 8; q++) {
    const op = []; if (w >= 4 && d >= 6) op.push('colunas'); if (w >= 5 && d >= 9) op.push('em_pe', 'em_pe'); if (w >= 9 && d >= 5) op.push('deitado', 'deitado'); if (!op.length) op.push('faixa'); const m = s.um(op); const p = m === 'colunas' ? plantaColunas(w, d, { ...prog }, s) : m === 'faixa' ? plantaFaixa(w, d, { ...prog }, s) : plantaCorredor(w, d, { ...prog }, s, m); const n = notaPlanta(p, prog, w * d) + s.n() * 1.5; if (n > nota) { nota = n; melhor = p; }
  }
  const casa = soltarPresos(melhor); if (!casa.some((x) => x.tipo === 'banheiro')) { const x = ['deposito', 'area_servico', 'escritorio', 'quarto_crianca'].map((t) => casa.find((y) => y.tipo === t)).find(Boolean); if (x) x.tipo = 'banheiro'; } const cama = casa.some((x) => x.tipo.startsWith('quarto')), banho = casa.some((x) => x.tipo === 'banheiro'); return cama && banho ? casa : plantaKitnet(w, d, s); // ninguém mora sem cama e banheiro: não coube, vira casa de um cômodo só
}
/** Casa larga e rasa: cômodos lado a lado. */
function plantaFaixa(w, d, prog, s) {
  const p = [], bw = 2; const sw = lim(Math.round(14 / d), 3, w - 2); p.push({ tipo: 'sala', u: 0, v: 0, w: sw, d }); const r = w - sw; if (r < 3 || d < 4) { const h = d >= 4 ? 2 : 0; if (h) { p.push({ tipo: 'cozinha', u: sw, v: 0, w: r, d: d - h }); p.push({ tipo: 'banheiro', u: sw, v: d - h, w: r, d: h }); } else p.push({ tipo: 'quarto', u: sw, v: 0, w: r, d }); if (!h) { p[0].d = d; p.push({ tipo: 'banheiro', u: 0, v: d - 1, w: 2, d: 1 }); } return p; }
  const b = lim(Math.round(d * 0.45), 2, d - 2); if (r >= 5) { p.push({ tipo: 'quarto', u: sw, v: 0, w: r, d: d - b }); p.push({ tipo: 'cozinha', u: sw, v: d - b, w: r - bw, d: b }); p.push({ tipo: 'banheiro', u: w - bw, v: d - b, w: bw, d: b }); } else { p.push({ tipo: 'quarto', u: sw, v: 0, w: r, d: d - b }); p.push({ tipo: 'banheiro', u: sw, v: d - b, w: r, d: b }); } return p;
}
/** Cômodo de 1 m de largura não existe em casa de gente: a despensa comprida vira parte do vizinho, o banheiro ganha uma fileira do quarto ou da sala ao lado.
 *  O vizinho que cresce em L leva o pedaço em `mais`; o banheiro que avança vai para o fim da lista e é pintado por cima. */
export function engrossar(pecas) {
  const ps = pecas.map((x) => ({ ...x })), sai = new Set(), CEDE = { quarto: 5, quarto_crianca: 4, sala: 4, barraco: 4, escritorio: 4, jantar: 3, cozinha: 3, area_servico: 2 };
  for (const p of [...ps]) {
    const emPe = p.w === 1, comp = emPe ? p.d : p.w; if (Math.min(p.w, p.d) !== 1 || comp < 4 || (p.tipo !== 'deposito' && p.tipo !== 'banheiro')) continue; let melhor = null, nota = 0;
    for (const q of ps) { if (q === p || sai.has(q) || !CEDE[q.tipo]) continue; const lado = emPe ? (q.u + q.w === p.u ? -1 : q.u === p.u + 1 ? 1 : 0) : q.v + q.d === p.v ? -1 : q.v === p.v + 1 ? 1 : 0; if (!lado) continue; const cobre = emPe ? q.v <= p.v && q.v + q.d >= p.v + p.d : q.u <= p.u && q.u + q.w >= p.u + p.w, fundo = emPe ? q.w : q.d; if (p.tipo === 'banheiro' ? !cobre || fundo < 4 : (emPe ? Math.min(q.v + q.d, p.v + p.d) - Math.max(q.v, p.v) : Math.min(q.u + q.w, p.u + p.w) - Math.max(q.u, p.u)) < 2) continue; const n = CEDE[q.tipo] + (cobre ? 3 : 0) + fundo * 0.1; if (n > nota) { nota = n; melhor = [q, lado]; } }
    if (!melhor && p.tipo === 'banheiro') { // não dá para alargar: vira lavabo de 3 m na ponta do corredor e a sobra fica com o vizinho
      const ponta = (a) => (emPe ? { u: p.u, v: a, w: 1, d: 3 } : { u: a, v: p.v, w: 3, d: 1 }), ini = emPe ? p.v : p.u, passa = (x) => ps.some((q) => /^(corredor|sala|escada|barraco)/.test(q.tipo) && encosta(q, x)), a = passa(ponta(ini)) ? ini : ini + comp - 3, b = a === ini ? a + 3 : ini, resto = emPe ? { u: p.u, v: b, w: 1, d: comp - 3 } : { u: b, v: p.v, w: comp - 3, d: 1 }, q = ps.find((x) => x !== p && !sai.has(x) && CEDE[x.tipo] && encosta(x, resto) && !(x.u < resto.u + resto.w && x.u + x.w > resto.u && x.v < resto.v + resto.d && x.v + x.d > resto.v)); if (q) { (q.mais ??= []).push([resto.u, resto.v, resto.w, resto.d]); Object.assign(p, ponta(a)); }
    }
    if (!melhor) continue; const [q, lado] = melhor; if (p.tipo === 'deposito') { sai.add(p); (q.mais ??= []).push([p.u, p.v, p.w, p.d]); continue; } const [u, v, w, d] = emPe ? [lado < 0 ? p.u - 1 : p.u + 1, p.v, 1, p.d] : [p.u, lado < 0 ? p.v - 1 : p.v + 1, p.w, 1]; if (ps.some((x) => x !== q && x !== p && !sai.has(x) && x.u < u + w && x.u + x.w > u && x.v < v + d && x.v + x.d > v)) continue; /* ali corre a escada */ if (emPe) { p.w = 2; if (lado < 0) p.u--; } else { p.d = 2; if (lado < 0) p.v--; } ps.push(ps.splice(ps.indexOf(p), 1)[0]);
  } return ps.filter((p) => !sai.has(p));
}
const encosta = (a, b) => { const hu = Math.min(a.u + a.w, b.u + b.w) - Math.max(a.u, b.u), hv = Math.min(a.v + a.d, b.v + b.d) - Math.max(a.v, b.v); return (hu === 0 && hv > 0) || (hv === 0 && hu > 0); };
const intimo = (t) => t === 'quarto' || t === 'quarto_crianca' || t === 'banheiro';
/** Peças a que só se chega atravessando quarto ou banheiro dos outros (suíte e closet podem). */
function presos(p) { const l = p.filter((x) => x.w > 0 && x.d > 0); const ini = l.find((x) => x.tipo === 'sala' || x.tipo === 'barraco') || l.find((x) => x.tipo === 'escada' || x.tipo === 'corredor'); if (!ini) return []; const bons = new Set([ini]), fila = [ini]; while (fila.length) { const a = fila.pop(); if (intimo(a.tipo)) continue; for (const b of l) if (!bons.has(b) && encosta(a, b)) { bons.add(b); fila.push(b); } } return l.filter((x) => !bons.has(x) && !x.suite && !x.closet); }
/** Quarto preso atrás de outro: derruba a parede e fica um quarto só; se a união não dá um retângulo, o do meio vira saleta. */
export function soltarPresos(p) {
  for (let volta = 0; volta < 4; volta++) { const l = presos(p); if (!l.length) return p; const x = l[0]; const viz = p.filter((y) => y !== x && encosta(x, y)); const une = x.tipo !== 'banheiro' && viz.find((y) => y.tipo !== 'corredor' && y.tipo !== 'corredor2' && y.tipo !== 'escada' && !(y.tipo === 'banheiro' && x.tipo !== 'banheiro') && ((y.u === x.u && y.w === x.w) || (y.v === x.v && y.d === x.d)));
    if (une) { const u = Math.min(x.u, une.u), v = Math.min(x.v, une.v); une.w = Math.max(x.u + x.w, une.u + une.w) - u; une.d = Math.max(x.v + x.d, une.v + une.d) - v; une.u = u; une.v = v; p.splice(p.indexOf(x), 1); } else { const m = viz.find((y) => y.tipo.startsWith('quarto')); if (!m) return p; if (x.tipo === 'deposito') x.closet = true; else if (x.tipo === 'banheiro' && (p.filter((y) => y.tipo === 'banheiro').length > 1 || p.filter((y) => y.tipo.startsWith('quarto')).length < 2)) x.suite = true; else if (p.filter((y) => y.tipo.startsWith('quarto')).length > 1) m.tipo = 'escritorio'; else return p; } } return p;
}
function notaPlanta(p, prog, area) {
  let n = -presos(p).length * 5; const c = {}; for (const x of p) { c[x.tipo] = (c[x.tipo] || 0) + 1; const a = x.w * x.d, m = Math.min(x.w, x.d), f = Math.max(x.w, x.d) / m; if (x.tipo === 'corredor') { n -= a * 0.15; continue; } if (m < 2) n -= x.tipo === 'banheiro' || x.tipo === 'area_servico' ? 0.7 : 3; if (f > 2.6) n -= (f - 2.6) * 1.5; const alvo = ALVO[x.tipo] || 6; n -= Math.max(0, a / (alvo * (area > 110 ? 2.2 : 1.6)) - 1) * 2.5; if (a < alvo * 0.6) n -= 1.5; if (x.tipo === 'deposito') n -= 0.8; }
  const q = (c.quarto || 0) + (c.quarto_crianca || 0); n -= Math.abs(q - prog.quartos) * 1.6; if (!c.cozinha) n -= 8; if (!c.banheiro) n -= 8; if (!c.quarto) n -= 6; if (!c.area_servico && area > 40) n -= 1.5; if (c.sala) { const x = p.find((y) => y.tipo === 'sala'); if (x.w * x.d < 9) n -= 2; } return n;
}

/** Sobrado: a mesma caixa de escada em todos os andares. Devolve { andares: [[peças], ...], escada: { u, v, eixo, faixas } }. faixas: 1 (um lance) ou 2 (vários). */
export function plantaSobrado(w, d, andares, prog, s, { lances = andares - 1, terreo = 'casa' } = {}) {
  const nf = lances > 1 ? 2 : 1; const modos = []; if (d >= 5 && w >= nf + 2) modos.push('em_pe'); if (w >= 5 && d >= nf + 2) modos.push('deitado'); if (!modos.length) return null; const sorteado = d >= w || modos.length < 2 ? modos[0] : s.um(modos), modo = prog.novo && w > 11 && modos.includes('deitado') ? 'deitado' : sorteado; /* a escada corre no lado comprido da casa grande */ const L = modo === 'em_pe' ? d : w, E = modo === 'em_pe' ? w : d; const V = (p) => vira(modo, p);
  const sai = { andares: [] }; const util = E - nf - 1; const zona = (a, b) => { sai.escada = modo === 'em_pe' ? { u: b, v: a, eixo: 0, faixas: nf === 1 ? [0] : [0, 1] } : { u: a, v: b, eixo: 1, faixas: nf === 1 ? [0] : [0, 1] }; };
  if (L < 8 || util < 2) { // compacto: a escada corre na parede do próprio cômodo; o banheiro fica do outro lado e deixa passagem
    const a0 = s.inteiro(0, L - 5), larg = E - nf, bl = Math.min(2, larg - 1); zona(a0, 0); for (let k = 0; k < andares; k++) {
      const principal = k === 0 ? (terreo === 'casa' ? (andares > 1 ? 'sala' : 'barraco') : terreo) : 'quarto'; const ps = k ? [V({ tipo: principal, a: 0, b: nf, la: L, lb: larg }), V({ tipo: 'escada', a: 0, b: 0, la: L, lb: nf, vazada: true })] : [V({ tipo: principal, a: 0, b: 0, la: L, lb: E })]; if (bl >= 1 && larg * L >= 10 && (k < 2 || s.chance(0.5))) ps.push(V({ tipo: 'banheiro', a: s.um(k ? [0, L - 2, 1] : [L - 2, L - 2, 2]), b: E - bl, la: 2, lb: bl })); sai.andares.push(ps); } return sai;
  }
  // faixa da escada (c), corredor, faixa dos cômodos
  const c = E >= 9 ? 3 : E >= 8 ? Math.max(2, nf) : nf; const f = lim(s.inteiro(3, 5), 3, L - 5), t = L - f - 5; const cauda = t >= 2 ? t : 0; const f0 = cauda ? f : L - 5; zona(f0, 0); const resto = E - c - 1;
  for (let k = 0; k < andares; k++) {
    const ps = [], poe = (tipo, a, b, la, lb, op) => ps.push(V({ tipo, a, b, la, lb, ...op })); poe('escada', f0, 0, 5, c); poe('corredor', f0, c, 5, 1);
    if (k === 0) {
      if (terreo === 'casa') { const g = prog.garagem && E >= 7 && f0 >= 5 && modo === 'em_pe' ? 3 : 0; if (g) poe('garagem', 0, E - g, f0, g); poe('sala', 0, 0, f0, E - g); const fila = cauda ? ['banheiro', resto >= 3 ? 'escritorio' : 'deposito'] : ['banheiro', 'cozinha']; for (const x of encher(resto, 5, fila, s)) poe(x.tipo, f0 + x.a, c + 1, x.n, resto); if (cauda) { const ar = E >= 6 ? 2 : 0, copa = prog.novo && cauda >= 3 && cauda * (E - ar) > 34 && E - ar - c - 2 >= 2 ? c + 2 : 0; /* cozinha de 48 m² ninguém tem: vira jantar e cozinha */ if (copa) poe('sala', f0 + 5, 0, cauda, copa, { copa: true }); poe('cozinha', f0 + 5, copa, cauda, E - ar - copa); if (ar) poe('area_servico', f0 + 5, E - ar, cauda, ar); } }
      else { poe(terreo, 0, 0, f0, E); for (const x of encher(resto, 5, ['banheiro', 'deposito'], s)) poe(x.tipo, f0 + x.a, c + 1, x.n, resto); if (cauda) poe('deposito', f0 + 5, 0, cauda, E); }
    } else {
      const q = () => s.um(['quarto', 'quarto', 'quarto_crianca']); if (E >= 7) { // corredor de ponta a ponta
        poe('corredor2', 0, c, f0, 1); if (cauda) poe('corredor2', f0 + 5, c, cauda, 1); const fila = terreo !== 'casa' && k === 1 ? ['quarto', 'cozinha', 'banheiro', 'sala', q()] : ['quarto', 'banheiro', q(), 'quarto', 'escritorio']; for (const x of encher(resto, L, fila, s)) poe(x.tipo, x.a, c + 1, x.n, resto); if (c >= 2) { poe(c >= 3 && f0 >= 3 ? q() : 'deposito', 0, 0, f0, c); if (cauda) poe(c >= 3 && cauda >= 3 ? q() : cauda * c >= 4 ? 'banheiro' : 'deposito', f0 + 5, 0, cauda, c); } else { poe('corredor2', 0, 0, f0, c); if (cauda) poe('corredor2', f0 + 5, 0, cauda, c); }
      } else { const semCozinha = terreo !== 'casa' && k === 1; poe(semCozinha ? 'sala' : 'quarto', 0, 0, f0, E); const fila = semCozinha ? ['banheiro', 'cozinha'] : ['banheiro', resto >= 3 ? q() : 'deposito']; for (const x of encher(resto, 5, fila, s)) poe(x.tipo, f0 + x.a, c + 1, x.n, resto); if (cauda) poe(cauda >= 3 || E * cauda >= 8 ? q() : 'deposito', f0 + 5, 0, cauda, E); }
    }
    sai.andares.push(ps);
  }
  return sai;
}
