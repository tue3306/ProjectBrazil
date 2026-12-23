// Quadro de avisos do jogo. Nomes e campos de cada evento estão em docs/CONTRATO.md.
export class Eventos {
  constructor() { this.ouvintes = new Map(); this.falhas = 0; this.contagem = {}; }
  em(nome, fn) { let l = this.ouvintes.get(nome); if (!l) this.ouvintes.set(nome, (l = new Set())); l.add(fn); return () => l.delete(fn); }
  emitir(nome, dado = {}) {
    this.contagem[nome] = (this.contagem[nome] || 0) + 1;
    for (const chave of [nome, '*']) {
      const l = this.ouvintes.get(chave); if (!l) continue;
      for (const fn of l) try { fn(dado, nome); } catch (e) { this.falhas++; console.error(`Falha ao tratar "${nome}":`, e); }
    }
  }
}
