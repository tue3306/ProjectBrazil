// O calendário do céu de uma região: que tempo vem depois de qual, por quanto tempo, e os regimes de vários dias.
// O futuro já fica sorteado alguns dias à frente; a previsão lê esta fila e erra por cima dela.
import { limitar } from '../core/contas.js';
import { mistura } from '../core/sementes.js';
const FIM_DO_MES = [31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334, 365];
const DIA = 1440;
const PARTES = ['madrugada', 'manha', 'tarde', 'noite'];
/** Mês (0 a 11) e dia dentro do mês (1 a 31) de um dia do ano (0 a 364). */
export function mesDoDia(d) { let m = 0; while (d >= FIM_DO_MES[m]) m++; return { mes: m, dia: d - (m ? FIM_DO_MES[m - 1] : 0) + 1, resta: FIM_DO_MES[m] - d }; }

export class Ceu {
  /** op: { climas, balance (balance/clima.json), macro, sorteio, base (semente do mundo), severo (opção de partida clima), dia0 (dia do ano do minuto 0) } */
  constructor(op) { Object.assign(this, op); this.regiao = op.balance.regioes[op.macro]; this.fila = []; this.regimes = []; }
  dataDe(minuto) { const n = this.dia0 + Math.floor(minuto / DIA); return { ano: Math.floor(n / 365), diaDoAno: ((n % 365) + 365) % 365 }; }
  /** Minuto em que a chuva volta ao Planalto naquele ano: o grande marco de dificuldade. */
  chegadaDaChuva(ano) {
    const c = this.balance.clima.chuvas; if (this.macro !== 'planalto') return Infinity; const h = mistura(this.base, 'chuvas', ano);
    return (ano * 365 + FIM_DO_MES[c.mes - 2] + c.dia_min - 1 + (h % (c.dia_max - c.dia_min + 1)) - this.dia0) * DIA + (15 + ((h >>> 8) % 100) / 40) * 60;
  }
  /** Quanto de cada mês vale agora: a virada leva alguns dias, menos a de outubro no Planalto, que espera a primeira chuva. Preenche s { a, b, u }. */
  estacao(minuto, s = {}) {
    const { ano, diaDoAno } = this.dataDe(minuto), { mes, dia, resta } = mesDoDia(diaDoAno), c = this.balance.clima, v = c.transicao_mes_dias, hora = (minuto % DIA) / DIA, virada = this.macro === 'planalto' ? c.chuvas.mes - 1 : -1; s.a = s.b = mes; s.u = 0;
    if (mes === virada) { const passou = (minuto - this.chegadaDaChuva(ano)) / DIA; if (passou < 1) { s.a = mes - 1; s.b = mes; s.u = limitar(passou, 0, 1); return s; } }
    else if (dia <= v) { s.a = (mes + 11) % 12; s.u = 0.5 + (dia - 1 + hora) / (2 * v); }
    if (resta <= v && mes + 1 !== virada) { s.b = (mes + 1) % 12; s.u = 0.5 - (resta - hora) / (2 * v); }
    return s;
  }
  mesPara(minuto) { const s = this.estacao(minuto), chega = this.chegadaDaChuva(this.dataDe(minuto).ano); return this.regiao.meses[s.u < 0.5 && !(minuto >= chega && minuto < chega + DIA) ? s.a : s.b]; }
  regimeEm(minuto) { const l = this.regimes; for (let i = l.length - 1; i >= 0; i--) if (l[i].de <= minuto) return l[i]; return l[0]; }
  segmentoEm(minuto) { const l = this.fila; for (let i = 0; i < l.length; i++) if (l[i].ate > minuto) return l[i]; return l[l.length - 1]; }
  #sorte(pesos) { let total = 0; for (const k in pesos) total += pesos[k]; return total > 0 ? this.sorteio.porPeso(pesos) : null; }
  #novoRegime(de) {
    const anterior = this.regimes[this.regimes.length - 1]?.e, m = this.mesPara(de), pesos = {}; for (const [e, p] of Object.entries(m.dias)) pesos[e] = p * (e === anterior && e !== 'normal' ? 0.2 : 1) * (this.climas[e]?.extremo ? this.severo : 1);
    const e = this.#sorte(pesos) || 'normal', [a, b] = e === 'normal' ? this.balance.clima.normal_dias : this.climas[e].dias; let ate = de + this.sorteio.entre(a, b) * DIA;
    // o calor abafado que sempre vem antes da primeira chuva do Planalto
    const chega = this.chegadaDaChuva(this.dataDe(de).ano), abafa = chega - this.balance.clima.chuvas.calor_antes_dias * DIA;
    if (de < chega && ate > abafa) { if (de >= abafa - 1) { this.regimes.push({ e: 'onda_de_calor', de, ate: chega + 90 }); return; } ate = abafa; }
    this.regimes.push({ e, de, ate });
  }
  #novoCeu(de) {
    const c = this.balance.clima.chuvas, chega = this.chegadaDaChuva(this.dataDe(de).ano), fecha = chega - c.fechando_h * 60, s = this.sorteio;
    if (de >= fecha - 1 && de < chega) { const t = chega + s.entre(...c.temporal_h) * 60; this.fila.push({ e: 'nublado', de, ate: chega, f: 1 }, { e: 'temporal', de: chega, ate: t, f: 1, marco: true }, { e: 'chuva', de: t, ate: t + s.entre(...c.chuva_h) * 60, f: 0.8 }); return; }
    const antes = this.climas[this.fila[this.fila.length - 1]?.e || 'limpo'], mes = this.mesPara(de), regime = this.climas[this.regimeEm(de)?.e]?.ceu, h = (de % DIA) / 60, parte = PARTES[Math.floor(h / 6)], pesos = {};
    for (const [e, p] of Object.entries(antes.segue)) { const k = this.climas[e]; if (k.acaba_h && h > k.acaba_h - 0.5 && h < 17) continue; pesos[e] = p * (mes.ceu[e] || 0) * k.quando[parte] * (regime?.[e] ?? 1) * (k.extremo ? this.severo : 1); }
    const e = this.#sorte(pesos) || 'limpo', k = this.climas[e]; let ate = de + s.entre(...k.horas) * 60;
    if (k.acaba_h) { const fim = (Math.floor(de / DIA) + (h > k.acaba_h ? 1 : 0)) * DIA + k.acaba_h * 60; ate = Math.min(ate, fim); }
    if (de < fecha && ate > fecha) ate = fecha; this.fila.push({ e, de, ate, f: Math.round(s.n() * 100) / 100 });
  }
  /** Sorteia o que faltar até o minuto pedido e esquece o que já passou. */
  garantir(agora, ate) {
    if (this.fila.length && this.fila[0].de > agora + 1) { this.fila.length = 0; this.regimes.length = 0; }           // o relógio andou para trás (depuração)
    if (!this.regimes.length) this.#novoRegime(Math.floor(agora)); if (!this.fila.length) this.fila.push({ e: 'limpo', de: Math.floor(agora), ate: Math.floor(agora) + this.sorteio.entre(4, 9) * 60, f: this.sorteio.n() });
    for (let n = 0; n < 20000 && this.fila[this.fila.length - 1].ate < ate; n++) {
      const de = this.fila[this.fila.length - 1].ate; while (this.regimes[this.regimes.length - 1].ate <= de) this.#novoRegime(this.regimes[this.regimes.length - 1].ate); this.#novoCeu(de);
      while (this.fila.length > 1 && this.fila[0].ate < agora - 720) this.fila.shift(); while (this.regimes.length > 1 && this.regimes[1].de < agora - 720) this.regimes.shift();
    }
    while (this.fila.length > 1 && this.fila[0].ate < agora - 720) this.fila.shift(); while (this.regimes.length > 1 && this.regimes[1].de < agora - 720) this.regimes.shift();
  }
  /** Minutos até o próximo céu que satisfaz a condição (0 se já é agora), ou Infinity. fn(linha de climas.json, segmento) */
  ate(agora, fn) { for (const s of this.fila) if (s.ate > agora && fn(this.climas[s.e], s)) return Math.max(0, s.de - agora); return Infinity; }
  /** Minutos até o regime pedido, ou Infinity. */
  ateRegime(agora, e) { for (const r of this.regimes) if (r.ate > agora && r.e === e) return Math.max(0, r.de - agora); return Infinity; }
  /** Força um céu ou regime a partir de agora (painel de depuração, eventos). */
  forcar(agora, e, horas) {
    const c = this.climas[e]; if (!c) return false; const l = c.tipo === 'ceu' ? this.fila : this.regimes, fim = agora + horas * 60; let i = l.findIndex((s) => s.ate > agora); if (i < 0) i = l.length; else if (l[i].de < agora) { l[i].ate = agora; i++; }
    while (i < l.length && l[i].ate <= fim) l.splice(i, 1); if (i < l.length) l[i].de = fim; l.splice(i, 0, c.tipo === 'ceu' ? { e, de: agora, ate: fim, f: 0.8 } : { e, de: agora, ate: fim }); return true;
  }
  salvar() { return { fila: this.fila, regimes: this.regimes }; }
  carregar(d) {
    const bom = (tipo) => (s) => s && (this.climas[s.e]?.tipo === tipo || (tipo === 'regime' && s.e === 'normal')) && Number.isFinite(s.de) && Number.isFinite(s.ate) && s.ate > s.de;
    const f = (Array.isArray(d?.fila) ? d.fila : []).slice(0, 400).filter(bom('ceu')).map((s) => ({ e: s.e, de: s.de, ate: s.ate, f: limitar(Number(s.f) || 0, 0, 1), ...(s.marco ? { marco: true } : {}) })), r = (Array.isArray(d?.regimes) ? d.regimes : []).slice(0, 100).filter(bom('regime')).map((s) => ({ e: s.e, de: s.de, ate: s.ate }));
    if (f.length && r.length) { this.fila = f; this.regimes = r; }
  }
}
