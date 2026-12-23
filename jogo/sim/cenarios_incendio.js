// A casa que está pegando fogo agora: fumaça e clarão que se veem de longe, alguém lá dentro, e um telhado com hora para cair.
// O fogo de verdade é o do sistema de fogo (queima móvel, parede e gente); aqui se decide por onde ele anda, quem está preso e o que sobra. Depois a casa é ruína para sempre.
// Comando: TirarDaCasaEmFogo { ser }.
import { t, frases } from '../core/texto.js';
import { limitar } from '../core/contas.js';
import { DX, DZ } from '../world/tabelas.js';
import { MORADIA } from './cenarios_lugar.js';

const VAZIO = [], vistas = new WeakMap(), PORTA = 'porta', JANELA = 'janela';
const cadaMin = (a, nome, m, n) => { if (m < (a[nome] ?? 0)) return false; a[nome] = m + n; return true; };

function acharPredio(sim, a) { const s = sim.mundo.setor(Math.floor(a.x), Math.floor(a.z)); if (a._pr?.id === a.pr && s?.predios.includes(a._pr)) return a._pr; const p = s?.predios.find((q) => q.id === a.pr) || null; Object.defineProperty(a, '_pr', { value: p, enumerable: false, configurable: true, writable: true }); return p; }
/** Janelas e portas de um prédio que dão para a rua ou o quintal: meio do vão, para onde olha, cômodo de dentro, tipo do móvel e largura em metros. Serve também para a ruína (predio.estado === 'queimada'), que queimou por inteiro. */
export function vaosDeFora(sim, p) {
  const m = sim.mundo, D = sim.dados.moveis, bocas = []; for (const o of m.objetosPerto((p.x0 + p.x1) / 2, (p.z0 + p.z1) / 2, Math.hypot(p.x1 - p.x0, p.z1 - p.z0) / 2 + 2)) {
    if (o.lado === undefined || o.k < 0) continue; const mc = D[o.tipo].marcas || []; if (!mc.includes(JANELA) && !(mc.includes(PORTA) && !mc.includes('portao'))) continue; const bx = o.x + DX[o.lado], bz = o.z + DZ[o.lado], A = m.comodo(o.x, o.z, o.k), B = m.comodo(bx, bz, o.k), da = A && m.predio(o.x, o.z, o.k)?.id === p.id && A.tipo !== 'quintal', db = B && m.predio(bx, bz, o.k)?.id === p.id && B.tipo !== 'quintal'; if (!!da === !!db) continue; const s = da ? 1 : -1, y = m.altura(da ? o.x : bx, da ? o.z : bz, o.k) || p.base;
    bocas.push({ x: o.x + 0.5 + DX[o.lado] * 0.5, z: o.z + 0.5 + DZ[o.lado] * 0.5, y: y + (mc.includes(JANELA) ? 1 : 0.15), dx: DX[o.lado] * s, dz: DZ[o.lado] * s, sala: (da ? A : B).id, tipo: o.tipo, larg: D[o.tipo].tam[0], f: 0, min: 0, teto: false });
  }
  return bocas;
}
/** Os vãos e os pontos do telhado: por onde a chama aparece. */
function montarVista(sim, a, p) {
  const bocas = vaosDeFora(sim, p), topo = p.base + (p.pisos || 1) * 2.8, w = p.x1 - p.x0, d = p.z1 - p.z0, tetos = []; for (const id of Object.keys(a.salas)) { const c = a.salas[id]; for (let z = c.z0 + 0.8; z < c.z1; z += 2.3) for (let x = c.x0 + 0.8; x < c.x1; x += 2.3) tetos.push({ x: x + 0.2, z: z + 0.2, y: p.base + 0.2, dx: 0, dz: 0, sala: id, f: 0, min: 0, teto: true, n: tetos.length }); }
  return { x: (p.x0 + p.x1) / 2, z: (p.z0 + p.z1) / 2, y: p.base, w, d, topo, bocas: [...bocas.slice(0, 26), ...tetos.slice(0, 26)], luzes: [], g: 0 };
}
/** Tudo que está em chamas agora, para render/cenarios.js e para a luz do mundo. */
export function incendios(sim) {
  const l = sim.acontecimentos?.ativos; if (!l?.length) return VAZIO; let r = VAZIO; for (const a of l) {
    if (a.tipo !== 'casa_fogo' || !(a.g > 0.02)) continue; const p = acharPredio(sim, a); if (!p) continue; let v = vistas.get(a); if (!v) vistas.set(a, (v = montarVista(sim, a, p))); v.g = a.g; if (v.em !== sim.tempo.minutos) {
      v.em = sim.tempo.minutos; const tm = v.em - a.ini, caiu = a.caiu !== undefined, laje = a.cob === 'laje'; v.luzes.length = 0; for (const b of v.bocas) { const q = tm - (a.salas[b.sala]?.em ?? 0); b.min = Math.max(0, q); if (b.teto) { b.f = caiu ? 0.95 : laje ? 0 : limitar((tm / a.cai - 0.62) * 2.4, 0, 1) * (b.n % 3 ? 0 : 0.7); b.y = p.base + (caiu ? 0.25 : (p.pisos || 1) * 2.8 + 0.35); } else { b.f = limitar(q / 5, 0, 1) * (caiu ? 0.7 : 1); if (b.f > 0.3 && v.luzes.length < 3) v.luzes.push({ id: `inc_${a.id}_${v.luzes.length}`, x: b.x + b.dx * 1.1, y: b.y + 0.7, z: b.z + b.dz * 1.1 }); } } if (caiu) for (const [n, u, w] of [['c', -0.22, -0.22], ['d', 0.26, 0.26]]) v.luzes.push({ id: `inc_${a.id}_${n}`, x: v.x + v.w * u, y: v.y + 3.6, z: v.z + v.d * w }); /* sem telhado, clareia por cima do muro */
    } if (r === VAZIO) r = []; r.push(v);
  } return r;
}

const gente = (h, a) => (a.ser ? h.sim.npcs.porId(a.ser) : null), bicho = (h, a) => (a.bicho ? h.sim.animais.lista.find((q) => q.id === a.bicho && q.vivo) : null);
function grita(h, a, m) {
  const p = h.palco, j = h.sim.jogador; if (a.salvo || a.puxou || a.caiu !== undefined) return; const s = gente(h, a), b = bicho(h, a), sr = a.quem === 'serenado'; if (!s?.vivo && !b && !sr) return; if (!cadaMin(a, 'gr', m, p.s.inteiro(3, 6))) return; const o = s || b || a; p.som(b ? 'latido' : 'grito', o.x, o.z, 0, b ? 60 : 75);
  if (sr) { if (!a.ouvi && p.ouve(a.x, a.z, 70)) { a.ouvi = true; p.frase('cenarios.ev.casa_fogo.voz', 'medo'); } return; } if (s && p.dist(s.x, s.z) < 34 && h.sim.mundo.comodo(s.x, s.z, 0)) p.fala(s, frases('cenarios.ev.casa_fogo.grita')[p.s.inteiro(0, frases('cenarios.ev.casa_fogo.grita').length - 1)]); else if (!a.ouvi && p.ouve(o.x, o.z, 75)) { a.ouvi = true; p.frase(b ? 'cenarios.ev.casa_fogo.late' : 'cenarios.ev.casa_fogo.ouve', 'medo', { rumo: p.direcao(o.x, o.z) }); } void j;
}
/** O telhado desce inteiro. Quem estiver embaixo, está embaixo. */
function cair(h, a, pr) {
  const { sim } = h, p = h.palco, m = sim.mundo, s = p.s, j = sim.jogador; a.caiu = Math.floor(sim.tempo.minutos); const x = (pr.x0 + pr.x1) / 2, z = (pr.z0 + pr.z1) / 2; const debaixo = (q) => q.vivo && (q.k ?? 0) === 0 && m.predio(q.x, q.z, 0)?.id === pr.id && a.salas[m.comodo(q.x, q.z, 0)?.id];
  p.som('desabamento', x, z, 0, 130); p.som('quebra_madeira', x, z, 0, 80); if (a.cob !== 'laje') for (let i = 0; i < 3; i++) sim.eventos.emitir('desabou', { x: Math.floor(pr.x0 + (pr.x1 - pr.x0) * (0.25 + i * 0.25)), z: Math.floor(z), k: 0, y: pr.base + 2.6, tipo: 'telhado' });
  if (debaixo(j) && a.cob !== 'laje') { sim.saude.ferir(j, { parte: s.um(['cabeca', 'ombro', 'costas', 'braco_d']), tipo: 'contusao', gravidade: 0.75, origem: 'queda' }); sim.saude.ferir(j, { parte: s.um(['braco_e', 'costas', 'perna_d']), tipo: 'queimadura', gravidade: 0.55, origem: 'fogo' }); sim.mente.abalar({ panico: 0.6, motivo: t('cenarios.ev.casa_fogo.nome') }); p.frase('cenarios.ev.casa_fogo.caiu_em_mim', 'dor', null, { sempre: true }); }
  const g = gente(h, a); if (g?.vivo && debaixo(g)) { a.morreu = true; const nome = g.nome; sim.npcs.morrer?.(g, 'fogo'); if (g.vivo) sim.saude.matar(g, t('cenarios.ev.casa_fogo.causa')); if (a.ouvi || p.dist(x, z) < 60) { sim.mente.abalar({ culpa: 0.16, tristeza: 0.12, motivo: nome }); p.frase(a.cob === 'laje' ? 'cenarios.ev.casa_fogo.calou_laje' : 'cenarios.ev.casa_fogo.calou', 'medo', null, { sempre: true }); p.cronica(a.cob === 'laje' ? 'cenarios.ev.casa_fogo.cronica_morreu_laje' : 'cenarios.ev.casa_fogo.cronica_morreu', 0.45, { nome }); } }
  const b = bicho(h, a); if (b && debaixo(b)) sim.animais.matar(b, 'fogo'); if (a.cob !== 'laje') for (const id of Object.keys(a.salas)) { const c = a.salas[id]; for (let zz = c.z0; zz < c.z1; zz++) for (let xx = c.x0; xx < c.x1; xx++) if (m.comodo(xx, zz, 0)?.id === id && s.chance(0.2) && !(Math.floor(j.x) === xx && Math.floor(j.z) === zz)) p.por(s.chance(0.35) ? 'entulho' : 'cinzas', xx, zz, 0, s.inteiro(0, 3)); }
  sim.cenarios.virarRuina(pr, a.cob !== 'laje'); if (p.dist(x, z) < 90 && !debaixo(j)) p.frase(a.cob === 'laje' ? 'cenarios.ev.casa_fogo.caiu_laje' : 'cenarios.ev.casa_fogo.caiu', 'mundo');
}

export const CASA_FOGO = {
  comeca(h, a, e) {
    const { sim } = h, p = h.palco, s = p.s, m = sim.mundo, L = sim.cenarios.lugares; if (sim.fogo.focos.length > 90) return false; const casa = h.casaId();
    const l = p.predios(e.dist[0], e.dist[1], (q) => MORADIA.has(q.tipo) && (q.pisos || 1) <= 2 && !(q.subsolos > 0) && q.cobertura !== 'nenhuma' && q.estado !== 'queimada' && q.id !== casa && !h.usado(q.id) && L.dentroDoMapa(q.x0, q.z0) && (q.x1 - q.x0) * (q.z1 - q.z0) >= 24 && (q.x1 - q.x0) * (q.z1 - q.z0) <= 190); if (!l.length) return false;
    const rumo = sim.cenarios.rumo, j = sim.jogador, nota = (q) => { if (rumo === null) return s.n(); const g = Math.atan2((q.x0 + q.x1) / 2 - j.x, (q.z0 + q.z1) / 2 - j.z) - rumo; return Math.abs(Math.atan2(Math.sin(g), Math.cos(g))) + s.n() * 0.7 + (q.cobertura === 'laje' ? 0.6 : 0); }; l.sort((q, w) => nota(q) - nota(w));
    for (const pr of l.slice(0, 6)) {
      const cs = p.comodos(pr, (c) => c.k === 0 && c.tipo !== 'quintal' && c.tipo !== 'laje'), ent = p.entradas(pr).filter((q) => q.fora.k === 0); if (cs.length < 2 || !ent.length) continue; const [en] = ent, dist = (c) => Math.hypot((c.x0 + c.x1) / 2 - en.dentro.x, (c.z0 + c.z1) / 2 - en.dentro.z); const longe = [...cs].sort((q, w) => dist(w) - dist(q)), quarto = longe.find((c) => c.tipo === 'quarto' && p.noComodo(c)) || longe.find((c) => p.noComodo(c)); if (!quarto) continue;
      const origem = cs.find((c) => c.tipo === 'cozinha' && c !== quarto) || longe.find((c) => c !== quarto && c.tipo !== 'corredor') || cs.find((c) => c !== quarto); const cai = s.inteiro(56, 80), ord = cs.filter((c) => c !== quarto).sort((q, w) => Math.hypot(q.x0 - origem.x0, q.z0 - origem.z0) - Math.hypot(w.x0 - origem.x0, w.z0 - origem.z0)); a.salas = {}; ord.forEach((c, i) => { a.salas[c.id] = { x0: c.x0, z0: c.z0, x1: c.x1, z1: c.z1, em: Math.round((i / Math.max(1, ord.length)) * cai * 0.62) }; }); a.salas[quarto.id] = { x0: quarto.x0, z0: quarto.z0, x1: quarto.x1, z1: quarto.z1, em: Math.round(cai * 0.7) };
      Object.assign(a, { pr: pr.id, x: (pr.x0 + pr.x1) / 2, z: (pr.z0 + pr.z1) / 2, k: 0, g: 0.05, cai, cob: pr.cobertura, fora: { x: en.fora.x + 0.5 + Math.sign(en.fora.x - en.dentro.x) * 9, z: en.fora.z + 0.5 + Math.sign(en.fora.z - en.dentro.z) * 9 }, fim: a.ini + cai + 85 }); h.usar(pr.id);
      const q = p.noComodo(quarto), quem = s.porPeso({ pessoa: 5, cachorro: 2.4, ninguem: 1.6, serenado: 1.8 }); a.quem = quem; if (quem === 'pessoa' && q) { const g = p.gente({ x: q.x + 0.5, z: q.z + 0.5, k: 0, min: 10, ...p.alguem(), evento: 'fogo', ferido: s.chance(0.5) ? 0.25 : undefined, espera: 400 }); if (g) { a.ser = g.id; a.nome = g.nome; } else a.quem = 'ninguem'; } else if (quem === 'cachorro' && q) { const b = p.bicho('cachorro_caramelo', q.x + 0.5, q.z + 0.5, {}); if (b) { a.bicho = b.id; b.preso = true; } else a.quem = 'ninguem'; } else if (quem === 'serenado' && q) p.trazer(q.x + 0.5, q.z + 0.5, 0, { raio: 170, estado: 'dormente' });
      if (q) for (const [tipo, n] of s.embaralhar([['kit_primeiros', 1], ['mochila', 1], ['caixa_ferramentas', 1], ['radio_pilha', 1], ['sardinha_lata', 2], ['foto_familia', 1]]).slice(0, 3)) for (let i = 0; i < n; i++) p.item(tipo, q.x + s.inteiro(-1, 1), q.z + s.inteiro(-1, 1), 0); // o que ainda dá para tirar de lá
      for (let i = 0; i < 3; i++) { const g = s.n() * 6.283, d = s.entre(16, 30); p.trazer(a.x + Math.sin(g) * d, a.z + Math.cos(g) * d, 0, { raio: 150, estado: 'vagando' }); } return true; // quem dorme perto acorda com o clarão
    } return false;
  },
  passo(h, a, dt) {
    const { sim } = h, p = h.palco; if ((a.tq = (a.tq || 0) - dt) > 0) return; a.tq = 0.4; const g = gente(h, a); if (!a.viu && p.dist(a.x, a.z) < 30) { a.viu = true; p.frase(a.cob === 'laje' ? 'cenarios.ev.casa_fogo.ve_laje' : 'cenarios.ev.casa_fogo.ve', 'medo'); } const b = bicho(h, a); if (b && !a.salvo && p.dist(b.x, b.z) < 2.6 && sim.jogador.k === 0) { a.salvo = true; b.preso = false; b.confianca = Math.max(b.confianca || 0, 0.62); b.salvo = true; p.frase('cenarios.ev.casa_fogo.cachorro', 'mundo', null, { sempre: true }); h.fato('salvou_do_fogo'); sim.mente.aliviar({ tristeza: 0.12, solidao: 0.12 }); p.cronica('cenarios.ev.casa_fogo.cronica_cachorro', 0.4); }
    if (a.puxou && !a.salvo && g?.vivo && !sim.mundo.comodo(g.x, g.z, 0)) { a.salvo = true; sim.npcs.lembrar(g, 'salvou'); h.ajudou(g.nome, 'fogo'); p.fala(g, frases('cenarios.ev.casa_fogo.obrigado')[p.s.inteiro(0, frases('cenarios.ev.casa_fogo.obrigado').length - 1)]); p.cronica('cenarios.ev.casa_fogo.cronica_salvou', 0.55, { nome: g.nome }); sim.mente.aliviar({ tristeza: 0.12, culpa: 0.2, solidao: 0.1 }); p.item(p.s.um(['kit_primeiros', 'isqueiro', 'faca_cozinha', 'dinheiro']), g.x, g.z, 0) || p.item('isqueiro', g.x, g.z, 0); }
  },
  minuto(h, a, m) {
    const { sim } = h, p = h.palco, s = p.s, pr = acharPredio(sim, a), tm = m - a.ini; a.g = a.caiu === undefined ? limitar(0.12 + tm / 16, 0, 1) : limitar(1 - (m - a.caiu) / 80, 0, 1); if (!pr) return; const M = sim.mundo;
    if (!a.cheiro && tm >= 1 && p.ouve(a.x, a.z, 150)) { a.cheiro = true; p.frase('cenarios.ev.casa_fogo.cheiro', 'mundo', { rumo: p.direcao(a.x, a.z) }); } if (cadaMin(a, 'es', m, 4)) p.som(s.chance(0.3) ? 'vidro' : 'quebra_madeira', a.x, a.z, 0, s.chance(0.3) ? 55 : 30); grita(h, a, m);
    if (a.caiu === undefined && sim.fogo.focos.length < 150) for (const id of Object.keys(a.salas)) { const c = a.salas[id]; if (tm < c.em) continue; const n = tm - c.em < 8 ? 2 : 1; for (let i = 0; i < n; i++) { const x = s.inteiro(c.x0, c.x1 - 1), z = s.inteiro(c.z0, c.z1 - 1); if (M.comodo(x, z, 0)?.id === id && !M.solido(x, z, 0)) sim.fogo.acender(x, z, 0, s.entre(0.6, 0.95), 'incendio'); } }
    if (a.caiu === undefined && tm >= a.cai) cair(h, a, pr);
  },
  fim(h, a) { const pr = acharPredio(h.sim, a); if (pr && a.caiu === undefined) h.sim.cenarios.virarRuina(pr, a.cob !== 'laje'); const g = gente(h, a); if (g?.vivo) g.evento = null; },
};

export function ligarIncendio(sim) {
  const evento = (ser) => sim.acontecimentos.ativos.find((a) => a.tipo === 'casa_fogo' && a.ser && a.ser === ser?.id && !a.puxou && !a.salvo);
  sim.comandos.registrar('TirarDaCasaEmFogo', { validar: (_, { ser }) => (!evento(ser) || !ser.vivo ? t('historia.motivo.agora_nao') : Math.hypot(ser.x - sim.jogador.x, ser.z - sim.jogador.z) > 2.3 ? t('motivo.longe') : sim.acoes.atual ? t('motivo.ocupado') : null), executar: (_, { ser }) => { const a = evento(ser); sim.acoes.comecar({ nome: t('cenarios.acao.tirando_do_fogo'), segundos: 2.2, pose: 'mexer', alvo: { x: ser.x, z: ser.z }, aoFim: () => { a.puxou = true; ser.papel = { tipo: 'passagem', x: Math.round(a.fora.x), z: Math.round(a.fora.z), corre: true }; if (ser.ia) { ser.ia.lugar = null; ser.ia.meta = 'papel'; } sim.acontecimentos.palco.fala(ser, t('cenarios.ev.casa_fogo.vamos')); } }); } });
  sim.interacoes.registrar((_, q) => (q.tipo === 'ser' && evento(q.ser) ? [{ texto: t('cenarios.acao.tirar_do_fogo'), comando: 'TirarDaCasaEmFogo', args: { ser: q.ser }, prioridade: 40 }] : null));
}
