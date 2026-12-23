// O corpo do serenado: quem ele foi (roupa conforme o lugar), quanto cada parte aguenta e o que acontece quando apanha.
import { guardarArma } from './serenado_arma.js';
import { limitar, misturar, anguloPara } from '../core/contas.js';
import { Sorteio } from '../core/sementes.js';
import { DX, DZ, PAREDES, LARGURA, ALTURA_MAPA } from '../world/tabelas.js';
import { NADA } from '../world/mundo.js';

export const PARTES = ['cabeca', 'tronco', 'braco_e', 'braco_d', 'perna_e', 'perna_d'];
export const TIPOS = ['comum', 'recente', 'encharcado', 'ressecado', 'coro'];
export const familia = (p) => (p[0] === 'b' ? 'braco' : p[0] === 'p' ? 'perna' : p);
const PELES = ['#f0c8a4', '#dcaa80', '#c68f62', '#a9734b', '#8d5a3a', '#6f452c', '#543322', '#3d251a'];
const CABELOS = ['#15100d', '#1c1410', '#2a1c14', '#3a2618', '#54371f', '#6d6a66', '#9a9690', '#c7c3bc'];
const CORES = ['#7a2f2a', '#2f4a63', '#c7b48a', '#4c5a3a', '#8a8377', '#d8d2c2', '#23262b', '#a5662d', '#5b3d59', '#37696a', '#b39a2e', '#6b7780'];

// Roupa por ofício e por ocasião. Cada peça: [tipo (id de itens.json), cores possíveis, chance]. Nenhuma criança: a idade mínima é 18.
const T = (tipo, cores = CORES, chance = 1) => [tipo, cores, chance]; const JEANS = ['#2f3f58', '#27324a', '#3e4a5c', '#20242e', '#51493c'], ESCURO = ['#1d1f24', '#25262b', '#2b2420'];
export const TRAJES = {
  rua: { idade: [18, 72], tronco: [T('camiseta'), T('regata'), T('camisa_social')], pernas: [T('calca_jeans', JEANS), T('bermuda'), T('calca_moletom')], pes: [T('tenis'), T('chinelo')], cabeca: [T('bone', CORES, 0.22)], costas: [T('mochila', CORES, 0.12)] },
  vestido: { sexo: 'f', idade: [20, 80], tronco: [T('vestido', ['#7c2d3a', '#365b78', '#b5a068', '#4f6b4a', '#8b8f96'])], pes: [T('chinelo'), T('tenis')] },
  de_casa: { idade: [22, 82], tronco: [T('camiseta'), T('regata')], pernas: [T('bermuda'), T('calca_moletom', ['#5d5f66', '#33363d', '#6d5a4a'])], pes: [T('chinelo', CORES, 0.4)] },
  enfermagem: { idade: [22, 60], tronco: [T('uniforme_saude', ['#7fa39d', '#5a7f8a', '#9dbab6'])], casaco: [T('jaleco', ['#d9ddd6', '#c9d2cf'], 0.55)], pernas: [T('calca_moletom', ['#b9cfca', '#9dbab6', '#e0e2dc'])], pes: [T('tenis', ['#d9d9d2'])], maos: [T('luva_borracha', ['#a9c3c9'], 0.5)], rosto: [T('mascara_pano', ['#a9c3c9', '#d9ddd6'], 0.45)] },
  medicina: { idade: [27, 66], tronco: [T('camisa_social', ['#c9d2da', '#d9d5c8', '#8fa3b5'])], casaco: [T('jaleco', ['#e2e4de'])], pernas: [T('calca_jeans', ESCURO)], pes: [T('tenis', ESCURO)], olhos: [T('oculos', ['#22201e'], 0.5)] },
  paciente: { idade: [20, 86], tronco: [T('vestido', ['#a8bab8', '#bcc4bd'])] },
  gari: { idade: [20, 62], tronco: [T('camiseta', ['#c2571d', '#b34f1c'])], casaco: [T('colete_refletivo', ['#d8641c'])], pernas: [T('calca_jeans', ['#5f6670', '#c2571d'])], pes: [T('botina', ESCURO)], maos: [T('luva_borracha', ['#c49a2b'], 0.8)], cabeca: [T('bone', ['#c2571d'], 0.7)] },
  pedreiro: { idade: [20, 60], tronco: [T('regata', ['#c9c2ae', '#7d7768']), T('camiseta')], pernas: [T('calca_jeans', ['#5a5344', '#3f444d'])], pes: [T('botina', ['#4a3423', '#2b2320'])], cabeca: [T('capacete_obra', ['#c99a1f', '#d5d3ca', '#2f5a86'], 0.6), T('bone')], maos: [T('luva_couro', ['#7a5a35'], 0.4)], cintura: [T('cinto_ferramentas', ['#5a3a20'], 0.3)] },
  mecanico: { idade: [20, 64], tronco: [T('camiseta', ['#2b3440', '#33302b'])], pernas: [T('calca_jeans', ['#2b3440', '#26282c'])], pes: [T('botina', ESCURO)], cabeca: [T('bone', ESCURO, 0.4)] },
  frentista: { idade: [20, 58], tronco: [T('camisa_social', ['#a8322a', '#2c6b46'])], pernas: [T('calca_jeans', ESCURO)], pes: [T('botina', ESCURO)], cabeca: [T('bone', ['#a8322a', '#2c6b46'], 0.8)] },
  motoboy: { idade: [18, 45], tronco: [T('camiseta')], casaco: [T('jaqueta_couro', ['#1d1c1c', '#3a2a20']), T('jaqueta_jeans', JEANS)], pernas: [T('calca_jeans', JEANS)], pes: [T('botina', ESCURO), T('tenis')], cabeca: [T('capacete_moto', ['#17181b', '#8e2620', '#c9c9c4'], 0.85)], costas: [T('mochila', ['#a8322a', '#23262b'], 0.7)] },
  policial: { idade: [22, 55], tronco: [T('camisa_social', ['#4b5c68', '#5b5a48'])], casaco: [T('colete_tatico', ['#1d1f22'], 0.45)], pernas: [T('calca_jeans', ['#23282e'])], pes: [T('botina', ESCURO)], cabeca: [T('bone', ['#23282e'], 0.7)], cintura: [T('cinto_ferramentas', ['#17181a'])] },
  // Tropa de Choque: preto dos pés à cabeça, capacete fechado. Os outros dois são gente armada de todo dia.
  tropa: { idade: [23, 48], tronco: [T('camiseta', ['#17191c'])], casaco: [T('colete_balistico', ['#101215', '#16181b'])], pernas: [T('calca_jeans', ['#17191c'])], pes: [T('botina', ['#101113'])], cabeca: [T('capacete_choque', ['#0f1113', '#17191c'], 0.8)], maos: [T('luva_couro', ['#15161a'])], cintura: [T('cinto_ferramentas', ['#101113'])], rosto: [T('mascara_pano', ['#111214'], 0.5)] },
  vigilante: { idade: [24, 62], tronco: [T('camisa_social', ['#8a8f94', '#c9c7bb', '#5d5648'])], casaco: [T('colete_tatico', ['#26282b'], 0.4)], pernas: [T('calca_jeans', ['#1d1f24', '#2b2620'])], pes: [T('botina', ESCURO)], cabeca: [T('bone', ['#1d1f24', '#3a2f22'], 0.75)], cintura: [T('cinto_ferramentas', ['#1a1614'])] },
  assaltante: { idade: [18, 45], tronco: [T('camiseta', ['#2b2d31', '#5a2a26', '#3b4038'])], casaco: [T('moletom', ['#1f2125', '#33302c', '#3a3f45'], 0.7)], pernas: [T('calca_jeans', JEANS), T('calca_moletom', ['#26282c', '#3a3d42'])], pes: [T('tenis')], rosto: [T('mascara_pano', ['#17181b', '#5a1f1c', '#2f3a33'], 0.8)], maos: [T('luva_couro', ['#1d1c1c'], 0.5)], costas: [T('mochila', ['#23262b', '#3b3a2c'], 0.6)] },
  militar: { idade: [19, 50], tronco: [T('camiseta', ['#3b4230', '#4a4f38'])], casaco: [T('farda', ['#46503a', '#525a40']), T('colete_tatico', ['#2c3126', '#34382a'])], pernas: [T('calca_jeans', ['#46503a', '#3c4433'])], pes: [T('botina', ESCURO)], cabeca: [T('bone', ['#3c4433'], 0.6)], costas: [T('mochila_cargueira', ['#3f4733'], 0.3)] },
  operario: { idade: [20, 62], tronco: [T('regata', ['#8b8778', '#b9b3a0'])], casaco: [T('macacao', ['#33425a', '#4a4a3a', '#5a4a2f'])], pes: [T('botina', ['#3a2a1e', '#2a2522'])], cabeca: [T('capacete_obra', ['#c99a1f', '#d5d3ca', '#2f5a86'], 0.75)], olhos: [T('oculos_protecao', ['#8a8a80'], 0.45)], maos: [T('luva_couro', ['#7a5a35'], 0.5)] },
  reparticao: { idade: [24, 66], tronco: [T('camisa_social', ['#dcdad0', '#a9b7c4', '#c9bfa6'])], pernas: [T('calca_jeans', ESCURO)], pes: [T('tenis', ESCURO)], olhos: [T('oculos', ['#22201e'], 0.35)] },
  cozinha: { idade: [20, 62], tronco: [T('camiseta', ['#d5d1c4', '#c4beb0'])], pernas: [T('calca_moletom', ['#d5d1c4', '#3b3c40'])], pes: [T('galocha', ['#d0ccc0', '#26282c'], 0.5), T('tenis')], cabeca: [T('gorro', ['#dcd8cc'], 0.7)] },
  comercio: { idade: [18, 58], tronco: [T('camiseta', ['#a5322b', '#2e5c8a', '#3b7a4b'])], pernas: [T('calca_jeans', JEANS)], pes: [T('tenis')], cabeca: [T('bone', ['#a5322b', '#2e5c8a'], 0.35)] },
  missa: { idade: [28, 84], tronco: [T('camisa_social', ['#cfc7b2', '#8f9fae', '#d8d5ca']), T('vestido', ['#33384a', '#5b2f36', '#767a6c'])], pernas: [T('calca_jeans', ESCURO)], pes: [T('tenis', ESCURO)] },
  praia: { idade: [18, 70], tronco: [T('regata', CORES, 0.35)], pernas: [T('bermuda', ['#2b6d86', '#b5492f', '#c39a2f', '#33513d'])], pes: [T('chinelo', CORES, 0.55)], cabeca: [T('bone', CORES, 0.2)] },
  ambulante: { idade: [20, 66], tronco: [T('camiseta')], pernas: [T('bermuda')], pes: [T('chinelo')], cabeca: [T('chapeu_palha', ['#c2a25a'], 0.75)], cintura: [T('pochete', ESCURO, 0.7)] },
  roca: { idade: [22, 78], tronco: [T('camisa_social', ['#8a5a3a', '#6d7f5a', '#7a8794', '#a08c62'])], pernas: [T('calca_jeans', ['#4b4a44', '#2f3a48'])], pes: [T('botina', ['#4a3423']), T('galocha', ['#2b2d2b'])], cabeca: [T('chapeu_palha', ['#b7984f'], 0.75)] },
  estudante: { idade: [18, 27], tronco: [T('camiseta', ['#d5d3ca', '#3b4a66'])], pernas: [T('calca_jeans', JEANS)], pes: [T('tenis')], costas: [T('mochila_escolar', CORES, 0.7)] },
  corrida: { idade: [18, 55], tronco: [T('regata')], pernas: [T('bermuda')], pes: [T('tenis')], cabeca: [T('bone', CORES, 0.3)] },
  pesca: { idade: [24, 70], tronco: [T('camiseta')], casaco: [T('capa_chuva', ['#b59a2a', '#3a4c3a'], 0.6)], pernas: [T('bermuda')], pes: [T('galocha', ['#2b2d2b', '#7d7a2a'])] },
  chuva: { idade: [18, 75], tronco: [T('camiseta')], casaco: [T('capa_chuva', ['#b59a2a', '#4a5a66', '#7a2f2a']), T('capa_saco', ['#1a1b1d'])], pernas: [T('calca_jeans', JEANS)], pes: [T('galocha', ESCURO), T('tenis')] },
  fuga: { idade: [18, 60], tronco: [T('camiseta')], casaco: [T('moletom'), T('jaqueta_jeans', JEANS)], pernas: [T('calca_jeans', JEANS)], pes: [T('tenis'), T('botina', ESCURO)], costas: [T('mochila'), T('mochila_cargueira', ['#4c5a3a', '#23262b'])], rosto: [T('mascara_pano', CORES, 0.4)] },
};
// Quem aparece onde. Prédio pesa mais que região.
const POR_PREDIO = {
  hospital: { enfermagem: 4, paciente: 5, medicina: 2, rua: 2 }, posto_saude: { enfermagem: 4, paciente: 2, rua: 4 }, necroterio: { paciente: 5, medicina: 1 }, farmacia: { comercio: 1, rua: 4, de_casa: 1 }, escola: { estudante: 5, reparticao: 3 }, creche: { reparticao: 1, vestido: 1 }, biblioteca: { estudante: 3, reparticao: 2 }, delegacia: { policial: 5, tropa: 1.2, assaltante: 0.8, rua: 1.5 }, bloqueio: { militar: 4, tropa: 3, policial: 1, fuga: 3 }, quartel: { militar: 9, enfermagem: 1 }, fabrica: { operario: 9, reparticao: 1 },
  igreja: { missa: 6, vestido: 2 }, igrejinha: { missa: 5, vestido: 2 }, mercadinho: { comercio: 2, rua: 4, de_casa: 2 }, padaria: { cozinha: 3, rua: 3 }, bar: { rua: 5, cozinha: 1, de_casa: 1 }, restaurante: { cozinha: 3, rua: 4 }, oficina: { mecanico: 6, motoboy: 1 }, oficina_moto: { mecanico: 4, motoboy: 4 }, borracharia: { mecanico: 5 }, posto_gasolina: { frentista: 4, motoboy: 2, rua: 2, assaltante: 0.5 },
  ministerio: { reparticao: 8, gari: 1, vigilante: 1 }, palacio: { reparticao: 6, policial: 2, tropa: 0.6 }, predio_comercial: { reparticao: 5, rua: 2, vigilante: 1 }, galpao: { operario: 6, rua: 1, vigilante: 0.8 }, estaleiro: { operario: 5, pesca: 3 }, frigorifico: { cozinha: 5, operario: 2 }, deposito_construcao: { pedreiro: 5 }, feira_coberta: { ambulante: 5, rua: 4 }, quiosque_praia: { praia: 5, ambulante: 3 }, estacao_trem: { rua: 5, reparticao: 2, fuga: 2, estudante: 2 }, hotel: { rua: 3, praia: 2, reparticao: 1, vigilante: 0.6 }, curral: { roca: 1 }, armazem: { roca: 4, pedreiro: 2 }, casa_sitio: { roca: 5, de_casa: 2 }, clube: { corrida: 2, praia: 3, rua: 2 }, palafita: { pesca: 4, de_casa: 3 },
  base_tropa: { tropa: 7, militar: 2, policial: 1 }, posto_rodoviario: { policial: 7, fuga: 2 }, loja_caca_pesca: { roca: 3, pesca: 3, assaltante: 1, fuga: 1 },
};
const MORADA = /^(casa|sobrado|barraco|mansao|bloco|predio_orla|motel|esconderijo)/;
const POR_REGIAO = {
  superquadras: { policial: 0.3, vigilante: 0.4, assaltante: 0.3, rua: 5, reparticao: 4, corrida: 1, estudante: 2, gari: 1, vestido: 1, motoboy: 1 }, esplanada: { tropa: 0.7, vigilante: 0.4, reparticao: 7, gari: 2, policial: 2, rua: 2 }, cidade_satelite: { policial: 0.5, assaltante: 0.4, rua: 7, vestido: 2, motoboy: 2, gari: 1, pedreiro: 2, fuga: 1 }, minas_vila: { roca: 4, rua: 3, de_casa: 3, vestido: 2, estudante: 1, reparticao: 0.6, vigilante: 0.2 }, minas_mina: { pedreiro: 7, gari: 1, vigilante: 1, reparticao: 1 }, minas_favela: { rua: 6, pedreiro: 4, de_casa: 3, vestido: 2, motoboy: 1, roca: 1 }, garoa_centro: { reparticao: 7, rua: 5, vestido: 3, motoboy: 3, gari: 2, vigilante: 1, policial: 0.6, estudante: 2 }, garoa_fabril: { pedreiro: 6, rua: 4, gari: 2, motoboy: 2, vigilante: 1, reparticao: 1 }, garoa_periferia: { rua: 7, motoboy: 3, pedreiro: 3, estudante: 3, de_casa: 3, vestido: 2, gari: 1 },
  sol_da_chapada: { policial: 0.3, assaltante: 0.3, rua: 6, pedreiro: 3, vestido: 2, motoboy: 1, de_casa: 2 }, suburbio: { policial: 0.5, assaltante: 0.4, rua: 7, motoboy: 2, vestido: 2, estudante: 1, gari: 1, pedreiro: 1, chuva: 1 }, centro_porto: { tropa: 0.4, vigilante: 0.6, assaltante: 0.5, rua: 6, reparticao: 4, ambulante: 3, motoboy: 2, policial: 1, gari: 2, chuva: 1 }, orla: { policial: 0.5, assaltante: 0.4, praia: 6, corrida: 2, ambulante: 2, rua: 3, chuva: 1 }, morro_da_alvorada: { policial: 0.4, assaltante: 0.3, rua: 7, vestido: 2, motoboy: 3, de_casa: 3, pedreiro: 2, chuva: 1 }, rural: { roca: 8, fuga: 2 }, cerrado: { fuga: 4, roca: 3 }, serra_mata: { fuga: 6, motoboy: 2, roca: 1 }, agua: { pesca: 1 },
};
/** Traje de quem morreu ali. predio: tipo do prédio ou null na rua. */
export function trajeDe(sorteio, predio, regiao) {
  if (predio) { const p = POR_PREDIO[predio]; if (p) return sorteio.porPeso(p); if (MORADA.test(predio)) return sorteio.porPeso({ de_casa: 6, rua: 2, vestido: 2, fuga: 1 }); }
  return sorteio.porPeso(POR_REGIAO[regiao] || POR_REGIAO.suburbio);
}
const PODRE = { recente: [0.08, 0.28], comum: [0.35, 0.72], encharcado: [0.6, 0.95], ressecado: [0.55, 0.85], coro: [0.45, 0.8] };
/** O quanto já apodreceu, conforme o tipo. A mesma pessoa que muda de condição muda de cara, e o salvamento continua guardando só a semente. */
export const podreDe = (semente, tipo) => { const p = PODRE[tipo] || PODRE.comum; return Math.round(misturar(p[0], p[1], ((semente >>> 9) % 1000) / 999) * 100) / 100; };
/** Capacete e colete aguentam antes do corpo: pontos que sobram na cabeça e no tronco. */
export function cascaDe(dados, B, ap) { const p = (slot) => { const v = dados.itens[ap.roupas?.[slot]?.tipo]?.protege || 0; return v >= B.casca.minimo ? Math.round(v * B.casca.por_protege) : 0; }; return { cabeca: p('cabeca'), tronco: p('casaco') }; }
const CABELO_F = ['curto', 'crespo', 'black', 'cacheado', 'liso_medio', 'liso_longo', 'tranca', 'coque', 'rabo'], CABELO_M = ['careca', 'raspado', 'curto', 'curto', 'crespo', 'black', 'cacheado'];
/** Gente adulta comum, com a roupa que o traje manda. Mesma semente e mesmo traje dão sempre a mesma pessoa (é assim que o salvamento guarda só um número). */
export function vestir(dados, semente, traje, tipo = 'comum') {
  const so = new Sorteio(semente), j = TRAJES[traje] || TRAJES.rua; const sexo = j.sexo || (so.chance(0.5) ? 'f' : 'm'); const idade = so.inteiro(j.idade[0], j.idade[1]), velho = idade > 58; const cor = velho ? so.um(CABELOS.slice(5)) : so.um(CABELOS.slice(0, 5));
  const roupas = {}; for (const slot of ['cabeca', 'rosto', 'olhos', 'tronco', 'casaco', 'pernas', 'pes', 'maos', 'costas', 'cintura']) { const l = j[slot]; if (!l) continue; const [id, cores, chance] = so.um(l), c = so.um(cores); if (so.chance(chance) && dados.itens[id]) roupas[slot] = { tipo: id, cor: c }; }
  if (roupas.tronco?.tipo === 'vestido') { if (sexo === 'm' && traje !== 'paciente') { roupas.tronco = { tipo: 'camisa_social', cor: roupas.tronco.cor }; roupas.pernas ??= { tipo: 'calca_jeans', cor: '#25262b' }; } else delete roupas.pernas; }
  const v = so.n(), w = so.n(), g = so.n();  const ap = { sexo, idade, altura: Math.round((sexo === 'f' ? 1.6 : 1.72) * (0.95 + so.n() * 0.11) * 100) / 100, massa: Math.round((0.8 + so.n() * so.n() * 0.6) * 100) / 100, pele: so.um(PELES), cabelo: { tipo: sexo === 'm' && velho && v < 0.4 ? 'careca' : velho && v > 0.7 ? 'grisalho_curto' : so.um(sexo === 'f' ? CABELO_F : CABELO_M), cor }, roupas,
    sangue: Math.round((0.12 + w * w * 0.75) * 100) / 100, molhado: 0, sujeira: Math.round((0.35 + g * 0.6) * 100) / 100, faltando: [], feridas: [], podre: podreDe(semente, tipo), seco: 0, gotas: 0, ventre_aberto: false, mandibula_solta: false };
  if (sexo === 'm' && so.chance(0.35)) ap.barba = so.um(['curta', 'cheia', 'bigode']); return ap;
}
/** As marcas com que ele já chega: a mordida que o matou e, às vezes, um pedaço a menos. */
export function marcasDeOrigem(s, so, B) {
  const ap = s.aparencia, velho = s.tipo !== 'recente'; ap.feridas.push(so.um(['braco_e', 'braco_d', 'tronco', 'perna_e', 'perna_d', 'cabeca', 'tronco'])); if (velho && so.chance(0.35)) { const f = so.um(PARTES); if (!ap.feridas.includes(f)) ap.feridas.push(f); }
  if (velho && so.chance(0.09)) ap.ventre_aberto = true; if (velho && so.chance(0.06)) ap.mandibula_solta = true;
  if (velho && so.chance(0.07)) { const p = so.um(['braco_e', 'braco_d', 'braco_e', 'braco_d', 'perna_e', 'perna_d']); s.partes[p] = 0; ap.faltando.push(p); if (p[0] === 'p') s.rasteja = true; }
}
/** Quanto cada parte aguenta, em pontos. */
export function partesNovas(B, tipo, so) { const v = (B.tipos[tipo] || B.tipos.comum).vida, P = B.partes, r = {}; for (const p of PARTES) r[p] = Math.round(P[familia(p)] * v * (1 + (so.n() * 2 - 1) * P.variacao) * 10) / 10; return r; }

// ---- apanhar ---------------------------------------------------------------------------------------------------
const GENERICA = { braco: ['braco_e', 'braco_d'], mao: ['braco_e', 'braco_d'], perna: ['perna_e', 'perna_d'], pe: ['perna_e', 'perna_d'] };
export const noChao = (s) => s.estado === 'caido' || s.rasteja || !s.vivo || (s.estado === 'dormente' && s.postura !== 'de_pe') || (s.estado === 'despertando' && s.postura !== 'de_pe');
function escolherParte(B, s, pedida, so) {
  if (GENERICA[pedida]) { const l = GENERICA[pedida]; pedida = so.chance(0.5) ? l[0] : l[1]; if (s.partes[pedida] <= 0) pedida = l[0] === pedida ? l[1] : l[0]; }
  if (pedida && s.partes[pedida] > 0) return pedida; if (pedida && !(pedida in s.partes)) pedida = undefined; if (pedida) return 'tronco';
  const P = noChao(s) ? B.partes.alvo_no_chao : B.partes.alvo_em_pe; let total = 0; for (const p of PARTES) if (s.partes[p] > 0) total += P[p]; let n = so.n() * total; for (const p of PARTES) if (s.partes[p] > 0 && (n -= P[p]) < 0) return p; return 'tronco';
}
export const alturaDa = (s, parte) => { const a = s.aparencia.altura || 1.68; if (noChao(s)) return s.y + 0.25; return s.y + a * (parte === 'cabeca' ? 0.93 : parte === 'tronco' ? 0.68 : parte[0] === 'b' ? 0.7 : 0.3); };
/** Sangue de serenado: grosso, escuro; o ressecado quase não tem. Espirra na parede se houver uma logo atrás. */
export function sangrar(sis, s, qtd, dx, dz, altura, tipo = 'jorro') {
  const q = limitar(qtd * misturar(0.22, 1, s.tipo === 'ressecado' ? s.umid * 0.5 : limitar(s.umid + 0.25, 0, 1)), 0, 1); if (q < 0.02) return; const { mundo, eventos } = sis.sim; eventos.emitir('sangue', { x: s.x, y: altura, z: s.z, k: s.k, dx, dz, qtd: q, tipo, ser: s });
  s.aparencia.sangue = limitar(s.aparencia.sangue + q * 0.22, 0, 1); if (tipo !== 'jorro' || q < 0.25 || (!dx && !dz)) return;
  const emX = Math.abs(dx) > Math.abs(dz), lado = emX ? (dx > 0 ? 1 : 3) : dz > 0 ? 2 : 0; let x = Math.floor(s.x), z = Math.floor(s.z), k = s.k;
  for (let i = 0; i < 2; i++) { const p = PAREDES[mundo.parede(x, z, k, lado)]; const xn = x + DX[lado], zn = z + DZ[lado]; const kn = mundo.camadaPerto(xn, zn, mundo.altura(x, z, k)); const p2 = kn === NADA ? null : PAREDES[mundo.parede(xn, zn, kn, (lado + 2) % 4)]; if ((p && !p.anda && !p.ve) || (p2 && !p2.anda && !p2.ve)) { eventos.emitir('sangue', { x: x + 0.5 + DX[lado] * 0.49, y: altura, z: z + 0.5 + DZ[lado] * 0.49, k, dx: DX[lado], dz: DZ[lado], qtd: q * 0.8, tipo: 'parede', ser: s }); return; } if (kn === NADA) return; x = xn; z = zn; k = kn; }
}
function arrancar(sis, s, parte, dx, dz, forca) {
  if (s.aparencia.faltando.includes(parte)) return false; s.partes[parte] = 0; s.aparencia.faltando.push(parte); if (!s.aparencia.feridas.includes(parte)) s.aparencia.feridas.push(parte);
  sis.sim.eventos.emitir('membro', { ser: s, parte, x: s.x, y: alturaDa(s, parte), z: s.z, k: s.k, dx, dz, forca }); sangrar(sis, s, 0.9, dx, dz, alturaDa(s, parte)); return true;
}
/** Regra de dano inteira. Ver o JSDoc de Serenados.ferir. */
export function ferir(sis, s, g) {
  const { B, sorteio: so, sim } = sis, G = B.golpes[g.tipo] || B.golpes.contusao, T = B.tipos[s.tipo] || B.tipos.comum, dx = g.dx || 0, dz = g.dz || 0;
  const parte = escolherParte(B, s, g.parte, so), fam = familia(parte); let dano = Math.max(0, Number(g.dano) || 0) * (fam === 'cabeca' ? G.cabeca : fam === 'tronco' ? G.tronco : G.membro * T.ossos) / Math.max(0.1, sim.opcoes.resistencia_serenados ?? 1);
  let aparou = false; if (dano > 0 && s.casca?.[fam] > 0 && g.tipo !== 'fogo' && g.tipo !== 'queda') { const a = Math.min(s.casca[fam], dano * B.casca.absorve); s.casca[fam] = Math.round((s.casca[fam] - a) * 10) / 10; dano -= a; aparou = true; if (s.casca[fam] <= 0 && fam === 'cabeca') { delete s.aparencia.roupas.cabeca; sis.som('largar', s); } }
  const cheia = B.partes[fam] * T.vida, antes = s.partes[parte]; s.partes[parte] = Math.max(0, Math.round((antes - dano) * 10) / 10); const r = { parte, dano: Math.round(dano * 10) / 10, letal: false, arrancou: null, caiu: false, aparou };
  if (dano <= 0) return r; const ap = s.aparencia, y = alturaDa(s, parte); if (dano > cheia * 0.25 && !ap.feridas.includes(parte) && g.tipo !== 'fogo') ap.feridas.push(parte); if (G.sangue) sangrar(sis, s, limitar((dano / 42) * G.sangue, 0.05, 1), dx, dz, y);
  const zerou = antes > 0 && s.partes[parte] <= 0, corta = G.arranca > 0 && so.chance(G.arranca);
  if (!s.vivo) { if (zerou && corta && fam !== 'tronco' && arrancar(sis, s, parte, dx, dz, limitar(dano / 40, 0.3, 1))) r.arrancou = parte; return r; }
  sis.levouGolpe(s, g, dano);
  if (fam === 'cabeca') {
    if (zerou) { r.letal = true; if (corta && (g.tipo !== 'tiro' || dano > cheia * 1.6) && arrancar(sis, s, 'cabeca', dx, dz, limitar(dano / 40, 0.4, 1))) r.arrancou = 'cabeca'; else ap.cabeca_esmagada = true; }
    else if (!ap.mandibula_solta && s.partes.cabeca < cheia * B.partes.mandibula && so.chance(0.6)) { ap.mandibula_solta = true; sangrar(sis, s, 0.4, dx, dz, y); }
  } else if (fam === 'tronco') {
    if (!ap.ventre_aberto && s.partes.tronco < cheia * B.partes.ventre && (g.tipo === 'corte' || g.tipo === 'explosao' || g.tipo === 'carro')) { ap.ventre_aberto = true; sangrar(sis, s, 0.8, dx, dz, y, 'poca'); if (s.tipo === 'encharcado') estourar(sis, s, dx, dz); }
    if (zerou) { if (corta && !s.ao_meio) { s.ao_meio = true; s.partes.tronco = Math.round(cheia * B.partes.ao_meio); ap.ventre_aberto = true; for (const p of ['perna_e', 'perna_d']) arrancar(sis, s, p, dx, dz, 0.5); sis.sim.eventos.emitir('membro', { ser: s, parte: 'tronco', x: s.x, y, z: s.z, k: s.k, dx, dz, forca: 0.5 }); r.arrancou = 'tronco'; s.rasteja = true; r.caiu = true; } else r.letal = true; }
  } else if (zerou) { if (corta && arrancar(sis, s, parte, dx, dz, limitar(dano / 40, 0.3, 1))) r.arrancou = parte; else if (!s.quebrado.includes(parte)) s.quebrado.push(parte); if (fam === 'perna') { s.rasteja = true; r.caiu = true; } }
  if (r.letal) { sis.matar(s, g.tipo === 'fogo' ? 'fogo' : fam === 'cabeca' ? 'cabeca' : g.tipo, dx, dz, g.de); return r; }
  if (!r.caiu && !s.rasteja && s.estado !== 'caido') r.caiu = so.chance(limitar(dano * G.tomba / (ap.massa || 1) / T.forca, 0, 0.95));
  if (r.caiu) sis.derrubar(s, so.entre(...B.empurrao.chao_s), dx, dz); else reagir(sis, s, fam, dano, limitar(dano / cheia, 0, 1)); return r;
}
/** O corpo acusa onde apanhou: cabeça embaralha a vista, braço larga e segura pior, perna dobra e manca, tronco dobra para a frente. Pancada que pesa corta no meio o ataque que vinha. */
function reagir(sis, s, fam, dano, u) {
  const R = sis.B.reacao, so = sis.sorteio, gesto = (acao, dur) => { if (s.rasteja || s.agarra || s.travessia || s.estado === 'dormente' || s.estado === 'despertando' || s.estado === 'caido') return; s.pose.acao = acao; s.pose.t = 0; s.pose.dur = dur; };
  s.tonto = Math.max(s.tonto, limitar(dano / 45, 0.12, 0.7)); if (u >= R.corta_de) { s.preparo = 0; s.bote = null; }
  if (fam === 'cabeca') { if (u < R.cabeca_de) return; s.tonto = Math.max(s.tonto, R.cabeca_s * (0.6 + u)); s.zonzo = Math.max(s.zonzo, R.zonzo_s * (0.5 + u)); s.nota = 0; gesto('zonzo', s.tonto + 0.2); }
  else if (fam === 'braco') { if (s.agarra && so.chance(R.braco_solta)) sis.soltar(s, 'golpe'); s.fraco = Math.max(s.fraco, R.braco_s * (0.5 + u)); s.recupera = Math.max(s.recupera, 0.4); }
  else if (fam === 'perna') { s.manca = Math.max(s.manca, R.perna_s * (0.5 + u)); if (so.chance(limitar(u * R.perna_joelho, 0, 0.9))) { s.tonto = Math.max(s.tonto, R.perna_joelho_s); gesto('joelho', R.perna_joelho_s); } }
  else if (u >= R.tronco_de) gesto('atingido', 0.42);
}
/** Barriga de encharcado aberta de perto: o que estava dentro vem para fora, e em cima de quem abriu. */
function estourar(sis, s, dx, dz) {
  const { sim } = sis, J = sis.B.jeitos, j = sim.jogador; for (let i = 0; i < 3; i++) sangrar(sis, s, 1, dx + sis.sorteio.entre(-0.8, 0.8), dz + sis.sorteio.entre(-0.8, 0.8), s.y + 0.9, i ? 'jorro' : 'poca');
  if (!j.vivo || j.veiculo || j.k !== s.k || Math.hypot(j.x - s.x, j.z - s.z) > J.estouro_m) return; j.aparencia.sangue = Math.min(1, (j.aparencia.sangue || 0) + J.estouro_suja); sim.infeccao.expor(j, 'fluido', J.estouro_expoe); sis.dizer('ameaca.estourou', 'corpo', 20);
}

// ---- guardar -----------------------------------------------------------------------------------------------------
const a2 = (v) => Math.round(v * 100) / 100, a3 = (v) => Math.round(v * 1000) / 1000;
/** Um serenado em poucos números. A aparência sai de novo da semente; só o que mudou vai junto. */
export function compacto(s, agora = 0) {
  const ap = s.aparencia; const d = { i: s.id, t: TIPOS.indexOf(s.tipo), s: s.semente, j: s.traje, x: a2(s.x), z: a2(s.z), k: s.k, a: a2(s.ang), u: a3(s.umid), p: PARTES.map((p) => a2(s.partes[p])), e: s.estado, sg: a2(ap.sangue), su: a2(ap.sujeira) };
  if (s.postura) d.o = s.postura; if (ap.faltando.length) d.f = [...ap.faltando]; if (ap.feridas.length) d.w = [...ap.feridas]; if (s.quebrado.length) d.q = [...s.quebrado]; if (ap.ventre_aberto) d.va = 1; if (ap.mandibula_solta) d.ms = 1; if (s.rasteja) d.r = 1; if (s.ao_meio) d.am = 1; if (s.queimado > 0) d.fq = a2(s.queimado); if (s.fogo > 0) d.fg = a2(s.fogo); if (s.agito > 0.05) d.ag = a2(s.agito);
  if (s.estado === 'caido' || s.estado === 'despertando') { d.tt = a2(s.t); d.du = a2(s.dur); } if (s.propria) d.ap = { ...ap, faltando: [], feridas: [] }; if (s.nome) d.n = s.nome; if (s.itens) d.it = s.itens; if (s.horda) d.h = s.horda; if (s.era) d.er = s.era; if (s.ninho) d.nn = s.ninho; if (s.comendo) d.cm = s.comendo; else if (s.alvo?.id && (s.estado === 'perseguindo' || s.estado === 'atacando')) { d.al = s.alvo.id; d.vv = a2(Math.max(0, agora - s.vendo)); } if (s.desde !== undefined) d.ds = s.desde; if (s.casca && (s.casca.cabeca < s.casca0[0] || s.casca.tronco < s.casca0[1])) d.cs = [s.casca.cabeca, s.casca.tronco]; if (s.sol > 60) d.sl = Math.round(s.sol); if (s.agua > 60) d.ag2 = Math.round(s.agua); if (s.cerco) d.ce = 1; if (s.preso) d.pr = 1; if (s.recuo > 1) d.rc = Math.round(s.recuo);
  const ar = guardarArma(s); if (ar) d.ar = ar; if (s.mem.vale) d.m = [a2(s.mem.x), a2(s.mem.z), s.mem.k, a2(agora - s.mem.t), a2(s.mem.certeza), s.mem.origem]; return d;
}
const num = (v, a, b, padrao) => (typeof v === 'number' && Number.isFinite(v) ? limitar(v, a, b) : padrao), lista = (l) => (Array.isArray(l) ? l.filter((p) => PARTES.includes(p)) : []);
/** Desfaz compacto(). Trata tudo como não confiável: salvamento mexido à mão não derruba o jogo. */
export function deCompacto(d) {
  if (!d || typeof d !== 'object') return null; const x = num(d.x, 0, 6143.99, null), z = num(d.z, 0, 4095.99, null); if (x === null || z === null) return null; const p = Array.isArray(d.p) ? d.p : [];
  const ap = d.ap && typeof d.ap === 'object' ? { sexo: 'f', altura: 1.68, massa: 1, idade: 30, pele: '#8d5a3a', cabelo: { tipo: 'curto', cor: '#1c1410' }, ...d.ap, roupas: d.ap.roupas && typeof d.ap.roupas === 'object' ? d.ap.roupas : {}, faltando: [], feridas: [] } : null;
  return { id: typeof d.i === 'string' ? d.i : undefined, tipo: TIPOS[d.t] || 'comum', semente: num(d.s, 0, 4294967295, 1), traje: typeof d.j === 'string' ? d.j : 'rua', x, z, k: Math.round(num(d.k, -2, 8, 0)), ang: num(d.a, -10, 10, 0), umid: num(d.u, 0, 1, 0.4), partes: Object.fromEntries(PARTES.map((n, i) => [n, num(p[i], 0, 1000, undefined)])), estado: typeof d.e === 'string' ? d.e : 'vagando', postura: typeof d.o === 'string' ? d.o : null, guardado: { sangue: num(d.sg, 0, 1, 0.3), sujeira: num(d.su, 0, 1, 0.5), faltando: lista(d.f), feridas: lista(d.w), ventre_aberto: !!d.va, mandibula_solta: !!d.ms },
    quebrado: lista(d.q), rasteja: !!d.r, ao_meio: !!d.am, queimado: num(d.fq, 0, 1000, 0), fogo: num(d.fg, 0, 60, 0), agito: num(d.ag, 0, 1, 0), t: num(d.tt, 0, 1e6, 0), dur: num(d.du, 0, 1e6, 0), aparencia: ap || undefined, propria: !!ap, nome: typeof d.n === 'string' ? d.n.slice(0, 60) : undefined, itens: Array.isArray(d.it) ? d.it : undefined, horda: typeof d.h === 'string' ? d.h : undefined, era: d.er === 'jogador' || d.er === 'npc' ? d.er : undefined, ninho: typeof d.nn === 'string' ? d.nn : undefined, desde: Number.isFinite(d.ds) ? d.ds : undefined, casca: Array.isArray(d.cs) ? [num(d.cs[0], 0, 999, 0), num(d.cs[1], 0, 999, 0)] : null, sol: num(d.sl, 0, 1e7, undefined), agua: num(d.ag2, 0, 1e7, 0), cerco: !!d.ce, preso: !!d.pr, recuo: num(d.rc, 0, 600, 0), comendo: typeof d.cm === 'string' ? d.cm : null, arma: Array.isArray(d.ar) && typeof d.ar[0] === 'string' ? [d.ar[0], num(d.ar[1], 0, 99, 0), num(d.ar[2], 0, 1, 0.5), num(d.ar[3], 0, 1, 0)] : null, alvoId: typeof d.al === 'string' ? d.al : null, vistoHa: num(d.vv, 0, 1e6, 99),
    mem: Array.isArray(d.m) ? { vale: true, x: num(d.m[0], 0, LARGURA, x), z: num(d.m[1], 0, ALTURA_MAPA, z), k: Math.round(num(d.m[2], -2, 8, 0)), ha: num(d.m[3], 0, 1e6, 0), certeza: num(d.m[4], 0, 1, 0.5), origem: typeof d.m[5] === 'string' ? d.m[5] : 'som' } : null };
}
export const angDoLado = (l) => anguloPara(DX[l], DZ[l]);
