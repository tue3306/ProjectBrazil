// A beira do mapa 2 (sim/cordao.js): o que o gás deixou no chão. De longe para perto: capim que amarela, árvore seca, bicho morto, placa, fila de carro que tentou,
// barreira largada, corpos cobertos. Depois da linha a cidade e a estrada continuam, só que sem ninguém. Roda por último, com sorteio próprio: põe coisa nova no fim da lista e troca no lugar,
// sem mudar o número de nenhum objeto que o setor já tinha (mundo salvo guarda diferença por número).
import { TAM, PISO } from '../tabelas.js';
import { Sorteio, mistura } from '../../core/sementes.js';
import { degrauSuave } from '../../core/contas.js';
import { linhaDoMapa } from '../cordao_linha.js';
import { O, onda, dado } from './regioes/obra.js';

const VIVA = { ipe: 'arvore_seca', arvore_copa: 'arvore_seca', mangueira: 'arvore_seca', arvore_cerrado: 'arvore_seca', pequizeiro: 'arvore_seca', arbusto: 'folhas_secas', samambaia: 'folhas_secas', bananeira: 'folhas_secas', planta_vaso: null, capim: 'folhas_secas' };
const VERDE = new Set([PISO.grama, PISO.mato_alto]), SECO = new Set([PISO.grama, PISO.mato_alto, PISO.grama_seca]);
/** Pontos do mapa que não podem valer dentro do gás, com a menor folga que cada um aceita. O ponto fica na lista, calado, para não mexer na conta dos outros. */
const PEDE = { npc: 150, base: 150, inicio: 150, nascer: 60, bicho: 112, pesca: 60, ninho: 20, horda: 20, descoberta: 10, encontro: 0, historia: 0, cena: 0, lugar: 0 };
/** Onde fica cada cena de estrada: metros antes da linha (negativo: depois dela). */
const MARCOS = { volta: 330, aviso: 236, fila: 168, premio: 74, fim: 16, dentro: -34, fundo: -88 };

const guardadas = new WeakMap();
/** Onde cada via cruza cada marco, com o rumo de quem está saindo. */
function bocas(dados) {
  let l = guardadas.get(dados.vias); if (l) return l; l = []; const L = linhaDoMapa(dados);
  for (const [via, v] of Object.entries(dados.vias)) {
    if (!Array.isArray(v?.pontos) || v.tipo === 'trilho') continue; const P = v.pontos; let antes = null; for (let q = 0; q + 1 < P.length; q++) { const [ax, az] = P[q], [bx, bz] = P[q + 1], d = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(d / 2)), dx = (bx - ax) / d, dz = (bz - az) / d; if (!d) continue;
      for (let i = 0; i <= n; i++) { const x = ax + ((bx - ax) * i) / n, z = az + ((bz - az) * i) / n, f = L.folga(x, z); if (antes !== null && f !== antes) for (const [cena, alvo] of Object.entries(MARCOS)) if (antes >= alvo !== f >= alvo) { const s = f < antes ? 1 : -1; if (!l.some((b) => b.cena === cena && Math.hypot(b.x - x, b.z - z) < 110)) l.push({ via, cena, x, z, dx: dx * s, dz: dz * s, meia: (v.larg || 8) / 2, i: l.length }); } antes = f; } }
  } guardadas.set(dados.vias, l); return l;
}
/** Quarto de volta que mais se aproxima de olhar para (dx, dz). 0 = frente para o sul. */
const quarto = (dx, dz) => (Math.abs(dz) >= Math.abs(dx) ? (dz > 0 ? 0 : 2) : dx > 0 ? 3 : 1);

export function cordao(obra, base) {
  const { ctx, planta: p, x0, z0, s: setor } = obra, L = linhaDoMapa(ctx.dados), meio = L.folga(x0 + 64, z0 + 64); if (meio > MARCOS.volta + 180) return; const s = new Sorteio(mistura(base, 'cordao')); obra.sincronizar(); const f = (x, z) => L.folga(x, z);
  for (const q of setor.pontos) { const m = PEDE[q.tipo]; if (m !== undefined && f(q.x, q.z) < m) q.tipo = 'calado'; else if (q.tipo === 'veiculo' && q.estado === 'bom' && f(q.x, q.z) < 60) q.estado = 'abandonado'; }
  for (const q of setor.predios) if (q.estado === 'habitada' && f((q.x0 + q.x1) / 2, (q.z0 + q.z1) / 2) < 150) q.estado = 'abandonada';
  seca(obra, f, s); estradas(obra, ctx); placas(obra, L, ctx); mortos(obra, f, s); achado(obra, L, ctx);
}
/** O verde do chão some aos poucos, em manchas; a árvore perde a folha. */
function seca(obra, f, s) {
  const { c0, ocup, x0, z0, semente: sem } = obra; for (let b = 0; b < TAM; b += 4) for (let a = 0; a < TAM; a += 4) { const v = f(x0 + a + 2, z0 + b + 2); if (v > 290) continue; const amarela = degrauSuave(290, 60, v), pelada = degrauSuave(90, -70, v) * 0.8; for (let d = 0; d < 4; d++) for (let c = 0; c < 4; c++) { const i = (b + d) * TAM + a + c, oc = ocup[i]; if (oc === O.AGUA || oc === O.LOTE || oc === O.PISTA || oc === O.CALCADA || !SECO.has(c0.piso[i])) continue; const n = onda((x0 + a + c) / 11, (z0 + b + d) / 11, sem + 61); if (n < pelada) c0.piso[i] = PISO.terra; else if (VERDE.has(c0.piso[i]) && n < amarela * 1.05) c0.piso[i] = PISO.grama_seca; } }
  for (const o of obra.s.objetos) { if (o.k !== 0 || !(o.tipo in VIVA)) continue; const v = f(o.x, o.z); if (v < 300 && dado(o.x, o.z, sem + 62) < degrauSuave(300, 90, v)) { const novo = VIVA[o.tipo]; if (novo) o.tipo = novo; } }
}
/** Placa de quem ficou e avisou: uma volta larga e outra perto de onde o ar arde. */
function placas(obra, L, ctx) {
  const fila = (alvo, passo, texto) => { const { x0, z0 } = obra; for (let b = Math.floor(z0 / passo) - 1; b * passo < z0 + TAM + passo; b++) for (let a = Math.floor(x0 / passo) - 1; a * passo < x0 + TAM + passo; a++) {
    const s = new Sorteio(mistura(String(ctx.semente), 'placa_beira', alvo, a, b)); let x = (a + 0.5) * passo, z = (b + 0.5) * passo; if (Math.abs(L.folga(x, z) - alvo) > passo * 0.5) continue; const d = { x: 0, z: 0 }; for (let i = 0; i < 4; i++) { L.paraDentro(x, z, d); const m = alvo - L.folga(x, z); x += d.x * m; z += d.z * m; } L.paraDentro(x, z, d); if (s.chance(0.25)) continue;
    const X = Math.floor(x + s.entre(-3, 3)), Z = Math.floor(z + s.entre(-3, 3)); obra.largar('placa_aviso', X, Z, quarto(d.x, d.z), { textoId: texto }); if (s.chance(0.3)) obra.largar(s.um(['cruz_madeira', 'sapato_perdido', 'garrafas_vazias', 'mochila_largada']), X + s.inteiro(-3, 3), Z + s.inteiro(-3, 3), s.inteiro(0, 3)); } };
  fila(238, 96, 'cordao.placa.longe'); fila(122, 52, 'cordao.placa.perto');
}
/** Bicho de cada banda do mapa (planalto, serra, litoral): [espécie, pelo]. Morreram de uma vez, há uns dias; mosca nenhuma quis. */
const BICHO = [[['vaca', '#d9d2c4'], ['vaca', '#5b3a24'], ['cavalo', '#6a452a'], ['capivara', '#7a5232'], ['tatu', '#7a6a55'], ['seriema', '#8f8574'], ['cachorro_caramelo', '#b98a4e'], ['cabra', '#cfc6b4']], [['capivara', '#6a452a'], ['tatu', '#695b4a'], ['mico', '#5a4a3a'], ['cachorro_caramelo', '#b98a4e'], ['cabra', '#cfc6b4'], ['galinha', '#a5673a'], ['porco', '#c79a86']], [['urubu', '#1e1b1c'], ['garca', '#e8e4da'], ['cachorro_preto', '#1f1c1a'], ['gato', '#8a7a64'], ['capivara', '#8b6240'], ['urubu', '#141314']]];
function carcaca(obra, x, z, g, s) { const [especie, pelagem] = s.um(BICHO[x < 2050 ? 0 : x < 4150 ? 1 : 2]); return obra.largar('corpo_animal', x, z, g, { especie, pelagem, porte: +s.entre(0.75, 1).toFixed(2), ang: +s.entre(0, 6.283).toFixed(2), morreu: -s.inteiro(1500, 4600), causa: 'gas', magro: 0.3 }); }
/** Bicho que chegou perto demais, e gente também. */
function mortos(obra, f, s) {
  const P = 8; for (let b = 0; b < TAM; b += P) for (let a = 0; a < TAM; a += P) { const x = obra.x0 + a + s.inteiro(0, P - 1), z = obra.z0 + b + s.inteiro(0, P - 1), r = s.n(), q = s.n(), g = s.inteiro(0, 3), v = f(x, z); if (v > 300 || v < -170) continue; const d = v > 0 ? degrauSuave(300, 20, v) * 0.13 : 0.1 * degrauSuave(-170, -20, v); if (r > d) continue;
    if (v > 90) { if (q < 0.62) carcaca(obra, x, z, g, s); else obra.largar(q < 0.88 ? 'ossada' : 'pedra_pequena', x, z, g); continue; } if (q < 0.42) carcaca(obra, x, z, g, s); else if (q < 0.62) obra.largar('corpo', x, z, g, { estado: s.um(['gasto', 'podre']) }); else if (q < 0.74) obra.largar(s.um(['mala_aberta', 'mochila_largada', 'sapato_perdido', 'roupa_espalhada']), x, z, g); else obra.largar(s.um(['ossada', 'tronco', 'arvore_seca', 'pedra_grande']), x, z, g); }
}
/** Poucas e longe uma da outra: alguém que quase conseguiu, com o que levava. */
function achado(obra, L, ctx) {
  const passo = 460, { x0, z0 } = obra; for (let b = Math.floor(z0 / passo) - 1; b * passo < z0 + TAM + passo; b++) for (let a = Math.floor(x0 / passo) - 1; a * passo < x0 + TAM + passo; a++) {
    const s = new Sorteio(mistura(String(ctx.semente), 'quase', a, b)); let x = (a + s.entre(0.2, 0.8)) * passo, z = (b + s.entre(0.2, 0.8)) * passo; if (Math.abs(L.folga(x, z) - 55) > passo * 0.5) continue; const d = { x: 0, z: 0 }, alvo = s.entre(38, 74); for (let i = 0; i < 6; i++) { L.paraDentro(x, z, d); const m = alvo - L.folga(x, z); x += d.x * m; z += d.z * m; } const X = Math.floor(x), Z = Math.floor(z);
    const qual = s.um(['quase', 'enfermeira', 'lavrador', 'familia', 'outro_lado', 'quase']), g = s.inteiro(0, 3); obra.largar('corpo_coberto', X, Z, g, { coberto: true }); obra.largar('mochila_largada', X + 2, Z + 1, g); obra.largar('bilhete', X + 2, Z - 1, g, { textoId: `cordao.bilhete.${qual}` }); obra.largar('sapato_perdido', X - 2, Z + 2, g); obra.largar(s.um(['cruz_madeira', 'vela_acesa', 'boneca_pano']), X - 1, Z - 2, g);
    coisa(obra, s.um([['mascara_pff2'], ['antibiotico', 2], ['kit_primeiros'], ['mascara_carvao'], ['racao', 2]]), X + 1, Z + 2, s);
  }
}
function coisa(obra, [tipo, qtd = 1, extra], x, z, s) { const cond = +s.entre(0.55, 0.95).toFixed(2), dx = +s.entre(-0.3, 0.3).toFixed(2), dz = +s.entre(-0.3, 0.3).toFixed(2); if (!obra.ctx.dados.itens[tipo]) return; const o = obra.largar('item_chao', x, z, 0, { item: { id: '', tipo, qtd, cond, nasc: 0, umid: 0, ...extra }, dx, dz }); if (o) o.item.id = `g${o.id}`; }

// ---- as estradas que saem do mapa --------------------------------------------------------------------------------
function estradas(obra, ctx) { const { x0, z0 } = obra; for (const b of bocas(ctx.dados)) { if (b.x < x0 - 46 || b.z < z0 - 46 || b.x > x0 + TAM + 46 || b.z > z0 + TAM + 46) continue; const s = new Sorteio(mistura(String(ctx.semente), 'estrada_beira', b.via, b.cena, Math.round(b.x), Math.round(b.z))); CENAS[b.cena](new Quadro(obra, b), s, b); } }
/** Mesa da cena: u anda para fora, v atravessa a pista. Cada setor desenha a cena inteira e fica só com o que cai nele. */
class Quadro {
  constructor(obra, b) { this.obra = obra; this.b = b; this.m = b.meia; this.fora = Math.atan2(b.dx, b.dz); this.rFora = quarto(b.dx, b.dz); this.rDentro = (this.rFora + 2) % 4; this.rLado = (this.rFora + 1) % 4; }
  em(u, v) { const { b } = this; return [b.x + b.dx * u + b.dz * v, b.z + b.dz * u - b.dx * v]; }
  por(tipo, u, v, r = this.rDentro, extra) { const [x, z] = this.em(u, v); return this.obra.largar(tipo, Math.floor(x), Math.floor(z), r, extra); }
  carro(modelo, u, v, giro = 0, estado = 'abandonado', extra) { const [x, z] = this.em(u, v); return this.obra.carro(modelo, x, z, this.fora + giro, estado, extra); }
  coisa(l, u, v, s) { const [x, z] = this.em(u, v); coisa(this.obra, l, Math.floor(x), Math.floor(z), s); }
}
const POPULAR = ['hatch', 'sedan', 'perua', 'picape', 'van', 'hatch', 'sedan'];
const CENAS = {
  // o primeiro aviso, ainda com ar bom: quem deu meia-volta
  volta(q, s) { q.por('placa_aviso', 0, q.m + 2, q.rDentro, { textoId: 'cordao.placa.longe' }); q.por('placa_aviso', 14, -q.m - 2, q.rDentro, { textoId: 'cordao.placa.longe' }); q.carro(s.um(POPULAR), 5, -q.m * 0.45, Math.PI * 0.72); q.por('garrafas_vazias', 3, q.m + 1); q.por('cartaz', -3, q.m + 2, q.rDentro, { textoId: 'cordao.cartaz.povo' }); for (let i = 0; i < 5; i++) q.por(s.um(['garrafas_vazias', 'lixo_solto', 'jornal_velho', 'sapato_perdido']), s.entre(-12, 14), s.entre(-q.m, q.m), s.inteiro(0, 3)); },
  // barreira largada: passa-se por um lado, de propósito
  aviso(q, s) {
    const m = q.m; for (let v = -m + 0.5; v < m * 0.35; v += 2.2) q.por(s.chance(0.7) ? 'barreira_concreto' : 'cavalete_farpado', 0, v, q.rFora); for (let v = -m; v <= m; v += 1.6) q.por('cone', -7 - s.inteiro(0, 1), v); q.por('placa_aviso', -5, m + 2, q.rDentro, { textoId: 'cordao.placa.longe' }); q.por('placa_aviso', -5, -m - 2, q.rDentro, { textoId: 'cordao.placa.longe' }); q.por('holofote', 2, m + 2); q.por('holofote', 2, -m - 2); for (let i = 0; i < 4; i++) q.por('sacos_areia', 3, m * 0.4 + 1 + i, q.rFora);
    q.por('cartaz', -2, -m - 3, q.rDentro, { textoId: 'cordao.cartaz.ordem' }); q.por('bilhete', 4, -m * 0.5, 0, { textoId: 'cordao.bilhete.soldado' }); q.por('corpo_coberto', 6, -m - 2, q.rLado, { coberto: true }); q.carro('viatura', 8, -m * 0.4, 1.2); q.por('sirene', 5, m + 3); for (let i = 0; i < 6; i++) { const [especie, pelagem] = s.um([['urubu', '#1e1b1c'], ['cachorro_caramelo', '#b98a4e'], ['urubu', '#141314'], ['cavalo', '#6a452a']]); q.por('corpo_animal', s.entre(6, 26), s.entre(-m - 6, m + 6), s.inteiro(0, 3), { especie, pelagem, morreu: -s.inteiro(1500, 4600), ang: +s.entre(0, 6.28).toFixed(2), causa: 'gas' }); }
  },
  // a fila de quem foi embora de carro
  fila(q, s) {
    const m = q.m, meia = m * 0.48; for (let i = 0; i < 6; i++) { const lado = i % 2 ? 1 : -1; if (s.chance(0.12)) continue; q.carro(s.um(POPULAR), -18 + i * 6.5 + s.entre(-0.7, 0.7), meia * lado, s.entre(-0.14, 0.14) + (s.chance(0.2) ? 0.6 * lado : 0), s.um(['abandonado', 'abandonado', 'depenado', 'batido'])); const u = -18 + i * 6.5; q.por(s.um(['mala_aberta', 'mochila_largada', 'roupa_espalhada', 'mala_aberta']), u + 1, lado * (m + 1), s.inteiro(0, 3)); q.por(s.um(['roupa_espalhada', 'sapato_perdido', 'boneca_pano', 'garrafas_vazias']), u + 3, 0, s.inteiro(0, 3)); }
    for (let i = 0; i < 6; i++) q.por('corpo_coberto', -6 + i * 2, m + 4, q.rLado, { coberto: true }); q.por('cruz_madeira', -8, m + 4); q.por('cruz_madeira', 7, m + 5); q.por('bilhete', -3, m + 2, 0, { textoId: 'cordao.bilhete.familia' }); q.por('triciclo', 2, -m - 2); q.por('cadeira_rodas', 11, -m - 1, s.inteiro(0, 3));
  },
  // vale a pena e cobra: posto de controle com o rádio ligado, ou o comboio que quase saiu
  premio(q, s, b) {
    const m = q.m; if (b.i % 2) {
      q.por('guarita', 2, m + 3, q.rDentro); q.por('cancela', 5, -m * 0.5, q.rFora); q.por('barraca_campanha', -6, -m - 5, q.rLado); q.por('gerador', -2, -m - 6); q.por('caixote', -1, m + 4); q.por('caixote', -3, m + 4); q.por('radio', -1, m + 2, q.rDentro, { ligado: true, pilha: 0.9 }); q.por('bilhete', -2, m + 2, 0, { textoId: 'cordao.bilhete.soldado' }); q.por('holofote', 6, m + 2); for (let i = 0; i < 5; i++) q.por('sacos_areia', 7, m + 1 - i * 1.2, q.rFora);
      q.por('corpo', -4, m + 1, q.rLado, { estado: 'podre' }); q.por('corpo', 1, -m - 2, q.rFora, { estado: 'podre' }); q.por('corpo', -7, -m - 2, q.rFora, { estado: 'podre' }); q.carro('caminhao_exercito', -13, m * 0.4, 0.3); [['municao_fuzil', 20], ['kit_primeiros'], ['radio_comunicador'], ['mascara_gas', 1, { cond: 0.5 }]].forEach((l, i) => q.coisa(l, -4 - i * 1.4, -m - 3 - (i % 2), s));
    } else {
      const fila = ['jabuti', 'caminhao', 'onibus', 'ambulancia']; fila.forEach((c, i) => q.carro(c, 13 - i * 12, (i % 2 ? -1 : 1) * m * 0.4, s.entre(-0.18, 0.18), i === 0 ? 'batido' : 'abandonado')); q.por('caixote', 4, -m - 1); q.por('caixote', 5, -m - 2); q.por('caixote', -3, m + 1); for (let i = 0; i < 5; i++) q.por('corpo', -14 + i * 5, (i % 2 ? 1 : -1) * (m + 2), q.rFora, { estado: 'podre' }); q.por('bilhete', -6, m + 1, 0, { textoId: 'cordao.bilhete.motorista' }); q.por('radio', 3, -m - 2, q.rDentro, { ligado: true, pilha: 0.8 });
      [['galao_gasolina'], ['municao_pistola', 24], ['antibiotico', 3], ['racao', 4]].forEach((l, i) => q.coisa(l, 6 - i * 3, -m - 3, s));
    }
  },
  // os últimos metros antes da linha: todos virados para fora
  fim(q, s) { const m = q.m; q.por('placa_aviso', -4, m + 2, q.rDentro, { textoId: 'cordao.placa.perto' }); q.carro(s.um(POPULAR), 6, m * 0.5, -0.35, 'batido'); q.carro('moto', 1, -m * 0.6, 0.9, 'batido'); for (let i = 0; i < 6; i++) q.por('corpo', s.entre(-6, 14), s.entre(-m - 2, m + 2), q.rFora, { estado: 'podre' }); q.por('mochila_largada', 3, -m - 1); q.por('bilhete', 2, -m - 1, 0, { textoId: 'cordao.bilhete.quase' }); q.coisa(s.um([['kit_primeiros'], ['municao_revolver', 12], ['mascara_carvao']]), 4, -m - 1, s); },
  dentro(q, s) { const m = q.m; for (let i = 0; i < 4; i++) q.carro(s.um(POPULAR), -12 + i * 9, (i % 2 ? 1 : -1) * m * 0.5, s.entre(-0.5, 0.5), 'abandonado'); for (let i = 0; i < 7; i++) q.por(i % 3 ? 'corpo' : 'mala_aberta', s.entre(-16, 22), s.entre(-m - 4, m + 4), q.rFora, i % 3 ? { estado: 'podre' } : undefined); },
  fundo(q, s) { const m = q.m; q.carro('onibus', 0, m * 0.4, 0.2); q.carro(s.um(POPULAR), 12, -m * 0.5, -0.4); q.carro('caminhao', 24, m * 0.3, 0.1); },
};
