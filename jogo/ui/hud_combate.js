// A luta na tela: o ponteiro de se soltar, a arma que está na mão e, mirando, o tamanho do erro do tiro. Só lê sim.combate.quadro().
import { t } from '../core/texto.js';
import { el, escrever, marcar, estilo, tecla, trocar } from './pecas.js';
const lim = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

/** Marcas de ataque vindo de fora do olhar: quantas cabem na tela. */
const GARRAS = 4;
export class HudCombate {
  constructor(tela) {
    this.tela = tela; this.t = 0; this.modo = ''; this.q = null;
    this.janela = el('i.luta-janela'); this.ponteiro = el('i.luta-ponteiro'); this.cheio = el('i.luta-cheio'); this.titulo = el('span.cartaz'); this.como = el('span.luta-como');
    this.luta = el('div.hud-preso.hud-luta', { hidden: true, role: 'alert' }, this.titulo, el('div.luta-barra', { 'aria-hidden': 'true' }, this.janela, this.ponteiro), el('div.luta-soltou', { 'aria-hidden': 'true' }, this.cheio), this.como);
    this.armaTexto = el('b'); this.armaSub = el('span'); this.recarga = el('i'); this.arma = el('div.hud-arma', { hidden: true }, this.recarga, this.armaTexto, this.armaSub);
    this.esq = el('i.mira-lado'); this.dir = el('i.mira-lado'); this.meio = el('i.mira-meio'); this.mira = el('div.hud-mira', { hidden: true, 'aria-hidden': 'true' }, this.esq, this.dir, this.meio);
    this.garras = Array.from({ length: GARRAS }, () => el('i.garra')); this.aviso = el('div.hud-garras', { hidden: true, 'aria-hidden': 'true' }, this.garras);
  }
  zerar() { this.modo = ''; this.q = null; this.t = 0; this.luta.hidden = this.arma.hidden = this.mira.hidden = this.aviso.hidden = true; }
  quadro(dt, sim) {
    const j = sim.jogador; this.#avisar(sim, j); this.t -= dt; const preso = !!j.agarrado || !!sim.combate.atado; if (this.t <= 0 || preso || j.querer.mira !== null) { this.t = 0.12; this.q = sim.combate.quadro(); } const q = this.q; if (!q) return;
    this.#lutar(q, j); this.#arma(q, j); this.#mirar(q, j);
  }
  /** Alguém armou o golpe às costas, ou vai dar o bote: um risco no chão, do lado de onde vem, que fecha até a hora do golpe. */
  #avisar(sim, j) {
    let n = 0; if (sim.serenados.resumo.cacando && j.vivo && !j.dormindo && !j.escondido && !j.agarrado && !this.tela.painelAberto) for (const s of sim.serenados.lista) {
      if (n >= GARRAS) break; const bote = s.bote?.fase === 0; if (!s.vivo || s.alvo !== j || !(bote || s.preparo > 0) || s.agarra) continue; const dx = s.x - j.x, dz = s.z - j.z, d = Math.hypot(dx, dz) || 1, a = Math.atan2(dx, dz) - j.ang; if (!bote && Math.cos(a) > 0.45) continue;
      const { cena } = this.tela.jogo, y = (Number.isNaN(j.y) ? 0 : j.y) + 0.05, falta = lim(bote ? s.bote.t / 0.6 : s.preparo / 0.8), r = 0.6 + falta * 0.55, p = cena.naTela(j.x + (dx / d) * r, y, j.z + (dz / d) * r), c = cena.naTela(j.x, y, j.z); if (!p || !c) continue;
      const g = this.garras[n++]; estilo(g, 'transform', `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) rotate(${(Math.atan2(c.y - p.y, c.x - p.x) + Math.PI / 2).toFixed(3)}rad)`); estilo(g, 'opacity', (1 - falta * 0.65).toFixed(2)); marcar(g, 'bote', bote);
    }
    if (this.aviso.hidden !== !n) this.aviso.hidden = !n; if (n) for (let i = n; i < GARRAS; i++) estilo(this.garras[i], 'opacity', '0');
  }
  #lutar(q, j) {
    const l = j.agarrado ? q.luta : null, a = !j.agarrado ? q.atado : null, modo = l ? 'luta' : a ? 'atado' : ''; if (modo !== this.modo) { this.modo = modo; this.luta.hidden = !modo; if (modo) trocar(this.como, tecla(this.tela.entrada.nome('empurrar')), ' ', t(l ? 'combate.hud.no_tempo' : 'combate.hud.forcar_corda')); this.luta.classList.toggle('atado', !!a); } if (!modo) return;
    escrever(this.titulo, l ? t(l.quantos > 1 ? 'combate.hud.muitos' : l.pe ? 'combate.hud.pe' : 'combate.hud.um', { n: l.quantos }) : t('combate.hud.atado')); estilo(this.cheio, 'transform', `scaleX(${lim((l || a).parte).toFixed(3)})`); if (!l) return;
    estilo(this.janela, 'left', `${(l.janela[0] * 100).toFixed(1)}%`); estilo(this.janela, 'width', `${((l.janela[1] - l.janela[0]) * 100).toFixed(1)}%`); estilo(this.ponteiro, 'left', `${(l.ponteiro * 100).toFixed(1)}%`); marcar(this.ponteiro, 'dentro', l.ponteiro >= l.janela[0] && l.ponteiro <= l.janela[1]);
  }
  #arma(q, j) {
    const F = q.fogo, r = q.recarga; let a = '', b = ''; if (F) { a = F.travada ? t('combate.hud.travada') : F.liquido ? t('combate.hud.tanque', { n: Math.round((F.balas / F.cabe) * 100) }) : t('combate.hud.balas', { n: F.balas, de: F.cabe }); b = r ? t(r.fase === 'destravar' ? 'combate.hud.destravando' : 'combate.hud.recarregando') : F.travada ? t('combate.hud.tecla', { tecla: this.tela.entrada.nome('recarregar') }) : F.sem_espaco && j.querer.mira !== null ? t('combate.hud.sem_espaco') : F.sujeira > 0.55 ? t('combate.hud.suja') : F.reserva > 0 ? t('combate.hud.reserva', { n: F.reserva }) : t('combate.hud.sem_reserva'); }
    else if (q.presa) { a = t('combate.hud.presa'); b = t('combate.hud.presa_sub'); } else if (q.cond <= 0.5 && q.frase) a = q.frase; if (q.cansaco > 0.62 && !b) b = t('combate.hud.braco');
    const some = (!a && !b) || !!j.agarrado; if (this.arma.hidden !== some) this.arma.hidden = some; if (some) return; escrever(this.armaTexto, a); escrever(this.armaSub, b); marcar(this.arma, 'ruim', !!F && (F.travada || !F.balas) || (!F && q.cond <= 0.25)); estilo(this.recarga, 'transform', `scaleX(${r ? lim(r.parte).toFixed(3) : 0})`);
  }
  /** Os dois traços ficam onde o tiro pode ir naquela distância: fecham quando a mão firma. */
  #mirar(q, j) {
    const ve = !!q.fogo && j.querer.mira !== null && !j.veiculo && !j.agarrado && !this.tela.painelAberto; if (this.mira.hidden === ve) this.mira.hidden = !ve; if (!ve) return; const { cena } = this.tela.jogo, E = this.tela.entrada, ang = j.querer.mira; const m = !E.usandoPad && !E.miraPad ? cena.pontoDoMouse(E.mouse.x, E.mouse.y) : null; const d = m ? lim(Math.hypot(m.x - j.x, m.z - j.z), 1, 60) : Math.min(8, q.alcance), y = (Number.isNaN(j.y) ? 0 : j.y) + 1.1, larg = Math.tan(lim(q.abertura * 0.8, 0.004, 0.7)) * d + 0.12;
    const px = j.x + Math.sin(ang) * d, pz = j.z + Math.cos(ang) * d, ox = Math.cos(ang) * larg, oz = -Math.sin(ang) * larg; const a = cena.naTela(px + ox, y, pz + oz), b = cena.naTela(px - ox, y, pz - oz), c = cena.naTela(px, y, pz); if (!a || !b || !c) return; const g = Math.atan2(b.y - a.y, b.x - a.x);
    estilo(this.esq, 'transform', `translate(${a.x.toFixed(1)}px,${a.y.toFixed(1)}px) rotate(${g.toFixed(3)}rad)`); estilo(this.dir, 'transform', `translate(${b.x.toFixed(1)}px,${b.y.toFixed(1)}px) rotate(${g.toFixed(3)}rad)`); estilo(this.meio, 'transform', `translate(${c.x.toFixed(1)}px,${c.y.toFixed(1)}px)`); marcar(this.mira, 'longe', d > q.alcance); marcar(this.mira, 'vazia', q.fogo.travada || !q.fogo.balas); marcar(this.mira, 'firme', q.mira > 0.85);
  }
}
