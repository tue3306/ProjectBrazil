// Parte 4 de 4 dos 120 dias: 30 dias a partir do mês 11, com três salvamentos no caminho.
import { longoPrazo, provar } from './apoio_120.js';
const nome = 'sítio no fim do ano'; let r; try { r = await longoPrazo({ nome, mes: 11, regiao: 'rural' }); } catch (erro) { r = { nome, erro }; } provar(r);
