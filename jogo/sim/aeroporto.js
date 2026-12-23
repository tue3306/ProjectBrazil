// O Aeroporto do Planalto, só no mapa novo. Cada parte mora num aeroporto_*.js; aqui se liga, anda, salva e guarda as miudezas comuns.
//   luz (circuitos do quadro) | saguao (esteira, alto-falante, raio-x, torre, caminhão) | cofres (senhas) | sinaleiro (a ameaça do pátio) | cabine (quem ficou no cinto) | escola (aprender a pilotar) | pista (limpar e medir) | voo (o segredo do 1187) | entrada (o que se ouve lá dentro) | gente (os Retidos: aula, cartão, furto) | decolagem (o motor acorda todo mundo) | fim (o voo longo do jatinho)
// Outros perguntam: escola.nivel, pistaAcesa(x, z), pista.livre(x, z, ang), luzes(). O avião em si é actors/avioes.js.
import { Sistema } from './sistema.js';
import { t, frases } from '../core/texto.js';
import { Sorteio, mistura } from '../core/sementes.js';
import { versaoDe } from '../world/mapas.js';
import { LOTES, ROCA, PISTA_ROCA, emRet } from '../world/geracao/regioes/aeroporto_traco.js';
import { Forca } from './aeroporto_luz.js';
import { Saguao } from './aeroporto_saguao.js';
import { Cofres } from './aeroporto_cofres.js';
import { Sinaleiro } from './aeroporto_sinaleiro.js';
import { Cabine } from './aeroporto_cabine.js';
import { Escola } from './aeroporto_escola.js';
import { PistaDePouso } from './aeroporto_pista.js'; import { Hangares } from './aeroporto_hangares.js'; import { Sirenes } from './aeroporto_sirene.js';
import { Voo1187 } from './aeroporto_1187.js';
import { Entrada } from './aeroporto_entrada.js';
import { Gente } from './aeroporto_gente.js';
import { Decolagem } from './aeroporto_decolagem.js';
import { Fim } from './aeroporto_fim.js';
const CX = [740, 1144], CZ = [4480, 5630];
export class Aeroporto extends Sistema {
  constructor(sim) {
    super(sim); this.b = sim.dados['balance/aeroporto']; this.ativo = versaoDe(sim.dados) >= 2; this.perto = false; this.olha = 0; this.disse = {};
    this.forca = new Forca(this); this.saguao = new Saguao(this); this.cofres = new Cofres(this); this.sinaleiro = new Sinaleiro(this); this.cabine = new Cabine(this); this.escola = new Escola(this); this.pista = new PistaDePouso(this); this.hangares = new Hangares(this); this.sirenes = new Sirenes(this); this.voo = new Voo1187(this); this.entrada = new Entrada(this); this.gente = new Gente(this); this.decolagem = new Decolagem(this); this.fim = new Fim(this);
    this.partes = { forca: this.forca, saguao: this.saguao, cofres: this.cofres, sinaleiro: this.sinaleiro, cabine: this.cabine, escola: this.escola, pista: this.pista, hangares: this.hangares, sirenes: this.sirenes, voo: this.voo, entrada: this.entrada, gente: this.gente, decolagem: this.decolagem, fim: this.fim };
  }
  get sorte() { return this.sim.sementes.para('aeroporto'); }
  fixo(...p) { return new Sorteio(mistura(this.sim.semente, 'aeroporto', ...p)); }
  ligar() {
    if (!this.ativo) return; for (const p of Object.values(this.partes)) p.ligar(); const e = this.sim.eventos;
    e.em('setor:entrou', ({ setor }) => { if (!this.#meu(setor)) return; for (const id of setor.ids) { const o = this.sim.mundo.objetos.get(id); if (!o) continue; this.forca.entrou(o); if (o.guardado && !o.entregue) this.#rechear(o); } this.cabine.pontos(setor, true); }); e.em('setor:saindo', ({ setor }) => { if (!this.#meu(setor)) return; for (const id of setor.ids) { const o = this.sim.mundo.objetos.get(id); if (o) this.forca.saiu(o); } this.cabine.pontos(setor, false); });
  }
  /** Corpo ou móvel com coisa certa dentro (guardado: qual lista): soma ao que o saque pôs, uma vez só. */
  #rechear(o) { this.sim.saque.preparar(o); this.sim.mundo.mudar(o, { itens: [...(o.itens || []), ...this.guardado(o.guardado)], preparado: true, entregue: true }); }
  #meu(s) { const x = s.sx * 128, z = s.sz * 128; return (x < CX[1] && x + 128 > CX[0] && z < CZ[1] && z + 128 > CZ[0]) || (x < ROCA[2] && x + 128 > ROCA[0] && z < ROCA[3] && z + 128 > ROCA[1]); }
  dentro(x, z) { return LOTES.some((r) => emRet(r, x, z)); }
  /** Chão de avião: pátio, rolagem e as duas pistas. Não é rua: carro de acontecimento não estaciona aqui (historia_cena.js e cenarios_lugar.js perguntam). */
  pavimento(x, z) { return this.ativo && ((x >= 884 && this.dentro(x, z)) || emRet([PISTA_ROCA.x0, PISTA_ROCA.z0, PISTA_ROCA.x1, PISTA_ROCA.z1], x, z)); }
  passo(dt) {
    if (!this.ativo) return; if ((this.olha -= dt) <= 0) { this.olha = 0.5; const j = this.sim.jogador; this.perto = j.x > CX[0] - 90 && j.x < CX[1] + 90 && j.z > CZ[0] - 90 && j.z < CZ[1] + 90; }
    if (this.perto || this.sirenes.v || this.sinaleiro.s || this.cabine.vivos.size) for (const p of Object.values(this.partes)) p.passo?.(dt); else { this.escola.passo(dt); this.fim.passo(dt); }
  }
  minuto() { if (this.ativo) { this.forca.minuto(); this.gente.minuto(); } }
  /** A conversa (actors/npcs_conversa.js) pergunta se há assunto daqui e passa a palavra. */
  vale(s, q) { return this.ativo && q === 'tem_aeroporto' && this.gente.vale(s); }
  // ---- o que os outros perguntam --------------------------------------------------------------------------------
  pistaAcesa(x, z) { return this.ativo && (this.forca.pistaAcesa(x, z) || this.pista.balizada(x, z)); }
  luzes() { if (!this.ativo || !this.perto) return []; const l = [this.forca, this.sinaleiro, this.voo].map((p) => p.luzes()).filter((q) => q.length); return l.length > 1 ? l.flat() : l[0] || []; }
  /** Cartão que abre a porta de cartão (sim/portas.js pergunta). */
  abre(o) { return !!o?.cartao && this.sim.itens.todosDoJogador().some((i) => i.abre === `${o.cartao}_aeroporto`); }
  // ---- miudezas das partes --------------------------------------------------------------------------------------
  /** Uma das frases da chave. calma: a mesma chave só volta depois de dois minutos. */
  diz(chave, tom = 'mundo', v, calma = false) { const agora = this.sim.segundos; if (calma && agora < (this.disse[chave] ?? -1)) return; this.disse[chave] = agora + 120; const l = frases(`aeroporto.diz.${chave}`); let s = l.length ? this.sorte.um(l) : ''; if (!s) return; if (v) s = s.replace(/\{(\w+)\}/g, (q, n) => v[n] ?? q); this.sim.eventos.emitir('frase', { texto: s, tom }); }
  som(tipo, x, z, k = 0, alcance, fonte = null) { this.sim.som.emitir({ tipo, x, z, k, ...(alcance ? { alcance } : {}), fonte }); }
  impede(o) { return this.sim.improviso.impede() || (o && !this.sim.improviso.alcanca(o, 2.3) ? t('motivo.longe') : null); }
  cronica(chave, peso) { this.sim.acontecimentos.palco.cronica(`aeroporto.cronica.${chave}`, peso); }
  /** O que estava guardado num lugar certo: a lista de balance › guardados, com o sorteio do mundo. */
  guardado(id) { const so = this.fixo('guardado', id), l = []; for (const [tipo, chance, n = 1, extra] of this.b.guardados[id] || []) { if (!so.chance(chance)) continue; const D = this.sim.dados.itens[tipo], junta = !D.veste && !D.recipiente_l; for (let i = 0; i < (junta ? 1 : n); i++) l.push(this.sim.itens.criar(tipo, { ...(junta && n > 1 ? { qtd: n } : {}), ...extra, ...(extra?.abre ? { deOnde: t(`aeroporto.serve.${extra.abre}`) } : {}) })); } return l; }
  salvar() { if (!this.ativo) return undefined; const d = {}; for (const [n, p] of Object.entries(this.partes)) if (p.salvar) d[n] = p.salvar(); return d; }
  carregar(d) { if (!this.ativo) return; for (const [n, p] of Object.entries(this.partes)) p.carregar?.(d && typeof d === 'object' ? d[n] : undefined); }
}
