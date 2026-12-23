// Gente do outro lado de alguma coisa: da parede, da tampa do porta-malas, do rádio, da porta da guarita. E o homem que ainda liga o último ônibus.
// Mesmo trato dos outros eventos (historia_eventos_rua.js): pode, comeca → false se não deu, passo, minuto, fim. `a` só guarda dado simples. Números em balance/cenas_gente.json.
// Comandos: ResponderParede { modo: 'bater'|'falar'|'quieto' }, OuvirMala { veiculo }, PerguntarNoRadio {}.
import { DX, DZ, OPOSTO, PAREDES } from '../world/tabelas.js';
import { t } from '../core/texto.js';
import { variacao } from './historia_cena.js';

const B = (h) => h.sim.dados['balance/cenas_gente'], C = 'cenas_gente', DIA = 1440, FECHADO = new Set(['queimado', 'depenado']);
const marca = (h, o, m) => h.sim.dados.moveis[o.tipo]?.marcas?.includes(m);
const pessoa = (h, a) => (a.ser ? h.sim.npcs.porId(a.ser) : null);
const manha = (m, hora = 6.5) => m - (m % DIA) + (m % DIA > hora * 60 ? DIA : 0) + hora * 60;
/** Fala de quem está escondido: sai da pessoa, se ela existe, ou só do lugar. */
function voz(h, a, chave, v) { const p = h.palco, texto = variacao(chave, p.inedita(chave), v), g = pessoa(h, a); if (h.sim.jogador.dormindo) return texto; p.som('conversa', a.x, a.z, a.k, 9); p.fala(g || { id: `voz_${a.id}`, x: a.x, z: a.z, k: a.k, nome: t('historia.voz.porta') }, texto); return texto; }
/** O que separa duas casas vizinhas: a borda pode estar guardada de um lado só. */
const divisa = (m, x, z, k, l) => PAREDES[m.parede(x, z, k, l) || m.parede(x + DX[l], z + DZ[l], k, OPOSTO[l])];
/** Tudo o que se alcança daqui sem abrir porta. Com para(cômodo), abre porta mas não sai para a rua nem entra onde para() diz. Devolve as células, ou null se passou do limite. */
function mancha(h, x, z, k, { max = 700, para = null } = {}) {
  const m = h.sim.mundo, visto = new Set([`${x},${z}`]), fila = [[x, z]];
  for (let i = 0; i < fila.length; i++) { if (fila.length > max) return null; const [a, b] = fila[i]; for (let l = 0; l < 4; l++) { const c = a + DX[l], d = b + DZ[l], id = `${c},${d}`, e = divisa(m, a, b, k, l); if (visto.has(id) || !m.pronto(c, d) || !e.anda || (!para && e.nome === 'porta') || Number.isNaN(m.altura(c, d, k))) continue; if (para) { const q = m.comodo(c, d, k); if (!q || para(q)) continue; } visto.add(id); fila.push([c, d]); } } return visto;
}

// ---- vizinho de parede -------------------------------------------------------------------------------------------------------------------------
const DE_MUITOS = /bloco|predio|hotel|pensao|edificio|conjunto|ministerio/, COMUM = new Set(['escada', 'hall', 'portaria', 'pilotis', 'elevador']);
/** As células do lar onde a pessoa está: a casa inteira ou, em prédio de muitos, só o apartamento. */
export function doLar(h, x, z, k, pr) { const fora = (q, c) => COMUM.has(q.tipo) || (c && q.tipo === 'corredor'); if (!DE_MUITOS.test(pr.tipo)) return { tem: (a, b) => h.sim.mundo.predio(a, b, k)?.id === pr.id, l: mancha(h, x, z, k, { para: (q) => q.predio !== pr.i || q.setor !== pr.setor }) }; let l = mancha(h, x, z, k, { max: 170, para: (q) => fora(q, false) }); l ??= mancha(h, x, z, k, { max: 400, para: (q) => fora(q, true) }); return { tem: (a, b) => l?.has(`${a},${b}`), l }; }
/** Uma parede cega perto do jogador com gente possível do outro lado: o lar vizinho (colado, ou a um beco de distância), depois a escada comum, depois a rua. */
function paredeDeDentro(h) {
  const { sim } = h, m = sim.mundo, j = sim.jogador, k = j.k, x0 = Math.floor(j.x), z0 = Math.floor(j.z), pr = m.predio(x0, z0, k); if (!pr) return null; const lar = doLar(h, x0, z0, k, pr); if (!lar.l) return null; let melhor = null, nota = 1e9;
  const serve = (a, b) => m.pronto(a, b) && Math.abs(m.altura(a, b, k) - j.y) <= 1.6 && h.palco.livre(a, b, k) && h.palco.escondido(a + 0.5, b + 0.5, k, 0.4);
  for (const id of lar.l) { const [x, z] = id.split(',').map(Number), d = Math.hypot(x + 0.5 - j.x, z + 0.5 - j.z); if (d > 9) continue; for (let l = 0; l < 4; l++) { if (divisa(m, x, z, k, l).nome !== 'parede' || lar.tem(x + DX[l], z + DZ[l])) continue; for (let n = 1; n <= 3; n++) { const a = x + DX[l] * n, b = z + DZ[l] * n; if (lar.tem(a, b) || !m.pronto(a, b)) break; const q = m.comodo(a, b, k); if (!q && n > 1) continue; if (!serve(a, b)) continue; const casa = !!q && !COMUM.has(q.tipo) && q.tipo !== 'corredor', v = d + (casa ? (n - 1) * 2 : q ? 7 : 20); if (v < nota) { nota = v; melhor = { x: a + 0.5, z: b + 0.5, k, mx: x + 0.5, mz: z + 0.5, casa, onde: casa ? 'lar' : q ? 'escada' : 'rua' }; } if (casa) break; } } } return melhor;
}
const parede = {
  pode: (h) => { const q = paredeDeDentro(h); return !!q && (q.onde !== 'rua' || h.sim.opcoes.populacao !== 0); },
  comeca(h, a) {
    const p = h.palco, E = B(h).parede; let g = pessoa(h, a); if (a.volta) { if (!g?.vivo || g.segue) return false; } else { const q = paredeDeDentro(h); if (!q) return false; Object.assign(a, q, p.alguem(), { quem: q.onde !== 'rua' && (p.s.chance(E.gente) || h.sim.opcoes.populacao === 0) ? 'gente' : 'serenado', noite: 1 }); if (a.quem === 'gente') { g = p.gente({ x: a.x, z: a.z, k: a.k, nome: a.nome, sexo: a.sexo, conf: 0.2, evento: 'parede', espera: 4000, min: 0.4 }); if (!g) return false; g.indole = 'firme'; h.sim.aliados.moldar(g); a.ser = g.id; } else { const s = p.trazer(a.x, a.z, a.k, { raio: 200, postura: 'encostado' }); if (s) a.sere = s.id; } }
    Object.assign(a, { est: 'bate', series: 0, resp: 0, falas: 0, raiva: 0, tp: 1, fila: [] }); return true;
  },
  passo(h, a, dt) {
    const p = h.palco, E = B(h).parede, j = p.j, g = pessoa(h, a); if (a.est === 'fim') return; if (a.quem === 'gente' && !g?.vivo) { a.fim = 0; return; }
    if (a.fila.length) { if ((a.fila[0] -= dt) <= 0) { a.fila.shift(); p.som('batida_parede', a.mx, a.mz, a.k, a.volta ? 9 : E.ouve_m); } return; } if ((a.tp -= dt) > 0) return; a.tp = p.s.entre(...E.pausa_s); if (a.est !== 'bate' || p.dist(a.mx, a.mz) > 40) return;
    a.fila = a.quem === 'gente' ? Array(a.volta ? 2 : 3).fill(E.bate_s * (a.volta ? 1.7 : 1)) : Array.from({ length: p.s.inteiro(1, 6) }, () => p.s.entre(0.12, 1.3)); a.series++; if (a.series === 1) h.sim.sono.perturbar(E.acorda, 'porta'); const perto = !j.dormindo && j.k === a.k && p.dist(a.mx, a.mz) < E.ouve_m; if (!perto) { if (a.series > E.series * 2) calou(h, a); return; }
    if (!a.ouviu) { a.ouviu = true; p.frase(a.volta ? `${C}.parede.volta` : `${C}.parede.ouve.${a.quem}`, 'medo'); h.sim.mente.abalar({ panico: 0.06, estresse: 0.03, motivo: t(`${C}.motivo_mente.parede`) }); } else if (!a.dica && a.series >= 2) { a.dica = true; p.frase(`${C}.parede.dica`); } else if (a.series > E.series) calou(h, a);
  },
  fim(h, a) {
    const m = h.sim.tempo.minutos, g = pessoa(h, a), E = B(h).parede; if (a.quem !== 'gente' || !g?.vivo) return; if (a.casa) g.lar = { x: Math.floor(a.x), z: Math.floor(a.z), k: a.k };
    if (a.est === 'combinou') return h.marcar(manha(m), 'parede_dia', { ser: g.id }); if ((a.noite || 1) < E.noites) h.marcar(manha(m, 21.5), 'parede_volta', { ...lugar(a), ser: g.id, noite: (a.noite || 1) + 1 }); else h.marcar(m + 600, 'parede_tarde', { ...lugar(a), ser: g.id });
  },
};
const lugar = (a) => ({ x: a.x, z: a.z, k: a.k, mx: a.mx, mz: a.mz, casa: a.casa, nome: a.nome, sexo: a.sexo, quem: a.quem });
function calou(h, a) { a.est = 'calou'; a.fim = 0; if (h.palco.ouve(a.mx, a.mz, 12)) h.palco.frase(`${C}.parede.calou.${a.quem}`, a.quem === 'gente' ? 'mundo' : 'medo'); }
/** Ele não sabe bater à porta. Mas sabe de que lado veio o som. */
function vem(h, a) { const { sim } = h, S = sim.serenados, z = a.sere && S.ids.get(a.sere); if (z) S.tirar(z); a.est = 'fim'; a.fim = 0; if (sim.opcoes.populacao === 0) return; const s = S.criar({ x: a.x, z: a.z, k: a.k, estado: 'perseguindo', atividade: 1, umid: 0.75, marcas: true }); h.palco.frase(`${C}.parede.vem`, 'medo'); h.palco.som('gemido', a.x, a.z, a.k, 24); sim.mente.abalar({ panico: 0.25, motivo: t(`${C}.motivo_mente.parede`) }); if (s) sim.eventos.emitir('ameaca', { quem: s, dist: h.palco.dist(a.x, a.z) }); }
const daParede = (h) => h.ativos.find((a) => a.tipo === 'parede' && a.est === 'bate');
function responder(h, a, modo) {
  const p = h.palco, { sim } = h, E = B(h).parede, j = p.j, gente = a.quem === 'gente'; j.olharPara?.(a.mx, a.mz); if (modo === 'quieto') return calou(h, a); if (modo === 'bater') { j.fazer('mexer', 0.6); p.som('batida_parede', a.mx, a.mz, a.k, 10); } else { j.fazer('falar', 1.2); p.som('sussurro', j.x, j.z, j.k, 4); }
  if (!gente) { a.raiva++; a.fila = Array.from({ length: 5 + a.raiva * 3 }, () => p.s.entre(0.08, 0.5)); a.tp = 3; if (a.raiva >= E.raiva_max) return vem(h, a); p.frase(`${C}.parede.sem_conta`, 'medo', undefined, { sempre: true }); return; }
  a.series = 0; a.resp++; if (modo === 'bater' && !a.contou) { a.contou = true; a.fila = [1.3, E.bate_s, E.bate_s]; a.tp = 6; p.frase(`${C}.parede.conta`, 'mundo', undefined, { sempre: true }); return; }
  a.falas = Math.min(3, a.falas + 1); a.tp = 9; a.fila = []; voz(h, a, `${C}.parede.fala.${a.sexo}.${a.falas}`, { nome: a.nome.split(' ')[0], eu: j.apelido || j.nome || '' }); sim.mente.aliviar({ solidao: 0.08, panico: 0.04 }); if (a.falas < 3) return;
  const g = pessoa(h, a); a.est = 'combinou'; a.fim = 0; h.ajudou(a.nome, 'parede'); if (g) { g.conheceu = Math.floor(sim.tempo.minutos); g.op.conf = Math.max(g.op.conf, E.conf); sim.npcs.lembrar(g, 'ajudou'); } p.cronica(`${C}.cronica.parede`, 0.45, { nome: a.nome });
}

// ---- porta-malas alheio ------------------------------------------------------------------------------------------------------------------------------
const serveMala = (h, v, e) => { const V = h.sim.veiculos, m = V.modelo(v), d = h.palco.dist(v.x, v.z); return m.classe === 'carro' && !m.carga.aberta && !v.cofre && !v.queimado && !v.tombado && !v.surpresa && !v.naMala && !v.mala.aberta && !v.mexido && !v.comeco && d >= e.dist[0] && d <= e.dist[1] && !FECHADO.has(v.estado) && h.palco.escondido(v.x, v.z, v.k, 12); };
const porta_malas = {
  pode: (h, e) => h.sim.veiculos.lista.some((v) => serveMala(h, v, e)),
  comeca(h, a, e) {
    const p = h.palco, E = B(h).mala, V = h.sim.veiculos, l = V.lista.filter((v) => serveMala(h, v, e)); if (!l.length) return false; const v = p.s.um(l), pesos = { ...E.pesos }; if (h.sim.opcoes.populacao === 0) delete pesos.serenado; const quem = p.s.porPeso(pesos), g = p.alguem(); v.surpresa = true; v.naMala = { quem, nome: g.nome, sexo: g.sexo, desde: Math.floor(h.sim.tempo.minutos), nota: quem === 'gente' && p.s.chance(E.nota) }; v.mala.trancada = v.mala.trancada && p.s.chance(0.5); V.tocado(v); Object.assign(a, { v: v.id, x: v.x, z: v.z, k: v.k, fila: [], tp: 0, tv: 0 }); if (v.naMala.nota) { const u = v.f.hl + 1; p.bilhete(`${C}.mala.nota`, v.x + Math.sin(v.ang) * u, v.z + Math.cos(v.ang) * u, v.k, { n: p.inedita(`${C}.mala.nota`) }); } return true;
  },
  passo(h, a, dt) {
    const p = h.palco, E = B(h).mala, v = h.sim.veiculos.porId(a.v), q = v?.naMala; if (v && !q) { a.fim = 0; return; } if (!v || p.dist(v.x, v.z) > E.ouve_m || p.j.dormindo) return; a.x = v.x; a.z = v.z; if (a.fila.length) { if ((a.fila[0] -= dt) <= 0) { a.fila.shift(); p.som('batida_parede', v.x, v.z, v.k, E.ouve_m); v.tranco = 0.12; } } else if ((a.tp -= dt) <= 0) { a.tp = p.s.entre(5, 9); if (q.quem === 'gente') a.fila = [0.5, 0.5, 0.5]; else if (q.quem === 'cao') p.som('ganido', v.x, v.z, v.k, E.ouve_m); else { a.fila = Array.from({ length: p.s.inteiro(2, 7) }, () => p.s.entre(0.1, 0.9)); p.som('gemido', v.x, v.z, v.k, 8); } if (!a.ouviu) { a.ouviu = true; p.frase(`${C}.mala.ouve`, 'medo'); } }
    if (q.quem === 'gente' && a.ouviu && (a.tv -= dt) <= 0) { a.tv = p.s.entre(...E.voz_s); if (p.dist(v.x, v.z) < 7) voz(h, a, `${C}.mala.voz`); }
  },
  minuto(h, a, m) { const v = h.sim.veiculos.porId(a.v), q = v?.naMala; if (!q || m - q.desde < B(h).mala.aguenta_h * 60) return; if (q.quem === 'gente' && h.sim.opcoes.populacao !== 0) { q.quem = 'serenado'; q.desde = m; h.fato('mala_tarde'); } else if (q.quem !== 'serenado') { v.surpresa = false; v.naMala = null; } },
};
/** A tampa subiu. true = já cuidou do que saiu (veiculos_comandos.js não precisa soltar o serenado de sempre). */
export function abriuMala(h, v) {
  const q = v.naMala; if (!q) return false; v.naMala = null; if (q.quem === 'serenado') { if (q.nome && h.sim.tempo.minutos - q.desde < 1) h.palco.frase(`${C}.mala.tarde`, 'medo'); return false; } v.surpresa = false; const { sim } = h, p = h.palco, E = B(h).mala, j = sim.jogador, u = v.f.hl + 0.7; let x = v.x - Math.sin(v.ang) * u, z = v.z - Math.cos(v.ang) * u, k = sim.mundo.camadaPerto(Math.floor(x), Math.floor(z), v.y, 1); if (!(k > -90) || sim.mundo.solido(Math.floor(x), Math.floor(z), k)) { x = j.x; z = j.z; k = j.k; } sim.veiculos.tocado(v);
  if (q.quem === 'cao') { const c = sim.animais.criar('cachorro_caramelo', { x, z, k, confianca: E.cao_conf, fome: 0.92, sede: 0.9, medo: 0.2, corpo: 0.35 }); p.frase(`${C}.mala.cao`, 'mundo', undefined, { sempre: true }); p.som('latido', x, z, k, 18); if (c) p.cronica(`${C}.cronica.cao`, 0.3); sim.mente.aliviar({ tristeza: 0.08, solidao: 0.08 }); return true; }
  const n = sim.npcs, s = n.criar({ x, z, k, nome: q.nome, sexo: q.sexo, conf: E.conf, evento: 'mala', ferido: 0.2, espera: 300 }); if (!s) return true; s.nec.sede = s.nec.fome = E.sede; s.bolsos.itens.length = 0; if (q.nota) { s.indole = p.s.porPeso(E.nota_torto); sim.aliados.moldar(s); } else sim.aliados.sortear(s); s.cena = 'mala'; s.nota = q.nota; n.lembrar(s, 'salvou'); if (s.papel) s.papel.sentado = true; h.ajudou(q.nome, 'mala'); n.fala.dizer(s, variacao(`${C}.mala.sai`, p.s)); return true;
}

// ---- guarda preso na guarita ---------------------------------------------------------------------------------------------------------------------------
const GUARITA = new Set(['portaria', 'guarita', 'vigilancia', 'recepcao', 'deposito', 'escritorio']);
/** Cômodo pequeno de onde só se sai por porta: { pr, c, portas, q } */
function salaDePorta(h, e) {
  const p = h.palco, w = h.sim.mundo; for (const pr of p.s.embaralhar(p.predios(...e.dist, (q) => q.id !== h.casaId() && !h.usado(q.id) && !/casa|barraco|palafita/.test(q.tipo))).slice(0, 10)) for (const c of p.comodos(pr, (q) => q.k === 0 && GUARITA.has(q.tipo) && (q.x1 - q.x0) * (q.z1 - q.z0) <= B(h).guarita.area_max)) {
    const q = p.noComodo(c); if (!q || !p.escondido(q.x + 0.5, q.z + 0.5, q.k, 16)) continue; const l = mancha(h, q.x, q.z, 0, { max: 70 }); if (!l) continue; const portas = w.objetosPerto((c.x0 + c.x1) / 2, (c.z0 + c.z1) / 2, 9, 0).filter((o) => o.lado !== undefined && marca(h, o, 'porta') && !o.quebrada && !o.tabuas && l.has(`${o.x},${o.z}`) !== l.has(`${o.x + DX[o.lado]},${o.z + DZ[o.lado]}`)); if (portas.length && portas.length < 3) return { pr, c, portas, q }; } return null;
}
const guarita = {
  comeca(h, a, e) {
    const p = h.palco, w = h.sim.mundo, G = B(h).guarita, r = salaDePorta(h, e); if (!r) return false; const g = p.alguem(), s = p.gente({ x: r.q.x + 0.5, z: r.q.z + 0.5, k: 0, ...g, idade: p.s.inteiro(38, 60), profissao: 'vigilante', oficio: 'guarda', conf: G.conf, evento: 'guarita', espera: a.fim - a.ini + 60, min: 12, itens: p.itens([['municao_revolver', 1, { qtd: G.leva }], ['lanterna'], ['apito']]) }); if (!s) return false;
    for (const o of r.portas) w.mudar(o, { aberta: false, trancada: true, chave: `guarita_${a.id}` }); s.cena = 'guarita'; s.nec.fome = 0.8; s.indole = p.s.porPeso({ firme: 0.8, interesseiro: 0.2 }); h.sim.aliados.moldar(s); h.usar(r.pr.id); Object.assign(a, { ser: s.id, nome: s.apelido, x: r.q.x + 0.5, z: r.q.z + 0.5, k: 0, portas: r.portas.map((o) => o.id), est: 'preso', trocas: 0, tp: 0 }); const o = r.portas[0], f = p.ponto(1, 5, null, { centro: w.centro(o) }); if (f) for (let i = 0; i < G.chama_n; i++) p.trazer(f.x + i, f.z, 0, { raio: 170 }); return true;
  },
  passo(h, a, dt) {
    if ((a.tp -= dt) > 0) return; a.tp = 1; const p = h.palco, s = pessoa(h, a), G = B(h).guarita; if (!s?.vivo) { a.fim = 0; return; } if (a.est === 'preso' && a.portas.some((id) => { const o = h.sim.mundo.objetos.get(id); return !o || o.aberta || o.quebrada; })) { a.est = 'solto'; s.op.conf = Math.min(1, s.op.conf + G.solto_conf); h.sim.npcs.lembrar(s, 'salvou'); h.ajudou(s.nome, 'guarita'); s.conheceu ||= Math.floor(h.sim.tempo.minutos); if (s.ia && p.dist(s.x, s.z) < 16) h.sim.npcs.fala.dizer(s, variacao(`${C}.guarita.solto`, p.s)); p.cronica(`${C}.cronica.guarita`, 0.4, { nome: s.apelido }); }
    if (a.est !== 'preso' || p.dist(a.x, a.z) > G.ouve_m || p.j.k !== 0) return; if (!a.ouviu) { a.ouviu = true; p.som('batida_parede', a.x, a.z, 0, 16); p.frase(`${C}.guarita.ouve`, 'mundo'); a.tp = 5; } else if (p.s.chance(0.2)) { voz(h, a, `${C}.guarita.chama`); a.tp = 12; }
  },
  fim(h, a) { const s = pessoa(h, a); if (!s?.vivo) return; if (a.est === 'preso' && h.palco.escondido(s.x, s.z, 0, 16)) { s.vivo = false; h.marcar(h.sim.tempo.minutos, 'guarita_tarde', { x: a.x, z: a.z, nome: s.nome }); } },
};

// ---- o último ônibus ------------------------------------------------------------------------------------------------------------------------------------------
/** Ônibus inteiro o bastante ao lado de uma placa de embarque, com outro por perto: aquilo é um terminal, seja qual for o mapa. */
function noTerminal(h) { const p = h.palco, V = h.sim.veiculos, w = h.sim.mundo, l = V.lista.filter((v) => v.modelo === 'onibus' && !v.queimado && !v.tombado && !V.dentro(v)); for (const v of p.s.embaralhar([...l])) if (l.some((o) => o !== v && Math.hypot(o.x - v.x, o.z - v.z) < 60) && !FECHADO.has(v.estado) && !v.mexido && p.escondido(v.x, v.z, v.k, 24) && w.objetosPerto(v.x, v.z, B(h).onibus.placa_m, v.k).some((o) => o.tipo === 'placa_onibus')) return v; return null; }
const onibus = {
  pode: (h) => !!noTerminal(h),
  comeca(h, a) {
    const p = h.palco, V = h.sim.veiculos, O = B(h).onibus, v = noTerminal(h); if (!v) return false; const lado = p.ponto(9, 26, null, { centro: v }) || p.ponto(9, 40, null, { centro: v }); if (!lado) return false; const s = p.gente({ x: lado.x, z: lado.z, k: lado.k, nome: 'Durval Peçanha', apelido: 'Seu Durval', sexo: 'm', idade: 63, profissao: 'motorista', oficio: 'busca', conf: 0.3, evento: 'onibus', espera: a.fim - a.ini + 60, min: 10, itens: p.itens([['lanterna'], ['chave_inglesa']]) }); if (!s) return false; s.cena = 'onibus'; s.indole = 'firme'; h.sim.aliados.moldar(s);
    for (const id in v.pecas) if (!(v.pecas[id] > O.peca_min)) v.pecas[id] = O.peca_min; Object.assign(v, { estado: 'inteiro', trancado: false, surpresa: false, portaAberta: v.portaAberta || 'dir', chaveOnde: 'dono', carga: 0.9, aguaRad: 0.95, temperatura: 0.7, farol: true, revistado: true }); v.chave ||= `v_${v.id}`; v.bancos = v.bancos.map((q) => (q?.quem === 'serenado' ? null : q)); v.tanque = { gasolina: 0, etanol: 0, agua: 0, nasc: h.sim.tempo.minutos, diesel: O.diesel_l }; V.medir(v); V.tocado(v); V.acordar(v);
    const b = V.saida(v, 0) || v; p.bilhete(`${C}.onibus.lista`, b.x, b.z, b.k ?? v.k, { n: 0 }); p.porPerto('garrafa_termica', b.x, b.z, v.k) || p.item('garrafa_termica', b.x, b.z, v.k); Object.assign(a, { v: v.id, ser: s.id, x: v.x, z: v.z, k: v.k, est: 'espera', tp: 0 }); return true;
  },
  passo(h, a, dt) {
    if ((a.tp -= dt) > 0) return; a.tp = 0.7; const p = h.palco, O = B(h).onibus, V = h.sim.veiculos, v = V.porId(a.v), s = pessoa(h, a), d = p.dist(a.x, a.z); if (!v || !s?.vivo) { a.fim = 0; return; } if (a.est === 'fim') return; if (!v.farol && v.carga > 0.1) { v.farol = true; V.acordar(v); }
    if (!a.viu && d < 45 && p.aVista(v.x, v.z, v.k, 1.5)) { a.viu = true; p.frase(`${C}.onibus.ve`, 'mundo'); } if (!a.perto && d < O.ve_m) { a.perto = h.sim.tempo.minutos; p.frase(`${C}.onibus.quente`, 'medo'); } if (a.perto && !a.veio && s.ia && (h.sim.tempo.minutos - a.perto > 2 || d < 5)) { a.veio = true; const j = p.j; s.papel = { tipo: 'passagem', x: Math.round(j.x), z: Math.round(j.z), depois: { tipo: 'espera', ate: a.fim, chama: 'chama', depois: { tipo: 'sumindo' } } }; s.ia.meta = null; voz(h, a, `${C}.onibus.chega`); }
    if (a.esperando && !a.esperou && h.sim.tempo.minutos >= a.esperando) { a.esperando = 0; if (d < O.chega_m && s.ia) { a.esperou = true; h.sim.npcs.fala.dizer(s, variacao(`${C}.onibus.hora_foi`, p.s)); } }
  },
  fim(h, a) { const v = h.sim.veiculos.porId(a.v), s = pessoa(h, a); if (v && a.est !== 'fim') { v.farol = false; h.sim.veiculos.tocado(v); } if (s?.vivo && !s.segue && !s.morador) { s.lar = { x: Math.floor(s.x), z: Math.floor(s.z), k: s.k }; if (s.papel?.tipo === 'espera') s.papel = null; } },
};
export const GENTE = { parede, porta_malas, guarita, onibus };

// ---- o que se conversa com eles -----------------------------------------------------------------------------------------------------------------------------------
const op = (id, faz, v, motivo = null) => ({ id: `cg_${id}`, texto: t(`${C}.op.${id}`, v), motivo, faz });
const evento = (h, s) => h.ativos.find((a) => a.ser === s.id) || null;
const CONVERSAS = {
  parede(h, cv, s) { cv.diz(variacao(`${C}.parede.cara`, h.palco.s, { eu: h.sim.jogador.apelido || '' })); s.cena = null; },
  mala(h, cv, s) {
    const A = h.sim.aliados, i = A.indole(s), escolhas = () => { cv.atual.no = 'escolha'; cv.atual.escolhas = [op('quem_trancou', (c) => { c.diz(variacao(`${C}.mala.porque.${s.nota ? i : 'sem_nota'}`, h.palco.s)); s.perguntei = true; escolhas(); }, null, s.perguntei ? t(`${C}.motivo.ja_disse`) : null), op('vem_comigo', (c) => { s.cena = null; A.contratar(s, 'parte'); c.diz(variacao(`${C}.mala.vem`, h.palco.s)); }, null, h.sim.npcs.comunidade.folga() <= 0 ? t('aliados.motivo.cheio') : null), op('boa_sorte', (c) => { s.cena = null; c.diz(variacao(`${C}.mala.vai`, h.palco.s)); if (s.papel) s.papel = { tipo: 'passagem', x: Math.round(s.x + 70), z: Math.round(s.z), casa: true }; })]; }; cv.diz(variacao(`${C}.mala.abre`, h.palco.s)); escolhas();
  },
  guarita(h, cv, s) {
    const G = B(h).guarita, a = evento(h, s), n = h.sim.npcs, I = h.sim.itens, i = n.comidaDoJogador(), balas = s.bolsos.itens.find((x) => x.tipo === 'municao_revolver'), preso = a?.est === 'preso'; cv.diz(variacao(`${C}.guarita.${preso ? 'pede' : 'livre'}`, h.palco.s, { nome: s.apelido })); const l = [];
    l.push(op(i ? 'trocar_balas' : 'trocar_vazio', (c) => { const x = n.comidaDoJogador(), b = s.bolsos.itens.find((y) => y.tipo === 'municao_revolver'); if (!x || !b) return; n.receber(s, x, { conversa: true }); const q = Math.min(G.balas, b.qtd), u = b.qtd > q ? I.separar(b, q) : (s.bolsos.itens.splice(s.bolsos.itens.indexOf(b), 1), b); I.dar(u); if (a) a.trocas++; c.diz(variacao(`${C}.guarita.trocou`, h.palco.s, { n: q })); }, { item: i ? I.nome(i).toLowerCase() : t('aliados.comida'), n: G.balas }, !i ? t('aliados.motivo.sem_comida') : !balas || (a && a.trocas >= G.trocas) ? t(`${C}.motivo.sem_balas`) : null));
    if (preso) l.push(op('como_abre', (c) => c.diz(variacao(`${C}.guarita.como`, h.palco.s)))); else l.push(op('vem_comigo', (c) => { s.cena = null; if (a) a.fim = 0; h.sim.aliados.contratar(s, 'comida'); c.diz(variacao(`${C}.guarita.vem`, h.palco.s)); }, null, n.comunidade.folga() <= 0 ? t('aliados.motivo.cheio') : null)); l.push(op('boa_sorte', (c) => { c.diz(variacao(`${C}.guarita.${preso ? 'fica' : 'vai'}`, h.palco.s)); if (!preso) { s.cena = null; if (a) a.fim = 0; } })); cv.atual.no = 'escolha'; cv.atual.escolhas = l;
  },
  onibus(h, cv, s) {
    const O = B(h).onibus, a = evento(h, s), n = h.sim.npcs, { sim } = h, fala = (c, k) => c.diz(variacao(`${C}.onibus.${k}`, h.palco.s)); if (!a || a.est === 'fim') { fala(cv, 'depois'); s.cena = null; return; } fala(cv, 'abre'); const fecha = (c) => { a.est = 'fim'; a.fim = sim.tempo.minutos + 5; const v = sim.veiculos.porId(a.v); if (v) sim.itens.dar(sim.veiculos.itemChave(v)); s.op.conf = Math.max(s.op.conf, O.conf); s.conheceu ||= Math.floor(sim.tempo.minutos); n.lembrar(s, 'ajudou'); h.ajudou(s.nome, 'onibus'); sim.mente.abalar({ tristeza: 0.08, motivo: t(`${C}.motivo_mente.onibus`) }); h.palco.cronica(`${C}.cronica.onibus`, 0.6); fala(c, 'cede'); c.atual.no = 'escolha'; c.atual.escolhas = [op('vem_comigo', (d) => { s.cena = null; sim.aliados.contratar(s, 'parte'); fala(d, 'vem'); }, null, n.comunidade.folga() <= 0 ? t('aliados.motivo.cheio') : null), op('boa_sorte', (d) => { s.cena = null; fala(d, 'fica'); })]; };
    cv.atual.no = 'escolha'; cv.atual.escolhas = [op('que_onibus', (c) => fala(c, 'conta')), op('espero', (c) => { const m = sim.tempo.minutos, alvo = m - (m % DIA) + O.parte_h * 60; a.esperando = Math.floor(Math.min(m + O.espera_min, alvo > m ? alvo : m + O.espera_min)); fala(c, 'senta'); }, null, a.esperando || a.esperou ? t(`${C}.motivo.ja_disse`) : null), op('ninguem_vem', (c) => { sim.habilidades.usar('conversa', 2, 0.6); if (h.palco.s.chance(O.verdade + sim.habilidades.nivel('conversa') * O.por_conversa + (a.esperou ? O.esperou : 0) - (a.negou || 0) * 0.1)) return fecha(c); a.negou = (a.negou || 0) + 1; fala(c, 'nega'); }), op('boa_sorte', (c) => fala(c, 'tchau'))];
  },
};
/** Opção "cena" da conversa (dialogos.json): quem tem s.cena conta a sua. */
export function conversaDeCena(h, cv, s) { const f = CONVERSAS[s.cena]; if (f) f(h, cv, s); else s.cena = null; }

// ---- o que fica para depois ---------------------------------------------------------------------------------------------------------------------------------------------
export const DEPOIS_GENTE = {
  /** A primeira noite. Se a pessoa não dormiu em casa, tenta na seguinte. */
  parede_noite(h, d) { const { sim } = h, m = sim.tempo.minutos, j = sim.jogador, hora = (m % DIA) / 60; if (sim.tempo.dia > 3) return true; if (hora < 20 && hora > 4) return false; if (!j.vivo || j.veiculo || sim.npcs.ameacas(j, 14).n) return false; return !!h.comecarEvento('parede'); },
  /** A primeira noite em que a pessoa passar perto de um terminal: não depende de sorteio. */
  onibus_noite(h) { if (h.vezes.onibus) return true; const u = h.sim.tempo.minutos % DIA; if (u < 18.5 * 60 && u > 4 * 60) return false; return !!h.comecarEvento('onibus'); },
  parede_volta(h, d) { const g = h.sim.npcs.porId(d.ser); if (!g?.vivo || g.segue || g.morador) return true; if (h.palco.dist(d.mx, d.mz) > 30) return parede_perdeu(h, d); return !!h.comecarEvento('parede', { ...d, volta: true }); },
  /** De manhã há uma coisa na soleira, e do outro lado da parede há alguém. */
  parede_dia(h, d) { const p = h.palco, g = h.sim.npcs.porId(d.ser), casa = p.casa(), e = casa && p.entradas(casa)[0]; if (!g?.vivo || g.segue) return true; g.cena = 'parede'; g.papel = null; if (!e) return true; const q = e.fora; if (!p.escondido(q.x + 0.5, q.z + 0.5, q.k, 2)) return false; p.porPerto('caixa_papelao', q.x, q.z, q.k, 0, { itens: p.itens(p.s.embaralhar([['cafe_po'], ['vela', 2], ['sardinha_lata', 2], ['pilha', 2], ['rapadura', 2]]).slice(0, 2)) }, 2); p.bilhete(`${C}.parede.bilhete`, q.x, q.z, q.k, { n: p.s.inteiro(0, 9), valores: { nome: g.apelido } }); return true; },
  /** Ninguém respondeu. */
  parede_tarde(h, d) { const p = h.palco, g = h.sim.npcs.porId(d.ser); if (!g?.vivo || g.segue || g.morador) return true; if (!p.escondido(d.x, d.z, d.k, 2)) return false; const x = d.x, z = d.z, k = d.k; h.virar({ ...g, x, z, k }); g.vivo = false; if (g.ia) h.sim.npcs.longe.sair(g); p.bilhete(`${C}.parede.nota_tarde`, x, z, k, { n: p.s.inteiro(0, 9) }); h.vigiar({ frase: `${C}.parede.tarde`, x, z, k, r: 5 }); h.fato('negados'); return true; },
  guarita_tarde(h, d) { const p = h.palco; p.corpo(d.x, d.z, 0, { nome: d.nome, estado: 'podre', sangue: 0.1, itens: p.itens([['municao_revolver', 6], ['apito']]) }); p.bilhete(`${C}.guarita.nota`, d.x + 1, d.z, 0, { n: p.s.inteiro(0, 9) }); return true; },
};
function parede_perdeu(h, d) { h.marcar(h.sim.tempo.minutos + 600, 'parede_tarde', d); return true; }

// ---- comandos e opções -----------------------------------------------------------------------------------------------------------------------------------------------------
const pedidoOuvido = (h) => h.ativos.find((a) => a.tipo === 'socorro' && a.ouvido && !a.chegou && (a.perguntas || 0) < 2);
export function ligarGente(h) {
  const { sim } = h, c = sim.comandos, j = () => sim.jogador, inteiro = () => (!j().vivo || j().dormindo || j().desmaiado || j().agarrado ? t('sociedade.motivo.lutando') : null), radio = () => sim.itens.todosDoJogador().find((i) => i.tipo === 'radio_comunicador');
  c.registrar('ResponderParede', { validar: () => { const a = daParede(h); return inteiro() || (!a ? t(`${C}.motivo.silencio`) : j().k !== a.k || h.palco.dist(a.mx, a.mz) > B(h).parede.fala_m ? t(`${C}.motivo.longe_parede`) : null); }, executar: (_, { modo }) => { responder(h, daParede(h), ['bater', 'falar', 'quieto'].includes(modo) ? modo : 'bater'); return { modo }; } });
  c.registrar('OuvirMala', { validar: (_, { veiculo: v }) => inteiro() || (!v?.naMala || Math.hypot(v.x - j().x, v.z - j().z) > 5 ? t('motivo.longe') : sim.acoes.atual ? t('motivo.ocupado') : null), executar: (_, { veiculo: v }) => sim.acoes.comecar({ nome: t(`${C}.fazendo.ouvir`), segundos: B(h).mala.ouvido_s, pose: 'mexer', alvo: v, aoFim: () => { if (v.naMala) h.palco.frase(`${C}.mala.ouvido.${v.naMala.quem}`, v.naMala.quem === 'serenado' ? 'medo' : 'corpo', undefined, { sempre: true }); } }) });
  c.registrar('PerguntarNoRadio', { validar: () => inteiro() || (!pedidoOuvido(h) ? t(`${C}.motivo.ninguem_chamou`) : sim.aliados.motivoRadio() || (sim.acoes.atual ? t('motivo.ocupado') : null)), executar: () => { const i = radio(), a = pedidoOuvido(h), R = B(h).radio; return sim.acoes.comecar({ nome: t(`${C}.fazendo.radio`), segundos: R.segundos, pose: 'falar', som: { tipo: 'conversa', cada: 2 }, aoFim: () => {
    i.carga = Math.max(0, sim.radio.carga({ item: i }) - R.gasta); a.perguntas = (a.perguntas || 0) + 1; const chave = `${C}.radio.${a.caso}`; sim.eventos.emitir('radio', { texto: variacao(chave, h.palco.inedita(chave), { lugar: a.lugar, nome: a.nome.split(' ')[0] }), voz: 'aberta', estacao: a.lugar, id: 'aberta', sinal: 0.7 }); if (a.caso === 'viva') a.fim += h.eq.socorro.responde_min; if (a.caso === 'cilada' && (a.perguntas > 1 || sim.habilidades.nivel('conversa') >= R.desconfia_nivel)) h.palco.frase(`${C}.radio.desconfio`, 'medo', undefined, { sempre: true });
  } }); } });
  sim.eventos.em('inicio:pronto', ({ casa }) => { if (casa) h.marcar(manha(sim.tempo.minutos, h.palco.s.entre(...B(h).parede.hora)), 'parede_noite', {}); h.marcar(sim.tempo.minutos + DIA, 'onibus_noite', {}); });
  /** Ao lado do Jabuti atravessado, o cão que ainda espera a ordem de alguém. */
  sim.eventos.em('lugar:montado', ({ id, x, z }) => { const E = B(h).cao, p = h.palco; if (!/^bloqueio/.test(id) || h.fatos.cao_farda || !p.s.chance(E.chance)) return; for (let i = 0; i < 40; i++) { const u = x + p.s.entre(-9, 9), v = z + p.s.entre(-9, 9); if (!p.livre(u, v, 0)) continue; const c = sim.animais.criar('cachorro_preto', { x: u, z: v, k: 0, nome: t(`${C}.cao.nome`), confianca: E.conf, fome: E.fome, sede: E.fome / 2, corpo: 0.4, medo: 0, coleira: true, perso: { coragem: 0.95, latidor: 0.2, apego: 0.95, teimosia: 0.3, esperteza: 0.95 }, treino: { ficar: E.treino, guardar: E.treino, seguir: E.treino, farejar: E.treino }, ordem: 'ficar', posto: { x: u, z: v, k: 0 } }); if (!c) return; h.fato('cao_farda'); p.bilhete(`${C}.cao.placa`, u, v, 0, { n: 0 }); h.vigiar({ frase: `${C}.cao.ve`, x: u, z: v, k: 0, r: 13 }); return; } });
}
/** Linhas do menu do que está perto. */
export function opcoesGente(h, a) {
  if (a.tipo === 'jogador') { const q = daParede(h); return q?.ouviu && h.sim.jogador.k === q.k && h.palco.dist(q.mx, q.mz) < 12 ? ['bater', 'falar', 'quieto'].map((modo, i) => ({ texto: t(`${C}.acao.parede_${modo}`), comando: 'ResponderParede', args: { modo }, prioridade: 12 - i })) : null; }
  if (a.tipo === 'veiculo' && a.veiculo.naMala && !a.veiculo.mala.aberta) return [{ texto: t(`${C}.acao.ouvir_mala`), comando: 'OuvirMala', args: { veiculo: a.veiculo }, prioridade: 11 }];
  if (a.tipo === 'item' && a.item?.tipo === 'radio_comunicador') { const q = pedidoOuvido(h); return q ? [{ texto: t(`${C}.acao.radio`, { lugar: q.lugar }), comando: 'PerguntarNoRadio', args: {}, prioridade: 9 }] : null; } return null;
}
