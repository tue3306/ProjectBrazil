// Molde de todo sistema do jogo. Só sobrescreva o que usar.
export class Sistema {
  constructor(sim) { this.sim = sim; }
  /** Chamado uma vez, com todos os sistemas já criados: registre comandos, interações e ouvintes aqui. */
  ligar() {}
  /** Chamado ao começar um mundo novo (não ao carregar). */
  comecar() {}
  /** dt em segundos reais de jogo: 1/60 no normal, até 0,25 dormindo. Nada pode depender do FPS. */
  passo(dt) {}
  /** Um minuto de jogo virou. */
  minuto() {}
  hora() {}
  dia() {}
  /** Só dados simples (JSON). Devolva undefined se não há o que guardar. */
  salvar() { return undefined; }
  carregar(d) {}
}
