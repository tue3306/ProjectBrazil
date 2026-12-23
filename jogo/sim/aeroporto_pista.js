// A pista de pouso por dentro: o que está caído nela, tirar do caminho e quanto sobra livre. Comando: LimparPista { obj }.
import { t } from '../core/texto.js';
import { PISTA, PISTA_ROCA } from '../world/geracao/regioes/aeroporto_traco.js';
const ALAVANCA = ['alavanca', 'pa', 'marreta', 'machado'];
export class PistaDePouso {
  constructor(a) { this.a = a; this.sim = a.sim; this.tirados = 0; }
  get b() { return this.a.b.pista; }
  /** Qual das duas pistas passa por aqui, ou undefined. */
  qual(x, z) { return [PISTA, PISTA_ROCA].find((p) => x >= p.x0 - 1 && x < p.x1 + 1 && z >= p.z0 - 4 && z < p.z1 + 4); }
  naPista(x, z) { return !!this.qual(x, z); }
  /** Tambor ou fogueira acesos na beira de uma pista fazem as vezes de luz de pista. */
  balizada(x, z) { const f = this.sim.fogo?.chamas?.acesos; if (!f || f.size < this.b.fogos) return false; const p = [PISTA, PISTA_ROCA].find((q) => x > q.x0 - 160 && x < q.x1 + 160 && z > q.z0 - 260 && z < q.z1 + 260); if (!p) return false; let n = 0; for (const o of f.values()) if (o.k === 0 && o.x > p.x0 - 6 && o.x < p.x1 + 6 && o.z > p.z0 - 8 && o.z < p.z1 + 8) n++; return n >= this.b.fogos; }
  /** Atrapalha a roda ou a asa? */
  atrapalha(o) { const f = this.sim.dados.moveis[o.tipo]; return !!f && !o.balizamento && !(f.alto < 0.1) && this.naPista(o.x, o.z) && (o.pista === true || f.solido === true || f.marcas?.includes('cadaver')); }
  ligar() {
    const { sim, a } = this; sim.comandos.registrar('LimparPista', { validar: (_, { obj }) => (!obj || obj.k !== 0 || !this.atrapalha(obj) ? t('aeroporto.motivo.limpa_nada') : a.impede(obj)), executar: (_, { obj }) => { const boa = this.#ajuda(), b = this.b, leve = sim.dados.moveis[obj.tipo].marcas?.includes('cadaver'); sim.acoes.comecar({ nome: t('aeroporto.fazendo.limpar'), segundos: b.limpa_s * (leve ? 0.35 : boa ? 1 : b.sem_ferramenta), pose: 'erguer', alvo: sim.mundo.centro(obj), som: { tipo: 'arrastar' in sim.dados.sons ? 'arrastar' : 'latas', cada: b.som_cada_s }, aoFim: () => { if (sim.mundo.objetos.get(obj.id) !== obj) return; sim.corpo.gastar(b.cansa * (leve ? 0.4 : 1), 5); if (boa) sim.itens.desgastar(boa, 0.02); this.#tirar(obj, leve); } }); } });
    sim.interacoes.registrar((_, al) => (al.tipo === 'objeto' && al.obj.k === 0 && this.atrapalha(al.obj) ? [{ texto: t('aeroporto.op.limpar'), comando: 'LimparPista', args: { obj: al.obj }, prioridade: al.obj.pista ? 12 : 3 }] : null));
  }
  #ajuda() { for (const { item } of this.sim.itens.porPerto((i) => (i.cond ?? 1) > 0.05)) if (ALAVANCA.some((e) => this.sim.itens.tem(item, e))) return item; return null; }
  /** Corpo vai para a grama, com o que tem no bolso; ferro torto vira sucata na beira. */
  #tirar(o, corpo) { const { mundo } = this.sim, P = this.qual(o.x, o.z) || PISTA, leste = o.x > (P.x0 + P.x1) / 2, x = leste ? P.x1 + 3 : P.x0 - 4, { id, ...resto } = o; mundo.tirar(o); if (corpo) { for (let i = 0; i < 6; i++) if (this.sim.acontecimentos.palco.livre(x, o.z + i, 0)) { mundo.por({ ...resto, x, z: o.z + i, px: undefined, pz: undefined }); break; } } this.tirados++; this.a.diz('limpou'); this.sim.eventos.emitir('aeroporto:limpou', { obj: o }); }
  /** Metros livres à frente de um ponto, no rumo dado, contando gente caída, carro e sucata; debaixo da asa (asa_m para cada lado) só atrapalha o que passa de asa_y_m. Só enxerga o que está carregado. */
  livre(x, z, ang, { asa_m = 0, asa_y_m = 9, folga_m = 0 } = {}) {
    const { mundo } = this.sim, s = Math.sin(ang), c = Math.cos(ang), P = this.sim.avioes?.pisos, meia = this.b.meia_m; let ate = this.b.mede_m;
    for (const v of this.sim.veiculos.lista) { const D = this.sim.veiculos.modelo(v), dx = v.x - x, dz = v.z - z, d = dx * s + dz * c, l = Math.abs(dz * s - dx * c), g = v.ang - ang, sg = Math.abs(Math.sin(g)), cg = Math.abs(Math.cos(g)), L = (D.comp * sg + D.larg * cg) / 2, C = (D.comp * cg + D.larg * sg) / 2; if (d > 0 && d - C < ate && l - L < (D.alto > asa_y_m - 0.1 ? Math.max(meia, asa_m) : meia)) ate = Math.max(0, d - C); }
    for (const o of asa_m > meia ? mundo.objetos.values() : []) { const f = mundo.dados.moveis[o.tipo]; if (o.k !== 0 || !f?.solido || !((o.sobe || 0) + (f.alto || 0) > asa_y_m - 0.1)) continue; const dx = o.x + 0.5 - x, dz = o.z + 0.5 - z, d = dx * s + dz * c, l = Math.abs(dz * s - dx * c); if (d > folga_m && d < ate && l < asa_m) ate = d; }
    for (let d = 1; d <= ate; d++) for (let l = -meia; l <= meia; l++) { const X = Math.floor(x + s * d - c * l), Z = Math.floor(z + c * d + s * l); if (!mundo.pronto(X, Z)) return d; const y = mundo.altura(X, Z, 0); if (Number.isNaN(y) || mundo.comodo(X, Z, 0)) return d; if (P && P[mundo.piso(X, Z, 0)]?.[1] >= 0.9) return d; for (const o of mundo.objetosEm(X, Z, 0)) { const f = mundo.dados.moveis[o.tipo]; if (d > folga_m && !(f?.alto < 0.1) && (f?.solido || f?.marcas?.includes('cadaver') || o.pista)) return d; } } return ate;
  }
  salvar() { return { tirados: this.tirados }; }
  carregar(d) { this.tirados = Number.isFinite(d?.tirados) ? d.tirados : 0; }
}
