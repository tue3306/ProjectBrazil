// Orla do mapa novo: a avenida acompanha a praia. Do mar para a terra: areia, calçadão, ciclovia, avenida com canteiro, primeira linha de prédios de frente para ela e as transversais chegando em cruzamento.
import { TAM, AREA } from '../../tabelas.js';
import { fixo, escolher, vestirLote, O, onda, corpo, poca } from '../bairro.js';
import { registrarMalha, malhaDe, coletora } from '../malha.js';
import { beiraDaPraia } from './orla_beira.js';
import { abrirRuas, frentes, sinalizar, fileirasPelasRuas } from '../frente.js';
import { naPonta, daLagoa } from '../enseada.js';
import { chaoDaEnseada, naLagoa, postosNumerados, praiaArmada, beiraDaLagoa, pontaDePedra } from './orla_enseada.js';
const LADO = TAM + 12, MARGEM = 6, EIXO = 61.5; /* metros da água até o eixo da avenida beira-mar; dali saem calçadão (34 a 44) e ciclovia (44 a 48) */
const jeitoDe = (sx, sz) => escolher(fixo('orl', sx, sz, 'jeito'), { cruz: 4, x: 3, z: 2 }); const suave = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
registrarMalha('orla', { jeito: (sx, sz) => { if (sz <= 19) return { x: true, z: fixo('col', sx, sz) < 0.5 }; const j = jeitoDe(sx, sz); return { x: j !== 'z', z: j !== 'x' }; }, largura: (emX, c, x, z) => (z < 2560 ? { larg: 5, calc: 1 } : coletora(c) ? { larg: 10, calc: 3 } : { larg: 8, calc: 3 }), costa: 40, lomba: (r) => ((r.emX ? r.c : r.de) < 2560 ? 0 : 0.12), chao: (r) => ((r.emX ? r.c : r.de) < 2560 ? { piso: 'terra', passeio: 'terra' } : { passeio: 'pedra_portuguesa' }) });
const praiana = (l) => l.id === 'orla';

/** Troca a distância do mar pela distância da avenida, só para este setor: calçadão, ciclovia, quiosque e coqueiro passam a correr paralelos a ela. */
export function acompanhar(B) {
  const M = malhaDe(B.terreno), { f, x0, z0 } = B, c = Float32Array.from(f.costa); let perto = false; for (let z = -MARGEM; z < TAM + MARGEM; z++) for (let x = -MARGEM; x < TAM + MARGEM; x++) {
    const i = (z + MARGEM) * LADO + x + MARGEM, X = x0 + x, Z = z0 + z, real = f.costa[i]; if (real < 2 || real > 150 || (daLagoa(X, Z) < 96 && parque(B, X, Z))) continue; const v = naPonta(X, Z) > 0.2 ? null : M.via(X + 0.5, Z + 0.5, true, praiana); if (!v) { if (real >= 34 && real < 50 && !naLagoa(X, Z)) c[i] = real < 42 ? 33.9 : 50.5; continue; } perto = true;
    if (v.lado < 0) { const p = EIXO - v.d; c[i] = v.d <= 27.5 ? p : Math.min(33.9, p + (Math.min(real, 33.9) - p) * suave(27.5, 44, v.d)); if (c[i] < 1.2) c[i] = Math.min(real, 1.2); } else if (!naLagoa(X, Z)) c[i] = EIXO + v.d; }
  B.f = { ...f, costa: c }; return perto;
}
/** Encolhe o quarteirão até ele caber todo do lado da cidade; null quando quase tudo é praia. */
function secar(B, b) {
  const seco = (x, z) => B.meu(Math.max(B.x0, Math.min(B.x0 + TAM - 1, x)), Math.max(B.z0, Math.min(B.z0 + TAM - 1, z))); const linha = (z) => { let n = 0; for (let x = b.x0; x < b.x1; x += 4) if (seco(x, z)) n++; return n * 4 / (b.x1 - b.x0) > 0.18; }, coluna = (x) => { let n = 0; for (let z = b.z0; z < b.z1; z += 4) if (seco(x, z)) n++; return n * 4 / (b.z1 - b.z0) > 0.18; };
  b = { ...b, ruas: [...b.ruas] }; while (b.z1 - b.z0 > 8 && !linha(b.z1 - 1)) { b.z1 -= 2; b.ruas[2] = false; } while (b.z1 - b.z0 > 8 && !linha(b.z0)) { b.z0 += 2; b.ruas[0] = false; } while (b.x1 - b.x0 > 8 && !coluna(b.x1 - 1)) { b.x1 -= 2; b.ruas[1] = false; } while (b.x1 - b.x0 > 8 && !coluna(b.x0)) { b.x0 += 2; b.ruas[3] = false; } return b.x1 - b.x0 < 9 || b.z1 - b.z0 < 9 ? null : b;
}
/** Dentro do anel de ruas da lagoa: parque, sem lote. */
function parque(B, x, z) { const d = daLagoa(x, z); if (d > 96) return false; if (d < 30) return true; const v = malhaDe(B.terreno).via(x + 0.5, z + 0.5, true, (l) => l.id === 'rua_da_lagoa' || l.id === 'beira_lagoa'); if (!v) return d < 60; return v.l.id === 'rua_da_lagoa' ? v.lado > 0 : v.lado < 0; }

export function cidadeNova(B, F) {
  const { o, s, x0, z0, sx, sz } = B, h = (n) => fixo('orl', sx, sz, n); B.estados = { abandonada: 44, saqueada: 32, mofada: 16, habitada: 4, queimada: 4 }; const beira = acompanhar(B); B.torres = 0;
  B.chao((x, z, c) => { const e = chaoDaEnseada(B, x, z, c); if (e) return e; if (c < 1) return null; const y = o.h(x, z); if (daLagoa(x, z) < 96 && parque(B, x, z)) { const n = onda(x / 9, z / 9, 821); return [n > 0.84 ? 'grama_seca' : n < 0.2 ? 'terra' : 'grama', y, O.PATIO]; } if (c < 6) return 'areia_molhada'; if (c < 34) return 'areia'; if (beira) { if (c < 44) return [F.renda(x, z), y, O.CALCADA]; if (c < 48) return [c > 47 ? 'faixa_branca' : 'cimento_queimado', y, O.CALCADA]; if (c < 50) return ['pedra_portuguesa', y, O.CALCADA]; } if (parque(B, x, z)) { const n = onda(x / 9, z / 9, 821); return [n > 0.84 ? 'grama_seca' : n < 0.2 ? 'terra' : 'grama', y, O.PATIO]; } const n = onda(x / 11, z / 11, 801); return c < 60 && n > 0.6 ? 'areia' : n > 0.64 ? 'grama_seca' : n > 0.24 ? 'grama' : 'terra'; });
  if (beira) beiraDaPraia(B); abrirRuas(B, { passeio: 'pedra_portuguesa' }); const meu = B.meu; B.meu = (x, z) => meu(x, z) && B.costa(x, z) > 50; const blocos = malhaDe(B.terreno).quadras(sx, sz);
  primeiraLinha(B, F); blocos.forEach((b, n) => { const m = [(b.x0 + b.x1) >> 1, (b.z0 + b.z1) >> 1]; if (naPonta(...m) > 0.25 || daLagoa(...m) < 32) return; b = secar(B, b); if (!b) return; const c = B.costa(...[Math.max(x0, Math.min(x0 + TAM - 1, m[0])), Math.max(z0, Math.min(z0 + TAM - 1, m[1]))]); const tipo = escolher(h('b' + n), c < 230 ? { predios: 40, comercio: 26, casas: 22, praca: 7, obra: 5 } : { predios: 14, comercio: 24, casas: 46, praca: 9, obra: 7 }); QUADRA[b.ruas.some(Boolean) ? tipo : 'jardim'](B, b, F, n); });
  B.meu = meu; for (const r of B.ruas) { const a0 = r.emX ? x0 : z0, de = Math.max(r.de, a0), ate = Math.min(r.ate, a0 + TAM); if (ate - de < 14 || r.c === (r.emX ? z0 : x0) + TAM) continue; o.postes({ emX: r.emX, c: r.c, de: de + 4, ate: ate - 4, larg: r.larg, lado: h('l' + r.c) < 0.5 ? 1 : -1, minha: B.meu }); o.estacionar({ emX: r.emX, c: r.c, de: de + 8, ate: ate - 8, larg: r.larg, chance: 0.26, ruim: 0.5 }); }
  sinalizar(B, { lomba: 0.12, escolas: B.casas.filter((c) => ['escola', 'creche', 'posto_saude'].includes(c.tipo)) }); postosNumerados(B); F.quiosques(B);
  const q = B.canteiro(); B.rodarFila(); for (const l of B.quintais) if (l.m) vestirLote(B, l, {}); arborizar(B); praiaArmada(B); beiraDaLagoa(B); pontaDePedra(B); F.praia(B); F.calcadao(B); F.sobra(B);
  B.vestirRuas({ cenas: Math.round(7 * (B.area / AREA)), papeis: F.PAPEIS, grafites: F.GRAFITES, marcadas: 0.3, por: 0.085, ruim: 0.75, pesos: { corredor_de_sangue: 3, fuga: 5, barricada_rompida: 3, triagem: 2, fogueira_de_corpos: 1.4, brinquedo_sozinho: 2, velorio: 1, linha_de_latas: 1, cachorro_de_guarda: 1, partida_parada: 1 } });
  if (s.chance(0.8)) q.ponto('horda', x0 + 64, z0 + 1, 0, { quantos: s.inteiro(5, 11) }); B.conferir(); return B;
}
/** Prédios de frente para as avenidas: torre com jardim na beira-mar, comércio e sobrado nas outras. */
function primeiraLinha(B, F) {
  const { s } = B, loja = F.loja(B), casa = F.casa(B); const torre = (w, d) => ({ w, d, lote: (r, lado) => F.torre(B, r, lado) });
  const mar = (v) => (v === 0 ? (s.chance(0.78) ? torre(s.inteiro(22, 26), s.inteiro(32, 36)) : s.chance(0.3) && !B.hotel ? { w: 26, d: 28, recuo: 3, lote: (r, lado) => hotel(B, r, lado) } : torre(24, 30)) : v === 1 ? { ...loja(), w: 11, d: 14 } : { ...loja(), w: 8, d: 10 });
  const bairro = (v) => (v === 0 ? (s.chance(0.2) ? torre(24, 32) : s.chance(0.5) ? { ...casa(60, 0), d: 20 } : { ...loja(), d: s.inteiro(13, 17) }) : { ...loja(), w: 8, d: 11 });
  frentes(B, { prof: 20, tambem: ['rua_da_lagoa'], quais: (l, lado) => (l.id === 'orla' ? lado < 0 : l.id === 'rua_da_lagoa' ? lado > 0 : l.id !== 'ladeira_do_forte'), bico: 'pedra_portuguesa', escolhe: (resta, n, ponta, { l, tent }) => (l.id === 'orla' ? mar(tent) : bairro(tent)), aceito: (x, z) => !parque(B, x, z) });
}
function hotel(B, r, lado) { const c = B.erguer({ tipo: 'hotel', nome: ['Hotel Mar Aberto', 'Hotel Beira-Mar do Desterro', 'Pousada Lua Nova'][Math.floor(fixo('hotel', r.x0, r.z0) * 3)], historia: 'orla.hotel', ...r, frente: lado, pisos: B.s.inteiro(4, 6), subsolos: 0, estado: 'mofada', renda: 2 }, { desnivel: 9 }); if (!c) return null; B.hotel = c; const x = lado === 1 ? c.x1 + 1 : lado === 3 ? c.x0 - 2 : (c.x0 + c.x1) >> 1, z = lado === 2 ? c.z1 + 1 : lado === 0 ? c.z0 - 2 : (c.z0 + c.z1) >> 1; B.depois(() => { B.q.espalhar(x, z, 0, 5, [['mala_aberta', 6], ['corpo', 3], ['poca_sangue', 5], ['roupa_espalhada', 5], ['cadeira_praia', 2]]); B.q.bilhete(x, z, 0, 'orla.recepcao'); }); return c; }

const QUADRA = {
  predios(B, b, F) { const { s } = B, loja = F.loja(B); fileirasPelasRuas(B, b, (resta, n) => (n % 3 === 1 && resta > 30 ? { ...loja(), d: s.inteiro(13, 17) } : resta > 21 ? { w: s.inteiro(21, 25), d: 28, lote: (r, lado) => F.torre(B, r, lado) || lojaNoLote(B, r, lado, loja()) } : { ...loja(), d: 15 }), { prof: 28, miolo: (m) => jardim(B, m) }); },
  comercio(B, b, F) { const { s } = B, loja = F.loja(B), casa = F.casa(B); fileirasPelasRuas(B, b, (resta, n, ponta) => (resta > 24 && fixo('vagas', b.x0, b.z0, n) < 0.07 ? { w: 22, d: 20, lote: (r, lado) => vagas(B, r, lado) } : s.chance(0.7) ? loja() : { ...casa(resta, n, ponta), d: 20 }), { prof: 20, miolo: (m) => jardim(B, m) }); },
  casas(B, b, F) { fileirasPelasRuas(B, b, F.casa(B), { prof: 24, miolo: (m) => jardim(B, m) }); },
  praca(B, b, F, n) { const W = b.x1 - b.x0, D = b.z1 - b.z0; if (W < 24 || D < 24) return QUADRA.casas(B, b, F); const m = { x0: b.x0 + 1, z0: b.z0 + 1, x1: b.x1 - 1, z1: b.z1 - 1 }; const cabe = Math.min(W, D) <= 60 && Math.max(W, D) <= 60; if (!cabe) { if (W > 60) m.x1 = m.x0 + 54; if (D > 60) m.z1 = m.z0 + 54; } if (!B.praca(m, { nome: ['Praça dos Pescadores', 'Praça do Coqueiral', 'Praça da Ressaca'][Math.floor(fixo('pr', b.x0, b.z0) * 3)], historia: 'orla.praca', piso: 'pedra_portuguesa' })) return QUADRA.casas(B, b, F); void n; if (b.x1 - m.x1 > 14) QUADRA.casas(B, { ...b, x0: m.x1 + 1, ruas: [b.ruas[0], b.ruas[1], b.ruas[2], false] }, F); if (b.z1 - m.z1 > 14) QUADRA.casas(B, { ...b, z0: m.z1 + 1, x1: m.x1, ruas: [false, b.ruas[1] && b.x1 - m.x1 < 14, b.ruas[2], b.ruas[3]] }, F); },
  obra(B, b, F) { if (b.ruas[1] && b.x1 - b.x0 > 40 && b.z1 - b.z0 > 34) { F.obra(B, b); QUADRA.comercio(B, b, F); } else QUADRA.comercio(B, b, F); },
  jardim(B, b) { jardim(B, b); },
};
const lojaNoLote = (B, r, lado, p) => B.erguer({ ...p, ...r, frente: lado });
/** Miolo de quarteirão: o jardim comum dos prédios, com caminho, banco e árvore grande. Nada de terreno vazio. */
function jardim(B, m) {
  const { o, s } = B, W = m.x1 - m.x0, D = m.z1 - m.z0; if (W < 4 || D < 4) return; for (let z = m.z0; z < m.z1; z++) for (let x = m.x0; x < m.x1; x++) if (o.o(x, z) === O.LIVRE && B.meu(x, z)) { const n = onda(x / 7, z / 7, 805); o.chao(x, z, n > 0.76 ? 'terra' : n > 0.6 ? 'grama_seca' : n < 0.2 ? 'mato_alto' : 'grama'); } if (W > 14 && D > 14) o.trilha(m.x0 + 2, m.z0 + 2, m.x1 - 3, m.z1 - 3, 'cimento', 1);
  B.depois(() => { const { q } = B; for (let n = 0; n < W * D * 0.045; n++) { const x = m.x0 + s.inteiro(0, W - 1), z = m.z0 + s.inteiro(0, D - 1); if (o.o(x, z) === O.LIVRE || o.o(x, z) === O.PATIO) q.por(s.porPeso({ arvore_copa: 5, mangueira: 2.4, coqueiro: 2, bananeira: 3, arbusto: 12, capim: 14, folhas_secas: 8, varal: 1, banco_praca: 1, caixa_dagua: 0.4, lixo_solto: 4, saco_lixo: 2, entulho: 1.5, corpo: 0.5 }), x, z, 0, s.inteiro(0, 3)); } });
}
/** Estacionamento de verdade: vagas riscadas dos dois lados, corredor no meio, guarita e cancela na entrada. */
function vagas(B, r, lado) {
  const { o, s } = B; if (!o.livre(r.x0, r.z0, r.w, r.d, { minha: B.meu, desnivel: 4 })) return null; const h = B.frenteDo(r.x0, r.z0, r.w, r.d, lado); if (h !== h) return null; o.nivelar(r.x0, r.z0, r.w, r.d, Math.round(h * 100) / 100, 3); const emX = lado % 2 === 0, W = emX ? r.w : r.d, D = emX ? r.d : r.w, em = (u, v) => (lado === 0 ? [r.x0 + u, r.z0 + v] : lado === 2 ? [r.x0 + u, r.z0 + D - 1 - v] : lado === 3 ? [r.x0 + v, r.z0 + u] : [r.x0 + D - 1 - v, r.z0 + u]);
  for (let v = 0; v < D; v++) for (let u = 0; u < W; u++) { const [x, z] = em(u, v), risco = (u < 6 || u >= W - 6) && v > 3 && (v - 4) % 3 === 0; o.chao(x, z, risco ? 'faixa_branca' : onda(x / 5, z / 5, 806) > 0.8 ? 'asfalto_velho' : 'asfalto'); o.marcar(x, z, O.PATIO); } o.murar(r.x0, r.z0, r.w, r.d, { tipo: 'mureta', acab: 'chapisco', lados: [0, 1, 2, 3].filter((l) => l !== lado) });
  const giro = emX ? Math.PI / 2 : 0; for (let v = 5; v + 2 < D; v += 3) for (const u of [3, W - 3]) if (s.chance(0.5)) { const [x, z] = em(u, v); o.carro(s.um(['hatch', 'sedan', 'perua', 'picape']), x + (emX ? 0 : 0.5), z + (emX ? 0.5 : 0), giro + (s.chance(0.5) ? Math.PI : 0), s.um(['abandonado', 'depenado', 'abandonado'])); }
  const [gx, gz] = em((W >> 1) - 4, 1); o.largar('guarita', gx, gz, 0); const [cx, cz] = em(W >> 1, 1); o.largar('cancela', cx, cz, emX ? 0 : 1); B.nomear('Estacionamento da Praia', 'orla.estacionamento', { x0: r.x0, z0: r.z0, x1: r.x0 + r.w, z1: r.z0 + r.d, lado }); return { x0: r.x0, z0: r.z0, x1: r.x0 + r.w, z1: r.z0 + r.d, vagas: true };
}
/** Árvore de rua dentro do anel da lagoa e fila de coqueiro entre a ciclovia e a avenida. */
function arborizar(B) { const { q, s, x0, z0, o } = B; for (let z = z0; z < z0 + TAM; z++) for (let x = x0; x < x0 + TAM; x++) { if (!B.meu(x, z)) continue; const c = B.costa(x, z); if (o.o(x, z) === O.CALCADA && c > 48.4 && c < 49.5 && (B.sul ? x : z) % 13 === 0 && !naLagoa(x, z)) q.por('coqueiro', x, z); else if (o.o(x, z) === O.PATIO && !naLagoa(x, z) && naPonta(x, z) < 0.2 && s.chance(0.02) && parque(B, x, z)) q.por(s.porPeso({ arvore_copa: 5, ipe: 3, mangueira: 2, arbusto: 6, capim: 10, folhas_secas: 5, banco_praca: 1, lixo_solto: 2 }), x, z, 0, s.inteiro(0, 3)); } void corpo; void poca; }
