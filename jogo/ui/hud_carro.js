// Ao volante só quatro coisas: velocidade, combustível, barulho e como sair. O barulho é o alcance real do som do veículo.
import { t } from '../core/texto.js'; import { el, escrever, estilo, marcar, tecla, trocar } from './pecas.js';
const lim = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export class Carro {
  constructor(hud) { this.hud = hud; this.tela = hud.tela; this.alcance = 0; this.no = el('div.hud-carro', { hidden: true }); }
  zerar() { this.alcance = 0; this.dono = null; }
  /** Todo som que sai do carro onde a pessoa está: guarda o maior alcance de agora, em metros. */
  som(s, id) { if (id == null || !(s.alcance > 0)) return; const f = s.fonte; if (f && typeof f === 'object' && (f.id === id || f.veiculo === id)) { if (s.alcance >= this.alcance) this.alcance = s.alcance; this.folga = 1.3; } }
  #montar() {
    const p = (this.p = { pont: el('i.pont'), vel: el('b'), tanque: el('span.tq-riscos', { 'aria-hidden': 'true' }, Array.from({ length: 8 }, () => el('i'))), tanqueTx: el('b'), ondas: el('span.br-ondas', { 'aria-hidden': 'true' }, Array.from({ length: 4 }, () => el('i'))), somTx: el('b'), motor: el('span.cr-motor'), sair: el('kbd.tecla'), sairTx: el('b') });
    trocar(this.no, el('div.cr-parte.cr-vel', el('div.mostrador', p.pont, p.vel, el('small', 'km/h')), p.motor), el('div.cr-parte', el('span.cr-rotulo', t('tela.tanque')), p.tanque, p.tanqueTx), el('div.cr-parte', el('span.cr-rotulo', t('tela.carro.barulho')), p.ondas, p.somTx), el('button.cr-parte.cr-sair', { type: 'button', onclick: (e) => { this.tela.fazer('SairVeiculo'); e.currentTarget.blur(); } }, el('span.cr-rotulo', t('tela.carro.saida')), p.sair, p.sairTx));
  }
  quadro(dt, j) {
    const { sim } = this.hud, dentro = j.veiculo != null && !j.dormindo && !sim.avioes?.meu; if (this.no.hidden === dentro) this.no.hidden = !dentro; if (!dentro) { this.dono = null; return; } if ((this.folga = (this.folga || 0) - dt) <= 0) this.alcance = Math.max(0, this.alcance - dt * Math.max(10, this.alcance)); this.t = (this.t || 0) - dt; if (this.t > 0) return; this.t = 0.12;
    const v = sim.veiculos.lista.find((x) => x.id === j.veiculo); let q = null; try { q = v && sim.veiculos.quadro(v); } catch (e) { if (!this.avisou) { this.avisou = true; console.error('HUD, veículo:', e); } } if (!q) return; if (!this.p) this.#montar(); const { p } = this, E = this.tela.entrada, km = Math.round(Math.abs(q.velocidade || 0));
    escrever(p.vel, String(km)); estilo(p.pont, 'transform', `rotate(${(-120 + lim(km / 140) * 240).toFixed(0)}deg)`); const liga = q.motor === 'ligado' || q.motor === 'falhando'; escrever(p.motor, liga ? (q.motor === 'falhando' ? t('tela.motor.falhando') : maisNome(q.nome)) : q.tentando ? t('tela.motor.ligando') : t('tela.carro.ligar', { tecla: E.nome('motor') })); marcar(p.motor, 'falha', !liga && !!q.combustivel);
    const c = q.combustivel, parte = c ? lim(c.litros / (c.max || 1)) : 0, n = c ? Math.ceil(parte * 8 - 0.01) : 0; p.tanque.parentNode.hidden = !c; [...p.tanque.children].forEach((x, i) => marcar(x, 'cheio', i < n)); marcar(p.tanque.parentNode, 'ruim', !!c && parte < 0.14); if (c) escrever(p.tanqueTx, t(c.litros < 0.05 ? 'tela.carro.seco' : 'tela.carro.roda', { n: c.litros < 10 ? c.litros.toFixed(1).replace('.', ',') : Math.round(c.litros), km: c.km < 1 ? '1' : Math.round(c.km) }));
    const m = this.alcance, nivel = m < 6 ? 0 : m < 28 ? 1 : m < 60 ? 2 : m < 95 ? 3 : 4; [...p.ondas.children].forEach((x, i) => marcar(x, 'cheio', i < nivel)); escrever(p.somTx, t(`tela.carro.som.${nivel}`)); marcar(p.ondas.parentNode, 'ruim', nivel >= 3); escrever(p.sair, E.nome('sair_veiculo')); escrever(p.sairTx, t(km > 8 ? 'tela.carro.pare' : 'tela.carro.sair'));
  }
}
const maisNome = (n) => { n = String(n || ''); return n ? n[0].toUpperCase() + n.slice(1) : ''; };
