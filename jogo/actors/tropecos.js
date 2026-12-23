// O chão contra o corpo do jogador: sangue e água que derrubam, tropeço no escuro, caco de vidro na janela, ombro em cima de gente.
// jogador.js chama passada() a cada passo dado, naJanela() ao atravessar e encostar() a cada quadro andando.
import { limitar, misturar } from '../core/contas.js';
import { PISO, DX, DZ } from '../world/tabelas.js'; import { NADA } from '../world/mundo.js';
import { t } from '../core/texto.js';
const LISO = new Set(['calcada', 'pedra_portuguesa', 'paralelepipedo', 'cimento_queimado', 'ceramica_clara', 'ceramica_vermelha', 'taco', 'azulejo_piso', 'laje', 'metal', 'marmore', 'degrau_cimento', 'degrau_madeira', 'tabua_ponte', 'pedra', 'faixa_branca', 'faixa_amarela'].map((n) => PISO[n]));
const AGUA = PISO.agua_rasa, EMPURRA = Object.freeze({ quem: 'corpo' });
const DE_PE = new Set(['Passar', 'AbrirPorta', 'FecharPorta', 'TrancarPorta', 'Atacar', 'Chutar', 'Empurrar', 'Atirar', 'Arremessar', 'Finalizar', 'Construir', 'Dormir', 'Entrar', 'EntrarVeiculo', 'Carregar', 'TirarCacos']);
const bal = (sim) => sim.dados['balance/pessoa'];

/** Comandos e ouvintes do andar. Chamado uma vez, na criação da simulação. */
export function ligarPassos(sim) {
  const { comandos, interacoes, eventos } = sim;
  const cheia = (o) => sim.dados.moveis[o.tipo]?.marcas?.includes('janela') && o.quebrada && !o.limpa && !o.varrido; const longe = (o) => { const c = sim.mundo.centro(o), j = sim.jogador; return Math.hypot(c.x - j.x, c.z - j.z) > 2.1 || Math.abs(o.k - j.k) > 1; };
  comandos.registrar('TirarCacos', {
    validar: (s, { obj }) => (longe(obj) ? t('motivo.longe') : !cheia(obj) ? t('pessoa.janela.sem_cacos') : s.acoes.atual ? t('motivo.ocupado') : null),
    executar: (s, { obj }) => {
      const j = s.jogador; const protegida = !!j.vestindo?.maos || !!j.maos?.dir || !!j.maos?.esq;
      s.acoes.comecar({ nome: t('pessoa.janela.tirando'), segundos: bal(s).janela.limpar_s, pose: 'mexer', alvo: s.mundo.centro(obj), aoFim: () => { s.mundo.mudar(obj, { limpa: true }); s.som.emitir({ tipo: 'vidro', x: j.x, z: j.z, k: j.k, fonte: j, alcance: (s.dados.sons.vidro?.alcance ?? 25) * 0.3 }); if (!protegida && s.sementes.para('pessoa').chance(bal(s).janela.corta * 0.5)) { s.saude.ferir(j, { parte: 'mao', tipo: 'corte', gravidade: bal(s).janela.gravidade[0], sujo: 0.2, origem: 'pessoa.origem.caco' }); s.eventos.emitir('frase', { texto: t('pessoa.janela.cortou_mao'), tom: 'corpo' }); } } });
    },
  });
  comandos.travas.push((nome) => (sim.jogador.noChao > 0.45 && DE_PE.has(nome) ? t('pessoa.no_chao') : null));
  interacoes.registrar((s, a) => (a.tipo === 'objeto' && cheia(a.obj) ? [{ texto: t('pessoa.janela.tirar'), comando: 'TirarCacos', args: { obj: a.obj }, prioridade: 7 }] : null));
  eventos.em('ferido', ({ ser, origem }) => { if (ser === sim.jogador && origem === 'janela') eventos.emitir('cortou', { onde: 'janela' }); });
  eventos.em('jogador:caiu', ({ altura, rolou }) => { const j = sim.jogador, q = bal(sim).queda; if (!j.vivo) return; if (rolou) { j.fazer('rolar', q.rola_s); sim.corpo.gastar(q.rola_folego, 2); sim.habilidades.usar('escalada', 0.8, 0.7); eventos.emitir('frase', { texto: t('pessoa.rolei'), tom: 'corpo' }); } else j.cairNoChao(limitar(altura * q.deitado_por_metro, 0.6, 4), 'queda'); sim.som.emitir({ tipo: 'corpo_cai', x: j.x, z: j.z, k: j.k, fonte: j }); });
}

/** Um passo dado. Decide se o pé escorrega ou bate em alguma coisa. */
export function passada(sim, j, corre) {
  const b = bal(sim).tropeco; if (sim.segundos < (j.firmeAte || 0)) return false; const m = sim.mundo, x = Math.floor(j.x), z = Math.floor(j.z); const piso = m.piso(x, z, j.k); const liso = LISO.has(piso); let chance = 0, motivo = null;
  if (temSangue(sim, x, z, j.k)) { chance = corre ? b.sangue_correndo : b.sangue_andando; motivo = 'sangue'; }
  else if (corre && (piso === AGUA || (liso && !m.coberto(x, z, j.k) && sim.habilidades.medos.chuva > b.chuva_de))) { chance = b.molhado_correndo; motivo = 'molhado'; }
  if (corre) { const claro = sim.habilidades.medos.claro; if (claro < b.escuro_de) { const medo = sim.mente.valor?.('panico') ?? j.mente?.panico ?? 0; const no = limitar(1 - claro / b.escuro_de, 0, 1) * (medo > b.panico_de ? b.escuro_panico : b.escuro_correndo); if (no > chance) { chance = no; motivo = medo > b.panico_de ? 'escuro_panico' : 'escuro'; } } }
  if (!chance) return false; const h = sim.habilidades; const alto = j.k > 0 && !m.comodo(x, z, j.k) ? h.efeito('equilibrio_alto') : 0; const pe = b.sapato[j.vestindo?.pes?.tipo ?? j.aparencia.roupas?.pes?.tipo ?? 'descalco'] ?? 1;
  const escorrega = motivo === 'sangue' || motivo === 'molhado'; chance *= limitar(1 - h.efeito('equilibrio') - alto, 0.3, 2) * (2 - limitar(sim.corpo.fatores().equilibrio ?? 1, 0.2, 1)) * (motivo.startsWith('escuro') ? limitar(1 - h.efeito('visao_noturna'), 0.4, 1) : 1) * (escorrega ? pe : 1) * (1 - h.nivel('corrida') * 0.05) * (1 + limitar(j.cargaRel || 0, 0, 1.5) * 0.5); const so = sim.sementes.para('pessoa'); if (!so.chance(chance)) return false;
  j.cairNoChao(escorrega ? b.dur_escorregao : b.dur_tropeco, motivo); j.firmeAte = sim.segundos + b.respiro_s; sim.som.emitir({ tipo: 'corpo_cai', x: j.x, z: j.z, k: j.k, fonte: j }); sim.corpo.gastar(0.06, 1);
  sim.saude.ferir(j, { parte: escorrega ? so.um(['tronco', 'braco', 'perna', 'mao']) : so.um(['mao', 'perna', 'braco']), tipo: escorrega ? 'contusao' : so.chance(0.5) ? 'arranhao' : 'contusao', gravidade: misturar(b.gravidade[0], b.gravidade[1], so.n()) * h.fator('queda'), sujo: motivo === 'sangue' ? 0.6 : 0.3, origem: `pessoa.origem.${motivo}` });
  if (motivo === 'sangue') j.aparencia.sangue = Math.min(1, (j.aparencia.sangue || 0) + 0.25); sim.eventos.emitir('tropecou', { motivo }); sim.eventos.emitir('frase', { texto: t(`pessoa.tropeco.${motivo}`), tom: 'corpo' }); return true;
}
export function temSangue(sim, x, z, k) { for (const o of sim.mundo.objetosEm(x, z, k)) if (o.tipo === 'poca_sangue' || o.tipo === 'marca_arrasto') return true; return false; }

/** Atravessou o vão de uma janela quebrada: a moldura range e solta caco. O corte em si é da saude (saude_perigos.js), que ouve o comando Passar. */
export function naJanela(sim, j, janela) { if (janela?.quebrada && !janela.limpa && !janela.varrido) sim.som.emitir({ tipo: 'vidro', x: j.x, z: j.z, k: j.k, fonte: j, alcance: (sim.dados.sons.vidro?.alcance ?? 25) * bal(sim).janela.som }); }

/** Corpos no caminho: andando, abre espaço devagar; correndo, mete o ombro. Devolve o fator de velocidade. (rx, rz) é para onde vai. */
export function encostar(sim, j, rx, rz, corre, dt) {
  const b = bal(sim).corpo_a_corpo; let fator = 1; const raio2 = b.raio * b.raio;
  for (const lista of [sim.serenados.lista, sim.npcs.lista]) for (let i = 0; i < lista.length; i++) {
    const s = lista[i]; if (s.k !== j.k || !s.vivo || s.estado === 'caido' || s.rasteja || s.pose?.acao === 'caido') continue; const dx = s.x - j.x, dz = s.z - j.z, d2 = dx * dx + dz * dz; if (d2 > raio2) continue; const d = Math.sqrt(d2) || 0.01; if ((dx * rx + dz * rz) / d < 0.25) continue;
    if (corre && j.vel >= b.ombro_vel && sim.segundos >= (j.ombroEm || 0) && lista === sim.serenados.lista) { meterOmbro(sim, j, s, rx, rz, b); return b.freio; }
    fator = Math.min(fator, 1 - b.freio * (0.6 + 0.4 * (s.aparencia?.massa ?? 1))); const p = Math.min(j.vel * dt * b.empurra, 0.05); if (p > 0) sim.mundo.mover(s, (dx / d) * p, (dz / d) * p, EMPURRA);
  }
  return fator;
}
/** Coisa fina no caminho (poste, tronco, hidrante, cadeira). A célula inteira barra, mas o que se vê é estreito: quem vem de lado desvia sozinho para o lado em que já está, em vez de parar no ar. De frente, no meio, para mesmo. Devolve quanto andou. */
export function contornar(sim, j, rx, rz, quis) {
  const b = j.bateu, o = b?.obj; if (!o || o.lado !== undefined || !(quis > 0)) return 0; const C = bal(sim).andar.contorna, f = sim.dados.moveis[o.tipo]; if (!C.finos.includes(o.tipo) && !f?.marcas?.includes('arvore')) return 0;
  const emX = b.lado & 1, solto = emX ? rz : rx; if (Math.abs(solto) > 0.6) return 0; const fora = emX ? j.z - o.z - 0.5 : j.x - o.x - 0.5; if (Math.abs(fora) > 0.5) return 0; const para = Math.abs(fora) >= C.de_frente_m ? Math.sign(fora) : Math.abs(solto) > 0.1 ? Math.sign(solto) : 0; if (!para) return 0;
  const m = sim.mundo, lado = emX ? (para > 0 ? 2 : 0) : para > 0 ? 1 : 3, x = Math.floor(j.x), z = Math.floor(j.z), k = m.passo(x, z, j.k, lado); if (k === NADA || m.passo(x + DX[lado], z + DZ[lado], k, b.lado) === NADA) return 0; // ao lado do poste tem parede ou outra coisa: ali não passa mesmo
  const p = para * quis * C.ritmo, andou = m.mover(j, emX ? 0 : p, emX ? p : 0); j.bateu = b; return andou;
}
function meterOmbro(sim, j, s, rx, rz, b) {
  const h = sim.habilidades; j.ombroEm = sim.segundos + b.ombro_respiro_s; const peso = s.aparencia?.massa ?? 1; const forca = limitar(0.45 * sim.corpo.fatores().forca * h.fator('forca') * (1 + (j.aparencia.massa ?? 1) - peso) * (1 + h.nivel('desarmado') * 0.05), 0.1, 1);
  const r = sim.serenados.empurrar(s, rx, rz, forca); if (r === 'nada' && sim.combate.impulso.length) sim.combate.impulso(s, rx, rz, b.ombro_recuo * forca * 2);
  j.vel *= 0.45; j.fazer('empurrar', 0.4, { ombro: true, forca }); sim.corpo.gastar(b.ombro_folego, 1); sim.som.emitir({ tipo: 'golpe', x: j.x, z: j.z, k: j.k, fonte: j }); h.usar('desarmado', 0.3, 0.5); sim.eventos.emitir('ombro', { ser: s, resultado: r });
  if (r === 'nada' && sim.sementes.para('pessoa').chance(b.ombro_derruba * limitar(1 - h.efeito('equilibrio'), 0.3, 1.6))) { j.cairNoChao(0.9, 'ombro'); sim.eventos.emitir('frase', { texto: t('pessoa.tropeco.ombro'), tom: 'medo' }); }
}
