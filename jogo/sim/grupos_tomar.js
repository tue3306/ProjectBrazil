// Ficar com a casa dos outros: à força, quando não sobra ninguém de pé lá dentro, ou por abandono, quando a casa já fechou. O acordo é conversa (g_ceder, em grupos.js).
// Comando daqui: TomarLugar { grupo }. A opção aparece nas coisas da casa: porta, despensa, esteira, fogo.
import { t } from '../core/texto.js';

export class Tomada {
  constructor(grupos) { this.g = grupos; this.sim = grupos.sim; }
  get C() { return this.sim.dados['balance/sociedade'].tomada; }
  /** Quem da casa ainda está de pé, acordado ou não, e não se rendeu. */
  dePe(g) { return this.sim.npcs.lista.filter((s) => s.vivo && s.grupo === g.id && !s.rendido && !s.desmaiado && !s.atado && Math.hypot(s.x - g.x, s.z - g.z) < this.C.raio_m); }
  motivo(id) {
    const g = this.g.porId(id), j = this.sim.jogador; if (!g || g.dono === 'jogador') return t('sociedade.motivo.lugar_ja_meu'); if (!j.vivo || j.dormindo || j.desmaiado) return t('sociedade.motivo.lutando'); if (!this.g.leis.dentro(g.id, j) && Math.hypot(g.x - j.x, g.z - j.z) > this.C.perto_m) return t('motivo.longe'); if (this.g.meu === g.id) return t('sociedade.motivo.lugar_moro');
    if (!g.fim && this.dePe(g).length) return t('sociedade.motivo.lugar_tem_gente', { grupo: this.g.nome(g.id) }); if (this.sim.serenados.lista.some((s) => s.vivo && s.estado !== 'dormente' && s.k === j.k && Math.hypot(s.x - j.x, s.z - j.z) < 8)) return t('sociedade.motivo.lutando'); return this.sim.acoes.atual ? t('motivo.ocupado') : null;
  }
  ligar() {
    const { sim } = this; sim.comandos.registrar('TomarLugar', { validar: (_, { grupo }) => this.motivo(grupo), executar: (_, { grupo }) => { const j = sim.jogador; sim.acoes.comecar({ nome: t('sociedade.tomar.fazendo'), segundos: this.C.segundos, pose: 'mexer', som: { tipo: 'tranca', cada: 3 }, aoFim: () => { if (j.vivo) this.tomar(this.g.porId(grupo)); } }); } });
    sim.interacoes.registrar((s, a) => { if (a.tipo !== 'objeto' || !a.obj.dono) return null; const g = this.g.porId(a.obj.dono); if (!g || g.dono === 'jogador' || this.g.meu === g.id || (!g.fim && this.dePe(g).length)) return null; return [{ texto: t('sociedade.acao.tomar_lugar', { grupo: this.g.nome(g.id) }), comando: 'TomarLugar', args: { grupo: g.id }, prioridade: 2 }]; });
  }
  tomar(g) {
    if (!g || g.dono === 'jogador') return; const como = g.fim ? 'abandono' : 'forca', { sim } = this, n = sim.npcs; if (como === 'forca') {
      // quem sobrou perde a casa: o rendido sai andando, quem estava fora não acha mais porta para voltar
      for (const s of this.g.gente(g)) { n.vida.lembrar(s, 'roubou'); if (s.ia) { s.origemGrupo = g.id; s.grupo = null; s.lar = null; if (s.rendido) n.assalto.libertar(s); else s.papel = { tipo: 'passagem', x: Math.round(g.x + 180), z: Math.round(g.z + 180), some: true, corre: true }; } else this.g.conta.partir(s, g, 'fim'); } if (!g.bando) sim.mente.abalar({ culpa: this.C.culpa });
    }
    this.g.tomado(g, como); sim.eventos.emitir('aviso', { texto: t(`sociedade.aviso.tomei_${como}`, { grupo: this.g.nome(g.id) }), tipo: como === 'forca' ? 'neutro' : 'bom' }); sim.eventos.emitir('frase', { texto: t(`sociedade.tomar.${como}.${g.bando ? 'bando' : 'casa'}`), tom: 'mundo' });
  }
}
