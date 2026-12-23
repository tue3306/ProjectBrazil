// Lâmpadas, fogo, vela, poste, farol e lanterna. Dez luzes reaproveitadas (nunca recompila) com sombra de parede por ângulo,
// mais a lanterna do jogador, que é um cone com sombra de verdade.
import * as T from '/assets/three/three.module.js';
import { U, LUZES } from './material.js';
import { PAREDES, PAREDE, DX, DZ, OPOSTO, PE_DIREITO } from '../world/tabelas.js'; import { pontaDaLuz } from './lume_ponta.js';
const ANG = 512, R = 17, W = R * 2 + 1;
/** Para chuva, neblina e pós: onde está cada luz (w = alcance) e a cor já com a força. */
export const ULUZ = { uLuzPos: { value: Array.from({ length: LUZES }, () => new T.Vector4(0, -99, 0, 1)) }, uLuzCor: { value: Array.from({ length: LUZES }, () => new T.Vector3()) }, uLantPos: { value: new T.Vector4(0, -99, 0, 1) }, uLantDir: { value: new T.Vector4(0, 0, 1, 0) } };
const cor = new T.Color();
/** Quem ganha vaga primeiro: o que estoura, o que gira e o que queima; lâmpada parada por último. Sem nome aqui: 1 para o que é fixo e 2,4 para o que apareceu agora. */
/** Claridade de uma noite de lua na cena (céu + lua). Daí para cima, a lâmpada perde. */
const ESCURO = 2.7;
const PESO = { clarao: 60, sirene: 4, macarico: 5, farol: 2.6, fogo: 2.4, vela: 1.3, poste: 1.05, rebate: 1 };
/** q: com a lanterna acesa, a sombra dela e a do céu se revezam, uma por quadro. breu: 1 na noite, perto de 0 no sol; é quanto feixe, halo e névoa acesa aparecem no ar. */
export const RITMO = { q: 0, breu: 1 };
export class Luzes {
  constructor(raiz) {
    this.raiz = raiz; this.vagas = Array.from({ length: LUZES }, (_, i) => { const l = new T.PointLight('#ffffff', 0, 1, 2); l.position.set(0, -60, 0); raiz.add(l); return { i, l, id: null, f: 0, fonte: null, assinatura: '', fase: i * 1.7 }; });
    this.mapa = new Float32Array(ANG * LUZES * 4).fill(1); this.tex = new T.DataTexture(this.mapa, ANG, LUZES, T.RGBAFormat, T.FloatType); this.tex.wrapS = T.RepeatWrapping; this.tex.needsUpdate = true;
    const s = (this.lanterna = new T.SpotLight('#ffe9c4', 0, 20, 0.5, 0.6, 1.05)); s.castShadow = true; s.shadow.mapSize.set(1024, 1024); s.shadow.camera.near = 0.35; s.shadow.camera.far = 22; s.shadow.bias = -0.0016; s.shadow.normalBias = 0.03; s.shadow.autoUpdate = false; s.shadow.needsUpdate = true; s.position.set(0, -60, 0); raiz.add(s, s.target);
    this.passa = new Float32Array(W * W * 2); this.t = 0; this.claroes = []; this.pico = new Map(); this.pico2 = new Map(); this.tem = new Set(); this.versao = -1; this.ganho = 1;
  }
  ligar(sim) { this.sim = sim; U.uLuzTex.value = this.tex; const mudou = () => { for (const v of this.vagas) v.assinatura = ''; }; const e = sim.eventos; this.soltar = [e.em('objeto:mudou', ({ campos }) => { if ('aberta' in campos || 'quebrada' in campos || 'tabuas' in campos || 'cortina' in campos) mudou(); }), e.em('celula:mudou', mudou), e.em('tiro', (d) => this.clarear(d.x + (d.dx || 0) * 0.7, (d.y ?? 1.3) , d.z + (d.dz || 0) * 0.7, '#ffbe6a', 1.6, 9, 0.07)), e.em('explosao', (d) => this.clarear(d.x, (d.y || 0) + 0.7, d.z, '#ff8a3a', 7 + (d.forca ?? 0.6) * 7, 25, 0.95, { bola: true, k: d.k ?? 0 })), e.em('fogos', (d) => this.#fogos(d))]; }
  desligar() { for (const f of this.soltar || []) f(); this.soltar = null; this.sim = null; for (const v of this.vagas) { v.id = null; v.fonte = null; v.f = 0; v.l.intensity = 0; ULUZ.uLuzCor.value[v.i].set(0, 0, 0); } this.lanterna.intensity = 0; ULUZ.uLantPos.value.y = -99; this.claroes = []; this.pico.clear(); }
  /** Fogos da virada: o clarão vem do céu, do lado de onde estouraram, e colore a rua inteira. Dentro de casa chega fraco. */
  #fogos({ x, z, cor: c, grande }) { const j = this.sim.jogador, dx = x - j.x, dz = z - j.z, d = Math.hypot(dx, dz) || 1, q = Math.min(1, 16 / d), y = this.sim.mundo.altura(j.x, j.z, 0), dentro = !!this.sim.mundo.predio(j.x, j.z, j.k); if (j.k < 0) return; this.clarear(j.x + dx * q, (Number.isNaN(y) ? 0 : y) + 15, j.z + dz * q, c, (grande ? 14 : 9) * Math.max(0.3, 1.1 - d / 1800) * (dentro ? 0.16 : 1), 62, grande ? 1.25 : 0.8); }
  /** Clarão curto (tiro, explosão). */
  clarear(x, y, z, c, forca, alcance, dur, mais) { this.claroes.push({ id: `clarao${++this.n || (this.n = 1)}`, x, y, z, cor: c, forca, alcance, tipo: 'clarao', pisca: false, ate: this.t + dur, dur, ...mais }); }
  /** Quanto passa de luz por cada lado das células em volta (x0, z0 = canto). */
  #grade(cx, cz, k, y) {
    const m = this.sim.mundo, p = this.passa; const x0 = cx - R, z0 = cz - R; for (let z = 0; z < W; z++) for (let x = 0; x < W; x++) { const X = x0 + x, Z = z0 + z, i = (z * W + x) * 2; p[i] = this.#lado(m, X, Z, k, 1, y); p[i + 1] = this.#lado(m, X, Z, k, 2, y); } return [x0, z0];
  }
  /** Um lado de célula, olhado dos dois lados: andar de cima com vazio lá fora também barra a luz. */
  #lado(m, X, Z, k, l, y) { const a = this.#face(m, X, Z, k, l, y); return a <= 0 ? 0 : Math.min(a, this.#face(m, X + DX[l], Z + DZ[l], k, OPOSTO[l], y)); }
  #face(m, X, Z, k, l, y) {
    let q = k, base = m.altura(X, Z, k); if (base !== base) { q = m.camadaAbaixo(X, Z, y); if (q === null || q === undefined) return 1; base = m.altura(X, Z, q); } if (base > y + 0.4) return 0;
    const t = m.parede(X, Z, q, l); if (!t || base + PAREDES[t].alt < y - 0.15) return 1;
    if (t === PAREDE.porta || t === PAREDE.portao) { const o = m.abertura(X, Z, q, l); if (!o || o.aberta || o.quebrada) return 1; return o.tipo === 'porta_vidro' ? 0.7 : o.tipo === 'portao_ferro' ? 0.8 : 0; }
    if (t === PAREDE.janela) { const o = m.abertura(X, Z, q, l); if (o?.cortina) return 0.12; if ((o?.tabuas || 0) >= 1) return Math.max(0, 0.5 - o.tabuas * 0.14); if (o?.tipo === 'janela_madeira' && !o.aberta && !o.quebrada) return 0; return o?.tipo === 'basculante' ? 0.22 : 0.62; }
    if (t === PAREDE.cobogo) return 0.55; return PAREDES[t].ve ? (t === PAREDE.vidro ? 0.8 : 0.92) : 0;
  }
  #calcular(v) {
    const e = v.fonte, o = v.i * ANG * 4, mapa = this.mapa; const alta = v.alta; const cone = e.abertura || 0; const alc = Math.min(R - 1, e.alcance + 1); const m = this.sim.mundo;
    if (e.tipo === 'clarao' && !e.bola) { for (let a = 0; a < ANG; a++) { const i = o + a * 4; mapa[i] = 1e4; mapa[i + 1] = 1; mapa[i + 2] = 1e5; mapa[i + 3] = 1; } this.tex.needsUpdate = true; return; }
    const cx = Math.floor(e.x), cz = Math.floor(e.z); if (!alta) this.#grade(cx, cz, e.k ?? 0, e.y); const px = e.x - (cx - R), pz = e.z - (cz - R);
    for (let a = 0; a < ANG; a++) {
      const th = ((a + 0.5) / ANG) * Math.PI * 2, dx = Math.cos(th), dz = Math.sin(th); const i = o + a * 4; let g = 1; if (cone) { let d = Math.atan2(dx, dz) - (e.ang || 0); d = Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); g = 0.05 + 0.95 * Math.min(1, Math.max(0, (cone * 1.1 - d) / (cone * 0.45))); } let r = 1e4, b = 1e5, q = 1;
      let x = R, z = R; const ix = dx > 0 ? 1 : -1, iz = dz > 0 ? 1 : -1, tdx = Math.abs(1 / (dx || 1e-9)), tdz = Math.abs(1 / (dz || 1e-9)); let tx = (ix > 0 ? x + 1 - px : px - x) * tdx, tz = (iz > 0 ? z + 1 - pz : pz - z) * tdz, t = 0;
      while (t < alc) { const emX = tx < tz; t = emX ? tx : tz; if (t > alc) break; let f; if (alta) { const X = cx - R + x + (emX ? ix : 0), Z = cz - R + z + (emX ? 0 : iz); f = m.comodo(X, Z, 0) || m.altura(X, Z, 0) > e.y - 2.5 ? 0 : 1; } else f = emX ? this.passa[(z * W + (ix > 0 ? x : x - 1)) * 2] : this.passa[((iz > 0 ? z : z - 1) * W + x) * 2 + 1]; if (f < 1) { if (f <= 0) { r = t; break; } if (q === 1) b = t; q *= f; if (q < 0.04) { r = t; break; } } if (emX) { x += ix; tx += tdx; } else { z += iz; tz += tdz; } if (x < 1 || z < 1 || x >= W - 1 || z >= W - 1) break; }
      mapa[i] = r; mapa[i + 1] = g; mapa[i + 2] = b; mapa[i + 3] = q;
    }
    this.tex.needsUpdate = true;
  }
  /** centro: { x, y, z }; dentro: o jogador está em prédio. */
  quadro(dt, vista, dentro, visao) { U.uLuzTex.value = this.tex;
    const sim = this.sim; if (!sim) return; this.t += dt; RITMO.q++; const j = sim.jogador, m = sim.mundo, c = vista.centro; const lista = sim.energia.luzes(c.x, c.z, vista.raio + 5); this.claroes = this.claroes.filter((e) => e.ate > this.t); const pj = dentro ? m.predio(j.x, j.z, j.k) : null; let minha = null; const cand = (this.cand ??= []); cand.length = 0;
    const por = (e) => {
      if (e.tipo === 'lanterna' && !minha && e.dono === j) { minha = e; return; }
      const d = Math.hypot(e.x - c.x, e.z - c.z), dj = Math.hypot(e.x - j.x, e.z - j.z); let p = e.forca * Math.min(15, e.alcance) * (PESO[e.tipo] ?? (e.obj ? 1 : 2.4)) * (e.pisca ? 1.35 : 1) * (1 + 1.3 * Math.max(0, 1 - dj / 7)) / (1 + Math.max(0, d - 3) * 0.13); const ke = e.k ?? 0; if (ke !== j.k && e.tipo !== 'poste') { const pe = m.predio(Math.floor(e.x), Math.floor(e.z), ke); if (ke < 0 !== j.k < 0) p *= 0.04; else if (pe && pe === pj) p *= ke > j.k ? 0 : 0.1; else if (pe) p *= 0.6; } if (e.tipo !== 'poste' && e.tipo !== 'clarao' && visao && m.comodo(Math.floor(e.x), Math.floor(e.z), ke) && visao.ve(e.x, e.z, ke) < 0.05) p *= 0.45; if (e.dono === j) p += 900; /* sirene e pisca-pisca apagam e acendem: vale o mais forte dos últimos instantes, senão elas perdem a vaga a cada volta */ const pico = Math.max(p, (this.pico.get(e.id) ?? 0) * Math.exp(-dt * 0.9)); if (pico > 0.02) { novo.set(e.id, pico); cand.push([pico * (this.tem.has(e.id) ? 1.3 : 1), e]); }
    }; const novo = this.pico2; novo.clear(); this.tem.clear(); for (const v of this.vagas) if (v.id !== null && !v.sai) this.tem.add(v.id); for (const e of lista) por(e); for (const e of this.claroes) por(e); this.pico2 = this.pico; this.pico = novo; if (minha) this.#rebate(minha, j, dt, cand); cand.sort((a, b) => b[0] - a[0]);
    // Uma vaga fica de folga: quem chega já acende nela enquanto quem perdeu o lugar vai apagando. É isso que tira o estalo.
    const nomes = new Map(); let fixas = 0; for (const [, e] of cand) { if (e.tipo === 'clarao') { nomes.set(e.id, e); continue; } if (fixas < LUZES - 1) { fixas++; nomes.set(e.id, e); } }
    for (const v of this.vagas) { const e = v.id !== null ? nomes.get(v.id) : null; if (e) { v.fonte = e; nomes.delete(v.id); v.sai = false; } else if (v.id !== null) v.sai = true; }
    for (const e of nomes.values()) { let v = this.vagas.find((q) => q.id === null || (q.sai && q.f < 0.03)); if (!v && e.tipo === 'clarao') v = this.#aMaisFraca(); if (!v) { if (e.tipo === 'clarao') break; continue; } v.id = e.id; v.fonte = e; v.f = e.tipo === 'clarao' ? 1 : 0; v.sai = false; v.assinatura = ''; }
    /* Na ladeira a casa fica acima do pé do poste, e tudo que passa de três metros do pé recebia a luz sem sombra nenhuma, sala adentro. Com a pessoa dentro, a parede dali também vale. */ const hj = dentro ? m.altura(j.x, j.z, j.k) : NaN, casa = Number.isFinite(hj) ? hj + 3 : -1e4;
    const ceu = (this.ceuG ??= this.raiz.getObjectByName('ceu')); if (ceu) { this.hemi ??= ceu.children.find((o) => o.isHemisphereLight); this.sol ??= ceu.children.find((o) => o.isDirectionalLight); } this.ceuAgora = (this.hemi?.intensity ?? 1) / (this.hemi?.userData.k || 1); /* sem o reforço dos óculos de visão noturna */ this.claro = this.ceuAgora + (this.sol?.intensity ?? 0); RITMO.breu = Math.min(1, (ESCURO / Math.max(0.1, this.claro)) ** 1.7);
    let contas = 0; for (const v of this.vagas) {
      const e = v.fonte; if (v.id === null || !e) { v.l.intensity = 0; ULUZ.uLuzCor.value[v.i].set(0, 0, 0); continue; } v.f += ((v.sai ? 0 : 1) - v.f) * (1 - Math.exp(-(e.tipo === 'clarao' ? 60 : v.sai ? 7 : e.tipo === 'sirene' || e.dono === j ? 16 : 6) * dt)); if (v.sai && v.f < 0.02) { v.id = null; v.fonte = null; v.l.intensity = 0; ULUZ.uLuzCor.value[v.i].set(0, 0, 0); continue; }
      v.alta = e.tipo === 'poste' || e.y - (m.altura(e.x, e.z, e.k ?? 0) || 0) > 3.6; const as = `${m.versao}|${Math.round(e.x * 6)}|${Math.round(e.z * 6)}|${Math.round((e.ang || 0) * 24)}|${Math.round(e.alcance)}|${v.id}`; if (as !== v.assinatura && (contas < 2 || !v.assinatura)) { v.assinatura = as; contas++; this.#calcular(v); }
      let f = e.forca; const s = this.t + v.fase * 9; if (e.tipo === 'fogo') f *= 0.78 + 0.13 * Math.sin(s * 9.1) + 0.09 * Math.sin(s * 23.7 + 1) + 0.07 * Math.sin(s * 41 + 2); else if (e.tipo === 'vela') f *= 0.86 + 0.08 * Math.sin(s * 5.3) + 0.06 * Math.sin(s * 13.1 + 1); if (e.pisca && e.tipo !== 'fogo') { const q = Math.sin(s * 1.3) + Math.sin(s * 3.1 + 2) + Math.sin(s * 0.47); if (q > 0.9) f *= Math.sin(s * 47) * Math.sin(s * 31) > -0.1 ? 1 : 0.12; } if (e.tipo === 'clarao') { const u = Math.max(0, (e.ate - this.t) / e.dur); f *= e.bola ? Math.exp(-(1 - u) * 15) + 0.34 * u ** 1.4 * (0.85 + 0.15 * Math.sin(s * 37)) : u; }
      const alc = e.alcance * (e.tipo === 'poste' ? 1.35 : 1.2); const forte = e.tipo === 'poste' ? 430 : e.tipo === 'farol' ? 170 : e.tipo === 'lanterna' ? 70 : e.tipo === 'fogo' ? (e.modo ? 150 : e.obj ? 128 : 45) : e.tipo === 'vela' ? (e.modo === 'lampiao' ? 46 : e.modo ? 20 : 14) : e.tipo === 'clarao' ? 60 : e.tipo === 'rebate' ? 15 : e.id.startsWith?.('chao_') && e.tipo === 'lampada' ? 15 : 62; cor.set(e.cor); const l = v.l; l.color.copy(cor); l.distance = alc; const g = this.#contraODia(v, e, dt), macia = e.tipo === 'fogo' || e.tipo === 'vela'; /* chama clareia um volume, não um ponto: cai mais devagar com a distância e não estoura quem a segura */ l.decay = macia ? 1.25 : 2; f *= g; const I = f * v.f * forte * (macia ? 0.46 : 1) * this.ganho; l.intensity = I; const treme = e.tipo === 'fogo' ? 0.05 : e.tipo === 'vela' ? 0.015 : 0; const mao = e.dono && e.modo && e.tipo !== 'lanterna' ? pontaDaLuz(e.dono, e.lado, e.dono.maos?.[e.lado]?.tipo) : null; /* a chama acende onde a mão está; um pouco para fora, para o corpo não ficar estourado */ l.position.set((mao ? mao[0] + Math.sin(e.ang) * 0.95 : e.x) + Math.sin(s * 11) * treme, (mao ? Math.max(mao[1] + 0.35, e.y + (e.tipo === 'fogo' ? 0.45 : 0)) : e.y + (e.tipo === 'fogo' && e.obj ? 0.95 : 0)) /* a luz da fogueira sai do alto da labareda: rente ao chão ela não chegava a dois passos */ + Math.sin(s * 17) * treme, (mao ? mao[2] + Math.cos(e.ang) * 0.95 : e.z) + Math.cos(s * 13) * treme);
      const y0 = m.altura(e.x, e.z, e.k ?? 0); const base = Number.isNaN(y0) ? e.y - 2 : y0; U.uLuzInfo.value[v.i].set(e.x, e.z, v.alta ? Math.max(base + 2.95, casa) : (e.k ?? 0) > 0 ? base - 0.35 : base - 1.6, v.alta ? 1e3 : e.tipo === 'clarao' ? 900 : base + PE_DIREITO - 0.03 + (m.comodo(Math.floor(e.x), Math.floor(e.z), e.k ?? 0) ? 0 : 4)); ULUZ.uLuzPos.value[v.i].set(l.position.x, l.position.y, l.position.z, alc); ULUZ.uLuzCor.value[v.i].set(cor.r, cor.g, cor.b).multiplyScalar(f * v.f * (!e.abertura ? 1 : e.deChao || e.tipo === 'lanterna' ? 0.04 : 0.18)); /* facho não acende o ar atrás dele */
    }
    this.#lanternaDoJogador(minha, j, sim.alfa);
  }
  /** Quanto a luz do lugar engole esta lâmpada: 1 no escuro, quase nada no sol. A régua é a claridade que a cena está usando agora (céu + sol); dentro de casa conta só o que entra pela janela. */
  #contraODia(v, e, dt) {
    if (v.gd === undefined || v.gid !== v.id || (v.gt -= dt) <= 0) { const m = this.sim.mundo, x = Math.floor(e.x), z = Math.floor(e.z), k = e.k ?? 0, c = e.tipo === 'poste' ? null : m.comodo(x, z, k); let E = this.claro; if (c) { const b = Math.min(1, this.sim.energia.luz.deJanela(c, x + 0.5, z + 0.5)); E = Math.min(E, 0.8 + this.ceuAgora * (0.3 + 0.7 * (1 - (1 - b) ** 2.1))); } else if (k < 0) E = 1; v.gt = 0.3; v.galvo = Math.min(1, (ESCURO / Math.max(0.1, E)) ** 3.2); if (v.gd === undefined || v.gid !== v.id) { v.gid = v.id; v.gd = v.galvo; } }
    v.gd += (v.galvo - v.gd) * (1 - Math.exp(-3 * dt)); return e.tipo === 'clarao' || e.tipo === 'sirene' ? Math.sqrt(v.gd) : v.gd;
  }
  /** Clarão não espera vaga: toma a da luz que menos pesa na tela agora. */
  #aMaisFraca() { let m = null, q = Infinity; for (const v of this.vagas) { const e = v.fonte; if (!e || e.tipo === 'clarao' || e.dono === this.sim.jogador || e.tipo === 'rebate') continue; const p = v.f * (this.pico.get(v.id) ?? 0); if (p < q) { q = p; m = v; } } return m; }
  /** O feixe bate na parede (ou no chão) e devolve um pouco de luz macia em volta: é o que deixa ver o cômodo e a própria mão. */
  #rebate(e, j, dt, cand) {
    const m = this.sim.mundo, y = e.y, dx = Math.sin(e.ang), dz = Math.cos(e.ang), k = e.k ?? 0; let x = Math.floor(j.x), z = Math.floor(j.z), t = 0, d = 0; const ix = dx > 0 ? 1 : -1, iz = dz > 0 ? 1 : -1, ax = Math.abs(1 / (dx || 1e-9)), az = Math.abs(1 / (dz || 1e-9)); let tx = (ix > 0 ? x + 1 - j.x : j.x - x) * ax, tz = (iz > 0 ? z + 1 - j.z : j.z - z) * az;
    while (t < 9) { const emX = tx < tz; t = emX ? tx : tz; if (t >= 9) break; const f = emX ? this.#lado(m, ix > 0 ? x : x - 1, z, k, 1, y) : this.#lado(m, x, iz > 0 ? z : z - 1, k, 2, y); if (f < 0.5) { d = t; break; } if (emX) { x += ix; tx += ax; } else { z += iz; tz += az; } }
    const r = (this.reb ??= { id: 'rebate', tipo: 'rebate', x: 0, y: 0, z: 0, k: 0, cor: '', alcance: 6, forca: 0, d: 4, pisca: false }), alvo = d ? Math.max(0.35, d - 0.9) : 4.4, q = 1 - Math.exp(-dt * 11); r.d += (alvo - r.d) * q; r.f = (r.f ?? 0) + ((d ? 1.15 / (1 + d * 0.16) : 0.42) - (r.f ?? 0)) * q; r.x = j.x + dx * r.d; r.z = j.z + dz * r.d; r.y = y + (d ? 0.15 : -0.35); r.k = k; r.cor = e.cor; r.alcance = d ? 6.5 : 5; r.forca = r.f * e.forca; cand.push([1e3, r]);
  }
  #lanternaDoJogador(e, j, alfa) {
    const s = this.lanterna; if (!e) { if (s.intensity) { s.intensity = 0; this.acesa = false; } ULUZ.uLantPos.value.y = -99; return; } const x = j.xa + (j.x - j.xa) * alfa, z = j.za + (j.z - j.za) * alfa; let d = j.ang - j.anga; d = Math.atan2(Math.sin(d), Math.cos(d)); const a = j.anga + d * alfa, bal = Math.sin(this.t * 1.7) * 0.012; const dx = Math.sin(a + bal), dz = Math.cos(a + bal);
    const lat = e.lado === 'cabeca' ? 0 : e.lado === 'dir' ? -0.2 : 0.2, na = e.lado === 'cinto' ? 0.05 : e.lado === 'cabeca' ? 0.1 : 0.22; s.position.set(x + dx * 0.42 + dz * lat, e.y + na, z + dz * 0.42 - dx * lat); s.target.position.set(x + dx * 9, e.y - (e.lado === 'cinto' ? 0.8 : 0.95), z + dz * 9); s.target.updateMatrixWorld(); s.color.set(e.cor || '#ffe9c4'); s.distance = e.alcance * 1.5; s.shadow.camera.far = s.distance; s.angle = Math.min(1.1, (e.abertura || 0.45) * 1.1); const p = e.pisca && Math.sin(this.t * 41) * Math.sin(this.t * 7.3) > 0.35 ? 0.2 : 1; const dia = this.#contraODia(this.vl ??= {}, e, 1 / 60); s.intensity = 128 * e.forca * p * dia; s.shadow.needsUpdate = RITMO.q % 2 === 1 || !this.acesa; this.acesa = true; ULUZ.uLantPos.value.set(s.position.x, s.position.y, s.position.z, s.distance * 0.75); ULUZ.uLantDir.value.set(dx, dz, s.angle, 0.85 * e.forca * p * dia);
  }
}
