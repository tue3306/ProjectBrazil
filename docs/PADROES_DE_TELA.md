# Padrões de tela do ProjectBrazil

Feito com a skill `team-ui` e o modelo `interaction-pattern-library` do Game Studios. Toda tela usa as peças daqui pelo nome; peça nova entra aqui antes de entrar numa tela.
Estado: **em desenvolvimento** (todas as peças estão no jogo; teclado e mouse vistos em foto; controle de videogame NECESSITA DE TESTE MANUAL).

## A ideia
Uma sala no escuro e uma vela. Nos menus, no HUD e nas abas a peça é **osso à luz de vela**. Nas folhas do caderno a peça é **tinta no papel**. Forma, letra e estados são os mesmos nos dois: quem aprende um botão aprende todos.

| Cor | Valor | Para quê |
|---|---|---|
| osso | `#ece8dc` | texto e peça cheia no escuro (contraste 15,8) |
| osso fraco | `#b4b0a2` | o que não está escolhido (8,9) |
| breu | `#0b0e0d`, `#15110c` | fundo e letra em cima do osso (15,3) |
| vela | `#ff9d50` | onde está o foco, e só isso (9,4) |
| sangue seco | `#8c1c14` | apagar e perder; no papel, também o foco (5,7) |
| tinta | `#211b16` | peça cheia no papel (14,8) |

Letra das peças: Plex 600, primeira letra maiúscula, nunca tudo em maiúscula. A letra de cartaz (Lambe) fica para o nome do jogo, nomes de gente e títulos.

## Onde mora
`ui/botoes.css` (todas as peças) · `ui/pecas.js` (`botao`, `escolha`, `interruptor`, `deslizante`, `seletor`, `abas`, `lista`, `campoBusca`, `confirmar`) · `ui/menus/moldura.js` (`item`, `riscos`, `pagina`). Nenhum outro arquivo desenha botão: painel e HUD só mudam tamanho e lugar.

## Estados que toda peça tem
| Estado | O que muda | Tempo | Som |
|---|---|---|---|
| parada | contorno fino | | |
| mouse em cima | enche de osso (ou tinta) e acende em volta | 0,10 s | `passar` |
| foco de teclado ou controle | o mesmo, mais um anel cor de vela | 0,10 s | `passar` |
| apertada | afunda e encolhe 2% | 0,07 s | `apertar` |
| não dá agora | contorno tracejado, letra fraca e o **porquê escrito embaixo**; tremor curto se insistir | 0,28 s | `negar` |

Escolhido nunca é só cor: a peça enche, ganha um risco do lado ou embaixo, ou muda de lugar.

## As peças
| Peça | Quando usar | Quando não usar | Como se mexe |
|---|---|---|---|
| **Linha de menu** (`item`) | menus de tela cheia: início, pausa, morte | dentro de folha | setas, Enter; o risco aparece à esquerda |
| **Ação principal** (`item` com `principal`, ou `botao` com `forte`) | a única coisa que se quer fazer ali: Começar, Abrir, Acordar | mais de uma por grupo | já vem com o foco quando a tela abre |
| **Botão** (`botao`) | qualquer outra ação | | Enter ou Espaço |
| **Botão sem volta** (`perigo`) | apagar mundo, abandonar, desmontar | o que dá para desfazer | nunca faz direto: abre a **Pergunta** |
| **Botão quieto** (`claro`) | Voltar, Ver outras três | ação que muda o mundo | Esc também volta |
| **Tira de escolha** (`escolha`) | 2 a 5 opções à vista | lista longa | setas para os lados |
| **Setas** (`seletor`) | lista longa em pouco espaço: resolução, cabelo | 2 opções | Enter em cada seta |
| **Ligado e desligado** (`interruptor`) | sim ou não que fica valendo | ação de uma vez só | Enter ou Espaço; o texto ao lado diz o estado |
| **Régua** (`deslizante`) | quantidade: volume, brilho | menos de 5 passos | setas; o número aparece ao lado |
| **Aba** (`abas`, abas da Mochila) | trocar de folha sem sair | passo a passo | Tab, H, K, J; Q e E folheiam |
| **Linha de lista** (`lista`) | coisas de escolher para ver de perto | ação direta | setas; duplo clique ou Enter abre |
| **Etiqueta** (`chip`, lugares, camas) | filtro miúdo, lugar aqui perto | ação | clique alterna |
| **Campo de escrever** (`campoBusca`) | procurar, dar nome | | Esc limpa |
| **Pergunta** (`confirmar`) | antes do que não tem volta | rotina | Esc é não; o foco abre na saída segura |
| **Tecla** (`.tecla`) | mostrar o atalho junto da ação | enfeite | |
| **Pavio** (espera) | o jogo está abrindo | ação curta dentro do jogo | |
| **Riscos** (`riscos`) | dias vividos, de cinco em cinco | outro número | |

## Acessibilidade (nível: Padrão)
- Texto com contraste de 4,5 ou mais; foco com 3 ou mais nos dois fundos.
- Alto contraste, letra simples, texto maior, sem movimento e cores para daltonismo valem para todas as peças.
- Tudo se alcança por teclado; a ordem do foco segue a leitura; fechar uma folha devolve o foco.
- Alvo de clique com pelo menos 32 px de altura em 1080p.

## Conferência de cada tela nova
1. Uma só ação principal? 2. Dá para usar sem mouse? 3. O que não dá está dizendo por quê? 4. Lista vazia, espera e erro têm texto? 5. Cabe em 1280×720 e com texto em 130%? 6. Foi vista em foto?
