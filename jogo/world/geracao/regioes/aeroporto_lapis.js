// Lápis do aeroporto: põe parede, porta, sala e móvel sem repetir parede com o vizinho e sem sair do setor.
import { O } from './obra.js';
import { DX, DZ, OPOSTO, PISO, TAM, AREA } from '../../tabelas.js'; import { PAPEL_DO_COFRE, senhaDe, emRet } from './aeroporto_traco.js';
/** Móvel que guarda coisa diferente aqui (data/loot.json): pelo tipo e, para o que existe no mundo todo, pelo lugar. */
const GUARDA = { mala_fechada: 'mala_aeroporto', mala_aberta: 'mala_aeroporto', carreta_bagagem: 'mala_aeroporto', copa_aviao: 'copa_aviao', carrinho_servico: 'copa_aviao', conteiner_aereo: 'carga_aerea', trator_bagagem: 'patio_pista' };
const POR_LUGAR = [[[924, 5262, 1000, 5492], 0, ['bancada', 'prateleira_ferramenta', 'prateleira_galpao', 'armario_aco', 'fonte_patio'], 'hangar_aviacao'], [[818, 4950, 880, 4988], 0, ['palete_carga', 'prateleira_galpao', 'encomendas', 'armario_aco'], 'carga_aerea'], [[840, 4996, 860, 5012], 1, ['geladeira_bebida', 'armario_cozinha', 'balcao', 'expositor_pao'], 'sala_vip'], [[868, 4996, 880, 5012], 0, ['armario_aco'], 'patio_pista']];
const guarda = (t, x, z, k) => GUARDA[t] || POR_LUGAR.find(([r, c, l]) => c === k && l.includes(t) && emRet(r, x, z))?.[3];
export class Lapis {
  constructor(obra) { this.o = obra; this.p = obra.planta; this.m = obra.moveis; this.s = obra.s; }
  /** Toca este setor? */
  toca(x, z, w, d) { const { x0, z0 } = this.o; return x < x0 + TAM && x + w > x0 && z < z0 + TAM && z + d > z0; }
  tam(t, r) { const [w, d] = this.m[t].tam; return r % 2 ? [d, w] : [w, d]; }
  /** Móvel que só entra se couber no piso, no mesmo nível e sem pisar em outro. */
  por(t, x, z, k = 0, r = 0, ex) { if (!this.m[t] || !this.p.dentro(x, z)) return null; const [w, d] = this.tam(t, r); if (!this.p.livre(x, z, w, d, k)) return null; return this.fixo(t, x, z, k, r, ex); }
  fixo(t, x, z, k = 0, r = 0, ex) { const g = guarda(t, x, z, k); if (g) ex = { arsenal: g, ...ex }; if (t === 'armario_senha') ex = { trancada: true, lacrado: true, ...ex }; const cofre = ex?.textoId && PAPEL_DO_COFRE[ex.textoId]; if (cofre) ex = { ...ex, valores: { senha: senhaDe(this.o.ctx.semente, cofre) } }; const o = this.p.objeto(t, x, z, k, r, ex); if (o && k === 0) { const [w, d] = this.tam(t, r); this.o.marcarArea(x, z, w, d, this.m[t].solido ? O.OBJETO : O.DETALHE); } return o; }
  /** Lista de móveis a partir de um canto: [tipo, a, b, r, extra]. */
  lista(x, z, k, l) { for (const [t, a, b, r, ex] of l) this.por(t, x + a, z + b, k, r || 0, ex); }
  /** Parede que respeita a do vizinho: duas células nunca erguem a mesma. */
  parede(x, z, k, l, tipo = 'parede', acab) { if (this.p.qualParede(x + DX[l], z + DZ[l], k, OPOSTO[l])) return; this.p.parede(x, z, k, l, tipo, acab); }
  volta(x, z, w, d, k, tipo, acab) { for (let a = 0; a < w; a++) { this.parede(x + a, z, k, 0, tipo, acab); this.parede(x + a, z + d - 1, k, 2, tipo, acab); } for (let b = 0; b < d; b++) { this.parede(x, z + b, k, 3, tipo, acab); this.parede(x + w - 1, z + b, k, 1, tipo, acab); } }
  /** Sala com piso e parede em volta. Devolve o índice do cômodo. */
  sala(pr, x, z, w, d, k, tipo, piso = 'cimento_queimado', { muro = 'parede', acab = pr.acab, nome } = {}) { const c = this.p.sala(pr, x, z, w, d, k, { tipo, piso, ...(nome ? { nome } : {}) }); if (muro) this.volta(x, z, w, d, k, muro, acab); if (k === 0) this.o.marcarArea(x, z, w, d, O.LOTE); return c; }
  /** Só o piso de uma área que já é sala. f(x, z) devolve o nome do piso ou nada. */
  pintar(x, z, w, d, k, f) { const c = this.s.camadas[k]; if (!c) return; for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) { const i = this.p.i(x + a, z + b); if (i < 0 || Number.isNaN(c.altura[i])) continue; const n = typeof f === 'function' ? f(x + a, z + b, a, b) : f; if (n) c.piso[i] = PISO[n]; } }
  /** Quem é dono da parede daquele lado: esta célula ou a vizinha. */
  dono(x, z, k, l) { if (!this.p.qualParede(x, z, k, l) && this.p.qualParede(x + DX[l], z + DZ[l], k, OPOSTO[l])) return [x + DX[l], z + DZ[l], OPOSTO[l]]; return [x, z, l]; }
  porta(x, z, k, l, tipo = 'porta_madeira', ex = {}) { const [a, b, q] = this.dono(x, z, k, l); return this.p.porta(a, b, k, q, tipo, ex); }
  janela(x, z, k, l, tipo = 'janela_vidro', ex = {}) { const [a, b, q] = this.dono(x, z, k, l); return this.p.janela(a, b, k, q, tipo, ex); }
  troca(x, z, k, l, tipo, n = 1, acab) { for (let i = 0; i < n; i++) { const [a, b, q] = this.dono(x + (l % 2 ? 0 : i), z + (l % 2 ? i : 0), k, l); this.p.parede(a, b, k, q, tipo, acab); } }
  vao(x, z, k, l, n = 1) { this.troca(x, z, k, l, 'vao', n); }
  /** Prédio na cota do aeroporto. */
  predio(tipo, nome, x, z, w, d, base, op = {}) { if (!this.p.dentro(x, z)) return null; this.o.tirar(x, z, w, d); return this.p.predio({ tipo, nome, x0: x, z0: z, x1: x + w, z1: z + d, base, pisos: 1, cobertura: 'laje', acab: 'branco_sujo', estado: 'saqueada', renda: 2, regiao: 'cerrado', frente: 3, ...op }); }
  /** Sombra de miudeza sorteada por posição: n coisas da lista espalhadas no retângulo. */
  espalhar(x, z, w, d, k, n, l, chave = 1) { const s = this.o.sorteio; for (let i = 0; i < n; i++) { const t = l[(s.n() * l.length) | 0]; this.por(t, x + ((s.n() * w) | 0), z + ((s.n() * d) | 0), k, (s.n() * 4) | 0, t === 'corpo' ? { estado: s.chance(0.5) ? 'podre' : 'gasto' } : undefined); } void chave; }
  horda(x, z, k, tam, ex = {}) { this.p.ponto('horda', x, z, k, { tam, ...ex }); }
}
void AREA;
