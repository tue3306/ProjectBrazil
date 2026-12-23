// Pátio de prova: 64 × 64 m com casa, beco, escadaria, laje, subsolo e muro. Serve aos testes e a quem está construindo peças.
import { setorVazio, Planta } from '../setor.js';
import { TAM } from '../tabelas.js';
export const PATIO = { x: 20.5, z: 40.5, k: 0 };
export function gerarPatio({ dados }, sx, sz) {
  const s = setorVazio(sx, sz), p = new Planta(s, dados); s.semGente = true; // lugar de prova: a população não põe infectado aqui sozinha
  const X = p.x0, Z = p.z0;
  for (let z = 0; z < TAM; z++) for (let x = 0; x < TAM; x++) p.chao(X + x, Z + z, 10, z >= 44 && z < 50 ? 'asfalto_velho' : z === 43 || z === 50 ? 'calcada' : 'terra_vermelha');
  if (sx || sz) return s;
  // casa térrea com laje: x 10..19, z 30..37, frente para o sul
  const a = p.predio({ tipo: 'casa', nome: 'Casa do pátio', x0: 10, z0: 30, x1: 20, z1: 38, base: 10, pisos: 1, cobertura: 'laje', acab: 'tijolo' });
  p.sala(a, 10, 34, 6, 4, 0, { tipo: 'sala', piso: 'ceramica_vermelha' }); p.sala(a, 16, 34, 4, 4, 0, { tipo: 'cozinha', piso: 'ceramica_clara' }); p.sala(a, 10, 30, 6, 4, 0, { tipo: 'quarto', piso: 'taco' }); p.sala(a, 16, 30, 4, 4, 0, { tipo: 'banheiro', piso: 'azulejo_piso' });
  p.contorno(10, 30, 10, 8, 0, 'parede', 'tijolo'); for (let z = 30; z < 38; z++) p.parede(15, z, 0, 1, 'parede'); for (let x = 10; x < 20; x++) p.parede(x, 33, 0, 2, 'parede');
  p.porta(12, 37, 0, 2); p.porta(15, 35, 0, 1); p.porta(12, 33, 0, 2); p.porta(17, 33, 0, 2); p.janela(14, 37, 0, 2); p.janela(18, 37, 0, 2); p.janela(10, 31, 0, 3); p.janela(19, 35, 0, 1, 'janela_grade');
  for (let z = 30; z < 38; z++) for (let x = 10; x < 20; x++) p.piso(x, z, 1, 13, 'laje'); p.contorno(10, 30, 10, 8, 1, 'mureta', 'tijolo');
  p.objeto('sofa', 10, 34, 0, 0); p.objeto('cama_solteiro', 10, 30, 0, 0); p.objeto('guarda_roupa', 13, 30, 0, 0); p.objeto('geladeira', 19, 34, 0, 3); p.objeto('fogao', 18, 34, 0, 0); p.objeto('pia_cozinha', 17, 34, 0, 0); p.objeto('vaso_sanitario', 19, 30, 0, 0); p.objeto('chuveiro', 16, 30, 0, 0); p.objeto('lampada', 13, 35, 0, 0); p.objeto('caixa_dagua', 17, 31, 1, 0); p.objeto('varal', 11, 36, 1, 0);
  // beco de 2 m a leste, escadaria por fora até a laje da casa vizinha, 3 m de vão entre as lajes
  for (let z = 26; z < 43; z++) for (let x = 20; x < 22; x++) p.chao(x, z, 10, 'cimento');
  const b = p.predio({ tipo: 'casa', nome: 'Casa de cima', x0: 22, z0: 30, x1: 30, z1: 38, base: 10, pisos: 1, cobertura: 'laje', acab: 'azul_velho' });
  p.sala(b, 22, 30, 8, 8, 0, { tipo: 'sala', piso: 'cimento_queimado' }); p.contorno(22, 30, 8, 8, 0, 'parede', 'azul_velho'); p.porta(22, 34, 0, 3); p.janela(26, 37, 0, 2); for (let z = 30; z < 38; z++) for (let x = 22; x < 30; x++) p.piso(x, z, 1, 13, 'laje');
  p.escada(26, 41, 0, 0); // sobe para o norte: degraus em z 41, 40, 39 e chegada em z 38
  p.piso(26, 38, 1, 13, 'laje'); p.objeto('mesa', 24, 32, 0, 0); p.objeto('colchao', 28, 31, 0, 0); p.objeto('caixote', 23, 36, 0, 0);
  // subsolo com escada para baixo
  for (let z = 52; z < 58; z++) for (let x = 40; x < 48; x++) p.piso(x, z, -1, 7, 'cimento', 0); const c = p.predio({ tipo: 'garagem', nome: 'Garagem', x0: 40, z0: 52, x1: 48, z1: 58, base: 10, subsolos: 1, pisos: 0, cobertura: 'nenhuma', acab: 'concreto' });
  p.sala(c, 40, 52, 8, 6, -1, { tipo: 'garagem', piso: 'cimento' }); p.contorno(40, 52, 8, 6, -1, 'parede', 'concreto'); for (let n = 0; n < 3; n++) p.piso(44, 51 + n + 0, 0, 10 - 0.75 * (n + 1), 'degrau_cimento'); p.parede(44, 53, -1, 0, 'nada'); p.furo(44, 52, -1); p.furo(44, 53, -1); p.parede(44, 54, -1, 0, 'nada');
  // muro, portão, cerca, poste e carro velho
  for (let x = 6; x < 34; x++) p.parede(x, 42, 0, 2, 'muro', 'chapisco'); p.porta(20, 42, 0, 2, 'portao_ferro'); p.porta(26, 42, 0, 2, 'portao_ferro'); p.objeto('poste', 8, 43, 0, 0); p.objeto('poste', 32, 43, 0, 0); p.objeto('arvore_copa', 36, 34, 0, 0); p.objeto('saco_lixo', 21, 28, 0, 0); p.objeto('corpo', 24, 47, 0, 0);
  p.ponto('nascer', 20, 40, 0); return s;
}
