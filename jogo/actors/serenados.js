// Os infectados em cena: estados, sentidos, perseguição, portas, agarrão e gore.
// Corpo e golpes em serenado_corpo.js, percepção em serenado_sentidos.js, decisão e movimento em serenado_mente.js, o que o jogador faz com eles em serenado_acoes.js.
import { Sistema } from '../sim/sistema.js';
import { limitar, misturar, anguloPara, giro } from '../core/contas.js';
import { Sorteio } from '../core/sementes.js';
import { t } from '../core/texto.js';
import { Rumos, Grade } from './serenado_rumo.js';
import { PARTES, TIPOS, vestir, trajeDe, marcasDeOrigem, partesNovas, ferir as aplicarGolpe, sangrar, compacto, deCompacto, noChao, cascaDe } from './serenado_corpo.js';
import { atualizarAlvos, escutar, lembrar } from './serenado_sentidos.js';
import { viver, mudar, despertar, deitar, acharPostura, respirar, agitar, pose, pousar, atividadeDe, virarTipo } from './serenado_mente.js';
import { armar, largarArma } from './serenado_arma.js'; import { ligarAcoes } from './serenado_acoes.js'; import { Esconderijo } from './esconderijo.js'; import { soltarDoAlto } from './serenado_escalada.js';
import { pousoDe } from '../sim/mortos.js';

const FICAR = Object.freeze({});
const ACORDADOS = new Set(['vagando', 'investigando', 'perseguindo', 'atacando', 'procurando', 'caido']);
export class Serenados extends Sistema {
  constructor(sim) {
    super(sim); this.lista = []; this.n = 0; this.alvos = []; this.nAlvos = 0; this.genteLonge = false; this.ids = new Map(); this.batidas = new Map(); this.frasesDitas = new Map(); this.zerar();
  }
  zerar() { this.lista.length = 0; this.ids.clear(); this.batidas.clear(); this.tAlvos = this.tNivel = this.tFogo = this.tRitmo = 0; this.tCoro = 0; this.sobraSom = 2; this.tFrase = 0; this.disfarce = 0; this.ultimaChuva = 0; this.perigoEm = -1e9; }
  ligar() { this.sim.eventos.em('mundo:pronto', () => this.#acharAlvos());
    const { sim } = this; this.B = sim.dados['balance/ameaca']; this.rumos = new Rumos(sim); this.grade = new Grade(); const ev = sim.eventos;
    ev.em('corpo:levanta', (d) => { if (!d.criado) d.criado = this.converter({ ...d.ser, ...d, vivo: false }, { minutos: 0 }); });
    ev.em('membro', ({ ser, parte }) => { if (ser?.serenado && ser.vivo && ser.maos && (parte === 'braco_d' || parte === 'braco_e')) largarArma(this, ser, parte === 'braco_d' ? 'dir' : 'esq'); });
    ev.em('explosao', (e) => this.#explodir(e)); ev.em('setor:entrou', ({ setor }) => this.#corposDoSetor(setor)); ev.em('setor:saindo', ({ setor }) => this.#largarSetor(setor));
    ev.em('objeto:saiu', ({ obj }) => { if (obj.serenado && obj.ser) { const s = this.porId(obj.ser); if (s && !s.vivo) s.sumir = true; } });
    ev.em('jogador:morreu', () => { for (const s of this.lista) if (s.agarra && s.alvo === sim.jogador) this.soltar(s, 'morreu'); }); ligarAcoes(this); this.esconde = new Esconderijo(this); this.esconde.ligar();
  }
  get sorteio() { return this.sim.sementes.para('serenados'); }

  // ---- entrar e sair de cena ---------------------------------------------------------------------------------------
  /** s: { id, serenado: true, tipo: 'comum'|'recente'|'encharcado'|'ressecado'|'coro', x, z, y, k, ang, xa, ya, za, anga, r, vel, vivo,
      estado: 'dormente'|'despertando'|'vagando'|'investigando'|'perseguindo'|'atacando'|'procurando'|'caido'|'morto', causa (por que está assim), postura (dormente: 'caido'|'encostado'|'sentado'|'de_pe'|'debaixo'|'congelado'), oculto: bool (debaixo de algo: só aparece um pé ou a mão),
      atividade 0..1, umid 0..1 (água no corpo), rasteja: bool, ao_meio: bool, fogo (segundos que ainda queima), nivel: 'completo'|'reduzido', pose: { acao, t, dur }, aparencia, partes: { cabeca, tronco, braco_e, braco_d, perna_e, perna_d } (pontos que faltam; 0 = destruída ou arrancada), quebrado: [partes que balançam], nome?, itens? }
      d: só x e z são obrigatórios. d.marcas: sorteia ferida e membro faltando de origem. d.acomodar: escolhe a postura conforme o lugar. */
  criar(d) {
    const { sim, B } = this, so = this.sorteio, m = sim.mundo; const id = d.id || 's' + ++this.n; if (d.id) { const v = Number(d.id.slice(1)); if (v > this.n) this.n = v; } const tipo = TIPOS.includes(d.tipo) && (sim.opcoes.variacoes ?? 1) > 0 ? d.tipo : 'comum', k = d.k ?? 0; const semente = d.semente ?? Math.floor(so.n() * 4294967295);
    const traje = d.traje || trajeDe(so, m.predio(d.x, d.z, k)?.tipo ?? null, sim.populacao.regiaoEm?.(d.x, d.z) ?? 'suburbio'); const ap = d.aparencia ? { sangue: 0.3, molhado: 0, sujeira: 0.4, podre: 0.1, seco: 0, gotas: 0, ventre_aberto: false, mandibula_solta: false, altura: 1.68, massa: 1, roupas: {}, ...JSON.parse(JSON.stringify(d.aparencia)) } : vestir(sim.dados, semente, traje, tipo); ap.faltando = [...(ap.faltando || [])]; ap.feridas = [...(ap.feridas || [])]; const casca = cascaDe(sim.dados, B, ap), casca0 = [casca.cabeca, casca.tronco]; if (d.casca) { casca.cabeca = Math.min(casca.cabeca, d.casca[0]); casca.tronco = Math.min(casca.tronco, d.casca[1]); if (casca0[0] && !casca.cabeca) delete ap.roupas.cabeca; }
    const s = { id, serenado: true, tipo, semente, traje, nome: d.nome, era: d.era, itens: d.itens, propria: !!d.aparencia && d.propria !== false, x: d.x, z: d.z, y: 0, k, ang: d.ang ?? so.n() * Math.PI * 2, xa: d.x, ya: 0, za: d.z, anga: 0, r: 0.28, vel: 0, vivo: true, estado: 'dormente', causa: '', postura: null, oculto: false, atividade: 0, base: 0, umid: d.umid ?? 0.4, arLocal: 0.4, agito: d.agito ?? 0, jeito: 1 + (((semente >>> 7) % 1000) / 500 - 1) * B.movimento.variacao, sono: (((semente >>> 17) % 1000) / 500 - 1) * B.atividade.variacao,
      nivel: 'reduzido', sobra: 0, cada: misturar(B.niveis.reduzido_s[0], B.niveis.reduzido_s[1], ((semente >>> 3) % 100) / 100), pose: { acao: 'parado', t: 0, dur: 0 }, aparencia: ap, partes: partesNovas(B, tipo, new Sorteio((semente ^ 0x5bd1e995) >>> 0)), quebrado: [...(d.quebrado || [])], rasteja: !!d.rasteja, ao_meio: !!d.ao_meio, queimado: d.queimado ?? 0, fogo: d.fogo ?? 0, horda: d.horda, ninho: d.ninho, desde: d.desde, casca, casca0, sol: d.sol ?? (tipo === 'ressecado' ? B.evolui.sol_min : 0), agua: d.agua ?? 0, cerco: !!d.cerco, preso: !!d.preso,
      roda: null, mem: { vale: false, x: 0, z: 0, k: 0, t: 0, certeza: 0, origem: '', vx: 0, vz: 0 }, destino: { vale: false, x: 0, z: 0, ang: null, refugio: false }, centro: { x: d.x, z: d.z }, alvo: null, agarra: false, comendo: null, nota: 0, desconfia: 0, olhaPara: null, vendo: -99, enjoo: 0, canta: 0, espera: 0, tonto: 0, preparo: 0, recupera: 0, tMorde: 0, tBate: 0, tMastiga: 0, comeu: 0, paciencia: B.memoria.paciencia_s, porta: null, portaBatida: null, bateuEm: -99, moveu: -1, trava: 1, faixa: -1, desvia: 0, tDesvia: 0, tPreso: 0, presoHa: 0, gira: 0, cansado: false, semRefugio: false, zonzo: 0, fraco: 0, manca: 0, cacou: 0, folego: misturar(B.respiro.cacada_s[0], B.respiro.cacada_s[1], ((semente >>> 21) % 100) / 100), recuo: d.recuo ?? 0, bote: null, tBote: 0, sabe: false, tAbre: 0,
      t: d.t ?? 0, dur: d.dur ?? 0, fase: 0, tSono: ((semente >>> 5) % 25) / 100, espasmo: 0, tOlha: ((semente >>> 9) % 20) / 100, tFaro: ((semente >>> 11) % 180) / 100, tGeme: so.entre(...B.sons.gemido_a_cada_s), desdeAr: 0, cadaAr: 0.5 + ((semente >>> 13) % 100) / 100, tReta: 0, reta: false, salta: false, ritmo: 0, anda: true, passada: 0, subindo: 0, travessia: null, caindo: false, vy: 0, queda: 0, rola: 0, rx: 0, rz: 0, sx: 0, sz: 0, empurraT: 0, ex: 0, ez: 0, sangra: 0, limite: false, sumir: false };
    if (d.partes) for (const p of PARTES) if (d.partes[p] !== undefined) s.partes[p] = d.partes[p]; for (const p of ap.faltando) if (p in s.partes) s.partes[p] = 0; if (d.guardado) { Object.assign(ap, d.guardado); for (const p of ap.faltando) s.partes[p] = 0; } else if (d.marcas) marcasDeOrigem(s, so, B); if (s.partes.perna_e <= 0 || s.partes.perna_d <= 0) s.rasteja = true;
    if (Number.isNaN(m.altura(s.x, s.z, s.k)) && m.pronto(s.x, s.z)) { const q = m.camadaAbaixo(s.x, s.z, 1e6); if (q > -99) s.k = q; } s.y = d.y ?? (m.alturaSuave(s.x, s.z, s.k) || 0);
    if (d.umid === undefined) { const encharcado = tipo === 'encharcado'; respirar(this, s, 1e5); if (encharcado) s.umid = Math.max(s.umid, 0.92); } respirar(this, s, 0); s.atividade = s.base; let E = d.estado && d.estado !== 'morto' ? d.estado : 'dormente'; if (E === 'atacando' || E === 'perseguindo') E = this.#retomar(s, d, E); s.estado = E; if (d.mem) Object.assign(s.mem, d.mem, { t: sim.segundos - (d.mem.ha || 0) });
    if (s.estado === 'dormente') { s.postura = d.postura || null; if (!s.postura) { if (d.acomodar) acharPostura(this, s); else s.postura = 'caido'; } deitar(this, s); } else if (s.estado === 'caido') pose(s, 'caido'); else if (s.estado === 'despertando') { s.postura = d.postura || 'caido'; pose(s, 'tremer'); } else if (s.rasteja) pose(s, 'rastejar');
    armar(this, s, d.arma);
    s.xa = s.x; s.ya = s.y; s.za = s.z; s.anga = s.ang; if (Math.hypot(s.x - sim.jogador.x, s.z - sim.jogador.z) < B.niveis.completo_m) s.nivel = 'completo'; if (this.ids.has(id)) this.tirar(this.ids.get(id)); this.lista.push(s); this.ids.set(id, s); return s;
  }
  /** Gente e bicho só existem depois que todos os sistemas abriram: aí quem os caçava volta a caçar. */
  #acharAlvos() { const { sim } = this, l = this.aRetomar; this.aRetomar = null; for (const { s, v } of l || []) { const alvo = sim.npcs.porId(v.alvoId) || sim.animais.porId(v.alvoId); if (!alvo || alvo.vivo === false || !s.vivo) continue; s.alvo = alvo; s.vendo = sim.segundos - (v.vistoHa ?? 0); s.estado = v.estado; } }
  /** Quem estava caçando ou comendo quando saiu (ou foi salvo) continua, se o alvo ainda existe. */
  #retomar(s, d, E) {
    const { sim } = this; if (d.comendo && sim.mundo.objetos.has(d.comendo)) { s.comendo = d.comendo; return 'atacando'; } const j = sim.jogador, alvo = d.alvoId ? (d.alvoId === j.id ? j : sim.npcs.lista.find((p) => p.id === d.alvoId) || sim.animais?.porId?.(d.alvoId) || null) : !d.mem && j.vivo && Math.hypot(j.x - s.x, j.z - s.z) < 14 ? j : null;
    if (alvo && alvo.vivo !== false) { s.alvo = alvo; s.vendo = sim.segundos - (d.vistoHa ?? 0); if (!d.mem) lembrar(this, s, alvo.x, alvo.z, alvo.k, 1, 'viu'); return d.alvoId ? E : 'perseguindo'; } return d.mem ? 'investigando' : 'vagando';
  }
  porId(id) { return this.ids.get(id) || null; }
  /** Some da cena sem morrer (a população guarda antes). */
  tirar(s) { if (s.agarra) this.soltar(s, 'sumiu'); const i = this.lista.indexOf(s); if (i >= 0) this.lista.splice(i, 1); if (this.ids.get(s.id) === s) this.ids.delete(s.id); }
  perto(x, z, raio, k) { const r = [], r2 = raio * raio; for (const s of this.lista) if (s.vivo && (k === undefined || s.k === k) && (s.x - x) ** 2 + (s.z - z) ** 2 <= r2) r.push(s); return r; }
  /** Quantos estão de olho em alguém agora, e a distância do mais perto do jogador. Barato: refeito a cada 0,5 s. */
  resumo = { acordados: 0, cacando: 0, perto: Infinity, dormindoPerto: 0, completos: 0, vivos: 0 };

  // ---- golpes ------------------------------------------------------------------------------------------------------
  /** Todo golpe em serenado passa por aqui (combate, carro, fogo, armadilha, NPC).
      golpe: { parte? ('cabeca'|'tronco'|'braco_e'...|'braco'|'perna'), dano (pontos: soco 4, cabo de vassoura 9, facão 26, machado 40, tiro 60; cabeça aguenta 34, tronco 110, braço 34, perna 46), tipo: 'corte'|'contusao'|'perfura'|'fogo'|'tiro'|'carro'|'queda'|'explosao', dx, dz (para onde vai a força), de (quem bateu), arma }
      Emite sangue, membro e morte. Devolve { parte, dano, letal, arrancou: parte|null, caiu: bool }. Quem emite 'golpe' é quem bateu. Bater em corpo morto também abre e arranca. */
  ferir(s, golpe) { return aplicarGolpe(this, s, s.maos?.esq && this.sim.chefes ? this.sim.chefes.pelasCostas(s, golpe) : golpe); }
  /** Consequência de apanhar: acorda, larga quem segura, olha para quem bateu. */
  levouGolpe(s, g, dano) {
    agitar(this, s, this.B.atividade.agito_golpe); s.sangra = Math.max(s.sangra, 10); const de = g.de; if (de && Number.isFinite(de.x) && de !== s) { lembrar(this, s, de.x, de.z, de.k ?? s.k, 1, 'golpe'); if (de.vivo && !de.serenado && (de === this.sim.jogador || de.aparencia)) { s.alvo = de; s.nota = Math.max(s.nota, 0.8); } }
    if (s.agarra && this.sorteio.chance(limitar(dano / 30, 0.15, 0.95))) this.soltar(s, 'golpe'); s.comendo = null; if (s.estado === 'dormente') despertar(this, s, 'golpe'); else if (s.estado === 'vagando' || s.estado === 'procurando') mudar(this, s, 'investigando', 'golpe');
  }
  /** Empurrão: forca 0..1 (1 derruba sempre). Solta o agarrão. Devolve 'nada' | 'cambaleou' | 'caiu'. */
  empurrar(s, dx, dz, forca) {
    if (!s.vivo) return 'nada'; const E = this.B.empurrao, so = this.sorteio; if (s.estado === 'dormente') { lembrar(this, s, s.x - dx, s.z - dz, s.k, 1, 'toque'); agitar(this, s, 0.8); despertar(this, s, 'toque'); return 'nada'; } this.soltar(s, 'empurrao'); s.preparo = 0; if (s.estado === 'caido' || s.rasteja) { s.tonto = Math.max(s.tonto, 0.4 * forca); return 'nada'; }
    if (s.maos?.esq && this.sim.chefes) forca = this.sim.chefes.empurrao(s, dx, dz, forca);
    const cai = forca >= 1 || so.chance(limitar((E.cai * forca * (1.35 - 0.6 * s.atividade)) / ((s.aparencia.massa || 1) * this.B.tipos[s.tipo].forca), 0, 0.95)); s.empurraT = 0.22; s.ex = dx * ((E.recuo_m * forca) / 0.22); s.ez = dz * ((E.recuo_m * forca) / 0.22); if (cai) { this.derrubar(s, so.entre(...E.chao_s), dx, dz); return 'caiu'; } s.tonto = Math.max(s.tonto, E.atordoa_s * forca); pose(s, 'atingido', 0.45); return 'cambaleou';
  }
  derrubar(s, segundos, dx = 0, dz = 0) {
    if (!s.vivo) return; if (s.agarra) this.soltar(s, 'caiu'); if (s.travessia?.tipo === 'escalada' && s.travessia.t < s.travessia.dur * 0.85) { soltarDoAlto(s, s.travessia); s.caindo = true; s.vy = 0; s.queda = 0; } else if (s.travessia) { s.x = s.travessia.x; s.z = s.travessia.z; s.k = s.travessia.k; s.travessia = null; } const era = s.estado === 'caido'; if (s.estado === 'dormente' && s.postura === 'debaixo') return; s.postura = null; s.oculto = false; mudar(this, s, 'caido', 'derrubado'); s.t = 0; s.dur = segundos * misturar(1.5, 0.85, s.atividade); s.fase = 0; s.vel = 0; pose(s, 'caido'); if (!era) this.som('corpo_cai', s); if (dx || dz) { s.rola = 0.25; s.rx = dx * 1.4; s.rz = dz * 1.4; }
  }
  matar(s, causa, dx = 0, dz = 0, quem = null) {
    if (!s.vivo) return; if (s.agarra) this.soltar(s, 'morreu'); const deitado = noChao(s), antes = s.estado; s.vivo = false; s.vel = 0; s.fogo = Math.min(s.fogo, 8); s.travessia = null; s.estado = 'morto'; s.causa = causa; s.t = 0; s.postura = null; s.oculto = false; s.pose = { acao: 'morto', t: 0, dur: 0, forca: limitar(Math.hypot(dx, dz), 0, 1), deitado }; s.poca = deitado ? 0.3 : 0.9; s.tCorpo = 1.1; if (!deitado) { this.som('corpo_cai', s); s.rola = 0.25; s.rx = dx * 1.2; s.rz = dz * 1.2; }
    if (s.maos) largarArma(this, s); this.sim.eventos.emitir('estado', { ser: s, antes, depois: 'morto', causa }); this.sim.eventos.emitir('morte', { ser: s, causa, por: quem });
  }
  /** Pega fogo (fogo, coquetel, explosão). forca 0..1. Encharcado custa a queimar. */
  queimar(s, forca = 0.5) {
    if (!s.vivo || forca <= 0) return; const F = this.B.fogo; const custa = (s.tipo === 'encharcado' ? F.encharcado_custa : 1) * misturar(1, F.molhado_custa, limitar(s.umid, 0, 1)); s.umid = Math.max(0, s.umid - 0.06 * forca); if (!this.sorteio.chance(limitar((forca * 1.6) / custa, 0, 1)) && s.fogo <= 0) return; s.fogo = Math.max(s.fogo, (F.dura_s * misturar(0.4, 1, forca)) / custa); agitar(this, s, 1); if (s.estado === 'dormente') despertar(this, s, 'fogo');
  }
  /** Um passo queimando. Devolve true se morreu. */
  arder(s, dt) {
    const F = this.B.fogo, { sim } = this; const chuva = sim.clima.agora(s.x, s.z).chuva || 0; s.fogo -= dt * (chuva > 0.2 && !sim.mundo.coberto(s.x, s.z, s.k) ? F.chuva_apaga : 1) * (s.umid > 0.8 ? 1.5 : 1); s.agito = 1; s.queimado += (F.dano_por_s * dt) / Math.max(0.1, sim.opcoes.resistencia_serenados ?? 1); s.aparencia.queimado = Math.round(limitar(s.queimado / F.aguenta, 0, 1) * 50) / 50;
    if (sim.mundo.piso(s.x, s.z, s.k) === 23) s.fogo = 0; if (this.sorteio.chance(F.espalha * dt)) sim.fogo.acender(Math.floor(s.x), Math.floor(s.z), s.k, 0.3, 'serenado em chamas'); if (s.queimado >= F.aguenta * this.B.tipos[s.tipo].vida) { this.matar(s, 'fogo'); return true; } if (s.fogo <= 0) s.fogo = 0; return false;
  }
  /** Água em cima dele: mangueira, balde, cano estourado. Acorda os secos. quanto 0..1 */
  molhar(s, quanto = 1) { if (!s.vivo) return; const A = this.B.agua_no_corpo; s.umid = Math.max(s.umid, misturar(s.umid, A.molhar_piso, limitar(quanto, 0, 1))); s.aparencia.molhado = Math.max(s.aparencia.molhado, quanto); s.fogo = quanto > 0.4 ? 0 : s.fogo; respirar(this, s, 0); }
  #explodir({ x, y = 0, z, forca = 0.5, de }) {
    const F = this.B.fogo, raio = F.raio_explosao + F.raio_por_forca * forca; for (const s of [...this.lista]) { const d = Math.hypot(s.x - x, s.z - z); if (d > raio || Math.abs(s.y - y) > raio * 0.6) continue; const u = 1 - d / raio, dx = d > 0.1 ? (s.x - x) / d : 0, dz = d > 0.1 ? (s.z - z) / d : 1; const livre = d < 1.5 || this.sim.mundo.ve(x, z, y + 1, s.x, s.z, s.y + 1);
      const golpes = u > 0.55 ? 3 : u > 0.25 ? 2 : 1; for (let i = 0; i < golpes; i++) this.ferir(s, { dano: (F.dano_explosao * forca * u * (livre ? 1 : 0.25)) / golpes, tipo: 'explosao', dx, dz, de }); if (s.vivo) { this.derrubar(s, this.sorteio.entre(2, 5), dx, dz); if (livre && this.sorteio.chance(u * 0.6)) this.queimar(s, u); } }
  }

  // ---- agarrar -------------------------------------------------------------------------------------------------------
  /** jogador.agarrado (npc igual) = { de: [ids], pe: bool (seguram o tornozelo), desde: segundos } ou null. */
  agarrar(s, alvo, pe = false) {
    if (s.agarra || !s.vivo) return; const { sim } = this; const a = (alvo.agarrado ??= { de: [], pe: false, desde: sim.segundos }); if (!a.de) a.de = []; if (!a.de.includes(s.id)) a.de.push(s.id); a.pe = a.pe || pe; const postura = s.postura; if (s.estado !== 'atacando') mudar(this, s, 'atacando', pe ? 'tornozelo' : 'agarrou'); s.postura = postura; s.alvo = alvo; s.agarra = true; s.vendo = sim.segundos; s.tMorde = pe ? this.sorteio.entre(1.4, 2.4) : this.sorteio.entre(0.6, 1.2); pose(s, 'agarrar'); sim.eventos.emitir('agarrou', { ser: s, alvo, pe });
    const A = this.B.ataque, so = this.sorteio, costas = !pe && Math.abs(giro(alvo.ang || 0, s.ang)) < 1; if (!a.chao && !alvo.veiculo && !alvo.dormindo && so.chance(a.de.length >= A.derruba_com ? A.derruba : costas && (alvo.vel || 0) > 0.5 ? A.derruba_costas : 0)) { a.chao = true; sim.combate.derrubar?.(alvo, so.entre(...A.derruba_s), Math.sin(s.ang), Math.cos(s.ang), s); if (alvo === sim.jogador) this.dizer('ameaca.derrubado', 'medo', 6); }
    if (alvo === sim.jogador) { sim.eventos.emitir('ameaca', { ser: s }); sim.acoes.cancelar('agarrado'); if (alvo.dormindo) sim.sono.perturbar(1, 'agarrado'); this.dizer(pe ? 'ameaca.tornozelo' : a.de.length > 1 ? 'ameaca.agarrado_varios' : 'ameaca.agarrado', 'medo', 3); }
  }
  /** Larga quem estiver segurando (agarrado volta a null quando o último solta). motivo: 'escapou'|'empurrao'|'golpe'|'morreu' */
  soltar(s, motivo) {
    if (!s.agarra) return; s.agarra = false; /* quem trocou de alvo segurando alguém soltava a pessoa errada, e a primeira ficava presa para sempre */ const preso = (q) => q?.agarrado?.de?.includes(s.id), alvo = preso(s.alvo) ? s.alvo : preso(this.sim.jogador) ? this.sim.jogador : this.sim.npcs?.lista.find(preso) ?? s.alvo, a = alvo?.agarrado; if (a?.de) { const i = a.de.indexOf(s.id); if (i >= 0) a.de.splice(i, 1); if (!a.de.length) alvo.agarrado = null; } s.recupera = 0.5; if (s.pose.acao === 'agarrar' || s.pose.acao === 'morder') pose(s, s.rasteja ? 'rastejar' : 'parado'); if (motivo === 'escapou' || motivo === 'empurrao') s.tonto = Math.max(s.tonto, 0.55); this.sim.eventos.emitir('soltou', { ser: s, alvo, motivo });
    if (s.postura && s.vivo && s.estado === 'atacando') { s.estado = 'dormente'; despertar(this, s, 'toque'); }
  }
  quemAgarra(alvo) { const r = []; for (const id of alvo.agarrado?.de || []) { const s = this.porId(id); if (s?.vivo && s.agarra) r.push(s); } return r; }
  /** Dente ou unha em gente e bicho. */
  machucar(s, alvo, tipo, gravidade) {
    const { sim } = this, so = this.sorteio, dx = Math.sin(s.ang), dz = Math.cos(s.ang); s.vendo = sim.segundos; if (tipo === 'mordida' && alvo === sim.jogador && sim.aliados?.salvaDaMordida(s)) return;
    if (alvo === sim.jogador || alvo.aparencia) { const parte = alvo.agarrado?.pe || s.rasteja || s.postura ? (so.chance(0.5) ? 'pe' : 'perna') : so.porPeso(tipo === 'mordida' ? { braco: 5, mao: 2, tronco: 2, cabeca: 1 } : { braco: 5, mao: 2, tronco: 3, cabeca: 1 }); sim.saude.ferir(alvo, { parte: parte === 'cabeca' ? undefined : parte, tipo, gravidade, sujo: this.B.ataque.sujo, origem: s }); }
    else sim.combate.ferir(alvo, { dano: 6 + gravidade * 34, tipo: tipo === 'mordida' ? 'perfura' : 'corte', dx, dz, de: s, arma: null }); s.aparencia.sangue = limitar(s.aparencia.sangue + (tipo === 'mordida' ? 0.15 : 0.04), 0, 1); if (tipo === 'mordida') this.som('mastigar', s); if (alvo === sim.jogador) { sim.eventos.emitir('ameaca', { ser: s }); sim.eventos.emitir('ameaca:feriu', { ser: s, tipo, gravidade }); }
  }
  pontoDoVeiculo(s, alvo) { const a = this.sim.avioes?.porId(alvo.veiculo); if (a) return this.sim.avioes.pontoPerto(a, s.x, s.z); const v = this.sim.veiculos.porId?.(alvo.veiculo) || this.sim.veiculos.lista.find((o) => o.id === alvo.veiculo); return v ? this.sim.veiculos.pontoPerto(v, s.x, s.z) : alvo; }
  /** Gente dentro do carro: primeiro cede o vidro ou a porta, depois a mão entra. */
  baterNoVeiculo(s, alvo) { const a = this.sim.avioes?.porId(alvo.veiculo); if (a) { pose(s, 'bater_porta', 0.6); if (this.sim.avioes.cabine.apanha(a, s)) this.machucar(s, alvo, this.sorteio.chance(0.3) ? 'mordida' : 'arranhao', this.sorteio.entre(...this.B.ataque.arranhao)); return; } const V = this.sim.veiculos, v = V.porId?.(alvo.veiculo); if (!v) return; pose(s, 'bater_porta', 0.6); if (!V.alcanca || V.alcanca(v, s.x, s.z)) { if (this.sorteio.chance(0.5)) this.machucar(s, alvo, this.sorteio.chance(0.3) ? 'mordida' : 'arranhao', this.sorteio.entre(...this.B.ataque.arranhao)); return; } V.golpear?.(v, s.x, s.z, this.B.porta.dano * misturar(0.6, 1.5, s.atividade), s); this.somDaPorta(s, { id: v.id, x: Math.floor(v.x), z: Math.floor(v.z), k: v.k }); if (alvo === this.sim.jogador) this.dizer('ameaca.no_carro', 'medo', 25); }

  // ---- sentidos --------------------------------------------------------------------------------------------------------
  /** O sistema de som chama para cada serenado que o som alcança. som: { tipo, x, z, k, alcance, fonte }, forca 0..1 = quanto sobrou dele no ouvido. */
  ouviu(s, som, forca = 0.5) {
    if (!s.vivo || som.fonte === s || s.estado === 'despertando') return; const r = escutar(this, s, som, forca); if (r === 'acorda') { agitar(this, s, limitar(forca, 0.3, 0.8)); despertar(this, s, 'som'); return; } if (!r) return;
    if (s.estado === 'vagando' || s.estado === 'procurando') { s.cansado = false; s.espera = 0; if (!som.fonte?.serenado) { s.desconfia = 0.4; s.olhaPara = anguloPara(som.x - s.x, som.z - s.z); } if (som.tipo === 'coro') s.canta = 90; mudar(this, s, 'investigando', 'som:' + som.tipo); }
  }
  ehPresa(b) { return (b.r ?? 0.3) >= 0.17 && !b.voando; }
  disfarcado() { return this.disfarce > this.sim.tempo.minutos; }
  avistou(s, alvo) {
    const { sim, B } = this; s.recuo = 0; if (s.tipo === 'coro' && !s.horda && this.tCoro <= 0) { this.tCoro = B.sons.coro_area_s; s.canta = Math.max(s.canta || 0, 6); this.som('coro', s, true); if (alvo === sim.jogador) this.dizer('ameaca.coro_chamou', 'medo', 45); } // quem canta não corre primeiro: chama
    if (alvo === sim.jogador) { this.perigoEm = sim.segundos; sim.eventos.emitir('ameaca', { ser: s }); if (s.ultimoAviso === undefined || sim.segundos - s.ultimoAviso > 20) { s.ultimoAviso = sim.segundos; this.dizer(this.resumo.cacando > 3 ? 'ameaca.viu_varios' : 'ameaca.viu', 'medo', 14); } } if (s.atividade > 0.8 && this.sorteio.chance(B.sons.grito_chance)) this.som('grito', s); else this.gemer(s, 'gemido');
  }
  /** O corpo tremeu. Quem está olhando, perto e atento, percebe antes de ele levantar. */
  /** Um largou a busca. Quando era o último por perto, a pessoa sente que passou. */
  desistiu(s) {
    const { sim } = this, R = this.B.respiro, j = sim.jogador; if (!j.vivo || j.dormindo || sim.segundos - this.perigoEm > R.perigo_s || !(Math.hypot(s.x - j.x, s.z - j.z) < R.perto_m)) return;
    for (const o of this.lista) if (o !== s && o.vivo && (o.estado === 'perseguindo' || o.estado === 'atacando' || o.estado === 'procurando') && Math.hypot(o.x - j.x, o.z - j.z) < R.perto_m) return;
    this.perigoEm = -1e9; sim.mente.aliviar({ panico: R.alivio }); this.dizer(j.escondido ? 'ameaca.foram_embora' : 'ameaca.desistiram', 'mundo', 60);
  }
  espasmou(s, acordando) {
    const { sim } = this, j = sim.jogador; if (!j.vivo || j.dormindo) return; const d = Math.hypot(s.x - j.x, s.z - j.z), atento = sim.corpo.fatores()?.percepcao ?? 1; if (d > this.B.despertar.avisa_ate * atento || Math.abs(s.y - j.y) > 2.5) return; const olhando = Math.abs(giro(j.ang, anguloPara(s.x - j.x, s.z - j.z))) < 1.5; if (!olhando && d > 3.5) return; if (s.oculto && d > 5) return; if (!sim.mundo.ve(j.x, j.z, j.y + 1.5, s.x, s.z, s.y + 0.4)) return; this.dizer(acordando ? 'ameaca.acordando' : 'ameaca.espasmo', 'medo', acordando ? 9 : 30);
  }
  // ---- vozes -------------------------------------------------------------------------------------------------------------
  som(tipo, s, forcar = false) { const j = this.sim.jogador, longe = Math.hypot(s.x - j.x, s.z - j.z); if (!forcar) { if (tipo !== 'grito' && tipo !== 'corpo_cai' && tipo !== 'porta' && longe > this.B.sons.gemido_ate) return false; if (this.sobraSom < 1) return false; this.sobraSom--; } this.sim.som.emitir({ tipo, x: s.x, z: s.z, k: s.k, fonte: s }); return true; }
  gemer(s, tipo) { if (s.aparencia.faltando.includes('cabeca')) return; this.som(tipo, s); }
  somDaPorta(s, o) { const agora = this.sim.segundos, u = this.batidas.get(o.id); if (u !== undefined && agora - u < this.B.porta.ouve_por_s) return; this.batidas.set(o.id, agora); if (this.batidas.size > 60) for (const [id, q] of this.batidas) if (agora - q > 60) this.batidas.delete(id); this.sim.som.emitir({ tipo: 'batida_porta', x: o.x + 0.5, z: o.z + 0.5, k: o.k, fonte: s }); const j = this.sim.jogador; if (j.vivo && !j.dormindo && Math.hypot(o.x - j.x, o.z - j.z) < 14 && this.sim.mundo.comodo(j.x, j.z, j.k)) this.dizer('ameaca.batendo', 'medo', 22); }
  /** Pensamento da pessoa, sem repetir demais. cada: segundos até a mesma ideia voltar. */
  dizer(chave, tom, cada = this.B.frases.mesma_s, valores) { const agora = this.sim.segundos; if (!this.sim.jogador.vivo || agora < this.tFrase || agora < (this.frasesDitas.get(chave) ?? -1)) return false; this.tFrase = agora + this.B.frases.entre_s; this.frasesDitas.set(chave, agora + cada); this.sim.eventos.emitir('frase', { texto: t(chave, valores), tom }); return true; }
  pisou(s) { if (s.nivel !== 'completo') return; const j = this.sim.jogador; if (Math.abs(s.x - j.x) + Math.abs(s.z - j.z) > 38) return; this.sim.eventos.emitir('passo', { ser: s }); if (s.sangra > 0) this.sim.eventos.emitir('sangue', { x: s.x, y: s.y, z: s.z, k: s.k, dx: Math.sin(s.ang), dz: Math.cos(s.ang), qtd: 0.3 * misturar(0.3, 1, s.umid), tipo: s.rasteja ? 'arrasto' : 'pegada', ser: s }); }
  despencou(s, alt) {
    const Q = this.B.queda, so = this.sorteio; if (alt < 0.9) return; this.som('corpo_cai', s, true); this.derrubar(s, so.entre(...Q.chao_s) * (alt > 2 ? 1.5 : 1)); if (alt < Q.machuca_acima) return; this.ferir(s, { parte: 'tronco', dano: alt * Q.dano_por_m, tipo: 'queda', dx: 0, dz: 0 });
    if (s.vivo && alt >= Q.quebra_perna_acima && so.chance(Q.quebra_perna * this.B.tipos[s.tipo].ossos)) { const p = so.chance(0.5) ? 'perna_e' : 'perna_d'; if (s.partes[p] > 0) { s.partes[p] = 0; s.quebrado.push(p); s.rasteja = true; s.aparencia.feridas.includes(p) || s.aparencia.feridas.push(p); } }
  }

  // ---- gente que vira -----------------------------------------------------------------------------------------------------
  /** Gente que virou: jogador ou NPC morto pela febre. Levanta depois de um tempo, com a mesma cara, roupa e coisas. minutos de jogo até levantar. */
  converter(pessoa, { minutos = 0 } = {}) {
    if (!pessoa || !Number.isFinite(pessoa.x) || pessoa.aparencia?.faltando?.includes('cabeca')) return null; const era = pessoa.era || (pessoa === this.sim.jogador || pessoa.tipo === 'jogador' || pessoa.id === 'jogador' ? 'jogador' : 'npc'); const ap = { ...pessoa.aparencia, podre: 0.06, gotas: 0.4 }; const s = this.criar({ tipo: 'recente', x: pessoa.x, z: pessoa.z, k: pessoa.k, y: pessoa.y, ang: pessoa.ang, aparencia: ap, nome: pessoa.nome || undefined, era, itens: pessoa.itens, umid: 0.86, estado: 'caido', t: 0, dur: minutos * this.sim.tempo.segundosPorMinuto + 3 }); s.agito = 1; s.renasceu = true; return s;
  }

  // ---- corpos no chão -----------------------------------------------------------------------------------------------------
  /** Vira também objeto "corpo" (saque, cheiro, enterro, fogo). O desenho é do ser morto em lista enquanto ele estiver lá: o objeto traz ser (id), serenado (tipo), aparencia, px, pz e ang. */
  #assentar(s) {
    const { sim } = this, m = sim.mundo, x = Math.floor(s.x), z = Math.floor(s.z); if (!m.pronto(s.x, s.z) || Number.isNaN(m.altura(x, z, s.k))) return; const o = m.por({ tipo: 'corpo', x, z, k: s.k, r: Math.abs(Math.sin(s.ang)) > 0.7 ? 1 : 0, ser: s.id, semente: s.semente, serenado: s.tipo, causa: s.causa, ang: Math.round(s.ang * 100) / 100, px: Math.round(s.x * 100) / 100, pz: Math.round(s.z * 100) / 100, morto: Math.floor(sim.tempo.minutos), traje: s.traje, sangue: Math.round(s.aparencia.sangue * 100) / 100, aparencia: s.aparencia, partes: { ...s.partes }, ...(s.nome ? { nome: s.nome } : {}), ...(s.era ? { era: s.era } : {}), ...pousoDe(s), ...(s.itens ? { itens: s.itens, revistado: false } : {}) }); s.obj = o.id;
  }
  #corposDoSetor(setor) {
    const { sim, B } = this, velhos = []; for (const id of setor.ids) { const o = sim.mundo.objetos.get(id); if (o?.tipo === 'corpo' && o.serenado && o.aparencia) { if (sim.tempo.minutos - (o.morto || 0) > B.niveis.decompoe_dias * 1440) velhos.push(o); else this.#mortoDoObjeto(o); } } for (const o of velhos) this.#virarOssada(o);
  }
  #virarOssada(o) { const { id, tipo, aparencia, partes, ser, serenado, traje, px, pz, ang, pouso, pose, ...resto } = o; this.sim.mundo.tirar(o); this.sim.mundo.por({ ...resto, tipo: 'ossada' }); }
  #mortoDoObjeto(o) { if (this.ids.has(o.ser)) return; const y = this.sim.mundo.alturaSuave(o.px ?? o.x + 0.5, o.pz ?? o.z + 0.5, o.k) || 0; const s = { id: o.ser, serenado: true, tipo: o.serenado, vivo: false, estado: 'morto', causa: o.causa || '', ...(typeof o.semente === 'number' ? { semente: o.semente } : {}), x: o.px ?? o.x + 0.5, z: o.pz ?? o.z + 0.5, y: y + (o.py > 0 ? o.py : 0), k: o.k, ang: o.ang || 0, r: 0.3, vel: 0, atividade: 0, umid: 0.3, rasteja: false, fogo: 0, nivel: 'reduzido', pose: { acao: 'morto', t: 60, dur: 0 }, aparencia: o.aparencia, pouso: o.pouso, chagas: o.chagas, ao_meio: !!o.ao_meio, partes: o.partes || {}, quebrado: [], traje: o.traje, nome: o.nome, t: 60, poca: -1, tCorpo: -1, obj: o.id, rola: 0, sumir: false }; s.xa = s.x; s.ya = s.y; s.za = s.z; s.anga = s.ang; const v = Number(String(o.ser).slice(1)); if (v > this.n) this.n = v; this.lista.push(s); this.ids.set(s.id, s); }
  #largarSetor(setor) { const dentro = (s) => s.x >= setor.x0 && s.z >= setor.z0 && s.x < setor.x0 + 128 && s.z < setor.z0 + 128; for (const s of [...this.lista]) if (dentro(s)) { if (s.vivo) this.sim.populacao.guardar?.(s); this.tirar(s); } }
  #morto(s, dt) {
    s.pose.t += dt; s.t += dt; if (s.t > 12 && s.tCorpo <= 0) return; if (s.rola > 0) { s.rola -= dt; this.sim.mundo.mover(s, s.rx * dt, s.rz * dt, { cair: true }); } if (s.t < 6) pousar(this, s, dt, true); if (s.fogo > 0) s.fogo -= dt;
    if (s.poca > 0 && (s.poca -= dt) <= 0) sangrar(this, s, 0.9, 0, 0, s.y, 'poca'); if (s.tCorpo > 0 && !s.caindo && (s.tCorpo -= dt) <= 0) this.#assentar(s);
  }

  // ---- passo ---------------------------------------------------------------------------------------------------------------
  passo(dt) {
    const { sim, lista, B } = this; this.esconde.passo(dt); if (!lista.length) return; if ((this.tAlvos -= dt) <= 0) { this.tAlvos = 0.25; atualizarAlvos(this); } if ((this.tNivel -= dt) <= 0) { this.tNivel = 0.5; this.#niveis(); } if ((this.tFogo -= dt) <= 0) { this.tFogo = 0.4; this.#pisarNoFogo(); } this.sobraSom = Math.min(3, this.sobraSom + B.sons.por_segundo * dt); this.tCoro -= dt; this.rumos.trabalhar(dt);
    const g = this.grade, M = B.movimento; g.limpar(); for (let i = 0; i < lista.length; i++) { const s = lista[i]; if (s.vivo && s.nivel === 'completo' && s.estado !== 'dormente') g.por(s); }
    let sobra = false; for (let i = 0; i < lista.length; i++) {
      const s = lista[i]; s.xa = s.x; s.ya = s.y; s.za = s.z; s.anga = s.ang; if (s.sumir) { sobra = true; continue; } if (!s.vivo) { this.#morto(s, dt); continue; }
      if (s.nivel === 'completo') {
        if (s.estado !== 'dormente') { g.separar(s, M.separa, M.separa_forca, M.fila_de, M.fila_ate); this.#darEspaco(s); if (s.empurraT > 0) { s.empurraT -= dt; sim.mundo.mover(s, s.ex * dt, s.ez * dt, { cair: true }); if (s.caindo) { s.queda = 0; s.vy = -0.5; } } if ((s.tGeme -= dt) <= 0) this.#voz(s); if (s.sangra > 0) s.sangra -= dt; if (s.canta > 0) s.canta -= dt; }
        viver(this, s, dt, true); if ((s.sx || s.sz) && s.vivo && s.moveu !== sim.segundos && !s.travessia && !s.caindo && s.estado !== 'dormente' && s.estado !== 'despertando' && s.estado !== 'caido') sim.mundo.mover(s, s.sx * dt, s.sz * dt, FICAR); // parado batendo ou mordendo também cede espaço
      } else { s.sobra += dt; if (s.sobra >= s.cada) { const d = Math.min(1.5, s.sobra); s.sobra = 0; s.sx = s.sz = 0; if ((s.tGeme -= d) <= 0) this.#voz(s); if (s.sangra > 0) s.sangra -= d; if (s.canta > 0) s.canta -= d; viver(this, s, d, false); } }
      if (!sim.mundo.pronto(s.x, s.z)) { sim.populacao.guardar?.(s); s.sumir = true; } if (s.sumir) sobra = true;
    }
    g.afastar(sim.mundo, dt, M); if (sobra) this.#varrer();
  }
  #varrer() { const l = this.lista; let n = 0; for (let i = 0; i < l.length; i++) { const s = l[i]; if (s.sumir) { if (s.agarra) this.soltar(s, 'sumiu'); if (this.ids.get(s.id) === s) this.ids.delete(s.id); } else l[n++] = s; } l.length = n; }
  /** Não sobe em cima de quem está perseguindo. */
  #darEspaco(s) { const j = this.sim.jogador; if (!j.vivo || j.k !== s.k) return; const dx = s.x - j.x, dz = s.z - j.z, d2 = dx * dx + dz * dz; if (d2 > 0.27 || d2 < 1e-6) return; const d = Math.sqrt(d2); s.sx += (dx / d) * 1.6; s.sz += (dz / d) * 1.6; const falta = this.B.ataque.barra_m - d; if (falta > 0 && !j.veiculo && !j.dormindo && !j.escondido && !(j.noChao > 0) && !s.rasteja && s.estado !== 'caido' && !s.postura) this.sim.mundo.mover(j, (-dx / d) * falta, (-dz / d) * falta, FICAR); } // corpo em pé barra a passagem: por entre eles não se passa andando
  #voz(s) {
    const S = this.B.sons, so = this.sorteio; const canta = s.tipo === 'coro' && s.base > S.coro_ativ && s.estado !== 'perseguindo' && s.estado !== 'atacando'; s.tGeme = so.entre(...(canta ? S.coro_a_cada_s : S.gemido_a_cada_s)) * (s.estado === 'perseguindo' ? 0.4 : 1); if (s.estado === 'dormente' || s.estado === 'caido' || s.comendo) return;
    if (canta) { if (this.tCoro > 0) return; this.tCoro = S.coro_area_s; if (!s.vel) pose(s, 'coro', 3); this.som('coro', s, true); const j = this.sim.jogador; if (j.vivo && !j.dormindo && Math.hypot(s.x - j.x, s.z - j.z) < 42) this.dizer('ameaca.coro', 'medo', 160); return; } this.gemer(s, 'gemido');
  }
  #niveis() {
    const { sim, lista, B } = this, N = B.niveis, j = sim.jogador, R = this.resumo; R.acordados = R.cacando = R.completos = R.dormindoPerto = R.vivos = 0; R.perto = Infinity; let n = 0, mortos = 0; this.genteLonge = this.nAlvos > 1;
    for (const s of lista) { if (!s.vivo) { mortos++; continue; } R.vivos++; const d = (s.dj = Math.hypot(s.x - j.x, s.z - j.z)); const caca = s.estado === 'perseguindo' || s.estado === 'atacando'; if (caca) R.cacando++; if (ACORDADOS.has(s.estado)) { R.acordados++; if (d < R.perto) R.perto = d; } else if (d < 18) R.dormindoPerto++;
      const quer = d < N.completo_m + (s.nivel === 'completo' ? N.folga_m : 0) || (caca && (d < N.cacando_m || s.alvo !== j)); if (quer) n++; s.quer = quer; }
    let corte = Infinity; if (n > N.completos_max) { const ds = []; for (const s of lista) if (s.vivo && s.quer) ds.push(s.dj); ds.sort((a, b) => a - b); corte = ds[N.completos_max - 1]; } for (const s of lista) if (s.vivo) { const novo = s.quer && s.dj <= corte ? 'completo' : 'reduzido'; if (novo !== s.nivel) { s.nivel = novo; s.sobra = 0; s.sx = s.sz = 0; } if (novo === 'completo') R.completos++; }
    if (mortos > N.mortos_max) { let velho = null; for (const s of lista) if (!s.vivo && s.obj && (!velho || Math.hypot(s.x - j.x, s.z - j.z) > Math.hypot(velho.x - j.x, velho.z - j.z))) velho = s; if (velho) velho.sumir = true; } this.#clima();
  }
  /** A chuva começou ou o ar pesou com gente dormindo por perto: a pessoa liga uma coisa na outra. */
  #clima() { const { sim } = this, j = sim.jogador; if (!j.vivo || j.dormindo) return; const c = sim.clima.agora(j.x, j.z).chuva || 0; const antes = this.ultimaChuva; this.ultimaChuva = c; if (c > 0.15 && antes <= 0.15 && this.resumo.dormindoPerto > 0) this.dizer('ameaca.chuva_comeca', 'medo', 240); }
  #pisarNoFogo() { const f = this.sim.fogo.focos; if (!f?.length) return; const m = (this.celFogo ??= new Map()); m.clear(); for (const c of f) m.set((c.x + c.z * 8192) * 16 + c.k + 2, c.forca); for (const s of this.lista) if (s.vivo) { const v = m.get((Math.floor(s.x) + Math.floor(s.z) * 8192) * 16 + s.k + 2); if (v > 0.15) this.queimar(s, limitar(v, 0.2, 1)); } }

  // ---- telas e depuração ----------------------------------------------------------------------------------------------------
  /** Frase do que se percebe olhando para ele. Mostra o motivo (seco, molhado), nunca o número. */
  descricao(s) {
    if (s.chefe && s.vivo && this.sim.chefes) return this.sim.chefes.descricao(s); const quem = s.era === 'leito' ? t('ameaca.era_leito') : s.nome ? t('ameaca.era_nome', { nome: s.nome }) : t(`ameaca.traje.${s.traje in TRAJES_COM_TEXTO ? s.traje : 'rua'}`); if (!s.vivo) return `${quem} ${t('ameaca.olhar.morto')}`; const u = s.umid; const agua = s.fogo > 0 ? 'fogo' : s.tipo === 'encharcado' && u > 0.6 ? 'encharcado' : s.tipo === 'ressecado' && u < 0.45 ? 'ressecado' : u < 0.36 ? 'seco' : u < 0.62 ? 'meio' : 'molhado'; const l = [quem, t(`ameaca.olhar.${agua}`)];
    if (s.tipo === 'coro' && s.estado !== 'dormente') l.push(t('ameaca.olhar.coro')); if (s.casca.cabeca > 0) l.push(t('ameaca.olhar.capacete')); else if (s.casca.tronco > 0) l.push(t('ameaca.olhar.colete')); if (s.rasteja) l.push(t('ameaca.olhar.rasteja')); else if (s.aparencia.mandibula_solta) l.push(t('ameaca.olhar.mandibula')); if (s.estado === 'dormente' && s.base > this.B.atividade.acorda * 0.55) l.push(t('ameaca.olhar.quase')); return l.join(' ');
  }
  /** Para o painel de depuração: por que ele está assim. */
  sentidos(s) { const V = this.B.visao; return { estado: s.estado, causa: s.causa, umidade: s.umid, ar: s.arLocal, atividade: s.atividade, alcance: V.alcance * misturar(0.45, 1, s.atividade), cone: V.cone, nota: s.nota, memoria: s.mem.vale ? { x: s.mem.x, z: s.mem.z, origem: s.mem.origem, ha: this.sim.segundos - s.mem.t } : null, destino: s.destino.vale ? { x: s.destino.x, z: s.destino.z } : null }; }
  /** atividade = smoothstep(0,25; 0,85; umidade) */
  atividadeDe(umidade) { return atividadeDe(this.B, umidade, this.sim.opcoes.influencia_umidade ?? 1); }

  /** Recente envelhece: em poucos dias perde a pressa e vira um como os outros. */
  dia() { const { dia } = this.sim.tempo; for (const s of this.lista) if (s.vivo && s.tipo === 'recente' && dia - (s.desde ??= dia) > this.B.crescente.recente_dias) virarTipo(s, 'comum'); }
  /** 0..1: com os meses, quem sobrou anda há tempo bastante para insistir mais, lembrar por mais tempo e apertar trinco. Opção ameaca_crescente. */
  get esperto() { const C = this.B.crescente, o = this.sim.opcoes.ameaca_crescente ?? 1; return o > 0 ? limitar((this.sim.tempo.dia - C.esperto_de) / Math.max(1, C.esperto_ate - C.esperto_de), 0, 1) * Math.min(1, o) : 0; }
  get lembra() { return 1 + this.B.crescente.esperto_memoria * this.esperto; }

  salvar() { const agora = this.sim.segundos; return { n: this.n, disfarce: this.disfarce, vivos: this.lista.filter((s) => s.vivo && !s.sumir && !s.chefe).map((s) => compacto(s, agora)) }; }
  carregar(d) {
    for (const s of [...this.lista]) if (s.vivo) this.tirar(s); this.n = Math.max(this.n, Number.isInteger(d?.n) ? d.n : 0); this.disfarce = Number.isFinite(d?.disfarce) ? d.disfarce : 0; if (!Array.isArray(d?.vivos)) return;
    for (const c of d.vivos.slice(0, 1000)) { const v = deCompacto(c); if (!v) continue; if (!this.sim.mundo.pronto(v.x, v.z)) { this.sim.populacao.guardarCompacto?.(c); continue; } const s = this.criar(v); if (s && v.alvoId && s.alvo?.id !== v.alvoId) (this.aRetomar ??= []).push({ s, v }); }
  }
}
const TRAJES_COM_TEXTO = Object.fromEntries(['rua', 'vestido', 'de_casa', 'enfermagem', 'medicina', 'paciente', 'gari', 'pedreiro', 'mecanico', 'frentista', 'motoboy', 'policial', 'tropa', 'vigilante', 'assaltante', 'militar', 'operario', 'reparticao', 'cozinha', 'comercio', 'missa', 'praia', 'ambulante', 'roca', 'estudante', 'corrida', 'pesca', 'chuva', 'fuga'].map((k) => [k, 1]));
