# Multijogador, para depois

Decisão de 22/12/2026: **por agora, um jogador só; no futuro, várias pessoas.** Nada no jogo de hoje promete jogar junto: sem botão apagado, sem "em breve". Este papel diz o que já ajuda, o que falta e o que não fazer para não fechar a porta.

## O que já serve
- **A simulação não conhece a tela.** `core/ world/ sim/ actors/` rodam sem navegador (as provas em `tests/` fazem isso). Um servidor pode rodar o mesmo mundo.
- **Toda ação passa por comando validado.** `sim.comandos.executar('Nome', args)` confere e só então muda o mundo. É o pedido que um jogador mandaria pela rede: nome curto e argumentos simples.
- **O sorteio tem semente.** `sim.sementes.para('x')` dá o mesmo resultado para a mesma semente, então o mapa não precisa viajar: basta a semente e o que mudou.
- **O mundo já guarda só as diferenças** por bloco de 32 metros, com data. É a mesma coisa que se manda para quem chega perto.
- **Os acontecimentos saem por eventos**, e tela e som só escutam.

## O que falta, na ordem
1. **Mais de uma pessoa na simulação.** Hoje há um `sim.jogador`, usado em centenas de lugares. Passo um: `sim.pessoas` com uma só pessoa dentro e `sim.jogador` apontando para ela. Passo dois: os comandos recebem quem mandou. Passo três: carregar o mapa em volta de cada uma.
2. **Um dono da verdade.** O computador de quem abre o mundo (ou um servidor na casa dele) simula; os outros mandam comandos e recebem diferenças, umas dez vezes por segundo, e suavizam o movimento.
3. **Tempo igual para todos.** Dormir e acelerar o relógio só quando todos aceitam. O painel deixa de parar o mundo.
4. **Tela de quem está junto:** nome, estado do corpo à vista, voz por texto e por rádio.
5. **Salvar com vários:** cada pessoa com a sua ficha, um mundo só.
6. **Segurança.** O servidor de hoje só atende o próprio computador (`127.0.0.1`), e deve continuar assim até existir convite com senha, limite de pedidos por segundo e conferência de tudo que chega. Salvamento e mod de outra pessoa são dados sem confiança.

Começo sugerido: duas pessoas na mesma casa, mundo na máquina de uma delas.

## Regras para não fechar a porta
- Ação nova é comando com `validar` e `executar`. Nunca mudar o mundo direto da tela.
- Argumento de comando é número, texto ou identificador; nunca o objeto inteiro.
- Sorteio só por `sim.sementes`. Nada de `Math.random` dentro da simulação.
- Função nova que vale para "quem faz" recebe a pessoa por parâmetro em vez de ler `sim.jogador`.
- Nenhum texto fala com "o único que sobrou".
