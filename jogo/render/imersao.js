// Quanto o corpo afunda na água: raso até a canela, fundo até o peito. Serenado não nada, anda no fundo: só o alto da cabeça risca a superfície.
// A conta sai da altura da cabeça na pose do quadro anterior: quem está sem fôlego se curva, e mesmo curvado tem de ficar com o rosto de fora.
import { PISO } from '../world/tabelas.js';
import { O } from './gente_ossos.js';
const H = O.cabeca * 3 + 1;
export function imersao(sim, b, ser, x, z, dt, morto) {
  let alvo = 0; const some = morto || ser.vivo === false; if (!ser.veiculo && !ser.pulo) {
    const p = sim.mundo.piso(x, z, ser.k ?? 0); if (p === PISO.agua_rasa) alvo = some ? 0.05 : 0.2; else if (p === PISO.agua_funda) {
      const c = b.c, y = c?.esq?.P?.[H] - c?.y, cabeca = y > 0.5 && y < 2.1 ? y : 1.5; alvo = some ? 0.14 : ser.serenado ? cabeca - 0.02 : cabeca - 0.34 + Math.min(1, ser.afogando || 0) * 0.3;
    }
  }
  if (b.imerso === undefined || morto) b.imerso = alvo; else b.imerso += (alvo - b.imerso) * Math.min(1, dt * 6); if (alvo === 0 && b.imerso < 0.01) b.imerso = 0;
  // quem está com a água no peito balança com ela
  return b.imerso > 0.5 && !ser.serenado && !some ? b.imerso + Math.sin((sim.segundos || 0) * 2.1 + (b.x || 0)) * 0.05 : b.imerso;
}
