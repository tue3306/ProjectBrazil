# ProjectBrazil

> **Projeto parado por tempo indeterminado.** O código está aqui como ficou na versão 1.0.0.0, de 23/12/2026. Não há previsão de novidades, correções ou suporte.

Jogo 3D de sobrevivência e terror em um Brasil depois da Febre do Sereno. Os infectados, chamados de serenados, quase não se mexem com o ar seco e acordam quando o ar fica úmido. Olhe o céu antes de sair.

Roda no navegador, no seu computador e sem internet. Um jogador só. **Para adultos: tem sangue e violência.**

[![Prévia do trailer](trailer/previa.gif)](https://github.com/tue3306/ProjectBrazil/raw/main/trailer/trailer-2.mp4)

## Trailers

- [Baixar o trailer 2](https://github.com/tue3306/ProjectBrazil/raw/main/trailer/trailer-2.mp4): 70 segundos, 1080p, com som (50 MB)
- [Baixar o trailer 1](https://github.com/tue3306/ProjectBrazil/raw/main/trailer/trailer-1.mp4): 36 segundos, o primeiro rascunho, com som (17 MB)

A imagem acima é uma prévia sem som. O GitHub não toca vídeos deste tamanho na página, por isso os links baixam o arquivo.

| ![Catedral ao pôr do sol](trailer/fotos/1.jpg) | ![Morro ao entardecer](trailer/fotos/2.jpg) |
|---|---|
| ![Tiros na escadaria](trailer/fotos/3.jpg) | ![Camburão contra a horda](trailer/fotos/4.jpg) |
| ![Porta explodindo](trailer/fotos/5.jpg) | ![Avião decolando](trailer/fotos/6.jpg) |

## O que tem no jogo

- Mapa de cerca de 6 por 8 km, com favelas, praia, uma capital inspirada em Brasília, rodovia e aeroporto
- Tempo e umidade que mudam o comportamento dos infectados
- Carros, motos, caminhões e camburão blindado, com combustível, peças e estrago
- Teco-teco e jatinho que dá para pilotar
- Fabricação, comida, ferimentos, fogueira, portas para arrombar e janelas para pregar
- Sobreviventes que podem andar com você, ou contra você
- Textos em português e em inglês

## Como jogar

Precisa do Windows, do [Node.js](https://nodejs.org) 22.15 ou mais novo e do Chrome ou do Edge. Não há mais nada para instalar.

1. Baixe o projeto em **Code > Download ZIP** e extraia a pasta.
2. Dê dois cliques em `abrir.vbs`.

Se preferir o terminal, rode `node servidor.js` na pasta e abra http://127.0.0.1:4830/. Para usar outra porta, defina `JOGO_PORTA`.

| Tecla | O que faz |
|---|---|
| W A S D | anda |
| Shift | corre |
| E | usa |
| X | mostra as opções |
| Botão direito | mira |
| Botão esquerdo | golpeia |
| Espaço | empurra |
| F | acende a luz |

Dá para trocar as teclas no menu de controles. Seus mundos ficam na pasta `salvos/`, criada quando você joga.

## Onde ficam as coisas

| Pasta | O que tem |
|---|---|
| `jogo/` | o jogo: simulação, desenho, som, telas, dados e textos |
| `jogo/data/` | itens, receitas, lugares e números do equilíbrio |
| `jogo/locale/` | textos em português e em inglês |
| `servidor/`, `servidor.js` | servidor local que abre o jogo e guarda os mundos |
| `tests/`, `tools/` | testes e ferramentas |
| `docs/` | direção de arte, história (com spoilers), equilíbrio e créditos |
| `trailer/` | trailers e fotos |

`node tools/validar-dados.js` confere dados e textos. `npm test` roda os testes; alguns falham e ficaram por corrigir.

## Problemas conhecidos

- Travadas curtas quando o mundo abre e quando um pedaço novo do mapa carrega
- Infectados que se amontoam em escadas
- Aviões grandes do aeroporto são só cenário e têm um modelo mais simples

## Créditos

Modelos, texturas e sons são gerados por código. O jogo usa [three.js](https://threejs.org) (MIT) e a fonte IBM Plex Sans (SIL Open Font License 1.1). Detalhes em [docs/CREDITOS.md](docs/CREDITOS.md).

Esta é uma obra de ficção. Pessoas, marcas e grupos do jogo são inventados.
