// Troca por utilidade e escassez: tudo se mede em horas de comida, e o preço é o de quem está do outro lado da mesa.
// Comando daqui: Propor { ser, dou: [item], quero: [item], fiado?: bool }. Evento daqui: 'troca' { ser, dei, recebi, folga, fiado }.
import { Sistema } from './sistema.js';
import { limitar } from '../core/contas.js';
import { t, temTexto } from '../core/texto.js';

const RESERVA = new Set(['mochila', 'mochila_cargueira', 'mochila_escolar']);
export class Escambo extends Sistema {
  /** dividas: id da pessoa → { valor, desde, ate, avisou, calote } em horas de comida */
  constructor(sim) { super(sim); this.dividas = new Map(); this.bens = null; }
  get B() { return this.sim.dados['balance/sociedade'].escambo; }
  ligar() {
    this.sim.comandos.registrar('Propor', { validar: (_, a) => this.#motivoProposta(a), executar: (_, a) => this.#propor(a) });
    this.sim.eventos.em('jogador:nasceu', () => { if (!this.sim.carregando) this.dividas.clear(); }); this.sim.eventos.em('morte', ({ ser }) => { if (ser?.id) this.dividas.delete(ser.id); });
  }

  // ---- que bem é, e quanto serve --------------------------------------------------------------------------------------------------
  /** 'comida' | 'agua' | 'remedio' | ... (data/grupos.json › bens) ou null. */
  bemDe(item) {
    if (!this.bens) { this.bens = new Map(); const B = this.sim.dados.grupos.bens; for (const [tipo, d] of Object.entries(this.sim.dados.itens)) { let b = null; for (const q in B) if (B[q].itens[tipo] && !B[q].etiquetas.length) b = q; if (!b) for (const q of this.B.ordem) if (B[q].etiquetas.some((e) => d.etiquetas.includes(e))) { b = q; break; } if (!b) for (const q in B) if (B[q].itens[tipo]) { b = q; break; } this.bens.set(tipo, b); } }
    if (item.liquido?.tipo === 'agua' && item.liquido.litros > 0.1) return 'agua'; const b = this.bens.get(item.tipo); if (b === 'agua') return null; return b === 'comida' && !this.sim.dados.itens[item.tipo].kcal ? null : b || null;
  }
  ehBem(item, bem) { return !!item && this.bemDe(item) === bem; }
  /** Pouca gente larga isto: vale muito pelo tamanho. */
  raro(item) { return this.B.raros.includes(this.bemDe(item)) || this.sim.itens.tem(item, 'raro'); }
  /** Horas de comida que uma unidade vale para uma pessoa comum, no estado em que está. */
  utilidade(item) {
    const B = this.B, d = this.sim.dados.itens[item.tipo]; if (!d) return 0; const e = d.etiquetas; if (e.includes('dinheiro')) return B.dinheiro * Math.exp(-(this.sim.tempo.dia - 1) / B.dinheiro_dias); let v = 0; const bem = this.bemDe(item), inteiro = d.usos ? limitar((item.usos ?? d.usos) / d.usos, 0, 1) : 1;
    if (bem === 'comida') { const f = this.sim.itens.frescor(item); if (e.includes('podre') || f < 0.1) return 0; v = (d.kcal / B.hora_kcal) * (0.35 + 0.65 * f) * (e.includes('precisa_cozinhar') ? B.crua : 1) * inteiro; }
    else { for (const [q, x] of B.por_etiqueta) if (e.includes(q)) { v = x; break; } v *= inteiro; if (!v) v = B.minimo + Math.min(1, d.volume_l || 0) * B.vol * 0.3; if (d.recipiente_l) v += d.recipiente_l * B.vol; if (e.includes('lixo') || e.includes('sucata')) v = B.minimo; }
    if (item.liquido) { const q = item.liquido, l = q.litros; v += q.tipo === 'agua' ? l * B.agua_l * (q.tratada === false || q.turva > 0.3 ? 0.55 : 1) : ['gasolina', 'alcool', 'diesel', 'querosene'].includes(q.tipo) ? l * B.combustivel_l : l; } if (item.itens?.length) for (const i of item.itens) v += this.utilidade(i) * i.qtd;
    const sobe = bem && B.sobe_dia[bem]; if (sobe) v *= Math.min(B.sobe_teto, 1 + sobe * this.sim.tempo.dia); return v * (0.3 + 0.7 * limitar(item.cond ?? 1, 0, 1)) * (item.sangue > 0.2 || item.sujo > 0.6 ? 0.85 : 1);
  }
  /** Quanto o item vale em horas de comida de uma pessoa comum; ser muda conforme quem avalia. Dinheiro vale 0. Uma unidade; a pilha vale isto vezes a quantidade. */
  valor(item, ser = null) { const u = this.utilidade(item); return ser && u > 0 ? u * this.#fator(ser, this.bemDe(item), 0) : u; }
  /** Quanto dura o que esta pessoa (ou o grupo dela) tem daquele bem, contra o que gostaria de ter: 1 = no ponto, 0 = nada. */
  fartura(ser, bem, mais = 0) {
    const G = this.sim.grupos, g = ser.grupo && G.porId(ser.grupo); if (g) return (G.dias(g, bem) + mais / Math.max(1, G.bocas(g))) / Math.max(1, this.sim.dados['balance/sociedade'].grupos.alvo_dias[bem] ?? 30); let n = 0; for (const i of ser.bolsos?.itens || []) if (this.bemDe(i) === bem) n += G.quanto(i); return (n + mais) / (this.B.alvo_so[bem] ?? 1);
  }
  #fator(ser, bem, mais) {
    const B = this.B; if (!bem) return 1; let f = limitar(Math.pow((1 + B.curva) / (Math.max(0, this.fartura(ser, bem, mais)) + B.curva), B.dureza), B.escassez[0], B.escassez[1]); const g = ser.grupo && this.sim.grupos.def(ser.grupo);
    if (g?.sobra.includes(bem)) f *= B.sobra; if (g?.precisa.includes(bem)) f *= B.gosto; else if (!g && this.desejo(ser) === bem) f *= B.gosto; if (bem === 'comida' && !ser.grupo) f *= 1 + limitar(ser.nec.fome - 0.35, 0, 0.7); if (bem === 'agua' && !ser.grupo) f *= 1 + limitar(ser.nec.sede - 0.35, 0, 0.7); if (bem === 'remedio' && (ser.doente || this.sim.npcs.feridaAberta(ser))) f *= 1.6; return f;
  }
  /** Soma um lote inteiro: a terceira lata recebida vale menos que a primeira, e a última que sai custa mais. sentido 1 = entra, -1 = sai. */
  lote(itens, ser, sentido) { let v = 0; const mais = {}; for (const i of itens) { const u = this.utilidade(i); if (!u) continue; const b = this.bemDe(i), q = b ? this.sim.grupos.quanto(i) : 0; const m = mais[b] || 0; v += u * i.qtd * this.#fator(ser, b, m + sentido * q * 0.5); if (b) mais[b] = m + sentido * q; } return v; }

  // ---- o preço de cada um ----------------------------------------------------------------------------------------------------------------
  /** Quanto a mais ela quer por aquilo que solta. Amigo cobra o justo; estranho paga a desconfiança; o Comboio cobra a estrada. */
  margem(s) {
    const B = this.B, { sim } = this, A = sim.dados['balance/sociedade'].amizade, G = sim.grupos, g = s.grupo && G.def(s.grupo), h = sim.habilidades; const p = limitar((s.op.conf - A.conhecido) / (A.amigo - A.conhecido), -0.4, 1); let m = p < 0 ? B.margem + (B.margem_estranho - B.margem) * (-p / 0.4) : B.margem + (B.margem_amigo - B.margem) * p;
    if (g) { m -= G.rep(s.grupo) * B.margem_rep; if (g.caravana) m += B.comboio - (G.civico?.carimbado() ? sim.dados['balance/sociedade'].carimbo.desconto : 0); if (G.meu === s.grupo) m -= B.margem_membro; } m -= h.nivel('conversa') * B.labia + (Number(h.efeito('escambo')) || 0) * 0.5; m += sim.npcs.conversar.fedor() * B.fedor; m -= this.#trato(s).cede; if (s.op.medo > 0.45) m -= B.medo * s.op.medo; m *= sim.crises?.preco(s.x, s.z) ?? 1; return Math.max(s.op.medo > 0.45 ? 0.8 : 1, m);
  }
  #trato(s) { const d = this.sim.tempo.dia; if (!s.trato || s.trato.dia !== d) s.trato = { dia: d, n: 0, cede: 0 }; return s.trato; }
  #paciencia(s) { return this.B.paciencia + (s.op.conf > 0.5 ? 2 : 0) - (s.tracos.genio > 0.7 ? 1 : 0); }
  /** Por que não dá para trocar com ela agora; null = dá. */
  motivo(s) {
    const { sim } = this, G = sim.grupos; if (!s?.op || !s.vivo) return t('sociedade.motivo.nao_troca'); if (sim.npcs.hostil(s) || s.rendido || s.papel?.tipo === 'hostil') return t('sociedade.motivo.nao_troca'); if (s.delirio) return t('sociedade.motivo.nao_troca'); if (s.op.conf < 0.03 && s.op.medo < 0.45) return t('sociedade.motivo.nao_troca'); if (s.grupo && G.rep(s.grupo) <= sim.dados['balance/sociedade'].reputacao.barra) return t('sociedade.motivo.nao_troca');
    const lei = G.leis?.recusa(s); if (lei) return lei; const d = this.dividas.get(s.id); if (d?.calote) return this.#frase(s, 'divida_cobra'); return this.#trato(s).n >= this.#paciencia(s) ? t('sociedade.motivo.paciencia') : null;
  }
  /** Itens (vivos) que esta pessoa põe na troca: os dela que sobram e, se tiver grupo, a banca do dia. */
  tem(ser) {
    if (!ser?.bolsos || !ser.vivo) return []; const l = []; const falta = { comida: ser.grupo ? 0 : ser.nec.fome > 0.45 ? 1 : 0, agua: ser.grupo ? 0 : ser.nec.sede > 0.4 ? 1 : 0, remedio: this.sim.npcs.feridaAberta(ser) || ser.doente ? 1 : 0 };
    for (const i of ser.bolsos.itens) { if (i.meu || (ser.roubou && !ser.roubou.resolvido && ser.roubou.itens.includes(i))) continue; const b = this.bemDe(i); if (falta[b] > 0) { falta[b]--; continue; } l.push(i); } if (ser.grupo) for (const i of this.sim.grupos.banca(ser.grupo, ser)) l.push(i); return l;
  }
  /** O que ela mais quer agora. */
  desejo(s) {
    const n = this.sim.npcs; if (n.feridaAberta(s) || s.doente) return 'remedio'; if (s.nec.sede > 0.6) return 'agua'; if (s.nec.fome > 0.55) return 'comida'; const l = ['cafe', 'sal', 'pilha', 'remedio', 'comida', 'gas']; if (s.sexo === 'f' && s.idade < 50) l.push('absorvente', 'absorvente'); if (s.oficio === 'plantio') l.push('semente', 'semente'); if (s.oficio === 'obra') l.push('material', 'ferramenta'); if (s.oficio === 'saude') l.push('remedio', 'remedio'); if (this.sim.dados.itens[s.maos?.dir?.tipo]?.calibre) l.push('municao', 'municao');
    const a = n.numero(s.id) + Math.floor(this.sim.tempo.dia / 4); for (let i = 0; i < l.length; i++) { const b = l[(a + i) % l.length]; if (!s.bolsos.itens.some((x) => this.bemDe(x) === b)) return b; } return 'cafe';
  }
  /** Frase fixa enquanto a mesa não muda: a tela pergunta muitas vezes por segundo. */
  #frase(s, id, valores = {}, gira = 0) { let n = 0; while (temTexto(`sociedade.fala.${id}.${n + 1}`)) n++; return n ? t(`sociedade.fala.${id}.${((this.sim.npcs.numero(s.id) + this.sim.tempo.dia + gira) % n) + 1}`, valores) : ''; }
  #conta(ser, dou, quero) { const ganho = this.lote(dou, ser, 1), custo = quero.length ? this.lote(quero, ser, -1) * this.margem(ser) : 0; const favor = limitar(ser.credito || 0, 0, this.B.credito_teto) * this.B.credito; return { ganho, custo, favor: ganho > custo * 0.35 ? Math.min(favor, custo * 0.35) : 0 }; }
  /** Sem efeito: { aceita, frase, balanca -1..1 }. Com quase: diz o que completaria. */
  avaliar(ser, dou = [], quero = [], fiado = false) {
    const B = this.B, it = this.sim.itens, r = (aceita, frase, balanca, mais) => ({ aceita, frase, balanca: limitar(balanca, -1, 1), ...mais }); const m = this.motivo(ser); if (m) return r(false, m, -1); if (!dou.length && !quero.length) return r(false, this.#frase(ser, 'troca_abre'), 0); if (!this.tem(ser).length && !dou.length) return r(false, this.#frase(ser, 'troca_nada'), -1); const n = dou.length * 3 + quero.length;
    const { ganho, custo, favor } = this.#conta(ser, dou, quero), falta = custo - ganho - favor, balanca = custo > 0 ? (ganho + favor - custo) / Math.max(custo, ganho, B.minimo) : 1; if (!quero.length) return ganho > 0.2 ? r(true, this.#frase(ser, 'troca_aceita_feliz', {}, n), 1, { ganho, custo }) : r(false, this.#frase(ser, dou.some((i) => it.tem(i, 'dinheiro')) ? 'troca_dinheiro' : 'troca_podre', {}, n), -0.5);
    if (falta <= 0.01) return r(true, this.#frase(ser, ganho > custo * 1.6 ? 'troca_aceita_feliz' : 'troca_aceita', {}, n), balanca, { ganho, custo, favor: Math.max(0, Math.min(favor, custo - ganho)) }); if (fiado) { const q = this.#fiado(ser, falta); return q ? r(false, q, balanca, { falta }) : r(true, this.#frase(ser, 'divida_fiado', { dias: B.fiado_dias }, n), balanca, { ganho, custo, falta, fiado: true, favor }); }
    if (dou.some((i) => it.tem(i, 'dinheiro')) && !dou.some((i) => !it.tem(i, 'dinheiro') && this.utilidade(i) > 0.3)) return r(false, this.#frase(ser, 'troca_dinheiro', {}, n), balanca, { falta }); if (ganho < 0.2 && dou.some((i) => it.tem(i, 'comida'))) return r(false, this.#frase(ser, 'troca_podre', {}, n), balanca, { falta }); const p = (ganho + favor) / Math.max(custo, 0.01);
    if (p >= B.quase) { const c = this.completa(ser, dou, falta); return r(false, c ? t(`sociedade.troca.completa.${1 + (n % 3)}`, { item: it.nome(c).toLowerCase() }) : this.#frase(ser, 'troca_quase', {}, n), balanca, { falta, quase: true, completa: c?.id }); } if (quero.some((i) => this.raro(i) && this.fartura(ser, this.bemDe(i)) < 0.5) && p > B.ofende) return r(false, this.#frase(ser, 'troca_escasso', {}, n), balanca, { falta }); return r(false, this.#frase(ser, p < B.ofende ? 'troca_ofensa' : 'troca_pouco', {}, n), balanca, { falta, ofende: p < B.ofende });
  }
  /** O item mais barato que carrego e que fecharia o negócio. */
  completa(ser, dou, falta) { const j = this.sim.jogador, fora = new Set([...dou, ...Object.values(j.vestindo || {}), j.maos.dir, j.maos.esq]); let m = null, v = Infinity; for (const i of this.sim.itens.todosDoJogador()) { if (fora.has(i) || i.itens?.length) continue; const q = this.valor(i, ser) * i.qtd; if (q >= falta && q < v) { v = q; m = i; } } return m && v < falta * 6 ? m : null; }

  // ---- fechar negócio -----------------------------------------------------------------------------------------------------------------------
  #motivoProposta({ ser, dou = [], quero = [], fiado } = {}) {
    const n = this.sim.npcs, m = n.conversar.motivo(ser); if (m) return m; if (ser.dormindo) return t('sociedade.motivo.dormindo'); if (!Array.isArray(dou) || !Array.isArray(quero) || (!dou.length && !quero.length)) return t('sociedade.motivo.nada_na_mesa'); const meus = new Set(this.sim.itens.todosDoJogador()); if (dou.some((i) => !meus.has(i))) return t('sociedade.motivo.sem_item'); const dela = new Set(this.tem(ser)); if (quero.some((i) => !dela.has(i))) return t('sociedade.motivo.nao_tem'); if (new Set(dou).size !== dou.length || new Set(quero).size !== quero.length) return t('sociedade.motivo.nao_tem'); const q = this.motivo(ser); if (q) return q; if (fiado && !quero.length) return t('sociedade.motivo.nada_na_mesa'); return null;
  }
  #propor({ ser: s, dou = [], quero = [], fiado = false }) {
    const { sim } = this, B = this.B, n = sim.npcs, a = this.avaliar(s, dou, quero, fiado), tr = this.#trato(s); s.visto = Math.floor(sim.tempo.minutos); const diz = (x) => { if (n.conversar.com(s)) n.conversar.diz(x); else n.fala.dizer(s, x); };
    if (!a.aceita) { // regateio: insistir perto do preço baixa um pouco o preço; insistir longe dele cansa
      if (fiado) tr.n += 0.5; else if (a.quase) { tr.n += 0.5; if (n.sorteio.chance(0.75 - s.tracos.genio * 0.4 + sim.habilidades.nivel('conversa') * 0.02)) tr.cede = Math.min(B.cede_teto * (1.3 - s.tracos.genio * 0.6), tr.cede + B.cede); } else { tr.n += a.ofende ? 2 : 1; if (a.ofende && quero.length) { s.op.conf = Math.max(0, s.op.conf - 0.015); s.op.afeto = limitar(s.op.afeto - 0.02, -1, 1); } } sim.habilidades.usar('conversa', 0.2, 0.3); const cansou = tr.n >= this.#paciencia(s); const x = cansou ? this.#frase(s, 'troca_cansou') : a.frase; diz(x); n.registrar('recusou_troca', { quem: s.id, falta: Math.round((a.falta || 0) * 10) / 10, motivo: cansou ? 'paciencia' : a.ofende ? 'ofensa' : a.quase ? 'quase' : 'pouco' }); return { ok: false, motivo: x };
    }
    const doGrupo = new Set(s.grupo ? sim.grupos.banca(s.grupo, s) : []); for (const i of dou) { sim.itens.tirar(i); delete i.dono; if (s.grupo) sim.grupos.recebeNaBanca(s.grupo, i); else s.bolsos.itens.push(i); } for (const i of quero) { if (doGrupo.has(i)) sim.grupos.tiraDaBanca(s.grupo, i); else s.bolsos.itens.splice(s.bolsos.itens.indexOf(i), 1); sim.itens.dar(i); } sim.itens.mexeu();
    const ganho = a.ganho || 0, custo = a.custo || 0; if (a.favor) s.credito = Math.max(0, (s.credito || 0) - a.favor / Math.max(0.01, B.credito)); if (a.fiado) { const d = this.dividas.get(s.id); this.dividas.set(s.id, { valor: Math.round(((d?.valor || 0) + a.falta) * 100) / 100, desde: Math.floor(sim.tempo.minutos), ate: Math.floor(sim.tempo.minutos + B.fiado_dias * 1440), avisou: false, calote: false }); }
    let sobra = ganho - custo; const d = this.dividas.get(s.id); if (d && !a.fiado && sobra > 0.5) { const q = Math.min(d.valor, sobra); d.valor = Math.round((d.valor - q) * 100) / 100; sobra -= q; if (d.valor < 0.5) { this.dividas.delete(s.id); n.vida.lembrar(s, 'pagou'); a.frase = this.#frase(s, 'divida_paga'); } }
    if (sobra > 0) s.credito = limitar((s.credito || 0) + sobra * 0.4, 0, 40); n.vida.lembrar(s, quero.length ? 'troca_boa' : 'presente', { peso: quero.length ? limitar(0.7 + sobra / Math.max(6, custo), 0.7, 1.8) : limitar(ganho / 12, 0.2, 1.2) }); if (s.grupo) { sim.grupos.anotar(s.grupo, 'trocou', { com: 'jogador', dei: dou.map((i) => i.tipo), levou: quero.map((i) => i.tipo) }); if (!quero.length) sim.grupos.doou(s.grupo, ganho); }
    sim.habilidades.usar('conversa', quero.length ? 1 : 0.4, 0.4); sim.jogador.fazer?.('mexer', 0.6); s.pose = { acao: s.ia?.sentado ? 'sentado' : 'mexer', t: 0, dur: s.ia?.sentado ? 9999 : 0.9 }; diz(a.frase); n.registrar('trocou', { quem: s.id, ganho: Math.round(ganho * 10) / 10, custo: Math.round(custo * 10) / 10, fiado: !!a.fiado }); sim.eventos.emitir('troca', { ser: s, dei: dou, recebi: quero, folga: ganho - custo, fiado: !!a.fiado }); return { frase: a.frase, folga: Math.round((ganho - custo) * 100) / 100 };
  }

  // ---- fiado, dívida, acerto ---------------------------------------------------------------------------------------------------------------------
  divida(id) { return this.dividas.get(id) || null; }
  /** Ajuda recebida vira dívida, em horas de comida. */
  dever(s, valor, dias = this.B.fiado_dias) { const d = this.dividas.get(s.id), m = Math.floor(this.sim.tempo.minutos); this.dividas.set(s.id, { ...d, valor: Math.round(((d?.valor || 0) + valor) * 100) / 100, desde: d?.desde ?? m, ate: Math.max(d?.ate ?? 0, m + Math.round(dias * 1440)) }); }
  total() { let v = 0; for (const d of this.dividas.values()) v += d.valor; return v; }
  /** null = topa fiar; senão, a recusa. */
  #fiado(s, falta) { const B = this.B, d = this.dividas.get(s.id), g = s.grupo && this.sim.grupos.def(s.grupo); if (g?.bando || s.op.conf < B.fiado_conf || (d && d.valor > 0) || this.total() + falta > B.fiado_teto * 1.5 || falta > B.fiado_teto * limitar(s.op.conf * 1.3, 0.3, 1)) return this.#frase(s, 'divida_nao'); return null; }
  /** Modos de quitar com o que carrego: [{ itens, valor, texto }], do mais barato ao mais caro. */
  acertos(s) {
    const d = this.dividas.get(s.id); if (!d) return []; const j = this.sim.jogador, fora = new Set([...Object.values(j.vestindo || {}), j.maos.dir, j.maos.esq]); const l = this.sim.itens.todosDoJogador().filter((i) => !fora.has(i) && !i.itens?.length).map((i) => ({ i, v: this.valor(i, s) * i.qtd })).filter((q) => q.v > 0.8).sort((a, b) => a.v - b.v); const ops = [], nome = (q) => q.map((x) => `${this.sim.itens.nome(x).toLowerCase()}${x.qtd > 1 ? ` ×${Math.round(x.qtd * 10) / 10}` : ''}`).join(', ');
    for (const q of l) if (q.v >= d.valor && ops.length < 3) ops.push({ itens: [q.i], valor: q.v }); let soma = 0; const junto = []; for (const q of [...l].reverse()) { if (q.v >= d.valor) continue; junto.push(q.i); soma += q.v; if (soma >= d.valor || junto.length > 7) break; } if (soma >= d.valor) ops.push({ itens: junto, valor: soma }); else if (!ops.length && junto.length) ops.push({ itens: junto, valor: soma, parte: true }); return ops.map((o) => ({ ...o, texto: nome(o.itens) }));
  }
  /** Entrega os itens por conta da dívida. → 'pago' | 'parte' | 'nada' */
  pagar(s, itens) {
    const d = this.dividas.get(s.id); if (!d) return 'nada'; const l = itens || this.acertos(s)[0]?.itens; if (!l?.length) return 'nada'; let v = 0; const meus = new Set(this.sim.itens.todosDoJogador()); for (const i of l) { if (!meus.has(i)) continue; v += this.valor(i, s) * i.qtd; this.sim.itens.tirar(i); if (s.grupo) this.sim.grupos.porItem(s.grupo, i); else s.bolsos.itens.push(i); } this.sim.itens.mexeu(); if (v <= 0) return 'nada';
    if (v >= d.valor - 0.5) { const tarde = d.calote; this.dividas.delete(s.id); this.sim.npcs.vida.lembrar(s, 'pagou', { peso: tarde ? 0.6 : 1 }); if (tarde && s.grupo) this.sim.grupos.mudarRep(s.grupo, 0.05, 'pagou'); this.sim.npcs.registrar('pagou', { quem: s.id }); return 'pago'; } d.valor = Math.round((d.valor - v) * 100) / 100; d.ate = Math.max(d.ate, Math.floor(this.sim.tempo.minutos + 1440)); return 'parte';
  }
  dia() {
    const agora = this.sim.tempo.minutos, B = this.B, n = this.sim.npcs; for (const [id, d] of this.dividas) {
      const s = n.porId(id); if (!s?.vivo) { this.dividas.delete(id); continue; } const falta = d.ate - agora; const texto = (c) => n.contar(() => this.sim.eventos.emitir('aviso', { texto: t(`sociedade.aviso.${c}`, { nome: s.apelido }), tipo: 'ruim' })); if (falta > 0 && falta <= 1440 && !d.avisou) { d.avisou = true; texto('divida_vence'); } if (falta <= 0) { d.valor = Math.round(d.valor * (1 + B.juro_dia) * 100) / 100; if (d.avisou !== 2) { d.avisou = 2; texto('divida_venceu'); s.cobra = true; } }
      if (falta <= -B.calote_dias * 1440 && !d.calote) { d.calote = true; n.vida.lembrar(s, 'caloteou', { peso: s.grupo && this.sim.grupos.def(s.grupo).leis.includes('divida') ? 1.6 : 1 }); if (s.grupo) this.sim.grupos.anotar(s.grupo, 'calote', { quem: s.id }); n.registrar('calote', { quem: s.id, valor: d.valor }, 0.2); } if (d.calote && s.op.conf > 0.85 && s.op.afeto > 0.5) { this.dividas.delete(id); s.perdoou = true; }
    }
  }
  salvar() { return { dividas: [...this.dividas] }; }
  carregar(d) { this.dividas = new Map(Array.isArray(d?.dividas) ? d.dividas.filter((q) => Array.isArray(q) && q[1]?.valor > 0) : []); }
}
