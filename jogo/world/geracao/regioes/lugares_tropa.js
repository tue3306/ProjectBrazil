// Lugares de farda e de arma: quartel, base da tropa de choque, posto rodoviário e a loja de caça e pesca.
// Todos têm muro ou guarita, um caminho difícil e fechado (o portão) e outro aberto e pior (onde o muro caiu).
import { O, TAU, chaveNome } from './obra.js';
import { sangrar } from '../miudezas.js';

const DX = [0, 1, 0, -1], DZ = [-1, 0, 1, 0];
/** Muro do lote inteiro. O portão fica trancado; no lado `rombo.lado` um caminhão atravessou, e é por ali que se entra a pé. */
function cercar(o, l, acab, larg, rombo) {
  const { x, z, w, d } = l, p = o.planta, s = o.sorteio, porta = o.porta; const rasga = (lado, n) => rombo && lado === rombo.lado && n >= rombo.pos && n < rombo.pos + rombo.larg;
  for (let lado = 0; lado < 4; lado++) for (let n = 0; n < (lado % 2 ? d : w); n++) {
    const a = lado === 1 ? x + w - 1 : lado === 3 ? x : x + n, b = lado === 0 ? z : lado === 2 ? z + d - 1 : z + n; if (!p.dentro(a, b) || p.qualParede(a, b, 0, lado)) continue;
    if (rasga(lado, n)) { if (s.chance(0.7)) o.largar('entulho', a - DX[lado] * s.inteiro(0, 2), b - DZ[lado] * s.inteiro(0, 2)); continue; }
    if (lado === porta.lado && n >= porta.pos && n < porta.pos + larg) p.porta(a, b, 0, lado, 'portao_ferro', { aberta: false, trancada: true }); else p.parede(a, b, 0, lado, 'muro', acab);
  }
}
/** Célula a `dentro` metros do muro, `n` metros ao longo do lado. */
const doMuro = (l, lado, n, dentro) => (lado === 0 ? [l.x + n, l.z + dentro] : lado === 2 ? [l.x + n, l.z + l.d - 1 - dentro] : lado === 1 ? [l.x + l.w - 1 - dentro, l.z + n] : [l.x + dentro, l.z + n]);
/** Guarita nas quinas do muro (torre) e ao lado do portão (posto), com cancela erguida na passagem. */
function guaritas(o, l, larg, quinas = [0, 1, 2, 3]) {
  const { x, z, w, d } = l, q = [[x + 1, z + 1, 0], [x + w - 3, z + 1, 3], [x + w - 3, z + d - 3, 2], [x + 1, z + d - 3, 1]]; for (const i of quinas) o.largar('guarita', q[i][0], q[i][1], q[i][2], { variante: 0 });
  const { lado, pos } = o.porta, fim = pos + larg + 1 < (lado % 2 ? d : w) - 6, [a, b] = doMuro(l, lado, fim ? pos + larg + 1 : pos - 3, 3); o.largar('guarita', a - (lado === 1 ? 1 : 0), b - (lado === 2 ? 1 : 0), [2, 1, 0, 3][lado], { variante: 1 });
  const [e, f] = doMuro(l, lado, pos + (larg >> 1), 6); o.largar('cancela', e, f, lado % 2 ? 1 : 0, { aberta: false, quebrada: true });
}
const fila = (o, tipo, x, z, passos, dx, dz, r = 0, ex) => { for (let n = 0; n < passos; n++) o.largar(tipo, x + n * dx, z + n * dz, r, typeof ex === 'function' ? ex(n) : ex); };
const ergue = (o, l, p) => o.erguer({ renda: 1, regiao: l.regiao, estado: 'abandonada', ...p, nome: chaveNome(p.nome) }, { aceita: ACEITA, margem: 0 });
const ACEITA = (() => { const v = new Uint8Array(256); v[O.LIVRE] = v[O.PATIO] = 1; return v; })();

export const TROPA = {
  /** O quartel recebeu as famílias, fechou o portão e segurou o mundo do lado de fora. O que serenou já estava dentro. */
  quartel(o, l, { entrada, corpos, lixo }) {
    const { x, z, w, d } = l, s = o.sorteio, L = 6; entrada(o, l, 'asfalto_velho', 7); o.patio(x, z, w, d, 'cimento', { falha: 0.16, outro: 'grama_seca' }); const op = (o.porta.lado + 2) % 4, rombo = { lado: op, pos: (op % 2 ? d : w) - 26, larg: 6 }; cercar(o, l, 'cal', L, rombo);
    const c = ergue(o, l, { tipo: 'quartel', x0: x + 22, z0: z + 8, w: 56, d: 20, frente: 2, nome: l.nome, pisos: 2 }); ergue(o, l, { tipo: 'galpao', x0: x + 70, z0: z + 62, w: 26, d: 18, frente: 0, nome: 'Garagem do quartel', acab: 'cal', pisos: 1 }); void c;
    // pátio de formatura: a faixa branca ainda marca onde cada pelotão parava
    for (let b = 34; b < 58; b++) for (let a = 24; a < 78; a++) if (o.o(x + a, z + b) === O.PATIO) o.chao(x + a, z + b, b === 34 || b === 57 || a === 24 || a === 77 || (b % 6 === 4 && a % 9 < 6) ? 'faixa_branca' : 'asfalto_velho');
    o.largar('mastro_bandeira', x + 50, z + 32); for (const a of [36, 66]) o.largar('holofote', x + a, z + 32); guaritas(o, l, L);
    // trincheira virada para dentro, entre o pátio e a porta principal
    for (let a = 40; a < 62; a++) if (a < 49 || a > 52) o.largar(a % 7 === 3 ? 'cavalete_farpado' : 'sacos_areia', x + a, z + 31, a % 7 === 3 ? 0 : 2);
    // barracas das famílias, em rua, com varal e o que ficou de criança
    for (let b = 0; b < 3; b++) for (let a = 0; a < 5; a++) if (s.chance(0.86)) { const px = x + 7 + a * 7, pz = z + 62 + b * 7; o.largar('barraca_campanha', px, pz, b % 2 ? 2 : 0); if (s.chance(0.5)) o.largar(s.um(['mochila_largada', 'mala_aberta', 'boneca_pano', 'triciclo', 'cadeira_plastico', 'fogueira', 'roupa_espalhada']), px + 1, pz + 5, s.inteiro(0, 3)); }
    o.largar('varal', x + 16, z + 82); o.largar('bilhete', x + 9, z + 67, 0, { textoId: 'mundo.bilhete.quartel_familias' });
    // quem morreu primeiro foi alinhado e coberto; depois não deu mais tempo de cobrir
    for (let b = 0; b < 2; b++) for (let a = 0; a < 9; a++) if (s.chance(0.8)) o.largar(b && a > 4 ? 'corpo' : 'corpo_coberto', x + 28 + a * 2, z + 44 + b * 4, 0, b && a > 4 ? { estado: 'podre' } : { coberto: true });
    o.carro('caminhao_exercito', x + 74, z + 57, TAU / 4 + 0.08, 'abandonado'); o.carro('caminhao_exercito', x + 86, z + 46, 0.2, 'depenado'); o.carro('picape', x + 90, z + 30, 0.1, 'queimado', { cor: '#4d5640' }); o.carro('ambulancia', x + 14, z + 40, 0.4, 'abandonado');
    atravessou(o, l, rombo, 'caminhao'); fila(o, 'tambor', x + 62, z + 64, 4, 0, 2); fila(o, 'caixote', x + 65, z + 70, 3, 0, 2); o.largar('sirene', x + 82, z + 24); o.largar('gerador', x + 84, z + 10);
    placa(o, l, 'mundo.placa.quartel'); const P = o.planta; P.ponto('horda', x + 50, z + 47, 0, { tam: 18, gente: 'quartel' }); P.ponto('horda', x + 22, z + 70, 0, { tam: 12 }); P.ponto('ninho', x + 82, z + 70, 0, { tam: 4 }); P.ponto('descoberta', x + 50, z + 38, 0, { cena: 'enc_quartel', nome: l.nome }); corpos(o, l, 9); lixo(o, l, 0.05);
  },
  /** A tropa voltou do bloqueio com ferido escondido debaixo do colete. */
  base_tropa(o, l, { entrada, corpos, lixo }) {
    const { x, z, w, d } = l, s = o.sorteio, L = 5; entrada(o, l, 'asfalto_velho', 7); o.patio(x, z, w, d, 'cimento', { falha: 0.1, outro: 'grama_seca' }); const lado = (o.porta.lado + 1) % 4, rombo = { lado, pos: (lado % 2 ? d : w) - 18, larg: 5 }; cercar(o, l, 'concreto', L, rombo);
    ergue(o, l, { tipo: 'base_tropa', x0: x + 16, z0: z + 5, w: 36, d: 20, frente: 2, nome: l.nome, pisos: 2 }); guaritas(o, l, L, o.porta.lado === 2 || o.porta.lado === 1 ? [1, 3] : [0, 2]);
    // garagem aberta: vagas pintadas, o Jabuti de porta escancarada e a rampa de lavar viatura
    for (let b = 32; b < 44; b++) for (let a = 8; a < 60; a++) if (o.o(x + a, z + b) === O.PATIO) o.chao(x + a, z + b, a % 7 === 1 || b === 43 ? 'faixa_branca' : 'asfalto_velho');
    o.carro('jabuti', x + 26, z + 37, 0.05, 'abandonado'); o.carro('viatura', x + 40, z + 37, 0.1, 'batido'); o.carro('viatura', x + 47, z + 38, -0.1, 'abandonado'); o.carro('van', x + 12, z + 37, 0.02, 'queimado'); for (let n = 0; n < 5; n++) { o.largar('poca_sangue', x + 26 + s.inteiro(-3, 3), z + 43 + n); } o.largar('bilhete', x + 30, z + 42, 0, { textoId: 'mundo.bilhete.base_tropa_rampa' });
    // pista de treino que virou enfermaria: maca, saco, pneu
    fila(o, 'pneus', x + 10, z + 52, 6, 3, 0); fila(o, 'maca', x + 34, z + 50, 5, 3, 0, 0); fila(o, 'corpo_ensacado', x + 34, z + 55, 7, 2, 0, 0); fila(o, 'barreira_concreto', x + 54, z + 28, 3, 3, 0, 0); fila(o, 'barreira_concreto', x + 56, z + 48, 3, 0, 3, 1); for (let a = 24; a < 44; a++) if (a < 32 || a > 35) o.largar(a % 5 === 2 ? 'cavalete_farpado' : 'sacos_areia', x + a, z + 28, a % 5 === 2 ? 0 : 2);
    o.largar('holofote', x + 20, z + 29); o.largar('holofote', x + 48, z + 29); o.largar('sirene', x + 55, z + 22); o.largar('gerador', x + 56, z + 8); o.largar('mastro_bandeira', x + 33, z + 46); atravessou(o, l, rombo, 'caminhao'); placa(o, l, 'mundo.placa.base_tropa');
    const P = o.planta; P.ponto('horda', x + 34, z + 46, 0, { tam: 16, gente: 'base_tropa' }); P.ponto('horda', x + 12, z + 26, 0, { tam: 6, gente: 'base_tropa' }); P.ponto('descoberta', x + 34, z + 32, 0, { cena: 'enc_base_tropa', nome: l.nome }); corpos(o, l, 6); lixo(o, l, 0.04);
  },
  /** Última blitz da estrada: mandaram todo mundo voltar, e voltaram. */
  posto_rodoviario(o, l, { entrada, corpos, lixo }) {
    const { x, z, w, d } = l, s = o.sorteio; entrada(o, l, 'asfalto_velho', 9); o.patio(x, z, w, d, 'cimento', { falha: 0.2, outro: 'terra' }); const { lado } = o.porta, perto = [0, 3].includes(lado);
    // o prédio fica no fundo do lote e olha para a estrada; o pátio de revista fica na frente
    const deita = lado % 2 === 1, W = deita ? 14 : 28, D = deita ? 28 : 14, bx = deita ? (perto ? x + w - W - 4 : x + 4) : x + ((w - W) >> 1), bz = deita ? z + ((d - D) >> 1) : perto ? z + d - D - 4 : z + 4; ergue(o, l, { tipo: 'posto_rodoviario', x0: bx, z0: bz, w: W, d: D, frente: lado, nome: l.nome, pisos: 1 });
    const comp = deita ? d : w, pos = Math.max(9, Math.min(comp - 12, o.porta.pos)); const em = (n, dentro) => doMuro(l, lado, Math.max(1, Math.min(comp - 3, n)), dentro);
    const [gx, gy] = em(pos - 7, 4), [hx, hz] = em(pos + 8, 4), giro = [2, 1, 0, 3][lado]; o.largar('guarita', gx, gy, giro, { variante: 1 }); o.largar('guarita', hx, hz, giro, { variante: 0 }); for (const n of [pos - 3, pos + 4]) { const [a, b] = em(n, 3); o.largar('cancela', a, b, deita ? 1 : 0, { aberta: s.chance(0.5), quebrada: s.chance(0.5) }); }
    // funil de cone e barreira: uma fila só, um carro por vez
    for (let n = 0; n < 7; n++) for (const e of [-1, 1]) { const [a, b] = em(pos + e * (4 + n * 0.5 | 0) + 1, 6 + n * 2); o.largar(n % 3 === 1 ? 'barreira_concreto' : 'cone', a, b, deita ? 1 : 0); }
    const ang = [Math.PI, TAU / 4, 0, -TAU / 4][lado]; [['viatura', pos - 13, 9, 0.5, 'abandonado'], ['viatura', pos + 13, 8, -0.3, 'batido'], ['hatch', pos + 1, 11, 0.06, 'abandonado'], ['perua', pos + 1, 17, -0.1, 'abandonado'], ['caminhao', pos - 14, 17, 1.4, 'depenado']].forEach(([m, n, f, g, e]) => { const [a, b] = em(n, f); o.carro(m, a, b, ang + g, e, m === 'hatch' ? { portas: 'abertas' } : {}); });
    for (const [t, n, f] of [['holofote', pos - 9, 7], ['holofote', pos + 11, 6], ['mala_aberta', pos + 4, 12], ['roupa_espalhada', pos + 5, 13], ['mochila_largada', pos + 4, 18], ['sacos_areia', pos - 6, 9], ['sacos_areia', pos - 5, 9], ['poca_sangue', pos + 3, 14], ['corpo_coberto', pos + 7, 15], ['corpo_coberto', pos + 9, 15], ['gerador', pos + 17, 20]]) { const [a, b] = em(n, f); o.largar(t, a, b, s.inteiro(0, 3), t === 'corpo_coberto' ? { coberto: true } : undefined); }
    const [pa, pb] = em(pos + 6, 1); o.largar('placa_estrada', pa, pb, giro, { textoId: 'mundo.placa.posto_rodoviario' }); const [qa, qb] = em(pos, 14), P = o.planta; P.ponto('horda', qa, qb, 0, { tam: 11, gente: 'posto_rodoviario' }); corpos(o, l, 5); lixo(o, l, 0.06);
  },
  /** Loja de beira de estrada: fizeram fila por cartucho até não ter mais. */
  caca_pesca(o, l, { entrada, corpos, lixo }) {
    const { x, z, w, d } = l, s = o.sorteio; entrada(o, l, 'terra', 6); o.patio(x, z, w, d, 'terra', { falha: 0.34, outro: 'grama_seca' }); const { lado } = o.porta, deita = lado % 2 === 1, W = deita ? 17 : 15, D = deita ? 15 : 17, bx = lado === 1 ? x + 4 : lado === 3 ? x + w - W - 4 : x + ((w - W) >> 1), bz = lado === 2 ? z + 3 : lado === 0 ? z + d - D - 3 : z + ((d - D) >> 1);
    ergue(o, l, { tipo: 'loja_caca_pesca', x0: bx, z0: bz, w: W, d: D, frente: lado, nome: l.nome, estado: 'abandonada' }); const comp = deita ? d : w, em = (n, dentro) => doMuro(l, lado, Math.max(1, Math.min(comp - 3, n)), dentro), m = comp >> 1;
    for (const [t, n, f, r] of [['canoa_virada', 3, 5, 0], ['canoa_virada', 5, 9, 0], ['barco_seco', comp - 7, 6, 1], ['isopor_agua', m - 6, 9, 0], ['isopor', m + 6, 9, 0], ['pneus', comp - 3, 13, 0], ['tambor', 2, 14, 0], ['tambor', 3, 14, 0], ['caixote', m + 7, 10, 0], ['sacos_areia', m - 5, 8, 0], ['sacos_areia', m - 4, 8, 0], ['sacos_areia', m + 4, 8, 0], ['varal', comp - 8, 14, 0], ['corpo_animal', 4, 12, 0], ['fogueira', comp - 5, 11, 0]]) { const [a, b] = em(n, f); o.largar(t, a, b, r); }
    // a fila ficou: um atrás do outro, até a beira da estrada
    for (let n = 0; n < 6; n++) { const [a, b] = em(m + (n % 2), 7 - n); o.largar(n % 3 === 2 ? 'mochila_largada' : 'corpo', a, b, deita ? 1 : 0, n % 3 === 2 ? undefined : { estado: s.um(['gasto', 'podre']) }); if (n % 2) sangrar(o, a, b, s); }
    { const [a, b] = em(m + 9, 3); o.carro('picape', a, b, [Math.PI, TAU / 4, 0, -TAU / 4][lado] + 0.5, 'abandonado', { portas: 'abertas' }); const [c, e] = em(m - 8, 1); o.largar('placa_estrada', c, e, [2, 1, 0, 3][lado], { textoId: 'mundo.placa.caca_pesca' }); const [f, g] = em(m, 5); o.planta.ponto('horda', f, g, 0, { tam: 6 }); } corpos(o, l, 1); lixo(o, l, 0.07);
  },
};
/** O caminhão que abriu o muro, parado do lado de dentro, com o rastro de quem passou por cima dele. */
function atravessou(o, l, r, modelo) { const s = o.sorteio, [a, b] = doMuro(l, r.lado, r.pos + 2, 6); o.carro(modelo, a, b, [0, -TAU / 4, Math.PI, TAU / 4][r.lado] + 0.15, 'batido'); for (let n = 0; n < 5; n++) { const [c, e] = doMuro(l, r.lado, r.pos + s.inteiro(0, r.larg - 1), s.inteiro(0, 9)); o.largar(n < 2 ? 'corpo' : 'marca_arrasto', c, e, s.inteiro(0, 3), n < 2 ? { estado: 'podre' } : undefined); } const [f, g] = doMuro(l, r.lado, r.pos + 2, 13); o.planta.ponto('horda', f, g, 0, { tam: 7, gente: l.tipo }); }
/** Aviso do lado de fora, junto do portão. */
function placa(o, l, textoId) { const { lado, pos } = o.porta, [a, b] = doMuro(l, lado, pos - 3, -2); o.largar('placa_estrada', a, b, [2, 1, 0, 3][lado], { textoId }); }
