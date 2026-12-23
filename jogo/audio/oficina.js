// Operário do som: recebe { n, id, v, p } e devolve as amostras prontas, sem travar o quadro do jogo.
import { gravar } from './sintese/indice.js';
onmessage = ({ data: { n, id, v, p } }) => { try { const g = gravar(id, v, p); postMessage({ n, canais: g.canais, sr: g.sr }, g.canais.map((c) => c.buffer)); } catch (e) { postMessage({ n, erro: `${id}: ${e.message}` }); } };
