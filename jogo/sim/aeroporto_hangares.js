// Portão dos hangares: cada folha tem quatro metros, corre no trilho na força do braço e range o pátio inteiro. Aberta, fica encostada do lado de fora; dá para trazer de volta e se fechar lá dentro.
// Comando: PortaoDoHangarDeAviao { obj }
import { t } from '../core/texto.js';
const LADO = 4;
export class Hangares {
  constructor(a) { this.a = a; this.sim = a.sim; }
  get b() { return this.a.b.hangares; }
  folha(o) { return o?.tipo === 'folha_hangar' && Array.isArray(o.vao) ? o : null; }
  /** As quatro células estão sem móvel, carro nem avião? */
  #cabe(x, z, menos) { const { mundo, veiculos, avioes } = this.sim; for (let i = 0; i < LADO; i++) { if (!mundo.pronto(x, z + i) || Number.isNaN(mundo.altura(x, z + i, 0))) return false; for (const o of mundo.objetosEm(x, z + i, 0)) if (o !== menos && mundo.dados.moveis[o.tipo]?.solido) return false; } const cx = x + 0.5, cz = z + LADO / 2; if (veiculos.lista.some((v) => Math.abs(v.x - cx) < 9 && Math.abs(v.z - cz) < 9 && [0.4, 1.4, 2.6, 3.6].some((d) => { const p = veiculos.pontoPerto(v, cx, z + d); return Math.hypot(p.x - cx, p.z - z - d) < 0.6; }))) return false; return !avioes?.lista.some((v) => Math.abs(v.x - cx) < 16 && Math.abs(v.z - cz) < 16 && [0.4, 1.4, 2.6, 3.6].some((d) => avioes.distancia(v, cx, z + d) < 0.7)); }
  /** Para onde esta folha vai: aberta volta ao trilho; fechada encosta do lado de fora, na ponta mais perto. */
  destino(o) { if (o.casa) return this.#cabe(o.casa[0], o.casa[1], o) ? o.casa : null; const [z0, z1] = o.vao, norte = o.z + LADO / 2 < (z0 + z1) / 2; for (const n of [norte, !norte]) for (let s = 1; s <= this.b.pilha; s++) if (this.#cabe(o.x + s, n ? z0 - LADO : z1, o)) return [o.x + s, n ? z0 - LADO : z1]; return null; }
  ligar() {
    const { sim, a } = this, pode = (o) => (!this.folha(o) ? t('motivo.longe') : a.impede(o) || (this.destino(o) ? null : t('aeroporto.motivo.portao_preso')));
    sim.comandos.registrar('PortaoDoHangarDeAviao', { validar: (_, { obj }) => pode(obj), executar: (_, { obj }) => { const c = sim.mundo.centro(obj); a.som('arrastar', c.x, c.z, 0, this.b.som_m); sim.acoes.comecar({ nome: t(obj.casa ? 'aeroporto.fazendo.portao_fecha' : 'aeroporto.fazendo.portao_abre'), segundos: this.b.empurra_s, pose: 'erguer', alvo: c, som: { tipo: 'arrastar', cada: 1.6 }, aoFim: () => { if (pode(obj)) return; const [x, z] = this.destino(obj), { id, casa, ...resto } = obj; void id; sim.mundo.tirar(obj); sim.mundo.por({ ...resto, x, z, ...(casa ? {} : { casa: [obj.x, obj.z] }) }); sim.corpo.gastar(this.b.cansa, 4); a.som('portao' in sim.dados.sons ? 'portao' : 'arrastar', c.x, c.z, 0, this.b.som_m); sim.eventos.emitir('aeroporto:portao', { x, z, aberta: !casa }); } }); } });
    sim.interacoes.registrar((_, al) => { const o = al.tipo === 'objeto' && this.folha(al.obj); return o ? [{ texto: t(o.casa ? 'aeroporto.op.portao_fecha' : 'aeroporto.op.portao_abre'), comando: 'PortaoDoHangarDeAviao', args: { obj: o }, prioridade: 13 }] : null; });
  }
}
