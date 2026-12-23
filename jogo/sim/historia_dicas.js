// Início que ensina jogando: um pensamento por situação, uma vez cada, na voz da pessoa. Dá para desligar.
// Comando: MudarDicas { ligadas: bool }.
import { t, temTexto } from '../core/texto.js';

/** O que ajuda na hora da briga; o resto espera ela passar. */
const NA_BRIGA = new Set(['agarrado', 'ferida', 'golpe', 'barulho', 'trancar', 'correr']);
export class Dicas {
  constructor(o) { this.o = o; this.zerar(); }
  zerar() { this.ditas = []; this.ligadas = true; this.fila = null; this.em = 0; this.t = 0; }
  get sim() { return this.o.sim; } get b() { return this.sim.dados['balance/historia'].dicas; } get on() { return this.ligadas && (this.sim.opcoes.dicas ?? 1) !== 0 && this.sim.opcoes.dicas !== false; }
  ligar() {
    const { sim } = this, e = sim.eventos, eu = (s) => s === sim.jogador, marca = (o, m) => sim.dados.moveis[o?.tipo]?.marcas?.includes(m);
    sim.comandos.registrar('MudarDicas', { validar: () => null, executar: (_, { ligadas }) => { this.ligadas = ligadas === undefined ? !this.ligadas : !!ligadas; } });
    e.em('som', (s) => { if (s?.fonte === sim.jogador && s.alcance > 20) this.quero('barulho'); }); e.em('agarrou', ({ alvo }) => { if (eu(alvo)) this.quero('agarrado', true); }); /* bicho e gente também são agarrados */ e.em('ferido', ({ ser }) => { if (eu(ser)) this.quero('ferida', true); }); e.em('golpe', (d) => { if (eu(d?.quem) || eu(d?.de)) this.quero('golpe'); }); e.em('deitou', () => this.quero('trancar')); e.em('mapa:abriu', () => this.quero('notas')); e.em('radio', () => this.quero('radio'));
    e.em('recipiente:abriu', ({ obj }) => { if (marca(obj, 'frio')) this.quero('geladeira'); }); e.em('comando:feito', (d) => { const n = d?.nome, o = d?.args?.obj; if (n === 'AbrirPorta') this.quero('trancar'); if (n === 'BeberDe' || n === 'Encher') { const a = d.args || {}, f = o ? sim.agua?.em(o) : a.x !== undefined ? sim.agua?.naCelula(a.x, a.z, a.k ?? 0) : null; if (f && !f.tratada) this.quero('agua_suja'); } if (o && marca(o, 'agua') && sim.agua?.em(o)?.litros > 0.5) this.quero('torneira'); /* "ainda sai água" só quando sai */ if (n === 'AcenderFogo' || n === 'Acender') this.quero('fogo'); if (n === 'EstudarMapa') this.quero('mapa'); });
  }
  quero(id, urgente = false) { if (!this.on || this.ditas.includes(id) || !temTexto(`historia.dica.${id}`)) return; if (this.fila && !urgente) return; this.fila = id; }
  /** Olha em volta de vez em quando e escolhe o que faz sentido dizer agora. */
  passo(dt) {
    if (!this.on) return; const { sim, b } = this, j = sim.jogador; this.em -= dt; if ((this.t -= dt) > 0 || !j.vivo || j.dormindo) return; this.t = 1.5; const briga = !!j.agarrado || sim.mente.pressao > b.briga; if (!this.fila && !briga) this.#olhar(j, b); if (!this.fila || this.em > 0 || (briga && !NA_BRIGA.has(this.fila))) return; const id = this.fila; this.fila = null; this.ditas.push(id); this.em = b.folga_s; sim.eventos.emitir('frase', { texto: t(`historia.dica.${id}`), tom: 'mundo', dica: id });
  }
  #olhar(j, b) {
    const { sim } = this, m = sim.mundo; if (!this.ditas.includes('primeiros_passos')) return this.quero('primeiros_passos'); const c = sim.clima.agora(j.x, j.z), dentro = !!m.comodo(j.x, j.z, j.k), h = sim.tempo.hora; if (sim.serenados.perto(j.x, j.z, 13, j.k).length && !dentro) this.quero('dormente'); else if (!dentro) { this.quero('agachar'); if (j.andar === 'correr' || j.correndo) this.quero('correr'); if (c.umidade > b.umido) this.quero('umidade'); else if (c.umidade < b.seco) this.quero('seco'); if (h >= 4 && h < 9) this.quero('madrugada'); if (sim.mapa.regiaoEm(j.x, j.z) === 'morro_da_alvorada') this.quero('beco'); }
    if (c.chuva > 0.12) this.quero('chuva'); if (j.k < 0) this.quero('subsolo'); if (j.k > 0 && !dentro) this.quero('laje'); if (dentro && (h >= 18 || h < 5)) this.quero('cortina'); if ((sim.sono.fadiga?.() ?? 0) > b.sono_fadiga) this.quero('sono'); const p = typeof sim.itens.peso === 'function' ? sim.itens.peso() : null; if (p && p.max && p.kg > p.max * b.peso_parte) this.quero('peso'); if (sim.npcs.lista.some((g) => g.vivo && Math.hypot(g.x - j.x, g.z - j.z) < 14)) this.quero('gente');
    if (!this.fila && !this.ditas.includes('mofo')) { const a = dentro && sim.ambiente.comodo?.(m.comodo(j.x, j.z, j.k)); if (a?.mofo > 0.25) this.quero('mofo'); } if (!this.fila && !this.ditas.includes('cadaver') && m.objetosPerto(j.x, j.z, 5, j.k).some((o) => o.tipo === 'corpo')) this.quero('cadaver'); if (!this.fila && dentro && sim.tempo.minutos % 60 > 40 && this.ditas.length > 4) this.quero('velocidade');
  }
  salvar() { return { ditas: this.ditas, ligadas: this.ligadas }; }
  carregar(d) { this.zerar(); if (!d) return; this.ditas = Array.isArray(d.ditas) ? d.ditas.filter((q) => typeof q === 'string').slice(0, 60) : []; this.ligadas = d.ligadas !== false; }
}
