// Armas, munição e ferramentas de bater, no padrão novo (docs/PADRAO_DE_ITENS.md). O que estiver aqui passa por cima do desenho antigo de mesmo nome.
import * as fogo from './itens_arsenal_fogo.js';
import * as longas from './itens_arsenal_longas.js';
import * as acessorios from './itens_arsenal_acessorios.js';
import * as municao from './itens_arsenal_municao.js';
import * as arremesso from './itens_arsenal_arremesso.js';
import * as laminas from './itens_arsenal_laminas.js';
import * as porrada from './itens_arsenal_porrada.js';
import * as ferramentas from './itens_arsenal_ferramentas.js';
import * as vestir from './itens_arsenal_vestir.js';
export const ITENS = { ...fogo.ITENS, ...longas.ITENS, ...acessorios.ITENS, ...municao.ITENS, ...arremesso.ITENS, ...laminas.ITENS, ...porrada.ITENS, ...ferramentas.ITENS, ...vestir.ITENS };
