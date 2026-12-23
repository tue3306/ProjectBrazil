// Laboratório do sono (seção 5.1): um quarto igual para todas as noites, com temperatura, umidade e barulho na mão da prova.
// A qualidade não é lida de dentro do jogo: sai do quanto o cansaço cai enquanto a pessoa dorme, que é o que o jogador sente.
import { assert, dados, patio, minutos, ateHora, SEM_FOME, encostar, fazer, tentar, dar } from './apoio_fases.js';
/** S do prompt: acordado, S = 1 - (1 - S0)·exp(-h/18,2); C = cos(2π(hora - 4)/24); fadiga = 100·(S + 0,12·C). */
export const C = (hora) => Math.cos((2 * Math.PI * (hora - 4)) / 24);
export const S_ACORDOU = 0.093;
export const fadigaEsperada = (horasAcordado, hora, S0 = S_ACORDOU) => Math.min(100, Math.max(0, 100 * (1 - (1 - S0) * Math.exp(-horasAcordado / 18.2) + 0.12 * C(hora))));
/** Pressão de sono (S) que o jogo está usando, tirada da fadiga pública. */
export const pressao = (sim) => sim.sono.fadiga() / 100 - 0.12 * C(sim.tempo.hora);
export const LAB = { x: 12.5, z: 31.5, k: 0 };   // meio do quarto da casa do pátio

/** Quarto de prova. ar: { temp, umid, barulho } muda na hora em que a prova quiser. local: id em moveis.json, ou null para o chão. */
export async function quarto({ local = 'cama_solteiro', temp = 24, umid = 0.5, opcoes = {}, pessoa = {}, semente = 'sono', mosquiteiro = true, pontos } = {}) {
  const sim = await patio({ ...LAB, semente, pessoa, pontos, opcoes: { ...SEM_FOME, minutosPorDia: 24, ...opcoes } }); const ar = { temp, umid, barulho: false };
  const sol = () => Math.max(0, Math.sin(((sim.tempo.hora - 6) / 12) * Math.PI)); Object.assign(sim.clima, { agora: () => ({ temp: ar.temp, umidade: ar.umid, vento: { x: 1, z: 0, forca: 0.05 }, nuvens: 0.3, chuva: 0, neblina: 0, raio: false, sol: sol(), lua: 0.3, estado: 'limpo' }), umidadeEm: () => ar.umid, temperaturaEm: () => ar.temp });
  const emitir = sim.som.emitir.bind(sim.som); sim.som.emitir = (s) => (ar.barulho ? emitir(s) : undefined);
  for (const o of sim.mundo.objetosEm(10, 30, 0).slice()) if (o.tipo === 'cama_solteiro') sim.mundo.tirar(o);
  const obj = local ? sim.mundo.por({ tipo: local, x: 10, z: 30, k: 0, r: 0 }) : null; if (mosquiteiro) try { dar(sim, 'mosquiteiro'); } catch { /* sem inventário ainda: as noites normais não dependem dele; a prova do pernilongo, sim */ } return { sim, ar, obj };
}
/** Fica acordado até a hora de deitar e confere que o cansaço chegou onde devia; sem isso não há o que medir. */
export function ateDeitar(lab, hora = 23) { ateHora(lab.sim, hora); const f = lab.sim.sono.fadiga(); assert.ok(lab.sim.jogador.vivo && !lab.sim.jogador.dormindo, `Às ${hora}h a pessoa devia estar viva e acordada.`); assert.ok(f > 40, `Depois de ${hora - 7} h acordada a fadiga devia estar perto de ${fadigaEsperada(hora - 7, hora).toFixed(0)}, veio ${f}. Sem cansaço não dá para medir o sono.`); }
/** Deita e espera dormir de verdade (o cansaço começa a cair). Devolve quantos minutos levou. */
export function pegarNoSono(lab, args = {}, max = 240) {
  const { sim, obj } = lab; if (obj) encostar(sim, obj); else if (!sim.jogador.veiculo) sim.jogador.por(LAB.x, LAB.z, 0); const r = sim.comandos.executar('Dormir', { ...(obj ? { obj } : {}), ate: (sim.tempo.hora + 9) % 24, despertador: false, ...args }); assert.ok(r.ok, `Dormir foi recusado com a pessoa cansada (fadiga ${sim.sono.fadiga().toFixed(0)}): "${r.motivo}".`);
  let maior = pressao(sim), quando = 0, dormiu = false; const n = minutos(sim, max, { aCada: (s, m) => { const p = pressao(s); if (p > maior) { maior = p; quando = m; } dormiu = p < maior - 0.003; return dormiu; } }); assert.ok(dormiu, `Deitou às ${sim.tempo.relogio} e em ${max} minutos não pegou no sono: o cansaço não caiu (pressão ${maior.toFixed(3)} → ${pressao(sim).toFixed(3)}).`); return Math.min(n, quando);
}
/** Qualidade medida: inverte S = S0·exp(-horas·qualidade/4,2) num trecho da noite. durante(lab, minuto) mantém a condição (molhar, fazer barulho). */
export function medir(lab, { espera = 12, janela = 120, durante, minimo = 40 } = {}) {
  const { sim } = lab; let fim = null; const tirar = sim.eventos.em('acordou', (e) => { fim ??= { motivo: e.motivo, m: 0 }; }); const cada = (s, m) => { durante?.(lab, m); return !!fim; };
  minutos(sim, espera, { aCada: cada }); const s0 = pressao(sim), t0 = sim.tempo.minutos; let s1 = s0, t1 = t0; if (!fim) minutos(sim, janela, { aCada: (s, m) => { if (fim) return true; durante?.(lab, m); if (!fim) { s1 = pressao(s); t1 = s.tempo.minutos; } return !!fim; } }); tirar();
  const min = t1 - t0; return { q: min >= minimo ? (-4.2 / (min / 60)) * Math.log(s1 / s0) : NaN, minutos: min, acordou: fim };
}
/** Noite inteira de prova: dia acordado → antes(lab) às 21h30 → deita às 23h → mede → acorda → motivos. */
export async function noite({ antes, deitando, durante, args, ...op } = {}) {
  const lab = await quarto(op); if (antes) { ateHora(lab.sim, 21.5); antes(lab); } ateDeitar(lab); deitando?.(lab); const latencia = pegarNoSono(lab, typeof args === 'function' ? args(lab) : args); const m = medir(lab, { durante }); let ultima = null; if (!m.acordou) { tentar(lab.sim, 'Acordar'); minutos(lab.sim, 1); } ultima = lab.sim.sono.ultimaNoite ?? null; return { ...m, latencia, noite: ultima, motivos: (ultima?.motivos ?? []).join(' '), lab };
}
/** Procura a temperatura em que esta pessoa dorme melhor: é o "confortável" do jogo, que o prompt não fixa em graus. */
export async function conforto() { let melhor = null; for (const temp of [24, 22, 26, 20]) { const n = await noite({ temp }); if (!melhor || n.q > melhor.q) melhor = { ...n, temp }; if (melhor.q > 0.985) break; } return melhor; }
export const perto = (v, alvo, tol) => Math.abs(v - alvo) <= tol;
export const doItem = (texto) => Object.keys(dados.itens).filter((i) => texto.test(i));
export { fazer };
