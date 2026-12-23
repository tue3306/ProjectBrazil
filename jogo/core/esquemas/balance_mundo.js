// Esquema de data/balance/mundo.json: quanto lixo, sangue, carro e mato o mapa recebe, e como se escolhe a casa do começo.
const P = 'numero>0', Z = 'numero>=0', F = 'numero0a1';
export default { forma: 'objeto', campos: {
  miudeza: { vezes: Z, beirada: P, aberto: P, vento: P }, sangue: { vezes: Z }, carros: { vezes: Z, queimado: F, batido: F }, plantas: { vezes: Z }, favela: { degrau_m: P },
  inicio: { raio_m: P, acaso: Z, tentativas: 'inteiro' },
  desgaste: { ate_dia: P, pressa: P, longe_m: P, chao_por_setor: 'inteiro', chao_dia: Z, terra_dia: Z, por_predio: 'inteiro', area_por_ponto: P, pesos: { reboco: Z, vidro: Z, telhado: Z, mato: Z, mofo: Z }, dia: { reboco: Z, vidro: Z, telhado: Z, mato: Z, mofo: Z }, erosao: { chuva_min: F, horas_por_sulco: P, max_por_setor: 'inteiro', comprimento: 'inteiro', corte_m: P, fundo_m: P } },
}, extra(d, tudo, erro) { if (d.carros.batido < d.carros.queimado) erro('carros', 'batido inclui os queimados: precisa ser maior'); if (d.inicio.tentativas < 1) erro('inicio › tentativas', 'pelo menos 1'); } };
