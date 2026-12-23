// O subúrbio da linha do trem tem o que a seção 3.5 descreve? O mapa inteiro da semente padrão.
import { provarAssinatura } from './apoio_mapa.js';
provarAssinatura('subúrbio', {
  suburbio: { predios: ['casa_simples|casa_media|sobrado>=100', 'bar>=3', 'estacao_trem>=1', 'escola_samba>=1', 'mercadinho|padaria|farmacia>=5'], comodos: ['area_servico>=20', 'cozinha>=60', 'banheiro>=60'], objetos: ['filtro_barro>=20', 'botijao>=20', 'ventilador>=20', 'chuveiro>=40', 'tanque>=20', 'janela_grade>=20'] },
});
