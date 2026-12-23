// Combate: o lança-chamas de queimar pasto. Raro, pesado, bebe combustível. Queima o que está na frente e o que está atrás de quem está na frente; com vento contra, queima quem segura.
import { limitar } from '../core/contas.js';
import { especie, chuvaEm, barreira, nivel, familia } from './combate_base.js';
import { ferir } from './combate_corpo.js';

/** Um jato. A chama anda até bater em parede; pega em gente, bicho, mato e madeira. */
export function jato(c, ser, item, F, ang) {
  const { sim, B, sorteio: S } = c, C = F.jato, m = sim.mundo, sx = Math.sin(ang), cz = Math.cos(ang), vento = sim.clima.agora(ser.x, ser.z)?.vento, sopro = vento ? sim.clima.ventoEm(ser.x, ser.z, ser.k) : 0, contra = vento ? -(sx * vento.x + cz * vento.z) * sopro : 0, ch = chuvaEm(sim, ser.x, ser.z, ser.k), eu = ser === sim.jogador;
  item.carga--; const forca = limitar(1 - ch * C.chuva - Math.max(0, contra) * C.contra, C.minimo, 1), alcance = F.alcance * limitar(1 - ch * C.chuva_alcance - contra * C.vento, C.minimo, C.a_favor); c.conta.tiros++;
  sim.som.emitir({ tipo: 'fogo', x: ser.x, z: ser.z, k: ser.k, alcance: F.ruido, fonte: ser }); let longe = 0;
  for (const lado of [0, -1, 1]) {
    const a = ang + lado * F.abre * 0.5, dx = Math.sin(a), dz = Math.cos(a), b = barreira(m, ser.x, ser.z, ser.k, ser.x + dx * alcance, ser.z + dz * alcance, 1.2, true), ate = b ? Math.hypot(b.px - ser.x, b.pz - ser.z) : alcance; if (!lado) longe = ate; if (b?.obj && sim.dados.moveis[b.obj.tipo]?.material === 'madeira' && S.chance(C.pega * forca)) sim.fogo.acender(b.px - dx * 0.2, b.pz - dz * 0.2, ser.k, C.chama * forca, 'coquetel');
    for (let d = C.comeca; d < ate; d += 1) { const x = Math.floor(ser.x + dx * d), z = Math.floor(ser.z + dz * d), seco = sim.fogo.combustivel(x, z, ser.k).pega; if (S.chance((seco > 0 ? C.pega : C.pinga) * forca)) sim.fogo.acender(x, z, ser.k, C.chama * forca, seco > 0 && ch < 0.3 ? 'chama' : 'gasolina'); }
  }
  for (const s of sim.seres()) { if (s === ser || !s.vivo) continue; const dx = s.x - ser.x, dz = s.z - ser.z, ao = dx * sx + dz * cz; if (ao < 0.2 || ao > alcance || Math.abs((s.y || 0) - ser.y) > 1.6 || Math.abs(dx * cz - dz * sx) > (s.r || 0.28) + C.largo * ao || barreira(m, ser.x, ser.z, ser.k, s.x, s.z, 1.2, true)) continue; queimar(c, ser, s, C, forca * limitar(1.15 - ao / alcance * 0.5, 0.4, 1), item, sx, cz); }
  sim.eventos.emitir('jato', { de: ser, x: ser.x, y: ser.y + 1.2, z: ser.z, k: ser.k, dx: sx, dz: cz, dist: longe, forca }); sim.eventos.emitir('fumaca', { x: ser.x + sx * longe * 0.6, z: ser.z + cz * longe * 0.6, k: ser.k, qtd: 0.5 * forca });
  const volta = (contra - C.volta_de) * C.volta + (longe < C.perto_demais ? C.rebate : 0); if (volta > 0 && S.chance(limitar(volta * (1 - nivel(c, ser, 'tiro') * C.nivel) * (1 - ch), 0, 0.9))) { sim.saude.ferir?.(ser, { parte: S.um(['mao', 'braco', 'cabeca']), tipo: 'queimadura', gravidade: S.entre(C.gravidade[0], C.gravidade[1]), origem: 'fogo' }); if (S.chance(C.roupa)) sim.fogo.gente?.pegar(ser); if (eu) c.pensar('chama_volta', 'medo', 1); }
  else if (eu) c.pensar(ch > 0.3 ? 'chama_chuva' : 'chama', 'medo', 12);
}
function queimar(c, ser, s, C, forca, item, dx, dz) {
  const { sim, sorteio: S } = c, e = especie(sim, s), parte = S.chance(0.12) ? 'cabeca' : 'tronco'; if (e === 'serenado') sim.serenados.queimar?.(s, C.chama * forca * C.serenado); else if (e !== 'bicho') sim.fogo.gente?.pegar(s); c.conta.acertos++;
  ferir(c, s, { parte, dano: Math.min(C.dano * forca * S.entre(c.B.golpe.variacao[0], c.B.golpe.variacao[1]), c.B.vida[familia(parte)] * 0.6), tipo: 'fogo', dx, dz, de: ser, arma: item.tipo });
}
