// O mapa inteiro, parte 2: cerrado, lago artificial e setores especializados, contra a seção 3.3.
import { provarRegioes } from './apoio_mapa.js';
provarRegioes('cerrado e lago', ['cerrado'], {
  cerrado: { objetos: ['arvore_cerrado>=100', 'pequizeiro>=5', 'buriti>=5', 'cupinzeiro>=20', 'capim>=100'], predios: ['mansao>=2', 'clube>=1'] },
});
