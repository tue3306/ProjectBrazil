// Onde cada obra cabe: acha o alvo a partir da célula apontada e diz, em português, por que não dá.
import { t } from '../core/texto.js';
import { PISOS, PE_DIREITO } from '../world/tabelas.js';
import { movel, marca, existe, pertoDe, perto, nomeMovel, minusculo, donoDoLado, noLado, ladoValido, DX, DZ, OPOSTO, PAREDES, PAREDE, NADA } from './base_util.js';
import { chaoCava } from './base_manter.js';

/** Marcas de objeto baixo que mesmo assim ocupa a célula. */
const OCUPA = ['fosso', 'tropeco', 'armadilha', 'cultivo', 'tumulo', 'subir', 'composta', 'dormir', 'pilar', 'obra', 'eletrico'];
const AGUA = new Set(['agua_rasa', 'agua_funda']), VAZIO = new Set(['nada', 'quebrada', 'vao']);
const CANTEIRO = { '1x1': 'obra_p', '2x1': 'obra_m', '2x2': 'obra_g', '3x1': 'obra_c' };
const nao = (c, v) => ({ motivo: t(`base.motivo.${c}`, v) });

export class Lugar {
  constructor(dono) { this.dono = dono; this.sim = dono.sim; this.perto = null; }
  /** { x, z, k, r, lado, obj?, posto: { tipo, x, z, k, r, lado? }, ...} ou { motivo }. Não olha material nem jeito. */
  achar(id, x, z, k, r = 0, lado, obj) {
    if (this.sim.cordao?.dose?.(x, z) > 0) return { motivo: t('cordao.motivo.base') };
    const C = this.sim.dados.construcoes[id]; if (!C) return nao('nada'); if (obj && existe(this.sim, obj)) { x = obj.x; z = obj.z; k = obj.k; if (obj.lado !== undefined) lado = obj.lado; }
    if (!Number.isFinite(x) || !Number.isFinite(z) || !Number.isFinite(k)) return nao('lugar'); x = Math.floor(x); z = Math.floor(z); r = ((Math.floor(r) % 4) + 4) % 4 || 0; if (!ladoValido(lado)) lado = undefined; if (!this.sim.mundo.pronto(x, z)) return nao('lugar'); return this[C.onde](C, x, z, k, r, lado, obj);
  }
  longe(x, z, k) { return pertoDe(this.sim, x, z, k) ? null : { motivo: t('motivo.longe') }; }
  alguem(x, z, k, eu = true) { for (const s of this.sim.seresPerto(x + 0.5, z + 0.5, 0.85)) if (s.vivo !== false && s.k === k && Math.floor(s.x) === x && Math.floor(s.z) === z && (eu || s !== this.sim.jogador)) return s; return null; }
  /** O que a receita pede do lugar: chão de terra, teto aberto, andar de cima, parede para pendurar. */
  quer(C, x, z, k) {
    const { sim } = this, m = sim.mundo, h = m.altura(x, z, k), baixo = m.camadaAbaixo(x, z, h - 0.9);
    for (const q of C.quer || []) { if (q === 'terreo' && baixo !== NADA) return nao('so_terreo'); if (q === 'andar' && baixo === NADA) return nao('so_andar'); if (q === 'aberto' && m.coberto(x, z, k)) return nao('so_aberto'); if (q === 'chegada' && !this.dono.alto.chegada(x, z, k)) return nao('sem_chegada'); if (q === 'parede' && ![0, 1, 2, 3].some((l) => { const d = donoDoLado(m, x, z, k, l); return PAREDES[PAREDE[d.tipo]].alt > 2; })) return nao('sem_parede_perto'); }
    if (C.solo && !chaoCava(sim, x, z, k)) return nao('chao_duro'); if (C.dentro && !m.coberto(x, z, k)) return nao('so_dentro'); if (C.sobre && !C.sobre.includes(PISOS[m.piso(x, z, k)])) return nao('piso_nao_serve'); return null;
  }
  ocupante(x, z, k, solido) { const alto = this.sim.dados['balance/base'].obra.no_alto; for (const o of this.sim.mundo.objetosEm(x, z, k)) { if (o.lado !== undefined || o.tipo === 'item_chao' || alto.includes(o.tipo)) continue; const M = movel(this.sim, o); if (M.solido && !(o.atravessa && o.quebrada) || o.obra || (solido && M.alto > 0.25) || M.marcas?.some((q) => OCUPA.includes(q))) return o; } return null; }

  // ---- por tipo de alvo --------------------------------------------------------------------------------------------------
  abertura(C, x, z, k, r, lado, obj) {
    const m = this.sim.mundo, R = this.dono.reforco, F = C.faz; let o = obj && obj.lado !== undefined ? obj : null; if (!o) for (const l of lado !== undefined ? [lado] : [r, 0, 1, 2, 3]) { const q = noLado(m, x, z, k, l, (p) => !!R.tipoDe(p)); if (q && (!F.em || F.em.includes(R.tipoDe(q))) && (!F.de || F.de.includes(q.tipo))) { o = q; break; } } if (!o) return nao(`so_em.${F.em?.[0] || 'porta'}`);
    if (F.tipo === 'troca') { if (!F.de.includes(o.tipo)) return nao(o.tipo === F.para ? 'ja_tem' : 'so_em.porta'); if (!perto(this.sim, o)) return { motivo: t('motivo.longe') }; if (o.aberta) return nao('feche'); } else { const motivo = R.naoCabe(o, F.qual, F.em); if (motivo) return { motivo }; } return { x: o.x, z: o.z, k: o.k, r: o.lado, lado: o.lado, obj: o, direta: true };
  }
  parede(C, x, z, k, r, lado) {
    const m = this.sim.mundo, F = C.faz; if (Number.isNaN(m.altura(x, z, k))) return nao('sem_chao'); const longe = this.longe(x, z, k); if (longe) return longe; let motivo = nao('sem_parede');
    for (const l of lado !== undefined ? [lado] : [r, 0, 1, 2, 3]) {
      const d = donoDoLado(m, x, z, k, l); if (!F.em.includes(d.tipo)) continue; const a = { x: d.x, z: d.z, k: d.k, r: d.lado, lado: d.lado, tipo: d.tipo, de: { x, z, k, lado: l }, direta: true };
      if (F.tipo === 'topo') { const o = noLado(m, x, z, k, l, (q) => q.tipo === F.objeto); if (o) { motivo = nao('ja_tem'); continue; } } else if (F.tipo === 'travar') { if (m.paredeFeita(d.x, d.z, d.k, d.lado)?.travada > 0) { motivo = nao('ja_tem'); continue; } } else if (F.tipo === 'acab') { a.dentro = !!m.comodo(x, z, k); if (a.dentro) { a.x = x; a.z = z; a.k = k; } if (a.dentro ? this.dono.tintaEm(x, z, k) === F.acab : this.dono.acabEm(a.x, a.z, a.k) === this.dono.acab(F.acab)) return nao('ja_pintada'); }
      return a;
    } return motivo;
  }
  lado(C, x, z, k, r, lado) {
    const m = this.sim.mundo, h = m.altura(x, z, k); if (Number.isNaN(h)) return nao('sem_chao'); const longe = this.longe(x, z, k); if (longe) return longe; const pede = this.quer(C, x, z, k); if (pede) return pede; let motivo = nao('ja_tem_parede');
    for (const l of lado !== undefined ? [lado] : [r]) {
      const d = donoDoLado(m, x, z, k, l); if (!VAZIO.has(d.tipo) || (C.faz.parede === 'vao' && d.tipo === 'vao')) continue; const o = noLado(m, x, z, k, l, (q) => !!q.obra || (marca(this.sim, q, 'porta') || marca(this.sim, q, 'janela'))); if (o) { motivo = o.obra ? nao('ja_tem_obra') : nao('ja_tem_parede'); continue; }
      const xn = x + DX[l], zn = z + DZ[l], kn = m.camadaPerto(xn, zn, h); const dono = d.tipo === 'nada' ? { x, z, k, lado: l } : { x: d.x, z: d.z, k: d.k, lado: d.lado }; if (AGUA.has(PISOS[m.piso(x, z, k)]) && kn !== NADA && AGUA.has(PISOS[m.piso(xn, zn, kn)])) return nao('na_agua'); if (PISOS[m.piso(x, z, k)].startsWith('degrau')) return nao('na_escada');
      return { ...dono, r: dono.lado, era: d.tipo, posto: { tipo: 'parede_madeira_obra', x: dono.x, z: dono.z, k: dono.k, r: dono.lado, lado: dono.lado } };
    } return motivo;
  }
  celula(C, x, z, k, r) {
    const { sim } = this, m = sim.mundo, F = C.faz, h = m.altura(x, z, k); if (Number.isNaN(h)) return nao('sem_chao'); const longe = this.longe(x, z, k); if (longe) return longe; const M = F.objeto ? sim.dados.moveis[F.objeto] : null, tam = M ? M.tam : [1, 1], [w, d] = r % 2 ? [tam[1], tam[0]] : tam, solido = !!M?.solido;
    for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) {
      const X = x + a, Z = z + b, y = m.altura(X, Z, k); if (Number.isNaN(y)) return nao('sem_chao'); if (Math.abs(y - h) > (solido ? 0.35 : 0.6)) return nao('chao_torto'); const p = PISOS[m.piso(X, Z, k)]; if (AGUA.has(p)) return nao('na_agua'); if (p.startsWith('degrau')) return nao('na_escada'); const pede = this.quer(C, X, Z, k); if (pede) return pede;
      if (F.tipo === 'piso') { if (p === F.piso) return nao('ja_tem'); if (sim.mundo.solido(X, Z, k)) return nao('tire_movel'); if (this.ocupante(X, Z, k)) return nao('ocupado'); continue; } if (F.tipo === 'manta') { if (this.dono.estrutura.em(X, Z, k)?.manta) return nao('ja_tem'); continue; }
      const o = this.ocupante(X, Z, k, solido); if (o) return o.obra ? nao('ja_tem_obra') : nao('no_caminho', { nome: minusculo(nomeMovel(sim, o)) }); if (F.objeto && m.objetosEm(X, Z, k).some((q) => q.tipo === F.objeto && q.lado === undefined)) return nao('ja_tem');
      if (solido || F.tipo === 'furo') { const s = this.alguem(X, Z, k); if (s) return nao(s === sim.jogador ? 'voce_no_lugar' : 'alguem_no_caminho'); } if (a + 1 < w && !PAREDES[m.parede(X, Z, k, 1)].anda) return nao('parede_no_caminho'); if (b + 1 < d && !PAREDES[m.parede(X, Z, k, 2)].anda) return nao('parede_no_caminho');
    }
    if (F.tipo === 'manta' || F.tipo === 'furo') return { x, z, k, r, direta: true }; const eixo = tam[0] < tam[1], t2 = eixo ? [tam[1], tam[0]] : tam; return { x, z, k, r, posto: { tipo: CANTEIRO[t2.join('x')] || 'obra_p', x, z, k, r: (r + (eixo ? 1 : 0)) % 4 } };
  }
  acima(C, x, z, k, r) {
    const { sim } = this, m = sim.mundo, E = this.dono.estrutura; let base = k, h = m.altura(x, z, k), K = k + 1, H = h + PE_DIREITO;
    if (Number.isNaN(h)) { H = NaN; for (let l = 0; l < 4; l++) { const y = m.altura(x + DX[l], z + DZ[l], k); if (!Number.isNaN(y)) { H = y; break; } } if (Number.isNaN(H)) return nao('sem_apoio'); base = m.camadaAbaixo(x, z, H - 0.9); if (base === NADA) return nao('sem_chao'); h = m.altura(x, z, base); K = k; } else for (let l = 0; l < 4; l++) { const y = m.altura(x + DX[l], z + DZ[l], K); if (Math.abs(y - H) <= 0.6) { H = y; break; } }
    const longe = this.longe(x, z, base); if (longe) return longe; if (K > 7) return nao('alto_demais'); if (!Number.isNaN(m.altura(x, z, K)) || E.teto(x, z, base)) return nao('ja_tem_laje'); if (PISOS[m.piso(x, z, base)].startsWith('degrau')) return nao('na_escada'); if (H - h < 2) return nao('baixo_demais'); for (const o of m.objetosEm(x, z, base)) if (o.lado === undefined && !marca(sim, o, 'pilar') && movel(sim, o).alto > H - h + 0.2) return nao('no_caminho', { nome: minusculo(nomeMovel(sim, o)) });
    if (m.objetosEm(x, z, base).some((o) => o.obra?.alvo?.K !== undefined)) return nao('ja_tem_obra'); const vao = E.b.tipos[C.faz.estrutura].vao; if (E.apoio(x, z, K, vao, H) > vao) return nao('sem_apoio'); return { x, z, k: base, r, K, H, posto: { tipo: 'obra_p', x, z, k: base, r } };
  }
  ponte(C, x, z, k, r) {
    const m = this.sim.mundo, max = C.faz.max; let motivo = nao('sem_vazio'); for (const l of [r, (r + 1) % 4, (r + 2) % 4, (r + 3) % 4]) {
      const ax = x - DX[l], az = z - DZ[l], h = m.altura(ax, az, k); if (Number.isNaN(h) || !Number.isNaN(m.altura(x, z, k))) continue; let n = 0; while (n <= max && m.camadaPerto(x + DX[l] * n, z + DZ[l] * n, h, 0.6) === NADA) n++; if (n > max) { motivo = nao('ponte_longa'); continue; } if (!n) continue; const fx = x + DX[l] * n, fz = z + DZ[l] * n, kf = m.camadaPerto(fx, fz, h, 0.6), deixa = (p) => p.anda || p.pula; if (!deixa(PAREDES[m.parede(ax, az, k, l)]) || !deixa(PAREDES[m.parede(fx, fz, kf, OPOSTO[l])])) { motivo = nao('parede_no_caminho'); continue; }
      if (!pertoDe(this.sim, ax, az, k)) return { motivo: t('motivo.longe') }; const cels = []; for (let i = 0; i < n; i++) { const X = x + DX[l] * i, Z = z + DZ[l] * i; if (!Number.isNaN(m.altura(X, Z, k)) || !m.pronto(X, Z)) return nao('ocupado'); cels.push([X, Z]); } return { x: ax, z: az, k, r: l, K: k, H: h, HF: m.altura(fx, fz, kf), cels, posto: { tipo: 'obra_p', x: ax, z: az, k, r: l } };
    } return motivo;
  }
  escada(C, x, z, k, r) {
    const m = this.sim.mundo, h = m.altura(x, z, k); if (Number.isNaN(h)) return nao('sem_chao'); const longe = this.longe(x, z, k); if (longe) return longe; let motivo = null; for (const l of [r, (r + 1) % 4, (r + 2) % 4, (r + 3) % 4]) {
      const cels = []; let ruim = null; for (let n = 0; n < 3 && !ruim; n++) { const X = x + DX[l] * n, Z = z + DZ[l] * n, y = m.altura(X, Z, k); if (Number.isNaN(y) || Math.abs(y - h) > 0.4) ruim = nao('chao_torto'); else if (m.solido(X, Z, k) || this.ocupante(X, Z, k)) ruim = nao('ocupado'); else if (this.dono.estrutura.teto(X, Z, k)) ruim = nao('vao_fechado'); else if (!PAREDES[donoDoTipo(m, X, Z, k, l)].anda && n < 2) ruim = nao('parede_no_caminho'); else if (this.alguem(X, Z, k, false)) ruim = nao('alguem_no_caminho'); cels.push([X, Z]); }
      const fx = x + DX[l] * 3, fz = z + DZ[l] * 3, K = k + 1, y = m.altura(fx, fz, K); if (!ruim && (Number.isNaN(y) || Math.abs(y - h - PE_DIREITO) > 0.75)) ruim = nao('escada_sem_chegada'); if (!ruim && !PAREDES[m.parede(fx, fz, K, OPOSTO[l])].anda && !PAREDES[m.parede(fx, fz, K, OPOSTO[l])].pula) ruim = nao('parede_no_caminho'); if (ruim) { motivo ??= ruim; continue; }
      const px = Math.min(x, x + DX[l] * 2), pz = Math.min(z, z + DZ[l] * 2); return { x, z, k, r: l, cels, h, sobe: (y - h) / 4, posto: { tipo: 'obra_c', x: px, z: pz, k, r: l % 2 ? 0 : 1 } };
    } return motivo;
  }
  torre(C, x, z, k, r) { const m = this.sim.mundo; if (Number.isNaN(m.altura(x, z, k))) return nao('sem_chao'); const longe = this.longe(x, z, k); if (longe) return longe; const pede = this.quer(C, x, z, k); if (pede) return pede; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) if (this.ocupante(x + a, z + b, k)) return nao('ocupado'); const motivo = this.dono.alto.motivoTorre(x, z, k, r); return motivo ? { motivo } : { x, z, k, r, posto: { tipo: 'obra_g', x, z, k, r: 0 } }; }
  arvore(C, x, z, k, r) {
    const { sim } = this, m = sim.mundo; let o = null; for (const q of m.objetosPerto(x + 0.5, z + 0.5, 1.6, k)) if (marca(sim, q, 'arvore')) { o = q; break; } if (!o) return nao('sem_arvore'); let motivo = null; for (const l of [r, (r + 1) % 4, (r + 2) % 4, (r + 3) % 4]) { const ruim = this.dono.alto.motivoArvore(o.x, o.z, k, l); if (ruim) { motivo ??= ruim; continue; } const px = o.x + DX[l] * 2, pz = o.z + DZ[l] * 2; if (!pertoDe(sim, o.x, o.z, k, 4.4)) return { motivo: t('motivo.longe') }; if (this.ocupante(px, pz, k)) { motivo ??= nao('sem_pe_escada').motivo; continue; } return { x: o.x, z: o.z, k, r: l, obj: o, posto: { tipo: 'obra_p', x: px, z: pz, k, r: l } }; } return { motivo };
  }

  // ---- o que faz sentido aqui --------------------------------------------------------------------------------------------------
  /** Fotografia do que há em volta, para a lista mostrar só o que tem onde ficar. */
  emVolta() {
    const { sim } = this, j = sim.jogador, m = sim.mundo, x0 = Math.floor(j.x), z0 = Math.floor(j.z), c = `${x0},${z0},${j.k},${m.versao}`; if (this.perto?.c === c) return this.perto; const v = { c, paredes: new Set(), aberturas: new Set(), tipos: new Set(), pisos: new Set(), arvore: false, andar: false, terreo: false, aberto: false, terra: false, vazio: false, chegada: false, coberto: false }; const R = 4;
    for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) {
      const x = x0 + a, z = z0 + b, h = m.altura(x, z, j.k); if (Number.isNaN(h)) { if (m.pronto(x, z)) v.vazio = true; continue; } for (let l = 0; l < 4; l++) { const p = m.parede(x, z, j.k, l); if (p) v.paredes.add(PAREDES[p].nome); }
      if (m.camadaAbaixo(x, z, h - 0.9) === NADA) v.terreo = true; else v.andar = true; if (m.coberto(x, z, j.k)) v.coberto = true; else v.aberto = true; v.pisos.add(PISOS[m.piso(x, z, j.k)]); if (!v.terra && chaoCava(sim, x, z, j.k)) v.terra = true; if (!v.chegada && this.dono.alto.chegada(x, z, j.k)) v.chegada = true;
    }
    for (const o of m.objetosPerto(j.x, j.z, R, j.k)) { if (marca(sim, o, 'arvore')) v.arvore ||= movel(sim, o).alto >= this.dono.B.subir.arvore_alto; if (o.lado !== undefined) { const q = this.dono.reforco.tipoDe(o); if (q) { v.aberturas.add(q); v.tipos.add(o.tipo); } } } return (this.perto = v);
  }
  cabeAqui(C) {
    const v = this.emVolta(), F = C.faz; if (C.onde === 'abertura') return F.de ? F.de.some((q) => v.tipos.has(q)) : F.em.some((q) => v.aberturas.has(q)); if (C.onde === 'parede') return F.em.some((q) => v.paredes.has(q)); if (C.onde === 'ponte') return v.vazio && v.andar; if (C.onde === 'escada') return v.chegada; if (C.onde === 'arvore') return v.arvore; if (C.onde === 'acima' && !v.paredes.size && !v.andar) return false;
    for (const q of C.quer || []) if (q === 'parede' ? !v.paredes.size : !v[q]) return false; if (C.solo && !v.terra) return false; if (C.dentro && !v.coberto) return false; if (C.sobre && !C.sobre.some((p) => v.pisos.has(p))) return false; return true;
  }
}
function donoDoTipo(m, x, z, k, l) { return PAREDE[donoDoLado(m, x, z, k, l).tipo]; }
