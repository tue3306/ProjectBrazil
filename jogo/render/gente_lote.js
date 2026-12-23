// Palco dos bonecos: guarda ossos e dados de cada corpo em textura e junta peças iguais numa chamada de desenho só.
import * as T from '/assets/three/three.module.js';
import { N_OSSOS } from './gente_ossos.js';
import { PECAS_CORPO } from './corpos.js';
import { PECAS_CABELO } from './gente_cabelos.js';
import { PECAS_ROUPA } from './roupas.js';
import { LARG_OSSOS, LARG_DADOS, uniformesGente, materiaisGente, CHEIO } from './gente_material.js'; import { MORTE, MARCA } from './mortos_pintura.js';
/** Tudo o que um corpo pode vestir ou ser. nome → (nível) → geometria */
export const PECAS = { ...PECAS_CORPO, ...PECAS_CABELO, ...PECAS_ROUPA };
const geos = new Map();
/** Geometria pronta de uma peça num nível (0 de perto, 1 de jogo, 2 multidão). Vale para todos os palcos. */
export function geometriaDa(nome, nivel) { if (nivel === 2 && nome.startsWith('cabeca_')) nome = 'cabeca'; /* na multidão todo rosto é o mesmo */ const ch = `${nome}@${nivel}`; let g = geos.get(ch); if (g === undefined) { const f = PECAS[nome]; g = f ? f(nivel) : null; geos.set(ch, g); } return g; }
/** Peça nova em tempo de jogo: item na mão, por exemplo. f(nível) devolve geometria com osso e pinta. */
export const registrarPeca = (nome, f) => { if (!PECAS[nome]) PECAS[nome] = f; };
const POR = 15;   // números por peça desenhada: corpo, cor A, cor B, pintura, folga de camada (gente_camadas.js)
const SEM_FOLGA = [0, 0, 0, 0];
class Lote {
  constructor(palco, nome, nivel, base) {
    this.nome = nome; this.nivel = nivel; this.base = base; this.cheio = false; this.tri = base.index.count / 3; this.n = 0; this.vagas = 0; const g = new T.InstancedBufferGeometry(); for (const [k, a] of Object.entries(base.attributes)) g.setAttribute(k, a); g.setIndex(base.index); g.instanceCount = 0; this.geo = g; this.caber(8);
    const m = new T.Mesh(g, palco.mat.daPeca(base)); m.frustumCulled = false; m.castShadow = palco.sombra; m.receiveShadow = true; m.customDepthMaterial = palco.mat.sombra; m.customDistanceMaterial = palco.mat.ponto; m.matrixAutoUpdate = false; m.name = `gente:${nome}@${nivel}`; m.visible = false; this.malha = m; palco.grupo.add(m); m.renderOrder = 1; const a = new T.Mesh(g, palco.mat.atras); a.frustumCulled = false; a.matrixAutoUpdate = false; a.name = 'gente:atras'; a.renderOrder = 0.5; a.visible = false; this.vulto = a; palco.grupo.add(a);
  }
  caber(n) { if (n <= this.vagas) return; let v = Math.max(8, this.vagas); while (v < n) v *= 2; const a = new Float32Array(v * POR); if (this.dados) a.set(this.dados); this.dados = a; this.vagas = v; const b = new T.InstancedInterleavedBuffer(a, POR, 1); b.setUsage(T.DynamicDrawUsage); this.buf = b; const g = this.geo; if (g.attributes.iCorpo) { g.dispose(); } g.setAttribute('iCorpo', new T.InterleavedBufferAttribute(b, 1, 0)); g.setAttribute('iCorA', new T.InterleavedBufferAttribute(b, 3, 1)); g.setAttribute('iCorB', new T.InterleavedBufferAttribute(b, 3, 4)); g.setAttribute('iPeca', new T.InterleavedBufferAttribute(b, 4, 7)); g.setAttribute('iSolta', new T.InterleavedBufferAttribute(b, 4, 11)); }
}
const textura = (w, h) => { const t = new T.DataTexture(new Float32Array(w * h * 4), w, h, T.RGBAFormat, T.FloatType); t.minFilter = t.magFilter = T.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; };
const ORDEM_CORTE = ['gotas', 'cintura', 'canelas', 'pescoco', 'ombro', 'bracos', 'maos', 'cintura_roupa', 'rosto', 'perna_', 'pes', 'costas', 'pernas', 'casaco', 'barba', 'cabelo', 'tronco', 'braco_', 'corpo', 'cabeca'];
/** Peça (ou começo do nome) e, se houver, a roupa que precisa estar por cima dela. */
const ORDEM_PERTO = [['por_baixo'], ['perna_', 'pes'], ['costas'], ['pes'], ['canelas'], ['cintura'], ['cintura_roupa'], ['ombro'], ['maos'], ['bracos'], ['pernas'], ['costelas'], ['visceras'], ['perna_'], ['casaco'], ['tronco']];
export class Palco {
  constructor(raiz, { linhas = 64, visao = true, sombra = true } = {}) {
    this.raiz = raiz; this.sombra = sombra; this.grupo = new T.Group(); this.grupo.name = 'gente'; raiz.add(this.grupo); this.cap = linhas; this.tOssos = textura(LARG_OSSOS, linhas); this.tDados = textura(LARG_DADOS, linhas); this.uni = uniformesGente(this.tOssos, this.tDados); this.mat = materiaisGente(this.uni, { visao }); this.livres = []; for (let i = linhas - 1; i >= 0; i--) this.livres.push(i); this.donos = new Array(linhas).fill(null); this.lotes = new Map(); this.mudou = true; this.dadosSujos = true; this.ossosSujos = true; this.medidas = { corpos: 0, tri: 0, chamadas: 0 };
  }
  get ossos() { return this.tOssos.image.data; }
  get dados() { return this.tDados.image.data; }
  /** Reserva uma linha para um dono: { linha, nivel (-1 não desenha), pecas: [{ n, a, b, p, r (padrão true) }] } */
  entrar(dono) { if (!this.livres.length) this.#crescer(); const l = this.livres.pop(); this.donos[l] = dono; dono.linha = l; dono.nivel ??= -1; this.mudou = true; return l; }
  sair(dono) { if (this.donos[dono.linha] !== dono) return; this.donos[dono.linha] = null; this.livres.push(dono.linha); dono.linha = -1; this.mudou = true; }
  #crescer() { const v = this.cap * 2; const troca = (t, w) => { const n = textura(w, v); n.image.data.set(t.image.data); t.dispose(); return n; }; this.tOssos = troca(this.tOssos, LARG_OSSOS); this.tDados = troca(this.tDados, LARG_DADOS); this.uni.uOssos.value = this.tOssos; this.uni.uDados.value = this.tDados; for (let i = v - 1; i >= this.cap; i--) this.livres.push(i); this.donos.length = v; this.donos.fill(null, this.cap); this.cap = v; }
  por(linha, texel, a, b, c, d) { const o = (linha * LARG_DADOS + texel) * 4, m = this.dados; m[o] = a; m[o + 1] = b; m[o + 2] = c; m[o + 3] = d; this.dadosSujos = true; }
  /** Refaz as listas de peças quando alguém trocou de roupa, de nível ou sumiu, e manda as texturas. */
  enviar(tempo) {
    this.uni.uTempoG.value = tempo % 3600; if (this.ossosSujos) { this.tOssos.needsUpdate = true; this.ossosSujos = false; } const rever = this.dadosSujos || this.mudou || this.semCheio === CHEIO.pronto; if (this.dadosSujos) { this.tDados.needsUpdate = true; this.dadosSujos = false; } if (rever) { this.#listas(); this.#programas(); } }
  get temMarcado() { return !!this.marcados?.some(Boolean); }
  /** Peça que está em alguém que morreu ou queimou usa o programa cheio (gente_material.js); as outras, o leve. */
  #programas() {
    this.semCheio = !CHEIO.pronto; const m = this.dados, tem = (this.marcados ||= []); let algum = false; for (let i = 0; i < this.cap; i++) { const o = i * LARG_DADOS * 4, a = o + MORTE * 4, b = o + MARCA * 4; const q = !!this.donos[i] && (m[a] + m[a + 1] + m[a + 2] + m[a + 3] + m[b] + m[b + 2] + m[b + 3] > 0.01 || m[o + 85] > 0.01); tem[i] = q; if (q) algum = true; }
    for (const l of this.lotes.values()) { if (!l || (!algum && !l.cheio)) continue; let q = false; if (algum && CHEIO.pronto) for (let k = 0; k < l.n && !q; k++) q = tem[l.dados[k * POR]]; if (q !== l.cheio) { l.cheio = q; l.malha.material = this.mat.daPeca(l.base, q); } }
  }
  #listas() {
    if (!this.mudou) return; this.mudou = false; const L = this.lotes; for (const l of L.values()) l.n = 0; let corpos = 0;
    for (let i = 0; i < this.cap; i++) { const d = this.donos[i]; if (!d || d.nivel < 0) continue; corpos++; if (d.nivel === 0 && !d.pecas.perto) this.orcarPerto(d); for (const p of d.pecas) { let nv = Math.max(d.nivel, p.min || 0); if (p.ate !== undefined && nv > p.ate) continue; if (p.baixo && nv === 0) nv = 1; if (p.desce && nv === 1 && d.nivel === 1) nv = 2; const ch = p.ch?.[nv] ?? ((p.ch ??= [])[nv] = `${nv === 2 && p.n.startsWith('cabeca_') ? 'cabeca' : nv && p.n.startsWith('barba_') ? p.n.split('_', 2).join('_') : p.n}@${nv}`); let l = L.get(ch); if (l === undefined) { const g = geometriaDa(p.n, nv); l = g ? new Lote(this, p.n, nv, g) : null; L.set(ch, l); } if (!l) continue; l.caber(l.n + 1); const a = l.dados; let o = l.n++ * POR; a[o++] = i; a[o++] = p.a[0]; a[o++] = p.a[1]; a[o++] = p.a[2]; a[o++] = p.b[0]; a[o++] = p.b[1]; a[o++] = p.b[2]; a[o++] = p.p[0]; a[o++] = p.p[1]; a[o++] = p.p[2]; a[o++] = p.p[3]; const s = p.s || SEM_FOLGA; a[o++] = s[0]; a[o++] = s[1]; a[o++] = s[2]; a[o] = s[3]; } }
    let tri = 0, ch = 0; for (const l of L.values()) { if (!l) continue; l.geo.instanceCount = l.n; l.malha.visible = l.n > 0; if (l.n) { l.buf.clearUpdateRanges(); l.buf.addUpdateRange(0, l.n * POR); l.buf.needsUpdate = true; tri += l.tri * l.n; ch++; } } this.medidas.corpos = corpos; this.medidas.tri = tri; this.medidas.chamadas = ch;
  }
  /** Deixa uma peça de cada família pendurada na cena antes de haver gente: quem compilar a cena (compileAsync) já leva os programas dos corpos junto, e os da sombra deles (ponto: a de lâmpada). cheio: só os de quem morreu ou queimou. */
  aquecer({ ponto = false, cheio = false } = {}) {
    if (this.quente) return; this.quente = true; const pendura = (g, m) => { const o = new T.Mesh(g, m); o.visible = false; o.name = 'gente:mostruario'; this.grupo.add(o); };
    for (const n of ['tronco', 'cabeca', 'cabelo_curto', 'sueter', 'olhos']) { const g = geometriaDa(n, 1); if (cheio) { pendura(g, this.mat.daPeca(g, true)); continue; } const ch = `${n}@1`; if (!this.lotes.get(ch)) { const l = new Lote(this, n, 1, g); l.malha.visible = false; this.lotes.set(ch, l); } }
    if (cheio || !this.sombra) return; const g = geometriaDa('tronco', 1); for (const m of ponto ? [this.mat.sombra, this.mat.ponto] : [this.mat.sombra]) { m.side = T.BackSide; /* o lado que o mapa de sombra desenha */ pendura(g, m); }
  }
  /** Liga a silhueta de quem está tampado: só as peças que esta pessoa usa são desenhadas de novo. */
  silhueta(dono) { const eu = dono && dono.nivel >= 0 ? new Set(dono.pecas.flatMap((p) => Object.values(p.ch || {}))) : null; if (!eu && !this.riscado) return; this.riscado = !!eu; for (const [ch, l] of this.lotes) if (l) l.vulto.visible = !!eu && l.n > 0 && eu.has(ch); }
  triDe(d) { let t = 0; for (const p of d.pecas) { let nv = Math.max(d.nivel, p.min || 0); if (p.ate !== undefined && nv > p.ate) continue; if (p.baixo && nv === 0) nv = 1; if (p.desce && nv === 1 && d.nivel === 1) nv = 2; t += (geometriaDa(p.n, nv)?.index.count || 0) / 3; } return t; }
  /** Corpo carregado demais no nível do jogo: as peças menos notadas usam a malha simples até caber no teto. */
  /** De perto o corpo pode ter até 30.000: o que fica escondido ou longe do rosto usa a peça da distância de jogo. Só é feito quando o corpo chega perto. */
  orcarPerto(d, teto = 30000) { d.pecas.perto = true; const nv = d.nivel; d.nivel = 0; let t = this.triDe(d); const tem = (r) => d.pecas.some((p) => p.r === r); for (const [r, se] of ORDEM_PERTO) { if (t <= teto) break; if (se && !tem(se)) continue; for (const p of d.pecas) { if (p.baixo || p.min || !(p.r === r || p.n.startsWith(r))) continue; const a = geometriaDa(p.n, 0)?.index.count || 0, b = geometriaDa(p.n, 1)?.index.count || 0; if (b < a && b) { p.baixo = 1; t -= (a - b) / 3; } if (t <= teto) break; } } d.nivel = nv; return t; }
  orcar(d, teto = 5000) { const nv = d.nivel; d.nivel = 1; let t = this.triDe(d); for (const r of ORDEM_CORTE) { if (t <= teto) break; for (const p of d.pecas) { if (p.desce || p.min === 0 || !(p.r === r || p.n.startsWith(r))) continue; const a = geometriaDa(p.n, 1)?.index.count || 0, b = geometriaDa(p.n, 2)?.index.count || 0; if (b < a) { p.desce = 1; t -= (a - b) / 3; } if (t <= teto) break; } } d.nivel = nv; return t; }
  fechar() { for (const l of this.lotes.values()) if (l) { this.grupo.remove(l.malha, l.vulto); l.geo.dispose(); } this.lotes.clear(); this.tOssos.dispose(); this.tDados.dispose(); this.mat.soltar(); this.mat.sombra.dispose(); this.mat.ponto.dispose(); this.raiz.remove(this.grupo); }
}
export { N_OSSOS, LARG_OSSOS, LARG_DADOS, T };
