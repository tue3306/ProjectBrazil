// Todos os painéis do jogo. A Tela cuida da moldura, do Esc e da pausa; cada painel recebe uma caixa vazia e o jogo.
// tecla: código de fábrica (KeyboardEvent.code), o mesmo de ui/entrada.js; quem manda é o remapeamento da Tela.
// abrir(caixa, jogo, args) devolve { quadro?(dt), fechar?(), tecla?(evento) → bool, estado?() }.
import { comTeclado } from './comum.js';
import { abrirInventario } from './inventario.js';
import { abrirCorpo } from './corpo.js';
import { abrirFabricar, abrirCozinhar } from './oficio.js';
import { abrirConstruir } from './construir.js';
import { abrirMapa } from './mapa.js';
import { abrirCaderno } from './caderno.js';
import { abrirConversa, abrirTroca, abrirGrupo } from './gente.js';
import { abrirVeiculo } from './veiculo.js';
import { abrirDormir } from './dormir.js';

if (typeof document !== 'undefined' && !document.querySelector('link[data-paineis]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('../paineis.css', import.meta.url).href; l.dataset.paineis = ''; document.head.append(l); }

const p = (id, tecla, pausa, abrir) => Object.freeze({ id, titulo: `paineis.titulo.${id}`, tecla, pausa, abrir: comTeclado(abrir) });
export const PAINEIS = Object.freeze({
  inventario: p('inventario', 'Tab', false, abrirInventario),
  corpo: p('corpo', 'KeyH', false, abrirCorpo),
  fabricar: p('fabricar', 'KeyK', false, abrirFabricar),
  construir: p('construir', 'KeyB', false, abrirConstruir),
  mapa: p('mapa', 'KeyM', true, abrirMapa),
  caderno: p('caderno', 'KeyJ', true, abrirCaderno),
  conversa: p('conversa', null, false, abrirConversa),
  troca: p('troca', null, false, abrirTroca),
  grupo: p('grupo', 'KeyU', false, abrirGrupo),
  veiculo: p('veiculo', 'KeyX', false, abrirVeiculo),
  dormir: p('dormir', null, false, abrirDormir),
  recipiente: p('recipiente', null, false, abrirInventario),
  cozinhar: p('cozinhar', null, false, abrirCozinhar)
});
