// Toda mudança pedida por alguém (tela, NPC, teste) passa por aqui: valida, executa e devolve o motivo quando não dá.
export class Comandos {
  /** travas: fn(nome, args) → motivo ou null, consultadas antes de validar. Serve a estados que impedem quase tudo (desmaio). */
  constructor(sim) { this.sim = sim; this.lista = new Map(); this.travas = []; }
  /** definicao: { validar(sim, args) → texto do motivo ou null, executar(sim, args) → objeto extra ou nada } */
  registrar(nome, definicao) { if (this.lista.has(nome)) { (this.repetidos ||= []).push(nome); console.error(`Comando repetido: ${nome}`); return; } /* vale o primeiro: nome repetido estraga uma ação, nunca a abertura do jogo; tools/abre.mjs acusa */ this.lista.set(nome, definicao); }
  motivo(nome, args = {}) { const c = this.lista.get(nome); if (!c) return `Comando desconhecido: ${nome}`; for (const f of this.travas) { const m = f(nome, args); if (m) return m; } return c.validar?.(this.sim, args) || null; }
  executar(nome, args = {}) {
    const motivo = this.motivo(nome, args);
    if (motivo) { this.sim.eventos.emitir('comando:negado', { nome, args, motivo }); return { ok: false, motivo }; }
    const extra = this.lista.get(nome).executar(this.sim, args);
    if (extra && extra.ok === false) { this.sim.eventos.emitir('comando:negado', { nome, args, motivo: extra.motivo }); return extra; }
    this.sim.eventos.emitir('comando:feito', { nome, args });
    return { ok: true, ...(extra || {}) };
  }
}
