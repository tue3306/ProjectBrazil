// O que a tela de escolha não contou. A pessoa nasce com traços que o jogador não sabe; o dia a dia mostra cada um, com uma frase e uma nota no caderno.
// Estado em jogador.habilidades: sabidos (ids que o jogador já conhece) e contaDe (quanto cada sinal já apareceu). Mundo antigo não tem sabidos: tudo conta como sabido.
import { t, temTexto } from '../core/texto.js';

/** sinal → quantas vezes até a ficha cair. Mais de um sinal: vale o que chegar primeiro. */
const SINAIS = {
  le_rapido: { leu: 1 }, le_devagar: { leu: 1 }, sono_leve: { dormiu: 1 }, sono_pesado: { dormiu: 1 }, ronca: { dormiu: 2 }, dorme_pouco: { dormiu: 1 }, dorminhoco: { dormiu: 1 }, insone: { dormiu: 1 }, sonambulo: { dormiu: 2 },
  calmo: { susto: 1 }, ansioso: { susto: 1 }, hesitante: { susto: 1, conversou: 2 }, estomago_de_avestruz: { comeu_ruim: 1, comeu: 5 }, estomago_fraco: { comeu_ruim: 1, comeu: 4 }, bom_de_garfo: { comeu: 2 }, come_pouco: { comeu: 3 },
  voz_de_comando: { conversou: 2 }, mandao: { conversou: 2 }, bom_de_papo: { conversou: 1 }, na_sua: { conversou: 2 }, sua_muito: { correu: 90 }, perna_ligeira: { correu: 40 }, destrambelhado: { correu: 60, tropecou: 1 }, folego_de_varzea: { correu: 90 }, asmatico: { correu: 25 }, joelho_ruim: { correu: 40 }, sedentario: { correu: 40 },
  ouvido_bom: { susto: 1, vigiou: 60 }, ouvido_ruim: { susto: 1 }, medo_de_sangue: { sangrou: 1 }, aguenta_dor: { sangrou: 1 }, sente_tudo: { sangrou: 1 }, cicatriza_bem: { curou: 1 }, cicatriza_mal: { curou: 1 }, viciado_em_cafe: { acordado: 900, cafe: 1 }, fumante: { acordado: 600 }, bebe_demais: { acordado: 900 },
  medo_de_lugar_fechado: { apertado: 6 }, medo_do_escuro: { escuro: 10 }, olho_de_gato: { escuro: 15 }, friorento: { frio: 40 }, sofre_no_calor: { sol: 50 }, curtido_de_sol: { sol: 90 }, pouca_sede: { acordado: 420 }, muita_sede: { acordado: 300 }, rei_da_gambiarra: { servico: 2 }, mao_firme: { curou: 1, servico: 3 },
  vista_boa: { sol: 60 }, enxerga_mal: { sol: 20 }, faro_bom: { comeu: 3, comeu_ruim: 1 }, forte: { peso: 20, esforco: 1 }, fraco: { peso: 5, esforco: 1 }, passo_de_gato: { agachou: 25 }, acha_coisa: { revirou: 4 }, sabe_arrumar_mochila: { revirou: 5 }, aprende_rapido: { aprendeu: 1 }, cabeca_dura: { aprendeu: 1 }, criado_em_laje: { correu: 60 },
};
const ESPERA_MIN = 25; // minutos de jogo entre uma descoberta e outra: uma por vez

export function ligarDescobertas(sim, hab) {
  const ev = sim.eventos, eu = (s) => s === sim.jogador; let ultima = -1e9;
  const ocultos = () => { const e = hab.e; return Array.isArray(e.sabidos) ? sim.jogador.tracos.filter((x) => !e.sabidos.includes(x)) : []; };
  const sinal = (nome, n = 1) => { if (!sim.jogador.vivo) return; const l = ocultos(); if (!l.length) return; const c = (hab.e.contaDe ??= {}); c[nome] = (c[nome] || 0) + n; };
  const conferir = () => {
    const j = sim.jogador; if (!j.vivo || j.dormindo || sim.tempo.minutos - ultima < ESPERA_MIN) return; const c = hab.e.contaDe; if (!c) return;
    for (const id of ocultos()) { const q = SINAIS[id]; if (!q || !Object.entries(q).some(([s, n]) => (c[s] || 0) >= n)) continue; ultima = sim.tempo.minutos; hab.descobrir(id); return; }
  };
  /** Conta para o jogador um traço que ele não sabia que tinha. */
  hab.descobrir = (id) => {
    const e = hab.e, j = sim.jogador; if (!Array.isArray(e.sabidos) || e.sabidos.includes(id) || !j.tracos.includes(id)) return false; e.sabidos.push(id); const nome = hab.nomeDoTraco(id), k = `pessoa.descobre.${id}`, texto = temTexto(k) ? t(k) : t('pessoa.descobre', { nome });
    anotar(j, `eu_${id}`, sim.tempo.dia, t('pessoa.descobre.nota', { nome, texto })); ev.emitir('traco', { id, como: 'descobriu' }); ev.emitir('frase', { texto, tom: 'corpo' }); sim.cronica.registrar(texto, 0.12, { tipo: 'traco' }); return true;
  };
  ev.em('jogador:nasceu', () => { ultima = sim.tempo.minutos; });
  ev.em('traco', ({ id, como }) => { const s = hab.e.sabidos; if (como === 'ganhou' && Array.isArray(s) && !s.includes(id)) s.push(id); });
  ev.em('acordou', ({ horas = 0 }) => { if (horas >= 3) sinal('dormiu'); }); ev.em('agarrou', ({ alvo }) => { if (eu(alvo)) sinal('susto'); }); ev.em('estado', ({ antes, depois }) => { if ((antes === 'perseguindo' || antes === 'atacando') && depois !== 'perseguindo' && depois !== 'atacando') sinal('susto'); });
  ev.em('ferido', ({ ser }) => { if (eu(ser)) sinal('sangrou'); }); ev.em('tropecou', () => sinal('tropecou')); ev.em('habilidade', () => sinal('aprendeu')); ev.em('ombro', () => sinal('esforco'));
  ev.em('item:usou', ({ item }) => { const et = sim.dados.itens[item?.tipo]?.etiquetas || []; if (/cafe/.test(item?.tipo || '')) sinal('cafe'); if (et.includes('comida')) { sinal('comeu'); if (item.tipo === 'comida_podre' || (sim.itens.frescor?.(item) ?? 1) < 0.35) sinal('comeu_ruim'); } });
  ev.em('acao:fim', ({ acao }) => { const p = acao?.pose; if (p === 'ler') sinal('leu'); else if (p === 'pregar' || p === 'cavar' || p === 'carregar') { sinal('servico'); sinal('esforco'); } else if (p === 'mexer' || p === 'agachar_mexer') sinal('revirou'); });
  ev.em('comando:feito', ({ nome }) => { if (/Convers|Falar|Convidar|Dizer|Trocar/.test(nome)) sinal('conversou'); else if (nome === 'TratarFerida') sinal('curou');  });
  ev.em('minuto', ({ minuto }) => {
    const j = sim.jogador; if (!j.vivo || !Array.isArray(hab.e.sabidos)) return; if (!ocultos().length) return;
    if (!j.dormindo) { sinal('acordado'); if (j.vel > 3) sinal('correu', 6); if (j.querer?.agachar) sinal('agachou'); if (minuto % 2 === 0) { const h = sim.tempo.hora, claro = hab.medos.claro ?? 1, dentro = !!sim.mundo.comodo(j.x, j.z, j.k); if (claro < 0.12) sinal('escuro', 2); if (!dentro && h > 9.5 && h < 16.5) sinal('sol', 2); if (!dentro && (h < 7 || h > 18)) { sinal('frio', 2); sinal('vigiou', 2); } if (dentro && j.k < 0) sinal('apertado', 2); if ((sim.itens.peso?.()?.kg ?? 0) > 11) sinal('peso', 2); } }
    conferir();
  });
}
/** Uma linha no caderno que o jogador não precisa escrever. */
export function anotar(j, id, dia, texto) { const c = (j.caderno ??= {}); if (!Array.isArray(c.notas)) c.notas = []; if (!c.notas.some((n) => n.id === id)) c.notas.push({ id, dia, texto, tipo: 'nota' }); }
