// O mapa inteiro, parte 6: orla, centro antigo, porto e Morro da Alvorada, contra as seções 3.5 e 3.6.
import { provarRegioes } from './apoio_mapa.js';
provarRegioes('litoral denso', ['orla', 'centro_porto', 'morro_da_alvorada'], {
  orla: { predios: ['predio_orla>=4', 'quiosque_praia>=3', 'predio_orla+subsolo>=1'], comodos: ['portaria>=2', 'garagem>=1'], objetos: ['coqueiro>=10'] },
  centro_porto: { predios: ['sobrado_colonial>=6', 'igreja>=1', 'feira_coberta>=1', 'galpao>=3', 'frigorifico>=1', 'estaleiro>=1'], objetos: ['conteiner>=20'] },
  morro_da_alvorada: { predios: ['barraco|casa_morro|casa_simples>=100', 'mercadinho>=1', 'padaria>=1', 'salao_beleza>=1', 'lan_house>=1', 'igrejinha|igreja>=1', 'bar>=1', 'oficina_moto>=1', 'associacao>=1', 'posto_saude>=1', 'creche>=1', 'escola>=1', 'torre_teleferico>=1'], objetos: ['caixa_dagua>=60', 'varal>=30', 'antena>=30', 'vergalhoes>=20'] },
});
