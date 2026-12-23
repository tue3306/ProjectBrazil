// Aeroporto da capital, entre a Rodovia do Norte e a asa da cidade (só no mapa versão 2). Três lugares de regioes.json marcam o terreno; o desenho é um só e roda uma vez por setor.
import { Lapis } from './aeroporto_lapis.js';
import { terminal } from './aeroporto_terminal.js';
import { jatosDoPatio, jatoCaido } from './aeroporto_jatos.js';
import { carga, torre, tunel, bombeiros, combustivel, manutencao, hangares, aviacaoLeve, meteoro, militar } from './aeroporto_predios.js';
import { chaoDoAeroporto, cerca, pontes, patioDeAvioes, acesso } from './aeroporto_patio.js';
import { chaveNome } from './obra.js';
export function aeroporto(obra, l, { entrada }) {
  if (l.id === 'aeroporto_terminal') entrada(obra, l, 'asfalto_velho', 11, { x: 750, z: 5150.5 }); if (obra.aeroporto) return; obra.aeroporto = true; const L = new Lapis(obra);
  chaoDoAeroporto(L); terminal(L); carga(L); torre(L); bombeiros(L); manutencao(L); hangares(L); aviacaoLeve(L); meteoro(L); militar(L); tunel(L); combustivel(L); cerca(L); jatosDoPatio(L); jatoCaido(L); pontes(L); patioDeAvioes(L); acesso(L);
  for (const [x, z, id, nome] of [[828, 5056, 'aeroporto_saguao', 'Saguão do Aeroporto'], [940, 5060, 'aeroporto_patio', 'Pátio dos aviões'], [940, 5450, 'aeroporto_hangares', 'Hangares do Aeroporto'], [1078, 4900, 'aeroporto_pista', 'Pista do Aeroporto']]) obra.planta.ponto('lugar', x, z, 0, { id, nome: chaveNome(nome) });
}
