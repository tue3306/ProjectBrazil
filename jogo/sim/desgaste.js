// O mundo envelhece: asfalto racha e volta a ser terra, reboco solta, vidro cai, telhado cede, mato entra pela sala. E a chuva forte abre sulco nas ruas de terra da Chapada.
// Cada setor tem seus pontos sorteados pela semente e cada ponto tem o seu dia. Nada disso mexe na casa em que a pessoa mora nem acontece diante dela.
import { Sistema } from './sistema.js';
import { Sorteio, mistura } from '../core/sementes.js';
import { TAM, PISOS, ACAB, PAREDES, DX, DZ } from '../world/tabelas.js';

const VIA = new Set(['asfalto', 'asfalto_velho']), PASSEIO = new Set(['calcada', 'pedra_portuguesa', 'cimento', 'paralelepipedo']), TERRA = new Set(['terra_vermelha', 'terra']);
const PINTADA = new Set(['branco_sujo', 'azul_velho', 'amarelo_velho', 'verde_velho', 'rosa_velho', 'laranja_velho', 'vinho_velho', 'cal', 'cinza', 'azulejo_azul', 'azulejo_branco', 'pastilha'].map((n) => ACAB[n]));
const CASCA = new Set([ACAB.reboco_cru, ACAB.chapisco]), FECHA = PAREDES.map((p) => ['parede', 'janela', 'porta', 'cobogo'].includes(p.nome));
const num = (v, n = 0) => (Number.isFinite(v) && v >= 0 ? v : n);

export class Desgaste extends Sistema {
  constructor(sim) { super(sim); this.b = sim.dados['balance/mundo'].desgaste; /** "sx_sz" → dia até onde o tempo já passou naquele setor */ this.feito = {}; /** horas de chuva forte já caídas em cada macrorregião */ this.chuva = { planalto: 0, serra: 0, litoral: 0 }; /** "sx_sz" → sulcos já abertos */ this.sulcos = {}; this.pontos = new Map(); }
  get idade() { return Math.max(0, this.sim.tempo.dia - 1); }
  ligar() { const e = this.sim.eventos; e.em('setor:entrou', ({ setor }) => { if (!this.sim.carregando) this.passar(setor, true); }); e.em('setor:saindo', ({ setor }) => this.pontos.delete(`${setor.sx}_${setor.sz}`)); }
  minuto() { const c = this.sim.clima; for (const m in this.chuva) { const v = c.regioes[m].v.chuva; if (v > this.b.erosao.chuva_min) this.chuva[m] += v / 60; } }
  dia() { for (const s of [...this.sim.mundo.setores.values()]) this.passar(s, false); }
  passar(setor, escondido) { const c = `${setor.sx}_${setor.sz}`; this.#envelhecer(setor, c, escondido); this.#erodir(setor, c, escondido); }
  /** Longe dos olhos e fora de toda base. */
  #livre(x, z, k, escondido) { const j = this.sim.jogador; return (escondido || !j || Math.hypot(x - j.x, z - j.z) > this.b.longe_m) && !this.sim.construcao.lar.em(x, z, k); }

  #sortear(setor, c) {
    let l = this.pontos.get(c); if (l) return l; const r = new Sorteio(mistura(this.sim.semente, 'desgaste', setor.sx, setor.sz)), b = this.b; l = []; const dia = (de) => de + Math.pow(r.n(), b.pressa) * (b.ate_dia - de);
    for (let i = 0; i < b.chao_por_setor; i++) l.push({ q: 'chao', d: dia(b.chao_dia), x: setor.x0 + r.inteiro(1, TAM - 2), z: setor.z0 + r.inteiro(1, TAM - 2), u: r.n() });
    for (const p of setor.predios) { const n = Math.min(b.por_predio, 1 + Math.round(((p.x1 - p.x0) * (p.z1 - p.z0)) / b.area_por_ponto)); for (let i = 0; i < n; i++) { const q = r.porPeso(b.pesos); l.push({ q, d: dia(b.dia[q]), p, x: r.inteiro(p.x0, p.x1 - 1), z: r.inteiro(p.z0, p.z1 - 1), k: r.inteiro(0, Math.max(0, (p.pisos || 1) - 1)), u: r.n() }); } }
    l.sort((a, q) => a.d - q.d); this.pontos.set(c, l); return l;
  }
  #envelhecer(setor, c, escondido) {
    const idade = this.idade, ja = this.feito[c] ?? 0; if (idade <= ja) return; this.feito[c] = idade; const m = this.sim.mundo;
    for (const a of this.#sortear(setor, c)) { if (a.d <= ja) continue; if (a.d > idade) break; const k = a.q === 'chao' || a.q === 'mato' ? 0 : a.q === 'telhado' ? Math.max(0, (a.p.pisos || 1) - 1) : a.k; if (this.#livre(a.x, a.z, k, escondido)) this[`_${a.q}`](m, a, k); }
  }
  #por(tipo, x, z, k, r) { const m = this.sim.mundo; if (!m.pronto(x, z) || Number.isNaN(m.altura(x, z, k)) || m.solido(x, z, k) || m.objetosEm(x, z, k).length) return false; m.por({ tipo, x, z, k, r }); return true; }
  /** Rua: trinca, depois buraco, depois a terra de volta com capim em cima. */
  _chao(m, a) {
    if (m.comodo(a.x, a.z, 0)) return; const p = PISOS[m.piso(a.x, a.z, 0)], r = Math.floor(a.u * 4); if (!VIA.has(p)) { if (PASSEIO.has(p)) this.#por(a.u < 0.5 ? 'rachadura' : a.u < 0.86 ? 'mato_rachadura' : 'arbusto', a.x, a.z, 0, r); return; }
    if (a.d < this.b.terra_dia || a.u < 0.45) { this.#por(a.u < 0.24 ? 'buraco_asfalto' : 'rachadura', a.x, a.z, 0, r); return; }
    const raio = 1 + a.u * 1.6; for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) { const x = a.x + u, z = a.z + v; if (Math.hypot(u, v * (1.4 - a.u)) > raio || !m.pronto(x, z) || !VIA.has(PISOS[m.piso(x, z, 0)])) continue; m.mudarCelula(x, z, 0, { piso: PISOS.indexOf((u + v) & 1 ? 'grama_seca' : 'terra') }); if (((u * 7 + v * 5) & 3) === 0) this.#por((u ^ v) & 1 ? 'capim' : 'mato_rachadura', x, z, 0, r); }
  }
  /** Reboco: um pano de parede solta da pintura para o chapisco e, na segunda vez, para o tijolo. */
  _reboco(m, a, k) {
    const { p } = a, deita = a.u < 0.5, z = a.u % 0.5 < 0.25 ? p.z0 : p.z1 - 1, x = a.u % 0.5 < 0.25 ? p.x0 : p.x1 - 1, n = 2 + Math.floor(a.u * 40) % 4; let caiu = 0;
    for (let i = 0; i < n; i++) { const X = deita ? a.x + i : x, Z = deita ? z : a.z + i; if (X >= p.x1 || Z >= p.z1 || !m.pronto(X, Z)) break; const s = m.setor(X, Z), c = s.camadas[k]; if (!c) return; const j = (Z - s.z0) * TAM + X - s.x0, v = c.acab[j], w = c.parede[j]; if (![0, 1, 2, 3].some((l) => FECHA[(w >> (l * 4)) & 15])) continue; const novo = PINTADA.has(v) ? (i & 1 ? ACAB.chapisco : ACAB.reboco_cru) : CASCA.has(v) ? ACAB.tijolo : 0; if (novo && novo !== v) { m.mudarCelula(X, Z, k, { acab: novo }); caiu++; } }
    if (caiu && k === 0) this.#por('entulho', deita ? a.x : x + (x === p.x0 ? -1 : 1), deita ? z + (z === p.z0 ? -1 : 1) : a.z, 0, 0) ;
  }
  /** Vidro: a janela mais perto do ponto perde a folha e deixa caco no chão. */
  _vidro(m, a, k) {
    let o = null, d = 6; for (const q of m.objetosPerto(a.x + 0.5, a.z + 0.5, 5, k)) { if (q.lado === undefined || q.quebrada || q.tabuas || !this.sim.dados.moveis[q.tipo].marcas?.includes('janela') || this.sim.dados.moveis[q.tipo].material !== 'vidro') continue; const e = Math.hypot(q.x - a.x, q.z - a.z); if (e < d) { d = e; o = q; } }
    if (!o) return; m.mudar(o, { quebrada: true }); if (!this.#por('vidro_quebrado', o.x, o.z, k, 0)) this.#por('vidro_quebrado', o.x + DX[o.lado], o.z + DZ[o.lado], k, 0);
  }
  /** Telhado: cede no cômodo de cima, joga entulho no chão e passa a pingar toda vez que chove. Laje só trinca e infiltra. */
  _telhado(m, a, k) { const c = m.comodo(a.x, a.z, k); if (!c || m.predio(a.x, a.z, k) === null) return; const laje = a.p.cobertura === 'laje', s = this.sim.ambiente.comodo(c); s.furo = Math.min(1, Math.max(s.furo, 0) + (laje ? 0.25 : 0.6)); s.visto = true; if (!laje) this.sim.eventos.emitir('telhado:mudou', { predio: a.p }); if (laje) { this.#por('mofo', a.x, a.z, k, 0); return; } this.#por('entulho', a.x, a.z, k, 0); this.#por('folhas_secas', a.x + 1, a.z, k, 1); }
  _mato(m, a) { if (!m.comodo(a.x, a.z, 0)) return; for (const [u, v] of [[0, 0], [1, 0], [0, 1]]) this.#por(a.u < 0.4 ? 'samambaia' : a.u < 0.8 ? 'mato_rachadura' : 'folhas_secas', a.x + u, a.z + v, 0, Math.floor(a.u * 4)); }
  _mofo(m, a, k) { if (m.comodo(a.x, a.z, k)) for (const [u, v] of [[0, 0], [1, 0], [0, 1], [-1, 0]]) this.#por('mofo', a.x + u, a.z + v, k, 0); }

  /** A água desce pela rua de terra e leva o chão: o sulco segue a queda do terreno e larga barro onde para. */
  #erodir(setor, c, escondido) {
    const b = this.b.erosao, m = this.sim.mundo, cx = setor.x0 + 64, cz = setor.z0 + 64; if (this.sim.mapa.regiaoEm(cx, cz) !== 'sol_da_chapada') return;
    const tem = Math.min(b.max_por_setor, Math.floor(this.chuva[this.sim.clima.macro(cx)] / b.horas_por_sulco)); let ja = this.sulcos[c] ?? 0; if (tem <= ja) return;
    const serve = (x, z) => x >= setor.x0 + 1 && z >= setor.z0 + 1 && x < setor.x0 + TAM - 1 && z < setor.z0 + TAM - 1 && TERRA.has(PISOS[m.piso(x, z, 0)]) && !m.comodo(x, z, 0) && !m.solido(x, z, 0) && this.#livre(x, z, 0, escondido);
    for (; ja < tem; ja++) {
      const r = new Sorteio(mistura(this.sim.semente, 'sulco', setor.sx, setor.sz, ja)); let x = 0, z = 0, achou = false; for (let t = 0; t < 40 && !achou; t++) { x = setor.x0 + r.inteiro(4, TAM - 5); z = setor.z0 + r.inteiro(4, TAM - 5); achou = PISOS[m.piso(x, z, 0)] === 'terra_vermelha' && serve(x, z); } if (!achou) continue;
      const visto = new Set(); let fim = null; for (let n = 0; n < b.comprimento; n++) {
        visto.add(`${x},${z}`); const h = m.altura(x, z, 0); let viz = Infinity, prox = null; for (let l = 0; l < 4; l++) { const X = x + DX[l], Z = z + DZ[l]; const q = m.altura(X, Z, 0); if (q < viz) viz = q; if (visto.has(`${X},${Z}`) || !serve(X, Z)) continue; const nota = q + r.n() * 0.06; if (!prox || nota < prox[2]) prox = [X, Z, nota]; }
        const fundo = Math.max(h - b.corte_m * (0.6 + 0.8 * r.n()), viz - b.fundo_m); if (fundo < h) m.mudarCelula(x, z, 0, { altura: fundo }); if (r.chance(0.1)) this.#por('pedra_pequena', x, z, 0, 0); fim = [x, z]; if (!prox) break; [x, z] = prox;
      }
      if (fim) for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) if (serve(fim[0] + u, fim[1] + v)) m.mudarCelula(fim[0] + u, fim[1] + v, 0, { piso: PISOS.indexOf('lama') });
    }
    this.sulcos[c] = ja;
  }
  salvar() { return { feito: this.feito, chuva: this.chuva, sulcos: this.sulcos }; }
  carregar(d) { const lista = (q) => Object.fromEntries(Object.entries(q || {}).filter(([, v]) => Number.isFinite(v) && v >= 0)); this.feito = lista(d?.feito); this.sulcos = lista(d?.sulcos); for (const m in this.chuva) this.chuva[m] = num(d?.chuva?.[m]); }
}
