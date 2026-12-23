// A volta do arraial, na estrada que sai para o leste: o sítio de fogão a lenha e o cafezal em curva de nível.
import { O, onda, chaveNome } from './obra.js';
import { sangrar } from '../miudezas.js';

/** Sítio: casa de telha, terreiro de café com rodo largado, paiol, curral e horta. O fogão de fora ainda tem cinza: calor e secura para quem acender. */
export function sitioMineiro(o, l, { entrada, casa, varios, lixo }) {
  const { x, z } = l, s = o.sorteio; entrada(o, l, 'terra', 5); o.patio(x + 2, z + 2, l.w - 4, l.d - 4, 'terra', { falha: 0.42, outro: 'grama' });
  casa(o, l, 'casa_sitio', x + 5, z + 8, 18, 16, 2, { nome: l.nome, renda: 1, acab: 'cal', cobertura: 'telha', estado: 'abandonada' }); casa(o, l, 'curral', x + 38, z + 6, 16, 13, 2, { nome: 'Curral do Fogão Aceso', renda: 0, cobertura: 'telha' });
  // terreiro de pedra, onde o café secava
  for (let b = 0; b < 12; b++) for (let a = 0; a < 18; a++) { const p = x + 30 + a, q = z + 30 + b, i = o.i(p, q); if (i < 0 || (o.ocup[i] !== O.LIVRE && o.ocup[i] !== O.PATIO)) continue; o.chao(p, q, onda(a / 3, b / 3, 71) > 0.78 ? 'terra' : 'pedra'); o.marcar(p, q, O.PATIO); }
  varios(o, [['fogao_lenha', x + 8, z + 28], ['pilha_lenha', x + 5, z + 28], ['pilha_lenha', x + 5, z + 30], ['mesa', x + 11, z + 30], ['cadeira', x + 10, z + 30, 1], ['cadeira', x + 13, z + 30, 3], ['panela_fogo', x + 10, z + 28], ['filtro_barro', x + 13, z + 28], ['poco', x + 24, z + 28], ['galinheiro', x + 48, z + 24], ['cocho', x + 42, z + 21], ['cocho', x + 46, z + 21], ['corpo_animal', x + 50, z + 21], ['corpo_animal', x + 40, z + 23], ['carrinho_mao', x + 36, z + 34], ['caixote', x + 44, z + 38], ['caixote', x + 45, z + 38], ['espantalho', x + 14, z + 40], ['mangueira', x + 25, z + 36], ['bananeira', x + 4, z + 36], ['bananeira', x + 5, z + 38], ['bilhete', x + 12, z + 31, 0, { textoId: 'minas.bilhete_sitio' }]]);
  for (let b = 0; b < 3; b++) for (let a = 0; a < 9; a++) o.largar('horta_canteiro', x + 8 + a, z + 36 + b * 2, 0, { morta: true }); for (let n = 0; n < 8; n++) o.largar(s.um(['folhas_secas', 'capim', 'pedra_pequena', 'garrafas_vazias']), x + s.inteiro(3, l.w - 4), z + s.inteiro(3, l.d - 4));
  if (o.largar('corpo', x + 38, z + 36, 1, { estado: 'gasto' })) sangrar(o, x + 38, z + 36, s); o.planta.ponto('nascer', x + 14, z + 32, 0); o.planta.ponto('bicho', x + 46, z + 27, 0, { especie: 'galinha', qtd: 3 }); o.planta.ponto('descoberta', x + 12, z + 33, 0, { nome: chaveNome(l.nome), textoId: 'minas.historia_sitio' }); lixo(o, l, 0.04);
}

/** Cafezal: a fileira acompanha a curva de nível e a rua entre duas fileiras é o caminho de quem colhia. Quem anda aqui não vê a fileira do lado. */
export function cafezal(o, l, { varios }) {
  const { x, z } = l, s = o.sorteio; const h0 = o.h(x + (l.w >> 1), z + (l.d >> 1));
  for (let b = 0; b < l.d; b++) for (let a = 0; a < l.w; a++) {
    const p = x + a, q = z + b, i = o.i(p, q); if (i < 0 || o.ocup[i] !== O.LIVRE) continue; const linha = q + (o.h(p, q) - h0) * 0.9 + Math.sin(p / 13) * 1.6, f = ((Math.floor(linha) % 4) + 4) % 4;
    o.chao(p, q, f === 0 ? 'terra' : f === 2 ? (onda(p / 5, q / 5, 72) > 0.7 ? 'mato_alto' : 'terra_vermelha') : 'grama_seca'); if (f === 0 && onda(p / 9, q / 9, 73) > 0.16) { if (!o.largar(s.chance(0.988) ? 'arbusto' : 'arvore_seca', p, q, s.inteiro(0, 3))) continue; } else if (f === 2 && s.chance(0.012)) o.largar(s.um(['caixote', 'folhas_secas', 'sapato_perdido', 'garrafas_vazias']), p, q); if (f !== 0) o.marcar(p, q, O.PATIO);
  }
  varios(o, [['carrinho_mao', x + 20, z + 22], ['mochila_largada', x + 22, z + 24], ['espantalho', x + (l.w >> 1), z + (l.d >> 1)]]); o.planta.ponto('horda', x + 34, z + 30, 0, { tam: 6 }); o.planta.ponto('nevoa', x + (l.w >> 1), z + (l.d >> 1), 0, { forca: 0.6, manha: true }); o.planta.ponto('descoberta', x + (l.w >> 1), z + l.d - 3, 0, { nome: chaveNome(l.nome), textoId: 'minas.historia_cafezal' });
}
