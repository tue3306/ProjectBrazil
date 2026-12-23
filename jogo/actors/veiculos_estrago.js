// O que a batida faz: amassa, quebra vidro, fura radiador, machuca quem está dentro, derruba portão, atropela.
import { PAREDES, DX, DZ, OPOSTO } from '../world/tabelas.js';
import { NADA } from '../world/mundo.js';
import { limitar } from '../core/contas.js';
import { t } from '../core/texto.js';
import { baixo } from './veiculos_topo.js';

const ALVOS = {
  frente: { radiador: 1.1, farol_esq: 1.5, farol_dir: 1.5, farol: 1.6, motor: 0.45, vidro_frente: 0.7, pneu_de: 0.18, pneu_dd: 0.18, pneu_d: 0.7, bateria: 0.35, casco: 0.8, roda_e: 0.4, roda_d: 0.4, corrente: 0.2 },
  tras: { vidro_tras: 1.3, tanque: 0.4, pneu_te: 0.16, pneu_td: 0.16, pneu_t: 0.5, casco: 0.6, roda_e: 0.3, roda_d: 0.3 },
  esq: { porta_esq: 1.2, vidro_esq: 1.5, pneu_de: 0.2, pneu_te: 0.2, casco: 0.6, roda_e: 0.8 }, dir: { porta_dir: 1.2, vidro_dir: 1.5, pneu_dd: 0.2, pneu_td: 0.2, casco: 0.6, roda_d: 0.8 },
};
/** Tira estado de uma peça. Vidro que chega a zero estilhaça. Devolve true se acabou com ela agora. */
export function gastarPeca(sis, v, id, dano) {
  const antes = v.pecas[id]; if (antes === undefined || antes === null || antes <= 0 || !(dano > 0)) return false; if (dano < 1 && id.startsWith('pneu')) dano *= 1 - 0.7 * (sis.modelo(v).blindado || 0); const agora = Math.max(0, antes - dano); v.pecas[id] = agora < 0.03 ? 0 : agora; sis.tocado(v);
  if (id.startsWith('pneu') && antes >= sis.b.fisica.pneu_murcho_de && agora < sis.b.fisica.pneu_murcho_de) { if (v.f) v.f.sujo = true; sis.som(v, 'golpe', 22); if (sis.dentro(v)) sis.dizer('veiculos.frase.pneu_furou', 'corpo', 6); }
  if (v.pecas[id] > 0) return false; if (v.f) v.f.sujo = true; if (id.startsWith('vidro')) { sis.som(v, 'vidro', sis.b.som.vidro); v.cacos = 1; sis.dispararAlarme(v); if (sis.dentro(v)) sis.dizer('veiculos.frase.vidro_estourou', 'medo', 5); } return true;
}
/** dv: quanto a velocidade mudou no choque (m/s). */
export function bateu(sis, v, dv, lado, x, z, nx, nz, que) {
  const { sim, b } = sis, B = b.colisao; sis.tocado(v); const pesado = Math.sqrt(1100 / Math.max(300, v.f.massa)); const forca = limitar((dv - B.sente_de) / 14, 0.02, 1); sis.som(v, sis.somBatida, Math.min(b.som.batida_max, dv * b.som.batida_por_ms * (0.7 + 0.5 / pesado)), x, z);
  if (dv > B.alarme_de) sis.dispararAlarme(v); const e = Math.max(0, dv - B.dano_de); sim.eventos.emitir('veiculo:bateu', { veiculo: v, forca, dv, x, z, y: v.y + 0.5, k: v.k, lado, em: que, dx: -nx, dz: -nz });
  if (e > 0) {
    const resguarda = lado === 'frente' && v.f.frente ? 1 - v.f.frente : 1, dano = (e * B.dano_por_ms * resguarda) / ((v.f.m.lataria || 1) * (v.variante === 'exercito' ? sis.b.nascer.exercito.lataria : 1)); v.amassado[lado] = Math.min(1, (v.amassado[lado] || 0) + (e * B.amassa_por_ms * resguarda) / Math.sqrt(v.f.m.lataria || 1));
    for (const [id, q] of Object.entries(ALVOS[lado])) if (id in v.pecas) { if (id.startsWith('vidro') && dv < B.vidro_de) continue; gastarPeca(sis, v, id, dano * q * sis.sorteio.entre(0.55, 1.45)); }
    if (dv > 5 && 'vidro_frente' in v.pecas && lado !== 'frente') gastarPeca(sis, v, 'vidro_frente', dano * 0.4); if (lado === 'frente' && v.f.m.bitola && dv > 4) { v.torto = limitar((v.torto || 0) + sis.sorteio.entre(-1, 1) * e * 0.12, -1.6, 1.6); v.f.sujo = true; }
  }
  if (lado === 'frente') { const m = v.f.m, duro = dv * (v.f.frente ? 1 - v.f.frente : 1) / Math.sqrt(m.lataria || 1); if (duro > B.perda_de && v.pecas.motor > 0 && m.bitola && sis.sorteio.chance(0.6)) { v.pecas.motor = 0; v.perda = true; sis.perdeuBatizado(v); sis.morrer(v, 'batida'); if (sis.dentro(v)) sis.dizer('veiculos.frase.perda_total', 'corpo', 0); } if (dv > B.buzina_presa_de && m.combustiveis?.length && m.fechado > 0.5 && v.pecas.bateria > 0.05 && v.carga > 0.12 && !(v.buzinaPresa > 0) && sis.sorteio.chance(B.buzina_presa_chance)) { v.buzinaPresa = sis.sorteio.entre(35, 80); v.tBuzina = 0; sis.acordar(v); sis.dizer('veiculos.frase.buzina_presa', 'medo', 0); } }
  machucarQuemVai(sis, v, dv, lado, nx, nz); if (v.f.m.classe === 'moto' || v.f.m.classe === 'bicicleta') { if (dv > B.moto_cai_de) sis.tombar(v, dv, nx, nz); }
  if (dv > B.incendio_de && lado !== 'esq' && lado !== 'dir' && sis.litros(v) > 1 && sis.sorteio.chance(B.incendio_chance)) sis.pegarFogo(v); if (v.motor === 'ligado' && dv > 7 && sis.sorteio.chance((dv - 6) / 16)) sis.morrer(v, 'batida');
  if (v.f.m.bitola && !v.tombado) { const peso = v.f.massa > 5000 ? 1.8 : v.f.massa > 2600 ? 1.4 : v.f.m.alto > 1.9 ? 0.9 : 1, S = sis.sorteio; if ((lado === 'esq' || lado === 'dir') && dv > B.capota_lado_de * peso && S.chance(B.capota_chance)) sis.capotar(v, lado === 'esq' ? -1 : 1, dv); else if (lado === 'frente' && dv > B.capota_frente_de * peso && S.chance(B.capota_chance * 0.5)) sis.capotar(v, S.chance(0.5) ? 1 : -1, dv); }
  if (dv > B.solta_preso_de) for (let i = 0; i < v.bancos.length; i++) { const q = v.bancos[i]; if (q?.quem === 'serenado' && q.vivo && sis.sorteio.chance(0.35)) sis.soltarPreso(v, i); }
  if (sis.dentro(v)) sim.eventos.emitir('ameaca', { ser: null, veiculo: v }); else if (dv > 3 && sis.distancia(v) < 40) sis.dizer('veiculos.frase.batida_longe', 'medo', 20);
}
function machucarQuemVai(sis, v, dv, lado, nx, nz) {
  const { sim, b } = sis, B = b.colisao, aberto = v.f.m.fechado < 0.3; if (dv < B.fere_de) { if (dv > 2.4 && sis.dentro(v)) sis.dizer('veiculos.frase.pancada', 'corpo', 8); return; }
  for (let i = 0; i < v.bancos.length; i++) {
    const q = v.bancos[i]; if (!q) continue; const ser = sis.serDoBanco(q); if (!ser) { if (q.quem === 'serenado' || q.quem === 'cadaver') sis.sangueDentro(v, 0.12); continue; }
    if (v.f.m.classe === 'moto' || v.f.m.classe === 'bicicleta') continue; const cinto = q.cinto ? B.cinto_segura : 1; const g = limitar((dv - B.fere_de) * B.fere_por_ms * cinto * (aberto ? B.aberto_fere : 1) + 0.05, 0.05, 1); const parte = q.cinto ? 'tronco' : lado === 'frente' ? (sis.sorteio.chance(0.55) ? 'cabeca' : 'tronco') : lado === 'esq' || lado === 'dir' ? 'braco' : 'tronco';
    sim.saude.ferir(ser, { parte, tipo: 'carro', gravidade: g, origem: t('veiculos.causa.batida', { veiculo: sis.nome(v) }) }); if (!q.cinto && dv > 7) sim.saude.ferir(ser, { parte: 'perna', tipo: 'carro', gravidade: g * 0.6, origem: t('veiculos.causa.batida', { veiculo: sis.nome(v) }) });
    sim.eventos.emitir('sangue', { x: ser.x, y: v.y + 0.9, z: ser.z, k: v.k, dx: -nx, dz: -nz, qtd: g, tipo: 'jorro', ser }); if (g > 0.25) sis.sangueDentro(v, g * 0.5); if (ser === sim.jogador) { sis.dizer(q.cinto ? 'veiculos.frase.batida_cinto' : 'veiculos.frase.batida_sem_cinto', 'corpo', 3); sim.mente.abalar({ panico: 0.25 * g + 0.1, motivo: t('veiculos.motivo.batida') }); sim.cronica.registrar(t('veiculos.cronica.bateu', { veiculo: sis.nome(v) }), 0.3 + g * 0.4); }
  }
}
export function bateuCarro(sis, v, o, dvA, dvB, x, z, nx, nz, ladoA, ladoB) { const B = sis.b.colisao; if (dvA > B.sente_de) bateu(sis, v, dvA, ladoA, x, z, nx, nz, 'veiculo'); if (dvB > B.sente_de) bateu(sis, o, dvB, ladoB, x, z, -nx, -nz, 'veiculo'); else if (dvA + dvB > B.alarme_de) sis.dispararAlarme(o); }

/** Portão, muro, cerca, lixeira, banca: vai abaixo. */
export function quebrarCoisa(sis, v, q) {
  const { sim, b } = sis, { mundo, dados } = sim; if (q.que === 'parede') {
    const nome = PAREDES[q.parede].nome; if (q.obj) { sim.construcao.danificar(q.obj, 99999, v, 'carro'); if (!q.obj.quebrada) mundo.mudar(q.obj, { quebrada: true, aberta: true, tabuas: 0 }); sis.som(v, dados.moveis[q.obj.tipo].material === 'metal' ? 'latas' : 'quebra_madeira', 34, q.x, q.z); return; }
    const vira = b.colisao.vira[nome] || 'quebrada', xn = q.cx + DX[q.lado], zn = q.cz + DZ[q.lado]; mundo.mudarParede(q.cx, q.cz, q.k, q.lado, vira); const kn = mundo.camadaPerto(xn, zn, mundo.altura(q.cx, q.cz, q.k)); if (kn !== NADA && mundo.parede(xn, zn, kn, OPOSTO[q.lado])) mundo.mudarParede(xn, zn, kn, OPOSTO[q.lado], vira);
    sis.som(v, nome === 'vidro' ? 'vidro' : nome === 'tabuas' || nome === 'cerca' ? 'quebra_madeira' : nome === 'zinco' || nome === 'grade' ? 'latas' : 'arrombar', 36, q.x, q.z); return;
  }
  if (q.obj.tipo === 'hidrante') { q.obj.jorra = true; sim.mundo.mudar(q.obj, { jorra: true, atravessa: true, deitado: true }); sis.som(v, 'latas', 34, q.x, q.z); if (sis.dentro(v)) sis.dizer('veiculos.frase.hidrante', 'corpo', 20); return; }
  esmagar(sis, v, q.obj);
}
/** Placa, trave, cruz fincada: não param o carro, mas cobram um pouco de velocidade e de lataria. */
export function arrancar(sis, v, o) {
  const kj = sis.b.colisao.estaca_kj[o.tipo], vab = Math.hypot(v.vx, v.vz), sobra = vab * vab - (2000 * kj) / v.f.massa, novo = Math.sqrt(Math.max(0, sobra)), dv = vab - novo; if (vab > 0.01) { v.vx *= novo / vab; v.vz *= novo / vab; } if (sobra <= 0) return; const c = sis.sim.mundo.centro(o); bateu(sis, v, Math.min(dv + 1.2, 3), v.vel >= 0 ? 'frente' : 'tras', c.x, c.z, -Math.sin(v.ang) * Math.sign(v.vel), -Math.cos(v.ang) * Math.sign(v.vel), 'objeto'); esmagar(sis, v, o);
}
/** Passa por cima de um móvel: derrama o que tinha dentro e some com o resto. */
export function esmagar(sis, v, o) {
  const { sim } = sis, d = sim.dados.moveis[o.tipo]; if (!sim.mundo.objetos.has(o.id)) return; if (d.recipiente && !o.itens && !o.revistado) sim.saque.preparar(o); const c = sim.mundo.centro(o); let n = 0; for (const i of o.itens || []) if (n++ < 6) sim.itens.largar(i, c.x + sis.sorteio.entre(-0.8, 0.8), c.z + sis.sorteio.entre(-0.8, 0.8), o.k);
  sis.som(v, d.material === 'vidro' ? 'vidro' : d.material === 'metal' ? 'latas' : 'quebra_madeira', 18, c.x, c.z); if (o.itens) o.itens = []; sim.construcao.danificar(o, 99999, v, 'carro'); if (sim.mundo.objetos.has(o.id)) sim.mundo.tirar(o);
}

const ehSerenado = (sis, g) => g !== sis.sim.jogador && !!sis.sim.serenados.porId?.(g.id);
const HUMANO = (g) => g.tipo === 'npc' || g.tipo === 'jogador' || (!!g.nome && !g.estado);
/** Para onde o corpo vai. Carro baixo varre as pernas: o corpo sobe no capô girando, mais devagar que o carro, e passa por cima. Frente alta joga para a frente. Pegou de quina ou de lado: sai para o lado, rodando. */
function jogar(sis, v, g, vn, nx, nz, lado, de, aoPousar) {
  const A = sis.b.atropelar, S = sis.sorteio, M = v.f.massa, q = (g.massa || g.ficha?.massa_kg || A.massa_corpo) * (g.aparencia?.massa || 1), cede = M / (M + q), U = Math.min(A.voo_teto, Math.hypot(v.vx, v.vz)), leve = limitar(Math.sqrt(A.massa_corpo / q), 0.45, 1.25); const sa = Math.sin(v.ang), ca = Math.cos(v.ang), g0 = v.vel < 0 ? -1 : 1; const b = (-(g.x - v.x) * ca + (g.z - v.z) * sa) / v.f.hw, fora = b < 0 ? -1 : 1, reto = lado === 'frente' || lado === 'tras', pesado = q > 200 /* boi e cavalo não sobem no capô: vão empurrados na frente */, capo = reto && baixo(v.f.m) && !pesado, quina = Math.abs(b) > 0.62;
  let frente, alto, desvia, gira, torce = S.entre(-1.6, 1.6);
  if (!reto) { const k = Math.min(A.voo_teto, vn); sis.sim.combate.lancar(g, { vx: nx * k * 0.95 + v.vx * 0.3, vz: nz * k * 0.95 + v.vz * 0.3, vy: (1 + 0.14 * k) * leve, gira: limitar(k * 0.35, 0.5, 4), torce: S.entre(2, 5) * fora, carro: v, de, aoPousar }); return; }
  if (capo && !quina) { frente = U * S.entre(0.54, 0.74); alto = Math.min(A.voo_alto, 0.5 + 0.44 * Math.min(U, 7) + 0.14 * Math.max(0, U - 7)); desvia = U * (0.4 * b + S.entre(-0.12, 0.12)); gira = limitar((U - frente) / 0.55, 1, 8.5) * S.entre(0.85, 1.2); alto *= S.entre(0.62, 1); }
  else if (capo) { frente = U * S.entre(0.62, 0.85); alto = 0.6 + 0.2 * U; desvia = fora * U * S.entre(0.24, 0.42); gira = limitar(U * 0.25, 0.8, 4.5); torce = -fora * S.entre(4, 8) * Math.min(1, U / 8); }
  else { frente = U * S.entre(1.04, 1.24); alto = 0.7 + 0.2 * U; desvia = U * (0.26 * b + S.entre(-0.1, 0.1)); gira = -limitar(U * 0.16, 0.3, 3.2) * S.entre(0.4, 1.3); if (quina) { desvia += fora * U * 0.14; torce = -fora * S.entre(2.5, 6); } }
  alto = Math.min(A.voo_alto, alto * S.entre(0.88, 1.14)) * leve; const f = frente * cede * g0, d = desvia * cede; sis.sim.combate.lancar(g, { vx: sa * f - ca * d, vz: ca * f + sa * d, vy: alto, gira, torce, carro: v, de, aoPousar, pesado });
}
/** Corpo contra lataria em velocidade. Devolve true quando o corpo saiu voando. */
export function atropelou(sis, v, g, vn, nx, nz, x, z, lado) {
  const { sim, b } = sis, A = b.atropelar; const agora = sim.segundos; if (g.atropeladoEm !== undefined && agora - g.atropeladoEm < 0.45) return false; g.atropeladoEm = agora; const pesado = v.f.massa > 3500, mato = v.f.frente ? b.modulos.quebra_mato.atropela : 1, forte = 1 - (v.f.m.blindado || 0); const dano = A.dano_por_ms * vn ** A.dano_exp * (pesado ? A.dano_pesado : 1) * mato * (v.f.massa < 300 ? 0.5 : 1);
  const S = sis.sorteio, parte = vn < A.perna_ate ? (S.chance(0.8) ? (S.chance(0.5) ? 'perna_e' : 'perna_d') : 'tronco') : vn > A.cabeca_de && S.chance(0.4) ? 'cabeca' : S.chance(0.6) ? 'tronco' : S.chance(0.5) ? 'perna_e' : 'perna_d'; const de = v.motorista ? sis.serDoBanco(v.bancos[0]) : null; const golpe = { parte, dano, tipo: 'carro', dx: nx, dz: nz, de, arma: null, veiculo: v.id }; const bicho = !!g.animal, voa = g !== sim.jogador && !g.montado;
  if (voa && bicho) jogar(sis, v, g, vn, nx, nz, lado, de, (a) => { if (a.vivo) sim.combate.ferir(a, golpe); }); /* bicho morto vira coisa do mundo na hora: a pancada vale quando ele cai */ const r = (voa && bicho ? null : sim.combate.ferir(g, golpe)) || {}; sim.eventos.emitir('golpe', { de, em: g, arma: 'veiculo', parte: r.parte || parte, dano, letal: !!r.letal, tipo: 'carro', x, y: v.y + 0.8, z, dx: nx, dz: nz, veiculo: v.id });
  if (g.vivo !== false) { if (vn > A.derruba_de) sim.combate.derrubar(g, 1.2 + vn * 0.14); } const sobe = lado === 'frente' && vn > A.sobe_capo_de && baixo(v.f.m); if (sobe) v.sangueVidro = Math.min(1, (v.sangueVidro || 0) + 0.2 + vn * 0.015); if (!voa) sim.combate.impulso(g, nx, nz, Math.min(5, vn * A.lanca_m_por_ms)); else if (!bicho) jogar(sis, v, g, vn, nx, nz, lado, de); g.bateuNele = v.id; g.bateuEm = agora; v.tranco = Math.min(0.6, (v.tranco || 0) + limitar(vn * 0.02 * Math.sqrt(1100 / v.f.massa), 0.02, 0.3)); if (lado === 'frente' || lado === 'tras') v.sangue = Math.min(1, v.sangue + vn * A.sangue_por_ms); else v.sujeira = Math.min(1, v.sujeira + 0.01);
  sim.eventos.emitir('sangue', { x, y: v.y + 0.7, z, k: v.k, dx: nx, dz: nz, qtd: limitar(vn / 14, 0.15, 1), tipo: 'jorro', ser: g }); sis.som(v, 'corpo_cai', A.som_corpo + vn, x, z); sim.eventos.emitir('veiculo:atropelou', { veiculo: v, ser: g, vn, massa: v.f.massa, x, z, y: v.y + 0.7, k: v.k, capo: sobe, dentro: sis.dentro(v) });
  if (lado === 'frente' && vn > 3) { gastarPeca(sis, v, 'radiador', vn * A.radiador_por_ms * (1 - v.f.frente) * S.n() * 2); gastarPeca(sis, v, S.chance(0.5) ? 'farol_esq' : 'farol_dir', vn * A.dano_carro_por_ms * 4 * (1 - v.f.frente)); if (vn > A.vidro_de && S.chance(sobe ? 0.7 : 0.4)) gastarPeca(sis, v, 'vidro_frente', 0.35 * forte); v.amassado.frente = Math.min(1, v.amassado.frente + vn * A.dano_carro_por_ms * (1 - v.f.frente)); }
  sis.tocado(v); v.atropelou = (v.atropelou || 0) + 1; const leve = v.f.m.classe === 'moto' ? A.moto_cai_de : v.f.m.classe === 'bicicleta' ? A.bicicleta_cai_de : Infinity; if (vn > leve && S.chance(0.75)) sis.tombar(v, vn, 0, 0);
  if (sis.dentro(v)) { if (HUMANO(g)) { sis.dizer('veiculos.frase.atropelou_gente', 'medo', 1); sim.mente.abalar({ estresse: A.abalo_gente, culpa: A.abalo_gente, motivo: t('veiculos.motivo.gente') }); if (r.letal) sim.cronica.registrar(t('veiculos.cronica.matou_gente'), 0.7); } else { sis.contaAtropelo = (sis.contaAtropelo || 0) + 1; sim.mente.abalar({ estresse: sis.contaAtropelo === 1 ? A.abalo_primeiro : A.abalo * 0.4, motivo: t('veiculos.motivo.atropelo') }); if (sis.contaAtropelo === 1) sis.dizer('veiculos.frase.primeiro_atropelo', 'medo', 1); else if (sis.contaAtropelo % A.conta_frase === 0) sis.dizer('veiculos.frase.atropelo', 'medo', A.frase_s); } } return voa;
}
/** Corpo no chão debaixo do carro. Devolve quanto segura (N). */
export function passouPorCima(sis, v, g) {
  const { sim, b } = sis, A = b.atropelar, vab = Math.abs(v.vel); const agora = sim.segundos; if (g.esmagadoEm === undefined || agora - g.esmagadoEm > A.passa_por_cima_a_cada) {
    g.esmagadoEm = agora; const sa = Math.sin(v.ang) * Math.sign(v.vel || 1), ca = Math.cos(v.ang) * Math.sign(v.vel || 1); if (g.vivo) { const parte = sis.sorteio.um(['tronco', 'perna_e', 'perna_d', 'braco_e', 'cabeca']); const dano = A.passa_por_cima_dano * Math.min(4, v.f.massa / 900) * (0.5 + Math.min(1, vab / 6)); const de = v.motorista ? sis.serDoBanco(v.bancos[0]) : null; const r = sim.combate.ferir(g, { parte, dano, tipo: 'carro', dx: sa, dz: ca, de, arma: null, veiculo: v.id }) || {}; sim.eventos.emitir('golpe', { de, em: g, arma: 'veiculo', parte: r.parte || parte, dano, letal: !!r.letal, tipo: 'carro', x: g.x, y: g.y + 0.2, z: g.z, dx: sa, dz: ca, veiculo: v.id }); }
    sim.eventos.emitir('sangue', { x: g.x, y: g.y + 0.05, z: g.z, k: v.k, dx: sa, dz: ca, qtd: limitar(0.3 + vab / 14, 0, 1), tipo: 'arrasto', ser: g }); v.rodaSangue = 1; const pagou = g.bateuNele === v.id && agora - g.bateuEm < A.cobra_volta_s; porCimaDele(sis, v, pagou ? 0 : 1, vab); sis.som(v, 'corpo_cai', 9, g.x, g.z); if (sis.dentro(v)) sis.dizer('veiculos.frase.por_cima', 'medo', A.frase_s);
  } return A.rasteira_n;
}
/** A roda sobe e desce num corpo: o carro balança, perde um nada de velocidade (só se ainda não pagou por ele) e não sai do rumo. Moto sente como antes. */
export function porCimaDele(sis, v, paga, vab) {
  const b = sis.b, A = b.atropelar; if (!v.f.m.bitola) return tranco(sis, v, b.pista.corpo_forca, vab); if (vab < 1) return; v.tranco = Math.min(0.7, (v.tranco || 0) + 0.16 * Math.min(1.6, vab / 9) * Math.sqrt(1100 / Math.max(700, v.f.massa))); const k = 1 - (paga * A.por_cima_perde * 1100) / Math.max(700, v.f.massa); v.vx *= k; v.vz *= k; gastarPeca(sis, v, 'motor', b.pista.tranco_motor * 0.2);
}
/** Solavanco: balança, desalinha, desgasta. forca 0..1 */
export function tranco(sis, v, forca, vab) {
  const P = sis.b.pista; if (vab < 1) return; const q = forca * Math.min(2.2, vab / 9); v.tranco = Math.min(1, (v.tranco || 0) + q * 0.7); if (v.f.m.bitola) v.vy = 0; if (vab < P.sente_de) return; v.vx *= 1 - q * 0.05; v.vz *= 1 - q * 0.05; const S = sis.sorteio;
  if (v.f.m.bitola) { v.torto = limitar((v.torto || 0) + S.entre(-1, 1) * q * P.tranco_torto, -1.6, 1.6); gastarPeca(sis, v, 'motor', q * P.tranco_motor); v.giro += S.entre(-1, 1) * q * 0.18; } else if (vab > P.tranco_tomba_moto && forca > 0.5) { const jeito = sis.jeitoMoto(); if (S.chance(limitar(0.42 * q - jeito * 0.4, 0.02, 0.8))) sis.tombar(v, 4 + vab * 0.3, 0, 0); else v.giro += S.entre(-1, 1) * q * 0.6; }
}
const lombadas = new WeakMap();
/** Quebra-molas. Devagar o carro sobe e desce e pronto. Depressa a suspensão bate no batente: barulho, pneu e motor sentem, e quem está dentro vê o mundo pular. Avisa em 'veiculo:lombada' { veiculo, forca 0..1, x, z, k, dentro }. */
export function lombada(sis, v, forca, vab, peca) {
  const P = sis.b.pista; if (vab < P.lombada_de) { if (vab > 1) v.tranco = Math.max(v.tranco || 0, P.lombada_balanco); return; } const q = limitar((vab - P.lombada_de) / P.lombada_cheia, 0.15, 1); tranco(sis, v, forca * (0.45 + 0.55 * q), vab); if (peca) gastarPeca(sis, v, peca, P.lombada_dano * q);
  const agora = sis.sim.segundos; if (agora - (lombadas.get(v) ?? -9) < P.lombada_pausa_s) return; lombadas.set(v, agora); const dentro = sis.dentro(v); sis.som(v, 'golpe', 10 + 14 * q); sis.sim.eventos.emitir('veiculo:lombada', { veiculo: v, forca: q, x: v.x, z: v.z, k: v.k, dentro }); if (dentro && q > 0.3) sis.dizer('veiculos.frase.quebra_mola', 'corpo', 25);
}
/** Pancada de fora (infectado, gente com pau): vidro primeiro, depois porta, depois lataria. */
export function pancada(sis, v, lado, dano, quem) {
  const blindado = v.f?.m.blindado || sis.modelo(v).blindado || 0; if (blindado) { dano *= 1 - blindado; if (blindado >= 0.9) { sis.som(v, 'batida_porta', 22); v.tranco = Math.min(0.12, (v.tranco || 0) + 0.04); sis.sim.eventos.emitir('veiculo:pancada', { veiculo: v, lado, quem, dano: 0 }); return 'nada'; } }
  const A = sis.b.abrigo, P = v.pecas; const vidro = lado === 'frente' ? 'vidro_frente' : lado === 'tras' ? 'vidro_tras' : `vidro_${lado}`, porta = `porta_${lado}`; let segura = 0; for (const m of v.modulos) segura = Math.max(segura, sis.b.modulos[m]?.protege_vidro || 0); const e = v.sensor = (v.sensor || 0) + dano; if (e > 12) sis.dispararAlarme(v);
  sis.som(v, 'batida_porta', 24); v.tranco = Math.min(0.6, (v.tranco || 0) + 0.12); sis.sim.eventos.emitir('veiculo:pancada', { veiculo: v, lado, quem, dano }); if (P[vidro] > 0) { gastarPeca(sis, v, vidro, (dano * (1 - segura)) / A.vidro_vida); return P[vidro] === 0 ? 'vidro' : 'nada'; }
  if (P[porta] > 0) { gastarPeca(sis, v, porta, dano / A.porta_vida); return P[porta] === 0 ? 'porta' : 'nada'; } v.amassado[lado] = Math.min(1, v.amassado[lado] + dano / A.lataria_vida); return 'lataria';
}
