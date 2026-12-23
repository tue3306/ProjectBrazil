// O que o aeroporto faz com quem entra: o toque de três notas sem força nenhuma, o painel que gira, a mala que bate por dentro, a voz atrás do portão lacrado, a escada de metal que canta.
// Cada susto é uma vez só, menos o toque, que volta de tempos em tempos enquanto o 1187 não for resolvido. Todos fazem barulho de verdade: chamam quem está perto.
import { emRet, TERMINAL } from '../world/geracao/regioes/aeroporto_traco.js';
const AREAS = [
  ['saguao', [816, 5012, 840, 5100], 0], ['delegacia', [828, 4996, 840, 5012], 0, 'radio', 14, [834, 4996]], ['capela', [824, 5104, 832, 5116], 0], ['medico', [816, 4996, 828, 5012], 0], ['carrossel', [864, 5068, 876, 5080], 0, 'largar', 7, [870, 5073]], ['escada', [832, 5051, 838, 5054], 0, 'largar_metal', 16],
  ['portao2', [872, 5055, 880, 5066], 1, 'sussurro', 4, [879, 5060]], ['embarque', [850, 5012, 880, 5116], 1], ['vip', [840, 4996, 860, 5012], 1], ['porao', [852, 5012, 880, 5046], -1], ['fria', [818, 4976, 836, 4988], 0, 'batida_parede', 10],
];
const TERM = [TERMINAL.x, TERMINAL.z, TERMINAL.x + TERMINAL.w, TERMINAL.z + TERMINAL.d], RECLAMADA = [852, 5046, 866, 5070];
export class Entrada {
  constructor(a) { this.a = a; this.sim = a.sim; this.zerar(); }
  zerar() { this.feitos = {}; this.toca = -1; this.notas = 0; this.nota = 0; this.mala = null; this.bate = 0; this.t = 0; this.olha = 0; }
  get b() { return this.a.b.entrada; }
  ligar() { this.sim.eventos.em('aeroporto:circuito', ({ qual, ligado }) => { if (qual === 'saguao' && ligado && this.a.forca.rodando() && !this.feitos.painel) { this.feitos.painel = 1; this.gira = this.b.painel_s; } }); }
  passo(dt) {
    const { sim, a, b } = this, j = sim.jogador; if (this.notas > 0 && (this.nota -= dt) <= 0) { this.nota = 0.55; this.notas--; a.som('telefone', 828, 5056, 1, b.toque_m, { tipo: 'alto_falante' }); } if (this.gira > 0 && (this.gira -= dt) <= 0) { a.som('latas', 824, 5030, 0, b.painel_m); a.diz('painel'); }
    if (this.mala) this.#bater(dt); if (!a.perto || (this.olha -= dt) > 0) return; this.olha = 0.4; if (!j.vivo || j.dormindo) return; const x = Math.floor(j.x), z = Math.floor(j.z), dentro = emRet(TERM, x, z);
    if (dentro && !a.voo.livre) { const m = sim.tempo.minutos; if (this.toca < 0) this.toca = m + b.primeiro_min; else if (m >= this.toca) { this.toca = m + a.sorte.entre(...b.toque_min); this.notas = 3; this.nota = 0.1; a.diz(this.feitos.toque ? 'toque_de_novo' : 'toque', 'medo'); this.feitos.toque = 1; } }
    for (const [id, r, k, som, alcance, onde] of AREAS) if (!this.feitos[id] && k === j.k && emRet(r, x, z)) { this.feitos[id] = 1; if (som) a.som(som, onde?.[0] ?? j.x, onde?.[1] ?? j.z, k, alcance); a.diz(`entra_${id}`, som ? 'medo' : 'mundo'); return; }
    if (!this.feitos.mala && j.k === -1 && emRet(RECLAMADA, x, z)) { let m = null, d = 9; for (const o of sim.mundo.objetosPerto(j.x, j.z, 9, -1)) { if (o.tipo !== 'mala_fechada' || o.revistado) continue; const q = Math.hypot(o.x - j.x, o.z - j.z); if (q > 2.5 && q < d) { d = q; m = o; } } if (!m) return; this.feitos.mala = 1; this.mala = m; this.t = b.mala_s; sim.saque.preparar(m); sim.mundo.mudar(m, { itens: [...(m.itens || []), sim.itens.criar('despertador', { carga: 0.04 })], preparado: true }); a.diz('mala_bate', 'medo'); }
  }
  /** A mala que bate por dentro: um despertador de viagem no fim da pilha. */
  #bater(dt) { const { mala: m, sim, a, b } = this; this.t -= dt; if (sim.mundo.objetos.get(m.id) !== m || this.t <= 0) { this.mala = null; return; } if (m.revistado) { this.mala = null; a.diz('mala_era'); return; } if ((this.bate -= dt) <= 0) { this.bate = b.mala_cada_s; a.som('batida_parede', m.x + 0.5, m.z + 0.5, m.k, b.mala_m); } }
  salvar() { return { feitos: Object.keys(this.feitos), toca: this.toca }; }
  carregar(d) { this.zerar(); for (const c of Array.isArray(d?.feitos) ? d.feitos : []) if (typeof c === 'string') this.feitos[c] = 1; if (Number.isFinite(d?.toca)) this.toca = d.toca; }
}
