// Parte 2 de 4 dos 120 dias: 30 dias a partir do mês 6, com três salvamentos no caminho.
import { longoPrazo, provar } from './apoio_120.js';
const nome = 'superquadras na seca'; let r; try { r = await longoPrazo({ nome, mes: 6, regiao: 'superquadras' }); } catch (erro) { r = { nome, erro }; } provar(r);
