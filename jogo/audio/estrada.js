// Estrada, fio, aeroporto e orelhão atendido: quebra-molas, vento no viaduto, placa solta, lataria esfriando, transformador e gato de luz, gongo e sirene do aeroporto. Junta-se a Acontecimentos.
import { limitar, degrauSuave } from '../core/contas.js'; import { frases } from '../core/texto.js'; import { mistura } from '../core/sementes.js'; import { TERMINAL, noAeroporto } from '../world/geracao/regioes/aeroporto_traco.js';
export const EVENTOS_ESTRADA = ['veiculo:lombada', 'aeroporto:voo', 'aeroporto:sirene', 'orelhao:atendeu', 'frase'];
const temLugar = (e) => Number.isFinite(e?.x) && Number.isFinite(e?.z), dentroDe = (r, x, z) => x >= r.x && z >= r.z && x < r.x + r.w && z < r.z + r.d;
/** Saguão e embarque do terminal: pé-direito enorme e vidro */
export const noSaguao = (tipo, x, z) => tipo === 'estacao' && dentroDe(TERMINAL, x, z);
/** Placa → velocidade: chapa grande bate mais grave */
const PLACA = { outdoor: 0.76, placa_estrada: 0.92, placa_br: 1, placa_saida: 1.04, placa_rodovia: 1.5 };
/** Laço do fio que passa por este objeto, ou null: transformador e gato de luz só cantam com rede */
export function fioVivo(sim, o) {
  if ((o.tipo !== 'transformador' && o.tipo !== 'gato_luz') || o.quebrada || o.queimado) return null; const v = sim.energia?.rede?.em?.(o.x, o.z)?.v ?? 0; if (!(v > 0.3)) return null; return o.tipo === 'transformador' ? ['trafo', { vol: 0.55 + 0.45 * v }] : ['gato_zumbe', { vol: 0.5 + 0.5 * v, taxa: 0.97 + (mistura('gato', String(o.id)) % 60) / 1000 }];
}
export const ESTRADA = {
  contadoNaEstrada(s) { if (s.tipo === 'golpe') return this.marcado(s, 'veiculo:lombada'); return s.tipo === 'telefone' && s.fonte?.tipo === 'alto_falante' && this.marcado(s, 'aeroporto:voo'); },
  /** Eixo da frente, eixo de trás e o que estava solto. Quem vai dentro ouve a carga mais do que a suspensão. */
  $veiculo_lombada(e) {
    const v = e.veiculo; if (!temLugar(e) || !v) return; const f = limitar(e.forca ?? 0.3, 0, 1), m = this.sim.dados.veiculos?.[v.modelo] || {}, pesado = m.classe === 'pesado' || m.classe === 'trator', leve = m.classe === 'moto' || m.classe === 'bicicleta', taxa = (pesado ? 0.74 : leve ? 1.32 : 1) * (0.97 + this.m.s.n() * 0.06), p = { x: e.x, z: e.z, k: e.k }, op = { taxa, prio: 0.5, livre: !!e.dentro };
    if (f < 0.38 || m.classe === 'bicicleta') this.toca('suspensao_leve', p, { ...op, vol: 0.55 + f }); else this.toca('suspensao_bate', p, { ...op, vol: 0.45 + 0.6 * f }); if (leve) { if (f > 0.5) this.toca('lataria_fina', p, { ...op, vol: 0.5 * f, atraso: 0.05 }); return; }
    const kg = this.sim.veiculos?.pesoDaCarga?.(v) || 0, solta = limitar(0.2 + kg / 60 + (pesado ? 0.3 : 0), 0, 1) * degrauSuave(0.1, 0.8, f); if (solta > 0.06) this.toca('carga_solta', p, { livre: !!e.dentro, taxa: pesado ? 0.82 : 1, vol: 0.3 + 0.9 * solta, atraso: 0.13 + 0.05 * this.m.s.n() }); if (f > 0.6) this.toca('lataria', p, { ...op, vol: 0.5 * f, atraso: 0.03 }); if (pesado && f > 0.45) this.toca('corrente', p, { livre: !!e.dentro, vol: 0.4 * f, atraso: 0.2, taxa: 0.8 });
  },
  // ---- aeroporto ---------------------------------------------------------------------------------------------------------------
  gongo(p) { return this.toca('gongo', { x: p.x, z: p.z, k: p.k ?? 1 }, { prio: 1, queda: 0.7, ate: 190, livre: true, espera: 5, iguais: 1, prazo: 1.5 }); }, $aeroporto_voo(e) { if (temLugar(e)) this.gongo(e); },
  /** Sirene de motor do aeroporto. O laço dura enquanto a simulação não disser que parou. */
  $aeroporto_sirene(e) { if (!temLugar(e)) return; const c = `${Math.floor(e.x)},${Math.floor(e.z)}`; this.sirenes ??= new Map(); if (e.ligada === false) { if (this.sirenes.delete(c)) this.m.largar(`sirene_velha:${c}`, 2.5); } else this.sirenes.set(c, { x: e.x, z: e.z, k: e.k ?? 0 }); },
  /** O som contínuo 'sirene' que é desta sirene velha, e não da de rua */
  sireneVelha(s) { return noAeroporto(s.x, s.z) || s.fonte?.tipo === 'sirene_aeroporto' || [...(this.sirenes?.values() || [])].some((q) => Math.abs(q.x - s.x) < 3 && Math.abs(q.z - s.z) < 3); },
  // ---- orelhão -------------------------------------------------------------------------------------------------------------------
  atenderam(o) { const p = temLugar(o) ? { x: o.x + 0.5, z: o.z + 0.5, k: o.k } : this.sim.jogador; this.toca('orelhao_respira', p, { canal: 'fala', prio: 1.5, prazo: 2, taxa: 1, espera: 4 }); }, $orelhao_atendeu(e) { if (e.de) this.atenderam(e.de); },
  /** Enquanto a simulação só conta em palavras que alguém atendeu, a frase é o aviso */
  $frase(e) { if (!e.texto) return; this.atendeu ??= new Set(frases('improviso.orelhao.atendeu')); if (!this.atendeu.has(e.texto)) return; const j = this.sim.jogador; this.atenderam(this.sim.mundo.objetosPerto(j.x, j.z, 3, j.k).find((o) => o.tipo === 'orelhao')); },
};
/** Vento no tabuleiro: em cima o assobio da defensa, embaixo só o ronco do vão */
function viaduto(A) {
  const { sim, m } = A, j = sim.jogador, M = sim.mundo; if (A.t >= (A.vaoEm ?? 0)) { A.vaoEm = A.t + 0.6; const solto = j.k >= 0 && !M.predio?.(j.x, j.z, j.k) && !M.comodo(j.x, j.z, j.k), cima = solto && j.k >= 1, baixo = solto && j.k === 0 && !!M.piso(j.x, j.z, 1) && !M.predio?.(j.x, j.z, 1) && !M.comodo(j.x, j.z, 1); A.vao = cima ? 1 : baixo ? 0.5 : 0; A.ventoAqui = A.vao || A.t >= (A.placaEm ?? 0) - 1 ? sim.clima.agora(j.x, j.z).vento?.forca || 0 : A.ventoAqui; }
  if (!A.vao) return; const carro = !!j.veiculo; m.manter('viaduto', 'vento_viaduto', { canal: 'ambiente', vol: A.vao * (0.22 + 0.85 * degrauSuave(0.05, 0.7, A.ventoAqui || 0)) * (carro ? 0.5 : 1), corte: A.vao < 1 ? 620 : carro ? 1300 : 19000, guarda: 1.6, sai: 2.2, entra: 2, motivo: 'viaduto' });
}
/** Uma em cada três placas perdeu um parafuso; com vento, a mais perto delas bate de tempos em tempos */
function placa(A) {
  if (A.t < (A.placaEm ?? 6)) return; const { sim, m } = A, j = sim.jogador, S = m.s, w = A.ventoAqui ?? (sim.clima.agora(j.x, j.z).vento?.forca || 0); A.ventoAqui = undefined; A.placaEm = A.t + 5 + S.n() * 4; if (j.k < 0 || w < 0.26) return; let o = null, menor = 1e9; for (const q of sim.mundo.objetosPerto(j.x, j.z, 45, 0)) { if (!PLACA[q.tipo] || q.quebrada || mistura('solta', String(q.id)) % 3) continue; const d = Math.hypot(q.x - j.x, q.z - j.z); if (d < menor) { menor = d; o = q; } } if (!o) return;
  A.placaEm = A.t + (9 + S.n() * 34) * (1.3 - 0.8 * Math.min(1, w)); const p = { x: o.x + 0.5, z: o.z + 0.5, k: o.k }; m.tocar('placa_bate', { ...p, vol: 0.45 + 0.65 * w, taxa: PLACA[o.tipo] * (0.96 + S.n() * 0.08), motivo: 'vento' }); if (S.n() < 0.5) m.tocar('placa_range', { ...p, vol: 0.6, taxa: 0.7, atraso: 1.4 + S.n(), motivo: 'vento' });
}
/** Chapa encolhendo: motor desligado que ainda está quente, ou carro grande parado largando o calor do dia */
function esfria(A) {
  if (A.t < (A.esfriaEm ?? 3)) return; const { sim, m } = A, j = sim.jogador, S = m.s, h = sim.tempo?.hora ?? 12, tarde = h >= 17.5 && h < 23.5 ? 1 - degrauSuave(20.5, 23.5, h) : 0; A.esfriaEm = A.t + 2.5 + S.n() * 3; let v = null, forca = 0; for (const q of sim.veiculos?.lista || []) { if (q.motor === 'ligado' || q.motor === 'falhando' || q.k !== j.k || q.queimado) continue; const d = Math.hypot(q.x - j.x, q.z - j.z); if (d > 15) continue; const c = sim.dados.veiculos?.[q.modelo]?.classe; if (c === 'bicicleta' || c === 'carroca' || c === 'barco') continue; const f = Math.max(limitar((q.temperatura || 0) * 1.2, 0, 1), c === 'pesado' ? 0.55 * tarde : 0) * (1 - d / 18); if (f > forca) { forca = f; v = q; } } if (!v || forca < 0.12) return;
  A.esfriaEm = A.t + (3 + S.n() * 13) * (1.5 - forca); const pesado = sim.dados.veiculos?.[v.modelo]?.classe === 'pesado'; m.tocar('metal_esfria', { x: v.x, z: v.z, k: v.k, vol: 0.45 + 0.55 * forca, taxa: (pesado ? 0.76 : 1.1) * (0.94 + S.n() * 0.12), motivo: 'esfria' });
}
export function daEstrada(A) { if (A.sirenes?.size) for (const [c, p] of A.sirenes) A.m.manter(`sirene_velha:${c}`, 'sirene_velha', { ...p, guarda: 1.5, sai: 2.5, entra: 1, queda: 0.6, ate: 900, prio: 1, motivo: 'sirene' }); if (A.rapido) return; viaduto(A); placa(A); esfria(A); }
