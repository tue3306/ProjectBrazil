// Fogo aceso por alguém e luz de mão: laço de cada fogueira, tambor, tocha e pavio, lenha molhada chiando, lanterna que falha, troca de pilha e a explosão em camadas. Junta-se a Acontecimentos.
//   O fogo que se alastra (sim.fogo.focos) continua em ambiente.js; aqui é a chama que tem dono (sim.fogo.chamas.acesos) e a que vai na mão.
import { limitar, degrauSuave } from '../core/contas.js'; import { sexoDe, vozDe } from './tabelas.js';
export const EVENTOS_FOGO = ['luz:apagou', 'luz:pilha', 'luz:falhou', 'luz:acabou', 'luz:estalou', 'luz:visao', 'luz:fincou', 'luz:espantou', 'fogueira:estagio', 'fogueira:sentou', 'fogueira:conversa', 'fogueira:carvao', 'lugar:fogo'];
/** Móvel de fogo → [receita, volume, velocidade, até quantos metros vale a pena pedir] */
const CHAMA = { fogueira: ['fogueira', 1, 1, 40], tambor_fogo: ['tambor_fogo', 1, 1, 60], fogao_lenha: ['fogueira', 0.6, 0.9, 16], tocha_fincada: ['tocha_chama', 0.9, 0.96, 18], lamparina_acesa: ['lamparina_chama', 1, 1, 6], lampiao: ['lamparina_chama', 1.2, 0.86, 7], garrafa_vela: ['lamparina_chama', 0.45, 1.3, 3], vela_acesa: ['lamparina_chama', 0.4, 1.36, 3] };
const NA_MAO = { tocha: ['tocha_chama', 0.8, 1], lamparina: ['lamparina_chama', 0.8, 1.04], lampiao_gas: ['lamparina_chama', 1, 0.88], vela: ['lamparina_chama', 0.4, 1.36], vela_garrafa: ['lamparina_chama', 0.4, 1.3] };
const temLugar = (e) => Number.isFinite(e?.x) && Number.isFinite(e?.z), centro = (o) => ({ x: o.x + 0.5, z: o.z + 0.5, k: o.k });
/** Segundos de som da pilha entrando: começa antes do fim da troca para a tampa fechar junto com a luz */
const FECHA_S = 1.3;
export const FOGO = {
  jeitoDaLuz(i) { const d = this.sim.dados.itens?.[i?.tipo]; return !d ? null : d.pilhas || d.solar ? 'pilha' : d.quimica ? 'quimica' : 'chama'; },
  /** O estalo genérico que a simulação manda junto com o evento da luz */
  contadoNoFogo(s, meu) { return !!meu && (s.tipo === 'tranca' || s.tipo === 'estalo') && (this.t - (this.luzEm ?? -9) < 0.35 || (s.tipo === 'tranca' && !!this.sim.lume?.mao?.trocando)); },
  naMao(id, op) { return this.toca(id, this.sim.jogador, op); },
  // ---- luz de mão ---------------------------------------------------------------------------------------------------------
  $luz_acendeu(e) {
    if (e.volta || e.rede) return void this.m.tocar('luz_volta', { canal: 'ambiente', vol: 0.8 }); const q = this.jeitoDaLuz(e.item); if (!q) return void this.naMao('interruptor', { vol: 0.8 }); if (q === 'pilha') return void this.naMao('lanterna_liga', {}); if (q === 'quimica') return;
    const tocha = e.item.tipo === 'tocha'; this.naMao(this.m.s.n() < 0.5 ? 'fosforo' : 'isqueiro', { vol: 0.8 }); this.naMao('fogo_pega', { atraso: 0.42, vol: tocha ? 0.75 : 0.28, taxa: tocha ? 1 : 1.35 });
  },
  $luz_apagou(e) { const q = this.jeitoDaLuz(e.item); if (q === 'pilha') this.naMao('lanterna_liga', { vol: 0.8, taxa: 0.9 }); else if (q === 'chama') this.naMao('fogo_apaga', { vol: e.item.tipo === 'tocha' ? 0.6 : 0.22, taxa: 1.5 }); },
  $luz_falhou(e) { if (this.jeitoDaLuz(e.item) !== 'pilha') return; this.naMao('lanterna_falha', { vol: 0.75 + 0.35 * (1 - limitar((e.item.carga ?? 0.1) / 0.2, 0, 1)), taxa: 0.92 + 0.14 * this.m.s.n(), espera: 0.35, iguais: 2 }); },
  $luz_acabou(e) { const q = this.jeitoDaLuz(e.item); if (q === 'pilha') this.naMao('lanterna_acaba', { vol: 1.1, prio: 1 }); else if (q === 'chama') this.naMao('fogo_apaga', { vol: 0.4, taxa: 1.35, prio: 0.5 }); },
  $luz_pilha(e) { if (e.fase === 'abre') { this.naMao('pilha_abre', { taxa: 1.04 }); this.pilha = { fechou: false }; } else if (e.fase === 'fecha' && !(this.t - (this.tampou ?? -9) < 3)) this.naMao('pilha_fecha', {}); },
  $luz_estalou(e) { if (e.item) this.naMao('bastao_estala', {}); }, $luz_visao(e) { if (typeof e.ligada !== 'boolean') return; if (e.ligada) this.naMao('visao_liga', {}); else this.naMao('lanterna_liga', { vol: 0.6, taxa: 1.2 }); },
  $luz_fincou(e) { if (temLugar(e.obj)) this.toca('tocha_finca', centro(e.obj), {}); }, $luz_espantou(e) { if (temLugar(e)) this.toca('chama_recua', e, { k: e.ser?.k ?? this.sim.jogador.k, vol: 0.9, espera: 0.12, iguais: 3 }); },
  // ---- fogueira -------------------------------------------------------------------------------------------------------------
  $fogueira_estagio(e) {
    if (!temLugar(e.obj)) return; const p = centro(e.obj), forte = CHAMA[e.obj.tipo]?.[1] >= 1 || !CHAMA[e.obj.tipo] ? 1 : 0.5, aceso = (q) => q === 'acesa' || q === 'alta', molhado = (e.obj.umida || 0) > 0.45;
    if (e.para === 'alta') this.toca('fogo_pega', p, { vol: forte, taxa: 0.8 }); else if (e.para === 'acesa') this.toca(aceso(e.de) ? 'fogo_assenta' : 'fogo_pega', p, { vol: 0.9 * forte, espera: 1.5 }); else if (e.para === 'brasa') this.toca('fogo_assenta', p, { vol: 0.85 * forte, taxa: 0.9 }); else if (e.para === 'cinza_quente') this.toca(molhado || aceso(e.de) ? 'fogo_apaga' : 'fogo_assenta', p, { vol: molhado ? 1 : 0.5 * forte, taxa: 0.86, espera: 1.5 });
  },
  $fogueira_sentou(e) { if (!e.obj) return; this.naMao('roupa', { vol: 1.3, taxa: 0.8, canal: 'corpo' }); this.naMao('larga', { vol: 0.35, taxa: 0.6, atraso: 0.18 }); this.naMao('alivio', { vol: 0.5, atraso: 0.7, canal: 'corpo', ...vozDe(this.sim.jogador) }); },
  $fogueira_conversa(e) { const s = e.ser; if (!temLugar(s) || this.seres.falando?.(s)) return; this.toca('conversa', s, { fonte: s, canal: 'fala', vol: 0.55, sexo: sexoDe(s), taxa: vozDe(s).taxa * 0.95 }); },
  $fogueira_carvao(e) { if (temLugar(e.obj)) this.toca('terra_abafa', centro(e.obj), {}); },
  /** Alguém deixou um tambor aceso: um estalo que chega antes de se ver o clarão */
  $lugar_fogo(e) { if (e.tipo === 'tambor' && temLugar(e.obj)) this.toca('fogo_assenta', centro(e.obj), { vol: 1, ref: 9, livre: true, ate: 120, taxa: 0.86, atraso: 0.5 }); },
  // ---- explosão ---------------------------------------------------------------------------------------------------------------
  /** O som anda a 340 m por segundo: de longe o clarão vem antes. Perto manda o estalo; longe só chega a cauda. O que subiu cai depois. */
  $explosao({ x, z, k, forca = 1, rojao }) {
    if (rojao || !Number.isFinite(x) || !Number.isFinite(z)) return; const j = this.sim.jogador, d = Math.hypot(x - j.x, z - j.z), p = { x, z, k: k ?? 0 }, f = limitar(forca, 0.2, 2), chega = Math.min(2.6, d / 340), S = this.m.s, op = { ate: 1e4, queda: 0.75, prazo: 1.2, iguais: 4 };
    this.toca('explosao', p, { ...op, prio: 3, vol: limitar(0.55 + f * 0.45, 0.5, 1.15), atraso: chega, taxa: limitar(1.12 - f * 0.13, 0.85, 1.12) * (0.97 + S.n() * 0.06) }); this.toca('explosao_cauda', p, { ...op, livre: true, prio: 2, vol: limitar(0.5 + f * 0.35, 0.5, 1) * (0.65 + 0.35 * degrauSuave(30, 200, d)), atraso: chega + 0.16 }); if (d > 90) return;
    this.m.apitar(limitar(1.2 - d / 40, 0, 1), 9); this.toca('estilhaco_cai', p, { prio: 1, vol: limitar(0.5 + f * 0.4, 0.5, 1.1), atraso: chega + 0.55 + S.n() * 0.25, prazo: 1.5 }); if (d < 45) this.toca('vidro_quebra', p, { atraso: chega + 0.12, vol: 0.5, taxa: 0.9 });
  },
};
/** Chamas com dono: a lista é refeita duas vezes por segundo, o laço é pedido a cada quadro */
function fogos(A) {
  const { sim, m } = A, C = sim.fogo?.chamas; if (A.t >= (A.fogosEm ?? 0)) {
    A.fogosEm = A.t + 0.5; const j = sim.jogador, l = (A.fogos = []); for (const o of C?.acesos?.values() || []) {
      const d = Math.hypot(o.x + 0.5 - j.x, o.z + 0.5 - j.z), tipo = C.tipo?.[o.tipo]; if (d > 60 || tipo === 'gas') continue; const q = CHAMA[o.tipo] || (tipo === 'lenha' ? ['fogueira', 0.7, 0.95, 24] : CHAMA.vela_acesa); if (d > q[3]) continue; const est = tipo === 'lenha' ? sim.lume?.fogos?.estagio?.(o) : null, f = C.aceso?.(o) ?? 1; if (!(f > 0)) continue; const p = { x: o.x + 0.5, z: o.z + 0.5, k: o.k };
      if (est === 'brasa' || (tipo === 'lenha' && f < 0.35)) { if (d < 9) l.push([`chama:${o.id}`, 'brasa', p, { vol: 1 }, d]); continue; } l.push([`chama:${o.id}`, q[0], p, { vol: q[1] * (est === 'alta' ? 1.25 : tipo === 'lenha' ? 0.6 + 0.45 * f : 1), taxa: q[2] * (est === 'alta' ? 0.94 : 1) }, d]);
      if (tipo !== 'lenha' || d > 16) continue; const chuva = sim.mundo.coberto(o.x, o.z, o.k) ? 0 : sim.clima.agora(o.x, o.z).chuva || 0, chia = Math.max(degrauSuave(0.12, 0.65, o.umida || 0), 0.8 * degrauSuave(0.08, 0.6, chuva)); if (chia > 0.05) l.push([`chia:${o.id}`, 'lenha_chia', p, { vol: 0.25 + 0.75 * chia }, d + 1]);
    } l.sort((a, b) => a[4] - b[4]); l.length = Math.min(l.length, 7);
  } for (const [chave, id, p, op] of A.fogos || []) m.manter(chave, id, { ...p, guarda: 1.2, sai: 0.6, entra: 0.5, motivo: 'fogo', ...op });
}
/** O que vai aceso na mão, o chiado dos óculos e a pilha entrando no fim da troca */
function naMao(A) {
  const { sim, m } = A, j = sim.jogador, mao = sim.lume?.mao; for (const lado of ['dir', 'esq']) { const i = j.maos?.[lado], q = i?.aceso && NA_MAO[i.tipo]; if (q) m.manter(`chama:mao:${lado}`, q[0], { x: j.x, z: j.z, k: j.k, y: j.y, vol: q[1] * (1 + Math.min(0.5, (j.vel || 0) * 0.12)), taxa: q[2], guarda: 0.4, sai: 0.25, entra: 0.3, motivo: 'fogo' }); }
  if (mao?.oculos?.()?.ligado) m.manter('visao', 'visao_chia', { vol: 1, canal: 'interface', guarda: 0.4, sai: 0.2, entra: 0.8, motivo: 'visao' }); const a = sim.acoes?.atual; if (A.pilha && !mao?.trocando) A.pilha = null; if (A.pilha && !A.pilha.fechou && a && a.segundos - a.t < FECHA_S * (sim.velocidade || 1)) { A.pilha.fechou = true; A.tampou = A.t; A.naMao('pilha_fecha', { taxa: 1.08 }); }
}
export function doFogo(A) { for (const f of A.fila) if (typeof f.ev === 'string' && f.ev.startsWith('luz:') && f.e) { A.luzEm = A.t; break; } fogos(A); naMao(A); }
