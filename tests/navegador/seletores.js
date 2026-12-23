// ÚNICO lugar com nomes de botões, telas e teclas. Mudou um texto na tela? Mexa só aqui: nenhuma prova escreve seletor próprio.
// Um alvo é { nome: expressão que casa com o texto visível ou rótulo de acessibilidade, papel?: [papéis aceitos] }.
// Os textos saem do prompt mestre e do contrato; as alternativas (a|b) cobrem as formas naturais de dizer a mesma coisa em português.
export const BOTAO = ['button', 'link', 'tab', 'menuitem', 'option', 'radio', 'clicavel', 'checkbox', 'switch'];
const b = (nome, papel = BOTAO) => ({ nome, papel });
const campo = (nome) => ({ nome, papel: ['textbox', 'combobox', 'spinbutton'] });

export const S = {
  menu: { novo: b(/^\W*(novo mundo|mundo novo|novo jogo|come[cç]ar um mundo|come[cç]ar de novo)/i), continuar: b(/^\W*(continuar|voltar ao mundo|mundos salvos|carregar)/i), ajustes: b(/^\W*(ajustes|op[cç][oõ]es|configura[cç])/i), creditos: b(/cr[eé]ditos/i) },
  // caminho da criação: em qualquer passo, o botão que leva adiante
  avancar: b(/^\W*(avan[cç]ar|continuar|pr[oó]xim[oa]|seguir|come[cç]ar|acordar|entrar|jogar|criar (o )?(mundo|pessoa|personagem)|escolher (a )?pessoa|quem (é|sou|vai)|pronto|nascer|viver|confirmar|usar est)/i, ['button', 'link', 'clicavel']),
  voltar: b(/^\W*(voltar|fechar|cancelar|×|✕|x)\b|^\W*[×✕]\W*$/i, ['button', 'link', 'clicavel']),
  confirmar: b(/^\W*(sim|confirmar|apagar|tenho certeza|pode|sair|ok)\b/i, ['button', 'clicavel']),
  sortear: b(/sorte(ar|io)|aleat[oó]ri/i, ['button', 'clicavel']),
  semente: campo(/semente/i),
  raizDoPainel: ['[role=dialog]', 'dialog[open]', '[aria-modal=true]', '.painel'],

  /** Predefinições, prompt mestre, seção 21. */
  predefinicoes: { primeira_viagem: b(/primeira viagem/i), vida_dura: b(/vida dura/i), sem_choro: b(/sem choro/i), construcao: b(/^\W*constru[cç][aã]o/i) },
  verOpcoes: b(/(mais |todas as |ver |ajustar |mudar |personalizar)( as)?\s*op[cç][oõ]es|personalizar|ajuste fino|op[cç][oõ]es (do|de) mundo|do meu jeito/i),
  /** Opções de mundo, prompt mestre, seção 21: cada uma precisa existir na tela e valer em sim.opcoes. */
  opcoes: {
    minutosPorDia: /dura[cç][aã]o do dia|um dia dura/i, mes: /esta[cç][aã]o (inicial|do ano)|m[eê]s (de in[ií]cio|inicial)|come[cç]a em/i, populacao: /popula[cç][aã]o|quantos (serenados|infectados)/i, velocidade_serenados: /velocidade (dos|deles)/i, resistencia_serenados: /resist[eê]ncia (dos|deles)/i, influencia_umidade: /umidade/i, letalidade: /letalidade|infec[cç][aã]o (mata|é)|febre (mata|é)/i,
    saque: /saque|loot|o que sobrou/i, queda_energia: /energia|luz acaba/i, queda_agua: /queda d[ae] [aá]gua|[aá]gua (acaba|cai|encanada)|falta d.[aá]gua/i, clima: /\bclima\b/i, fogo: /\bfogo\b|inc[eê]ndio/i, npcs: /npc|sobreviventes|gente viva|outras pessoas/i, fome: /\bfome\b/i, sede: /\bsede\b/i, sono: /\bsono\b/i, doencas: /doen[cç]as/i, banheiro: /banheiro/i, morte_permanente: /morte (permanente|de vez)|permad/i, aprendizado: /aprendizado|aprender/i,
  },
  /** Lugares de início: nome que aparece na tela → região do mapa onde a pessoa precisa acordar (world/tabelas.js, REGIOES). */
  lugares: [
    { id: 'morro', nome: /alvorada/i, regioes: ['morro_da_alvorada'] }, { id: 'chapada', nome: /sol da chapada/i, regioes: ['sol_da_chapada'] }, { id: 'superquadras', nome: /superquadra|asa do cerrado/i, regioes: ['superquadras'] }, { id: 'satelite', nome: /candanga|po[cç]o alto|sat[eé]lite/i, regioes: ['cidade_satelite'] },
    { id: 'esplanada', nome: /esplanada/i, regioes: ['esplanada'] }, { id: 'orla', nome: /praia do farol|\borla\b/i, regioes: ['orla'] }, { id: 'suburbio', nome: /sub[uú]rbio|linha do trem/i, regioes: ['suburbio'] }, { id: 'centro', nome: /centro antigo|porto/i, regioes: ['centro_porto'] }, { id: 'serra', nome: /serra|rodovia|ped[aá]gio/i, regioes: ['serra_mata', 'rural'] }, { id: 'rural', nome: /s[ií]tio|rural|ro[cç]a|vereda|cerrado|ch[aá]cara/i, regioes: ['rural', 'cerrado'] },
  ],

  pessoa: {
    nome: campo(/\bnome\b/i), apelido: campo(/apelido/i), origem: { nome: /origem|de onde/i }, lembranca: { nome: /lembran[cç]a/i }, pontos: /(-?\d+)\s*ponto|pontos?\W+(-?\d+)|saldo\W+(-?\d+)/i,
    /** Profissões, prompt mestre, 7.1: nome → pedaço da vantagem e da desvantagem que a tela precisa mostrar. */
    profissoes: [['Pedreiro', /alvenaria|carga/i, /costas/i], ['Técnica de enfermagem', /curativo|calma/i, /cansad/i], ['Motoboy', /pilot|atalho/i, /carga/i], ['Eletricista', /rede|gerador|el[eé]tric/i, /combate|lut|brig/i], ['Merendeira', /cozinh|conserva/i, /f[oô]lego/i], ['Agricultora', /plant|anima/i, /urban|cidade/i], ['Mecânico', /ve[ií]culo|carro|mec[aâ]nic/i, /barulh/i], ['Servidor público', /leitura|l[eê] |chave|planta/i, /sedent/i], ['Gari', /resist|rota/i, /doen[cç]a/i], ['Vigilante', /noturn|noite|tranca/i, /sono/i], ['Professora', /ensin/i, /for[cç]a/i], ['Desempregado', /ponto|tra[cç]o/i, /b[oô]nus|nenhum|nada|sem /i]],
    /** Traços, prompt mestre, 7.2. */
    tracos: [/sono leve/i, /sono pesado/i, /ronca/i, /inso(ne|nia)/i, /est[oô]mago de avestruz/i, /al[eé]rgic[oa] a picada/i, /enxerga mal/i, /ouvido bom|bom ouvido/i, /medo de altura/i, /m[aã]o boa (para|pra) planta/i, /\bcalm[oa]\b/i, /ansios[oa]/i, /\bforte\b/i, /asm[aá]tic[oa]/i, /destrambelhad[oa]/i],
    aparencia: { pele: /pele/i, cabelo: /cabelo/i, idade: /idade/i, corpo: /corpo|altura|peso|massa|porte/i, deficiencia: /pr[oó]tese|defici[eê]ncia/i },
  },

  pausa: { continuar: b(/^\W*(continuar|voltar ao jogo|retomar|seguir)/i), salvar: b(/^\W*salvar/i), sair: b(/^\W*(salvar e )?(sair|voltar (ao|para o) menu|menu principal)/i), ajustes: b(/^\W*(ajustes|op[cç][oõ]es|configura[cç])/i), titulo: /paus/i },
  ajustes: { controles: b(/controles|teclas|comandos/i), acessibilidade: b(/acessibilidade/i), som: b(/^\W*(som|[aá]udio)/i), imagem: b(/imagem|v[ií]deo|visual|gr[aá]fico/i), textoGrande: { nome: /tamanho (do|da|dos) (texto|letra|letras)|texto (grande|maior)|letra (grande|maior)|escala (do|de) texto/i }, sangue: { nome: /sangue|viol[eê]ncia|gore/i },
    /** Acessibilidade, prompt mestre, 17.4. */
    exigidos: { 'legendas com direção': /legenda|som.*(tela|dire[cç])|aviso.*som/i, 'texto escalável': /tamanho d[oa]s? (texto|letra)|texto (grande|maior)|letra/i, 'remapeamento de teclas': /controles|teclas/i, 'modos para daltonismo': /dalt[oô]ni/i, 'reduzir tremor': /tremor|tremer|balan[cç]o/i, 'reduzir flash': /flash|clar[aã]o|clar[oõ]es|rel[aâ]mpago/i, 'alternar em vez de segurar': /alternar|segurar/i } },
  acoes: { abrir: /^\W*abrir/i, fechar: /^\W*fechar/i, trancar: /^\W*trancar/i, revirar: /revirar|vasculhar|olhar dentro|abrir|procurar|mexer|revistar|saquear/i, comer: /^\W*comer/i, vestir: /^\W*(vestir|usar|p[oô]r|calçar)/i, equipar: /(m[aã]o|empunhar|equipar|segurar)/i, dormir: /dormir|deitar|cochil/i, conversar: /conversar|falar/i, trocar: /trocar|troca|escambo|negociar/i, entrar: /entrar|dirigir|assumir|subir|montar|pilotar/i, sair: /sair|descer/i, pegar: /pegar|levar|guardar/i, pegarTudo: b(/pegar tudo|levar tudo/i) },
  construir: { fazer: b(/construir|come[cç]ar|fazer|posicionar|escolher (o )?lugar/i, ['button', 'clicavel']) },
  fabricar: { gambiarra: b(/gambiarra/i), bemFeito: b(/bem[ -]feito/i), fazer: b(/^\W*(fazer|fabricar|come[cç]ar|montar)/i, ['button', 'clicavel']) },
  dormir: { fazer: b(/^\W*(dormir|deitar|cochilar)/i, ['button', 'clicavel']), hora: { nome: /at[eé]|acordar|hora/i }, despertador: { nome: /despertador/i }, conforto: /confort|macio|duro|dur[ao]|cama|colch[aã]o|costas/i, seguranca: /segur|perig|porta|tranc|janela|barulho/i },
  troca: { propor: b(/propor|oferecer|fechar (a )?troca|trocar/i, ['button', 'clicavel']) },
  mapa: { anotar: b(/anotar|marcar|nova nota|escrever/i), texto: { nome: /nota|anota|escrev|texto|caderno/i, papel: ['textbox'] }, guardar: b(/guardar|anotar|salvar|marcar|pronto/i, ['button', 'clicavel']) },
  morte: { outra: b(/outra pessoa|seguir com|continuar (n?este mundo|com)|novo sobrevivente/i), menu: b(/menu|sair/i), titulo: /morr|fim|dur(ou|ei)|viveu/i, hora: /\b\d{1,2}[:h]\d{2}\b|dia \d+/i },
  /** Painel de depuração, prompt mestre, seção 19. */
  depuracao: { hora: /\bhora\b/i, clima: /clima|chuva/i, umidade: /umidade/i, 'criar item': /criar item|item/i, sentidos: /sentidos/i, som: /\bso(m|ns)\b/i, navegação: /navega[cç][aã]o|caminhos/i, blocos: /blocos|setores/i, 'causas de cada estado': /causas/i, 'congelar IA': /congelar/i, teletransportar: /teletransport|\bir para\b|levar para/i },
  hud: { hora: /\b\d{1,2}[:h]\d{2}\b/, dia: /(\d{1,2}º? de (janeiro|fevereiro|mar[cç]o|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro))|dia \d+/i },
};

/** Teclas de fábrica (nome do teclado: event.code), iguais às de jogo/ui/entrada.js. Lista = tenta uma por uma. Painel: primeiro a tecla de PAINEIS[id].tecla, como manda o contrato; estas são a reserva. */
export const TECLAS = { frente: 'KeyW', tras: 'KeyS', esquerda: 'KeyA', direita: 'KeyD', correr: 'ShiftLeft', agachar: ['KeyC', 'ControlLeft'], interagir: 'KeyE', empurrar: ['Space'], girarEsquerda: ['KeyQ', 'Comma'], girarDireita: ['KeyR', 'Period'], pausa: 'Escape', depuracao: 'F3', maisRapido: ['Equal', 'NumpadAdd'], maisDevagar: ['Minus', 'NumpadSubtract'], sairDoVeiculo: ['KeyV', 'KeyE'], freioDeMao: 'Space',
  paineis: { inventario: ['Tab', 'KeyI'], corpo: ['KeyH'], fabricar: ['KeyK'], construir: ['KeyB'], mapa: ['KeyM'], caderno: ['KeyJ'], grupo: ['KeyU'], veiculo: ['KeyV'] } };

/** Tamanhos pedidos pelo dono mais a janela estreita. */
export const TAMANHOS = [['1280×720', 1280, 720], ['1920×1080', 1920, 1080], ['3840×2160', 3840, 2160], ['janela estreita 600×900', 600, 900]];
/** Endereços que podem falhar sem ser defeito do jogo. */
export const REDE_PERDOADA = [/favicon\.ico$/];
