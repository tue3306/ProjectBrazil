# Balanceamento

Todo número que decide o jogo mora em `jogo/data/balance/`. Este documento é escrito por `node tools/gerar-balanceamento.js`; só o bloco "Mudanças e motivos" é feito à mão e continua no lugar quando o arquivo é refeito.

Para mudar um número: altere o arquivo de dados, rode `node tools/validar-dados.js`, anote o motivo abaixo e rode a ferramenta de novo.

## Mudanças e motivos

<!-- à mão: começo -->

## Conjunto (22/12/2026)

Contas feitas na dificuldade Vida dura (tudo em 1), lendo os dados e as fórmulas, sem jogar. A comida foi medida no mapa real, com 3 ou 4 sementes por começo.

| Alvo | Conta | Antes | Depois |
| --- | --- | --- | --- |
| Comida das primeiras horas | kcal a até 40 m do começo; uma pessoa gasta uns 2.500 por dia | Sol da Chapada 700 a 4.900; Sítio da Serra 1.000 a 2.800 | casa inicial completa até perto de 3.600 kcal, 1,5 L de água e algo que bata (`itens.saque.inicio`); com vizinhos, Sol da Chapada 4.800 a 7.500; Sítio fica em 3.700 a 4.100 (um dia e meio, o resto vem de colher, criar e pescar) |
| Saque dá semanas, não meses | idem | subúrbio 30 a 38 mil, morro 25 a 38 mil | subúrbio 22 a 26 mil, morro 20 a 31 mil; `comeram.macro` litoral 1,75 para 0,75, serra 0,85 para 1,4, planalto 0,3 para 0,36; perda por dia da casa 0,012 para 0,02 e da loja 0,02 para 0,028 |
| Grupos de saque da Sol da Chapada | `grupo_por_regiao` | enlatado 0,7; remédio de casa 0,4 | despensa 1,8; enlatado 1,3; louça 1,3; ferramenta 1,4; remédio de casa 0,6 |
| Primeira noite | serenados perto do começo | 24 m livres; Sol da Chapada 2,2 por quarteirão | 32 m livres; 1,5 |
| Fome avisa antes de pesar | nível 3 da fome vinha às 20 h | nível 3 em 0,75; peso a partir de 0,38 | 0,80; 0,42 |
| Arma dura dezenas de golpes | 1 dividido por `desgaste` | barra de ferro 2.000, pé de cabra 1.250, martelo 500, facão 222 | 222, 222, 143, 167; ao todo 21 armas entre 100 e 222 |
| Tiro chama conforme o poder | metros ouvidos | pistola 170, revólver 180, espingarda 190, carabina 200 | 150, 165, 215, 240 |
| Arma de fogo rara | revólver na toalha, por guarda-roupa revirado; peso por renda | 5% dos guarda-roupas; renda 0,7 a 1,8 | cerca de 1%; 0,4 a 1; peso quase à metade no fundo de três móveis |
| Um desastre por vez | evento tenso, horda irregular e matilha eram sorteios soltos | nada impedia dois na mesma noite | até o dia 10, 14 h entre um e outro (`historia.eventos.calma`) |
| Vidro de janela se acha | peso de `vidro_chapa` | obra 1 | obra 3, galpão 1 |
| Plantio | pés de feijão para sustentar uma pessoa | cerca de 7 | cerca de 11 (colhe 1 por pé, 90 dias de ciclo) |
| Companheiro volta da busca | morte por viagem numa área de perigo 0,3 | perigo 0,5, morre 0,24: cerca de 9% | 0,3 e 0,18: cerca de 4%; mordido 0,38 para 0,26 |

Conferido e deixado como estava: sede (aperta no primeiro dia, mata entre o terceiro e o quarto), sono, fôlego, mordida, habilidades, ofícios e traços, carros e custo de construção.

Prédio de apartamento (Asa do Cerrado, Praia do Farol) segue mais farto: 20 a 57 mil kcal a até 40 m, somando todos os andares, que é preciso limpar um a um.

Só jogando se confirma: o aperto da primeira noite, a briga com três, se 14 h de respiro parecem calma demais e o ritmo do primeiro mês na roça.

## Combustível dos veículos (23/12/2026)

Contas tiradas da fórmula do motor (`gastoAgora`, em `actors/veiculos_motor.js`) e conferidas com seis viagens curtas no Node (moto, popular, van e Jabuti). O mapa tem hoje 6,1 por 8,2 km. Regra fácil de lembrar: **no carro popular, 1 litro anda 1 km, e um galão de 10 litros anda 10 km**, perto de atravessar o mapa.

`consumo_l_min` é litros por minuto a 60 km/h, que dá o mesmo número de litros por quilômetro.

| Veículo | Massa (kg) | Tanque (L) | L/100 km a 35 km/h | L/100 km a 60 km/h | L/100 km a 100 km/h | A 60 com metade a mais de peso | Parado e ligado (L por hora de relógio) | Alcance do tanque a 60 (km) | Galões de 10 L para encher |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| motoneta | 96 | 7 | 20 | 24 | 28 (a 76) | 32 | 1,4 | 29 | 0,7 |
| moto | 118 | 14 | 28 | 34 | 51 | 45 | 2,0 | 41 | 1,4 |
| moto de trilha | 112 | 9 | 31 | 38 | 57 | 50 | 2,3 | 24 | 0,9 |
| moto da polícia | 168 | 18 | 37 | 46 | 69 | 61 | 2,8 | 39 | 1,8 |
| carro popular | 810 | 40 | 81 | 100 | 149 | 133 | 6,0 | 40 | 4,0 |
| buggy de praia | 610 | 38 | 86 | 105 | 157 | 139 | 6,3 | 36 | 3,8 |
| hatch | 930 | 45 | 90 | 110 | 164 | 146 | 6,6 | 41 | 4,5 |
| sedã | 1120 | 50 | 106 | 130 | 194 | 172 | 7,8 | 39 | 5,0 |
| perua | 1180 | 52 | 114 | 140 | 209 | 186 | 8,4 | 37 | 5,2 |
| viatura | 1240 | 55 | 130 | 160 | 239 | 212 | 9,6 | 34 | 5,5 |
| picape | 1480 | 65 | 163 | 200 | 299 | 265 | 12,0 | 33 | 6,5 |
| trator | 2900 | 70 | 206 | 206 | 206 (a 31) | 274 | 15,6 | 34 | 7,0 |
| van | 1750 | 70 | 171 | 210 | 314 | 279 | 12,6 | 33 | 7,0 |
| barco de pesca | 2100 | 90 | 222 | 222 | 222 (a 31) | 295 | 16,8 | 41 | 9,0 |
| ambulância | 2350 | 80 | 204 | 250 | 374 | 332 | 15,0 | 32 | 8,0 |
| ônibus escolar | 6200 | 150 | 407 | 499 | 674 (a 90) | 663 | 30,0 | 30 | 15,0 |
| caminhão | 5400 | 160 | 424 | 519 | 727 (a 94) | 690 | 31,2 | 31 | 16,0 |
| carro-forte | 5300 | 140 | 489 | 599 | 751 (a 83) | 796 | 36,0 | 23 | 14,0 |
| caminhão do Exército | 6300 | 180 | 489 | 599 | 751 (a 83) | 796 | 36,0 | 30 | 18,0 |
| ônibus | 10200 | 220 | 538 | 659 | 857 (a 86) | 876 | 39,6 | 33 | 22,0 |
| caminhão-baú | 9200 | 300 | 587 | 719 | 970 (a 90) | 955 | 43,2 | 42 | 30,0 |
| Jabuti (blindado) | 7400 | 190 | 733 | 899 | 1009 (a 72) | 1194 | 54,0 | 21 | 19,0 |
| ônibus blindado | 12200 | 220 | 782 | 959 | 1039 (a 68) | 1274 | 57,6 | 23 | 22,0 |

O que muda o gasto:

- **Velocidade**: devagar gasta até 28% menos; a 100 km/h gasta perto de metade a mais. Pé fora do acelerador gasta 20% do normal.
- **Peso**: carga, gente, módulo soldado e carro no reboque entram na mesma conta (massa total dividida pela massa vazia, elevada a 0,7).
- **Arrancada** cobra até 35% a mais enquanto ganha velocidade; pneu patinando gasta sem sair do lugar.
- **Etanol** gasta 42% a mais; motor gasto, até 40% a mais.

De onde vem:

| Fonte | Antes | Agora | Por quê |
| --- | --- | --- | --- |
| Bomba de posto | 42% secas, 4 a 85 L | 50% secas, 3 a 50 L por combustível | um posto grande tem 12 bombas; enchia frota inteira |
| Tambor | só água da chuva | 4 a 34 L em parte dos tambores: oficina 40%, obra 45%, ao lado de bomba 35%, sítio 28%, cais 25%, galpão 16% | pedido do dono: achar em lugares do mapa; mais diesel que gasolina, para o blindado ter de onde beber |
| Carro parado | com mangueira | igual | caminho mais comum na cidade |

<!-- à mão: fim -->

## O que o prompt mestre pediu e como está

São 48 números com valor inicial escrito no prompt mestre. 1 está diferente do pedido:

| Seção | Número | Pedido | Hoje |
|---|---|---|---|
| 18.6 | Serenados na cena, somando os reduzidos | 300 | 330 |

<details><summary>Lista completa</summary>

| Seção | Número | Pedido | Hoje | Onde |
|---|---|---|---|---|
| 2 | Umidade em que o serenado começa a se mexer | 0,25 | 0,25 | `balance/clima.json › atividade.seco` |
| 2 | Umidade em que ele está inteiro acordado | 0,85 | 0,85 | `balance/clima.json › atividade.umido` |
| 5.1 | Horas que a pressão de sono leva para subir | 18,2 | 18,2 | `balance/corpo.json › sono.tau_acordado_h` |
| 5.1 | Horas que ela leva para descer dormindo | 4,2 | 4,2 | `balance/corpo.json › sono.tau_dormindo_h` |
| 5.1 | Peso do relógio do corpo | 0,12 | 0,12 | `balance/corpo.json › sono.peso_circadiano` |
| 5.1 | Hora de maior sonolência | 4 | 4 | `balance/corpo.json › sono.pico_h` |
| 5.1 | Sonolento, cansado, exausto e no limite | 62; 72; 82; 92 | 62; 72; 82; 92 | `balance/corpo.json › sono.niveis` |
| 5.1 | Pior e melhor qualidade de sono | 0,3; 1,2 | 0,3; 1,2 | `balance/corpo.json › sono.qualidade` |
| 5.1 | Dormir: chão | 0,5 | 0,5 | `balance/corpo.json › sono.base.chao` |
| 5.1 | Dormir: banco de carro | 0,6 | 0,6 | `balance/corpo.json › sono.base.banco_carro` |
| 5.1 | Dormir: papelão | 0,65 | 0,65 | `balance/corpo.json › sono.base.papelao` |
| 5.1 | Dormir: esteira | 0,65 | 0,65 | `balance/corpo.json › sono.base.esteira` |
| 5.1 | Dormir: sofá | 0,75 | 0,75 | `balance/corpo.json › sono.base.sofa` |
| 5.1 | Dormir: rede | 0,85 | 0,85 | `balance/corpo.json › sono.base.rede` |
| 5.1 | Dormir: colchão no chão | 0,9 | 0,9 | `balance/corpo.json › sono.base.colchao` |
| 5.1 | Dormir: cama boa | 1 | 1 | `balance/corpo.json › sono.base.cama` |
| 5.1 | Sono com pernilongo | 0,8 | 0,8 | `balance/corpo.json › sono.fator.pernilongo` |
| 5.1 | Sono com fome ou sede fortes | 0,8 | 0,8 | `balance/corpo.json › sono.fator.fome_sede` |
| 5.1 | Sono com roupa molhada | 0,75 | 0,75 | `balance/corpo.json › sono.fator.molhado` |
| 5.1 | Sono com café nas últimas horas | 0,85 | 0,85 | `balance/corpo.json › sono.fator.cafeina` |
| 5.1 | Sono com álcool | 0,8 | 0,8 | `balance/corpo.json › sono.fator.alcool` |
| 5.1 | Sono com porta trancada e barricada | 1,05 | 1,05 | `balance/corpo.json › sono.fator.trancado` |
| 5.1 | Sono com companheiro de vigia | 1,1 | 1,1 | `balance/corpo.json › sono.fator.vigia` |
| 5.1 | Sono com barulho alto | 0,9; 0,6 | 0,9; 0,6 | `balance/corpo.json › sono.fator.ruido` |
| 5.1 | Sono com dor | 0,95; 0,6 | 0,95; 0,6 | `balance/corpo.json › sono.fator.dor` |
| 5.1 | Sono com calor ou frio | 0,95; 0,75 | 0,95; 0,75 | `balance/corpo.json › sono.fator.temperatura` |
| 5.1 | Sono com estresse | 0,95; 0,7 | 0,95; 0,7 | `balance/corpo.json › sono.fator.estresse` |
| 5.1 | Ciclo do sono, em minutos | 90 | 90 | `balance/corpo.json › sono.ciclo_min` |
| 5.1 | Inércia ao acordar, em minutos | 5; 20 | 5; 20 | `balance/corpo.json › sono.inercia.min` |
| 5.3 | Água por dia, em litros | 2,3 | 2,3 | `balance/corpo.json › sede.litros_dia` |
| 9 | Alcance do som: agachado, em metros | 2 | 2 | `sons.json › agachado.alcance` |
| 9 | Alcance do som: caminhar, em metros | 6 | 6 | `sons.json › caminhar.alcance` |
| 9 | Alcance do som: correr, em metros | 14 | 14 | `sons.json › correr.alcance` |
| 9 | Alcance do som: vidro quebrando, em metros | 25 | 25 | `sons.json › vidro.alcance` |
| 9 | Alcance do som: gerador, em metros | 30 | 30 | `sons.json › gerador.alcance` |
| 9 | Alcance do som: arrombar porta, em metros | 35 | 35 | `sons.json › arrombar.alcance` |
| 9 | Alcance do som: alarme de carro, em metros | 90 | 90 | `sons.json › alarme.alcance` |
| 9 | Alcance do som: tiro, em metros | 180 | 180 | `sons.json › tiro.alcance` |
| 9 | Alcance do som: rojão, em metros | 250 | 250 | `sons.json › rojao.alcance` |
| 9 | Parede segura o som, em metros | 8 | 8 | `balance/clima.json › som.parede.parede` |
| 9 | Porta fechada segura | 4 | 4 | `balance/clima.json › som.parede.porta` |
| 9 | Janela segura | 3 | 3 | `balance/clima.json › som.parede.janela` |
| 9 | Laje segura | 10 | 10 | `balance/clima.json › som.laje` |
| 9 | Alcance que sobra na chuva forte | 0,5 | 0,5 | `balance/clima.json › som.chuva` |
| 10.2 | Serenado completo até, em metros | 40 | 40 | `balance/ameaca.json › niveis.completo_m` |
| 10.2 | Serenado reduzido pensa a cada, em segundos | 0,5; 1 | 0,5; 1 | `balance/ameaca.json › niveis.reduzido_s` |
| 18.6 | Serenados completos ao mesmo tempo | 150 | 150 | `balance/ameaca.json › niveis.completos_max` |
| 18.6 | Serenados na cena, somando os reduzidos | 300 | 330 | `balance/ameaca.json › niveis.cena_max` |

</details>

## aeroporto



Aeroporto do Planalto (só no mapa 2). Unidades no nome: _m metros, _s segundos da simulação, _min minutos do jogo, _l litros, _kg quilos. O resto vai de 0 a 1.

<details><summary>89 números em <code>balance/aeroporto.json</code></summary>

| Nome | Valor |
|---|---|
| `forca.peso` | saguao 1, embarque 1, esteira 1,2, som 0,5, pista 1,6 |
| `forca.aguenta` | 3,2 |
| `forca.engasga_s` | 40 |
| `forca.estouro_m` | 160 |
| `forca.litros` | 2; 6 |
| `forca.luz_m` | 78 |
| `forca.luz_max` | 26 |
| `forca.luz_alcance_m` | 5,5 |
| `forca.luz_forca` | 0,6 |
| `forca.fogos_pista` | 4 |
| `esteira` | liga_s 2,5, dura_s 55, som_cada_s 2,4, porao_m 48, saguao_m 15, chega_s 34, malas_max 4, mala_14c 2 |
| `som` | fala_s 5, chama_m 170, fica_s 75, espera_min 14, alcance_m 60 |
| `detector` | metal_kg 0,9, som_m 34, espera_s 9 |
| `raiox` | segundos 5, raio_m 5 |
| `radar` | segundos 7, raio_m 420, maximo 8 |
| `caminhao` | buzina_m 190, buzina_vezes 5, buzina_cada_s 3, espuma_cargas 3, espuma_m 9, espuma_largo_m 4, espuma_dura_s 26, liga_s 3 |
| `voo1187` | bolso_s 3, cinto_s 2, silencio_s 2,6, levanta_s 5, coro_m 40 |
| `entrada.primeiro_min` | 6 |
| `entrada.toque_min` | 70; 150 |
| `entrada.toque_m` | 34 |
| `entrada.painel_s` | 1,6 |
| `entrada.painel_m` | 24 |
| `entrada.mala_s` | 90 |
| `entrada.mala_cada_s` | 2,6 |
| `entrada.mala_m` | 9 |
| `rampa` | segundos 2,5, som_m 30, longe_m 5 |
| `cofre` | digita_s 4, erros 3, alarme_m 85, trava_min 45, arromba_s 80, arromba_m 46, quebra 0,35, cansa 0,3 |
| `guardados.escola` | manual_voo; 1; 1; chave_aviao; 1; 1; abre aviao_escola; caderneta_voo; 1; 1; aviao teco_a; selante_aviao; 0,6; 1 |
| `guardados.dono` | chave_aviao; 1; 1; abre aviao_dono; caderneta_voo; 1; 1; aviao teco_b; caderneta_voo; 1; 1; aviao jatinho; dinheiro; 1; 90; filtro_combustivel; 0,7; 1 |
| `guardados.doutor` | chave_aviao; 1; 1; abre aviao_doutor; dinheiro; 1; 160; relogio; 1; 1; documento; 1; 1 |
| `guardados.fiscal` | silica_pote; 1; 2; mascara_pff2; 1; 3; feijao_cru_1kg; 1; 1; antibiotico; 0,8; 1; radio_comunicador; 0,6; 1 |
| `guardados.tripulacao` | sinalizador; 1; 3; lanterna; 1; 1; corda; 1; 1; gaze_esteril; 1; 3; garrafa_agua; 1; 2; pilha; 1; 4 |
| `guardados.administracao` | cartao_torre; 1; 1; abre torre_aeroporto; dinheiro; 1; 220; revolver; 0,45; 1; municao_revolver; 0,6; 6; analgesico; 0,9; 2 |
| `guardados.torre` | bateria_aviao; 1; 1; radio_comunicador; 1; 1; pilha; 1; 6 |
| `guardados.valiosa` | palheta_turbina; 1; 1; antibiotico; 1; 2; oculos_noturnos; 0,35; 1; cilindro_aviao; 1; 1; silica_pote; 1; 2 |
| `guardados.cambio` | dinheiro; 1; 380; alianca; 1; 2; revolver; 0,35; 1; municao_revolver; 0,8; 6; relogio; 0,7; 1 |
| `guardados.mala_14c` | silica_pote; 1; 1; documento; 1; 1; semente_feijao; 1; 3; foto_familia; 1; 1 |
| `escolhas.fiscal` | 0402; 0951; 1187; 2210 |
| `escolhas.valiosa` | 0402; 0951; 1187; 2210 |
| `escolhas.torre` | 0604; 0611; 0619; 0632 |
| `escolhas.cambio` | 0531; 0548; 0564; 0597 |
| `senhas` | valiosa 2210 |
| `pistas` | fiscal aeroporto.bilhete.fiscal, valiosa aeroporto.bilhete.carga, torre aeroporto.bilhete.controle, cambio aeroporto.bilhete.cambio |
| `cabine.morde_m` | 1,12 |
| `cabine.cada_s` | 2,2; 4,2 |
| `cabine.chance` | 0,55 |
| `cabine.gravidade` | 0,12; 0,3 |
| `cabine.acorda_m` | 5,5 |
| `cabine.vira_m` | 9 |
| `cabine.mala_s` | 5 |
| `cabine.vivos_max` | 14 |
| `sinaleiro.zona` | 884; 4690; 1100; 5570 |
| `sinaleiro.noite` | 18; 6,5 |
| `sinaleiro.dia_min` | 2 |
| `sinaleiro.nasce_m` | 42; 75 |
| `sinaleiro.some_m` | 150 |
| `sinaleiro.manda_m` | 46 |
| `sinaleiro.olho_m` | 44 |
| `sinaleiro.mexe_ms` | 0,35 |
| `sinaleiro.tolera_s` | 0,55 |
| `sinaleiro.aceno_s` | 10; 16 |
| `sinaleiro.apito_s` | 1,5 |
| `sinaleiro.cruza_s` | 5; 8,5 |
| `sinaleiro.toca_m` | 2,2 |
| `sinaleiro.passo_ms` | 0,9 |
| `sinaleiro.corpo` | 2,6 |
| `sinaleiro.apito_m` | 70 |
| `sinaleiro.panico` | 0,1 |
| `sinaleiro.volta_min` | 720 |
| `sinaleiro.bastao_m` | 24 |
| `sinaleiro.bastao_s` | 9 |
| `sinaleiro.bastao_espera_s` | 50 |
| `sinaleiro.bastao_carga` | 0,05 |
| `sinaleiro.guardas` | 7 |
| `escola.manual_s` | 22 |
| `escola.manual_soma` | 2,5 |
| `escola.manual_ate` | 25 |
| `escola.manual_dia` | 4 |
| `escola.simulador_s` | 26 |
| `escola.simulador_soma` | 4 |
| `escola.simulador_ate` | 50 |
| `escola.simulador_dia` | 5 |
| `escola.aula_s` | 30 |
| `escola.aula_soma` | 12 |
| `escola.aula_ate` | 80 |
| `escola.voo_min` | 0,5 |
| `escola.bateria_usa` | 0,05 |
| `pista` | limpa_s 34, sem_ferramenta 2,2, som_m 30, som_cada_s 3, cansa 0,35, carro_s 7, carro_kg 900, carro_perto_m 8, mede_m 1040, meia_m 2 |
| `gente` | rep_ajuda 0,12, rep_trai -0,12, furto_dia 2, furto_pecas 4, remedios 2, litros 10, assento_dias 6, gente_perto_m 26, pista_dias 2, pista_comida 6, pista_tira 2 |

</details>

## aliados



<details><summary>74 números em <code>balance/aliados.json</code></summary>

| Nome | Valor |
|---|---|
| `indole.pesos` | firme 7, interesseiro 2, falso 1 |
| `indole.colapso` | firme -2,2, interesseiro 1,4, falso 1,2 |
| `indole.fama` | firme 1,4, interesseiro -0,8, falso -0,7 |
| `indole.minimo` | 0,25 |
| `indole.deduz` | falso 0,27, interesseiro 0,42 |
| `indole.tracos.firme` | honestidade 0,6; 0,95, lealdade 0,55; 0,95, bondade 0,45; 0,9 |
| `indole.tracos.interesseiro` | honestidade 0,32; 0,6, lealdade 0,25; 0,52 |
| `indole.tracos.falso` | honestidade 0,05; 0,3, lealdade 0,05; 0,3, bondade 0,1; 0,42 |
| `fama` | divide 9, mau 1,6 |
| `assobio` | alcance_m 32, ouve_m 40, espera_h 5, vem 0,45, folga_s 3 |
| `chamar.conf` | 0,42 |
| `chamar.anda_m_min` | 55 |
| `chamar.demora_min` | 12; 45 |
| `chamar.max_min` | 260 |
| `chamar.fica_h` | 10 |
| `chamar.folga_h` | 40 |
| `chamar.custo_h` | 3 |
| `chamar.custo_dias` | 3 |
| `chamar.gasta_carga` | 0,06 |
| `chamar.escuta` | 0,07 |
| `chamar.escuta_colapso` | 0,22 |
| `chamar.recado_h` | 7; 10 |
| `chamar.desiste_dias` | 3 |
| `chamar.aparece_m` | 15; 40 |
| `trato` | comida_dias 2, parte_dias 3, parte_dia_h 2,5, interesseiro_cobra 1,8, fome 0,62, falha_conf 0,06, fica_conf 0,4 |
| `trama.firme.chance` | 0,35 |
| `trama.firme.sinais` | 1; 1 |
| `trama.firme.primeiro_h` | 18; 90 |
| `trama.firme.dias` | 99; 99 |
| `trama.interesseiro.chance` | 1 |
| `trama.interesseiro.sinais` | 2; 3 |
| `trama.interesseiro.primeiro_h` | 6; 26 |
| `trama.interesseiro.dias` | 4; 8 |
| `trama.falso.chance` | 1 |
| `trama.falso.sinais` | 3; 4 |
| `trama.falso.primeiro_h` | 4; 18 |
| `trama.falso.dias` | 3; 6 |
| `trama.entre_h` | 7; 26 |
| `trama.minimo` | 2 |
| `trama.perto_m` | 6 |
| `trama.costas` | 1,6 |
| `trama.vigia_dias` | 2 |
| `trama.vigia_basta` | 0,3 |
| `trama.denuncia` | 0,5 |
| `trama.leva` | interesseiro 2, falso 6 |
| `trama.comparsas` | 2; 3 |
| `trama.longe_m` | 30 |
| `trama.longe_vive_m` | 280 |
| `trama.exige` | 0,5 |
| `trama.volta_dias` | 3; 8 |
| `teste.horas` | 10; 16 |
| `teste.falha` | firme 0,02, interesseiro 0,5, falso 0,85 |
| `teste.passou_conf` | 0,05 |
| `teste.respiro_dias` | 2 |
| `confronto` | base 0,18, por_sinal 0,13, por_conversa 0,03, prova 0,4, medo 0,25, ofende 0,08, apressa_h 20 |
| `perdao.vira` | firme 1, interesseiro 0,6, falso 0,25 |
| `perdao.ajuda` | 0,22 |
| `perdao.por_conversa` | 0,025 |
| `perdao.repete` | 0,3 |
| `perdao.conf` | 0,5 |
| `amigo.salva_m` | 4,6 |
| `amigo.salva_conf` | 0,5 |
| `amigo.salva_chance` | 0,45 |
| `amigo.salva_dias` | 3 |
| `amigo.salva_mordido` | 0,22 |
| `amigo.divide_dias` | 1,5 |
| `amigo.divide_fome` | 0,55 |
| `amigo.divide_conf` | 0,4 |
| `amigo.volta_conf` | 0,52 |
| `amigo.volta_dias` | 5 |
| `amigo.volta_chance` | 0,55 |
| `amigo.volta_m` | 12; 26 |
| `amigo.volta_fica_h` | 8 |
| `tarefas` | cobre_m 1,7, cobre_ve_m 9, cobre_avisa_s 9, cobre_ataque_s 14, porta_m 8, porta_dano 0,3, porta_cansa 0,004, carga_kg 16 |

</details>

## Serenados

Quanto a umidade acorda, quanto enxergam e ouvem, quanto aguentam e quantos há em cada região.

<details><summary>320 números em <code>balance/ameaca.json</code></summary>

| Nome | Valor |
|---|---|
| `atividade` | seco 0,25, umido 0,85, neutra 0,62, dorme 0,1, acorda 0,2, variacao 0,05, agito_teto 0,42, agito_meia_s 14, agito_toque 1, agito_golpe 0,9 |
| `agua_no_corpo` | absorve_min 5, seca_min 16, chuva_minima 0,12, chuva_piso 0,86, chuva_pressa 3, molhar_piso 0,9, fogo_seca_por_s 0,12 |
| `tipos.comum` | vel 1,62, lento 0,3, vida 1, absorve 1, seca 1, ar_max 1, reserva 0, forca 1, ossos 1 |
| `tipos.recente` | vel 2,75, lento 0,5, vida 0,62, absorve 0,8, seca 1,6, ar_max 1, reserva 0,07, forca 0,9, ossos 1 |
| `tipos.encharcado` | vel 1,3, lento 0,3, vida 1,3, absorve 0,5, seca 9, ar_max 1, reserva 0, forca 1,3, ossos 0,85 |
| `tipos.ressecado` | vel 0,95, lento 0,18, vida 0,85, absorve 14, seca 0,6, ar_max 0,52, reserva 0, forca 0,7, ossos 1,6 |
| `tipos.coro` | vel 1,35, lento 0,28, vida 1, absorve 0,7, seca 2,2, ar_max 1, reserva 0,02, forca 1, ossos 1 |
| `casca` | minimo 0,5, por_protege 42, absorve 0,85 |
| `evolui.agua_min` | 4320 |
| `evolui.sol_min` | 57600 |
| `evolui.volta_min` | 14400 |
| `evolui.longe_max_min` | 288000 |
| `evolui.secura` | 0,6; 0,15; 0,04 |
| `movimento.variacao` | 0,12 |
| `movimento.vagar` | 0,46 |
| `movimento.investigar` | 0,72 |
| `movimento.perseguir` | 1,1 |
| `movimento.rastejar` | 0,36 |
| `movimento.rastejar_min` | 0,16 |
| `movimento.curva` | 1,3 |
| `movimento.curva_ativo` | 4,2 |
| `movimento.subida` | 0,6 |
| `movimento.agua` | 0,6 |
| `movimento.travado_abaixo` | 0,42 |
| `movimento.travado_passo_s` | 0,7 |
| `movimento.travado_pausa_s` | 0,55 |
| `movimento.separa` | 0,54 |
| `movimento.separa_forca` | 2,1 |
| `movimento.fila_de` | 0,4 |
| `movimento.fila_ate` | 0,74 |
| `movimento.fura_fila` | 0,95 |
| `movimento.passada` | 0,62 |
| `movimento.corpo_m` | 0,46 |
| `movimento.espreme_m` | 0,3 |
| `movimento.afasta_vel` | 2,6 |
| `despertar` | umidade_por_s 0,3, longo_s 9, curto_s 3,4, som_s 2,6, toque_s 1,05, espasmo_por_s 0,05, espasmo_s 0,7, avisa_ate 13 |
| `visao.alcance` | 21 |
| `visao.cone` | 1,05 |
| `visao.canto` | 1,75 |
| `visao.canto_fator` | 0,35 |
| `visao.minimo` | 2,4 |
| `visao.escuro` | 0,26 |
| `visao.chuva` | 0,32 |
| `visao.neblina` | 0,62 |
| `visao.agachado` | 0,52 |
| `visao.parado` | 0,82 |
| `visao.correndo` | 1,4 |
| `visao.atras_de_algo` | 0,12 |
| `visao.luz_na_mao` | 2,1 |
| `visao.cacando` | 1,35 |
| `visao.por_s` | 1,7 |
| `visao.base_por_s` | 0,22 |
| `visao.esquece_por_s` | 0,22 |
| `visao.desconfia` | 0,38 |
| `visao.furtividade` | 0,045 |
| `visao.disfarce` | 0,42 |
| `visao.a_cada_s` | 0,2 |
| `audicao.sobra_min` | 0,8 |
| `audicao.forca_min` | 0,05 |
| `audicao.dorme_sobra` | 9 |
| `audicao.dorme_sobra_ativo` | 7 |
| `audicao.dorme_forca` | 0,78 |
| `audicao.dorme_forca_ativo` | 0,7 |
| `audicao.dorme_perto_m` | 4 |
| `audicao.dorme_perto_alc` | 0,05 |
| `audicao.erro_m` | 7 |
| `audicao.colega` | 0,3 |
| `audicao.bicho` | 0,3 |
| `audicao.cansa_do_mesmo` | 0,12 |
| `audicao.coro` | 0,85 |
| `audicao.coro_erro_m` | 3 |
| `audicao.coro_junta_m` | 5,5 |
| `olfato` | a_cada_s 1,8, minimo 0,07 |
| `toque` | raio 0,62, tornozelo_raio 0,85, tornozelo_ativ 0,05, tornozelo_chance_s 0,8 |
| `memoria` | cacando_s 9, som_s 40, procura_s 26, procura_raio 6,5, espera_porta_s 150, paciencia_s 46, adianta 2,6 |
| `ataque.alcance` | 0,5 |
| `ataque.preparo_s` | 0,85 |
| `ataque.preparo_ativo_s` | 0,46 |
| `ataque.recupera_s` | 0,9 |
| `ataque.erra_base` | 0,42 |
| `ataque.erra_correndo` | 0,3 |
| `ataque.agarra` | 0,56 |
| `ataque.arranhao` | 0,12; 0,34 |
| `ataque.mordida` | 0,32; 0,72 |
| `ataque.morde_a_cada_s` | 1,3; 2,3 |
| `ataque.derruba_com` | 3 |
| `ataque.derruba` | 0,6 |
| `ataque.derruba_costas` | 0,16 |
| `ataque.derruba_s` | 1,1; 2,2 |
| `ataque.sujo` | 0,8 |
| `ataque.costas` | 1,3 |
| `ataque.vagas` | 8 |
| `ataque.vagas_beco` | 2 |
| `ataque.beco_m` | 2 |
| `ataque.barra_m` | 0,46 |
| `comer` | por_s 0,012, atento 0,35, som_a_cada_s 2,6, acha_ate 9, interesse 0,55, velho 0,4, fresco_min 2880, banquete 0,14 |
| `partes.cabeca` | 34 |
| `partes.tronco` | 110 |
| `partes.braco` | 34 |
| `partes.perna` | 46 |
| `partes.variacao` | 0,15 |
| `partes.alvo_em_pe` | cabeca 14, tronco 46, braco_e 11, braco_d 11, perna_e 9, perna_d 9 |
| `partes.alvo_no_chao` | cabeca 38, tronco 34, braco_e 8, braco_d 8, perna_e 6, perna_d 6 |
| `partes.ao_meio` | 0,4 |
| `partes.mandibula` | 0,4 |
| `partes.ventre` | 0,5 |
| `golpes.corte` | cabeca 1, tronco 0,7, membro 1,15, arranca 1, tomba 0,006, sangue 1 |
| `golpes.contusao` | cabeca 1,15, tronco 0,62, membro 0,85, arranca 0, tomba 0,014, sangue 0,6 |
| `golpes.perfura` | cabeca 1,5, tronco 0,35, membro 0,55, arranca 0, tomba 0,004, sangue 0,7 |
| `golpes.fogo` | cabeca 0,6, tronco 1, membro 0,5, arranca 0, tomba 0, sangue 0 |
| `golpes.tiro` | cabeca 2,4, tronco 0,5, membro 1,1, arranca 0,7, tomba 0,007, sangue 1,2 |
| `golpes.carro` | cabeca 1,2, tronco 1,2, membro 1,4, arranca 0,8, tomba 0,05, sangue 1,4 |
| `golpes.queda` | cabeca 0,7, tronco 0,8, membro 1,2, arranca 0, tomba 1, sangue 0,6 |
| `golpes.explosao` | cabeca 1, tronco 1,3, membro 1,8, arranca 1, tomba 1, sangue 1,6 |
| `empurrao.cai` | 0,62 |
| `empurrao.recuo_m` | 1,1 |
| `empurrao.atordoa_s` | 0,9 |
| `empurrao.chao_s` | 1,7; 3,6 |
| `porta` | dano 3,4, a_cada_s 1,35, encostada_cede 0,055, ouve_por_s 0,5, peso_dos_outros 0,16, peso_max 5 |
| `escalada.atividade` | 0,55 |
| `escalada.espera_s` | 3; 7 |
| `escalada.tenta` | 0,45 |
| `escalada.muro_s` | 4,2 |
| `escalada.apoio_s` | 3,6 |
| `escalada.cai` | 0,3 |
| `escalada.procura_m` | 5 |
| `escalada.longe_m` | 14 |
| `escalada.pega_m` | 1,7 |
| `escalada.apoio_min` | 0,75 |
| `escalada.braco_m` | 2,1 |
| `travessia` | janela_s 2,1, mureta_s 1,7, corte_dano 5, tomba 0,42, vez_s 2,5 |
| `queda.tropeca` | 0,13 |
| `queda.machuca_acima` | 1,6 |
| `queda.dano_por_m` | 11 |
| `queda.quebra_perna_acima` | 2,4 |
| `queda.quebra_perna` | 0,36 |
| `queda.chao_s` | 1,4; 3 |
| `fogo` | dano_por_s 5,5, aguenta 70, dura_s 26, encharcado_custa 2,6, molhado_custa 1,8, espalha 0,12, vel 1,25, chuva_apaga 3, raio_explosao 3, raio_por_forca 8, dano_explosao 170 |
| `sons.gemido_a_cada_s` | 9; 26 |
| `sons.gemido_ate` | 46 |
| `sons.por_segundo` | 2,2 |
| `sons.coro_a_cada_s` | 6; 12 |
| `sons.coro_area_s` | 3,5 |
| `sons.coro_roda_s` | 75 |
| `sons.coro_ativ` | 0,3 |
| `sons.grito_chance` | 0,16 |
| `niveis.completo_m` | 40 |
| `niveis.folga_m` | 5 |
| `niveis.cacando_m` | 60 |
| `niveis.completos_max` | 150 |
| `niveis.cena_max` | 330 |
| `niveis.reduzido_s` | 0,5; 1 |
| `niveis.mortos_max` | 70 |
| `niveis.decompoe_dias` | 9 |
| `refugio` | abaixo 0,36, raio 12, ganho_min 0,05 |
| `disfarce` | minutos 90, exposicao 0,35, sujeira 0,5, chuva_lava_por_min 9, tempo_s 7 |
| `ninho.tempo_s` | 34 |
| `ninho.seres` | 5; 11 |
| `ninho.pega_por_dia` | 0,05 |
| `ninho.max` | 26 |
| `ninho.separa` | 5 |
| `ninho.abstratos` | 70 |
| `ninho.exposicao` | 0,5 |
| `populacao.por_bloco` | agua 0, cerrado 0,07, superquadras 1,6, esplanada 1,5, cidade_satelite 2,4, sol_da_chapada 1,5, serra_mata 0,09, suburbio 1,9, centro_porto 3,7, orla 2,7, morro_da_alvorada 3, rural 0,14, minas_vila 1,9, minas_mina 0,6, minas_favela 2, garoa_centro 3,8 e mais 2 |
| `populacao.tipos.seco` | comum 62, recente 12, encharcado 3, ressecado 20, coro 3 |
| `populacao.tipos.meio` | comum 68, recente 12, encharcado 10, ressecado 4, coro 6 |
| `populacao.tipos.umido` | comum 62, recente 12, encharcado 17, ressecado 2, coro 7 |
| `populacao.tipos.campo` | comum 78, recente 12, encharcado 3, ressecado 4, coro 3 |
| `populacao.aglomera` | 4,6 |
| `populacao.bloco_max` | 34 |
| `populacao.grupo_chance` | 0,5 |
| `populacao.grupo` | 2; 5 |
| `populacao.monta_m` | 96 |
| `populacao.desmonta_m` | 134 |
| `populacao.sombra` | 2,8 |
| `populacao.sol` | 0,6 |
| `populacao.inicio_livre_m` | 32 |
| `populacao.nasce_longe_m` | 34 |
| `populacao.escondido_m` | 14 |
| `populacao.dentro` | 0,36 |
| `populacao.laje` | 0,05 |
| `populacao.subsolo` | 2,6 |
| `populacao.lugares` | hospital 3,2, posto_saude 2,4, necroterio 3,2, delegacia 2, quartel 3,4, base_tropa 3,4, posto_rodoviario 1,9, loja_caca_pesca 1,5, estacao_trem 2,4, feira_coberta 1,8, mercadinho 1,7, igreja 1,9, igrejinha 1,6, escola 1,5, creche 0,6, ministerio 1,6, hotel 1,4 e mais 15 |
| `condicao.hospital` | coro 14, recente 6 |
| `condicao.necroterio` | coro 22 |
| `condicao.quartel` | recente 22 |
| `condicao.base_tropa` | recente 26 |
| `condicao.bloqueio` | recente 18 |
| `condicao.delegacia` | recente 10 |
| `condicao.fabrica` | ressecado 16 |
| `condicao.galpao` | ressecado 16 |
| `condicao.frigorifico` | encharcado 40 |
| `condicao.estaleiro` | encharcado 34 |
| `cerco.ondas` | 10 |
| `cerco.primeira` | 6 |
| `cerco.mais` | 4 |
| `cerco.folga_s` | 40 |
| `cerco.comeco_s` | 25 |
| `cerco.leva` | 5 |
| `cerco.leva_s` | 5 |
| `cerco.de_m` | 34 |
| `cerco.ate_m` | 74 |
| `cerco.umidade` | 0,9 |
| `cerco.aponta_s` | 3 |
| `cerco.mochila` | facao; 1; martelo; 1; prego; 40; tabua; 6; lanterna; 1; gaze_esteril; 3; agua_mineral; 2 |
| `cerco.premios` | gaze_esteril; 1; tabua; 3; prego; 15; agua_mineral; 1; machado; 1; municao_revolver; 12; taco_pregos; 1 |
| `migracao` | por_hora 0,05, desce 0,5, chuva 1,8, chamado_por_tick 0,24, tick_min 12, alcance_min 60, chamado_dura_min 60, chamados_max 24, ninho_puxa 3 |
| `crescente` | trancados 0,85, vira_por_dia 0,0155, recente_dias 5, chegam_por_dia 0,0016, esperto_de 12, esperto_ate 110, esperto_memoria 1,1, esperto_trinco 0,42 |
| `horda.primeiro_dia` | 5 |
| `horda.intervalo_dias` | 4; 9 |
| `horda.marcada_dias` | 7 |
| `horda.marcada_hora` | 20 |
| `horda.seres` | 12; 26 |
| `horda.por_dia` | 0,7 |
| `horda.max` | 70 |
| `horda.raio_junta` | 14 |
| `horda.longe_m` | 420; 760 |
| `horda.vel` | 1,05 |
| `horda.passa_perto_m` | 70 |
| `horda.dura_h` | 16 |
| `horda.avisa_m` | 330 |
| `horda.marco_m` | 24 |
| `horda.marco_s` | 34 |
| `horda.perde_m` | 46 |
| `diretor.sobe_viu` | 0,18 |
| `diretor.sobe_agarrou` | 0,4 |
| `diretor.sobe_feriu` | 0,45 |
| `diretor.sobe_perto` | 0,02 |
| `diretor.meia_min` | 14 |
| `diretor.calmo_abaixo` | 0,14 |
| `diretor.calmo_min` | 55 |
| `diretor.folga_min` | 70 |
| `diretor.longe_m` | 48; 95 |
| `reacao` | corta_de 0,12, cabeca_de 0,2, cabeca_s 0,75, zonzo_s 2,2, braco_solta 0,8, braco_s 4, braco_agarra 0,4, perna_joelho 1,5, perna_joelho_s 1, perna_s 5, perna_vel 0,55, tronco_de 0,2 |
| `respiro.cacada_s` | 45; 85 |
| `respiro.refaz` | 1,4 |
| `respiro.cansado_vel` | 0,62 |
| `respiro.cansado_memoria` | 0,4 |
| `respiro.recuo_s` | 40; 80 |
| `respiro.recuo_m` | 5; 13 |
| `respiro.vista` | 0,55 |
| `respiro.ouvido` | 0,6 |
| `respiro.perto_m` | 45 |
| `respiro.alivio` | 0,14 |
| `respiro.perigo_s` | 240 |
| `respiro.pico` | 0,7 |
| `respiro.tregua_min` | 240 |
| `respiro.adia_max` | 12 |
| `respiro.manha` | 0,4 |
| `respiro.tarde` | 0,9 |
| `respiro.noitinha` | 1,9 |
| `respiro.noite` | 1,2 |
| `bote.atividade` | 0,45 |
| `bote.de_m` | 1,7 |
| `bote.ate_m` | 3,6 |
| `bote.chance_s` | 1,1 |
| `bote.arma_s` | 0,62 |
| `bote.trava_s` | 0,22 |
| `bote.voa_s` | 0,42 |
| `bote.vel` | 8,2 |
| `bote.folga_s` | 7 |
| `bote.derruba` | 0,3 |
| `bote.tombo_s` | 1,1; 1,8 |
| `jeitos` | estatua 5, estouro_m 1,9, estouro_expoe 0,12, estouro_suja 0,5 |
| `esconder.entra_s` | 0,9 |
| `esconder.longe_m` | 1,9 |
| `esconder.passa_m` | 2,1 |
| `esconder.passa_s` | 26 |
| `esconder.acha_s` | 0,05 |
| `esconder.cama` | 0,7 |
| `esconder.panico` | 1,2 |
| `esconder.sangue` | 2 |
| `esconder.respira` | 0,25 |
| `esconder.respira_folego` | 0,11 |
| `esconder.folego_min` | 0,12 |
| `esconder.arfa_m` | 5 |
| `esconder.abre_s` | 0,9 |
| `esconder.bote_s` | 0,55 |
| `esconder.susto` | 0,25 |
| `esconder.moveis` | guarda_roupa dentro, armario_aco dentro, cacamba_lixo dentro, conteiner dentro, barraca_campanha dentro, banheiro_quimico dentro, pilha_corpos debaixo, caixao debaixo, cama_solteiro debaixo, cama_casal debaixo, beliche debaixo, maca debaixo |
| `pontos.a_cada_s` | 0,7 |
| `pontos.ve_m` | 13 |
| `pontos.ve_pequena_m` | 5 |
| `pontos.claridade` | 0,12 |
| `pontos.preso_ouve_m` | 6,5 |
| `pontos.nevoa_encharcado` | 26 |
| `pontos.gente` | quarentena quartel, bloqueio bloqueio, vala hospital |
| `armados.leva` | policial 0,3, tropa 0,6, militar 0,4, vigilante 0,35, assaltante 0,55, roca 0,03 |
| `armados.armas.policial` | pistola 6, pistola_pesada 2, revolver 2, escopeta_repeticao 1, submetralhadora 0,5 |
| `armados.armas.tropa` | fuzil 5, submetralhadora 3, escopeta_repeticao 3, pistola_pesada 2 |
| `armados.armas.militar` | fuzil 7, carabina 2, pistola_pesada 2 |
| `armados.armas.vigilante` | revolver 8, espingarda 1 |
| `armados.armas.assaltante` | revolver 5, pistola 4, garrucha 1, submetralhadora 0,8, fuzil 0,4 |
| `armados.armas.roca` | garrucha 2, espingarda 3 |
| `armados.escudo` | tropa 0,17, policial 0,03 |
| `armados.carga` | 0; 9 |
| `armados.cond` | 0,25; 0,7 |
| `armados.colapso` | 0,55; 1,25 |
| `armados.calmo_dias` | 1 |
| `armados.calmo_m` | 220 |
| `armados.espera_s` | 6; 15 |
| `armados.aviso_s` | 1; 1,5 |
| `armados.depois_s` | 0,7 |
| `armados.aviso_som_m` | 11 |
| `armados.de_m` | 3,2 |
| `armados.ate_m` | 18 |
| `armados.desnivel_m` | 3,5 |
| `armados.tenta` | 0,6 |
| `armados.vira` | 1,6 |
| `armados.erra_m` | 1,5 |
| `armados.torto` | 0,15 |
| `armados.abre` | 0,07 |
| `armados.seco_treme` | 1,6 |
| `armados.seco_demora` | 1,4 |
| `armados.molhado_falha` | 0,35 |
| `armados.dano_gente` | 0,4 |
| `armados.teto_gente` | 0,42 |
| `armados.pega_no_carro` | 0,4 |
| `armados.dano_no_carro` | 34 |
| `frases` | entre_s 5, mesma_s 70 |

</details>

## avioes



Aviões pequenos: medidas, voo, peças, combustível e risco. Unidades no nome: _m metros, _ms metros por segundo, _s segundos da simulação, _l litros, _kg quilos, _rad radianos. O resto vai de 0 a 1.

<details><summary>49 números em <code>balance/avioes.json</code></summary>

| Nome | Valor |
|---|---|
| `modelos.tecoteco` | nome aviao.modelo.tecoteco, comp_m 8, enverga_m 11, largo_m 1,2, alto_m 2,4, asa_y_m 1,9, asa_z_m 0,7, eixo_m 1,1, helice sim, classe tecoteco, combustivel gasolina_aviacao, tanque_l 60, consumo_l_min 3,6, massa_kg 620, carga_kg 170, empuxo_ms2 3,1 e mais 14 |
| `modelos.jatinho` | nome aviao.modelo.jatinho, comp_m 15, enverga_m 14, largo_m 1,9, alto_m 4,4, asa_y_m 0,9, asa_z_m -0,8, eixo_m 1,7, helice não, classe jatinho, combustivel querosene, tanque_l 900, consumo_l_min 95, massa_kg 5200, carga_kg 700, empuxo_ms2 3,6, arrasto 0,00052 e mais 13 |
| `lugares` | id teco_a, modelo tecoteco, x 939,5, z 5391, ang 1,5708, pintura 0, defeitos 3, chave escola, combustivel_l 4, agua 0,5; id teco_b, modelo tecoteco, x 939,5, z 5457, ang 1,5708, pintura 2, defeitos 4, chave dono, combustivel_l 9, agua 0,75; id jatinho, modelo jatinho, x 941, z 5435, ang 1,5708, pintura 0, defeitos 4, chave doutor, combustivel_l 60, agua 0,35 |
| `voo.gravidade` | 9,8 |
| `voo.motor_taxa` | 1,1 |
| `voo.manete_s` | 0,55 |
| `voo.manete_minima` | 0,12 |
| `voo.roda_atrito` | 0,35 |
| `voo.freio_ms2` | 3,4 |
| `voo.chao_vira` | 0,55 |
| `voo.chao_vira_ms` | 9 |
| `voo.rola_taxa` | 1,9 |
| `voo.nariz_taxa` | 1,5 |
| `voo.estol_avisa` | 1,18 |
| `voo.estol_nariz_rad` | -0,62 |
| `voo.estol_sai` | 1,12 |
| `voo.toque_bom_ms` | 2,1 |
| `voo.toque_duro_ms` | 4,4 |
| `voo.toque_mata_ms` | 9 |
| `voo.toque_mao` | 1,5 |
| `voo.asa_no_chao_rad` | 0,34 |
| `voo.vento_ms` | 9 |
| `voo.rajada_ms` | 4 |
| `voo.tremor` | 0,34 |
| `voo.noite_tremor` | 0,3 |
| `voo.sem_mao` | 0,62 |
| `voo.voa_acima_m` | 2,5 |
| `voo.olha_m` | 45 |
| `voo.batida_quebra_ms` | 7 |
| `voo.batida_mata_ms` | 24 |
| `pisos.asfalto` | 0,3; 0 |
| `pisos.cimento` | 0,3; 0 |
| `pisos.liso` | 0,35; 0 |
| `pisos.terra` | 0,75; 0,25 |
| `pisos.grama` | 1; 0,4 |
| `pisos.areia` | 1,7; 0,45 |
| `pisos.mole` | 2,6; 0,9 |
| `pisos.agua` | 9; 1 |
| `panes.motor_de` | 0,55 |
| `panes.motor_por_min` | 1,6 |
| `panes.comando_de` | 0,5 |
| `panes.comando_por_min` | 1,1 |
| `panes.agua_por_min` | 5 |
| `panes.agua_perdoa` | 0,06 |
| `panes.trava_s` | 0,7; 2,2 |
| `panes.engasga_s` | 0,6; 2,4 |
| `panes.religa_s` | 2,6 |
| `desgaste` | motor_por_min 0,006, pneu_toque 0,03, pneu_ruim 0,18, bateria_partida 0,2, bateria_motor_min 0,12, helice_corpo 0,1, helice_coisa 0,5 |
| `dano` | corpo_a_corpo_ms 5, helice_m 1,3, helice_giro 0,25 |

</details>

## Casa e obra

Barricada, construção, arrasto de móvel e defesa.

Tempos em minutos de jogo, distâncias em metros, pesos em quilos, taxas de 0 a 1. Vida na mesma régua de moveis.json: uma batida de serenado tira perto de 8.

<details><summary>249 números em <code>balance/base.json</code></summary>

| Nome | Valor |
|---|---|
| `alcance_m` | 3,4 |
| `minimo_s` | 1,4 |
| `habilidade` | tempo_nivel 0,055, tempo_base 1,25, falta_por_nivel 0,18, folga_niveis 3, aprende_min 0,02, escuro 0,22, escuro_tempo 1,35, chuva_tempo 1,25, folego_min 0,004, kcal_min 4,5 |
| `qualidade.base` | 0,42 |
| `qualidade.nivel` | 0,055 |
| `qualidade.bem_feito` | 0,12 |
| `qualidade.gambiarra` | 0,55 |
| `qualidade.escuro` | 0,15 |
| `qualidade.chuva` | 0,12 |
| `qualidade.molhado` | 0,3 |
| `qualidade.ferramenta_ruim` | 0,12 |
| `qualidade.min` | 0,12 |
| `qualidade.vida` | 0,65; 1,2 |
| `gambiarra.tempo` | 0,55 |
| `gambiarra.material` | 0,65 |
| `gambiarra.vida` | 0,5 |
| `gambiarra.gasta` | 3,2 |
| `gambiarra.conserto` | 0,55 |
| `gambiarra.improvisa.martelo|marreta` | pedra\|porrete\|lenha\|machadinha\|cano_ferro\|frigideira |
| `gambiarra.improvisa.serrote|facao|machado` | faca\|machadinha |
| `gambiarra.improvisa.pedreiro` | pa\|faca\|talheres\|sarrafo |
| `gambiarra.improvisa.pa|enxada|picareta` | foice\|vergalhao\|prato_fundo\|panela |
| `gambiarra.improvisa.enxada|pa|picareta` | foice\|vergalhao\|prato_fundo\|panela |
| `gambiarra.improvisa.chave_fenda` | faca\|faca_improvisada |
| `gambiarra.improvisa.alicate` | tesoura\|faca |
| `gambiarra.improvisa.costura` | arame |
| `gambiarra.improvisa.costura|tesoura` | faca\|arame |
| `gambiarra.improvisa.solda|alicate` | arame\|martelo |
| `gambiarra.improvisa.alicate|solda` | arame\|martelo |
| `gambiarra.improvisa.facao|machado` | faca\|serrote |
| `gambiarra.improvisa.facao|serrote` | faca |
| `gambiarra.improvisa.martelo|marreta|trena` | pedra\|lenha\|porrete |
| `tabua` | vida 90, max 4, pregos 4, min 4, tirar_min 3, volta_prego 0,5, volta_tabua 0,85 |
| `reforco` | chapa 170, grade 380, ferrolho 70, corrente 130, escora 90, lona 6, plastico 4, tirar_min 4, volta 0,7 |
| `resistencia.madeira` | batida 1, corte 1,25, fogo 1,6, carro 1, marreta 1,8 |
| `resistencia.metal` | batida 0,75, corte 0,35, fogo 0,15, carro 1, marreta 1 |
| `resistencia.vidro` | batida 1, corte 1, fogo 0,5, carro 1, marreta 1 |
| `resistencia.tecido` | batida 0,9, corte 2, fogo 2,5, carro 1, marreta 0,8 |
| `resistencia.plastico` | batida 1, corte 1,4, fogo 2, carro 1, marreta 1,2 |
| `resistencia.tijolo` | batida 0,08, corte 0,04, fogo 0,05, carro 1, marreta 1,4 |
| `resistencia.cimento` | batida 0,04, corte 0,02, fogo 0,04, carro 0,8, marreta 0,9 |
| `resistencia.barro` | batida 0,3, corte 0,35, fogo 0,05, carro 1,1, marreta 1,8 |
| `resistencia.terra` | batida 0,05, corte 0,05, fogo 0, carro 0,2, marreta 0,2 |
| `resistencia.outro` | batida 1, corte 1, fogo 1, carro 1, marreta 1 |
| `pressao` | janela_s 5, por_corpo 0,08, maximo 1,6 |
| `aviso_em` | 0,6; 0,3; 0,12 |
| `aviso_dist_m` | 14 |
| `paredes.parede.vida` | 1500 |
| `paredes.parede.material` | tijolo |
| `paredes.parede.deixa` | quebrada |
| `paredes.parede.sobra` | entulho 1 |
| `paredes.parede.marreta_min` | 22 |
| `paredes.parede.volta` | tijolo 2; 6 |
| `paredes.janela.vida` | 1500 |
| `paredes.janela.material` | tijolo |
| `paredes.janela.deixa` | quebrada |
| `paredes.janela.sobra` | entulho 1 |
| `paredes.janela.marreta_min` | 22 |
| `paredes.janela.volta` | tijolo 1; 4 |
| `paredes.mureta.vida` | 600 |
| `paredes.mureta.material` | tijolo |
| `paredes.mureta.deixa` | nada |
| `paredes.mureta.sobra` | entulho 1 |
| `paredes.mureta.marreta_min` | 9 |
| `paredes.mureta.volta` | tijolo 2; 5 |
| `paredes.muro.vida` | 1200 |
| `paredes.muro.material` | tijolo |
| `paredes.muro.deixa` | nada |
| `paredes.muro.sobra` | entulho 1 |
| `paredes.muro.marreta_min` | 18 |
| `paredes.muro.volta` | tijolo 2; 6 |
| `paredes.cobogo.vida` | 420 |
| `paredes.cobogo.material` | tijolo |
| `paredes.cobogo.deixa` | quebrada |
| `paredes.cobogo.sobra` | entulho 1 |
| `paredes.cobogo.marreta_min` | 8 |
| `paredes.cobogo.volta` |  |
| `paredes.grade.vida` | 700 |
| `paredes.grade.material` | metal |
| `paredes.grade.deixa` | nada |
| `paredes.grade.sobra` |  |
| `paredes.grade.marreta_min` | 20 |
| `paredes.grade.volta` | vergalhao 1; 3 |
| `paredes.cerca.vida` | 140 |
| `paredes.cerca.material` | madeira |
| `paredes.cerca.deixa` | nada |
| `paredes.cerca.sobra` |  |
| `paredes.cerca.marreta_min` | 3 |
| `paredes.cerca.volta` | sarrafo 0; 2 |
| `paredes.guarda_corpo.vida` | 160 |
| `paredes.guarda_corpo.material` | metal |
| `paredes.guarda_corpo.deixa` | nada |
| `paredes.guarda_corpo.sobra` |  |
| `paredes.guarda_corpo.marreta_min` | 5 |
| `paredes.guarda_corpo.volta` | sucata_metal 0; 1 |
| `paredes.tabuas.vida` | 200 |
| `paredes.tabuas.material` | madeira |
| `paredes.tabuas.deixa` | quebrada |
| `paredes.tabuas.sobra` |  |
| `paredes.tabuas.marreta_min` | 4 |
| `paredes.tabuas.volta` | tabua 1; 2, sarrafo 0; 2 |
| `paredes.zinco.vida` | 180 |
| `paredes.zinco.material` | metal |
| `paredes.zinco.deixa` | quebrada |
| `paredes.zinco.sobra` |  |
| `paredes.zinco.marreta_min` | 4 |
| `paredes.zinco.volta` | chapa_zinco 0; 1, sarrafo 0; 1 |
| `paredes.vidro.vida` | 30 |
| `paredes.vidro.material` | vidro |
| `paredes.vidro.deixa` | quebrada |
| `paredes.vidro.sobra` | vidro_quebrado 1 |
| `paredes.vidro.marreta_min` | 1 |
| `paredes.vidro.volta` | caco_vidro 1; 3 |
| `marreta` | golpe_min 1,5, nivel 0,05, sem_marreta 2,4 |
| `conserto.min_por_tabua` | 6 |
| `conserto.vida_por_material` | 45 |
| `conserto.minimo` | 0,05 |
| `conserto.volta` | 0,7; 1 |
| `conserto.quebrada_extra` | 2 |
| `estrutura.tipos.concreto` | kg 520, vao 3, fragil não, material cimento, cai entulho, dano 85, gravidade 0,85, sem_apoio_min 9 |
| `estrutura.tipos.armado` | kg 900, vao 4, fragil não, material cimento, cai entulho, dano 95, gravidade 0,9, sem_apoio_min 14 |
| `estrutura.tipos.existente` | kg 640, vao 5, fragil não, material cimento, cai entulho, dano 90, gravidade 0,85, sem_apoio_min 10 |
| `estrutura.tipos.tabua` | kg 230, vao 2, fragil não, material madeira, cai null, dano 26, gravidade 0,35, sem_apoio_min 1,5 |
| `estrutura.tipos.ponte` | kg 150, vao 3, fragil não, material madeira, cai null, dano 14, gravidade 0,2, sem_apoio_min 0,5 |
| `estrutura.tipos.telha` | kg 62, vao 4, fragil sim, material tijolo, cai null, dano 22, gravidade 0,35, sem_apoio_min 1 |
| `estrutura.tipos.zinco` | kg 95, vao 4, fragil sim, material metal, cai null, dano 20, gravidade 0,35, sem_apoio_min 1 |
| `estrutura.tipos.lona` | kg 6, vao 3, fragil sim, material tecido, cai null, dano 0, gravidade 0, sem_apoio_min 0,5 |
| `estrutura.vizinho` | 0,22 |
| `estrutura.perda_vao` | 0,22 |
| `estrutura.corpo_kg` | 72 |
| `estrutura.agachado` | 0,55 |
| `estrutura.avisa_em` | 0,85 |
| `estrutura.aviso_min` | 14 |
| `estrutura.tapar_min` | 18 |
| `estrutura.trinca_min` | 0,09 |
| `estrutura.trinca_cede` | 3 |
| `estrutura.fragil_s` | 0,9 |
| `estrutura.revisa_raio` | 3 |
| `peso_m3.madeira` | 32 |
| `peso_m3.metal` | 42 |
| `peso_m3.tecido` | 26 |
| `peso_m3.vidro` | 45 |
| `peso_m3.plastico` | 9 |
| `peso_m3.cimento` | 200 |
| `peso_m3.tijolo` | 180 |
| `peso_m3.pedra` | 420 |
| `peso_m3.louca` | 60 |
| `peso_m3.palha` | 9 |
| `peso_m3.papel` | 10 |
| `peso_m3.isopor` | 3 |
| `peso_m3.borracha` | 60 |
| `peso_m3.barro` | 80 |
| `peso_m3.carne` | 120 |
| `peso_m3.terra` | 300 |
| `peso_m3.areia` | 220 |
| `peso_m3.entulho` | 200 |
| `peso_m3.corda` | 8 |
| `peso_m3.outro` | 30 |
| `cura` | frio_mult 0,7, calor_mult 1,2, seco_perde 0,012, chuva_perde 0,16, chuva_min 0,12, pisada_ate 0,3, pisada_perde 0,1, molhada 0,05, vida_ini 0,3, lavou_em 0,25 |
| `gasto.madeira` | base 0,003, umido 0,03, corte_umidade 0,55, chuva 0,09, cupim 0,05, cupim_chance_dia 0,004 |
| `gasto.metal` | base 0,0015, umido 0,022, corte_umidade 0,6, chuva 0,05, maresia 1,9 |
| `gasto.tecido` | base 0,012, umido 0,02, corte_umidade 0,6, chuva 0,06, sol 0,02 |
| `gasto.barro` | base 0,002, umido 0,01, corte_umidade 0,75, chuva 0,12 |
| `gasto.tijolo` | base 0,0002, umido 0,0004, corte_umidade 0,8, chuva 0,0012 |
| `gasto.cimento` | base 0,0001, umido 0,0002, corte_umidade 0,85, chuva 0,0006 |
| `manter` | tratada 0,3, tratada_dias 40, avisa_em 0,35, vida_min 0,3, grava 0,02, min 10, devolve 0,2, fita_dias 9 |
| `arrasto.max_kg` | 230 |
| `arrasto.por_kg_min` | 0,011 |
| `arrasto.min` | 0,35 |
| `arrasto.som_kg` | 14 |
| `arrasto.ajuda` | 0,45 |
| `arrasto.carga_ajuda_kg` | 110 |
| `arrasto.passos` | 9 |
| `arrasto.empilha_max` | 2 |
| `arrasto.empilha_soma` | 0,65 |
| `arrasto.empilha_min` | 2 |
| `arrasto.empilha_kg` | 60 |
| `arrasto.fixos` | armario_armas; guarita; pia_cozinha; pia_banheiro; vaso_sanitario; chuveiro; tanque; lampada; luz_fria; fio_eletrico; armario_aereo; armario_banheiro; quadro; quadro_negro; e mais 99 |
| `arrasto.soltos` | colchao; corpo; corpo_ensacado; corpo_coberto; corpo_animal; ossada; saco_lixo; tapete; tambor; caixa_dagua; carrinho_mao; carrinho_mercado; carrinho_feira; maca; e mais 7 |
| `arrasto.pesos` | escada_mao 14, colchao 13, saco_lixo 7, corpo 74, corpo_ensacado 76, corpo_coberto 75, ossada 9, tambor 18, caixa_dagua 22, barricada_tabuas 48, sacos_areia 190, barreira_concreto 900, pneus 46, pneu_solto 9, guarda_roupa 92, geladeira 64, freezer 58, fogao 38 e mais 8 |
| `arrasto.encosta_kg` | 80 |
| `arrasto.encosta_max` | 0,86 |
| `arrasto.encosta_racha` | 0,35 |
| `arrasto.encosta_alto` | 0,7 |
| `arrasto.empurra_kg` | 38 |
| `arrasto.empurra_pancadas` | 4 |
| `arrasto.encosta_pilha` | 0,5 |
| `espiar` | min 0,6, alcance_m 14, raio_m 9 |
| `alarme` | latas_m 26, sino_m 34, espera_s 4, acorda 0,7 |
| `armadilha.armadilha_latas` | som_m 26, cai 0,35 |
| `armadilha.armadilha_pregos` | dano 15, gravidade 0,32, sujo 0,7, usos 9, lerdeza_s 1,2 |
| `armadilha.fosso` | dano 14, gravidade 0,3, cai_s 5, chance 0,92, agachado 0,25 |
| `armadilha.corda_tropeco` | dano 5, gravidade 0,12, cai_s 3, chance 0,8, agachado 0,05, usos 5 |
| `armadilha.estacas` | dano 20, gravidade 0,35, cada_s 1,6 |
| `armadilha.cavalete_farpado` | dano 9, gravidade 0,25, cada_s 1,4 |
| `armadilha.cacos` | dano 11, gravidade 0,4, sujo 0,5 |
| `armadilha.farpado` | dano 9, gravidade 0,35, sujo 0,6 |
| `armadilha.rearmar_min` | 1,5 |
| `armadilha.chapa_choque` | cai_s 4, usos 60 |
| `armadilha.choque` | fio_m 12, cai_s 2,6 |
| `armadilha.torreta` | olha_s 0,4, alcance_m 14, arco 0,62, pontaria 0,86, perde_m 0,028, cada_s 1,2, gasta 0,6 |
| `armadilha.corda_gatilho` | min 5, raio_m 2,2, chance 0,82 |
| `isca` | olhar_m 16, cada_min 7, dano 6 |
| `corpos` | cova_min 38, ensacar_min 6, queima_min 90, sangue 0,35, alivio 0,06, peso_trauma 0,05, exposicao 0,18 |
| `lixo` | enterrar_min 14, jogar_min 0,8, alcance_m 2,6, cacamba_max 30 |
| `dedetizar` | min 9, mata 0,7, caseiro 0,45 |
| `arvore.vida_min` | 0,045 |
| `arvore.serrote` | 1,7 |
| `arvore.facao` | 2,4 |
| `arvore.queda_dano` | 140 |
| `arvore.lenha_m` | 1,1 |
| `arvore.tronco_alto` | 4 |
| `arvore.tabuas` | 3; 6 |
| `arvore.sarrafos` | 2; 4 |
| `arvore.lenha_tronco` | 2; 5 |
| `arvore.serrar_min` | 26 |
| `arvore.bambu_min` | 3 |
| `arvore.bambu` | 2; 4 |
| `mutirao` | alcance_m 4, por_pessoa 0,55, max 5, sozinho 0,7, nivel 0,05, teto 3, busca_m 9 |
| `composta` | dias 9, adubo 3, cabe 12 |
| `comodo` | max_celulas 144 |
| `seguranca` | porta_fraca 0,22, janela_aberta 0,3, janela_vidro 0,18, sem_porta 0,45, rombo 0,5, alto 0,35, alarme 0,1, vida_boa 420 |
| `manta` | tapa 0,8 |
| `obra.volta` | 0,6 |
| `obra.desmancha_min` | 4 |
| `obra.abastece_min` | 1,5 |
| `obra.no_alto` | lampada; luz_fria; fio_eletrico; bandeirola; armario_aereo; armario_banheiro; quadro; quadro_negro; cartaz; chuveiro; antena |
| `descobrir` | min 4, folga 4 |
| `subir.min_m` | 1,6 |
| `subir.max_m` | 4,2 |
| `subir.alcance_m` | 2,4 |
| `subir.apoio_min` | 0,75 |
| `subir.braco_m` | 2,35 |
| `subir.braco_nivel` | 0,05 |
| `subir.forca_min` | 0,55 |
| `subir.escada_min` | 0,35 |
| `subir.ruido_m` | 6 |
| `subir.degrau_quebra` | 0,3 |
| `subir.apoio_min_t` | 0,5 |
| `subir.risco` | 0,16 |
| `subir.risco_nivel` | 0,018 |
| `subir.risco_chuva` | 0,14 |
| `subir.recolhe_min` | 0,8 |
| `subir.arvore_alto` | 4 |
| `subir.arvore_vida` | 300 |
| `subir.ponte_vel` | 2,6 |
| `subir.ponte_cai_s` | 0,14 |
| `lar` | quintal_m 6, acampamento_m 5, kcal_dia 2200, capricho 2,2, olha_min 10, saudade_min 180, alivio 0,06, conforto_h 0,02, pintado 0,7 |
| `pintura` | movel_parte 0,5, movel_min 8, movel_humor 0,03 |

</details>

## cenarios



Ritmo das cenas que o diretor monta no caminho de quem anda (sim/cenarios.js). Tempo em segundos reais de caminhada; parado em casa nao conta. pausa_s: silencio depois de ver uma cena, por tipo de chao. forca_pausa: cena leve, media e forte. faixas: multiplica a pausa conforme o colapso da regiao. por_km2: teto de cenas do diretor num raio de densidade_raio_m. Medido em tools/medir-cenarios.mjs; antes e depois em docs/construcao/ESTADO_CENARIOS.md.

<details><summary>34 números em <code>balance/cenarios.json</code></summary>

| Nome | Valor |
|---|---|
| `borda_m` | 170 |
| `folga_do_gas_m` | 130 |
| `entre_cenas_m` | 34 |
| `primeira_s` | 45; 80 |
| `pausa_s.cidade` | 70; 130 |
| `pausa_s.favela` | 70; 130 |
| `pausa_s.praia` | 80; 150 |
| `pausa_s.campo` | 85; 150 |
| `pausa_s.mata` | 90; 160 |
| `pausa_s.estrada` | 80; 145 |
| `forca_pausa` | 0,75; 1; 1,35 |
| `faixas` | quieto 1,1, tenso 1, perdido 0,9, tomado 0,95, engolido 1,1 |
| `por_km2` | cidade 46, favela 46, praia 36, campo 22, mata 18, estrada 30 |
| `densidade_raio_m` | 420 |
| `distancia_m.cidade` | 26; 92 |
| `distancia_m.favela` | 24; 86 |
| `distancia_m.praia` | 34; 96 |
| `distancia_m.campo` | 44; 104 |
| `distancia_m.mata` | 34; 96 |
| `distancia_m.estrada` | 40; 106 |
| `carro.vel_ms` | 6 |
| `carro.distancia_m` | 62; 108 |
| `visto_m` | 19 |
| `espera_s` | 75 |
| `pendentes` | 2 |
| `depois_de_montar_s` | 42 |
| `tenta_s` | 4 |
| `por_tentativa` | 3 |
| `depois_de_acontecimento_s` | 55 |
| `tensao_max` | 0,6 |
| `novidade` | 0,5 |
| `nao_repete` | 5 |
| `guardar` | 420 |
| `pensa` | 0,4 |

</details>

## cenas_gente



<details><summary>31 números em <code>balance/cenas_gente.json</code></summary>

| Nome | Valor |
|---|---|
| `parede.gente` | 0,62 |
| `parede.hora` | 21,2; 23,6 |
| `parede.series` | 9 |
| `parede.pausa_s` | 6; 10 |
| `parede.bate_s` | 0,55 |
| `parede.ouve_m` | 13 |
| `parede.fala_m` | 5 |
| `parede.raiva_max` | 2 |
| `parede.conf` | 0,56 |
| `parede.noites` | 2 |
| `parede.acorda` | 0,35 |
| `mala.pesos` | gente 0,36, cao 0,22, serenado 0,42 |
| `mala.ouve_m` | 15 |
| `mala.voz_s` | 14; 24 |
| `mala.nota` | 0,5 |
| `mala.nota_torto` | firme 0,35, interesseiro 0,2, falso 0,45 |
| `mala.aguenta_h` | 30 |
| `mala.conf` | 0,42 |
| `mala.cao_conf` | 0,42 |
| `mala.sede` | 0,36 |
| `mala.ouvido_s` | 4 |
| `radio` | gasta 0,06, segundos 5, desconfia_nivel 3 |
| `onibus` | placa_m 12, ve_m 13, chega_m 18, verdade 0,4, por_conversa 0,06, esperou 0,5, espera_min 60, parte_h 23,67, diesel_l 70, peca_min 0,72, conf 0,6 |
| `guarita` | balas 5, trocas 3, leva 16, ouve_m 14, area_max 34, conf 0,3, solto_conf 0,1, chama_n 2 |
| `cao` | chance 1, conf 0,14, fome 0,18, treino 0,6 |
| `comeco.agua_l` | 5 |
| `comeco.agua_volta_h` | 9; 14 |
| `comeco.agua_raio_m` | 70 |
| `comeco.janela_m` | 14 |
| `comeco.janela_ve_m` | 9 |
| `comeco.vista_sobe` | 1,19 |

</details>

## chefes



<details><summary>40 números em <code>balance/chefes.json</code></summary>

| Nome | Valor |
|---|---|
| `tela_m` | 34 |
| `tirar_s` | 3,2 |
| `acorda_ao_tirar` | 0,35 |
| `tenta_s` | 8 |
| `desiste` | 4 |
| `escudo` | frente 0,35, firme 0,25, abre 0,75, aberto_s 4, costas 2,2 |
| `cofre` | seca 0,45, alarme_s 45 |
| `mestra.portas` | porta_metal; porta_reforcada; porta_enrolar; portao_ferro |
| `comandante.raio_m` | 45 |
| `comandante.cada_s` | 14; 20 |
| `comandante.aviso_s` | 1,2 |
| `comandante.apito_m` | 90 |
| `gerente` | ve_m 9, conta_s 11, notas 3 |
| `carcereiro` | ouve_m 26, para_s 2,2, contas 2, sair_s 10 |
| `regente.raio_m` | 40 |
| `regente.manda` | 3 |
| `regente.cada_s` | 11; 17 |
| `regente.aviso_s` | 1,6 |
| `regente.surdo_m` | 55 |
| `regente.surdo_s` | 6 |
| `artilheiro.vel` | 5,6 |
| `artilheiro.aviso_s` | 0,95 |
| `artilheiro.cada_s` | 5; 8 |
| `artilheiro.dura_s` | 3 |
| `artilheiro.derruba_s` | 1,8 |
| `artilheiro.gravidade` | 0,3 |
| `artilheiro.tomba_s` | 5 |
| `artilheiro.ve_bola_m` | 22 |
| `artilheiro.gol_m` | 2,6 |
| `plantonista` | exame_s 3,4, pressa 1,25 |
| `lavadeira` | refaz_s 0,05, seca_s 0,02, larga_m 24, ve_m 16 |
| `maquinista.anda_m` | 60 |
| `maquinista.cada_s` | 9; 15 |
| `maquinista.aviso_s` | 1,3 |
| `maquinista.buzina_m` | 160 |
| `maquinista.pressa` | 1,55 |
| `maquinista.ve_luz_m` | 14 |
| `unicos.apito` | segundos 1,2, pose beber, som apito, som_cada 1,3, som_m 45, raio_m 32, dura_s 8, espera_min 30 |
| `unicos.canto` | segundos 5, pose falar, som coro, som_cada 1,6, som_m 14, dura_min 12, espera_min 240 |
| `unicos.trem` | segundos 2,5, pose falar, alcance_m 420, espera_min 360 |

</details>

## Clima e som

Mês a mês de cada região, umidade de cada lugar, previsão, propagação do som e cheiro.

<details><summary>211 números em <code>balance/clima.json</code></summary>

| Nome | Valor |
|---|---|
| `atividade` | seco 0,25, umido 0,85, sem_umidade 0,7 |
| `regioes.planalto.ate_x` | 2048 |
| `regioes.planalto.latitude` | -15,8 |
| `regioes.planalto.seca_umidade_min` | 80 |
| `regioes.planalto.meses` | t 18; 27, ur 0,65; 0,9, ceu [object Object], dias [object Object]; t 18; 28, ur 0,65; 0,9, ceu [object Object], dias [object Object]; t 18; 27, ur 0,63; 0,9, ceu [object Object], dias [object Object]; t 17; 27, ur 0,61; 0,86, ceu [object Object], dias [object Object]; t 14; 26, ur 0,33; 0,66, ceu [object Object], dias [object Object]; t 11; 25, ur 0,29; 0,6, ceu [object Object], dias [object Object]; t 10; 25, ur 0,27; 0,55, ceu [object Object], dias [object Object]; t 12; 28, ur 0,24; 0,48, ceu [object Object], dias [object Object]; t 16; 31, ur 0,25; 0,5, ceu [object Object], dias [object Object]; t 18; 30, ur 0,61; 0,86, ceu [object Object], dias [object Object]; t 18; 27, ur 0,64; 0,9, ceu [object Object], dias [object Object]; t 18; 27, ur 0,66; 0,9, ceu [object Object], dias [object Object] |
| `regioes.serra.ate_x` | 3584 |
| `regioes.serra.latitude` | -20 |
| `regioes.serra.seca_umidade_min` | 160 |
| `regioes.serra.meses` | t 17; 27, ur 0,72; 0,95, ceu [object Object], dias [object Object]; t 17; 27, ur 0,71; 0,95, ceu [object Object], dias [object Object]; t 16; 26, ur 0,71; 0,95, ceu [object Object], dias [object Object]; t 14; 24, ur 0,66; 0,94, ceu [object Object], dias [object Object]; t 11; 21, ur 0,55; 0,92, ceu [object Object], dias [object Object]; t 9; 19, ur 0,52; 0,92, ceu [object Object], dias [object Object]; t 8; 19, ur 0,5; 0,91, ceu [object Object], dias [object Object]; t 9; 21, ur 0,48; 0,9, ceu [object Object], dias [object Object]; t 12; 23, ur 0,53; 0,91, ceu [object Object], dias [object Object]; t 14; 25, ur 0,64; 0,93, ceu [object Object], dias [object Object]; t 15; 25, ur 0,69; 0,95, ceu [object Object], dias [object Object]; t 16; 26, ur 0,72; 0,95, ceu [object Object], dias [object Object] |
| `regioes.litoral.ate_x` | 6144 |
| `regioes.litoral.latitude` | -22,9 |
| `regioes.litoral.seca_umidade_min` | 170 |
| `regioes.litoral.meses` | t 23; 32, ur 0,71; 0,93, ceu [object Object], dias [object Object]; t 24; 33, ur 0,71; 0,93, ceu [object Object], dias [object Object]; t 23; 31, ur 0,72; 0,93, ceu [object Object], dias [object Object]; t 21; 29, ur 0,7; 0,9, ceu [object Object], dias [object Object]; t 18; 26, ur 0,62; 0,78, ceu [object Object], dias [object Object]; t 17; 25, ur 0,61; 0,78, ceu [object Object], dias [object Object]; t 16; 25, ur 0,6; 0,77, ceu [object Object], dias [object Object]; t 17; 26, ur 0,6; 0,77, ceu [object Object], dias [object Object]; t 18; 26, ur 0,62; 0,78, ceu [object Object], dias [object Object]; t 20; 27, ur 0,71; 0,88, ceu [object Object], dias [object Object]; t 21; 28, ur 0,72; 0,91, ceu [object Object], dias [object Object]; t 22; 30, ur 0,72; 0,92, ceu [object Object], dias [object Object] |
| `clima.borda_m` | 170 |
| `clima.transicao_mes_dias` | 4 |
| `clima.hora_fria` | 5,5 |
| `clima.hora_quente` | 15 |
| `clima.umidade_minima` | 0,15 |
| `clima.umidade_maxima` | 0,99 |
| `clima.passo_min` | 0,1 |
| `clima.fila_horas` | 120 |
| `clima.normal_dias` | 3; 8 |
| `clima.ritmo_min` | nuvens 35, chuva_entra 7, chuva_passo 0,045, chuva_sai 14, neblina 38, vento 14, temp 40, umidade_entra 16, fumaca 90, regime 420 |
| `clima.chuvas.mes` | 10 |
| `clima.chuvas.dia_min` | 2 |
| `clima.chuvas.dia_max` | 9 |
| `clima.chuvas.calor_antes_dias` | 4 |
| `clima.chuvas.fechando_h` | 3 |
| `clima.chuvas.temporal_h` | 1,5; 2,5 |
| `clima.chuvas.chuva_h` | 3; 5 |
| `clima.chao` | molha_min 0,055, seca_min 0,0007, seca_sol 0,0026, seca_vento 0,0011, umidade 0,1, enxurrada_chuva 0,62, enxurrada_molhado 0,75, enxurrada_sobe 0,045, enxurrada_desce 0,012, mm_h 60, mm_guarda_h 48, encosta_mm 130 |
| `clima.dentro` | ritmo_min 300, abertura_min 0,25 |
| `clima.vento` | gira 0,35, rajada 0,35, rajada_min 1,4 |
| `clima.chuva_rajada_min` | 6 |
| `clima.frio_ceu_noite` | 0,3 |
| `clima.frente_no_verao` | 0,45 |
| `clima.raio` | perto_m 60, longe_m 4200, som_m_s 343, clarao_s 0,2, acorda_m 260, alcance_perto 240, fogo_umidade 0,42, fogo_m 160 |
| `clima.mata` | chuva 1,35, umidade 0,04, temp -1,5, molhado 0,15, neblina 0,3 |
| `clima.garoa.chuva` | 0,13; 0,24 |
| `clima.garoa.umidade` | 0,5; 0,57 |
| `clima.garoa.dentro` | 0,38 |
| `clima.garoa.forte` | 0,72 |
| `clima.garoa.nuvens` | 0,84 |
| `clima.garoa.neblina` | 0,16 |
| `clima.garoa.temp` | -2 |
| `clima.garoa.sol` | 0,5 |
| `clima.garoa.molhado` | 0,45 |
| `clima.lua` | ciclo_dias 29,53 |
| `local.guarda_s` | 1,5 |
| `local.guarda_lugar_s` | 30 |
| `local.agua_m` | 9 |
| `local.agua_fora` | 0,13 |
| `local.baixada_m` | 1,2 |
| `local.baixada_raio_m` | 14 |
| `local.baixada` | 0,07 |
| `local.mato` | 0,04 |
| `local.coberto` | -0,03 |
| `local.costa_x` | 5400 |
| `local.costa` | 0,03 |
| `local.nevoa` | 0,17 |
| `local.nevoa_raio_m` | 70 |
| `local.nevoa_ve` | 0,75 |
| `local.nevoa_manha` | 0,32 |
| `local.nevoa_horas` | 0; 0,45; 4; 0,85; 5,5; 1; 9,5; 1; 11; 0,55; 12,2; 0; 18,5; 0; 24; 0,45 |
| `local.subsolo` | 0,34 |
| `local.subsolo_piso` | 0,84 |
| `local.galeria_piso` | 0,9 |
| `local.subsolo_seca_vento` | 0,24 |
| `local.comodo_molhado` | 0,05 |
| `local.poca_dentro` | 0,22 |
| `local.temp_sol` | 5 |
| `local.temp_mato` | -2 |
| `local.temp_agua` | -1,5 |
| `local.temp_zinco_dia` | 7 |
| `local.temp_zinco_noite` | -2 |
| `local.temp_telha_dia` | 2 |
| `local.temp_laje_dia` | 1 |
| `local.temp_laje_noite` | 2 |
| `local.temp_ritmo` | 0,45 |
| `local.subsolo_temp` | 0,85 |
| `local.fogo_m` | 4,5 |
| `local.fogo_c` | 16 |
| `local.fogo_dentro` | 1,5 |
| `previsao.horas` | 6; 12; 24; 48; 72 |
| `previsao.janela_h` | 2,5 |
| `previsao.emissao_h` | 6 |
| `previsao.certeza_ja` | 0,94 |
| `previsao.certeza_cai_h` | 45 |
| `previsao.certeza_min` | 0,35 |
| `previsao.erro_temp_dia` | 1,6 |
| `sinais.dura_min` | 45 |
| `sinais.frase_cada_min` | 200 |
| `sinais.frase_certa_min` | 25 |
| `sinais.repete_dias` | 4 |
| `sinais.repete_regime_dias` | 9 |
| `sinais.falso` | 0,08 |
| `sinais.perde` | 0,2 |
| `sinais.olhar_s` | 5 |
| `sinais.olhar_pratica` | 0,02 |
| `sinais.trovao_min` | 90 |
| `sinais.fechando_min` | 180 |
| `sinais.terra_min` | 60 |
| `sinais.urubu_min` | 300 |
| `sinais.vento_sul_min` | 600 |
| `sinais.cicatriz_min` | 720 |
| `sinais.formiga_min` | 1080 |
| `sinais.cupim_min` | 720 |
| `sinais.cigarra_min` | 2880 |
| `sinais.sapo_min` | 600 |
| `sinais.halo_min` | 2160 |
| `estragos` | vento_porta 0,52, porta_por_min 0,16, porta_raio_m 45, porta_cada_min 8, granizo_vento 0,72, granizo_chance 0,14, janela_por_min 0,05, janela_raio_m 40, janelas_por_temporal 3 |
| `lama.de` | 0,35 |
| `lama.ate` | 0,8 |
| `lama.anda` | 0,66 |
| `lama.suja_m` | 0,006 |
| `lama.cai_vel` | 3 |
| `lama.cai_m` | 0,012 |
| `lama.cai_s` | 1,3 |
| `lama.cai_suja` | 0,14 |
| `lama.firme_s` | 14 |
| `lama.frase_cada_min` | 600 |
| `lama.pisos` | terra 1, terra_vermelha 1, terra_arada 0,8, grama_seca 0,4, grama 0,3, mato_alto 0,25, lama 0,35 |
| `som.malha_ate_m` | 42 |
| `som.junta_s` | 0,18 |
| `som.junta_m` | 1,6 |
| `som.celulas_por_passo` | 9000 |
| `som.fila_max` | 96 |
| `som.campos` | 48 |
| `som.memoria` | 64 |
| `som.parede` | parede 8, janela 3, janela_aberta 0,5, porta 4, porta_aberta 0, tabua 0,8, cortina 0,4, muro 3, cobogo 0,8, tabuas 3,5, zinco 3, vidro 3, portao 0,6, quebrada 0,4, mureta 0, grade 0, cerca 0, guarda_corpo 0, vao 0 |
| `som.laje` | 10 |
| `som.degrau_m` | 0,7 |
| `som.sobe_m` | 0,9 |
| `som.movel_alto` | 0,6 |
| `som.beco` | 0,6 |
| `som.beco_largura` | 2 |
| `som.laje_aberta` | 0,88 |
| `som.pisos` | agua_rasa 1,5, lama 0,75, lama_mangue 0,8, grama 0,7, areia 0,65, areia_molhada 0,7, terra_arada 0,75, carpete 0,55, tapete 0,55, brita 1,4, mato_alto 1,15, entulho 1,35, metal 1,4, taco 1,1, tabua 1,2, tabua_ponte 1,3, degrau_madeira 1,25, grama_seca 1,1 |
| `som.chuva` | 0,5 |
| `som.chuva_de` | 0,3 |
| `som.chuva_ate` | 0,85 |
| `som.chuva_dentro` | 0,35 |
| `som.vento` | 0,22 |
| `som.trovao_abafa` | 0,35 |
| `som.trovao_dura_s` | 3,5 |
| `som.fundo_cobre` | 0,6 |
| `som.fundo_de` | 0,3 |
| `som.fundo_guarda_s` | 2,5 |
| `som.grosso_abrigo` | 9 |
| `som.grosso_ventilado` | 3 |
| `som.grosso_subsolo` | 14 |
| `som.grosso_morro_m` | 0,8 |
| `som.grosso_morro_max` | 40 |
| `som.importante` | 0,3 |
| `som.rumo_erro` | 0,5 |
| `som.minimo` | 0,02 |
| `som.escuta` | segundos 3,5, porta_m 11, livre_m 15, dormindo 0,45, ruido 0,85, abafa_de 0,6, perde 0,2, perto_m 4, muitos 5, setas 4 |
| `distante.cada_min` | 90; 300 |
| `distante.rareia_dias` | 30 |
| `distante.tenta_min` | 12 |
| `distante.minimo_m` | 85 |
| `distante.fracao_longe` | 0,92 |
| `distante.alcance` | tiro 180, grito 120, latido 110, sirene 160 |
| `distante.peso` | tiro 3, grito 2, latido 3, sirene 2 |
| `distante.tiro_ate_dias` | 70 |
| `distante.grito_ate_dias` | 90 |
| `distante.sirene_ate_dias` | 12 |
| `distante.sirene_min` | 2; 6 |
| `distante.sirene_cada_s` | 2,6 |
| `distante.sirene_acaba` | 0,35 |
| `distante.latido_horda` | 4 |
| `distante.corpo` | 0,6 |
| `distante.tiros` | 1; 3 |
| `distante.tiro_cada_s` | 0,4; 1,6 |
| `cheiro.alcance` | sangue 9, ferida 12, comida 15, cadaver 20, fumaca 45, corpo 6, lixo 5 |
| `cheiro.atrai` | sangue; ferida; comida; corpo |
| `cheiro.vento` | 0,75 |
| `cheiro.chuva` | 0,6 |
| `cheiro.umido` | 0,15 |
| `cheiro.sutil` | 0,6 |
| `cheiro.porta_fechada` | 0,12 |
| `cheiro.porta_aberta` | 0,7 |
| `cheiro.laje` | 0,35 |
| `cheiro.janela_aberta` | 0,45 |
| `cheiro.contra_vento` | 1,3 |
| `cheiro.cadaver_encobre` | 0,4 |
| `cheiro.sentir` | 0,22 |
| `cheiro.frase_igual_min` | 1200 |
| `cheiro.meia_vida_min` | sangue 240, comida 50, fumaca 25, lixo 4320, ferida 5, corpo 5 |
| `cheiro.lava_por_min` | 0,05 |
| `cheiro.junta_m` | 2 |
| `cheiro.max_fontes` | 400 |
| `cheiro.minimo` | 0,03 |
| `cheiro.guarda_s` | 1 |
| `cheiro.cadaver_dias` | comeca 0,15, cheio 1,5, some 22 |
| `cheiro.cadaver_calor` | 0,05 |
| `cheiro.ossada` | 0,12 |
| `cheiro.ensacado` | 0,3 |
| `cheiro.corpo_sujeira` | 0,7 |
| `cheiro.corpo_sangue` | 0,6 |
| `cheiro.frase_cada_min` | 180 |
| `cheiro.rastro.cada_m` | 2 |
| `cheiro.rastro.max` | 160 |
| `cheiro.rastro.alcance` | 5 |
| `cheiro.rastro.meia_min` | 14 |
| `cheiro.rastro.limpo` | 0,35 |
| `cheiro.rastro.chuva` | 0,09 |
| `cheiro.rastro.perto_m` | 1,6 |
| `cheiro.rastro.forca` | 0,45 |
| `cheiro.rastro.piso` | 0,45 |
| `cheiro.rastro.pisos` | agua_rasa 0, agua_funda 0, lama 1, lama_mangue 0,8, areia 0,6, areia_molhada 0,3, mato_alto 0,95, grama 0,75, grama_seca 0,65, terra 0,75, terra_vermelha 0,75, terra_arada 0,9, carpete 0,8, tapete 0,8, asfalto 0,35, asfalto_velho 0,4, calcada 0,38, brita 0,3 e mais 2 |

</details>

## colapso



<details><summary>66 números em <code>balance/colapso.json</code></summary>

| Nome | Valor |
|---|---|
| `hora` | 4 |
| `faixas` | 0,25; 0,45; 0,65; 0,85 |
| `sorteio.piso` | 0,05; 0,4 |
| `sorteio.teto` | 0,35; 0,6 |
| `sorteio.chegada` | 0; 12 |
| `sorteio.ritmo` | 12; 30 |
| `justica.primeiras_h` | 24 |
| `justica.maximo_inicio` | 0,25 |
| `justica.piso_inicio` | 0,2 |
| `justica.piso_vizinha` | 0,35 |
| `justica.refugio` | 0,45 |
| `justica.refugio_dias` | 14; 24 |
| `justica.sobe_dia` | 0,08 |
| `justica.desce_dia` | 0,1 |
| `ceu` | seco -0,1, umido 0,15, de 0,35, ate 0,92 |
| `rastro` | teto 0,15, meia_dias 3, som_alcance 90, som 0,004, morte 0,0012 |
| `alivio` | teto 0,25, meia_dias 18, ninho 0,08, ajuda 0,03, morte 0,0006, chefe 0,1 |
| `surto.primeiro_dia` | 4 |
| `surto.cada_dias` | 3; 7 |
| `surto.aviso_h` | 12; 36 |
| `surto.dias` | 3; 6 |
| `surto.forca` | 0,1; 0,25 |
| `surto.sinais` | 3 |
| `surto.ao_mesmo_tempo` | 2 |
| `surtos.cano_mestre.peso` | 1,2 |
| `surtos.cano_mestre.macros` | planalto; serra; litoral |
| `surtos.frente_fria.peso` | 1,3 |
| `surtos.frente_fria.umidade` | 0,5; 1 |
| `surtos.queimada_grande.peso` | 1,3 |
| `surtos.queimada_grande.macros` | planalto |
| `surtos.queimada_grande.umidade` | 0; 0,6 |
| `surtos.barragem.peso` | 0,6 |
| `surtos.barragem.macros` | serra |
| `surtos.encosta.peso` | 1 |
| `surtos.encosta.macros` | serra; litoral |
| `surtos.encosta.umidade` | 0,62; 1 |
| `surtos.ressaca.peso` | 0,9 |
| `surtos.ressaca.macros` | litoral |
| `surtos.trem.peso` | 0,6 |
| `surtos.trem.macros` | serra; litoral |
| `surtos.apagao` | peso 1,2 |
| `surtos.pipa_disputado` | peso 1 |
| `surtos.mosquito.peso` | 1,1 |
| `surtos.mosquito.umidade` | 0,55; 1 |
| `surtos.romaria` | peso 0,7 |
| `surtos.sirene_presa` | peso 1 |
| `surtos.carga_de_sal.peso` | 0,6 |
| `surtos.carga_de_sal.forca` | 0,1; 0,14 |
| `surtos.gente_a_pe` | peso 1 |
| `surtos.matilha` | peso 0,9 |
| `surtos.helicoptero` | peso 0,5 |
| `efeitos.inicio` | 0; 0,55; 0,2; 0,85; 0,4; 1,35 |
| `efeitos.vira` | 0; 0,45; 0,25; 0,8; 0,45; 1,3; 0,65; 2; 0,85; 2,8; 1; 3,2 |
| `efeitos.chega` | 0; 0,15; 0,25; 0,35; 0,45; 0,7; 0,65; 1; 1; 1 |
| `efeitos.atrai` | 0; 0,6; 0,25; 0,8; 0,45; 1,05; 0,65; 1,35; 0,85; 1,7; 1; 1,9 |
| `efeitos.coro` | 0; 0,15; 0,25; 0,5; 0,45; 1,2; 0,65; 2,2; 0,85; 3,2; 1; 3,8 |
| `efeitos.encharcado` | 0; 0,4; 0,25; 0,75; 0,45; 1,15; 0,65; 1,9; 0,85; 2,6; 1; 3 |
| `efeitos.recente` | 0; 0,7; 0,25; 1,1; 0,45; 1,3; 0,65; 1,1; 1; 0,6 |
| `efeitos.horda` | 0; 0,4; 0,25; 0,65; 0,45; 1; 0,65; 1,35; 0,85; 1,7; 1; 2 |
| `efeitos.saque_comum` | 0; 1,12; 0,25; 1,05; 0,45; 0,92; 0,65; 0,78; 0,85; 0,66; 1; 0,6 |
| `efeitos.saque_raro` | 0; 0; 0,25; 0,05; 0,45; 0,18; 0,65; 0,36; 0,85; 0,55; 1; 0,7 |
| `efeitos.sem_luz` | 0; 0; 0,25; 0,12; 0,45; 0,55; 0,55; 1; 1; 1 |
| `efeitos.agua_suja` | 0; 0; 0,25; 0,1; 0,45; 0,5; 0,65; 0,9; 1; 1 |
| `efeitos.preco` | 0; 0,9; 0,25; 1; 0,45; 1,25; 0,65; 1,6; 1; 2 |
| `efeitos.medo_de_gente` | 0; 0; 0,25; 0,2; 0,45; 0,55; 0,65; 0,8; 1; 1 |
| `efeitos.decadencia` | 0; 0,1; 0,25; 0,3; 0,45; 0,55; 0,65; 0,78; 0,85; 0,95; 1; 1 |

</details>

## Luta

Golpe, empurrão, agarrão, tiro, sangue e desgaste.

Dano em pontos: o tronco de um adulto tem 110. Tempos em segundos reais. Distâncias em metros. Arcos em graus. Probabilidades de 0 a 1. ruido é o alcance do som em metros.

<details><summary>714 números em <code>balance/combate.json</code></summary>

| Nome | Valor |
|---|---|
| `vida` | cabeca 34, tronco 110, braco 34, perna 46 |
| `golpe.mato` | dano 9, vida 25, gasta 0,35 |
| `golpe.variacao` | 0,82; 1,18 |
| `golpe.fio_minimo` | 0,5 |
| `golpe.perda_por_alvo` | 0,38 |
| `golpe.avanco` | 0,14 |
| `golpe.avanco_perfura` | 0,26 |
| `golpe.forte` | dano 1,6, preparo 1,75, recuo 1,25, folego 1,7, derruba 1,6, decepa 1,45, arco 0,7 |
| `golpe.cima` | dano 1,3, preparo 1,12, arco 0,45 |
| `golpe.costas` | 1,35 |
| `golpe.surpresa` | 1,5 |
| `golpe.de_cima` | 1,28 |
| `golpe.de_baixo` | 0,7 |
| `golpe.desnivel` | 0,45 |
| `golpe.alcance_altura` | 1,7 |
| `golpe.caido` | 1,3 |
| `golpe.acerto` | base 0,92, nivel 0,008, panico 0,2, dor 0,16, escuro 0,16, chuva 0,05, alvo_rapido 0,05, caido 0,1, cansaco 0,12, min 0,3, max 0,985 |
| `golpe.tremor` | 0,22 |
| `golpe.nivel_dano` | 0,035 |
| `golpe.nivel_tempo` | 0,02 |
| `golpe.nivel_folego` | 0,045 |
| `golpe.sem_folego` | limite 0,14, forca 0,45, tempo 1,7 |
| `golpe.cansaco_forca` | 0,35 |
| `golpe.cansaco_tempo` | 0,4 |
| `golpe.uma_mao` | dano 0,62, tempo 1,3 |
| `golpe.inercia` | 0,1 |
| `golpe.freio` | 1,05 |
| `golpe.freio_forte` | 0,5 |
| `golpe.fila` | 0,45 |
| `golpe.encadeia` | 0,9 |
| `golpe.escorrega` | base 0,012, molhado 0,05, agua 0,035, lama 0,05, sangue 0,05, piso_liso 1,4, piso_aspero 0,8, forte 2, erro 2,2, nivel 0,07, bota 0,45 |
| `golpe.tropeco` | 1,35 |
| `golpe.companheiro` | chance 0,03, panico 0,16, reto 0,24 |
| `golpe.volta.parede` | 1,6 |
| `golpe.volta.nivel` | 0,08 |
| `golpe.volta.gravidade` | 0,12; 0,34 |
| `golpe.volta.cabeca` | 0,2 |
| `golpe.cabo` | molhado 0,012, sangue 0,03, luva 0,25, limite 0,35, duas_maos 0,6, forte 1,6 |
| `golpe.caco_na_mao` | 0,08; 0,25 |
| `golpe.vidro_na_mao` | 0,2; 0,5 |
| `cansaco` | por_quilo 0,011, base 0,008, por_segundo 0,011, nivel 0,05, guarda 0,052, guarda_quilo 0,006, guarda_ate 0,4 |
| `parede` | braco 0,38, forca 0,22, tempo 1,5, ruido 14, nivel 0,05, mao 0,05 |
| `partes.normal` | cabeca 24, tronco 38, braco_e 12, braco_d 12, perna_e 7, perna_d 7 |
| `partes.cima` | cabeca 52, tronco 26, braco_e 11, braco_d 11, perna_e 0, perna_d 0 |
| `partes.baixo` | cabeca 3, tronco 22, braco_e 9, braco_d 9, perna_e 28, perna_d 28 |
| `partes.caido` | cabeca 34, tronco 34, braco_e 9, braco_d 9, perna_e 9, perna_d 9 |
| `partes.chute` | cabeca 40, tronco 38, braco_e 6, braco_d 6, perna_e 5, perna_d 5 |
| `partes.chute_em_pe` | cabeca 0, tronco 34, braco_e 0, braco_d 0, perna_e 33, perna_d 33 |
| `partes.bicho` | cabeca 26, tronco 50, braco_e 6, braco_d 6, perna_e 6, perna_d 6 |
| `partes.nivel_cabeca` | 0,075 |
| `partes.pedida` | vezes 3,5, soma 6, base 0,6, nivel 0,08, medo 0,5 |
| `corte` | sangra 1, osso 0,132, decepa_dano 1,15, decepa_resto 0,5, decepa_minimo 0,16, cabeca 0,62, tronco 0,2, podre 0,55, vivo 0,55, nuca 1,3 |
| `contusao` | sangra 0,45, osso 1, esmaga 0,85, esmaga_caido 1,3, esmaga_em_pe 0,8, esmaga_minimo 0,6 |
| `perfura` | sangra 0,75, osso 0,055, cabeca 1,25, prende_tronco 1,4 |
| `derruba.perna` | 1,7 |
| `derruba.cabeca` | 1,15 |
| `derruba.tronco` | 1 |
| `derruba.braco` | 0,4 |
| `derruba.costas` | 1,3 |
| `derruba.molhado` | 1,25 |
| `derruba.tempo` | 1,5; 2,8 |
| `derruba.perna_quebrada` | 0,85 |
| `derruba.atordoa` | 1,5 |
| `protecao` | corte 0,95, perfura 0,8, contusao 0,45, fogo 0,25 |
| `presa.puxa` | 0,45; 1,1 |
| `presa.forca` | 0,65 |
| `presa.nivel` | 0,05 |
| `presa.solta_longe` | 1,7 |
| `presa.osso` | 1,3 |
| `presa.forte` | 1,4 |
| `presa.rasga` | 0,2 |
| `presa.respinga` | 0,6 |
| `desgaste.osso` | 1,5 |
| `desgaste.parede` | 2,5 |
| `desgaste.objeto` | 1,6 |
| `desgaste.forte` | 1,5 |
| `desgaste.nivel` | 0,035 |
| `desgaste.umido` | 1,25 |
| `desgaste.aviso` | 0,25 |
| `desgaste.estala` | 0,35 |
| `desgaste.finaliza` | 0,8 |
| `desgaste.sobra` | 0,35; 0,65 |
| `desgaste.ruido` | 12 |
| `desgaste.ruido_vidro` | 18 |
| `sangue.quem_bate` | 0,055 |
| `sangue.por_dano` | 0,0045 |
| `sangue.perto` | 1,25 |
| `sangue.arma` | 0,16 |
| `sangue.pinga_cada` | 0,34 |
| `sangue.pinga_gasta` | 0,016 |
| `sangue.chuva_lava` | 0,03 |
| `sangue.poca` | 0,7 |
| `sangue.parede_ate` | 1,8 |
| `sangue.jorro.vivo` | bpm 118, dura 9, qtd 0,85 |
| `sangue.jorro.serenado` | bpm 44, dura 5,5, qtd 0,5 |
| `sangue.jorro.bicho` | bpm 130, dura 6, qtd 0,6 |
| `sangue.jorro.abre` | 0,7 |
| `exposicao` | dose 0,12, ferida 1, rosto 0,3, mascara 0,25, chuva 1,2, minimo 0,02 |
| `empurrar.alcance` | 1,02 |
| `empurrar.arco` | 85 |
| `empurrar.alvos` | 3 |
| `empurrar.preparo` | 0,13 |
| `empurrar.recuo` | 0,36 |
| `empurrar.folego` | 0,06 |
| `empurrar.distancia` | 0,85 |
| `empurrar.sem_jeito` | 0,3 |
| `empurrar.derruba` | 0,1 |
| `empurrar.parede` | 9 |
| `empurrar.por_alvo` | 0,68 |
| `empurrar.atordoa` | 0,7 |
| `empurrar.beirada` | 2 |
| `empurrar.vidro` | 14 |
| `empurrar.ruido` | 4 |
| `empurrar.cambaleia` | 0,36 |
| `empurrar.nivel_derruba` | 0,022 |
| `empurrar.nivel_folego` | 0,03 |
| `empurrar.costas` | 1,4 |
| `empurrar.correndo` | 1,25 |
| `empurrar.sem_folego` | 0,6 |
| `empurrar.um_braco` | 0,6 |
| `empurrar.cansa` | 0,012 |
| `empurrar.contra_parede` | 0,3 |
| `chutar.esmaga` | 0,25 |
| `chutar.cansa` | 0,012 |
| `chutar.alcance` | 0,95 |
| `chutar.arco` | 45 |
| `chutar.preparo` | 0,24 |
| `chutar.recuo` | 0,42 |
| `chutar.folego` | 0,055 |
| `chutar.dano` | 10 |
| `chutar.dano_caido` | 17 |
| `chutar.dano_bota` | 1,45 |
| `chutar.descalco` | 0,55 |
| `chutar.empurra` | 0,75 |
| `chutar.derruba` | 0,22 |
| `chutar.objeto` | 13 |
| `chutar.ruido` | 7 |
| `chutar.ruido_porta` | 30 |
| `chutar.caido` | preparo 0,2, empurra 0,8, derruba 0,12 |
| `recuar` | distancia 1,15, folego 0,055, espera 0,55, escorrega 1,6, sem_folego 0,6 |
| `queda` | chao 0,55, levanta 0,8, dor 0,6, cansaco 0,5, por_metro 13, sem_dano 1,6, cabeca 0,3, chao_base 2,5, chao_por_metro 0,4 |
| `finalizar` | alcance 1,35, segura 0,9, nivel_tempo 0,03, silencio 0,5, folego 1, cansaco_tempo 0,4, panico_erro 0,2, sem_folego 1,35, abertura 0,4 |
| `agarrao.ganho` | 0,45 |
| `agarrao.erro` | 0,08 |
| `agarrao.primeira_defesa` | 0,75 |
| `agarrao.espera` | 0,2 |
| `agarrao.janela` | 0,3 |
| `agarrao.afasta_boca` | 0,55 |
| `agarrao.janela_nivel` | 0,012 |
| `agarrao.janela_panico` | 0,13 |
| `agarrao.giro` | 1,7 |
| `agarrao.giro_panico` | 0,4 |
| `agarrao.decai` | 0,055 |
| `agarrao.por_agarrador` | 0,42 |
| `agarrao.sem_braco` | 0,4 |
| `agarrao.folego` | 0,035 |
| `agarrao.afasta` | 0,95 |
| `agarrao.derruba` | 0,4 |
| `agarrao.nivel` | 0,03 |
| `agarrao.facada` | 1,6 |
| `agarrao.facada_acerto` | 0,85 |
| `agarrao.facada_panico` | 0,3 |
| `agarrao.sufoco` | 0,035 |
| `agarrao.molhado` | 0,15 |
| `agarrao.janela_agarrador` | 0,04 |
| `agarrao.folego_erro` | 1,4 |
| `agarrao.cansa` | 0,01 |
| `agarrao.empurra` | 2,4 |
| `porta.dano` | 20 |
| `porta.afasta` | 0,85 |
| `porta.derruba` | 0,5 |
| `porta.ruido` | 22 |
| `porta.braco` | 0,32 |
| `porta.alcance` | 1,15 |
| `porta.folego` | 0,035 |
| `porta.vida` | 8 |
| `porta.metal` | 1,4 |
| `porta.vidro` | 0,6 |
| `porta.dano_braco` | 1,4 |
| `porta.podre` | 0,55 |
| `porta.arranca` | 0,5 |
| `porta.cabeca` | 0,6 |
| `tombar` | tempo 1,4, folego 0,16, dano 46, vida 0,7, ruido 24, alto 1,4, prende 4, cansa 0,08, quilos 60 |
| `arremesso.preparo` | 0,3 |
| `arremesso.recuo` | 0,34 |
| `arremesso.folego` | 0,03 |
| `arremesso.vel` | 13 |
| `arremesso.alcance` | 17 |
| `arremesso.altura` | 1,55 |
| `arremesso.erro` | 0,17 |
| `arremesso.erro_nivel` | 0,011 |
| `arremesso.raio` | 0,42 |
| `arremesso.dano_por_quilo` | 7,5 |
| `arremesso.dano_base` | 5 |
| `arremesso.max_quilos` | 6 |
| `arremesso.ruido` | 12 |
| `arremesso.ruido_vidro` | 25 |
| `arremesso.crava` | 0,55 |
| `arremesso.chama` | 0,75 |
| `arremesso.chama_raio` | 1,6 |
| `arremesso.chama_dano` | 16 |
| `arremesso.chama_espalha` | 0,5 |
| `arremesso.quilo_alcance` | 0,35 |
| `arremesso.quilo_folego` | 0,6 |
| `arremesso.quilo_vel` | 0,12 |
| `arremesso.quilo_erro` | 0,08 |
| `arremesso.quilo_preparo` | 0,05 |
| `arremesso.acende` | 0,8 |
| `arremesso.panico` | 0,12 |
| `arremesso.cansa` | 0,006 |
| `arremesso.cansa_quilo` | 0,008 |
| `arremesso.ponta` | 0,45 |
| `arremesso.ponta_nivel` | 0,04 |
| `arremesso.ponta_dano` | 0,6 |
| `arremesso.vidro` | 12 |
| `arremesso.derruba` | 70 |
| `arremesso.derruba_cabeca` | 0,15 |
| `arremesso.osso` | 18 |
| `arremesso.gasta` | 0,12 |
| `arremesso.vidros` | garrafa_vidro; cachaca; cerveja; oleo; coquetel; alcool_70 |
| `tiro.cabeca` | 0,2 |
| `tiro.cabeca_mira` | 0,24 |
| `tiro.mexendo` | 0,55 |
| `tiro.panico` | 0,45 |
| `tiro.dor` | 0,45 |
| `tiro.folego` | 0,35 |
| `tiro.nivel` | 0,045 |
| `tiro.nivel_tempo` | 0,03 |
| `tiro.escuro` | 0,35 |
| `tiro.uma_mao` | 1,5 |
| `tiro.fraco` | chance 0,3, forca 0,75, fere 0,18, derruba 0,8 |
| `tiro.empurra_quem_atira` | 0,16 |
| `tiro.perto` | 1,4 |
| `tiro.perto_ate` | 1,6 |
| `tiro.outros` | base 0,45, nivel 0,06, panico 0,3 |
| `tiro.firme_nivel` | 0,02 |
| `tiro.vira` | 0,9 |
| `tiro.uma_mao_so` | 1,15 |
| `tiro.deitado` | 0,32 |
| `tiro.longe` | ate 9, cabeca 0,4 |
| `tiro.chumbo` | cabeca 0,7, cai 0,95, minimo 0,15, decepa_ate 2,2, decepa 1,3 |
| `tiro.esmaga` | 1,5 |
| `tiro.perde` | 0,55 |
| `tiro.derruba` | perna 60, corpo 110, max 0,85 |
| `tiro.empurra` | 130 |
| `tiro.sujo_trava` | 0,2 |
| `tiro.sujo_gasta` | 2,5 |
| `tiro.gasta_trava` | 0,03 |
| `tiro.recarga` | panico 0,55, andando 0,25 |
| `tiro.corda` | vel 0,55, dano 0,6 |
| `tiro.surdez` | 5 |
| `tiro.surdez_dentro` | 14 |
| `tiro.umido_falha` | 0,036 |
| `tiro.deixa_cair` | 0,16 |
| `tiro.vidro` | 60 |
| `tiro.trava_tempo` | 2,2 |
| `tiro.bala_boa` | 0,8 |
| `tiro.bala_velha` | 0,5 |
| `tiro.inercia.comp_base` | 0,3 |
| `tiro.inercia.comp` | 0,5 |
| `tiro.inercia.quilo_base` | 0,9 |
| `tiro.inercia.quilo` | 0,12 |
| `tiro.inercia.cansaco` | 0,5 |
| `tiro.inercia.gira` | 9 |
| `tiro.inercia.perto` | 0,06 |
| `tiro.inercia.parede_de` | 0,6 |
| `tiro.inercia.parede` | 0,45 |
| `tiro.inercia.apoio` | 0,15 |
| `tiro.inercia.apoio_tempo` | 1,4 |
| `tiro.inercia.limites` | 0,5; 3,5 |
| `tiro.limpar` | 6 |
| `tiro.limpar_tira` | 0,75 |
| `tiro.flecha_quebra` | 0,28 |
| `tiro.clique` | 0,35 |
| `tropa.rajada` | torce 0,022, solta 0,35 |
| `tropa.capsula` | volta 0,7, junta_m 2,2 |
| `tropa.clarao` | raio 7,5, zonzo 7, tonto 2,6, de_costas 0,45, surdez 12, panico 0,22, ruido 150 |
| `tropa.nevoa` | dura 18, raio 4,2, abre_s 2,5, some_s 5, sopro_s 0,28, qtd 0,55, tapa 1,4, perto 1,5, vento 0,8, chuva 0,6, ruido 10 |
| `tropa.sinal` | dura 45, puxa_m 32, puxa 0,35, chama_s 1,2, alcance 11, forca 1,1, cor #ff3a20, ruido 9 |
| `tropa.mao.spray_pimenta` | jeito jato, alcance 3,2, arco 46, preparo 0,14, recuo 0,34, zonzo 5, gente 1,8, tonto 1,1, ruido 5, volta 0,45 |
| `tropa.mao.arma_choque` | jeito choque, alcance 3,6, arco 16, preparo 0,12, recuo 0,4, zonzo 4, tonto 3,2, derruba 0,85, chao 3,2, espera 3,5, ruido 8 |
| `tropa.escudo.arco` | 1,05 |
| `tropa.escudo.segura` | corte; contusao; perfura; tiro |
| `tropa.escudo.gasta` | 0,02 |
| `tropa.escudo.gasta_tiro` | 2,2 |
| `tropa.escudo.folego` | 0,05 |
| `tropa.escudo.ruido` | 12 |
| `tropa.escudo.agarrao` | 0,8 |
| `tropa.escudo.peso_agarrao` | 26 |
| `tropa.colete` | gasta 0,05, teto 0,22 |
| `acessorios.bipe.serve` | espingarda; carabina; fuzil; fuzil_ferrolho; escopeta_repeticao |
| `acessorios.bipe.tempo` | 6 |
| `acessorios.bipe.inercia` | 1,18 |
| `acessorios.bipe.mexendo` | 1,35 |
| `acessorios.bipe.apoiado` | abre 0,55, coice 0,5 |
| `acessorios.empunhadura.serve` | espingarda; garrucha; pistola; pistola_pesada; carabina; fuzil; submetralhadora; escopeta_repeticao |
| `acessorios.empunhadura.tempo` | 5 |
| `acessorios.empunhadura.inercia` | 0,72 |
| `acessorios.empunhadura.coice` | 0,88 |
| `acessorios.empunhadura.recarga` | 1,2 |
| `acessorios.coronha_dobravel.serve` | espingarda; carabina; fuzil; submetralhadora; escopeta_repeticao |
| `acessorios.coronha_dobravel.tempo` | 9 |
| `acessorios.coronha_dobravel.comp` | -0,36 |
| `acessorios.coronha_dobravel.inercia` | 0,8 |
| `acessorios.coronha_dobravel.coice` | 1,4 |
| `acessorios.coronha_dobravel.abre` | 1,16 |
| `acessorios.mira_optica.serve` | carabina; fuzil; fuzil_ferrolho |
| `acessorios.mira_optica.tempo` | 7 |
| `acessorios.mira_optica.inercia` | 1,12 |
| `acessorios.mira_optica.abre` | 0,62 |
| `acessorios.mira_optica.mexendo` | 1,3 |
| `acessorios.abafador.serve` | pistola; pistola_pesada; submetralhadora; fuzil; carabina; fuzil_ferrolho |
| `acessorios.abafador.tempo` | 5 |
| `acessorios.abafador.comp` | 0,18 |
| `acessorios.abafador.inercia` | 1,1 |
| `acessorios.abafador.coice` | 0,92 |
| `acessorios.abafador.ruido` | 0,34 |
| `acessorios.abafador.sujeira` | 1,8 |
| `gente.panico` | 0,22 |
| `gente.estresse` | 0,3 |
| `gente.tristeza` | 0,2 |
| `gente.culpa` | 0,2 |
| `gente.culpa_morte` | 0,6 |
| `gente.defesa` | 0,4 |
| `gente.cronica_briga` | 0,35 |
| `gente.empurrao` | 0,25 |
| `gente.matar` | panico 0,35, estresse 0,5, tristeza 0,6 |
| `gente.ver` | 24 |
| `gente.cronica` | 0,75 |
| `medo.golpe` | 0,012 |
| `medo.agarrado` | 0,16 |
| `medo.primeira` | panico 0,3, estresse 0,2, tristeza 0,18 |
| `medo.morte` | panico -0,06, estresse 0,035, tristeza 0,012 |
| `medo.costume` | 9 |
| `medo.membro` | 0,03 |
| `medo.membro_longe` | 8 |
| `aprende` | acerto 0,5, erro 0,12, morte 1, tiro 0,8 |
| `bicho.mordida.alcance` | 0,9 |
| `bicho.mordida.preparo` | 0,22 |
| `bicho.mordida.recuo` | 0,5 |
| `bicho.mordida.tipo` | mordida |
| `bicho.mordida.gravidade` | 0,2; 0,5 |
| `bicho.mordida.dano` | 13 |
| `bicho.mordida.derruba` | 0,08 |
| `bicho.coice.alcance` | 1,4 |
| `bicho.coice.preparo` | 0,25 |
| `bicho.coice.recuo` | 0,8 |
| `bicho.coice.tipo` | contusao |
| `bicho.coice.gravidade` | 0,4; 0,85 |
| `bicho.coice.dano` | 34 |
| `bicho.coice.derruba` | 0,75 |
| `bicho.chifrada.alcance` | 1,1 |
| `bicho.chifrada.preparo` | 0,35 |
| `bicho.chifrada.recuo` | 0,8 |
| `bicho.chifrada.tipo` | perfuracao |
| `bicho.chifrada.gravidade` | 0,35; 0,8 |
| `bicho.chifrada.dano` | 30 |
| `bicho.chifrada.derruba` | 0,7 |
| `bicho.bicada.alcance` | 0,6 |
| `bicho.bicada.preparo` | 0,12 |
| `bicho.bicada.recuo` | 0,4 |
| `bicho.bicada.tipo` | arranhao |
| `bicho.bicada.gravidade` | 0,05; 0,18 |
| `bicho.bicada.dano` | 3 |
| `bicho.bicada.derruba` | 0 |
| `bicho.picada.alcance` | 0,6 |
| `bicho.picada.preparo` | 0,1 |
| `bicho.picada.recuo` | 1,2 |
| `bicho.picada.tipo` | perfuracao |
| `bicho.picada.gravidade` | 0,05; 0,15 |
| `bicho.picada.dano` | 2 |
| `bicho.picada.derruba` | 0 |
| `bicho.unhada.alcance` | 0,8 |
| `bicho.unhada.preparo` | 0,18 |
| `bicho.unhada.recuo` | 0,42 |
| `bicho.unhada.tipo` | arranhao |
| `bicho.unhada.gravidade` | 0,08; 0,3 |
| `bicho.unhada.dano` | 7 |
| `bicho.unhada.derruba` | 0,05 |
| `generico.empurra` | 0,12; 0,05 |
| `generico.derruba` | 0,06; 0,05 |
| `generico.esmaga` | 0,05; 0,3 |
| `generico.esmaga_quilos` | 1,5 |
| `generico.duas_maos` | 4 |
| `generico.objeto` | 0,4 |
| `generico.ruido` | 7 |
| `generico.dano` | 5 |
| `generico.dano_quilo` | 6 |
| `generico.alcance` | 0,78 |
| `generico.preparo` | 0,22 |
| `generico.preparo_quilo` | 0,07 |
| `generico.recuo` | 0,32 |
| `generico.folego` | 0,03 |
| `generico.folego_quilo` | 0,016 |
| `generico.desgaste` | 0,05 |
| `generico.max_quilos` | 9 |
| `vivos.alcance` | 1,5 |
| `vivos.render` | longe_fogo 10, longe 3,2, espera 5, voz 14, base 0,25, fogo 0,42, arma 0,16, ferida 0,45, caida 0,25, aliados 0,14, aliado_m 9, coragem 0,9, arma_dela 0,18, nivel 0,02, acaso 0,14, cede 0,5, reage 0,3, briga_min 14, evita_min 1440, culpa 0,06 |
| `vivos.revistar` | tempo 3,5, culpa 0,05 |
| `vivos.amarrar.tempo` | 5 |
| `vivos.amarrar.desmaiado` | 0,7 |
| `vivos.amarrar.soltar` | 2 |
| `vivos.amarrar.culpa` | 0,08 |
| `vivos.amarrar.escapa` | corda 0,0015, fita 0,004, barbante 0,014 |
| `vivos.amarrar.vigia_m` | 8 |
| `vivos.amarrar.ouve_m` | 25 |
| `vivos.amarrar.esquece_min` | 4320 |
| `vivos.desacordar.preparo` | 0,32 |
| `vivos.desacordar.recuo` | 0,5 |
| `vivos.desacordar.folego` | 0,05 |
| `vivos.desacordar.base` | 0,55 |
| `vivos.desacordar.nivel` | 0,045 |
| `vivos.desacordar.panico` | 0,25 |
| `vivos.desacordar.mao` | 0,2 |
| `vivos.desacordar.quieta` | 0,2 |
| `vivos.desacordar.minutos` | 9; 28 |
| `vivos.desacordar.gravidade` | 0,08; 0,2 |
| `vivos.desacordar.gravidade_ruim` | 0,5; 0,75 |
| `vivos.desacordar.demais` | 0,09 |
| `vivos.desacordar.dano_medido` | 20 |
| `vivos.desacordar.nivel_medida` | 0,12 |
| `vivos.desacordar.ruido` | 5 |
| `vivos.desacordar.briga_min` | 25 |
| `vivos.preso.chance` | 0,5 |
| `vivos.preso.ganho` | corda 0,045, fita 0,08, barbante 0,13 |
| `vivos.preso.lamina` | 2,6 |
| `vivos.preso.nivel` | 0,02 |
| `vivos.preso.folego` | 0,05 |
| `vivos.preso.espera` | 0,45 |
| `vivos.preso.fere` | 0,1 |
| `vivos.preso.gravidade` | 0,04; 0,1 |
| `vivos.preso.ruido` | 3 |
| `vivos.preso.amigo_s` | 5 |
| `vivos.preso.panico` | 0,25 |
| `tempos.arrancar` | 1,3 |
| `tempos.arrancar_dano` | 6 |
| `tempos.catar` | 3,2 |
| `tempos.pedras` | 1; 3 |
| `tempos.descarregar` | 1 |
| `tempos.descarregar_um` | 0,35 |
| `tempos.sem_oleo` | 0,55 |
| `tempos.limpar_gasta` | 0,5 |
| `habilidades` | corte corte, contusao contusao, perfura perfuracao, tiro pontaria, maos desarmado, arremesso pontaria |
| `finalizacoes.pescoco.tipo` | corte |
| `finalizacoes.pescoco.armas` | facao; foice; machado; machadinha; enxada; cutelo; lanca_facao; machadinha_improvisada |
| `finalizacoes.pescoco.golpes` | 0,5; 1,05; 1,6 |
| `finalizacoes.pescoco.fim` | 0,45 |
| `finalizacoes.pescoco.parte` | cabeca |
| `finalizacoes.pescoco.dano` | 1,6 |
| `finalizacoes.pescoco.decepa` | sim |
| `finalizacoes.pescoco.peso` | 3 |
| `finalizacoes.cranio_ao_meio.tipo` | corte |
| `finalizacoes.cranio_ao_meio.armas` | machado; machadinha; facao; enxada; cutelo; machadinha_improvisada |
| `finalizacoes.cranio_ao_meio.golpes` | 0,75 |
| `finalizacoes.cranio_ao_meio.fim` | 0,6 |
| `finalizacoes.cranio_ao_meio.parte` | cabeca |
| `finalizacoes.cranio_ao_meio.dano` | 2 |
| `finalizacoes.cranio_ao_meio.esmaga` | sim |
| `finalizacoes.cranio_ao_meio.prende` | 0,35 |
| `finalizacoes.cranio_ao_meio.peso` | 2 |
| `finalizacoes.partir.tipo` | corte |
| `finalizacoes.partir.armas` | machado; foice |
| `finalizacoes.partir.golpes` | 0,7; 1,4; 2,1 |
| `finalizacoes.partir.fim` | 0,5 |
| `finalizacoes.partir.parte` | tronco |
| `finalizacoes.partir.dano` | 2,2 |
| `finalizacoes.partir.decepa` | sim |
| `finalizacoes.partir.peso` | 0,6 |
| `finalizacoes.serrar.tipo` | corte |
| `finalizacoes.serrar.armas` | serrote |
| `finalizacoes.serrar.golpes` | 0,6; 1,1; 1,6; 2,1; 2,6; 3,1 |
| `finalizacoes.serrar.fim` | 0,5 |
| `finalizacoes.serrar.parte` | cabeca |
| `finalizacoes.serrar.dano` | 2 |
| `finalizacoes.serrar.decepa` | sim |
| `finalizacoes.serrar.ruido` | 8 |
| `finalizacoes.serrar.som` | serrote |
| `finalizacoes.garganta.tipo` | corte |
| `finalizacoes.garganta.armas` | caco_vidro; garrafa_quebrada; peixeira; faca_cozinha; tesoura |
| `finalizacoes.garganta.golpes` | 0,45; 0,8 |
| `finalizacoes.garganta.fim` | 0,4 |
| `finalizacoes.garganta.parte` | cabeca |
| `finalizacoes.garganta.dano` | 1,8 |
| `finalizacoes.garganta.ruido` | 3 |
| `finalizacoes.garganta.costas` | sim |
| `finalizacoes.esmagar.tipo` | contusao |
| `finalizacoes.esmagar.armas` | marreta; bloco_concreto; clava_concreto |
| `finalizacoes.esmagar.golpes` | 0,95 |
| `finalizacoes.esmagar.fim` | 0,7 |
| `finalizacoes.esmagar.parte` | cabeca |
| `finalizacoes.esmagar.dano` | 2 |
| `finalizacoes.esmagar.esmaga` | sim |
| `finalizacoes.esmagar.ruido` | 13 |
| `finalizacoes.esmagar.peso` | 3 |
| `finalizacoes.pauladas.tipo` | contusao |
| `finalizacoes.pauladas.longa` | sim |
| `finalizacoes.pauladas.golpes` | 0,4; 0,85; 1,3 |
| `finalizacoes.pauladas.fim` | 0,4 |
| `finalizacoes.pauladas.parte` | cabeca |
| `finalizacoes.pauladas.dano` | 1,8 |
| `finalizacoes.pauladas.esmaga` | sim |
| `finalizacoes.pauladas.peso` | 2 |
| `finalizacoes.nuca.tipo` | contusao |
| `finalizacoes.nuca.armas` | martelo; chave_roda; chave_inglesa; chave_grifo; pe_de_cabra; vergalhao; cano_ferro; revolver; garrucha; pistola; porrete; cassetete; martelo_improvisado |
| `finalizacoes.nuca.golpes` | 0,35; 0,8 |
| `finalizacoes.nuca.fim` | 0,4 |
| `finalizacoes.nuca.parte` | cabeca |
| `finalizacoes.nuca.dano` | 2 |
| `finalizacoes.nuca.esmaga` | sim |
| `finalizacoes.nuca.peso` | 2 |
| `finalizacoes.unha_martelo.tipo` | contusao |
| `finalizacoes.unha_martelo.armas` | martelo; pe_de_cabra |
| `finalizacoes.unha_martelo.golpes` | 0,5 |
| `finalizacoes.unha_martelo.fim` | 0,7 |
| `finalizacoes.unha_martelo.parte` | cabeca |
| `finalizacoes.unha_martelo.dano` | 2,4 |
| `finalizacoes.unha_martelo.como` | perfura |
| `finalizacoes.unha_martelo.prende` | 0,25 |
| `finalizacoes.pa_no_pescoco.tipo` | contusao |
| `finalizacoes.pa_no_pescoco.armas` | pa |
| `finalizacoes.pa_no_pescoco.golpes` | 0,55; 1 |
| `finalizacoes.pa_no_pescoco.fim` | 0,6 |
| `finalizacoes.pa_no_pescoco.parte` | cabeca |
| `finalizacoes.pa_no_pescoco.dano` | 2 |
| `finalizacoes.pa_no_pescoco.como` | corte |
| `finalizacoes.pa_no_pescoco.decepa` | sim |
| `finalizacoes.pa_no_pescoco.peso` | 3 |
| `finalizacoes.panelada.tipo` | contusao |
| `finalizacoes.panelada.armas` | panela_pressao; panela; frigideira |
| `finalizacoes.panelada.golpes` | 0,35; 0,75; 1,15; 1,55 |
| `finalizacoes.panelada.fim` | 0,4 |
| `finalizacoes.panelada.parte` | cabeca |
| `finalizacoes.panelada.dano` | 1,8 |
| `finalizacoes.panelada.esmaga` | sim |
| `finalizacoes.panelada.ruido` | 20 |
| `finalizacoes.panelada.som` | panela |
| `finalizacoes.panelada.peso` | 2 |
| `finalizacoes.coronhadas.tipo` | contusao |
| `finalizacoes.coronhadas.armas` | espingarda; carabina; fuzil; submetralhadora; escopeta_repeticao; fuzil_ferrolho |
| `finalizacoes.coronhadas.golpes` | 0,45; 0,95; 1,45 |
| `finalizacoes.coronhadas.fim` | 0,4 |
| `finalizacoes.coronhadas.parte` | cabeca |
| `finalizacoes.coronhadas.dano` | 1,8 |
| `finalizacoes.coronhadas.esmaga` | sim |
| `finalizacoes.coronhadas.peso` | 2 |
| `finalizacoes.pedradas.tipo` | contusao |
| `finalizacoes.pedradas.armas` | pedra; tijolo |
| `finalizacoes.pedradas.golpes` | 0,35; 0,75; 1,15; 1,55 |
| `finalizacoes.pedradas.fim` | 0,4 |
| `finalizacoes.pedradas.parte` | cabeca |
| `finalizacoes.pedradas.dano` | 1,8 |
| `finalizacoes.pedradas.esmaga` | sim |
| `finalizacoes.pedradas.peso` | 3 |
| `finalizacoes.olho.tipo` | perfura |
| `finalizacoes.olho.curta` | sim |
| `finalizacoes.olho.golpes` | 0,55 |
| `finalizacoes.olho.fim` | 0,55 |
| `finalizacoes.olho.parte` | cabeca |
| `finalizacoes.olho.dano` | 2,6 |
| `finalizacoes.olho.prende` | 0,14 |
| `finalizacoes.olho.ruido` | 2 |
| `finalizacoes.olho.peso` | 2 |
| `finalizacoes.base_cranio.tipo` | perfura |
| `finalizacoes.base_cranio.curta` | sim |
| `finalizacoes.base_cranio.golpes` | 0,5 |
| `finalizacoes.base_cranio.fim` | 0,5 |
| `finalizacoes.base_cranio.parte` | cabeca |
| `finalizacoes.base_cranio.dano` | 2,6 |
| `finalizacoes.base_cranio.prende` | 0,08 |
| `finalizacoes.base_cranio.ruido` | 2 |
| `finalizacoes.base_cranio.costas` | sim |
| `finalizacoes.base_cranio.peso` | 2 |
| `finalizacoes.cravar.tipo` | perfura |
| `finalizacoes.cravar.armas` | lanca_improvisada; cabo_quebrado; forcado; guarda_chuva; ancinho |
| `finalizacoes.cravar.golpes` | 0,6; 1 |
| `finalizacoes.cravar.fim` | 0,6 |
| `finalizacoes.cravar.parte` | cabeca |
| `finalizacoes.cravar.dano` | 2,2 |
| `finalizacoes.cravar.prende` | 0,4 |
| `finalizacoes.cravar.peso` | 3 |
| `finalizacoes.pregos.tipo` | perfura |
| `finalizacoes.pregos.armas` | taco_pregos; tabua_pregos; picareta; gancho_vergalhao |
| `finalizacoes.pregos.golpes` | 0,5; 1,15 |
| `finalizacoes.pregos.fim` | 0,7 |
| `finalizacoes.pregos.parte` | cabeca |
| `finalizacoes.pregos.dano` | 1,8 |
| `finalizacoes.pregos.prende` | 0,2 |
| `finalizacoes.pregos.peso` | 3 |
| `finalizacoes.bota.tipo` | contusao |
| `finalizacoes.bota.armas` | maos_vazias |
| `finalizacoes.bota.golpes` | 0,35; 0,8; 1,25; 1,7; 2,1 |
| `finalizacoes.bota.fim` | 0,45 |
| `finalizacoes.bota.parte` | cabeca |
| `finalizacoes.bota.dano` | 5 |
| `finalizacoes.bota.esmaga` | sim |
| `finalizacoes.bota.ruido` | 7 |
| `finalizacoes.bota.peso` | 3 |
| `finalizacoes.cabeca_no_chao.tipo` | contusao |
| `finalizacoes.cabeca_no_chao.armas` | maos_vazias |
| `finalizacoes.cabeca_no_chao.golpes` | 0,7; 1,15; 1,6; 2,05; 2,5 |
| `finalizacoes.cabeca_no_chao.fim` | 0,5 |
| `finalizacoes.cabeca_no_chao.parte` | cabeca |
| `finalizacoes.cabeca_no_chao.dano` | 5 |
| `finalizacoes.cabeca_no_chao.esmaga` | sim |
| `finalizacoes.cabeca_no_chao.ruido` | 8 |
| `finalizacoes.cabeca_no_chao.peso` | 1 |
| `finalizacoes.quina.tipo` | contusao |
| `finalizacoes.quina.armas` | maos_vazias |
| `finalizacoes.quina.golpes` | 0,9; 1,5 |
| `finalizacoes.quina.fim` | 0,5 |
| `finalizacoes.quina.parte` | cabeca |
| `finalizacoes.quina.dano` | 6 |
| `finalizacoes.quina.esmaga` | sim |
| `finalizacoes.quina.ruido` | 9 |
| `finalizacoes.quina.precisa` | quina |
| `finalizacoes.quina.peso` | 4 |
| `finalizacoes.meio_fio.tipo` | contusao |
| `finalizacoes.meio_fio.armas` | maos_vazias |
| `finalizacoes.meio_fio.golpes` | 1,3 |
| `finalizacoes.meio_fio.fim` | 0,6 |
| `finalizacoes.meio_fio.parte` | cabeca |
| `finalizacoes.meio_fio.dano` | 8 |
| `finalizacoes.meio_fio.esmaga` | sim |
| `finalizacoes.meio_fio.ruido` | 9 |
| `finalizacoes.meio_fio.precisa` | meio_fio |
| `finalizacoes.meio_fio.peso` | 4 |
| `fogo.revolver` | capacidade 6, dano 58, projeteis 1, abre 0,24, fecha 0,034, tempo_mira 1,1, coice 0,55, alcance 38, som tiro, ruido 165, atravessa 0,45, entre 0,38, recarga_abre 0,9, recarga_um 0,85, recarga_fecha 0,5, sujeira 0,02, trava 0,15, falha 0,003, desgaste 0,003 e mais 7 |
| `fogo.pistola` | capacidade 8, dano 48, projeteis 1, abre 0,25, fecha 0,036, tempo_mira 0,95, coice 0,48, alcance 36, som tiro, ruido 150, atravessa 0,35, entre 0,26, recarga_abre 0,7, recarga_um 0,7, recarga_fecha 0,6, sujeira 0,032, trava 0,26, falha 0,004, desgaste 0,004 e mais 8 |
| `fogo.carabina` | capacidade 5, dano 92, projeteis 1, abre 0,3, fecha 0,014, tempo_mira 1,5, coice 0,8, alcance 60, som tiro, ruido 240, atravessa 0,7, entre 1,25, recarga_abre 0,8, recarga_um 0,95, recarga_fecha 0,6, sujeira 0,018, trava 0,1, falha 0,003, desgaste 0,003 e mais 8 |
| `fogo.fuzil` | capacidade 20, dano 84, projeteis 1, abre 0,3, fecha 0,02, tempo_mira 1,35, coice 0,42, alcance 62, som tiro, ruido 240, atravessa 0,62, entre 0,42, recarga_abre 1,3, recarga_um 0,2, recarga_fecha 0,7, sujeira 0,008, trava 0,22, falha 0,002, desgaste 0,0012 e mais 10 |
| `fogo.submetralhadora` | capacidade 25, dano 40, projeteis 1, abre 0,32, fecha 0,052, tempo_mira 0,85, coice 0,24, alcance 30, som tiro, ruido 150, atravessa 0,25, entre 0,32, recarga_abre 1,1, recarga_um 0,2, recarga_fecha 0,6, sujeira 0,011, trava 0,34, falha 0,004, desgaste 0,0014 e mais 10 |
| `fogo.escopeta_repeticao` | capacidade 6, dano 17, projeteis 9, abre 0,27, fecha 0,06, tempo_mira 0,9, coice 0,95, alcance 28, som tiro, ruido 215, atravessa 0, entre 0,7, recarga_abre 0,5, recarga_um 0,62, recarga_fecha 0,4, sujeira 0,025, trava 0,2, falha 0,004, desgaste 0,0035 e mais 8 |
| `fogo.pistola_pesada` | capacidade 12, dano 62, projeteis 1, abre 0,25, fecha 0,034, tempo_mira 1, coice 0,56, alcance 38, som tiro, ruido 170, atravessa 0,45, entre 0,3, recarga_abre 0,7, recarga_um 0,5, recarga_fecha 0,6, sujeira 0,024, trava 0,2, falha 0,003, desgaste 0,0035 e mais 8 |
| `fogo.fuzil_ferrolho` | capacidade 5, dano 140, projeteis 1, abre 0,36, fecha 0,007, tempo_mira 1,9, coice 0,95, alcance 85, som tiro, ruido 260, atravessa 0,85, entre 1,5, recarga_abre 0,8, recarga_um 0,9, recarga_fecha 0,6, sujeira 0,015, trava 0,08, falha 0,002, desgaste 0,0025 e mais 8 |
| `fogo.garrucha` | capacidade 2, dano 15, projeteis 8, abre 0,34, fecha 0,1, tempo_mira 0,95, coice 0,85, alcance 18, som tiro, ruido 180, atravessa 0, entre 0,5, recarga_abre 1,1, recarga_um 1,15, recarga_fecha 0,6, sujeira 0,045, trava 0,24, falha 0,008, desgaste 0,006 e mais 7 |
| `fogo.espingarda` | capacidade 2, dano 18, projeteis 9, abre 0,26, fecha 0,058, tempo_mira 0,85, coice 1, alcance 30, som tiro, ruido 215, atravessa 0, entre 0,45, recarga_abre 1, recarga_um 1,05, recarga_fecha 0,6, sujeira 0,03, trava 0,18, falha 0,004, desgaste 0,004, comp 1,1 e mais 6 |
| `fogo.arco_improvisado` | capacidade 1, dano 30, projeteis 1, abre 0,24, fecha 0,04, tempo_mira 1,15, coice 0,1, alcance 32, som golpe, ruido 5, atravessa 0, entre 0,4, recarga_abre 0,3, recarga_um 0,75, recarga_fecha 0,15, sujeira 0, trava 0, falha 0, desgaste 0,006, comp 1,2 e mais 6 |
| `fogo.lanca_chamas` | capacidade 24, dano 0, projeteis 1, abre 0,34, fecha 0,3, tempo_mira 0,6, coice 0,08, alcance 6,5, som fogo, ruido 45, atravessa 0, entre 0,2, recarga_abre 1,4, recarga_um 0,22, recarga_fecha 0,9, sujeira 0,004, trava 0, falha 0, desgaste 0,0015, comp 1,1 e mais 27 |
| `fogo.estilingue` | capacidade 1, dano 9, projeteis 1, abre 0,22, fecha 0,045, tempo_mira 0,9, coice 0,05, alcance 28, som golpe, ruido 3, atravessa 0, entre 0,3, recarga_abre 0,15, recarga_um 0,4, recarga_fecha 0,1, sujeira 0, trava 0, falha 0, desgaste 0,004, comp 0,25 e mais 6 |
| `armas.maos_vazias` | tipo contusao, dano 5, alcance 0,72, comp 0, arco 40, alvos 1, preparo 0,15, recuo 0,24, folego 0,026, empurra 0,16, derruba 0,05, decepa 0, esmaga 0, prende 0, desgaste 0, ruido 4, maos 0, objeto 0,3, finaliza maos, curta sim |
| `armas.facao` | tipo corte, dano 24, alcance 1,12, comp 0,6, arco 95, alvos 2, preparo 0,27, recuo 0,34, folego 0,044, empurra 0,14, derruba 0,08, decepa 0,62, esmaga 0, prende 0,05, desgaste 0,006, ruido 6, maos 1, objeto 0,7 |
| `armas.machado` | tipo corte, dano 44, alcance 1,22, comp 0,9, arco 70, alvos 2, preparo 0,56, recuo 0,6, folego 0,095, empurra 0,34, derruba 0,3, decepa 0,92, esmaga 0,2, prende 0,2, desgaste 0,005, ruido 11, maos 2, objeto 2,2 |
| `armas.machadinha` | tipo corte, dano 27, alcance 0,98, comp 0,4, arco 60, alvos 1, preparo 0,33, recuo 0,36, folego 0,055, empurra 0,2, derruba 0,16, decepa 0,58, esmaga 0,1, prende 0,13, desgaste 0,006, ruido 8, maos 1, objeto 1,5 |
| `armas.foice` | tipo corte, dano 36, alcance 1,45, comp 1,3, arco 130, alvos 3, preparo 0,46, recuo 0,58, folego 0,078, empurra 0,2, derruba 0,24, decepa 0,78, esmaga 0, prende 0,1, desgaste 0,006, ruido 8, maos 2, objeto 0,6 |
| `armas.enxada` | tipo corte, dano 31, alcance 1,48, comp 1,4, arco 70, alvos 2, preparo 0,52, recuo 0,56, folego 0,084, empurra 0,3, derruba 0,26, decepa 0,46, esmaga 0,15, prende 0,12, desgaste 0,008, ruido 9, maos 2, objeto 1,2, vira cabo_vassoura |
| `armas.serrote` | tipo corte, dano 12, alcance 0,95, comp 0,5, arco 50, alvos 1, preparo 0,3, recuo 0,36, folego 0,04, empurra 0,08, derruba 0,02, decepa 0,3, esmaga 0, prende 0,16, desgaste 0,012, ruido 7, maos 1, objeto 0,4 |
| `armas.caco_vidro` | tipo corte, dano 11, alcance 0,7, comp 0,12, arco 50, alvos 1, preparo 0,15, recuo 0,24, folego 0,022, empurra 0,04, derruba 0, decepa 0,04, esmaga 0, prende 0, desgaste 0,09, ruido 4, maos 1, objeto 0,1, curta sim, corta_mao 0,3 |
| `armas.faca_cozinha` | tipo perfura, dano 14, alcance 0,84, comp 0,25, arco 32, alvos 1, preparo 0,14, recuo 0,23, folego 0,022, empurra 0,04, derruba 0,02, decepa 0,05, esmaga 0, prende 0,09, desgaste 0,012, ruido 4, maos 1, objeto 0,2, curta sim |
| `armas.faca_improvisada` | tipo perfura, dano 12, alcance 0,8, comp 0,2, arco 32, alvos 1, preparo 0,15, recuo 0,24, folego 0,022, empurra 0,04, derruba 0,02, decepa 0,02, esmaga 0, prende 0,1, desgaste 0,035, ruido 4, maos 1, objeto 0,15, curta sim |
| `armas.cutelo` | tipo corte, dano 25, alcance 0,88, comp 0,3, arco 60, alvos 1, preparo 0,27, recuo 0,32, folego 0,044, empurra 0,14, derruba 0,1, decepa 0,6, esmaga 0,1, prende 0,1, desgaste 0,007, ruido 6, maos 1, objeto 0,8, curta sim |
| `armas.lanca_facao` | tipo corte, dano 28, alcance 1,7, comp 1,6, arco 85, alvos 2, preparo 0,44, recuo 0,5, folego 0,064, empurra 0,26, derruba 0,14, decepa 0,6, esmaga 0, prende 0,08, desgaste 0,012, ruido 7, maos 2, objeto 0,6, vira cabo_quebrado |
| `armas.machadinha_improvisada` | tipo corte, dano 24, alcance 0,96, comp 0,4, arco 60, alvos 1, preparo 0,35, recuo 0,38, folego 0,056, empurra 0,2, derruba 0,16, decepa 0,42, esmaga 0,1, prende 0,15, desgaste 0,024, ruido 8, maos 1, objeto 1,1, vira sarrafo |
| `armas.picareta` | tipo perfura, dano 46, alcance 1,28, comp 0,9, arco 48, alvos 1, preparo 0,7, recuo 0,72, folego 0,115, empurra 0,36, derruba 0,3, decepa 0, esmaga 0,4, prende 0,34, desgaste 0,005, ruido 12, maos 2, objeto 2,6 |
| `armas.forcado` | tipo perfura, dano 30, alcance 1,62, comp 1,5, arco 24, alvos 1, preparo 0,46, recuo 0,5, folego 0,066, empurra 0,36, derruba 0,2, decepa 0, esmaga 0, prende 0,16, desgaste 0,006, ruido 7, maos 2, objeto 0,5 |
| `armas.ancinho` | tipo perfura, dano 20, alcance 1,52, comp 1,4, arco 60, alvos 1, preparo 0,46, recuo 0,5, folego 0,06, empurra 0,3, derruba 0,24, decepa 0, esmaga 0, prende 0,2, desgaste 0,012, ruido 8, maos 2, objeto 0,4, vira cabo_vassoura |
| `armas.gancho_vergalhao` | tipo perfura, dano 26, alcance 1,1, comp 0,8, arco 55, alvos 1, preparo 0,35, recuo 0,4, folego 0,054, empurra 0,1, derruba 0,26, decepa 0, esmaga 0, prende 0,2, desgaste 0,0085, ruido 8, maos 1, objeto 0,9 |
| `armas.guarda_chuva` | tipo perfura, dano 10, alcance 1,15, comp 0,8, arco 26, alvos 1, preparo 0,24, recuo 0,3, folego 0,028, empurra 0,16, derruba 0,05, decepa 0, esmaga 0, prende 0,05, desgaste 0,06, ruido 5, maos 1, objeto 0,1 |
| `armas.peixeira` | tipo perfura, dano 19, alcance 0,92, comp 0,35, arco 36, alvos 1, preparo 0,17, recuo 0,26, folego 0,028, empurra 0,05, derruba 0,03, decepa 0,2, esmaga 0, prende 0,08, desgaste 0,006, ruido 4, maos 1, objeto 0,25, curta sim |
| `armas.tesoura` | tipo perfura, dano 10, alcance 0,74, comp 0,15, arco 28, alvos 1, preparo 0,14, recuo 0,24, folego 0,02, empurra 0,03, derruba 0,01, decepa 0, esmaga 0, prende 0,12, desgaste 0,018, ruido 4, maos 1, objeto 0,1, curta sim |
| `armas.chave_fenda` | tipo perfura, dano 12, alcance 0,76, comp 0,18, arco 26, alvos 1, preparo 0,14, recuo 0,24, folego 0,021, empurra 0,04, derruba 0,01, decepa 0, esmaga 0, prende 0,14, desgaste 0,01, ruido 4, maos 1, objeto 0,3, curta sim |
| `armas.gargalo` | tipo perfura, dano 15, alcance 0,8, comp 0,16, arco 42, alvos 1, preparo 0,14, recuo 0,22, folego 0,02, empurra 0,03, derruba 0,01, decepa 0, esmaga 0, prende 0,05, desgaste 0,3, ruido 4, maos 1, objeto 0,08, curta sim, vidro sim, corta_mao 0,14 |
| `armas.garrafa_quebrada` | tipo corte, dano 14, alcance 0,74, comp 0,18, arco 44, alvos 1, preparo 0,15, recuo 0,24, folego 0,022, empurra 0,04, derruba 0,01, decepa 0,05, esmaga 0, prende 0,03, desgaste 0,14, ruido 5, maos 1, objeto 0,1, curta sim, corta_mao 0,08 |
| `armas.cabo_quebrado` | tipo perfura, dano 13, alcance 1, comp 0,6, arco 28, alvos 1, preparo 0,2, recuo 0,28, folego 0,028, empurra 0,12, derruba 0,04, decepa 0, esmaga 0, prende 0,12, desgaste 0,05, ruido 5, maos 1, objeto 0,2 |
| `armas.lanca_improvisada` | tipo perfura, dano 25, alcance 1,78, comp 1,7, arco 20, alvos 1, preparo 0,38, recuo 0,44, folego 0,052, empurra 0,3, derruba 0,12, decepa 0, esmaga 0, prende 0,17, desgaste 0,02, ruido 5, maos 2, objeto 0,4, vira cabo_quebrado |
| `armas.taco_pregos` | tipo perfura, dano 30, alcance 1,18, comp 0,8, arco 85, alvos 2, preparo 0,4, recuo 0,44, folego 0,066, empurra 0,4, derruba 0,3, decepa 0,06, esmaga 0,25, prende 0,24, desgaste 0,011, ruido 9, maos 2, objeto 1, vira sarrafo |
| `armas.tabua_pregos` | tipo perfura, dano 21, alcance 1,1, comp 0,8, arco 70, alvos 1, preparo 0,38, recuo 0,42, folego 0,055, empurra 0,3, derruba 0,2, decepa 0, esmaga 0,1, prende 0,3, desgaste 0,034, ruido 9, maos 2, objeto 0,8, vira sarrafo |
| `armas.taco` | tipo contusao, dano 26, alcance 1,2, comp 0,8, arco 95, alvos 2, preparo 0,36, recuo 0,4, folego 0,06, empurra 0,55, derruba 0,38, decepa 0, esmaga 0,4, prende 0, desgaste 0,008, ruido 9, maos 2, objeto 1, vira sarrafo |
| `armas.pa` | tipo contusao, dano 30, alcance 1,48, comp 1,4, arco 90, alvos 3, preparo 0,5, recuo 0,56, folego 0,08, empurra 0,52, derruba 0,36, decepa 0,16, esmaga 0,35, prende 0, desgaste 0,006, ruido 12, maos 2, objeto 1,1 |
| `armas.marreta` | tipo contusao, dano 60, alcance 1,16, comp 0,9, arco 60, alvos 2, preparo 0,82, recuo 0,84, folego 0,15, empurra 0,95, derruba 0,72, decepa 0,1, esmaga 0,95, prende 0, desgaste 0,0045, ruido 15, maos 2, objeto 3,2 |
| `armas.pe_de_cabra` | tipo contusao, dano 28, alcance 1,05, comp 0,6, arco 75, alvos 2, preparo 0,38, recuo 0,42, folego 0,064, empurra 0,4, derruba 0,3, decepa 0, esmaga 0,45, prende 0, desgaste 0,0045, ruido 10, maos 1, objeto 1,9 |
| `armas.barra_ferro` | tipo contusao, dano 35, alcance 1,16, comp 0,85, arco 82, alvos 2, preparo 0,47, recuo 0,5, folego 0,082, empurra 0,5, derruba 0,38, decepa 0, esmaga 0,58, prende 0, desgaste 0,0045, ruido 11, maos 2, objeto 1,8 |
| `armas.clava_corrente` | tipo contusao, dano 33, alcance 1,36, comp 1,15, arco 125, alvos 3, preparo 0,5, recuo 0,56, folego 0,08, empurra 0,5, derruba 0,4, decepa 0, esmaga 0,42, prende 0, desgaste 0,008, ruido 13, maos 2, objeto 0,9, volta 0,3 |
| `armas.colher_pau` | tipo contusao, dano 5, alcance 0,8, comp 0,25, arco 55, alvos 1, preparo 0,18, recuo 0,24, folego 0,018, empurra 0,08, derruba 0,02, decepa 0, esmaga 0, prende 0, desgaste 0,05, ruido 5, maos 1, objeto 0,1, curta sim |
| `armas.cano_ferro` | tipo contusao, dano 30, alcance 1,12, comp 0,8, arco 80, alvos 2, preparo 0,42, recuo 0,46, folego 0,072, empurra 0,45, derruba 0,33, decepa 0, esmaga 0,5, prende 0, desgaste 0,0075, ruido 11, maos 1, objeto 1,4 |
| `armas.porrete` | tipo contusao, dano 22, alcance 0,98, comp 0,5, arco 75, alvos 1, preparo 0,3, recuo 0,35, folego 0,05, empurra 0,4, derruba 0,28, decepa 0, esmaga 0,32, prende 0, desgaste 0,012, ruido 8, maos 1, objeto 0,8 |
| `armas.cassetete` | tipo contusao, dano 20, alcance 0,98, comp 0,5, arco 70, alvos 1, preparo 0,24, recuo 0,3, folego 0,04, empurra 0,34, derruba 0,26, decepa 0, esmaga 0,22, prende 0, desgaste 0,0065, ruido 7, maos 1, objeto 0,5 |
| `armas.muleta` | tipo contusao, dano 18, alcance 1,2, comp 0,9, arco 80, alvos 2, preparo 0,34, recuo 0,38, folego 0,048, empurra 0,36, derruba 0,22, decepa 0, esmaga 0,16, prende 0, desgaste 0,02, ruido 9, maos 1, objeto 0,5 |
| `armas.frigideira` | tipo contusao, dano 19, alcance 0,86, comp 0,3, arco 58, alvos 1, preparo 0,3, recuo 0,34, folego 0,044, empurra 0,34, derruba 0,26, decepa 0, esmaga 0,32, prende 0, desgaste 0,009, ruido 22, maos 1, objeto 0,5 |
| `armas.chave_grifo` | tipo contusao, dano 25, alcance 0,96, comp 0,45, arco 62, alvos 1, preparo 0,36, recuo 0,4, folego 0,058, empurra 0,34, derruba 0,26, decepa 0, esmaga 0,42, prende 0, desgaste 0,006, ruido 9, maos 1, objeto 1,1 |
| `armas.martelo_improvisado` | tipo contusao, dano 23, alcance 0,96, comp 0,45, arco 55, alvos 1, preparo 0,34, recuo 0,38, folego 0,052, empurra 0,28, derruba 0,22, decepa 0, esmaga 0,42, prende 0, desgaste 0,022, ruido 8, maos 1, objeto 1, vira sarrafo |
| `armas.clava_concreto` | tipo contusao, dano 46, alcance 1,14, comp 0,9, arco 62, alvos 2, preparo 0,72, recuo 0,76, folego 0,125, empurra 0,8, derruba 0,6, decepa 0, esmaga 0,8, prende 0, desgaste 0,02, ruido 13, maos 2, objeto 2, vira vergalhao |
| `armas.bloco_concreto` | tipo contusao, dano 38, alcance 0,72, comp 0,2, arco 38, alvos 1, preparo 0,95, recuo 0,9, folego 0,17, empurra 0,7, derruba 0,6, decepa 0, esmaga 0,9, prende 0, desgaste 0,03, ruido 13, maos 2, objeto 1,4 |
| `armas.osso` | tipo contusao, dano 9, alcance 0,86, comp 0,35, arco 55, alvos 1, preparo 0,2, recuo 0,28, folego 0,026, empurra 0,14, derruba 0,06, decepa 0, esmaga 0,08, prende 0, desgaste 0,05, ruido 5, maos 1, objeto 0,2 |
| `armas.tocha` | tipo contusao, dano 12, alcance 1, comp 0,6, arco 75, alvos 2, preparo 0,28, recuo 0,33, folego 0,038, empurra 0,26, derruba 0,12, decepa 0, esmaga 0,08, prende 0, desgaste 0,03, ruido 7, maos 1, objeto 0,3 |
| `armas.esfregao` | tipo contusao, dano 12, alcance 1,4, comp 1,3, arco 85, alvos 2, preparo 0,27, recuo 0,31, folego 0,034, empurra 0,3, derruba 0,15, decepa 0, esmaga 0,02, prende 0, desgaste 0,035, ruido 7, maos 2, objeto 0,3, vira cabo_quebrado |
| `armas.vergalhao` | tipo contusao, dano 22, alcance 1,14, comp 0,9, arco 85, alvos 2, preparo 0,31, recuo 0,36, folego 0,05, empurra 0,28, derruba 0,2, decepa 0, esmaga 0,25, prende 0, desgaste 0,009, ruido 9, maos 1, objeto 0,8 |
| `armas.chave_roda` | tipo contusao, dano 24, alcance 0,94, comp 0,45, arco 65, alvos 1, preparo 0,34, recuo 0,38, folego 0,057, empurra 0,34, derruba 0,26, decepa 0, esmaga 0,42, prende 0, desgaste 0,006, ruido 9, maos 1, objeto 1 |
| `armas.chave_inglesa` | tipo contusao, dano 17, alcance 0,84, comp 0,3, arco 50, alvos 1, preparo 0,24, recuo 0,3, folego 0,038, empurra 0,2, derruba 0,15, decepa 0, esmaga 0,26, prende 0, desgaste 0,0065, ruido 7, maos 1, objeto 0,6 |
| `armas.martelo` | tipo contusao, dano 21, alcance 0,88, comp 0,3, arco 46, alvos 1, preparo 0,26, recuo 0,31, folego 0,043, empurra 0,2, derruba 0,18, decepa 0, esmaga 0,5, prende 0,02, desgaste 0,007, ruido 8, maos 1, objeto 1 |
| `armas.cabo_vassoura` | tipo contusao, dano 12, alcance 1,4, comp 1,3, arco 85, alvos 2, preparo 0,24, recuo 0,28, folego 0,03, empurra 0,36, derruba 0,2, decepa 0, esmaga 0,02, prende 0, desgaste 0,035, ruido 6, maos 2, objeto 0,3, vira cabo_quebrado |
| `armas.panela_pressao` | tipo contusao, dano 22, alcance 0,86, comp 0,3, arco 60, alvos 1, preparo 0,42, recuo 0,46, folego 0,068, empurra 0,45, derruba 0,34, decepa 0, esmaga 0,4, prende 0, desgaste 0,009, ruido 22, maos 1, objeto 0,6 |
| `armas.panela` | tipo contusao, dano 12, alcance 0,84, comp 0,3, arco 55, alvos 1, preparo 0,26, recuo 0,31, folego 0,036, empurra 0,22, derruba 0,14, decepa 0, esmaga 0,12, prende 0, desgaste 0,02, ruido 20, maos 1, objeto 0,3 |
| `armas.violao` | tipo contusao, dano 17, alcance 1,1, comp 0,9, arco 85, alvos 2, preparo 0,4, recuo 0,44, folego 0,056, empurra 0,4, derruba 0,3, decepa 0, esmaga 0,08, prende 0, desgaste 0,42, ruido 26, maos 2, objeto 0,3, vira sarrafo |
| `armas.tijolo` | tipo contusao, dano 19, alcance 0,76, comp 0,1, arco 40, alvos 1, preparo 0,3, recuo 0,36, folego 0,046, empurra 0,2, derruba 0,18, decepa 0, esmaga 0,4, prende 0, desgaste 0,05, ruido 8, maos 1, objeto 0,9, curta sim |
| `armas.pedra` | tipo contusao, dano 13, alcance 0,74, comp 0,08, arco 38, alvos 1, preparo 0,2, recuo 0,28, folego 0,03, empurra 0,14, derruba 0,1, decepa 0, esmaga 0,28, prende 0, desgaste 0, ruido 6, maos 1, objeto 0,5, curta sim |
| `armas.garrafa_vidro` | tipo contusao, dano 13, alcance 0,82, comp 0,25, arco 50, alvos 1, preparo 0,2, recuo 0,28, folego 0,03, empurra 0,12, derruba 0,16, decepa 0, esmaga 0,1, prende 0, desgaste 0,75, ruido 18, maos 1, objeto 0,2, vira garrafa_quebrada, vidro sim |
| `armas.sarrafo` | tipo contusao, dano 15, alcance 1,1, comp 0,8, arco 80, alvos 2, preparo 0,3, recuo 0,34, folego 0,042, empurra 0,3, derruba 0,18, decepa 0, esmaga 0,12, prende 0, desgaste 0,04, ruido 8, maos 1, objeto 0,5 |
| `armas.tabua` | tipo contusao, dano 15, alcance 1,15, comp 1, arco 80, alvos 2, preparo 0,42, recuo 0,46, folego 0,056, empurra 0,42, derruba 0,26, decepa 0, esmaga 0,12, prende 0, desgaste 0,05, ruido 10, maos 2, objeto 0,6, vira sarrafo |
| `armas.revolver` | tipo contusao, dano 13, alcance 0,78, comp 0,2, arco 42, alvos 1, preparo 0,2, recuo 0,3, folego 0,03, empurra 0,12, derruba 0,1, decepa 0, esmaga 0,2, prende 0, desgaste 0,006, ruido 6, maos 1, objeto 0,4, curta sim, tiro sim |
| `armas.pistola` | tipo contusao, dano 13, alcance 0,77, comp 0,18, arco 42, alvos 1, preparo 0,2, recuo 0,3, folego 0,03, empurra 0,12, derruba 0,1, decepa 0, esmaga 0,18, prende 0, desgaste 0,007, ruido 6, maos 1, objeto 0,4, curta sim, tiro sim |
| `armas.carabina` | tipo contusao, dano 25, alcance 1,1, comp 0,95, arco 50, alvos 1, preparo 0,42, recuo 0,46, folego 0,062, empurra 0,5, derruba 0,33, decepa 0, esmaga 0,36, prende 0, desgaste 0,008, ruido 8, maos 2, objeto 0,9, tiro sim |
| `armas.fuzil` | tipo contusao, dano 24, alcance 1,05, comp 0,85, arco 50, alvos 1, preparo 0,42, recuo 0,46, folego 0,062, empurra 0,5, derruba 0,33, decepa 0, esmaga 0,36, prende 0, desgaste 0,008, ruido 8, maos 2, objeto 0,9, tiro sim |
| `armas.submetralhadora` | tipo contusao, dano 18, alcance 0,92, comp 0,5, arco 50, alvos 1, preparo 0,32, recuo 0,38, folego 0,045, empurra 0,35, derruba 0,22, decepa 0, esmaga 0,25, prende 0, desgaste 0,008, ruido 8, maos 2, objeto 0,9, tiro sim |
| `armas.escopeta_repeticao` | tipo contusao, dano 25, alcance 1,1, comp 0,95, arco 50, alvos 1, preparo 0,42, recuo 0,46, folego 0,062, empurra 0,5, derruba 0,33, decepa 0, esmaga 0,36, prende 0, desgaste 0,008, ruido 8, maos 2, objeto 0,9, tiro sim |
| `armas.pistola_pesada` | tipo contusao, dano 14, alcance 0,78, comp 0,2, arco 42, alvos 1, preparo 0,2, recuo 0,3, folego 0,03, empurra 0,13, derruba 0,11, decepa 0, esmaga 0,2, prende 0, desgaste 0,007, ruido 6, maos 1, objeto 0,4, curta sim, tiro sim |
| `armas.fuzil_ferrolho` | tipo contusao, dano 27, alcance 1,15, comp 1,05, arco 50, alvos 1, preparo 0,46, recuo 0,5, folego 0,068, empurra 0,5, derruba 0,33, decepa 0, esmaga 0,36, prende 0, desgaste 0,008, ruido 8, maos 2, objeto 0,9, tiro sim |
| `armas.faca_combate` | tipo corte, dano 21, alcance 0,86, comp 0,3, arco 60, alvos 1, preparo 0,16, recuo 0,24, folego 0,028, empurra 0,05, derruba 0,03, decepa 0,18, esmaga 0, prende 0,05, desgaste 0,004, ruido 4, maos 1, objeto 0,35, curta sim |
| `armas.arma_choque` | tipo contusao, dano 7, alcance 0,76, comp 0,16, arco 42, alvos 1, preparo 0,18, recuo 0,28, folego 0,022, empurra 0,08, derruba 0,04, decepa 0, esmaga 0,05, prende 0, desgaste 0,012, ruido 5, maos 1, objeto 0,2, curta sim |
| `armas.spray_pimenta` | tipo contusao, dano 5, alcance 0,74, comp 0,12, arco 42, alvos 1, preparo 0,17, recuo 0,26, folego 0,02, empurra 0,06, derruba 0,02, decepa 0, esmaga 0,02, prende 0, desgaste 0,014, ruido 5, maos 1, objeto 0,15, curta sim |
| `armas.garrucha` | tipo contusao, dano 15, alcance 0,82, comp 0,3, arco 44, alvos 1, preparo 0,24, recuo 0,32, folego 0,034, empurra 0,16, derruba 0,12, decepa 0, esmaga 0,24, prende 0, desgaste 0,006, ruido 6, maos 1, objeto 0,4, tiro sim |
| `armas.espingarda` | tipo contusao, dano 24, alcance 1,08, comp 0,9, arco 50, alvos 1, preparo 0,4, recuo 0,44, folego 0,06, empurra 0,5, derruba 0,32, decepa 0, esmaga 0,36, prende 0, desgaste 0,008, ruido 8, maos 2, objeto 0,9, tiro sim |
| `armas.arco_improvisado` | tipo contusao, dano 8, alcance 1,1, comp 1, arco 60, alvos 1, preparo 0,3, recuo 0,36, folego 0,03, empurra 0,14, derruba 0,05, decepa 0, esmaga 0, prende 0, desgaste 0,05, ruido 5, maos 2, objeto 0,2, tiro sim |
| `armas.lanca_chamas` | tipo contusao, dano 15, alcance 1,1, comp 1, arco 50, alvos 1, preparo 0,5, recuo 0,55, folego 0,08, empurra 0,34, derruba 0,18, decepa 0, esmaga 0,2, prende 0, desgaste 0,02, ruido 9, maos 2, objeto 0,6, tiro sim |
| `armas.estilingue` | tipo contusao, dano 5, alcance 0,72, comp 0, arco 40, alvos 1, preparo 0,15, recuo 0,24, folego 0,026, empurra 0,16, derruba 0,05, decepa 0, esmaga 0, prende 0, desgaste 0,01, ruido 4, maos 1, objeto 0,3, tiro sim, curta sim |

</details>

## cordao



O CORDAO: o gas verde em volta da regiao. linha = onde o ar mata (folga 0), sempre a pelo menos recuo_m do fim do mapa, para o fim nunca aparecer na tela; ondula e segue vale e estrada. faixa = o aviso antes da linha. dose = quanto o ar da faixa pesa. fases = de 0 a 1 de intoxicacao. fim = depois da linha: linha_s segundos ate cair, com mascara_s a mais so para a melhor mascara. Medido em tools/medir-cordao.mjs; a conta do recuo esta em docs/construcao/ESTADO_CORDAO.md.

<details><summary>34 números em <code>balance/cordao.json</code></summary>

| Nome | Valor |
|---|---|
| `linha.recuo_m` | 225 |
| `linha.canto_m` | 540 |
| `linha.ondas` | 1150; 74; 430; 34; 165; 18; 64; 8 |
| `linha.vale_m` | 20 |
| `linha.via_m` | 16 |
| `linha.via_larga_m` | 34 |
| `linha.fim_da_casa_m` | 40 |
| `faixa` | gas_m 112, aviso_m 250, vista_m 420, nasce_m 150 |
| `dose` | expoente 1,15, encher_s 34, corre 1,2, carro 0,75, limpa_s 75, mascara 0,9, pano_molhado 0,2, molhado_de 0,3, gasta_s 420, cai_s 4,5 |
| `fases` | 0,03; 0,13; 0,3; 0,48; 0,66; 0,84 |
| `corpo` | velocidade 0,42, visao 0,55, equilibrio 0,6, percepcao 0,4, reacao 0,4, corre_ate 0,6, balanco_m_s 0,7, joelho_s 1,7, joelho_cada_s 7 |
| `fim` | linha_s 3, mascara_s 3, volta_s 7, pesa 0,62, tropeca_em 0,42, minimo 0,6, sobe_m 27 |
| `tosse.cada_s` | 9; 3,2 |
| `tosse.alcance_m` | 9; 26 |
| `tosse.sequela_cada_s` | 26; 60 |
| `tosse.sequela_alcance_m` | 17 |
| `sequela` | de 0,28, horas 5, folego 0,35 |
| `carro.engasga_em` | 0,3 |
| `carro.engasga_cada_s` | 1,4; 3,6 |
| `carro.trava_g` | 0,36; 0,95 |
| `carro.trava_s` | 3 |
| `carro.barco_freia` | 0,55 |
| `outros.gente_para_m` | 95 |
| `outros.gente_fala_min` | 25 |
| `outros.bicho_foge_m` | 70 |
| `outros.sereno_muda_s` | 14 |
| `outros.sai_cada_s` | 55; 150 |
| `outros.sai_longe_m` | 30; 52 |
| `outros.sai_max` | 3 |
| `outros.sai_quantos` | 1; 2 |
| `radio` | descanso_min 14, chance_min 0,16 |
| `mapa` | bloco_m 256, ve_m 330 |
| `antigo` | casa_m 34, pessoa_m 46 |
| `recuos` | id norte_do_eixo, pontos 700; 456; 862; 462, r 70; id quartel_divisa, pontos 651; 408; 755; 452, r 60; id abrigo_nove, pontos 440; 545; 440; 800, r 60; id povo_da_vereda, x 566, z 1606, r 90; id ruina_fazenda, x 470, z 2616, r 50; id poco_alto, pontos 1400; 452; 1880; 452, r 60; id estrada_do_sul, pontos 676; 7640; 880; 7780; 1080; 7836; 1264; 7848; 1540; 7848; 1980; 7853; 2440; 7844; 2620; 7806; 2800; 7740, r 30 |

</details>

## Corpo

Sono, fome, sede, calor, fôlego, dor e vícios. É o que mais muda o dia a dia.

<details><summary>473 números em <code>balance/corpo.json</code></summary>

| Nome | Valor |
|---|---|
| `sono.tau_acordado_h` | 18,2 |
| `sono.tau_dormindo_h` | 4,2 |
| `sono.peso_circadiano` | 0,12 |
| `sono.pico_h` | 4 |
| `sono.s_inicial` | 0,093 |
| `sono.niveis` | 62; 72; 82; 92 |
| `sono.qualidade` | 0,3; 1,2 |
| `sono.base` | chao 0,5, banco_carro 0,6, papelao 0,65, esteira 0,65, sofa 0,75, rede 0,85, colchao 0,9, cama 1 |
| `sono.estado_do_movel` | novo 1, gasto 0,96, podre 0,86 |
| `sono.fator` | temperatura 0,95; 0,75, pernilongo 0,8, ruido 0,9; 0,6, dor 0,95; 0,6, fome_sede 0,8, estresse 0,95; 0,7, molhado 0,75, cafeina 0,85, alcool 0,8, trancado 1,05, vigia 1,1, cadaver 0,9, claro 0,95, pesadelo 0,9, cochilo 0,92, goteira 0,85, ar 0,8 |
| `sono.de_quanto.temperatura` | 0,22 |
| `sono.de_quanto.ruido` | 0,12; 0,7 |
| `sono.de_quanto.dor` | 0,08; 0,7 |
| `sono.de_quanto.nivel_fome_sede` | 3 |
| `sono.de_quanto.estresse` | 0,55; 1 |
| `sono.de_quanto.molhado` | 0,3 |
| `sono.de_quanto.cafeina_h` | 6 |
| `sono.de_quanto.alcool` | 0,22 |
| `sono.de_quanto.pernilongo` | 0,35 |
| `sono.de_quanto.claro` | 0,6 |
| `sono.de_quanto.cadaver_m` | 4 |
| `sono.de_quanto.goteira_molha` | 0,012 |
| `sono.de_quanto.molhado_ja_e_frio` | 0,18 |
| `sono.avaliar_cada_min` | 5 |
| `sono.ciclo_min` | 90 |
| `sono.peso_profundo` | 1; 0,8; 0,45; 0,22; 0,1 |
| `sono.sonho_de` | 0,9; 0,84; 0,78; 0,72; 0,68 |
| `sono.acordar_s` | 0,095 |
| `sono.acordar_luz` | 0,25 |
| `sono.acordar_c` | 0,7 |
| `sono.minimo_natural_min` | 25 |
| `sono.maximo_h` | 14 |
| `sono.adormecer` | min 11, amplitude 5, centro 34, escala 6, teto 240, estresse 1,1, panico 2, dor 0,9, cafeina 0,8, alcool 0,55, cha 0,75, ruido 0,8, desconforto 0,5, cochilo_longo 1,45, abstinencia 0,7, susto_min 12, apaga 0,6, apaga_de 48; 92, cansaco_vence 66; 90 |
| `sono.sem_sono` | 22 |
| `sono.despertar` | limiar_leve 0,1, limiar_base 0,16, limiar_profundo 0,52, faixa 0,36, traco 0,9, alcool 0,12, desmaio 0,22, exaustao 0,08, leveza 0,16, leveza_some_min 14, ruido_soma 0,5, ruido_some_min 40, alarme_forca 0,85, alarme_toques 4, alarme_cada_min 1 e mais 16 |
| `sono.inercia.min` | 5; 20 |
| `sono.inercia.profundo` | 0,65 |
| `sono.inercia.pressao` | 0,35 |
| `sono.inercia.natural` | 0,5 |
| `sono.inercia.susto` | 0,6 |
| `sono.inercia.forca` | 0,3; 1 |
| `sono.cochilo` | ate_min 35, de_min 15, alivio 7, alivio_min 150, longo_min 60, depois_das_h 14, noite_h 20, curto_min 60, pega 0,3 |
| `sono.relogio` | adapta_h_por_noite 0,8, minimo_h 4, meio_do_sono_h 3,5 |
| `sono.pesadelo.base` | 0,04 |
| `sono.pesadelo.trauma` | 0,5 |
| `sono.pesadelo.max` | 0,6 |
| `sono.pesadelo.acorda` | 0,6 |
| `sono.pesadelo.grita` | 0,3 |
| `sono.pesadelo.grito_alcance` | 16 |
| `sono.pesadelo.panico` | 0,35 |
| `sono.pesadelo.estresse` | 0,05 |
| `sono.pesadelo.gasta` | 0,86 |
| `sono.pesadelo.meia_vida_dias` | 9 |
| `sono.pesadelo.max_traumas` | 8 |
| `sono.pesadelo.por_noite` | 2 |
| `sono.pesadelo.mente` | 0,9 |
| `sono.trauma_peso` | agarrao 0,35, ferida 0,3, morte_perto 0,6, matei 0,75, carne 0,18, queda 0,2, fogo 0,3, fome 0,25, cadaver 0,12, fumaca 0,3, explosao 0,3, sozinho 0,12 |
| `sono.sonambulo` | raio 16, porta 0,75, ciclos 2, passos_min 8 |
| `sono.ronco` | base 0,02, por_massa 0,5, alcool 0,35, cada_min 4, de 0,12 |
| `sono.costas` | abaixo_de 0,72, por_hora 0,055, dorme_h 2,5 |
| `sono.pescoco` | capacete 0,5, mochila 0,38, sentado 0,35, dorme_h 1,5 |
| `sono.exaustao.micro_por_min` | 0,04 |
| `sono.exaustao.micro_s` | 0,9; 3,2 |
| `sono.exaustao.alucina_por_min` | 0,02 |
| `sono.exaustao.desmaia_de` | 93,2 |
| `sono.exaustao.desmaia_por_min` | 0,0022 |
| `sono.exaustao.desmaio_min` | 35; 110 |
| `sono.exaustao.aviso_min` | 45 |
| `sono.exaustao.vulto_s` | 1,2; 3 |
| `sono.exaustao.vulto_m` | 7; 15 |
| `sono.vigia` | acorda_m 12 |
| `sono.deitado` | cama_solteiro 0,56, cama_casal 0,56, beliche 0,62, colchao 0,2, rede 0,5, sofa 0,46, poltrona 0,44, maca 0,86, banco_praca 0,46, barraca_campanha 0,12, papelao 0,04, esteira 0,04 |
| `sono.assento.cama_solteiro` | 0,5 |
| `sono.assento.cama_casal` | 0,5 |
| `sono.assento.colchao` | 0,2 |
| `sono.assento.rede` | 0,5 |
| `sono.assento.sofa` | 0,42 |
| `sono.assento.poltrona` | 0,42 |
| `sono.assento.banco_praca` | 0,44 |
| `sono.assento.cadeira` | 0,45 |
| `sono.assento.cadeira_plastico` | 0,43 |
| `sono.assento.carteira_escolar` | 0,43 |
| `sono.assento.banco_igreja` | 0,44 |
| `sono.assento.placa_onibus` | 0,45 |
| `sono.assento.tronco` | 0,4 |
| `sono.seguranca_celulas` | 900 |
| `sono.galo.horas` | 4,4; 6 |
| `sono.galo.cada_min` | 12 |
| `sono.galo.tem` | 0,4 |
| `sono.galo.dist` | 30; 60 |
| `sono.galo.some_dia` | 45 |
| `sono.susto.forca` | 0,8 |
| `sono.susto.min` | 15; 90 |
| `sono.insonia.estresse_de` | 0,45 |
| `sono.insonia.estresse` | 0,5 |
| `sono.insonia.traco_de` | 0,3 |
| `sono.insonia.traco` | 0,35 |
| `sono.insonia.madrugada_min` | 180 |
| `sono.insonia.exausto_de` | 0,8 |
| `sono.insonia.estica_min` | 75; 190 |
| `sono.insonia.reclama_min` | 40; 60 |
| `sono.insonia.sem_traco` | 0,45 |
| `sono.limite_cochilo` | 0,62 |
| `sono.longe_m` | 2,4 |
| `sono.seguranca.fechado` | 0,62 |
| `sono.seguranca.aberto` | 0,3 |
| `sono.seguranca.ceu` | -0,12 |
| `sono.seguranca.rua` | 0,12 |
| `sono.seguranca.trancado` | 0,16 |
| `sono.seguranca.barricado` | 0,12 |
| `sono.seguranca.janela` | -0,14 |
| `sono.seguranca.vigia` | 0,14 |
| `sono.seguranca.ameaca` | -0,3 |
| `sono.seguranca.visto` | -0,35 |
| `sono.seguranca.cadaver` | -0,04 |
| `sono.seguranca.fogo` | -0,12 |
| `sono.seguranca.alto` | 0,12 |
| `sono.seguranca.veiculo` | 0,5 |
| `sono.seguranca.visto_m` | 40 |
| `sono.seguranca.ameaca_min` | 240 |
| `sono.nota_conforto` | 0,42; 0,58; 0,74; 0,9 |
| `sono.nota_seguranca` | 0,2; 0,4; 0,6; 0,82 |
| `sono.nota_tempo` | 8; 20; 45 |
| `sono.bebado_dorme` | 0,35 |
| `descanso` | folego 1,5, musculo 1,8, estresse_min 0,0012, alivio_apos_min 4, fogo_m 4, fogo_tristeza_min 0,0012, minutos 30 |
| `calor.pele` | 34 |
| `calor.met_w` | 58,2 |
| `calor.aproveita` | 0,78 |
| `calor.ar_clo` | 0,7 |
| `calor.vento_ar` | 3 |
| `calor.clo_base` | 0,12 |
| `calor.clo_roupa` | 2,9 |
| `calor.capuz_calor` | 0,035 |
| `calor.capuz_baixo` | 0,7 |
| `calor.capuz_tapa` | 0,9 |
| `calor.clo_coberta` | 4,5 |
| `calor.molhada_perde` | 0,72 |
| `calor.parte` | cabeca 0,1, rosto 0,02, tronco 0,26, casaco 0,24, pernas 0,28, pes 0,07, maos 0,05 |
| `calor.sol_w` | 85 |
| `calor.sombra` | 0,45 |
| `calor.evapora_w` | 55 |
| `calor.suor_w_por_kpa` | 45 |
| `calor.abafado` | 12 |
| `calor.abafado_de` | 25; 0,5 |
| `calor.treme_w` | 105 |
| `calor.aperta_w` | 24 |
| `calor.aquece_por_min` | 0,00018 |
| `calor.esfria_por_min` | 0,00012 |
| `calor.volta_min` | 0,022 |
| `calor.sente_w` | frio 170, calor 230, deitado 60 |
| `calor.fogo_m` | 4,5 |
| `calor.copa_m` | 2,7 |
| `calor.copa` | mangueira 0,18, arvore_copa 0,25, ipe 0,45, pequizeiro 0,4, arvore_cerrado 0,55, arvore_mangue 0,4, coqueiro 0,6, bananeira 0,55 |
| `calor.fogo_w` | fogueira 170, tambor_fogo 150, tocha_fincada 18, braseiro 120, churrasqueira 95, fogao_lenha 90, fogao 28, fogareiro 22, vela_acesa 2, lampiao 4 |
| `calor.incendio_w` | 260 |
| `calor.ventilador` | 0,35 |
| `calor.ventilador_m` | 4 |
| `calor.dentro_vento` | 0,05 |
| `calor.seca_min` | 0,0042 |
| `calor.seca_vento` | 2 |
| `calor.seca_fogo` | 3 |
| `calor.chuva_min` | 0,065 |
| `calor.pele_seca` | 4 |
| `calor.niveis_frio` | 35,9; 35,2; 34,2 |
| `calor.niveis_calor` | 38; 38,8; 39,8 |
| `calor.morre_frio` | 29 |
| `calor.morre_calor` | 42,2 |
| `calor.febre_soma` | 1 |
| `calor.sente` | 0,22; 0,5 |
| `calor.desloca` | 0,55 |
| `calor.kcal_por_w` | 0,008 |
| `calor.suor_na_pele` | 0,6 |
| `calor.agua` | rasa 0,12, funda 0,5 |
| `calor.suor_alivia` | 0,8 |
| `calor.suor_ref` | 120 |
| `calor.clo_chao` | 0,14 |
| `calor.clo_colchao` | 0,24 |
| `energia.imc` | 22,5 |
| `energia.kcal_por_kg` | 7700 |
| `energia.kcal_por_kg_magro` | 4300 |
| `energia.escada_kcal` | 0,012 |
| `energia.reserva_max` | 2100 |
| `energia.reserva_inicial` | 1800 |
| `energia.met` | dormindo 0,92, deitado 1, sentado 1,1, parado 1,3, agachado 1,5, agachar 2,6, andar 2,8, correr 6,2, dirigindo 1,7, mexer 1,9, trabalho 4,2 |
| `energia.pose_trabalho` | pregar; cavar; varrer; carregar |
| `energia.carga_met` | 0,45 |
| `energia.fome.vazio` | 0,18 |
| `energia.fome.reserva` | 0,54 |
| `energia.fome.falta` | 0,28 |
| `energia.fome.falta_kcal` | 8500 |
| `energia.fome.falta_curva` | 0,7 |
| `energia.fome.agua_engana` | 0,12 |
| `energia.fome.niveis` | 0,3; 0,46; 0,8; 0,93 |
| `energia.magro` | 0,92; 0,72 |
| `energia.morre_peso` | 0,7 |
| `energia.engorda_max` | 1,35 |
| `estomago` | cheio_l 1,25, max_l 1,75, vomita_l 1,95, solido_min 0,0072, gordura_atrasa 0,45, liquido_min 0,042, nada_fome_l 0,45, cru_aproveita 0,35, refeicao_min 45, refeicoes_guardadas 16 |
| `nutricao.por_dia` | p_kg 0,85, g 55, c 280, fibra 22, micro 1 |
| `nutricao.tau_dias` | p 3, g 4, c 1,5, fibra 2, micro 6 |
| `nutricao.fracao_kcal.base` | 0,1; 0,82; 0,08; 7; 0,12 |
| `nutricao.fracao_kcal.proteina` | 0,45; 0,05; 0,5; 0; 0,3 |
| `nutricao.fracao_kcal.carne` | 0,45; 0; 0,55; 0; 0,25 |
| `nutricao.fracao_kcal.peixe` | 0,7; 0; 0,3; 0; 0,45 |
| `nutricao.fracao_kcal.legume` | 0,14; 0,8; 0,06; 30; 3,2 |
| `nutricao.fracao_kcal.fruta` | 0,05; 0,9; 0,05; 22; 3,4 |
| `nutricao.fracao_kcal.doce` | 0,02; 0,9; 0,08; 2; 0,05 |
| `nutricao.fracao_kcal.gordura` | 0,08; 0,02; 0,9; 0; 0,1 |
| `nutricao.fracao_kcal.prato` | 0,18; 0,56; 0,26; 8; 0,7 |
| `nutricao.fracao_kcal.tempero` | 0,1; 0,8; 0,1; 10; 2 |
| `nutricao.fracao_kcal.alcool` | 0; 0,12; 0; 0; 0 |
| `nutricao.fracao_kcal.podre` | 0,15; 0,7; 0,15; 2; 0 |
| `nutricao.fracao_kcal.padrao` | 0,12; 0,66; 0,22; 4; 0,2 |
| `nutricao.por_item` | feijao_cru_1kg 0,25; 0,7; 0,05; 45; 0,6, arroz_feijao 0,16; 0,68; 0,16; 18; 0,7, feijoada 0,24; 0,32; 0,44; 14; 0,7, feijoada_lata 0,24; 0,34; 0,42; 14; 0,5, couve 0,3; 0,6; 0,1; 60; 9, laranja 0,07; 0,9; 0,03; 26; 7, manga 0,04; 0,92; 0,04; 14; 4,5 e mais 19 |
| `nutricao.falta` | p 0,55, micro 0,5, fibra 0,35 |
| `nutricao.monotonia` | horas 72, peso 0,78, enjoa 4, piso -0,6 |
| `nutricao.prazer` | tristeza 0,008, estresse 0,009, tedio 0,012, quente 0,8, quente_de 45, frio_soma 1,2, afeto 5, sentado 0,5, mesa 0,7, fome 1,2, max 9 |
| `nutricao.afeto_por_origem.norte` | peixe_assado; farinha_mandioca; tapioca |
| `nutricao.afeto_por_origem.nordeste` | cuscuz; tapioca; carne_seca; canjica |
| `nutricao.afeto_por_origem.centro_oeste` | galinhada; pequi; arroz_feijao |
| `nutricao.afeto_por_origem.sudeste` | pao_queijo; feijoada; cafe_coado |
| `nutricao.afeto_por_origem.sul` | caldo_mandioca; carne_assada; sopa |
| `nutricao.afeto_por_origem.qualquer` | arroz_feijao; canjica; goiabada; pao_frances; farofa; sopa; caldo_mandioca |
| `risco_comida.podre_de` | 0,35 |
| `risco_comida.podre_chance` | 0,85 |
| `risco_comida.cru` | carne 0,35, peixe 0,28, ovo 0,12 |
| `risco_comida.toxico` | 0,95 |
| `risco_comida.contaminada` | 0,8 |
| `risco_comida.agua` | turva 0,3, crua 0,1, por_litro 1, quimica 0,75 |
| `sede.litros_dia` | 2,3 |
| `sede.ar_seco` | 0,42; 0,12 |
| `sede.ar_seco_soma` | 0,35 |
| `sede.febre_por_grau` | 0,13 |
| `sede.suor_l_por_w` | 0,000044 |
| `sede.agua_da_comida` | 0,55 |
| `sede.niveis` | 0,55; 1,3; 2,7; 4,6 |
| `sede.morre_l` | 8,2 |
| `sede.sobra_l` | -0,35 |
| `sede.salgada` | 1,4 |
| `sede.sal_da_comida` | 0,9 |
| `sede.desmaia_l` | 6,2 |
| `folego.taxa` | correr 0,04, agachar 0,006, andar -0,018, parado -0,048, agachado -0,042 |
| `folego.sobe_m` | 0,034 |
| `folego.desce_m` | 0,006 |
| `folego.sobe_espera_s` | 0,8 |
| `folego.niveis` | 0,4; 0,62; 0,82; 0,985 |
| `folego.avisa_de` | 0,82 |
| `folego.ofega_s` | 7 |
| `folego.volta_em` | 0,22 |
| `folego.corrida_nivel` | 0,03 |
| `folego.condicao` | 0,2 |
| `folego.carga` | 0,9 |
| `folego.calor` | 0,5 |
| `folego.sono` | 0,35 |
| `folego.fome` | 0,3 |
| `folego.minimo_ganho` | 0,35 |
| `folego.carga_andar` | 0,1 |
| `condicao` | inicial 0,35, sobe_min 0,00028, desce_dia 0,012, max 1 |
| `musculo.desce_dor_pescoco_h` | 22 |
| `musculo.desce_dor_dente_h` | 90 |
| `musculo.desce_colica_h` | 3 |
| `musculo.dorme_ajuda` | 1,35 |
| `musculo.corre_por_min` | 1 |
| `musculo.anda_por_min` | 0,02 |
| `musculo.folga_condicao` | 0,6 |
| `musculo.livre_dia` | pernas 14, bracos 9, costas 10 |
| `musculo.por_unidade` | 0,011 |
| `musculo.vira_dor_h` | 12 |
| `musculo.some_h` | 26 |
| `musculo.carga_de` | 0,6 |
| `musculo.carga_por_min` | 0,045 |
| `musculo.braco_por_folego` | 5,5 |
| `musculo.escada_por_m` | 0,05 |
| `musculo.max` | 0,85 |
| `musculo.niveis` | 0,12; 0,3; 0,5; 0,72 |
| `musculo.quanto_doi` | 1,6 |
| `carga.niveis` | 0,7; 0,9; 1,02; 1,3 |
| `carga.de` | 0,55 |
| `carga.torto_kg` | 4 |
| `carga.torto_soma` | 0,35 |
| `efeitos.fome` | velocidade 0,12, forca 0,3, mira 0,12, acao 0,14, recuperar 0,35, cicatrizar 0,4, imunidade 0,35, capricho 0,15, aprender 0,25 |
| `efeitos.magreza` | velocidade 0,18, forca 0,42, recuperar 0,3, cicatrizar 0,45, imunidade 0,5 |
| `efeitos.sede` | velocidade 0,18, forca 0,24, mira 0,18, percepcao 0,18, acao 0,2, recuperar 0,45, reacao 0,2, capricho 0,2, equilibrio 0,2, aprender 0,3 |
| `efeitos.sono_leve` | leitura 0,25, aprender 0,2 |
| `efeitos.sono.velocidade` | 0,1 |
| `efeitos.sono.forca` | 0,12 |
| `efeitos.sono.mira` | 0,34 |
| `efeitos.sono.percepcao` | 0,25 |
| `efeitos.sono.acao` | 0,2 |
| `efeitos.sono.recuperar` | 0,45 |
| `efeitos.sono.reacao` | 0,35 |
| `efeitos.sono.leitura` | 0,45 |
| `efeitos.sono.capricho` | 0,4 |
| `efeitos.sono.aprender` | 0,55 |
| `efeitos.sono.equilibrio` | 0,25 |
| `efeitos.sono.imunidade` | 0,25 |
| `efeitos.sono.cicatrizar` | 0,2 |
| `efeitos.sono_grave` | visao 0,45, percepcao 0,15, reacao 0,25, acao 0,1 |
| `efeitos.inercia` | velocidade 0,2, mira 0,4, percepcao 0,35, acao 0,3, reacao 0,45, visao 0,2, leitura 0,4, capricho 0,3, equilibrio 0,3 |
| `efeitos.carga` | velocidade 0,42, recuperar 0,3, equilibrio 0,45, acao 0,08, mira 0,1 |
| `efeitos.torto` | equilibrio 0,3 |
| `efeitos.frio` | velocidade 0,12, mira 0,3, acao 0,32, forca 0,12, capricho 0,3, imunidade 0,25 |
| `efeitos.frio_grave` | velocidade 0,35, forca 0,35, percepcao 0,3, reacao 0,4, acao 0,35, equilibrio 0,3 |
| `efeitos.calor` | velocidade 0,1, forca 0,1, recuperar 0,35, acao 0,12, reacao 0,1, aprender 0,2 |
| `efeitos.calor_grave` | velocidade 0,3, forca 0,3, mira 0,3, percepcao 0,3, reacao 0,35, acao 0,25, equilibrio 0,35 |
| `efeitos.folego` | velocidade 0,16, mira 0,4, forca 0,25, reacao 0,1 |
| `efeitos.pernas` | velocidade 0,22, equilibrio 0,15 |
| `efeitos.bracos` | forca 0,25, mira 0,22, acao 0,12 |
| `efeitos.costas` | forca 0,2, velocidade 0,08, acao 0,1, recuperar 0,1 |
| `efeitos.pescoco` | percepcao 0,22, visao 0,22, mira 0,08 |
| `efeitos.colica` | forca 0,1, velocidade 0,08, acao 0,08 |
| `efeitos.dente` | acao 0,06, aprender 0,15, percepcao 0,06 |
| `efeitos.alcool` | velocidade 0,12, mira 0,5, percepcao 0,3, reacao 0,45, equilibrio 0,55, acao 0,2, capricho 0,45, leitura 0,5 |
| `efeitos.ressaca` | mira 0,18, percepcao 0,12, acao 0,12, recuperar 0,2, reacao 0,15, leitura 0,3 |
| `efeitos.abstinencia` | mira 0,2, acao 0,1, percepcao 0,1, capricho 0,22, leitura 0,25, aprender 0,2 |
| `efeitos.tremedeira` | mira 0,25, capricho 0,2 |
| `efeitos.fumaca` | velocidade 0,2, forca 0,2, mira 0,3, percepcao 0,4, reacao 0,4, equilibrio 0,4, recuperar 0,5, acao 0,2 |
| `efeitos.molhado` | velocidade 0,04, acao 0,05 |
| `efeitos.sujeira` | imunidade 0,15, cicatrizar 0,2 |
| `efeitos.aperto` | velocidade 0,08, acao 0,1, recuperar 0,1 |
| `efeitos.estufado` | velocidade 0,1, recuperar 0,3 |
| `efeitos.sem_proteina` | forca 0,24, recuperar 0,18, cicatrizar 0,45, imunidade 0,3 |
| `efeitos.sem_vitamina` | imunidade 0,45, cicatrizar 0,35, recuperar 0,16, percepcao 0,08, aprender 0,15 |
| `efeitos.sem_fibra` | recuperar 0,05, acao 0,03 |
| `minimo_fator` | 0,3 |
| `piso_total` | 0,12 |
| `cafeina_acao` | 0,04 |
| `recalcula_s` | 0,25 |
| `intensidade.fome` | 0,42; 1 |
| `intensidade.sede` | 0,55; 6 |
| `intensidade.sono_leve` | 58; 72 |
| `intensidade.sono` | 64; 97 |
| `intensidade.sono_grave` | 82; 99 |
| `intensidade.carga` | 0,55; 1,35 |
| `intensidade.frio_sente` | 0,25; 1; 0,4 |
| `intensidade.frio` | 36,1; 34,4 |
| `intensidade.frio_grave` | 35,2; 32 |
| `intensidade.calor_sente` | 0,3; 1; 0,4 |
| `intensidade.calor` | 37,7; 39,4 |
| `intensidade.calor_grave` | 38,8; 41 |
| `intensidade.folego` | 0,4; 1 |
| `intensidade.molhado` | 0,2; 0,9 |
| `intensidade.sujeira` | 0,35; 1 |
| `intensidade.estufado` | 1,25; 1,75 |
| `intensidade.aperto` | 0,6; 1,1 |
| `intensidade.fumaca` | 0,1; 0,9 |
| `intensidade.correr_carga` | 1,32 |
| `intensidade.correr_frio` | 34,4 |
| `intensidade.corre_bebado` | 0,75 |
| `vicio.cafeina.meia_vida_h` | 5 |
| `vicio.cafeina.tira_sono` | 16 |
| `vicio.cafeina.tolerancia` | 0,6 |
| `vicio.cafeina.treme_de` | 1,5 |
| `vicio.cafeina.dep_dose` | 0,09 |
| `vicio.cafeina.dep_dia` | 0,93 |
| `vicio.cafeina.falta_h` | 13; 34; 110 |
| `vicio.cafeina.forca` | 0,8 |
| `vicio.cafeina.estresse_h` | 0,012 |
| `vicio.tabaco.meia_vida_h` | 1,7 |
| `vicio.tabaco.dose` | 0,5 |
| `vicio.tabaco.dep_dose` | 0,05 |
| `vicio.tabaco.dep_dia` | 0,955 |
| `vicio.tabaco.falta_h` | 5; 50; 330 |
| `vicio.tabaco.forca` | 1 |
| `vicio.tabaco.estresse_h` | 0,03 |
| `vicio.tabaco.alivio` | 0,09 |
| `vicio.tabaco.alivio_novo` | 0,03 |
| `vicio.tabaco.pulmao_dose` | 0,012 |
| `vicio.tabaco.pulmao_dia` | 0,985 |
| `vicio.tabaco.pulmao_folego` | 0,35 |
| `vicio.tabaco.segundos` | 9 |
| `vicio.alcool.some_h` | 0,16 |
| `vicio.alcool.sente` | 0,25; 2,4 |
| `vicio.alcool.dep_dose` | 0,03 |
| `vicio.alcool.dep_dia` | 0,965 |
| `vicio.alcool.falta_h` | 9; 40; 130 |
| `vicio.alcool.forca` | 1 |
| `vicio.alcool.estresse_h` | 0,03 |
| `vicio.alcool.ressaca_de` | 0,9 |
| `vicio.alcool.ressaca_h` | 11 |
| `vicio.alcool.vomita_de` | 2,6 |
| `vicio.alcool.desmaia_de` | 3,4 |
| `vicio.alcool.alivio` | 0,12 |
| `vicio.alcool.seca_l` | 0,18 |
| `vicio.sente_falta` | 0,22 |
| `vicio.comeca_dependente` | 0,7 |
| `vicio.cafe_comum` | 0,55 |
| `vicio.cafe_comum_dep` | 0,15; 0,45 |
| `higiene.suja_min` | 0,00013 |
| `higiene.suor_por_l` | 0,55 |
| `higiene.suor_some_min` | 0,0006 |
| `higiene.niveis` | 0,22; 0,42; 0,65; 0,85 |
| `higiene.roupa_suja_min` | 0,00012 |
| `higiene.roupa_suor_l` | 0,35 |
| `higiene.banho` | segundos 14, litros 25, litros_min 6, tira 0,92, sem_sabao 0,6, esfria_w 0,35, estresse 0,08, tristeza 0,04, molha 0,5 |
| `higiene.caneca` | segundos 16, litros 6, litros_min 3, tira 0,8, estresse 0,05, tristeza 0,025, molha 0,45 |
| `higiene.rosto` | segundos 4, litros 1, tira 0,22, acorda_min 6 |
| `higiene.dentes` | segundos 6, por_dia 0,34, dor_dias 13, dor_chance_dia 0,1 |
| `higiene.roupa` | segundos 9, litros 8, sabao 1, sem_sabao 0,55, umida 0,95, mancha 0,12, som_cada 3 |
| `higiene.varal` | cabe 6, segundos 3, cada_min 10, seca_min 0,0062, coberto 0,55, molha_min 0,03, seco 0,08, mofa_h 60 |
| `higiene.odor` | suor 0,5, sujeira 0,35, sangue 0,35, roupa 0,25, molhado 0,1, fumo 0,12, vazou 0,3 |
| `higiene.nojo_h` | 0,02 |
| `mosquito.temp` | 17; 25 |
| `mosquito.umidade` | 0,35; 0,68 |
| `mosquito.dia` | 0,25 |
| `mosquito.horas` | 17,5; 7 |
| `mosquito.vento` | 0,8 |
| `mosquito.fechado` | 0,6 |
| `mosquito.agua_parada` | 0,3 |
| `mosquito.agua_m` | 12 |
| `mosquito.fumaca` | 0,6 |
| `banheiro.bexiga_l` | 0,7 |
| `banheiro.agua_vira` | 0,7 |
| `banheiro.acidente` | 1,25 |
| `banheiro.rim_l_min` | 0,0007 |
| `banheiro.intestino_por_l` | 0,5 |
| `banheiro.fibra_ajuda` | 0,4 |
| `banheiro.segundos` | 5; 11 |
| `banheiro.sem_papel` | 0,16 |
| `banheiro.balde` | 0,05 |
| `banheiro.mato` | 0,04 |
| `banheiro.descarga_l` | 6 |
| `banheiro.estresse` | 0,16 |
| `banheiro.agua_vira_seco` | 0,24 |
| `banheiro.sobra_de` | 0,05 |
| `banheiro.rim_dormindo` | 0,45 |
| `banheiro.rim_demora_min` | 100 |
| `ciclo.dias` | 28 |
| `ciclo.sangra_dias` | 5 |
| `ciclo.idade` | 12; 50 |
| `ciclo.absorvente_h` | 6,5 |
| `ciclo.coletor_h` | 11 |
| `ciclo.colica` | 0,32 |
| `ciclo.colica_dias` | 2 |
| `ciclo.suja_h` | 0,03 |
| `ciclo.calor_alivia` | 0,6 |
| `ciclo.segundos` | 6 |
| `ar.avisa` | 0,16; 0,34; 0,56; 0,8 |
| `ar.acorda_por_min` | 0,012 |
| `ar.nao_acorda` | 0,55 |
| `ar.vigia_acorda` | 0,3 |
| `frases.espera_min` | 7 |
| `frases.repete_min` | 95 |
| `frases.fila` | 4 |
| `frases.vale_min` | 40 |
| `frases.volta_min` | 50 |
| `frases.lembra_min` | 300 |
| `frases.lembra` | fome; sede; sono; temperatura; dente; vicio |
| `frases.vezes.higiene` | 8 |
| `frases.vezes.pernas` | 6 |
| `frases.vezes.bracos` | 6 |
| `frases.vezes.costas` | 6 |
| `frases.vezes.pescoco` | 5 |
| `frases.vezes.dente` | 4 |
| `frases.vezes.colica` | 3 |
| `frases.vezes.nutricao` | 14 |
| `frases.vezes.peso` | 14 |
| `frases.vezes.vicio` | 3 |
| `frases.vezes.carga` | 2 |
| `frases.vezes.molhado` | 2 |
| `frases.vezes.falta_cafeina` | 4 |
| `frases.vezes.falta_tabaco` | 3 |
| `frases.vezes.falta_alcool` | 3 |
| `frases.vezes.vulto` | 3 |
| `porque` | meia_vida_h 7, minimo 0,12, maximo 3 |
| `bocejo` | por_min 0,02, alcance 3, segundos 1,6, espera_min 12 |
| `tendencia` | meia_vida_min 35, folga 0,012 |
| `molhado_niveis` | 0,18; 0,4; 0,65; 0,88 |
| `dor_niveis` | 0,1; 0,28; 0,5; 0,72 |
| `vicio_niveis` | 0,08; 0,28; 0,5; 0,75 |
| `aperto_niveis` | 0,6; 0,85; 1; 1,15 |
| `nutricao_niveis` | 0,3; 0,55; 0,75; 0,92 |
| `magreza_niveis` | 0,12; 0,35; 0,6; 0,85 |
| `dejeto` | raio_m 9, dura_h 96, guarda 14, chance 0,35, fossa 0,35, balde 0,6, balde_risco_h 0,012, balde_cheio 4 |

</details>

## Horta e bichos

Planta, praga, pesca e colheita.

<details><summary>162 números em <code>balance/criaturas.json</code></summary>

| Nome | Valor |
|---|---|
| `plantio.pressa` | 6 |
| `plantio.passo_fora_h` | 6 |
| `plantio.memoria_tempo_dias` | 90 |
| `plantio.notar_m` | 9 |
| `plantio.estagios` | 0,06; 0,24; 0,55; 0,8 |
| `plantio.luz_coberto` | 0,22 |
| `plantio.fora_de_epoca` | 0,55 |
| `plantio.acidez_peso` | 2 |
| `plantio.cova_nutri_dia` | 0,02 |
| `plantio.feijao_nutri_dia` | 0,006 |
| `plantio.recipientes.horta_canteiro` | tipo canteiro, seca 1, fundo 2, litros 8, rende 1, mato 1 |
| `plantio.recipientes.vaso_pneu` | tipo pneu, seca 1,35, fundo 1, litros 5, rende 0,7, mato 0,45 |
| `plantio.recipientes.vaso_balde` | tipo balde, seca 1,7, fundo 1, litros 3, rende 0,45, mato 0,3 |
| `plantio.terras.cerrado` | umid 0,18, nutri 0,3, acidez 0,76 |
| `plantio.terras.campo` | umid 0,35, nutri 0,46, acidez 0,52 |
| `plantio.terras.mata` | umid 0,5, nutri 0,62, acidez 0,46 |
| `plantio.terras.comum` | umid 0,32, nutri 0,42, acidez 0,5 |
| `plantio.terras.areia` | umid 0,15, nutri 0,12, acidez 0,42 |
| `plantio.terras.varzea` | umid 0,75, nutri 0,66, acidez 0,5 |
| `plantio.terras.substrato` | umid 0,35, nutri 0,52, acidez 0,4 |
| `plantio.pisos` | terra_vermelha cerrado, grama_seca cerrado, grama campo, mato_alto mata, terra comum, terra_arada comum, areia areia, lama varzea |
| `plantio.agua` | evapora_dia 0,26, chuva_h 0,22, laje 1,3, palha_gasta_dia 0,05, guarda 0,82, drena_dia 1,2 |
| `plantio.mato` | dia 0,09 |
| `plantio.calcario` | dose 0,34, age_dia 0,07 |
| `plantio.adubo` | dose 0,32, resto 0,1, queima_h 60 |
| `plantio.saude` | recupera_dia 0,16, perde_dia 0,3, seca_dia 0,22, alagado_dia 0,16, frio_dia 0,12, limiar 0,28 |
| `plantio.praga.chance_dia` | 0,011 |
| `plantio.praga.monocultura` | 0,16 |
| `plantio.praga.dano_dia` | 0,12 |
| `plantio.praga.cresce_dia` | lagarta 0,16, pulgao 0,13, formiga 0,24, caracol 0,09 |
| `plantio.doenca` | chance_dia 0,022, contagio_dia 0,1, cresce_dia 0,1, dano_dia 0,11, gota_m 7, gota_dose 0,12 |
| `plantio.caldas.sabao` | pragas pulgao 0,85, pragas lagarta 0,3 |
| `plantio.caldas.fumo_corda` | pragas pulgao 0,6, pragas lagarta 0,6, pragas formiga 0,3 |
| `plantio.caldas.leite_fresco` | doencas oidio 0,7 |
| `plantio.caldas.alho` | pragas pulgao 0,4, pragas lagarta 0,35, doencas ferrugem 0,3, doencas oidio 0,25 |
| `plantio.bicho` | fora_dia 0,02, cercado_celulas 260 |
| `plantio.colheita` | verde_desde 0,72, passada 0,55, mao_boa 0,6 |
| `plantio.germina` | base 0,55, por_nivel 0,06 |
| `plantio.abandonada` | vazio 0,3, morta 0,25, morta_por_dia 0,012 |
| `plantio.tempos` | abrir 14, plantar 3, regar 1,6, adubar 2, capinar 9, catar 7, calda 4, podar 5, cobrir 2,5, arrancar 2, examinar 0,6 |
| `pesca.sessao_min` | 150 |
| `pesca.beliscada_min` | 13 |
| `pesca.janela_s` | 2,8 |
| `pesca.respinga_s` | 14 |
| `pesca.sem_isca` | 0,16 |
| `pesca.olha_m` | 14 |
| `pesca.volta_dia` | 0,07 |
| `pesca.susto_min` | 35 |
| `pesca.gasta_linha` | 0,012 |
| `pesca.horror` | 0,09 |
| `pesca.fisga` | sozinha 0,34, na_mao 0,46 |
| `pesca.alcance` | vara 7, linha 4,5, tarrafa 3,6, covo 2,4 |
| `pesca.hora` | dia 0,7, pico 0,75, noite 0,75 |
| `pesca.lixo` | lago 0,1, acude 0,05, rio 0,12, mangue 0,16, mar 0,09 |
| `pesca.lixo_itens` | chinelo; lata_vazia; garrafa_pet; saco_plastico; sucata_metal; retalho; corda; botina; garrafa_agua |
| `pesca.gasta_estoque` | lago 0,03, acude 0,07, rio 0,04, mangue 0,035, mar 0,015 |
| `pesca.iscas` | isca 1, milho_espiga 0,6, milho_lata 0,6, pao_frances 0,55, carne_crua 0,9, frango_cru 0,9, comida_podre 0,7, salsicha_lata 0,7, caranguejo 1,05, farinha_milho 0,4, queijo 0,7, peixe_cru 0,85 |
| `pesca.aguas.lago` | tilapia 5, lambari 3,5, traira 2, tucunare 1,2, bagre 1 |
| `pesca.aguas.acude` | tilapia 4, lambari 4, traira 2,4 |
| `pesca.aguas.rio` | lambari 4, piau 3, traira 1,8, bagre 2,2, dourado 0,35 |
| `pesca.aguas.mangue` | bagre 3, tainha 2,4, robalo 1,5, baiacu 1,2 |
| `pesca.aguas.mar` | betara 3, corvina 2,4, sardinha 3, tainha 1,6, robalo 0,8, baiacu 1,1, espada 0,7 |
| `pesca.peixes.tilapia` | kg 0,25; 1,9, luta 0,35, noite 0,4, fundo 1, gosta milho_espiga; milho_lata; pao_frances; isca |
| `pesca.peixes.lambari` | kg 0,04; 0,12, luta 0,05, noite 0,3, fundo 0,5, gosta pao_frances; isca |
| `pesca.peixes.traira` | kg 0,4; 3, luta 0,6, noite 1,8, fundo 0,8, gosta carne_crua; frango_cru; isca |
| `pesca.peixes.tucunare` | kg 0,5; 3,6, luta 0,75, noite 0,2, fundo 1,3, gosta isca |
| `pesca.peixes.piau` | kg 0,3; 1,8, luta 0,45, noite 0,6, fundo 1, gosta milho_espiga; milho_lata |
| `pesca.peixes.bagre` | kg 0,3; 4, luta 0,5, noite 2,4, fundo 1,5, gosta comida_podre; carne_crua; frango_cru; queijo |
| `pesca.peixes.dourado` | kg 1,5; 9, luta 0,95, noite 0,4, fundo 1,4, gosta isca; carne_crua |
| `pesca.peixes.tainha` | kg 0,5; 3,2, luta 0,5, noite 0,9, fundo 0,8, gosta pao_frances |
| `pesca.peixes.robalo` | kg 0,6; 6, luta 0,8, noite 1,4, fundo 1,1, gosta isca; caranguejo |
| `pesca.peixes.baiacu` | kg 0,2; 1, luta 0,2, noite 0,7, fundo 1, gosta isca; caranguejo, solta sim |
| `pesca.peixes.betara` | kg 0,15; 0,7, luta 0,2, noite 1, fundo 0,8, gosta isca |
| `pesca.peixes.corvina` | kg 0,3; 2,6, luta 0,4, noite 1,4, fundo 1,4, gosta isca; caranguejo |
| `pesca.peixes.sardinha` | kg 0,05; 0,13, luta 0,05, noite 0,8, fundo 0,9, gosta pao_frances |
| `pesca.peixes.espada` | kg 0,6; 2,8, luta 0,65, noite 2,2, fundo 1,4, gosta peixe_cru; isca |
| `pesca.tarrafa` | media 3,2, rasga 0,035, rasga_improviso 0,12 |
| `pesca.covo.garrafas` | 3 |
| `pesca.covo.por_hora` | 0,3 |
| `pesca.covo.maximo` | 6 |
| `pesca.covo.demora_h` | 32 |
| `pesca.covo.pega` | lago lambari 4, lago tilapia 1,4, lago traira 0,6, acude lambari 4, acude tilapia 1,4, acude traira 0,6, rio lambari 4, rio bagre 1,6, rio piau 1, mangue siri 3, mangue caranguejo 2,4, mangue bagre 1,4, mar siri 3,4, mar betara 1, mar corvina 0,6 |
| `pesca.tempos` | linha 8, covo 16, armar_covo 3, tirar_covo 3, tarrafa 4, remendar 18, minhoca 7 |
| `pesca.fartura` | lago 0,85, acude 0,75, rio 1, mangue 1,25, mar 1,45 |
| `bichos.niveis` | completo_m 42, reduzido_cada_s 0,5, caminhos_por_passo 2, caminho_max 900, vista_m 46 |
| `bichos.pensa_s` | 0,35; 0,8 |
| `bichos.vida` | pressa 12, aperta 0,7, magro_dia 0,16, seco_dia 0,35, doente_dia 0,04, engorda_dia 0,05, sangra_min 0,8, estanca_min 0,004, cura_dia 0,12, manco_dia 0,12, esquece_dia 0,08, ubere_dias 1,4, lacta_dias 200, ordenha_mantem_dias 60, sara_dia 0,12, adoece_dia 0,003 e mais 5 |
| `bichos.corpo` | lama 0,7, folego_s 40, recupera_s 30 |
| `bichos.sentidos` | faro_parado 0,35, faro_vento 0,9, faro_chuva 0,6 |
| `bichos.medo` | passa_s 0,02, gente_silvestre 0,75, gente_criacao 0,42, gente_companheiro 0,38, dormente 0,3, serenado 0,95 |
| `bichos.sons.susto` | tiro 1, explosao 1, rojao 0,9, grito 0,5, vidro 0,4, alarme 0,4, buzina 0,5, motor 0,3, trovao 0,35, porta 0,1, batida_porta 0,4, arrombar 0,4, latido 0,2, uivo 0,25, rosnado 0,3, sibilo 0,4, assobio 0,04, sussurro 0,01, correr 0,2, caminhar 0,05, agachado 0,01 e mais 11 |
| `bichos.galo` | de 4,4, ate 5,6, cada_min 9, de_dia 0,004 |
| `bichos.ninho` | cabe 14, choca_com 4, choca_dias 2, choca_chance 0,35 |
| `bichos.companheiro` | aviso_m 22, repete_s 14, faro_dormente 0,55, fedor_m 13, latido_besta 0,004, busca_m 14, carrega 0,2 |
| `bichos.matilha.desde_dia` | 4 |
| `bichos.matilha.chance_h` | 0,06 |
| `bichos.matilha.tamanho` | 3; 6 |
| `bichos.matilha.de` | 19 |
| `bichos.matilha.ate` | 5,2 |
| `bichos.matilha.nasce_m` | 60; 95 |
| `bichos.matilha.sente_m` | 38 |
| `bichos.matilha.cerco_m` | 6 |
| `bichos.matilha.cerca_s` | 7 |
| `bichos.matilha.juntos` | 2 |
| `bichos.matilha.fogo_m` | 6 |
| `bichos.matilha.desiste_s` | 90 |
| `bichos.matilha.medo_foge` | 0,6 |
| `bichos.matilha.descanso_dias` | 2; 6 |
| `bichos.matilha.some_m` | 62 |
| `bichos.urubu.de` | 6,8 |
| `bichos.urubu.ate` | 17 |
| `bichos.urubu.alcance_m` | 85 |
| `bichos.urubu.depois_h` | 5 |
| `bichos.urubu.massa_min` | 1,2 |
| `bichos.urubu.maximo` | 9 |
| `bichos.urubu.por_corpo` | 5 |
| `bichos.urubu.chega` | 0,35 |
| `bichos.urubu.nasce_m` | 72; 95 |
| `bichos.sapo` | antes_h 6 |
| `bichos.fauna` | repovoa_dias 9, morta_solta 0,16, morta_dia 0,012, morta_max 0,75, cachorro_setor 0,8, gato_setor 0,9, rato_lixo 0,18, ratos_max 9, miudo_entulho 0,05, miudos_max 4, galinheiro_vivo 0,5 |
| `bichos.fora.max_dias` | 90 |
| `bichos.fora.acha_dia` | cachorro 0,5, gato 0,7, porco 0,75, galinha 0,7 |
| `bichos.fora.cisca_dia` | 0,3 |
| `bichos.fora.pega_dia` | 0,012 |
| `bichos.trato` | adota 0,42, adota_criacao 0,3, joga_m 7, na_mao 0,18, max_por_vez 4, ganha comida 0,16, ganha oferta 0,14, ganha carinho 0,05, ganha cuidado 0,14, carinho_cada 30, morde_abaixo 0,35, chama_m 45, assobio_m 22, treina 0,06, colo_kg 9, esterco_kg 3 e mais 31 |
| `bichos.monta.confianca` | 0,35 |
| `bichos.monta.sobe_min` | 0,5 |
| `bichos.monta.espera_s` | 25 |
| `bichos.monta.chao_s` | 2,2 |
| `bichos.monta.queda_m` | 2,3 |
| `bichos.monta.segura` | 0,42 |
| `bichos.monta.segura_confianca` | 0,45 |
| `bichos.monta.dispara_s` | 2,5; 5 |
| `bichos.monta.derruba` | 0,5 |
| `bichos.monta.assento_m` | 1 |
| `bichos.monta.susto` | 0,55 |
| `bichos.monta.fome_km` | 0,012 |
| `bichos.monta.sede_km` | 0,03 |
| `bichos.monta.convive` | 0,004 |
| `bichos.infectado.chance` | 0,15 |
| `bichos.infectado.dia_cheio` | 15 |
| `bichos.infectado.especies` | cachorro; porco; gato; pasto |
| `bichos.infectado.dorme_abaixo` | 0,25 |
| `bichos.infectado.sente_m` | 14 |
| `bichos.infectado.dose` | 0,5 |
| `mato.primeiro_dia` | 2 |
| `mato.ate_dia` | 85 |
| `mato.pressa_inicio` | 1,1 |
| `mato.moitas` | 22 |
| `mato.por_moita` | 24 |
| `mato.moita_raio` | 2,5; 7 |
| `mato.soltos` | 200 |
| `mato.arbusto` | 0,12 |
| `mato.arbusto_dia` | 25 |
| `mato.seco` | 0,75 |
| `mato.chuva` | 0,9 |
| `mato.volta_dias` | 18 |
| `mato.longe_m` | 24 |
| `mato.raio_m` | 1,7 |
| `mato.rocar_min` | 6 |
| `mato.osso` | 0,02 |
| `mato.pisos` | calcada mato_rachadura, pedra_portuguesa mato_rachadura, paralelepipedo mato_rachadura, asfalto_velho mato_rachadura, cimento mato_rachadura, asfalto mato_rachadura, entulho capim, terra capim, terra_vermelha capim, grama_seca capim, grama capim, brita capim |

</details>

## crises



<details><summary>87 números em <code>balance/crises.json</code></summary>

| Nome | Valor |
|---|---|
| `por_vez` | 5 |
| `sobra` | 0,45 |
| `sobra_dias` | 60 |
| `agua` | turva_max 0,8, suja_de 0,5 |
| `sal` | seca 0,3 |
| `ressaca` | ate_m 4,2 |
| `sirene` | cada_s 7, alcance_m 230, corta_s 5 |
| `sino` | puxa_s 2,5, toques 6, cada_s 3,2, espera_min 60, perto_m 2,8 |
| `trem` | gente 22 |
| `decadencia.degraus` | 10 |
| `decadencia.divide` | 0,4 |
| `decadencia.faixas` | mato; 1,6; beira; lixo; 0,9; beira; papel; 0,9; rua; rachado; 0,5; rua; mato_alto; 1,5; beira; lixo; 1,2; beira; moveis; 0,4; beira; tabuas; 1,1; casa; cartaz_achado; 0,35; casa; rachado; 0,7; rua; janela_quebrada; 0,5; casa; mato_alto; 1,6; beira; entulho; 0,8; rua; carro_queimado; 0,35; rua; tabuas; 1,2; casa; cova; 0,6; verde; cobertos; 0,4; beira; cartaz_achado; 0,35; casa; barricada; 0,25; rua; janela_quebrada; 0,8; casa; mato_alto; 1,8; rua; ossos; 0,7; beira; covas; 0,35; verde; pilha; 0,18; rua; fumaca; 0,16; rua; carro_queimado; 0,4; rua; barricada; 0,3; rua; moveis; 0,7; rua; cartaz_achado; 0,4; casa |
| `tipos.cano_mestre.radio` | aberta |
| `tipos.cano_mestre.turva` | 0,85 |
| `tipos.cano_mestre.pressao` | 0,15 |
| `tipos.cano_mestre.umidade` | 0,08 |
| `tipos.cano_mestre.preco` | 1,1 |
| `tipos.cano_mestre.antes` | poca_fina; 0,7; rua; aviso; 0,3; casa |
| `tipos.cano_mestre.marcas` | jorro; 0,9; rua; lama_seca; 0,6; rua; baldes; 0,3; beira |
| `tipos.frente_fria.radio` | tempo |
| `tipos.frente_fria.umidade` | 0,04 |
| `tipos.frente_fria.clima` | estado frente_fria, horas 14 |
| `tipos.frente_fria.antes` | papel; 0,8; rua |
| `tipos.frente_fria.marcas` | arvore_na_rua; 0,7; rua; frio; 0,35; beira; lama_seca; 0,4; beira |
| `tipos.queimada_grande.radio` | tempo |
| `tipos.queimada_grande.umidade` | -0,05 |
| `tipos.queimada_grande.antes` | queimado; 0,25; verde |
| `tipos.queimada_grande.marcas` | queimado; 1,5; verde; carro_queimado; 0,25; rua |
| `tipos.barragem.radio` | comboio |
| `tipos.barragem.turva` | 0,95 |
| `tipos.barragem.pressao` | 0,5 |
| `tipos.barragem.umidade` | 0,09 |
| `tipos.barragem.preco` | 1,2 |
| `tipos.barragem.antes` | aviso; 0,4; beira |
| `tipos.barragem.marcas` | lamacal; 1,3; rua; lamacal; 0,7; verde; soterrada; 0,4; beira |
| `tipos.encosta.radio` | aberta |
| `tipos.encosta.umidade` | 0,03 |
| `tipos.encosta.antes` | barranco; 0,8; beira; aviso; 0,3; casa |
| `tipos.encosta.marcas` | soterrada; 0,8; beira; lamacal; 0,4; rua; barranco; 0,6; beira |
| `tipos.ressaca.radio` | tempo |
| `tipos.ressaca.turva` | 0,6 |
| `tipos.ressaca.umidade` | 0,07 |
| `tipos.ressaca.antes` | areia_na_rua; 0,3; mar |
| `tipos.ressaca.marcas` | mar_na_rua; 1,1; mar; areia_na_rua; 1; mar |
| `tipos.trem.radio` | comboio |
| `tipos.trem.antes` | aviso; 0,3; casa |
| `tipos.trem.marcas` | vagao; 1; trilho |
| `tipos.apagao.radio` | aberta |
| `tipos.apagao.apaga` | sim |
| `tipos.apagao.preco` | 1,05 |
| `tipos.apagao.antes` | aviso; 0,2; casa |
| `tipos.apagao.marcas` | trafo; 0,6; beira; velas; 0,6; casa |
| `tipos.pipa_disputado.radio` | aberta |
| `tipos.pipa_disputado.pressao` | 0,4 |
| `tipos.pipa_disputado.preco` | 1,3 |
| `tipos.pipa_disputado.medo` | 0,15 |
| `tipos.pipa_disputado.antes` | baldes; 0,5; beira; aviso; 0,4; casa |
| `tipos.pipa_disputado.marcas` | pipa; 0,22; rua; baldes; 0,6; beira |
| `tipos.mosquito.radio` | turno |
| `tipos.mosquito.mosquito` | 0,22 |
| `tipos.mosquito.preco` | 1,1 |
| `tipos.mosquito.antes` | criadouro; 0,5; beira; aviso; 0,4; casa |
| `tipos.mosquito.marcas` | criadouro; 1,3; beira; doentes; 0,35; casa |
| `tipos.romaria.radio` | reza |
| `tipos.romaria.medo` | 0,05 |
| `tipos.romaria.antes` | caminho_de_vela; 0,25; rua |
| `tipos.romaria.marcas` | caminho_de_vela; 0,9; rua; andor; 0,3; beira |
| `tipos.sirene_presa.radio` | aberta |
| `tipos.sirene_presa.antes` |  |
| `tipos.sirene_presa.marcas` | sirene; 0,2; beira |
| `tipos.carga_de_sal.radio` | comboio |
| `tipos.carga_de_sal.umidade` | -0,02 |
| `tipos.carga_de_sal.preco` | 0,85 |
| `tipos.carga_de_sal.antes` | aviso; 0,2; casa |
| `tipos.carga_de_sal.marcas` | carreta_de_sal; 0,22; rua |
| `tipos.gente_a_pe.radio` | aberta |
| `tipos.gente_a_pe.preco` | 1,2 |
| `tipos.gente_a_pe.medo` | 0,1 |
| `tipos.gente_a_pe.antes` | pousada; 0,3; beira |
| `tipos.gente_a_pe.marcas` | pousada; 0,8; beira; cova_na_beira; 0,5; verde; cobertos; 0,2; beira |
| `tipos.matilha.radio` | aberta |
| `tipos.matilha.medo` | 0,05 |
| `tipos.matilha.antes` | carcaca; 0,25; verde; aviso; 0,3; casa |
| `tipos.matilha.marcas` | carcaca; 0,6; beira; corredor; 0,35; rua |
| `tipos.helicoptero.radio` | numeros |
| `tipos.helicoptero.antes` |  |
| `tipos.helicoptero.marcas` | pista_no_chao; 0,2; rua |

</details>

## História e mapa

Rádio, eventos, objetivos e o que se marca no mapa.

<details><summary>179 números em <code>balance/historia.json</code></summary>

| Nome | Valor |
|---|---|
| `mapa.olhar_s` | 0,5 |
| `mapa.raio_dentro` | 14 |
| `mapa.raio_dia` | 44 |
| `mapa.raio_noite` | 20 |
| `mapa.raio_casa` | 120 |
| `mapa.neblina_corta` | 0,6 |
| `mapa.chuva_corta` | 0,35 |
| `mapa.alto_min` | 4 |
| `mapa.claridade_mirante` | 0,35 |
| `mapa.mirante_por_m` | 16 |
| `mapa.mirante_max` | 260 |
| `mapa.claridade_ler` | 0,12 |
| `mapa.ler_mapa_s` | 4 |
| `mapa.mapa_raio_m` | 190; 340 |
| `mapa.mapa_desvio_m` | 110 |
| `mapa.mapa_de_longe` | 0,28 |
| `mapa.mapa_gasto` | 0,1 |
| `mapa.no_mapa` | escola; creche; igreja; igrejinha; posto_saude; hospital; delegacia; associacao; biblioteca; ministerio; palacio; estacao_trem; hotel; pedagio; e mais 6 |
| `mapa.saqueado_parte` | 0,75 |
| `mapa.sono_seguro_h` | 3 |
| `mapa.bairro_perto_m` | 60 |
| `mapa.rastro_m` | 20 |
| `mapa.max_rastro` | 240 |
| `mapa.max_notas` | 200 |
| `mapa.max_caderno` | 400 |
| `mapa.max_letras` | 280 |
| `mapa.max_lugares` | 900 |
| `mapa.max_rotas` | 24 |
| `mapa.max_pontos_rota` | 80 |
| `eventos.primeiro_h` | 2,2; 4 |
| `eventos.intervalo_h` | 3,2; 6,2 |
| `eventos.tenta_de_novo_min` | 25; 60 |
| `eventos.tensao_max` | 0,45 |
| `eventos.calma` | ate_dia 10, folga_h 8 |
| `eventos.ao_mesmo_tempo` | 3 |
| `eventos.novidade` | 0,55 |
| `eventos.folga_apos_tensa` | 0,6 |
| `eventos.vista_min_m` | 18 |
| `eventos.luta_min` | 12 |
| `eventos.panela` | hora 20, inicio 9, perde_dia 0,32, raio_m 90, dura_min 3 |
| `eventos.ferido.infectado` | 0,35 |
| `eventos.ferido.presente` | 0,7 |
| `eventos.ferido.fala_min` | 7; 14 |
| `eventos.recado` | presente 0,85, raiva 0,55 |
| `eventos.carro_passa.modelos` | hatch; sedan; perua; picape; van |
| `eventos.carro_passa.pressa` | 0,35 |
| `eventos.carro_passa.perto_m` | 32 |
| `eventos.helicoptero` | vel 34, altura 40, raio_m 290, desce_m 120, sobe_ms 11 |
| `eventos.sirene` | desliza 0,6 |
| `eventos.luz` | perto_m 16 |
| `eventos.porta` | sumiu 0,4, barro 0,2, bilhete 0,25 |
| `eventos.socorro.verdade` | 0,4 |
| `eventos.socorro.tarde` | 0,35 |
| `eventos.socorro.dist_m` | 70; 420 |
| `eventos.socorro.ativa_m` | 12 |
| `eventos.socorro.responde_min` | 600 |
| `eventos.saque_alheio` | parte 0,8 |
| `eventos.trilha` | min 4, perto_m 45, leva 5, gota_m 7, max 40 |
| `eventos.cano` | umidade 0,35, celulas 14 |
| `eventos.fogo` | 0,7 |
| `eventos.tiros.n` | 4; 9 |
| `eventos.calar_s` | 5 |
| `eventos.atender_s` | 3 |
| `eventos.epoca_dias` | 15 |
| `eventos.encosta` | risco_min 0,45, por_dia 0,5, max 3 |
| `radio.linha_min_s` | 5 |
| `radio.linha_por_letra_s` | 0,055 |
| `radio.linha_max_s` | 15 |
| `radio.som_s` | 4 |
| `radio.ouve_m` | 9 |
| `radio.pilha_h` | 30 |
| `radio.consumo_transmitir` | 0,05 |
| `radio.ruido_chuva` | 0,45 |
| `radio.ruido_raio` | 0,3 |
| `radio.ruido_subsolo` | 0,7 |
| `radio.ruido_serra_neblina` | 0,15 |
| `radio.corte` | 0,62 |
| `radio.antena` | 0,35 |
| `radio.nomes_dia` | 7 |
| `radio.sumidos` | 64 |
| `radio.no_trem` | 18 |
| `radio.fases` | 0,34; 0,75 |
| `radio.ultimos_dias` | 1 |
| `radio.mudo_ao_morrer` | 0,02 |
| `radio.pilha_por_troca` | 1 |
| `objetivos.pista_folga_h` | 14 |
| `objetivos.pista_radio_h` | 30 |
| `objetivos.chance_papel` | 0,38 |
| `objetivos.chance_gente` | 0,6 |
| `objetivos.chance_corpo` | 0,22 |
| `objetivos.chance_nome` | 0,3 |
| `objetivos.boato_folga_h` | 20 |
| `objetivos.romper_s` | 18 |
| `objetivos.limpar_s` | 16 |
| `objetivos.consertar_s` | 20 |
| `objetivos.abrir_s` | 14 |
| `objetivos.abrir_kcal` | 90 |
| `objetivos.faixa_livre` | 4 |
| `objetivos.resposta` | 0,35 |
| `objetivos.transmitir_s` | 9 |
| `objetivos.antena_m` | 25 |
| `objetivos.antena_alto_m` | 3 |
| `objetivos.parou_dias` | 2 |
| `objetivos.navio_janela_dias` | 20 |
| `objetivos.navio_chance` | 0,3 |
| `objetivos.navio_fica_dias` | 12; 18 |
| `objetivos.lab_fica_dias` | 18; 28 |
| `objetivos.chance_doc` | 0,09 |
| `objetivos.raros_por_partida` | 5 |
| `objetivos.raros_dias` | 3; 14 |
| `objetivos.raros_dist` | 30; 150 |
| `objetivos.mutirao.prazo_dias` | 12 |
| `objetivos.mutirao.volta_h` | 20 |
| `objetivos.mutirao.dist_m` | 35; 170 |
| `objetivos.mutirao.alcance_m` | 2,6 |
| `objetivos.dito_dias` | 4; 9 |
| `objetivos.premio.cada_dias` | 4 |
| `objetivos.premio.itens` | arroz_feijao; 1; sopa; 1; banana; 3; cafe_po; 1 |
| `objetivos.recompensa.navio` | silica_pote; 14; sal; 4; oleo; 3; sardinha_lata; 8; charque; 3; lona; 2; radio_comunicador; 1 |
| `objetivos.recompensa.laboratorio` | mascara_pff2; 8; soro_oral; 8; antibiotico; 3; antitermico; 4; luva_borracha; 6; gaze_esteril; 8; silica_pote; 4; galao_gasolina; 1 |
| `objetivos.recompensa.trem` | cobertor; 3; pilha; 8; foto_familia; 4; brinquedo; 3; bolacha; 5; garrafa_agua; 4; mochila; 2; terco; 2 |
| `dicas` | folga_s 18, briga 0,1, sono_fadiga 62, peso_parte 0,95, umido 0,62, seco 0,34 |
| `desafios` | noites 7, longe_m 900, mapa 0,05, lidos 20, ajudas 3, noticias 3, enterros 3, ar_dias 7, dias 45, lugares 25 |
| `epocas.seca_longa.meses` | 6; 7; 8; 9 |
| `epocas.seca_longa.estacao` | aberta |
| `epocas.seca_longa.pesos` | queimada 2,4, caixa_dagua 2, recado_porta 1,7, cano 0,4 |
| `epocas.seca_longa.pede` | agua_l 8 |
| `epocas.seca_longa.muda` | bloqueio |
| `epocas.escuro.estacao` | turno |
| `epocas.escuro.pesos` | apagao 4, luz_predio 2, laje 1,6, gerador 1,8 |
| `epocas.escuro.pede` | etiquetas luz; pilha, n 8 |
| `epocas.escuro.muda` | luz |
| `epocas.escuro.corta_luz_h` | 30 |
| `epocas.passagem.estacao` | comboio |
| `epocas.passagem.pesos` | coro 4, fuga 2,2, rojoes 1,6 |
| `epocas.passagem.pede` | tipos tabua; sarrafo; chapa_zinco, n 8 |
| `epocas.passagem.muda` | horda |
| `epocas.passagem.horda` | 26 |
| `epocas.febre_nova.dia_min` | 20 |
| `epocas.febre_nova.estacao` | vigilia |
| `epocas.febre_nova.pesos` | enterro 3, ferido 1,7, choro 1,6, ferido_rua 1,7, urubus 1,6 |
| `epocas.febre_nova.pede` | etiquetas remedio, n 4 |
| `epocas.febre_nova.muda` | covas |
| `epocas.fome.dia_min` | 20 |
| `epocas.fome.estacao` | aberta |
| `epocas.fome.pesos` | saque_alheio 3, recado_porta 2,4, tiros 1,5, cachorro 0,5 |
| `epocas.fome.pede` | etiquetas comida, n 10 |
| `epocas.fome.muda` | saque |
| `epocas.tropa.dia_min` | 12 |
| `epocas.tropa.estacao` | reparticao |
| `epocas.tropa.pesos` | expurgo 4, heli_busca 2,4, heli_evacua 2,4, heli_cai 1,6 |
| `epocas.tropa.pede` | etiquetas coberta; roupa, n 6 |
| `epocas.tropa.muda` | bloqueio |
| `epocas.fumaca.meses` | 7; 8; 9; 10 |
| `epocas.fumaca.estacao` | tempo |
| `epocas.fumaca.pesos` | queimada 4, gado 2,2, urubus 1,5 |
| `epocas.fumaca.pede` | etiquetas pano, n 8 |
| `epocas.fumaca.muda` | covas |
| `epocas.chuva_grossa.meses` | 10; 11; 12; 1; 2; 3 |
| `epocas.chuva_grossa.estacao` | tempo |
| `epocas.chuva_grossa.pesos` | sirene 2,6, deslizamento 2,6, arvore 2,2, cano 1,7 |
| `epocas.chuva_grossa.pede` | tipos lona; lona_plastica; corda, n 4 |
| `epocas.chuva_grossa.muda` | bloqueio |
| `epocas.mofo.meses` | 10; 11; 12; 1; 2; 3 |
| `epocas.mofo.estacao` | reza |
| `epocas.mofo.pesos` | choro 2, porta_aberta 1,6, coro 1,8, caixa_dagua 1,6 |
| `epocas.mofo.pede` | etiquetas seca; trata_agua; conserva, n 4 |
| `epocas.mofo.muda` | horda |
| `epocas.mofo.horda` | 18 |
| `epocas.ladroes.dia_min` | 10 |
| `epocas.ladroes.estacao` | comboio |
| `epocas.ladroes.pesos` | tiros 2,2, porta_aberta 2,4, saque_alheio 2, socorro 1,5, expurgo 0,5 |
| `epocas.ladroes.pede` | etiquetas corrente; cadeado; farpado; arame, n 3 |
| `epocas.ladroes.muda` | saque |
| `epocas.vozes.dia_min` | 30 |
| `epocas.vozes.estacao` | numeros |
| `epocas.vozes.pesos` | radio_liga 3, telefone 3, laje 2,2, luz_predio 1,8 |
| `epocas.vozes.pede` | etiquetas pilha, n 6 |
| `epocas.vozes.muda` | radio |

</details>

## improviso



O que a pessoa inventa na hora: nadar, descer por lençol, segurar porta com o corpo, desconfiar do móvel, abrir hidrante, chamar orelhão, ligar sirene, soltar pó e riscar sal. Tudo salva a vida uma vez e cobra depois.

<details><summary>366 números em <code>balance/improviso.json</code></summary>

| Nome | Valor |
|---|---|
| `nado.cada_s` | 0,25 |
| `nado.boia_s` | 0,02 |
| `nado.nada_s` | 0,014 |
| `nado.corre_s` | 0,02 |
| `nado.carga_s` | 0,062 |
| `nado.bota_s` | 0,006 |
| `nado.aviso` | 0,45 |
| `nado.afunda_s` | 9 |
| `nado.salva_s` | 3,5 |
| `nado.volta_em` | 0,08 |
| `nado.sobe` | 0,1 |
| `nado.agarrado` | 2,2 |
| `nado.margem_m` | 40 |
| `nado.fundo` | 0,42 |
| `nado.barulho_m` | 9 |
| `tereza.de_m` | 2,6 |
| `tereza.ate_m` | 13 |
| `tereza.por_pano_m` | 2,1 |
| `tereza.panos` | lencol 1, cobertor 1, toalha 0,6, corda 3 |
| `tereza.no_s` | 2,6 |
| `tereza.desce_s_m` | 0,62 |
| `tereza.sobe_s_m` | 1,15 |
| `tereza.folego_desce` | 0,1 |
| `tereza.folego_sobe` | 0,3 |
| `tereza.queda` | 0,035 |
| `tereza.queda_carga` | 0,16 |
| `tereza.queda_chuva` | 0,1 |
| `tereza.queda_braco` | 0,12 |
| `tereza.queda_nivel` | 0,015 |
| `tereza.gasta` | 0,07 |
| `tereza.carga_max` | 1,05 |
| `tereza.alcance_m` | 1,7 |
| `segura` | dano 0,22, folego_golpe 0,021, folego_peso 0,002, folego_s 0,05, minimo 0,06, comeca 0,15, tombo_s 1,3, alcance_m 1,5, panico 0,02 |
| `espreita.moveis` | guarda_roupa 0,08, armario_aco 0,045, banheiro_quimico 0,12 |
| `espreita.cama` | 0,035 |
| `espreita.camas` | cama_solteiro; cama_casal; beliche; maca; sofa |
| `espreita.ouve_m` | 5,5 |
| `espreita.cada_s` | 1,6 |
| `espreita.raspa` | 0,22 |
| `espreita.raspa_som_m` | 5 |
| `espreita.ouvir_s` | 2,6 |
| `espreita.amarra_s` | 4 |
| `espreita.amarra` | corda; arame; fita_isolante; fita_silver; fio_cobre |
| `espreita.tonto_s` | 2,4 |
| `espreita.susto` | 0,28 |
| `espreita.olhar_s` | 1,3 |
| `espreita.guardou` | agua_mineral; 1; 8; bolacha; 2; 6; sardinha_lata; 1; 5; bandagem; 1; 4; vela; 1; 4; pilha; 2; 3; analgesico; 1; 3; faca_cozinha; 1; 2; antibiotico; 1; 0,6 |
| `espreita.guardou_n` | 2; 3 |
| `corpos` | disfarce_min 6, sujeira 0,35, exposicao 0,05, estresse 0,12, tristeza 0,06, vivo 0,14, avisa_s 4, agarra_s 4,5 |
| `chave` | procura_s 5, raio_m 8, acha 0,8, descansa_h 12 |
| `catar.s` | 1,6 |
| `catar.retalho` | 1; 3 |
| `catar.peca` | 0,3 |
| `catar.bolso` | 0,14 |
| `catar.nome` | 0,07 |
| `catar.pecas` | camiseta 5, bermuda 2, calca_jeans 3, meia 3, chinelo 3 |
| `catar.sapatos` | chinelo 5, tenis 3, botina 0,6 |
| `catar.bolsos` | isqueiro 2, bala_goma 3, chave 1,5, analgesico 1,5, bilhete_papel 2, pilha 1,2 |
| `catar.cond` | 0,12; 0,5 |
| `hidrante.abre_s` | 5 |
| `hidrante.fecha_s` | 4 |
| `hidrante.som_m` | 24 |
| `hidrante.som_s` | 2,4 |
| `hidrante.ar_m` | 14 |
| `hidrante.ar` | 0,3 |
| `hidrante.molha_m` | 2,6 |
| `hidrante.molha` | 0,12 |
| `hidrante.acorda_m` | 4,5 |
| `hidrante.fogo_m` | 7,5 |
| `hidrante.fogo` | 0,3 |
| `hidrante.pressao` | 0,12 |
| `hidrante.litros` | 400 |
| `orelhao` | anota_s 1,4, liga_s 5, de_m 30, ate_m 260, toca_s 70, cada_s 2,8, alcance 55, sobra_d 4, opcoes 3, respira 0,1, numeros_max 40 |
| `sirene.liga_s` | 4 |
| `sirene.toca_s` | 60 |
| `sirene.cada_s` | 2,4 |
| `sirene.alcance` | 150 |
| `sirene.gasta` | 0,5 |
| `sirene.carga` | 0,5; 1 |
| `sirene.recarrega_d` | 3 |
| `extintor` | alcance_m 4,2, arco 64, seca 0,5, tonto_s 1,7, zonzo_s 7, fogo_m 2,8, fogo 0,85, som_m 15, fim_s 0,8, tosse 0,25, nuvem_s 5 |
| `sal` | gasta 0,25, risca_s 3, passadas 5, raio_m 0,72, seca 0,28, tonto_s 1,9, manca_s 5, folga_s 3, umido 0,86, derrete_h 0,9, chuva_min 0,35 |
| `pano.s` | 3 |
| `pano.serve` | cobertor; lona; colchonete; toalha; lencol |
| `pano.rasga` | 0,1 |
| `casa.longe_m` | 12 |
| `casa.perto_m` | 62 |
| `casa.horas` | 8 |
| `casa.max` | 24 |
| `casa.taxa` | aberta 0,6, fechada 0,17, trancada 0,02 |
| `casa.peso.aberta` | dentro 4, passou 4, abrigo 3 |
| `casa.peso.fechada` | passou 4, abrigo 3, dentro 1 |
| `casa.peso.trancada` | passou 1 |
| `casa.moveis` | 3 |
| `casa.bilhete` | 0,45 |
| `casa.espera_h` | 14 |
| `casa.ferido` | 0,4 |
| `casa.dois` | 0,3 |
| `casa.repara_m` | 9 |
| `casa.diz_intacta` | 0,4 |
| `casa.panico` | 0,05 |
| `costas.pega_s` | 3,5 |
| `costas.alcance_m` | 2,1 |
| `costas.velocidade` | 0,58 |
| `costas.folego_s` | 0,032 |
| `costas.folego_pega` | 0,12 |
| `costas.minimo` | 0,05 |
| `costas.comeca` | 0,25 |
| `costas.forca_min` | 0,45 |
| `costas.fraco` | 0,4 |
| `costas.ferida` | 0,25 |
| `costas.altura_m` | 0,5 |
| `costas.atras_m` | 0,24 |
| `costas.fala_s` | 16; 34 |
| `costas.perigo_m` | 14 |
| `costas.conta_m` | 25 |
| `costas.casa_m` | 9 |
| `costas.deixa_m` | 16 |
| `costas.deixa_min` | 6 |
| `costas.culpa` | 0,22 |
| `costas.conf_depois` | 0,55 |
| `costas.alivio` | 0,12 |
| `costas.descansa_min` | 240 |
| `encontro.chama_s` | 6 |
| `encontro.fala_s` | 3 |
| `encontro.gasta` | 0,05 |
| `encontro.folga_h` | 30 |
| `encontro.tenta_h` | 3 |
| `encontro.responde` | 0,7 |
| `encontro.casos` | firme 5, tarda 2, falso 3 |
| `encontro.quer` | remedio 3, comida 3, agua 1 |
| `encontro.de_m` | 70 |
| `encontro.ate_m` | 240 |
| `encontro.proposta_min` | 40 |
| `encontro.horas` | 2; 5; 10 |
| `encontro.antes_min` | 20 |
| `encontro.falso_min` | 40 |
| `encontro.tarda_min` | 35 |
| `encontro.espera_min` | 60 |
| `encontro.lembra_min` | 45 |
| `encontro.cena_m` | 110 |
| `encontro.nota_m` | 42 |
| `encontro.bote_m` | 6 |
| `encontro.fala_m` | 7 |
| `encontro.tolera_min` | 15 |
| `encontro.atraso_conf` | 0,08 |
| `encontro.conf_depois` | 0,46 |
| `encontro.fica_min` | 12 |
| `encontro.bondade` | 0,56 |
| `encontro.alivio` | 0,14 |
| `encontro.culpa` | 0,09 |
| `encontro.morre` | 0,25 |
| `encontro.morre_noite` | 0,3 |
| `encontro.deixa` | 0,35 |
| `encontro.resto_dias` | 6 |
| `encontro.da` | pilha; 2; municao_revolver; 4; lanterna; 1; fosforo; 1; corda; 1; vela; 2; bandagem; 2; isqueiro; 1; sal; 1; pilha; 2 |
| `tv.dias` | 7 |
| `tv.cheios` | 3 |
| `tv.sozinha` | 4 |
| `tv.anuncia` | 5 |
| `tv.horas` | 7; 13; 20 |
| `tv.ve_m` | 5 |
| `tv.ouve_m` | 12 |
| `tv.prende_m` | 9 |
| `tv.para_m` | 3,6 |
| `tv.max` | 9 |
| `tv.tristeza` | 0,05 |
| `tv.panico` | 0,08 |
| `tv.volta_panico` | 0,12 |
| `tv.de_m` | 60 |
| `tv.ate_m` | 320 |
| `tv.lugares` | escola; associacao; creche; clube; biblioteca; igreja; igrejinha; galpao; hotel; posto_saude; mercadinho; loja; armazem; sobrado |
| `tv.caiu_dia` | 2 |
| `tv.caiu_h` | 22 |
| `tv.cena_m` | 70 |
| `tv.povo` | 3 |
| `tv.eles` | 4 |
| `tv.colchonetes` | 4 |
| `tv.doado` | agua_mineral; 1; agua_mineral; 1; agua_mineral; 1; soro_oral; 1; analgesico; 1; cobertor; 1; sardinha_lata; 2 |
| `estudio.porta_dia` | 5 |
| `estudio.porta_h` | 20 |
| `estudio.fim_dia` | 6 |
| `estudio.fim_h` | 20 |
| `estudio.de_m` | 70 |
| `estudio.ate_m` | 380 |
| `estudio.fundo_m` | 5 |
| `estudio.cena_m` | 75 |
| `estudio.lugares` | associacao; clube; biblioteca; escola; ministerio; predio_comercial; galpao; hotel; comercio_quadra; lan_house; loja; mercadinho; sobrado;  |
| `estudio.nunca` | barraco; palafita; passagem; banca; igreja; igrejinha |
| `estudio.nomes` | 9 |
| `estudio.le_nomes` | 4 |
| `estudio.colchoes` | 3 |
| `estudio.tanque_l` | 9 |
| `estudio.resto_l` | 2,5 |
| `estudio.conf` | 0,5 |
| `estudio.sobras` | agua_mineral; 1; bolacha; 1; cafe_po; 1; fita_isolante; 1; analgesico; 1 |
| `estudio.fala_s` | 16 |
| `estudio.folga_h` | 20 |
| `estudio.fita_h` | 48 |
| `estudio.fama_h` | 120 |
| `estudio.fama` | 0,5 |
| `estudio.fama_conf` | 0,12 |
| `estudio.junto_m` | 7 |
| `estudio.chama_m` | 48 |
| `estudio.chama_n` | 2 |
| `estudio.pesos` | gente 5, bando 4, mordido 2 |
| `estudio.pesos_com` | gente 7, bando 2, mordido 1 |
| `estudio.vem_h` | 6; 44 |
| `estudio.espera_h` | 30 |
| `estudio.perto_m` | 60 |
| `estudio.bate_h` | 5 |
| `estudio.nome_vivo` | 0,5 |
| `estudio.nome_vivo_com` | 0,7 |
| `estudio.traz` | antibiotico; 1; sardinha_lata; 2; vela; 2; pilha; 4; bandagem; 2; analgesico; 1 |
| `estudio.tristeza` | 0,1 |
| `estudio.panico` | 0,1 |
| `estudio.culpa` | 0,12 |
| `fila.dia` | 2 |
| `fila.tenta_min` | 20 |
| `fila.de_m` | 42 |
| `fila.ate_m` | 150 |
| `fila.cena_m` | 150 |
| `fila.gente` | 18 |
| `fila.min` | 8 |
| `fila.conf` | 0,45 |
| `fila.passo_s` | 9 |
| `fila.lugar_m` | 1,5 |
| `fila.fura_m` | 1,35 |
| `fila.solta_m` | 3,2 |
| `fila.graca_s` | 3,5 |
| `fila.avisos` | 2 |
| `fila.tolera_s` | 8 |
| `fila.corre` | 2,9 |
| `fila.vez_s` | 16 |
| `fila.fecha_s` | 9 |
| `fila.calou_s` | 45 |
| `fila.volta_h` | 6 |
| `fila.ouve_m` | 46 |
| `fila.ve_m` | 26 |
| `fila.fala_s` | 4 |
| `fila.encerra_s` | 6 |
| `fila.recuo_s` | 100 |
| `fila.cheira_s` | 22 |
| `fila.sangue` | 0,1 |
| `fila.quebra_m` | 30 |
| `fila.panico` | 0,08 |
| `fila.lugares` | posto_saude; hospital; farmacia; mercadinho; padaria |
| `fila.comida` | mercadinho; padaria |
| `fila.guarda.remedio` | antibiotico; 1; soro_oral; 2; bandagem; 3; analgesico; 2 |
| `fila.guarda.comida` | macarrao; 1; sardinha_lata; 4; agua_mineral; 3; bolacha; 2 |
| `carro.dia` | 3 |
| `carro.hora` | 19,5 |
| `carro.janela_min` | 50 |
| `carro.noites` | 3 |
| `carro.de_m` | 72 |
| `carro.ate_m` | 116 |
| `carro.perto_m` | 32 |
| `carro.para_m` | 26 |
| `carro.anda_ms` | 2,2 |
| `carro.segue_ms` | 2,1 |
| `carro.gente` | 22 |
| `carro.max` | 44 |
| `carro.puxa_m` | 46 |
| `carro.foge_s` | 120 |
| `carro.pega_m` | 3,2 |
| `carro.limpo_m` | 11 |
| `carro.som_m` | 60 |
| `carro.ouve_m` | 75 |
| `carro.ve_m` | 38 |
| `carro.longe_m` | 25 |
| `carro.distrai` | 0,75 |
| `carro.distrai_s` | 75 |
| `carro.cada_s` | 7 |
| `carro.bateria_h` | 9 |
| `carro.gasta_min` | 0,006 |
| `carro.gasta_ligado` | 0,0005 |
| `carro.minimo` | 0,08 |
| `carro.panico` | 0,1 |
| `carro.conf` | 0,5 |
| `carro.conf_salvo` | 0,8 |
| `virada.dia` | 9; 14 |
| `virada.teste1_min` | 3120 |
| `virada.teste2_min` | 1680 |
| `virada.conta_min` | 10 |
| `virada.show_min` | 14 |
| `virada.praia_h` | 4 |
| `virada.volta_h` | 7 |
| `virada.acha_m` | 150; 1800 |
| `virada.passo_m` | 75 |
| `virada.agua_m` | 900 |
| `virada.longe_m` | 2200 |
| `virada.perto_m` | 130 |
| `virada.multidao` | 26 |
| `virada.pega_m` | 2,6 |
| `virada.volta_s` | 60 |
| `virada.solta_m` | 6 |
| `virada.anda` | 1,35 |
| `virada.alcance` | 420 |
| `virada.vento_ms` | 330 |
| `virada.tiro_s` | 0,5; 2,4 |
| `virada.central_s` | 8 |
| `virada.panico` | 0,08 |
| `virada.alivio` | 0,12 |
| `rotina.dia` | 2 |
| `rotina.de` | 18 |
| `rotina.ate` | 19,25 |
| `rotina.praca_de` | 16 |
| `rotina.praca_ate` | 18 |
| `rotina.semana` | 7 |
| `rotina.acha_m` | 85 |
| `rotina.larga_m` | 125 |
| `rotina.pontos` | 3 |
| `rotina.raio_m` | 60 |
| `rotina.max` | 16 |
| `rotina.ve_m` | 30 |
| `rotina.pega_m` | 3 |
| `rotina.quebra_m` | 30 |
| `rotina.volta_s` | 150 |
| `rotina.anda` | 1,25 |
| `rotina.olha_s` | 23 |
| `rotina.encosta_m` | 5,5 |
| `rotina.parado_ms` | 0,35 |
| `rotina.sobe_s` | 1,6 |
| `rotina.desiste_s` | 12 |
| `rotina.linha_m` | 110 |
| `rotina.desce_s` | 1,5 |
| `rotina.levanta_s` | 3,5 |
| `rotina.recuo_s` | 16 |
| `rotina.fala_s` | 28 |
| `rotina.panico` | 0,07 |
| `rotina.estresse` | 0,02 |
| `mordida.prazo_h` | 60 |
| `mordida.idade` | 15 |
| `mordida.ve_m` | 7 |
| `mordida.febre_de` | 1 |
| `mordida.sinal` | aberta 0,12, coberta 0,0005, febre 0,014 |
| `mordida.espera_min` | 25 |
| `mordida.sobra` | 0,15 |
| `mordida.culpa_h` | 0,012 |
| `mordida.culpa_mentira` | 0,05 |
| `mordida.franco` | 0,05 |
| `mordida.estresse` | 0,15 |
| `mordida.peso_calou` | 0,5 |
| `mordida.espalha` | 0,05 |
| `mordida.cuida_m` | 12 |
| `mordida.roda_m` | 14 |
| `mordida.amarra_m` | 14 |
| `mordida.solta_s` | 9 |
| `mordida.solta_febre_s` | 45 |
| `mordida.laco_s` | 420 |
| `mordida.despede_s` | 6 |
| `mordida.base_depois` | 0,6 |
| `mordida.volta` | 0,55 |
| `mordida.volta_h` | 10; 40 |
| `mordida.conf_volta` | 0,5 |
| `mordida.mente` | base 0,35, conf 0,3, conversa 0,03, coberta 0,15, febre 0,35, repete 0,25, socorros 0,04 |
| `mordida.reage.conf` | 0,42 |
| `mordida.reage.lealdade` | 0,36 |
| `mordida.reage.afeto` | 0,25 |
| `mordida.reage.coragem` | 0,08 |
| `mordida.reage.parente` | 0,3 |
| `mordida.reage.febre` | 0,12 |
| `mordida.reage.varia` | 0,09 |
| `mordida.reage.fica` | 0,62 |
| `mordida.reage.amarra` | 0,4 |
| `mordida.reage.como` | disse 0,12, cobrado 0, viu -0,05, calou -0,15, ouviu -0,2, mentiu -0,3 |

</details>

## Água, luz, fogo e gás

Rede, gerador, chuva no telhado, incêndio, fumaça e sujeira.

<details><summary>321 números em <code>balance/infra.json</code></summary>

| Nome | Valor |
|---|---|
| `energia.tensao` | planalto 220, serra 127, litoral 127 |
| `energia.tensao_trocada` | 0,05 |
| `energia.queda.planalto` | 8; 15 |
| `energia.queda.serra` | 4; 9 |
| `energia.queda.litoral` | 6; 13 |
| `energia.queda.piscadas_d` | 2; 4 |
| `energia.queda.meia_fase_d` | 2; 4 |
| `energia.queda.bairros_d` | 3; 8 |
| `energia.queda.bairro_m` | 256 |
| `energia.queda.volta_d` | 9; 34 |
| `energia.queda.volta_min` | 7; 48 |
| `energia.queda.voltas` | 7 |
| `energia.piscada.janela_min` | 20 |
| `energia.piscada.chance_ini` | 0,04 |
| `energia.piscada.chance_fim` | 0,3 |
| `energia.piscada.dura_min` | 1; 14 |
| `energia.meia_fase.janela_min` | 180 |
| `energia.meia_fase.tensao` | 0,5; 0,72 |
| `energia.meia_fase.chance_apagao` | 0,35 |
| `energia.raio_corta_d` | 1; 4 |
| `energia.raio_alcance_m` | 90 |
| `energia.raio_queima` | 0,22 |
| `energia.casa.cap_w` | 4400; 6600; 8800; 14000 |
| `energia.casa.cap_por_piso_w` | 1800 |
| `energia.casa.fiacao` | habitada 0,75, abandonada 0,6, saqueada 0,5, mofada 0,35, queimada 0,1 |
| `energia.casa.desarmado` | 0,14 |
| `energia.casa.ponte_pobre` | 0,08 |
| `energia.casa.fiacao_varia` | 0,35 |
| `energia.sobrecarga` | tolera_min 3, na_hora 1,45, curto_por_min 0,012, ponte_mult 6 |
| `energia.curto` | por_hora 0,0006, goteira 0,05, aparelho_ruim 0,01, incendio 0,35, incendio_com_ponte 0,95 |
| `energia.aparelho` | queima_acima 1,35, fraco_abaixo 0,75, motor_fraco_queima_h 0,05, incendio_ao_queimar 0,12 |
| `energia.bivolt` | lampada; luz_fria; televisao; rack_tv; computador |
| `energia.motor` | geladeira; freezer; geladeira_bebida; expositor_carne; ventilador; maquina_lavar; desumidificador; bomba_dagua; moinho_motor; serra_mesa |
| `energia.ligado_de_fabrica` | geladeira 0,85, freezer 0,85, geladeira_bebida 0,9, expositor_carne 0,9, televisao 0,05, rack_tv 0,05, computador 0,04, ventilador 0,03, lampada 0,1, luz_fria 0,16, abajur 0,05 |
| `energia.queimado_de_fabrica` | 0,08 |
| `energia.transformador_w` | 1500 |
| `energia.gerador` | max_w 3500, tanque_l 15, litros_h_base 0,55, litros_h_por_kw 0,42, etanol_mult 1,35, som_cada_s 2,5, desgaste_h 0,004, pega 0,92, fumaca 0,05, co 0,13, puxada_s 2,4 |
| `energia.solar.w` | 330 |
| `energia.solar.sujeira_dia` | seca 0,055, chuvosa 0,015 |
| `energia.solar.chuva_lava` | 0,9 |
| `energia.solar.perde_sujo` | 0,75 |
| `energia.bateria` | wh 2400, wh_carro 600, max_w 1200, vaza_dia 0,004, carga_max_w 500 |
| `energia.cabo` | alcance_m 25, serve_m 18, m_por_fio 8, segundos 6 |
| `energia.frio.esfria_h` | 2,5 |
| `energia.frio.esquenta_h` | geladeira 7, freezer 26, geladeira_bebida 6, expositor_carne 5 |
| `energia.cerca` | fios 2, w 180, dano 14, gravidade 0,35 |
| `energia.choque` | agua_cm 12, gravidade 0,4, dano_serenado 10, cada_s 1,2 |
| `energia.conserto` | segundos 9, chance_base 0,45, chance_nivel 0,08 |
| `energia.emergencia_h` | 9 |
| `energia.emergencia_predios` | hospital; posto_saude; estacao_trem; ministerio; palacio; hotel; escola |
| `energia.emergencia_parte` | 0,3 |
| `luz.tipos` | lampada cor #ffd7a1, lampada alcance 6,5, lampada forca 0,9, lampada y 2,6, lampada tipo lampada, lampada ruim 0,12, luz_fria cor #cfe3d6, luz_fria alcance 8, luz_fria forca 1, luz_fria y 2,75, luz_fria tipo lampada, luz_fria ruim 0,35 e mais 120 |
| `luz.incendio` | cor #ff6a1e, alcance 9, forca 1, junta_m 4 |
| `luz.emergencia` | cor #ff3b2a, alcance 5, forca 0,35 |
| `luz.mao` | cor #fff0cf, forca 0,9, y 1,2, abertura 0,9, alcance_padrao 12 |
| `luz.farol` | cor #fff2d6, forca 1, y 0,8, abertura 0,7, alcance 24 |
| `luz.acende_postes_abaixo` | 0,12 |
| `luz.refaz_s` | 0,25 |
| `luz.cache_s` | 0,7 |
| `luz.noite_min` | 0,015 |
| `luz.lua` | 0,2 |
| `luz.coberto` | 0,6 |
| `luz.janela` | vidro 0,75, madeira_fechada 0,06, aberta 1, cortina 0,16, tabua 0,24, cobogo 0,45, grade 0,9, alcance_m 2,6, vizinho 0,3, subsolo 0,25, subsolo_m 1,2 |
| `luz.velha_s` | 1,5 |
| `maquinas.som_cada_s` | 5 |
| `maquinas.ouve_m` | 14 |
| `maquinas.tipos.moinho_motor` | alcance 18, gasta 0,004, faz de milho_seco, usa 1, para farinha_milho, da 2, min 6; de mandioca, usa 2, para massa_mandioca, da 2, min 6; de osso, usa 3, para adubo, da 1, min 8 |
| `maquinas.tipos.serra_mesa` | alcance 30, gasta 0,003, faz de tabua, usa 1, para sarrafo, da 3, min 3; de lenha, usa 2, para tabua, da 1, min 7 |
| `agua.morro` | raio_m 520, pressao 0,6, turva 0,12 |
| `agua.rede.morro_ate` | 0,6 |
| `agua.rede.baixa_d` | 0,5 |
| `agua.rede.suja_d` | 1; 3 |
| `agua.rede.seca_d` | 1,5; 5 |
| `agua.rede.sobe_m` | normal 9, baixa 3,5, suja 2 |
| `agua.rede.enche_lh` | 220 |
| `agua.rede.horas_baixa` | 23; 5 |
| `agua.caixa.nivel_ini` | 0,25; 0,95 |
| `agua.caixa.nivel_saqueada` | 0; 0,5 |
| `agua.caixa.queda_m` | 0,4 |
| `agua.caixa.turva_dia` | 0,006 |
| `agua.caixa.bicho` | 0,05 |
| `agua.caixa.bicho_tipos` | rato 4, pombo 4, corpo 2 |
| `agua.caixa.trata_max_turva` | 0,4 |
| `agua.caixa.trata_l_por_uso` | 100 |
| `agua.caixa.sem_trato_d` | 9 |
| `agua.caixa.trato_d` | 4 |
| `agua.cano_l` | 7 |
| `agua.vaso_l` | 6 |
| `agua.filtro.cabe_l` | 8 |
| `agua.filtro.litros_h` | 1,1 |
| `agua.filtro.vela_l` | 260 |
| `agua.filtro.vela_turva` | 5 |
| `agua.filtro.nivel_ini` | 0; 0,8 |
| `agua.poco` | max_l 1500, volta_lh 60, seca_min 0,25, quimica 0,05, turva 0,35 |
| `agua.bica` | litros 900, seca_corta 0,35 |
| `agua.bomba` | lh 900, alcance_m 16, sobe_m 14, manual_l 18, manual_s 8, roda_lh 70 |
| `agua.mangueira` | alcance_m 30, lh 400, m_por_rolo 15, m_por_cano 3 |
| `agua.chuva.mm_h` | 45 |
| `agua.chuva.area_m2` | tambor 0,6, balde_goteira 0,08, calha 18, caixa_dagua 0, cisterna 0, pneus 0,3, vaso_pneu 0,2, lixeira 0,2 |
| `agua.chuva.evapora_l_dia` | 0,35 |
| `agua.chuva_media_mm_dia.planalto` | seca 0,2, chuvosa 7,5 |
| `agua.chuva_media_mm_dia.serra` | seca 1,6, chuvosa 8 |
| `agua.chuva_media_mm_dia.litoral` | seca 2,2, chuvosa 6,5 |
| `agua.furo.abre` | 0,7 |
| `agua.furo.raio_m` | 0,9; 1,7 |
| `agua.furo.luz` | 0,85 |
| `agua.furo.luz_m` | 1,7 |
| `agua.furo.telha` | 0,32 |
| `agua.furo.laje` | 0,2 |
| `agua.furo.zinco` | 0,38 |
| `agua.furo.nenhuma` | 1 |
| `agua.furo.estado` | habitada 0,35, abandonada 1, saqueada 1,1, mofada 1,9, queimada 2,4 |
| `agua.furo.seca_min` | laje 150, telha 25, zinco 15, nenhuma 10 |
| `agua.furo.piora_dia` | 0,012 |
| `agua.furo.abre_no_temporal` | 0,004 |
| `agua.furo.lh` | 9 |
| `agua.cano` | estoura_dia 0,004, perde_lh 60 |
| `agua.alaga` | entra_cm_h 34, litoral_mult 1,7, sai_cm_h 5, max_cm 95, bomba_cm_h 26, molha_cm 8, balde_l_acao 900, balde_s 20 |
| `agua.enxurrada.rampa` | 0,05; 0,28 |
| `agua.enxurrada.beco_mult` | 1,55 |
| `agua.enxurrada.piso` | asfalto 1, asfalto_velho 1, cimento 1, calcada 0,9, paralelepipedo 0,95, pedra_portuguesa 0,9, degrau_cimento 1,15, degrau_pintado 1,15, canaleta 1, terra_vermelha 0,85, terra 0,8, lama 0,9, grama 0,3, grama_seca 0,35, mato_alto 0,15, faixa_branca 1 e mais 5 |
| `agua.enxurrada.encharca` | 0,4 |
| `agua.enxurrada.empurra_ms` | 1,9 |
| `agua.enxurrada.derruba` | 0,55 |
| `agua.enxurrada.derruba_s` | 0,22 |
| `agua.enxurrada.molha_s` | 0,05 |
| `agua.enxurrada.suja_s` | 0,02 |
| `agua.enxurrada.leva_por_min` | 5 |
| `agua.enxurrada.leva_raio_m` | 42 |
| `agua.enxurrada.fundo_plano_m` | 0,22 |
| `agua.enxurrada.fundo_rampa_m` | 0,09 |
| `agua.leva` | saco_lixo; caixa_papelao; cone; corpo; corpo_animal; corpo_ensacado; item_chao; cadeira_plastico; mochila_largada; mala_aberta; isopor; balde_goteira |
| `agua.mar_ate_m` | 1,2 |
| `agua.criadouro_cheio` | 6 |
| `gas.cheio_kg` | 13 |
| `gas.ini_kg` | 0; 13 |
| `gas.usa_kg_h` | 0,24 |
| `gas.alcance_m` | 3,2 |
| `gas.mangueira_ruim` | 0,35 |
| `gas.mangueira_dia` | 0,0015 |
| `gas.vaza_kg_min` | 0,02 |
| `gas.boca_aberta_kg_min` | 0,006 |
| `gas.kg_m3` | 0,04 |
| `gas.cheiro` | 0,12 |
| `gas.explode` | 1 |
| `gas.sai_min` | 0,02 |
| `gas.interruptor` | 0,4 |
| `gas.tiro` | 0,85 |
| `gas.motor` | 0,35 |
| `gas.apaga_vento` | 0,02 |
| `gas.forca` | 0,45; 1 |
| `gas.aquece_ate_explodir_s` | 14 |
| `gas.vaza_de_fabrica` | 0,02 |
| `fogo.max_focos` | 220 |
| `fogo.passo_s` | 0,5 |
| `fogo.cresce_min` | 0,35 |
| `fogo.espalha_min` | 1,15 |
| `fogo.vento_mult` | 2,4 |
| `fogo.contra_vento` | 0,35 |
| `fogo.fagulha_min` | 0,05 |
| `fogo.fagulha_vento` | 0,45 |
| `fogo.fagulha_m` | 2; 7 |
| `fogo.umidade_corta` | 0,45; 0,95 |
| `fogo.chuva_apaga_min` | 1,6 |
| `fogo.porta_fechada` | 0,12 |
| `fogo.parede_tabuas` | 0,5 |
| `fogo.sobe_andar` | 0,18 |
| `fogo.janela` | 0,2 |
| `fogo.piso.grama_seca` | pega 0,8, min 4, forca 0,55, vira terra |
| `fogo.piso.mato_alto` | pega 0,9, min 7, forca 0,85, vira terra |
| `fogo.piso.grama` | pega 0,12, min 3, forca 0,3, vira terra |
| `fogo.piso.taco` | pega 0,4, min 22, forca 0,6, vira cimento |
| `fogo.piso.tabua` | pega 0,55, min 24, forca 0,7, vira entulho |
| `fogo.piso.carpete` | pega 0,65, min 9, forca 0,6, vira cimento |
| `fogo.piso.tapete` | pega 0,65, min 7, forca 0,55, vira cimento |
| `fogo.piso.degrau_madeira` | pega 0,45, min 20, forca 0,6, vira entulho |
| `fogo.piso.tabua_ponte` | pega 0,4, min 24, forca 0,6, vira tabua_ponte |
| `fogo.material.madeira` | pega 0,45, min 28, forca 0,85 |
| `fogo.material.tecido` | pega 0,7, min 16, forca 0,8 |
| `fogo.material.papel` | pega 0,95, min 4, forca 0,55 |
| `fogo.material.palha` | pega 0,95, min 4, forca 0,7 |
| `fogo.material.plastico` | pega 0,4, min 10, forca 0,65 |
| `fogo.material.isopor` | pega 0,7, min 4, forca 0,6 |
| `fogo.material.borracha` | pega 0,3, min 60, forca 0,95 |
| `fogo.material.planta` | pega 0,5, min 5, forca 0,6 |
| `fogo.material.corda` | pega 0,6, min 4, forca 0,3 |
| `fogo.material.cera` | pega 0,5, min 3, forca 0,2 |
| `fogo.material.carne` | pega 0,12, min 14, forca 0,45 |
| `fogo.material.fungo` | pega 0,35, min 10, forca 0,5 |
| `fogo.material.folha` | pega 0,9, min 3, forca 0,5 |
| `fogo.material.oleo` | pega 0,85, min 6, forca 0,8 |
| `fogo.arvore` | pega 0,18, min 30, forca 0,9 |
| `fogo.arvore_seca_pega` | 0,6 |
| `fogo.capim_pega` | 0,95 |
| `fogo.ruina_entulho` | 0,45 |
| `fogo.rebrota_dias` | chuvosa 14, seca 45 |
| `fogo.estoura_vidro` | 0,3 |
| `fogo.dano_porta_min` | 22 |
| `fogo.som_cada_s` | 3 |
| `fogo.gente` | gravidade 0,34, pega_fogo 0,35, dura_s 9, molhado_corta 0,8, rolar_s 1,4, rolar_tira_s 5, fere_s 1,5, espalha_s 0,1 |
| `fogo.apagar.agua_por_litro` | 0,16 |
| `fogo.apagar.agua_raio` | 1,6 |
| `fogo.apagar.molha_min` | 25 |
| `fogo.apagar.terra` | 0,55 |
| `fogo.apagar.areia` | 1,1 |
| `fogo.apagar.abafar` | 0,5 |
| `fogo.apagar.pisar_ate` | 0,3 |
| `fogo.apagar.abafar_ate` | 0,75 |
| `fogo.apagar.queima_ao_abafar` | 0,18 |
| `fogo.apagar.segundos` | agua 1,4, terra 2,2, areia 1,8, abafar 1,6, pisar 1,2 |
| `fogo.acender` | segundos 3, umido 0,55, chance 0,95, brasa_min 45, cabe_min 480, chuva_apaga 0,25 |
| `fogo.escapa_min` | fogueira 0,012, tambor_fogo 0,001, tocha_fincada 0,0015, lamparina_acesa 0,0005, garrafa_vela 0,0001, braseiro 0,004, churrasqueira 0,0015, fogao_lenha 0,001, vela_acesa 0,0006, lampiao 0,0002 |
| `fogo.vela` | min 420, lampiao_min 720, tomba_vento_min 0,006, tomba_passo 0,16, acesa_no_mundo 0,04 |
| `fogo.queimada.chance_dia` | 0,16 |
| `fogo.queimada.umidade_max` | 0,42 |
| `fogo.queimada.dist_m` | 420; 1500 |
| `fogo.queimada.avanca_m_h` | 85 |
| `fogo.queimada.dura_h` | 9; 40 |
| `fogo.queimada.faixa_m` | 4 |
| `fogo.queimada.acende_por_min` | 6 |
| `fogo.queimada.perto_m` | 62 |
| `fogo.queimada.fumaca` | 0,5 |
| `fogo.queimada.max` | 2 |
| `fogo.queimada.pisos` | grama_seca; mato_alto; grama |
| `fogo.explosao.raio_m` | 2; 8 |
| `fogo.explosao.dano_obj` | 420 |
| `fogo.explosao.dano_serenado` | 120 |
| `fogo.explosao.parede` | 0,55 |
| `fogo.explosao.focos` | 7 |
| `fogo.explosao.gravidade` | 0,95 |
| `fogo.cansa_celulas` | 2600 |
| `fogo.abafado` | 0,22 |
| `fogo.cinzas` | 0,3 |
| `fogo.fora_max` | 140 |
| `fogo.nao_queima` | item_chao; poca_sangue; marca_arrasto; ossada; fogueira; cinzas; tronco_queimado; entulho; tambor_fogo; tocha_fincada; lamparina_acesa; garrafa_vela; luz_jardim; vela_acesa |
| `fogo.gasolina` | min 2,2, evapora_min 90 |
| `fogo.radia_acima` | 0,45 |
| `fogo.radia_min` | 1,6 |
| `fogo.radia_m` | 1,4; 3,4 |
| `fogo.rajada` | fumaca 0,6, raio_m 2,8, gravidade 0,45, pega 0,55, mao_quente_fumaca 0,25 |
| `fumaca.foco_m3_min` | 5,5 |
| `fumaca.fresta_min` | 0,004 |
| `fumaca.assenta_min` | 0,01 |
| `fumaca.sobe_mult` | 2,2 |
| `fumaca.co_sai_min` | 0,01 |
| `fumaca.fora_m` | 7 |
| `fumaca.sala_m3` | 30 |
| `fumaca.passo_s` | 0,5 |
| `fumaca.vao_m3_min` | 9 |
| `fumaca.porta_m3_min` | 16 |
| `fumaca.escada_m3_min` | 14 |
| `fumaca.cruzada` | 1,8 |
| `fumaca.vento` | 1,6 |
| `fumaca.foco_co` | 1,6 |
| `fumaca.fora_peso` | 0,5 |
| `fumaca.chama.fogueira` | 0,09; 0,02 |
| `fumaca.chama.tambor_fogo` | 0,07; 0,03 |
| `fumaca.chama.tocha_fincada` | 0,03; 0,006 |
| `fumaca.chama.lamparina_acesa` | 0,006; 0,002 |
| `fumaca.chama.garrafa_vela` | 0,001; 0,0004 |
| `fumaca.chama.braseiro` | 0,035; 0,035 |
| `fumaca.chama.churrasqueira` | 0,05; 0,02 |
| `fumaca.chama.fogao_lenha` | 0,02; 0,006 |
| `fumaca.chama.fogareiro` | 0,002; 0,004 |
| `fumaca.chama.lampiao` | 0,002; 0,002 |
| `fumaca.chama.vela_acesa` | 0,0004; 0,0002 |
| `fumaca.veneno.min` | 0,014 |
| `fumaca.veneno.acima` | 0,06 |
| `fumaca.veneno.melhora_min` | 0,004 |
| `fumaca.veneno.avisa` | 0,18; 0,4 |
| `fumaca.veneno.acorda` | 0,35 |
| `fumaca.veneno.acorda_chance` | 0,5 |
| `fumaca.veneno.desmaia` | 0,68 |
| `fumaca.veneno.mata` | 1 |
| `fumaca.veneno.frase_cada_min` | 25 |
| `ambiente.perto_m` | 26 |
| `ambiente.roda_min` | 10 |
| `ambiente.molhado_min` | 45 |
| `ambiente.ninho` | 0,3 |
| `ambiente.goteira` | 0,42 |
| `ambiente.vazamento` | 0,36 |
| `ambiente.alagado` | 0,4 |
| `ambiente.mofada` | 0,1 |
| `ambiente.chuva_entra` | 0,25 |
| `ambiente.seca_ponto` | 0,055 |
| `ambiente.seca_max` | 0,42 |
| `ambiente.silica_enche_dia` | 0,22 |
| `ambiente.desumidificador_balde_l` | 12 |
| `ambiente.desumidificador_lh` | 0,5 |
| `ambiente.limite` | -0,45; 0,65 |
| `ambiente.calor` | aparelho_kw 6, fogo 12, ventilador -2,5, min -4, max 40, min_para_mudar 14 |
| `ambiente.mofo.acima` | 0,68 |
| `ambiente.mofo.sobe_dia` | 0,11 |
| `ambiente.mofo.desce_dia` | 0,02 |
| `ambiente.mofo.ventila_corta` | 0,75 |
| `ambiente.mofo.ini` | mofada 0,45; 0,95, abandonada 0; 0,3, saqueada 0; 0,35, habitada 0; 0,12, queimada 0; 0,1 |
| `ambiente.mofo.sereno_ninho` | 0,9 |
| `ambiente.mofo.sereno_dia` | 0,18 |
| `ambiente.mofo.vira_ninho_em` | 0,92 |
| `ambiente.mofo.vira_ninho_dia` | 0,08 |
| `ambiente.mofo.litoral` | 1,35 |
| `ambiente.mofo.subsolo` | 0,3 |
| `ambiente.sujeira.ini` | habitada 0,12, abandonada 0,45, saqueada 0,6, mofada 0,65, queimada 0,8 |
| `ambiente.sujeira.dia` | 0,012 |
| `ambiente.sujeira.cadaver_dia` | 0,25 |
| `ambiente.sujeira.lixo_dia` | 0,05 |
| `ambiente.sujeira.podre_dia` | 0,03 |
| `ambiente.sujeira.sangue_dia` | 0,03 |
| `ambiente.sujeira.limpa` | 0,55 |
| `ambiente.sujeira.limpa_seco` | 0,3 |
| `ambiente.ratos` | sobe_dia 0,14, desce_dia 0,1, ini 0,35, roe_noite 0,45, gato_dia 0,35, som_h 0,35, lepto_noite 0,01, ve_em 0,3, chega_acima 0,45, chega_dia 0,35 |
| `ambiente.baratas` | sobe_dia 0,2, desce_dia 0,08, ini 0,4, ve_em 0,35, chega_acima 0,3, chega_dia 0,55 |
| `ambiente.segundos` | limpar 7, vedar 6, goteira 12, cano 10 |
| `ambiente.frase_cada_min` | 360 |
| `ambiente.conta_min` | 5 |
| `ambiente.parede` | 0,5 |
| `ambiente.parede_h` | 40; 5 |
| `ambiente.chama_seca` | 0,05 |
| `ambiente.vento` | cruzado 1,7, vao 0,6, porta 0,06, ventilador 0,18, fresta 0,03, volume 45, casa 0,3 |
| `ambiente.secar` | parado 3, vento 0,5, rua_umida 0,6, rua_peso 6 |
| `ambiente.vedar_com` | fita_isolante; fita_silver; veda_rosca; jornal; retalho; atadura_suja; saco_estopa; pano_limpo; toalha; lencol |

</details>

## inicio



<details><summary>88 números em <code>balance/inicio.json</code></summary>

| Nome | Valor |
|---|---|
| `celular.tela_min` | 540 |
| `celular.parado_min` | 7200 |
| `celular.poupa_gasto` | 0,45 |
| `celular.flash_min` | 200 |
| `celular.nasce_carga` | 0,62; 0,9 |
| `celular.aviso` | 0,2; 0,08 |
| `celular.molha` | 0,55 |
| `celular.seca` | 0,2 |
| `celular.margem` | rua 4, teto 13, temporal 7, por_dia 0,12, max 60 |
| `celular.chegou_m` | 14 |
| `celular.refaz_m` | 45 |
| `celular.detalhe_m` | 90 |
| `celular.refaz_s` | 4 |
| `celular.rota` | passo_m 32, liga_m 20, entra_m 420, reto_m 110, fora_da_via 1,7, volta_m 900, ponta_m 120 |
| `celular.luz` | cor #9db8d8, alcance 3,2, forca 0,28, flash_cor #dfe8f2, flash_m 7,5, flash_forca 0,62, flash_abre 0,95 |
| `celular.carga.tomada_min` | 150 |
| `celular.carga.carro_min` | 210 |
| `celular.carga.bolso_enche` | 1,5 |
| `celular.carga.bolso_vem` | 0,15; 0,95 |
| `celular.carga.bolso_tomada_min` | 260 |
| `celular.carga.manivela_s` | 14 |
| `celular.carga.manivela_da` | 0,05 |
| `celular.carga.sol_min` | 620 |
| `celular.carga.sol_de` | 0,3 |
| `celular.rede.casas` | casa 0,42, barraco 0,2, casa_morro 0,38, palafita 0,12, mansao 0,95, bloco_superquadra 0,7, predio_orla 0,75, predio_comercial 0,9, lan_house 1, escola 0,6, biblioteca 0,9, hotel 0,9, ministerio 0,95, hospital 0,8, delegacia 0,7 |
| `celular.rede.antena` | 0,07 |
| `celular.rede.bairro_m` | 512 |
| `celular.rede.dura_d` | 9; 40 |
| `celular.rede.senha_s` | 7 |
| `celular.rede.cada_h` | 9 |
| `celular.rede.acerta_d` | 3 |
| `celular.rede.olha_m` | 190 |
| `celular.rede.lugares` | 3 |
| `celular.rede.alivia` | 0,06 |
| `celular.rede.uteis` | farmacia; posto_gasolina; mercadinho; posto_saude; delegacia; hospital; distribuidora; padaria; oficina; deposito_construcao |
| `celular.toque.minima` | 0,06 |
| `celular.toque.arma_s` | 2,6 |
| `celular.toque.espera_min` | 5 |
| `celular.toque.toca_min` | 40 |
| `celular.toque.cada_s` | 2,6 |
| `celular.toque.alcance` | 34 |
| `celular.toque.gasta` | 0,004 |
| `celular.toque.pisa_m` | 0,8 |
| `celular.toque.pisa` | 0,09 |
| `celular.toque.estraga` | 0,22 |
| `celular.toque.por_hora` | 0,05 |
| `celular.toque.descansa_h` | 30 |
| `celular.toque.longe_m` | 12; 42 |
| `celular.toque.bolso_min` | 14 |
| `celular.mensagens` | perto_m 90, longe_m 420 |
| `album.familias` | 6 |
| `album.retratos` | 4 |
| `album.chance` | 0,8 |
| `album.puxa` | 1,4 |
| `album.casa_m` | 70; 460 |
| `album.guardou` | antibiotico; 1; bandagem; 4; analgesico; 1; municao_revolver; 12; pilha; 4; feijao_cru_1kg; 2; arroz_1kg; 2; cafe_po; 1; corda; 1; lanterna; 1; bateria_bolso; 1 |
| `casa` | acalma 0,12 |
| `mochila.arma_de_fogo` | 0,05 |
| `mochila.kits.cozinha` | peso 4, leva faca_cozinha; 1; sardinha_lata; 2; bolacha; 1; agua_mineral; 2; vela; 2; fosforo; 1; bandagem; 1, surpresa cafe_po; 1; goiabada; 1; garrafa_termica; 1; abridor_lata; 1 |
| `mochila.kits.oficina` | peso 3, leva chave_inglesa; 1; lanterna; 1; pilha; 2; barra_cereal; 3; energetico; 1; agua_mineral; 2; bandagem; 1, surpresa pe_de_cabra; 1; bateria_bolso; 1; luva_couro; 1; fita_isolante; 1 |
| `mochila.kits.roca` | peso 3, leva facao; 1; rapadura; 2; carne_seca; 1; agua_mineral; 2; corda; 1; isqueiro; 1; bandagem; 1, surpresa estilingue; 1; chapeu_palha; 1; lamparina; 1; cantil; 1 |
| `mochila.kits.vigia` | peso 2, leva cassetete; 1; lanterna; 1; apito; 1; salgadinho; 2; agua_mineral; 2; bandagem; 1, surpresa spray_pimenta; 1; radio_comunicador; 1; bateria_bolso; 1; arma_choque; 1 |
| `mochila.kits.socorro` | peso 2, leva tesoura; 1; gaze_esteril; 2; esparadrapo; 1; alcool_70; 1; analgesico; 1; barra_cereal; 3; agua_mineral; 2; lanterna; 1, surpresa antibiotico; 1; soro_oral; 2; kit_primeiros; 1 |
| `mochila.kits.pescaria` | peso 2, leva peixeira; 1; vara_pesca; 1; farinha_mandioca; 1; carne_seca; 1; agua_mineral; 2; isqueiro; 1; bandagem; 1, surpresa sinalizador; 1; capa_chuva; 1; lanterna_cabeca; 1 |
| `mochila.fogo` | revolver; municao_revolver; 4; garrucha; cartucho; 2 |
| `tarefas.hora` | 6 |
| `tarefas.primeira_min` | 90 |
| `tarefas.alivio` | 0,12 |
| `tarefas.quanto.revistar` | 8; 14 |
| `tarefas.quanto.lugares` | 2; 3 |
| `tarefas.quanto.calado` | 2; 4 |
| `tarefas.quanto.longe` | 260; 420 |
| `tarefas.quanto.agua` | 2; 3 |
| `tarefas.quanto.cozinhar` | 1; 1 |
| `tarefas.quanto.reforco` | 1; 2 |
| `tarefas.quanto.conversa` | 1; 1 |
| `tarefas.quanto.ler` | 1; 2 |
| `tarefas.quanto.enterrar` | 1; 1 |
| `tarefas.quanto.fabricar` | 1; 2 |
| `tarefas.quanto.inteiro` | 1; 1 |
| `tarefas.quanto.combustivel` | 1; 1 |
| `tarefas.quanto.radio` | 1; 1 |
| `tarefas.premio.bolsa` | sacola |
| `tarefas.premio.de_m` | 60 |
| `tarefas.premio.ate_m` | 260 |
| `tarefas.premio.temas` | remedio antibiotico; 1; bandagem; 2; analgesico; 1; soro_oral; 2, comida feijoada_lata; 2; sardinha_lata; 3; agua_mineral; 3; pacoca; 2, arma municao_revolver; 6; cartucho; 4; faca_combate; 1, luz lanterna; 1; pilha; 4; bateria_bolso; 1; isqueiro; 1 e mais 1 |
| `jeitos` | folego primeira_viagem, sobreviver padrao, sufoco sem_choro |
| `jeito_fica` | mes; minutosPorDia; modo; ondas; familia; mochila; celular; morte_permanente; heranca; ciclo; banheiro; painel_para |

</details>

## Itens

Peso, espaço, tempo para vasculhar, comida que estraga, ferrugem e o que se acha nas casas.

<details><summary>161 números em <code>balance/itens.json</code></summary>

| Nome | Valor |
|---|---|
| `alcance_m` | 2,1 |
| `chao_m` | 1,8 |
| `mao` | kg 26, l 80 |
| `bolsos` | kg 2,6, item_kg 1,2, item_l 0,62 |
| `cintura` | n 2, n_cinto 4, item_kg 2,4, item_l 1,7 |
| `atravessado` | kg 6, min_l 0,6, max_l 9 |
| `bolsa` | kg_por_l 0,62, aperta 1,05, vazia 0,25, max_dentro 3 |
| `movel` | kg_por_l 0,9, kg_min 6 |
| `carga` | base_kg 15, aguenta 2, folga_l 6 |
| `tempo` | base_s 0,32, por_kg_s 0,17, por_l_s 0,05, fundo_s 0,32, escuro 1,7, escuro_abaixo 0,14, min_s 0,22, max_s 6, por_unidade_s 0,03, vidro_quebra 0,4, som_cada 2,2 |
| `abrir` | base_s 0,7, por_l_s 0,012, max_s 3,4, corpo_s 1,6, revirar 4, revirar_som 7 |
| `forcar.segundos` | 11 |
| `forcar.chance` | 0,55 |
| `forcar.por_nivel` | 0,05 |
| `forcar.gasta` | 0,06 |
| `forcar.corta` | 0,12 |
| `forcar.grade_som` | 85 |
| `forcar.ferramentas` | alavanca; martelo; marreta; chave_fenda; machado |
| `forcar.fator` | alavanca 1,45, marreta 1,2, machado 1,1, martelo 0,85, chave_fenda 0,8 |
| `vestir_s.padrao` | 2,4 |
| `vestir_s.cabeca` | 1 |
| `vestir_s.olhos` | 0,8 |
| `vestir_s.rosto` | 1,2 |
| `vestir_s.pescoco` | 1 |
| `vestir_s.maos` | 1,8 |
| `vestir_s.pes` | 4,5 |
| `vestir_s.pernas` | 4 |
| `vestir_s.tronco` | 2,6 |
| `vestir_s.casaco` | 3 |
| `vestir_s.costas` | 1,4 |
| `vestir_s.ombro` | 1 |
| `vestir_s.cintura` | 1,6 |
| `vestir_s.pulso` | 1 |
| `vestir_s.dedo` | 0,8 |
| `vestir_s.canelas` | 3 |
| `vestir_s.bracos` | 2,6 |
| `vestir_s.cintura_roupa` | 2 |
| `frescor.ref_c` | 24 |
| `frescor.q10` | 2 |
| `frescor.congela_c` | -2 |
| `frescor.congelado` | 0,02 |
| `frescor.geladeira_c` | 4 |
| `frescor.freezer_c` | -16 |
| `frescor.isopor` | 0,55 |
| `frescor.mofo` | 4 |
| `frescor.molhada` | 4 |
| `frescor.molhada_de` | 0,35 |
| `frescor.lata` | 1 |
| `frescor.lata_quente_c` | 38 |
| `frescor.aberta_dias` | 2 |
| `frescor.vira_massa` | 2,4 |
| `frescor.niveis` | 0,78; 0,5; 0,25; 0,08 |
| `frescor.sol` | 6 |
| `umidade` | chuva_min 0,02, bolsa 0,22, bolsa_impermeavel 0, seca_min 0,0035, seca_dentro 0,0009, chao_chuva_h 0,7, papel_estraga_h 0,09, papel_de 0,4, silica 0,5, silica_dia 0,12, silica_de 0,5 |
| `ferrugem` | de 0,25, por_h 0,0025, maresia 1,7, piso 0,12 |
| `luz.pilha_min` | 420 |
| `luz.aviso` | 0,12 |
| `luz.por_item` | lanterna 420, lanterna_cabeca 600, lanterna_moto 900, luz_solar 660, oculos_noturnos 240, radio_comunicador 720, radio_pilha 900 |
| `luz.chuva_apaga` | 0,3 |
| `luz.vento_apaga` | 0,55 |
| `luz.pilha_nova` | 0,55; 1 |
| `luz.medo_apagou` | 0,12 |
| `luz.medo_escuro_abaixo` | 0,2 |
| `comer` | s_por_kg 22, min_s 1,6, max_s 14, abrir_s 3,5, abrir_faca_s 8, abrir_chao_s 26, abrir_chao_perde 0,25, corte_chance 0,16, corte_faca 0,05, corte_grav 0,12, faca_gasta 0,03, junta_min 0,12 |
| `beber` | s_por_l 9, min_s 1,1, gole_l 0,5, direto_l 0,6, direto_s 5 |
| `encher` | s_por_l 3,2, min_s 1, max_s 60, despejar_s 1,2 |
| `ler` | papel_s 3,5, pagina_min 26, luz_min 0,2, usos_por_pagina 7, dificuldade 0,45, tedio 0,05, relido 0,35 |
| `som` | vasculhar 5, largar 4, largar_metal 9, lata_no_chao 16 |
| `cheiro` | podre 0,35, sangue 0,25, sujo 0,1, fechado 0,35, max 1 |
| `roupa.rasgo` | 0,75; 0,5; 0,25 |
| `roupa.sujo` | 0,25; 0,55; 0,85 |
| `roupa.sangue` | 0,12; 0,4; 0,75 |
| `cond` | 0,8; 0,55; 0,3; 0,1 |
| `inicial.roupas` | tronco camiseta; camisa_social; regata, pernas calca_jeans; calca_moletom; bermuda, pes tenis; sandalia; chinelo |
| `inicial.bolsos` | chave; 1; dinheiro; 0,7; isqueiro; 0,25; documento; 0,8 |
| `inicial.casa` | bolacha; 0,35 |
| `nomes.f` | Aparecida; Rosângela; Marlene; Tereza; Jussara; Neide; Cícera; Luana; Débora; Raimunda; Ivone; Patrícia; Sueli; Vanessa; e mais 6 |
| `nomes.m` | Valdir; Josué; Cleiton; Raimundo; Osvaldo; Edson; Wellington; Severino; Ademir; Gilberto; Nélson; Jair; Robson; Damião; e mais 6 |
| `nomes.sobrenomes` | da Silva; dos Santos; Oliveira; Souza; Pereira; Ferreira; Alves; Lima; Gomes; Ribeiro; Martins; Carvalho; Rocha; Nascimento; e mais 6 |
| `saque.dias_antes` | 11 |
| `saque.taxa_dia` | padrao 0,018, mercadinho 0,085, farmacia 0,1, hospital 0,08, posto_saude 0,075, posto_gasolina 0,075, distribuidora 0,08, padaria 0,055, bar 0,045, restaurante 0,045, quiosque_praia 0,05, feira_coberta 0,07, comercio_quadra 0,05, predio_comercial 0,03 e mais 46 |
| `saque.rua_dia` | 0,05 |
| `saque.corpo_dia` | 0,03 |
| `saque.fator_macro` |  |
| `saque.sobra.comida` | 0,11 |
| `saque.sobra.bebida` | 0,12 |
| `saque.sobra.medico` | 0,09 |
| `saque.sobra.remedio` | 0,07 |
| `saque.sobra.arma` | 0,1 |
| `saque.sobra.municao` | 0,03 |
| `saque.sobra.luz` | 0,12 |
| `saque.sobra.pilha` | 0,08 |
| `saque.sobra.bolsa` | 0,35 |
| `saque.sobra.combustivel` | 0,08 |
| `saque.sobra.tabaco` | 0,15 |
| `saque.sobra.ferramenta` | 0,45 |
| `saque.sobra.material` | 0,75 |
| `saque.sobra.roupa` | 0,75 |
| `saque.sobra.dinheiro` | 0,5 |
| `saque.sobra.outros` | 0,85 |
| `saque.por_estado` | habitada 1,15, nova 1,1, abandonada 0,72, saqueada 0,95, mofada 0,7, queimada 0,25, ruina 0,35 |
| `saque.por_renda` | 0,72; 1; 1,15; 1,3 |
| `saque.ajuste` | 0,86 |
| `saque.nasce_dias.pe` | 0; 3 |
| `saque.nasce_dias.habitada` | 0; 6 |
| `saque.nasce_dias.comida` | 2; 26 |
| `saque.nasce_dias.padrao` | 0; 40 |
| `saque.cond.habitada` | 0,55; 1 |
| `saque.cond.abandonada` | 0,3; 0,95 |
| `saque.cond.saqueada` | 0,2; 0,85 |
| `saque.cond.mofada` | 0,15; 0,75 |
| `saque.cond.queimada` | 0,05; 0,4 |
| `saque.cond.padrao` | 0,3; 0,95 |
| `saque.chave_casa` | 0,3 |
| `saque.volta` | horas_min 18, taxa_dia 0,05 |
| `saque.leva_npc_kg` | 6 |
| `saque.aberto` | 0,92 |
| `saque.aberto_resta` | 0,1; 0,6 |
| `saque.max_rolos` | 14 |
| `saque.inicio.kcal` | 3600 |
| `saque.inicio.agua_l` | 1,5 |
| `saque.inicio.dano` | 12 |
| `saque.inicio.raio_m` | 26 |
| `saque.inicio.max` | 7 |
| `saque.inicio.grupos` | despensa 3, enlatado 4, biscoito 2 |
| `saque.inicio.armas` | faca_cozinha 3, cabo_vassoura 3, martelo 1, panela 1 |
| `saque.comeram.macro` | planalto 0,36, serra 1,4, litoral 0,75 |
| `saque.comeram.casa` | 0,55 |
| `saque.comeram.loja` | 0,65 |
| `saque.comeram.cena` | 1,6 |
| `saque.comeram.enche_kcal` | 700 |
| `saque.comeram.enche_pesa` | 0,8 |
| `saque.comeram.enche_lim` | 0,15; 1,6 |
| `saque.comeram.cena_kcal` | 350 |
| `saque.comeram.habitada` | 0,45 |
| `saque.comeram.casa_dia` | 0,02 |
| `saque.comeram.loja_dia` | 0,028 |
| `saque.comeram.casas` | casa_simples; casa_media; sobrado; barraco; casa_morro; mansao; casa_sitio; palafita; sobrado_colonial; bloco_superquadra; predio_orla |
| `saque.corpo_vestido` | 0,8 |
| `saque.grupo_por_renda.valor` | 0,4; 0,8; 1,5; 2,6 |
| `saque.grupo_por_renda.eletro` | 0,6; 1; 1,3; 1,6 |
| `saque.grupo_por_renda.livro` | 0,6; 1; 1,3; 1,6 |
| `saque.grupo_por_renda.remedio_casa` | 0,8; 1; 1,1; 1,3 |
| `saque.grupo_por_renda.alcool` | 0,9; 1; 1; 1,4 |
| `saque.grupo_por_renda.fe` | 1,4; 1; 0,8; 0,6 |
| `saque.grupo_por_renda.arma_fogo` | 0,4; 0,45; 0,65; 1 |
| `saque.grupo_por_renda.enlatado` | 1,1; 1; 0,95; 0,8 |
| `saque.grupo_por_renda.roupa_trabalho` | 1,6; 1; 0,5; 0,2 |
| `saque.grupo_por_macro.litoral` | pesca 1,6, praia 1,5, peixaria 1,4, roupa_frio 0,5 |
| `saque.grupo_por_macro.serra` | roupa_frio 1,5, lenha 1,3 |
| `saque.grupo_por_macro.planalto` | roupa_frio 1,2, jardim 1,2 |
| `saque.grupo_por_regiao.superquadras` | remedio_casa 2,2, farmacia 1,8, hospital 1,6, livro 1,5, ferramenta 0,3, mecanica 0,25, obra 0,3, eletrica 0,4, combustivel 0,5, jardim 0,5 |
| `saque.grupo_por_regiao.cidade_satelite` | ferramenta 2, mecanica 2,2, obra 1,8, hidraulica 1,6, eletrica 1,4, remedio_casa 0,4, farmacia 0,35, hospital 0,45, policia 0,5 |
| `saque.grupo_por_regiao.esplanada` | eletro 2,2, eletrica 2, sala_controle 2, policia 1,6, escritorio 1,4, despensa 0,4, enlatado 0,5, ferramenta 0,4, remedio_casa 0,5, farmacia 0,5 |
| `saque.grupo_por_regiao.sol_da_chapada` | material 1,8, obra 2, jardim 1,8, animal 1,6, lenha 1,5, despensa 1,8, enlatado 1,3, louca 1,3, ferramenta 1,4, remedio_casa 0,6, farmacia 0,35, eletro 0,5 |
| `saque.grupo_por_regiao.cerrado` | jardim 1,6, animal 1,6, mapa 1,4, farmacia 0,4, eletro 0,4 |
| `saque.bolsa_cheia` | 0,35 |
| `saque.agua_chance` | 0,32 |
| `saque.gasolina_chance` | 0,4 |
| `saque.pilha_morta` | 0,35 |
| `saque.suja` | 0,16 |

</details>

## lume



Luz que a pessoa carrega, fogueira como coração do acampamento e fogo de rua. Quem lê: sim/lume.js e lume_*.js, sim/energia_luz.js, ui/hud_luz.js e render/lume.js. A noite vai das 18h às 5h (660 min do jogo, 27 min de relógio).

<details><summary>111 números em <code>balance/lume.json</code></summary>

| Nome | Valor |
|---|---|
| `mao.y` | 1,2 |
| `mao.cinto` | forca 0,5, alcance 0,62, abertura 1,15, y 0,95 |
| `mao.cabeca_y` | 1,72 |
| `mao.fraca` | 0,25 |
| `mao.falha` | 0,1 |
| `mao.falha_s` | 0,14 |
| `mao.falha_max` | 0,5 |
| `mao.segura_min` | 14 |
| `mao.troca_s` | 2,2 |
| `mao.volta_min` | 0,06 |
| `mao.escuro` | 0,24 |
| `mao.padrao` | modo feixe, cor #fff0cf, forca 0,9, abertura 0,62 |
| `mao.tipos.lanterna` | modo feixe, cor #fff1d2, forca 0,95, abertura 0,5 |
| `mao.tipos.lanterna_cabeca` | modo feixe, cor #eaf2ff, forca 0,8, abertura 0,72 |
| `mao.tipos.lanterna_moto` | modo feixe, cor #ffe2ad, forca 1,35, abertura 0,42 |
| `mao.tipos.tocha` | modo fogo, cor #ff8b38, forca 1,05, y 1,75 |
| `mao.tipos.vela` | modo vela, cor #ffb25e, forca 0,6, y 1,15 |
| `mao.tipos.vela_garrafa` | modo vela, cor #ffc06a, forca 0,72, y 1 |
| `mao.tipos.lamparina` | modo vela, cor #ff9f45, forca 0,85, y 1,05 |
| `mao.tipos.lampiao_gas` | modo lampiao, cor #ffd694, forca 1,05, y 0,95 |
| `mao.tipos.luz_solar` | modo lampada, cor #dfeaff, forca 0,55, y 1,1 |
| `mao.tipos.bastao_luminoso` | modo quimica, cor #7dff7a, forca 0,6, y 1,1 |
| `mao.tipos.lata_brasa` | modo vela, cor #ff6a2a, forca 0,4, y 0,95 |
| `mao.abriga_chuva` | lampiao_gas; vela_garrafa |
| `mao.solar` | enche_min 300, sol_de 0,18 |
| `mao.visao` | gasta_min 240, alcance 26, abertura 0,85, forca 1 |
| `tocha` | recua_m 2,8, arco 1,25, folga_s 5, tonto_s 0,7, empurra_m 0,7, agita 0,12, bicho_m 7, mato_s 0,012, mato_correndo_s 0,05, mato_seco 0,5, finca_s 1,4 |
| `fogueira.tipos.fogueira` | raio 6,5, seco 0,15, ve_m 55, gente 1 |
| `fogueira.tipos.tambor_fogo` | raio 5, seco 0,18, ve_m 42, gente 0,8 |
| `fogueira.tipos.braseiro` | raio 3,6, seco 0,2, ve_m 24, gente 0,3 |
| `fogueira.tipos.churrasqueira` | raio 3,2, seco 0,22, ve_m 22, gente 0,3 |
| `fogueira.tipos.fogao_lenha` | raio 3,4, seco 0,22, ve_m 10, gente 0,1 |
| `fogueira.tipos.tocha_fincada` | raio 1,9, seco 0,3, ve_m 30, gente 0,2 |
| `fogueira.alta_min` | 100 |
| `fogueira.brasa_raio` | 0,72 |
| `fogueira.alta_raio` | 1,12 |
| `fogueira.molhada_de` | 0,18 |
| `fogueira.molhada_ate` | 0,45 |
| `fogueira.chuva_tira` | 1,1 |
| `fogueira.chuva_molha` | 0,18 |
| `fogueira.encharca` | 0,8 |
| `fogueira.miolo` | 0,62 |
| `fogueira.cinza_quente_min` | 260 |
| `fogueira.cinza_morna_min` | 700 |
| `fogueira.brasa_acende` | 0,92 |
| `fogueira.seca_ser_s` | 0,026 |
| `fogueira.lento` | 0,62 |
| `fogueira.passo` | 0,5 |
| `fogueira.bando_de` | 5 |
| `fogueira.bando_pesa` | 0,1 |
| `fogueira.borda_m` | 1,1 |
| `fogueira.borda_s` | 2,2; 5 |
| `fogueira.borda_folga_s` | 9 |
| `fogueira.chama_cada_s` | 2,5 |
| `fogueira.chama_certeza` | 0,42 |
| `fogueira.claro_ate` | 0,35 |
| `fogueira.brasa_ve` | 0,25 |
| `fogueira.horda_m` | 150 |
| `fogueira.horda_chance` | 0,02 |
| `fogueira.gente_h` | 0,1 |
| `fogueira.gente_folga_h` | 10 |
| `fogueira.seca_roupa_min` | 0,022 |
| `fogueira.seca_lenha_min` | 0,03 |
| `fogueira.seca_m` | 2,6 |
| `fogueira.seca_acao_s` | 9 |
| `fogueira.seca_acao` | 0,45 |
| `fogueira.carvao_min_cada` | 45 |
| `fogueira.carvao_s` | 7 |
| `fogueira.carvao_max` | 4 |
| `fogueira.corpo_s` | 6 |
| `fogueira.corpo_min` | 45 |
| `fogueira.sopra_s` | 3 |
| `fogueira.sopra_chance` | 0,7 |
| `roda.raio_m` | 5 |
| `roda.comeca_s` | 6 |
| `roda.cada_s` | 16; 30 |
| `roda.pista_chance` | 0,45 |
| `roda.pista_folga_min` | 90 |
| `roda.pista_de_m` | 60 |
| `roda.pista_ate_m` | 340 |
| `roda.mente_falso` | 0,75 |
| `roda.mente_interesseiro` | 0,35 |
| `roda.descobre_m` | 16 |
| `roda.panico_min` | 0,05 |
| `roda.solidao_min` | 0,03 |
| `roda.estresse_min` | 0,02 |
| `roda.tristeza_min` | 0,012 |
| `roda.lugares` | mercadinho; farmacia; posto_gasolina; delegacia; hospital; posto_saude; padaria; oficina; borracharia; escola; igreja; deposito_construcao; distribuidora; galpao; e mais 2 |
| `rua.de_h` | 18,5 |
| `rua.ate_h` | 4 |
| `rua.chance_min` | 0,012 |
| `rua.folga_min` | 150 |
| `rua.de_m` | 34 |
| `rua.ate_m` | 72 |
| `rua.some_m` | 190 |
| `rua.max` | 4 |
| `rua.peso` | tambor 3, cinza 3, morna 1,4, vela 1 |
| `rua.gente` | 0,45 |
| `rua.queima` | 90; 300 |
| `rua.saiu` | 20; 420 |
| `rua.achados` | vela_garrafa; lata_vazia; garrafa_vidro; carvao; lamparina; pilha; fosforo; cigarro; bastao_luminoso |
| `rua.achados_n` | 1; 3 |
| `rua.jardim_chance` | 0,5 |
| `rua.jardim_max` | 4 |
| `luz_de_chao.tipos.luz_jardim` | item luz_solar, modo solar |
| `luz_de_chao.tipos.lamparina_acesa` | item lamparina, modo chama, vento 0,5, chuva 1 |
| `luz_de_chao.tipos.garrafa_vela` | item vela_garrafa, modo chama, vento 0,05, chuva 0,12 |
| `luz_de_chao.tipos.tocha_fincada` | item tocha, modo chama, vento 0, chuva 1 |
| `luz_de_chao.tipos.refletor_obra` | item refletor, modo cabo |
| `luz_de_chao.cabo_m` | 14 |
| `luz_de_chao.refletor_w` | 300 |

</details>

## Mundo

Geração do mapa e blocos.

<details><summary>17 números em <code>balance/mundo.json</code></summary>

| Nome | Valor |
|---|---|
| `miudeza` | vezes 1, beirada 2,1, aberto 0,62, vento 1,7 |
| `sangue` | vezes 1 |
| `carros` | vezes 1, queimado 0,22, batido 0,6 |
| `plantas` | vezes 1 |
| `favela` | degrau_m 0,75 |
| `inicio` | raio_m 130, acaso 0,35, tentativas 24 |
| `desgaste.ate_dia` | 1825 |
| `desgaste.pressa` | 1,5 |
| `desgaste.longe_m` | 26 |
| `desgaste.chao_por_setor` | 420 |
| `desgaste.chao_dia` | 12 |
| `desgaste.terra_dia` | 420 |
| `desgaste.por_predio` | 70 |
| `desgaste.area_por_ponto` | 7 |
| `desgaste.pesos` | reboco 4, vidro 2,4, telhado 1,4, mato 1,6, mofo 1,6 |
| `desgaste.dia` | reboco 40, vidro 20, telhado 200, mato 150, mofo 60 |
| `desgaste.erosao` | chuva_min 0,35, horas_por_sulco 5, max_por_setor 26, comprimento 18, corte_m 0,11, fundo_m 0,24 |

</details>

## Cozinha e oficina

Panela, cura, capricho, erro, armadilha e conserto.

<details><summary>187 números em <code>balance/oficio.json</code></summary>

| Nome | Valor |
|---|---|
| `alcance_m` | 2,2 |
| `cond_min` | 0,12 |
| `divide` | corda; arame; fio_cobre; barbante; lona; lona_plastica; chapa_zinco; tela_arame; mangueira; cimento_saco; areia_saco; pneu_item; camara_ar; couro; e mais 15 |
| `xp` | por_hora 1, minimo 0,12, maximo 1,6 |
| `cozinha.podre` | 0,14 |
| `cozinha.velho` | 0,4 |
| `cozinha.bocas` | fogao 4, fogao_lenha 3, trailer_lanche 4, churrasqueira 2, fogueira 2, fogareiro 1, braseiro 1, tambor_fogo 1, padrao 1 |
| `cozinha.forno` | fogao; fogao_lenha; trailer_lanche |
| `cozinha.chapa` | churrasqueira; fogueira; tambor_fogo; braseiro; fogao_lenha; fogao |
| `cozinha.calor.gas` | forca 1, graus 250, prazer 0 |
| `cozinha.calor.lenha` | forca 0,86, graus 290, prazer 0,4 |
| `cozinha.calor.alcool` | forca 0,62, graus 170, prazer -0,1 |
| `cozinha.aquece` | 0,36 |
| `cozinha.massa_fogao` | 0,35 |
| `cozinha.esfria_min` | 34 |
| `cozinha.cozinha_de` | 84 |
| `cozinha.frita_de` | 125 |
| `cozinha.ferve_de` | 95 |
| `cozinha.evapora_l_min` | 0,011 |
| `cozinha.evapora_pressao` | 0,0022 |
| `cozinha.pressao_rapidez` | 2,5 |
| `cozinha.pressao_solta` | 107 |
| `cozinha.ponto` | cru 0,6, quase 0,92, passa 1,45, desmancha 2,3 |
| `cozinha.passa_seco` | 0,18 |
| `cozinha.mexer` | gruda_min 0,035, solta 0,45, segundos 5 |
| `cozinha.queima_min` | 0,055 |
| `cozinha.queima_grudado` | 0,02 |
| `cozinha.queimado` | 0,55 |
| `cozinha.carvao` | 1,4 |
| `cozinha.fogo_oleo_min` | 0,03 |
| `cozinha.fogo_forca` | 0,35 |
| `cozinha.estoura.queimou` | 0,5 |
| `cozinha.estoura.chance_min` | 0,07 |
| `cozinha.estoura.raio_m` | 1,6 |
| `cozinha.estoura.alcance_som` | 45 |
| `cozinha.estoura.queimadura` | 0,25; 0,55 |
| `cozinha.qualidade` | base 0,5, nivel 0,05, abaixo 0,12, escuro 0,16, cansaco 0,12, panico 0,14, sorte 0,07, chute 2 |
| `cozinha.erro` | base 0,04, abaixo 0,1, nivel 0,006, prazer -1,4 |
| `cozinha.aproveita` | base 0,86, nivel 0,011, porcoes 0,35 |
| `cozinha.prazer.tempero` | 0,5 |
| `cozinha.prazer.sem_tempero` | -0,6 |
| `cozinha.prazer.gordura` | 0,2 |
| `cozinha.prazer.mistura` | 0,45 |
| `cozinha.prazer.troca` | -0,35 |
| `cozinha.prazer.troca_max` | -0,9 |
| `cozinha.prazer.qualidade` | 2 |
| `cozinha.prazer.duro` | -1,4 |
| `cozinha.prazer.passado` | -0,9 |
| `cozinha.prazer.grudou` | -0,8 |
| `cozinha.prazer.lata` | -0,4 |
| `cozinha.prazer.requentado` | -0,4 |
| `cozinha.prazer.velho` | -0,6 |
| `cozinha.prazer.min` | -3 |
| `cozinha.prazer.max` | 5,5 |
| `cozinha.contamina` | velho 0,45, podre 0,9, fogo_mata 0,12, cru 0,5, agua_crua 0,35, agua_turva 0,6, sujo 0,12, quimica 0,7 |
| `cozinha.brava` | cozida 0,55, crua 1 |
| `cozinha.apito` | graus 105, cada_min 3, alcance 15 |
| `cozinha.queimada_kcal` | 0,35 |
| `cozinha.queimada_prazer` | -2 |
| `cozinha.prato` | sai_a 88, esfria_min 30, ambiente 24, quente 50, morno 34 |
| `cozinha.requentar` | minutos 4, graus 78, mata 0,35 |
| `cozinha.porcoes_escala` | 0,34; 2 |
| `cozinha.gosto` | estresse 0,035, tedio 0,06, tristeza 0,02 |
| `cozinha.lavar` | litros 0,4, segundos 8 |
| `cozinha.avisa_m` | 7 |
| `cozinha.avisa_queimado_m` | 16 |
| `cozinha.cheiro` | sei_m 24, cozinhando 0,45, fritura 0,62, carne 0,15, queimado 0,8, cafe 0,35, agua 0, varal 0,14, raio_m 24 |
| `cura.varal_kg` | 4 |
| `cura.jirau_kg` | 6 |
| `cura.sol` | 1 |
| `cura.vento` | 0,3 |
| `cura.umido_de` | 0,55 |
| `cura.umido_ate` | 0,92 |
| `cura.coberto` | 0,3 |
| `cura.chuva_volta` | 0,35 |
| `cura.fumaca` | 1 |
| `cura.fumaca_m` | 1,7 |
| `cura.mosca_h` | 0,012 |
| `cura.mosca_salgado` | 0,15 |
| `cura.mofo_de` | 0,8 |
| `cura.mofo_h` | 0,02 |
| `cura.conservar` | 0,6 |
| `cura.recolher_s` | 5 |
| `cura.pendurar_s` | 6 |
| `capricho.gambiarra` | tempo 0,42, material 0,7, base 0,36, teto 0,6, erro 0,04 |
| `capricho.bem_feito` | tempo 1, material 1, base 0,68, teto 1, erro 0 |
| `qualidade.nivel` | 0,04 |
| `qualidade.abaixo` | 0,1 |
| `qualidade.bancada` | 0,09 |
| `qualidade.sem_bancada` | -0,03 |
| `qualidade.escuro` | -0,26 |
| `qualidade.escuro_de` | 0,35 |
| `qualidade.cansaco` | -0,22 |
| `qualidade.cansaco_de` | 55 |
| `qualidade.dor` | -0,15 |
| `qualidade.panico` | -0,2 |
| `qualidade.cercado` | -0,12 |
| `qualidade.ferramenta` | 0,1 |
| `qualidade.material` | 0,18 |
| `qualidade.sorte` | 0,05 |
| `qualidade.min` | 0,12 |
| `tempo` | nivel 0,045, falta 0,14, minimo 0,55, bancada 0,85, escuro 1,35, serra 0,6 |
| `erro` | base 0,02, abaixo 0,13, nivel 0,01, escuro 0,08, cansaco 0,24, cercado 0,06, panico 0,1, max 0,7, perde 0,45, salva 0,5, pior 0,55 |
| `escuro_nao_da` | 0,05 |
| `cercado_m` | 7 |
| `projeto_min` | 60 |
| `projeto_volta` | 0,8 |
| `prazo` | base 0,75, qualidade 0,6, avisa 0,28, sobra 0,6, pancada_h 4 |
| `ferramenta_gasta_h` | 0,012 |
| `esforco` | folego 0,02, kcal_h 70 |
| `acerto` | estresse 0,02, tedio 0,05 |
| `rasgar` | retalho_kg 0,05, rende 0,72, sem_corte 0,6, segundos 5, max 12 |
| `desmontar.motor_w` | 85 |
| `desmontar.perde_cond` | 0,45 |
| `desmontar.obra` | 0,5 |
| `desmontar.fator_vida` | 1 |
| `desmontar.minutos_devolve` | 15 |
| `desmontar.minutos_max` | 60 |
| `desmontar.materiais` | madeira madeira, metal metal, tecido tecido, palha tecido, corda tecido |
| `desmontar.madeira.volta` | tabua 0,016, sarrafo 0,012, prego 0,045 |
| `desmontar.madeira.ferramentas` | #martelo\\|#alavanca\\|#marreta\\|#serrote\\|#machado |
| `desmontar.madeira.minutos_vida` | 0,16 |
| `desmontar.madeira.som` | martelo |
| `desmontar.metal.volta` | sucata_metal 0,012, parafuso 0,035 |
| `desmontar.metal.ferramentas` | #chave_inglesa\\|#chave_fenda\\|#marreta\\|#alavanca |
| `desmontar.metal.minutos_vida` | 0,17 |
| `desmontar.metal.som` | latas |
| `desmontar.tecido.volta` | retalho 0,085, sarrafo 0,01 |
| `desmontar.tecido.ferramentas` | #faca\\|#facao\\|tesoura |
| `desmontar.tecido.minutos_vida` | 0,16 |
| `desmontar.tecido.som` | null |
| `desmontar.eletrico.volta` | sucata_eletronica 1,2, fio_cobre 0,5 |
| `desmontar.max` | tabua 4, sarrafo 3, prego 12, sucata_metal 3, parafuso 8, retalho 10 |
| `partes.conjuntos.cabo_lamina` | cabo gasta 0,4, lamina gasta 1 |
| `partes.conjuntos.cabo_cabeca` | cabo gasta 1, cabeca gasta 0,45 |
| `partes.conjuntos.cano_mecanismo` | cano gasta 0,5, mecanismo gasta 1 |
| `partes.itens` | facao cabo_lamina, faca_cozinha cabo_lamina, peixeira cabo_lamina, foice cabo_lamina, serrote cabo_lamina, tesoura cabo_lamina, cutelo cabo_lamina, lanca_facao cabo_lamina, faca_improvisada cabo_lamina, faca_combate cabo_lamina, machado cabo_cabeca e mais 21 |
| `partes.conserta.afiar` | lamina; cabeca |
| `partes.conserta.amarrar_de_novo` | cabo |
| `partes.conserta.limpar_arma` | mecanismo |
| `partes.conserta.desentortar` | cabeca |
| `partes.fora` | cabo_novo |
| `partes.doador_min` | 15 |
| `partes.troca.cabo` | papeis papel cabo, aceita #madeira_fina; papel fixa, aceita #fixa*0.5, ferramentas #faca\\|#facao\\|#serrote\\|tesoura, minutos 20, habilidade carpintaria, nivel 0, dificuldade 0,2 |
| `partes.troca.lamina` | papeis papel chapa, aceita sucata_metal*2; barra_ferro; papel fixa, aceita #fixa*0.5, ferramentas #martelo\\|#marreta; #afia\\|tijolo\\|pedra, minutos 45, habilidade mecanica, nivel 2, dificuldade 0,4 |
| `partes.troca.cabeca` | papeis papel ferro, aceita sucata_metal*3; barra_ferro; vergalhao*2; papel fixa, aceita #fixa*0.5, ferramentas #martelo\\|#marreta, minutos 50, habilidade mecanica, nivel 2, dificuldade 0,4 |
| `conserto` | bem_feito 1,2, gambiarra 0,75, gambiarra_perda 1,7, nivel 0,05, teto_min 0,25, pequeno 0,03 |
| `brasa` | minutos 330, chuva 5, aviso 0,2 |
| `filtro` | segundos_l 7, tira_turva 0,85, contato 0,35, coador 0,45 |
| `apito_isca` | espera_min 4, toca_s 75, cada_s 3, alcance_m 42 |
| `armadilhas.cada_s` | 0,2 |
| `armadilhas.armar_s` | 9 |
| `armadilhas.recolher_s` | 6 |
| `armadilhas.pregos` | usos 6 |
| `armadilhas.laco.raio` | 0,45 |
| `armadilhas.laco.segura_s` | 35; 95 |
| `armadilhas.laco.gasta` | 0,5 |
| `armadilhas.laco.dano` | 3 |
| `armadilhas.caca` | chance_h 0,035, isca 2,4, mato 2,2, dentro 0, noite 1,4, gente_m 9, laco 0,7, foge_h 30 |
| `funcoes.tempera.medidas` | alho; cebola; tempero_caseiro*0.02kg; tucupi*0.1kg; pimenta; tomate_seco*2; sal*0.01kg; #tempero*0.02kg |
| `funcoes.tempera.menos` | acucar; melado; mel |
| `funcoes.gordura_panela.medidas` | oleo*0.03kg; banha*0.03kg; margarina*0.04kg |
| `funcoes.adoca.medidas` | acucar*0.04kg; rapadura*0.05kg; melado*0.05kg; mel*0.05kg; leite_condensado*0.2kg |
| `funcoes.leite.medidas` | leite_fresco*0.5kg; leite_caixa*0.5kg; leite_po*0.08kg; coco_verde; coco_seco*0.5 |
| `funcoes.carnes.medidas` | carne_crua*0.5kg; frango_cru*0.5kg; carne_caca*0.5kg; linguica*0.35kg; charque*0.35kg; carne_defumada*0.3kg; carne_seca*0.3kg; salsicha_lata; carne_lata; #carne*0.4kg |
| `funcoes.carnes.menos` | visceras |
| `funcoes.peixes.medidas` | peixe_cru*0.5kg; caranguejo*3; peixe_salgado*0.3kg; peixe_defumado*0.3kg; sardinha_lata*2; atum_lata*2; #peixe*0.4kg |
| `funcoes.proteinas.medidas` | carne_crua*0.5kg; frango_cru*0.5kg; carne_caca*0.5kg; linguica*0.35kg; charque*0.35kg; carne_defumada*0.3kg; carne_seca*0.3kg; peixe_cru*0.5kg; ovo*4; salsicha_lata; sardinha_lata*2; #proteina*0.4kg |
| `funcoes.proteinas.menos` | leite_fresco; leite_po; leite_caixa; feijao_cru_1kg; visceras; racao; racao_lata |
| `funcoes.legumes.medidas` | batata*4; abobora*0.8kg; tomate*5; milho_lata*2; ervilha_lata*2; couve*3; mandioca*0.6kg; #legume*0.6kg |
| `funcoes.legumes.menos` | conserva_legumes |
| `funcoes.frutas.medidas` | banana*4; manga*2; laranja*3; mamao*0.6kg; goiaba*4; caju*4; abacaxi*0.6kg; #fruta*0.5kg |
| `funcoes.frutas.menos` | pequi; coco_verde; coco_seco |
| `funcoes.amarra.medidas` | barbante; arame*0.4; corda*0.4; fita_silver*4u; fio_cobre*0.4; retalho*3; fita_isolante*7u |
| `funcoes.cabo.medidas` | cabo_vassoura; sarrafo; cano_pvc; cabo_quebrado*2 |
| `funcoes.madeira_fina.medidas` | sarrafo; lenha; cabo_vassoura; cabo_quebrado*2; tabua*0.5 |
| `funcoes.fixa.medidas` | prego*4; parafuso*3; arame*0.4; fita_silver*4u |
| `funcoes.fita_cola.medidas` | fita_silver*4u; fita_isolante*6u |
| `funcoes.chapa.medidas` | sucata_metal; chapa_zinco*0.4; tela_arame*0.8 |
| `funcoes.pano_corte.medidas` | retalho*2; lencol*0.25; toalha*0.4; saco_estopa*0.4; #pano*0.15kg |
| `funcoes.pano_corte.menos` | pano_limpo; atadura_suja; cobertor; roupa_crianca; poncho_cobertor; fralda; pelucia; saco_dormir; rede_dormir |
| `funcoes.linha_agulha.medidas` | agulha_linha*4u; kit_sutura*2u |
| `funcoes.papel_velho.medidas` | jornal*2; papelao_item; revista*2; caderno |
| `funcoes.lamina.medidas` | faca_cozinha; peixeira; tesoura; chave_fenda; faca_improvisada; #caco |
| `funcoes.pote.medidas` | lata_vazia; garrafa_agua; vidro_conserva; garrafa_pet |
| `funcoes.plastico_fino.medidas` | saco_plastico*2; sacola_plastica*3; lona_plastica*0.3; lona*0.2 |
| `funcoes.bigorna.medidas` | tijolo; bloco_concreto; pedra; #marreta; panela_pressao; pe_de_cabra; macaco_carro |

</details>

## Personagem

Aprender, medo, andar, tropeço, costas e quem vem depois.

<details><summary>84 números em <code>balance/pessoa.json</code></summary>

| Nome | Valor |
|---|---|
| `aprender.custo` | 40; 90; 150; 230; 330; 460; 620; 820; 1060; 1350 |
| `aprender.base` | 10 |
| `aprender.folga` | 1,5 |
| `aprender.facil` | 2,5 |
| `aprender.minimo` | 0,03 |
| `aprender.repetir_peso` | 0,11 |
| `aprender.repetir_meia_vida_h` | 8 |
| `aprender.jeito_profissao` | 1,2 |
| `aprender.teoria_bonus` | 0,6 |
| `aprender.sonolento` | 62 |
| `aprender.sonolento_leitura` | 0,8 |
| `aprender.exausto` | 82 |
| `aprender.exausto_leitura` | 0,5 |
| `livro` | minutos 300, pontos 200, teoria 260, ate_nivel 4 |
| `video` | minutos 50, pontos 60, teoria 90, ate_nivel 3, chance_computador 0,6, chance_tv 0,3, som_cada 14 |
| `aula` | minutos 60, pontos 70, teoria 60, por_diferenca 0,12, diferenca_max 5, descanso_h 20, distancia 2,6, ensinar_pontos 0,5 |
| `esquecer` | dias_sem_usar 12, por_dia 0,006, piso 0,7 |
| `corpo.idoso.de` | 60 |
| `corpo.idoso.efeitos` | folego_gasto 0,1, forca -0,06, velocidade_correr -0,05, panico -0,06, sono_necessidade -0,08, queda 0,15 |
| `corpo.jovem.ate` | 23 |
| `corpo.jovem.efeitos` | folego_recupera 0,06, sono_necessidade 0,05, fome 0,04 |
| `corpo.protese_perna` | velocidade_correr -0,1, velocidade_escada -0,15, escalar -0,2, equilibrio -0,1 |
| `corpo.por_massa` | fome 0,5, carga 0,35, forca 0,25, folego_gasto 0,45, queda 0,5, frio 0,5, calor -0,4 |
| `medo` | cada_s 0,5, altura_m 2,4, altura_raio 2, escuro 0,16, sangue_raio 2,5, fogo_raio 6, panico_por_s 0,02, estresse_por_min 0,0025, teto 0,55, frase_cada_min 45, cidade_por_hora 0,02 |
| `vida_calma_min` | 20 |
| `vida` | [object Object]; [object Object]; [object Object]; [object Object]; [object Object]; [object Object]; [object Object]; [object Object]; [object Object]; [object Object]; [object Object]; [object Object]; [object Object]; [object Object]; e mais 1 |
| `criacao.max_tracos` | 12 |
| `criacao.tracos_sorteados` | 2; 5 |
| `criacao.chance_apelido` | 0,45 |
| `criacao.chance_oculos` | 0,24 |
| `criacao.chance_protese` | 0,03 |
| `andar.ritmo` | altura_media 1,68, por_metro 0,32, idade_de 50, por_ano 0,0045, minimo 0,8, maximo 1,1, protese 0,92 |
| `andar.taxa_arranque` | 13 |
| `andar.taxa_freio` | 18 |
| `andar.peso_arranque` | 0,55 |
| `andar.peso_correr` | 0,12 |
| `andar.sobe_escada` | 0,8 |
| `andar.desce_escada` | 0,9 |
| `andar.costas` | 0,7 |
| `andar.pisos` | lama 0,68, lama_mangue 0,45, agua_rasa 0,62, agua_funda 0,34, mato_alto 0,84, areia 0,86, areia_molhada 0,92, entulho 0,74, terra_arada 0,86, brita 0,94, trilho 0,9 |
| `andar.molha_agua_rasa` | 0,012 |
| `andar.molha_agua_funda` | 0,12 |
| `andar.folego_agua_funda` | 0,02 |
| `andar.suja_lama` | 0,006 |
| `andar.contorna.ritmo` | 0,85 |
| `andar.contorna.de_frente_m` | 0,1 |
| `andar.contorna.finos` | poste; poste_madeira; poste_ornamental; semaforo; sirene; pilar_madeira; pilar_y; pilar_concreto; hidrante; telefone_sos; totem_checkin; refletor_estudio; refletor_obra; holofote; e mais 12 |
| `tropeco.sangue_correndo` | 0,09 |
| `tropeco.molhado_correndo` | 0,03 |
| `tropeco.sangue_andando` | 0,004 |
| `tropeco.chuva_de` | 0,25 |
| `tropeco.escuro_de` | 0,14 |
| `tropeco.escuro_correndo` | 0,012 |
| `tropeco.escuro_panico` | 0,09 |
| `tropeco.panico_de` | 0,45 |
| `tropeco.sapato` | chinelo 1,9, tenis 1, botina 0,65, galocha 0,6, descalco 1,35 |
| `tropeco.dur_escorregao` | 1,5 |
| `tropeco.dur_tropeco` | 1,2 |
| `tropeco.respiro_s` | 6 |
| `tropeco.gravidade` | 0,06; 0,24 |
| `corpo_a_corpo` | raio 0,52, freio 0,42, empurra 0,7, ombro_vel 3,6, ombro_recuo 0,75, ombro_folego 0,09, ombro_respiro_s 1,4, ombro_derruba 0,3 |
| `janela.corta` | 0,3 |
| `janela.gravidade` | 0,12; 0,3 |
| `janela.limpar_s` | 5 |
| `janela.som` | 0,45 |
| `janela.mureta_s` | 0,12 |
| `janela.mureta_queda_max` | 1,1 |
| `janela.mureta_folego` | 0,05 |
| `queda` | sem_dano 1,6, deitado_por_metro 0,45, rola_max 3,8, rola_chance 0,5, rola_nivel 0,05, rola_folego 0,14, rola_carga 0,8, rola_s 0,7 |
| `cronica.max_fatos` | 420 |
| `cronica.elos_na_morte` | 5 |
| `cronica.cercado_raio` | 7 |
| `cronica.cercado_n` | 3 |
| `cronica.nivel_grave` | 3 |
| `cronica.noite_ruim` | 0,6 |
| `cronica.noite_curta_h` | 4,5 |
| `cronica.corrida_longa_m` | 35 |
| `cronica.fuga_min` | 5 |
| `cronica.cresce_max` | 4 |
| `cronica.repetir_min` | 90 |
| `cronica.janela_h` | corpo 48, sono 36, ferida 240, momento 0,75 |
| `heranca` | ler_min 25, parte 0,45, ate_nivel 6, dias_do_corpo 9 |
| `costas` | por_min 0,0006, por_min_peso 0,003, alivia_min 0,0004, dormindo_min 0,0008, trava_em 0,5, sobra 0,18, pior_com_carga 0,55, dor 0,34 |
| `voltar` | horas 9, sangue 0,55, corpo 0,45 |

</details>

## portas



Cada porta tem um fecho com força própria. Cada jeito de forçar tira um tanto por tentativa. Três moedas: tempo, barulho e coisa gasta. Quieto é lento e pede jeito; rápido acorda a rua; certo é raro.

<details><summary>88 números em <code>balance/portas.json</code></summary>

| Nome | Valor |
|---|---|
| `alcance_m` | 2,1 |
| `classes.madeira.tipos` | porta_madeira; portao_madeira |
| `classes.madeira.fecho` | 40 |
| `classes.vidro.tipos` | porta_vidro |
| `classes.vidro.fecho` | 24 |
| `classes.reforcada.tipos` | porta_reforcada |
| `classes.reforcada.fecho` | 120 |
| `classes.enrolar.tipos` | porta_enrolar |
| `classes.enrolar.fecho` | 170 |
| `classes.ferro.tipos` | porta_metal; portao_ferro |
| `classes.ferro.fecho` | 220 |
| `classes.blindada.tipos` | porta_blindada |
| `classes.blindada.fecho` | 900 |
| `jeitos.ombro.s` | 1,5 |
| `jeitos.ombro.ruido` | 14 |
| `jeitos.ombro.folego` | 0,09 |
| `jeitos.ombro.tira` | madeira 8; 16, vidro 10; 24, reforcada 3; 6 |
| `jeitos.ombro.nivel` | desarmado |
| `jeitos.ombro.por_nivel` | 0,05 |
| `jeitos.ombro.machuca` | madeira 0,02, reforcada 0,12, vidro 0,3 |
| `jeitos.ombro.parte` | torax |
| `jeitos.ombro.tropeca` | 0,55 |
| `jeitos.pe.s` | 1,1 |
| `jeitos.pe.ruido` | 24 |
| `jeitos.pe.folego` | 0,12 |
| `jeitos.pe.tira` | madeira 13; 25, vidro 24; 40, reforcada 6; 12 |
| `jeitos.pe.nivel` | desarmado |
| `jeitos.pe.por_nivel` | 0,05 |
| `jeitos.pe.machuca` | madeira 0,03, reforcada 0,06, vidro 0,1 |
| `jeitos.pe.descalco` | 0,4 |
| `jeitos.pe.parte` | pe |
| `jeitos.alavanca.s` | 4,5 |
| `jeitos.alavanca.ruido` | 12 |
| `jeitos.alavanca.folego` | 0,06 |
| `jeitos.alavanca.tira` | madeira 40; 70, vidro 40; 60, reforcada 34; 58, enrolar 38; 64, ferro 20; 38 |
| `jeitos.alavanca.nivel` | carpintaria |
| `jeitos.alavanca.por_nivel` | 0,06 |
| `jeitos.alavanca.gasta` | 0,012 |
| `jeitos.marreta.s` | 1,7 |
| `jeitos.marreta.ruido` | 32 |
| `jeitos.marreta.folego` | 0,14 |
| `jeitos.marreta.tira` | madeira 28; 50, vidro 40; 60, reforcada 17; 30, enrolar 13; 24, ferro 8; 16 |
| `jeitos.marreta.nivel` | contusao |
| `jeitos.marreta.por_nivel` | 0,05 |
| `jeitos.marreta.gasta` | 0,01 |
| `jeitos.marreta.machado` | madeira 1,35, reforcada 1,2, enrolar 0,4, ferro 0,3 |
| `jeitos.gazua.s` | 9 |
| `jeitos.gazua.ruido` | 2 |
| `jeitos.gazua.folego` | 0,01 |
| `jeitos.gazua.chance` | madeira 0,42, reforcada 0,22, enrolar 0,3, ferro 0,14 |
| `jeitos.gazua.nivel` | mecanica |
| `jeitos.gazua.por_nivel` | 0,07 |
| `jeitos.gazua.parte_de` | 0,24 |
| `jeitos.gazua.arame` | 0,55 |
| `jeitos.cortar.s` | 3,6 |
| `jeitos.cortar.ruido` | 7 |
| `jeitos.cortar.folego` | 0,04 |
| `jeitos.cortar.tira` | enrolar 90; 130, ferro 30; 50 |
| `jeitos.cortar.nivel` | mecanica |
| `jeitos.cortar.por_nivel` | 0,04 |
| `jeitos.cortar.gasta` | 0,014 |
| `jeitos.cortar.grade_s` | 11 |
| `jeitos.macarico.s` | 8 |
| `jeitos.macarico.ruido` | 9 |
| `jeitos.macarico.folego` | 0,02 |
| `jeitos.macarico.tira` | enrolar 80; 110, ferro 80; 110, blindada 70; 95, reforcada 90; 120 |
| `jeitos.macarico.nivel` | mecanica |
| `jeitos.macarico.por_nivel` | 0,04 |
| `jeitos.macarico.gas` | 0,075 |
| `jeitos.macarico.fogo` | 0,35 |
| `jeitos.carro.s` | 5 |
| `jeitos.carro.ruido` | 46 |
| `jeitos.carro.folego` | 0,03 |
| `jeitos.carro.tira` | enrolar 120; 200, ferro 110; 190, reforcada 100; 160, madeira 200; 240 |
| `jeitos.carro.ate_m` | 7 |
| `jeitos.carro.amassa` | 0,03 |
| `jeitos.carro.corda` | 0,18 |
| `carga` | por_s 3,5, pavio_s 8, forca 0,42, ruido 170, longe_m 5 |
| `ajuda` | raio_m 2,6, soma 0,75, maximo 2 |
| `contra` | raio_m 1,5, tira 0,18, minimo 0,4 |
| `folego_minimo` | 0,12 |
| `dano_folha` | ombro 0,12, pe 0,3, alavanca 0,2, marreta 0,55, cortar 0,05, macarico 0,25, carro 1 |
| `alarme.chance` | 0,45 |
| `alarme.dura_s` | 55 |
| `alarme.cada_s` | 2,5 |
| `alarme.ruido` | 75 |
| `alarme.mudo` | gazua; macarico; cortar |
| `alarme.predios` | farmacia; mercadinho; loja; distribuidora; banco; shopping; supermercado; joalheria; loja_caca_pesca; posto; laboratorio |

</details>

## raras



<details><summary>53 números em <code>balance/raras.json</code></summary>

| Nome | Valor |
|---|---|
| `moveis` | guarda_roupa; mala; vestiario; comoda; corpo |
| `chance` | 0,004 |
| `sobe` | 0,0011 |
| `teto` | 0,07 |
| `folga_dias` | 1,5 |
| `pecas.gibao_vaqueiro.peso` | 1 |
| `pecas.gibao_vaqueiro.predios` | curral; casa_sitio; casa_farinha |
| `pecas.gibao_vaqueiro.regioes` |  |
| `pecas.gibao_vaqueiro.efeitos` | folego_gasto 0,04 |
| `pecas.chapeu_vaqueiro.peso` | 0,6 |
| `pecas.chapeu_vaqueiro.predios` | bar; feira_coberta; casa_sitio; restaurante |
| `pecas.chapeu_vaqueiro.regioes` |  |
| `pecas.chapeu_vaqueiro.efeitos` | carisma 0,14, solidao -0,1, calor -0,1 |
| `pecas.capa_boiadeiro.peso` | 1 |
| `pecas.capa_boiadeiro.predios` | casa_sitio; curral; hotel |
| `pecas.capa_boiadeiro.regioes` | serra_mata; rural; cerrado |
| `pecas.capa_boiadeiro.efeitos` | frio -0,25, sono_qualidade 0,08, velocidade_correr -0,05 |
| `pecas.casaco_general.peso` | 1 |
| `pecas.casaco_general.predios` | ministerio; palacio; mansao; clube |
| `pecas.casaco_general.regioes` |  |
| `pecas.casaco_general.efeitos` | comando 0,2, carisma 0,06, barulho 0,05 |
| `pecas.avental_acougueiro.peso` | 1 |
| `pecas.avental_acougueiro.predios` | frigorifico; mercadinho; feira_coberta |
| `pecas.avental_acougueiro.regioes` |  |
| `pecas.avental_acougueiro.efeitos` | medo_sangue -0,5, golpe 0,05 |
| `pecas.macacao_mergulho.peso` | 1 |
| `pecas.macacao_mergulho.predios` | estaleiro; palafita; armazem; quiosque_praia |
| `pecas.macacao_mergulho.regioes` |  |
| `pecas.macacao_mergulho.efeitos` | frio -0,2, barulho -0,06, calor 0,12 |
| `pecas.coturno_antigo.peso` | 0,3 |
| `pecas.coturno_antigo.predios` | delegacia; sobrado; casa_media; hotel |
| `pecas.coturno_antigo.regioes` |  |
| `pecas.coturno_antigo.efeitos` | queda -0,15, escalar 0,1, barulho 0,05 |
| `pecas.camisa_bordada.peso` | 0,4 |
| `pecas.camisa_bordada.predios` | sobrado_colonial; palafita; casa_simples |
| `pecas.camisa_bordada.regioes` |  |
| `pecas.camisa_bordada.efeitos` | carisma 0,16, solidao -0,08, tristeza -0,08 |
| `pecas.luva_alta_tensao.peso` | 1 |
| `pecas.luva_alta_tensao.predios` | galpao; estacao_trem; deposito_construcao |
| `pecas.luva_alta_tensao.regioes` |  |
| `pecas.luva_alta_tensao.efeitos` | soltar 0,1, fabricar_erro 0,05 |
| `pecas.mascara_gas.peso` | 1 |
| `pecas.mascara_gas.predios` | bunker; ministerio; hospital; estacao_trem |
| `pecas.mascara_gas.regioes` |  |
| `pecas.mascara_gas.efeitos` | visao -0,1, percepcao -0,05, folego_recupera -0,05 |
| `pecas.jamaxim.peso` | 1 |
| `pecas.jamaxim.predios` | casa_farinha; casa_sitio; feira_coberta; palafita |
| `pecas.jamaxim.regioes` |  |
| `pecas.jamaxim.efeitos` | carga 0,12, folego_gasto -0,03 |
| `pecas.calca_retalhos.peso` | 0,25 |
| `pecas.calca_retalhos.predios` | casa_simples; barraco; casa_morro; associacao |
| `pecas.calca_retalhos.regioes` |  |
| `pecas.calca_retalhos.efeitos` | panico -0,1, solidao -0,1 |

</details>

## rodovia



A BR-103. volta = os trechos de via na ordem do quilometro (o primeiro e o ramal do porto; do trevo da serra em diante a estrada fecha uma volta). cidades = o ponto da estrada que conta para a placa de distancia. mureta = onde o canteiro vira mureta de concreto. placas = de quantos em quantos metros. trafego = carro largado fora das cenas.

<details><summary>25 números em <code>balance/rodovia.json</code></summary>

| Nome | Valor |
|---|---|
| `numero` | 103 |
| `volta` | via rodovia, de 4502; 2620, ate 3545; 2306, inverte sim, ramal sim; via rodovia, de 3545; 2306, ate 768; 2900, inverte sim; via eixo, de 768; 2900, ate 840; 4096; via rodovia_oeste, ate 693; 7300; via br_capital, inverte sim; via br_sul, inverte sim; via br_lago, inverte sim; via rodovia_da_garoa, de 3658; 4360, ate 3874; 4977, inverte sim; via br_contorno, inverte sim |
| `cidades.porto.via` | rodovia |
| `cidades.porto.em` | 4502; 2620 |
| `cidades.suburbio.via` | br_contorno |
| `cidades.suburbio.em` | 3638; 4290 |
| `cidades.garoa.via` | br_lago |
| `cidades.garoa.em` | 3862; 5781 |
| `cidades.vila_das_redes.via` | br_lago |
| `cidades.vila_das_redes.em` | 3868; 7250 |
| `cidades.capital.via` | br_capital |
| `cidades.capital.em` | 1617; 7848 |
| `cidades.buriti.via` | rodovia_oeste |
| `cidades.buriti.em` | 698; 7296 |
| `cidades.guariroba.via` | rodovia_oeste |
| `cidades.guariroba.em` | 693; 5120 |
| `cidades.sol_da_chapada.via` | rodovia |
| `cidades.sol_da_chapada.em` | 1168; 2990 |
| `mureta` | via br_contorno, de 3640; 2520, ate 3590; 2790; via br_lago, de 3862; 5560, ate 3857; 6010; via br_capital, de 2030; 7853, ate 1100; 7838 |
| `placas` | cidade_m 900, escudo_m 1300, velocidade_m 900, bicho_m 1700, telefone_m 1000, radar_m 2600 |
| `gps` | vale 0,74 |
| `trafego.chance` | 0,09 |
| `trafego.no_acostamento` | 0,8 |
| `trafego.frota` | hatch 26, sedan 18, perua 9, picape 14, van 7, moto 6, caminhao 7, caminhao_carga 9, onibus 3 |
| `cenas` | [object Object]; [object Object]; [object Object]; [object Object]; [object Object]; [object Object]; [object Object]; [object Object]; [object Object]; [object Object]; [object Object]; [object Object]; [object Object]; [object Object]; e mais 41 |

</details>

## Saúde

Ferida, sangue, infecção, doença, remédio e a febre do sereno.

<details><summary>368 números em <code>balance/saude.json</code></summary>

| Nome | Valor |
|---|---|
| `sangue.perda_min` | 0,03 |
| `sangue.recupera_h` | 0,0065 |
| `sangue.morre` | 0,07 |
| `sangue.desmaia` | 0,48 |
| `sangue.chance_desmaio` | 0,55 |
| `sangue.fraco` | 0,82 |
| `sangue.muito_fraco` | 0,5 |
| `sangue.desmaio_min` | 3; 9 |
| `sangue.nao_acorda` | 0,2 |
| `ferida.minima` | 0,04 |
| `ferida.maximo` | 26 |
| `ferida.maximo_cicatrizes` | 14 |
| `ferida.golpe_fatal` | 0,74; 1 |
| `ferida.trauma_fatal` | 1,7 |
| `ferida.desmaio_cabeca` | 0,62 |
| `ferida.grave` | 0,52 |
| `ferida.escorre` | 0,2 |
| `ferida.coagula_pressao_min` | 12 |
| `ferida.coagula_curativo_min` | 45 |
| `ferida.coagula_ponto_min` | 3 |
| `ferida.coagula_repouso_min` | 700 |
| `ferida.estanca_curativo` | 3,2 |
| `ferida.estanca_pressao` | 4,5 |
| `ferida.estanca_repouso` | 0,8 |
| `ferida.curativo_segura` | 0,85 |
| `ferida.curativo_estanca` | 2,6 |
| `ferida.ponto_segura` | 0,92 |
| `ferida.pressao_min` | 14 |
| `ferida.corpo_tampa` | 0,45 |
| `ferida.corpo_jorra` | 0,4 |
| `ferida.poeira_h` | 0,012 |
| `ferida.suja_h` | 0,028 |
| `ferida.suja_sangue` | 0,02 |
| `ferida.suja_pus` | 0,0004 |
| `ferida.suja_molhado_h` | 0,09 |
| `ferida.suja_chao_passo` | 0,00006 |
| `ferida.curativo_velho` | 0,6 |
| `ferida.curativo_contamina_h` | 0,035 |
| `ferida.curativo_teto` | 0,8 |
| `ferida.limpo_dura_h` | 10 |
| `ferida.infecta_h` | 0,042 |
| `ferida.infecta_rasa` | 0,35 |
| `ferida.imune_h` | 0,013 |
| `ferida.imune_repouso` | 0,004 |
| `ferida.imune_coberta` | 0,012 |
| `ferida.antibiotico_h` | 0,09 |
| `ferida.infectada` | 0,35 |
| `ferida.febre_acima` | 0,55 |
| `ferida.febre_graus` | 1,7 |
| `ferida.espalha_acima` | 0,92 |
| `ferida.espalha_chance_h` | 0,07 |
| `ferida.cura_base` | 0,34 |
| `ferida.cura_coberta` | 0,24 |
| `ferida.cura_limpa` | 0,18 |
| `ferida.cura_ponto` | 0,34 |
| `ferida.cura_repouso` | 0,24 |
| `ferida.cura_fraco` | 0,45 |
| `ferida.sem_tala` | 0,3 |
| `ferida.piora_infectada` | 0,9 |
| `ferida.sangrando_cura` | 0,25 |
| `ferida.fechando` | 0,55 |
| `ferida.reabre_corrida` | 0,0011 |
| `ferida.uso_piora` | 0,00005 |
| `ferida.torta_a_partir` | 0,55 |
| `ferida.torta_peso` | 0,16 |
| `ferida.tetano_chance` | 0,042 |
| `ferida.tetano_sujo` | 0,35 |
| `ferida.tetano_h` | 6 |
| `ferida.tetano_limpo` | 0,12 |
| `roupa` | segura 0,72, amortece 0,7, gasta 0,05, rasga 0,1, mancha 0,35, grossa 0,12 |
| `dor` | infectada 0,35, coberta -0,12, imobilizada -0,42, peso_parte 1,05, adrenalina 0,42, ardor_min 3,5, desmaia 0,93, chance_desmaio 0,02, geme_acima 0,62, mancar 0,1, correr_ate 0,5 |
| `mao` | solta_acima 0,34, solta_golpe 0,3, solta_min 0,012, coberta 0,45 |
| `tratar.alcance` | 2,2 |
| `tratar.chao` | 0,62 |
| `tratar.habilidade` | 0,42 |
| `tratar.luz_minima` | 0,55 |
| `tratar.maos_sujas` | 0,22 |
| `tratar.mao_ruim` | 0,4 |
| `tratar.dor` | 0,28 |
| `tratar.panico` | 0,3 |
| `tratar.uma_mao` | 0,82 |
| `tratar.variacao` | 0,05 |
| `tratar.bom` | 0,62 |
| `tratar.medio` | 0,36 |
| `tratar.agua_l` | 0,3 |
| `tratar.segundos.estancar` | 8 |
| `tratar.segundos.limpar` | 7 |
| `tratar.segundos.curativo` | 9 |
| `tratar.segundos.trocar` | 11 |
| `tratar.segundos.costurar` | 24 |
| `tratar.segundos.imobilizar` | 16 |
| `tratar.segundos.tirar_corpo` | 13 |
| `tratar.segundos.mito` | 8 |
| `tratar.segundos.remedio` | 3 |
| `tratar.segundos.examinar` | 7 |
| `tratar.segundos.febre` | 6 |
| `tratar.segundos.sapato` | 2,5 |
| `tratar.segundos.agua_parada` | 7 |
| `tratar.segundos.espelho` | 4 |
| `tratar.limpeza` | antisseptico 0,97, alcool_70 0,92, cachaca 0,52, sabao 0,8, agua_tratada 0,6, agua_comum 0,44, agua_turva 0,16 |
| `tratar.arde` | antisseptico 0,12, alcool_70 0,38, cachaca 0,42, sabao 0,12, agua 0,03, costurar 0,55, tirar_corpo 0,35, imobilizar 0,25 |
| `tratar.turva_suja` | 0,18 |
| `tratar.costura` | kit_sutura 0,97, agulha_linha 0,55, fita_silver 0,3, esparadrapo 0,34 |
| `tratar.pontos_abrem` | 0,12 |
| `tratar.limpa_pus` | 0,75 |
| `tratar.tala` | tala 1, madeira 0,62, papel 0,36, faixa 0,5 |
| `tratar.pinca` | alicate 0,72, agulha_linha 0,75, tesoura 0,55, faca_cozinha 0,42, maos 0,34 |
| `tratar.pano_comum` | 0,26 |
| `tratar.maos_estancam` | 0,62 |
| `tratar.pano_estanca` | 0,9 |
| `tratar.fixa_ajuda` | 0,12 |
| `tratar.aprende` | 0,6 |
| `tratar.kit.item` | kit_primeiros |
| `tratar.kit.usos` | 8 |
| `tratar.kit.base` | estancar 0,95, limpar 0,95, curativo 0,9, trocar 0,9 |
| `tratar.acudir` | raio 25, alcance 1,9, confia 0,45, perigo 7 |
| `mitos.cafe.itens` | cafe_po |
| `mitos.cafe.tipos` | arranhao; corte; perfuracao; mordida |
| `mitos.cafe.sujo` | 0,3 |
| `mitos.cafe.inf` | 0,04 |
| `mitos.cafe.dor` | 0,08 |
| `mitos.cafe.sangra` | -0,12 |
| `mitos.cafe.descobre_h` | 6 |
| `mitos.oleo.itens` | oleo |
| `mitos.oleo.tipos` | queimadura |
| `mitos.oleo.sujo` | 0,28 |
| `mitos.oleo.inf` | 0,05 |
| `mitos.oleo.dor` | 0,22 |
| `mitos.oleo.sangra` | 0 |
| `mitos.oleo.descobre_h` | 2 |
| `mitos.fumo.itens` | fumo_corda |
| `mitos.fumo.tipos` | perfuracao |
| `mitos.fumo.bicho` | sim |
| `mitos.fumo.sujo` | 0,3 |
| `mitos.fumo.inf` | 0,05 |
| `mitos.fumo.dor` | 0,05 |
| `mitos.fumo.sangra` | 0 |
| `mitos.fumo.descobre_h` | 1,5 |
| `mitos.amarrar.itens` | corda; barbante; arame |
| `mitos.amarrar.tipos` | perfuracao |
| `mitos.amarrar.bicho` | sim |
| `mitos.amarrar.sujo` | 0 |
| `mitos.amarrar.inf` | 0,03 |
| `mitos.amarrar.dor` | 0,3 |
| `mitos.amarrar.sangra` | 0 |
| `mitos.amarrar.piora_veneno` | 0,12 |
| `mitos.amarrar.descobre_h` | 1 |
| `remedio.dor` | forca 0,5, horas 5, cheio 0,42 |
| `remedio.febre` | forca 0,6, horas 5, cheio 0,42 |
| `remedio.infeccao` | forca 0,42, horas 15, cheio 0,72 |
| `remedio.alergia` | forca 0,85, horas 8, cheio 0,5 |
| `remedio.hidrata` | forca 0,6, horas 6, cheio 0,8 |
| `remedio.veneno` | forca 1, horas 60, cheio 0,5 |
| `remedio.vitamina` | forca 0,5, horas 24, cheio 0,45 |
| `remedio.calma` | forca 0,55, horas 7, cheio 0,4 |
| `remedio.enjoo` | forca 0,3, horas 3, cheio 1,1 |
| `remedio.cha_forca` | 0,26 |
| `remedio.abuso` | 0,45 |
| `remedio.soro_l` | 1 |
| `doenca.sobe` | 0,18 |
| `doenca.desce` | 0,4 |
| `doenca.febre_graus` | 3,1 |
| `doenca.febre_remedio` | 0,55 |
| `doenca.crise_curso` | 2,6 |
| `doenca.crise_alivia_h` | 0,02 |
| `doenca.crise_grave` | 0,45 |
| `doenca.crise_sangue` | 0,4 |
| `doenca.crise_avisa_min` | 240 |
| `doenca.fraco_dose` | 0,5 |
| `doenca.fraco_dura` | 0,35 |
| `doenca.cuidado_encurta` | 0,45 |
| `doenca.cuidado_ameniza` | 0,4 |
| `doenca.agua_l_h` | 0,09 |
| `doenca.sangue_h` | 0,012 |
| `doenca.sintoma_cada_min` | 55 |
| `doenca.avisa_h` | 5 |
| `doenca.tosse_s` | 14; 70 |
| `doenca.tosse_baixa` | 4 |
| `doenca.tosse_folego` | 0,05 |
| `doenca.contagia_h` | 0,09 |
| `doenca.contagia_raio` | 3 |
| `doenca.repouso_min` | 80 |
| `doenca.nivel` | 0,15; 0,5 |
| `doenca.npc_fala_min` | 95 |
| `doenca.remissao_repouso` | 0,45 |
| `doenca.pesa.dor` | dor_corpo 0,34, dor_pernas 0,38, colica 0,36, dor_picada 0,55, dor_olhos 0,14, garganta 0,12, espasmo 0,5, inchaco 0,15 |
| `doenca.pesa.fraco` | fraqueza 0,9, febre 0,22, intestino 0,25, sono_pesado 0,3 |
| `doenca.pesa.tremor` | calafrio 0,7, tremor 1, espasmo 0,9, formigamento 0,4 |
| `doenca.pesa.confuso` | confusao 1, tontura 0,55 |
| `doenca.pesa.ar` | falta_ar 1, tosse 0,25, coracao 0,35 |
| `doenca.pesa.rigido` | rigidez 1 |
| `mosquito.raio` | 20 |
| `mosquito.por_foco` | 0,05 |
| `mosquito.maximo` | 0,34 |
| `mosquito.transmite` | 0,05 |
| `mosquito.temp_minima` | 18 |
| `mosquito.horas_fortes` | 5; 6; 7; 8; 16; 17; 18; 19 |
| `mosquito.fora_de_hora` | 0,3 |
| `mosquito.com_agua` | 0,55 |
| `mosquito.repelente` | 0,1 |
| `mosquito.repelente_h` | 6 |
| `mosquito.mosquiteiro` | 0,1 |
| `mosquito.fechado` | 0,45 |
| `mosquito.vento` | 0,5 |
| `mosquito.larva_h` | 60 |
| `mosquito.agua_seca_h` | 240 |
| `mosquito.volta_a_encher` | calha; planta_vaso; barco_seco; fonte; buraco_asfalto; caixa_dagua; cisterna; tambor; balde_goteira |
| `mosquito.focos` | pneus; vaso_pneu; vaso_balde; tambor; balde_goteira; calha; caixa_dagua; cisterna; planta_vaso; barco_seco; fonte; buraco_asfalto |
| `enxurrada` | chuva 0,55, demora_min 25, escoa_min 90, por_min 0,02, poca_por_min 0,006, sem_ferida 0,06, rato 1,8, bota 0,12, contrai 0,16, limpa_min 0,004, lavar 0,7 |
| `frio` | molhado 0,45, temp 17, chance_h 0,02, cansado 1,7, cansaco 70, umido 1,35, vitamina 0,6 |
| `calor.corpo_c` | 39,3 |
| `calor.por_grau` | 0,4 |
| `calor.npc_temp` | 35 |
| `calor.npc_chance_h` | 0,03 |
| `calor.de` | 32 |
| `calor.faixa` | 12 |
| `calor.sol_graus` | 8 |
| `calor.chapeu` | 0,5 |
| `calor.parado` | 0,3 |
| `calor.lida_met` | 2,2 |
| `calor.acao_met` | 2,4 |
| `calor.agua` | 0,14 |
| `calor.sede` | 0,24 |
| `calor.alivia_h` | 0,7 |
| `calor.avisa` | 0,42; 0,75 |
| `calor.dose_sol` | 0,6; 1 |
| `peconha.mato_passo` | 0,00016 |
| `peconha.entulho_passo` | 0,0001 |
| `peconha.sapato` | 0,05 |
| `peconha.sapato_molhado` | 1,6 |
| `peconha.horas_fora` | 6 |
| `peconha.gravidade` | 0,12 |
| `peconha.noite` | 1,5 |
| `peconha.seca_sem_choque` | 0,25 |
| `peconha.bichos.cobra` | doenca picada_cobra, roupa 1,7, dose 0,65; 1 |
| `peconha.bichos.escorpiao` | doenca picada_escorpiao, roupa 1,3, dose 0,45; 1 |
| `peconha.bichos.aranha` | doenca picada_aranha, roupa 1,3, dose 0,4; 0,95 |
| `peconha.alergico` | 0,6 |
| `queda` | comeca 1,6, por_metro 0,17, fratura 0,42, entorse 0,55, mortal 7,5, agachado 0,85, rolando 0,45, rola_ileso 0,55 |
| `chao.caco_passo` | 0,16 |
| `chao.caco_correndo` | 1,8 |
| `chao.descalco` | 1,5 |
| `chao.caco_fica` | 0,45 |
| `chao.atrito` | nenhum 1,2, chinelo 0,9, galocha 1,25, botina 0,75, tenis 0,35, outro 0,6 |
| `chao.molhado` | 1,7 |
| `chao.carga` | 0,8 |
| `chao.bolha_passos` | 5200 |
| `chao.mao_segundos` | 260 |
| `chao.vidro_janela` | 0,3 |
| `chao.fogo_s` | 1,2 |
| `chao.fogo_grav` | 0,26 |
| `chao.fumaca_min` | 0,05 |
| `chao.fumaca_acima` | 0,25 |
| `cicatriz` | chuva_h 12, acerta 0,8, engana 0,03, dor 0,14, descanso_h 30, frio 14, umida 0,72, salto 0,12, memoria 0,03 |
| `vacina` | em_dia 0,35, velha 0,45, protege_em_dia 0,97, protege_velha 0,75, ameniza 0,6 |
| `umidade.seca_min` | 150 |
| `umidade.sol` | 2 |
| `umidade.bota_ate` | 0,32 |
| `umidade.altura` | pe 0,03, perna 0,22, coxa 0,55, mao 0,75, abdome 0,95, torax 1,2 |
| `umidade.piso` | agua_rasa 0,3, lama 0,06, lama_mangue 0,16 |
| `umidade.mole_min` | 420 |
| `umidade.mole_avisa` | 200 |
| `sereno.chance` | mordida 0,72, arranhao 0,2, fluido 0,035, mofo 0,5 |
| `sereno.espera_min` | 22 |
| `sereno.lavar_ajuda` | mordida 0,85, arranhao 0,5, fluido 0,3 |
| `sereno.lavar_ate_min` | 12 |
| `sereno.dedupe_s` | 1,2 |
| `sereno.incubacao_h.mordida` | 14; 34 |
| `sereno.incubacao_h.arranhao` | 24; 56 |
| `sereno.incubacao_h.fluido` | 36; 72 |
| `sereno.incubacao_h.mofo` | 40; 80 |
| `sereno.febre_h` | 14; 26 |
| `sereno.delirio_h` | 7; 14 |
| `sereno.conversao_min` | 18; 45 |
| `sereno.seco_atrasa` | 0,3 |
| `sereno.cuidado_atrasa` | 0,25 |
| `sereno.febre_graus` | 1; 2,9 |
| `sereno.reacao_chance` | 0,4 |
| `sereno.raro` | 0,16 |
| `sereno.raro_exige` | 0,52 |
| `sereno.folha_chance` | 0,5 |
| `sereno.fluido_coberta` | 0,12 |
| `sereno.mofo_min` | 0,0017 |
| `sereno.mofo_perto` | 6 |
| `sereno.mofo_ninho` | 0,9 |
| `sereno.mofo_mancha` | 0,28 |
| `sereno.mofo_limpa_h` | 0,022 |
| `sereno.mofo_pega` | 0,55 |
| `sereno.mofo_chance_h` | 0,16 |
| `sereno.mofo_tosse` | 0,3 |
| `sereno.filtro_gasta` | 0,00035 |
| `sereno.levanta_min` | 6; 22 |
| `sereno.levanta_seco` | 0,04 |
| `sereno.engano_s` | 22; 75 |
| `sereno.engano_febre` | 0,12 |
| `sereno.npc_esconde` | 0,55 |
| `sereno.npc_fala_min` | 4; 16 |
| `mente.panico` | alcance 18, sobe_s 1,6, desce_s 0,075, pesos atacando 1,25, pesos perseguindo 1, pesos despertando 0,45, pesos investigando 0,5, pesos procurando 0,6, pesos vagando 0,36, pesos caido 0,12, pesos dormente 0,07, ouvido 0,3, cerco_raio 6, cerco 0,35, agarrado 0,75 e mais 12 |
| `mente.estresse` | panico_min 0,0065, dor_min 0,0012, falta_min 0,0005, sujo_min 0,00016, escuro_min 0,0006, calma_min 0,0009, abrigo 1,7, sono_min 0,0021, piso_trauma 0,22 |
| `mente.tristeza` | cai_h 0,0042, solidao_h 0,004, chuva_h 0,0008, piso_luto 0,1 |
| `mente.tedio` | sobe_h 0,026, parado 1,7, novo 0,05, agir 0,0045, perigo_min 0,02, sono_h 0,01 |
| `mente.solidao` | sobe_h 0,019, folga_h 5, gente_h 0,11, bicho_h 0,035, raio 12, fala 0,012, radio 0,02 |
| `mente.culpa` | cai_h 0,0016, tristeza_h 0,005 |
| `mente.trauma` | cai_h 0,0005, marca_cai_h 0,0022 |
| `mente.eventos.membro` | panico 0,12, estresse 0,03, raio 9 |
| `mente.eventos.poca` | panico 0,05 |
| `mente.eventos.cadaver` | estresse 0,012, tristeza 0,008 |
| `mente.eventos.mata_sereno` | estresse 0,006, culpa 0,0015 |
| `mente.eventos.mata_conhecido` | estresse 0,2, tristeza 0,4, culpa 0,32, trauma 0,22 |
| `mente.eventos.mata_gente` | estresse 0,28, tristeza 0,28, culpa 0,5, trauma 0,3 |
| `mente.eventos.ve_morrer` | panico 0,25, estresse 0,2, tristeza 0,18, trauma 0,1, raio 25 |
| `mente.eventos.abandona` | tristeza 0,2, culpa 0,4, trauma 0,16, estresse 0,1 |
| `mente.eventos.perde_amigo` | tristeza 0,45, culpa 0,22, trauma 0,12 |
| `mente.eventos.desmaio` | estresse 0,12, trauma 0,08 |
| `mente.eventos.mordida` | panico 0,5, estresse 0,3 |
| `mente.eventos.trovao` | panico 0,04 |
| `mente.eventos.tiro` | panico 0,12, estresse 0,02 |
| `mente.alivio.conversa` | solidao 0,16, tedio 0,09, estresse 0,04, tristeza 0,02, culpa 0,01 |
| `mente.alivio.musica_min` | tedio 0,007, estresse 0,004, tristeza 0,0015 |
| `mente.alivio.cozinhar` | tedio 0,1, estresse 0,05, tristeza 0,02 |
| `mente.alivio.bicho` | solidao 0,09, estresse 0,05, tristeza 0,03, tedio 0,05 |
| `mente.alivio.rezar` | estresse 0,13, tristeza 0,05, culpa 0,05, panico 0,4 |
| `mente.alivio.velar` | tristeza 0,12, culpa 0,12, estresse 0,05 |
| `mente.alivio.enterrar` | tristeza 0,1, culpa 0,16, estresse 0,04 |
| `mente.alivio.enterrar_sereno` | culpa 0,04, estresse 0,02 |
| `mente.alivio.lembrar` | solidao 0,09, tristeza -0,025, estresse 0,05 |
| `mente.alivio.cuidar` | culpa 0,05, tristeza 0,03, solidao 0,03 |
| `mente.alivio.respirar` | panico 0,5, estresse 0,03 |
| `mente.lazer.romance` | segundos 45, pose ler, tedio 0,26, estresse 0,07, luz sim |
| `mente.lazer.revista` | segundos 25, pose ler, tedio 0,16, estresse 0,03, luz sim |
| `mente.lazer.domino` | segundos 40, pose sentado, tedio 0,24, estresse 0,06, solidao 0,12, tristeza 0,03, social sim |
| `mente.lazer.baralho` | segundos 35, pose sentado, tedio 0,2, estresse 0,05, solidao 0,09, social sim |
| `mente.lazer.bola` | segundos 35, pose chutar, tedio 0,24, estresse 0,09, solidao 0,12, tristeza 0,04, social sim, som golpe, folego 0,35, kcal 45, fora sim |
| `mente.lazer.violao` | segundos 45, pose violao, tedio 0,26, estresse 0,12, tristeza 0,07, solidao 0,05, som violao |
| `mente.lazer.brinquedo` | segundos 14, pose mexer, tedio 0,05, tristeza -0,04, solidao 0,04 |
| `mente.lazer.mesa_sinuca` | segundos 40, pose mexer, tedio 0,24, estresse 0,07, solidao 0,1, social sim, som golpe |
| `mente.lazer.brinquedo_praca` | segundos 14, pose sentado, tedio 0,08, tristeza -0,03, estresse 0,03 |
| `mente.lazer.outro` | segundos 25, pose mexer, tedio 0,06, estresse 0,02 |
| `mente.repete` | 0,5 |
| `mente.repete_volta_dias` | 2,5 |
| `mente.sozinho_social` | 0,45 |
| `mente.junto_social` | 1,25 |
| `mente.raio_junto` | 5 |
| `mente.segundos` | rezar 25, velar 24, enterrar 70, lembrar 10, respirar 9 |
| `mente.rezar_cheio_h` | 7 |
| `mente.enterro_folego` | 0,5 |
| `mente.enterro_kcal` | 160 |
| `mente.niveis` | 0,18; 0,38; 0,6; 0,82 |
| `mente.frase_h` | 6 |
| `mente.susto_corpo` | 0,12 |
| `mente.marcas.quase_morri` | forca 0,7, sangrar 1,6 |
| `mente.marcas.matei` | forca 0,9, conversa 0,6 |
| `mente.marcas.sozinho` | forca 0,6, dias 3, solidao 0,65 |
| `mente.marcas.perda` | forca 0,8, tristeza 0,12 |
| `mente.marcas.abandonei` | forca 0,8 |
| `mente.marca_some` | 0,1 |
| `mente.marca_alivia` | 0,05 |
| `mente.marca_conversa` | 0,03 |
| `mente.marca_fica` | 0,95 |
| `mente.silencio_acima` | 0,3 |
| `mente.abandono` | perto_m 14, longe_m 32, horas 24, gravidade 0,45, culpa_ir 0,1 |
| `mente.gatilho` | minimo 0,25, depois_min 180, descanso_h 5, panico 0,45, lugar_m 7 |
| `mente.pesa.panico` | velocidade -0,06, forca -0,06, acao 0,24, mira 0,42, percepcao 0,25 |
| `mente.pesa.ataque` | velocidade 0,2, acao 0,35, mira 0,45, percepcao 0,35, folego 0,5, recuperar 0,5 |
| `mente.pesa.estresse` | acao 0,12, mira 0,1, percepcao 0,08, recuperar 0,15 |
| `mente.pesa.tristeza` | acao 0,14, forca 0,06, aprender 0,25, recuperar 0,1 |
| `mente.pesa.tedio` | acao 0,07, aprender 0,1, percepcao 0,05 |
| `mente.pesa.solidao` | aprender 0,08, recuperar 0,05 |

</details>

## Gente

Memória, confiança, fome, tarefas, escambo e a vida dos grupos.

<details><summary>365 números em <code>balance/sociedade.json</code></summary>

| Nome | Valor |
|---|---|
| `festa.inicio` | 19 |
| `festa.fim` | 22 |
| `festa.dia_semana` | 6 |
| `festa.meses` | 6; 7 |
| `festa.chance` | 0,45 |
| `festa.chance_junina` | 0,9 |
| `festa.moral` | 0,42 |
| `festa.comida_dias` | 4 |
| `festa.gente` | 4 |
| `festa.come` | 0,25 |
| `festa.cafe` | 0,02 |
| `festa.anima` | 0,05 |
| `festa.alivia` | 0,03 |
| `festa.jogador` | 0,03 |
| `festa.junto_m` | 9 |
| `festa.ouve_m` | 160 |
| `festa.barulho_m` | 38 |
| `agasalho.veste` | 16 |
| `agasalho.tira` | 24 |
| `agasalho.tipos` | moletom; jaqueta_jeans; sueter; moletom; jaqueta_nylon; poncho |
| `oficina` | raio_m 40, perto_m 14, troca_de 0,35, demora 1,5, erro 0,12 |
| `bolsa` | fome 0,45, arma_conf 0,45, roupa_conf 0,6, dela_conf 0,42, dela_sem_custo 0,65 |
| `tomada` | raio_m 45, perto_m 16, segundos 7, culpa 0,18 |
| `laje.mulher` | 0,4 |
| `laje.homem` | 0,12 |
| `laje.hora` | 6,5; 17,6 |
| `laje.roupa_s` | 14; 26 |
| `laje.olha_s` | 30; 75 |
| `laje.cel_min` | 4 |
| `volante` | anda_ms 10,5, corre_ms 15, mao_m 1,9, chega_m 5, some_m 125, max_min 14, reage_s 0,7, tentativas 4 |
| `andar` | andar 1,35, correr 3,6, agachar 0,75, rotas_por_passo 1, nos 5200, nos_m 140, abre_porta 0,4 |
| `casa` | vizinhos 4, vizinhos_raio 45, esteiras 9, raio_busca 170 |
| `cena` | completo_m 42, passo_longe_s 0,5, entra_m 96, sai_m 170, esconde_m 14, pensa_s 0,9, visao_m 20, ouve_m 16 |
| `necessidades.tenta_s` | 45 |
| `necessidades.fome` | 0,025 |
| `necessidades.sede` | 0,045 |
| `necessidades.sono` | 0,042 |
| `necessidades.descanso` | 0,09 |
| `necessidades.social` | 0,03 |
| `necessidades.dano_fome` | 0,03 |
| `necessidades.dano_sede` | 0,075 |
| `necessidades.recupera` | 0,012 |
| `necessidades.acalma` | 0,012 |
| `necessidades.consola` | 0,0035 |
| `necessidades.por_2000kcal` | 0,6 |
| `necessidades.por_litro` | 0,43 |
| `necessidades.come_em` | 0,42 |
| `necessidades.bebe_em` | 0,4 |
| `necessidades.dorme_em` | 0,72 |
| `necessidades.desespero` | 0,95 |
| `memorias.conheceu` | conf 0,02, afeto 0,01, medo 0, rep 0, dias 200, marca 0 |
| `memorias.conversa` | conf 0,018, afeto 0,012, medo 0, rep 0,001, dias 4, marca 0 |
| `memorias.ajudou` | conf 0,12, afeto 0,08, medo 0, rep 0,03, dias 60, marca 0,35 |
| `memorias.presente` | conf 0,07, afeto 0,06, medo 0, rep 0,012, dias 25, marca 0 |
| `memorias.tratou` | conf 0,16, afeto 0,12, medo 0, rep 0,03, dias 70, marca 0,4 |
| `memorias.salvou` | conf 0,28, afeto 0,25, medo 0, rep 0,06, dias 200, marca 0,6 |
| `memorias.pagou` | conf 0,07, afeto 0,01, medo 0, rep 0,012, dias 30, marca 0 |
| `memorias.favor_feito` | conf 0,14, afeto 0,08, medo 0, rep 0,035, dias 80, marca 0,35 |
| `memorias.consolou` | conf 0,08, afeto 0,1, medo 0, rep 0,005, dias 40, marca 0 |
| `memorias.enterrou` | conf 0,15, afeto 0,16, medo 0, rep 0,04, dias 200, marca 0,45 |
| `memorias.dormiu_junto` | conf 0,02, afeto 0,02, medo 0, rep 0, dias 15, marca 0 |
| `memorias.lutou_junto` | conf 0,09, afeto 0,06, medo 0, rep 0,015, dias 45, marca 0,25 |
| `memorias.guardou_segredo` | conf 0,2, afeto 0,18, medo 0, rep 0, dias 200, marca 0,5 |
| `memorias.troca_boa` | conf 0,03, afeto 0,01, medo 0, rep 0,006, dias 15, marca 0 |
| `memorias.troca_ruim` | conf -0,05, afeto -0,03, medo 0, rep -0,006, dias 20, marca 0 |
| `memorias.recusou` | conf -0,03, afeto -0,04, medo 0, rep 0, dias 10, marca 0 |
| `memorias.favor_falhou` | conf -0,1, afeto -0,05, medo 0, rep -0,015, dias 40, marca 0 |
| `memorias.pediu_demais` | conf -0,05, afeto -0,05, medo 0, rep -0,004, dias 12, marca 0 |
| `memorias.mentiu` | conf -0,2, afeto -0,12, medo 0, rep -0,04, dias 90, marca -0,45 |
| `memorias.roubou` | conf -0,34, afeto -0,25, medo 0,04, rep -0,12, dias 160, marca -0,6 |
| `memorias.caloteou` | conf -0,24, afeto -0,12, medo 0, rep -0,07, dias 120, marca -0,5 |
| `memorias.ameacou` | conf -0,26, afeto -0,3, medo 0,35, rep -0,09, dias 120, marca -0,5, estresse 0,25 |
| `memorias.feriu` | conf -0,4, afeto -0,45, medo 0,4, rep -0,16, dias 200, marca -0,7, estresse 0,35 |
| `memorias.deixou` | conf -0,3, afeto -0,3, medo 0, rep -0,05, dias 200, marca -0,6, tristeza 0,1 |
| `memorias.matou_perto` | conf -0,2, afeto -0,2, medo 0,4, rep -0,1, dias 160, marca -0,45, estresse 0,4 |
| `memorias.matou` | conf -0,55, afeto -0,8, medo 0,45, rep -0,3, dias 400, marca -0,85, estresse 0,4, tristeza 0,3 |
| `memorias.matou_defesa` | conf 0,02, afeto 0, medo 0,12, rep 0, dias 60, marca 0 |
| `memorias.expulsou` | conf -0,35, afeto -0,4, medo 0, rep -0,03, dias 200, marca -0,7 |
| `memorias.poupou` | conf 0,22, afeto 0,12, medo -0,2, rep 0,03, dias 120, marca 0,3 |
| `memorias.mandou_perigo` | conf -0,07, afeto -0,05, medo 0, rep 0, dias 20, marca 0 |
| `memorias.tiro_a_noite` | conf -0,09, afeto -0,05, medo 0,05, rep -0,06, dias 20, marca 0 |
| `boato` | forca 0,55, chance 0,35, minimo 0,06, esfria 0,03 |
| `luto` | dias 9, tristeza 0,6, estresse 0,3, enterro_raio 40, enterro_h 7 |
| `febre` | prazo_dias 2,4, sinal 0,35, esconde 0,5, rara_cura 0,35 |
| `amizade` | conhecido 0,12, amigo 0,5, convida 0,45, convida_lider 0,8, desconfia 0,13, hostil 0,03 |
| `companheiro.quieto_s` | 25 |
| `companheiro.segue_m` | 2,4 |
| `companheiro.corre_m` | 7 |
| `companheiro.some_m` | 60 |
| `companheiro.avisa_animo` | 0,3 |
| `companheiro.parte_animo` | 0,17 |
| `companheiro.parte_conf` | 0,12 |
| `companheiro.dias_ruins` | 2 |
| `companheiro.come_do_jogador_conf` | 0,3 |
| `companheiro.rouba_ao_partir` | 0,45 |
| `companheiro.cede_banco_m` | 5 |
| `companheiro.sem_cama` | 3 |
| `companheiro.por_cama` | 1 |
| `companheiro.por_lideranca` | 0,6 |
| `companheiro.bate_boca_s` | 14 |
| `companheiro.assunto_dias` | 6 |
| `companheiro.ambicao` | 0,55 |
| `fala` | raio 9, minimo_s 14, pessoa_s 45, dur_base 1,6, dur_letra 0,055, chance 0,35, repetir 3, avulsa_s 60, avulsa_pessoa_s 210, repete_dias 9, roda_dias 3, alerta_s 22 |
| `luta` | ve_m 9, foge_m 14, encara 0,45, maximo 2, fecha_m 0,95, golpe_s 1,15, vigor_min 0,35, grita_m 5, acalma_s 7 |
| `tarefas.cozinhar_ritmo` | 0,55 |
| `tarefas.pratos_por_pessoa` | 2 |
| `tarefas.base_perto_m` | 70 |
| `tarefas.construir_min` | 30 |
| `tarefas.cuidar_min` | 8 |
| `tarefas.plantar_min` | 25 |
| `tarefas.limpar_min` | 8 |
| `tarefas.limpar_sala` | 0,3 |
| `tarefas.ensinar_min` | 45 |
| `tarefas.enterrar_min` | 40 |
| `tarefas.guardar_min` | 3 |
| `tarefas.raio` | 24 |
| `tarefas.ensina_uso` | 9 |
| `tarefas.vigia_raio` | 26 |
| `tarefas.vigia_ouve` | 11 |
| `tarefas.noite_de` | 19 |
| `tarefas.noite_h` | 12 |
| `tarefas.vigia_sono` | 0,86 |
| `tarefas.ajuda_raio` | 9 |
| `familia.max` | 4 |
| `familia.relacao.apegado` | 0,14; 0,25 |
| `familia.relacao.normal` | 0; 0 |
| `familia.relacao.brigado` | -0,24; -0,45 |
| `familia.quantos` | ninguem 0, um 1, varios 3 |
| `familia.conf` | 0,72 |
| `familia.afeto` | 0,62 |
| `familia.mordido` | 0,06 |
| `ordens` | voz_m 32, gesto_m 14, ali_m 45, ataque_m 26, ataque_s 30, quieto_m 2,8, coragem_min -0,3 |
| `saquear.raio` | 260 |
| `saquear.minimo_h` | 1,2 |
| `saquear.por_100m_h` | 0,12 |
| `saquear.itens` | 0; 6 |
| `saquear.perigo` | 0,3 |
| `saquear.habilidade` | 0,5 |
| `saquear.morre` | 0,18 |
| `saquear.mordido` | 0,26 |
| `saquear.some_grupo` | 0,12 |
| `saquear.vol` | 12 |
| `saquear.fuga_conf` | 0,22 |
| `hostil.aviso_m` | 13 |
| `hostil.exige_m` | 7 |
| `hostil.espera_s` | 14 |
| `hostil.foge_ferido` | 0,5 |
| `hostil.rende_sangue` | 0,55 |
| `hostil.rende_medo` | 0,7 |
| `hostil.metade` | 0,5 |
| `hostil.volta_dias` | 3 |
| `hostil.roubo_noite` | 0,12 |
| `hostil.roubo_itens` | 1; 4 |
| `hostil.apoio_remedio` | 0,7 |
| `escambo.hora_kcal` | 85 |
| `escambo.minimo` | 0,05 |
| `escambo.agua_l` | 3,5 |
| `escambo.combustivel_l` | 9 |
| `escambo.vol` | 0,35 |
| `escambo.gosto` | 1,35 |
| `escambo.sobra` | 0,72 |
| `escambo.margem` | 1,18 |
| `escambo.margem_amigo` | 1,02 |
| `escambo.margem_estranho` | 1,32 |
| `escambo.comboio` | 0,12 |
| `escambo.paciencia` | 4 |
| `escambo.fiado_conf` | 0,45 |
| `escambo.fiado_teto` | 24 |
| `escambo.fiado_dias` | 7 |
| `escambo.juro_dia` | 0,03 |
| `escambo.calote_dias` | 4 |
| `escambo.banca` | 5; 11 |
| `escambo.escassez` | 0,55; 2,6 |
| `escambo.ordem` | municao; semente; combustivel; pilha; remedio; comida; agua; material; roupa; ferramenta |
| `escambo.raros` | remedio; gas; cafe; absorvente; municao |
| `escambo.por_etiqueta` | fogo; 30; infeccao; 34; cafe; 11; absorvente; 7; tempero; 6; conserva; 6; remedio; 9; curativo; 6; gas; 40; pilha; 5; municao; 3,2; semente; 6; ferramenta; 14; arma_leve; 5; e mais 14 |
| `escambo.dinheiro` | 0,5 |
| `escambo.dinheiro_dias` | 12 |
| `escambo.crua` | 0,9 |
| `escambo.sobe_dia` | cafe 0,0045, sal 0,0035, remedio 0,004, pilha 0,0035, gas 0,004, absorvente 0,004, municao 0,003 |
| `escambo.sobe_teto` | 1,6 |
| `escambo.alvo_so.comida` | 4 |
| `escambo.alvo_so.agua` | 2 |
| `escambo.alvo_so.remedio` | 2 |
| `escambo.alvo_so.combustivel` | 0,6 |
| `escambo.alvo_so.municao` | 6 |
| `escambo.alvo_so.sal` | 1 |
| `escambo.alvo_so.cafe` | 1 |
| `escambo.alvo_so.pilha` | 2 |
| `escambo.alvo_so.gas` | 0,5 |
| `escambo.alvo_so.absorvente` | 1 |
| `escambo.alvo_so.material` | 3 |
| `escambo.alvo_so.semente` | 1 |
| `escambo.alvo_so.roupa` | 2 |
| `escambo.alvo_so.ferramenta` | 1,5 |
| `escambo.curva` | 0,35 |
| `escambo.dureza` | 0,6 |
| `escambo.margem_rep` | 0,1 |
| `escambo.margem_membro` | 0,08 |
| `escambo.labia` | 0,012 |
| `escambo.fedor` | 0,09 |
| `escambo.medo` | 0,25 |
| `escambo.credito` | 0,5 |
| `escambo.credito_teto` | 12 |
| `escambo.quase` | 0,8 |
| `escambo.ofende` | 0,35 |
| `escambo.cede` | 0,03 |
| `escambo.cede_teto` | 0,12 |
| `escambo.banca_comboio` | 5 |
| `grupos.consumo.comida` | 1 |
| `grupos.consumo.agua` | 1 |
| `grupos.consumo.remedio` | 0,012 |
| `grupos.consumo.sal` | 0,02 |
| `grupos.consumo.cafe` | 0,03 |
| `grupos.consumo.pilha` | 0,02 |
| `grupos.consumo.gas` | 0,012 |
| `grupos.consumo.absorvente` | 0,03 |
| `grupos.consumo.combustivel` | 0,02 |
| `grupos.consumo.material` | 0,05 |
| `grupos.consumo.municao` | 0,004 |
| `grupos.consumo.roupa` | 0,006 |
| `grupos.consumo.ferramenta` | 0,004 |
| `grupos.consumo.semente` | 0 |
| `grupos.alvo_dias.comida` | 12 |
| `grupos.alvo_dias.agua` | 6 |
| `grupos.alvo_dias.remedio` | 40 |
| `grupos.alvo_dias.sal` | 60 |
| `grupos.alvo_dias.cafe` | 40 |
| `grupos.alvo_dias.pilha` | 40 |
| `grupos.alvo_dias.gas` | 60 |
| `grupos.alvo_dias.absorvente` | 40 |
| `grupos.alvo_dias.combustivel` | 60 |
| `grupos.alvo_dias.material` | 40 |
| `grupos.alvo_dias.municao` | 150 |
| `grupos.alvo_dias.roupa` | 90 |
| `grupos.alvo_dias.ferramenta` | 120 |
| `grupos.alvo_dias.semente` | 1 |
| `grupos.base_estoque` | remedio 0,5, sal 1, cafe 0,6, pilha 0,8, gas 0,6, absorvente 0,7, combustivel 1, material 2, municao 1,5, roupa 0,8, ferramenta 0,6, semente 1 |
| `grupos.rende` | cozinha 0, plantio 2,7, pesca 2,7, busca 2,4, agua 7,5, obra 1,6, guarda 0, saude 0,5, cuidado 0,15, mecanica 0,45 |
| `grupos.busca_reparte` | comida 0,55, material 0,1, pilha 0,032, remedio 0,04, gas 0,018, sal 0,035, cafe 0,042, absorvente 0,04, combustivel 0,028, municao 0,012, roupa 0,018, ferramenta 0,011 |
| `grupos.esgota` | 0,0015 |
| `grupos.piso_saque` | 0,5 |
| `grupos.volta_saque` | 0,0011 |
| `grupos.chuva_agua` | 1,6 |
| `grupos.seca_agua` | 0,72 |
| `grupos.seca_plantio` | 0,62 |
| `grupos.perde_comida` | 0,012 |
| `grupos.sujeira_dia` | 0,05 |
| `grupos.doenca` | 0,0035 |
| `grupos.doenca_agua` | 0,02 |
| `grupos.doenca_morre` | 0,05 |
| `grupos.doenca_cura` | 0,2 |
| `grupos.busca_morre` | 0,0011 |
| `grupos.busca_mordida` | 0,0009 |
| `grupos.ataque` | 0,012 |
| `grupos.ataque_morre` | 0,16 |
| `grupos.chega` | 0,1 |
| `grupos.parte` | 0,018 |
| `grupos.moral_volta` | 0,06 |
| `grupos.minimo_gente` | 4 |
| `grupos.maximo_gente` | 14 |
| `grupos.fome_morre` | 0,03 |
| `grupos.namoro` | 0,005 |
| `grupos.briga` | 0,014 |
| `grupos.caravana_dias` | 3 |
| `grupos.caravana_vol` | 34 |
| `grupos.caravana_margem` | 0,12 |
| `grupos.caravana_kmh` | 0,42 |
| `grupos.caravana_ataque` | 0,05 |
| `grupos.caravana_perde` | 0,35 |
| `grupos.acordo_rel` | 0,35 |
| `grupos.briga_rel` | -0,45 |
| `grupos.roubo_rel` | 0,1 |
| `grupos.roubo_parte` | 0,12 |
| `grupos.rel_volta` | 0,007 |
| `grupos.falta_dias` | 3 |
| `grupos.kcal_dia` | 2000 |
| `grupos.aprende_roca` | 0,004 |
| `grupos.roca_teto` | 1,22 |
| `grupos.adapta_dias` | 12 |
| `grupos.litros_dia` | 2,5 |
| `grupos.litros_combustivel` | 5 |
| `grupos.falta` | 0,45 |
| `grupos.apoio` | 0,42 |
| `grupos.doente_rende` | 0,4 |
| `grupos.despensa_itens` | 18 |
| `grupos.despensa_l` | 60 |
| `grupos.carga_vizinho` | 14 |
| `grupos.troca_dia` | 0,07 |
| `grupos.disputa` | 0,1 |
| `grupos.disputa_rel` | 0,1 |
| `grupos.guerra` | 0,1 |
| `grupos.ataque_longe` | 2400 |
| `grupos.volta_bando` | 14 |
| `grupos.unidade` | prego 0,05, municao_revolver 0,25, cartucho 0,3, flecha_improvisada 0,3, meia 0,4 |
| `grupos.vale.comida` | 24 |
| `grupos.vale.agua` | 9 |
| `grupos.vale.remedio` | 9 |
| `grupos.vale.sal` | 6 |
| `grupos.vale.cafe` | 11 |
| `grupos.vale.pilha` | 5 |
| `grupos.vale.gas` | 40 |
| `grupos.vale.absorvente` | 7 |
| `grupos.vale.combustivel` | 24 |
| `grupos.vale.material` | 3 |
| `grupos.vale.municao` | 10 |
| `grupos.vale.semente` | 6 |
| `grupos.vale.roupa` | 6 |
| `grupos.vale.ferramenta` | 14 |
| `grupos.volume.comida` | 1 |
| `grupos.volume.agua` | 2,5 |
| `grupos.volume.combustivel` | 5 |
| `grupos.volume.gas` | 12 |
| `grupos.volume.material` | 2 |
| `grupos.volume.roupa` | 1,5 |
| `grupos.volume.ferramenta` | 1,5 |
| `grupos.volume.municao` | 0,3 |
| `grupos.volume.remedio` | 0,4 |
| `grupos.volume.sal` | 0,8 |
| `grupos.volume.cafe` | 0,5 |
| `grupos.volume.pilha` | 0,3 |
| `grupos.volume.absorvente` | 0,5 |
| `grupos.volume.semente` | 0,3 |
| `grupos.caravana_sai_h` | 8 |
| `grupos.caravana_fica_h` | 3 |
| `grupos.caravana_mortos` | 0,018 |
| `grupos.boato_peso` | troca 1, ataque 3, fome 2, sem_remedio 2, doenca 2, roubo 2, conflito 3, acordo 2, morte 2, chegada 0,6, partida 0,6, amor 1, briga 1, fartura 1, assembleia 1,5, patrulha 0,6, ponto 3, expurgo 2,5, ocupou 2,5, acabou 3, caravana_perdida 3 |
| `grupos.origem.sertao` | vereda 0,1 |
| `grupos.origem.goias` | vereda 0,1 |
| `grupos.origem.minas` | vereda 0,08 |
| `grupos.origem.pantanal` | vereda 0,1 |
| `grupos.origem.sul` | vereda 0,05 |
| `grupos.origem.amazonia` | vereda 0,06 |
| `grupos.origem.litoral_nordeste` | vereda -0,02, alvorada 0,02 |
| `grupos.origem.planalto` | vereda -0,06, reparticao 0,05 |
| `grupos.origem.sao_paulo` | vereda -0,08, lago_sereno 0,03 |
| `grupos.origem.suburbio_rio` | vereda -0,06, alvorada 0,03 |
| `grupos.origem.morro` | alvorada 0,08, vereda -0,04, lago_sereno -0,04 |
| `grupos.expurgo` | dias 5, raio_m 420, parte 0,7 |
| `reputacao` | barra -0,35, inimigo -0,65, boa 0,25, amiga 0,55, entra 0,18, doar_por_hora 0,0011, doar_teto 0,06, roubo_ve_m 11, roubo_ouve_m 3, convida 0,42 |
| `assembleia` | dias 7, inicio 18, fim 19,5, quorum 3, discurso 0,35, peso_jogador 1,4 |
| `mutirao` | rep 0,12, inicio 7, fim 12, bracos 3, porcoes 4, ajuda_rep 0,03, ajuda_min 24, longe_m 1400, kcal_porcao 450 |
| `carimbo.espera_h` | 18 |
| `carimbo.abre` | 9; 12; 14; 17 |
| `carimbo.desconto` | 0,08 |
| `carimbo.rep_hospital` | 0,05 |
| `escolta` | rep 0, paga 26, longe_m 70, tolera_min 25, trecho_m 260 |
| `ensinar` | minimo 4, conf 0,35, vantagem 2, por_dia 1, teto 6 |
| `encontros` | folga_h 9, chance 0,16, perto_m 24, longe_m 58, dura_h 7, honesto 0,62 |
| `lei.nao_e_arma` | panela_pressao; frigideira; faca_cozinha; tesoura; chave_fenda; chave_inglesa; chave_roda; chave_grifo; serrote; martelo; martelo_improvisado; enxada; pa; ancinho; e mais 3 |
| `lei.tique_s` | 0,5 |
| `lei.ve_m` | 10 |
| `lei.perto_m` | 9 |
| `lei.aviso_s` | 14 |
| `lei.fim_s` | 14 |
| `lei.devolve_s` | 18 |
| `lei.sai_armado_s` | 25 |
| `lei.cota_h` | 24 |
| `lei.sumico_h` | 6 |
| `lei.area_m` | 30 |
| `lei.bloqueio_m` | 130 |
| `lei.bloqueio` | 0,5 |
| `lei.porteiro_min` | 150 |
| `lei.ronda_min` | 55 |
| `conversa_opcoes` | 9 |

</details>

## Veículos

Rodagem, batida, atropelamento, motor, combustível e carga.

<details><summary>654 números em <code>balance/veiculos.json</code></summary>

| Nome | Valor |
|---|---|
| `fisica.capota_rola` | 0,62 |
| `fisica.capota_vel` | 5 |
| `fisica.gravidade` | 9,81 |
| `fisica.passo` | 0,0167 |
| `fisica.passos_max` | 16 |
| `fisica.ressalto` | 0,12 |
| `fisica.raspa` | 0,28 |
| `fisica.parado` | 0,06 |
| `fisica.segura_abaixo` | 0,4 |
| `fisica.re_abaixo` | 0,6 |
| `fisica.freio_motor` | 0,55 |
| `fisica.volante_por_s` | 3,4 |
| `fisica.volante_volta_por_s` | 5,2 |
| `fisica.lateral_max` | 0,82 |
| `fisica.balanco_w` | 3,4 |
| `fisica.balanco_freia` | 0,3 |
| `fisica.balanco_avisa` | 0,88 |
| `fisica.balanco_vel` | 11,5 |
| `fisica.mao_pesado_lateral` | 0,62 |
| `fisica.giro_segue` | 9 |
| `fisica.freio_mao_lateral` | 0,36 |
| `fisica.freio_mao_forca` | 0,62 |
| `fisica.freio_mao_giro` | 1,45 |
| `fisica.patina_lateral` | 0,72 |
| `fisica.patina_rende` | 0,82 |
| `fisica.queda_dano_de` | 2,4 |
| `fisica.pneu_murcho_de` | 0,12 |
| `fisica.pneu_murcho_aderencia` | 0,5 |
| `fisica.pneu_murcho_rola` | 0,034 |
| `fisica.pneu_puxa` | 0,05 |
| `fisica.torto_puxa` | 0,045 |
| `fisica.molhado_seca_h` | 5 |
| `fisica.sobe_chuva_h` | 0,4 |
| `fisica.sem_mundo_freia` | 14 |
| `fisica.agua_arrasta` | 0,6 |
| `fisica.agua_funda_afunda_por_s` | 0,35 |
| `fisica.agua_funda_max` | 1,6 |
| `fisica.barco_lateral` | 1,3 |
| `fisica.barco_arrasto` | 0,35 |
| `fisica.barco_giro` | 0,75 |
| `fisica.remo_giro` | 1,1 |
| `fisica.leve_kg` | 1300 |
| `pisos.nada` | seco 0,8, molhado 0,55, rola 0,02, aspero 0,1, afunda 0 |
| `pisos.asfalto` | seco 0,96, molhado 0,62, rola 0,013, aspero 0, afunda 0 |
| `pisos.asfalto_velho` | seco 0,88, molhado 0,55, rola 0,017, aspero 0,14, afunda 0 |
| `pisos.faixa_branca` | seco 0,9, molhado 0,46, rola 0,013, aspero 0, afunda 0 |
| `pisos.faixa_amarela` | seco 0,9, molhado 0,46, rola 0,013, aspero 0, afunda 0 |
| `pisos.calcada` | seco 0,85, molhado 0,56, rola 0,02, aspero 0,12, afunda 0 |
| `pisos.pedra_portuguesa` | seco 0,74, molhado 0,38, rola 0,022, aspero 0,22, afunda 0 |
| `pisos.paralelepipedo` | seco 0,72, molhado 0,38, rola 0,026, aspero 0,42, afunda 0 |
| `pisos.cimento` | seco 0,9, molhado 0,6, rola 0,015, aspero 0,04, afunda 0 |
| `pisos.terra` | seco 0,68, molhado 0,4, rola 0,036, rola_molhado 0,075, aspero 0,3, afunda 0, afunda_molhado 0,3 |
| `pisos.terra_vermelha` | seco 0,66, molhado 0,33, rola 0,036, rola_molhado 0,085, aspero 0,34, afunda 0, afunda_molhado 0,42 |
| `pisos.terra_arada` | seco 0,5, molhado 0,28, rola 0,09, rola_molhado 0,15, aspero 0,6, afunda 0,25, afunda_molhado 0,7 |
| `pisos.grama` | seco 0,6, molhado 0,34, rola 0,05, rola_molhado 0,07, aspero 0,24, afunda 0, afunda_molhado 0,2 |
| `pisos.grama_seca` | seco 0,62, molhado 0,38, rola 0,045, aspero 0,28, afunda 0 |
| `pisos.mato_alto` | seco 0,55, molhado 0,32, rola 0,1, aspero 0,45, afunda 0, afunda_molhado 0,25 |
| `pisos.areia` | seco 0,46, molhado 0,55, rola 0,14, rola_molhado 0,09, aspero 0,2, afunda 0,55, afunda_molhado 0,35 |
| `pisos.areia_molhada` | seco 0,6, molhado 0,55, rola 0,07, aspero 0,12, afunda 0,2 |
| `pisos.lama` | seco 0,32, molhado 0,24, rola 0,15, rola_molhado 0,18, aspero 0,35, afunda 0,8, afunda_molhado 1 |
| `pisos.lama_mangue` | seco 0,26, molhado 0,2, rola 0,24, aspero 0,35, afunda 1 |
| `pisos.agua_rasa` | seco 0,42, molhado 0,42, rola 0,13, aspero 0,3, afunda 0,3 |
| `pisos.agua_funda` | seco 0,12, molhado 0,12, rola 0,4, aspero 0, afunda 1 |
| `pisos.brita` | seco 0,6, molhado 0,54, rola 0,05, aspero 0,42, afunda 0 |
| `pisos.trilho` | seco 0,56, molhado 0,32, rola 0,055, aspero 0,95, afunda 0 |
| `pisos.pedra` | seco 0,76, molhado 0,42, rola 0,05, aspero 0,7, afunda 0 |
| `pisos.entulho` | seco 0,5, molhado 0,42, rola 0,11, aspero 1, afunda 0 |
| `pisos.tabua_ponte` | seco 0,72, molhado 0,36, rola 0,03, aspero 0,4, afunda 0 |
| `pisos.metal` | seco 0,7, molhado 0,34, rola 0,014, aspero 0,05, afunda 0 |
| `pista.solavancos` | buraco_asfalto 0,8, quebra_mola 0,62, lombada 0,62, tampa_bueiro 0,12, rachadura 0,1, pneu_solto 0,4, corda_tropeco 0,1, pilha_corpos 0,7 |
| `pista.furos` | armadilha_pregos 0,95, vidro_quebrado 0,12, cacos_muro 0,3, vergalhoes 0,45 |
| `pista.lombada_de` | 5,6 |
| `pista.lombada_cheia` | 9 |
| `pista.lombada_balanco` | 0,08 |
| `pista.lombada_dano` | 0,012 |
| `pista.lombada_pausa_s` | 0,8 |
| `pista.sente_de` | 3,2 |
| `pista.tranco_pneu` | 0,018 |
| `pista.tranco_torto` | 0,02 |
| `pista.tranco_motor` | 0,004 |
| `pista.tranco_tomba_moto` | 8,5 |
| `pista.aspero_desgaste_pneu` | 0,000004 |
| `pista.rodar_desgaste_pneu` | 0,0000012 |
| `pista.derrapa_desgaste_pneu` | 0,0006 |
| `pista.corpo_forca` | 0,35 |
| `colisao.beco_largura` | 2 |
| `colisao.sente_de` | 1,1 |
| `colisao.dano_de` | 1,8 |
| `colisao.dano_por_ms` | 0,055 |
| `colisao.amassa_por_ms` | 0,09 |
| `colisao.vidro_de` | 3,4 |
| `colisao.fere_de` | 4,2 |
| `colisao.fere_por_ms` | 0,062 |
| `colisao.cinto_segura` | 0,32 |
| `colisao.capacete_moto` | 0,6 |
| `colisao.moto_cai_de` | 2,6 |
| `colisao.aberto_fere` | 1,5 |
| `colisao.alarme_de` | 1,2 |
| `colisao.incendio_de` | 13 |
| `colisao.incendio_chance` | 0,22 |
| `colisao.solta_preso_de` | 6 |
| `colisao.capota_lado_de` | 8 |
| `colisao.capota_frente_de` | 14,5 |
| `colisao.capota_queda_de` | 8,5 |
| `colisao.capota_chance` | 0,6 |
| `colisao.buzina_presa_de` | 6 |
| `colisao.buzina_presa_chance` | 0,34 |
| `colisao.perda_de` | 13 |
| `colisao.paredes` | mureta 90, cerca 6, grade 70, guarda_corpo 34, tabuas 16, zinco 9, vidro 3, cobogo 55, muro 210, porta 14, portao 48 |
| `colisao.vira` | mureta nada, cerca nada, grade nada, guarda_corpo nada, tabuas quebrada, zinco quebrada, vidro quebrada, cobogo quebrada, muro quebrada |
| `colisao.objeto_kj_por_vida` | 0,075 |
| `colisao.objeto_kj_min` | 0,4 |
| `colisao.mole` | cone; saco_lixo; caixa_papelao; arbusto; cadeira_plastico; mesa_plastico; armadilha_latas; isopor; planta_vaso; vaso_balde; samambaia; carrinho_feira; carrinho_mercado; carrinho_mao; e mais 18 |
| `colisao.estaca_kj` | placa_rua 5, placa_transito 5, placa_aviso 3, cruz_madeira 3, trave 9, tapume 8 |
| `colisao.derruba_kj.semaforo` | 70 |
| `colisao.derruba_kj.hidrante` | 42 |
| `colisao.derruba_kj.orelhao` | 16 |
| `colisao.derruba_kj.poste_madeira` | 150 |
| `colisao.derruba_kj.poste` | 420 |
| `colisao.derruba_kj.poste_ornamental` | 60 |
| `colisao.derruba_kj.placa_estrada` | 45 |
| `colisao.derruba_kj.banco_praca` | 34 |
| `colisao.derruba_kj.arvore_seca` | 85 |
| `colisao.derruba_kj.tronco_queimado` | 70 |
| `colisao.derruba_kj.coqueiro` | 230 |
| `colisao.derruba_kj.guard_rail` | 95 |
| `colisao.derruba_kj.bomba_combustivel` | 40 |
| `colisao.derruba_kj.cancela` | 9 |
| `colisao.derruba_kj.gangorra` | 20 |
| `colisao.derruba_kj.sirene` | 30 |
| `colisao.pegada` | cama_casal -0,84; -0,95; 0,89; 1, maca -0,35; -0,92; 0,36; 0,92, cadeira -0,5; -0,38; 0,5; 0,32, cadeira_plastico -0,32; -0,3; 0,29; 0,5, banco_praca -0,93; -0,31; 1; 0,33, mesa -0,85; -0,44; 0,85; 0,44, mesa_plastico -0,37; -0,37; 0,37; 0,37 e mais 111 |
| `atropelar.sobe_capo_de` | 6,5 |
| `atropelar.sobe_capo_chance` | 0,7 |
| `atropelar.puxa_moto_raio` | 1,35 |
| `atropelar.puxa_moto_chance` | 0,3 |
| `atropelar.massa_corpo` | 68 |
| `atropelar.empurra_ate` | 2 |
| `atropelar.dano_por_ms` | 3,3 |
| `atropelar.dano_exp` | 1,55 |
| `atropelar.dano_pesado` | 1,5 |
| `atropelar.perna_ate` | 5 |
| `atropelar.cabeca_de` | 11 |
| `atropelar.derruba_de` | 2,4 |
| `atropelar.segura_por_corpo_n` | 720 |
| `atropelar.segura_max_n` | 14000 |
| `atropelar.rasteira_n` | 900 |
| `atropelar.sangue_por_ms` | 0,018 |
| `atropelar.som_corpo` | 24 |
| `atropelar.dano_carro_por_ms` | 0,0034 |
| `atropelar.radiador_por_ms` | 0,0034 |
| `atropelar.vidro_de` | 12 |
| `atropelar.moto_cai_de` | 5,2 |
| `atropelar.bicicleta_cai_de` | 3 |
| `atropelar.lanca_m_por_ms` | 0,16 |
| `atropelar.passa_por_cima_dano` | 20 |
| `atropelar.passa_por_cima_a_cada` | 0,6 |
| `atropelar.conta_frase` | 3 |
| `atropelar.abalo_primeiro` | 0,12 |
| `atropelar.abalo_gente` | 0,5 |
| `atropelar.abalo` | 0,03 |
| `motor.lenta` | 0,17 |
| `motor.corte_troca_s` | 0,22 |
| `motor.sobe_marcha` | 0,9 |
| `motor.desce_marcha` | 0,44 |
| `motor.partida_s` | 0,9; 2,3 |
| `motor.partida_carga` | 0,035 |
| `motor.gira_de` | 0,1 |
| `motor.gira_firme` | 0,3 |
| `motor.vela_min` | 0,14 |
| `motor.motor_min` | 0,12 |
| `motor.funde_de` | 1,28 |
| `motor.ferve_de` | 0,98 |
| `motor.esfria_por_s` | 0,012 |
| `motor.esquenta_por_s` | 0,024 |
| `motor.vento_esfria` | 0,22 |
| `motor.agua_perde_por_s` | 0,0016 |
| `motor.sem_agua_calor` | 0,8 |
| `motor.desgaste_por_min` | 0,00055 |
| `motor.desgaste_quente` | 0,02 |
| `motor.falha_de` | 0,34 |
| `motor.tranco_s` | 0,12; 0,6 |
| `motor.falha_cada_s` | 2,2; 9 |
| `motor.morre_chance` | 0,16 |
| `motor.frio_etanol_de` | 15 |
| `motor.frio_etanol` | 0,45 |
| `motor.carga_por_min` | 0,014 |
| `motor.potencia_min` | 0,35 |
| `motor.cruzeiro_ms` | 16,7 |
| `motor.gasto_base` | 0,72 |
| `motor.gasto_max` | 1,8 |
| `motor.gasto_peso` | 0,7 |
| `motor.lenta_gasto` | 0,1 |
| `motor.lenta_ate_ms` | 6 |
| `motor.arranca_gasto` | 0,35 |
| `motor.patina_gasto` | 0,4 |
| `motor.solto_gasto` | 0,2 |
| `motor.etanol_gasto` | 1,42 |
| `motor.etanol_forca` | 1,03 |
| `motor.furo_tanque_de` | 0,35 |
| `motor.furo_l_min` | 0,9 |
| `motor.quebra_por_km` | 0,24 |
| `motor.quebra_de` | 0,58 |
| `motor.quebra_avisa_km` | 0,25; 0,8 |
| `motor.tranco_min_ms` | 2,1 |
| `motor.tranco_chance` | 0,78 |
| `motor.agua_mata_de` | 0,62 |
| `motor.seca_h` | 7 |
| `motor.direta_s` | 9; 26 |
| `motor.direta_base` | 0,3 |
| `motor.direta_nivel` | 0,11 |
| `motor.direta_queima` | 0,18 |
| `motor.fumaca_som` | 1,35 |
| `som.motor_cada_s` | 0,55 |
| `som.lenta` | 0,62 |
| `som.partida` | 24 |
| `som.buzina_cada_s` | 0,5 |
| `som.alarme_cada_s` | 1,1 |
| `som.alarme_dura_s` | 34; 75 |
| `som.radio_cada_s` | 2,6 |
| `som.sirene_cada_s` | 1,4 |
| `som.vidro` | 25 |
| `som.batida_por_ms` | 7 |
| `som.batida_max` | 95 |
| `som.empurra` | 9 |
| `som.rema_cada_s` | 1,4 |
| `som.casco_cada_s` | 0,62 |
| `som.preso_geme_s` | 6; 17 |
| `som.preso_acorda` | 0,35 |
| `som.preso_fala_min` | 360 |
| `bateria` | farol_min 0,0062, sirene_min 0,012, radio_min 0,0016, alarme_min 0,05, parada_dia 0,012, buzina 0,0015, farol_de 0,05, buzina_de 0,06, alarme_de 0,15 |
| `batismo` | viagens 3, metros 250 |
| `combustivel.gasolina` | bom_dias 60, ruim_dias 210, partida_fria 1 |
| `combustivel.etanol` | bom_dias 45, ruim_dias 170, partida_fria 0 |
| `combustivel.diesel` | bom_dias 110, ruim_dias 360, partida_fria 1 |
| `combustivel.qualidade_min` | 0,12 |
| `combustivel.agua_estraga` | 6 |
| `combustivel.errado_estraga` | 0,55 |
| `combustivel.errado_desgaste_min` | 0,05 |
| `combustivel.idade_inicial_dias` | 12; 75 |
| `combustivel.sifao_l_s` | 0,75 |
| `combustivel.sifao_engole` | 0,3 |
| `combustivel.sifao_engole_nivel` | 0,03 |
| `combustivel.galao_l_s` | 1,2 |
| `combustivel.bomba_l_s` | 1,6 |
| `combustivel.bomba_manual_l_s` | 0,3 |
| `combustivel.bomba_som_cada_s` | 1,3 |
| `combustivel.litros_kg` | 0,76 |
| `combustivel.tambor.litros` | 4; 34 |
| `combustivel.tambor.chance` | bomba 0,35, oficina 0,4, galpao 0,16, obra 0,45, sitio 0,28, cais 0,25 |
| `combustivel.tambor.tipos` | oficina gasolina 6, oficina diesel 3, oficina etanol 1, resto diesel 7, resto gasolina 3 |
| `combustivel.tambor.perto_bomba` | 9 |
| `combustivel.tambor.l_s` | 1,1 |
| `combustivel.tambor.abre_s` | 2,5 |
| `combustivel.posto.vazia` | 0,5 |
| `combustivel.posto.litros` | 3; 50 |
| `combustivel.posto.batizada` | 0,3 |
| `combustivel.posto.batizada_agua` | 0,05; 0,28 |
| `combustivel.posto.fartura_dia` | 0,985 |
| `combustivel.posto.tipos` | gasolina 1, etanol 0,8, diesel 0,55 |
| `combustivel.posto.acesso_segundos` | 7 |
| `conjuntos.carro` | motor; radiador; bateria; velas; freio; tanque; pneu_de; pneu_dd; pneu_te; pneu_td; vidro_frente; vidro_esq; vidro_dir; vidro_tras; e mais 4 |
| `conjuntos.pesado` | motor; radiador; bateria; freio; tanque; pneu_de; pneu_dd; pneu_te; pneu_td; vidro_frente; vidro_esq; vidro_dir; vidro_tras; porta_esq; e mais 3 |
| `conjuntos.moto` | motor; bateria; velas; corrente; freio; tanque; pneu_d; pneu_t; farol |
| `conjuntos.buggy` | motor; bateria; velas; freio; tanque; pneu_de; pneu_dd; pneu_te; pneu_td; vidro_frente; farol_esq; farol_dir |
| `conjuntos.bicicleta` | corrente; freio; pneu_d; pneu_t |
| `conjuntos.carroca` | arreio; freio; roda_e; roda_d |
| `conjuntos.barco` | motor; bateria; tanque; casco |
| `conjuntos.canoa` | casco; remo |
| `conjuntos.trator` | motor; radiador; bateria; freio; tanque; pneu_de; pneu_dd; pneu_te; pneu_td; farol_esq; farol_dir |
| `conjuntos.carrinho` | roda_e; roda_d |
| `pecas.motor.item` | peca_motor |
| `pecas.motor.ferramentas` | chave_inglesa |
| `pecas.motor.segundos` | 55 |
| `pecas.motor.nivel` | 4 |
| `pecas.motor.onde` | capo |
| `pecas.motor.kg` | 60 |
| `pecas.motor.tira` | não |
| `pecas.motor.conserta` | com peca_motor 1, ganho 0,45, segundos 40, nivel 3, ate 0,9 |
| `pecas.motor.gambiarra` | com arame 1, com fita_silver 1, ganho 0,18, segundos 18, nivel 1, ate 0,4 |
| `pecas.radiador.item` | radiador_item |
| `pecas.radiador.ferramentas` | chave_inglesa |
| `pecas.radiador.segundos` | 26 |
| `pecas.radiador.nivel` | 2 |
| `pecas.radiador.onde` | capo |
| `pecas.radiador.kg` | 5 |
| `pecas.radiador.tira` | sim |
| `pecas.radiador.conserta` | com kit_solda 1, com sucata_metal 1, ganho 0,5, segundos 26, nivel 3, ate 0,95 |
| `pecas.radiador.gambiarra` | com fita_silver 1, ganho 0,2, segundos 10, nivel 0, ate 0,45 |
| `pecas.bateria.item` | bateria_carro |
| `pecas.bateria.ferramentas` | chave_inglesa |
| `pecas.bateria.segundos` | 10 |
| `pecas.bateria.nivel` | 0 |
| `pecas.bateria.onde` | capo |
| `pecas.bateria.kg` | 12 |
| `pecas.bateria.tira` | sim |
| `pecas.velas.item` | vela_ignicao |
| `pecas.velas.ferramentas` | chave_inglesa |
| `pecas.velas.segundos` | 14 |
| `pecas.velas.nivel` | 1 |
| `pecas.velas.onde` | capo |
| `pecas.velas.kg` | 0,2 |
| `pecas.velas.tira` | sim |
| `pecas.velas.gambiarra` | com pano_limpo 1, ganho 0,25, segundos 9, nivel 0, ate 0,5 |
| `pecas.corrente.item` | corrente |
| `pecas.corrente.ferramentas` | alicate |
| `pecas.corrente.segundos` | 14 |
| `pecas.corrente.nivel` | 0 |
| `pecas.corrente.onde` | baixo |
| `pecas.corrente.kg` | 1 |
| `pecas.corrente.tira` | sim |
| `pecas.corrente.conserta` | com arame 1, ganho 0,35, segundos 12, nivel 0, ate 0,6 |
| `pecas.freio.item` | freio_item |
| `pecas.freio.ferramentas` | chave_roda |
| `pecas.freio.segundos` | 28 |
| `pecas.freio.nivel` | 2 |
| `pecas.freio.onde` | baixo |
| `pecas.freio.kg` | 2 |
| `pecas.freio.tira` | não |
| `pecas.freio.conserta` | com arame 1, com sucata_metal 1, ganho 0,28, segundos 22, nivel 1, ate 0,55 |
| `pecas.tanque.item` | tanque_item |
| `pecas.tanque.ferramentas` | chave_inglesa |
| `pecas.tanque.segundos` | 34 |
| `pecas.tanque.nivel` | 3 |
| `pecas.tanque.onde` | baixo |
| `pecas.tanque.kg` | 9 |
| `pecas.tanque.tira` | não |
| `pecas.tanque.conserta` | com kit_solda 1, com sucata_metal 1, ganho 0,55, segundos 28, nivel 3, ate 0,95 |
| `pecas.tanque.gambiarra` | com sabao 1, com retalho 1, ganho 0,3, segundos 10, nivel 0, ate 0,5 |
| `pecas.pneu.item` | pneu_item |
| `pecas.pneu.ferramentas` | chave_roda; macaco |
| `pecas.pneu.segundos` | 18 |
| `pecas.pneu.nivel` | 0 |
| `pecas.pneu.onde` | roda |
| `pecas.pneu.kg` | 9 |
| `pecas.pneu.tira` | sim |
| `pecas.pneu.conserta` | com remendo_pneu 1, com bomba_ar 0, ganho 0,5, segundos 16, nivel 0, ate 0,85 |
| `pecas.pneu.gambiarra` | com retalho 4, ganho 0,16, segundos 14, nivel 0, ate 0,2 |
| `pecas.pneu_leve.item` | remendo_pneu |
| `pecas.pneu_leve.ferramentas` | chave_inglesa |
| `pecas.pneu_leve.segundos` | 12 |
| `pecas.pneu_leve.nivel` | 0 |
| `pecas.pneu_leve.onde` | roda |
| `pecas.pneu_leve.kg` | 1 |
| `pecas.pneu_leve.tira` | não |
| `pecas.pneu_leve.conserta` | com remendo_pneu 1, com bomba_ar 0, ganho 0,7, segundos 10, nivel 0, ate 1 |
| `pecas.pneu_leve.gambiarra` | com retalho 2, ganho 0,16, segundos 9, nivel 0, ate 0,2 |
| `pecas.roda.item` | sarrafo |
| `pecas.roda.ferramentas` | martelo |
| `pecas.roda.segundos` | 24 |
| `pecas.roda.nivel` | 0 |
| `pecas.roda.onde` | roda |
| `pecas.roda.kg` | 6 |
| `pecas.roda.tira` | não |
| `pecas.roda.conserta` | com sarrafo 2, com prego 6, ganho 0,5, segundos 24, nivel 0, ate 0,95 |
| `pecas.arreio.item` | corda |
| `pecas.arreio.ferramentas` |  |
| `pecas.arreio.segundos` | 12 |
| `pecas.arreio.nivel` | 0 |
| `pecas.arreio.onde` | corpo |
| `pecas.arreio.kg` | 3 |
| `pecas.arreio.tira` | não |
| `pecas.arreio.conserta` | com corda 1, com couro 1, ganho 0,6, segundos 16, nivel 0, ate 1 |
| `pecas.vidro.item` | vidro_carro |
| `pecas.vidro.ferramentas` | chave_fenda |
| `pecas.vidro.segundos` | 22 |
| `pecas.vidro.nivel` | 1 |
| `pecas.vidro.onde` | vidro |
| `pecas.vidro.kg` | 6 |
| `pecas.vidro.tira` | sim |
| `pecas.vidro.gambiarra` | com lona 1, com fita_silver 1, ganho 0,22, segundos 9, nivel 0, ate 0,22 |
| `pecas.porta.item` | porta_carro |
| `pecas.porta.ferramentas` | chave_inglesa; chave_fenda |
| `pecas.porta.segundos` | 26 |
| `pecas.porta.nivel` | 1 |
| `pecas.porta.onde` | porta |
| `pecas.porta.kg` | 18 |
| `pecas.porta.tira` | sim |
| `pecas.porta.conserta` | com sucata_metal 1, ganho 0,35, segundos 18, nivel 1, ate 0,85 |
| `pecas.porta.gambiarra` | com arame 1, ganho 0,2, segundos 7, nivel 0, ate 0,35 |
| `pecas.farol.item` | farol_item |
| `pecas.farol.ferramentas` | chave_fenda |
| `pecas.farol.segundos` | 12 |
| `pecas.farol.nivel` | 0 |
| `pecas.farol.onde` | capo |
| `pecas.farol.kg` | 1 |
| `pecas.farol.tira` | sim |
| `pecas.casco.item` | tabua |
| `pecas.casco.ferramentas` | martelo |
| `pecas.casco.segundos` | 26 |
| `pecas.casco.nivel` | 0 |
| `pecas.casco.onde` | corpo |
| `pecas.casco.kg` | 8 |
| `pecas.casco.tira` | não |
| `pecas.casco.conserta` | com tabua 1, com prego 6, ganho 0,4, segundos 26, nivel 0, ate 0,95 |
| `pecas.casco.gambiarra` | com retalho 1, com cola 1, ganho 0,2, segundos 10, nivel 0, ate 0,5 |
| `pecas.remo.item` | tabua |
| `pecas.remo.ferramentas` |  |
| `pecas.remo.segundos` | 5 |
| `pecas.remo.nivel` | 0 |
| `pecas.remo.onde` | corpo |
| `pecas.remo.kg` | 1,5 |
| `pecas.remo.tira` | não |
| `pecas.remo.conserta` | com sarrafo 1, ganho 0,6, segundos 9, nivel 0, ate 0,9 |
| `conserto` | nivel_tempo 0,055, faltando_nivel_erro 0,16, erro_dano 0,12, erro_mao 0,35, experiencia 0,5, capricho_nivel 0,03, agua_l 5, calco_dura_s 9, calco_ganho 0,35, calco_s 8, ajuda_empurrao 0,28 |
| `arrombar.vidro_s` | 1,4 |
| `arrombar.porta_s` | 7; 18 |
| `arrombar.porta_nivel` | 0,09 |
| `arrombar.porta_base` | 0,42 |
| `arrombar.porta_dano` | 0,18 |
| `arrombar.ferramentas_porta` | alavanca; chave_fenda; arame |
| `arrombar.mala_s` | 9 |
| `arrombar.cofre_s` | 38 |
| `arrombar.corta_mao` | 0,38 |
| `arrombar.protege_mao` | 0,85 |
| `arrombar.solta_porta_s` | 2,4 |
| `tempos.fogareiro` | 4 |
| `tempos.entrar` | 0,9 |
| `tempos.entrar_pesado` | 1,5 |
| `tempos.sair` | 0,6 |
| `tempos.cinto` | 0,7 |
| `tempos.trocar_lugar` | 1,1 |
| `tempos.mala` | 0,9 |
| `tempos.revistar` | 5 |
| `tempos.examinar` | 1,6 |
| `tempos.tirar_corpo` | 6 |
| `tempos.matar_preso` | 1,8 |
| `tempos.corda` | 6 |
| `tempos.soltar_corda` | 3 |
| `tempos.levantar` | 2,2 |
| `tempos.atrelar` | 9 |
| `tempos.soltar_cavalo` | 5 |
| `tempos.agua` | 6 |
| `tempos.distancia` | 1,9 |
| `tempos.vento_sair_ms` | 5,5 |
| `empurrar` | forca_n 620, vel_max 1,25, folego_s 0,045, massa_max 2100, ajuda_n 480, lado_vel 0,82, lado_carga 0,0032, carrinho_ruido 13, volta_por_s 0,55, descola 1,6 |
| `reboque` | corda_m 3,2, corrente_m 2,8, estica 1,1, corrente_dura 2,4, corda_n 16000, corrente_n 52000, mola 5200, amorte 1900, gasta 0,02, distancia 7,5 |
| `bicicleta` | folego_s 0,012, folego_forte_s 0,036, forte_de 5,6, cansado 0,22, cansado_forca 0,45, ladeira 2,2, remo_s 0,02, arranque 1,8, arranque_ate 2,4 |
| `cavalo.folego_s` | 0,0045 |
| `cavalo.folego_forte_s` | 0,018 |
| `cavalo.recupera_s` | 0,012 |
| `cavalo.assusta_raio` | 9 |
| `cavalo.assusta_por_s` | 0,12 |
| `cavalo.acalma_s` | 0,03 |
| `cavalo.dispara_de` | 0,85 |
| `cavalo.dispara_s` | 3; 7 |
| `cavalo.forca` | 1 |
| `cavalo.distancia` | 7 |
| `nascer.estados.abandonado` | pecas 0,08; 0,82, falta 0,09, tanque -0,35; 0,42, carga -0,7; 0,62, trancado 0,45, porta_aberta 0,18, sangue 0,35, sujeira 0,45; 0,95, ferrugem 0,1; 0,6, batidas 0; 1, preso 0,05, cadaver 0,12, surpresa 0,012, loot 0,8, chave ignicao 0,16, chave cabine 0,14 e mais 3 |
| `nascer.estados.estacionado` | pecas 0,3; 0,95, falta 0,03, tanque -0,1; 0,55, carga -0,45; 0,75, trancado 0,82, porta_aberta 0,02, sangue 0,06, sujeira 0,35; 0,8, ferrugem 0,05; 0,4, batidas 0; 0, preso 0,008, cadaver 0,02, surpresa 0,015, loot 1, chave ignicao 0,02, chave cabine 0,08 e mais 3 |
| `nascer.estados.inteiro` | pecas 0,62; 0,98, falta 0, tanque 0,15; 0,7, carga 0,3; 0,9, trancado 0,6, porta_aberta 0, sangue 0,05, sujeira 0,2; 0,6, ferrugem 0; 0,25, batidas 0; 0, preso 0, cadaver 0,02, surpresa 0,01, loot 1, chave ignicao 0,2, chave cabine 0,25, chave dono 0,1 e mais 2 |
| `nascer.estados.batido` | pecas 0; 0,55, falta 0,05, tanque -0,3; 0,45, carga -0,6; 0,6, trancado 0,12, porta_aberta 0,35, sangue 0,75, sujeira 0,4; 0,9, ferrugem 0,15; 0,6, batidas 1; 3, preso 0,16, cadaver 0,32, surpresa 0,01, loot 0,9, chave ignicao 0,6, chave cabine 0,06 e mais 3 |
| `nascer.estados.saqueado` | pecas 0,02; 0,6, falta 0,32, tanque -1,2; 0,12, carga -0,9; 0,3, trancado 0,04, porta_aberta 0,4, sangue 0,3, sujeira 0,5; 1, ferrugem 0,2; 0,75, batidas 0; 1, preso 0,02, cadaver 0,12, surpresa 0,02, loot 0,2, chave ignicao 0,05, chave cabine 0,02 e mais 3 |
| `nascer.estados.depenado` | pecas 0; 0,4, falta 0,62, tanque -3; 0,05, carga -1; 0, trancado 0, porta_aberta 0,5, sangue 0,1, sujeira 0,6; 1, ferrugem 0,45; 1, batidas 0; 2, preso 0, cadaver 0,04, surpresa 0,02, loot 0,06, chave ignicao 0, chave cabine 0, chave dono 0, chave casa 0 e mais 1 |
| `nascer.estados.queimado` | pecas 0; 0,03, falta 0,4, tanque -1; 0, carga -1; 0, trancado 0, porta_aberta 0,4, sangue 0, sujeira 0,9; 1, ferrugem 0,7; 1, batidas 1; 2, preso 0, cadaver 0,3, surpresa 0, loot 0, queimado sim, chave ignicao 0, chave cabine 0, chave dono 0, chave casa 0 e mais 1 |
| `nascer.apelidos` | quebrado abandonado, batida batido, capotado batido, engavetado batido, acidente batido, bloqueio abandonado, travado abandonado, parado estacionado, garagem estacionado, novo inteiro, bom inteiro, funciona inteiro, conservado inteiro, carcaca depenado e mais 10 |
| `nascer.alarme` | 0,24 |
| `nascer.alarme_modelos` | hatch; sedan; perua; picape; van; viatura; ambulancia; popular; carro_forte |
| `nascer.reserva_min` | 0,02 |
| `nascer.vidro_quebra_por_batida` | 0,55 |
| `nascer.comum_troca.abandonado` | abandonado 78, saqueado 12, batido 6, inteiro 4 |
| `nascer.deriva_ang` | 0,05 |
| `nascer.exercito.chance` | 0,05 |
| `nascer.exercito.modelos` | caminhao; picape |
| `nascer.exercito.cor` | #4a5038 |
| `nascer.exercito.modulos` | quebra_mato; chapas |
| `nascer.exercito.estado` | abandonado |
| `nascer.exercito.falta` | bateria; velas |
| `nascer.exercito.consumo` | 1,4 |
| `nascer.exercito.lataria` | 1,7 |
| `nascer.exercito.direta_nivel` | 5 |
| `nascer.cavalo_vivo` | 0,3 |
| `nascer.frota.troca` | de hatch, para buggy, chance 0,08, perto praia_do_farol, raio 620; de hatch, para popular, chance 0,22; de caminhao, para caminhao_exercito, chance 1, cor #4d5a3c; de caminhao, para carro_forte, chance 0,05; de onibus, para onibus_blindado, chance 0,04; de moto, para moto_policia, chance 0,02 |
| `nascer.frota.comeco` | raio 16; 120 |
| `nascer.frota.engavetamento_raio` | 24 |
| `nascer.frota.especiais` | [object Object]; [object Object]; [object Object]; [object Object]; [object Object]; [object Object]; [object Object]; [object Object]; [object Object]; [object Object]; [object Object]; [object Object]; [object Object]; [object Object]; e mais 1 |
| `nascer.motos.cidade` | moto 68, motoneta 24, moto_trilha 8 |
| `nascer.motos.terra` | moto 52, motoneta 8, moto_trilha 40 |
| `nascer.resgate_cor` | #d6d2c6 |
| `chave.quartel_raio` | 400 |
| `chave.quartel_chance` | 0,5 |
| `chave.dono_raio` | 14 |
| `chave.casa_raio` | 42 |
| `chave.casa_chance` | 0,22 |
| `chave.casa_certeza_em` | 9 |
| `chave.casa_moveis` | criado_mudo; comoda; estante; rack_tv; mesa_centro; guarda_roupa; armario_cozinha; escrivaninha; estante_livros; sofa; balcao |
| `cabine.sorteios` | 1; 3 |
| `cabine.tabela` | documento 10, revista 5, isqueiro 5, cigarro 5, dinheiro 8, oculos 4, mapa_bairro 6, pano_limpo 5, garrafa_agua 5, analgesico 4, terco 5, foto_familia 6, brinquedo 3, fita_isolante 3, chave_fenda 3, lanterna 2, pilha 3, celular 4, bolacha 3, calmante 1 |
| `malas.mala_popular.sorteios` | 0; 4 |
| `malas.mala_popular.tabela` | chave_roda 10, macaco_carro 9, pneu_item 9, corda 4, garrafa_pet 5, lona 3, sacola_plastica 6, jornal 4, galao_gasolina 3, cabo_vassoura 1, bola 2, pano_limpo 4, oleo 2, mochila 2, chinelo 3, cadeado 1, bomba_ar 2, remendo_pneu 2 |
| `malas.mala_familia.sorteios` | 1; 6 |
| `malas.mala_familia.tabela` | chave_roda 9, macaco_carro 9, pneu_item 8, cobertor 6, garrafa_termica 4, mochila_escolar 4, brinquedo 4, camiseta 6, calca_jeans 5, vestido 3, macarrao 3, arroz_1kg 3, sardinha_lata 4, garrafao_20l 2, kit_primeiros 2, capa_chuva 2, corda 3, foto_familia 3 |
| `malas.cacamba.sorteios` | 0; 6 |
| `malas.cacamba.tabela` | corda 7, enxada 5, pa 5, facao 3, tabua 7, lona 6, cimento_saco 4, saco_plastico 3, arame 6, pneu_item 6, chave_roda 6, macaco_carro 5, corrente 4, adubo 3, milho_seco 2, telha 4, vergalhao 4, galao_gasolina 4 |
| `malas.van.sorteios` | 1; 7 |
| `malas.van.tabela` | chave_roda 6, macaco_carro 6, pneu_item 5, cobertor 5, corda 5, lona 4, bolacha 5, salgadinho 5, refrigerante 5, sabao 4, papel_higienico 5, camiseta 5, martelo 3, fita_silver 3, fio_cobre 3, sucata_eletronica 3 |
| `malas.viatura.sorteios` | 1; 5 |
| `malas.viatura.tabela` | lanterna 9, colete_refletivo 8, kit_primeiros 6, corda 4, radio_comunicador 5, municao_revolver 3, revolver 0,7, pilha 6, chave_roda 6, macaco_carro 5, pneu_item 5, luva_borracha 5, documento 4 |
| `malas.ambulancia.sorteios` | 3; 9 |
| `malas.ambulancia.tabela` | bandagem 10, gaze_esteril 10, antisseptico 7, luva_borracha 9, mascara_pff2 7, tala 6, soro_oral 6, kit_sutura 3, analgesico 5, esparadrapo 7, termometro 4, lencol 5, alcool_70 5, kit_primeiros 4 |
| `malas.onibus.sorteios` | 2; 9 |
| `malas.onibus.tabela` | mochila 6, sacola 6, celular 5, documento 5, revista 4, garrafa_agua 6, bolacha 5, dinheiro 5, bone 4, terco 3, arroz_feijao 2, romance 3, camiseta 4, chinelo 4, analgesico 3 |
| `malas.escolar.sorteios` | 2; 7 |
| `malas.escolar.tabela` | mochila_escolar 10, caderno 9, caneta 8, brinquedo 7, bolacha 6, garrafa_agua 6, tenis 3, bola 3, moletom 4 |
| `malas.caminhao.sorteios` | 1; 8 |
| `malas.caminhao.tabela` | tijolo 7, cimento_saco 6, areia_saco 6, tabua 7, vergalhao 6, telha 5, lona 6, corda 6, corrente 5, pa 4, carvao 4, mandioca 4, banana 3, abobora 3, chave_roda 6, pneu_item 6 |
| `malas.bau.sorteios` | 4; 14 |
| `malas.bau.tabela` | arroz_1kg 6, feijao_cru_1kg 6, macarrao 6, oleo 5, acucar 5, sardinha_lata 6, milho_lata 5, leite_po 3, papel_higienico 6, sabao 6, agua_sanitaria 5, refrigerante 6, cerveja 5, bolacha 6, lona 3, papelao_item 6, corda 3 |
| `malas.bau_trilha.sorteios` | 0; 1 |
| `malas.bau_trilha.tabela` | vela_ignicao 5, chave_inglesa 4, remendo_pneu 6, corda 3, arame 4 |
| `malas.bau_moto.sorteios` | 0; 2 |
| `malas.bau_moto.tabela` | capa_chuva 8, alicate 5, chave_inglesa 5, vela_ignicao 4, remendo_pneu 4, comida_podre 6, refrigerante 3, corda 2, luva_couro 3, salgadinho 3 |
| `malas.cesto.sorteios` | 0; 2 |
| `malas.cesto.tabela` | sacola_plastica 6, comida_podre 5, garrafa_agua 4, corda 2, couve 1, jornal 5, barbante 3 |
| `malas.carroca.sorteios` | 0; 6 |
| `malas.carroca.tabela` | sucata_metal 9, papelao_item 9, lata_vazia 8, garrafa_pet 8, corda 5, fio_cobre 4, tabua 5, sucata_eletronica 4, milho_seco 4, lona 3, facao 2 |
| `malas.barco.sorteios` | 1; 6 |
| `malas.barco.tabela` | vara_pesca 6, corda 8, isca 6, balde 5, peixeira 5, lona 5, sal 4, capa_chuva 4, galao_gasolina 3, lanterna 3, peixe_salgado 3, garrafao_20l 3 |
| `malas.canoa.sorteios` | 0; 2 |
| `malas.canoa.tabela` | vara_pesca 6, isca 6, corda 5, lata_vazia 5, balde 3 |
| `malas.jabuti.sorteios` | 5; 9 |
| `malas.jabuti.tabela` | municao_carabina 8, cartucho 9, municao_pistola 7, colete_tatico 4, farda 4, radio_comunicador 5, kit_primeiros 6, lanterna 6, mascara_pff2 5, cassetete 5, pe_de_cabra 4, corda 5, corrente 4, garrafa_agua 7, chave_roda 6, macaco_carro 5, cabo_chupeta 3 |
| `malas.cofre.sorteios` | 8; 13 |
| `malas.cofre.tabela` | municao_revolver 12, municao_pistola 9, cartucho 8, dinheiro 9, alianca 10, relogio 10, pilha 5, revolver 2, pistola 1,2, colete_revista 1, colete_tatico 2, cadeado 4, saco_estopa 4, sucata_eletronica 3 |
| `malas.exercito.sorteios` | 4; 10 |
| `malas.exercito.tabela` | carne_lata 9, feijoada_lata 7, sardinha_lata 5, garrafa_agua 8, garrafao_20l 4, cobertor 6, saco_dormir 4, lona 6, farda 6, botina 4, cantil 5, corda 5, pa 5, kit_primeiros 4, municao_carabina 6, querosene 3, chave_roda 5, galao_gasolina 3 |
| `malas.bau_policia.sorteios` | 1; 4 |
| `malas.bau_policia.tabela` | capa_chuva 7, bloco_ocorrencia 8, radio_comunicador 5, lanterna 5, municao_pistola 4, municao_revolver 5, colete_refletivo 6, luva_couro 4, cassetete 3, bandagem 4, remendo_pneu 4 |
| `malas.praia.sorteios` | 0; 4 |
| `malas.praia.tabela` | protetor_solar 7, toalha 7, chinelo 6, agua_coco 5, cerveja 5, garrafa_agua 5, caixa_termica 3, corda 4, rede_dormir 3, oculos_escuros 4, chave_inglesa 3, remendo_pneu 3 |
| `malas.refugio.sorteios` | 7; 13 |
| `malas.refugio.tabela` | feijoada_lata 7, sardinha_lata 7, milho_lata 6, arroz_1kg 5, garrafao_20l 6, cobertor 6, travesseiro 4, bandagem 6, analgesico 4, caderno 4, desenho_crianca 4, vela 6, fosforo 5, arame 6, prego 6, vergalhao 4, lanca_improvisada 3, taco_pregos 2, pilha 4, sabao 4 e mais 1 |
| `malas.trator.sorteios` | 0; 3 |
| `malas.trator.tabela` | chave_inglesa 7, corrente 6, arame 6, facao 4, chave_roda 5, chapeu_palha 4 |
| `modulos.cama.nome` | veiculos.modulo.cama |
| `modulos.cama.so_moradia` | sim |
| `modulos.cama.precisa` | cobertor 2, tabua 2 |
| `modulos.cama.segundos` | 26 |
| `modulos.cama.nivel` | 0 |
| `modulos.cama.ferramentas` | martelo |
| `modulos.cama.conforto` | 0,22 |
| `modulos.cortinas.nome` | veiculos.modulo.cortinas |
| `modulos.cortinas.fechado` | sim |
| `modulos.cortinas.precisa` | lencol 2, barbante 1 |
| `modulos.cortinas.segundos` | 16 |
| `modulos.cortinas.nivel` | 0 |
| `modulos.cortinas.ferramentas` |  |
| `modulos.cortinas.escondido` | 0,5 |
| `modulos.cortinas.conforto` | 0,03 |
| `modulos.chapas.nome` | veiculos.modulo.chapas |
| `modulos.chapas.fechado` | sim |
| `modulos.chapas.precisa` | chapa_zinco 2, parafuso 12 |
| `modulos.chapas.segundos` | 48 |
| `modulos.chapas.nivel` | 3 |
| `modulos.chapas.ferramentas` | chave_fenda |
| `modulos.chapas.protege_vidro` | 0,72 |
| `modulos.chapas.escondido` | 0,3 |
| `modulos.chapas.kg` | 45 |
| `modulos.grade_janelas.nome` | veiculos.modulo.grade_janelas |
| `modulos.grade_janelas.fechado` | sim |
| `modulos.grade_janelas.precisa` | vergalhao 4, arame 2 |
| `modulos.grade_janelas.segundos` | 40 |
| `modulos.grade_janelas.nivel` | 2 |
| `modulos.grade_janelas.ferramentas` | alicate |
| `modulos.grade_janelas.protege_vidro` | 0,5 |
| `modulos.grade_janelas.kg` | 22 |
| `modulos.quebra_mato.nome` | veiculos.modulo.quebra_mato |
| `modulos.quebra_mato.motor` | sim |
| `modulos.quebra_mato.precisa` | vergalhao 4, kit_solda 1, sucata_metal 2 |
| `modulos.quebra_mato.segundos` | 52 |
| `modulos.quebra_mato.nivel` | 4 |
| `modulos.quebra_mato.ferramentas` | martelo |
| `modulos.quebra_mato.protege_frente` | 0,55 |
| `modulos.quebra_mato.atropela` | 1,25 |
| `modulos.quebra_mato.kg` | 38 |
| `modulos.bagageiro.nome` | veiculos.modulo.bagageiro |
| `modulos.bagageiro.precisa` | tabua 3, corda 2 |
| `modulos.bagageiro.segundos` | 30 |
| `modulos.bagageiro.nivel` | 1 |
| `modulos.bagageiro.ferramentas` | martelo |
| `modulos.bagageiro.vol` | 260 |
| `modulos.bagageiro.kg` | 14 |
| `modulos.bagageiro.carga_kg` | 90 |
| `modulos.tanque_extra.nome` | veiculos.modulo.tanque_extra |
| `modulos.tanque_extra.motor` | sim |
| `modulos.tanque_extra.precisa` | galao_gasolina 1, mangueira 1, arame 1 |
| `modulos.tanque_extra.segundos` | 34 |
| `modulos.tanque_extra.nivel` | 3 |
| `modulos.tanque_extra.ferramentas` | alicate |
| `modulos.tanque_extra.tanque_l` | 10 |
| `modulos.tanque_extra.kg` | 3 |
| `modulos.sirene.nome` | veiculos.modulo.sirene |
| `modulos.sirene.motor` | sim |
| `modulos.sirene.precisa` | sucata_eletronica 2, fio_cobre 1, parafuso 4 |
| `modulos.sirene.segundos` | 30 |
| `modulos.sirene.nivel` | 2 |
| `modulos.sirene.ferramentas` | chave_fenda |
| `modulos.sirene.kg` | 4 |
| `modulos.armario.nome` | veiculos.modulo.armario |
| `modulos.armario.so_moradia` | sim |
| `modulos.armario.precisa` | tabua 4, prego 12, dobradica 2 |
| `modulos.armario.segundos` | 36 |
| `modulos.armario.nivel` | 1 |
| `modulos.armario.ferramentas` | martelo |
| `modulos.armario.vol` | 180 |
| `modulos.armario.carga_kg` | 60 |
| `modulos.armario.kg` | 22 |
| `modulos.armario.conforto` | 0,04 |
| `modulos.fogareiro.nome` | veiculos.modulo.fogareiro |
| `modulos.fogareiro.fechado` | sim |
| `modulos.fogareiro.precisa` | sucata_metal 2, arame 1 |
| `modulos.fogareiro.segundos` | 18 |
| `modulos.fogareiro.nivel` | 0 |
| `modulos.fogareiro.ferramentas` | alicate |
| `modulos.fogareiro.kg` | 2 |
| `busca` | alcance 20, abre 1,25, gira_por_s 2,4, cega_s 2,6, volta_s 7, junto 2,4, max 4 |
| `abrigo.vidro_vida` | 26 |
| `abrigo.porta_vida` | 90 |
| `abrigo.lataria_vida` | 220 |
| `abrigo.batida_cada_s` | 0,9; 1,7 |
| `abrigo.batida_forca` | 7 |
| `abrigo.abafa_som` | 0,55 |
| `abrigo.parado_escondido` | 0,3 |
| `abrigo.puxa_chance` | 0,4 |
| `abrigo.puxa_gravidade` | 0,12; 0,42 |
| `abrigo.assento_sangue_estresse` | 0,05 |
| `abrigo.cadaver_estresse` | 0,0025 |
| `levar` | kmh 24, espera_dist 70, risco_km 0,05, distancia 14, raio_garagem 14 |
| `carrinhos.carrinho_mercado.nome` | movel.carrinho_mercado |
| `carrinhos.carrinho_mercado.classe` | carrinho |
| `carrinhos.carrinho_mercado.conjunto` | carrinho |
| `carrinhos.carrinho_mercado.comp` | 0,95 |
| `carrinhos.carrinho_mercado.larg` | 0,6 |
| `carrinhos.carrinho_mercado.alto` | 1 |
| `carrinhos.carrinho_mercado.massa` | 24 |
| `carrinhos.carrinho_mercado.carga` | vol 80, kg 70, onde cesto, aberta sim |
| `carrinhos.carrinho_mercado.ruido` | 1 |
| `carrinhos.carrinho_feira.nome` | movel.carrinho_feira |
| `carrinhos.carrinho_feira.classe` | carrinho |
| `carrinhos.carrinho_feira.conjunto` | carrinho |
| `carrinhos.carrinho_feira.comp` | 0,6 |
| `carrinhos.carrinho_feira.larg` | 0,45 |
| `carrinhos.carrinho_feira.alto` | 1 |
| `carrinhos.carrinho_feira.massa` | 6 |
| `carrinhos.carrinho_feira.carga` | vol 60, kg 35, onde cesto, aberta sim |
| `carrinhos.carrinho_feira.ruido` | 0,55 |
| `carrinhos.carrinho_mao.nome` | movel.carrinho_mao |
| `carrinhos.carrinho_mao.classe` | carrinho |
| `carrinhos.carrinho_mao.conjunto` | carrinho |
| `carrinhos.carrinho_mao.comp` | 1,3 |
| `carrinhos.carrinho_mao.larg` | 0,62 |
| `carrinhos.carrinho_mao.alto` | 0,7 |
| `carrinhos.carrinho_mao.massa` | 14 |
| `carrinhos.carrinho_mao.carga` | vol 60, kg 110, onde cesto, aberta sim |
| `carrinhos.carrinho_mao.ruido` | 0,7 |

</details>
