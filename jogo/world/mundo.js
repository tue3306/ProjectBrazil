// O mundo carregado: guarda setores perto do jogador, responde perguntas de espaço e lembra só o que mudou.
import { TAM, BLOCO, DEGRAU, DX, DZ, OPOSTO, PAREDES, PAREDE, K_MIN, K_MAX, LARGURA, ALTURA_MAPA, PE_DIREITO } from './tabelas.js';
export const NADA = -99;
const CARREGA = 112, DESCARREGA = 176;
const FRACA = PAREDES.map((p) => ['tabuas', 'zinco', 'cerca', 'muro', 'grade', 'parede'].includes(p.nome));   // podem ter objeto de parede levantada
const PORTA = PAREDE.porta, PORTAO = PAREDE.portao, JANELA = PAREDE.janela;
const ch = (x, z, k) => (x + z * 8192) * 16 + (k - K_MIN);

const CARRO = 8; // passos a mais para contornar um carro parado: rodeia se der, espreme-se se não der
/** As camadas de um setor em listas lado a lado: quem anda pelo mapa lê muito, e procurar por número de camada custa. Refaz sozinho quando nasce uma camada nova. */
function enfileirar(s) { return (s.filas = { ks: s.ks, alt: s.ks.map((k) => s.camadas[k].altura), par: s.ks.map((k) => s.camadas[k].parede), sol: s.ks.map((k) => s.solido[k]) }); }
export class Mundo {
  /** gerador: { agora(sx, sz) → setor, pedir?(sx, sz) → Promise<setor> }. Sem pedir, tudo é na hora (testes). */
  constructor({ dados, eventos, gerador, agora = () => 0 }) {
    Object.assign(this, { dados, eventos, gerador, agora });
    this.setores = new Map(); this.pedidos = new Map(); this.objetos = new Map(); this.celulas = new Map();
    this.diferencas = {};      // "bx_bz" → { visto, objetos: { id: objeto | null }, celulas: { "x,z,k": {...} } }
    this.versao = 0;           // muda quando algo que afeta caminho muda
    this.anotado = 0; this.trechos = []; this.trechosDe = 0; // onde cada versão mexeu: ver mexeu() e mudancasDesde()
    this.custo = 0; this.vao = null; this.ultimoId = 0; /** quem anda agora está agachado: a passagem baixa (setor.furos) deixa passar */ this.baixo = false;
    this.ocupacao = null; this.tapume = null; // células tomadas por veículo parado e por lataria alta (x + z * 8192 → camada); quem preenche é actors/veiculos.js
  }
  /** Conta uma mudança que afeta caminho. Com retângulo (células, pontas inclusas) quem guarda caminho refaz só ali; sem ele, nada que barre passagem mudou. */
  mexeu(x0, z0, x1 = x0, z1 = z0) {
    if (this.anotado !== this.versao) { this.trechos.length = 0; this.trechosDe = this.versao; } this.anotado = ++this.versao; if (x0 === undefined) return;
    this.trechos.push({ v: this.versao, x0, z0, x1, z1 }); if (this.trechos.length > 96) this.trechosDe = this.trechos.splice(0, 32)[31].v;
  }
  /** Os trechos mexidos depois da versão v, ou null se não dá para saber (faz tempo demais, ou alguém somou a versão por fora). */
  mudancasDesde(v) { return this.anotado !== this.versao || v < this.trechosDe ? null : this.trechos.filter((t) => t.v > v); }
  #mexeuEm(o) { if (o.lado === undefined && !this.dados.moveis[o.tipo]?.solido) return this.mexeu(); const [w, d] = this.tamanho(o); this.mexeu(o.x, o.z, o.x + w - 1, o.z + d - 1); }
  // ---- setores -------------------------------------------------------------------------------------------------
  setor(x, z) { return this.setores.get(((x / TAM) | 0) * 1000 + ((z / TAM) | 0)); }
  pronto(x, z) { return x >= 0 && z >= 0 && !!this.setor(x, z); }
  /** Carrega o que está perto e solta o que ficou longe. Com pedir, os setores chegam depois. */
  aoRedor(x, z) {
    for (let sz = Math.max(0, ((z - CARREGA) / TAM) | 0); sz <= Math.min(ALTURA_MAPA / TAM - 1, ((z + CARREGA) / TAM) | 0); sz++)
      for (let sx = Math.max(0, ((x - CARREGA) / TAM) | 0); sx <= Math.min(LARGURA / TAM - 1, ((x + CARREGA) / TAM) | 0); sx++) this.pedir(sx, sz);
    for (const [c, s] of this.setores) {
      const dx = Math.max(s.x0 - x, 0, x - s.x0 - TAM), dz = Math.max(s.z0 - z, 0, z - s.z0 - TAM);
      if (Math.max(dx, dz) > DESCARREGA) this.soltar(c, s);
    }
  }
  pedir(sx, sz) {
    const c = sx * 1000 + sz; if (this.setores.has(c)) return null; if (this.pedidos.has(c)) return this.pedidos.get(c);
    if (!this.gerador.pedir) { this.instalar(this.gerador.agora(sx, sz)); return null; }
    const p = this.gerador.pedir(sx, sz).then((s) => { this.pedidos.delete(c); this.instalar(s); }, (e) => { this.pedidos.delete(c); console.error('Falha ao gerar setor', sx, sz, e); });
    this.pedidos.set(c, p); return p;
  }
  async esperar(x, z) { this.aoRedor(x, z); await Promise.all(this.pedidos.values()); }
  instalar(cru) {
    const c = cru.sx * 1000 + cru.sz; if (this.setores.has(c)) return;
    const s = { ...cru, x0: cru.sx * TAM, z0: cru.sz * TAM, ks: Object.keys(cru.camadas).map(Number).sort((a, b) => a - b), solido: {}, ids: new Set() };
    for (const p of s.predios) p.setor = c; for (const m of s.comodos) if (m) m.setor = c;
    this.setores.set(c, s); for (const k of s.ks) s.solido[k] = new Uint8Array(TAM * TAM);
    const mudancas = new Map(); let visto = -1;
    for (let bz = 0; bz < 4; bz++) for (let bx = 0; bx < 4; bx++) { const d = this.diferencas[`${s.sx * 4 + bx}_${s.sz * 4 + bz}`]; if (!d) continue; visto = Math.max(visto, d.visto ?? -1); for (const [id, o] of Object.entries(d.objetos || {})) mudancas.set(id, o); for (const [cel, m] of Object.entries(d.celulas || {})) { const [x, z, k] = cel.split(',').map(Number); this.#aplicar(s, x, z, k, m); } }
    for (const o of s.objetos) if (!mudancas.has(o.id)) this.#entrar(o, s);
    for (const [, o] of mudancas) if (o) this.#entrar({ ...o }, s);
    s.objetos = null; this.mexeu(s.x0, s.z0, s.x0 + TAM - 1, s.z0 + TAM - 1);
    this.eventos.emitir('setor:entrou', { setor: s, minutosFora: visto < 0 ? 0 : Math.max(0, this.agora() - visto) });
  }
  soltar(c, s) {
    this.eventos.emitir('setor:saindo', { setor: s });
    for (let bz = 0; bz < 4; bz++) for (let bx = 0; bx < 4; bx++) { const d = this.diferencas[`${s.sx * 4 + bx}_${s.sz * 4 + bz}`]; if (d) d.visto = this.agora(); }
    for (const id of s.ids) { const o = this.objetos.get(id); if (o) this.#sair(o, s); }
    this.setores.delete(c); this.mexeu(s.x0, s.z0, s.x0 + TAM - 1, s.z0 + TAM - 1); this.eventos.emitir('setor:saiu', { setor: s });
  }
  diferenca(x, z) { return (this.diferencas[`${(x / BLOCO) | 0}_${(z / BLOCO) | 0}`] ??= { visto: this.agora(), objetos: {}, celulas: {} }); }
  // ---- objetos -------------------------------------------------------------------------------------------------
  tamanho(o) { const m = this.dados.moveis[o.tipo]; if (!m || o.lado !== undefined) return [1, 1]; return o.r % 2 ? [m.tam[1], m.tam[0]] : m.tam; }
  #entrar(o, s = this.setor(o.x, o.z)) {
    this.objetos.set(o.id, o); s?.ids.add(o.id); const [w, d] = this.tamanho(o); const m = this.dados.moveis[o.tipo];
    for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) { const c = ch(o.x + a, o.z + b, o.k); let l = this.celulas.get(c); if (!l) this.celulas.set(c, (l = [])); l.push(o); }
    if (m?.solido && o.lado === undefined) this.#pintarSolido(o, w, d);
  }
  #sair(o, s = this.setor(o.x, o.z)) {
    this.objetos.delete(o.id); s?.ids.delete(o.id); const [w, d] = this.tamanho(o);
    for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) { const c = ch(o.x + a, o.z + b, o.k); const l = this.celulas.get(c); if (!l) continue; const i = l.indexOf(o); if (i >= 0) l.splice(i, 1); if (!l.length) this.celulas.delete(c); }
    this.#pintarSolido(o, w, d);
  }
  #pintarSolido(o, w, d) { for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) { const x = o.x + a, z = o.z + b, s = this.setor(x, z), v = s?.solido[o.k]; if (!v) continue; let n = 0; for (const p of this.celulas.get(ch(x, z, o.k)) || []) { const m = this.dados.moveis[p.tipo]; if (p.lado === undefined && m?.solido && !p.atravessa) n = Math.max(n, m.alto > 1.4 && !m.vaza ? 2 : 1); } v[(z - s.z0) * TAM + x - s.x0] = n; } }
  /** Põe um objeto novo no mundo. Devolve o objeto com id. */
  por(o) { if (!this.dados.moveis[o.tipo]) throw new Error(`Não existe em moveis.json: ${o.tipo}`); const novo = { r: 0, k: 0, ...o, id: o.id || `n${this.agora().toFixed(0)}_${++this.ultimoId}` }; this.#entrar(novo); this.diferenca(novo.x, novo.z).objetos[novo.id] = novo; this.#mexeuEm(novo); this.eventos.emitir('objeto:novo', { obj: novo }); return novo; }
  tirar(o) { if (!this.objetos.has(o.id)) return; this.#sair(o); const d = this.diferenca(o.x, o.z).objetos; if (o.id[0] === 'n') delete d[o.id]; else d[o.id] = null; this.#mexeuEm(o); this.eventos.emitir('objeto:saiu', { obj: o }); }
  /** Única forma de mudar um objeto: grava a diferença e avisa todo mundo. */
  mudar(o, campos) { Object.assign(o, campos); this.diferenca(o.x, o.z).objetos[o.id] = o; if ('aberta' in campos || 'quebrada' in campos || 'tabuas' in campos || 'trancada' in campos || 'atravessa' in campos) { this.#mexeuEm(o); if ('atravessa' in campos) this.#pintarSolido(o, ...this.tamanho(o)); } this.eventos.emitir('objeto:mudou', { obj: o, campos }); }
  objetosEm(x, z, k) { return this.celulas.get(ch(x, z, k)) || VAZIO; }
  /** Objetos com alguma célula a até raio metros. k opcional. */
  objetosPerto(x, z, raio, k) { const achados = new Set(); const a0 = Math.floor(x - raio), a1 = Math.floor(x + raio), b0 = Math.floor(z - raio), b1 = Math.floor(z + raio), k0 = k ?? K_MIN, k1 = k ?? K_MAX; for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) { if ((a + 0.5 - x) ** 2 + (b + 0.5 - z) ** 2 > (raio + 0.5) ** 2) continue; for (let q = k0; q <= k1; q++) { const l = this.celulas.get(ch(a, b, q)); if (l) for (const o of l) achados.add(o); } } return [...achados]; }
  /** Centro do objeto, com a altura do piso. */
  centro(o) { if (o.lado !== undefined) return { x: o.x + 0.5 + DX[o.lado] * 0.5, z: o.z + 0.5 + DZ[o.lado] * 0.5, y: this.altura(o.x, o.z, o.k), k: o.k }; const [w, d] = this.tamanho(o); return { x: o.x + w / 2, z: o.z + d / 2, y: this.altura(o.x, o.z, o.k), k: o.k }; }
  // ---- células -------------------------------------------------------------------------------------------------
  altura(x, z, k) { x = Math.floor(x); z = Math.floor(z); const s = this.setor(x, z), c = s?.camadas[k]; return c ? c.altura[(z - s.z0) * TAM + x - s.x0] : NaN; }
  piso(x, z, k) { x = Math.floor(x); z = Math.floor(z); const s = this.setor(x, z), c = s?.camadas[k]; return c ? c.piso[(z - s.z0) * TAM + x - s.x0] : 0; }
  parede(x, z, k, lado) { const s = this.setor(x, z), c = s?.camadas[k]; return c ? (c.parede[(z - s.z0) * TAM + x - s.x0] >> (lado * 4)) & 15 : 0; }
  solido(x, z, k) { const s = this.setor(x, z), v = s?.solido[k]; return v ? v[(z - s.z0) * TAM + x - s.x0] : 0; }
  /** Cômodo em que o ponto está, ou null ao ar livre. */
  comodo(x, z, k) { x = Math.floor(x); z = Math.floor(z); const s = this.setor(x, z), c = s?.camadas[k]; return c ? s.comodos[c.comodo[(z - s.z0) * TAM + x - s.x0]] : null; }
  predio(x, z, k) { const c = this.comodo(x, z, k); return c ? this.setores.get(c.setor).predios[c.predio] : null; }
  /** Há piso ou telhado por cima? */
  coberto(x, z, k) { x = Math.floor(x); z = Math.floor(z); const s = this.setor(x, z); if (!s) return false; const i = (z - s.z0) * TAM + x - s.x0, h = s.camadas[k]?.altura[i]; if (s.camadas[k]?.comodo[i]) return true; for (const q of s.ks) { const a = s.camadas[q].altura[i]; if (a > h + 1.8) return true; } return false; }
  /** Camada cujo piso está mais perto da altura h, até tol metros. */
  camadaPerto(x, z, h, tol = DEGRAU) { const s = this.setor(x, z); if (!s || x < 0 || z < 0) return NADA; const f = s.filas?.ks === s.ks ? s.filas : enfileirar(s), i = (z - s.z0) * TAM + x - s.x0, { ks, alt } = f; let melhor = NADA, dif = tol + 1e-4; for (let q = 0; q < ks.length; q++) { const d = Math.abs(alt[q][i] - h); if (d < dif) { dif = d; melhor = ks[q]; } } return melhor; }
  /** Primeiro piso abaixo da altura h. */
  camadaAbaixo(x, z, h) { x = Math.floor(x); z = Math.floor(z); const s = this.setor(x, z); if (!s) return NADA; const i = (z - s.z0) * TAM + x - s.x0; let melhor = NADA, alto = -1e9; for (const k of s.ks) { const a = s.camadas[k].altura[i]; if (a <= h + 0.05 && a > alto) { alto = a; melhor = k; } } return melhor; }
  /** Altura sem quina: mistura com as células vizinhas alcançáveis (rampas e escadas ficam lisas). */
  alturaSuave(x, z, k) {
    const cx = Math.floor(x), cz = Math.floor(z), h = this.altura(cx, cz, k); if (Number.isNaN(h)) return h;
    const fx = x - cx - 0.5, fz = z - cz - 0.5, ix = fx > 0 ? 1 : -1, iz = fz > 0 ? 1 : -1; const v = (a, b) => { const q = this.camadaPerto(a, b, h); return q === NADA ? h : this.altura(a, b, q); };
    const a = v(cx + ix, cz), b = v(cx, cz + iz), c = v(cx + ix, cz + iz), u = Math.abs(fx), w = Math.abs(fz); return h * (1 - u) * (1 - w) + a * u * (1 - w) + b * (1 - u) * w + c * u * w;
  }
  #aplicar(s, x, z, k, m) { const c = s.camadas[k]; if (!c) return; const i = (z - s.z0) * TAM + x - s.x0; if (m.altura !== undefined) c.altura[i] = m.altura ?? NaN; if (m.piso !== undefined) c.piso[i] = m.piso; if (m.parede !== undefined) c.parede[i] = m.parede; if (m.acab !== undefined) c.acab[i] = m.acab; if (m.comodo !== undefined) c.comodo[i] = m.comodo; }
  /** Muda uma célula (obra, parede quebrada). campos: altura (null = sem piso), piso, parede (16 bits), acab, comodo. */
  mudarCelula(x, z, k, campos) {
    const s = this.setor(x, z); if (!s) return; if (!s.camadas[k]) this.#novaCamada(s, k);
    this.#aplicar(s, x, z, k, campos); const d = this.diferenca(x, z); d.celulas[`${x},${z},${k}`] = { ...d.celulas[`${x},${z},${k}`], ...campos }; this.mexeu(x, z);
    this.eventos.emitir('celula:mudou', { x, z, k, campos });
  }
  #novaCamada(s, k) { const m = Object.values(s.camadas)[0]; s.camadas[k] = { altura: new Float32Array(m.altura.length).fill(NaN), piso: new Uint8Array(m.piso.length), parede: new Uint16Array(m.parede.length), acab: new Uint8Array(m.acab.length), comodo: new Uint16Array(m.comodo.length) }; s.solido[k] = new Uint8Array(TAM * TAM); s.ks = [...s.ks, k].sort((a, b) => a - b); }
  mudarParede(x, z, k, lado, tipo) { const s = this.setor(x, z), v = s?.camadas[k]?.parede[(z - s.z0) * TAM + x - s.x0] ?? 0; this.mudarCelula(x, z, k, { parede: (v & ~(15 << (lado * 4))) | (PAREDE[tipo] << (lado * 4)) }); }
  /** Porta, janela ou portão naquele lado da célula, visto dos dois lados. */
  abertura(x, z, k, lado) {
    for (const o of this.objetosEm(x, z, k)) if (o.lado === lado) return o;
    const xn = x + DX[lado], zn = z + DZ[lado], kn = this.camadaPerto(xn, zn, this.altura(x, z, k)); if (kn === NADA) return null;
    for (const o of this.objetosEm(xn, zn, kn)) if (o.lado === OPOSTO[lado]) return o; return null;
  }
  // ---- passagem ------------------------------------------------------------------------------------------------
  /** Dá para ir da célula para o lado? Devolve a camada de chegada ou NADA. Depois da chamada: this.custo (extra) e this.vao (objeto no caminho).
      quem: 'corpo' (porta fechada para) | 'gente' (abre porta destrancada) | 'serenado' (arrebenta porta, janela e móvel, com custo) */
  passo(x, z, k, lado, quem = 'corpo') {
    // É a conta mais repetida do jogo (campos de direção, caminhos, som): lê direto das filas do setor, sem procurar a camada pelo nome a cada leitura.
    this.custo = 0; this.vao = null; const s = this.setor(x, z); if (!s) return NADA; const f = s.filas?.ks === s.ks ? s.filas : enfileirar(s), q = f.ks.indexOf(k); if (q < 0) return NADA; const i = (z - s.z0) * TAM + x - s.x0, h = f.alt[q][i], xn = x + DX[lado], zn = z + DZ[lado]; if (xn < 0 || zn < 0) return NADA;
    const sn = xn >= s.x0 && zn >= s.z0 && xn < s.x0 + TAM && zn < s.z0 + TAM ? s : this.setor(xn, zn); if (!sn) return NADA; const g = sn === s ? f : sn.filas?.ks === sn.ks ? sn.filas : enfileirar(sn), j = (zn - sn.z0) * TAM + xn - sn.x0; let qn = -1, dif = DEGRAU + 1e-4; for (let a = 0; a < g.alt.length; a++) { const d = Math.abs(g.alt[a][j] - h); if (d < dif) { dif = d; qn = a; } } if (qn < 0) return NADA;
    const kn = g.ks[qn], t1 = (f.par[q][i] >> (lado * 4)) & 15, t2 = (g.par[qn][j] >> (OPOSTO[lado] * 4)) & 15;
    if ((t1 || t2) && !this.#cruza(t1, x, z, k, lado, quem)) return NADA; if (t2 && !this.#cruza(t2, x, z, k, lado, quem)) return NADA;
    if (g.sol[qn][j]) { if (quem !== 'serenado') { for (const o of this.objetosEm(xn, zn, kn)) if (o.lado === undefined && this.dados.moveis[o.tipo].solido) this.vao = o; return NADA; } let alvo = null; for (const o of this.objetosEm(xn, zn, kn)) if (o.lado === undefined && this.dados.moveis[o.tipo].solido) { if (!this.dados.moveis[o.tipo].quebra) return NADA; alvo = o; } if (!this.vao || this.vao.quebrada) this.vao = alvo; this.custo += 14; }
    if (this.ocupacao !== null && this.ocupacao.size && this.ocupacao.get(xn + zn * 8192) === kn) this.custo += CARRO; return kn;
  }
  #cruza(t, x, z, k, lado, quem) {
    if (!t) return true; const p = PAREDES[t];
    if (t === PORTA || t === PORTAO) { const o = this.abertura(x, z, k, lado); if (!o || ((o.quebrada || o.aberta) && !o.tabuas && !o.chapa)) return true; this.vao = o; if (quem === 'corpo') return false; if (quem === 'gente') { if (o.trancada || o.tabuas || o.quebrada) return false; this.custo += 1; return true; } this.custo += 8 + (o.tabuas || 0) * 3; return true; }
    if (t === JANELA && quem === 'serenado') { const o = this.abertura(x, z, k, lado); if (o?.grade) return false; this.vao = o; this.custo += (o?.quebrada ? 6 : 12) + (o?.tabuas || 0) * 3; return true; }
    if (p.anda) return true; if (p.pula && p.alt <= 1.3 && quem === 'serenado') { this.custo += 5; return true; }
    if (quem !== 'gente' && FRACA[t]) { const o = this.paredeFeita(x, z, k, lado); if (o) { this.vao = o; if (quem === 'serenado' && !o.forte) { this.custo += Math.min(58, 14 + ((o.vida ?? 200) / 20 | 0)); return true; } } }
    if (k === 0 && (quem !== 'corpo' || this.baixo)) { const s = this.setor(x, z); if (s.furos?.has(((z - s.z0) * TAM + x - s.x0) * 4 + lado)) { if (quem !== 'corpo') this.custo += 6; return true; } } /* buraco no pé do muro, manilha, tábua solta: gente e serenado se abaixam, o jogador tem de querer */
    return false;
  }
  /** Parede levantada (objeto com a marca 'parede') naquele lado da célula, visto dos dois lados. */
  paredeFeita(x, z, k, lado) {
    for (const o of this.objetosEm(x, z, k)) if (o.lado === lado && o.tipo === 'parede_erguida') return o;
    const xn = x + DX[lado], zn = z + DZ[lado], kn = this.camadaPerto(xn, zn, this.altura(x, z, k)); if (kn === NADA) return null;
    for (const o of this.objetosEm(xn, zn, kn)) if (o.lado === OPOSTO[lado] && o.tipo === 'parede_erguida') return o; return null;
  }
  /** Anda com colisão. a: { x, z, k, r? }. Desliza nas paredes. op.cair: aceita sair da beirada. Preenche a.bateu quando para em algo. */
  mover(a, dx, dz, op = {}) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)) / 0.2)); a.bateu = null; const x0 = a.x, z0 = a.z;
    for (let i = 0; i < n; i++) { if (dx) this.#eixo(a, dx / n, true, op); if (dz) this.#eixo(a, dz / n, false, op); if (a.caindo) break; }
    return Math.hypot(a.x - x0, a.z - z0);
  }
  #eixo(a, d, emX, op) {
    const r = a.r || 0.28, quem = op.quem || 'corpo'; const p = emX ? a.x : a.z, q = emX ? a.z : a.x; const c = Math.floor(p), novo = p + d, alvo = Math.floor(novo + Math.sign(d) * r); let destino = novo; const lado = emX ? (d > 0 ? 1 : 3) : (d > 0 ? 2 : 0);
    const qc = Math.floor(q); let kn = a.k;
    if (alvo !== c) {
      kn = emX ? this.passo(c, qc, a.k, lado, quem) : this.passo(qc, c, a.k, lado, quem);
      if (kn === NADA) {
        const vao = this.vao; const cx = emX ? alvo : qc, cz = emX ? qc : alvo;
        if (op.cair && !vao) { const kb = this.beirada(emX ? c : qc, emX ? qc : c, a.k, lado); if (kb !== NADA) { if (Math.floor(novo) === alvo) { a.k = kb; a.caindo = true; } if (emX) a.x = novo; else a.z = novo; return; } }
        destino = d > 0 ? alvo - r - 0.001 : alvo + 1 + r + 0.001; a.bateu = { x: cx, z: cz, lado, obj: vao };
      } else for (const s of [-1, 1]) {
        const qv = Math.floor(q + s * r * 0.9); if (qv === qc) continue; const l2 = emX ? (s > 0 ? 2 : 0) : (s > 0 ? 1 : 3);
        const kv = emX ? this.passo(c, qv - s, a.k, l2, quem) : this.passo(qv - s, c, a.k, l2, quem); if (kv === NADA) continue;
        const livre = (emX ? this.passo(c, qv, kv, lado, quem) : this.passo(qv, c, kv, lado, quem)) !== NADA && (emX ? this.passo(alvo, qc, kn, l2, quem) : this.passo(qc, alvo, kn, l2, quem)) !== NADA;
        if (!livre) { destino = d > 0 ? Math.min(destino, alvo - r - 0.001) : Math.max(destino, alvo + 1 + r + 0.001); if (d > 0 ? destino < p : destino > p) destino = p; const falta = s > 0 ? q + r * 0.9 - qv + 0.002 : qv + 1 - (q - r * 0.9) + 0.002; const nudge = -s * Math.min(Math.abs(d) * 0.8, Math.max(0, falta)); if (emX) a.z += nudge; else a.x += nudge; if (falta <= Math.abs(d) * 0.8) destino = novo; break; }
      }
    }
    if (emX) a.x = destino; else a.z = destino; const cel = Math.floor(destino); if (cel !== c) { const k = kn !== NADA && cel === alvo ? kn : this.camadaPerto(Math.floor(a.x), Math.floor(a.z), this.altura(emX ? c : a.x, emX ? a.z : c, a.k)); if (k !== NADA) a.k = k; }
  }
  /** Beirada livre para cair daquele lado: devolve a camada de baixo ou NADA (parede, guarda-corpo ou chão no mesmo nível). */
  beirada(x, z, k, lado) {
    const h = this.altura(x, z, k), xn = x + DX[lado], zn = z + DZ[lado]; if (this.camadaPerto(xn, zn, h) !== NADA || !PAREDES[this.parede(x, z, k, lado)].anda) return NADA;
    const kb = this.camadaAbaixo(xn, zn, h); if (kb === NADA || this.solido(xn, zn, kb)) return NADA; const p = PAREDES[this.parede(xn, zn, kb, OPOSTO[lado])]; return !p.anda && h - this.altura(xn, zn, kb) < p.alt ? NADA : kb;
  }
  // ---- visão ---------------------------------------------------------------------------------------------------
  /** Linha reta livre entre dois pontos com altura do olho. Paredes, portas fechadas, lajes, morro e móvel alto tampam. */
  ve(ax, az, ay, bx, bz, by) {
    let x = Math.floor(ax), z = Math.floor(az); const x1 = Math.floor(bx), z1 = Math.floor(bz), dx = bx - ax, dz = bz - az; const ix = Math.sign(dx), iz = Math.sign(dz); const tdx = ix ? Math.abs(1 / dx) : Infinity, tdz = iz ? Math.abs(1 / dz) : Infinity; let tx = ix ? (ix > 0 ? x + 1 - ax : ax - x) * tdx : Infinity, tz = iz ? (iz > 0 ? z + 1 - az : az - z) * tdz : Infinity;
    let kA = this.camadaAbaixo(x, z, ay); if (kA === NADA) return false;
    for (let n = 0; n < 400; n++) {
      if (x === x1 && z === z1) return kA === this.camadaAbaixo(x, z, by);
      const t = Math.min(tx, tz); if (t > 1) return true; const y = ay + (by - ay) * t; const kS = this.camadaAbaixo(x, z, y); if (kS !== kA) return false; const lado = tx < tz ? (ix > 0 ? 1 : 3) : (iz > 0 ? 2 : 0); const xn = x + (tx < tz ? ix : 0), zn = z + (tx < tz ? 0 : iz); const kB = this.camadaAbaixo(xn, zn, y); if (kB === NADA) return false;
      if (this.#tampa(x, z, kA, lado, y) || this.#tampa(xn, zn, kB, OPOSTO[lado], y)) return false;
      if (tx < tz) tx += tdx; else tz += tdz; x = xn; z = zn; kA = kB; if ((x !== x1 || z !== z1) && (this.solido(x, z, kA) === 2 || (this.tapume !== null && this.tapume.get(x + z * 8192) === kA)) && y - this.altura(x, z, kA) < 1.9) return false;
    }
    return false;
  }
  #tampa(x, z, k, lado, y) { const t = this.parede(x, z, k, lado); if (!t) return false; const p = PAREDES[t]; if (y - this.altura(x, z, k) >= p.alt) return false; if (t === PORTA || t === JANELA) { const o = this.abertura(x, z, k, lado); if (!o) return false; if (t === PORTA) return !o.quebrada && !o.aberta; return !!o.cortina || (o.tabuas || 0) >= 3; } return !p.ve; }
  // ---- salvar --------------------------------------------------------------------------------------------------
  salvar() { for (const s of this.setores.values()) for (let bz = 0; bz < 4; bz++) for (let bx = 0; bx < 4; bx++) { const d = this.diferencas[`${s.sx * 4 + bx}_${s.sz * 4 + bz}`]; if (d) d.visto = this.agora(); } return { ultimoId: this.ultimoId, blocos: this.diferencas }; }
  carregar(d) { this.ultimoId = d.ultimoId || 0; this.diferencas = d.blocos || {}; }
}
const VAZIO = Object.freeze([]);
export { PE_DIREITO, BLOCO };
