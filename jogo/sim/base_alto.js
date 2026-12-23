// Subir e descer: escada de mão, ponto de apoio, tábua entre lajes, torre de vigia e casa na árvore.
import { t } from '../core/texto.js';
import { limitar } from '../core/contas.js';
import { PISO, PISOS } from '../world/tabelas.js';
import { movel, marca, existe, perto, pertoDe, frase, barulho, soltar, agir, registrar, chave, DX, DZ, OPOSTO, PAREDES, PAREDE, NADA } from './base_util.js';

export class Alto {
  constructor(dono) { this.dono = dono; this.sim = dono.sim; }
  get S() { return this.sim.dados['balance/base'].subir; }

  /** O lugar de cima que se alcança desta célula: laje, plataforma ou telhado vizinho, ou o vão logo acima. { x, z, k, sobe, porta } ou null. */
  chegada(x, z, k) {
    const m = this.sim.mundo, S = this.S, h = m.altura(x, z, k); if (Number.isNaN(h)) return null; let melhor = null;
    const olha = (a, b, lado) => { const s = m.setor(a, b); if (!s) return; for (const q of s.ks) { const y = m.altura(a, b, q), sobe = y - h; if (!(sobe > S.min_m && sobe <= S.max_m)) continue; let porta = null; if (lado >= 0) { const p = m.parede(a, b, q, OPOSTO[lado]); if (p) { if (PAREDES[p].nome === 'portao' || PAREDES[p].nome === 'porta') porta = m.abertura(a, b, q, OPOSTO[lado]); else if (!PAREDES[p].anda && !PAREDES[p].pula) continue; } if (this.tapado(x, z, h, y)) continue; } if (m.solido(a, b, q)) continue; if (!melhor || sobe < melhor.sobe - 0.01) melhor = { x: a, z: b, k: q, sobe, porta }; } };
    for (let l = 0; l < 4; l++) olha(x + DX[l], z + DZ[l], l); return melhor;
  }
  /** Há piso no meio do caminho, na mesma célula? */
  tapado(x, z, de, ate) { const s = this.sim.mundo.setor(x, z); if (!s) return true; for (const q of s.ks) { const y = this.sim.mundo.altura(x, z, q); if (y > de + 1 && y <= ate + 1.2) return true; } return false; }
  escada(o) { return existe(this.sim, o) && marca(this.sim, o, 'subir'); }
  emCima(o) { const j = this.sim.jogador; return j.k > o.k; }
  motivoEscada(o) {
    const { sim } = this; if (!this.escada(o)) return t('base.motivo.nada'); const c = this.chegada(o.x, o.z, o.k); if (!c) return t('base.motivo.sem_chegada'); if (o.quebrada) return t('motivo.quebrada'); const j = sim.jogador;
    if (this.emCima(o)) { if (Math.hypot(j.x - c.x - 0.5, j.z - c.z - 0.5) > this.S.alcance_m || j.k !== c.k) return t('motivo.longe'); return this.passagem(c); }
    if (!perto(sim, o)) return t('motivo.longe'); if (o.recolhida) return t('base.motivo.escada_recolhida'); return this.passagem(c);
  }
  passagem(c) { const p = c.porta; if (p && !p.quebrada && !p.aberta && (p.trancada || p.tabuas) && !this.sim.portas.temChave(p) && this.sim.jogador.k !== p.k) return t('motivo.trancada'); return null; }
  /** Apoio perto da parede: caixa, muro, carro, móvel empilhado. { x, z, k, alto, chega } ou null. */
  apoio(alvo) {
    const { sim } = this, m = sim.mundo, S = this.S; let cel = [], alto = 0; if (alvo.obj) { const o = alvo.obj, M = movel(sim, o); if (o.lado !== undefined || !M.solido || o.quebrada || marca(sim, o, 'arvore') || marca(sim, o, 'poste') || M.alto > 2.4) return null; alto = M.alto; if (o.pilha) for (const p of o.pilha) alto += sim.dados.moveis[p.tipo].alto * 0.8; const [w, d] = m.tamanho(o); for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) cel.push([o.x + a, o.z + b, o.k]); }
    else if (alvo.veiculo) { const v = alvo.veiculo, V = sim.dados.veiculos[v.modelo]; if (!V || Math.abs(v.vel || 0) > 0.3) return null; alto = V.alto || 1.4; const n = Math.ceil(V.comp / 2); for (let i = -n; i <= n; i++) { const x = Math.floor(v.x + Math.sin(v.ang) * i), z = Math.floor(v.z + Math.cos(v.ang) * i); if (Math.abs(i) <= V.comp / 2 + 0.2) cel.push([x, z, v.k ?? 0]); } }
    else { const { x, z, k } = alvo; for (let l = 0; l < 4; l++) { const p = PAREDES[m.parede(x, z, k, l)]; if (p.pula) alto = Math.max(alto, p.alt); } if (alto) cel.push([x, z, k]); } if (alto < S.apoio_min) return null;
    for (const [x, z, k] of cel) { const c = this.chegada(x, z, k); if (c && !c.porta && c.sobe - alto <= S.braco_m + sim.habilidades.nivel('escalada') * S.braco_nivel) return { x, z, k, alto, chega: c }; } return null;
  }
  motivoApoio(alvo) { const { sim } = this, j = sim.jogador, a = this.apoio(alvo); if (!a) return t('base.motivo.sem_apoio_subir'); if (alvo.obj ? !perto(sim, alvo.obj, 2.4) : !pertoDe(sim, a.x, a.z, a.k, 3.2)) return t('motivo.longe'); if (j.k >= a.chega.k) return t('base.motivo.ja_em_cima'); if ((sim.corpo.fatores().forca || 1) < this.S.forca_min) return t('base.motivo.sem_forca'); return null; }

  // ---- movimento -----------------------------------------------------------------------------------------------------
  /** Leva o corpo para cima ou para baixo sem teleporte. */
  levar(x, z, k, dur) {
    const j = this.sim.jogador, m = this.sim.mundo, y = m.alturaSuave(x + 0.5, z + 0.5, k), desce = j.y - y; j.vel = 0; j.pulo = { x0: j.x, z0: j.z, y0: j.y, x: x + 0.5, z: z + 0.5, k, y: desce > 1.5 ? y + desce - 1.5 : y, t: 0, dur }; j.fazer('escalar', dur); j.olharPara(x + 0.5, z + 0.5);
  }
  subir(o) {
    const { sim } = this, S = this.S, cima = this.emCima(o), c = this.chegada(o.x, o.z, o.k); agir(sim, { nome: t(cima ? 'base.fazendo.descer' : 'base.fazendo.subir'), minutos: S.escada_min, semRitmo: true, peso: 1.6, pose: 'escalar', alvo: { x: o.x + 0.5, z: o.z + 0.5 }, confere: () => this.motivoEscada(o), fim: () => {
      if (c.porta && !c.porta.aberta && !c.porta.quebrada) { sim.mundo.mudar(c.porta, { aberta: true, trancada: false }); const p = sim.mundo.centro(c.porta); barulho(sim, 'porta', p.x, p.z, c.k, sim.jogador); } barulho(sim, 'agachado', o.x + 0.5, o.z + 0.5, o.k, sim.jogador, { alcance: S.ruido_m }); const f = o.feito, podre = f && (f.gambi || f.cond < 0.3) ? S.degrau_quebra * (f.gambi ? 1.4 : 1) * (1.2 - (f.cond ?? 1)) : 0;
      if (!cima && sim.sementes.para('base').chance(podre)) { frase(sim, 'base.subir.degrau', undefined, 'corpo'); sim.combate.derrubar(sim.jogador, 1.2); sim.saude.ferir(sim.jogador, { parte: 'perna', tipo: 'contusao', gravidade: 0.25, origem: t('base.origem.queda') }); this.dono.dano.danificar(o, 25, null, 'marreta'); return; } if (cima) this.levar(o.x, o.z, o.k, 1.1); else this.levar(c.x, c.z, c.k, 1.1); sim.habilidades.usar('escalada', 0.3, 0.2); sim.eventos.emitir('subiu', { ser: sim.jogador, desceu: cima }); } });
  }
  subirApoio(alvo) {
    const { sim } = this, S = this.S; agir(sim, { nome: t('base.fazendo.subir'), minutos: S.apoio_min_t, semRitmo: true, peso: 2.4, pose: 'escalar', confere: () => this.motivoApoio(alvo), fim: () => { const a = this.apoio(alvo), n = sim.habilidades.nivel('escalada'); const risco = limitar(S.risco - n * S.risco_nivel + (sim.clima.chuvaEm(a.x, a.z, a.k) > 0.2 ? S.risco_chuva : 0) + (1 - (sim.jogador.corpo?.folego ?? 1)) * 0.1, 0, 0.6); sim.habilidades.usar('escalada', 1.2, 0.6); barulho(sim, 'golpe', a.x + 0.5, a.z + 0.5, a.k, sim.jogador, { alcance: S.ruido_m * 2 }); if (sim.sementes.para('base').chance(risco)) { frase(sim, 'base.subir.escorregou', undefined, 'corpo'); sim.combate.derrubar(sim.jogador, 1.1); sim.saude.ferir(sim.jogador, { parte: 'braco', tipo: 'contusao', gravidade: 0.18, origem: t('base.origem.queda') }); return; } this.levar(a.chega.x, a.chega.z, a.chega.k, 0.9); sim.eventos.emitir('subiu', { ser: sim.jogador }); } });
  }

  // ---- tábua entre lajes -------------------------------------------------------------------------------------------------
  /** Células da tábua a que esta pertence. */
  ponte(x, z, k) { const E = this.dono.estrutura, e = E.em(x, z, k); if (!e || !e.ponte) return null; return [...E.celulas.values()].filter((q) => q.ponte === e.ponte && q.k === k); }
  recolher(x, z, k) { const { sim } = this, l = this.ponte(x, z, k); agir(sim, { nome: t('base.fazendo.recolher'), minutos: this.S.recolhe_min, semRitmo: true, pose: 'agachar_mexer', confere: () => (this.ponte(x, z, k) ? this.motivoRecolher(x, z, k) : t('base.motivo.nada')), fim: () => { const j = sim.jogador; for (const e of l) { this.dono.estrutura.tirar(e.x, e.z, e.k); sim.mundo.mudarCelula(e.x, e.z, e.k, { altura: null, parede: 0, piso: 0 }); } soltar(sim, 'tabua', l[0].devolve || 1, Math.floor(j.x), Math.floor(j.z), j.k); } }); }
  motivoRecolher(x, z, k) { const { sim } = this, l = this.ponte(x, z, k); if (!l) return t('base.motivo.nada'); if (!pertoDe(sim, x, z, k, 2.6)) return t('motivo.longe'); for (const e of l) for (const s of sim.seresPerto(e.x + 0.5, e.z + 0.5, 0.9)) if (s.k === e.k && Math.floor(s.x) === e.x && Math.floor(s.z) === e.z) return t('base.motivo.alguem_no_caminho'); return null; }

  // ---- plataformas ---------------------------------------------------------------------------------------------------------
  laje(x, z, k, h, piso, dados) { const m = this.sim.mundo; m.mudarCelula(x, z, k, { altura: h, piso: PISO[piso], parede: 0, comodo: 0 }); this.dono.estrutura.por(x, z, k, dados); }
  /** Pé da escada: célula livre na frente da plataforma. */
  peDaTorre(x, z, k, r) { const f = [[0, -1], [2, 0], [1, 2], [-1, 1]][r % 4]; return { x: x + f[0], z: z + f[1], k }; }
  motivoTorre(x, z, k, r) {
    const m = this.sim.mundo, h = m.altura(x, z, k); for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const y = m.altura(x + a, z + b, k); if (Number.isNaN(y) || Math.abs(y - h) > 0.5) return t('base.motivo.chao_torto'); if (m.solido(x + a, z + b, k) || m.comodo(x + a, z + b, k)) return t('base.motivo.ocupado'); if (this.dono.estrutura.teto(x + a, z + b, k)) return t('base.motivo.coberto'); } const p = this.peDaTorre(x, z, k, r), y = m.altura(p.x, p.z, k); if (Number.isNaN(y) || Math.abs(y - h) > 0.6 || m.solido(p.x, p.z, k)) return t('base.motivo.sem_pe_escada'); return null;
  }
  erguerTorre(x, z, k, r, info) {
    const { sim } = this, m = sim.mundo, h = m.altura(x, z, k) + 3, K = k + 1; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { m.por({ tipo: 'pilar_madeira', x: x + a, z: z + b, k, feito: { ...info }, vidaMax: Math.round(movel(sim, { tipo: 'pilar_madeira' }).vida * info.vida) }); this.laje(x + a, z + b, K, h, 'tabua', { t: 'tabua', q: info.q, gambi: info.gambi || undefined }); }
    const p = this.peDaTorre(x, z, k, r), lado = r % 4; for (const [a, b, l] of [[0, 0, 0], [1, 0, 0], [1, 0, 1], [1, 1, 1], [0, 1, 2], [1, 1, 2], [0, 0, 3], [0, 1, 3]]) { const frente = l === lado && x + a + DX[l] === p.x && z + b + DZ[l] === p.z; m.mudarParede(x + a, z + b, K, l, frente ? 'portao' : 'guarda_corpo'); if (frente) m.por({ tipo: 'portao_madeira', x: x + a, z: z + b, k: K, r: l, lado: l, aberta: false, trancada: false, feito: { ...info } }); }
    m.por({ tipo: 'escada_mao', ...p, r: lado, feito: { ...info } });
  }
  motivoArvore(x, z, k, r) {
    const { sim } = this, m = sim.mundo; const o = m.objetosEm(x, z, k).find((q) => marca(sim, q, 'arvore')); if (!o) return t('base.motivo.sem_arvore'); if (movel(sim, o).alto < this.S.arvore_alto || movel(sim, o).vida < this.S.arvore_vida) return t('base.motivo.arvore_fina'); const h = m.altura(x, z, k); if (!Number.isNaN(m.altura(x + 1, z, k + 1)) || !Number.isNaN(m.altura(x - 1, z, k + 1))) return t('base.motivo.ocupado'); for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if ((a || b) && (!Number.isNaN(m.altura(x + a, z + b, k + 1)) || this.dono.estrutura.teto(x + a, z + b, k) || m.comodo(x + a, z + b, k))) return t('base.motivo.ocupado'); const p = { x: x + DX[r] * 2, z: z + DZ[r] * 2 }, y = m.altura(p.x, p.z, k); if (Number.isNaN(y) || Math.abs(y - h) > 1 || m.solido(p.x, p.z, k)) return t('base.motivo.sem_pe_escada'); return null;
  }
  erguerArvore(x, z, k, r, info) {
    const { sim } = this, m = sim.mundo, h = m.altura(x, z, k) + 3, K = k + 1; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (a || b) { this.laje(x + a, z + b, K, h, 'tabua', { t: 'tabua', q: info.q, gambi: info.gambi || undefined }); this.laje(x + a, z + b, K + 1, h + 2.6, 'metal', { t: 'zinco', q: info.q, gambi: info.gambi || undefined }); }
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { if (!a && !b) continue; for (let l = 0; l < 4; l++) { const na = a + DX[l], nb = b + DZ[l]; if (Math.abs(na) <= 1 && Math.abs(nb) <= 1 && (na || nb)) continue; const frente = a === DX[r] && b === DZ[r] && l === r; m.mudarParede(x + a, z + b, K, l, frente ? 'porta' : 'tabuas'); if (frente) m.por({ tipo: 'porta_madeira', x: x + a, z: z + b, k: K, r: l, lado: l, aberta: false, trancada: false, feito: { ...info } }); } m.mudarCelula(x + a, z + b, K, { acab: this.dono.acab('madeira') }); }
    m.por({ tipo: 'escada_mao', x: x + DX[r] * 2, z: z + DZ[r] * 2, k, r: OPOSTO[r], feito: { ...info } }); this.dono.estrutura.fecharComodo(x + DX[r], z + DZ[r], K);
  }

  /** Correr em cima de uma tábua solta. */
  balanca(s, e, dt) { if (e.t !== 'ponte' || s !== this.sim.jogador || !(s.vel > this.S.ponte_vel)) return; const f = (this.sim.habilidades.fator?.('equilibrio_alto') || 1) * limitar(this.sim.corpo.fatores().equilibrio ?? 1, 0.3, 1); if (!this.sim.sementes.para('base').chance((this.S.ponte_cai_s * dt * (e.gambi ? 1.6 : 1) * (this.sim.clima.chuvaEm(e.x, e.z, e.k) > 0.1 ? 1.8 : 1)) / f)) return; const m = this.sim.mundo, lado = m.camadaPerto(e.x + 1, e.z, m.altura(e.x, e.z, e.k)) === NADA ? 1 : 2; const k = m.camadaAbaixo(e.x + DX[lado], e.z + DZ[lado], m.altura(e.x, e.z, e.k)); if (k === NADA || m.solido(e.x + DX[lado], e.z + DZ[lado], k)) return; frase(this.sim, 'base.subir.tabua', undefined, 'medo'); s.x = e.x + 0.5 + DX[lado] * 0.9; s.z = e.z + 0.5 + DZ[lado] * 0.9; s.k = k; }

  ligar() {
    const { sim } = this; const alvo = (a) => (a.obj ? { obj: a.obj } : a.veiculo ? { veiculo: a.veiculo } : { x: a.x, z: a.z, k: a.k });
    registrar(sim, 'Subir', { validar: (s, a) => (a.obj && marca(s, a.obj, 'subir') ? this.motivoEscada(a.obj) : this.motivoApoio(alvo(a))), executar: (s, a) => (a.obj && marca(s, a.obj, 'subir') ? this.subir(a.obj) : this.subirApoio(alvo(a))) });
    registrar(sim, 'PuxarEscada', { validar: (s, { obj }) => (!this.escada(obj) ? t('base.motivo.nada') : obj.recolhida || this.emCima(obj) ? (this.chegada(obj.x, obj.z, obj.k) && Math.hypot(obj.x + 0.5 - s.jogador.x, obj.z + 0.5 - s.jogador.z) < this.S.alcance_m + 0.8 ? (obj.recolhida && !this.emCima(obj) ? t('base.motivo.escada_recolhida') : null) : t('motivo.longe')) : t('base.motivo.so_de_cima')), executar: (s, { obj }) => { agir(s, { nome: t('base.fazendo.escada'), minutos: this.S.recolhe_min, semRitmo: true, pose: 'puxar', alvo: s.mundo.centro(obj), confere: () => (existe(s, obj) ? null : t('base.motivo.nada')), fim: () => { s.mundo.mudar(obj, { recolhida: !obj.recolhida }); frase(s, obj.recolhida ? 'base.subir.recolheu' : 'base.subir.desceu'); } }); } });
    registrar(sim, 'RecolherTabua', { validar: (s, { x, z, k }) => this.motivoRecolher(x, z, k), executar: (s, { x, z, k }) => this.recolher(x, z, k) });
  }
  opcoes(a, l) {
    const poe = (texto, comando, prioridade, args) => l.push({ texto: t(texto), comando, args, prioridade }); if (a.obj) { if (marca(this.sim, a.obj, 'subir')) { const cima = this.emCima(a.obj); if (!a.obj.recolhida) poe(cima ? 'base.op.descer' : 'base.op.subir', 'Subir', 9, { obj: a.obj }); if (cima) poe(a.obj.recolhida ? 'base.op.baixar_escada' : 'base.op.puxar_escada', 'PuxarEscada', 6, { obj: a.obj }); } else if (!this.motivoApoio({ obj: a.obj })) poe('base.op.subir_apoio', 'Subir', 0, { obj: a.obj }); }
    else if (a.veiculo) { if (!this.motivoApoio({ veiculo: a.veiculo })) poe('base.op.subir_apoio', 'Subir', -1, { veiculo: a.veiculo }); } else { const q = { x: a.x, z: a.z, k: a.k }; if (!this.motivoApoio(q)) poe('base.op.subir_apoio', 'Subir', 1, q); if (this.dono.estrutura.em(a.x, a.z, a.k)?.ponte) poe('base.op.recolher_tabua', 'RecolherTabua', 1, q); }
  }
}
export { PISOS, PAREDE, chave };
