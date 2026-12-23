// Relógio do jogo. A unidade é o minuto de jogo, contado desde a meia-noite do dia 1 (1º de junho).
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DIAS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
export class Tempo {
  /** minutosReaisPorDia: 60 por padrão, ou seja, 2,5 segundos reais por minuto de jogo. O mundo novo começa às 8h30: a primeira tela é de dia claro. */
  constructor(eventos, { minutosReaisPorDia = 60, mes = 6, diaDoMes = 1, hora = 8.5 } = {}) {
    this.eventos = eventos; this.segundosPorMinuto = (minutosReaisPorDia * 60) / 1440;
    this.mesInicial = mes; this.diaInicial = diaDoMes; this.minutos = hora * 60; this.reais = 0;
  }
  get dia() { return Math.floor(this.minutos / 1440) + 1; }
  /** Hora com fração, 0 a 24. */
  get hora() { return (this.minutos % 1440) / 60; }
  /** Dia do ano, 0 a 364. */
  get diaDoAno() { let d = this.diaInicial - 1; for (let m = 0; m < this.mesInicial - 1; m++) d += DIAS[m]; return (d + this.dia - 1) % 365; }
  get data() { let d = this.diaDoAno, m = 0; while (d >= DIAS[m]) d -= DIAS[m++]; return { dia: d + 1, mes: m + 1, nomeMes: MESES[m] }; }
  get relogio() { const m = Math.floor(this.minutos % 1440); return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; }
  /** Avança dt segundos reais de jogo. Chama porMinuto uma vez para cada minuto de jogo que virou. */
  avancar(dt, porMinuto) {
    this.reais += dt; const antes = Math.floor(this.minutos); const alvo = this.minutos + dt / this.segundosPorMinuto;
    for (let m = antes + 1; m <= Math.floor(alvo); m++) { this.minutos = m; porMinuto(m); }
    this.minutos = alvo;
  }
  salvar() { return { minutos: this.minutos, reais: this.reais, segundosPorMinuto: this.segundosPorMinuto, mesInicial: this.mesInicial, diaInicial: this.diaInicial }; }
  /** Ritmo impossível (zero, negativo, texto) travaria o relógio num laço sem fim: fica o de fábrica. */
  carregar(d) { const padrao = this.segundosPorMinuto; Object.assign(this, d); if (!(Number.isFinite(this.segundosPorMinuto) && this.segundosPorMinuto >= 0.05 && this.segundosPorMinuto <= 3600)) this.segundosPorMinuto = padrao; if (!(Number.isFinite(this.minutos) && this.minutos >= 0)) this.minutos = 420; if (!(Number.isFinite(this.reais) && this.reais >= 0)) this.reais = 0; }
}
export { MESES };
