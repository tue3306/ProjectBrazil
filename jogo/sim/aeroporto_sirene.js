// As duas sirenes de manivela do aeroporto: dão corda, esperam a pessoa correr e berram sozinhas. Chamam para longe quem viria atrás do avião.
// Comando: DarCordaNaSireneDeAviao { obj }. Evento: aeroporto:sirene { x, z, k, ligada }.
import { t } from '../core/texto.js';
export class Sirenes {
  constructor(a) { this.a = a; this.sim = a.sim; this.zerar(); }
  zerar() { /** { x, z, espera, dura, cada } da que está armada ou tocando */ this.v = null; /** minuto do jogo em que cada uma volta a ter mola */ this.mola = {}; }
  get b() { return this.a.b.sirene; }
  /** Onde ela berra agora, ou null. */
  get berra() { return this.v && this.v.espera <= 0 ? this.v : null; }
  ligar() {
    const { sim, a } = this, minha = (o) => o?.tipo === 'sirene' && o.manivela === true, chave = (o) => `${o.x},${o.z}`, pode = (o) => (!minha(o) ? t('motivo.longe') : a.impede(o) || (this.v ? t('aeroporto.motivo.sirene_toca') : sim.tempo.minutos < (this.mola[chave(o)] ?? 0) ? t('aeroporto.motivo.sirene_mola') : null));
    sim.comandos.registrar('DarCordaNaSireneDeAviao', { validar: (_, { obj }) => pode(obj), executar: (_, { obj }) => { const c = sim.mundo.centro(obj); sim.acoes.comecar({ nome: t('aeroporto.fazendo.sirene'), segundos: this.b.corda_s, pose: 'erguer', alvo: c, som: { tipo: 'manivela', cada: 1.1 }, aoFim: () => { if (pode(obj)) return; this.mola[chave(obj)] = sim.tempo.minutos + this.b.mola_min; this.v = { x: c.x, z: c.z, espera: this.b.espera_s, dura: this.b.dura_s, cada: 0 }; a.diz('sirene_armada'); } }); } });
    sim.interacoes.registrar((_, al) => (al.tipo === 'objeto' && minha(al.obj) ? [{ texto: t('aeroporto.op.sirene'), comando: 'DarCordaNaSireneDeAviao', args: { obj: al.obj }, prioridade: 13 }] : null));
  }
  passo(dt) {
    const { v, b, a } = this; if (!v) return; if (v.espera > 0) { if ((v.espera -= dt) <= 0) { a.diz('sirene_toca', 'medo'); this.sim.eventos.emitir('aeroporto:sirene', { x: v.x, z: v.z, k: 0, ligada: true }); } return; }
    if ((v.cada -= dt) <= 0) { v.cada = b.cada_s; a.som('sirene', v.x, v.z, 0, b.som_m, { tipo: 'sirene' }); } if ((v.dura -= dt) <= 0) { this.v = null; this.sim.eventos.emitir('aeroporto:sirene', { x: v.x, z: v.z, k: 0, ligada: false }); a.diz('sirene_cala', 'medo'); }
  }
  salvar() { return { v: this.v, mola: this.mola }; }
  carregar(d) { this.zerar(); if (!d || typeof d !== 'object') return; if (d.v && ['x', 'z', 'espera', 'dura', 'cada'].every((n) => Number.isFinite(d.v[n]))) this.v = { ...d.v }; if (d.mola && typeof d.mola === 'object') for (const [k, m] of Object.entries(d.mola).slice(0, 8)) if (Number.isFinite(m)) this.mola[k] = m; }
}
