// A voz e o corpo de quem está em volta: serenados, gente, bichos e veículos. Cada um tem a sua garganta e só fala uma coisa por vez.
import { materialDoPiso, PORTAS, camadaDeFora, vozDe } from './tabelas.js'; import { ACENTO } from './novos.js'; import { ROTACAO_BASE } from './sintese/maquinas.js'; import { roncar } from './avioes.js';
import { limitar, degrauSuave } from '../core/contas.js'; import { mistura } from '../core/sementes.js';
/** O que cada tipo de corpo consegue dizer */
const FALA = {
  comum: { respira: 's_respira', geme: 's_geme', estalo: 's_estalo', grito: 's_grito', ataca: 's_ataca', ofega: 's_ofega', dor: 's_dor', morre: 's_morre', desperta: 's_desperta', murmura: 's_murmura', engasga: 's_engasga', busca: 's_busca', canta: 's_canta' },
  ressecado: { ataca: 's_seco_ataca', grito: 's_seco_grito', dor: 's_seco_dor', morre: 's_seco_morre', busca: 's_seco_estala', respira: 's_seco_respira', geme: 's_seco_geme', estalo: 's_seco_estala', murmura: 's_seco_respira', engasga: 's_seco_respira', ofega: 's_seco_respira', desperta: 's_seco_estala' },
  encharcado: { ataca: 's_enc_ataca', grito: 's_enc_grito', dor: 's_enc_dor', morre: 's_enc_morre', respira: 's_enc_respira', geme: 's_enc_geme', murmura: 's_enc_respira', engasga: 's_enc_respira', ofega: 's_enc_respira' },
};
/** Estado → [o que diz, segundos mínimo e máximo até a próxima, volume] */
const HUMOR = { dormente: [['respira', 14, 40, 0.35]], despertando: [['estalo', 1.2, 2.6, 0.9]], vagando: [['respira', 3.4, 6.5, 0.9], ['murmura', 9, 22, 0.9], ['estalo', 12, 26, 0.7]], investigando: [['estalo', 2, 4.6, 1], ['respira', 3, 5, 1]], procurando: [['busca', 2.6, 5.5, 1], ['estalo', 3, 7, 1]], perseguindo: [['ofega', 1.1, 2.3, 1.05], ['geme', 3, 6, 1]], atacando: [['ataca', 1.3, 2.6, 0.95]], caido: [['engasga', 2, 4.5, 0.9]] };
/** Jeito próprio de cada corpo: o recente ainda resmunga feito gente; o seco range e quase não geme; o encharcado se ouve respirar sem parar; quem canta canta */
const JEITO = {
  recente: { vagando: [['murmura', 4, 9, 1.1], ['respira', 4, 8, 0.9]], procurando: [['busca', 2.2, 4.5, 1.05], ['murmura', 4, 8, 1.1]] },
  ressecado: { vagando: [['estalo', 3, 7, 1], ['respira', 6, 12, 1], ['geme', 24, 60, 0.8]], procurando: [['busca', 1.6, 3.8, 1.1], ['respira', 4, 8, 1]], perseguindo: [['estalo', 0.7, 1.5, 1.2], ['ofega', 1.6, 3, 1.2]] },
  encharcado: { vagando: [['respira', 2.4, 3.8, 1.05], ['geme', 14, 32, 0.8]], perseguindo: [['ofega', 1.4, 2.2, 1.2], ['geme', 2.4, 4.6, 1]] },
  coro: { vagando: [['canta', 5, 9, 0.95], ['respira', 5, 9, 0.8]], investigando: [['canta', 3.5, 6, 1], ['estalo', 3, 6, 1]] },
};
const FORCA = { busca: 2, canta: 2, respira: 1, murmura: 1, estalo: 1, ofega: 2, geme: 2, engasga: 2, desperta: 3, dor: 3, ataca: 4, grito: 5, morre: 6 }, VOZES_JUNTAS = 7, DORME_LONGE = 5;
const CLASSE = { moto: ['motor_moto_lento', 'motor_moto_alto'], pesado: ['motor_diesel_lento', 'motor_diesel_medio'], trator: ['motor_trator'], barco: ['motor_barco'] }, CARRO = ['motor_carro_lento', 'motor_carro_medio', 'motor_carro_alto'], GIRO = { moto: [1300, 7800], pesado: [600, 2300], trator: [650, 2100], barco: [900, 4200], carro: [820, 5400] };
/** Barulhos do corpo de serenado que daSimulacao sabe fazer. Os outros (telefone no bolso, apito, chave) seguem pela tabela comum. */
export const TRATA = new Set(['gemido', 'grito', 'coro', 'passo_arrastado', 'mastigar', 'batida_porta', 'corpo_cai', 'vidro', 'porta', 'arrombar', 'quebra_madeira', 'golpe']);
/** Chefe tem peito próprio; o resto do que ele diz sai mais grave */
const DO_CHEFE = { grito: 'chefe_ruge', morre: 'chefe_morre', respira: 'respira_chefe', ofega: 'respira_chefe' };
export class Seres {
  constructor(motor) { this.m = motor; this.t = 0; this.bocas = new Map(); this.falas = new Map(); this.tick = 0; this.ativos = 0; this.ameacaPerto = 0; this.motores = new Map(); }
  ligar(sim) { this.sim = sim; this.bocas.clear(); this.falas.clear(); this.motores.clear(); this.ativos = 0; this.ameacaPerto = 0; this.acimaDaqui = 0; }
  desligar() { this.sim = null; this.bocas.clear(); this.falas.clear(); }
  boca(s) { let b = this.bocas.get(s.id); if (!b) { b = { prox: [0, 0, 0], voz: null, ate: 0, forca: 0, estado: null, tipo: s.tipo, passo: 0, v: vozDe(s) }; b.v.taxa *= s.tipo === 'encharcado' ? 0.95 : s.tipo === 'coro' ? 0.93 : 1; if (s.aparencia?.altura) b.v.taxa *= limitar(1.68 / s.aparencia.altura, 0.9, 1.14); if (s.chefe) b.v.taxa *= 0.82; this.bocas.set(s.id, b); } return b; }
  /** O serenado s diz alguma coisa, se tiver garganta e não estiver no meio de algo mais forte */
  diz(s, que, { vol = 1, forte, base } = {}) {
    if (!s || s.vivo === false && que !== 'morre') return null; const ap = s.aparencia, b = this.boca(s), f = FORCA[que] || 1; if (ap?.faltando?.includes('cabeca') && que !== 'morre') return null; if (this.t < b.ate && f <= b.forca && !forte) return null; let juntas = 0; for (const q of this.bocas.values()) if (this.t < q.ate) juntas++; if (juntas >= VOZES_JUNTAS && f < 3) return null;
    const proprio = s.chefe && DO_CHEFE[que], id = proprio || FALA[s.tipo]?.[que] || FALA.comum[que], solta = ap?.mandibula_solta, op = { x: s.x, z: s.z, k: s.k ?? 0, y: s.y, fonte: s, ...base, sexo: b.v.sexo, taxa: (proprio ? 1 : b.v.taxa) * (0.97 + this.m.s.n() * 0.06) * (solta ? 0.93 : 1), vol: vol * (solta ? 0.9 : 1) * (0.85 + 0.3 * (s.atividade ?? 0.5)), corte: solta ? 2600 : undefined, prio: f * 0.12 + (s.chefe ? 1.5 : 0), iguais: 6, motivo: base?.motivo || que };
    if (b.voz && this.t < b.ate) b.voz.parar?.(0.09); const v = this.m.tocar(id, op); if (!v) return null; b.voz = v; b.forca = f; b.ate = this.t + v.src.buffer.duration / op.taxa * 0.92; return v;
  }
  /** Barulho que a simulação já fez por ele (gemido, grito, coro, mastigar, corpo no chão) */
  daSimulacao(tipo, s, e, base) {
    if (tipo === 'gemido' || tipo === 'grito') { if (!s.serenado) return void this.m.tocar('s_geme', { x: e.x, z: e.z, k: e.k, ...base, corte: 1500, vol: 0.9, sexo: this.m.s.n() < 0.5 ? 'f' : 'm' }); this.diz(s, tipo === 'grito' ? 'grito' : 'geme', { base }); }
    else if (tipo === 'coro') this.diz(s, 'canta', { base }); else if (tipo === 'passo_arrastado') this.chega(s, e, base); else if (tipo === 'mastigar') this.m.tocar('mastiga_carne', { x: e.x, z: e.z, k: e.k, ...base, fonte: s }); else if (tipo === 'batida_porta') { const feito = this.portaEm(e); this.m.tocar(feito === 'metal' || feito === 'grade' ? 'bate_ferro' : feito === 'vidro' ? 'bate_vidraca' : 'bate_porta', { x: e.x, z: e.z, k: e.k, ...base, prio: 0.8, vol: 0.8 + 0.3 * (s.atividade ?? 0.5), espera: 0.12 }); if (this.m.s.n() < 0.3) this.m.tocar('unha_na_porta', { x: e.x, z: e.z, k: e.k, ...base, atraso: 0.35 + this.m.s.n() * 0.5 }); } else if (tipo === 'corpo_cai') this.m.tocar('corpo_cai', { x: e.x, z: e.z, k: e.k, ...base }); else if (tipo === 'vidro') this.m.tocar('vidro_quebra', { x: e.x, z: e.z, k: e.k, ...base }); else if (tipo === 'porta') this.m.tocar('golpe_porta', { x: e.x, z: e.z, k: e.k, ...base, vol: 0.7 }); else if (tipo === 'arrombar' || tipo === 'quebra_madeira') this.m.tocar('arromba', { x: e.x, z: e.z, k: e.k, ...base, prio: 1 }); else if (tipo === 'golpe') this.m.tocar('golpe_porta', { x: e.x, z: e.z, k: e.k, ...base, vol: 0.6 });
  }
  /** De que é a porta ou janela que está apanhando: 'madeira', 'metal' ou 'vidro' */
  portaEm(e) { let o = null, menor = 2; for (const q of this.sim.mundo.objetosPerto(e.x, e.z, 1.6, e.k ?? 0)) { if (!PORTAS[q.tipo]) continue; const d = Math.hypot(q.x + 0.5 - e.x, q.z + 0.5 - e.z); if (d < menor) { menor = d; o = q; } } return o ? camadaDeFora(o, this.sim.dados.moveis[o.tipo]) : 'madeira'; }
  /** Vem vindo sem ser visto: o pé arrasta e, em seguida, a garganta entrega que tipo é */
  chega(s, e, base) { const S = this.m.s, p = { x: e.x, z: e.z, k: e.k, y: s.y, fonte: s, ...base, prio: 1 }; this.m.tocar('arrasta_pe', { ...p, vol: 1.35, taxa: 0.86 + S.n() * 0.12, espera: 0.2 }); if (S.n() < 0.75) this.diz(s, s.estado === 'procurando' ? 'busca' : s.tipo === 'coro' ? 'canta' : S.n() < 0.5 ? 'respira' : 'estalo', { base: { ...base, atraso: 0.25 + S.n() * 0.25 }, vol: 1.25 }); }
  dor(s, f) { const o = { x: s.x, z: s.z, k: s.k, y: s.y, fonte: s, prio: 0.5, vol: 0.6 + 0.5 * f, atraso: 0.04 }; if (s.serenado) return void this.diz(s, 'dor', { vol: 0.6 + 0.5 * f }); if (s.especie || this.sim.dados.animais[s.tipo]) { const a = this.sim.dados.animais[s.especie || s.tipo]; return a?.sons?.dor ? undefined : void this.m.tocar('ganido', o); } this.m.tocar(f > 0.5 ? 'dor_forte' : 'dor_curta', { ...o, ...vozDe(s), canal: 'fala' }); }
  morreu(s, causa) { const cabeca = s.aparencia?.faltando?.includes('cabeca') || s.partes?.cabeca <= 0; if (s.serenado) { if (!cabeca) this.diz(s, 'morre', { forte: true }); else { const b = this.bocas.get(s.id); b?.voz?.parar?.(0.03); this.m.tocar('jorro_sangue', { x: s.x, z: s.z, k: s.k, atraso: 0.1 }); } this.m.tocar('corpo_cai', { x: s.x, z: s.z, k: s.k, atraso: 0.4, vol: 0.9, espera: 0.1 }); this.bocas.delete(s.id); return; } if (s.especie || this.sim.dados.animais[s.tipo]) return void this.m.tocar('corpo_cai', { x: s.x, z: s.z, k: s.k, vol: 0.5, taxa: 1.3, atraso: 0.15 }); if (causa !== 'sumiu') this.m.tocar('morte', { x: s.x, z: s.z, k: s.k, fonte: s, ...vozDe(s), canal: 'fala', prio: 1.5 }); }
  mudou({ ser: s, antes, depois }) { if (!s?.serenado) return; if (depois === 'despertando') this.diz(s, 'desperta'); else if (depois === 'caido' && antes !== 'dormente') this.diz(s, 'engasga', { vol: 1 }); else if (depois === 'perseguindo' && antes !== 'atacando') this.diz(s, this.m.s.n() < 0.35 ? 'grito' : 'ataca', { vol: 0.95 }); const b = this.bocas.get(s.id); if (b) b.prox = [0.4, 1.5, 3].map((v) => this.t + v + this.m.s.n() * 2); }
  /** Pisada de serenado: pé que arrasta, água no sapato, junta seca. Em cima da laje chega o baque. */
  passo(s) {
    const { sim } = this, j = sim.jogador, m = sim.mundo, k = s.k ?? 0, b = this.boca(s), acima = k === j.k + 1 && m.coberto(j.x, j.z, j.k), d = Math.hypot(s.x - j.x, s.z - j.z); if (d > 30) return; const S = this.m.s; b.passo ^= 1; const mat = materialDoPiso(m.piso(s.x, s.z, k)), anda = limitar((s.vel || 0.5) / 1.6, 0.25, 1.2), p = { x: s.x, z: s.z, k, y: s.y, canal: 'ameaca', motivo: 'passo', iguais: 6, espera: 0.02 };
    if (acima && d < 9) { this.acimaDaqui = this.t; this.m.tocar(`passo_${mat === 'taco' || mat === 'tabua' ? 'tabua' : 'carpete'}`, { ...p, vol: 1.5 * anda, ref: 4, corte: 620, forca: 0.72, taxa: 0.72 + S.n() * 0.06 }); if (S.n() < 0.35) this.m.tocar('arrasta_pe', { ...p, vol: 1.2, ref: 4, corte: 780, forca: 0.7, taxa: 0.8 }); return; }
    if (s.chefe && !s.rasteja) { const [id, vol, taxa] = ACENTO[s.chefe] || ACENTO.regente; this.m.tocar('passo_chefe', { ...p, vol: 0.6 + 0.35 * anda, taxa: (b.passo ? 1 : 0.95) * (0.97 + S.n() * 0.06), prio: 1.5 }); this.m.tocar(`passo_${mat}`, { ...p, vol: 0.5 * anda, taxa: 0.8 }); return void this.m.tocar(id, { ...p, vol, taxa: taxa * (0.95 + S.n() * 0.1), atraso: 0.05 + S.n() * 0.04, prio: 1 }); }
    if (s.rasteja) return void this.m.tocar(S.n() < 0.6 ? 'arrasta_corpo' : 'unha_na_porta', { ...p, vol: 0.75, iguais: 3, espera: 0.4 }); this.m.tocar(`passo_${mat}`, { ...p, vol: 0.62 * anda * (b.passo ? 1 : 0.72), taxa: (s.tipo === 'encharcado' ? 0.88 : 0.96) + S.n() * 0.07 }); if (!b.passo || S.n() < 0.25) this.m.tocar('arrasta_pe', { ...p, vol: 0.8 * anda, atraso: 0.06, taxa: 0.9 + S.n() * 0.15 });
    if (s.tipo === 'encharcado') this.m.tocar('passo_lama', { ...p, vol: 0.55, atraso: 0.02 }); else if (s.tipo === 'ressecado' && S.n() < 0.5) this.m.tocar('s_seco_estala', { ...p, vol: 0.55, atraso: 0.05 });
  }
  // ---- gente falando ------------------------------------------------------------------------------------------------------
  falando(s) { return (this.falas.get(s.id) ?? -1) > this.t; }
  /** A fala sai enrolada, com o ritmo do texto: dá para saber quem é, de onde vem e o tom, nunca a palavra */
  fala({ ser, texto, dur }) {
    if (!ser || !texto) return; const { sim } = this, j = sim.jogador, eu = ser === j, d = Math.hypot((ser.x ?? j.x) - j.x, (ser.z ?? j.z) - j.z); if (d > 26) return; const v = vozDe(ser), idade = ser.aparencia?.idade ?? ser.idade ?? 35, tom = Math.round(v.taxa * (idade < 14 ? 1.3 : idade > 62 ? 0.93 : 1) * 25) / 25, frase = texto.length > 84 ? texto.slice(0, texto.lastIndexOf(' ', 84)) : texto; this.falas.set(ser.id, this.t + (dur ?? 2.5));
    this.m.tocar('fala', { p: { texto: frase, sexo: v.sexo, tom, rouca: idade > 62 || !!ser.doente }, x: ser.x ?? j.x, z: ser.z ?? j.z, k: ser.k ?? j.k, fonte: ser, canal: 'fala', vol: eu ? 0.7 : 1, prazo: 0.9, taxa: 1, motivo: 'fala', prio: 0.5 });
  }
  // ---- a cada quadro ---------------------------------------------------------------------------------------------------
  quadro(dt) { if (!this.sim) return; this.t += dt; this.tick -= dt; if (this.tick <= 0) { this.tick = 0.2; this.#serenados(); if (this.falas.size > 80) this.falas.clear(); } this.#veiculos(); roncar(this, this.sim, this.m); }
  #serenados() {
    const { sim, m } = this, j = sim.jogador, S = m.s; let ativos = 0, perto = 0, cx = 0, cz = 0, longe = 0, andam = 0; const proximos = []; for (const s of sim.serenados.lista) {
      if (!s.vivo) continue; const dx = s.x - j.x, dz = s.z - j.z, d = Math.hypot(dx, dz); if (d > 75) continue; const acordado = s.estado !== 'dormente' && s.estado !== 'morto', a = acordado ? Math.max(0.25, s.atividade ?? 0.5) : 0; if (acordado) { ativos++; perto += a * Math.max(0, 1 - d / 48) * (s.k === j.k ? 1 : 0.6); if (d > 13 && s.k >= 0) { longe++; cx += s.x; cz += s.z; if ((s.vel || 0) > 0.15) andam++; } }
      if (d < (s.estado === 'perseguindo' || s.estado === 'procurando' || s.estado === 'investigando' || s.tipo === 'coro' ? 26 : 17) && Math.abs((s.k ?? 0) - j.k) <= 1) proximos.push(s, d); }
    this.ativos = ativos; this.ameacaPerto = perto; const n = proximos.length / 2; if (n > 12) { const l = []; for (let i = 0; i < n; i++) l.push([proximos[i * 2], proximos[i * 2 + 1]]); l.sort((a, b) => a[1] - b[1]); proximos.length = 0; for (const [s, d] of l.slice(0, 12)) proximos.push(s, d); }
    for (let i = 0; i < proximos.length; i += 2) {
      const s = proximos[i], d = proximos[i + 1], b = this.boca(s), h = JEITO[s.tipo]?.[s.estado] || HUMOR[s.estado]; b.visto = this.t; if (s.comendo && s.estado !== 'perseguindo') { m.manter(`come:${s.id}`, 'devora', { x: s.x, z: s.z, k: s.k, canal: 'ameaca', guarda: 0.7, sai: 0.25, vol: 0.9 }); continue; } if (!h || s.agarra && s.estado !== 'atacando') continue; if (s.estado === 'dormente' && (d > DORME_LONGE || (s.atividade ?? 0) < 0.12)) continue; if (b.estado !== s.estado) { b.estado = s.estado; b.prox = [0, 1, 2].map((q) => this.t + (h[q]?.[1] ?? 5) * S.n()); }
      for (let q = 0; q < h.length; q++) { const [que, de, ate, vol] = h[q]; if (this.t < b.prox[q]) continue; b.prox[q] = this.t + de + S.n() * (ate - de); this.diz(s, que, { vol }); break; }
    }
    // muita gente ao longe vira uma massa só: gemido de rua e pé arrastado
    if (longe >= 5) { const p = { x: cx / longe, z: cz / longe, k: 0, canal: 'ameaca', guarda: 1.6, sai: 3, entra: 3, ref: 9, queda: 0.8, ate: 150 }; m.manter('horda', 's_horda', { ...p, vol: limitar((longe - 3) / 22, 0.12, 1) }); if (andam >= 6) m.manter('horda_pes', 's_multidao_pes', { ...p, vol: limitar(andam / 26, 0.15, 1) }); }
    if (this.bocas.size > 60) for (const [id, b] of this.bocas) if (this.t - (b.visto ?? 0) > 20 && this.t > b.ate) this.bocas.delete(id);
  }
  // ---- veículos -----------------------------------------------------------------------------------------------------------
  /** Perto, o motor fica baixo o bastante para deixar ouvir passo e fala; longe, cai devagar e só perde o brilho. */
  #veiculos() {
    const { sim, m } = this, j = sim.jogador; this.dentroDe = null; if (!sim.veiculos?.lista) return; for (const v of sim.veiculos.lista) {
      const meu = j.veiculo === v.id; if (meu) this.dentroDe = v; const roda = Math.abs(v.vel || 0), vivo = v.motor === 'ligado' || (v.motor && v.motor.ligado); if (!vivo && roda < 0.4 && !v.sirene && !(v.alarme?.toca > 0)) continue; const d = Math.hypot(v.x - j.x, v.z - j.z); if (d > 420) continue; const f = sim.dados.veiculos[v.modelo] || {}, classe = f.classe, p = { x: v.x, z: v.z, k: v.k, y: v.y, guarda: 0.35, sai: 0.3, livre: meu };
      if (vivo) {
        const ids = CLASSE[classe] || CARRO, [min, max] = GIRO[classe] || GIRO.carro, r = limitar(v.rotacao ?? 0.2, 0, 1), rpm = min + (max - min) * r, ajuste = 0.94 + ((mistura('motor', v.id) % 100) / 100) * 0.12, falha = v.falhando ? 0.75 + 0.25 * Math.sin(this.t * 23) * Math.sin(this.t * 7.1) : 1, carga = 0.62 + 0.38 * Math.abs(v.entrada?.acel || 0);
        for (let i = 0; i < ids.length; i++) { const c = ROTACAO_BASE[ids[i]], a = ROTACAO_BASE[ids[i - 1]], q = ROTACAO_BASE[ids[i + 1]]; let g = 1; if (a && rpm < c) g = degrauSuave(a * 1.1, c * 0.95, rpm); if (q && rpm > c) g = 1 - degrauSuave(c * 1.05, q * 0.9, rpm); m.manter(`motor:${v.id}:${i}`, ids[i], { ...p, vol: Math.sqrt(g) * (meu ? 0.4 : 0.34) * carga * falha, taxa: limitar((rpm / c) * ajuste, 0.55, 1.9), ref: 5, queda: 0.52, ate: 430, corte: meu && f.fechado ? 2200 : undefined, canal: 'efeito', motivo: 'motor' }); }
        if (v.falhando && m.s.n() < 0.02) m.tocar('motor_falha', { ...p, vol: 0.5 });
      }
      if (roda > 0.6 && classe !== 'barco') m.manter(`roda:${v.id}`, 'pneu_rola', { ...p, vol: limitar(roda / 16, 0.05, 1) * (classe === 'bicicleta' ? 0.3 : 0.6), taxa: 0.75 + Math.min(0.6, roda / 40), ref: 4, ate: 120 }); else if (roda > 0.6) m.manter(`roda:${v.id}`, 'agua_corre', { ...p, vol: limitar(roda / 8, 0.1, 1), ate: 70 }); if (roda > 5 && (v.derrapa || v.patina) && m.s.n() < 0.08) m.tocar('freada', { ...p, vol: 0.7, espera: 0.8, iguais: 1 });
      if (v.sirene) m.manter(`sirene:${v.id}`, 'sirene', { ...p, queda: 0.7, ate: 500 }); if (v.alarme?.toca > 0) m.manter(`alarme:${v.id}`, 'alarme', { ...p, queda: 0.8, ate: 330 });
    }
  }
}
