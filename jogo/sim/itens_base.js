// Miudezas que os arquivos de itens dividem.
import { t } from '../core/texto.js';
export const maior = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
export const marcas = (sim, o) => sim.dados.moveis[o?.tipo]?.marcas || [];
/** Registra o comando se nenhuma outra equipe registrou antes. */
export const comando = (sim, nome, def) => { if (!sim.comandos.lista.has(nome)) sim.comandos.registrar(nome, def); };
export const frase = (sim, chave, valores, tom = 'mundo') => sim.eventos.emitir('frase', { texto: t(chave, valores), tom });
export const aviso = (sim, chave, valores, tipo = 'neutro') => sim.eventos.emitir('aviso', { texto: t(chave, valores), tipo });
/** Barulho com nome que o som conhece; se não conhecer, usa o parente mais próximo. */
export function barulho(sim, tipo, alcance, onde = sim.jogador) { const tipos = sim.dados.sons, parente = PARENTE[tipo]; sim.som.emitir({ tipo: tipos[tipo] ? tipo : parente && tipos[parente] ? parente : 'porta', x: onde.x, z: onde.z, k: onde.k, alcance, fonte: sim.jogador }); }
const PARENTE = { vasculhar: 'enfaixar', largar: 'agachado', largar_metal: 'panela', lata: 'panela', zipe: 'enfaixar', rodinha: 'caminhar', gole: 'agua', papel: 'enfaixar' };
/** Primeiro nível que o valor alcança numa lista que desce: 0 melhor, n pior. */
export const nivel = (lista, v) => { let n = 0; while (n < lista.length && v < lista[n]) n++; return n; };
