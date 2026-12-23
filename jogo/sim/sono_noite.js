// O que acontece com quem dorme: barulho e toque, pesadelo do que viveu, ronco, sonambulismo, despertador, galo, e o corpo que acorda sozinho.
// E o que acontece com quem não dorme: microssono, vulto no canto do olho e o desmaio no limite.
import { limitar, degrauSuave } from '../core/contas.js';
import { NADA } from '../world/mundo.js';
import { DX, DZ } from '../world/tabelas.js';
import { profundidade, chanceDeAcordar, ciclo } from './sono_modelo.js';
import { Sorteio, mistura } from '../core/sementes.js';
import { bebado } from './corpo_vicios.js';

/** Contato direto: não tem sono fundo que segure. */
export const TOQUES = new Set(['agarrado', 'choque', 'fogo', 'ferida', 'toque', 'queda', 'explosao', 'agua']);
const CICLO = {};

// ---- som em quem dorme ------------------------------------------------------------------------------------------------
/** Quanto barulho precisa para acordar agora, já com profundidade, traço, bebida, desmaio e sono picado. */
export function limiar(sono, n) {
  const { b, corpo, sim } = sono, q = b.sono.despertar; const prof = n.fase === 'dormindo' ? profundidade(n.minutos, n.S0, b.sono) : 0; let v = q.limiar_base + (q.limiar_profundo - q.limiar_base) * prof;
  v *= Math.max(0.35, 1 - q.traco * corpo.efeito('sono_leve')); v += q.alcool * bebado(b, corpo.c.vicio) + (n.desmaio ? q.desmaio : 0) + (n.S0 > 0.8 ? q.exaustao : 0) + (corpo.fumaca() > b.ar.nao_acorda * 0.6 ? 0.3 : 0); v -= q.leveza * limitar(1 - (sim.tempo.minutos - (n.mexeu ?? -1e9)) / q.leveza_some_min, 0, 1); return Math.max(q.limiar_leve * 0.6, v);
}
/** Um som ou toque chegou. Devolve true se acordou. */
export function perturbar(sono, forca, motivo, som) {
  const { sim, b } = sono, n = sono.n, q = b.sono.despertar; if (!n || !sim.jogador.dormindo) return false; let f = limitar(Number(forca) || 0, 0, 1); if (!(f > 0) || motivo === 'despertador') return false; if (TOQUES.has(motivo)) { sono.acordar(motivo); return true; }
  const def = sim.dados.sons[motivo]; if (!def?.alerta) { const vezes = (n.costume[motivo] = (n.costume[motivo] || 0) + 1); f /= 1 + q.costume * (vezes - 1); }
  if (n.fase === 'adormecendo') { if (f > q.limiar_profundo) { sono.acordar('barulho', { som: motivo }); return true; } if (f > q.limiar_base) { n.apagaEm = Math.min(n.apagaEm + f * q.atrasa_min, sim.tempo.minutos + b.sono.adormecer.teto); guardarRuido(n, Number(forca), motivo, q); } return false; }
  if (sono.sorte().chance(chanceDeAcordar(f, limiar(sono, n), q.faixa)) && !(n.desmaio && sim.tempo.minutos < n.desmaio.ate && f < 0.75)) { sono.acordar(motivo === 'gas' ? 'gas' : 'barulho', { som: motivo, ser: som?.fonte?.serenado ? som.fonte.id : undefined }); return true; }
  if (Number(forca) > q.limiar_leve) { if (!def?.continuo) n.mexeu = sim.tempo.minutos; guardarRuido(n, Number(forca), motivo, q); } return false;
}
function guardarRuido(n, forca, motivo, q) { const v = Math.max(n.ruido, Math.min(1, n.ruido + forca * q.ruido_soma), 0); n.ruido = Math.min(v, Math.max(n.ruido, forca)); if (forca >= (n.ruidoForca || 0) * 0.8) { n.ruidoForca = forca; n.ruidoDe = motivo; } }

// ---- a noite, minuto a minuto ------------------------------------------------------------------------------------------
/** Um minuto de quem já dorme. Pode acordar a pessoa (e aí para por ali). */
export function minutoDaNoite(sono, n, m) {
  const { sim, b, corpo } = sono, q = b.sono, r = sono.sorte(), prof = profundidade(n.minutos, n.S0, q); const c = ciclo(n.minutos, q, CICLO), antes = n.agora; n.agora = c.fase; if (n.fases.length < 60 && (!n.fases.length || antes !== c.fase)) n.fases.push([Math.round(n.minutos), c.fase]);
  n.ruido *= 1 - 1 / q.despertar.ruido_some_min; if (n.ruido < 0.02) { n.ruido = 0; n.ruidoForca = 0; }
  if (n.andando) return andarDormindo(sono, n);
  if (corpoAcorda(sono, n, m, r)) return;
  if (n.alarme && m >= n.alarme.em && tocar(sono, n, m)) return;
  if (vigiaAcorda(sono, n)) return;
  if (antes !== c.fase && antes) { if (c.fase === 'sonho' && sonhar(sono, n, m, r)) return; if (antes === 'profundo' && c.n < q.sonambulo.ciclos && !n.andou) levantarDormindo(sono, n, r); if (c.fase === 'leve' && insoniaDaMadrugada(sono, n, m, r)) return; }
  if (m % q.ronco.cada_min === 0 && c.fase !== 'sonho') roncar(sono, r); galo(sono, m);
  if (prof < 0.35 && n.pronto && m >= n.pronto) return void sono.acordar('hora'); if (prof < 0.35 && n.minutos >= q.minimo_natural_min && sono.S <= sono.limite(n)) return void sono.acordar('natural'); if (n.minutos >= q.maximo_h * 60) sono.acordar('natural');
}
/** Fumaça, sede, frio, dor e bexiga também acordam. */
function corpoAcorda(sono, n, m, r) {
  const { sim, b, corpo } = sono, c = corpo.c, q = b.sono.despertar.corpo; if (n.desmaio) { if (m >= n.desmaio.ate) { sono.acordar('desmaio'); return true; } }
  const ar = corpo.fumaca(); if (ar > b.ar.avisa[1] && ar < b.ar.nao_acorda && !n.desmaio && r.chance(b.ar.acorda_por_min * (sim.npcs.vigia(sim.jogador.x, sim.jogador.z, sim.jogador.k) > 0 ? 8 : 1))) { sono.acordar('fumaca'); return true; } if (ar >= b.ar.nao_acorda && sim.npcs.vigia(sim.jogador.x, sim.jogador.z, sim.jogador.k) > 0 && r.chance(b.ar.vigia_acorda)) { sono.acordar('fumaca'); return true; }
  const temp = corpo.nivelDe('temperatura', 0); if (temp >= 3 && n.minutos >= q.temperatura_min && r.chance(q.temperatura)) { sono.acordar(corpo.lado() < 0 ? 'frio' : 'calor'); return true; } if (n.minutos < q.depois_min || n.desmaio) return false;
  if (corpo.nivelDe('sede', 0) >= 3 && r.chance(q.sede)) { sono.acordar('sede'); return true; } if (corpo.nivelDe('fome', corpo.fome()) >= 4 && r.chance(q.sede)) { sono.acordar('fome'); return true; } if (c.banheiro && Math.max(c.banheiro.bexiga, c.banheiro.intestino) >= q.bexiga_de && r.chance(q.bexiga)) { sono.acordar('bexiga'); return true; }
  if (Math.max(sim.saude.dor() || 0, corpo.dorDoCorpo()) >= q.dor_de && r.chance(q.dor)) { sono.acordar('dor'); return true; } return false;
}
/** Quem está de vigia sacode a pessoa quando o perigo já está perto. */
function vigiaAcorda(sono, n) {
  const { sim, b } = sono, j = sim.jogador, q = b.sono.vigia; if (n.desmaio || !(sim.npcs.vigia(j.x, j.z, j.k) > 0)) return false; for (const s of sim.serenados.lista) { if (!s.vivo || s.estado === 'dormente' || Math.abs(s.k - j.k) > 1 || Math.hypot(s.x - j.x, s.z - j.z) > q.acorda_m || !(s.alvo || s.estado === 'perseguindo' || s.estado === 'investigando')) continue; sono.acordar('vigia'); return true; } return false;
}
function insoniaDaMadrugada(sono, n, m, r) {
  const { sim, b, corpo } = sono, q = b.sono.insonia; if (n.minutos < q.madrugada_min || n.desmaio || n.S0 > q.exausto_de) return false; const tenso = Math.max(0, (sim.mente.valor?.('estresse') || 0) - q.estresse_de), traco = Math.max(0, corpo.efeito('sono_adormecer') - q.traco_de); const p = tenso * q.estresse * 0.5 + traco * q.traco * 0.5; if (!(p > 0) || !r.chance(p)) return false; sono.acordar('insonia'); return true;
}

// ---- despertador ---------------------------------------------------------------------------------------------------
/** O que toca na hora: { id, tipo, x, z, k, alcance } ou null. Item no bolso, na mão, no chão ou no móvel ao lado. */
export function aparelho(sim, b) {
  const q = b.sono.despertar.aparelhos, j = sim.jogador; let melhor = null; const ver = (i) => { const a = q[i?.tipo]; if (!a || (i.cond ?? 1) <= 0.05 || (i.carga !== undefined && i.carga <= 0.02) || (melhor && q[melhor.tipo] >= a)) return; melhor = i; }; for (const m of ['dir', 'esq']) ver(j.maos?.[m]); for (const p in j.vestindo) ver(j.vestindo[p]); for (const x of sim.itens.porPerto?.((i) => q[i.tipo]) || []) ver(x.item);
  return melhor ? { id: melhor.id, tipo: melhor.tipo, x: j.x, z: j.z, k: j.k, alcance: q[melhor.tipo] } : null;
}
function tocar(sono, n, m) {
  const { sim, b } = sono, a = n.alarme, q = b.sono.despertar; if (!a.alcance) { sono.acordar('hora'); return true; }
  a.toques++; sim.som.emitir({ tipo: 'despertador', x: a.x, z: a.z, k: a.k, alcance: a.alcance, fonte: { tipo: 'despertador', id: a.id } }); if (!sono.n) return true;
  if (sono.sorte().chance(chanceDeAcordar(q.alarme_forca, limiar(sono, n), q.faixa))) { sono.acordar('despertador'); return true; } a.em = m + q.alarme_cada_min; n.mexeu = m; if (a.toques >= q.alarme_toques) { n.alarme = null; n.perdeuHora = true; } return false;
}

// ---- sonho ruim -----------------------------------------------------------------------------------------------------
/** O que pesa hoje: [{ id, nome, peso }] com o tempo já descontado. Só entra o que aconteceu de verdade. */
export function pesos(sono) {
  const { sim, b } = sono, q = b.sono.pesadelo, dia = sim.tempo.minutos / 1440, l = []; for (const x of sono.e.traumas) { const p = x.peso * 0.5 ** ((dia - x.m / 1440) / q.meia_vida_dias); if (p > 0.02) l.push({ id: x.id, nome: x.nome, peso: p, de: x }); }
  const M = sim.jogador.mente || {}; for (const u of M.lutos || []) if (u.nome) l.push({ id: 'luto', nome: u.nome, peso: 0.5 * (u.peso ?? 0.5) * 0.5 ** ((dia - (u.desde || 0) / 1440) / (q.meia_vida_dias * 2)) }); const geral = sim.mente.valor?.('trauma') || 0; if (geral > 0.05) l.push({ id: 'geral', nome: '', peso: geral * q.mente }); return l;
}
function sonhar(sono, n, m, r) {
  const { sim, b, corpo } = sono, q = b.sono.pesadelo; if (n.sonhos >= q.por_noite || n.desmaio) return false; const l = pesos(sono); if (!l.length) return false; let soma = 0; for (const x of l) soma += x.peso;
  const p = Math.min(q.max, (q.base + soma * q.trauma + (sim.mente.valor?.('estresse') || 0) * 0.08) * Math.max(0.3, 1 + corpo.efeito('pesadelo'))) * 0.5; if (!r.chance(p)) return false; const quanto = {}; l.forEach((v, i) => { quanto[i] = v.peso; }); const x = l[+r.porPeso(quanto)]; n.sonhos++; n.pesadelo = { id: x.id, nome: x.nome || '' }; if (x.de) x.de.peso *= q.gasta;
  sim.mente.abalar({ panico: q.panico, estresse: q.estresse, motivo: 'corpo.causa.pesadelo' }); if (r.chance(q.grita)) sim.som.emitir({ tipo: 'grito', x: sim.jogador.x, z: sim.jogador.z, k: sim.jogador.k, fonte: sim.jogador, alcance: q.grito_alcance }); if (r.chance(q.acorda)) { sono.acordar('pesadelo'); return true; } n.mexeu = m; return false;
}

// ---- ronco e galo ------------------------------------------------------------------------------------------------------
export function chanceDeRoncar(sono) { const { b, corpo, sim } = sono, q = b.sono.ronco; return q.base + q.por_massa * Math.max(0, (sim.jogador.aparencia.massa || 1) - 1.05) + q.alcool * bebado(b, corpo.c.vicio) + corpo.efeito('ronco'); }
function roncar(sono, r) { const { sim, b } = sono, p = chanceDeRoncar(sono), j = sim.jogador; if (p < b.sono.ronco.de || !r.chance(Math.min(0.95, p + 0.2))) return; sim.som.emitir({ tipo: 'ronco', x: j.x, z: j.z, k: j.k, fonte: j }); }
/** Galo da vizinhança, na madrugada. Mora sempre no mesmo quintal: a semente do lugar decide se há um e onde. */
export function galo(sono, m) {
  const { sim, b } = sono, q = b.sono.galo, h = sim.tempo.hora; if (h < q.horas[0] || h > q.horas[1] || m % q.cada_min || sim.jogador.k < 0) return; const j = sim.jogador, bx = Math.floor(j.x / 64), bz = Math.floor(j.z / 64); const s = new Sorteio(mistura(sim.semente, 'galo', bx, bz)); if (!s.chance(sim.tempo.dia > q.some_dia ? q.tem * 0.4 : q.tem)) return;
  const a = s.entre(0, Math.PI * 2), d = s.entre(...q.dist), x = bx * 64 + 32 + Math.sin(a) * d, z = bz * 64 + 32 + Math.cos(a) * d; if (Number.isNaN(sim.mundo.altura(x, z, 0))) return; sim.som.emitir({ tipo: 'galo', x, z, k: 0, fonte: { tipo: 'galo', id: `galo${bx}_${bz}` } });
}

// ---- sonâmbulo -------------------------------------------------------------------------------------------------------
/** Escolhe para onde ir por onde um corpo passa: porta destrancada abre, trancada não; ninguém desce de laje dormindo. */
function levantarDormindo(sono, n, r) {
  const { sim, b, corpo } = sono, q = b.sono.sonambulo, j = sim.jogador, p = corpo.efeito('sonambulo'); if (!(p > 0) || n.desmaio || j.veiculo || !r.chance(p)) return; const m = sim.mundo, de = new Map(), fila = []; const ch = (x, z, k) => `${x},${z},${k}`; const x0 = Math.floor(n.x0), z0 = Math.floor(n.z0), k0 = n.k0; de.set(ch(x0, z0, k0), null); fila.push([x0, z0, k0, 0]); const longe = [];
  for (let i = 0; i < fila.length && i < 900; i++) { const [x, z, k, d] = fila[i]; if (d >= 4) longe.push(fila[i]); if (d >= q.raio) continue; for (let l = 0; l < 4; l++) { const kn = m.passo(x, z, k, l, 'gente'); if (kn === NADA) continue; const vao = m.vao; if (vao && !vao.aberta && !r.chance(q.porta)) continue; const xn = x + DX[l], zn = z + DZ[l], c = ch(xn, zn, kn); if (de.has(c)) continue; de.set(c, [x, z, k, vao && !vao.aberta ? vao.id : null]); fila.push([xn, zn, kn, d + 1]); } }
  if (!longe.length) return; const fim = r.um(longe), rota = []; let a = [fim[0], fim[1], fim[2]]; while (a) { const v = de.get(ch(a[0], a[1], a[2])); rota.push([a[0], a[1], a[2], v ? v[3] : null]); a = v && [v[0], v[1], v[2]]; } rota.reverse(); n.andando = rota; sono.sairDaCama(n); n.andou = true; j.pose = { acao: 'parado', t: 0, dur: 0 };
}
/** Alguns passos por minuto, de olhos abertos e sem ninguém dentro. */
function andarDormindo(sono, n) {
  const { sim, b } = sono, j = sim.jogador, m = sim.mundo; for (let i = 0; i < b.sono.sonambulo.passos_min && n.andando.length; i++) { const [x, z, k, porta] = n.andando.shift(); if (porta) { const o = m.objetos.get(porta); if (o && !o.aberta) { if (o.trancada || o.tabuas) { n.andando = null; break; } m.mudar(o, { aberta: true }); n.portaAberta = true; sim.som.emitir({ tipo: 'porta', x, z, k, fonte: j }); } } if (m.solido(x, z, k)) { n.andando = null; break; } const ang = Math.atan2(x + 0.5 - j.x, z + 0.5 - j.z); j.por(x + 0.5, z + 0.5, k); j.ang = ang; }
  if (!n.andando?.length) { n.andando = null; n.obj = null; n.lugar = 'chao'; n.base = b.sono.base.chao; n.coberta = 0; n.cobertaId = null; n.x0 = j.x; n.z0 = j.z; n.k0 = j.k; sono.fechou = null; j.pose = { acao: 'dormindo', t: 0, dur: 0, alt: 0 }; }
}

// ---- sem dormir ------------------------------------------------------------------------------------------------------
const VULTOS = ['gemido', 'caminhar', 'porta', 'chamado'];
/** Um minuto acordado no limite: a pessoa apaga por segundos, vê e ouve o que não existe e, por fim, cai. */
export function minutoSemDormir(sono, m) {
  const { sim, b } = sono, q = b.sono.exaustao, f = sono.fadiga(), j = sim.jogador, r = sono.sorte(), e = sono.e; if (j.desmaiado || sono.nivelPuro() < 4) { e.avisouLimite = null; return; }
  if (e.avisouLimite == null || m - e.avisouLimite >= q.aviso_min) { e.avisouLimite = m; sono.corpo.falar(f >= q.desmaia_de ? 'corpo.sono.vou_cair' : 'corpo.sono.4', 'sono', 2); }
  if (r.chance(q.micro_por_min)) microssono(sono, r.entre(...q.micro_s)); if (r.chance(q.alucina_por_min)) alucinar(sono, r); if (f >= q.desmaia_de && !j.sentado && r.chance(q.desmaia_por_min * (1 + (f - q.desmaia_de)))) sono.desmaiar('exaustao', r.entre(...q.desmaio_min)); else if (f >= q.desmaia_de && j.sentado && r.chance(q.desmaia_por_min * 2 * (1 + (f - q.desmaia_de)))) sono.desmaiar('exaustao', r.entre(...q.desmaio_min) * 1.5);
}
export function microssono(sono, dur) { const { sim } = sono, j = sim.jogador; sono.piscaAte = sim.segundos + dur; sono.corpo.mudou(); if (sim.acoes.atual) sim.acoes.cancelar('microssono'); sim.eventos.emitir('microssono', { ser: j, dur }); sono.corpo.falar('corpo.sono.micro', 'microssono', 1); }
export function alucinar(sono, r) {
  const { sim, b } = sono, q = b.sono.exaustao, j = sim.jogador, a = r.entre(0, Math.PI * 2), d = r.entre(...q.vulto_m), x = j.x + Math.sin(a) * d, z = j.z + Math.cos(a) * d;
  if (r.chance(0.5) && !Number.isNaN(sim.mundo.altura(x, z, j.k)) && sim.mundo.ve(j.x, j.z, j.y + 1.6, x, z, sim.mundo.altura(x, z, j.k) + 1.5)) { const v = { x, z, k: j.k, y: sim.mundo.altura(x, z, j.k), ate: sim.segundos + r.entre(...q.vulto_s) }; sono.vultos.push(v); sim.eventos.emitir('vulto', { ...v, dur: v.ate - sim.segundos }); sono.corpo.falar('corpo.sono.vulto', 'vulto', 1); return; }
  const tipo = r.um(VULTOS), n = Math.max(1, d); sim.eventos.emitir('ouviu', { tipo: tipo === 'chamado' ? 'conversa' : tipo, x, z, k: j.k, forca: limitar(1 - d / 22, 0.2, 0.8), dist: d, dx: (x - j.x) / n, dz: (z - j.z) / n, importante: false, falso: true, irreal: true, texto: '' }); if (tipo === 'chamado') sono.corpo.falar('corpo.sono.chamado', 'vulto', 1);
}
/** 0..1: quanto o susto de um ataque recente ainda pesa. */
export const susto = (b, min) => b.sono.susto.forca * (1 - degrauSuave(b.sono.susto.min[0], b.sono.susto.min[1], min));
