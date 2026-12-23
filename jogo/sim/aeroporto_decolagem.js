// A decolagem. Motor ligado no aeroporto se ouve em todo canto: vem gente dos portões, dos hangares e do mato, em ondas, e uma fileira atravessa a pista lá na frente.
// A fileira tem sempre uma falha, do lado para onde o sinaleiro (ou o primeiro da ponta) olha: quem repara passa por ela sem encostar. Motor desligado para tudo.
import { t } from '../core/texto.js';
import { mudar } from '../actors/serenado_mente.js';
import { PISTA } from '../world/geracao/regioes/aeroporto_traco.js';
export class Decolagem {
  constructor(a) { this.a = a; this.sim = a.sim; this.zerar(); this.feita = false; }
  zerar() { this.v = null; this.t = 0; this.onda = 0; this.fila = false; this.meus = new Set(); }
  get b() { return this.a.b.decolagem; }
  ligar() {
    this.#guia(); const e = this.sim.eventos; e.em('aviao:ligou', ({ aviao }) => { if (!aviao.solo || !this.a.dentro(aviao.x, aviao.z) || this.sim.opcoes.populacao === 0) return; if (this.v !== aviao) { this.v = aviao; this.t = this.b.primeira_s; this.fila = false; } this.a.diz('motor_acorda', 'medo', undefined, true); });
    e.em('aviao:decolou', ({ aviao }) => { if (aviao === this.v) this.v = null; if (this.feita || !aviao.quem) return; this.feita = true; this.a.diz('decolou'); this.sim.cronica.registrar(t('aviao.cronica.voou'), 0.8); }); e.em('aviao:pousou', ({ aviao }) => { if (aviao.quem && !this.pousou) { this.pousou = true; this.sim.cronica.registrar(t('aviao.cronica.pousou'), 0.6); } });
  }
  passo(dt) {
    const { v, sim, b, a } = this; if (!v) return; if (v.motor !== 'ligado' || !v.solo || v.quebrado) { if (v.motor !== 'ligado' && !v.partida) this.v = null; return; }
    if (!this.fila && a.pista.naPista(v.x, v.z)) { this.fila = true; this.#fileira(v); }
    if ((this.t -= dt) > 0) return; this.t = b.cada_s; this.#onda(v);
  }
  #vivos() { for (const id of this.meus) { const s = this.sim.serenados.porId(id); if (!s?.vivo) this.meus.delete(id); } return this.meus.size; }
  #onda(v) {
    const { sim, b, a } = this, so = a.sorte, p = sim.acontecimentos.palco; let n = Math.min(b.ondas[Math.min(this.onda, b.ondas.length - 1)], b.maximo - this.#vivos()); this.onda++; if (a.sirenes.berra) n = Math.floor(n * (1 - a.sirenes.b.desvia)); if (n <= 0) return; if (this.onda === 2) a.diz('motor_onda', 'medo', undefined, true);
    // vêm juntos de um lado só: dá para ver de onde, e escolher o outro
    const lado = so.n() * Math.PI * 2; for (let i = 0; i < n * 7 && n > 0; i++) { const g = lado + so.entre(-0.7, 0.7), d = so.entre(...b.longe_m), x = v.x + Math.sin(g) * d, z = v.z + Math.cos(g) * d; if (!p.livre(x, z, 0) || !p.escondido(x, z, 0, b.longe_m[0] * 0.75)) continue; const s = sim.serenados.criar({ x, z, k: 0, tipo: so.chance(b.encharcado) ? 'encharcado' : 'comum', umid: 0.7, estado: 'vagando' }); if (!s) continue; this.meus.add(s.id); a.sinaleiro.cacar(s); n--; }
  }
  /** De uma borda à outra da pista, parados, com um vão de asa a asa. Fica a uma distância em que o mapa já está carregado (112 m em volta da pessoa). */
  #fileira(v) {
    const { sim, b, a } = this, so = a.sorte, s = Math.cos(v.ang) > 0 ? 1 : -1, p = sim.acontecimentos.palco; let z = v.z + s * b.fila_m; if (z < PISTA.z0 + 60 || z > PISTA.z1 - 60) z = v.z + s * Math.min(b.fila_m, s > 0 ? PISTA.z1 - 60 - v.z : v.z - PISTA.z0 - 60); if (Math.abs(z - v.z) < b.fila_min_m) return;
    const largo = PISTA.x1 - PISTA.x0, meio = Math.max(b.vao_m, sim.avioes.modelo(v).enverga_m + b.vao_folga_m) * 0.5, vao = so.entre(PISTA.x0 + meio + 1, PISTA.x1 - meio - 1), passo = largo / b.fila; let n = 0; for (let i = 0; i <= b.fila; i++) { const x = PISTA.x0 + i * passo, q = z + so.entre(-0.8, 0.8); if (Math.abs(x - vao) < meio || !p.livre(x, q, 0) || !p.escondido(x, q, 0, 40)) continue; const g = sim.serenados.criar({ x, z: q, k: 0, tipo: 'comum', umid: 0.7, estado: 'vagando', ang: s > 0 ? Math.PI : 0 }); if (!g) continue; g.costume = 'fila_pista'; g.vaoX = vao; this.meus.add(g.id); n++; }
    this.vao = { x: vao, z }; if (n) a.diz('motor_fila', 'medo'); sim.eventos.emitir('aeroporto:fila', { x: vao, z, n });
  }
  /** Quem está na fileira: parado de frente para o barulho até o avião passar ou alguém encostar. */
  #guia() { const eu = this; this.sim.improviso.fila_pista = { costume(sis, s) { const v = eu.sim.avioes?.meu; if (!v || !v.solo || v.motor !== 'ligado' || s.fogo > 0 || s.agarra || s.estado === 'caido' || Math.hypot(v.x - s.x, v.z - s.z) < eu.b.fila_acorda_m) { s.costume = null; if (v?.solo && s.vivo && s.estado !== 'caido') { mudar(sis, s, 'vagando', 'som:motor'); eu.a.sinaleiro.cacar(s); } return false; } s.vel = 0; s.ang = Math.atan2(s.vaoX - s.x, (v.z - s.z) * 0.25); return true; } }; }
  salvar() { return { feita: this.feita, pousou: !!this.pousou }; }
  carregar(d) { this.zerar(); this.feita = d?.feita === true; this.pousou = d?.pousou === true; }
}
