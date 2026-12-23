# Direção de arte

**Humor.** O Brasil de todo dia, parado no meio do gesto e apodrecendo devagar. O medo vem do que se adivinha, não do que some no preto.

**Valores.** De dia, o chão e a sala do jogador mandam; telhado e copa recuam quando se está dentro. De noite nada fica preto puro: a forma se lê num azul fundo e a única coisa clara é a luz que alguém acendeu. Topo de parede não brilha no escuro.

**Paleta com papéis.**
- Telha, reboco, capim seco e terra vermelha: o mundo, sempre um pouco gasto.
- Azul frio: noite, sombra, distância e o fio de luz no contorno do jogador.
- Âmbar: lâmpada, lanterna e o objeto que se pode usar. Fino, nunca borrão.
- Vermelho-sangue: só violência. Seca e escurece.

**Forma.** Cada serenado se reconhece pelo contorno: recente é uma seta inclinada; encharcado, um barril de braços abertos; ressecado, um gancho encolhido; coro, alto, peito aberto e cabeça para trás; comum, torto e mole.

**Detalhe.** Grande primeiro, miúdo depois. Copa tem miolo frio e topo quente, com folha pequena. O chão tem manchas largas quentes e frias. Areia não faz poça.

**Assinatura.** Uma luz pequena, um pedaço de casa conhecida e uma silhueta errada na beira dela.

**Teto.** 900 chamadas de desenho por quadro.

## Luz: medidas e regras (22/12/2026, etapa A)
Média e parte abaixo de 40 (escala 0 a 255), no miolo da tela, câmera padrão, longe de poste. Meta na primeira linha.

| Lugar | 7h | 12h | 17h | 19h | 23h com lua | 23h sem lua |
|---|---|---|---|---|---|---|
| Meta | 80–110 / 15% | 115–145 / 8% | 85–115 / 15% | 50–75 / 35% | 30–45 / 65% | 22–32 / 75% |
| Morro | 86 / 2% | 118 / 1% | 88 / 1% | 53 / 20% | 40 / 57% | 32 / 85% |
| Satélite | 99 / 0% | 129 / 0% | 89 / 1% | 56 / 16% | 41 / 55% | 32 / 69% |
| Orla | 104 / 0% | 157 / 0% | 102 / 0% | 65 / 6% | 52 / 16% | 42 / 51% |
| Porto | 84 / 1% | 124 / 0% | 86 / 1% | 54 / 12% | 40 / 57% | 31 / 74% |

Fora da meta: a orla passa para o claro ao meio-dia e à noite (calçadão, areia e laje claros; a foto de referência da orla mede 164); o morro sem lua tem 85% abaixo de 40, com a média dentro da faixa.

**De onde vinha o escuro** (ganho na média ao desligar um por um, no código antigo): campo de visão +20 ao meio-dia, +15 a +21 às 7h, +12 a +19 à noite (o maior); sombra de canto +3 a +6; cor de cinema +3; vinheta, neblina e bordas do corpo perto de 0. Com tudo desligado ainda dava só 116 às 12h: o resto era a luz. O sol passava pelo norte, atrás das casas, e toda fachada que se vê ficava na sombra (era essa a causa das paredes pretas do morro); e a curva de imagem esmagava a sombra.

**Regras que ficam**
- O sol e a lua passam pelo lado da câmera padrão (`tempo.js`). Licença de arte: não voltar para o arco real.
- A sombra tem cor: céu azulado em cima, rebote da terra embaixo. 17h é ouro de lado com sombra azul; 19h é azul com brasa; noite é azul fundo.
- Fora da vista, de dia: medido 10 a 12% mais escuro na tela, 18% no pior caso (teto 25%), e um pouco menos de cor.
- Raio de seis metros sempre legível ("olho acostumado", em `material.js`): sem lua, média de 32 a 45 nesse raio.
- Sem janela (porão, fundo de túnel) é escuro; cômodo com janela recebe luz do dia, com cortina também.
- Chão natural (terra, areia, folha, entulho) nunca tem peça encaixada em peça nem relevo de palmo repetido: de lado, vira telha ou calçada. Terra é marrom fosca, nunca laranja (`naturezaF`, em `render/material_fora.js`).
- O corte só abre a casa da pessoa e o prédio que está de fato na frente dela para a câmera. Vizinho nunca mostra o interior: fica inteiro, ou vira fundo liso com o risco das paredes (`render/recorte.js`).
- O corte de parede é uma linha lisa de um ponto e meio, sem pontilhado. Árvore nunca é cortada: a que tampa o jogador recolhe inteira até o toco (`recolhe`, `material.js`; atributo `iMede`, `objetos.js`).
- Morro entre a câmera e o jogador vira corte de terra liso (`TERRA_CORTE`), com uma janela redonda; o que fica debaixo do mundo tem a mesma cor (`pos.js`).
- Dentro de porão e túnel (`uPorao`), o morro de cima não se desenha.
- Brilho do jogador: `render/brilho.js` (`definirBrilho`, `pintarReferencia`), 0,7 a 1,4.

## Defeitos vistos e ainda abertos (22/12/2026)
- Encosta de pedra vista de fora ainda parece uma fileira de colunas de papel (canto do túnel, 4872, 2826).
- Copa de árvore quase não pega a luz da lanterna: vira silhueta escura dentro do facho.
- Poste ainda aceso às 7h com a força da noite.
- Asfalto do túnel e da pista remendado em quadrados grandes de cores vivas (laranja, mostarda): é do chão, não da luz.

## Matéria: regras de textura (23/12/2026, equipe MODELOS)
- **Nada de cor chapada maior que um palmo.** Todo plano grande tem quatro camadas: tom largo que muda devagar (7 a 27 m), mancha média, grão da textura e um acidente (trinca, remendo, poça seca, ferida na tinta). Fica em `render/material_fora.js`; `material.js` só chama.
- **Encontro de dois chãos nunca é esfumado nem reto.** Quem é mais alto na textura come o outro (beira esfiapada, tufo do lado de fora, terra que escapou). O contorno da grade é alisado antes (`chao_contorno.js`); canto de obra continua quadrado.
- **Folha e flor são desenho recortado, não triângulo colorido.** Cartão com superfície + 300 e lugar no desenho em `aux.yz` (`modelos/_folhagem.js`, `texturas_folha.js`). A luz vem da forma da copa, a sombra usa o recorte (`sombra_folha.js`). Ramo tem contorno desigual: leque certinho, de longe, vira uma folha só.
- **Folha seca é parda e escura, no máximo uma em dez.** O sol da tarde já puxa o verde para o amarelo.
- **Lata pintada** é a superfície `lataria`: a ferrugem nasce na beira e na emenda, escorre para baixo, capô e teto desbotam. Farol, pisca e lanterna são desenho (`texturas_carro.js`): refletor raiado e lente canelada.
- **Parede pintada perde tinta em casca:** aparece a demão velha de outra cor, depois o reboco. Risco e quina de sombra na beira da casca, nunca borrão.
- **Telhado:** poucas cores por prédio, ferrugem no sentido da água, forro escuro sob telha e zinco (luz só passa pelo rombo).
- **Capim bate na canela** (0,2 m solto, até 0,7 m em moita) e é palha cinza ou oliva escuro, nunca amarelo aceso. Planta baixa que é alvo leva só o anel no pé: contorno em lâmina fina pinta o tufo inteiro.
- **Trama de pano e grão de couro** são fio irregular e miúdo. Xadrez ou célula repetida de poucos pontos vira tricô ou girafa na distância do jogo.
- **Trinca** sai da textura `gasto` (distância guardada), nunca de ruído: ruído vira rabisco.
