// A cabeça dos bichos de criação e o despacho para as outras. Cada função olha o corpo e o perigo e escolhe um ato.
import { anguloPara } from '../core/contas.js';
import { PISO } from '../world/tabelas.js';
import { fazer, largar, agir, amedrontar, fugir, passear, parar, atacar, bater, acharComida, irComer, cuidarDeSi, acompanhar, dormir, ativo, hora, livre, abrigar } from './animais_atos.js';
import { SILVESTRES } from './animais_silvestres.js';
import { COMPANHEIROS, matilha } from './animais_companheiro.js';
import { enxerga } from './animais_sentidos.js';
export { agir, largar, amedrontar };

export function pensarComo(sis, a) {
  if (a.contagia && sis.sim.segundos >= a.contagia.em) { const c = a.contagia; a.contagia = null; if (c.ser.vivo && Math.hypot(c.ser.x - a.x, c.ser.z - a.z) < 2) sis.sim.infeccao.expor(c.ser, 'mordida', sis.B.infectado.dose); } if ((a.tVoz -= 1) <= 0) falar(sis, a);
  if (a.infectado) return infectado(sis, a); if (a.matilha) return matilha(sis, a); const f = SILVESTRES[a.ficha.cerebro] || COMPANHEIROS[a.ficha.cerebro] || CRIACAO[a.ficha.cerebro]; if (f) f(sis, a);
}
/** De vez em quando o bicho fala sozinho. Com serenado perto, todos se calam: o silêncio também avisa. */
function falar(sis, a) { a.tVoz = sis.r.entre(40, 160) / (0.6 + a.perso.latidor); const c = a.ficha.cerebro; if (a.estado === 'dormindo' || a.medo > 0.3 || a.voando || CALADO.has(c) || !ativo(sis, a)) return; if (sis.sim.serenados.lista.some((s) => s.vivo && s.estado !== 'dormente' && Math.hypot(s.x - a.x, s.z - a.z) < 30)) return; if (a.fome > 0.7 && a.ficha.grupo === 'criacao') a.tVoz *= 0.35; sis.som(a, c === 'cachorro' || c === 'gato' ? 'baixo' : 'voz', a.fome > 0.7 ? undefined : (a.ficha.sons?.voz?.alcance || 8) * 0.5); }
const CALADO = new Set(['jararaca', 'miudo', 'caranguejo', 'rato', 'urubu', 'capivara', 'lobo_guara', 'sapo', 'tatu', 'garca', 'seriema', 'cachorro']);
const lider = (sis, a, raio = 26) => { let m = null; for (const b of sis.lista) if (b.vivo && b.especie === a.especie && b.porte >= 1 && Math.hypot(b.x - a.x, b.z - a.z) < raio && (!m || Number(b.id.slice(1)) < Number(m.id.slice(1)))) m = b; return m; };
const maeDe = (sis, a) => (a.mae && a.porte < 0.8 ? sis.lista.find((b) => b.id === a.mae && b.vivo) : null);
/** Filhote ameaçado: a mãe vai para cima antes de fugir. */
function defenderCria(sis, a) { const p = a.perigo; if (!p?.ser || a.sexo !== 'f' || a.porte < 1 || p.d > 6) return false; const c = sis.lista.find((b) => b.vivo && b.mae === a.id && b.porte < 0.7 && Math.hypot(b.x - p.x, b.z - p.z) < 5); if (!c) return false; if (p.ser === sis.sim.jogador && a.confianca > 0.55) return false; return atacar(sis, a, p.ser, 5); }
const mandado = (sis, a) => {
  if (a.conduz) { const j = sis.sim.jogador; if (!j.vivo || sis.distancia(a) > 14 || (a.medo > 0.75 && sis.r.chance(0.4))) { sis.soltarCorda?.(a); a.conduz = false; return false; } const d = sis.distancia(a); if (d < 2.2) { if (a.estado !== 'conduzido' || a.faz?.la === false) fazer(sis, a, 'conduzido', { dura: 4, ate: 8 }); return true; } if (a.estado === 'conduzido' && a.faz && !a.faz.la) return true; return fazer(sis, a, 'conduzido', { segue: j, perto: 1.7 + a.r, ritmo: d > 4 ? 'trotar' : 'andar', ate: 20, dura: 3 }); }
  if (a.chamado) { const c = a.chamado; if (sis.sim.segundos > c.ate || sis.distancia(a) < 1.9) { a.chamado = null; a.esperaAte = sis.sim.segundos + 14; return parar(sis, a, 6, 'esperando'); } if (a.estado === 'atendendo' && a.faz) return true; return fazer(sis, a, 'atendendo', { segue: sis.sim.jogador, perto: 1.5, ritmo: 'trotar', ate: 16, dura: 1 }); }
  if (a.esperaAte > sis.sim.segundos) { if (a.estado !== 'esperando' || !a.faz) parar(sis, a, 5, 'esperando'); return true; } return false;
};
export const obedece = mandado;

const CRIACAO = {
  // galinha e galo: ciscam de dia, dormem no galinheiro, botam cedo, gritam quando veem bicho
  galinha(sis, a) {
    const p = a.perigo, h = hora(sis), s = sis.r; if (p && p.nota > 0.22 && (p.d < 3 + a.medo * 5 || p.nota > 0.6)) { if (a.especie === 'galo' && p.ser?.animal && p.ser.ficha.massa_kg < 6 && a.perso.coragem > 0.45) return void atacar(sis, a, p.ser, 4); if (a.estado !== 'fugindo') sis.som(a, 'dor'); return void fugir(sis, a); }
    if (mandado(sis, a)) return; const g = casaDas(sis, a); if (a.especie === 'galo') cantoDoGalo(sis, a, h);
    if (a.chocando) return void chocar(sis, a, g); if (h >= 17.8 || h < (a.especie === 'galo' ? sis.B.galo.de - 0.15 : 5.2)) { if (a.estado === 'dormindo' && a.faz) return; if (g) { const c = sis.sim.mundo.centro(g); const entra = () => sis.esconder(a, proxima(sis, (a.especie === 'galo' ? sis.B.galo.de - 0.1 : 5.4) + s.n() * 0.5), { obj: g.id }), longe = () => Math.hypot(c.x - a.x, c.z - a.z); if (longe() < 2.6) return void entra(); if (a.estado === 'recolhendo' && a.faz) return; return void fazer(sis, a, 'recolhendo', { x: c.x, z: c.z + 1.5, k: g.k, perto: 0.6, ritmo: h > 18.6 ? 'trotar' : 'andar', ate: 60, chega: () => { if (a.vivo && !a.fora) entra(); }, fim: (r) => { if (r === 'preso' && a.vivo && !a.fora && longe() < 4) entra(); } }); } return void dormir(sis, a); }
    if (a.ovo > 0 && h > 6 && h < 13) return void botar(sis, a, g); if (cuidarDeSi(sis, a, { raio: 10, chuva: 0.3, fome: 0.3, dorme: false })) return; if (a.faz) return; const m = lider(sis, a, 14); if (m && acompanhar(sis, a, m, 6)) return; if (s.chance(0.55)) return void ciscar(sis, a); passear(sis, a, 6);
  },
  // cabra, vaca e cavalo: pasto, bando, casco
  pasto(sis, a) {
    const p = a.perigo; if (defenderCria(sis, a)) return; if (p && p.nota > 0.3 + a.confianca * 0.2) { if (p.ser && p.d < 1.7 && a.medo > 0.35 && a.porte >= 0.8 && a.especie !== 'cabra' && a.ficha.ataque && sis.r.chance(0.5)) { a.ang = anguloPara(a.x - p.x, a.z - p.z); return void bater(sis, a, p.ser); } if (p.d < a.ficha.fuga_m * (1 + a.medo * 2.5)) { if (a.estado !== 'fugindo' && sis.r.chance(0.4)) sis.som(a, 'dor'); return void fugir(sis, a); } return void vigiar(sis, a, p); }
    if (mandado(sis, a)) return; const mae = maeDe(sis, a); if (mae && acompanhar(sis, a, mae, 3)) return; if (cuidarDeSi(sis, a, { raio: 14, chuva: 0.45, fome: 0.25 })) return; if (a.faz) return; const m = lider(sis, a); if (m && acompanhar(sis, a, m, a.especie === 'cabra' ? 7 : 9)) return; if (a.fome > 0.12 && sis.r.chance(0.6)) { const c = acharComida(sis, a, 10); if (c?.tipo === 'capim' && irComer(sis, a, c)) return; } if (sis.r.chance(0.4)) return void parar(sis, a, 7, 'ruminando', sis.r.chance(0.4) ? 'deitado' : undefined); passear(sis, a, 9);
  },
  // porco: come de tudo, fuça a terra, grita alto
  porco(sis, a) { const p = a.perigo; if (defenderCria(sis, a)) return; if (p && p.nota > 0.32 + a.confianca * 0.2) { if (p.ser && p.d < 1.4 && a.fome > 0.85 && a.ficha.ataque) return void atacar(sis, a, p.ser, 3); if (p.d < a.ficha.fuga_m * (1 + a.medo * 2)) { if (a.estado !== 'fugindo') sis.som(a, 'dor'); return void fugir(sis, a); } } if (mandado(sis, a)) return; const mae = maeDe(sis, a); if (mae && acompanhar(sis, a, mae, 2.5)) return; if (cuidarDeSi(sis, a, { raio: 14, chuva: null, fome: 0.2 })) return; if (a.faz) return; const piso = sis.sim.mundo.piso(a.x, a.z, a.k); const quente = sis.sim.clima.agora(a.x, a.z).temp > 27; if (quente && (piso === PISO.lama || piso === PISO.agua_rasa)) return void parar(sis, a, 14, 'na_lama', 'deitado'); if (sis.r.chance(0.5)) return void fazer(sis, a, 'fucando', { dura: 6, pose: 'cavar' }); passear(sis, a, 7); },
};
export function proxima(sis, h) { const m = sis.sim.tempo.minutos, d = Math.floor(m / 1440) * 1440; let v = d + h * 60; if (v <= m + 5) v += 1440; return v; }
/** Bicho parado, cabeça erguida, medindo quem chega. */
export function vigiar(sis, a, p, seg = 2.2) { if (a.estado === 'alerta' && a.faz) { a.faz.olha = p; return true; } return fazer(sis, a, 'alerta', { dura: seg, pose: 'alerta', olha: p }); }
export function casaDas(sis, a) { if (a.casa && sis.sim.mundo.objetos.has(a.casa.id)) return Math.hypot(a.casa.x - a.x, a.casa.z - a.z) < 30 ? a.casa : null; if (a.tCasa > sis.sim.segundos) return null; a.tCasa = sis.sim.segundos + 20; const m = sis.sim.mundo; for (const o of m.objetosPerto(a.x, a.z, 16, a.k)) if (o.tipo === 'galinheiro') { a.casa = o; const c = m.centro(o); a.lar = { x: c.x, z: c.z + 1.6, k: o.k }; return o; } return null; }
function ciscar(sis, a) { return fazer(sis, a, 'ciscando', { dura: sis.r.entre(3, 8), pose: 'bicar', em: (dt) => { a.fome = Math.max(0, a.fome - dt / sis.sim.tempo.segundosPorMinuto * sis.B.vida.cisca_h / 60); } }); }
/** Bota no ninho; sem galinheiro, no mato, e quem procurar acha. */
function botar(sis, a, g) { if (a.estado === 'botando' && a.faz) return; const c = g ? sis.sim.mundo.centro(g) : null; fazer(sis, a, 'botando', { ...(c ? { x: c.x, z: c.z + 1.4, k: g.k, perto: 0.8 } : {}), ate: 60, dura: 9, pose: 'sentado', fim: (r) => { if (r !== 'fim' || !a.vivo) return; sis.fauna.porOvo(a, g); sis.som(a, 'voz'); } }); }
function chocar(sis, a, g) { const c = a.chocando, m = sis.sim.tempo.minutos; if (m >= c.nasce) { a.chocando = null; let n = 0; for (let i = 0; i < c.ovos; i++) if (sis.r.chance(0.72)) { n++; const b = sis.criar(sis.r.chance(0.5) ? 'galinha' : 'galo', { x: a.x + sis.r.entre(-0.4, 0.4), z: a.z + sis.r.entre(-0.4, 0.4), k: a.k, porte: 0.2, mae: a.id, dono: a.dono, manso: true, fome: 0.3, sede: 0.2, corpo: 0.7, lar: { ...a.lar }, confianca: 0.35 }); if (b) sis.sim.eventos.emitir('animal:nasceu', { ser: b, mae: a }); } if (n && a.dono === 'jogador') sis.dizer('pintinhos', { n }, 'bom', 0); return; } if (a.fome > 0.8 || a.sede > 0.8) { if (cuidarDeSi(sis, a, { dorme: false, chuva: null })) return; } if (a.estado === 'chocando' && a.faz) return; const q = g ? sis.sim.mundo.centro(g) : null; fazer(sis, a, 'chocando', { ...(q ? { x: q.x, z: q.z + 1.4, perto: 0.8 } : {}), dura: 60, pose: 'sentado' }); }
/** Canta antes do sol e entrega a casa: o canto anda longe. */
export function cantoDoGalo(sis, a, h) { const b = sis.B.galo, agora = sis.sim.tempo.minutos; const cedo = h >= b.de && h < b.ate; if (!cedo && !(h > 6 && h < 17 && sis.r.chance(b.de_dia))) return; if (a.fome > 0.95 || agora - (a.cantou ?? -1e9) < (cedo ? b.cada_min : 90)) return; a.cantou = agora; sis.pose(a, 'cantar', 1.8); sis.som(a, 'longe'); if (cedo && sis.distancia(a) < 45) sis.dizer('galo', null, 'mundo', 1000); }

/** Bicho com a febre: não come, não foge, segue o cheiro de gente e para quando o ar seca. Só existe com a opção ligada. */
function infectado(sis, a) {
  const { sim } = sis, I = sis.B.infectado; const ativ = sim.clima.atividadeEm(a.x, a.z, a.k); a.fome = 0.5; a.sede = 0.5; a.medo = 0; a.perigo = null; if (ativ < I.dorme_abaixo) { if (a.estado !== 'dormindo') fazer(sis, a, 'dormindo', { ate: 600, dura: 500, pose: 'encolhido' }); return; } if (a.estado === 'dormindo') largar(sis, a); if (a.estado === 'atacando' && a.faz) return; let alvo = null, d0 = I.sente_m * (0.5 + ativ); const j = sim.jogador; const ve = (s) => { if (!s.vivo || s.veiculo) return; const d = Math.hypot(s.x - a.x, s.z - a.z); if (d < d0 && (d < 5 || enxerga(sis, a, s))) { d0 = d; alvo = s; } }; ve(j); for (const n of sim.npcs.lista) ve(n); for (const b of sis.lista) if (!b.infectado && b.ficha.massa_kg > 1) ve(b); if (alvo) return void atacar(sis, a, alvo, 14); if (a.faz) return; if (a.escutou && sim.segundos - a.escutou.quando < 8) return void fazer(sis, a, 'procurando', { x: a.escutou.x, z: a.escutou.z, perto: 1.5, ate: 25 }); if (sis.r.chance(0.12)) sis.som(a, 'dor'); if (sis.r.chance(0.5)) return void parar(sis, a, 5, 'tremendo', 'encolhido'); passear(sis, a, 10);
}
export { lider, livre, abrigar };
