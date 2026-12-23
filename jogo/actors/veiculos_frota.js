// Frota rara e carro honesto: troca de modelo ao nascer, veículos únicos do mapa, o primeiro carro possível perto do começo, o que falta em cada um, cofre e farol de busca.
import { Sorteio, mistura } from '../core/sementes.js';
import { limitar, giro } from '../core/contas.js';
import { TAM, PISO } from '../world/tabelas.js';
import { NADA } from '../world/mundo.js';
import { t, frases, temTexto } from '../core/texto.js';
import { pontoNaLataria } from './veiculos_colisao.js';
import { completar, encherMala, itemVelho } from './veiculos_nascer.js';
import { litros, forcaDaBateria } from './veiculos_motor.js';

const MOLHADO = new Set([PISO.agua_rasa, PISO.agua_funda]), P = { x: 0, z: 0, fora: 0, nx: 0, nz: 0 };
const frota = (sis) => sis.b.nascer.frota || {};
const LETRAS = 'ABCDEFGHJKLMNPQRSTUVXZ', placaDe = (s) => `${s.um(LETRAS)}${s.um(LETRAS)} ${s.inteiro(1000, 9899)}`;

/** O ponto do mapa pede "hatch" ou "caminhao"; uma parte vira o modelo raro que cabe na mesma vaga. Sorteio próprio, para não mudar o resto do carro. */
export function trocaDeFrota(sis, p, id, modelo) {
  const L = frota(sis).troca; if (!L) return modelo; const S = new Sorteio(mistura(sis.sim.semente, 'frota', id));
  for (const q of L) { if (q.de !== modelo || (q.cor && q.cor !== p.cor)) continue; if (q.perto) { const b = sis.sim.dados.lugares.bairros[q.perto]; if (!b || Math.hypot(p.x - b.x, p.z - b.z) > q.raio) continue; } if (S.chance(q.chance)) return q.para; } return modelo;
}
/** Está dentro de um engavetamento da rodovia? Ali todo carro tem história, e mais gente ficou dentro. */
export function noEngavetamento(sis, p) {
  const L = (sis.engavetados ??= Object.values(sis.sim.dados.vias || {}).flatMap((v) => (v?.cenas || []).filter((c) => c.tipo === 'engavetamento' && c.de && c.ate))), R = frota(sis).engavetamento_raio || 24;
  return L.some(({ de: [x0, z0], ate: [x1, z1] }) => naLinha(x0, z0, x1, z1, p.x, p.z).d < R);
}
/** Ponto do trecho mais perto de (x, z): { x, z, d, ang }. */
function naLinha(x0, z0, x1, z1, x, z) { const dx = x1 - x0, dz = z1 - z0, l = dx * dx + dz * dz, t = l ? Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / l)) : 0, px = x0 + dx * t, pz = z0 + dz * t; return { x: px, z: pz, d: Math.hypot(px - x, pz - z), ang: Math.atan2(dx, dz) }; }
/** Onde fica um veículo único, lido do mapa de agora (bairro, lugar, cena da via ou prédio que acabou de entrar). Nada de coordenada solta: o mapa cresce. Devolve { x, z, ang } ou null. */
function ondeFica(sis, e, setor) {
  const { dados, clima } = sis.sim, dx = e.dx || 0, dz = e.dz || 0, ang = e.ang || 0;
  if (e.predio) { const p = setor.predios.find((q) => e.predio.includes(q.tipo) && (!e.macro || clima.macro(q.x0) === e.macro)); return p ? { x: (p.x0 + p.x1) / 2, z: (p.z0 + p.z1) / 2, ang, raio: Math.max(p.x1 - p.x0, p.z1 - p.z0) / 2 + 14 } : null; }
  const via = e.via && dados.vias?.[e.via]; if (e.cena) { const L = (via?.cenas || []).filter((q) => q.tipo === e.cena), c = L[e.n || 0] || L.at(-1), p = c?.em || c?.de; return p ? { x: p[0] + dx, z: p[1] + dz, ang } : null; }
  let o = null; if (e.perto) o = dados.lugares?.bairros?.[e.perto]; else if (e.lugar) for (const r of Object.values(dados.regioes || {})) o ||= r.lugares?.find((q) => q.id === e.lugar); if (!o) return null; const x = o.x + dx, z = o.z + dz; if (!via) return { x, z, ang };
  let m = null; const P = via.pontos || []; for (let i = 1; i < P.length; i++) { const q = naLinha(P[i - 1][0], P[i - 1][1], P[i][0], P[i][1], x, z); if (!m || q.d < m.d) m = q; } return m ? { x: m.x, z: m.z, ang: m.ang + ang } : { x, z, ang };
}
/** Blindado nasce com vidro e porta no lugar; carro-forte nasce com o cofre trancado. */
export function acabarDeNascer(sis, v, m, S) {
  if (m.blindado > 0.5 && !v.queimado) for (const id in v.pecas) if (id.startsWith('vidro') || id.startsWith('porta')) v.pecas[id] = Math.max(0.72, v.pecas[id] || 0);
  if (m.cofre) { v.cofre = { aberto: v.queimado, chave: `c_${v.id}`, onde: S.chance(0.6) ? 'dono' : 'perdida' }; v.mala.trancada = !v.queimado; v.mala.aberta = false; if (v.cofre.onde === 'dono' && !v.queimado) v.bancos[1] ??= { quem: 'cadaver', semente: S.inteiro(1, 1e9) }; }
}

// ---- onde cabe ----------------------------------------------------------------------------------------------------
/** Cabe um veículo aqui, sem parede, móvel, água, cômodo, degrau nem outro carro? Devolve { k, y } ou null. */
function vagaDali(sis, m, x, z, ang, folga = 0.35) {
  const { mundo } = sis.sim, s = Math.sin(ang), c = Math.cos(ang), hl = m.comp / 2 + folga, hw = m.larg / 2 + folga; if (!mundo.pronto(x, z)) return null; const k = mundo.camadaAbaixo(x, z, 1e4); if (k === NADA) return null; const y = mundo.alturaSuave(x, z, k); if (Number.isNaN(y)) return null;
  const na = Math.ceil((hl * 2) / 0.7), nb = Math.ceil((hw * 2) / 0.7); for (let i = 0; i <= na; i++) for (let j = 0; j <= nb; j++) {
    const a = -hl + (i / na) * hl * 2, b = -hw + (j / nb) * hw * 2, px = x + s * a - c * b, pz = z + c * a + s * b, cx = Math.floor(px), cz = Math.floor(pz); if (!mundo.pronto(px, pz)) return null; const q = mundo.camadaPerto(cx, cz, y, 0.7); if (q === NADA || mundo.camadaAbaixo(px, pz, 1e4) !== q || mundo.solido(cx, cz, q) || MOLHADO.has(mundo.piso(cx, cz, q)) || mundo.comodo(cx, cz, q)) return null;
    const h = mundo.altura(cx, cz, q); if (Math.abs(h - y) > 0.55) return null; for (let l = 0; l < 4; l++) if (mundo.parede(cx, cz, q, l)) return null;
    for (const o of sis.lista) if (Math.abs(o.x - px) < 8 && Math.abs(o.z - pz) < 8) { pontoNaLataria(o, px, pz, P); if (P.fora < 0.25) return null; }
  } return { k, y };
}
/** Procura em espiral a vaga mais perto do ponto pedido, no rumo pedido ou atravessado. */
export function acharVaga(sis, m, x, z, ang = 0, raio = 16, foraDeCasa = false) {
  const vagaLivre = (...a) => (foraDeCasa && sis.sim.mundo.comodo(a[2], a[3], 0) ? null : vagaDali(...a));
  for (const giraEm of [0, Math.PI / 2, 0.5, -0.5]) { const v = vagaLivre(sis, m, x, z, ang + giraEm); if (v) return { x, z, ang: ang + giraEm, ...v }; }
  for (let r = 1.5; r <= raio; r += 1.5) for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 + r, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r; for (const g of [0, Math.PI / 2]) { const v = vagaLivre(sis, m, px, pz, ang + g); if (v) return { x: px, z: pz, ang: ang + g, ...v }; } } return null;
}

// ---- veículos únicos ----------------------------------------------------------------------------------------------
/** Chamado quando um setor entra em cena: põe os veículos únicos dele, cada um com um problema para resolver. Vale também para mundo antigo. */
const guardado = (sis, id) => { for (const c in sis.guardados) if (sis.guardados[c].some?.((v) => v.id === id)) return true; return false; };
export function nascerEspeciais(sis, setor) {
  for (const e of frota(sis).especiais || []) {
    const id = `e_${e.id}`, m = sis.sim.dados.veiculos[e.modelo]; if (!m || sis.mexidos[id] || sis.idx.has(id) || guardado(sis, id)) continue; const o = ondeFica(sis, e, setor); if (!o || Math.abs(((o.x / TAM) | 0) - setor.sx) > 1 || Math.abs(((o.z / TAM) | 0) - setor.sz) > 1 || !sis.sim.mundo.pronto(o.x, o.z)) continue;
    const j = sis.sim.jogador, l = acharVaga(sis, m, o.x, o.z, o.ang, o.raio || 30, true); if (!l || (j && !j.veiculo && Math.hypot(l.x - j.x, l.z - j.z) < m.comp / 2 + 1)) continue; sis.porNoMundo(montarUnico(sis, e, id, m, l));
  }
}
function montarUnico(sis, e, id, m, l) {
  const S = new Sorteio(mistura(sis.sim.semente, 'unico', id)), pecas = {}; for (const p of sis.b.conjuntos[m.conjunto]) pecas[p] = +S.entre(0.6, 0.9).toFixed(3); const diesel = m.combustiveis[0] === 'diesel', cheio = m.tanque_l * S.entre(0.22, 0.4), quando = -S.inteiro(8, 22) * 1440;
  const d = { id, modelo: e.modelo, unico: e.problema, x: l.x, z: l.z, k: l.k, y: l.y, ang: l.ang, estado: 'abandonado', cor: S.um(m.cores), placa: placaDe(S), historia: S.inteiro(0, 9999), pecas, tanque: { gasolina: diesel ? 0 : cheio, etanol: 0, diesel: diesel ? cheio : 0, agua: 0, nasc: quando }, carga: S.entre(0.6, 0.85), aguaRad: S.entre(0.75, 1), ferrugem: S.entre(0.12, 0.32), sujeira: S.entre(0.5, 0.75), sangue: S.entre(0.15, 0.45), amassado: { frente: S.entre(0.05, 0.3), tras: 0, esq: S.entre(0, 0.25), dir: 0 }, trancado: false, chave: `v_${id}`, chaveOnde: 'cabine', mala: { aberta: !!m.carga.aberta, trancada: false }, bancos: m.bancos.map(() => null), lootFator: 1.15 * (sis.sim.opcoes.saque ?? 1), modulos: [] };
  if (m.cofre) { d.cofre = { aberto: false, chave: `c_${id}`, onde: 'dono' }; d.mala.trancada = true; d.bancos[1] = { quem: 'cadaver', semente: S.inteiro(1, 1e9) }; d.alarme = { tem: true, toca: 0 }; }
  if (e.problema === 'motorista') { d.bancos[0] = { quem: 'serenado', vivo: true, vida: 1, acordado: false, semente: S.inteiro(1, 1e9) }; d.chaveOnde = 'dono'; d.sangueDentro = 0.6; } else if (e.problema === 'seco') { d.tanque = { gasolina: 0, etanol: 0, diesel: 0, agua: 0, nasc: quando }; d.chaveOnde = 'ignicao'; } else if (e.problema === 'bateria') { pecas.bateria = null; d.carga = 0; } else if (e.problema === 'pneu') { pecas[m.bitola ? 'pneu_dd' : 'pneu_d'] = 0; d.chaveOnde = 'ignicao'; } else if (e.problema === 'vela' && 'velas' in pecas) { pecas.velas = 0; d.chaveOnde = 'ignicao'; }
  return completar(sis, d);
}

// ---- o primeiro carro ---------------------------------------------------------------------------------------------
/** Perto de onde a pessoa acorda sempre há um carro ou uma moto que dá para salvar, com um defeito só e o conserto na própria mala. */
export function primeiroCarro(sis) {
  const { sim } = sis, j = sim.jogador, C = frota(sis).comeco; if (!C) return null; const S = new Sorteio(mistura(sim.semente, 'primeiro', Math.round(j.x), Math.round(j.z)));
  const serve = (v) => { const m = sis.modelo(v), d = Math.hypot(v.x - j.x, v.z - j.z); if (v.mexido || v.unico || d < C.raio[0] || d > C.raio[1] || !['carro', 'moto'].includes(m.classe) || !m.combustiveis?.length || m.sirene || v.modulos.length || v.tombado && m.bitola) return Infinity; const pe = sis.saida(v, 0); if (!pe || pe.aperto) return Infinity; return d + v.amassado.frente * 24 + (v.queimado || v.estado === 'depenado' ? 45 : 0) + (m.classe === 'moto' ? 12 : 0); };
  let v = null, nota = Infinity; for (const o of sis.lista) { const n = serve(o); if (n < nota) { nota = n; v = o; } }
  if (!v) { const modelo = S.chance(0.5) ? 'popular' : 'moto', m = sis.linha(modelo); for (let r = C.raio[0]; r < C.raio[1] && !v; r += 9) for (let i = 0; i < 9 && !v; i++) { const a = (i / 9) * Math.PI * 2 + r, l = acharVaga(sis, m, j.x + Math.sin(a) * r, j.z + Math.cos(a) * r, Math.round(a / 1.57) * 1.57, 4); if (l) v = sis.criar({ id: 'primeiro', modelo, x: l.x, z: l.z, k: l.k, ang: l.ang, cor: S.um(m.cores), placa: placaDe(S), historia: S.inteiro(0, 9999) }); } if (!v) return null; }
  const m = sis.modelo(v), duas = !m.bitola, flex = m.combustiveis.includes('gasolina'); for (const id in v.pecas) if (!(v.pecas[id] > 0.55)) v.pecas[id] = +S.entre(0.56, 0.8).toFixed(3); for (const l in v.amassado) v.amassado[l] = Math.min(0.14, v.amassado[l]);
  Object.assign(v, { queimado: false, perda: false, tombado: false, estado: 'inteiro', variante: null, trancado: false, portaAberta: null, torto: 0, surpresa: false, revistado: false, chaveOnde: 'cabine', carga: 0.72, aguaRad: 0.95, ferrugem: Math.min(0.38, v.ferrugem), lootFator: 1, comeco: true }); v.alarme.tem = false; v.mala.trancada = false; v.bancos = v.bancos.map((q) => (q?.quem === 'serenado' ? null : q)); if (!v.chave) v.chave = `v_${v.id}`;
  const tipo = flex ? 'gasolina' : m.combustiveis[0]; v.tanque = { gasolina: 0, etanol: 0, diesel: 0, agua: 0, nasc: sim.tempo.minutos - 12 * 1440, [tipo]: m.tanque_l * S.entre(0.2, 0.32) };
  const mala = (tipo_, extra) => { if (!sim.dados.itens[tipo_]) return; const i = itemVelho(sis, S, tipo_); Object.assign(i, { cond: Math.max(i.cond ?? 1, 0.7) }, extra); v.itens.push(i); }; v.itens = null; encherMala(sis, v); v.itens = v.itens.slice(0, 2);
  const defeito = S.um(duas ? ['velas', 'seco'] : ['pneu', 'pneu', 'seco']); if (defeito === 'pneu') { v.pecas.pneu_td = 0; mala('pneu_item'); mala('chave_roda'); mala('macaco_carro'); } else if (defeito === 'velas') { v.pecas.velas = 0; mala('vela_ignicao', { cond: 0.95 }); mala('chave_inglesa'); } else { v.tanque[tipo] = 0; mala(duas ? 'garrafao_20l' : 'galao_gasolina', { liquido: { tipo, litros: duas ? 5 : 8, nasc: sim.tempo.minutos - 12 * 1440, agua: 0 } }); }
  sis.medir(v); sis.tocado(v); return v;
}

// ---- dá ou não dá -------------------------------------------------------------------------------------------------
/** Morto de vez: queimou, ou a frente entrou no motor. */
export const perdido = (v) => !!v.queimado || !!v.perda;
/** O que separa este carro de andar: { id: 'anda'|'chave'|'falta'|'morto', falta: [ids], por, peca }. null para o que não tem motor. */
export function situacao(sis, v) {
  const m = sis.modelo(v), p = v.pecas, M = sis.b.motor; if (!m.combustiveis?.length || m.classe === 'barco') return null; if (perdido(v)) return { id: 'morto', falta: [], por: v.queimado ? 'queimado' : 'batido' }; const falta = [], qual = {}; const add = (f, peca) => { falta.push(f); qual[f] = peca; };
  if (v.tombado) add('tombado'); if ('motor' in p && !(p.motor > M.motor_min)) add('motor', 'motor'); if ('bateria' in p && !m.pedal) { if (!(p.bateria > 0.05)) add('bateria', 'bateria'); else if (forcaDaBateria(v) < M.gira_de) add('carga', 'bateria'); } if ('velas' in p && !(p.velas > M.vela_min)) add('velas', 'velas');
  let sem = null, murcho = null; for (const id in p) if (id.startsWith('pneu')) { if (p[id] === null) sem ??= id; else if (p[id] < sis.b.fisica.pneu_murcho_de) murcho ??= id; } if (sem) add('roda', sem); if (murcho) add('pneu', murcho); if (litros(v) < 0.3) add('seco');
  if (falta.length) return { id: 'falta', falta, qual }; return { id: sis.podeLigar(v) ? 'anda' : 'chave', falta };
}
/** O que se lê junto do carro. Curto: cabe na linha da tecla E. */
export function fraseDaSituacao(sis, v, s = situacao(sis, v)) {
  if (!s) return ''; const f = (k, x) => t(`veiculos.situacao.${k}`, x); if (s.id === 'morto') return f(`morto_${s.por}`); if (s.id === 'anda') return f(v.jaPegou ? 'anda_seu' : 'anda'); if (s.id === 'chave') return f('chave'); if (s.falta.length === 1) return f(s.falta[0]); const curto = (k) => f(`curto_${k}`); return s.falta.length === 2 ? f('dois', { a: curto(s.falta[0]), b: curto(s.falta[1]) }) : f('muitos', { a: curto(s.falta[0]), b: curto(s.falta[1]), n: s.falta.length - 2 });
}
/** O conserto que vem primeiro, já com o comando e com o que está à mão. */
export function primeiroConserto(sis, v, s = situacao(sis, v)) {
  if (!s || s.id === 'anda' || s.id === 'chave') return null; if (s.id === 'morto') return v.examinado ? null : { comando: 'ExaminarVeiculo', args: { veiculo: v } }; const f = s.falta.find((k) => k !== 'tombado'); if (!f) return null; const perto = (q) => sis.sim.itens.porPerto(q).map((e) => e.item).sort((a, b) => (b.cond ?? 1) - (a.cond ?? 1))[0] || null;
  if (f === 'seco') { const serve = sis.modelo(v).combustiveis; return { comando: 'AbastecerVeiculo', args: { veiculo: v, item: perto((i) => i.liquido?.litros > 0.05 && serve.includes(i.liquido.tipo)) } }; } if (f === 'motor') return { comando: 'ConsertarPeca', args: { veiculo: v, peca: 'motor', jeito: 'conserta' } }; const peca = s.qual[f], tipo = sis.tipoPeca(peca)?.item; return { comando: 'TrocarPeca', args: { veiculo: v, peca, item: perto((i) => i.tipo === tipo) } };
}
/** O que cada modelo raro conta para quem olha. */
export function historiaPropria(sis, v) { const c = `veiculos.historia.${v.modelo}`; if (temTexto(c)) { const l = frases(c); return l[v.historia % l.length]; } if (v.pilha) { const e = frases('veiculos.historia.engavetamento'); if (e.length) return e[v.historia % e.length]; } return null; }

// ---- cofre --------------------------------------------------------------------------------------------------------
export const cofreFechado = (sis, v) => !!sis.modelo(v).cofre && !v.cofre?.aberto;
export const temChaveDoCofre = (sis, v) => !!v.cofre && sis.sim.itens.todosDoJogador().some((i) => i.abre === v.cofre.chave);
/** A chave do cofre estava com o vigilante. */
export function acharChaveDoCofre(sis, v) { if (v.cofre?.onde !== 'dono' || v.cofre.aberto) return null; v.cofre.onde = 'pega'; sis.tocado(v); const nome = t('veiculos.chave_cofre', { veiculo: sis.nome(v) }); return sis.sim.itens.criar(sis.sim.dados.itens.chave ? 'chave' : 'chave_carro', { abre: v.cofre.chave, rotulo: nome, nome }); }

// ---- farol de busca -----------------------------------------------------------------------------------------------
/** O canhão de luz do teto procura o deles mais perto à frente. Quem leva o facho na cara fica sem ver por uns segundos. */
export function cuidarDaBusca(sis, v, dt) {
  const { sim } = sis, B = sis.b.busca; v.buscaAng ??= 0; if ((v.tBusca = (v.tBusca ?? 0) - dt) <= 0) {
    v.tBusca = 0.25; let alvo = null, nota = Infinity; for (const s of sim.serenados.perto(v.x, v.z, B.alcance)) { if (!s.vivo || s.k !== v.k) continue; const d = Math.hypot(s.x - v.x, s.z - v.z), a = giro(v.ang, Math.atan2(s.x - v.x, s.z - v.z)); if (Math.abs(a) > B.abre || d < 2.5) continue; const n = d + Math.abs(a - v.buscaAng) * 5 + (sim.segundos - (s.ofuscado ?? -99) < B.volta_s ? 16 : 0); if (n < nota) { nota = n; alvo = s; } } v.buscaEm = alvo?.id ?? null;
    if (alvo) { v.buscaAlvo = giro(v.ang, Math.atan2(alvo.x - v.x, alvo.z - v.z)); if (Math.abs(giro(v.buscaAng, v.buscaAlvo)) < 0.16) ofuscar(sis, v, alvo, B); }
  }
  const alvo = v.buscaEm != null ? v.buscaAlvo : Math.sin(sim.segundos * 0.5) * 0.7; v.buscaAng += limitar(giro(v.buscaAng, alvo), -B.gira_por_s * dt, B.gira_por_s * dt);
}
function ofuscar(sis, v, alvo, B) {
  const { sim } = sis, claro = limitar(sim.clima.agora(v.x, v.z).sol || 0, 0, 1), dura = B.cega_s * (1 - claro * 0.6); let n = 0; for (const s of sim.serenados.perto(alvo.x, alvo.z, B.junto)) { if (!s.vivo || sim.segundos - (s.ofuscado ?? -99) < B.volta_s || n >= B.max) continue; if (!sim.mundo.ve(v.x, v.z, v.y + 2.6, s.x, s.z, (s.y || 0) + 1.6)) continue; s.ofuscado = sim.segundos; s.tonto = Math.max(s.tonto || 0, dura); s.zonzo = Math.max(s.zonzo || 0, dura + 0.6); n++; } if (n && sis.dentro(v)) sis.dizer('veiculos.frase.busca_cegou', 'corpo', 60);
}
/** Sirene e farol de busca iluminam a rua. Mesmo formato de energia.luzes; objetos reaproveitados. */
const LUZ = Array.from({ length: 12 }, () => ({ id: '', tipo: 'sirene', x: 0, y: 0, z: 0, k: 0, cor: '', alcance: 0, forca: 0, ang: 0, abertura: 0, pisca: false })), acesas = [];
export function luzesExtras(sis) {
  acesas.length = 0; const por = (id, tipo, v, dx, cor, alcance, forca, ang, abertura) => { const e = LUZ[acesas.length]; if (!e) return; const m = v.f?.m || sis.modelo(v), s = Math.sin(v.ang), c = Math.cos(v.ang), u = abertura ? m.comp * 0.2 : 0; Object.assign(e, { id, tipo, x: v.x - c * dx + s * u, z: v.z + s * dx + c * u, y: v.y + m.alto + 0.15, k: v.k, cor, alcance, forca, ang, abertura }); acesas.push(e); };
  for (const v of sis.ativos) { if (!v.sirene && !v.busca) continue; const fraca = v.motor === 'ligado' ? 1 : limitar(v.carga * 2.4, 0.3, 1); if (v.sirene) { const o = Math.sin(sis.sim.segundos * 13), m = v.f?.m || sis.modelo(v); por(`sir_a_${v.id}`, 'sirene', v, -m.larg * 0.3, '#ff3226', 12, fraca * Math.max(0.05, 1.5 * o), 0, 0); por(`sir_b_${v.id}`, 'sirene', v, m.larg * 0.3, '#3a6cff', 12, fraca * Math.max(0.05, -1.7 * o), 0, 0); } if (v.busca) por(`busca_${v.id}`, 'farol', v, 0, '#f2f4ff', 26, 1.25 * fraca, v.ang + (v.buscaAng || 0), 0.2); } return acesas;
}
