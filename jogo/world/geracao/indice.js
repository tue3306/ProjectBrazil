// Porta de entrada da geração: função pura de (semente, setor). Roda no operário do navegador e no Node.
// ctx: { semente, dados, mapas: { altura: Uint16Array 1536×1024, regioes: Uint8Array 1536×1024 } }
import { girarPostes } from './postes.js'; import { soltarPorFora } from './passagem.js';
import { TAM, PISO, REGIOES } from '../tabelas.js';
import { arrematarParedes } from './arremate.js'; import { revistar } from './vistoria.js';
import { arrumarMuros, religarQuintais, saidasAVista } from './muros.js'; import { passagensSecretas } from './passagens_secretas.js';
import { cordao } from './cordao.js';
import { setorVazio, Planta } from '../setor.js';
import { Sorteio, mistura } from '../../core/sementes.js';
import { criarTerreno } from './terreno.js';
import { Obra, O } from './regioes/obra.js';
import { chaoNatural } from './vegetacao.js';
import { pintarVias, mobiliarVias, pintarRio, desobstruir } from './vias.js';
import { desenharLugares } from './regioes/lugares.js'; import { beiraDoPavimento } from './regioes/aeroporto_traco.js';
import { fachadas, miudezaDaRegiao } from './fachadas.js';
import { monumentos } from './regioes/planalto.js';
import { marcosDaCapital } from './regioes/capital_marcos.js';
import { espalhar } from './miudezas.js';
import { galeriaPluvial } from './regioes/galeria.js';
import { encontros } from './encontros.js';
import { detalheDeFavela } from './favela_detalhe.js';
import { arrematarEscadas, consertarEscadas } from './escadas.js'; import { versaoDe } from '../mapas.js';
import { ruasInteiras, esquinas } from './esquinas.js';
import * as capital_centro from './regioes/capital_centro.js'; import * as capital_asas from './regioes/capital_asas.js';
import * as agua from './regioes/agua.js'; import * as cerrado from './regioes/cerrado.js'; import * as superquadras from './regioes/superquadras.js'; import * as esplanada from './regioes/esplanada.js'; import * as cidade_satelite from './regioes/cidade_satelite.js'; import * as serra_mata from './regioes/serra_mata.js'; import * as rural from './regioes/rural.js';
import * as morro_da_alvorada from './regioes/morro_da_alvorada.js'; import * as sol_da_chapada from './regioes/sol_da_chapada.js'; import * as suburbio from './regioes/suburbio.js'; import * as centro_porto from './regioes/centro_porto.js'; import * as orla from './regioes/orla.js'; import * as vilaDeMinas from './regioes/minas_vila.js'; import * as minas_mina from './regioes/minas_mina.js'; import * as saoPaulo from './regioes/garoa.js'; import * as garoa_periferia from './regioes/garoa_aurora.js'; import { metro } from './regioes/garoa_metro.js';
const MODULOS = { agua, cerrado, superquadras, esplanada, cidade_satelite, serra_mata, rural, morro_da_alvorada, sol_da_chapada, suburbio, centro_porto, orla, minas_mina, minas_vila: { gerar: vilaDeMinas.gerarVila }, minas_favela: { gerar: vilaDeMinas.gerarPedreira }, garoa_centro: { gerar: saoPaulo.gerarCentro }, garoa_fabril: { gerar: saoPaulo.gerarFabril }, garoa_periferia };
/** Da linha 4096 para baixo fica a capital nova, com módulos próprios. */
const AO_SUL = { esplanada: capital_centro, superquadras: capital_asas };
const LADO = TAM + 12, MARGEM = 6;

/** Um setor inteiro: chão, vias, lugares feitos à mão, cada região presente e a miudeza por cima. */
export function gerarSetor(ctx, sx, sz) {
  const s = setorVazio(sx, sz), planta = new Planta(s, ctx.dados), terreno = criarTerreno(ctx), f = terreno.ficha(sx, sz); const base = mistura(String(ctx.semente), 'setor', sx, sz); const obra = new Obra({ ctx, planta, terreno, sorteio: new Sorteio(base), sx, sz });
  const { c0, ocup } = obra, quem = new Uint8Array(TAM * TAM), sem = obra.semente, conta = new Int32Array(REGIOES.length); const ID = IDS;
  for (let z = 0; z < TAM; z++) for (let x = 0; x < TAM; x++) {
    const i = z * TAM + x, j = (z + MARGEM) * LADO + x + MARGEM, X = planta.x0 + x, Z = planta.z0 + z, h = f.h[j], a = f.agua[j]; c0.altura[i] = h; const reg = terreno.regiao(X, Z); quem[i] = ID[reg]; conta[quem[i]]++;
    if (a === 1 || a === 2) { c0.piso[i] = a === 1 ? PISO.agua_rasa : PISO.agua_funda; ocup[i] = O.AGUA; continue; } const incl = Math.max(Math.abs(f.h[j + 1] - h), Math.abs(f.h[j - 1] - h), Math.abs(f.h[j + LADO] - h), Math.abs(f.h[j - LADO] - h)); c0.piso[i] = PISO[chaoNatural(reg, X, Z, h, incl, f.costa[j], sem)];
  }
  pintarVias(obra); pintarRio(obra); mobiliarVias(obra); const emLugar = desenharLugares(obra); monumentos(obra); marcosDaCapital(obra); if (versaoDe(ctx.dados) >= 2) ruasInteiras(obra);
  const ordem = [...conta.keys()].filter((r) => conta[r]).sort((a, b) => conta[a] - conta[b]); // a região pequena primeiro: ela não pode ser engolida
  for (const r of ordem) { const nome = REGIOES[r], m = (sz >= 32 && AO_SUL[nome]) || MODULOS[nome]; if (!m?.gerar) continue; const minha = (x, z) => { const i = planta.i(x, z); return i >= 0 && quem[i] === r && !emLugar(x, z); }; const antes = s.objetos.length; m.gerar({ ctx, planta, terreno, sorteio: new Sorteio(mistura(base, nome)), sx, sz, minha, obra }); if (s.objetos.length !== antes || s.predios.length) obra.sincronizar(); }
  if (versaoDe(ctx.dados) >= 2) { minas_mina.galerias(obra, base); metro(obra, base); }
  galeriaPluvial(obra, base, REGIOES[ordem[ordem.length - 1]]); // depois de tudo: só entra onde sobrou subsolo e boca livre
  // miudeza das vias principais, que não são de região nenhuma
  espalhar(obra, { por: 0.05, ruim: 0.5, minha: (x, z) => { const j = (z - planta.z0 + MARGEM) * LADO + x - planta.x0 + MARGEM; return f.via[j] >= 0; } });
  semBuraco(obra, new Sorteio(mistura(base, 'remendo')), quem);
  // por último e com sorteio próprio: nada daqui muda o número do que já existia
  obra.sincronizar(); fachadas(obra, new Sorteio(mistura(base, 'fachadas'))); detalheDeFavela(obra, new Sorteio(mistura(base, 'parede_favela')), quem); miudezaDaRegiao(obra, new Sorteio(mistura(base, 'miudeza_br')), quem);
  arrematarEscadas(s); if (versaoDe(ctx.dados) >= 2) consertarEscadas(s); encontros(obra, base); arrumarMuros(planta, ctx.dados, base); arrematarParedes(s, ctx.dados); if (versaoDe(ctx.dados) >= 2) { religarQuintais(planta, ctx.dados, base); passagensSecretas(planta, ctx.dados, base); saidasAVista(planta, ctx.dados, base); esquinas(obra); cordao(obra, base); girarPostes(s, planta.x0, planta.z0); soltarPorFora(planta, ctx.dados); desobstruir(obra); revistar(s, ctx.dados); } return s;
}
/** Achados de campo por região: cada bloco pobre recebe uma cena pequena, para não haver trecho de terra firme sem o que ver, pegar ou temer. */
const ACHADOS = {
  cerrado: [['ossada', 'corpo_animal', 'pedra_grande', 'cupinzeiro', 'folhas_secas', 'pedra_pequena', 'ossada'], ['fogueira', 'garrafas_vazias', 'colchao', 'cinzas', 'mochila_largada', 'panela_fogo', 'lixo_solto'], ['tronco_queimado', 'cinzas', 'arvore_seca', 'tronco', 'cupinzeiro', 'ossada', 'pedra_pequena'], ['cruz_madeira', 'cova', 'planta_vaso', 'sapato_perdido', 'garrafas_vazias', 'pedra_pequena', 'vela_acesa'], ['pneus', 'pneu_solto', 'entulho', 'tambor', 'lixo_solto', 'saco_lixo', 'mancha_oleo']],
  rural: [['cocho', 'corpo_animal', 'ossada', 'pedra_grande', 'balde_goteira', 'capim', 'tronco'], ['pilha_lenha', 'tronco', 'carrinho_mao', 'folhas_secas', 'tambor', 'caixote', 'mangueira'], ['espantalho', 'horta_canteiro', 'horta_canteiro', 'horta_canteiro', 'balde_goteira', 'saco_lixo', 'bananeira'], ['cerca_curral', 'cerca_curral', 'cocho', 'corpo_animal', 'poca_sangue', 'marca_arrasto', 'capim'], ['cruz_madeira', 'cova', 'pedra_pequena', 'planta_vaso', 'arvore_copa', 'folhas_secas', 'sapato_perdido']],
  serra_mata: [['barraca_campanha', 'fogueira', 'mochila_largada', 'garrafas_vazias', 'lixo_solto', 'tronco', 'poca_sangue'], ['pedra_grande', 'pedra_pequena', 'tronco', 'samambaia', 'folhas_secas', 'bambu', 'corpo_animal'], ['armadilha_laco', 'ossada', 'corpo_animal', 'poca_sangue', 'marca_arrasto', 'tronco', 'folhas_secas'], ['cruz_madeira', 'cova', 'imagem_santo', 'garrafas_vazias', 'pedra_pequena', 'samambaia', 'sapato_perdido']],
  garoa_centro: [['papelao', 'colchao', 'tambor_fogo', 'garrafas_vazias', 'saco_lixo', 'jornal_velho', 'sapato_perdido'], ['caixote', 'carrinho_feira', 'lixo_solto', 'saco_lixo', 'poca_sangue', 'corpo', 'papelao'], ['tapume', 'cone', 'entulho', 'tambor', 'carrinho_mao', 'material_obra', 'lixo_solto']],
  garoa_fabril: [['tambor', 'pneus', 'entulho', 'mancha_oleo', 'caixote', 'capim', 'tronco'], ['fogueira', 'papelao', 'garrafas_vazias', 'colchao', 'lixo_solto', 'capim', 'cinzas'], ['corpo', 'poca_sangue', 'marca_arrasto', 'mochila_largada', 'capim', 'sapato_perdido', 'entulho']],
  minas_mina: [['pedra_grande', 'pedra_pequena', 'tambor', 'cone', 'entulho', 'caixote', 'pneu_solto'], ['carrinho_mao', 'pedra_grande', 'capim', 'tambor', 'garrafas_vazias', 'lixo_solto', 'cinzas'], ['cruz_madeira', 'cova', 'planta_vaso', 'vela_acesa', 'pedra_pequena', 'sapato_perdido', 'garrafas_vazias']],
};
function semBuraco(obra, s, quem) {
  obra.sincronizar(); const B = 32, N = TAM / B, tipos = Array.from({ length: N * N }, () => new Set()); for (const o of obra.s.objetos) if (o.lado === undefined) { const i = ((o.z - obra.z0) / B | 0) * N + ((o.x - obra.x0) / B | 0); tipos[i]?.add(o.tipo); }
  for (let i = 0; i < N * N; i++) {
    if (tipos[i].size >= 9) continue; const x0 = (i % N) * B, z0 = ((i / N) | 0) * B, lista = ACHADOS[REGIOES[quem[(z0 + 16) * TAM + x0 + 16]]] || null; if (!lista) continue;
    for (let t = 0; t < 12; t++) { const x = obra.x0 + x0 + s.inteiro(5, B - 6), z = obra.z0 + z0 + s.inteiro(5, B - 6); if (obra.o(x, z) !== O.LIVRE || (versaoDe(obra.ctx.dados) >= 2 && beiraDoPavimento(x, z, 16))) continue; let n = 0; for (const m of s.um(lista)) for (let v = 0; v < 6; v++) if (obra.largar(m, x + s.inteiro(-4, 4), z + s.inteiro(-4, 4), s.inteiro(0, 3))) { n++; break; } if (n > 3) { if (s.chance(0.3)) obra.planta.ponto('bicho', x, z, 0, { especie: s.um(['rato', 'jararaca', 'urubu']), qtd: s.inteiro(1, 3) }); break; } }
  }
}
const IDS = Object.fromEntries(REGIOES.map((n, i) => [n, i]));
