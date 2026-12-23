// Ordem rápida, dada no meio da rua: um menu curto, no lugar para onde se aponta. Vale para uma pessoa ou para quem estiver ouvindo.
// Comandos daqui: MandarPara { ser | 'todos', x, z, k }, MandarAtacar { ser | 'todos', quem }, MandarQuieto { ser | 'todos', quieto }.
import { t } from '../core/texto.js';

export class Ordens {
  constructor(npcs) { this.n = npcs; this.sim = npcs.sim; }
  get C() { return this.sim.dados['balance/sociedade'].ordens; }
  /** Quem escuta: até onde a voz vai. Agachado, a ordem é por gesto e só vale para quem está perto. */
  ouvem(ser) { const j = this.sim.jogador, r = this.#gesto() ? this.C.gesto_m : this.C.voz_m; const l = ser === 'todos' || !ser ? this.n.comunidade.turma() : [ser]; return l.filter((s) => s.ia && s.vivo && !s.viagem && (s.segue || s.morador) && Math.hypot(s.x - j.x, s.z - j.z) < r); }
  #gesto() { const j = this.sim.jogador; return j.andar === 'agachado' || j.andar === 'agachar' || !!j.agachado; }
  #nega(ser) { const j = this.sim.jogador; if (!j.vivo || j.dormindo || j.desmaiado) return t('sociedade.motivo.lutando'); if (!this.n.comunidade.turma().length) return t('sociedade.motivo.grupo_vazio'); return this.ouvem(ser).length ? null : t(this.#gesto() ? 'sociedade.motivo.longe_gesto' : 'sociedade.motivo.longe_demais'); }
  /** Falar alto custa: quem está longe só ouve se a voz chegar, e a voz chega em todo mundo. */
  #chama(l) { const j = this.sim.jogador; let d = 0; for (const s of l) d = Math.max(d, Math.hypot(s.x - j.x, s.z - j.z)); if (this.#gesto()) { j.pose = j.pose?.acao && j.pose.acao !== 'parado' ? j.pose : { acao: 'acenar', t: 0, dur: 0.7 }; return; } this.sim.som.emitir({ tipo: 'conversa', x: j.x, z: j.z, k: j.k, fonte: j, alcance: Math.max(4, d * 1.1) }); }
  #responde(s, sub, ok) { const x = this.n.fala.escolher(s, ok ? 'ordem_sim' : 'ordem_nao', {}, null, { sub }) || this.n.fala.escolher(s, ok ? 'ordem_sim' : 'ordem_nao', {}, null, { sub: ok ? 'geral' : 'medo' }); if (x && !this.n.conversar.com(s) && !this.#gesto()) this.n.fala.dizer(s, x); return x; }
  /** Vira para o menu: o que se pode pedir agora, já com o motivo do que não dá. */
  rapidas({ ser = null, ponto = null, quem = null } = {}) {
    const n = this.n, para = ser && (ser.segue || ser.morador) ? ser : 'todos', turma = n.comunidade.turma(), chamar = this.sim.aliados?.rapidas() || []; if (!turma.length) { chamar.titulo = t('aliados.menu'); return chamar; } const C = this.sim.comandos, l = []; const por = (texto, comando, args) => l.push({ texto, comando, args, motivo: C.motivo(comando, args) }); const ordem = (id) => por(t(`sociedade.tarefa.${id}`), 'Ordenar', { ser: para, tarefa: id });
    if (quem) por(t('sociedade.rapida.atacar'), 'MandarAtacar', { ser: para, quem }); ordem('seguir'); ordem('esperar'); if (ponto) por(t('sociedade.rapida.ali'), 'MandarPara', { ser: para, x: ponto.x, z: ponto.z, k: ponto.k }); const quietos = (para === 'todos' ? turma : [para]).every((s) => s.quieto); por(t(quietos ? 'sociedade.rapida.solto' : 'sociedade.rapida.quieto'), 'MandarQuieto', { ser: para, quieto: !quietos });
    for (const id of ['cobrir', 'porta', 'vigiar', 'casa', 'guardar', 'descansar']) ordem(id); if (para !== 'todos') for (const id of ['cozinhar', 'cuidar']) ordem(id); l.push(...chamar); l.titulo = para === 'todos' ? t('sociedade.rapida.todos', { n: this.ouvem('todos').length }) : para.apelido; return l;
  }
  /** Mandado atacar: vale enquanto o alvo está de pé, perto, e o prazo não passou. */
  alvoDe(s) { const a = s.ia?.ataque; if (!a) return null; if (!a.quem.vivo || this.sim.segundos > a.ate || Math.hypot(a.quem.x - s.x, a.quem.z - s.z) > this.C.ataque_m * 1.4) { s.ia.ataque = null; return null; } return a.quem; }
  /** Mandado ficar quieto: não puxa briga com o que ainda não chegou nele. */
  segura(s, am) { return !!s.quieto && am.n > 0 && am.dist > this.C.quieto_m && !am.quem?.agarrando; }
  ligar() {
    const { sim } = this, { comandos } = sim, m = sim.mundo;
    const pe = (a) => { const x = Number(a.x), z = Number(a.z); if (!Number.isFinite(x) || !Number.isFinite(z) || !m.pronto(x, z)) return null; const j = sim.jogador; if (Math.hypot(x - j.x, z - j.z) > this.C.ali_m) return null; return this.n.lugares.livrePerto(x, z, Number.isInteger(a.k) ? a.k : j.k, 30); };
    comandos.registrar('MandarPara', { validar: (_, a) => this.#nega(a.ser) || (pe(a) ? null : t('sociedade.motivo.ali_nao')), executar: (_, a) => {
      const l = this.ouvem(a.ser); let foram = 0, fala = null; this.#chama(l); for (const s of l) { const r = this.n.tarefa.recusa(s, 'esperar'); if (r) { fala = this.#responde(s, r.sub, false); continue; } const p = this.n.lugares.livrePerto(a.x, a.z, Number.isInteger(a.k) ? a.k : sim.jogador.k, 60, (x, z) => !l.some((o) => o !== s && o.tarefa?.id === 'esperar' && Math.abs(o.tarefa.x - x - 0.5) + Math.abs(o.tarefa.z - z - 0.5) < 0.9), s); if (!p) continue; if (s.dormindo) this.n.agir.acordar(s); this.n.agir.largar(s); s.ia.meta = null; s.ia.ataque = null; s.funcao = null; s.tarefa = { id: 'esperar', em: Math.floor(sim.tempo.minutos), feito: 0, x: p.x, z: p.z, k: p.k }; if (!foram) this.#responde(s, 'esperar', true); foram++; } if (foram) sim.habilidades.usar('lideranca', 0.3 * foram, 0.3); return foram ? { foram } : { ok: false, motivo: fala || t('sociedade.motivo.ali_nao') }; } });
    const serve = (q) => !!q && q.vivo && (q.serenado || (this.n.porId(q.id) === q && this.n.hostil(q)));
    comandos.registrar('MandarAtacar', { validar: (_, a) => this.#nega(a.ser) || (!serve(a.quem) ? t('sociedade.motivo.atacar_quem') : Math.hypot(a.quem.x - sim.jogador.x, a.quem.z - sim.jogador.z) > this.C.ataque_m ? t('sociedade.motivo.longe_demais') : null), executar: (_, a) => {
      const l = this.ouvem(a.ser); let foram = 0, fala = null; this.#chama(l); for (const s of l) { const am = { n: Math.max(1, this.n.ameacas(a.quem, 4, false, true).n), dist: Math.hypot(a.quem.x - s.x, a.quem.z - s.z), quem: a.quem, alvo: sim.jogador }; const r = this.n.ferida(s) > 0.4 || s.vigor < 0.3 ? 'ferido' : s.op.conf < 0.15 ? 'confianca' : this.n.agir.coragem(s, am) < this.C.coragem_min ? 'medo' : null; if (r) { fala = this.#responde(s, r, false) || fala; continue; } if (s.dormindo) this.n.agir.acordar(s); s.ia.ataque = { quem: a.quem, ate: sim.segundos + this.C.ataque_s }; s.ia.pensar = 0; if (!foram) this.#responde(s, 'geral', true); foram++; if (am.n > 2) this.n.vida.lembrar(s, 'mandou_perigo'); } if (foram) sim.habilidades.usar('lideranca', 0.5 * foram, 0.4); return foram ? { foram } : { ok: false, motivo: fala || t('sociedade.motivo.atacar_quem') }; } });
    comandos.registrar('MandarQuieto', { validar: (_, a) => this.#nega(a.ser), executar: (_, a) => { const l = this.ouvem(a.ser); this.#chama(l); for (const s of l) { s.quieto = !!a.quieto; if (s.quieto && s.ia) s.ia.ataque = null; } if (l[0]) this.#responde(l[0], 'geral', true); return { foram: l.length }; } });
  }
}
