// Quem estava em casa quando tudo começou: parente de sangue ou de casamento, com sobrenome, cara e história junto do jogador. Escolhido em "novo mundo" (opção familia).
import { limitar } from '../core/contas.js';
import { t } from '../core/texto.js';
import { sortearNome } from '../sim/pessoa.js';
import { por } from './npcs_gente.js';

/** parente: [peso, cabe(idade do jogador), idade(sorteio, idade do jogador), sexo fixo?, sangue?] */
export const LACOS = {
  conjuge: [4, (i) => i >= 22, (r, i) => limitar(i + r.inteiro(-6, 6), 20, 76), null, false],
  irmao: [3, () => true, (r, i) => limitar(i + r.inteiro(-9, 9), 18, 78), null, true],
  mae: [3, (i) => i <= 52, (r, i) => limitar(i + r.inteiro(18, 32), 38, 80), 'f', true],
  pai: [2.4, (i) => i <= 50, (r, i) => limitar(i + r.inteiro(20, 36), 40, 80), 'm', true],
  filho: [3, (i) => i >= 38, (r, i) => limitar(i - r.inteiro(19, 30), 18, 50), null, true],
  avo: [1.4, (i) => i <= 30, (r, i) => limitar(i + r.inteiro(44, 54), 62, 82), null, true],
  primo: [1.6, () => true, (r, i) => limitar(i + r.inteiro(-8, 8), 18, 76), null, true],
};
export class Familia {
  constructor(npcs) { this.n = npcs; this.sim = npcs.sim; }
  get B() { return this.sim.dados['balance/sociedade'].familia; }
  /** Mundo novo: põe a família em volta de quem acabou de acordar. */
  nascer() {
    const { sim } = this, j = sim.jogador, meus = (Array.isArray(j.parentes) ? j.parentes : []).filter((p) => p && LACOS[p.laco]).slice(0, this.B.max); delete j.parentes; const n = meus.length || this.B.quantos[sim.opcoes.familia] || 0; if (!n) return []; const r = this.n.cartorio.sorteioDe('familia', j.nome || ''), idade = Number(j.aparencia?.idade) || 35; const l = [], usados = new Set();
    for (const p of meus) { const s = this.#pessoa(r, p.laco, idade, l, p); if (s) l.push(s); }
    for (let i = 0; i < n && !meus.length; i++) { const pesos = Object.fromEntries(Object.entries(LACOS).filter(([id, d]) => d[1](idade) && (id === 'irmao' || id === 'primo' || !usados.has(id))).map(([id, d]) => [id, d[0]])); const laco = r.porPeso(pesos); usados.add(laco); const s = this.#pessoa(r, laco, idade, l); if (s) l.push(s); }
    if (!l.length) return l; for (const a of l) for (const b of l) if (a !== b) a.vinculos[b.id] = { tipo: 'familia', v: limitar(0.7 + r.sino() * 0.12, 0.3, 0.95) }; const nomes = l.map((s) => this.comLaco(s)); sim.cronica.registrar(t('sociedade.cronica.familia', { nomes: nomes.length > 1 ? `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)}` : nomes[0] }), 0.7, { tipo: 'gente' }); l[0].aoChegar = 'familia'; return l;
  }
  /** dito: { nome, sexo, idade, relacao: 'apegado'|'normal'|'brigado' } quando o jogador escolheu quem é, na ficha. */
  #pessoa(r, laco, idadeJ, outros, dito = null) {
    const { sim } = this, j = sim.jogador, [, , anos, sexoFixo, sangue] = LACOS[laco], idade = limitar(Math.round(Number(dito?.idade)) || anos(r, idadeJ), 18, 82); const sexo = sexoFixo || (['f', 'm'].includes(dito?.sexo) && dito.sexo) || (laco === 'conjuge' && r.chance(0.92) ? (j.aparencia?.sexo === 'f' ? 'm' : 'f') : r.chance(0.5) ? 'f' : 'm');
    let nome = String(dito?.nome || '').trim().replace(/\s+/g, ' ').slice(0, 40), apelido = nome.split(' ')[0]; for (let i = 0; i < 12 && !nome; i++) { const q = sortearNome(r, { sexo, idade, origem: j.origem, chanceApelido: 0.35 }); const primeiro = q.nome.split(' ')[0]; if (primeiro === (j.nome || '').split(' ')[0] || outros.some((o) => o.nome.split(' ')[0] === primeiro)) continue; const sobre = (j.nome || '').trim().split(/\s+/).slice(1).at(-1); nome = sobre && (sangue || r.chance(0.6)) ? `${primeiro} ${sobre}` : q.nome; apelido = q.apelido || (idade > 58 ? `${sexo === 'f' ? 'Dona' : 'Seu'} ${primeiro}` : primeiro); break; } if (!nome) return null;
    const p = this.n.lugares.livrePerto(j.x, j.z, j.k, 60, (x, z) => Math.hypot(x + 0.5 - j.x, z + 0.5 - j.z) > 1.1); if (!p) return null; const s = this.n.criar({ x: p.x, z: p.z, k: p.k, nome, apelido, sexo, idade, evento: 'familia', itens: r.chance(0.5) ? { garrafa_agua: 1, bolacha: 1 } : { sardinha_lata: 1 } }); if (!s) return null;
    if (sangue && j.aparencia?.pele) s.aparencia.pele = j.aparencia.pele; s.parente = laco; s.segue = s.comigo = true; s.morador = false; s.solto = false; s.evento = null; s.papel = null; s.entrou = s.conheceu = s.visto = Math.floor(sim.tempo.minutos); s.lar = { x: Math.round(j.x), z: Math.round(j.z), k: j.k };
    s.tracos.lealdade = Math.max(s.tracos.lealdade, 0.7); s.base = this.B.conf; s.op = { conf: limitar(this.B.conf + r.sino() * 0.1, 0.4, 0.95), afeto: limitar(this.B.afeto + r.sino() * 0.15, 0.2, 0.95), medo: 0 }; const rel = this.B.relacao[dito?.relacao]; if (rel) { s.op.conf = limitar(s.op.conf + rel[0], 0.4, 0.98); s.op.afeto = limitar(s.op.afeto + rel[1], -0.2, 0.98); s.base = limitar(s.base + rel[0], 0.4, 0.9); } s.contou = 0; if (r.chance(this.B.mordido)) this.n.vida.morder(s); por(s, sim.mundo, p.x, p.z, p.k); return s;
  }
  laco(s) { return s.parente ? t(`sociedade.parente.${s.parente}.${s.sexo === 'm' ? 'm' : 'f'}`) : ''; }
  /** "Cida (sua mãe)" */
  comLaco(s) { return s.parente ? t('sociedade.parente.com_nome', { nome: s.apelido, laco: this.laco(s) }) : s.apelido; }
}
