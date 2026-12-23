// Esquema de data/habilidades.json: o que se aprende, de 0 a 10. livro: item que ensina; max_video: até que nível um vídeo ajuda (0 = não há vídeo disso).
export default { forma: 'mapa', campos: { nome: 'texto', texto: 'texto', grupo: 'um:corpo|luta|cuidado|terra|oficio|gente', livro: 'id:itens?', max_video: 'inteiro?' } };
