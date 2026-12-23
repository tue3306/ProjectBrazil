// O que machuca, derruba ou denuncia quem passa: prego, corda, fosso, latas, estaca, caco no muro, chapa ligada na tomada, arma montada e corda no gatilho.
import { t } from '../core/texto.js';
import { limitar, anguloPara, giro } from '../core/contas.js';
import { movel, marca, existe, perto, chave, frase, aviso, barulho, agir, registrar, casas, distJogador, Estoque, gastar, nomeMovel, minusculo, DX, DZ, OPOSTO, NADA } from './base_util.js';

const CHAO = new Set(['armadilha_latas', 'armadilha_pregos', 'corda_tropeco', 'fosso', 'chapa_choque']);
/** Machuca qualquer corpo do jeito que a espécie dele entende. */
export function machucar(sim, ser, { parte = 'perna', dano, gravidade, tipo = 'perfura', sujo, dx = 0, dz = 0, motivo, arma = null }) {
  if (sim.serenados.lista.includes(ser)) { const lado = parte === 'perna' ? (sim.sementes.para('base').chance(0.5) ? 'perna_e' : 'perna_d') : parte; sim.serenados.ferir(ser, { parte: lado, dano, tipo, dx, dz, de: null, arma }); return; }
  if (ser === sim.jogador || sim.npcs.lista.includes(ser)) { const T = { perfura: 'perfuracao', corte: 'corte', contusao: 'contusao', tiro: 'tiro' }; sim.saude.ferir(ser, { parte: parte === 'perna' && tipo === 'perfura' ? 'pe' : parte, tipo: T[tipo] || 'contusao', gravidade, sujo, origem: t(motivo) }); if (ser === sim.jogador) sim.acoes.cancelar('ferida'); return; }
  sim.combate.ferir(ser, { parte: 'tronco', dano, tipo: tipo === 'perfura' ? 'perfura' : tipo, dx, dz, de: null, arma });
}

export class Armadilhas {
  constructor(dono) { this.dono = dono; this.sim = dono.sim; /** célula → armadilha de chão */ this.chao = new Map(); /** célula → [topo de muro com caco, farpado ou choque] */ this.topos = new Map(); this.iscas = new Set(); this.torres = new Set(); this.onde = new Map(); this.t = 0; this.bate = new Map(); }
  get A() { return this.sim.dados['balance/base'].armadilha; }
  entrar(o) { if (CHAO.has(o.tipo)) this.chao.set(chave(o.x, o.z, o.k), o); else if (o.tipo === 'cacos_muro' || o.farpado) { const c = chave(o.x, o.z, o.k), l = this.topos.get(c); if (l) l.push(o); else this.topos.set(c, [o]); } else if (o.tipo === 'espantalho' && o.isca) this.iscas.add(o); else if (o.tipo === 'torreta') this.torres.add(o); }
  sair(o) { if (CHAO.has(o.tipo)) { const c = chave(o.x, o.z, o.k); if (this.chao.get(c) === o) this.chao.delete(c); } else if (o.tipo === 'cacos_muro' || o.farpado) { const c = chave(o.x, o.z, o.k), l = this.topos.get(c); if (l) { const i = l.indexOf(o); if (i >= 0) l.splice(i, 1); if (!l.length) this.topos.delete(c); } } else { this.iscas.delete(o); this.torres.delete(o); } }
  get vazio() { return !this.chao.size && !this.topos.size && !this.dono.estrutura.frageis.size; }
  sorte(p) { return this.sim.sementes.para('armadilha').chance(limitar(p, 0, 1)); }
  /** Chega eletricidade aqui? Vale a tomada da casa ou a da casa encostada. */
  energizada(o) { const E = this.sim.energia; if (o.ligado === false || o.queimado) return false; if (E.funcionando?.(o) > 0.4) return true; if (this.sim.mundo.predio(o.x, o.z, o.k)) return false; const p = E.predioPerto?.(o.x + 0.5, o.z + 0.5, this.A.choque.fio_m); return !!p && !!E.temEnergia(p.x, p.z, Math.max(0, o.k)); }

  passo(dt) {
    if ((this.t += dt) < 0.1) return; const d = this.t; this.t = 0; if (this.torres.size) for (const o of this.torres) this.vigiar(o, d); if (this.vazio) { if (this.onde.size) this.onde.clear(); return; }
    const frageis = this.dono.estrutura.frageis; for (const s of this.sim.seres()) {
      if (s.vivo === false || s.veiculo) continue; const x = Math.floor(s.x), z = Math.floor(s.z), c = chave(x, z, s.k); if (frageis.size && frageis.has(c) && !s.caindo) this.dono.estrutura.pisou(s, x, z, s.k, d);
      const antes = this.onde.get(s); if (antes === c) continue; this.onde.set(s, c); if (antes === undefined) continue; if (this.topos.size) this.cruzou(s, antes, c, x, z); const o = this.chao.get(c); if (o && !(s.y > (this.sim.mundo.altura(x, z, s.k) || 0) + 0.45)) this.pisou(o, s);
    }
    if (this.onde.size > 1500) this.onde.clear();
  }
  /** Passou por cima do muro com caco, arame ou fio ligado. */
  cruzou(s, antes, agora, x, z) {
    const achar = (c, xx, zz) => { const l = this.topos.get(c); if (!l) return null; for (const o of l) { if (Math.abs(o.x + DX[o.lado] - xx) + Math.abs(o.z + DZ[o.lado] - zz) === 0) return o; } return null; }; const ax = Math.floor(((antes - (antes % 16)) / 16) % 8192), az = Math.floor(antes / 16 / 8192); if (Math.abs(ax - x) + Math.abs(az - z) > 3) return; const dx = Math.sign(x - ax), dz = Math.sign(z - az);
    let o = achar(antes, ax + dx, az + dz) || achar(agora, x - dx, z - dz); if (!o || o.quebrada || this.sim.improviso?.passagem.forrado(o, s)) return; const q = o.qual || (o.farpado ? 'farpado' : 'cacos'), a = this.A[q]; if (!a) return; if (s === this.sim.jogador && this.protegido(q)) { frase(this.sim, 'base.armadilha.pano_no_caco'); return; }
    if (q === 'choque') { if (!this.energizada(o)) return; this.sim.energia.choque(s, 1, 'cerca'); if (this.sim.serenados.lista.includes(s)) this.sim.serenados.derrubar(s, a.cai_s); } else { machucar(this.sim, s, { parte: this.sorte(0.5) ? 'mao_d' : 'perna', dano: a.dano, gravidade: a.gravidade, sujo: a.sujo, tipo: 'corte', dx, dz, motivo: `base.origem.${q}` }); this.sim.eventos.emitir('sangue', { x: s.x, y: (s.y || 0) + 1, z: s.z, k: s.k, dx, dz, qtd: 0.5, tipo: 'pingo', ser: s }); if (s === this.sim.jogador) frase(this.sim, `base.armadilha.${q}`, undefined, 'corpo'); }
    this.gastar(o, 1);
  }
  /** Couro, luva grossa ou cobertor por cima: dá para passar. */
  protegido(q) { if (q === 'choque') return false; const v = this.sim.jogador.vestindo || {}; const m = this.sim.dados.itens; for (const [onde, i] of Object.entries(v)) if (i && onde !== 'pes' && (m[i.tipo]?.material === 'couro' || i.tipo === 'luva_couro')) return true; for (const i of [this.sim.jogador.maos.dir, this.sim.jogador.maos.esq]) if (i && ['cobertor', 'toalha', 'lona', 'colchonete'].includes(i.tipo)) return true; return false; }
  gastar(o, n) { const a = this.A[o.tipo] || this.A[o.qual]; if (o.farpado) return; if (!a?.usos) return; const u = (o.usos ?? a.usos) - n; if (u > 0) { this.sim.mundo.mudar(o, { usos: u }); return; } const c = this.sim.mundo.centro(o); if (distJogador(this.sim, c.x, c.z) < 10) frase(this.sim, 'base.armadilha.gastou', { nome: minusculo(nomeMovel(this.sim, o)) }); this.sim.mundo.tirar(o); }

  /** Pé em cima. Quem é da casa e sabe onde está passa por cima quase sempre. */
  pisou(o, s) {
    const { sim } = this, a = this.A[o.tipo], j = s === sim.jogador; if (o.armada === false && o.tipo !== 'fosso') return; if (o.tipo === 'fosso' && s.preso === o.id) return;
    const nosso = j ? (o.minha !== false && s.vel < 3 ? 0.12 : 1) : sim.npcs.lista.includes(s) ? (s.segue || s.morador ? 0.06 : 0.75) : 1; const manso = s.andar === 'agachar' || s.andar === 'agachado' ? a.agachado ?? 0.4 : 1; if (!this.sorte((a.chance ?? 1) * nosso * manso)) return; const c = sim.mundo.centro(o), dano = (m) => machucar(sim, s, { parte: 'perna', dano: a.dano, gravidade: a.gravidade, sujo: a.sujo, tipo: m, motivo: `base.origem.${o.tipo}` });
    const cai = (seg) => { if (sim.serenados.lista.includes(s)) sim.serenados.derrubar(s, seg); else sim.combate.derrubar(s, Math.min(seg, 2.5)); };
    switch (o.tipo) {
      case 'armadilha_latas': barulho(sim, 'latas', c.x, c.z, o.k, s, { alcance: a.som_m }); if (sim.jogador.dormindo && distJogador(sim, c.x, c.z) < a.som_m) sim.sono.perturbar(this.dono.B.alarme.acorda, 'alarme'); if (!j && distJogador(sim, c.x, c.z) < a.som_m) frase(sim, 'base.armadilha.latas', undefined, 'medo'); if (this.sorte(a.cai)) sim.mundo.mudar(o, { armada: false }); break;
      case 'armadilha_pregos': dano('perfura'); if (s.tonto !== undefined) s.tonto = Math.max(s.tonto || 0, a.lerdeza_s); sim.eventos.emitir('sangue', { x: s.x, y: 0.05 + (s.y || 0), z: s.z, k: s.k, dx: 0, dz: 0, qtd: 0.35, tipo: 'pegada', ser: s }); if (j) frase(sim, 'base.armadilha.prego', undefined, 'corpo'); this.gastar(o, 1); break;
      case 'corda_tropeco': cai(a.cai_s); barulho(sim, 'corpo_cai', c.x, c.z, o.k, s); if (j) { dano('contusao'); frase(sim, 'base.armadilha.corda', undefined, 'corpo'); } this.gastar(o, 1); break;
      case 'fosso': cai(a.cai_s); dano('contusao'); barulho(sim, 'corpo_cai', c.x, c.z, o.k, s, { alcance: 10 }); if (o.armada !== false) sim.mundo.mudar(o, { armada: false }); if (j) frase(sim, 'base.armadilha.fosso', undefined, 'corpo'); break;
      case 'chapa_choque': if (!this.energizada(o)) return; sim.energia.choque(s, 1, 'cerca'); if (!j) cai(a.cai_s); this.gastar(o, 1); break;
    }
    sim.eventos.emitir('armadilha', { obj: o, ser: s, x: c.x, z: c.z, k: o.k, tipo: o.tipo });
  }
  /** Quem dá pancada em estaca ou arame encosta o corpo nela. */
  revidar(o, quem) { if (!quem || quem === this.sim.jogador || !Number.isFinite(quem.x) || !(marca(this.sim, o, 'estacas') || o.farpado)) return; const a = o.farpado ? this.A.farpado : this.A[o.tipo]; if (!a) return; const agora = this.sim.segundos; if (agora - (this.bate.get(quem) ?? -9) < (a.cada_s ?? 1.5)) return; if (this.bate.size > 80) this.bate.clear(); this.bate.set(quem, agora); const c = this.sim.mundo.centro(o); const dx = quem.x - c.x, dz = quem.z - c.z, n = Math.hypot(dx, dz) || 1; machucar(this.sim, quem, { parte: this.sorte(0.7) ? 'tronco' : 'perna', dano: a.dano, gravidade: a.gravidade, tipo: o.tipo === 'estacas' ? 'perfura' : 'corte', dx: dx / n, dz: dz / n, motivo: `base.origem.${o.farpado ? 'farpado' : o.tipo}` }); }

  // ---- arma montada --------------------------------------------------------------------------------------------------
  /** Tripé com arma: atira no que se mexe na frente dele. Não distingue ninguém. Precisa de energia e de munição. */
  vigiar(o, dt) {
    if ((o.espera = (o.espera || 0) - dt) > 0) return; const { sim } = this, T = this.A.torreta, a = o.arma; o.espera = T.olha_s; if (!a || !(a.carga > 0) || a.travada || o.quebrada || o.ligado === false || !this.energizada(o)) return; const F = sim.dados['balance/combate'].fogo[a.tipo]; if (!F) return; const c = sim.mundo.centro(o), y = (c.y || 0) + 1.1, frente = this.frente(o); let alvo = null, melhor = Math.min(T.alcance_m, F.alcance);
    for (const s of sim.seresPerto(c.x, c.z, melhor)) { if (s.vivo === false || s.k !== o.k && Math.abs((s.y || 0) - (c.y || 0)) > 2.5) continue; if (!(s.vel > 0.12) && !(s.travessia)) continue; const d = Math.hypot(s.x - c.x, s.z - c.z); if (d >= melhor || d < 0.4 || Math.abs(giro(frente, anguloPara(s.x - c.x, s.z - c.z))) > T.arco) continue; if (!sim.mundo.ve(c.x, c.z, y, s.x, s.z, (s.y || 0) + 1.1)) continue; melhor = d; alvo = s; }
    if (alvo) { this.disparar(c.x, c.z, o.k, y, a, F, alvo, T.pontaria - melhor * T.perde_m); o.espera = Math.max(T.cada_s, F.recuo); sim.mundo.mudar(o, { arma: a, vida: Math.max(1, (o.vida ?? movel(sim, o).vida) - T.gasta) }); }
  }
  frente(o) { const l = (o.r || 0) % 4; return anguloPara(DX[l], DZ[l]); }
  /** Um tiro sem ninguém com a mão na arma. */
  disparar(x, z, k, y, a, F, alvo, chance) {
    const { sim } = this, s = sim.sementes.para('armadilha'); a.carga--; a.sujo = limitar((a.sujo || 0) + F.sujeira, 0, 1); a.cond = Math.max(0, (a.cond ?? 1) - F.desgaste); sim.som.emitir({ tipo: 'tiro', x, z, k, alcance: F.ruido, fonte: null }); const dx = alvo.x - x, dz = alvo.z - z, d = Math.hypot(dx, dz) || 1; const n = { x: dx / d, z: dz / d }; sim.eventos.emitir('tiro', { de: null, x, y, z, dx: n.x, dz: n.z, arma: a.tipo, dist: d }); sim.eventos.emitir('fumaca', { x, z, k, qtd: 0.3 });
    let dano = 0; for (let i = 0; i < F.projeteis; i++) if (s.chance(limitar(chance, 0.08, 0.96))) dano += F.dano * s.entre(0.8, 1.15); if (dano > 0) machucar(sim, alvo, { parte: s.chance(0.14) ? 'cabeca' : s.chance(0.6) ? 'tronco' : 'perna', dano, gravidade: limitar(dano / 90, 0.2, 1), tipo: 'tiro', dx: n.x, dz: n.z, motivo: 'base.origem.tiro', arma: a.tipo }); return dano > 0;
  }
  /** Corda do trinco ao gatilho: quem abrir ou derrubar a porta leva. */
  portaAbriu(o) {
    const { sim } = this, A = o.arma; if (!A?.item) return; sim.mundo.mudar(o, { arma: undefined }); const c = sim.mundo.centro(o); const s = A.lado, ox = c.x - DX[s] * 2, oz = c.z - DZ[s] * 2, fx = c.x + DX[s] * 0.6, fz = c.z + DZ[s] * 0.6; const F = sim.dados['balance/combate'].fogo[A.item.tipo]; const larga = () => sim.itens.largar(A.item, ox, oz, o.k); if (!F || !(A.item.carga > 0) || A.item.travada) { sim.som.emitir({ tipo: 'recarregar', x: ox, z: oz, k: o.k }); larga(); return; }
    let alvo = null, m = this.A.corda_gatilho.raio_m; for (const q of sim.seresPerto(fx, fz, m)) { if (q.vivo === false) continue; const d = Math.hypot(q.x - fx, q.z - fz); if (d < m) { m = d; alvo = q; } } this.disparar(ox, oz, o.k, (c.y || 0) + 1.1, A.item, F, alvo || { x: fx + DX[s], z: fz + DZ[s], vivo: false, semCorpo: true }, alvo ? this.A.corda_gatilho.chance : 0); larga(); if (distJogador(sim, c.x, c.z) < 30) frase(sim, alvo === sim.jogador ? 'base.armadilha.gatilho_eu' : 'base.armadilha.gatilho', undefined, 'medo');
  }
  armaNaMao() { const j = this.sim.jogador; for (const i of [j.maos.dir, j.maos.esq]) if (i && this.sim.dados['balance/combate'].fogo[i.tipo]?.tipo === 'fogo') return i; return null; }
  largarDaMao(item) { const j = this.sim.jogador; if (typeof this.sim.itens.tirar === 'function') return this.sim.itens.tirar(item); for (const m of ['dir', 'esq']) if (j.maos[m] === item) j.maos[m] = null; return true; }

  /** De minuto em minuto a isca balança e quem está perto vai ver. */
  minuto(m) {
    const I = this.sim.dados['balance/base'].isca; if (!this.iscas.size || m % I.cada_min) return; const S = this.sim.serenados; for (const o of [...this.iscas]) { let morde = 0; for (const s of S.lista) { if (!s.vivo || s.k !== o.k) continue; const d = Math.hypot(s.x - o.x - 0.5, s.z - o.z - 0.5); if (d < 1.4) morde++; else if (d < I.olhar_m && (s.estado === 'vagando' || s.estado === 'investigando')) S.ouviu(s, { tipo: 'conversa', x: o.x + 0.5, z: o.z + 0.5, k: o.k, alcance: I.olhar_m }, 0.55); } if (morde) this.dono.dano.danificar(o, I.dano * morde, null, 'corte'); }
  }
  rearmavel(o) { return o.armada === false && CHAO.has(o.tipo); }
  ligar() {
    const { sim } = this, A = this.A; const porta = (o) => existe(sim, o) && marca(sim, o, 'porta');
    sim.eventos.em('objeto:golpe', ({ obj, quem }) => this.revidar(obj, quem)); sim.eventos.em('objeto:mudou', ({ obj, campos }) => { if (obj.arma && obj.lado !== undefined && (campos.aberta || campos.quebrada) && !sim.carregando) this.portaAbriu(obj); });
    registrar(sim, 'Rearmar', { validar: (s, { obj }) => (!existe(s, obj) || !this.rearmavel(obj) ? t('base.motivo.nada') : perto(s, obj) ? null : t('motivo.longe')), executar: (s, { obj }) => { agir(s, { nome: t('base.fazendo.rearmar'), minutos: A.rearmar_min, semRitmo: true, pose: 'agachar_mexer', alvo: s.mundo.centro(obj), confere: () => (existe(s, obj) ? null : t('base.motivo.nada')), fim: () => { s.mundo.mudar(obj, { armada: true }); frase(s, 'base.armadilha.rearmou'); } }); } });
    registrar(sim, 'MontarArma', { validar: (s, { obj, item }) => { const i = item || this.armaNaMao(); return !existe(s, obj) || obj.tipo !== 'torreta' ? t('base.motivo.nada') : !perto(s, obj) ? t('motivo.longe') : obj.arma ? t('base.motivo.ja_tem') : !i || !s.dados['balance/combate'].fogo[i.tipo] ? t('base.motivo.arma_na_mao') : null; }, executar: (s, { obj, item }) => { const i = item || this.armaNaMao(); agir(s, { nome: t('base.fazendo.montar_arma'), minutos: 3, habilidade: 'mecanica', pose: 'mexer', som: 'recarregar', cada: 2.5, alvo: s.mundo.centro(obj), confere: () => (existe(s, obj) && !obj.arma ? null : t('base.motivo.ja_tem')), fim: () => { if (this.largarDaMao(i) === false) return; s.mundo.mudar(obj, { arma: i, ligado: true }); frase(s, 'base.armadilha.torreta_pronta', undefined, 'medo'); } }); } });
    registrar(sim, 'TirarArma', { validar: (s, { obj }) => (!existe(s, obj) || !obj.arma ? t('base.motivo.nada') : perto(s, obj) ? null : t('motivo.longe')), executar: (s, { obj }) => { agir(s, { nome: t('base.fazendo.tirar_arma'), minutos: 1, semRitmo: true, alvo: s.mundo.centro(obj), confere: () => (existe(s, obj) && obj.arma ? null : t('base.motivo.nada')), fim: () => { const i = obj.arma.item || obj.arma; s.mundo.mudar(obj, { arma: undefined }); s.itens.dar(i); } }); } });
    registrar(sim, 'CarregarTorreta', { validar: (s, { obj }) => { if (!existe(s, obj) || obj.tipo !== 'torreta' || !obj.arma) return t('base.motivo.nada'); if (!perto(s, obj)) return t('motivo.longe'); const F = s.dados['balance/combate'].fogo[obj.arma.tipo]; if ((obj.arma.carga || 0) >= F.capacidade) return t('base.motivo.cheia'); return Estoque.de(s).tem(F.municao.join('|')) >= 1 ? null : t('base.motivo.sem_municao'); }, executar: (s, { obj }) => { agir(s, { nome: t('base.fazendo.carregar'), minutos: 1.5, semRitmo: true, som: 'recarregar', alvo: s.mundo.centro(obj), fim: () => { const F = s.dados['balance/combate'].fogo[obj.arma?.tipo]; if (!F || !existe(s, obj)) return; const c = F.municao.join('|'), n = Math.min(F.capacidade - (obj.arma.carga || 0), Math.floor(Estoque.de(s).tem(c))); if (n > 0 && gastar(s, c, n) !== null) { obj.arma.carga = (obj.arma.carga || 0) + n; s.mundo.mudar(obj, { arma: obj.arma }); } } }); } });
    registrar(sim, 'VirarTorreta', { validar: (s, { obj }) => (!existe(s, obj) || obj.tipo !== 'torreta' ? t('base.motivo.nada') : perto(s, obj) ? null : t('motivo.longe')), executar: (s, { obj }) => { const c = s.mundo.centro(obj), dx = c.x - s.jogador.x, dz = c.z - s.jogador.z; s.mundo.mudar(obj, { r: Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 1 : 3) : dz > 0 ? 2 : 0 }); frase(s, 'base.armadilha.torreta_virou'); } });
    registrar(sim, 'LigarTorreta', { validar: (s, { obj }) => (!existe(s, obj) || !['torreta', 'chapa_choque', 'cacos_muro'].includes(obj.tipo) ? t('base.motivo.nada') : perto(s, obj) ? null : t('motivo.longe')), executar: (s, { obj }) => { const liga = obj.ligado === false; s.mundo.mudar(obj, { ligado: liga }); frase(s, liga ? (this.energizada(obj) ? 'base.armadilha.ligou' : 'base.armadilha.sem_luz') : 'base.armadilha.desligou'); } });
    registrar(sim, 'ArmarPorta', { validar: (s, { obj, item }) => { const i = item || this.armaNaMao(); return !porta(obj) ? t('base.motivo.nao_e_porta') : !perto(s, obj) ? t('motivo.longe') : obj.aberta ? t('base.motivo.feche') : obj.quebrada ? t('motivo.quebrada') : obj.arma ? t('base.motivo.ja_tem') : !i ? t('base.motivo.arma_na_mao') : Estoque.de(s).tem('corda|barbante') >= 1 ? null : t('base.motivo.falta_corda'); }, executar: (s, { obj, item }) => { const i = item || this.armaNaMao(); agir(s, { nome: t('base.fazendo.amarrar'), minutos: A.corda_gatilho.min, semRitmo: true, pose: 'mexer', alvo: s.mundo.centro(obj), confere: () => (existe(s, obj) && !obj.aberta && !obj.arma ? null : t('base.motivo.feche')), fim: () => { if (gastar(s, 'corda|barbante', 1) === null || this.largarDaMao(i) === false) return; const j = s.jogador; const dentro = Math.floor(j.x) === obj.x && Math.floor(j.z) === obj.z ? true : ((j.x - (obj.x + 0.5 + DX[obj.lado] * 0.5)) * DX[obj.lado] + (j.z - (obj.z + 0.5 + DZ[obj.lado] * 0.5)) * DZ[obj.lado]) < 0; s.mundo.mudar(obj, { arma: { item: i, lado: dentro ? obj.lado : OPOSTO[obj.lado] } }); this.dono.descobrir('corda_gatilho'); frase(s, 'base.armadilha.gatilho_pronto', undefined, 'medo'); } }); } });
  }
  opcoes(o, l) {
    const { sim } = this; const poe = (texto, comando, prioridade, args = { obj: o }) => l.push({ texto: t(texto), comando, args, prioridade }); if (this.rearmavel(o)) poe('base.op.rearmar', 'Rearmar', 6);
    if (o.tipo === 'torreta') { const i = this.armaNaMao(); if (!o.arma) { if (i) poe('base.op.montar_arma', 'MontarArma', 8, { obj: o, item: i }); } else { poe('base.op.carregar', 'CarregarTorreta', 6); poe('base.op.tirar_arma', 'TirarArma', 3); } poe('base.op.virar', 'VirarTorreta', 2); } if (o.tipo === 'torreta' || o.tipo === 'chapa_choque' || (o.tipo === 'cacos_muro' && o.qual === 'choque')) poe(o.ligado === false ? 'base.op.ligar' : 'base.op.desligar', 'LigarTorreta', 5);
    if (o.lado !== undefined && marca(sim, o, 'porta')) { if (o.arma?.item) poe('base.op.desamarrar', 'TirarArma', 7); else if (!o.aberta && !o.quebrada) { const i = this.armaNaMao(); if (i && Estoque.de(sim).tem('corda|barbante') >= 1) poe('base.op.amarrar_gatilho', 'ArmarPorta', 1, { obj: o, item: i }); } }
  }
}
export { NADA, aviso, casas };
