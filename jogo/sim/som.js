// Todo som do mundo: anda pela malha com custo de parede, porta e laje. Acorda, atrai e avisa.
//   emitir({ tipo, x, z, k, fonte?, alcance?, piso? }) → evento 'som' e avisa quem ouve: sistema.ouviu(ser, som, forca 0..1) em serenados, npcs e animais; sono.perturbar no jogador que dorme; evento 'ouviu' no acordado
//   comando Escutar { obj? }: ouvido na porta fechada, ou parado na rua; conta o que há perto pela mesma malha
//   ruidoEm(x, z, k) → barulho de fundo 0..1 (chuva no telhado, vento, gerador, rádio); custo(de, ate) → metros de som entre dois pontos; ultimos() → depuração
import { Sistema } from './sistema.js';
import { limitar, misturar, degrauSuave } from '../core/contas.js';
import { t } from '../core/texto.js';
import { Malha } from './som_malha.js';
import { Distantes } from './som_distante.js';
import { Escuta } from './som_escuta.js';
import { Perto } from './som_perto.js';
const PASSOS = new Set(['agachado', 'caminhar', 'correr', 'pulo']);
const TELHADO = { zinco: 1, telha: 0.75, laje: 0.4, nenhuma: 0.9 };

export class Som extends Sistema {
  constructor(sim) {
    super(sim); const b = sim.dados['balance/clima']; this.b = b.som; this.bc = b.clima; this.tabela = sim.dados.sons; this.malha = new Malha(sim, this.b); this.distantes = new Distantes(sim, this); this.escuta = new Escuta(sim, this); this.chegando = new Perto(sim, this);
    this.fila = []; this.gasto = 0; this.ocupado = false; this.trovaoAte = -1; this.trovaoForca = 0; this.fundos = []; this.recentes = []; this.r = 0; this.perto = []; this.sistemaDe = []; this.juntas = new Map(); this.contas = { emitidos: 0, malha: 0, grosso: 0, ninguem: 0, juntos: 0, adiados: 0, largados: 0 };
  }
  ligar() { this.distantes.ligar(); this.escuta.ligar(); this.sim.eventos.em('objeto:mudou', (e) => { if ('cortina' in e.campos) this.malha.esquecer(); }); }
  passo(dt) {
    this.gasto = 0; const seg = this.sim.segundos; this.distantes.passo(); this.chegando.passo(); if (this.juntas.size) for (const [c, j] of this.juntas) if (seg - j.t > this.b.junta_s) this.juntas.delete(c);
    let resta = this.fila.length; while (resta-- > 0 && this.gasto < this.b.celulas_por_passo) this.#propagar(this.fila.shift()); if (this.fundos.length && this.fundos[0].ate < seg) this.fundos.shift();
  }
  minuto() { this.distantes.minuto(); this.chegando.minuto(); }

  /** { tipo (id em sons.json), x, z, k, fonte?, alcance? (senão, o da tabela), piso? } → emite o evento 'som' e avisa quem ouve. Alcance 0 = som de ambiente: só o evento. */
  emitir(s) {
    const def = this.tabela[s.tipo]; let alcance = s.alcance ?? def?.alcance ?? 6; const j = this.sim.jogador;
    if (PASSOS.has(s.tipo)) { if (s.piso !== undefined) alcance *= this.malha.chao(s.piso); } else if (s.fonte === j) alcance *= Math.max(0.1, 1 + (this.sim.habilidades.efeito?.('barulho_acao') || 0));
    const som = { k: 0, ...s, alcance }; this.contas.emitidos++; this.sim.eventos.emitir('som', som); if (!(alcance > 0) || !Number.isFinite(som.x) || !Number.isFinite(som.z)) return som;
    // sons iguais no mesmo canto e no mesmo instante valem um só
    const q = this.b.junta_m, ch = `${s.tipo}|${Math.floor(som.x / q)}|${Math.floor(som.z / q)}|${som.k}|${s.fonte?.id ?? ''}`, igual = this.juntas.get(ch), seg = this.sim.segundos; if (igual && seg - igual.t <= this.b.junta_s && igual.alcance >= alcance) { this.contas.juntos++; return som; } this.juntas.set(ch, { t: seg, alcance });
    if (def?.continuo) this.#fundo(som);
    if (this.ocupado || this.gasto >= this.b.celulas_por_passo) { this.contas.adiados++; if (this.fila.length >= this.b.fila_max) { let pior = 0; for (let i = 1; i < this.fila.length; i++) if (this.fila[i].alcance < this.fila[pior].alcance) pior = i; this.contas.largados++; if (this.fila[pior].alcance >= alcance) return som; this.fila.splice(pior, 1); } this.fila.push(som); return som; }
    this.#propagar(som); return som;
  }
  /** Quanto o tempo deixa do alcance: chuva forte corta pela metade, trovão por cima encobre quase tudo. */
  fator(x, z, k) {
    const b = this.b, m = this.sim.mundo, c = this.sim.clima.agora(x, z), dentro = m.comodo(x, z, k); let f = 1; if (k >= 0 && c.chuva > b.chuva_de) f = 1 - b.chuva * degrauSuave(b.chuva_de, b.chuva_ate, c.chuva) * (dentro ? 1 - b.chuva_dentro : 1);
    if (k >= 0 && this.sim.segundos < this.trovaoAte) f *= misturar(1, b.trovao_abafa, this.trovaoForca); return f;
  }
  #propagar(som) {
    const { sim, b, perto, sistemaDe } = this, { x, z, k, fonte } = som, j = sim.jogador; const alc = som.alcance * this.fator(x, z, k); this.ocupado = true; let n = 0; const ouvido = 1 + Math.max(-0.8, sim.habilidades.efeito?.('audicao') || 0), alto = alc > b.malha_ate_m, ate = Math.min(alto ? Infinity : b.malha_ate_m, alc * Math.max(1, ouvido)), vai = alto ? alc : alc / b.beco;
    const junta = (lista, sis) => { for (let i = 0; i < lista.length; i++) { const s = lista[i]; if (s === fonte || s.vivo === false) continue; const dx = s.x - x, dz = s.z - z; if (dx > vai || dx < -vai || dz > vai || dz < -vai || dx * dx + dz * dz > vai * vai) continue; perto[n] = s; sistemaDe[n++] = sis; } };
    if (sim.serenados.ouviu) junta(sim.serenados.lista, sim.serenados); if (sim.npcs.ouviu) junta(sim.npcs.lista, sim.npcs); if (sim.animais.ouviu) junta(sim.animais.lista, sim.animais);
    const eu = j.vivo && fonte !== j && Math.hypot(j.x - x, j.z - z) <= vai * Math.max(1, ouvido); if (eu) { perto[n] = j; sistemaDe[n++] = null; }
    let ouviram = 0, celulas = 0, modo = 'ninguem';
    if (n) {
      let campo = null, abrigoFonte = 0, comodo = null; if (alto) { modo = 'grosso'; this.contas.grosso++; comodo = sim.mundo.comodo(x, z, k); abrigoFonte = this.#abrigo(x, z, k, comodo); celulas = n * 8; } else { modo = 'malha'; this.contas.malha++; const antes = this.malha.celulas; campo = this.malha.campo(x, z, k, ate); celulas = this.malha.celulas - antes; } this.gasto += celulas + n;
      const v = sim.clima.agora(x, z).vento, sopra = k >= 0 && v.forca > 0.15 ? v.forca * b.vento : 0;
      for (let i = 0; i < n; i++) {
        const s = perto[i], dx = s.x - x, dz = s.z - z, dist = Math.hypot(dx, dz); let m = campo ? campo.em(s.x, s.z, s.k ?? 0) : this.#grosso(som, s, dist, abrigoFonte, comodo); if (m === Infinity) continue; if (campo) m = Math.max(0, m); if (sopra && dist > 1) m *= 1 - (sopra * (v.x * dx + v.z * dz)) / dist;
        const a = s === j ? alc * ouvido : alc * (s.ouvido ?? 1); let forca = 1 - m / a; if (forca <= b.minimo) continue; if (som.alcance <= 14 && this.fundos.length) forca *= this.#encoberto(som, s); if (forca <= b.minimo) continue; ouviram++;
        if (s === j) this.#jogador(som, forca, dist, dx, dz); else sistemaDe[i].ouviu(s, som, forca);
      }
    } else this.contas.ninguem++;
    for (let i = 0; i < n; i++) perto[i] = null; this.ocupado = false; this.#anotar(som, alc, modo, ouviram, celulas);
  }
  // ---- alcance enorme: círculo com custo grosso ----------------------------------------------------------------
  #abrigo(x, z, k, c) { const b = this.b; return (k < 0 ? -k * b.grosso_subsolo : 0) + (c ? misturar(b.grosso_abrigo, b.grosso_ventilado, limitar(this.sim.ambiente.comodo(c)?.ventilado ?? 0.3, 0, 1)) : 0); }
  #grosso(som, s, dist, abrigoFonte, comodo) {
    const m = this.sim.mundo, b = this.b, k = s.k ?? 0, c = m.comodo(s.x, s.z, k); if (c && c === comodo) return dist; let v = dist + abrigoFonte + this.#abrigo(s.x, s.z, k, c);
    // morro no meio do caminho tampa
    const h0 = m.altura(som.x, som.z, som.k), h1 = s.y ?? m.altura(s.x, s.z, k); if (dist > 20 && Number.isFinite(h0) && Number.isFinite(h1)) { let tampa = 0; for (let i = 1; i < 4; i++) { const u = i / 4, a = m.altura(som.x + (s.x - som.x) * u, som.z + (s.z - som.z) * u, 0); if (Number.isFinite(a)) tampa = Math.max(tampa, a - (h0 + (h1 - h0) * u) - 3); } v += Math.min(b.grosso_morro_max, tampa * b.grosso_morro_m); } return v;
  }
  // ---- barulho de fundo ----------------------------------------------------------------------------------------
  #fundo(som) { const ate = this.sim.segundos + this.b.fundo_guarda_s, id = som.fonte?.id ?? `${som.x | 0},${som.z | 0}`; for (const f of this.fundos) if (f.id === id && f.tipo === som.tipo) { f.x = som.x; f.z = som.z; f.k = som.k; f.alcance = som.alcance; f.ate = ate; return; } if (this.fundos.length >= 12) this.fundos.shift(); this.fundos.push({ id, tipo: som.tipo, x: som.x, z: som.z, k: som.k, alcance: som.alcance, ate }); }
  /** Quanto um barulho pequeno sobra para quem está ao lado de um gerador, rádio ou motor. */
  #encoberto(som, s) { const b = this.b, id = som.fonte?.id; let pior = 0; for (const f of this.fundos) { if (f.ate < this.sim.segundos || f.id === id || f.tipo === som.tipo) continue; const n = 1 - (Math.hypot(f.x - s.x, f.z - s.z) + Math.abs(f.k - (s.k ?? 0)) * b.laje) / f.alcance; if (n > pior) pior = n; } return pior <= b.fundo_de ? 1 : 1 - (b.fundo_cobre * (pior - b.fundo_de)) / (1 - b.fundo_de); }
  /** Barulho contínuo que chega ali, 0 a 1: chuva na telha, vento, gerador, rádio, motor. Para o sono e para a tela. */
  ruidoEm(x, z, k = 0) {
    const m = this.sim.mundo, c = this.sim.clima.agora(x, z), p = m.predio(x, z, k); let v = 0; if (k >= 0) { const teto = p ? (k >= (p.pisos || 1) - 1 ? TELHADO[p.cobertura] ?? 0.5 : 0.2) : 0.6; v = Math.max(c.chuva * teto * (1 + 0.4 * (c.granizo || 0)), c.vento.forca * (p ? 0.25 : 0.45) - 0.1); }
    for (const f of this.fundos) if (f.ate >= this.sim.segundos) { const outra = p !== m.predio(f.x, f.z, f.k) ? this.b.parede.parede : 0; v = Math.max(v, 1 - (Math.hypot(f.x - x, f.z - z) + Math.abs(f.k - k) * this.b.laje + outra) / f.alcance); } return limitar(v, 0, 1);
  }
  // ---- o jogador -----------------------------------------------------------------------------------------------
  #jogador(som, forca, dist, dx, dz) {
    const { sim, b } = this, j = sim.jogador, def = this.tabela[som.tipo]; if (j.dormindo) { sim.sono.perturbar(forca, som.tipo, som); return; }
    // de onde parece vir: quanto mais fraco, maior o engano
    const erro = (1 - forca) * b.rumo_erro * (sim.sementes.para('ouvido').n() - 0.5) * 2, n = dist || 1, c = Math.cos(erro), s = Math.sin(erro), ux = dx / n, uz = dz / n, importante = !!def?.alerta || (forca >= b.importante && (!!som.fonte?.serenado || (som.fonte && som.fonte.vivo !== undefined && som.tipo !== 'conversa')));
    sim.eventos.emitir('ouviu', { tipo: som.tipo, x: som.x, z: som.z, k: som.k, forca, dist, dx: -(ux * c - uz * s), dz: -(ux * s + uz * c), importante, texto: def ? t(def.nome) : som.tipo, fonte: som.fonte });
  }
  /** Trovão: chega depois do raio, encobre os outros barulhos por uns segundos e, se caiu perto, acorda a rua. */
  trovao({ x, z, dist }) {
    const c = this.bc.raio, j = this.sim.jogador, forca = limitar(1 - dist / (c.longe_m * 1.1), 0.03, 1) ** 1.4; if (dist < c.acorda_m) this.emitir({ tipo: 'trovao', x, z, k: 0, alcance: c.alcance_perto, dist, forca, fonte: { tipo: 'raio', id: 'raio' } });
    else { this.sim.eventos.emitir('som', { tipo: 'trovao', x, z, k: 0, alcance: 0, dist, forca }); if (j.vivo) { if (j.dormindo) this.sim.sono.perturbar(forca * 0.6, 'trovao'); else this.#jogador({ tipo: 'trovao', x, z, k: 0 }, forca, dist, j.x - x, j.z - z); } }
    this.trovaoForca = forca; this.trovaoAte = this.sim.segundos + this.b.trovao_dura_s * (0.4 + forca);
  }
  // ---- depuração -----------------------------------------------------------------------------------------------
  /** Metros de som entre dois pontos { x, z, k }, com paredes, portas e lajes; Infinity se passa do alcance da malha. */
  custo(de, para, ate = this.b.malha_ate_m) { return this.malha.campo(de.x, de.z, de.k ?? 0, ate).em(para.x, para.z, para.k ?? 0); }
  #anotar(som, alcance, modo, ouviram, celulas) { const l = this.recentes, max = this.b.memoria; let r = l[this.r]; if (!r) l[this.r] = r = {}; this.r = (this.r + 1) % max; r.tipo = som.tipo; r.x = som.x; r.z = som.z; r.k = som.k; r.base = som.alcance; r.alcance = alcance; r.modo = modo; r.ouviram = ouviram; r.celulas = celulas; r.segundos = this.sim.segundos; r.de = som.fonte?.id ?? null; }
  /** Os últimos sons, do mais novo para o mais velho: { tipo, x, z, k, base, alcance (com chuva), modo: 'malha'|'grosso'|'ninguem', ouviram, celulas, segundos, de }. */
  ultimos(n = 20) { return this.recentes.filter(Boolean).sort((a, b) => b.segundos - a.segundos).slice(0, n); }
  salvar() { return { trovaoAte: this.trovaoAte, trovaoForca: this.trovaoForca, distantes: this.distantes.salvar() }; }
  carregar(d) { this.trovaoAte = Number.isFinite(d?.trovaoAte) ? Math.min(d.trovaoAte, this.sim.segundos + 10) : -1; this.trovaoForca = limitar(Number(d?.trovaoForca) || 0, 0, 1); this.distantes.carregar(d?.distantes); }
}
