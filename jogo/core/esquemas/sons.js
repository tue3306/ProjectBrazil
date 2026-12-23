// Esquema de data/sons.json: alcance em metros ao ar livre, antes de parede, chuva e vento.
export default { forma: 'mapa', campos: {
  nome: 'texto',            // legenda curta (locale clima), usada na tela para quem não escuta
  alcance: 'numero>=0',     // 0 = som de ambiente: não atrai nem acorda pelo alcance
  alerta: 'bool?',          // sempre avisa o jogador com direção, mesmo fraco
  continuo: 'bool?',        // enquanto dura, encobre barulho pequeno por perto
}, extra(d, tudo, erro) {
  // Tabela da seção 9 do prompt mestre: os nove valores que o dono fixou.
  const fixos = { agachado: 2, caminhar: 6, correr: 14, vidro: 25, gerador: 30, arrombar: 35, alarme: 90, tiro: 180, rojao: 250 };
  for (const [id, alcance] of Object.entries(fixos)) if (!d[id]) erro(id, 'este som é obrigatório'); else if (d[id].alcance !== alcance) erro(`${id} › alcance`, `o prompt mestre pede ${alcance} m, veio ${d[id].alcance}`);
} };
