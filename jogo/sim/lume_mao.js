// A luz que se carrega. LuzRapida acende (ou apaga) a melhor sem abrir a mochila; PilhaRapida troca a pilha andando, no escuro, com medo. Perto do fim a lanterna amarela, falha e pisca.
import { t, temTexto } from '../core/texto.js';
import { limitar } from '../core/contas.js';
import { mistura } from '../core/sementes.js';
const LUGARES = ['dir', 'esq'];
export class LumeMao {
  constructor(l) { this.l = l; this.sim = l.sim; this.b = l.b.mao; this.trocando = null; this.apagada = false; this.pisco = -1; this.cache = { tem: false }; this.quando = -1; this.acesas = []; this.visao = false; this.dicas = new Set(); }
  get I() { return this.sim.itens; }
  ligar() {
    const { sim } = this, C = sim.comandos, e = sim.eventos;
    C.registrar('LuzRapida', { validar: () => this.motivoLuz(), executar: () => this.luz() });
    C.registrar('PilhaRapida', { validar: () => this.motivoPilha(this.praTrocar()), executar: () => { const i = this.praTrocar(); this.trocar(i, (i.carga ?? 1) <= 0 && !!this.estado().escuro && !this.ligadas().length); } }); /* morreu na mão, no escuro: volta acesa */
    e.em('luz:acendeu', () => { this.quando = -1; }); e.em('item:vestiu', ({ item }) => { if (this.ehVisao(item)) this.quando = -1; }); e.em('item:despiu', ({ item }) => { if (this.ehVisao(item) && item.ligado) { delete item.ligado; sim.eventos.emitir('luz:visao', { ligada: false }); } });
    e.em('item:pegou', ({ item }) => this.#dica(item)); e.em('luz:acabou', ({ item }) => { this.quando = -1; if (this.ehVisao(item)) { sim.eventos.emitir('luz:visao', { ligada: false }); this.l.diz('lume.visao.acabou', 'medo'); } });
  }
  // ---- o que é cada luz ------------------------------------------------------------------------------------------
  def(i) { return this.sim.dados.itens[i.tipo]; }
  ehLuz(i) { return !!i && this.I.tem(i, 'luz'); }
  ehVisao(i) { return !!i && this.I.tem(i, 'visao_noturna'); }
  oculos() { const i = this.sim.jogador.vestindo?.olhos; return this.ehVisao(i) ? i : null; }
  jeito(i) { return this.b.tipos[i.tipo] || this.b.padrao; }
  /** 'pilha' (troca), 'moto' (bateria grande), 'solar', 'quimica' (não apaga) ou 'chama'. */
  energia(i) { const d = this.def(i); return d.solar ? 'solar' : d.quimica ? 'quimica' : d.pilhas ? (d.pilha_de ? 'moto' : 'pilha') : 'chama'; }
  acesa(i) { return !!(i.ligado || i.aceso); }
  dura(i) { const L = this.sim.dados['balance/itens'].luz; return this.ehVisao(i) ? this.b.visao.gasta_min : L.por_item[i.tipo] || L.pilha_min; }
  parte(i) { const d = this.def(i); return limitar(d.pilhas ? i.carga ?? 1 : d.usos ? (i.usos ?? d.usos) / d.usos : 1, 0, 1); }
  minutos(i) { const d = this.def(i); return Math.max(0, d.pilhas ? (i.carga ?? 1) * this.dura(i) : i.usos ?? d.usos ?? 0); }
  /** Força da luz pela carga: cheia até um quarto, depois amarela; no fim pisca e apaga por instantes. */
  rende(i) {
    if (i === this.trocando) return 0; const d = this.def(i), b = this.b; if (!d.pilhas) { const m = i.usos ?? 99; return m < 8 && !d.quimica ? 0.45 + 0.55 * (m / 8) : d.quimica ? 0.35 + 0.65 * Math.sqrt(this.parte(i)) : 1; }
    const c = i.carga ?? 1; if (c <= 0) return 0; const base = c >= b.fraca ? 1 : 0.42 + 0.58 * (c / b.fraca); if (c > b.falha || d.solar) return base; const quadro = Math.floor(this.sim.segundos / b.falha_s), bloco = Math.floor(quadro / 9), h = mistura(this.sim.semente, 'falha', bloco) / 4294967296; if (h > b.falha_max * (1 - (c / b.falha) * 0.75)) return base; const g = mistura(this.sim.semente, 'pisca', quadro) / 4294967296; return g < 0.42 ? 0.03 : g < 0.6 ? base * 0.4 : base;
  }
  // ---- escolher --------------------------------------------------------------------------------------------------
  minhas() { return this.I.todosDoJogador().filter((i) => this.ehLuz(i) || this.ehVisao(i)); }
  acendedor() { return this.I.todosDoJogador().find((i) => this.I.tem(i, 'acende') && !(i.usos <= 0) && !(i.tipo === 'fosforo' && (i.umid || 0) > 0.5)) || null; }
  chuvaForte() { const j = this.sim.jogador, L = this.sim.dados['balance/itens'].luz; return !j.veiculo && !this.sim.mundo.coberto(j.x, j.z, j.k) && (this.sim.clima.agora(j.x, j.z).chuva || 0) > L.chuva_apaga; }
  /** Por que esta luz não acende agora, ou null. */
  impede(i) {
    const d = this.def(i); if (this.acesa(i)) return null; if (d.pilhas) return (i.carga ?? 1) > 0 ? null : t(d.solar ? 'lume.motivo.sem_sol' : 'itens.motivo.sem_pilha'); if ((i.usos ?? 1) <= 0) return t('itens.motivo.acabou'); if (d.quimica || this.I.tem(i, 'quente')) return null;
    if (!this.acendedor() && !this.l.fogos.chamaPerto(2.4)) return t('itens.motivo.sem_fogo'); if (this.chuvaForte() && !this.b.abriga_chuva.includes(i.tipo)) return t('itens.motivo.chuva_fogo'); return (i.umid || 0) > 0.5 ? t('itens.motivo.molhado_fogo') : null;
  }
  nota(i) { const d = this.def(i); if (this.ehVisao(i)) return i === this.sim.jogador.vestindo?.olhos ? 40 : -1; const j = this.sim.jogador; let n = (d.luz_m || 2) * this.jeito(i).forca * (0.35 + 0.65 * Math.min(1, this.parte(i) / 0.12)); if (d.quimica) n *= i.estalou ? 1 : 0.4; if (LUGARES.some((m) => j.maos[m] === i)) n += 1.5; return n; }
  melhor() { let m = null, n = 0; for (const i of this.minhas()) { if (this.impede(i)) continue; const q = this.nota(i); if (q > n) { n = q; m = i; } } return m; }
  ligadas() { return this.minhas().filter((i) => this.acesa(i)); }
  // ---- LuzRapida -------------------------------------------------------------------------------------------------
  motivoLuz() {
    const j = this.sim.jogador; if (!j.vivo || j.dormindo || j.desmaiado) return t('itens.motivo.agora_nao'); if (this.ligadas().length || this.melhor()) return null; const l = this.minhas(); if (!l.length) return t('lume.motivo.sem_luz');
    const morta = l.find((i) => this.def(i).pilhas && !this.def(i).solar && (i.carga ?? 1) <= 0); if (morta && !this.motivoPilha(morta)) return null; if (morta) return t(this.def(morta).pilha_de ? 'lume.motivo.sem_bateria' : 'lume.motivo.sem_pilha', { nome: this.I.nome(morta) }); return this.impede(l.sort((a, b) => this.nota(b) - this.nota(a))[0]);
  }
  /** Tem luz acesa: apaga tudo. Não tem: acende a melhor; se só há lanterna morta e pilha no bolso, troca antes. */
  luz() {
    const { sim, I } = this, on = this.ligadas(); if (on.length) { for (const i of on) this.apagar(i); this.#clique(on[0]); return { ligado: false }; }
    const i = this.melhor(); if (!i) { const m = this.minhas().find((q) => this.def(q).pilhas && !this.def(q).solar && !this.motivoPilha(q)); if (m) this.trocar(m, true); return { ligado: false, trocando: true }; } return this.acender(i);
  }
  acender(i) {
    const { sim, I } = this, d = this.def(i); let a = i; if (i.qtd > 1) { a = I.separar(i, 1); I.sujouMovel(i); I.dar(a); } if (this.ehVisao(a)) { a.ligado = true; I.mexeu(); this.#clique(a); sim.eventos.emitir('luz:visao', { ligada: true }); this.quando = -1; return { ligado: true }; }
    this.empunhar(a); if (d.pilhas) a.ligado = true; else { if (d.quimica) { if (!a.estalou) { a.estalou = true; sim.eventos.emitir('luz:estalou', { item: a }); sim.som.emitir({ tipo: 'estalo', x: sim.jogador.x, z: sim.jogador.z, k: sim.jogador.k, fonte: sim.jogador, alcance: 3 }); this.l.diz('lume.bastao.estalou'); } } else if (!I.tem(a, 'quente') && !this.l.fogos.chamaPerto(2.4)) { const f = this.acendedor(); if (f && !I.tem(f, 'quente')) I.gastar(f, 1); } a.aceso = true; }
    I.mexeu(); this.#clique(a); sim.eventos.emitir('luz:acendeu', { item: a }); this.quando = -1; return { ligado: true };
  }
  apagar(i) { const { sim, I } = this; delete i.ligado; delete i.aceso; I.mexeu(); if (this.ehVisao(i)) sim.eventos.emitir('luz:visao', { ligada: false }); else sim.eventos.emitir('luz:apagou', { item: i }); this.quando = -1; }
  /** Luz da mochila vai para a mão; do cinto também, se sobrar mão. Fogo nunca fica no cinto. Com as duas mãos cheias a lanterna acende no cinto, mais fraca. */
  empunhar(i) {
    const { sim, I } = this, j = sim.jogador, onde = I.L.onde(i); if (!onde || onde.mao || onde.slot) return; const duas = LUGARES.some((m) => j.maos[m] && this.#duasMaos(j.maos[m])), livre = duas ? null : !j.maos.esq ? 'esq' : !j.maos.dir ? 'dir' : null, cinto = onde.onde === 'cintura';
    if (livre) { I.equiparJa(i, livre); return; } if (this.energia(i) === 'chama' || this.energia(i) === 'quimica') { I.equiparJa(i, 'esq'); return; } if (cinto) return; const L = I.L.achar('cintura'); if (L && I.L.cabe(i, L).n >= 1) { I.tirar(i, onde); I.colocar(i, L); if (I.L.onde(i)) return; } I.equiparJa(i, 'esq');
  }
  #duasMaos(i) { return this.I.tem(i, 'duas_maos') || this.sim.dados['balance/combate'].armas?.[i.tipo]?.maos === 2; }
  #clique(i) { const j = this.sim.jogador; this.sim.som.emitir({ tipo: this.energia(i) === 'chama' && this.acesa(i) ? 'estalo' : 'tranca', x: j.x, z: j.z, k: j.k, fonte: j, alcance: 1.5 }); }
  // ---- pilha -----------------------------------------------------------------------------------------------------
  usa(i) { return this.def(i).pilha_de || 'pilha'; }
  /** Pilhas à mão: { n, conjuntos, min } contando a carga de cada uma. */
  reserva(i) { const d = this.def(i), e = this.usa(i); let n = 0, soma = 0; if (!d.pilhas || d.solar) return { n: 0, conjuntos: 0, min: 0 }; for (const q of this.I.todosDoJogador()) if (this.I.tem(q, e)) { n += q.qtd; soma += q.qtd * (q.cond ?? 1); } return { n, conjuntos: Math.floor(n / d.pilhas), min: (soma / d.pilhas) * this.dura(i) }; }
  /** Pilhas ao alcance da mão (bolso, bolsa, chão, móvel aberto), da melhor para a pior. */
  #aMao(i) { const e = this.usa(i); return this.I.porPerto((q) => this.I.tem(q, e)).map((q) => q.item).sort((a, c) => (c.cond ?? 1) - (a.cond ?? 1)); }
  praTrocar() { const l = this.minhas().filter((i) => this.def(i).pilhas && !this.def(i).solar); return l.find((i) => i.ligado) || l.filter((i) => (i.carga ?? 1) < 0.95).sort((a, b) => this.nota(b) - this.nota(a) || (a.carga ?? 1) - (b.carga ?? 1))[0] || l[0] || null; }
  motivoPilha(i) { if (!i) return t('lume.motivo.sem_lanterna'); const d = this.def(i); if (!d.pilhas) return t('itens.motivo.nao_usa_pilha'); if (d.solar) return t('lume.motivo.so_sol'); if ((i.carga ?? 1) > 0.9) return t('itens.motivo.pilha_boa'); const tem = this.#aMao(i).reduce((n, q) => n + q.qtd, 0); if (tem < d.pilhas) return t(d.pilha_de ? 'lume.motivo.sem_bateria' : tem ? 'lume.motivo.falta_pilha' : 'lume.motivo.sem_pilha', { tem, pede: d.pilhas, nome: this.I.nome(i) }); return this.l.impede(); }
  /** Dois segundos no escuro. A pilha que saiu volta para o bolso com o resto que tinha. */
  trocar(i, acende = false) {
    const { sim, I } = this, d = this.def(i), liga = i.ligado || acende; this.trocando = i; sim.eventos.emitir('luz:pilha', { item: i, fase: 'abre' }); const solta = () => { this.trocando = null; this.quando = -1; };
    sim.acoes.comecar({ nome: t('itens.fazendo.pilha', { nome: I.nome(i) }), segundos: this.b.troca_s * (d.pilha_de ? 2.2 : 1), pose: 'mexer', parado: false, som: { tipo: 'tranca', cada: 0.7 }, aoCancelar: solta, aoFim: () => {
      solta(); const l = this.#aMao(i); let falta = d.pilhas, pior = 1; const tipo = l[0]?.tipo; if (l.reduce((n, q) => n + q.qtd, 0) < falta || !I.L.onde(i)) return; for (const p of l) { if (falta <= 0) break; const q = Math.min(falta, p.qtd); pior = Math.min(pior, p.cond ?? 1); I.gastar(p, q); falta -= q; }
      const resto = Math.round((i.carga ?? 0) * 100) / 100; i.carga = Math.max(0.05, pior); if (resto >= this.b.volta_min && tipo) I.dar(I.criar(tipo, { qtd: d.pilhas, cond: resto })); if (liga && this.ehVisao(i)) i.ligado = true; else if (liga) { if (this.ehLuz(i)) this.empunhar(i); i.ligado = true; sim.eventos.emitir('luz:acendeu', { item: i }); } I.sujouMovel(i); I.mexeu(); this.#clique(i); sim.eventos.emitir('luz:pilha', { item: i, fase: 'fecha' }); this.l.diz(i.carga < 0.4 ? 'lume.pilha.velha' : 'lume.pilha.nova', 'mundo');
    } });
  }
  // ---- tempo -----------------------------------------------------------------------------------------------------
  passo() {
    if (this.trocando && !this.sim.acoes.atual) this.trocando = null; const e = this.estado(); if (!e.acesa) { this.apagada = false; return; } const some = this.rende(e.item) < 0.1; if (some && !this.apagada && e.item !== this.trocando) this.sim.eventos.emitir('luz:falhou', { item: e.item }); this.apagada = some;
  }
  minuto() {
    const { sim, I } = this, j = sim.jogador, c = sim.clima.agora(j.x, j.z), S = this.b.solar, sol = j.veiculo || sim.mundo.coberto(j.x, j.z, j.k) ? 0 : c.sol || 0; let mudou = false;
    for (const i of I.todosDoJogador()) { const d = this.def(i); if (d.solar && sol > S.sol_de && (i.carga ?? 1) < 1) { i.carga = Math.min(1, (i.carga ?? 0) + sol / S.enche_min); mudou = true; } if (d.quimica && i.estalou && !i.aceso) { i.usos = (i.usos ?? d.usos) - 1; if (i.usos <= 0) I.acabar(i); mudou = true; } }
    if (mudou) this.quando = -1;
  }
  /** Primeira vez que pega: uma frase curta que ensina para que serve. */
  #dica(item) { if (!item || this.dicas.has(item.tipo) || this.sim.carregando) return; const c = `lume.dica.${item.tipo}`; if (!temTexto(c)) return; this.dicas.add(item.tipo); this.sim.eventos.emitir('frase', { texto: t(c), tom: 'mundo' }); }
  // ---- o que a tela mostra -----------------------------------------------------------------------------------------
  /** { tem, acesa, item, id, nome, energia, parte, minutos, pilhas, conjuntos, reservaMin, nivel 0 cheia|1 fraca|2 falhando, trocando, escuro, motivo, cinto }. Reaproveitado: leia, não guarde. */
  estado() {
    const agora = this.sim.segundos; if (this.quando >= 0 && agora - this.quando < 0.25 && agora >= this.quando) return this.cache; this.quando = agora; const e = this.cache, { sim } = this, j = sim.jogador; if (!j.vivo) { e.tem = false; e.acesa = false; return e; }
    const l = this.minhas(); if (!l.length) { e.tem = false; e.acesa = false; e.item = null; e.escuro = sim.energia.claridade(j.x, j.z, j.k) < this.b.escuro; return e; } const on = l.filter((i) => this.acesa(i)).sort((a, b) => this.nota(b) - this.nota(a)); const i = this.trocando || on[0] || this.melhor() || l.sort((a, b) => this.nota(b) - this.nota(a))[0], d = this.def(i), r = this.reserva(i);
    e.tem = true; e.acesa = this.acesa(i) || i === this.trocando; e.item = i; e.id = i.tipo; e.nome = this.I.nome(i); e.energia = this.energia(i); e.parte = this.parte(i); e.minutos = this.minutos(i); e.pilhas = r.n; e.conjuntos = r.conjuntos; e.reservaMin = r.min; e.nivel = d.pilhas ? (e.parte <= this.b.falha ? 2 : e.parte <= this.b.fraca ? 1 : 0) : e.minutos <= 5 ? 2 : e.minutos <= 15 ? 1 : 0; e.trocando = i === this.trocando; e.escuro = sim.energia.claridade(j.x, j.z, j.k) < this.b.escuro; e.motivo = e.acesa ? null : this.impede(i); e.visao = this.ehVisao(i); const onde = this.I.L.onde(i); e.cinto = onde?.onde === 'cintura'; return e;
  }
  salvar() { return { dicas: [...this.dicas] }; }
  carregar(d) { this.dicas = new Set(Array.isArray(d?.dicas) ? d.dicas.filter((q) => typeof q === 'string') : []); this.trocando = null; this.quando = -1; }
}
