// Comandos do painel de depuração (F3) e das ferramentas: hora, clima, umidade, item, lugar, IA parada, infectado novo e corpo inteiro.
// Só existem depois de registrarDepuracao(sim): numa partida comum ninguém os chama. Passam por sim.comandos, como qualquer mudança.
import { t } from '../core/texto.js'; import { limitar } from '../core/contas.js'; import { LARGURA, ALTURA_MAPA, K_MIN, K_MAX } from '../world/tabelas.js'; import { NADA } from '../world/mundo.js';
const PENSAM = ['serenados', 'populacao', 'npcs', 'animais']; const num = (v, a, b) => typeof v === 'number' && Number.isFinite(v) && v >= a && v <= b;

/** Camada com piso naquele ponto: a pedida, senão o térreo, senão a primeira que houver. */
export function camadaLivre(mundo, x, z, k) { const serve = (q) => !Number.isNaN(mundo.altura(x, z, q)); if (k !== undefined && serve(k)) return k; for (const q of [0, 1, 2, 3, 4, 5, 6, 7, 8, -1, -2]) if (q >= K_MIN && q <= K_MAX && serve(q)) return q; return NADA; }
/** Célula livre mais perto de (x, z), em espiral. Devolve { x, z, k } ou null. */
export function lugarLivre(mundo, x, z, k, raio = 24) {
  const cx = Math.floor(x), cz = Math.floor(z); for (let r = 0; r <= raio; r++) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue; const px = cx + a, pz = cz + b; if (px < 1 || pz < 1 || px >= LARGURA - 1 || pz >= ALTURA_MAPA - 1) continue; const q = camadaLivre(mundo, px, pz, k); if (q !== NADA && !mundo.solido(px, pz, q)) return { x: px + 0.5, z: pz + 0.5, k: q }; } return null;
}
/** Leva o jogador até lá, esperando o mapa carregar. Devolve o lugar em que parou ou null. */
export async function irPara(sim, x, z, k) {
  x = limitar(x, 2, LARGURA - 3); z = limitar(z, 2, ALTURA_MAPA - 3); const parado = sim.pausado; sim.pausado = true; /* com o relógio andando, o mundo em volta do corpo soltaria o setor de longe que acabou de chegar */ try { await sim.mundo.esperar(x, z); } finally { sim.pausado = parado; } const l = lugarLivre(sim.mundo, x, z, k); if (!l) return null; const j = sim.jogador; j.agarrado = null; j.pulo = null; j.por(l.x, l.z, l.k); sim.mundo.aoRedor(l.x, l.z); return l;
}
export function registrarDepuracao(sim) {
  if (sim.depuracao) return sim.depuracao; const d = (sim.depuracao = { iaParada: false, umidade: null, clima: null, indo: null }); const reg = (nome, validar, executar) => sim.comandos.registrar(nome, { validar: (s, a) => validar(a), executar: (s, a) => executar(a) });
  // O relógio só anda para a frente: voltar no tempo faria comida desapodrecer e planta encolher.
  reg('DepurarHora', ({ hora }) => (num(hora, 0, 24) ? null : t('depuracao.motivo.hora')), ({ hora }) => { const tempo = sim.tempo, dia = Math.floor(tempo.minutos / 1440) * 1440; let alvo = dia + hora * 60; if (alvo <= tempo.minutos) alvo += 1440; tempo.minutos = alvo; return { minutos: alvo }; });
  reg('DepurarClima', ({ estado }) => (estado === null || Object.hasOwn(sim.dados.climas, estado) ? (typeof sim.clima.forcar === 'function' ? null : t('depuracao.motivo.clima')) : t('depuracao.motivo.clima')), ({ estado, horas = 6 }) => { d.clima = estado; if (estado !== null && sim.clima.forcar(estado, limitar(horas, 0.5, 72)) === false) return { ok: false, motivo: t('depuracao.motivo.clima') }; return {}; });
  reg('DepurarUmidade', ({ valor }) => (valor === null || num(valor, 0, 1) ? null : t('depuracao.motivo.umidade')), ({ valor }) => { sim.clima.fixarUmidade(valor); d.umidade = valor; });
  reg('DepurarItem', ({ tipo, qtd = 1 }) => (!Object.hasOwn(sim.dados.itens, tipo) ? t('depuracao.motivo.item') : num(qtd, 1, 500) ? null : t('depuracao.motivo.qtd')), ({ tipo, qtd = 1 }) => { const item = sim.itens.criar(tipo, { qtd: Math.round(qtd) }); return { item, coube: !!sim.itens.dar(item) }; });
  reg('DepurarIr', ({ x, z }) => (num(x, 0, LARGURA) && num(z, 0, ALTURA_MAPA) ? (d.indo ? t('depuracao.motivo.indo') : null) : t('depuracao.motivo.mapa')), ({ x, z, k }) => { d.indo = irPara(sim, x, z, k).finally(() => { d.indo = null; }); return { promessa: d.indo }; });
  reg('DepurarIA', () => null, ({ parada }) => { d.iaParada = !!parada; for (const n of PENSAM) { const s = sim[n]; if (parada && !s.__passo) { s.__passo = Object.hasOwn(s, 'passo') ? s.passo : null; s.passo = () => { for (const q of s.lista || []) { q.xa = q.x; q.ya = q.y; q.za = q.z; q.anga = q.ang; q.vel = 0; } }; s.__passo ??= true; } else if (!parada && s.__passo) { if (s.__passo === true) delete s.passo; else s.passo = s.__passo; delete s.__passo; } } });
  reg('DepurarNascer', ({ x, z, n = 1 }) => (!num(x, 0, LARGURA) || !num(z, 0, ALTURA_MAPA) || !sim.mundo.pronto(x, z) ? t('depuracao.motivo.mapa') : num(n, 1, 300) ? null : t('depuracao.motivo.qtd')), ({ x, z, k, n = 1, tipo = 'comum', raio = 12 }) => { const so = sim.sementes.para('depuracao'); let feitos = 0; for (let i = 0; i < n; i++) { const a = so.entre(0, 6.283), r = Math.sqrt(so.n()) * raio, l = lugarLivre(sim.mundo, x + Math.sin(a) * r, z + Math.cos(a) * r, k, 6); if (!l) continue; sim.serenados.criar({ tipo, x: l.x, z: l.z, k: l.k, y: sim.mundo.alturaSuave(l.x, l.z, l.k), ang: so.entre(-3.14, 3.14) }); feitos++; } return feitos ? { feitos } : { ok: false, motivo: t('depuracao.motivo.mapa') }; });
  reg('DepurarMatar', () => null, ({ raio = 30 }) => { const j = sim.jogador, l = sim.serenados.perto(j.x, j.z, raio); for (const s of l) for (let i = 0; i < 6 && s.vivo; i++) sim.serenados.ferir(s, { parte: 'cabeca', dano: 200, tipo: 'contusao', dx: 0, dz: 1, de: j }); return { mortos: l.filter((s) => !s.vivo).length }; });
  // Refaz a conta das regiões como se tivessem passado tantos dias, sem mexer no relógio do mundo.
  reg('DepurarColapso', ({ dias = 1 }) => (num(dias, 1, 90) ? null : t('depuracao.motivo.dias')), ({ dias = 1 }) => sim.colapso.adiantar(dias));
  reg('DepurarCrise', ({ tipo }) => (!tipo || Object.hasOwn(sim.dados['balance/colapso'].surtos, tipo) ? null : t('depuracao.motivo.mapa')), ({ tipo = null }) => { const j = sim.jogador; sim.colapso.marcarSurto(sim.colapso.regiaoEm(j.x, j.z), tipo, true); sim.colapso.hora(); });
  // Recomeça corpo, saúde, mente e febre como em quem acabou de nascer. Os itens ficam.
  reg('DepurarCorpo', () => (sim.jogador.vivo ? null : t('depuracao.motivo.morto')), () => { for (const n of ['corpo', 'saude', 'infeccao', 'mente', 'sono']) sim[n].comecar(); sim.jogador.agarrado = null; });
  return d;
}
