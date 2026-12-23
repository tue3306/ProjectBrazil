// Monta as cenas de data/historias.json dentro dos cômodos: o que aconteceu ali, contado por coisas, sangue e papel.
import { DU, DV, OP, SOLIDO, COISA, DEGRAU, FURO, SUSPENSO, DIREITA, FUNDOS } from './predios_obra.js';
import { largarItem } from './mobilia.js';

/** Apelidos de alvo: a cena fala "cama" e serve qualquer cama. */
const GRUPOS = {
  cama: ['cama_casal', 'cama_solteiro', 'beliche', 'colchao'], cama_casal: ['cama_casal'], mesa: ['mesa', 'mesa_plastico', 'mesa_centro'], tampo: ['mesa', 'mesa_plastico', 'escrivaninha', 'mesa_centro', 'comoda', 'criado_mudo', 'rack_tv', 'balcao', 'bancada', 'estante'], assento: ['cadeira', 'poltrona', 'cadeira_plastico', 'sofa', 'banco_praca', 'banco_igreja'], sofa: ['sofa', 'poltrona', 'cama_solteiro'],
  guarda: ['guarda_roupa', 'comoda', 'armario_aco', 'estante'], fogao: ['fogao', 'fogao_lenha'], geladeira: ['geladeira', 'geladeira_bebida', 'freezer'], pia: ['pia_cozinha', 'pia_banheiro', 'tanque'], maca: ['maca', 'cama_solteiro'], altar: ['altar', 'oratorio'], balcao: ['balcao', 'caixa_registradora', 'escrivaninha'], prateleira: ['prateleira_mercado', 'prateleira_farmacia', 'prateleira_galpao', 'prateleira_ferramenta', 'estante_livros', 'arquivo'], tv: ['rack_tv', 'televisao'], chuveiro: ['chuveiro', 'vaso_sanitario'], carteira: ['carteira_escolar'],
};
const PENDURA = new Set(['quadro', 'cartaz', 'armario_aereo', 'armario_banheiro', 'quadro_negro', 'fio_eletrico', 'bandeirola', 'imagem_santo']);
const n = (s, q) => (q === undefined ? 1 : Array.isArray(q) ? s.inteiro(q[0], q[1]) : q);
const um = (s, q) => (Array.isArray(q) ? s.um(q) : q);

/** Escolhe e monta cenas no prédio inteiro, e deixa bilhetes e cartazes. comodos: sem os de céu aberto. est(r) → estado. */
export function contarHistorias(o, c, comodos, est) {
  const H = o.pl.dados.historias; if (!H?.cenas) return; const { s } = c; const lidos = new Set(); o.cenas = []; const total = comodos.length; const quer = total <= 3 ? (s.chance(0.4) ? 1 : 0) : total <= 14 ? s.porPeso({ 0: 30, 1: 52, 2: 18 }) | 0 : Math.min(9, Math.round(total / 11) + 1); const cx = { o, c, s, lidos, H, est };
  // cada par (cômodo, cena) que serve concorre com o seu peso; o que já apareceu na vizinhança perde a vez
  const memoria = lembrar(o.pl), tabela = tabelaDe(H); cx.memoria = memoria; if (quer) { const pares = []; for (const r of comodos) { if (r.cels.length < 3) continue; const e = est(r); for (const id of tabela.get(r.tipo) || []) { const h = H.cenas[id]; if ((h.areaMin || 0) > r.cels.length || (h.areaMax && h.areaMax < r.cels.length) || (h.estados && !h.estados.includes(e)) || (h.tipos && !h.tipos.includes(c.tipo)) || (h.regioes && !h.regioes.includes(c.regiao)) || (h.andar && (h.andar === 'alto' ? r.k < 1 : h.andar === 'fundo' ? r.k >= 0 : r.k !== 0))) continue; pares.push({ r, id, p: ((h.peso ?? 1) * (h.tipos ? 2 : 1)) / (1 + 4 * (memoria.get(id) || 0)) }); } }
    for (let feitas = 0, volta = 0; feitas < quer && pares.length && volta < 40; volta++) { let total = 0; for (const x of pares) total += x.p; let v = s.n() * total, i = 0; while (i < pares.length - 1 && (v -= pares[i].p) >= 0) i++; const { r, id } = pares[i]; const foi = montar(cx, r, id); if (foi) { feitas++; memoria.set(id, (memoria.get(id) || 0) + 1); } for (let j = pares.length - 1; j >= 0; j--) if (foi ? pares[j].id === id || pares[j].r === r : pares[j].r === r && pares[j].id === id) pares.splice(j, 1); } }
  papeis(cx, comodos.filter((r) => !r.ar), est);
}
/** O que já foi contado neste setor: cena ou bilhete → quantas vezes. */
const CONTADAS = new WeakMap(); const lembrar = (pl) => CONTADAS.get(pl) || CONTADAS.set(pl, new Map()).get(pl);
const TABELAS = new WeakMap();
function tabelaDe(H) { let t = TABELAS.get(H); if (!t) { TABELAS.set(H, (t = new Map())); for (const [id, h] of Object.entries(H.cenas)) for (const q of h.comodos) (t.get(q) || t.set(q, []).get(q)).push(id); } return t; }

/** Monta uma cena num cômodo. Falhou um passo obrigatório: desiste e desfaz o que pôs. */
export function montar(cx, r, id) {
  const { o } = cx, h = cx.H.cenas[id]; const cena = { ...cx, r, nomes: {}, postos: [], id }; for (const p of h.passos) { if (p.chance !== undefined && !cx.s.chance(p.chance)) continue; const ok = PASSOS[p.faz](cena, p); if (!ok && p.obriga) { for (const g of cena.postos) if (r.moveis.includes(g)) o.tirar(g); return false; } }
  for (const g of cena.postos) g.o.historia = id; o.cenas.push({ id, k: r.k, u: r.u0, v: r.v0, comodo: r.tipo }); o.ponto('historia', (r.u0 + r.u1) >> 1, (r.v0 + r.v1) >> 1, r.k, { cena: id }); return true;
}
/** Acha o alvo: nome dado na cena, grupo de móveis, tipo, "porta", "janela". */
function alvo(q, qual) {
  if (!qual) return null; if (q.nomes[qual]) return q.nomes[qual]; const { r, o, s } = q; if (qual === 'porta' || qual === 'janela') { const p = qual === 'porta' ? s.um(r.portas.filter((x) => x.k === r.k)) : o.janelas.find((j) => j.sala === r); if (!p) return null; const dentro = qual === 'janela' || o.salaEm(r.k, p.u, p.v) === r; return { u: dentro ? p.u : p.u + DU[p.l], v: dentro ? p.v : p.v + DV[p.l], du: 1, dv: 1, k: r.k, face: OP[p.l], vao: p }; }
  const tipos = GRUPOS[qual] || [qual]; const l = r.moveis.filter((g) => tipos.includes(g.tipo) && !g.o.sobre); if (!l.length) return null; const primeiro = tipos.find((t) => l.some((g) => g.tipo === t)); const g = s.um(l.filter((x) => x.tipo === primeiro)); return g;
}
/** Põe uma coisa conforme "onde". */
function colocar(q, p, tipo, campos) {
  const { o, r, s } = q; const a = p.alvo ? alvo(q, p.alvo) : null; if (p.alvo && !a) return null; const m = o.moveisT[tipo]; const um1 = m.tam[0] * m.tam[1] === 1; let g = null;
  if (p.onde === 'sobre') { if (!a || o.moveisT[a.tipo]?.solido === undefined) return null; const alto = o.moveisT[a.tipo].alto, deitada = GRUPOS.cama.includes(a.tipo) || a.tipo === 'maca'; const [du, dv] = o.pegada(tipo, a.face); const vagas = []; for (let j = 0; j + dv <= a.dv; j++) for (let i = 0; i + du <= a.du; i++) vagas.push([a.u + i, a.v + j]); if (!vagas.length) return null; a.usados ??= []; const v = vagas.find(([x, y]) => !a.usados.includes(`${x},${y}`)) || s.um(vagas); a.usados.push(`${v[0]},${v[1]}`); g = o.por(tipo, v[0], v[1], r.k, a.face, { alt: +(deitada ? Math.min(alto, 0.55) : alto).toFixed(2), sobre: a.o.id, ...campos }); return g; }
  if (PENDURA.has(tipo)) return o.pendurar(r, tipo, { extra: campos, ...(a ? { perto: a } : {}) }); if (p.onde === 'parede' || p.onde === 'canto') return o.encostar(r, tipo, { extra: campos, frente: false, canto: p.onde === 'canto' ? 2 : 0, sorte: 1.5, ...(a ? { perto: a } : {}) });
  if (um1 && !m.solido) { const op = { mesmoComCoisa: SUSPENSO.has(tipo) || p.onde === 'em', ...(a ? { perto: a } : {}) }; const l = o.chaoLivre(r, op); if (!l || (p.raio && a && Math.abs(l.u - a.u) + Math.abs(l.v - a.v) > p.raio + a.du + a.dv)) return null; return o.por(tipo, l.u, l.v, r.k, p.face ?? s.inteiro(0, 3), campos); }
  return o.soltar(r, tipo, { extra: campos, naPassagem: !m.solido, sorte: a ? 0.6 : 2, ...(a ? { perto: a } : p.onde === 'meio' ? { centro: 1.2 } : {}) }) || null;
}
const guardar = (q, p, g) => { if (g) { q.postos.push(g); if (p.nome) q.nomes[p.nome] = g; } return g; };

/** Ralo entupido: água parada no piso inteiro do cômodo. */
export function alagar(o, r) { const y = o.p.base + r.k * 3, W = o.W, { oc } = o.nivel(r.k); for (const i of r.cels) if (!(oc[i] & (DEGRAU | FURO))) o.pl.piso(o.x(i % W, (i / W) | 0), o.z(i % W, (i / W) | 0), r.k, y, 'agua_rasa', r.i); r.alagado = true; return true; }

const PASSOS = {
  agua: (q) => alagar(q.o, q.r),
  /** Qualquer móvel, corpo ou marca. */
  por(q, p) { let ok = false; for (let i = 0, t = n(q.s, p.qtd); i < t; i++) { const tipo = um(q.s, p.tipo); const g = colocar(q, p, tipo, p.campos && { ...p.campos }); if (guardar(q, p, g)) ok = true; } return ok; },
  item(q, p) { let ok = false; const { o, r, s } = q; for (let i = 0, t = n(s, p.qtd); i < t; i++) { const tipo = um(s, p.tipo); const g = p.onde === 'sobre' ? colocar(q, p, 'item_chao', {}) : (() => { const a = p.alvo ? alvo(q, p.alvo) : null; const l = (!p.alvo || a) && o.chaoLivre(r, { mesmoComCoisa: true, ...(a ? { perto: a } : {}) }); return l ? largarItem(o, l.u, l.v, r.k, tipo) : null; })(); if (!g) continue; if (!g.o.item) Object.assign(g.o, { item: { id: `g${g.o.id}`, tipo, qtd: 1, cond: 0.6, nasc: 0, umid: 0 }, dx: +(s.n() * 0.5 - 0.25).toFixed(2), dz: +(s.n() * 0.5 - 0.25).toFixed(2) }); if (p.campos) Object.assign(g.o.item, p.campos); if (guardar(q, p, g)) ok = true; } return ok; },
  /** Papel escrito. texto: id; fio: próximo do fio; sem os dois, um que combine com o lugar. */
  bilhete(q, p) { const novos = [].concat(p.texto ?? []).filter((t) => !q.lidos.has(t)); const ineditos = novos.filter((t) => !q.memoria.has(`b:${t}`)); const id = p.texto ? (novos.length ? q.s.um(ineditos.length ? ineditos : novos) : null) : escolherBilhete(q, q.r, p.fio); if (!id || q.lidos.has(id)) return !p.obriga; const g = colocar(q, p, 'bilhete', { textoId: `bilhete.${id}` }) || colocar(q, { onde: 'chao' }, 'bilhete', { textoId: `bilhete.${id}` }); if (g) leu(q, id); return !!guardar(q, p, g); },
  /** Poças juntas do alvo. */
  sangue(q, p) { const { o, r, s } = q, a = p.alvo ? alvo(q, p.alvo) : null; if (p.alvo && !a) return false; for (let i = 0, t = n(s, p.qtd ?? [1, 3]); i < t; i++) { const l = i === 0 && a && !a.vao ? { u: a.u, v: a.v } : o.chaoLivre(r, { mesmoComCoisa: true, ...(a ? { perto: a } : {}) }); if (l) guardar(q, i ? {} : p, o.por('poca_sangue', l.u, l.v, r.k, s.inteiro(0, 3), { sangue: +s.entre(0.5, 1).toFixed(2), ...(p.campos || {}) })); } return true; },
  /** Rastro contínuo de um alvo até outro, atravessando portas: { de, ate: 'porta' | 'saida' | 'escada' | tipo de cômodo }. */
  arrasto(q, p) { const a = alvo(q, p.de) || q.o.chaoLivre(q.r, { mesmoComCoisa: true }); return !!a && rastro(q, a, p.ate || 'porta', p.max || 14); },
  /** Mexe em móveis que já estão ali. */
  movel(q, p) { const l = q.r.moveis.filter((g) => (GRUPOS[p.tipo] || [p.tipo]).includes(g.tipo)); if (!l.length) return false; for (const g of p.todos ? l : q.s.embaralhar(l).slice(0, n(q.s, p.qtd))) Object.assign(g.o, p.campos); return true; },
  tirar(q, p) { const l = q.r.moveis.filter((g) => (GRUPOS[p.tipo] || [p.tipo]).includes(g.tipo) && !g.o.historia); for (const g of q.s.embaralhar(l).slice(0, n(q.s, p.qtd))) q.o.tirar(g); return true; },
  porta(q, p) { const l = q.r.portas.filter((x) => x.o); if (!l.length) return false; for (const x of l) Object.assign(x.o, p.campos); return true; },
  janela(q, p) { let ok = false; for (const j of q.o.janelas) if (j.sala === q.r && (p.basculante || j.o.tipo !== 'basculante')) { Object.assign(j.o, p.campos); ok = true; } return ok; },
  /** Roda de coisas em volta do alvo (velas, cadeiras, flores). */
  roda(q, p) { const { o, r, s } = q, a = alvo(q, p.alvo); if (!a) return false; const l = []; for (let i = -1; i <= a.du; i++) l.push([a.u + i, a.v - 1], [a.u + i, a.v + a.dv]); for (let j = 0; j < a.dv; j++) l.push([a.u - 1, a.v + j], [a.u + a.du, a.v + j]); let ok = 0; const t = n(s, p.qtd ?? l.length), tipo = um(s, p.tipo), solido = o.moveisT[tipo].solido; for (const [u, v] of s.embaralhar(l)) { if (ok >= t) break; if (o.salaEm(r.k, u, v) !== r) continue; const face = u < a.u ? DIREITA : u >= a.u + a.du ? 3 : v < a.v ? FUNDOS : 2; if (solido ? !o.cabe(r, tipo, u, v, face, { usa: true }) : o.oc(r.k, u, v) & (SOLIDO | DEGRAU | FURO)) continue; guardar(q, p, o.por(tipo, u, v, r.k, face, p.campos && { ...p.campos })); ok++; } return ok > 0; },
  ponto(q, p) { const a = p.alvo ? alvo(q, p.alvo) : null; const l = a || q.o.chaoLivre(q.r, { mesmoComCoisa: true }); if (l) q.o.ponto(p.tipo, l.u, l.v, q.r.k, { ...p.campos }); return !!l; },
};

/** Caminho de sangue pelo andar: segue por onde um corpo arrastado passaria. */
function rastro(q, a, ate, max) {
  const { o, r, s } = q, nv = o.nivel(r.k), W = o.W; const ini = a.v * W + a.u, de = new Map([[ini, -1]]), fila = [ini]; let fim = -1;
  while (fila.length) { const i = fila.shift(), u = i % W, v = (i / W) | 0; const sala = o.salaEm(r.k, u, v); const chegou = i !== ini && (ate === 'porta' ? sala !== r : ate === 'escada' ? o.escadas.some((e) => e.k === r.k && e.u === u && e.v === v) : ate === 'saida' ? !!sala?.ar : sala?.tipo === ate); if (chegou) { fim = i; break; } for (let l = 0; l < 4; l++) { if (nv.mur[i] & (1 << l)) continue; const x = u + DU[l], y = v + DV[l]; if (!o.em(x, y)) { if (ate === 'saida') { fim = i; fila.length = 0; break; } continue; } const j = y * W + x; if (de.has(j) || nv.mapa[j] < 0 || nv.oc[j] & (SOLIDO | DEGRAU | FURO)) continue; de.set(j, i); fila.push(j); } if (fim >= 0) break; }
  if (fim < 0) return false; let c = []; for (let i = fim; i >= 0; i = de.get(i)) c.push(i); c.reverse(); c = c.slice(0, max); let postas = 0; for (let i = 1; i < c.length; ) { const u = c[i] % W, v = (c[i] / W) | 0, b = c[i + 1]; if (b !== undefined) { const u2 = b % W, v2 = (b / W) | 0; if ((u === u2) !== (v === v2)) { const reto = o.salaEm(r.k, u, v) === o.salaEm(r.k, u2, v2) && !(nv.oc[c[i]] & COISA) && !(nv.oc[b] & COISA); if (reto) { const emU = v === v2; guardar(q, {}, o.por('marca_arrasto', Math.min(u, u2), Math.min(v, v2), r.k, emU ? DIREITA : FUNDOS, { sangue: +s.entre(0.6, 1).toFixed(2) })); postas++; i += 2; continue; } } } if (s.chance(0.6)) { guardar(q, {}, o.por('poca_sangue', u, v, r.k, s.inteiro(0, 3))); postas++; } i++; } return postas > 0;
}

// ---- papéis ----------------------------------------------------------------------------------------------------------
const serve = (b, cx, r) => (!b.comodos || b.comodos.includes(r.tipo)) && (!b.tipos || b.tipos.includes(cx.c.tipo)) && (!b.regioes || b.regioes.includes(cx.c.regiao)) && (!b.estados || b.estados.includes(cx.est(r)));
/** Bilhetes que servem para este tipo de cômodo, prédio e região: a peneira se repete em toda casa do setor. */
const PENEIRA = new WeakMap();
function bilhetesPara(cx, r) { const H = cx.H.bilhetes; let m = PENEIRA.get(H); if (!m) PENEIRA.set(H, (m = new Map())); const ch = `${r.tipo}|${cx.c.tipo}|${cx.c.regiao}|${cx.est(r)}`; let l = m.get(ch); if (!l) m.set(ch, (l = Object.entries(H).filter(([, b]) => !b.cena && serve(b, cx, r)))); return l; }
function escolherBilhete(cx, r, fio) { const pesos = {}; let ha = false; for (const [id, b] of bilhetesPara(cx, r)) { if (cx.lidos.has(id) || (fio && b.fio !== fio)) continue; pesos[id] = ((b.peso ?? 1) * (b.comodos ? 1.6 : 1) * (b.tipos ? 2.4 : 1) * (b.regioes ? 1.5 : 1)) / (1 + 9 * (cx.memoria.get(`b:${id}`) || 0)); ha = true; } return ha ? cx.s.porPeso(pesos) : null; }
const leu = (cx, id) => { cx.lidos.add(id); cx.memoria.set(`b:${id}`, (cx.memoria.get(`b:${id}`) || 0) + 1); };
function papeis(cx, comodos, est) {
  const { o, s, H } = cx; const t = comodos.length; const quer = t <= 3 ? (s.chance(0.22) ? 1 : 0) : t <= 14 ? (s.chance(0.32) ? 1 : 0) : Math.min(7, Math.round(t / 13)); let postos = 0;
  for (const r of s.embaralhar(comodos)) { if (postos >= quer) break; if (r.cels.length < 3 || r.tipo === 'escada') continue; const id = escolherBilhete(cx, r); if (!id) continue; const q = { ...cx, r, nomes: {}, postos: [] }; const onde = s.chance(0.6) ? colocar(q, { onde: 'sobre', alvo: 'tampo' }, 'bilhete', { textoId: `bilhete.${id}` }) : null; const g = onde || colocar(q, { onde: 'chao' }, 'bilhete', { textoId: `bilhete.${id}` }); if (g) { leu(cx, id); postos++; } }
  // todo cartaz pendurado pela mobília ganha o que dizer
  const usados = new Set(); for (const r of comodos) for (const g of r.moveis) if (g.tipo === 'cartaz' && !g.o.textoId) { const pesos = {}; let ha = false; for (const [id, b] of Object.entries(H.cartazes)) if (!usados.has(id) && serve(b, cx, r)) { pesos[id] = (b.peso ?? 1) * (b.tipos ? 4 : 1) * (b.comodos ? 2 : 1); ha = true; } if (!ha) { usados.clear(); g.o.textoId = `cartaz.${s.um(Object.keys(H.cartazes).filter((id) => !H.cartazes[id].tipos && !H.cartazes[id].comodos))}`; continue; } const id = s.porPeso(pesos); usados.add(id); g.o.textoId = `cartaz.${id}`; }
}
export { GRUPOS, PASSOS };
