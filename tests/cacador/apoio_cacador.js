// O que as provas do CAÇADOR usam em comum.
import { noPatio, rodar, semFalhas, dados } from '../apoio.js'; import { Simulacao } from '../../jogo/sim/simulacao.js';
export { noPatio, rodar, semFalhas, dados };
/** Salva, passa por texto como no disco, e abre de novo. */
export const reabrir = (sim) => Simulacao.carregar(JSON.parse(JSON.stringify(sim.salvar())), { dados, gerador: sim.mundo.gerador });
