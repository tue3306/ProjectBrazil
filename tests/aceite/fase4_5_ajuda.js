// Ajuda das provas de aceite das fases 4 e 5 (QA independente). Só usa o que docs/CONTRATO.md promete:
// comandos, eventos e leituras públicas. Nada aqui conhece o miolo de sistema nenhum.
import assert from 'node:assert/strict';
import { noPatio, rodar } from '../apoio.js';
import { Sorteio, mistura } from '../../jogo/core/sementes.js';
import { anguloPara } from '../../jogo/core/contas.js';

export const PASSO = 1 / 30;
export const CACANDO = ['perseguindo', 'atacando'];
export const num = (v, casas = 2) => (typeof v === 'number' ? v.toFixed(casas).replace('.', ',') : String(v));
/** Curva do prompt mestre, seção 2: atividade = smoothstep(0.25, 0.85, umidade_local). Escrita aqui de novo, de propósito. */
export const curvaDoPrompt = (u) => { const t = Math.max(0, Math.min(1, (u - 0.25) / 0.6)); return t * t * (3 - 2 * t); };
/** Sorteio só da prova: não mexe nos sorteios do jogo. */
export const sorteioDaProva = (...partes) => new Sorteio(mistura('aceite', ...partes));

/** Cada arquivo de prova tem menos de 50 s. Passou do limite: falha dizendo até onde foi, em vez de travar a fila. */
export function relogio(limite = 42) {
  const t0 = performance.now(); return { get s() { return (performance.now() - t0) / 1000; }, confere(onde) { const s = (performance.now() - t0) / 1000; if (s > limite) assert.fail(`A simulação está lenta demais para a prova: ${num(s, 0)} s e ainda estava em ${onde}.`); } };
}
/** Pátio sem ninguém: só entra em cena quem a prova colocar. */
export async function patio({ semente = 'aceite', x = 80.5, z = 90.5, k = 0, opcoes = {} } = {}) {
  const sim = await noPatio({ semente, lugar: { x, z, k }, opcoes: { populacao: 0, npcs: 0, ondas: 'desligadas', cheiro: 'desligado', ...opcoes } });
  assert.equal(sim.serenados.lista.length, 0, `Com opcoes.populacao = 0 o mundo devia começar sem serenados; vieram ${sim.serenados.lista.length}.`);
  sim.acoes.cancelar('prova'); return sim; // ação fantasma do começo da partida: cobrada à parte, em fase5_gente.test.js
}
/** Segura o tempo num estado só, pelas três leituras públicas do clima (agora, umidadeEm, temperaturaEm). */
export function climaFixo(sim, { umidade, chuva = 0, temp = 26, neblina = 0, vento = 0.1, sol = 0.9, lua = 0.5 }) {
  const c = sim.clima, a = { temp, umidade, vento: { x: 1, z: 0, forca: vento }, nuvens: chuva ? 1 : 0.1, chuva, neblina, raio: false, sol, lua, estado: chuva > 0.7 ? 'temporal' : chuva > 0 ? 'chuva' : 'limpo' };
  c.agora = () => a; c.umidadeEm = () => umidade; c.temperaturaEm = () => temp; for (const m of ['passo', 'minuto', 'hora', 'dia']) c[m] = () => {};
}
export function porSerenado(sim, x, z, extra = {}) {
  const k = extra.k ?? 0; const s = sim.serenados.criar({ x, z, k, y: sim.mundo.altura(x, z, k), ...extra });
  assert.ok(s && sim.serenados.lista.includes(s), 'serenados.criar() devia devolver o serenado e pô-lo em serenados.lista.'); return s;
}
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const olhando = (de, para) => anguloPara(para.x - de.x, para.z - de.z);
export const caca = (s) => CACANDO.includes(s.estado);

/** Avança o relógio rodando só alguns sistemas (um minuto de jogo por vez dentro de cada um). Serve para dias de clima, ferida e febre sem simular a cidade inteira. ate() verdadeiro para antes. */
export function avancarSo(sim, nomes, minutos, ate) {
  const l = nomes.map((n) => { assert.ok(sim[n], `Falta o sistema sim.${n}.`); return sim[n]; }); const dt = 0.25, fim = sim.tempo.minutos + minutos;
  while (sim.tempo.minutos < fim - 1e-6) {
    sim.segundos += dt; for (const s of l) s.passo(dt);
    sim.tempo.avancar(dt, (m) => { for (const s of l) s.minuto(m); sim.eventos.emitir('minuto', { minuto: m }); if (m % 60 === 0) { for (const s of l) s.hora(); sim.eventos.emitir('hora', { hora: sim.tempo.hora }); } if (m % 1440 === 0) { for (const s of l) s.dia(); sim.eventos.emitir('dia', { dia: sim.tempo.dia }); } });
    if (ate?.()) return true;
  }
  return false;
}
/** Leva o relógio até a próxima vez que der a hora h, só com o clima andando. */
export function irParaHora(sim, h) { const falta = ((h - sim.tempo.hora + 24) % 24) * 60; avancarSo(sim, ['clima', 'ambiente'], falta); }

/** Guarda todo texto que chega ao jogador, com o minuto em que chegou. */
export function ouvirTextos(sim) {
  const l = []; for (const nome of ['frase', 'aviso', 'fala', 'radio']) sim.eventos.em(nome, (e) => l.push({ minuto: sim.tempo.minutos, nome, texto: String(e.texto ?? '') })); return l;
}
export const sinais = (sim) => { const l = sim.clima.sinais?.(); return Array.isArray(l) ? l.map((s) => String(s?.texto ?? s?.frase ?? s)) : []; };
export const semAcento = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Executa um comando e, se ele começar uma ação demorada, espera ela acabar com o jogo inteiro rodando. */
export function fazer(sim, comando, args, { ate = 90 } = {}) {
  const r = sim.comandos.executar(comando, args); if (!r.ok) return r;
  for (let t = 0; t < ate && sim.acoes.atual; t += 0.1) rodar(sim, 0.1, 0.05); return r;
}
/** Cria o item, entrega ao jogador e o põe na mão. */
export function armar(sim, tipo, extra) {
  const item = sim.itens.criar(tipo, extra); assert.equal(sim.itens.dar(item), true, `sim.itens.dar(${tipo}) devia caber num jogador de bolsos vazios.`); const r = fazer(sim, 'Equipar', { item, mao: 'dir' });
  assert.equal(r.ok, true, `Equipar ${tipo} foi negado: "${r.motivo}".`); assert.equal(sim.jogador.maos.dir?.tipo, tipo, `Depois de Equipar, a mão direita devia ter ${tipo} e tem ${sim.jogador.maos.dir?.tipo ?? 'nada'}.`); return sim.jogador.maos.dir;
}
export const quadroDoCorpo = (sim) => { const q = sim.saude.quadro?.(); assert.ok(q && Array.isArray(q.partes), 'sim.saude.quadro() devia devolver { partes: [...], doencas: [...] } para a tela do corpo (contrato, seção 10).'); return q; };
export const ferimentos = (sim) => quadroDoCorpo(sim).partes.flatMap((p) => (p.ferimentos || []).map((f) => ({ ...f, parte: p.id })));
export const nivelDe = (sim, id) => { const n = sim.corpo.niveis?.().find((x) => x.id === id); assert.ok(n, `sim.corpo.niveis() devia trazer "${id}" e trouxe [${(sim.corpo.niveis?.() || []).map((x) => x.id)}].`); return n.nivel; };

/** Jogador automático de briga: encara o mais perto, bate quando alcança, finaliza quem caiu, se solta de agarrão e recua sem fôlego. */
export function lutador(sim) {
  let espera = 0; const j = sim.jogador; const usa = (nome, args, pausa) => { const r = sim.comandos.executar(nome, args); espera = r.ok ? pausa : 0.1; return r.ok; };
  return (dt) => {
    espera -= dt; j.querer.x = j.querer.z = 0; if (!j.vivo) return; const l = sim.serenados.lista.filter((s) => s.vivo && s.k === j.k && dist(s, j) < 40).sort((a, b) => dist(a, j) - dist(b, j)); const s = l[0]; if (!s) { j.querer.mira = null; return; }
    const ang = olhando(j, s), d = dist(j, s); j.querer.mira = ang; if (j.agarrado) { if (espera <= 0) usa('SoltarSe', {}, 0.25); return; }
    if (s.estado === 'caido' && d < 1.9) { if (espera <= 0 && !usa('Finalizar', { ser: s }, 0.8)) usa('Atacar', { ang }, 0.4); return; }
    const cansado = (sim.corpo.niveis?.().find((n) => n.id === 'folego')?.nivel ?? 0) >= 3; if (cansado && d < 2.5) { j.querer.x = -Math.sin(ang); j.querer.z = -Math.cos(ang); if (d < 1.3 && espera <= 0) usa('Empurrar', { ang }, 0.5); return; }
    if (d < 1.5 && espera <= 0) usa('Atacar', { ang }, 0.35);
  };
}
export const rodarCom = (sim, segundos, dt, fn) => { for (let i = 0, n = Math.round(segundos / dt); i < n; i++) { if (fn(dt, i * dt) === false) return i * dt; sim.passo(dt); } return segundos; };

/** Casa de cima do pátio (x 22 a 29, z 30 a 37). Fecha tudo com parede; abre só o que a prova pedir na face leste, em (29, 33). */
export function vedarCasa(sim, leste = 'parede') {
  const m = sim.mundo; const tapa = (x, z, lado) => { const o = m.abertura(x, z, 0, lado); if (o) m.tirar(o); m.mudarParede(x, z, 0, lado, 'parede'); }; tapa(22, 34, 3); tapa(26, 37, 2); if (leste === 'parede') return null;
  const janela = leste.startsWith('janela'); m.mudarParede(29, 33, 0, 1, janela ? 'janela' : 'porta'); return m.por({ tipo: leste, x: 29, z: 33, k: 0, r: 1, lado: 1, aberta: false, trancada: false, quebrada: false });
}

// ---- mapa de verdade -------------------------------------------------------------------------------------------------
/** Centro do Morro da Alvorada no mapa desenhado (índice 10 em regioes) e um ponto do mesmo morro a mais de 400 m dali. */
export const ALVORADA = { x: 4372, z: 1050, procurar: true }, LONGE = { x: 3990, z: 1330 };
export const LARG = 192, ALT = 128;
/** Quantos infectados há no mapa inteiro, pela leitura pública populacao.noBloco. */
export const totalNoMapa = (sim) => { let n = 0; for (let bz = 0; bz < ALT; bz++) for (let bx = 0; bx < LARG; bx++) n += sim.populacao.noBloco(bx, bz); return n; };
export const noRaio = (sim, x, z, raio) => { let n = 0; const b = Math.ceil(raio / 32), cx = Math.floor(x / 32), cz = Math.floor(z / 32); for (let bz = cz - b; bz <= cz + b; bz++) for (let bx = cx - b; bx <= cx + b; bx++) if (bx >= 0 && bz >= 0 && bx < LARG && bz < ALT && Math.hypot((bx - cx) * 32, (bz - cz) * 32) <= raio) n += sim.populacao.noBloco(bx, bz); return n; };
/** Leva o jogador para outro lugar do mapa e deixa o mundo carregar em volta. */
export async function irPara(sim, lugar) { await sim.mundo.esperar(lugar.x, lugar.z); sim.jogador.por(lugar.x, lugar.z, lugar.k ?? 0); rodar(sim, 3, 0.25); }
/** O jogador vira observador: não se fere nem fica preso. Para medir os outros sem a prova acabar em morte. */
export function intocavel(sim) { sim.saude.ferir = () => null; sim.saude.matar = () => {}; }
