// Cronômetro por sistema: enquanto ligado, conta quanto tempo cada um gasta em passo e em minuto. Usado pelo painel F3 e pelas ferramentas.
/** Troca alvo[metodo] por uma versão que chama aoMedir(ms). Devolve a função que desfaz. */
export function cobrir(alvo, metodo, agora, aoMedir) {
  const antes = alvo?.[metodo]; if (typeof antes !== 'function') return () => {}; const proprio = Object.hasOwn(alvo, metodo);
  const novo = function (...a) { const t = agora(); try { return antes.apply(this, a); } finally { aoMedir(agora() - t); } }; alvo[metodo] = novo;
  return () => { if (alvo[metodo] !== novo) return; if (proprio) alvo[metodo] = antes; else delete alvo[metodo]; };
}
export class Medidor {
  /** agora: função que devolve milissegundos (performance.now). */
  constructor(sim, agora) { this.sim = sim; this.agora = agora; this.ligado = false; this.desfazer = []; this.zerar(); }
  zerar() { this.contas = {}; this.passos = this.sim.passos; }
  #medir(nome, alvo, metodo, campo) { this.desfazer.push(cobrir(alvo, metodo, this.agora, (ms) => { const c = (this.contas[nome] ??= { passo: 0, minuto: 0, pior: 0 }); c[campo] += ms; if (ms > c.pior) c.pior = ms; })); }
  ligar() {
    if (this.ligado) return this; this.ligado = true; this.zerar(); const { sim } = this;
    sim.nomes.forEach((nome, i) => { this.#medir(nome, sim.sistemas[i], 'passo', 'passo'); for (const m of ['minuto', 'hora', 'dia']) this.#medir(nome, sim.sistemas[i], m, 'minuto'); });
    this.#medir('jogador', sim.jogador, 'passo', 'passo'); this.#medir('mundo', sim.mundo, 'aoRedor', 'passo'); return this;
  }
  desligar() { for (const f of this.desfazer.reverse()) f(); this.desfazer = []; this.ligado = false; return this; }
  /** [{ nome, passo (ms por passo), minuto (ms por passo, diluído), pior (ms, de uma vez), total (ms), parte 0..1 }] do mais caro para o mais barato. */
  tabela() { const n = Math.max(1, this.sim.passos - this.passos); const l = Object.entries(this.contas).map(([nome, c]) => ({ nome, passo: c.passo / n, minuto: c.minuto / n, pior: c.pior, total: c.passo + c.minuto })); const soma = l.reduce((s, c) => s + c.total, 0) || 1; for (const c of l) c.parte = c.total / soma; return l.sort((a, b) => b.total - a.total); }
  /** ms por passo, somando tudo. */
  get porPasso() { const n = Math.max(1, this.sim.passos - this.passos); return Object.values(this.contas).reduce((s, c) => s + c.passo + c.minuto, 0) / n; }
}
