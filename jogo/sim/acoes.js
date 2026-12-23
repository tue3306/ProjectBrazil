// Ações que levam tempo (abrir lata, enfaixar, pregar tábua). Uma por vez; andar ou levar golpe interrompe.
import { Sistema } from './sistema.js';
export class Acoes extends Sistema {
  constructor(sim) { super(sim); this.atual = null; this.fila = []; }
  /** a: { nome (texto visível), segundos, pose ('mexer'|'agachar_mexer'|'comer'|'beber'|'pregar'|'cavar'|'ler'...), aoFim(sim), aoCancelar?(sim, parte 0..1), parado = true, som?: { tipo, cada } , alvo? } */
  // Sem argumento é a simulação avisando todo sistema que o mundo começou: não há o que fazer.
  comecar(a) { if (!a) return null; const acao = { parado: true, pose: 'mexer', t: 0, ...a }; if (this.atual) { if (this.fila.length < 40) this.fila.push(acao); return acao; } this.#iniciar(acao); return acao; }
  #iniciar(a) { this.atual = a; this.proximoSom = 0; const j = this.sim.jogador; if (a.alvo) j.olharPara(a.alvo.x, a.alvo.z); this.sim.eventos.emitir('acao:comecou', { acao: a }); }
  cancelar(motivo) { const a = this.atual; this.fila.length = 0; if (!a) return; this.atual = null; a.aoCancelar?.(this.sim, a.t / a.segundos); this.sim.eventos.emitir('acao:cancelou', { acao: a, motivo }); }
  passo(dt) {
    const a = this.atual; if (!a) return; const j = this.sim.jogador; if (!j.vivo) return this.cancelar('morte'); if (a.parado && j.vel > 0.3) return this.cancelar('andou');
    a.t += dt * (this.sim.corpo.fatores().acao || 1);
    if (a.som && a.t >= this.proximoSom) { this.proximoSom += a.som.cada || 1; this.sim.som.emitir({ tipo: a.som.tipo, x: j.x, z: j.z, k: j.k, fonte: j }); }
    if (a.t >= a.segundos) { this.atual = null; a.aoFim?.(this.sim); this.sim.eventos.emitir('acao:fim', { acao: a }); if (!this.atual && this.fila.length) this.#iniciar(this.fila.shift()); }
  }
}
