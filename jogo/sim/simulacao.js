// O jogo inteiro sem janela: junta os sistemas, avança o tempo em passos fixos, salva e carrega.
import { desencalhar } from '../world/encalhe.js';
import { Eventos } from '../core/eventos.js';
import { Comandos } from '../core/comandos.js';
import { Sementes } from '../core/sementes.js'; import { recomecarFrases } from '../core/texto.js';
import { Tempo } from '../core/tempo.js';
import { VERSAO, prepararSalvo, mapaDoSalvo } from '../core/migracoes.js'; import { dadosDoMapa } from '../world/mapas.js'; import { MAPA } from '../world/tabelas.js'; import { modsLigados } from '../core/mods.js';
import { Mundo } from '../world/mundo.js';
import { Nav } from '../world/nav.js';
import { acharCasa } from '../world/inicio.js';
import { Jogador } from '../actors/jogador.js';
import { Acoes } from './acoes.js'; import { Interacoes } from './interacoes.js'; import { Portas } from './portas.js';
import { Corpo } from './corpo.js'; import { Sono } from './sono.js'; import { Saude } from './saude.js'; import { Infeccao } from './infeccao.js'; import { Mente } from './mente.js'; import { Habilidades } from './habilidades.js'; import { Cronica } from './cronica.js';
import { Itens } from './itens.js'; import { Saque } from './saque.js'; import { Cozinha } from './cozinha.js'; import { Fabricacao } from './fabricacao.js';
import { Construcao } from './construcao.js'; import { Energia } from './energia.js'; import { Agua } from './agua.js'; import { Fogo } from './fogo.js'; import { Ambiente } from './ambiente.js'; import { Plantio } from './plantio.js';
import { Clima } from './clima.js'; import { Som } from './som.js'; import { Cheiro } from './cheiro.js'; import { Combate } from './combate.js'; import { Populacao } from './populacao.js'; import { Serenados } from '../actors/serenados.js';
import { Npcs } from '../actors/npcs.js'; import { Grupos } from './grupos.js'; import { Escambo } from './escambo.js'; import { Acontecimentos } from './acontecimentos.js'; import { Objetivos } from './objetivos.js'; import { Radio } from './radio.js'; import { Mapa } from './mapa.js';
import { Cordao } from './cordao.js'; import { Desgaste } from './desgaste.js'; import { Avioes } from '../actors/avioes.js'; import { Aeroporto } from './aeroporto.js'; import { Cenarios } from './cenarios.js'; import { Colapso } from './colapso.js'; import { Crises } from './crises.js'; import { Chefes } from './chefes.js'; import { Sino } from './sino.js'; import { Lume } from './lume.js'; import { Aliados } from './aliados.js'; import { Improviso } from './improviso.js'; import { Veiculos } from '../actors/veiculos.js'; import { Animais } from '../actors/animais.js'; import { Pesca } from './pesca.js'; import { Celular } from './celular.js'; import { Inicio } from './inicio.js'; import { Tarefas } from './tarefas.js'; import { RoupasRaras } from './roupas_raras.js'; import { Album } from './album.js'; import { Forcar } from './portas_forcar.js';

export const VERSAO_SALVO = VERSAO;
/** Ordem de atualização. O nome vira sim.<nome>. */
const SISTEMAS = { interacoes: Interacoes, acoes: Acoes, portas: Portas, habilidades: Habilidades, cronica: Cronica, clima: Clima, energia: Energia, agua: Agua, ambiente: Ambiente, fogo: Fogo, som: Som, cheiro: Cheiro, itens: Itens, saque: Saque, cozinha: Cozinha, fabricacao: Fabricacao, construcao: Construcao, plantio: Plantio, corpo: Corpo, saude: Saude, infeccao: Infeccao, mente: Mente, sono: Sono, combate: Combate, colapso: Colapso, populacao: Populacao, serenados: Serenados, npcs: Npcs, grupos: Grupos, escambo: Escambo, veiculos: Veiculos, animais: Animais, pesca: Pesca, radio: Radio, acontecimentos: Acontecimentos, objetivos: Objetivos, mapa: Mapa, celular: Celular, inicio: Inicio, tarefas: Tarefas, roupas_raras: RoupasRaras, album: Album, forcar: Forcar, desgaste: Desgaste, crises: Crises, chefes: Chefes, aliados: Aliados, improviso: Improviso, sino: Sino, lume: Lume, cordao: Cordao, cenarios: Cenarios, avioes: Avioes, aeroporto: Aeroporto };
const PASSO = { 1: 1 / 60, 5: 1 / 30, 20: 1 / 15 }, PASSO_SONO = 0.25, MAX_PASSOS = 14;

export class Simulacao {
  constructor({ dados: todos, gerador, semente = 'brasil', opcoes = {}, mapa = MAPA }) {
    const dados = dadosDoMapa(todos, mapa); this.versaoMapa = mapa; /* o mundo segue no mapa em que nasceu */ this.dados = dados; this.semente = String(semente); this.opcoes = opcoes;
    this.eventos = new Eventos(); this.sementes = new Sementes(semente); this.comandos = new Comandos(this);
    this.tempo = new Tempo(this.eventos, { minutosReaisPorDia: opcoes.minutosPorDia ?? 60, mes: opcoes.mes ?? 6 });
    this.mundo = new Mundo({ dados, eventos: this.eventos, gerador, agora: () => this.tempo.minutos }); this.nav = new Nav(this.mundo);
    this.jogador = new Jogador(this); this.velocidade = 1; this.pausado = false; this.resto = 0; this.alfa = 0; this.segundos = 0; this.sobraMundo = 0; this.passos = 0;
    recomecarFrases(); this.sistemas = Object.entries(SISTEMAS).map(([nome, C]) => (this[nome] = new C(this))); this.nomes = Object.keys(SISTEMAS); /** Erros de sistemas: [{ sistema, metodo, erro, vezes }]. Um sistema com defeito não derruba os outros, mas aparece aqui, no registro do servidor e reprova os testes. */ this.falhas = [];
    for (const s of this.sistemas) s.ligar();
    this.eventos.em('ameaca', () => { if (this.velocidade > 1 && !this.jogador.dormindo) this.mudarVelocidade(1); });
  }
  /** Mundo novo. pessoa: resultado da tela de criação { nome, profissao, tracos, aparencia, ... }. lugar: { x, z, k } ou { x, z, procurar: true } para acordar numa casa perto dali */
  async comecar({ pessoa = {}, lugar }) {
    await this.mundo.esperar(lugar.x, lugar.z); if (lugar.procurar) lugar = acharCasa(this.mundo, lugar.x, lugar.z, this.sementes.para('inicio')); this.colapso.nascerEm(lugar.x, lugar.z); for (const s of this.sistemas) s.comecar(); this.nascer(pessoa, lugar); this.eventos.emitir('mundo:pronto', {});
  }
  /** Outra pessoa no mesmo mundo, depois da morte. */
  async outraPessoa({ pessoa, lugar }) { this.jogador = new Jogador(this); this.velocidade = 1; await this.mundo.esperar(lugar.x, lugar.z); if (lugar.procurar) lugar = acharCasa(this.mundo, lugar.x, lugar.z, this.sementes.para('inicio')); this.nascer(pessoa, lugar); }
  nascer(pessoa, lugar) { Object.assign(this.jogador, JSON.parse(JSON.stringify(pessoa))); const k = lugar.k ?? 0; this.jogador.por(lugar.x, lugar.z, k); this.jogador.nascidoEm = this.tempo.minutos; this.eventos.emitir('jogador:nasceu', { jogador: this.jogador }); }
  mudarVelocidade(v) { if (v !== 1 && v !== 5 && v !== 20) return; this.velocidade = v; this.eventos.emitir('velocidade', { velocidade: v }); }
  /** Chame a cada quadro com o tempo real que passou. Depois, this.alfa (0..1) diz quanto interpolar entre a posição anterior (xa, ya, za, anga) e a atual. */
  avancar(dtReal) {
    if (this.pausado) return 0; const dormindo = this.jogador.dormindo; const p = dormindo ? PASSO_SONO : PASSO[this.velocidade]; this.resto += Math.min(dtReal, 0.1) * (dormindo ? 120 : this.velocidade); let n = 0;
    while (this.resto >= p && n < MAX_PASSOS) { this.passo(p); this.resto -= p; n++; if (this.jogador.dormindo !== dormindo) break; } if (n >= MAX_PASSOS) this.resto = Math.min(this.resto, p); this.alfa = Math.min(1, this.resto / p); return n;
  }
  #todos(metodo, arg) { for (let i = 0; i < this.sistemas.length; i++) try { this.sistemas[i][metodo](arg); } catch (e) { this.#falhou(this.nomes[i], metodo, e); } }
  #falhou(sistema, metodo, e) { const igual = this.falhas.find((f) => f.sistema === sistema && f.metodo === metodo && f.erro.message === e.message); if (igual) { igual.vezes++; return; } this.falhas.push({ sistema, metodo, erro: e, vezes: 1 }); console.error(`Falha em ${sistema}.${metodo}:`, e); this.eventos.emitir('falha', { sistema, metodo, erro: e }); }
  passo(dt) {
    this.passos++; this.segundos += dt; this.jogador.passo(dt);
    if ((this.sobraMundo -= dt) <= 0) { this.sobraMundo = 0.5; this.mundo.aoRedor(this.jogador.x, this.jogador.z); }
    this.#todos('passo', dt);
    this.tempo.avancar(dt, (m) => { this.#todos('minuto', m); this.eventos.emitir('minuto', { minuto: m }); if (m % 60 === 0) { this.#todos('hora'); this.eventos.emitir('hora', { hora: this.tempo.hora }); } if (m % 1440 === 0) { this.#todos('dia'); this.eventos.emitir('dia', { dia: this.tempo.dia }); } });
  }
  /** Todos os corpos em cena (jogador, serenados, gente, bichos). */
  *seres() { yield this.jogador; yield* this.serenados.lista; yield* this.npcs.lista; yield* this.animais.lista; }
  seresPerto(x, z, raio) { const l = []; for (const s of this.seres()) if ((s.x - x) ** 2 + (s.z - z) ** 2 <= raio * raio) l.push(s); return l; }
  /** Regra da partida (painel_para): olhar um painel segura o relógio? leitura: mapa e caderno. Quem desenha a tela pergunta aqui. */
  olharPara(leitura) { const r = this.opcoes.painel_para ?? 'tudo'; return r === 'tudo' || (r === 'leitura' && leitura); }
  /** quando: hora do computador, dada pela página, só para a lista de mundos dizer de quando é. */
  salvar(quando) { return JSON.parse(this.fotografar(quando)); }
  /** O mesmo salvamento já em texto, pronto para mandar ao servidor: tirado de uma vez só, não muda enquanto o jogo segue. */
  fotografar(quando) {
    const estado = {}; this.sistemas.forEach((s, i) => { const d = s.salvar(); if (d !== undefined) estado[this.nomes[i]] = d; }); const { blocos, ...mundo } = this.mundo.salvar(); const d = this.tempo.data;
    return JSON.stringify({ cabecalho: { versao: VERSAO_SALVO, mapa: this.versaoMapa, semente: this.semente, mods: modsLigados(), dia: this.tempo.dia, data: `${d.dia} de ${d.nomeMes}`, relogio: this.tempo.relogio, nome: this.jogador.nome, vivo: this.jogador.vivo, lugar: [Math.round(this.jogador.x), Math.round(this.jogador.z)], quando }, opcoes: this.opcoes, tempo: this.tempo.salvar(), sementes: this.sementes.salvar(), segundos: this.segundos, mundo, jogador: this.jogador.salvar(), estado, blocos });
  }
  /** Versão antiga é trazida para a atual e coisa que não existe mais nos dados fica de fora. sim.avisosDoSalvo: frases para o jogador. */
  static async carregar(bruto, { dados, gerador }) {
    const { dados: d, avisos } = prepararSalvo(bruto, dados, modsLigados());
    const sim = new Simulacao({ dados, gerador, semente: d.cabecalho.semente, opcoes: d.opcoes, mapa: mapaDoSalvo(d) }); sim.tempo.carregar(d.tempo); sim.sementes.carregar(d.sementes); sim.segundos = d.segundos || 0; sim.mundo.carregar({ ...d.mundo, blocos: d.blocos }); sim.avisosDoSalvo = avisos; sim.carregando = true;
    const j = d.jogador; await sim.mundo.esperar(j.x, j.z); sim.jogador.carregar(j); { const v = !j.veiculo && desencalhar(sim.mundo, sim.jogador); if (v) Object.assign(sim.jogador, v, { ya: v.y }); } /* lugar refeito numa versão nova: ninguém abre o jogo dentro de parede */ sim.sistemas.forEach((s, i) => { if (d.estado[sim.nomes[i]] !== undefined) s.carregar(d.estado[sim.nomes[i]]); }); sim.carregando = false; sim.eventos.emitir('mundo:pronto', { carregado: true });
    sim.sementes.carregar(d.sementes); return sim; // abrir também sorteia (pose de bicho, corpo no chão): sem isto, a mesma partida seguiria diferente depois de cada abertura
  }
}
