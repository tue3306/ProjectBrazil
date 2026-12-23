// Jardim Nova Aurora: a favela de São Paulo, dos dois lados de um córrego. Mesmo algoritmo de ../favela.js, com forma própria: rua comprida em que passa carro, quadra funda, sobrado de tijolo colado, laje alta,
// comércio na rua principal e pouca viela, só na beira da água. O Morro sobe em escadaria, o Sol da Chapada se espalha no plano, o Alto da Pedreira faz terraço de pedra; aqui é quarteirão de tijolo.
import { C, planejar, erguerFavela, LIVRE, PASSO, RUA, CASA, MATO } from '../favela.js';
import { TAM, AREA, DX, DZ } from '../../tabelas.js';
import { onda, dado } from '../terreno.js';
import { vestirCaminhos, vestirQuintal, vestirLaje, espalharCenas, marcarCasa } from '../cenas.js';
import { naAurora, regiaoDaGaroa, noCorrego, encostaDaAurora } from '../garoa_traco.js';
const lim = (v, a, b) => (v < a ? a : v > b ? b : v), suave = (a, b, v) => { const t = lim((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const L = (nome, tipo, x0, z0, x1, z1, piso, mais = {}) => ({ nome, tipo, x0, z0, x1, z1, piso, y: Math.round(encostaDaAurora((x0 + x1) / 2, (z0 + z1) / 2) * 5) / 5, ...mais });
export const LARGOS = [L('Campo da Aurora', 'campo', 4296, 6462, 4334, 6488, 'terra'), L('Largo da Feira', 'feira', 4254, 6713, 4281, 6741, 'cimento'), L('Ponto Final', 'ponto', 4182, 6431, 4214, 6447, 'asfalto_velho'), L("Praça da Caixa d'Água", 'caixa', 4168, 6786, 4190, 6808, 'cimento')];
const nivelDaRua = (x, z) => { let h = encostaDaAurora(x, z); for (const l of LARGOS) { const e = Math.hypot(Math.max(l.x0 - x, 0, x - l.x1), Math.max(l.z0 - z, 0, z - l.z1)); if (e < 16) h = l.y + (h - l.y) * suave(0, 16, e); } return h; };
/** Curva pelos pontos, uma amostra a cada 4 m, na altura da encosta. */
function rua(nome, larg, calcada, pts) {
  const P = (i) => pts[lim(i, 0, pts.length - 1)], pontos = []; for (let i = 0; i < pts.length - 1; i++) { const a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2), n = Math.max(2, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / 4)); for (let k = 0; k < n + (i === pts.length - 2 ? 1 : 0); k++) { const t = k / n, t2 = t * t, t3 = t2 * t, f = (q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3), x = f(0), z = f(1); pontos.push({ x, z, y: nivelDaRua(x, z) }); } }
  return { nome, larg, calcada, pontos };
}
/** Onde as ruas de fora encostam na favela. O nível vai para data/vias.json. */
export const PORTAS = { norte: [4224, 6416], apitos: [4360, 6424] };
export const alturaDaPorta = (n) => nivelDaRua(...PORTAS[n]);
const RUAS = () => [
  rua('Rua Grande da Aurora', 7, 1.6, [PORTAS.norte, [4222, 6460], [4236, 6530], [4262, 6598], [4280, 6668], [4287, 6716], [4286, 6766], [4282, 6816], [4262, 6866]]),
  rua('Rua da Linha', 6, 1, [PORTAS.norte, [4300, 6440], [4362, 6462], [4430, 6500], [4470, 6556], [4476, 6640], [4478, 6724], [4474, 6776]]), rua('Rua do Campo', 6, 1, [[4222, 6460], [4290, 6500], [4352, 6540], [4412, 6588], [4476, 6640]]),
  rua('Rua das Lajes', 6, 1, [[4098, 6430], [4128, 6458], [4180, 6492], [4236, 6530], [4302, 6580], [4372, 6622], [4430, 6682], [4478, 6724]]), rua('Beira do Córrego', 5, 1, [[4040, 6468], [4106, 6514], [4190, 6556], [4262, 6598], [4344, 6656], [4404, 6720], [4474, 6776]]),
  rua('Rua da Caixa', 5.4, 1, [PORTAS.norte, [4160, 6422], [4098, 6430], [4040, 6468], [4030, 6506], [4040, 6546]]), rua('Travessa dos Apitos', 5.4, 1, [PORTAS.apitos, [4362, 6462], [4352, 6540], [4372, 6622], [4344, 6656], [4350, 6722], [4352, 6772]]),
  rua('Rua da Ponte Torta', 5, 1, [[4040, 6546], [4072, 6584], [4148, 6624], [4218, 6680], [4287, 6716], [4352, 6772], [4430, 6838]]), rua('Rua dos Pedreiros', 6, 1, [[4040, 6612], [4120, 6664], [4190, 6722], [4286, 6766], [4330, 6816], [4378, 6860]]),
  rua('Rua do Sobrado', 5.4, 1, [[4034, 6682], [4104, 6714], [4164, 6764], [4282, 6816], [4324, 6862]]), rua('Rua de Cima da Aurora', 5.4, 1, [[4054, 6744], [4098, 6768], [4150, 6816], [4202, 6846], [4262, 6866], [4324, 6862], [4378, 6860], [4430, 6838]]),
  rua('Rua do Fundo', 5, 1, [[4040, 6546], [4034, 6580], [4040, 6612], [4034, 6646], [4034, 6682], [4040, 6716], [4054, 6744]]), rua('Ladeira do Sobrado', 5, 1, [[4148, 6624], [4126, 6664], [4106, 6714], [4098, 6768]]),
];
const pixel = (x, z) => regiaoDaGaroa((x >> 2) * 4 + 2, (z >> 2) * 4 + 2) === 'garoa_periferia', MARGEM = 5.4;
const passos = (l) => l.map(([x, z]) => [x, z]), perto = (x, z) => (z < 6440 && x > 4204 && x < 4244) || (z < 6448 && x > 4340 && x < 4380);
const PLANO = {
  x0: 4000, z0: 6400, w: 512, d: 512, ruas: RUAS, largos: () => LARGOS.map((l) => ({ ...l })), escadas: () => [{ nome: 'Beco da Bica', tipo: C.BECO, larg: 2, pontos: passos([[4300, 6500], [4300, 6540], [4312, 6540], [4312, 6584]]) }, { nome: 'Beco do Varal', tipo: C.BECO, larg: 2, pontos: passos([[4230, 6730], [4230, 6760], [4216, 6760], [4216, 6790]]) }, { nome: 'Beco da Antena', tipo: C.BECO, larg: 2, pontos: passos([[4410, 6500], [4410, 6540], [4422, 6540], [4422, 6590]]) }],
  deitada: () => false, zona: (x, z) => { const d = noCorrego(x, z).d; return d < MARGEM || naAurora(x, z) > 0.965 ? 'mata' : d < 30 ? 'casas' : 'quadra'; }, natural: (x, z) => noCorrego(x, z).d < 3.4 || naAurora(x, z) > 0.98,
};
const planos = new WeakMap();
function plano(ctx, terreno) { let g = planos.get(ctx.mapas); if (!g) planos.set(ctx.mapas, (g = planejar({ ...PLANO, platos: MARCOS.filter((m) => m.plato), relevo: (x, z) => { const c = noCorrego(x, z); return c.d < 3.4 ? c.y - 0.4 : encostaDaAurora(x, z); }, dentro: pixel, ocupado: (x, z) => perto(x, z) && !!terreno.via(x, z) }))); return g; }

// ---- construções com nome --------------------------------------------------------------------------------------------
const M = (nome, tipo, x, z, w, d, mais = {}) => ({ nome, tipo, x, z, w, d, naRua: true, historia: mais.id ? `garoa.${mais.id}` : undefined, ...mais });
const MARCOS = [
  M('Associação do Jardim Nova Aurora', 'associacao', 4248, 6560, 12, 13, { id: 'associacao', acab: 'azul_velho', pisos: 2, estado: 'habitada', cena: 'assembleia' }), M('Escola Nova Aurora', 'escola', 4140, 6440, 26, 20, { id: 'escola_aurora', acab: 'amarelo_velho', pisos: 2 }), M('Posto de Saúde da Aurora', 'posto_saude', 4240, 6540, 13, 12, { id: 'posto', acab: 'branco_sujo', estado: 'saqueada' }),
  M('Mercadão do Tonho', 'mercadinho', 4232, 6500, 14, 14, { id: 'tonho', acab: 'amarelo_velho', pisos: 2, estado: 'saqueada' }), M('Padaria Pão da Garoa', 'padaria', 4226, 6476, 10, 12, { id: 'padaria', acab: 'azulejo_branco', pisos: 2 }), M('Material de Construção Levanta Laje', 'deposito_construcao', 4290, 6700, 14, 14, { id: 'levanta', acab: 'tijolo', pisos: 1 }),
  M('Lan House Conexão Aurora', 'lan_house', 4276, 6640, 8, 10, { id: 'lan', acab: 'verde_velho', pisos: 2 }), M('Salão Corte Certo', 'salao_beleza', 4288, 6740, 8, 9, { id: 'salao', acab: 'rosa_velho', pisos: 2 }), M('Igrejinha da Ladeira', 'igrejinha', 4110, 6700, 9, 12, { id: 'igrejinha', acab: 'cal', cobertura: 'telha', cena: 'velas' }),
  M('Creche Primeira Luz', 'creche', 4190, 6712, 12, 12, { id: 'creche', acab: 'rosa_velho', pisos: 1 }), M('Oficina do Cabeça', 'oficina', 4420, 6592, 14, 14, { id: 'cabeca', acab: 'reboco_cru', estado: 'saqueada' }), M('Bar Fim de Expediente', 'bar', 4360, 6530, 9, 11, { id: 'expediente', acab: 'vinho_velho', pisos: 2 }),
  M('Casa da Dona Neuza', 'casa_morro', 4080, 6592, 8, 10, { id: 'neuza', acab: 'tijolo', pisos: 2, cena: 'velas' }), M('Biblioteca da Laje', 'biblioteca', 4160, 6760, 12, 12, { id: 'biblioteca_laje', acab: 'tijolo', pisos: 2 }),
];
const ESTADOS = { abandonada: 50, saqueada: 26, mofada: 14, habitada: 7, queimada: 3 }, naGrande = (x, z) => Math.abs(x - (z < 6530 ? 4226 : z < 6716 ? 4236 + (z - 6530) * 0.27 : 4285)) < 24;
const CONTEUDO = {
  regiao: 'garoa_periferia', marcos: MARCOS, face: (x, z) => (noCorrego(x, z).d < 40 ? 0 : 3), pisoDoLargo: (x, z) => LARGOS.find((q) => x >= q.x0 && x < q.x1 && z >= q.z0 && z < q.z1)?.piso ?? 'cimento', agua: (x, z) => { const { d } = noCorrego(x, z); return d < 2.2 ? 'agua_rasa' : d < 3.2 ? 'lama' : d < MARGEM - 0.8 ? 'cimento' : null; },
  pisoDaRua: (x, z, n) => (n > 0.86 ? 'terra' : n > 0.6 ? 'asfalto' : 'asfalto_velho'), pisoDaCalcada: (x, z, n) => (n > 0.8 ? 'terra' : n > 0.4 ? 'cimento' : 'calcada'), pisoDoBeco: (x, z, n) => (n > 0.76 ? 'terra' : 'cimento'),
  lote: (etapa, x, z, s) => (etapa === 'rua' ? { wmin: 5, wmax: 10, w: s.inteiro(6, 8), dmin: 7, dmax: 16, d: s.inteiro(11, 15), recuo: 0 } : { wmin: 4, wmax: 9, w: s.inteiro(5, 7), dmin: 5, dmax: 12, d: s.inteiro(7, 11), recuo: 0 }),
  casa: (etapa, l, o) => {
    const { s } = o, estado = s.porPeso(ESTADOS), acab = s.porPeso({ tijolo: 20, bloco: 7, reboco_cru: 7, chapisco: 3, branco_sujo: 2, amarelo_velho: 1.2, azul_velho: 1.2, verde_velho: 0.8, rosa_velho: 0.8, azulejo_branco: 0.8 }), beira = noCorrego(l.x0, l.z0).d < 20, alto = naGrande(l.x0, l.z0);
    if (etapa === 'rua' && s.chance(alto ? 0.7 : 0.16)) return { tipo: s.porPeso({ loja: 5, bar: 3, mercadinho: 2, salao_beleza: 2, padaria: 1, farmacia: 1, lan_house: 1.2, oficina_moto: 1.4, restaurante: 1.4 }), pisos: s.inteiro(2, 3), cobertura: 'laje', acab, estado, renda: 1 };
    if (beira && s.chance(0.5)) return { tipo: 'barraco', pisos: 1, estado, renda: 0, recuo: 'terra' }; if (l.frente * l.fundos < 26 && s.chance(0.3)) return { tipo: 'barraco', pisos: 1, estado, renda: 0 }; return { tipo: 'casa_morro', pisos: +s.porPeso(etapa === 'rua' ? { 2: 46, 3: 40, 1: 12 } : { 1: 30, 2: 52, 3: 16 }), cobertura: s.chance(0.93) ? 'laje' : 'zinco', acab, estado, renda: 1 };
  },
  menor: (l) => (l.frente >= 4 && l.fundos >= 4 ? 'barraco' : null), erguer: {}, vestir: (o) => vestir(o),
};
export function gerar(a) { return erguerFavela({ ...a, plano: plano(a.ctx, a.terreno), conteudo: CONTEUDO }); }

// ---- vestir -----------------------------------------------------------------------------------------------------------
const PAPEIS = ['aviso_garoa', 'mutirao', 'procura_filho', 'vaga', 'cheia', 'baile', 'toque'].map((n) => `garoa.cartaz_${n}`), RISCOS = ['aurora', 'nome', 'seco', 'agua', 'janela'].map((n) => `garoa.risco_${n}`);
const CENAS = { velorio: 1.6, fuga: 3, corredor_de_sangue: 2.4, brinquedo_sozinho: 2, fila_da_agua: 2.4, barricada_rompida: 2.4, linha_de_latas: 2, partida_parada: 2, triagem: 1 }, NA_PAREDE = { planta_vaso: 5, vaso_lata: 5, cadeira_plastico: 6, botijao: 3, tambor: 3, balde_goteira: 7, caixote: 5, saco_lixo: 8, moto_depenada: 2, material_obra: 5, lixeira: 1, tapume: 2, medidores: 2, ar_velho: 1 };
function vestir(o) {
  const { q, est, s, casas } = o, caminhos = [], rua = [], fundos = [], mata = []; for (let i = 0; i < AREA; i++) { const v = est[i]; if (v === CASA || !q.meu[i]) continue; const x = q.x0 + (i % TAM), z = q.z0 + ((i / TAM) | 0); if (v === RUA) rua.push([x, z]); else if (v === PASSO || v === 6) caminhos.push([x, z]); else if (v === LIVRE) fundos.push([x, z]); else if (v === MATO) mata.push([x, z]); }
  for (const l of LARGOS) if (l.x1 > q.x0 && l.z1 > q.z0 && l.x0 < q.x0 + TAM && l.z0 < q.z0 + TAM) LARGO[l.tipo](q, l, s); for (const c of casas) if (c.marco?.cena) cenaDoMarco(q, s, c);
  pontes(o, rua); lombadas(o); dezCenas(q); naRua(o); margem(o, mata); const passa = (x, z) => { const i = q.i(x, z); return i >= 0 && (est[i] === PASSO || est[i] === RUA) && !q.dentroDeCasa(x, z) && q.ocupado(x, z) < 2; };
  const soltos = [...caminhos, ...rua].filter(([x, z]) => !q.dentroDeCasa(x, z)); if (soltos.length > 80) espalharCenas(q, { celulas: soltos, passa }, 6, CENAS); for (const p of q.portas) { if (p.k !== 0 || !s.chance(0.14)) continue; if (q.dentroDeCasa(p.x, p.z) && !q.dentroDeCasa(p.x + DX[p.lado], p.z + DZ[p.lado])) marcarCasa(q, p, s.um(['x', 'arrombada', 'bilhete'])); }
  casas.forEach((c, n) => { if (!c.teto) return; for (const k in o.tetos) { const cel = []; for (let z = c.z0; z < c.z0 + c.d; z++) for (let x = c.x0; x < c.x0 + c.w; x++) if (o.tetos[k][q.i(x, z)] === n + 1) cel.push([x, z]); if (cel.length > 5) vestirLaje(q, cel, +k, { pobre: true }); } }); vestirQuintal(q, fundos.filter(([x, z]) => !q.dentroDeCasa(x, z)), { densidade: 0.9 });
  vestirCaminhos(q, soltos, { densidade: 0.62, papeis: PAPEIS, grafites: RISCOS, moveisDeParede: NA_PAREDE }); for (const c of casas) if (c.p.estado === 'mofada' && s.chance(0.5)) q.ponto('ninho', c.x0 + c.w / 2, c.z0 + c.d / 2, 0, { quantos: s.inteiro(1, 4), umido: true }); if (rua.length > 300) { const [x, z] = s.um(rua); q.ponto('horda', x, z, 0, { quantos: s.inteiro(6, 11) }); }
}
function cenaDoMarco(q, s, c) { const e = [c.px, c.pz]; if (c.marco.cena === 'velas') for (let n = 0; n < 8; n++) q.por('vela_acesa', e[0] + s.inteiro(-3, 3), e[1] + s.inteiro(0, 3), 0, 0, { ligado: s.chance(0.3) }, { sobre: true }); else q.espalhar(e[0], e[1], 0, 4, [['cadeira_plastico', 6], ['mesa_plastico', 1], ['tambor_fogo', 1]]); }
/** Ponte de concreto: guarda-corpo onde a rua passa por cima da calha. */
function pontes(o, rua) { const { q, est } = o; for (const [x, z] of rua) { if (noCorrego(x + 0.5, z + 0.5).d > 6.4) continue; for (let l = 0; l < 4; l++) { const i = q.i(x + DX[l], z + DZ[l]); if (i >= 0 && est[i] === MATO) q.planta.parede(x, z, 0, l, 'guarda_corpo', 'concreto'); } } }
/** Beira da calha: grade furada, mato na trinca, o que a cheia trouxe e deixou preso. */
function margem(o, cel) {
  const { q, s } = o; for (const [x, z] of cel) { const { d } = noCorrego(x + 0.5, z + 0.5), v = s.n(); if (d < 3.4) { if (v < 0.13) q.por(s.porPeso({ lixo_solto: 7, pneu_solto: 4, garrafas_vazias: 4, taboa: 3, tronco: 0.8, sofa: 0.8, entulho: 4, roupa_espalhada: 3, corpo: 0.7, carrinho_mercado: 1.4, colchao: 1, tambor: 1.6, corpo_animal: 0.6 }), x, z, 0, s.inteiro(0, 3)); } else if (d < MARGEM) { if (v < 0.1) q.por(s.porPeso({ capim: 8, bananeira: 2, saco_lixo: 4, entulho: 3, placa_aviso: 0.2, cano_parede: 0.4 }), x, z); }
    else if (v < 0.05) q.por(s.porPeso({ arvore_copa: 5, bananeira: 4, mangueira: 1, arvore_seca: 2, bambu: 2 }), x, z); else if (v < 0.2) q.por(s.porPeso({ capim: 9, arbusto: 5, entulho: 3, lixo_solto: 3, saco_lixo: 2, folhas_secas: 3 }), x, z, 0, s.inteiro(0, 3)); }
}
/** Poste torto com o fio de todo mundo, carro encostado, moto, faixa do mutirão. */
function naRua(o) {
  const { q, P, s } = o; let andado = 0, ultimo = -99; for (const r of P.ruas) for (let i = 1; i < r.pontos.length; i++) {
    const a = r.pontos[i - 1], b = r.pontos[i], ang = Math.atan2(b.x - a.x, b.z - a.z), nx = Math.cos(ang), nz = -Math.sin(ang), m = r.larg / 2; andado += Math.hypot(b.x - a.x, b.z - a.z); if (!q.dono(Math.floor(b.x), Math.floor(b.z))) continue;
    if (andado - ultimo > 22) for (const d of [m + 0.4, -m - 0.4, m + 0.9, -m - 0.9]) if (q.por('poste', Math.floor(b.x + nx * d), Math.floor(b.z + nz * d))) { ultimo = andado; if (s.chance(0.6)) q.por('gato_luz', Math.floor(b.x + nx * d), Math.floor(b.z + nz * d), 0, 0, {}, { sobre: true }); break; }
    if (s.chance(0.17)) { const d = s.um([-1, 1]) * (m - 1.1); q.veiculo(s.porPeso({ hatch: 7, sedan: 3, moto: 6, van: 1.4, perua: 1.4, picape: 1.4, bicicleta: 1.6 }), b.x + nx * d, b.z + nz * d, ang + (d > 0 ? Math.PI : 0), s.porPeso({ abandonado: 6, batido: 2, depenado: 3, queimado: 1 })); }
    if (s.chance(0.1)) q.por(s.um(['faixa_pano', 'bandeirola']), Math.floor(b.x), Math.floor(b.z), 0, Math.abs(Math.sin(ang)) > 0.7 ? 1 : 0, { rasgada: true }, { sobre: true }); if (s.chance(0.3)) q.por(s.um(['lixo_solto', 'poca_sangue', 'mato_rachadura', 'roupa_espalhada', 'vidro_quebrado', 'papelao', 'tampa_bueiro']), Math.floor(b.x), Math.floor(b.z), 0, s.inteiro(0, 3), {}, { sobre: true });
  }
}
const LOMBADAS = [[4224, 6440, 'z'], [4244, 6556, 'z'], [4287, 6748, 'z'], [4150, 6474, 'x'], [4362, 6446, 'z'], [4120, 6710, 'x'], [4196, 6726, 'x'], [4314, 6512, 'x']];
/** Quebra-molas: escola, creche, praça e as duas entradas. */
function lombadas(o) { const { q, est } = o; for (const [x, z, eixo] of LOMBADAS) for (let v = -7; v <= 7; v++) { const a = eixo === 'x' ? x : x + v, b = eixo === 'x' ? z + v : z, i = q.i(a, b); if (i >= 0 && est[i] === RUA) q.por('lombada', a, b, 0, eixo === 'x' ? 0 : 1, { variante: v & 1 }, { sobre: true }); } }
const LARGO = {
  campo(q, l, s) { const cz = ((l.z0 + l.z1) >> 1) - 2; q.por('trave', l.x0 + 1, cz); q.por('trave', l.x1 - 2, cz, 0, 2); q.espalhar(l.x0 + 18, cz, 0, 12, [['capim', 5], ['garrafas_vazias', 4], ['sapato_perdido', 3], ['corpo', 3], ['poca_sangue', 4], ['banco_praca', 2]]); q.ponto('descoberta', l.x0 + 18, cz, 0, { nome: l.nome, textoId: 'garoa.campo' }); q.ponto('horda', l.x0 + 20, cz + 3, 0, { quantos: s.inteiro(5, 9) }); },
  feira(q, l, s) { for (let z = l.z0 + 3; z < l.z1 - 3; z += 6) for (let x = l.x0 + 2; x < l.x1 - 3; x += 4) if (s.chance(0.74)) { q.por('barraca_feira', x, z, 0, 0, { lona: s.um(['azul', 'amarela', 'rasgada', 'verde']), quebrada: s.chance(0.3) }); if (s.chance(0.6)) q.por(s.um(['caixote', 'balde_goteira', 'saco_lixo', 'poca_sangue', 'caixa_papelao']), x + 2, z + 2, 0, s.inteiro(0, 3)); } q.ponto('descoberta', l.x0 + 13, l.z0 + 14, 0, { nome: l.nome, textoId: 'garoa.feira' }); q.ponto('horda', l.x0 + 13, l.z0 + 12, 0, { quantos: s.inteiro(6, 10) }); },
  ponto(q, l, s) { q.veiculo('onibus', l.x0 + 9, l.z0 + 4, Math.PI / 2, 'abandonado'); q.veiculo('onibus', l.x0 + 23, l.z0 + 11, Math.PI / 2, 'queimado'); q.por('placa_onibus', l.x0 + 14, l.z1 - 2); q.espalhar(l.x0 + 16, l.z0 + 8, 0, 7, [['mala_aberta', 3], ['mochila_largada', 4], ['sapato_perdido', 3], ['corpo', 2], ['banco_praca', 2]]); q.ponto('descoberta', l.x0 + 16, l.z0 + 9, 0, { nome: l.nome, textoId: 'garoa.ponto' }); void s; },
  caixa(q, l, s) { q.por('caixa_dagua', l.x0 + 10, l.z0 + 9); q.por('caixa_dagua', l.x0 + 13, l.z0 + 9); for (const [a, b, r] of [[3, 3, 1], [17, 3, 3], [3, 16, 1], [17, 16, 3]]) q.por('banco_praca', l.x0 + a, l.z0 + b, 0, r); for (const [a, b] of [[2, 10], [19, 10], [10, 2], [10, 19]]) q.por('arvore_copa', l.x0 + a, l.z0 + b); q.espalhar(l.x0 + 10, l.z0 + 14, 0, 6, [['balde_goteira', 6], ['tambor', 3], ['brinquedo_praca', 1], ['corpo', 1]]); q.ponto('descoberta', l.x0 + 10, l.z0 + 14, 0, { nome: l.nome, textoId: 'garoa.caixa' }); void s; },
};
const linha = (tipo, n, dx, dz, r = 0, ex) => Array.from({ length: n }, (_, i) => [tipo, Math.round(i * dx), Math.round(i * dz), r, ex]);
/** Cinco cenas da favela contadas só por objetos. As outras cinco são do centro e do metrô. */
const CINCO = [
  /* fila do botijão que nunca chegou */ [4230, 6486, ...linha('botijao', 8, 0, 1.4), ['cadeira_plastico', 1, 2, 3], ['bilhete', 1, 0, 0, { textoId: 'garoa.bilhete_gas' }]], /* a laje do mutirão ficou no meio: massa seca no carrinho */ [4300, 6776, ['carrinho_mao', 0, 0, 0], ...linha('material_obra', 4, 1, 1), ['vergalhoes', 2, -1, 0], ['panela_fogo', -2, 2, 0], ...linha('cadeira_plastico', 3, 1, 0, 2).map((c) => [c[0], c[1] - 3, 4, 2])],
  /* saco de areia contra a cheia, com a marca da água na porta */ [4252, 6622, ...linha('sacos_areia', 7, 1, 0.6), ['sofa', 3, -2, 0], ['televisao', 5, -2, 0], ['colchao', 0, -3, 0]], /* berço, carrinho e mochila na calçada: iam sair de moto */ [4366, 6582, ['moto_depenada', 0, 0, 0], ['mochila_largada', 1, 1, 0], ['boneca_pano', 2, 0, 0], ['mala_aberta', -1, 1, 1], ['poca_sangue', 2, 2, 0], ['marca_arrasto', 2, 4, 0]],
  /* a rede da pelada virou barreira na rua */ [4092, 6518, ...linha('cadeira_plastico', 4, 0, 1.6), ['tambor_fogo', 1, 2, 0], ['barricada_tabuas', 1, 0, 1], ['barricada_tabuas', 1, 4, 1], ['corpo', 3, 1, 1, { sangue: 0.8, estado: 'gasto' }]],
];
function dezCenas(q) { for (const [x, z, ...l] of CINCO) for (const [t, dx, dz, r = 0, ex = {}] of l) q.por(t, x + dx, z + dz, 0, r, ex, { sobre: true }); }
void onda; void dado;
