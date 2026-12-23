// O Colapso: cada região do mapa apodrece no próprio ritmo, sorteado pela semente do mundo. É a dificuldade que ninguém escolhe.
// pressao = piso + teto * (1 - e^(-(dia - chegada) / ritmo)) + surto + ceu + rastro - alivio, com as regras de justiça de data/balance/colapso.json.
// Quem quer saber quanto uma região pesa pergunta aqui: em(x, z), efeito(nome, x, z), faixa(regiao). Nada aqui cria infectado: só muda para onde vai quem já existe.
import { Sistema } from './sistema.js';
import { Sorteio, mistura } from '../core/sementes.js';
import { limitar, misturar } from '../core/contas.js';
import { t, temTexto } from '../core/texto.js';

const DIA = 1440, FAIXAS = ['quieto', 'tenso', 'perdido', 'tomado', 'engolido'], num = (v, p = 0) => (Number.isFinite(v) ? v : p), casas = (v) => Math.round(v * 10000) / 10000;
/** Lê uma curva [[pressão, valor], ...] em linha reta entre os pontos. */
export function naCurva(c, p) {
  if (!c?.length) return 1; if (p <= c[0][0]) return c[0][1];
  for (let i = 1; i < c.length; i++) if (p <= c[i][0]) return misturar(c[i - 1][1], c[i][1], (p - c[i - 1][0]) / (c[i][0] - c[i - 1][0]));
  return c[c.length - 1][1];
}

export class Colapso extends Sistema {
  constructor(sim) { super(sim); this.zerar(); }
  zerar() {
    /** Região onde a primeira pessoa acordou. */ this.inicio = null; this.pronto = false; this.partes = {}; this.sorteados = null;
    /** Pressão que o mundo mostra, por região: sobe devagar mesmo quando a conta pula. */ this.mostrada = {}; /** Como ela andou: { regiao: [[minuto, pressão], ...] }, para saber desde quando um lugar longe está sem luz. */ this.passada = {};
    /** Umidade média dos últimos dois dias, barulho deixado e ajuda dada, por região. */ this.umida = {}; this.rastro = {}; this.alivio = {};
    /** Crises: { id, tipo, regiao, avisa, de, ate, forca, avisos } em minutos do mundo. */ this.surtos = []; this.proximoSurto = null; this.nSurto = 0;
    /** Região que segura abaixo do teto, para sempre haver para onde ir; seguinte: a que vai tomar o lugar dela. */ this.refugio = null; this.seguinte = null; this.trocaEm = 0; /** Dias a mais na conta, pedidos pelo painel F3. */ this.adiantado = 0;
  }
  get B() { return this.sim.dados['balance/colapso']; }
  get sorteio() { return this.sim.sementes.para('colapso'); }
  /** Regiões que apodrecem: todas menos a água. Região nova em data/regioes.json entra sozinha. */
  get regioes() { return (this.lista ??= Object.keys(this.sim.dados.regioes).filter((r) => r !== 'agua')); }
  /** Mundo antigo com a ameaça crescente desligada fica parado no piso. */
  get parado() { return (this.sim.opcoes.ameaca_crescente ?? 1) <= 0; }

  ligar() {
    const e = this.sim.eventos, R = this.B.rastro, A = this.B.alivio, meu = (f) => f && f === this.sim.jogador;
    e.em('som', (s) => { if (s.alcance >= R.som_alcance && Number.isFinite(s.x) && (meu(s.fonte) || s.fonte?.motorista === this.sim.jogador)) this.#somar('rastro', s.x, s.z, R.som * limitar(s.alcance / 180, 0.3, 1.5)); });
    e.em('morte', ({ ser, por }) => { if (!ser?.serenado || !meu(por)) return; this.#somar('rastro', ser.x, ser.z, R.morte); this.#somar('alivio', ser.x, ser.z, A.morte); });
    e.em('objeto:saiu', ({ obj }) => { if (obj.tipo === 'ninho_sereno') this.#somar('alivio', obj.x, obj.z, A.ninho); });
    e.em('historia:ajudou', () => { const j = this.sim.jogador; this.#somar('alivio', j.x, j.z, A.ajuda); });
    e.em('chefe:venceu', ({ x, z }) => this.#somar('alivio', x, z, A.chefe));
  }
  #somar(qual, x, z, v) { const r = this.regiaoEm(x, z); if (!r || r === 'agua') return; this[qual][r] = Math.min(this.B[qual].teto, num(this[qual][r]) + v); }

  // ---- sorteio do mundo -------------------------------------------------------------------------------------------
  /** Chame antes de os sistemas começarem: diz em que região a pessoa acorda. */
  nascerEm(x, z) { this.zerar(); this.nasceuEm = this.sim.tempo.minutos; this.inicio = this.#terra(x, z); }
  comecar() { this.#garantir(); }
  #terra(x, z) { const r = this.regiaoEm(x, z); return r && r !== 'agua' ? r : this.regioes[0]; }
  regiaoEm(x, z) { return this.sim.mapa.regiaoEm(x, z); }
  /** Vizinhas de verdade, tiradas da grade do mapa. */
  vizinhas(regiao) {
    if (!this.viz) {
      this.viz = {}; const g = this.sim.dados.lugares.grade, em = (a, b) => this.regiaoEm((a + 0.5) * g.lado, (b + 0.5) * g.lado); const liga = (p, q) => { if (p === q || p === 'agua' || q === 'agua') return; (this.viz[p] ??= new Set()).add(q); (this.viz[q] ??= new Set()).add(p); };
      for (let b = 0; b < g.alt; b++) for (let a = 0; a < g.larg; a++) { const r = em(a, b); for (const d of [1, 2, 3]) { if (a + d < g.larg) liga(r, em(a + d, b)); if (b + d < g.alt) liga(r, em(a, b + d)); } }
    }
    return [...(this.viz[regiao] || [])];
  }
  /** Como cada região veio ao mundo: { piso, teto, chegada, ritmo }. Sai sempre igual da mesma semente e do mesmo começo, então não vai para o salvamento. */
  parametros() {
    if (this.sorteados) return this.sorteados; const S = this.B.sorteio, J = this.B.justica, p = {};
    for (const r of this.regioes) { const s = new Sorteio(mistura(this.sim.semente, 'colapso', r)); p[r] = { piso: s.entre(...S.piso), teto: s.entre(...S.teto), chegada: s.entre(...S.chegada), ritmo: s.entre(...S.ritmo) }; }
    const casa = p[this.inicio]; if (casa) {
      casa.piso = Math.min(casa.piso, J.piso_inicio); const v = this.vizinhas(this.inicio).filter((r) => p[r]); if (v.length && !v.some((r) => p[r].piso <= J.piso_vizinha)) { const m = v.reduce((a, b) => (p[a].piso <= p[b].piso ? a : b)); p[m].piso = J.piso_vizinha; }
    }
    return (this.sorteados = p);
  }
  #garantir() {
    if (this.pronto) return; const j = this.sim.jogador; this.inicio ??= this.#terra(j.x, j.z); this.pronto = true; const L = this.sim.dados.lugares.grade; this.meio = {}; const soma = {};
    for (let b = 0; b < L.alt; b++) for (let a = 0; a < L.larg; a++) { const x = (a + 0.5) * L.lado, z = (b + 0.5) * L.lado, r = this.regiaoEm(x, z); const q = (soma[r] ??= []); if (q.length < 400) q.push([x, z]); }
    for (const r of this.regioes) { const q = soma[r]; this.meio[r] = q ? q[Math.floor(q.length / 2)] : [0, 0]; this.umida[r] ??= this.#umidade(r); }
    if (!Object.keys(this.mostrada).length) this.recalcular(true);
  }
  /** O ar da região inteira, não o de um canto: vem do céu dela, não de um ponto do mapa. */
  #umidade(r) { const [x, z] = this.meio[r]; const c = this.sim.clima; return limitar(num(c.umidadeFixa ?? c.regiao(x, z)?.umid, 0.6), 0, 1); }

  // ---- a conta ----------------------------------------------------------------------------------------------------
  /** Cada termo da conta agora, para o painel F3 e para a tabela de tools/colapso-tabela.js. */
  conta(r, dia = this.sim.tempo.minutos / DIA + 1 + this.adiantado) {
    const p = this.parametros()[r], C = this.B.ceu, agora = this.sim.tempo.minutos; const tempo = this.parado ? 0 : p.teto * (1 - Math.exp(-Math.max(0, dia - p.chegada) / p.ritmo));
    const s = this.surtos.find((q) => q.regiao === r && agora >= q.de && agora < q.ate); const ceu = misturar(C.seco, C.umido, limitar((num(this.umida[r], 0.6) - C.de) / (C.ate - C.de), 0, 1));
    const o = { piso: p.piso, tempo, surto: s ? s.forca : 0, ceu: this.parado ? 0 : ceu, rastro: num(this.rastro[r]), alivio: num(this.alivio[r]) }; o.total = limitar(o.piso + o.tempo + o.surto + o.ceu + o.rastro - o.alivio, 0, 1); return o;
  }
  /** Uma vez por dia, às 4h: refaz a conta e aplica a justiça. primeira: mundo que acabou de nascer mostra a conta direto. so: só esta região (crise que começou no meio do dia). */
  recalcular(primeira = false, so = null) {
    const J = this.B.justica, agora = this.sim.tempo.minutos; if (!so) this.#trocarRefugio(agora);
    for (const r of so ? [so] : this.regioes) {
      const c = (this.partes[r] = this.conta(r)); let alvo = c.total; if (r === this.inicio && agora < J.primeiras_h * 60 + num(this.nasceuEm)) alvo = Math.min(alvo, J.maximo_inicio); if (r === this.refugio || r === this.seguinte) alvo = Math.min(alvo, J.refugio - 0.03);
      const antes = this.mostrada[r]; let v = alvo; if (!primeira && antes !== undefined) v = alvo > antes ? Math.min(alvo, antes + J.sobe_dia + c.surto) : Math.max(alvo, antes - J.desce_dia);
      this.mostrada[r] = casas(v); c.mostrada = this.mostrada[r]; this.#lembrar(r, agora); const f = this.faixa(r); if (!primeira && antes !== undefined && FAIXAS.indexOf(f) !== FAIXAS.indexOf(this.#faixaDe(antes))) this.sim.eventos.emitir('colapso:mudou', { regiao: r, faixa: f, antes: this.#faixaDe(antes), pressao: v });
    }
  }
  /** Guarda a virada só quando ela pesa, e no máximo 40 por região: o arquivo do mundo não cresce sem fim. */
  #lembrar(r, agora) { const l = (this.passada[r] ??= []), u = l[l.length - 1]; if (u && Math.abs(u[1] - this.mostrada[r]) < 0.02) return; l.push([Math.floor(agora), this.mostrada[r]]); if (l.length > 40) l.splice(1, 1); }
  /** Pressão que a região tinha naquele minuto. Sem memória (mundo antigo), vale a de agora. */
  pressaoQuando(regiao, m) { const l = this.passada[regiao]; if (!l?.length || m >= this.sim.tempo.minutos) return this.pressao(regiao); let v = l[0][1]; for (const [de, p] of l) { if (de > m) break; v = p; } return v; }
  /** Sempre há uma região que aguenta. De tempos em tempos é outra: a nova melhora primeiro, só depois a antiga é largada. */
  #trocarRefugio(agora) {
    const J = this.B.justica, so = this.sorteio, nota = (r) => this.mostrada[r] ?? this.conta(r).total; const sem = this.regioes.filter((r) => !this.surtos.some((s) => s.regiao === r && s.ate > agora));
    if (!this.refugio) { const l = [...sem].sort((a, b) => nota(a) - nota(b)); this.refugio = l[so.inteiro(0, Math.min(2, l.length - 1))]; this.trocaEm = agora + so.entre(...J.refugio_dias) * DIA; return; }
    if (this.seguinte) { if (nota(this.seguinte) <= J.refugio - 0.02) { this.refugio = this.seguinte; this.seguinte = null; this.trocaEm = agora + so.entre(...J.refugio_dias) * DIA; } return; }
    if (agora >= this.trocaEm) { const l = sem.filter((r) => r !== this.refugio).sort((a, b) => nota(a) - nota(b)).slice(0, 4); this.seguinte = l.length ? so.um(l) : null; }
  }

  // ---- crises -----------------------------------------------------------------------------------------------------
  /** Marca uma crise: avisa antes, por pelo menos dois sinais, e dura alguns dias. tipo e regiao podem vir de fora (F3). */
  marcarSurto(regiao = null, tipo = null, jaja = false) {
    const S = this.B.surto, so = this.sorteio, agora = Math.floor(this.sim.tempo.minutos), T = this.B.surtos; const livres = this.regioes.filter((r) => r !== this.refugio && r !== this.seguinte && !this.surtos.some((s) => s.regiao === r && s.ate > agora) && !(r === this.inicio && agora < S.primeiro_dia * DIA));
    const r = regiao || (livres.length ? so.um(livres) : null); if (!r) return null; const macro = this.sim.dados.regioes[r].macro, u = num(this.umida[r], 0.6); const pesos = {}; for (const [id, q] of Object.entries(T)) if ((!q.macros || q.macros.includes(macro)) && (!q.regioes || q.regioes.includes(r)) && u >= (q.umidade?.[0] ?? 0) && u <= (q.umidade?.[1] ?? 1)) pesos[id] = q.peso / (1 + 2 * this.surtos.filter((s) => s.tipo === id).length);
    const id = tipo && T[tipo] ? tipo : so.porPeso(pesos); if (!id) return null; const de = agora + Math.round(so.entre(...S.aviso_h) * (jaja ? 0 : 60)); const s = { id: `s${++this.nSurto}`, tipo: id, regiao: r, avisa: agora, de, ate: de + Math.round(so.entre(...S.dias) * DIA), forca: casas(so.entre(...(T[id].forca || S.forca))), avisos: 0, comecou: false };
    this.surtos.push(s); if (this.surtos.length > 40) this.surtos.splice(0, this.surtos.length - 40); return s;
  }
  ativo(regiao) { const m = this.sim.tempo.minutos; return this.surtos.find((s) => s.regiao === regiao && m >= s.de && m < s.ate) || null; }
  /** Sinais de que vem coisa: { surto, sinal } sai como evento; rádio, céu e gente dão a cara deles. */
  #avisar(agora) {
    for (const s of this.surtos) {
      if (agora >= s.ate) { if (s.comecou && !s.acabou) { s.acabou = true; this.sim.eventos.emitir('surto:fim', { surto: s }); } continue; }
      if (agora < s.de) { const quer = 1 + Math.floor((limitar((agora - s.avisa) / Math.max(1, s.de - s.avisa), 0, 0.999)) * this.B.surto.sinais); while (s.avisos < quer) this.sim.eventos.emitir('surto:sinal', { surto: s, sinal: s.avisos++ }); continue; }
      if (!s.comecou) { s.comecou = true; while (s.avisos < 2) this.sim.eventos.emitir('surto:sinal', { surto: s, sinal: s.avisos++ }); this.sim.eventos.emitir('surto:comecou', { surto: s }); this.recalcular(false, s.regiao); }
    }
  }

  // ---- relógio ----------------------------------------------------------------------------------------------------
  hora() {
    this.#garantir(); const agora = Math.floor(this.sim.tempo.minutos), S = this.B.surto, so = this.sorteio; for (const r of this.regioes) this.umida[r] = casas(num(this.umida[r], 0.6) + (this.#umidade(r) - num(this.umida[r], 0.6)) / 24);
    if (!this.parado) { this.proximoSurto ??= S.primeiro_dia * DIA + so.entre(0, S.cada_dias[1]) * DIA; if (agora >= this.proximoSurto) { this.proximoSurto = agora + so.entre(...S.cada_dias) * DIA; if (this.surtos.filter((s) => s.ate > agora).length < S.ao_mesmo_tempo) this.marcarSurto(); } this.#avisar(agora); }
    if (Math.floor(agora / 60) % 24 !== this.B.hora) return; const cai = (o, dias) => { for (const r in o) { o[r] = casas(o[r] * 0.5 ** (1 / dias)); if (o[r] < 0.0005) delete o[r]; } }; cai(this.rastro, this.B.rastro.meia_dias); cai(this.alivio, this.B.alivio.meia_dias); this.recalcular();
  }

  /** F3: refaz a conta dia a dia, sem mexer no relógio do mundo. */
  adiantar(dias) { this.#garantir(); for (let i = 0; i < dias; i++) { this.adiantado++; this.recalcular(); } }

  // ---- quem pergunta ----------------------------------------------------------------------------------------------
  pressao(regiao) { if (!this.pronto) return this.parametros()[regiao]?.piso ?? 0; return this.mostrada[regiao] ?? 0; }
  em(x, z) { return this.pressao(this.regiaoEm(x, z)); }
  #faixaDe(p) { const f = this.B.faixas; let i = 0; while (i < f.length && p > f[i]) i++; return FAIXAS[i]; }
  faixa(regiao) { return this.#faixaDe(this.pressao(regiao)); }
  faixaEm(x, z) { return this.faixa(this.regiaoEm(x, z)); }
  /** Valor da curva `nome` (data/balance/colapso.json, efeitos) naquele ponto. Curva que não existe vale 1. */
  efeito(nome, x, z) { return naCurva(this.B.efeitos[nome], this.em(x, z)); }
  efeitoDe(nome, regiao) { return naCurva(this.B.efeitos[nome], this.pressao(regiao)); }
  /** O que se diz de um lugar, sem número: "calmo", "estranho", "ruim", "não volto lá". */
  comoSeDiz(regiao) { const c = `ameaca.colapso.${this.faixa(regiao)}`; return temTexto(c) ? t(c) : ''; }

  /** Mundo aberto de arquivo sem pressão guardada só fica pronto na primeira hora: fechar antes disso também guarda o que veio. */
  salvar() { if (!this.pronto && !this.inicio) return undefined; const { inicio, mostrada, passada, umida, rastro, alivio, surtos, proximoSurto, nSurto, refugio, seguinte, trocaEm, nasceuEm, adiantado } = this; return { inicio, mostrada, passada, umida, rastro, alivio, surtos, proximoSurto, nSurto, refugio, seguinte, trocaEm: Math.round(trocaEm), nasceuEm, ...(adiantado ? { adiantado } : {}) }; }
  carregar(d) {
    this.zerar(); const tem = new Set(this.regioes), ok = (r) => (tem.has(r) ? r : null), mapa = (o, max = 1) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([r, v]) => tem.has(r) && Number.isFinite(v)).map(([r, v]) => [r, limitar(v, 0, max)]));
    this.inicio = ok(d?.inicio); this.mostrada = mapa(d?.mostrada); for (const r of this.regioes) { const l = Array.isArray(d?.passada?.[r]) ? d.passada[r].filter((q) => Array.isArray(q) && Number.isFinite(q[0]) && Number.isFinite(q[1])).slice(-40) : []; if (l.length) this.passada[r] = l.map(([m, p]) => [m, limitar(p, 0, 1)]); } this.umida = mapa(d?.umida); this.rastro = mapa(d?.rastro, this.B.rastro.teto); this.alivio = mapa(d?.alivio, this.B.alivio.teto); this.refugio = ok(d?.refugio); this.seguinte = ok(d?.seguinte); this.trocaEm = num(d?.trocaEm); this.nasceuEm = num(d?.nasceuEm); this.adiantado = limitar(num(d?.adiantado), 0, 400); this.nSurto = num(d?.nSurto); this.proximoSurto = Number.isFinite(d?.proximoSurto) ? d.proximoSurto : null;
    this.surtos = (Array.isArray(d?.surtos) ? d.surtos : []).filter((s) => s && tem.has(s.regiao) && Object.hasOwn(this.B.surtos, s.tipo) && Number.isFinite(s.de) && Number.isFinite(s.ate) && Number.isFinite(s.forca)).slice(-40);
    /* vale já na abertura: esperando a próxima hora cheia, o bairro morto acendia e a água suja vinha limpa por até uma hora de jogo */ if (this.inicio && Object.keys(this.mostrada).length) this.#garantir();
  }
}
