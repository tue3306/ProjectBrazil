// Cerco: partida curta contra ondas que crescem. Liga com a opção de partida modo: 'cerco'. Acaba quando a pessoa morre ou quando a última onda cai.
// Quem quiser mostrar na tela lê sim.populacao.cerco.estado() e escuta 'cerco:onda', 'cerco:folga' e 'cerco:fim' { venceu, ondas, de, tempo_s, abates }.
import { t } from '../core/texto.js';

export class Cerco {
  constructor(pop) { this.pop = pop; this.sim = pop.sim; this.B = pop.B.cerco; this.vale = false; this.zerar(); }
  zerar() { this.onda = 0; this.fila = 0; this.espera = 0; this.tLeva = 0; this.tAponta = 0; this.tempo = 0; this.abates = 0; this.fim = null; this.vivos = 0; }
  get ligado() { return this.sim.opcoes.modo === 'cerco'; }
  ligar() { this.sim.eventos.em('morte', ({ ser }) => { if (this.vale && !this.fim && ser?.serenado && ser.cerco) this.abates++; }); this.sim.eventos.em('jogador:morreu', () => { if (this.vale && !this.fim) this.#acabar(false); }); this.sim.eventos.em('jogador:nasceu', () => { if (!this.fim || this.fim.venceu) return; this.vale = false; for (const s of this.sim.serenados.lista) s.cerco = false; this.comecar(); }); } // outra pessoa no lugar de quem caiu: o cerco recomeça da primeira onda
  tamanho(n) { return Math.round((this.B.primeira + this.B.mais * (n - 1)) * (this.sim.opcoes.populacao ?? 1)); }
  /** Para a tela: { onda, de, faltam (de pé ou por chegar), proxima_s (0 = onda em andamento), abates, tempo_s, fim } ou null fora do modo. */
  estado() { return this.vale ? { onda: this.onda, de: this.B.ondas, faltam: this.fila + this.vivos, proxima_s: Math.max(0, Math.ceil(this.espera)), abates: this.abates, tempo_s: Math.round(this.tempo), fim: this.fim } : null; }
  /** Começa já pronto para brigar: ferramenta na mão, tábua e prego na mochila, o ar pesado. */
  comecar() {
    if (!this.ligado || this.vale) return; const { sim, B } = this; this.zerar(); this.vale = true; this.espera = B.comeco_s; sim.clima.fixarUmidade?.(B.umidade); const j = sim.jogador; for (const [tipo, qtd] of B.mochila) this.#dar(tipo, qtd, !j.maos.dir); sim.serenados.dizer('ameaca.cerco.comeca', 'medo', 1);
  }
  #dar(tipo, qtd, naMao) { const { sim } = this, d = sim.dados.itens[tipo]; if (!d) return; const item = sim.itens.criar(tipo, { qtd }); if (naMao) sim.jogador.maos.dir = item; else sim.itens.dar(item); }
  passo(dt) {
    if (!this.vale || this.fim) return; const { sim, B } = this, j = sim.jogador; if (!j.vivo) return; this.tempo += dt; let vivos = 0; for (const s of sim.serenados.lista) if (s.vivo && s.cerco) vivos++; this.vivos = vivos;
    if (this.espera > 0) { if ((this.espera -= dt) <= 0) this.#soltar(); return; }
    if (this.fila > 0 && (this.tLeva -= dt) <= 0) { this.tLeva = B.leva_s; this.fila -= this.#entrar(Math.min(this.fila, B.leva)); }
    if ((this.tAponta -= dt) <= 0) { this.tAponta = B.aponta_s; for (const s of sim.serenados.lista) if (s.vivo && s.cerco && !this.#preso(s, j)) this.#apontar(s); }
    if (!this.fila && !vivos) { if (this.onda >= B.ondas) return this.#acabar(true); this.espera = B.folga_s; const p = B.premios[(this.onda - 1) % B.premios.length]; this.#dar(p[0], p[1], false); sim.eventos.emitir('cerco:folga', { n: this.onda, de: B.ondas, segundos: B.folga_s }); sim.serenados.dizer('ameaca.cerco.folga', 'mundo', 1); }
  }
  #soltar() { this.espera = 0; this.onda++; this.fila = this.tamanho(this.onda); this.tLeva = 0; this.sim.eventos.emitir('cerco:onda', { n: this.onda, de: this.B.ondas, quantos: this.fila }); this.sim.serenados.dizer(this.onda >= this.B.ondas ? 'ameaca.cerco.ultima' : 'ameaca.cerco.onda', 'medo', 1); }
  /** Chegam pelas beiradas, fora da vista. Devolve quantos entraram. */
  #entrar(q) {
    const { sim, pop, B } = this, so = pop.sorteio, j = sim.jogador, m = sim.mundo; let n = 0;
    for (let i = 0; i < q; i++) for (let v = 0; v < 40; v++) {
      const a = so.n() * Math.PI * 2, d = so.entre(B.de_m, B.ate_m), x = j.x + Math.sin(a) * d, z = j.z + Math.cos(a) * d; if (!m.pronto(x, z) || m.coberto(x, z, 0) || pop.lugares.peso(Math.floor(x), Math.floor(z), 0, so) <= 0 || (v < 32 && !pop.lugares.escondido(x, z, 0)) || (v >= 32 && d < B.ate_m * 0.8)) continue;
      const tipo = so.porPeso({ comum: 60, recente: 6 + this.onda * 3, encharcado: 18, coro: 6 }); const s = sim.serenados.criar({ x, z, k: 0, tipo, umid: 1, estado: 'vagando', marcas: true, cerco: true }); this.#apontar(s); n++; break;
    } return n;
  }
  /** Longe, fora da vista e há tempo sem chegar mais perto: ficou preso em algum quintal. Sai e volta para a fila, para entrar por outro lado; sem isto um só segura a onda para sempre. */
  #preso(s, j) {
    const d = Math.hypot(s.x - j.x, s.z - j.z), agora = this.tempo; if (s.cercoD === undefined || d < s.cercoD - 2) { s.cercoD = d; s.cercoT = agora; return false; }
    if (agora - s.cercoT < this.B.preso_s || d < this.B.de_m * 0.6 || !this.pop.lugares.escondido(s.x, s.z, s.k)) return false; s.cerco = false; s.sumir = true; this.vivos = Math.max(0, this.vivos - 1); this.fila++; return true;
  }
  #apontar(s) { const j = this.sim.jogador; s.umid = Math.max(s.umid, this.B.umidade); if (s.estado === 'vagando' || s.estado === 'procurando' || s.estado === 'dormente' || (s.estado === 'investigando' && s.mem.origem === 'cerco')) { s.cansado = false; s.porta = null; Object.assign(s.mem, { vale: true, x: j.x, z: j.z, k: j.k, t: this.sim.segundos, certeza: 0.8, origem: 'cerco', vx: 0, vz: 0 }); if (s.estado === 'vagando') s.espera = 0; } }
  #acabar(venceu) { const { sim } = this; if (venceu) sim.clima.fixarUmidade?.(null); this.fim = { venceu, ondas: venceu ? this.onda : Math.max(0, this.onda - 1), de: this.B.ondas, tempo_s: Math.round(this.tempo), abates: this.abates }; sim.eventos.emitir('cerco:fim', { ...this.fim, texto: t(venceu ? 'ameaca.cerco.venceu' : 'ameaca.cerco.perdeu', { ondas: this.fim.ondas, abates: this.abates }) }); }
  salvar() { return this.vale ? { onda: this.onda, fila: this.fila, espera: this.espera, tLeva: this.tLeva, tAponta: this.tAponta, tempo: this.tempo, abates: this.abates, fim: this.fim } : null; }
  carregar(d) { this.zerar(); this.vale = !!d && typeof d === 'object'; if (!this.vale) return; const num = (v) => (Number.isFinite(v) ? Math.max(0, v) : 0); for (const c of ['onda', 'fila', 'espera', 'tLeva', 'tAponta', 'tempo', 'abates']) this[c] = num(d[c]); this.onda = Math.min(this.B.ondas, Math.floor(this.onda)); this.fila = Math.floor(Math.min(400, this.fila)); this.fim = d.fim && typeof d.fim === 'object' ? d.fim : null; if (!this.fim?.venceu) this.sim.clima.fixarUmidade?.(this.B.umidade); }
}
