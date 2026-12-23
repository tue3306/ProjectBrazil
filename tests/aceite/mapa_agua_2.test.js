// O mapa inteiro, mar, baía, mangue e lago (metade 2 dos setores em que a água ocupa mais espaço), contra as seções 3.3 e 3.5.
import { provarRegioes } from './apoio_mapa.js';
provarRegioes('água (2 de 2)', ['agua'], { agua: { predios: ['palafita>=1'], objetos: ['arvore_mangue>=15'] } }, { partes: 2, parte: 1 });
