// De onde vem a bateria do celular: tomada, carro, bateria portátil, manivela e placa de sol. Tomada e carro pedem o carregador na mochila.
import { t, frases } from '../core/texto.js';
const limitar = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export class Cargas {
  constructor(celular) { this.c = celular; this.sim = celular.sim; this.b = celular.b.carga; }
  ligar() {
    const { sim, c, b } = this, R = sim.comandos, I = sim.itens, livre = () => (sim.acoes.atual ? t('motivo.ocupado') : null), dentro = () => { const j = sim.jogador; return sim.mundo.predio(j.x, j.z, j.k); };
    /** O que falta para pôr alguma coisa na tomada aqui. */
    const tomada = () => (!this.cabo() ? t('celular.motivo.sem_cabo') : this.tomada() ? null : t(dentro() ? 'celular.motivo.sem_luz' : 'celular.motivo.sem_tomada'));
    R.registrar('CarregarCelular', { validar: (_, a) => { const i = c.de(a); return c.nega(i) || (i.pifou ? t('celular.motivo.molhado') : i.fio ? t('celular.motivo.ja_na_tomada') : i.carga > 0.97 ? t('celular.motivo.cheio') : tomada()); }, executar: (_, a) => { c.de(a).fio = dentro().id; I.mexeu(); c.diz('celular.frase.na_tomada'); } });
    R.registrar('TirarDaTomada', { validar: (_, a) => (a?.item?.fio ? null : t('celular.motivo.fora_da_tomada')), executar: (_, a) => { delete a.item.fio; I.mexeu(); } });
    R.registrar('CarregarBateria', { validar: (_, a) => (!I.tem(a?.item, 'bateria_bolso') ? t('celular.motivo.sem_bolso') : a.item.fio ? t('celular.motivo.ja_na_tomada') : this.guarda(a.item) > 0.97 ? t('celular.motivo.cheio') : tomada()), executar: (_, a) => { a.item.fio = dentro().id; I.mexeu(); c.diz('celular.frase.na_tomada'); } });
    R.registrar('BateriaDeBolso', { validar: (_, a) => { const i = c.de(a); return c.nega(i) || (i.pifou ? t('celular.motivo.molhado') : i.carga > 0.9 ? t('celular.motivo.cheio') : this.bolso() ? null : t('celular.motivo.sem_bolso')); }, executar: (_, a) => { const i = c.de(a), q = this.bolso(), da = Math.min(1 - i.carga, this.guarda(q) * b.bolso_enche); i.carga = limitar(i.carga + da); q.carga = Math.max(0, Math.round((q.carga - da / b.bolso_enche) * 1000) / 1000); if (q.carga < 0.02) q.carga = 0; I.mexeu(); c.diz(q.carga ? 'celular.frase.bolso' : 'celular.frase.bolso_fim'); } });
    R.registrar('GirarManivela', { validar: (_, a) => { const i = c.de(a); return c.nega(i) || (i.pifou ? t('celular.motivo.molhado') : !this.manivela() ? t('celular.motivo.sem_manivela') : i.carga > 0.97 ? t('celular.motivo.cheio') : livre()); }, executar: (_, a) => { const i = c.de(a); sim.acoes.comecar({ nome: t('celular.fazendo.manivela'), segundos: b.manivela_s, pose: 'mexer', som: { tipo: 'manivela', cada: 0.9 }, aoFim: () => { i.carga = limitar(i.carga + b.manivela_da); I.mexeu(); sim.itens.desgastar(this.manivela() || i, 0.004); c.diz('celular.frase.manivela'); }, aoCancelar: (_, parte) => { i.carga = limitar(i.carga + b.manivela_da * parte * 0.8); I.mexeu(); } }); } });
  }
  opcoes(i) {
    const { sim } = this, args = { item: i }, l = [];
    if (sim.itens.tem(i, 'bateria_bolso')) return [i.fio ? { texto: t('celular.acao.tirar'), comando: 'TirarDaTomada', args, prioridade: 7 } : { texto: t('celular.acao.carregar'), comando: 'CarregarBateria', args, prioridade: 8 }];
    l.push(i.fio ? { texto: t('celular.acao.tirar'), comando: 'TirarDaTomada', args, prioridade: 7 } : { texto: t('celular.acao.carregar'), comando: 'CarregarCelular', args, prioridade: i.carga < 0.5 ? 8 : 5 }); if (this.bolso()) l.push({ texto: t('celular.acao.bolso'), comando: 'BateriaDeBolso', args, prioridade: 6 }); if (this.manivela()) l.push({ texto: t('celular.acao.manivela'), comando: 'GirarManivela', args, prioridade: 5 }); return l;
  }
  #acha(etiqueta, f) { return this.sim.itens.todosDoJogador().find((i) => this.sim.itens.tem(i, etiqueta) && (!f || f(i))); }
  cabo() { return this.#acha('carregador'); }
  manivela() { return this.#acha('manivela'); }
  bolso() { return this.#acha('bateria_bolso', (i) => this.guarda(i) > 0); }
  /** Quanto a bateria portátil guarda, 0 a 1. As achadas vêm pela metade; as de mundo antigo contavam por vezes de uso. */
  guarda(q) { if (Number.isFinite(q.carga)) return q.carga; const u = q.usos; delete q.usos; return (q.carga = Number.isFinite(u) ? limitar(u / 2) : Math.round(this.sim.sementes.para('celular').entre(...this.b.bolso_vem) * 100) / 100); }
  tomada() { const j = this.sim.jogador; return !!this.sim.mundo.predio(j.x, j.z, j.k) && this.sim.energia.temEnergia(j.x, j.z, j.k); }
  /** Um minuto de carga em tudo o que está ligado em algum lugar. Devolve true se o celular da mão recebeu. */
  minuto(i) {
    const { sim, b, c } = this, j = sim.jogador, casa = sim.mundo.predio(j.x, j.z, j.k); const solta = (q) => { if (!q.fio) return; const saiu = casa?.id !== q.fio; if (!saiu && this.tomada()) return; delete q.fio; sim.itens.mexeu(); c.diz(saiu ? 'celular.frase.tirei' : 'celular.frase.luz_caiu'); };
    const q = this.#acha('bateria_bolso', (x) => x.fio) || null; if (q) { solta(q); if (q.fio) { q.carga = limitar(this.guarda(q) + 1 / b.bolso_tomada_min); if (q.carga >= 1) { delete q.fio; sim.itens.mexeu(); c.diz('celular.frase.bolso_cheia'); } } }
    this.noSol = 0; if (this.#acha('placa_sol')) { const cl = sim.clima.agora(j.x, j.z); if (j.k >= 0 && !sim.mundo.coberto(j.x, j.z, j.k) && cl.sol > b.sol_de) this.noSol = cl.sol; }
    if (!i) { if (this.noSol) this.#sobra(); return false; } solta(i); const v = j.veiculo != null && sim.veiculos.lista.find((x) => x.id === j.veiculo || x === j.veiculo); this.noCarro = !!v && !!this.cabo() && (typeof sim.veiculos.tomada === 'function' ? !!sim.veiculos.tomada(v) : v.motor === 'ligado');
    if (i.pifou) return false; const antes = i.carga, da = i.fio ? 1 / b.tomada_min : this.noCarro ? 1 / b.carro_min : this.noSol ? this.noSol / b.sol_min : 0; if (!da) return false; if (antes >= 1) { if (this.noSol) this.#sobra(); return true; }
    i.carga = limitar(antes + da); if (i.carga >= 1 && i.fio) c.diz('celular.frase.cheio'); return true;
  }
  /** Celular cheio, sol sobrando: enche a bateria portátil. */
  #sobra() { const q = this.#acha('bateria_bolso', (x) => this.guarda(x) < 1); if (q) q.carga = limitar(q.carga + this.noSol / this.b.sol_min / this.b.bolso_enche); }
}
