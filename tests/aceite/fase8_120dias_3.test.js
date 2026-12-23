// Parte 3 de 4 dos 120 dias: 30 dias a partir do mês 9, com três salvamentos no caminho.
import { longoPrazo, provar } from './apoio_120.js';
const nome = 'morro na virada das chuvas'; let r; try { r = await longoPrazo({ nome, mes: 9, regiao: 'morro_da_alvorada' }); } catch (erro) { r = { nome, erro }; } provar(r);
