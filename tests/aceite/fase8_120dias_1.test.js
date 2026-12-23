// Parte 1 de 4 dos 120 dias: 30 dias a partir do mês 1, com três salvamentos no caminho.
import { longoPrazo, provar } from './apoio_120.js';
const nome = 'subúrbio nas chuvas'; let r; try { r = await longoPrazo({ nome, mes: 1, regiao: 'suburbio' }); } catch (erro) { r = { nome, erro }; } provar(r);
