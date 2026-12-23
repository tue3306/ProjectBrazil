// O que o serenado faz a cada instante: dorme, acorda aos trancos, vaga, investiga, persegue, procura, ataca e come.
import { armado } from './serenado_arma.js';
import { limitar, misturar, degrauSuave, giro, seguir, anguloPara } from '../core/contas.js';
import { DX, DZ, PAREDES, PAREDE, OPOSTO, PISO } from '../world/tabelas.js';
import { NADA } from '../world/mundo.js';
import { retaLivre } from './serenado_rumo.js';
import { sangrar, alturaDa, angDoLado, podreDe } from './serenado_corpo.js';
import { olhar, farejar, lembrar } from './serenado_sentidos.js';
import { porCimaDoMuro, atrasDeQuemSubiu, subir } from './serenado_escalada.js';

const CAIR = Object.freeze({ cair: true }), FICAR = Object.freeze({}); const P = { x: 0, z: 0 }; const LN2 = Math.LN2;
const AGUA = new Set([PISO.agua_rasa, PISO.agua_funda, PISO.lama_mangue]);
export const pose = (s, acao, dur = 0) => { if (s.pose.acao === acao && !dur && !s.pose.dur) return; s.pose.acao = acao; s.pose.t = 0; s.pose.dur = dur; };
const semBracos = (s) => s.partes.braco_e <= 0 && s.partes.braco_d <= 0;
const bracos = (s) => (s.partes.braco_e > 0 ? 1 : 0) + (s.partes.braco_d > 0 ? 1 : 0);

// ---- umidade: a regra central ------------------------------------------------------------------------------------
/** Umidade do corpo atrás da umidade do ar, com a inércia de cada tipo. minutos de jogo desde a última conta. */
export function respirar(sis, s, minutos) {
  const { B, sim } = sis, A = B.agua_no_corpo, T = B.tipos[s.tipo]; let ar = limitar(Number(sim.clima.umidadeEm(s.x, s.z, s.k)) || 0, 0, 1) * T.ar_max, pressa = 1; const piso = sim.mundo.piso(s.x, s.z, s.k); let molha = 0;
  if (AGUA.has(piso)) { ar = 1; pressa = A.chuva_pressa * 2; molha = 1; } else { const ch = sim.clima.agora(s.x, s.z).chuva || 0; if (ch > A.chuva_minima && !sim.mundo.coberto(s.x, s.z, s.k)) { ar = Math.max(ar, A.chuva_piso + (1 - A.chuva_piso) * ch); pressa = 1 + A.chuva_pressa * ch; molha = ch; if (s.tipo === 'ressecado') pressa *= T.absorve; } }
  const meia = ar > s.umid ? (A.absorve_min * T.absorve) / pressa : A.seca_min * T.seca; s.umid = ar + (s.umid - ar) * Math.exp((-LN2 * minutos) / Math.max(0.05, meia)); const ap = s.aparencia; ap.molhado = limitar(ap.molhado + (molha ? minutos * 0.4 * molha : -minutos * 0.03), 0, 1); s.arLocal = ar;
  if (s.fogo > 0) s.umid = Math.max(0, s.umid - A.fogo_seca_por_s * minutos); s.base = atividadeDe(B, s.umid + T.reserva, sim.opcoes.influencia_umidade ?? 1); ap.seco = Math.round(limitar(1 - s.umid * 1.5, 0, 1) * 50) / 50; ap.gotas = Math.round(limitar((s.umid - 0.3) * 1.6, 0, 1) * 50) / 50;
}
/** O corpo muda com o lugar: dias dentro da água encharcam, semanas de sol ressecam, e quem volta para o molhado desincha ou amolece. seco: parte do tempo (0..1) em ar seco e descoberto. */
export function evoluir(sis, s, minutos, seco) {
  const E = sis.B.evolui, m = sis.sim.mundo; if (minutos <= 0 || (sis.sim.opcoes.variacoes ?? 1) <= 0) return; if (AGUA.has(m.piso(s.x, s.z, s.k))) { s.agua += minutos; s.sol = Math.max(0, s.sol - minutos * 4); if (s.agua >= E.agua_min && s.tipo !== 'encharcado' && s.tipo !== 'coro') virarTipo(s, 'encharcado'); return; }
  s.agua = Math.max(0, s.agua - minutos * 0.5); s.sol = limitar(s.sol + minutos * seco - minutos * (1 - seco) * 0.5, 0, E.sol_min * 1.2); if (s.tipo === 'coro' || s.ninho) return; if (s.tipo === 'encharcado' && !s.agua && s.sol >= E.volta_min) virarTipo(s, 'comum'); else if (s.tipo === 'comum' && s.sol >= E.sol_min) virarTipo(s, 'ressecado'); else if (s.tipo === 'ressecado' && s.sol < E.sol_min - E.volta_min) virarTipo(s, 'comum');
}
export function virarTipo(s, tipo) { s.tipo = tipo; if (tipo !== 'recente') s.desde = undefined; s.aparencia.podre = Math.max(s.propria ? s.aparencia.podre || 0 : 0, podreDe(s.semente, tipo)); }
/** atividade = smoothstep(0,25; 0,85; umidade). influencia puxa a umidade para um valor neutro (opção de partida). */
export const atividadeDe = (B, umid, influencia = 1) => degrauSuave(B.atividade.seco, B.atividade.umido, limitar(misturar(B.atividade.neutra, umid, influencia), 0, 1));
/** Corpo cutucado se mexe um pouco mesmo seco, por alguns segundos. */
const somarAgito = (sis, s) => { s.atividade = (s.agito > 0.02 ? Math.min(1, s.base + (1 - s.base) * sis.B.atividade.agito_teto * s.agito * (1 - (s.aoFogo || 0))) : s.base) * (1 - (s.aoFogo || 0)); }; // aoFogo: dentro do ar seco de uma fogueira (sim/lume_fogos.js); nem ver gente o mantém de pé
export const agitar = (sis, s, quanto) => { s.agito = Math.max(s.agito, quanto); somarAgito(sis, s); };

// ---- estados -----------------------------------------------------------------------------------------------------
export function mudar(sis, s, novo, causa) { if (s.estado === novo) { s.causa = causa || s.causa; return; } const antes = s.estado; s.estado = novo; s.t = 0; s.mira = null; s.causa = causa || ''; s.porta = null; s.bote = null; if (novo !== 'atacando') s.comendo = null; if (antes === 'atacando' && s.agarra) sis.soltar(s, 'largou'); sis.sim.eventos.emitir('estado', { ser: s, antes, depois: novo, causa: s.causa }); }
/** Cai no sono seco: escolhe o jeito conforme o que há em volta. Quem seca no meio do passo pode travar em pé. */
export function adormecer(sis, s, travado = false) {
  s.vel = 0; s.alvo = null; s.nota = 0; s.mem.vale = false; const so = sis.sorteio; if (s.rasteja || s.ao_meio) s.postura = 'caido'; else if (travado && so.chance(0.6)) s.postura = 'congelado'; else acharPostura(sis, s); deitar(sis, s); mudar(sis, s, 'dormente', 'secou');
}
const POSE = { caido: 'deitado', debaixo: 'deitado', encostado: 'sentado', sentado: 'sentado', de_pe: 'parado', congelado: 'parado' };
export function deitar(sis, s) { s.r = s.postura === 'de_pe' || s.postura === 'congelado' ? 0.28 : 0.3; s.oculto = s.postura === 'debaixo'; pose(s, POSE[s.postura] || 'deitado'); s.espasmo = 0; }
/** Encostado na parede, de cara para ela, debaixo de mesa ou cama, sentado ou caído. */
export function acharPostura(sis, s, preferida) {
  const { mundo: m, dados } = sis.sim, so = sis.sorteio, x = Math.floor(s.x), z = Math.floor(s.z); let parede = -1; const l0 = so.inteiro(0, 3);
  for (let i = 0; i < 4 && parede < 0; i++) { const l = (l0 + i) % 4; const p = PAREDES[m.parede(x, z, s.k, l)]; if (!p.anda && p.alt >= 2) { parede = l; break; } const kn = m.camadaPerto(x + DX[l], z + DZ[l], m.altura(x, z, s.k)); if (kn === NADA) continue; const q = PAREDES[m.parede(x + DX[l], z + DZ[l], kn, OPOSTO[l])]; if (!q.anda && q.alt >= 2) parede = l; }
  const u = so.n(); s.postura = null; if (!preferida && s.tipo === 'ressecado' && so.chance(0.7)) preferida = 'caido'; // meses ao sol: ficou onde caiu, de costas
  if (preferida === 'debaixo' || (!preferida && u < 0.16)) { for (const o of m.objetosPerto(s.x, s.z, 1.6, s.k)) { const d = dados.moveis[o.tipo]; if (!d.solido || o.lado !== undefined || d.alto < 0.55 || d.alto > 1.15 || !(d.marcas?.includes('mesa') || d.marcas?.includes('dormir')) || d.recipiente) continue; const c = m.centro(o); if (sis.perto(c.x, c.z, 0.7, s.k).some((v) => v !== s)) continue; s.x = c.x; s.z = c.z; s.ang = (o.r * Math.PI) / 2; s.postura = 'debaixo'; return; }
    for (const v of sis.sim.veiculos.lista) { if (Math.hypot(v.x - s.x, v.z - s.z) > 3.2 || Math.abs(v.y - s.y) > 1) continue; s.x = limitar(v.x, s.x - 1.3, s.x + 1.3); s.z = limitar(v.z, s.z - 1.3, s.z + 1.3); s.ang = v.ang + Math.PI / 2; s.postura = 'debaixo'; return; } }
  if (parede >= 0 && preferida !== 'caido' && u < 0.78) { const frente = preferida === 'de_pe' || (preferida !== 'encostado' && so.chance(0.36)); const cx = x + 0.5 + DX[parede] * 0.2, cz = z + 0.5 + DZ[parede] * 0.2; if (DX[parede]) s.x = cx; else s.z = cz; s.ang = angDoLado(parede) + (frente ? 0 : Math.PI) + so.entre(-0.18, 0.18); s.postura = frente ? 'de_pe' : 'encostado'; return; }
  s.postura = preferida === 'sentado' || preferida === 'caido' ? preferida : so.chance(0.34) ? 'sentado' : so.chance(0.18) ? 'de_pe' : 'caido';
}
/** Começa a acordar, em etapas: treme, geme, se levanta. Quem está olhando percebe antes. */
export function despertar(sis, s, causa) {
  if (s.estado !== 'dormente') return; const D = sis.B.despertar, so = sis.sorteio; const base = causa === 'toque' || causa === 'golpe' ? D.toque_s : causa === 'som' ? D.som_s : misturar(D.longo_s, D.curto_s, s.atividade); s.dur = base * so.entre(0.75, 1.3); s.fase = 0; mudar(sis, s, 'despertando', causa); pose(s, 'tremer'); sis.espasmou(s, true);
}
function dormente(sis, s, dt) {
  s.vel = 0; if ((s.tSono -= dt) > 0) return; const d = s.tSono + 0.25 > 0 ? 0.25 - Math.min(0, s.tSono) : dt; s.tSono = 0.25; const { B, sorteio: so, sim } = sis, D = B.despertar, lim = B.atividade.acorda + s.sono;
  for (let i = 0; i < sis.nAlvos; i++) { // toque: pisou, esbarrou ou passou rente à mão de quem está no chão
    const t = sis.alvos[i].ser, q = Math.hypot(t.x - s.x, t.z - s.z); if (q > B.toque.tornozelo_raio || t.k !== s.k) continue; const chao = s.postura !== 'de_pe' && s.postura !== 'congelado';
    if (chao && s.atividade > B.toque.tornozelo_ativ && bracos(s) && !t.agarrado && !t.veiculo && so.chance(1 - (1 - B.toque.tornozelo_chance_s) ** d)) { lembrar(sis, s, t.x, t.z, t.k, 1, 'toque'); agitar(sis, s, 1); s.alvo = t; sis.agarrar(s, t, true); return; }
    if (q < B.toque.raio && (t.vel > 0.2 || so.chance(0.25 * d))) { lembrar(sis, s, t.x, t.z, t.k, 1, 'toque'); agitar(sis, s, B.atividade.agito_toque); s.alvo = t; despertar(sis, s, 'toque'); return; }
  }
  if (s.atividade >= lim) { if (so.chance(1 - Math.exp(-D.umidade_por_s * limitar((s.atividade - lim) / 0.3, 0.12, 1.6) * d))) despertar(sis, s, 'umidade'); return; }
  if (s.espasmo > 0) { if ((s.espasmo -= d) <= 0) pose(s, POSE[s.postura] || 'deitado'); } else if (s.atividade > 0.03 && so.chance(D.espasmo_por_s * (s.atividade / B.atividade.acorda) * d)) { s.espasmo = D.espasmo_s; pose(s, 'tremer', D.espasmo_s); sis.espasmou(s, false); }
}
function despertando(sis, s, dt) {
  s.vel = 0; if (s.fase === 0 && s.t > s.dur * 0.38) { s.fase = 1; pose(s, s.rasteja ? 'rastejar' : 'despertar', s.dur * 0.62); sis.gemer(s, 'gemido'); }
  if (s.t < s.dur) return; sairDeBaixo(sis, s); s.postura = null; s.oculto = false; s.r = 0.28; pose(s, 'parado'); if (s.alvo?.vivo && s.mem.vale) { if (s.causa === 'toque' || s.causa === 'golpe') { const a = s.alvo; if (Math.hypot(a.x - s.x, a.z - s.z) < 6) { lembrar(sis, s, a.x, a.z, a.k, 1, s.causa); s.vendo = sis.sim.segundos; s.nota = 1; } } mudar(sis, s, 'perseguindo', s.causa); } else if (s.mem.vale) mudar(sis, s, 'investigando', s.causa); else { mudar(sis, s, 'vagando', s.causa); s.espera = sis.sorteio.entre(0.5, 4); }
}
function sairDeBaixo(sis, s) { const m = sis.sim.mundo, x = Math.floor(s.x), z = Math.floor(s.z); if (!m.solido(x, z, s.k)) return; for (let r = 1; r < 4; r++) for (let l = 0; l < 4; l++) { const a = x + DX[l] * r, b = z + DZ[l] * r, k = m.camadaPerto(a, b, m.altura(x, z, s.k)); if (k !== NADA && !m.solido(a, b, k)) { s.x = a + 0.5; s.z = b + 0.5; s.k = k; return; } } }

/** Passeio sem rumo: anda um pouco, para, balança, encara parede e porta. Secando, procura canto úmido. */
function vagando(sis, s, dt, completo) {
  const { B, sorteio: so } = sis; if (secando(sis, s, dt)) return;
  if (s.mem.vale && !s.cansado) { const idade = sis.sim.segundos - s.mem.t; if (idade < B.memoria.som_s * sis.lembra) { mudar(sis, s, 'investigando', s.mem.origem); return; } s.mem.vale = false; }
  if (s.espera > 0) { s.espera -= dt; s.vel = 0; if (s.espera <= 0) { pose(s, s.rasteja ? 'rastejar' : 'parado'); passear(sis, s); } else if (completo) encostarNosOutros(sis, s, dt); return; }
  if (!s.destino.vale) { passear(sis, s); return; } const r = ir(sis, s, s.destino.x, s.destino.z, s.k, veloz(sis, s, B.movimento.vagar), dt, completo, false); s.tAnda = (s.tAnda || 0) + dt;
  if (r === 'chegou' || r === 'preso' || s.tAnda > 26) { s.destino.vale = false; s.tAnda = 0; s.espera = s.recuo > 0 ? so.entre(0.3, 1.8) : so.entre(1.5, 13) * misturar(1.8, 0.7, s.atividade); if (s.destino.refugio) { s.destino.refugio = false; if (s.base < 0.3) { adormecer(sis, s); return; } } if (s.destino.ang !== null && r === 'chegou') s.olhaPara = s.destino.ang; if (s.tipo === 'coro' || s.canta > 0) pose(s, 'coro'); }
}
/** Ar secando: some para um canto úmido e se deita; se não der tempo, trava onde está. Devolve true se dormiu. */
function secando(sis, s, dt) {
  const { B, sorteio: so } = sis, lim = B.atividade.dorme + s.sono * 0.5; if (s.atividade >= lim) { if (s.base < B.refugio.abaixo && s.arLocal < s.umid - 0.03 && !s.destino.refugio && !s.semRefugio && !s.mem.vale && so.chance(0.25 * dt)) refugiar(sis, s); return false; }
  if (s.destino.refugio && s.atividade > lim * 0.4) return false; if (so.chance(1 - Math.exp(-0.5 * dt))) { adormecer(sis, s, s.vel > 0.05 || s.estado !== 'vagando'); return true; } return false;
}
function refugiar(sis, s) {
  const { sim, B, sorteio: so } = sis; let melhor = s.arLocal + B.refugio.ganho_min, achou = false; for (let i = 0; i < 9; i++) { const a = so.n() * Math.PI * 2, d = 2 + so.n() * B.refugio.raio, x = s.x + Math.sin(a) * d, z = s.z + Math.cos(a) * d; if (!sim.mundo.pronto(x, z)) continue; let k = s.k; const h = sim.mundo.altura(x, z, k); if (Number.isNaN(h) || sim.mundo.solido(Math.floor(x), Math.floor(z), k)) continue; const u = sim.clima.umidadeEm(x, z, k) + (sim.mundo.coberto(x, z, k) ? 0.03 : 0); if (u > melhor) { melhor = u; achou = true; s.destino.x = x; s.destino.z = z; } }
  if (!achou) { s.semRefugio = true; return; } s.destino.vale = true; s.destino.refugio = true; s.destino.ang = null; s.espera = 0; s.tAnda = 0;
}
function passear(sis, s) {
  const { sim, sorteio: so } = sis, m = sim.mundo, D = s.destino; D.vale = false; D.refugio = false; D.ang = null; if (!sim.mundo.pronto(s.x, s.z)) return; if (acharComida(sis, s)) return;
  if (s.roda) { if (s.roda.ate < sim.segundos) s.roda = null; else { for (let i = 0; i < 5; i++) { const a = so.n() * Math.PI * 2, d = so.entre(1, sis.B.audicao.coro_junta_m * 0.8), x = s.roda.x + Math.sin(a) * d, z = s.roda.z + Math.cos(a) * d; if (m.pronto(x, z) && retaLivre(m, s, x, z)) { D.x = x; D.z = z; D.ang = anguloPara(s.roda.x - x, s.roda.z - z); D.vale = true; return; } } s.espera = so.entre(4, 10); s.olhaPara = anguloPara(s.roda.x - s.x, s.roda.z - s.z); return; } }
  if (s.tipo === 'coro' && s.base > sis.B.sons.coro_ativ && so.chance(0.65)) { s.espera = so.entre(8, 20); pose(s, 'coro'); return; } // quem canta quase não sai do lugar: é em volta dele que os outros se juntam
  if (s.recuo > 0) { const R = sis.B.respiro, lx = s.x - s.centro.x, lz = s.z - s.centro.z, a0 = Math.hypot(lx, lz) > 0.6 ? anguloPara(lx, lz) : s.ang + Math.PI; for (let i = 0; i < 7; i++) { const a = a0 + so.entre(-0.5, 0.5) * (1 + i * 0.5), d = so.entre(...R.recuo_m) * (1 - i * 0.1), x = s.x + Math.sin(a) * d, z = s.z + Math.cos(a) * d; if (m.pronto(x, z) && retaLivre(m, s, x, z)) { D.x = x; D.z = z; D.vale = true; return; } } } // desistiu: vai embora de onde procurou
  if (so.chance(0.12)) { for (const o of m.objetosPerto(s.x, s.z, 5, s.k)) if (o.lado !== undefined && !o.quebrada && sim.dados.moveis[o.tipo].marcas?.includes('porta') && so.chance(0.6)) { const fora = Math.floor(s.x) === o.x + DX[o.lado] || (DZ[o.lado] && Math.sign(s.z - o.z - 0.5) === DZ[o.lado]); D.x = o.x + 0.5 + (fora ? DX[o.lado] : 0); D.z = o.z + 0.5 + (fora ? DZ[o.lado] : 0); if (!retaLivre(m, s, D.x, D.z)) continue; D.ang = angDoLado(fora ? OPOSTO[o.lado] : o.lado); D.vale = true; return; } }
  for (let i = 0; i < 5; i++) { const a = s.ang + so.entre(-1.5, 1.5) * (1 + i * 0.5), d = so.entre(2.5, 11), x = s.x + Math.sin(a) * d, z = s.z + Math.cos(a) * d; if (!m.pronto(x, z)) { D.x = x; D.z = z; D.vale = true; return; } if (retaLivre(m, s, x, z)) { D.x = x; D.z = z; D.vale = true; return; } } s.espera = so.entre(2, 7); s.olhaPara = s.ang + so.entre(-2, 2);
}
/** Carne por perto: a fresca puxa sempre, a velha só às vezes. */
export function acharComida(sis, s, certo = false) {
  const { sim, B, sorteio: so } = sis, agora = sim.tempo.minutos; for (const o of sim.mundo.objetosPerto(s.x, s.z, B.comer.acha_ate, s.k)) {
    if ((o.tipo !== 'corpo' && o.tipo !== 'corpo_animal') || o.serenado || (o.devorado || 0) >= 1) continue; const quando = o.morto ?? o.nasceu, fresco = quando !== undefined && agora - quando < B.comer.fresco_min; if (!certo && !fresco && !so.chance(B.comer.velho * B.comer.interesse)) continue;
    const c = sim.mundo.centro(o); if (!retaLivre(sim.mundo, s, c.x, c.z)) continue; s.alvo = null; mudar(sis, s, 'atacando', 'corpo'); s.comendo = o.id; return true;
  }
  return false;
}
function encostarNosOutros(sis, s, dt) { if (s.sx || s.sz) sis.sim.mundo.mover(s, s.sx * dt, s.sz * dt, FICAR); if (s.olhaPara !== null) virar(s, s.olhaPara, sis.B.movimento.curva * dt); }

/** Chegou ao coro: para em volta, de cara para quem canta, e geme junto. */
function juntar(sis, s) { s.mem.vale = false; s.tPreso = 0; s.destino.vale = false; mudar(sis, s, 'vagando', 'juntou'); s.vel = 0; s.espera = sis.sorteio.entre(6, 18); s.canta = Math.max(s.canta || 0, 20); if (s.roda) s.olhaPara = anguloPara(s.roda.x - s.x, s.roda.z - s.z); if (!s.rasteja) pose(s, 'coro'); }
function investigando(sis, s, dt, completo) {
  const { B, sim } = sis, M = s.mem; if (secando(sis, s, dt)) return; if (!M.vale || sim.segundos - M.t > B.memoria.som_s * 2 * sis.lembra) { M.vale = false; mudar(sis, s, 'vagando', 'esqueceu'); return; }
  if (s.desconfia > 0) { s.desconfia -= dt; s.vel = seguir(s.vel, 0, 8, dt); virar(s, s.olhaPara ?? s.ang, B.movimento.curva_ativo * dt); return; }
  if (M.origem === 'som:coro' && s.roda && s.k === M.k && Math.hypot(s.roda.x - s.x, s.roda.z - s.z) < B.audicao.coro_junta_m * 0.75) return void juntar(sis, s);
  const r = ir(sis, s, M.x, M.z, M.k, veloz(sis, s, B.movimento.investigar), dt, completo, false); if (r === 'chegou' || (r === 'preso' && (s.tPreso += dt) > 3.5)) { if (M.origem === 'som:coro') juntar(sis, s); else procurar(sis, s); } else if (r === 'batendo') cansarDaPorta(sis, s, dt); else if (r !== 'preso') s.tPreso = 0;
}
function perseguindo(sis, s, dt, completo) {
  if (s.aoFogo && !s.agarra && secando(sis, s, dt)) return; const { B, sim } = sis, M = s.mem, t = s.alvo; if (!t || t.vivo === false) { mudar(sis, s, t ? 'atacando' : 'procurando', 'alvo caiu'); if (t) acharComida(sis, s); return; } if (s.bote) return void saltar(sis, s, t, dt); if (secando(sis, s, dt)) return; if (s.maos && armado(sis, s, t, dt, completo)) return;
  const viu = sim.segundos - s.vendo, cansou = seguirFolego(sis, s, t, dt); if (completo && s.tipo === 'recente' && viu < 0.45 && armarBote(sis, s, t, dt)) return; if (viu < 0.45 || (completo && encosta(sis, s, t))) { if (alcanca(sis, s, t)) { if (temVaga(sis, s, t)) { mudar(sis, s, 'atacando', 'alcançou'); s.preparo = 0; } else { s.vel = seguir(s.vel, 0, 9, dt); virar(s, anguloPara(t.x - s.x, t.z - s.z), B.movimento.curva_ativo * dt); } return; } } else if (viu > B.memoria.cacando_s * sis.lembra * (cansou ? B.respiro.cansado_memoria : 1) && sim.segundos - s.bateuEm > 2.5) { procurar(sis, s); return; }
  const ap = completo && M.k > s.k ? atrasDeQuemSubiu(sis, s, M, pose) : null; if (ap === 'subindo') return; const r = ap ? ir(sis, s, ap.x, ap.z, ap.k, veloz(sis, s, B.movimento.perseguir), dt, true, false) : ir(sis, s, M.x, M.z, M.k, veloz(sis, s, B.movimento.perseguir), dt, completo, true); if (ap && r !== 'batendo') { s.tPreso = 0; return; } if (r === 'chegou' && viu > 0.45) procurar(sis, s); else if (r === 'batendo') { M.t = Math.max(M.t, sim.segundos - 4); if (viu > 2) cansarDaPorta(sis, s, dt); } else if (r === 'preso' && (s.tPreso += dt) > 2.5) procurar(sis, s); else if (r === 'andou') s.tPreso = 0;
}
/** Ninguém corre atrás para sempre: passado o fôlego, o corpo arrasta, perde o rastro mais cedo e abre a brecha para sumir. Horda e cerco não cansam. */
function seguirFolego(sis, s, t, dt) {
  if (s.horda || s.cerco) return false; const antes = s.cacou > s.folego; s.cacou += dt; const cansou = s.cacou > s.folego; if (cansou && !antes) { sis.gemer(s, 'gemido'); if (t === sis.sim.jogador && Math.hypot(t.x - s.x, t.z - s.z) < 22) sis.dizer('ameaca.cansou', 'mundo', 90); } return cansou;
}
/** O recente encolhe o corpo, grita e se atira em linha reta. Dá para ver, ouvir e sair da frente. */
function armarBote(sis, s, t, dt) {
  const { B, sim } = sis, J = B.bote; if (s.tBote > 0 || s.rasteja || s.fogo > 0 || s.manca > 0 || s.tonto > 0 || t.veiculo || t.k !== s.k || t.agarrado || s.atividade < J.atividade || semBracos(s)) return false; const d = Math.hypot(t.x - s.x, t.z - s.z); if (d < J.de_m || d > J.ate_m || Math.abs((t.y || 0) - s.y) > 0.6 || !sis.sorteio.chance(1 - Math.exp(-J.chance_s * dt)) || !retaLivre(sim.mundo, s, t.x, t.z, t.k)) return false;
  s.bote = { fase: 0, t: J.arma_s, dx: 0, dz: 0 }; pose(s, 'armar_bote', J.arma_s + 0.1); sis.som('grito', s, true); sim.eventos.emitir('preparou', { de: s, alvo: t, segundos: J.arma_s, bote: true }); return true;
}
function saltar(sis, s, t, dt) {
  const { B, sim, sorteio: so } = sis, J = B.bote, b = s.bote; b.t -= dt; s.cacou += dt;
  if (b.fase === 0) { s.vel = seguir(s.vel, 0, 14, dt); if (b.t > J.trava_s) virar(s, anguloPara(t.x - s.x, t.z - s.z), 6 * dt); if (s.tonto > 0) { s.bote = null; return; } if (b.t > 0) return; b.fase = 1; b.t = J.voa_s; b.dx = Math.sin(s.ang); b.dz = Math.cos(s.ang); pose(s, 'pular', J.voa_s + 0.05); return; }
  const quis = J.vel * Math.min(dt, Math.max(0.001, b.t + dt)), foi = sim.mundo.mover(s, b.dx * quis, b.dz * quis, CAIR); s.vel = J.vel; const acaba = () => { s.bote = null; s.tBote = J.folga_s * so.entre(0.8, 1.3); s.vel = 0; };
  if (t.k === s.k && Math.hypot(t.x - s.x, t.z - s.z) < s.r + (t.r || 0.28) + 0.2 && !t.dormindo) { acaba(); s.vendo = sim.segundos; sis.agarrar(s, t, false); if (!t.agarrado?.chao && so.chance(J.derruba)) sim.combate.derrubar?.(t, so.entre(...B.ataque.derruba_s), b.dx, b.dz, s); return; }
  if (b.t <= 0 || foi < quis * 0.25) { acaba(); if (!s.caindo) sis.derrubar(s, so.entre(...J.tombo_s), b.dx, b.dz); if (t === sim.jogador) sis.dizer('ameaca.bote_errou', 'medo', 25); }
}
/** Procurou e não achou: vira as costas e vai embora dali. Por um tempo enxerga e escuta pior: é a hora de tratar a ferida ou passar. */
function desistir(sis, s) {
  s.cansado = false; s.sabe = false; s.porta = null; mudar(sis, s, 'vagando', 'desistiu'); s.espera = sis.sorteio.entre(0.6, 2.4); s.destino.vale = false; if (!s.horda && !s.cerco) { s.recuo = sis.sorteio.entre(...sis.B.respiro.recuo_s); s.nota = 0; s.cacou = 0; } sis.desistiu(s);
}
/** Chegou onde achava que era e não tem ninguém: segue o rumo em que a pessoa ia e vasculha em volta. */
export function procurar(sis, s) { const M = s.mem, B = sis.B; s.tPreso = 0; s.gira = 0; const x = M.vale ? M.x : s.x, z = M.vale ? M.z : s.z; mudar(sis, s, 'procurando', M.origem ? 'perdeu:' + M.origem : 'perdeu'); s.centro.x = x + (M.vx || 0) * B.memoria.adianta * 0.4; s.centro.z = z + (M.vz || 0) * B.memoria.adianta * 0.4; s.destino.vale = false; if ((M.vx || M.vz) && retaLivre(sis.sim.mundo, s, x + M.vx * B.memoria.adianta, z + M.vz * B.memoria.adianta)) { s.destino.x = x + M.vx * B.memoria.adianta; s.destino.z = z + M.vz * B.memoria.adianta; s.destino.vale = true; } M.vale = false; s.dur = B.memoria.procura_s * sis.lembra * misturar(0.4, 1.2, s.atividade) * sis.sorteio.entre(0.7, 1.3); }
function procurando(sis, s, dt, completo) {
  const { B, sorteio: so } = sis; if (secando(sis, s, dt)) return; if (s.mem.vale) { mudar(sis, s, 'investigando', s.mem.origem); return; }
  if (s.porta) { // espera na porta: encosta, escuta, bate de vez em quando
    s.vel = 0; if (s.olhaPara !== null) virar(s, s.olhaPara, B.movimento.curva * dt); if (s.t > B.memoria.espera_porta_s * misturar(0.3, 1.2, s.atividade)) { desistir(sis, s); return; } const o = sis.sim.mundo.objetos.get(s.porta); if (!o || o.quebrada || o.aberta) { s.porta = null; s.t = 0; return; } if (so.chance(0.05 * s.atividade * dt)) { s.tBate = 0; bater(sis, s, o, dt); } else if (so.chance(0.03 * dt)) sis.gemer(s, 'gemido'); return;
  }
  if (s.t > s.dur) { desistir(sis, s); return; }
  if (s.gira > 0) { s.gira -= dt; s.vel = seguir(s.vel, 0, 8, dt); if (s.olhaPara !== null) virar(s, s.olhaPara, B.movimento.curva_ativo * 0.6 * dt); return; }
  if (!s.destino.vale) { const m = sis.sim.mundo; for (let i = 0; i < 5; i++) { const a = so.n() * Math.PI * 2, d = so.entre(1.5, B.memoria.procura_raio), x = s.centro.x + Math.sin(a) * d, z = s.centro.z + Math.cos(a) * d; if (m.pronto(x, z) && retaLivre(m, s, x, z)) { s.destino.x = x; s.destino.z = z; s.destino.vale = true; break; } } if (!s.destino.vale) { s.gira = so.entre(0.8, 2); s.olhaPara = s.ang + so.entre(-2.4, 2.4); return; } }
  const r = ir(sis, s, s.destino.x, s.destino.z, s.k, veloz(sis, s, B.movimento.investigar), dt, completo, false); if (r === 'chegou' || r === 'preso') { s.destino.vale = false; s.gira = so.entre(0.5, 1.8); s.olhaPara = s.ang + so.entre(-1.9, 1.9); if (s.tipo === 'ressecado') { s.gira *= B.jeitos.estatua; s.olhaPara = null; } } // o ressecado não vasculha: para como estátua e espera alguém passar
}
function cansarDaPorta(sis, s, dt) { s.paciencia -= dt * misturar(1.6, 0.8, s.atividade); if (s.paciencia > 0) return; const p = s.portaBatida; s.paciencia = sis.B.memoria.paciencia_s * sis.lembra * sis.sorteio.entre(0.7, 1.3); procurar(sis, s); if (p) { s.porta = p; s.olhaPara = s.ang; } }
function caido(sis, s, dt) {
  if (s.rola > 0) { s.rola -= dt; sis.sim.mundo.mover(s, s.rx * dt, s.rz * dt, CAIR); } else s.vel = 0; if (s.t < s.dur) return;
  if (s.fase !== 2 && !s.rasteja) { s.fase = 2; const L = misturar(1.7, 0.95, s.atividade); s.dur = s.t + L; pose(s, 'levantar', L); return; }
  s.fase = 0; pose(s, s.rasteja ? 'rastejar' : 'parado'); if (s.atividade < sis.B.atividade.dorme) { s.postura = 'caido'; deitar(sis, s); mudar(sis, s, 'dormente', 'secou'); } else if (s.alvo?.vivo && sis.sim.segundos - s.vendo < 6) mudar(sis, s, 'perseguindo', 'levantou'); else mudar(sis, s, s.mem.vale ? 'investigando' : 'vagando', 'levantou');
}

// ---- atacar e comer ------------------------------------------------------------------------------------------------
const encosta = (sis, s, t) => t.k === s.k && Math.hypot(t.x - s.x, t.z - s.z) < 1.1 && sis.sim.mundo.ve(s.x, s.z, s.y + 0.6, t.x, t.z, t.y + 0.6);
/** Corpo a corpo: perto, no mesmo piso e sem parede no meio. */
/** No aperto só a primeira fila alcança: em beco, corredor e vão de porta os de trás empurram e esperam a vez. */
function temVaga(sis, s, t) {
  let v = sis.B.ataque.vagas; for (let i = 0; i < sis.nAlvos; i++) if (sis.alvos[i].ser === t) { v = sis.alvos[i].vagas; break; } let n = 0; for (const o of sis.lista) if (o !== s && o.alvo === t && o.estado === 'atacando' && !o.comendo && o.vivo && ++n >= v) return false; return true;
}
export function alcanca(sis, s, t, folga = 0) { const p = t.veiculo ? sis.pontoDoVeiculo(s, t) : t; const d = Math.hypot(p.x - s.x, p.z - s.z); if (d > s.r + (t.r || 0.28) + sis.B.ataque.alcance + folga || Math.abs((t.y || 0) - s.y) > 1.3) return false; return d < 0.5 || sis.sim.mundo.ve(s.x, s.z, s.y + (s.rasteja ? 0.4 : 1.1), t.x, t.z, (t.y || 0) + 0.7); }
function atacando(sis, s, dt, completo) {
  const { B, sorteio: so, sim } = sis, A = B.ataque; if (s.comendo) return comendo(sis, s, dt, completo); const t = s.alvo; if (!t || t.vivo === false) { if (s.agarra) sis.soltar(s, 'morreu'); if (!acharComida(sis, s)) procurar(sis, s); return; }
  s.vel = seguir(s.vel, 0, 9, dt); virar(s, anguloPara(t.x - s.x, t.z - s.z), B.movimento.curva_ativo * 1.4 * dt);
  if (s.agarra && !t.agarrado?.de.includes(s.id)) s.agarra = false;
  if (s.agarra) { // segurando: aperta e morde até a pessoa se soltar
    const d = Math.hypot(t.x - s.x, t.z - s.z); if (d > 1.45 || t.k !== s.k || semBracos(s)) { sis.soltar(s, 'escapou'); mudar(sis, s, 'perseguindo', 'escapou'); return; } if (d > 0.62) { const v = Math.min(1.4 * dt, d - 0.6); sim.mundo.mover(s, ((t.x - s.x) / d) * v, ((t.z - s.z) / d) * v, FICAR); }
    if (s.tonto > 0) return; if ((s.tMorde -= dt) > 0) return; const q = t.agarrado?.de.length || 1; s.tMorde = so.entre(...A.morde_a_cada_s) / misturar(0.7, 1.15, s.atividade) / (q >= A.derruba_com ? 1.4 : 1); pose(s, 'morder', 0.6); sis.machucar(s, t, s.aparencia.mandibula_solta ? 'arranhao' : 'mordida', so.entre(...A.mordida) * misturar(0.7, 1, s.atividade)); return;
  }
  if (s.tonto > 0) { s.preparo = 0; return; }
  if (s.preparo <= 0) { if (s.recupera > 0) { s.recupera -= dt; if (s.recupera > 0) { if (!alcanca(sis, s, t, 0.5)) mudar(sis, s, 'perseguindo', 'longe'); return; } } if (!alcanca(sis, s, t, 0.15)) { mudar(sis, s, 'perseguindo', 'longe'); return; } s.preparo = misturar(A.preparo_s, A.preparo_ativo_s, s.atividade); pose(s, 'agarrar', s.preparo + 0.25); sim.eventos.emitir('preparou', { de: s, alvo: t, segundos: s.preparo, bote: false }); return; }
  if ((s.preparo -= dt) > 0) return; s.preparo = 0; s.recupera = A.recupera_s * so.entre(0.7, 1.4); if (!alcanca(sis, s, t, 0.12)) { s.tonto = 0.35; return; }
  if (t.veiculo) { sis.baterNoVeiculo(s, t); return; } const costas = Math.abs(giro(t.ang || 0, s.ang)) < 1; const erra = A.erra_base * (1.35 - s.atividade) + ((t.vel || 0) > 3 ? A.erra_correndo : 0) - (costas ? 0.15 : 0) - (t.dormindo ? 1 : 0) + (2 - bracos(s)) * 0.14; if (so.chance(limitar(erra, 0.05, 0.85))) { s.tonto = 0.3; sim.eventos.emitir('erro_golpe', { de: s, arma: null }); return; }
  if (t.maos?.esq && sim.combate.escudoSegura(t, s)) { s.tonto = Math.max(s.tonto, 0.45); s.recupera += 0.4; return; }
  if (!semBracos(s) && so.chance(A.agarra * (bracos(s) / 2 + 0.25) * (s.fraco > 0 ? B.reacao.braco_agarra : 1))) { sis.agarrar(s, t, false); s.tMorde = so.entre(0.5, 1.1); return; } if (semBracos(s) && !s.aparencia.mandibula_solta && so.chance(0.5)) { pose(s, 'morder', 0.5); sis.machucar(s, t, 'mordida', so.entre(...A.mordida) * 0.8); return; } if (!semBracos(s)) sis.machucar(s, t, 'arranhao', so.entre(...A.arranhao) * (costas ? A.costas : 1));
}
/** Come o corpo aos poucos. Distraído: é a melhor hora de passar por ele. */
function comendo(sis, s, dt, completo) {
  const { sim, B, sorteio: so } = sis, m = sim.mundo, o = m.objetos.get(s.comendo); if (!o || (o.devorado || 0) >= 1) { s.comendo = null; mudar(sis, s, 'vagando', 'acabou'); return; } const c = m.centro(o); const d = Math.hypot(c.x - s.x, c.z - s.z);
  if (d > 1.05) { const r = ir(sis, s, c.x, c.z, o.k, veloz(sis, s, B.movimento.vagar), dt, completo, false); if (r === 'preso' && (s.tPreso += dt) > 4) { s.tPreso = 0; s.comendo = null; mudar(sis, s, 'vagando', 'longe'); } return; }
  if (secando(sis, s, dt)) return; s.vel = 0; virar(s, anguloPara(c.x - s.x, c.z - s.z), B.movimento.curva * dt); if (s.pose.acao !== 'devorar') pose(s, 'devorar'); s.comeu += dt * B.comer.por_s * s.atividade; if ((s.tMastiga -= dt) > 0) return; s.tMastiga = B.comer.som_a_cada_s * so.entre(0.7, 1.5); sis.som('mastigar', s); s.aparencia.sangue = limitar(s.aparencia.sangue + 0.05, 0, 1); sim.eventos.emitir('sangue', { x: c.x, y: c.y + 0.1, z: c.z, k: o.k, dx: so.entre(-1, 1), dz: so.entre(-1, 1), qtd: 0.25, tipo: so.chance(0.25) ? 'poca' : 'pingo', ser: s });
  const v = Math.min(1, (o.devorado || 0) + s.comeu); s.comeu = 0; if (v < 1) m.mudar(o, { devorado: Math.round(v * 1000) / 1000, sangue: 1 }); else { const { id, tipo, devorado, aparencia, ...resto } = o; m.tirar(o); if (tipo === 'corpo') m.por({ ...resto, tipo: 'ossada', sangue: 1 }); s.comendo = null; mudar(sis, s, 'vagando', 'acabou'); }
}

// ---- corpo em movimento ----------------------------------------------------------------------------------------------
/** Metros por segundo agora: tipo, atividade, pernas, jeito da pessoa e opção de partida. */
export function veloz(sis, s, modo) {
  const T = sis.B.tipos[s.tipo], M = sis.B.movimento; let v = misturar(T.lento, T.vel, s.atividade ** 1.15) * modo * s.jeito * (sis.sim.opcoes.velocidade_serenados ?? 1); if (s.aoFogo) v *= 1 - s.aoFogo * (sis.sim.dados['balance/lume']?.fogueira.passo ?? 0); if (s.fogo > 0) v *= sis.B.fogo.vel; if (s.manca > 0) v *= sis.B.reacao.perna_vel; if (s.cacou > s.folego && s.estado === 'perseguindo') v *= sis.B.respiro.cansado_vel;
  if (s.rasteja) { const b = bracos(s); v = Math.max(M.rastejar_min, v * M.rastejar) * (b === 2 ? 1 : b === 1 ? 0.7 : 0.3); } else if (s.quebrado.length && (s.quebrado.includes('perna_e') || s.quebrado.includes('perna_d'))) v *= 0.5; return v;
}
export function virar(s, ang, max) { const g = giro(s.ang, ang); s.ang += limitar(g, -max, max); if (s.ang > Math.PI) s.ang -= Math.PI * 2; else if (s.ang < -Math.PI) s.ang += Math.PI * 2; return Math.abs(g); }
/** Leva o corpo até o ponto. Devolve 'chegou' | 'andou' | 'batendo' | 'preso'. afoito: aceita cair da beirada atrás do alvo. */
export function ir(sis, s, x, z, k, v, dt, completo, afoito) {
  const m = sis.sim.mundo, M = sis.B.movimento, dx = x - s.x, dz = z - s.z, d = Math.hypot(dx, dz); if (d < 0.55 && (k === s.k || k === undefined || Math.abs(m.altura(x, z, k) - s.y) < 1.2)) return 'chegou';
  if ((s.tReta -= dt) <= 0) { s.tReta = completo ? 0.3 : 0; s.reta = d < 16 && retaLivre(m, s, x, z, k); s.salta = !s.reta && afoito && d < 13 && m.pronto(x, z) && m.altura(x, z, k) < s.y - 1.2 && m.ve(s.x, s.z, s.y + 1.4, x, z, m.altura(x, z, k) + 1); }
  let ang = anguloPara(dx, dz), longe = !m.pronto(x, z); if (!s.reta && !s.salta && !longe) { const c = sis.rumos.para(x, z, k); if (c && c.rumoLargo(m, s, x, z, P)) ang = anguloPara(P.x - s.x, P.z - s.z); else if (c && d < 3 && c.x === Math.floor(s.x) && c.z === Math.floor(s.z)) return 'chegou'; else longe = true; }
  if (longe && s.tDesvia > 0) { s.tDesvia -= dt; ang += s.desvia; } // destino longe demais para ter caminho pronto: vai tateando em volta do que estiver na frente
  if (completo && s.trava < 0.85 && d > 1.6) ang += (s.semente & 1 ? 1 : -1) * M.fura_fila * (1 - s.trava); // gente na frente: tenta passar pelo lado
  // seco demais para andar direito: dá uns passos, trava, dá mais uns
  if (s.atividade < M.travado_abaixo) { if ((s.ritmo -= dt) <= 0) { s.anda = !s.anda; s.ritmo = (s.anda ? M.travado_passo_s : M.travado_pausa_s * (1.4 - s.atividade)) * sis.sorteio.entre(0.6, 1.5); } if (!s.anda) { s.vel = seguir(s.vel, 0, 12, dt); return 'andou'; } } else s.anda = true;
  if (s.tonto > 0) { s.vel = seguir(s.vel, 0, 10, dt); return 'andou'; } const falta = virar(s, ang, misturar(M.curva, M.curva_ativo, s.atividade) * dt); const cx = Math.floor(s.x), cz = Math.floor(s.z), h = m.altura(cx, cz, s.k); if (m.piso(cx, cz, s.k) === PISO.agua_rasa) v *= M.agua; else if (m.piso(cx, cz, s.k) === PISO.agua_funda) v *= sis.sim.improviso?.nado.b.fundo ?? 1; if (s.subindo > 0) v *= M.subida;
  if (completo) v *= s.trava; s.vel = seguir(s.vel, v * Math.max(0.12, Math.cos(Math.min(1.5, falta))), completo && s.trava < 0.6 ? 16 : 7, dt); const p = Math.min(s.vel * dt, completo ? 0.6 : d); let andou = m.mover(s, Math.sin(s.ang) * p + s.sx * dt, Math.cos(s.ang) * p + s.sz * dt, afoito && s.salta ? CAIR : FICAR);
  if (andou < p * 0.15 && !s.bateu && (s.sx || s.sz)) andou = m.mover(s, Math.sin(ang) * p, Math.cos(ang) * p, FICAR); // no vão da porta o empurra-empurra não pode travar os dois
  if (s.pose.acao !== 'parado' && !s.pose.dur && !s.rasteja) pose(s, 'parado'); else if (s.rasteja && s.pose.acao !== 'rastejar' && !s.pose.dur) pose(s, 'rastejar');
  if (s.caindo) { s.queda = 0; s.vy = -0.5; return 'andou'; }
  const h2 = m.altura(s.x, s.z, s.k); if (h2 !== h) { s.subindo = h2 > h ? 0.6 : 0; if (h2 < h - 0.35 && !s.rasteja && sis.sorteio.chance(sis.B.queda.tropeca * limitar(s.vel, 0.4, 2) * misturar(1.3, 0.8, s.atividade))) { tropecar(sis, s, dx / d, dz / d); return 'andou'; } } else if (s.subindo > 0) s.subindo -= dt;
  if (longe && p > 0.001 && andou < p * 0.4 && s.tDesvia <= 0) { s.tDesvia = sis.sorteio.entre(1.2, 3.4); s.desvia = (sis.sorteio.chance(0.5) ? 1 : -1) * sis.sorteio.entre(0.8, 1.9); }
  s.moveu = sis.sim.segundos; s.passada += andou; if (s.passada > M.passada) { s.passada = 0; sis.pisou(s); } if (s.bateu && andou < p * 0.45) return obstaculo(sis, s, s.bateu, dt, x, z); if (p > 0.001 && andou < p * 0.15) { s.presoHa += dt; return s.presoHa > 0.8 ? 'preso' : 'andou'; } s.presoHa = 0; return 'andou';
}
function tropecar(sis, s, dx, dz) { const B = sis.B; sis.derrubar(s, sis.sorteio.entre(...B.queda.chao_s), dx, dz); s.rola = 0.55; s.rx = dx * 2; s.rz = dz * 2; s.partes.tronco = Math.max(1, s.partes.tronco - 3); if (sis.sorteio.chance(0.12)) { const b = sis.sorteio.chance(0.5) ? 'braco_e' : 'braco_d'; if (s.partes[b] > 0 && !s.quebrado.includes(b)) { s.quebrado.push(b); s.partes[b] = Math.min(s.partes[b], 4); } } }
/** Algo barra a passagem naquele lado: bate, força, pula ou atravessa a janela. */
function obstaculo(sis, s, b, dt, x, z) {
  const m = sis.sim.mundo, cx = Math.floor(s.x), cz = Math.floor(s.z), lado = b.lado; const kn = m.passo(cx, cz, s.k, lado, 'serenado'), vao = m.vao; const tipo = m.parede(cx, cz, s.k, lado) || (kn !== NADA ? m.parede(cx + DX[lado], cz + DZ[lado], kn, OPOSTO[lado]) : 0);
  if (kn === NADA || kn === undefined) { if (s.nivel === 'completo' && s.estado === 'perseguindo' && porCimaDoMuro(sis, s, lado, pose)) return 'andou'; const d = Math.hypot(x - s.x, z - s.z); return d < 1 ? 'chegou' : 'preso'; }
  if (tipo === PAREDE.porta || tipo === PAREDE.portao || tipo === PAREDE.janela) {
    const o = m.abertura(cx, cz, s.k, lado); if (o && (tipo === PAREDE.janela ? !o.quebrada || o.tabuas : !o.quebrada && (!o.aberta || o.tabuas))) { s.portaBatida = o.id; bater(sis, s, o, dt); return 'batendo'; }
    if (tipo === PAREDE.janela) { if (!bracos(s)) { s.presoHa += dt; return s.presoHa > 1 ? 'preso' : 'andou'; } if (m.solido(cx + DX[lado], cz + DZ[lado], kn)) { if (vao && vao !== o) bater(sis, s, vao, dt); return 'batendo'; } if (temVez(sis, s, lado, kn, dt)) atravessar(sis, s, lado, kn, 'janela', o); return 'andou'; }
  }
  if (vao) { s.portaBatida = vao.id; bater(sis, s, vao, dt); return 'batendo'; } if (tipo && PAREDES[tipo].pula && !PAREDES[tipo].anda && !s.rasteja && bracos(s)) { /* um braço basta, só demora mais: exigir dois deixava o maneta preso para sempre num quintal murado */ if (temVez(sis, s, lado, kn, dt)) atravessar(sis, s, lado, kn, 'mureta', null); return 'andou'; } s.presoHa += dt; return s.presoHa > 1 ? 'preso' : 'andou';
}
/** Há lugar para cair do outro lado sem cair em cima de alguém? Tenta o meio da célula e um pouco para cada lado (fica em POUSO). Tudo tomado: espera a vez, mas só por um tempo, para a fila da mureta nunca parar de vez. */
const POUSO = { x: 0, z: 0 }, DESVIOS = [0, 0.21, -0.21];
function temVez(sis, s, lado, k, dt) {
  const X = Math.floor(s.x) + DX[lado] + 0.5, Z = Math.floor(s.z) + DZ[lado] + 0.5, y = sis.sim.mundo.alturaSuave(X, Z, k); for (const a of DESVIOS) { POUSO.x = X + (DX[lado] ? 0 : a); POUSO.z = Z + (DX[lado] ? a : 0); if (!tomado(sis, s, POUSO.x, POUSO.z, y)) { s.vez = 0; return true; } }
  s.vel = 0; if ((s.vez = (s.vez || 0) + dt) < sis.B.travessia.vez_s) return false; s.vez = 0; POUSO.x = X; POUSO.z = Z; return true;
}
function tomado(sis, s, x, z, y) { for (const o of sis.lista) { if (o === s || !o.vivo || o.sumir) continue; const v = o.travessia || o; if (Math.abs(v.x - x) < 0.42 && Math.abs(v.z - z) < 0.42 && Math.abs(v.y - y) < 1.2 && Math.hypot(v.x - x, v.z - z) < 0.42) return true; } return false; }
function atravessar(sis, s, lado, k, tipo, janela) { const m = sis.sim.mundo, { x, z } = POUSO; const dur = (tipo === 'janela' ? sis.B.travessia.janela_s : sis.B.travessia.mureta_s) * misturar(1.6, 0.85, s.atividade) * (s.rasteja ? 1.7 : 1) * (bracos(s) === 1 ? 1.8 : 1); s.travessia = { x0: s.x, z0: s.z, y0: s.y, x, z, k, y: m.alturaSuave(x, z, k), t: 0, dur, tipo, vidro: tipo === 'janela' && janela && sis.sim.dados.moveis[janela.tipo].material === 'vidro' }; s.vel = 0; s.ang = angDoLado(lado); pose(s, 'pular', dur); }
/** No meio da janela ou por cima do muro. Vidro corta e deixa sangue no caminho. */
export function travessia(sis, s, dt) {
  const v = s.travessia, B = sis.B.travessia; if (v.tipo === 'escalada') { const r = subir(sis, s, v, dt); if (r === 'caiu') { sis.derrubar(s, sis.sorteio.entre(1.4, 2.6), 0, 0); s.caindo = true; s.vy = 0; s.queda = 0; return; } if (!r) return; v.t = v.dur; } v.t += dt; const u = limitar(v.t / v.dur, 0, 1), w = u * u * (3 - 2 * u); s.x = v.x0 + (v.x - v.x0) * w; s.z = v.z0 + (v.z - v.z0) * w; s.y = v.y0 + (v.y - v.y0) * w + Math.sin(u * Math.PI) * (v.tipo === 'janela' ? 0.85 : 0.7);
  if (v.vidro && u > 0.4) { v.vidro = false; const p = sis.sorteio.um(['tronco', 'braco_e', 'braco_d', 'perna_e', 'perna_d']); if (s.partes[p] > 0) { s.partes[p] = Math.max(1, s.partes[p] - B.corte_dano); if (!s.aparencia.feridas.includes(p)) s.aparencia.feridas.push(p); } sangrar(sis, s, 0.55, 0, 0, s.y + 0.9, 'jorro'); sangrar(sis, s, 0.5, 0, 0, s.y, 'pingo'); }
  if (u < 1) return; s.k = v.k; s.y = v.y; s.travessia = null; s.tReta = 0; pose(s, s.rasteja ? 'rastejar' : 'parado'); if (!s.rasteja && sis.sorteio.chance(B.tomba * (v.tipo === 'janela' ? 1.3 : 1))) sis.derrubar(s, sis.sorteio.entre(0.7, 1.6), 0, 0);
}
/** Pancada em porta, janela, barricada ou móvel. Vários somam; quem empurra atrás também pesa. */
export function bater(sis, s, o, dt) {
  const { B, sim, sorteio: so } = sis, D = B.porta; s.vel = 0; s.bateuEm = sim.segundos; virar(s, anguloPara(sim.mundo.centro(o).x - s.x, sim.mundo.centro(o).z - s.z), 4 * dt); if ((s.tBate -= dt) > 0) return; s.tBate = D.a_cada_s * so.entre(0.75, 1.3) / misturar(0.6, 1.1, s.atividade); if (semBracos(s) && s.rasteja) return;
  pose(s, 'bater_porta', 0.65); const def = sim.dados.moveis[o.tipo]; const porta = def.marcas?.includes('porta'); let peso = 1; if (s.nivel === 'completo') peso += Math.min(D.peso_max, Math.max(0, sis.perto(s.x, s.z, 1.7, s.k).length - 1)) * D.peso_dos_outros;
  if (porta && !o.trancada && !o.tabuas && !o.quebrada && !sim.improviso?.segurando(o) && so.chance(D.encostada_cede + (bracos(s) ? B.crescente.esperto_trinco * sis.esperto : 0))) { sim.mundo.mudar(o, { aberta: true }); sis.som('porta', s); cedeu(sis, s); return; }
  sis.somDaPorta(s, o); const quebrou = sim.construcao.danificar(o, D.dano * misturar(0.35, 1.05, s.atividade) * B.tipos[s.tipo].forca * peso * (bracos(s) === 2 ? 1 : 0.6) * Math.max(1, dt / D.a_cada_s) * (porta ? sim.npcs.tarefa.segura(o) * (sim.improviso?.segura(o) ?? 1) : 1), s, 'batida'); if (quebrou) cedeu(sis, s);
}
/** A passagem abriu: quem empurrava atrás entra junto, sabendo o que procura. */
function cedeu(sis, s) {
  const agora = sis.sim.segundos; for (const v of sis.perto(s.x, s.z, 3.2)) { if (v.estado !== 'investigando' && v.estado !== 'perseguindo' && v.estado !== 'procurando') continue; v.portaBatida = null; v.porta = null; v.tPreso = v.presoHa = 0; v.tReta = 0; v.paciencia = sis.B.memoria.paciencia_s; if (v.mem.vale) v.mem.t = Math.max(v.mem.t, agora - 8); else if (s.mem.vale) lembrar(sis, v, s.mem.x, s.mem.z, s.mem.k, s.mem.certeza * 0.8, 'porta_cedeu'); if (v.estado === 'perseguindo') v.vendo = Math.max(v.vendo, agora - 4); }
}
/** Queda livre e chão. Altura que sumiu debaixo do pé (laje que caiu) também derruba. */
export function pousar(sis, s, dt, completo) {
  if (sis.sim.combate.voando(s)) return true; /* jogado por carro: sim/combate_voo.js manda no lugar dele */ const m = sis.sim.mundo; let chao = m.alturaSuave(s.x, s.z, s.k); if (Number.isNaN(chao)) { const k = m.camadaAbaixo(s.x, s.z, s.y + 0.3); if (k === NADA) return false; s.k = k; chao = m.alturaSuave(s.x, s.z, k); s.caindo = true; s.vy = 0; s.queda = 0; }
  if (s.caindo || s.y > chao + 1.1) { s.caindo = true; s.vy = (s.vy || 0) - 9.8 * dt; const dy = s.vy * dt; s.queda = (s.queda || 0) - dy; s.y += dy; if (s.y <= chao) { s.y = chao; s.caindo = false; s.vy = 0; sis.despencou(s, s.queda); s.queda = 0; } } else s.y = completo ? seguir(s.y, chao, 14, dt) : chao; return true;
}

const ESTADOS = { dormente, despertando, vagando, investigando, perseguindo, atacando, procurando, caido };
/** Um passo na vida de um serenado. completo: perto do jogador; senão, a cada 0,5 a 1 s. */
export function viver(sis, s, dt, completo) {
  const { sim, B } = sis; s.t += dt; s.pose.t += dt; if (s.pose.dur && s.pose.t >= s.pose.dur) { const era = s.pose.acao; pose(s, s.estado === 'dormente' ? POSE[s.postura] || 'deitado' : s.rasteja ? 'rastejar' : s.agarra ? 'agarrar' : era === 'levantar' || s.estado !== 'caido' ? 'parado' : 'caido'); }
  if ((s.desdeAr += dt) >= s.cadaAr) { const min = Math.min(60, s.desdeAr / sim.tempo.segundosPorMinuto); respirar(sis, s, min); evoluir(sis, s, min, s.arLocal < 0.35 && !sim.mundo.coberto(s.x, s.z, s.k) ? 1 : 0); s.desdeAr = 0; s.cadaAr = (s.estado === 'dormente' ? 1.6 : 1) * sis.sorteio.entre(0.85, 1.15); }
  if (s.agito > 0) { s.agito *= Math.exp((-LN2 * dt) / B.atividade.agito_meia_s); if (s.agito < 0.02) s.agito = 0; } somarAgito(sis, s); if (s.tonto > 0) s.tonto -= dt; if (s.zonzo > 0) s.zonzo -= dt; if (s.fraco > 0) s.fraco -= dt; if (s.manca > 0) s.manca -= dt; if (s.recuo > 0) s.recuo -= dt; if (s.tBote > 0) s.tBote -= dt; if (s.cacou > 0 && s.estado !== 'perseguindo' && s.estado !== 'atacando') s.cacou = Math.max(0, s.cacou - dt * B.respiro.refaz); if (s.fogo > 0 && sis.arder(s, dt)) return;
  if (s.travessia) { travessia(sis, s, dt); return; } if (s.caindo) { pousar(sis, s, dt, true); return; }
  if (s.costume && sim.improviso?.costume(sis, s, dt, completo)) { if (s.vivo && !s.travessia && s.estado !== 'dormente' && !pousar(sis, s, dt, completo)) s.sumir = true; return; } // na fila, no ponto de ônibus, atrás do carro de som: não procura ninguém
  if (s.estado !== 'dormente' && s.estado !== 'despertando' && s.estado !== 'caido') { s.vendo ??= -99; if ((s.tOlha -= dt) <= 0) { const d = B.visao.a_cada_s - s.tOlha; s.tOlha = B.visao.a_cada_s; if (completo || sis.genteLonge) perceber(sis, s, d); } if ((s.tFaro -= dt) <= 0) { s.tFaro = B.olfato.a_cada_s * sis.sorteio.entre(0.8, 1.3); if (!s.mem.vale && s.estado !== 'atacando' && !s.comendo) farejar(sis, s); } }
  if (!(s.chefe && sim.chefes?.pensar(sis, s, dt, completo))) ESTADOS[s.estado]?.(sis, s, dt, completo); if (s.vivo && !s.travessia && s.estado !== 'dormente') if (!pousar(sis, s, dt, completo)) s.sumir = true;
}
function perceber(sis, s, dt) {
  const { B, sim } = sis; const t = olhar(sis, s, dt); if (t) { if (s.estado === 'perseguindo' || s.estado === 'atacando') return; s.comendo = null; s.cansado = false; s.paciencia = B.memoria.paciencia_s; mudar(sis, s, 'perseguindo', 'viu'); sis.avistou(s, t); return; }
  if (s.estado === 'atacando' && !s.comendo) return; for (let i = 0; i < sis.nAlvos; i++) { const a = sis.alvos[i].ser; const d = Math.hypot(a.x - s.x, a.z - s.z); if (d < B.toque.raio + 0.12 && a.k === s.k && !(sis.disfarcado() && a === sim.jogador && d > 0.5)) { lembrar(sis, s, a.x, a.z, a.k, 1, 'toque'); s.alvo = a; s.vendo = sim.segundos; s.nota = 1; if (s.estado !== 'perseguindo') { mudar(sis, s, 'perseguindo', 'toque'); sis.avistou(s, a); } return; } }
  if (s.desconfia > 0 && s.estado === 'vagando') { lembrar(sis, s, s.x + Math.sin(s.olhaPara) * 5, s.z + Math.cos(s.olhaPara) * 5, s.k, 0.35, 'vulto'); }
}
