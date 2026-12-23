// Uma semana inteira no Morro da Alvorada, no mapa de verdade, com um jogador automático que só usa comandos do contrato.
// O dia tem 12 minutos reais em vez de 60 para a semana caber em 50 s: 20.160 passos de 0,25 s. O próprio jogo promete dormir a 120x
// (480 passos de 0,25 s por segundo real), então cada passo tem de custar menos de 2,1 ms, e a semana inteira menos de 42 s.
import { noMapa, dados, ctx } from '../apoio.js';
import { Simulacao } from '../../jogo/sim/simulacao.js';
import { geradorNaHora } from '../../jogo/world/geradores.js';
import { ALVORADA, sorteioDaProva, ouvirTextos, lutador, totalNoMapa, dist } from './fase4_5_ajuda.js';

const DT = 0.25, LIMITE = 45;
export const reabrir = (d) => Simulacao.carregar(JSON.parse(JSON.stringify(d)), { dados, gerador: geradorNaHora(ctx(d.cabecalho.semente)) });
/** Procura número quebrado (NaN, infinito) e quantidade negativa em qualquer canto de um valor salvo. */
export function numerosRuins(v, onde, l = [], fundo = 0) { if (l.length > 12 || fundo > 14) return l; if (typeof v === 'number') { if (!Number.isFinite(v)) l.push(`${onde} = ${v}`); else if (v < -1e-6 && /\.(qtd|litros|cond|cheio|combustivel)$/.test(onde)) l.push(`${onde} = ${v}`); } else if (v && typeof v === 'object') for (const [k, x] of ArrayBuffer.isView(v) ? [] : Object.entries(v)) numerosRuins(x, `${onde}.${k}`, l, fundo + 1); return l; }
/** O salvamento troca NaN por null; por isso os seres são olhados ao vivo. */
const vivoRuim = (sim) => { const l = []; for (const s of sim.seres()) for (const c of ['x', 'y', 'z', 'k', 'ang', 'vel']) if (s[c] !== undefined && s[c] !== null && !Number.isFinite(s[c])) l.push(`${s.tipo ?? 'jogador'} ${s.id ?? ''}.${c} = ${s[c]}`); const n = [...(sim.corpo.niveis?.() || []), ...(sim.mente.niveis?.() || [])].filter((x) => !(x.nivel >= 0 && x.nivel <= 4)); for (const x of n) l.push(`nível de ${x.id} = ${x.nivel}`); return l; };

/** modo 'caseiro': fica em casa fechada, come, bebe e dorme. modo 'andarilho': anda pelo morro de dia e de noite, abre porta e briga. */
export async function semana({ semente, modo, dias = 7, opcoes = {}, salvarNoDia }) {
  const t0 = performance.now(); let sim = await noMapa({ semente, lugar: ALVORADA, opcoes: { minutosPorDia: 12, ...opcoes } }); sim.acoes.cancelar('prova'); /* ação fantasma do começo: cobrada em fase5_gente.test.js */ const r = { dias: 0, mortes: [], recusas: {}, textosPorDia: [], ruins: [], tamanhos: [], cena: 0, dormiu: 0, andou: 0, salvou: null, tempo: 0, lento: null, passos: 0 };
  const inicio = sim.tempo.minutos, s = sorteioDaProva('semana', semente); let casa = { x: sim.jogador.x, z: sim.jogador.z, k: sim.jogador.k }, textos, briga; const falhas = [];
  const ligar = () => { textos = ouvirTextos(sim); briga = lutador(sim); sim.eventos.em('jogador:morreu', (e) => r.mortes.push({ dia: Math.floor((sim.tempo.minutos - inicio) / 1440) + 1, causa: String(e.causa ?? 'sem causa') })); }; ligar();
  const cmd = (nome, args) => { const x = sim.comandos.executar(nome, args); if (!x.ok) r.recusas[`${nome}: ${x.motivo}`] = (r.recusas[`${nome}: ${x.motivo}`] || 0) + 1; return x.ok; };
  const recebe = (tipo, extra) => { const i = sim.itens.criar(tipo, extra); return i && sim.itens.dar(i) ? i : null; };
  const fecha = () => { for (const o of sim.mundo.objetosPerto(sim.jogador.x, sim.jogador.z, 12, sim.jogador.k)) if (o.lado !== undefined && o.aberta) sim.mundo.mudar(o, { aberta: false }); };
  const guarda = () => { for (const f of sim.falhas) { const c = `${f.sistema}.${f.metodo}: ${f.erro.message}`; const a = falhas.find((x) => x.c === c); if (a) a.vezes = Math.max(a.vezes, f.vezes); else falhas.push({ c, vezes: f.vezes, onde: String(f.erro.stack).split('\n').slice(1, 3).map((x) => x.trim().replace(/^at /, '')).join(' < ') }); } r.eventosQuebrados = (r.eventosQuebrados || 0) + sim.eventos.falhas; };
  let rumo = 0, xa = 0, za = 0, refeicao = -1, hojeVistos = new Set(), lidos = 0, deitou = -1;
  for (let n = 0; ; n++) {
    const min = sim.tempo.minutos - inicio; if (min >= dias * 1440) break; const j = sim.jogador, h = sim.tempo.hora;
    if (n % 64 === 0) { r.tempo = (performance.now() - t0) / 1000; if (r.tempo > LIMITE) { r.lento = `parou no dia ${Math.floor(min / 1440) + 1} de ${dias}: ${n} passos em ${r.tempo.toFixed(0)} s, ou ${((r.tempo * 1000) / n).toFixed(1).replace('.', ',')} ms por passo (precisa de menos de 2,1)`; break; } }
    if (!j.vivo) { if (j.dormindo) j.dormindo = false; await sim.outraPessoa({ pessoa: { nome: `Pessoa ${r.mortes.length + 1}` }, lugar: ALVORADA }); casa = { x: sim.jogador.x, z: sim.jogador.z, k: sim.jogador.k }; briga = lutador(sim); deitou = -1; continue; }
    if (n % 40 === 0) { const l = vivoRuim(sim); if (l.length && r.ruins.length < 12) r.ruins.push(...l); r.cena = Math.max(r.cena, sim.serenados.lista.filter((q) => q.vivo).length); for (; lidos < textos.length; lidos++) hojeVistos.add(textos[lidos].texto); }
    const vez = Math.floor((min + 60) / 300); if (!j.dormindo && vez !== refeicao && !sim.acoes.atual) { refeicao = vez; const c = recebe('bolacha'), a = recebe('agua_mineral'), b = recebe('agua_mineral'); if (c) cmd('ComerItem', { item: c }); for (const i of [a, b]) if (i) cmd('BeberItem', { item: i }); }
    const noite = h >= 22 || h < 6, dorme = noite && (modo === 'caseiro' || h < 2); if (dorme && !j.dormindo && !sim.acoes.atual && min - deitou > 90) { deitou = min; if (dist(j, casa) > 1) { await sim.mundo.esperar(casa.x, casa.z); j.por(casa.x, casa.z, casa.k); } fecha(); const cama = sim.mundo.objetosPerto(j.x, j.z, 6, j.k).find((o) => /colchao|cama|rede|sofa/.test(o.tipo)); if (!(cama && cmd('Dormir', { obj: cama, ate: 6, despertador: false }))) cmd('Dormir', { ate: 6, despertador: false }); } if (j.dormindo) { r.dormiu += DT; if (!noite && h > 11) cmd('Acordar', {}); }
    Object.assign(j.querer, { x: 0, z: 0, correr: false, agachar: false, mira: null });
    if (modo === 'andarilho' && !j.dormindo && !sim.acoes.atual) { const perto = sim.serenados.lista.some((q) => q.vivo && q.k === j.k && dist(q, j) < 5); if (perto) briga(DT); else { if (n % 8 === 0) { if (Math.hypot(j.x - xa, j.z - za) < 1) { rumo = s.entre(-Math.PI, Math.PI); for (const o of sim.mundo.objetosPerto(j.x, j.z, 2, j.k)) if (o.lado !== undefined && !o.aberta && sim.comandos.motivo('AbrirPorta', { obj: o }) === null) sim.comandos.executar('AbrirPorta', { obj: o }); } xa = j.x; za = j.z; } j.querer.x = Math.sin(rumo); j.querer.z = Math.cos(rumo); } }
    const x = j.x, z = j.z; sim.passo(DT); r.passos++; r.andou += Math.hypot(j.x - x, j.z - z);
    if (Math.floor((sim.tempo.minutos - inicio) / 1440) > r.dias) {
      r.dias++; r.textosPorDia.push(hojeVistos.size); hojeVistos = new Set(); const d = sim.salvar(); r.tamanhos.push(JSON.stringify(d).length); numerosRuins(d, 'salvo', r.ruins);
      if (salvarNoDia === r.dias) { const retrato = (q) => ({ minuto: Math.round(q.tempo.minutos * 100) / 100, x: Math.round(q.jogador.x * 100) / 100, z: Math.round(q.jogador.z * 100) / 100, k: q.jogador.k, vivo: q.jogador.vivo, bolsos: q.itens.todosDoJogador().map((i) => `${i.tipo} ${i.qtd}`).sort().join(), infectados: totalNoMapa(q), gente: q.npcs.lista.map((g) => g.nome).sort().join() }); const antes = retrato(sim); guarda(); sim = await reabrir(d); const depois = retrato(sim); sim.passo(DT); /* quem está em cena pode entrar no primeiro passo */ const cena = retrato(sim); r.salvou = { antes, depois: { ...depois, infectados: cena.infectados, gente: cena.gente } }; lidos = 0; ligar(); }
    }
  }
  guarda(); r.falhas = falhas; r.vivo = sim.jogador.vivo; r.sim = sim; return r;
}
