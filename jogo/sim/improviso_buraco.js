// Passar pelo que não é porta: buraco no pé do muro, manilha, tábua solta, grade serrada, cobogó quebrado; e abrir com alavanca o tijolo que nunca teve massa.
// O mapa diz onde (setor.furos e um objeto com a marca 'furo' no lado da parede); mundo.js deixa passar quem está agachado. Aqui ficam o gesto, o barulho, o risco e a frase.
// Estado salvo: vistos (jeitos que o jogador já atravessou, para a frase não virar ladainha).
import { t } from '../core/texto.js';
import { DX, DZ, OPOSTO, PAREDES } from '../world/tabelas.js';
import { Estoque, existe, barulho, marca } from './base_util.js';
/** alcance do barulho em metros, chance de cortar e quanto suja. */
const JEITO = { buraco_baixo: { nome: 'baixo', ruido: 5, corta: 0.05, suja: 0.05 }, manilha_muro: { nome: 'cano', ruido: 9, corta: 0, suja: 0.12 }, tabua_solta: { nome: 'tabua', ruido: 8, corta: 0.03, suja: 0.02 }, grade_serrada: { nome: 'grade', ruido: 6, corta: 0.16, suja: 0.02 }, cobogo_rompido: { nome: 'cobogo', ruido: 8, corta: 0.1, suja: 0.03 } };
const PARTES = ['braco_e', 'braco_d', 'perna_e', 'perna_d', 'coxa_e', 'coxa_d'];
export class Buraco {
  constructor(dono) { this.d = dono; this.sim = dono.sim; this.vistos = {}; this.x = this.z = NaN; this.k = 0; }
  ligar() {
    const { sim, d } = this, C = sim.comandos;
    C.registrar('PassarAgachado', { validar: (_, { obj }) => d.impede() || (this.perto(obj) ? this.tapado(obj) : t('motivo.longe')), executar: (_, { obj }) => this.passar(obj) });
    C.registrar('SoltarTijolos', { validar: (_, { obj }) => d.impede() || (!this.perto(obj) ? t('motivo.longe') : this.ferro() ? null : t('improviso.buraco.motivo_alavanca')), executar: (_, { obj }) => this.soltar(obj) });
    C.registrar('OlharRastro', { validar: (_, { obj }) => (d.alcanca(obj, 2.4) ? null : t('motivo.longe')), executar: (_, { obj }) => d.diz(obj.tipo === 'giz_chao' ? 'improviso.buraco.olhou_giz' : 'improviso.buraco.olhou_risco', 'mundo') });
    sim.interacoes.registrar((_, a) => { if (a.tipo !== 'objeto') return null; const o = a.obj; if (marca(sim, o, 'furo')) return [{ texto: t('improviso.buraco.op_passar'), comando: 'PassarAgachado', args: { obj: o }, prioridade: 14 }]; if (marca(sim, o, 'tijolo_solto')) return [{ texto: t('improviso.buraco.op_tirar'), comando: 'SoltarTijolos', args: { obj: o }, prioridade: 12 }]; if (marca(sim, o, 'rastro')) return [{ texto: t('improviso.buraco.op_olhar'), comando: 'OlharRastro', args: { obj: o }, prioridade: 5 }]; return null; });
  }
  perto(o, m = 1.7) { if (!existe(this.sim, o)) return false; const j = this.sim.jogador, c = this.sim.mundo.centro(o); return o.k === j.k && Math.hypot(c.x - j.x, c.z - j.z) < m; }
  /** A célula em que o jogador vai sair: a do outro lado da parede. */
  saida(o) { const j = this.sim.jogador, c = this.sim.mundo.centro(o), de = (j.x - c.x) * DX[o.lado] + (j.z - c.z) * DZ[o.lado] > 0; return de ? { x: o.x, z: o.z, lado: OPOSTO[o.lado], ax: o.x + DX[o.lado], az: o.z + DZ[o.lado] } : { x: o.x + DX[o.lado], z: o.z + DZ[o.lado], lado: o.lado, ax: o.x, az: o.z }; }
  /** Pergunta ao mundo como quem está agachado: móvel encostado do outro lado fecha a passagem. */
  tapado(o) { const m = this.sim.mundo, s = this.saida(o); m.baixo = true; const k = m.passo(s.ax, s.az, o.k, s.lado, 'corpo'); m.baixo = false; return k < -50 ? t('improviso.buraco.motivo_tapado') : null; }
  passar(o) { const { sim } = this, j = sim.jogador, s = this.saida(o), m = sim.mundo, c = m.centro(o), dur = o.tipo === 'manilha_muro' ? 2 : 1.5; j.vel = 0; j.olharPara(c.x, c.z); j.pulo = { x0: j.x, z0: j.z, y0: j.y, x: s.x + 0.5, z: s.z + 0.5, k: o.k, y: m.alturaSuave(s.x + 0.5, s.z + 0.5, o.k), t: 0, dur, janela: null, queda: 0, raso: true }; j.fazer('rastejar', dur); }
  ferro() { const e = Estoque.de(this.sim); return e.ferramenta('alavanca') || e.ferramenta('marreta'); }
  soltar(o) {
    const { sim, d } = this, c = sim.mundo.centro(o); sim.acoes.comecar({ nome: t('improviso.buraco.fazendo_tijolo'), segundos: 7, pose: 'puxar', alvo: c, som: { tipo: 'batida_parede', cada: 1.6 }, aoFim: () => {
      if (!existe(sim, o) || !this.ferro()) return; const m = sim.mundo, a = o.x + DX[o.lado], b = o.z + DZ[o.lado]; for (const [x, z, l] of [[o.x, o.z, o.lado], [a, b, OPOSTO[o.lado]]]) if (m.parede(x, z, o.k, l)) m.mudarParede(x, z, o.k, l, 'quebrada'); m.tirar(o); barulho(sim, 'batida_parede', c.x, c.z, o.k, sim.jogador, { alcance: 14 }); d.diz('improviso.buraco.tijolo_cedeu', 'mundo');
    } });
  }
  /** Atravessou uma passagem baixa? Vale para o comando e para quem só andou agachado. */
  passo() {
    const j = this.sim.jogador, x = Math.floor(j.x), z = Math.floor(j.z); if (x === this.x && z === this.z && j.k === this.k) return; const ax = this.x, az = this.z, k = this.k; this.x = x; this.z = z; this.k = j.k; if (k !== 0 || j.k !== 0 || Math.abs(x - ax) + Math.abs(z - az) !== 1) return;
    const m = this.sim.mundo, s = m.setor(ax, az); if (!s?.furos?.size) return; let l = 0; while (l < 4 && (ax + DX[l] !== x || az + DZ[l] !== z)) l++; if (!s.furos.has(((az - s.z0) * 128 + ax - s.x0) * 4 + l) || PAREDES[m.parede(ax, az, 0, l) || m.parede(x, z, 0, OPOSTO[l])].anda) return; const o = m.abertura(ax, az, 0, l); if (o && JEITO[o.tipo]) this.passou(o);
  }
  passou(o) {
    const { sim, d } = this, j = sim.jogador, q = JEITO[o.tipo], c = sim.mundo.centro(o); barulho(sim, q.nome === 'tabua' ? 'quebra_madeira' : 'agachado', c.x, c.z, 0, j, { alcance: q.ruido }); if (j.aparencia) j.aparencia.sujeira = Math.min(1, (j.aparencia.sujeira || 0) + q.suja);
    if (d.sorte.chance(q.corta)) { sim.saude.ferir(j, { parte: d.sorte.um(PARTES), tipo: 'corte', gravidade: d.sorte.entre(0.08, 0.18), origem: t('improviso.buraco.origem') }); d.diz('improviso.buraco.cortou', 'corpo'); return; } if (!this.vistos[q.nome]) { this.vistos[q.nome] = 1; d.diz(`improviso.buraco.passou_${q.nome}`, 'mundo'); }
  }
  salvar() { return Object.keys(this.vistos).length ? { vistos: this.vistos } : undefined; }
  carregar(e) { this.vistos = e?.vistos && typeof e.vistos === 'object' ? { ...e.vistos } : {}; }
}
