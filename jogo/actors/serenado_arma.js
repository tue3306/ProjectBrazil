// Infectado que morreu de arma na mão. A mão endureceu em volta do cabo e o dedo ainda aperta: não mira, não recarrega, não sabe o que segura.
// Sempre avisa (o braço sobe tremendo) antes de atirar, aponta para onde a pessoa ESTAVA, e o primeiro tiro nunca acerta. O estampido chama a rua inteira.
import { limitar, misturar, anguloPara, seguir } from '../core/contas.js';
import { Sorteio } from '../core/sementes.js';
import { rajadaPerdida } from '../sim/combate_tiro.js';
import { pose, virar } from './serenado_mente.js';

const tiro = (sis, tipo) => sis.sim.dados['balance/combate'].fogo[tipo];
/** Dá (ou devolve, vindo do salvamento) a arma de quem nasce. guardada: undefined = sortear; null = não tem; [tipo, carga, cond] = é esta. */
export function armar(sis, s, guardada) {
  s.tArma = 0; s.mira = null; s.atirou = 0; const { sim } = sis, B = sis.B.armados; if (guardada === null || !B) return;
  if (guardada) { const [tipo, carga, cond, placa] = guardada; const F = tiro(sis, tipo); if (placa > 0) porEscudo(sis, s, placa); if (F && sim.dados.itens[tipo]) porNaMao(sis, s, tipo, limitar(Math.floor(carga) || 0, 0, F.capacidade), limitar(cond ?? 0.5, 0.05, 1)); return; }
  const armas = B.armas[s.traje]; if (!armas || s.partes.braco_d <= 0 || s.rasteja) return; const so = new Sorteio((s.semente ^ 0x2f6e2b1) >>> 0), j = sim.jogador;
  if (sim.tempo.dia <= B.calmo_dias && j && Math.hypot(s.x - j.x, s.z - j.z) < B.calmo_m) return; // quem acabou de nascer não encontra bala na esquina
  if (s.partes.braco_e > 0 && so.chance(B.escudo?.[s.traje] || 0)) porEscudo(sis, s, so.entre(0.3, 0.8)); // morreu com a placa presa no braço: de frente, bala não resolve
  const p = sim.colapso?.em ? sim.colapso.em(s.x, s.z) : 0.3; if (!so.chance(limitar(B.leva[s.traje] * misturar(B.colapso[0], B.colapso[1], limitar(p, 0, 1)), 0, 1))) return;
  const tipo = so.porPeso(armas), F = tiro(sis, tipo); if (!F || !sim.dados.itens[tipo]) return; porNaMao(sis, s, tipo, Math.min(F.capacidade, so.inteiro(B.carga[0], B.carga[1])), so.entre(...B.cond));
}
function porEscudo(sis, s, cond) { s.maos = { dir: s.maos?.dir || null, esq: sis.sim.itens.criar('escudo_balistico', { cond: Math.round(cond * 100) / 100, sangue: 0.4 }) }; }
function porNaMao(sis, s, tipo, carga, cond) { s.maos = { dir: sis.sim.itens.criar(tipo, { cond: Math.round(cond * 100) / 100, carga, sujo: 0.5 }), esq: s.maos?.esq || null }; s.tArma = sis.B.armados.espera_s[0] * 0.5; }
/** Como vai para o salvamento. */
const c2 = (v) => Math.round((v ?? 0.5) * 100) / 100;
export const guardarArma = (s) => { const d = s.maos?.dir, e = s.maos?.esq; return d ? [d.tipo, d.carga || 0, c2(d.cond), ...(e ? [c2(e.cond)] : [])] : e ? ['', 0, 0, c2(e.cond)] : undefined; };
/** A mão abriu: morreu, perdeu o braço ou virou outra coisa. A arma fica no chão com o que sobrou de bala. */
export function largarArma(sis, s, lado) { const M = s.maos; s.mira = null; if (!M) return null; for (const l of lado ? [lado] : ['dir', 'esq']) if (M[l]) { sis.sim.combate.soltarNoChao(M[l], s, 0.5); M[l] = null; } if (!M.dir && !M.esq) s.maos = null; return null; }

/** Chamado a cada passo de quem persegue. Devolve true quando está parado de braço erguido (e então não anda). */
export function armado(sis, s, t, dt, completo) {
  const item = s.maos?.dir; if (!item) return false; const B = sis.B.armados, { sim } = sis, so = sis.sorteio;
  if (!completo || s.rasteja || s.fogo > 0 || s.partes.braco_d <= 0) { s.mira = null; return false; }
  if (s.mira) {
    const M = s.mira; M.t += dt; s.vel = seguir(s.vel, 0, 8, dt); if (s.tonto > 0 || s.zonzo > 0) { baixar(sis, s); return false; }
    virar(s, M.ang, B.vira * dt); if (M.t < M.dur) { if (s.pose.acao !== 'mira_frouxa') { pose(s, 'mira_frouxa', M.dur); s.pose.t = M.t; s.pose.arma = item.tipo; } return true; }
    if (!M.foi) { M.foi = true; apertar(sis, s, t, item); return true; } if (M.t < M.dur + B.depois_s) return true; baixar(sis, s); return false;
  }
  if ((s.tArma -= dt) > 0) return false; s.tArma = so.entre(...B.espera_s) * misturar(1.5, 0.9, s.atividade);
  const d = Math.hypot(t.x - s.x, t.z - s.z); if (d < B.de_m || d > B.ate_m || sim.segundos - s.vendo > 0.6 || Math.abs((t.y || 0) - s.y) > B.desnivel_m || !so.chance(B.tenta)) return false;
  if (!sim.mundo.ve(s.x, s.z, s.y + 1.3, t.x, t.z, (t.y || 0) + 1.1)) return false;
  // aponta para onde a pessoa está AGORA: quem sai da frente enquanto o braço sobe já não está mais lá
  s.mira = { t: 0, dur: so.entre(...B.aviso_s) * (s.tipo === 'ressecado' ? B.seco_demora : 1), ang: anguloPara(t.x - s.x, t.z - s.z), foi: false }; s.vel = 0; pose(s, 'mira_frouxa', s.mira.dur); s.pose.arma = item.tipo;
  sim.som.emitir({ tipo: 'recarregar', x: s.x, z: s.z, k: s.k, alcance: B.aviso_som_m, fonte: s }); sim.eventos.emitir('ameaca:mira', { ser: s, alvo: t, arma: item.tipo, dura: s.mira.dur });
  if (t === sim.jogador) { sim.eventos.emitir('ameaca', { ser: s }); sis.dizer('ameaca.arma_sobe', 'medo', 25); } return true;
}
function baixar(sis, s) { s.mira = null; s.tArma = Math.max(s.tArma, sis.sorteio.entre(...sis.B.armados.espera_s) * 0.6); if (s.pose.acao === 'mira_frouxa' || s.pose.acao === 'atirar') pose(s, 'parado'); }
function apertar(sis, s, t, item) {
  const B = sis.B.armados, { sim } = sis, so = sis.sorteio, eu = t === sim.jogador;
  if (!(item.carga > 0) || so.chance(s.umid * B.molhado_falha)) { sim.som.emitir({ tipo: 'recarregar', x: s.x, z: s.z, k: s.k, alcance: 6, fonte: s }); sim.eventos.emitir('erro_golpe', { de: s, arma: item.tipo, motivo: item.carga > 0 ? 'falhou' : 'vazia' }); if (eu) sis.dizer(item.carga > 0 ? 'ameaca.arma_falhou' : 'ameaca.arma_vazia', 'mundo', 40); return; }
  const d = Math.max(1, Math.hypot(t.x - s.x, t.z - s.z)), torto = so.sino() * B.torto * (s.tipo === 'ressecado' ? B.seco_treme : 1), longe = Math.atan2(B.erra_m, d) * (so.chance(0.5) ? 1 : -1);
  const ang = s.mira.ang + (s.atirou === 0 ? longe + torto * 0.3 : torto); s.atirou++; pose(s, 'atirar', 0.4); s.pose.arma = item.tipo;
  const v = t.veiculo ? sim.veiculos.porId?.(t.veiculo) : null, fechado = v && !(sim.veiculos.alcanca?.(v, s.x, s.z)); // dentro de carro fechado, a lataria leva o tiro
  rajadaPerdida(sim.combate, s, item, ang, { abre: B.abre, gente: B.dano_gente, teto: B.teto_gente, origem: 'tiro_perdido', poupa: fechado ? t : null, sem_cabeca: true });
  if (v && s.atirou > 1 && so.chance(B.pega_no_carro)) sim.veiculos.golpear?.(v, s.x, s.z, B.dano_no_carro, s); if (eu) sis.dizer('ameaca.arma_atirou', 'medo', 30);
}
