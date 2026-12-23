// O mapa inteiro, parte 3: serra, rodovia e sítios, contra a seção 3.4.
import { provarRegioes } from './apoio_mapa.js';
provarRegioes('serra e rodovia', ['serra_mata', 'rural'], {
  serra_mata: { objetos: ['bananeira>=20', 'arvore_copa|pinheiro>=300', 'pedra_grande>=30'], comodos: ['tunel>=1'] },
  rural: { predios: ['casa_sitio>=3', 'curral>=2'], objetos: ['galinheiro>=2', 'horta_canteiro>=4', 'fogao_lenha>=2'] },
}, { partes: 2, parte: 0 });
