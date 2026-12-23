// Lista de tudo o que profissão, traço e condição mudam. sim.habilidades.efeito(id) devolve a soma (0 = pessoa comum).
// Leitura padrão: valor * (1 + efeito(id)), ou valor * sim.habilidades.fator(id), que é a mesma conta com piso de 0,1.
// Sinal: positivo = MAIS daquilo que o nome diz. "dor: 0,3" sente 30% mais dor; "folego_gasto: -0,2" gasta 20% menos.
// quem: sistema que lê. "pessoa" quer dizer que já é aplicado aqui (jogador.js, habilidades.js, medos.js) e NÃO deve ser somado de novo.
export const EFEITOS = {
  // corpo
  forca: { quem: 'corpo.fatores().forca; combate e base leem dali', o: 'força de braço' },
  acao: { quem: 'corpo.fatores().acao', o: 'rapidez em qualquer serviço com as mãos' },
  percepcao: { quem: 'corpo.fatores().percepcao', o: 'atenção ao redor' },
  percepcao_noite: { quem: 'corpo.fatores().percepcao entre 19h e 5h', o: 'atenção de quem trabalhou de noite' },
  folego_gasto: { quem: 'corpo.esforco e corpo.gastar', o: 'quanto fôlego cada esforço custa' },
  folego_recupera: { quem: 'corpo.esforco parado', o: 'rapidez para recuperar o fôlego' },
  fome: { quem: 'corpo (kcal por dia)', o: 'quanto gasta de comida' }, sede: { quem: 'corpo (litros por dia)', o: 'quanto perde de água' },
  frio: { quem: 'corpo (temperatura)', o: 'resistência ao frio' }, calor: { quem: 'corpo (temperatura)', o: 'resistência ao calor' },
  suor: { quem: 'corpo (higiene)', o: 'quanto sua e suja a roupa' }, dor_costas: { quem: 'pessoa (medos.js, chama corpo.doer) e corpo (peso)', o: 'costas que travam, mais cedo com peso' },
  cafeina: { quem: 'corpo (vícios), 1 = já começa dependente', o: 'café' }, tabaco: { quem: 'corpo (vícios), 1 = já começa dependente', o: 'cigarro' }, alcool: { quem: 'corpo (vícios), 1 = já começa dependente', o: 'bebida' },
  // sono
  sono_necessidade: { quem: 'sono (sobe S mais depressa)', o: 'quanto precisa dormir' }, sono_leve: { quem: 'sono.perturbar', o: 'facilidade de acordar com barulho' }, sono_adormecer: { quem: 'sono (tempo para dormir)', o: 'demora para pegar no sono' }, sono_qualidade: { quem: 'sono (soma na qualidade)', o: 'descanso por hora' },
  ronco: { quem: 'sono (chance de roncar, som "ronco")', o: 'ronco' }, sonambulo: { quem: 'sono (chance por noite)', o: 'andar dormindo' }, pesadelo: { quem: 'sono (chance por noite)', o: 'pesadelo' },
  relogio_sono: { quem: 'sono (horas somadas ao pico de sono)', o: 'relógio do corpo trocado' }, fadiga_inicial: { quem: 'sono ao nascer (S inicial)', o: 'já começa cansada' },
  // saúde
  dor: { quem: 'saude.dor', o: 'quanto dói' }, cicatriza: { quem: 'saude', o: 'rapidez para fechar ferida' }, sangra: { quem: 'saude', o: 'quanto sangra' }, imunidade: { quem: 'saude.adoecer', o: 'resistência a doença comum' }, estomago: { quem: 'corpo.comer, corpo.beber ou saude', o: 'resistência a comida e água ruins' },
  alergia_picada: { quem: 'saude (picada), 1 = alérgico', o: 'reação a picada' }, curativo: { quem: 'saude (qualidade do tratamento)', o: 'jeito para tratar ferida' }, choque: { quem: 'energia ou saude', o: 'dano de choque elétrico' }, tosse: { quem: 'pessoa (medos.js), som "tosse" em mofo, fumaça e frio', o: 'tosse que denuncia' },
  // mente
  panico: { quem: 'mente.abalar', o: 'quanto se apavora' }, estresse: { quem: 'mente', o: 'quanto a tensão pega' }, tristeza: { quem: 'mente', o: 'quanto a tristeza pega' }, tedio: { quem: 'mente', o: 'quanto o tédio pega' }, solidao: { quem: 'mente', o: 'falta que sente de gente' },
  medo_mortos: { quem: 'mente ou serenados (pânico ao ver infectado)', o: 'medo dos serenados' }, medo_altura: { quem: 'pessoa (medos.js)', o: 'medo de altura' }, medo_escuro: { quem: 'pessoa (medos.js)', o: 'medo de escuro' }, medo_sangue: { quem: 'pessoa (medos.js)', o: 'medo de sangue' }, claustrofobia: { quem: 'pessoa (medos.js)', o: 'medo de lugar fechado' }, medo_fogo: { quem: 'pessoa (medos.js)', o: 'medo de fogo' }, estresse_cidade: { quem: 'pessoa (medos.js)', o: 'mal-estar em cidade grande' },
  // sentidos e presença
  visao: { quem: 'campo de visão (cena e serenados) e pessoa', o: 'alcance da vista' }, visao_noturna: { quem: 'campo de visão no escuro', o: 'enxergar no escuro' }, audicao: { quem: 'som (evento ouviu)', o: 'ouvido' }, olfato: { quem: 'cheiro', o: 'faro' }, mira: { quem: 'corpo.fatores().mira', o: 'pontaria natural' }, previsao: { quem: 'clima.previsao e clima.sinais', o: 'sentir a chuva chegando' },
  barulho: { quem: 'pessoa (jogador.js), nos passos', o: 'barulho de andar' }, derruba: { quem: 'itens_mover (moverJa), chance de a coisa escapar da mão', o: 'deixar cair o que pega' }, barulho_acao: { quem: 'som.emitir com fonte jogador que não seja passo', o: 'barulho do que faz com as mãos' }, cheiro: { quem: 'cheiro', o: 'cheiro do corpo' }, cheiro_incomoda: { quem: 'mente e corpo (nojo)', o: 'quanto fedor incomoda' },
  // movimento
  velocidade_correr: { quem: 'pessoa (jogador.js)', o: 'velocidade correndo' }, velocidade_escada: { quem: 'pessoa (jogador.js)', o: 'subir escada e ladeira' }, equilibrio: { quem: 'pessoa (jogador.js)', o: 'não escorregar nem tropeçar' }, equilibrio_alto: { quem: 'pessoa (jogador.js), em laje e telhado', o: 'firmeza no alto' }, escalar: { quem: 'pessoa e portas', o: 'subir muro e pular vão' }, queda: { quem: 'saude (queda) e pessoa (tropeço)', o: 'quanto a queda machuca' }, carga: { quem: 'itens.peso().max', o: 'peso que aguenta' }, volume: { quem: 'itens.peso().maxVolume', o: 'quanto cabe na bolsa' },
  // luta
  golpe: { quem: 'combate', o: 'dano de golpe' }, soltar: { quem: 'combate (SoltarSe)', o: 'escapar de agarrão' },
  // ofício
  construir: { quem: 'construcao', o: 'rapidez de obra' }, gambiarra: { quem: 'fabricacao', o: 'duração da gambiarra' }, fabricar_erro: { quem: 'fabricacao e cozinha', o: 'chance de errar' }, porcoes: { quem: 'cozinha', o: 'rendimento da panela' }, conservar: { quem: 'cozinha (conservação)', o: 'duração da conserva' }, eletrica: { quem: 'energia (ligação, gerador)', o: 'serviço em rede e gerador' },
  plantio: { quem: 'plantio', o: 'crescimento e colheita' }, animais: { quem: 'animais', o: 'confiança dos bichos' }, moto: { quem: 'veiculos', o: 'controle da moto' }, consumo_veiculo: { quem: 'veiculos', o: 'gasto de combustível' }, reparo_veiculo: { quem: 'veiculos', o: 'conserto de veículo' }, arrombar: { quem: 'portas trancadas (base ou itens)', o: 'abrir fechadura e porta' }, chaves: { quem: 'saque', o: 'achar chave' }, saque: { quem: 'saque', o: 'achar mais coisa' }, revistar: { quem: 'itens (AbrirRecipiente)', o: 'rapidez para revistar' },
  leitura: { quem: 'pessoa: habilidades.velocidadeLeitura()', o: 'rapidez de leitura' }, aprendizado: { quem: 'pessoa', o: 'rapidez para aprender' }, ensinar: { quem: 'pessoa', o: 'jeito de ensinar' },
  // gente e lugar
  comando: { quem: 'grupos e npcs (obediência, adesão e moral do grupo)', o: 'quanto o grupo segue o que a pessoa decide' }, carisma: { quem: 'npcs', o: 'primeira impressão' }, escambo: { quem: 'escambo.avaliar', o: 'tino de troca' }, rotas: { quem: 'mapa (raio que já conhece ao nascer)', o: 'conhecer as ruas' }, rotas_cidade: { quem: 'mapa (na cidade)', o: 'se achar na cidade' }, plantas: { quem: 'mapa (prédios públicos no mapa), 1 = conhece', o: 'plantas de prédio público' },
};
