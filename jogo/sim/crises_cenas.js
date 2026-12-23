// O que cada crise e cada degrau de decadência deixam no chão. Uma cena por função: (c, q) → true se ficou de pé.
// c = { sim, p (Palco), m (mundo), s (sorteio fixo daquela peça), por, marca } ; q = { cena, x, z, crise, tipo, passa }. passa: some quando a crise acaba.
// Nada aqui cria infectado: quem aparece já existia em outro quarteirão.
import { PISO } from '../world/tabelas.js';
import { doc } from './historia_cenas.js';

const AGUA = new Set([PISO.agua_rasa, PISO.agua_funda]);
const ASFALTO = new Set([PISO.asfalto, PISO.asfalto_velho, PISO.paralelepipedo, PISO.faixa_branca, PISO.faixa_amarela, PISO.terra_vermelha, PISO.terra]);
const VERDE = new Set([PISO.grama, PISO.grama_seca, PISO.mato_alto, PISO.terra, PISO.terra_vermelha]);
const minutos = (c) => Math.floor(c.sim.tempo.minutos);

/** Mancha irregular de células de rua: troca o piso e, se pedir, afunda um dedo. Guarda como era para poder devolver. */
function mancha(c, q, raio, piso, { afunda = 0, aceita = null, cheio = 1 } = {}) {
  const { m, s } = c, r = Math.ceil(raio); let n = 0; const antes = [];
  for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) {
    const d = Math.hypot(a, b) / raio; if (d > 1 || (d > 0.6 && !s.chance(1.5 - d)) || !s.chance(cheio)) continue; const x = Math.floor(q.x) + a, z = Math.floor(q.z) + b; if (!m.pronto(x, z) || m.comodo(x, z, 0) || m.coberto(x, z, 0)) continue; const p = m.piso(x, z, 0), y = m.altura(x, z, 0); if (Number.isNaN(y) || AGUA.has(p) || p === PISO.trilho || (aceita && !aceita(p, x, z))) continue;
    if (m.solido(x, z, 0)) continue; antes.push([x, z, Math.round(y * 100) / 100, p]); m.mudarCelula(x, z, 0, { piso, ...(afunda ? { altura: Math.round((y - afunda) * 100) / 100 } : {}) }); n++;
  }
  if (q.passa && antes.length) c.lembrarChao(q, antes); return n;
}
/** Texto de papel ou cartaz desta crise. */
const papel = (c, q, nome) => ({ textoId: `crises.${q.tipo}.${nome}`, n: c.s.inteiro(0, 9) });
const lado = (q) => { const n = Math.hypot(q.dx || 0, q.dz || 0) || 1; return { x: -(q.dz || 1) / n, z: (q.dx || 0) / n }; };

export const CENAS_DE_CRISE = {
  // ---- cano mestre --------------------------------------------------------------------------------------------------------
  /** Antes de estourar: rachadura, tampa levantada e um fio de água que não devia estar ali. */
  poca_fina: (c, q) => { if (!mancha(c, q, 1.3, PISO.agua_rasa, { afunda: 0.04, aceita: (p) => ASFALTO.has(p) })) return false; c.p.espalhar([['rachadura', 3], ['tampa_bueiro', 1]], q.x, q.z, 0, 3); return true; },
  /** A rua cedeu em volta do cano: buraco, placa de asfalto virada e água correndo por dias. */
  jorro: (c, q) => { const n = mancha(c, q, c.s.entre(4, 6.5), PISO.agua_rasa, { afunda: 0.14, aceita: (p) => ASFALTO.has(p) || p === PISO.calcada || p === PISO.cimento }); if (n < 9) return false; c.p.espalhar([['entulho', 2], ['cone', 2], ['tampa_bueiro', 1], ['rachadura', 5], ['pedra_pequena', 4], ['lixo_solto', 3]], q.x, q.z, 0, 8); c.fonte(q, 'agua', 46, 4); return true; },
  /** O que a água levou e largou na sarjeta de baixo. */
  lama_seca: (c, q) => mancha(c, q, 3.2, PISO.lama, { cheio: 0.8, aceita: (p) => ASFALTO.has(p) || p === PISO.calcada }) > 4 && !!c.p.espalhar([['lixo_solto', 3], ['garrafas_vazias', 1], ['saco_lixo', 1], ['mofo', 1]], q.x, q.z, 0, 4),
  /** Fila de balde que ninguém veio buscar. */
  baldes: (c, q) => { const l = lado(q); let n = 0; for (let i = 0; i < 6; i++) if (c.por(c.s.um(['balde_goteira', 'balde_goteira', 'tambor', 'caixote']), q.x + l.x * i, q.z + l.z * i, { itens: undefined })) n++; if (n < 3) return false; c.p.item('garrafao_20l', q.x + 1, q.z + 1, 0, { litros: 0 }); c.p.espalhar([['sapato_perdido', 2], ['poca_sangue', c.s.chance(0.5) ? 3 : 0]], q.x, q.z, 0, 4); return true; },

  // ---- frente fria --------------------------------------------------------------------------------------------------------
  arvore_na_rua: (c, q) => { if (!c.por('tronco', q.x, q.z)) return false; c.p.espalhar([['folhas_secas', 7], ['arbusto', 2], ['fio_eletrico', 1], ['vidro_quebrado', 1]], q.x, q.z, 0, 4.5); return true; },
  /** Quem dormiu na rua na noite mais fria. */
  frio: (c, q) => { if (!c.p.por('corpo_coberto', q.x, q.z, 0, 0, { itens: c.p.itens([['cobertor'], ['cachaca']]), ...c.marca(q) })) return false; c.por('fogueira', q.x + 2, q.z + 1, { ligado: false }); c.p.espalhar([['caixa_papelao', 2], ['garrafas_vazias', 1], ['cinzas', 1]], q.x, q.z, 0, 3); return true; },

  // ---- queimada -----------------------------------------------------------------------------------------------------------
  /** Chão preto, tronco em pé que era árvore, bicho que não correu o bastante. */
  queimado: (c, q) => { const { p, s } = c; let n = 0; for (const o of [...c.m.objetosPerto(q.x, q.z, 7, 0)]) if (['capim', 'arbusto', 'folhas_secas', 'samambaia'].includes(o.tipo) && s.chance(0.8)) c.m.tirar(o); for (let i = 0; i < 9; i++) if (p.por('cinzas', q.x + s.entre(-6, 6), q.z + s.entre(-6, 6), 0, s.inteiro(0, 3))) n++; for (let i = 0; i < 3; i++) if (p.por('tronco_queimado', q.x + s.entre(-6, 6), q.z + s.entre(-6, 6), 0, s.inteiro(0, 3))) n++; if (s.chance(0.5)) p.porPerto('corpo_animal', q.x + 2, q.z - 1, 0, s.inteiro(0, 3), { especie: s.um(['tatu', 'capivara', 'seriema']), queimado: true, estado: 'seco' }, 2); if (n > 3 && c.ativa(q)) c.fumo(q, 0.7); return n > 3; },
  carro_queimado: (c, q) => { const v = c.p.carro({ modelo: c.s.um(['hatch', 'sedan', 'perua', 'picape', 'van']), x: q.x, z: q.z, ang: c.s.entre(0, 6.2), queimado: true, ferrugem: 0.8, sujeira: 1, amassado: { frente: 0.4, tras: 0.2, esq: 0.4, dir: 0.4 }, motor: 'desligado', trancado: false, evento: true }); if (!v) return false; c.p.espalhar([['cinzas', 4], ['vidro_quebrado', 2], ['mancha_oleo', 1]], q.x, q.z, 0, 3.4); if (q.crise ? c.ativa(q) : c.s.chance(0.25)) c.fumo(q, 0.8); return true; },

  // ---- barragem e encosta --------------------------------------------------------------------------------------------------
  /** Lama até a canela, com a vida dos outros dentro. */
  lamacal: (c, q) => { if (mancha(c, q, c.s.entre(5, 7.5), PISO.lama, { cheio: 0.93 }) < 14) return false; const { p } = c; p.espalhar([['tronco', 2], ['entulho', 2], [c.s.um(['geladeira', 'sofa', 'barco_seco', 'armario_cozinha', 'cama_casal']), 1, { itens: [] }], ['sapato_perdido', 2], ['pedra_pequena', 3], ['aguape', 2]], q.x, q.z, 0, 7); if (c.s.chance(0.6)) { const g = p.alguem(); p.corpo(q.x + 1, q.z, 0, { nome: g.nome, estado: 'novo', sangue: 0.1, sujo: true, itens: p.itens([doc(g.nome)]) }); } return true; },
  /** Rachadura em degrau e cerca torta: o barranco avisando. */
  barranco: (c, q) => { c.p.espalhar([['rachadura', 5], ['pedra_pequena', 5], ['pedra_grande', 1]], q.x, q.z, 0, 4.5); return true; },
  soterrada: (c, q) => { if (mancha(c, q, 4.6, PISO.lama, { cheio: 0.9 }) < 8) return false; const { p } = c, g = p.alguem(); p.espalhar([['entulho', 5], ['pedra_grande', 1], ['tronco', 1], ['roupa_espalhada', 2], ['boneca_pano', 1]], q.x, q.z, 0, 4.5); p.porPerto('corpo_ensacado', q.x + 5, q.z + 1, 0, 0, { itens: [] }, 2); p.porPerto('cruz_madeira', q.x + 5, q.z - 2, 0, 0, { nome: g.nome }, 2); p.item('pa', q.x - 4, q.z + 3, 0, { cond: 0.3 }); return true; },

  // ---- ressaca -----------------------------------------------------------------------------------------------------------------
  mar_na_rua: (c, q) => { if (mancha(c, q, c.s.entre(4, 6), PISO.agua_rasa, { afunda: 0.08, aceita: (p) => p !== PISO.areia && p !== PISO.areia_molhada }) < 9) return false; c.p.espalhar([['aguape', 4], ['lixo_solto', 3], ['sapato_perdido', 1], ['guarda_sol', 1], ['cadeira_praia', 2]], q.x, q.z, 0, 6); c.fonte(q, 'agua', 30, 6); return true; },
  areia_na_rua: (c, q) => { if (mancha(c, q, 5, PISO.areia, { cheio: 0.85, aceita: (p) => p !== PISO.areia_molhada && p !== PISO.areia }) < 10) return false; c.p.espalhar([['rede_pesca', 1], ['aguape', 2], ['pedra_pequena', 3], ['tronco', 1]], q.x, q.z, 0, 5); if (c.s.chance(0.35)) c.p.porPerto('barco_seco', q.x + 3, q.z, 0, c.s.inteiro(0, 3), { itens: c.p.itens([['corda'], ['linha_mao'], ['peixe_salgado', 2]]) }, 3); return true; },

  // ---- trem --------------------------------------------------------------------------------------------------------------------
  vagao: (c, q) => { const { p, m, s } = c, x = Math.floor(q.x) - 1, z = Math.floor(q.z) - 6; for (let b = 0; b < 12; b++) for (let a = 0; a < 3; a++) for (const o of [...m.objetosEm(x + a, z + b, 0)]) if (!c.sim.dados.moveis[o.tipo].solido) m.tirar(o); const o = p.porPerto('trilho_vagao', x, z, 0, 0, { aberta: true, trancada: false, ...c.marca(q), itens: p.itens([['mala_viagem'], ['cobertor', 2], ['agua_mineral', 2], ['bolacha', 3], ['foto_familia', 2]]) }, 2); if (!o) return false; for (let i = 0; i < 4; i++) p.arrasto(o.x + 3.5, o.z + 2 + i * 2.4, o.x + 7 + s.entre(0, 6), o.z + 1 + i * 3, 0); p.espalhar([['mala_aberta', 3], ['sapato_perdido', 5], ['roupa_espalhada', 3], ['vidro_quebrado', 3]], o.x + 5, o.z + 6, 0, 7); c.gente(q, 6, o.x + 6, o.z + 6); return true; },

  // ---- apagão ----------------------------------------------------------------------------------------------------------------
  trafo: (c, q) => { const { p } = c; if (!c.por('transformador', q.x, q.z, { quebrada: true, queimado: true })) return false; p.espalhar([['fio_eletrico', 2], ['cinzas', 3], ['mancha_oleo', 2], ['vidro_quebrado', 1]], q.x, q.z, 0, 3); if (c.s.chance(0.45)) { const g = p.alguem(); p.corpo(q.x + 2, q.z + 1, 0, { nome: g.nome, estado: 'seco', sangue: 0, itens: p.itens([['alicate'], ['fio_cobre', 2], doc(g.nome)]) }); } if (c.ativa(q)) c.fumo(q, 0.3); return true; },
  velas: (c, q) => { let n = 0; for (let i = 0; i < 4; i++) if (c.por('vela_acesa', q.x + c.s.entre(-1.4, 1.4), q.z + c.s.entre(-1.4, 1.4), { ligado: i < 2 })) n++; c.por('caixote', q.x + 1, q.z, { itens: c.p.itens([['fosforo'], ['vela', 2]]) }); return n > 1; },

  // ---- carro-pipa -------------------------------------------------------------------------------------------------------------
  pipa: (c, q) => { const { p, s } = c, v = p.carro({ modelo: 'caminhao', x: q.x, z: q.z, ang: Math.atan2(q.dx || 0, q.dz || 1), motor: 'desligado', amassado: { frente: 0.2, tras: 0, esq: 0, dir: 0.3 }, evento: true }); if (!v) return false; const l = lado(q); if (!p.porPerto('caixa_dagua', q.x + l.x * 4, q.z + l.z * 4, 0, 0, { litros: 320, turva: 0.12, tratadaAte: minutos(c) + 6 * 1440, pipa: q.crise, ...c.marca(q) }, 3)) return true; for (let i = 0; i < 5; i++) c.por(s.um(['balde_goteira', 'tambor', 'caixote']), q.x + l.x * (6 + i), q.z + l.z * (6 + i)); if (c.ativa(q)) { for (let i = 0; i < 3; i++) p.gente({ x: q.x + l.x * (6 + i * 1.5), z: q.z + l.z * (6 + i * 1.5), min: 10, ...p.alguem(), espera: 600, itens: ['garrafa_pet', 'garrafao_20l'] }); } else { const g = p.alguem(); p.corpo(q.x + l.x * 6, q.z + l.z * 5, 0, { nome: g.nome, estado: 'novo', sangue: 0.8, itens: p.itens([doc(g.nome), ['garrafao_20l']]) }); } return true; },

  // ---- mosquito ---------------------------------------------------------------------------------------------------------------
  criadouro: (c, q) => { const { p, s } = c; let n = 0; for (let i = 0; i < 5; i++) if (p.por(s.um(['pneu_solto', 'pneu_solto', 'vaso_lata', 'balde_goteira']), q.x + s.entre(-2.5, 2.5), q.z + s.entre(-2.5, 2.5), 0, s.inteiro(0, 3), { parada: 1, litros: 3, turva: 0.8, ...c.marca(q) })) n++; p.espalhar([['garrafas_vazias', 2], ['saco_lixo', 2], ['mofo', 1]], q.x, q.z, 0, 3); return n > 2; },
  doentes: (c, q) => { const { p } = c; let n = 0; for (let i = 0; i < 3; i++) { if (p.porPerto('colchao', q.x + i * 2.2, q.z, 0, 0, { ...c.marca(q) }, 1)) n++; } if (!n) return false; const g = p.alguem(); p.porPerto('corpo_coberto', q.x, q.z + 3, 0, 0, { nome: g.nome, itens: p.itens([doc(g.nome)]) }, 2); p.porPerto('soro', q.x + 1, q.z + 1, 0, 0, {}, 2); p.item('soro_oral', q.x + 2, q.z + 1, 0); p.item('repelente', q.x - 1, q.z + 1, 0, { usos: 2 }); return true; },

  // ---- romaria ----------------------------------------------------------------------------------------------------------------
  caminho_de_vela: (c, q) => { const n = Math.hypot(q.dx || 0, q.dz || 0) || 1, dx = (q.dx || 0) / n, dz = (q.dz || 1) / n; let v = 0; for (let i = -6; i <= 6; i++) if (c.por('vela_acesa', q.x + dx * i * 1.6 + c.s.entre(-0.8, 0.8), q.z + dz * i * 1.6 + c.s.entre(-0.8, 0.8), { ligado: c.ativa(q) && c.s.chance(0.5) })) v++; c.p.pegadas(q.x - dx * 9, q.z - dz * 9, q.x + dx * 9, q.z + dz * 9); c.p.espalhar([['sapato_perdido', 3]], q.x, q.z, 0, 5); return v > 4; },
  andor: (c, q) => { if (!c.por('imagem_santo', q.x, q.z)) return false; for (let i = 0; i < 5; i++) c.por('vela_acesa', q.x + c.s.entre(-1.6, 1.6), q.z + c.s.entre(-1.6, 1.6), { ligado: c.ativa(q) }); c.p.item('terco', q.x + 1, q.z, 0); c.p.espalhar([['roupa_espalhada', 1], ['poca_sangue', 2]], q.x, q.z, 0, 3); return true; },

  // ---- sirene presa -----------------------------------------------------------------------------------------------------------
  sirene: (c, q) => { const o = c.p.porPerto('sirene', q.x, q.z, 0, 0, { ligado: true, presa: q.crise, ...c.marca(q) }, 4); if (!o) return false; c.p.espalhar([['fio_eletrico', 1], ['pegadas', 5, { desde: minutos(c) - 300 }], ['poca_sangue', 2]], o.x, o.z, 0, 6); c.guardarSirene(q, o); return true; },

  // ---- carga de sal -----------------------------------------------------------------------------------------------------------
  carreta_de_sal: (c, q) => { const { p, s } = c, v = p.carro({ modelo: 'caminhao_carga', x: q.x, z: q.z, ang: Math.atan2(q.dx || 0, q.dz || 1) + 0.7, tombado: true, motor: 'desligado', amassado: { frente: 0.8, tras: 0.2, esq: 0.7, dir: 0.2 }, evento: true }); if (!v) return false; const l = lado(q); mancha(c, { ...q, x: q.x + l.x * 5, z: q.z + l.z * 5 }, 4.4, PISO.areia, { cheio: 0.9 }); for (let i = 0; i < 6; i++) p.item('sal', q.x + l.x * 5 + s.entre(-3, 3), q.z + l.z * 5 + s.entre(-3, 3), 0, { qtd: s.inteiro(2, 4) }); for (let i = 0; i < 3; i++) { const g = p.alguem(); p.porPerto('corpo', q.x + l.x * 7 + s.entre(-3, 3), q.z + l.z * 7 + s.entre(-3, 3), 0, s.inteiro(0, 3), { nome: g.nome, estado: 'seco', sangue: 0.1, itens: p.itens([doc(g.nome)]) }, 2); } c.seco(q, 26); return true; },

  // ---- gente a pé -----------------------------------------------------------------------------------------------------------
  pousada: (c, q) => { const { p, s } = c; if (!c.por('fogueira', q.x, q.z, { ligado: false })) return false; p.espalhar([['cinzas', 1], ['mala_aberta', 2], [s.um(['carrinho_mao', 'carrinho_mercado', 'triciclo']), 1], ['caixa_papelao', 2], ['roupa_espalhada', 2], ['sapato_perdido', 2], ['garrafas_vazias', 1]], q.x, q.z, 0, 5); if (s.chance(0.4)) p.bilhete(`crises.${q.tipo}.bilhete`, q.x + 1, q.z + 1, 0, { n: s.inteiro(0, 9), pista: 'crise' }); return true; },
  cova_na_beira: (c, q) => { const g = c.p.alguem(); if (!c.p.por('cova', q.x, q.z, 0, 0, { nome: g.nome, desde: minutos(c) - 900 })) return false; c.por('cruz_madeira', q.x, q.z - 1, { nome: g.nome }); if (c.s.chance(0.35)) c.por('boneca_pano', q.x + 1, q.z); return true; },

  // ---- matilha ---------------------------------------------------------------------------------------------------------------
  carcaca: (c, q) => { const { p, s } = c; if (!p.porPerto('corpo_animal', q.x, q.z, 0, s.inteiro(0, 3), { especie: s.um(['vaca', 'cabra', 'cavalo', 'porco']), estado: 'novo', devorado: 0.7, morto: minutos(c) - 500 }, 2)) return false; p.espalhar([['poca_sangue', 5], ['pegadas', 7, { desde: minutos(c) - 300, pata: true }], ['marca_arrasto', 2]], q.x, q.z, 0, 5); if (s.chance(0.4)) p.item('coleira', q.x + 2, q.z, 0); return true; },
  corredor: (c, q) => { const g = c.p.alguem(), o = c.p.corpo(q.x, q.z, 0, { nome: g.nome, estado: 'novo', sangue: 1, devorado: 0.5, itens: c.p.itens([doc(g.nome), ['porrete'], ['lanterna', 1, { carga: 0.2 }]]) }); if (!o) return false; c.p.arrasto(q.x - 6, q.z - 2, q.x, q.z, 0); c.p.espalhar([['pegadas', 6, { desde: minutos(c) - 200, pata: true }], ['sapato_perdido', 1]], q.x, q.z, 0, 4); return true; },

  // ---- helicóptero ------------------------------------------------------------------------------------------------------------
  pista_no_chao: (c, q) => { const { p } = c; let n = 0; for (const [a, b] of [[-3, -3], [3, -3], [-3, 0], [3, 0], [-3, 3], [3, 3], [-1, 0], [0, 0], [1, 0]]) if (c.por('sacos_areia', q.x + a, q.z + b)) n++; if (n < 5) return false; p.espalhar([['cone', 3], ['holofote', 1, { ligado: false }], ['mala_aberta', 3]], q.x, q.z, 0, 7); p.bilhete('crises.helicoptero.bilhete', q.x + 5, q.z + 4, 0, { n: 0, pista: 'crise' }); return true; },

  // ---- aviso escrito ---------------------------------------------------------------------------------------------------------
  aviso: (c, q) => !!c.p.porPerto('cartaz', q.x, q.z, 0, c.s.inteiro(0, 3), { ...papel(c, q, 'cartaz'), ...c.marca(q) }, 2),
};

// ---- decadência: o que se acumula quando ninguém mais cuida -------------------------------------------------------------------
/** Mato nasce em linha, na junta da guia com o asfalto, e engrossa no meio. */
const fileira = (c, q, quantos, larg, qual) => { const dx = q.dx || 0, dz = q.dx ? q.dz || 0 : 1, u = quantos * 0.42; let n = 0; for (let i = 0; i < quantos; i++) { const a = c.s.entre(-u, u), b = c.s.entre(-larg, larg) * (1 - Math.abs(a) / (u * 1.4)); if (c.p.por(qual(c.s), q.x + dx * a - dz * b, q.z + dz * a + dx * b, 0, c.s.inteiro(0, 3))) n++; } return n; };
/** O prédio mais perto do ponto, medido pela parede. */
const prox = (c, q) => { let m = null, d = 1e9; for (const p of c.p.predios(0, 14, null, q)) { const e = Math.hypot(Math.max(p.x0 - q.x, 0, q.x - p.x1), Math.max(p.z0 - q.z, 0, q.z - p.z1)); if (e < d) { d = e; m = p; } } return m; };
const planta = (tipo) => (c, q) => { const p = c.m.piso(q.x, q.z, 0); return VERDE.has(p) || tipo !== 'arbusto' ? !!c.por(tipo, q.x, q.z) : false; };
const punhado = (l, raio = 2.5) => (c, q) => c.p.espalhar(l, q.x, q.z, 0, raio).length > 0;
export const CENAS_DE_DECADENCIA = {
  mato: (c, q) => fileira(c, q, 8, 1.2, (s) => (s.chance(0.7) ? 'capim' : 'mato_rachadura')) > 2,
  mato_alto: (c, q) => fileira(c, q, 15, 1.7, (s) => (s.chance(0.78) ? 'capim' : s.chance(0.5) ? 'arbusto' : 'mato_rachadura')) > 3,
  lixo: punhado([['saco_lixo', 3], ['lixo_solto', 4], ['garrafas_vazias', 1]]), papel: punhado([['jornal_velho', 3], ['lixo_solto', 3], ['folhas_secas', 3]], 4), entulho: punhado([['entulho', 1], ['pedra_pequena', 3], ['vidro_quebrado', 2]]), moveis: (c, q) => punhado([[c.s.um(['sofa', 'geladeira', 'colchao', 'rack_tv', 'maquina_lavar', 'poltrona']), 1, { itens: [] }], ['caixa_papelao', 2], ['lixo_solto', 3], ['roupa_espalhada', 1]], 2.6)(c, q),
  rachado: punhado([['rachadura', 3], ['mato_rachadura', 3], ['buraco_asfalto', 1]], 4), arbusto: planta('arbusto'),
  cartaz_achado: (c, q) => !!c.p.porPerto('cartaz', q.x, q.z, 0, c.s.inteiro(0, 3), { textoId: `crises.decadencia.cartaz.${q.degrau >= 3 ? 'fim' : q.degrau >= 2 ? 'meio' : 'cedo'}`, n: c.s.inteiro(0, 9) }, 2),
  /** Tábua na janela e X na porta: alguém fechou por dentro, ou alguém marcou por fora. */
  tabuas: (c, q) => { const pr = prox(c, q); if (!pr) return false; let n = 0; for (const o of c.p.objetosDo(pr, (v) => v.lado !== undefined && v.k === 0 && !v.quebrada && !v.tabuas)) { const M = c.sim.dados.moveis[o.tipo].marcas || []; if (!M.includes('janela') || !c.s.chance(0.7) || !c.p.escondido(o.x, o.z, 0, 14)) continue; c.m.mudar(o, { tabuas: c.s.inteiro(2, 4), aberta: false }); if (++n > 5) break; } return n > 0; },
  janela_quebrada: (c, q) => { const pr = prox(c, q); if (!pr || pr.estado === 'habitada') return false; let n = 0; for (const o of c.p.objetosDo(pr, (v) => v.lado !== undefined && v.k === 0 && !v.quebrada && !v.tabuas)) { if (o.tipo !== 'janela_vidro' || !c.s.chance(0.5) || !c.p.escondido(o.x, o.z, 0, 14)) continue; c.m.mudar(o, { quebrada: true, aberta: true }); c.p.por('vidro_quebrado', o.x, o.z, 0); if (++n > 2) break; } return n > 0; },
  carro_queimado: CENAS_DE_CRISE.carro_queimado, cova: CENAS_DE_CRISE.cova_na_beira,
  covas: (c, q) => { let n = 0; for (let b = 0; b < 2; b++) for (let a = 0; a < 3; a++) if (c.s.chance(0.85) && c.p.por('cova', q.x + a * 2, q.z + b * 3, 0, 0, { desde: minutos(c) - 2000 })) { n++; if (c.s.chance(0.6)) c.por('cruz_madeira', q.x + a * 2, q.z + b * 3 - 1); } return n > 2; },
  cobertos: (c, q) => { let n = 0; for (let i = 0; i < 3; i++) if (c.p.porPerto(c.s.chance(0.5) ? 'corpo_coberto' : 'corpo_ensacado', q.x + i * 1.4, q.z + c.s.entre(-1, 1), 0, 0, { itens: [] }, 1)) n++; return n > 1; },
  pilha: (c, q) => { if (!c.p.porPerto('pilha_corpos', q.x, q.z, 0, 0, { itens: [] }, 2)) return false; c.p.espalhar([['poca_sangue', 3], ['cinzas', 3], ['sapato_perdido', 4]], q.x, q.z, 0, 3); return true; },
  barricada: (c, q) => { const l = lado(q); let n = 0; for (let i = -3; i <= 3; i++) if (i !== 2 && c.por(c.s.um(['barricada_tabuas', 'pneu_solto', 'entulho', 'caixote', 'guarda_roupa', 'sofa']), q.x + l.x * i, q.z + l.z * i, { itens: undefined })) n++; if (n > 2) c.p.espalhar([['cinzas', 2], ['garrafas_vazias', 2], ['vidro_quebrado', 2]], q.x, q.z, 0, 4); return n > 2; },
  /** Coluna de fumaça: pneu que alguém pôs para queimar e que continua. Dá para ver de longe. */
  fumaca: (c, q) => { if (!c.por('pneu_solto', q.x, q.z)) return false; c.p.espalhar([['pneu_solto', 3], ['cinzas', 4], ['entulho', 1]], q.x, q.z, 0, 1.8); c.fumo(q, 1, 9 * 1440); return true; },
  ossos: punhado([['ossada', 1, { itens: [] }], ['roupa_espalhada', 1], ['sapato_perdido', 1]], 2),
};
