// Habilidades de 0 a 10, aprendizado por uso, leitura, vídeo e aula; profissões, traços e o que a vida muda neles.
//
// PARA QUEM USA DE FORA
//   nivel(id, ser?)          0 a 10, inteiro. Ids em data/habilidades.json: furtividade corrida escalada | corte contusao perfuracao desarmado pontaria |
//                            primeiros_socorros cozinha conservacao costura | agricultura pesca criacao | carpintaria alvenaria eletrica hidraulica mecanica eletronica direcao | lideranca conversa
//   valor(id)                0 a 10 com fração. pericia(id): 0 a 1.
//   usar(id, quanto, dif)    quanto 1 = um serviço completo (um curativo, um prato, uma tábua pregada); um golpe que acerta = 0,3. dif 0..1: o trivial quase não ensina.
//   efeito(id) / fator(id)   soma de profissão, traços, corpo e condições. A lista completa, com quem lê cada um, está em sim/efeitos.js (EFEITOS).
//   condicao(id, {...})      efeito passageiro posto por qualquer sistema (cafezinho bom, luto, dedo quebrado).
//   tem(traco)               ids em data/tracos.json. contar(conta, n): alimenta os traços que mudam com a experiência.
//   lerLivro(item, minutos)  para o comando LerItem; velocidadeLeitura() multiplica o ritmo de qualquer leitura.
// Estado salvo em jogador.habilidades. Comandos daqui: VerAula {obj}, PedirAula {ser, habilidade}, Ensinar {ser, habilidade}.
import { Sistema } from './sistema.js';
import { limitar, degrauSuave } from '../core/contas.js';
import { mistura } from '../core/sementes.js';
import { t, temTexto } from '../core/texto.js';
import { EFEITOS } from './efeitos.js';
import { ligarVida } from './vida.js';
import { Medos } from './medos.js';
import { ligarPassos } from '../actors/tropecos.js';
import { arrumarPessoa } from './pessoa.js';
import { ligarDescobertas, anotar } from './pessoa_descobertas.js';

/** Nomes que outras equipes podem usar para a mesma habilidade. */
const APELIDOS = { corpo_a_corpo: 'desarmado', luta: 'desarmado', briga: 'desarmado', empurrar: 'desarmado', lamina: 'corte', laminas: 'corte', pancada: 'contusao', perfura: 'perfuracao', tiro: 'pontaria', medicina: 'primeiros_socorros', curativo: 'primeiros_socorros', culinaria: 'cozinha', plantio: 'agricultura', animais: 'criacao', trato: 'criacao', marcenaria: 'carpintaria', pilotagem: 'direcao', dirigir: 'direcao', correr: 'corrida', escalar: 'escalada', escambo: 'conversa', ensinar: 'lideranca' };
const vazio = () => ({ pontos: {}, topo: {}, cansaco: {}, usoEm: {}, teoria: {}, livros: {}, vistos: {}, aulas: {}, condicoes: {}, vida: {}, desde: {}, natos: [] });

export class Habilidades extends Sistema {
  constructor(sim) { super(sim); this.soma = null; this.desconhecidas = new Set(); this.medos = new Medos(sim); }
  get b() { return this.sim.dados['balance/pessoa']; }
  /** Estado da pessoa atual, sempre completo. */
  get e() { const j = this.sim.jogador; if (!j.habilidades?.pontos) j.habilidades = { ...vazio(), ...j.habilidades }; return j.habilidades; }
  ligar() {
    const { sim } = this; const { comandos, interacoes, eventos } = sim;
    eventos.em('jogador:nasceu', () => this.nascer());
    comandos.registrar('VerAula', { validar: (s, { obj }) => this.#motivoVideo(obj), executar: (s, { obj }) => { this.#verAula(obj); } });
    comandos.registrar('PedirAula', { validar: (s, { ser, habilidade }) => this.#motivoAula(ser, habilidade), executar: (s, { ser, habilidade }) => { this.#aula(ser, habilidade); } });
    comandos.registrar('Ensinar', { validar: (s, { ser, habilidade }) => this.#motivoEnsinar(ser, habilidade), executar: (s, { ser, habilidade }) => { this.#ensinar(ser, habilidade); } });
    interacoes.registrar((s, a) => (a.tipo === 'objeto' ? this.#opcoesObjeto(a.obj) : a.tipo === 'ser' ? this.#opcoesSer(a.ser) : null));
    ligarVida(sim, this); ligarDescobertas(sim, this); this.medos.ligar(); ligarPassos(sim);
  }
  // ---- nascimento ----------------------------------------------------------------------------------------------
  /** Profissão e traços viram níveis de partida; depois a pessoa ganha a roupa do corpo, a ferramenta e a lembrança. */
  nascer() {
    const { jogador: j, dados } = this.sim; const e = (j.habilidades = { ...vazio(), ...(j.habilidades?.pontos ? j.habilidades : {}) }); j.tracos = [...new Set(j.tracos || [])].filter((x) => dados.tracos[x]); e.natos = [...j.tracos]; if (Array.isArray(j.sabidos)) { e.sabidos = j.sabidos.filter((x) => j.tracos.includes(x)); delete j.sabidos; } this.soma = null;
    const inicio = { ...(dados.profissoes[j.profissao]?.habilidades || {}) }; for (const tr of j.tracos) for (const [h, n] of Object.entries(dados.tracos[tr].habilidades || {})) inicio[h] = (inicio[h] || 0) + n;
    for (const [h, n] of Object.entries(inicio)) this.#porNivel(h, n); arrumarPessoa(this.sim, j); const move = dados.pessoas_modelo?.[j.modelo]?.move; if (move) anotar(j, 'move', this.sim.tempo.dia, t(move));
  }
  #porNivel(id, nivel) { const p = this.pontosDoNivel(nivel); if ((this.e.pontos[id] || 0) < p) { this.e.pontos[id] = p; this.e.topo[id] = p; this.e.usoEm[id] = this.sim.tempo.minutos; } }
  /** Pontos somados para chegar àquele nível. */
  pontosDoNivel(n) { const c = this.b.aprender.custo; let s = 0; for (let i = 0; i < Math.min(10, n); i++) s += c[i]; return s; }
  // ---- níveis --------------------------------------------------------------------------------------------------
  #id(id) { if (this.sim.dados.habilidades[id]) return id; const a = APELIDOS[id]; if (a) return a; this.desconhecidas.add(id); return null; }
  nivel(id, ser) { id = this.#id(id); if (!id) return 0; if (ser && ser !== this.sim.jogador) return limitar(Math.floor(ser.habilidades?.[id] || 0), 0, 10); return Math.floor(this.#fracao(id)); }
  /** Quanto a pessoa manda de verdade, em níveis: a liderança mais o jeito dela (voz de comando soma, hesitação tira). Quem decide se segue lê isto. */
  mando() { return limitar(this.nivel('lideranca') + this.efeito('comando') * 10, -3, 14); }
  /** 0 a 10 com fração. */
  valor(id) { id = this.#id(id); return id ? this.#fracao(id) : 0; }
  /** 0 a 1, para contas. */
  pericia(id) { return this.valor(id) / 10; }
  #fracao(id) { let p = this.sim.jogador.habilidades?.pontos?.[id] || 0; const c = this.b.aprender.custo; for (let i = 0; i < 10; i++) { if (p < c[i]) return i + p / c[i]; p -= c[i]; } return 10; }
  /** Uso relevante. quanto 1 = um serviço completo; dificuldade 0..1 (0,5 = serviço comum). Repetir o trivial rende pouco. Devolve os pontos ganhos. */
  usar(id, quanto = 1, dificuldade = 0.5) {
    id = this.#id(id); if (!id || !(quanto > 0)) return 0; const a = this.b.aprender, e = this.e, agora = this.sim.tempo.minutos, nivel = this.#fracao(id); e.usoEm[id] = agora; if (nivel >= 10) return 0;
    // o que é fácil demais para quem já sabe quase não ensina
    const folga = limitar(dificuldade, 0, 1) * 10 + a.folga - nivel; const novidade = Math.max(a.minimo, degrauSuave(-a.facil, 0.5, folga));
    // a mesma coisa cinquenta vezes na mesma tarde cansa a cabeça: metade volta a cada poucas horas
    const c = e.cansaco[id]; const cansaco = c ? c.v * 0.5 ** ((agora - c.m) / 60 / a.repetir_meia_vida_h) : 0; e.cansaco[id] = { v: cansaco + quanto, m: agora };
    let ganho = (a.base * quanto * novidade) / (1 + cansaco * a.repetir_peso); ganho *= this.#ritmo(id);
    const teoria = e.teoria[id] || 0; if (teoria > 0) { const extra = Math.min(teoria, ganho * a.teoria_bonus); e.teoria[id] = teoria - extra; ganho += extra; }
    this.somar(id, ganho); return ganho;
  }
  #ritmo(id) { const jeito = this.sim.dados.profissoes[this.sim.jogador.profissao]?.habilidades?.[id] ? this.b.aprender.jeito_profissao : 1; return (this.sim.opcoes.aprendizado ?? 1) * this.fator('aprendizado') * jeito * limitar(this.sim.corpo.fatores?.().aprender ?? 1, 0.3, 1); }
  /** Soma pontos direto (uso, livro, aula, herança) e avisa quando muda de nível. teto: nível que essa fonte não passa. */
  somar(id, pontos, teto = 10) {
    if (!(pontos > 0)) return 0; const e = this.e; const antes = this.#fracao(id); if (antes >= teto) return 0; const p0 = e.pontos[id] || 0; const p1 = Math.min(p0 + pontos, Math.max(p0, this.pontosDoNivel(teto)));
    e.pontos[id] = p1; e.topo[id] = Math.max(e.topo[id] || 0, p1); const nivel = Math.floor(this.#fracao(id));
    if (nivel > Math.floor(antes)) { const nome = t(this.sim.dados.habilidades[id].nome); this.sim.eventos.emitir('aviso', { texto: t(nivel >= 10 ? 'pessoa.aprendeu.mestre' : 'pessoa.aprendeu', { nome, nivel }), tipo: 'bom' }); this.sim.eventos.emitir('habilidade', { id, nivel }); }
    return p1 - p0;
  }
  // ---- efeitos -------------------------------------------------------------------------------------------------
  tem(traco) { return this.sim.jogador.tracos.includes(traco); }
  /** Soma de profissão, traços, corpo e condições. 0 = pessoa comum. Barato: fica guardado e só refaz quando algo muda. */
  efeito(id) { const j = this.sim.jogador; if (!this.soma || j !== this.deQuem || j.tracos.length !== this.nTracos || j.profissao !== this.prof || (j.vestindo?.olhos?.tipo || '') !== this.olhos) this.#refazer(); return (this.soma[id] || 0) + (this.sim.roupas_raras?.efeito(id) || 0); }
  /** 1 + efeito, com piso: use para multiplicar. */
  fator(id) { return Math.max(0.1, 1 + this.efeito(id)); }
  /** Efeito passageiro. d: { efeitos: { id: soma }, minutos, texto? }. Repetir o mesmo id renova. */
  condicao(id, d) { if (!d) delete this.e.condicoes[id]; else this.e.condicoes[id] = { efeitos: { ...d.efeitos }, ate: this.sim.tempo.minutos + (d.minutos ?? 60), ...(d.texto ? { texto: d.texto } : {}) }; this.soma = null; }
  /** Condições de agora, para as telas: [{ id, texto, minutos }] */
  condicoes() { const m = this.sim.tempo.minutos; return Object.entries(this.e.condicoes).filter(([, c]) => c.texto && c.ate > m).map(([id, c]) => ({ id, texto: c.texto, minutos: Math.ceil(c.ate - m) })); }
  #refazer() {
    const { jogador: j, dados } = this.sim; const s = (this.soma = {}); this.deQuem = j; this.nTracos = j.tracos.length; this.prof = j.profissao; this.olhos = j.vestindo?.olhos?.tipo || ''; const por = (ef, vezes = 1) => { for (const k in ef) s[k] = (s[k] || 0) + ef[k] * vezes; };
    por(dados.profissoes[j.profissao]?.efeitos); for (const tr of j.tracos) { const d = dados.tracos[tr]; if (d && !(d.sem && d.sem === this.olhos)) por(d.efeitos); }
    const c = this.b.corpo, a = j.aparencia || {}; if (a.idade >= c.idoso.de) por(c.idoso.efeitos); else if (a.idade <= c.jovem.ate) por(c.jovem.efeitos); if (a.protese?.startsWith?.('perna')) por(c.protese_perna); if (Number.isFinite(a.massa)) por(c.por_massa, a.massa - 1);
    for (const x of Object.values(j.habilidades?.condicoes || {})) por(x.efeitos);
  }
  // ---- traços que mudam ----------------------------------------------------------------------------------------
  /** Soma na vida da pessoa (mortos, noites, agarrões...). vida.js confere se isso muda um traço. */
  contar(conta, n = 1) { const v = this.e.vida; v[conta] = (v[conta] || 0) + n; this.conferirVida?.(conta); return v[conta]; }
  ganharTraco(id, porque) { const j = this.sim.jogador, d = this.sim.dados.tracos[id]; if (!d || j.tracos.includes(id) || d.incompativel.some((x) => j.tracos.includes(x))) return false; j.tracos.push(id); if (d.some) this.e.desde[id] = this.e.vida[d.some.conta] || 0; this.soma = null; this.#contarMudanca(id, 'ganhou', porque); return true; }
  perderTraco(id, porque) { const j = this.sim.jogador; const i = j.tracos.indexOf(id); if (i < 0) return false; j.tracos.splice(i, 1); delete this.e.desde[id]; this.soma = null; this.#contarMudanca(id, 'perdeu', porque); return true; }
  #contarMudanca(id, como, porque) { const chave = `pessoa.traco.${id}.${como}`; const texto = porque || (temTexto(chave) ? t(chave) : t(`pessoa.traco.${como}`, { nome: this.nomeDoTraco(id) })); this.sim.eventos.emitir('traco', { id, como }); this.sim.eventos.emitir('frase', { texto, tom: 'corpo' }); this.sim.cronica.registrar(texto, 0.15, { tipo: 'traco' }); }
  // ---- livro, vídeo e aula -------------------------------------------------------------------------------------
  velocidadeLeitura() { const a = this.b.aprender, f = this.sim.sono.fadiga(); return this.fator('leitura') * Math.min(f >= a.exausto ? a.exausto_leitura : f >= a.sonolento ? a.sonolento_leitura : 1, limitar(this.sim.corpo.fatores?.().leitura ?? 1, 0.25, 1)); }
  /** Quanto do livro já foi lido, 0 a 1. */
  parteLida(item) { return limitar((this.e.livros[item.tipo] || 0) / this.b.livro.minutos, 0, 1); }
  /** Por que não adianta abrir este livro, ou null. */
  motivoDeLer(item) { const h = this.sim.dados.itens[item.tipo]?.ensina; return h && this.parteLida(item) >= 1 ? t('pessoa.livro.acabou') : null; }
  /** Lê por tantos minutos de jogo. Devolve { parte 0..1, acabou, pontos, frase }. */
  lerLivro(item, minutos) {
    const h = this.sim.dados.itens[item.tipo]?.ensina, l = this.b.livro, e = this.e; if (!h) return { parte: 1, acabou: true, pontos: 0, frase: '' }; const antes = e.livros[item.tipo] || 0; const agora = Math.min(l.minutos, antes + minutos * this.velocidadeLeitura()); e.livros[item.tipo] = agora; const lido = (agora - antes) / l.minutos;
    const pontos = this.somar(h, l.pontos * lido * this.#ritmo(h), l.ate_nivel); if (this.#fracao(h) < l.ate_nivel + 1) e.teoria[h] = (e.teoria[h] || 0) + l.teoria * lido; const acabou = agora >= l.minutos;
    const frase = t(acabou ? 'pessoa.livro.fim' : pontos > 0 ? 'pessoa.livro.rendeu' : 'pessoa.livro.ja_sei', { nome: t(this.sim.dados.habilidades[h].nome) }); return { parte: agora / l.minutos, acabou, pontos, frase };
  }
  /** O que está gravado naquele computador ou televisão: sempre a mesma coisa para o mesmo aparelho. */
  videoEm(obj) {
    if (obj?.tipo !== 'televisao' && obj?.tipo !== 'computador') return null; const v = this.b.video, m = mistura(this.sim.semente, 'video', obj.id); if ((m % 1000) / 1000 >= (obj.tipo === 'computador' ? v.chance_computador : v.chance_tv)) return null;
    const ids = Object.keys(this.sim.dados.habilidades).filter((id) => this.sim.dados.habilidades[id].max_video !== 0); return ids[(m >>> 10) % ids.length];
  }
  #perto(obj) { const c = this.sim.mundo.centro(obj), j = this.sim.jogador; return Math.hypot(c.x - j.x, c.z - j.z) < 2.6 && obj.k === j.k; }
  #motivoVideo(obj) { const h = this.videoEm(obj); if (!h) return t('pessoa.video.nada'); if (!this.#perto(obj)) return t('motivo.longe'); if (obj.quebrada) return t('motivo.quebrada'); if (!this.sim.energia.temEnergia(obj.x, obj.z, obj.k)) return t('pessoa.video.sem_luz'); if (this.e.vistos[obj.id]) return t('pessoa.video.visto'); return this.sim.acoes.atual ? t('motivo.ocupado') : null; }
  #verAula(obj) {
    const h = this.videoEm(obj), v = this.b.video, s = this.sim; const nome = t(s.dados.habilidades[h].nome); const seg = v.minutos * s.tempo.segundosPorMinuto;
    const render = (parte) => { const p = this.somar(h, v.pontos * parte * this.#ritmo(h), v.ate_nivel); if (this.#fracao(h) < v.ate_nivel + 1) this.e.teoria[h] = (this.e.teoria[h] || 0) + v.teoria * parte; return p; };
    s.acoes.comecar({ nome: t('pessoa.video.vendo', { nome }), segundos: seg, pose: 'ler', alvo: s.mundo.centro(obj), som: { tipo: 'radio', cada: v.som_cada }, aoFim: () => { const jaTinha = this.e.vistos[obj.id + ':p'] || 0; this.e.vistos[obj.id] = 1; delete this.e.vistos[obj.id + ':p']; const p = render(1 - jaTinha); s.eventos.emitir('frase', { texto: t(p > 0 ? 'pessoa.video.rendeu' : 'pessoa.video.ja_sei', { nome }), tom: 'mundo' }); }, aoCancelar: (_, parte) => { const jaTinha = this.e.vistos[obj.id + ':p'] || 0; const ate = Math.max(jaTinha, parte); render(ate - jaTinha); this.e.vistos[obj.id + ':p'] = ate; } });
  }
  /** Gente viva com quem dá para conversar. */
  #gente(ser) { return ser && ser !== this.sim.jogador && ser.vivo && !!ser.habilidades && !this.sim.serenados.lista.includes(ser); }
  #serPerto(ser) { const j = this.sim.jogador; return ser.k === j.k && Math.hypot(ser.x - j.x, ser.z - j.z) <= this.b.aula.distancia; }
  #descanso(ser, h) { return (this.e.aulas[`${ser.id}:${h}`] ?? -1e9) + this.b.aula.descanso_h * 60 > this.sim.tempo.minutos; }
  #motivoAula(ser, h) { if (!this.#gente(ser) || !this.sim.dados.habilidades[h]) return t('pessoa.aula.ninguem'); if (!this.#serPerto(ser)) return t('motivo.longe'); if (this.nivel(h, ser) <= this.nivel(h)) return t('pessoa.aula.nao_sabe_mais'); if (ser.dormindo) return t('pessoa.aula.dormindo'); if (this.#perigo()) return t('pessoa.aula.perigo'); if (this.#descanso(ser, h)) return t('pessoa.aula.chega_por_hoje'); return this.sim.acoes.atual ? t('motivo.ocupado') : null; }
  #motivoEnsinar(ser, h) { if (!this.#gente(ser) || !this.sim.dados.habilidades[h]) return t('pessoa.aula.ninguem'); if (!this.#serPerto(ser)) return t('motivo.longe'); if (this.nivel(h) <= this.nivel(h, ser)) return t('pessoa.ensinar.sabe_mais'); if (ser.dormindo) return t('pessoa.aula.dormindo'); if (this.#perigo()) return t('pessoa.aula.perigo'); if (this.#descanso(ser, `eu_${h}`)) return t('pessoa.aula.chega_por_hoje'); return this.sim.acoes.atual ? t('motivo.ocupado') : null; }
  #perigo() { const j = this.sim.jogador; for (const s of this.sim.serenados.lista) if (s.vivo && (s.estado === 'perseguindo' || s.estado === 'atacando') && Math.hypot(s.x - j.x, s.z - j.z) < 20) return true; return false; }
  #aula(ser, h) {
    const a = this.b.aula, s = this.sim; const dif = Math.min(a.diferenca_max, this.nivel(h, ser) - this.nivel(h)); const nome = t(s.dados.habilidades[h].nome);
    s.acoes.comecar({ nome: t('pessoa.aula.aprendendo', { nome, quem: ser.nome || t('pessoa.alguem') }), segundos: a.minutos * s.tempo.segundosPorMinuto, pose: 'falar', alvo: ser, som: { tipo: 'conversa', cada: 9 }, aoFim: () => {
      this.e.aulas[`${ser.id}:${h}`] = s.tempo.minutos; const didatica = 1 + this.nivel('lideranca', ser) * 0.05; const p = this.somar(h, a.pontos * (1 + dif * a.por_diferenca) * didatica * this.#ritmo(h), this.nivel(h, ser)); this.e.teoria[h] = (this.e.teoria[h] || 0) + a.teoria; this.usar('conversa', 0.5, 0.3);
      s.eventos.emitir('frase', { texto: t(p > 0 ? 'pessoa.aula.rendeu' : 'pessoa.aula.nada_novo', { nome, quem: ser.nome || t('pessoa.alguem') }), tom: 'mundo' }); s.mente.aliviar({ solidao: 0.12, tedio: 0.15 });
    } });
  }
  #ensinar(ser, h) {
    const a = this.b.aula, s = this.sim; const nome = t(s.dados.habilidades[h].nome);
    s.acoes.comecar({ nome: t('pessoa.ensinar.fazendo', { nome, quem: ser.nome || t('pessoa.alguem') }), segundos: a.minutos * s.tempo.segundosPorMinuto, pose: 'falar', alvo: ser, som: { tipo: 'conversa', cada: 9 }, aoFim: () => {
      this.e.aulas[`${ser.id}:eu_${h}`] = s.tempo.minutos; const didatica = this.fator('ensinar') * (1 + this.valor('lideranca') * 0.06); ser.habilidades[h] = Math.min(this.nivel(h), (ser.habilidades[h] || 0) + a.ensinar_pontos * didatica / (1 + (ser.habilidades[h] || 0) * 0.25)); this.usar('lideranca', 1, 0.55); this.usar('conversa', 0.5, 0.4); this.contar('ajudas');
      s.eventos.emitir('ensinou', { ser, habilidade: h }); s.eventos.emitir('frase', { texto: t('pessoa.ensinar.fim', { nome, quem: ser.nome || t('pessoa.alguem') }), tom: 'mundo' }); s.mente.aliviar({ solidao: 0.12, tristeza: 0.05 });
    } });
  }
  #opcoesObjeto(obj) { const h = this.videoEm(obj); return h ? [{ texto: t('pessoa.video.ver', { nome: t(this.sim.dados.habilidades[h].nome) }), comando: 'VerAula', args: { obj }, prioridade: 4 }] : null; }
  #opcoesSer(ser) {
    if (!this.#gente(ser)) return null; const l = []; let melhor = null, dif = 0, meu = null, difMeu = 0;
    for (const h in this.sim.dados.habilidades) { const d = this.nivel(h, ser) - this.nivel(h); if (d > dif) { dif = d; melhor = h; } if (-d > difMeu) { difMeu = -d; meu = h; } }
    if (melhor) l.push({ texto: t('pessoa.aula.pedir', { nome: t(this.sim.dados.habilidades[melhor].nome) }), comando: 'PedirAula', args: { ser, habilidade: melhor }, prioridade: 2 });
    if (meu && difMeu >= 2) l.push({ texto: t('pessoa.ensinar.oferecer', { nome: t(this.sim.dados.habilidades[meu].nome) }), comando: 'Ensinar', args: { ser, habilidade: meu }, prioridade: 1 }); return l;
  }
  // ---- tempo ---------------------------------------------------------------------------------------------------
  passo(dt) { this.medos.passo(dt); }
  minuto(m) { const c = this.e.condicoes; for (const id in c) if (c[id].ate <= m) { delete c[id]; this.soma = null; } this.medos.minuto(m); }
  /** Só esquece se a opção de mundo pedir, só o que ficou parado, e nunca abaixo de uma parte do que já soube. */
  dia() { const q = this.b.esquecer, vezes = Number(this.sim.opcoes.esquecimento ?? 0) || 0; if (vezes <= 0) return; const e = this.e; for (const id in e.pontos) { const parado = (this.sim.tempo.minutos - (e.usoEm[id] ?? 0)) / 1440; if (parado < q.dias_sem_usar) continue; e.pontos[id] = Math.max((e.topo[id] || 0) * q.piso, e.pontos[id] * (1 - q.por_dia * vezes)); } }
  /** Para a tela: [{ id, nome, texto, grupo, nivel 0..10, parte 0..1, teoria: bool }] */
  quadro() { const l = []; for (const id in this.sim.dados.habilidades) { const d = this.sim.dados.habilidades[id], f = this.#fracao(id), n = Math.floor(f); l.push({ id, nome: t(d.nome), texto: t(d.texto), grupo: d.grupo, nivel: n, parte: n >= 10 ? 1 : f - n, teoria: (this.sim.jogador.habilidades?.teoria?.[id] || 0) > 1 }); } return l; }
  /** Traços de agora, para as telas: [{ id, nome, texto, custo, nato, trauma }] */
  /** Nome do traço no gênero da pessoa: Ansioso, Ansiosa. */
  nomeDoTraco(id, sexo = this.sim.jogador.aparencia?.sexo) { const n = this.sim.dados.tracos[id].nome; return t(sexo === 'f' && temTexto(`${n}.f`) ? `${n}.f` : n); }
  tracos() { const { jogador: j, dados } = this.sim; const { natos, sabidos } = this.e; return j.tracos.filter((x) => dados.tracos[x] && (!Array.isArray(sabidos) || sabidos.includes(x))).map((id) => ({ id, nome: this.nomeDoTraco(id), texto: t(dados.tracos[id].texto), custo: dados.tracos[id].custo, nato: natos.includes(id), trauma: !!dados.tracos[id].trauma })); }
}
export { EFEITOS };
