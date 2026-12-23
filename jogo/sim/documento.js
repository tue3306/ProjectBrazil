// De quem é o documento: do nome sorteado saem o sexo, a idade e o rosto da foto, sempre os mesmos para a mesma pessoa.
import { NOMES } from './pessoa_listas.js';
const soma = (s) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; h ^= h >>> 15; h = Math.imul(h, 2246822519) >>> 0; return (h ^ (h >>> 13)) >>> 0; };
/** Nome que não está nas listas e engana quem olha só a última letra. */
const F = new Set(['Neide', 'Sueli', 'Kelly', 'Simone', 'Ivone', 'Marlene', 'Lurdes', 'Lourdes', 'Jaqueline', 'Raquel', 'Ester', 'Isabel', 'Miriam', 'Ingrid', 'Elis', 'Eunice', 'Alice', 'Beatriz']), M = new Set(['Luca', 'Jonas', 'Nonato', 'Josué', 'Noa', 'Ubirajara', 'Seu']);
const ANO = 2025, dois = (n) => String(n).padStart(2, '0');
/** { nome, sexo: 'f'|'m', idade, nasceu: 'dd · mm · aa', pele, cabelo, barba, roupa } (os quatro últimos são números de 0 a 1 para o desenho escolher). papel.sexo e papel.idade mandam, se a história os disser. */
export function donoDoDocumento(nome, papel = {}) {
  const um = nome.trim().split(/\s+/).filter((p) => !/^(dona|seu|dr|dra)\.?$/i.test(p))[0] || nome, h = soma(nome), de = (n) => (soma(`${nome}/${n}`) % 1000) / 1000; let faixa = null, sexo = null;
  for (const s of ['f', 'm']) for (const q of ['velho', 'meio', 'novo']) if (NOMES[s][q].includes(um)) { sexo ??= s; faixa ??= q; } sexo = papel.sexo || sexo || (F.has(um) ? 'f' : M.has(um) ? 'm' : /(a|ane|ene|ine|elle|ete)$/i.test(um) ? 'f' : 'm');
  const [a, z] = { velho: [52, 81], meio: [33, 56], novo: [18, 32] }[faixa] || [22, 70], idade = papel.idade || a + (h % (z - a + 1)); return { nome, sexo, idade, nasceu: `${dois(1 + (h % 28))} · ${dois(1 + ((h >>> 5) % 12))} · ${dois((ANO - idade) % 100)}`, pele: de('pele'), cabelo: de('cabelo'), barba: de('barba'), roupa: de('roupa') };
}
/** Nome da foto deste item em render/miniaturas.js: o documento tem uma por pessoa; o resto, uma por tipo. */
export const fotoDoItem = (item) => (item?.tipo === 'documento' && item.papel?.nome && !item.apelido ? `documento~${item.papel.nome}` : item?.tipo);
/** Quem está sendo fotografado agora (render/miniaturas.js liga e desliga). null: o documento largado no mundo, que ninguém lê de longe. */
export const retrato = { dono: null };
