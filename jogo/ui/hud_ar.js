// O higrômetro: a peça mais importante da tela. Diz de relance como o ar deixa os serenados, em palavra, forma e cor.
// Três estados: secos (deitado), acordando (se erguendo), acordados (de pé). O mostrador é todo de css (hud.css, .hig-*).
import { t } from '../core/texto.js'; import { el, estilo, escrever, marcar } from './pecas.js';
const CORPO = {
  secos: 'M3 25h9l6-1.500h9M27 23.500a2.600 2.600 0 1 0 5.200 0 2.600 2.600 0 1 0-5.200 0M12 25l5 2.500',
  acordando: 'M4 27h11l3-10 6 2M18 17l-6 5M15 27l7 0 0-5M17.500 11.500a2.800 2.800 0 1 0 5.600 0 2.800 2.800 0 1 0-5.600 0',
  acordados: 'M18 10v9l-4 9M18 19l4 9M18 12l8-2M18 12l7 3M15.200 5.500a2.800 2.800 0 1 0 5.600 0 2.800 2.800 0 1 0-5.600 0',
};
const figura = (id) => { const n = el(`span.har-corpo.har-${id}`); n.innerHTML = `<svg viewBox="0 0 36 30"><path d="${CORPO[id]}"/></svg>`; return n; };
export class Higrometro {
  constructor() {
    this.ponteiro = el('i.hig-ponteiro'); this.palavra = el('b.har-palavra'); this.sub = el('span.har-sub'); this.hora = el('span.har-hora'); this.corpos = Object.fromEntries(Object.keys(CORPO).map((k) => [k, figura(k)]));
    this.no = el('div.hud-ar', { role: 'img' }, el('div.har-textos', { 'aria-hidden': 'true' }, el('span.har-linha', Object.values(this.corpos), this.palavra), this.sub, this.hora), el('div.hig-mostrador', { 'aria-hidden': 'true' }, el('i.hig-arco'), this.ponteiro, el('i.hig-pino')));
    this.agulha = 0.3; this.alvo = 0.3; this.estado = ''; this.tremor = true;
  }
  /** u: umidade 0..1 no lugar da pessoa; ativ: atividade 0..1 que esse ar dá a eles; hora: texto pronto; subindo: -1, 0 ou 1. */
  por(u, ativ, hora, subindo = 0) {
    const e = ativ < 0.2 ? 'secos' : ativ < 0.55 ? 'acordando' : 'acordados'; this.alvo = u; escrever(this.hora, hora); escrever(this.sub, t(subindo > 0 ? 'tela.har.subindo' : subindo < 0 ? 'tela.har.descendo' : `tela.har.${e}.sub`)); if (e === this.estado) return false; const antes = this.estado; this.estado = e; for (const k in this.corpos) this.corpos[k].hidden = k !== e; escrever(this.palavra, t(`tela.har.${e}`)); for (const k in CORPO) marcar(this.no, `ar-${k}`, k === e);
    this.no.setAttribute('aria-label', t('tela.har.leitura', { estado: t(`tela.har.${e}`) })); this.no.classList.remove('mudou'); if (antes) { void this.no.offsetWidth; this.no.classList.add('mudou'); } return !!antes;
  }
  quadro(dt) { if (Math.abs(this.alvo - this.agulha) > 0.0005) this.agulha += (this.alvo - this.agulha) * Math.min(1, dt * 2.2); estilo(this.ponteiro, 'transform', `rotate(${(-82 + this.agulha * 164).toFixed(1)}deg)`); }
}
