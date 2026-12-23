// As cidades do Planalto têm o que a seção 3.3 do prompt mestre descreve? O mapa inteiro da semente padrão.
import { provarAssinatura } from './apoio_mapa.js';
provarAssinatura('cidades do Planalto', {
  superquadras: { predios: ['bloco_superquadra>=16', 'comercio_quadra|padaria|mercadinho|farmacia|restaurante|loja>=4'], comodos: ['pilotis>=16', 'escada>=16', 'cozinha>=16', 'banheiro>=16'], objetos: ['arvore_copa|ipe|mangueira|arvore_cerrado>=60'] },
  esplanada: { predios: ['ministerio>=6', 'palacio>=1'], comodos: ['arquivo>=1', 'plenario>=1', 'tunel|casa_maquinas|deposito|garagem>=1'], pontos: ['ninho>=1'] },
  cidade_satelite: { predios: ['sobrado>=3', 'feira_coberta>=1', 'igreja|igrejinha>=1', 'oficina>=1', 'distribuidora>=1'] },
  sol_da_chapada: { predios: ['barraco|casa_simples|casa_morro>=20'], objetos: ['poco>=1', 'cisterna|caixa_dagua>=5'] },
});
