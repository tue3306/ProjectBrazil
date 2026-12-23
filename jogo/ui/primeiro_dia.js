// O próximo passo. Sempre existe um, tirado da situação: primeiro o corpo, depois a casa, depois o objetivo e o motivo da pessoa.
// Na primeira hora ele ensina uma coisa por vez, e a seguinte só aparece quando a anterior foi feita. "Já sei jogar" pula tudo isso.
import { t, temTexto } from '../core/texto.js';
const AGUA = ['agua', 'agua_filtro', 'agua_bica', 'agua_poco', 'reservatorio']; const BEBEU = new Set(['BeberDe', 'Encher', 'BeberItem']);
/** Tem água, mas ninguém pensa em beber dali primeiro: só quando não há pia, filtro ou torneira por perto. */
const RUIM_DE_BEBER = /chuveiro|vaso|privada|banheira|lavar|tanque/;
const ler = (c) => { try { return JSON.parse(localStorage.getItem(c)); } catch { return null; } }; const guardar = (c, v) => { try { localStorage.setItem(c, JSON.stringify(v)); } catch { /* vale só agora */ } }; const seguro = (fn, v) => { try { return fn() ?? v; } catch { return v; } };
const marcas = (sim, o) => sim.dados.moveis[o.tipo]?.marcas || [];
/** A água de verdade mais perto: torneira, filtro, caixa-d'água, poço. */
function aguaPerto(sim, raio, mesmoAndar) { const j = sim.jogador; let m = null, d0 = raio; for (const o of seguro(() => sim.mundo.objetosPerto(j.x, j.z, raio, mesmoAndar ? j.k : undefined), [])) { if (!AGUA.some((x) => marcas(sim, o).includes(x))) continue; const c = sim.mundo.centro(o), d = Math.hypot(c.x - j.x, c.z - j.z) + Math.abs(o.k - j.k) * 6 + (RUIM_DE_BEBER.test(o.tipo) ? 9 : 0); if (d < d0 && seguro(() => sim.agua.em(o)?.litros, 0) > 0.05) { d0 = d; m = { o, x: c.x, z: c.z, d }; } } return m; }
/** Para que lado da tela, em palavra. */
function lado(jogo, x, z) { const j = jogo.sim.jogador, r = jogo.cena.direcao(1, 0), u = jogo.cena.direcao(0, 1), dx = x - j.x, dz = z - j.z, h = dx * r.x + dz * r.z, v = dx * u.x + dz * u.z; return t(`tela.lado.${Math.abs(h) > Math.abs(v) ? (h > 0 ? 'direita' : 'esquerda') : v > 0 ? 'cima' : 'baixo'}`); }

/** A porta que sai daqui para a rua: a mais perto. */
function portaDaRua(sim) { const j = sim.jogador, m = sim.mundo, casa = seguro(() => m.predio(j.x, j.z, j.k), null); if (!casa) return null; let q = null, d0 = 30; for (const o of seguro(() => m.objetosPerto(j.x, j.z, 30, j.k), [])) { if (o.lado === undefined || !marcas(sim, o).includes('porta')) continue; const de = m.predio(o.x, o.z, o.k), para = m.predio(o.x + [0, 1, 0, -1][o.lado], o.z + [-1, 0, 1, 0][o.lado], o.k); if ((de === casa) === (para === casa)) continue; const c = m.centro(o), d = Math.hypot(c.x - j.x, c.z - j.z); if (d < d0) { d0 = d; q = o; } } return q || escadaQueDesce(sim, casa); }
/** Num andar de cima, a saída é a escada: o topo dela, a mais perto dentro do mesmo prédio. */
function escadaQueDesce(sim, casa) { const j = sim.jogador, m = sim.mundo; if (!(j.k > 0)) return null; let q = null, d0 = 40; for (const [sx, sz] of [[0, 0], [16, 0], [-16, 0], [0, 16], [0, -16]]) for (const p of seguro(() => m.setor(j.x + sx, j.z + sz)?.pontos, [])) { if (p.tipo !== 'escada' || p.k !== j.k - 1) continue; const x = p.x + [0, 3, 0, -3][p.lado] + 0.5, z = p.z + [-3, 0, 3, 0][p.lado] + 0.5, d = Math.hypot(x - j.x, z - j.z); if (d < d0 && (m.predio(p.x, p.z, p.k) === casa || m.predio(x, z, j.k) === casa)) { d0 = d; q = { x: x - [0, 1, 0, -1][p.lado], z: z - [-1, 0, 1, 0][p.lado], k: j.k, escada: true }; } } return q; }
const pertoCom = (sim, raio, f) => { const j = sim.jogador; const dd = (o) => { const c = sim.mundo.centro(o); return Math.hypot(c.x - j.x, c.z - j.z); }; return seguro(() => sim.mundo.objetosPerto(j.x, j.z, raio, j.k), []).filter(f).sort((a, b) => dd(a) - dd(b))[0] || null; };
/** A primeira hora, na ordem. espera: lição sem pressa, que cede a vez para uma ocasião. pula(): não existe aqui. feito(): já aconteceu. */
const AULAS = [
  { id: 'andar', teclas: ['frente', 'esquerda', 'tras', 'direita'], feito: (p) => p.andou > 2.5 },
  { id: 'mochila', teclas: ['usar'], comeca: (p) => { p.bolsa = seguro(() => p.sim.mundo.objetos.get(p.sim.inicio.kit?.obj), null); }, pula: (p) => !p.bolsa, feito: (p) => !p.sim.mundo.objetos.has(p.bolsa?.id), brilha: (p) => p.bolsa },
  { id: 'celular', teclas: ['celular'], pula: (p) => !p.sim.celular?.meu(), feito: (p) => p.sim.celular.ligado },
  { id: 'torneira', teclas: ['usar'], comeca: (p) => { p.agua = aguaPerto(p.sim, 14, true); }, pula: (p) => !p.agua, feito: (p) => p.d.bebeu > 0, brilha: (p) => p.agua?.o },
  { id: 'gaveta', teclas: ['usar'], feito: (p) => p.d.abriu > 0 },
  { id: 'pegar', teclas: ['itens'], feito: (p) => p.d.pegou > 0 },
  { id: 'radio', radio: true, dura: 9 },
  { id: 'parado', pula: (p) => !p.sim.serenados.lista.some((s) => s.vivo && s.estado === 'dormente' && Math.hypot(s.x - p.sim.jogador.x, s.z - p.sim.jogador.z) < 34), feito: (p) => p.viuParado > 2, dura: 45 },
  { id: 'sair', teclas: ['usar'], pula: (p) => p.fora, feito: (p) => p.fora, brilha: (p) => portaDaRua(p.sim), segue: true, como: (h) => (h.volta.so?.escada ? 'ensino.aula.desce' : 'tela.aula.sair.como') },
  { id: 'umido', espera: true, feito: (p, h) => h.ar.estado !== 'secos' && p.t > 12, dura: 70 },
  { id: 'teto', espera: true, feito: (p) => !p.fora && p.t > 20 },
  { id: 'caminho', teclas: ['mapa'], pula: (p) => !p.sim.celular?.meu(), feito: (p) => !!p.sim.celular.destino, dura: 50 },
  { id: 'motivo', teclas: ['caderno'], feito: (p) => p.d.caderno > 0, dura: 40 },
];
/** Lições de ocasião: cada uma aparece uma vez, no dia em que a coisa está na frente da pessoa. aprende: página que entra no caderno. */
const OCASIOES = [
  { id: 'abastecer', teclas: ['usar'], quando: (p) => (p.coisa = pertoCom(p.sim, 9, (o) => marcas(p.sim, o).includes('combustivel'))), feito: (p) => p.fez.has('OlharBomba') || p.fez.has('BombearCombustivel'), brilha: (p) => p.coisa, dura: 35, aprende: 'carro_seco' },
  { id: 'forcar', teclas: ['opcoes'], quando: (p) => (p.coisa = pertoCom(p.sim, 5, (o) => p.sim.forcar?.classe(o) && p.sim.forcar.fechada(o))), feito: (p, h) => h.opcoesAbertas || h.ensino.aberto, brilha: (p) => p.coisa, dura: 25 },
  { id: 'gente', teclas: ['usar'], quando: (p, h) => h.op.some((o) => o.comando === 'Conversar'), feito: (p) => p.fez.has('Conversar'), dura: 25, aprende: 'gente' },
  { id: 'gps', teclas: ['celular'], quando: (p) => !!(p.sim.celular?.destino && p.sim.celular.meu()), feito: (p) => !p.sim.celular.destino || (p.sim.celular.ligado && p.t > 9), dura: 30, aprende: 'gps' },
  { id: 'carregar', quando: (p) => { const i = p.sim.celular?.meu(); return !!i && !i.fio && i.carga < 0.2; }, feito: (p) => !!p.sim.celular.meu()?.fio, dura: 22, aprende: 'celular' },
  { id: 'roupa', teclas: ['itens'], quando: (p, h) => h.nivel('frio') >= 1, feito: (p) => p.fez.has('Vestir'), dura: 30, aprende: 'roupa' },
  { id: 'municao', teclas: ['fabricar'], quando: (p) => p.sim.itens.todosDoJogador().some((i) => i.tipo === 'kit_recarga' || (['capsula_vazia', 'cartucho_vazio'].includes(i.tipo) && (i.qtd || 1) >= 3)), dura: 22, aprende: 'municao' },
];
/** Dica → lição que já disse a mesma coisa: quem fez a lição não ouve de novo. */
const JA_DITO = { usar: 'gaveta', abrir: 'gaveta', itens: 'pegar', umidade: 'umido', serenado_dormente: 'parado', caderno: 'motivo', porta: 'forcar', gente: 'gente', bateria: 'carregar' };
const chaveDaAula = (a) => (a.quando ? `ensino.aula.${a.id}` : `tela.aula.${a.id}`);
export class PrimeiroDia {
  constructor(tela) { this.tela = tela; this.agora = null; }
  /** Só para quem ainda não disse que sabe jogar, nos dois primeiros dias, com o ajuste Aprender jogando ligado e no modo de vida. */
  ligar(sim, solturas) {
    this.sim = sim; this.chave = `pb.lista.${sim.semente}.${sim.jogador.nome}`; const g = ler(this.chave) || {}; this.d = { abriu: 0, bebeu: 0, pegou: 0, caderno: 0, ...(g.v === 2 ? g.d : {}) }; this.feitas = g.v === 2 && Array.isArray(g.feitas) ? g.feitas : []; this.fora = false; if (ler('pb.lista.feita')) { this.esquecer(); this.tela.jogo.ajustar({ aprender: false }); } this.pedido = false; this.sabe = this.tela.jogo.ajustes.aprender === false || !!g.fora || (sim.opcoes.modo ?? 'vida') !== 'vida'; this.agora = null; this.aula = null; this.t = 0; this.andou = 0; this.antes = null; this.viuParado = 0; this.geralEm = 0; this.geral = null; this.fez = new Set();
    solturas.push(sim.eventos.em('recipiente:abriu', () => this.#mais('abriu')), sim.eventos.em('item:pegou', () => this.#mais('pegou')), sim.eventos.em('comando:feito', ({ nome }) => { this.fez.add(nome); if (BEBEU.has(nome)) this.#mais('bebeu'); if (nome === 'PegarTudo' || nome === 'Mover') this.#mais('pegou'); }));
  }
  #mais(k) { this.d[k]++; if (!this.sabe && this.d[k] < 4) this.#guardar(); }
  #guardar() { guardar(this.chave, { v: 2, d: this.d, feitas: this.feitas, fora: this.sabe }); }
  abriuCaderno() { if (this.d) this.#mais('caderno'); }
  /** "Já sei jogar": desliga daqui para a frente. Em Opções ou na pausa dá para ligar de novo. */
  largar() { this.tela.aplicarAjustes({ aprender: false }); const h = this.tela.hud; h.frase.por({ tipo: 'neutro', texto: t('ensino.desligou'), dura: 6 }, h.t); }
  /** O ajuste mudou. Ligado de novo no meio da partida, recomeça da primeira lição que falta aqui, em qualquer dia. */
  mudou(liga) { if (!this.sim) return; if (!liga) { this.sabe = true; this.pedido = false; this.#guardar(); this.#tirar(); return; } this.sabe = false; this.pedido = true; this.feitas = []; this.d = { abriu: 0, bebeu: 0, pegou: 0, caderno: 0 }; this.andou = 0; this.viuParado = 0; this.#guardar(); }
  esquecer() { try { localStorage.removeItem('pb.lista.feita'); } catch { /* nada a fazer */ } }
  #tirar() { this.aula = null; const h = this.tela.hud; h.frase.tirar('primeiro'); h.volta.so = null; }
  get ensinando() { return !!this.aula; }
  ensinou(dica) { return !this.sabe && !!this.feitas?.includes(JA_DITO[dica]); }
  /** Acabou de acordar pela primeira vez: a lição de andar vem antes do estado da casa. */
  get acordando() { return !this.sabe && this.sim?.tempo.dia <= 2 && !this.feitas.includes('andar'); }

  /** Uma vez por segundo. */
  olhar(hud) {
    const { sim } = this, j = sim.jogador; if (!sim) return; this.t++; if (this.antes) this.andou += Math.min(9, Math.hypot(j.x - this.antes.x, j.z - this.antes.z)); this.antes = { x: j.x, z: j.z }; this.fora = !seguro(() => sim.mundo.predio(j.x, j.z, j.k), null);
    if (sim.serenados.lista.some((s) => s.vivo && s.estado === 'dormente' && s.k === j.k && Math.hypot(s.x - j.x, s.z - j.z) < 22 && seguro(() => this.tela.jogo.cena.visao.ve(s.x, s.z, s.k) >= 0.3, false))) this.viuParado++;
    if (!this.sabe && hud.t > 1) { if (this.#ensinar(hud, this.pedido || sim.tempo.dia <= 2)) return; } else if (this.aula) this.#tirar(); this.#situacao(hud);
  }
  /** comeco: ainda é a primeira hora (ou a pessoa pediu para recomeçar); fora dela, só as ocasiões. */
  #ensinar(hud, comeco) {
    /* o tempo da lição só corre com ela à vista; ocasião que ficou um minuto escondida desiste e volta noutra hora */ if (this.aula && hud.frase.tem('primeiro') && hud.frase.agora?.chave !== 'primeiro') { this.t--; this.oculta = (this.oculta || 0) + 1; if (this.aula.quando && this.oculta > 60) this.#tirar(); } else this.oculta = 0;
    if (this.aula && !this.aula.quando && !comeco) this.#tirar(); if ((!this.aula && !(comeco && AULAS.some((x) => !this.feitas.includes(x.id)))) || this.aula?.espera) { const o = !hud.ensino.inteiro && OCASIOES.find((x) => !this.feitas.includes(x.id) && seguro(() => !!x.quando(this, hud), false)); if (o) { this.t = 0; this.fez.clear(); this.aula = o; hud.volta.so = o.brilha?.(this) || null; if (o.aprende) hud.ensino.aprendeu(o.aprende, true); } }
    if (!this.aula && !comeco) return false; if (this.aula) { const a = this.aula; if (a.feito?.(this, hud) || (a.dura && this.t > a.dura)) { this.feitas.push(a.id); this.#guardar(); if (a.feito?.(this, hud)) this.tela.jogo.audio?.clique?.('risco'); this.#tirar(); } }
    while (!this.aula) { const a = AULAS.find((x) => !this.feitas.includes(x.id)); if (!a) return false; this.t = 0; a.comeca?.(this); if (a.pula?.(this) || a.feito?.(this, hud)) { this.feitas.push(a.id); continue; } this.aula = a; hud.volta.so = a.brilha?.(this) || null; }
    this.#pinga();
    if (this.aula.segue) { const n = this.aula.brilha(this), so = hud.volta.so; if (!(n && so && n.escada && n.x === so.x && n.z === so.z)) hud.volta.so = n; }
    const a = this.aula, E = this.tela.entrada, v = Object.fromEntries((a.teclas || []).map((k) => [k, E.nome(k)])); if (a.id === 'torneira' && this.agua) v.nome = String(hud.nomeDo({ tipo: 'objeto', obj: this.agua.o })).toLowerCase(); if (a.radio) { hud.frase.por({ chave: 'primeiro', tipo: 'primeiro', rotulo: t('tela.radio'), texto: this.previsao(), como: '', fixo: true, dura: 1e9 }, hud.t); return true; }
    hud.frase.por({ chave: 'primeiro', tipo: 'primeiro', rotulo: '', texto: t(chaveDaAula(a), v), como: a.como ? t(a.como(hud), v) : temTexto(`${chaveDaAula(a)}.como`) ? t(`${chaveDaAula(a)}.como`, v) : '', fixo: true, dura: 1e9, botao: t('tela.aula.pular'), aoFechar: () => { this.largar(); this.tela.jogo.audio?.clique?.('fechar'); } }, hud.t); return true;
  }
  /** Enquanto a torneira é a lição, ela pinga de onde está: dá para achar de ouvido. */
  #pinga() { const o = this.aula?.id === 'torneira' && this.agua; if (!o || this.t % 2) return; seguro(() => this.tela.jogo.audio?.motor?.tocar('goteira', { x: o.x, z: o.z, k: o.o.k, taxa: 0.92 + (this.t % 5) * 0.04, vol: 1, canal: 'efeito', espera: 0.01, motivo: 'goteira', livre: true })); }
  /** O que o rádio diz do ar de hoje, lido da previsão de verdade. */
  previsao() { const { sim } = this, j = sim.jogador, u = seguro(() => sim.clima.umidadeEm(j.x, j.z, 0), 0.4), l = seguro(() => sim.clima.previsao(), []), h = sim.tempo.hora; const molha = l.find((q) => q.em <= 10 && sim.dados.climas[q.estado]?.molha); if (molha) return t('tela.ouvir.chuva', { quando: molha.em <= 3 ? t('tela.ouvir.logo') : t('tela.ouvir.hoje') }); return t(u >= 0.55 ? 'tela.ouvir.umido' : h < 16 ? 'tela.ouvir.seco' : 'tela.ouvir.noite'); }

  /* ---------- depois da primeira hora: um passo tirado da situação ---------- */
  #situacao(hud) { if (this.t % 4 && this.geral) return; const p = this.passo(hud); if (!p) return; const novo = this.geral?.id !== p.id; this.geral = p; if (novo && hud.t < this.geralEm - 215) return; if (!novo && hud.t < this.geralEm) return; this.geralEm = hud.t + 240; hud.frase.tirar('passo'); if (hud.t > 6) hud.frase.por({ chave: 'passo', tipo: 'passo', rotulo: t('tela.passo.titulo'), texto: p.texto, como: p.como || '', dura: 9, espera: 60 }, hud.t); }
  /** { id, texto, como?, onde?: { x, z } }. O caderno também mostra este. */
  passo(hud) {
    const { sim } = this, j = sim.jogador, E = this.tela.entrada, jogo = this.tela.jogo, T = (id, v, mais) => ({ id, texto: t(`tela.passo.${id}`, v), ...(temTexto(`tela.passo.${id}.como`) ? { como: t(`tela.passo.${id}.como`, v) } : {}), ...mais }); const nv = (id) => hud.nivel(id), q = hud.faixa.quem, meus = seguro(() => hud.faixa.meus(), []);
    const ferida = hud.piorFerida(); if (ferida?.sangra) return q[3] ? T('sangue', { tecla: E.nome('atalho4') }) : T('sangue_sem', { tecla: E.nome('corpo') }); if (nv('sede') >= 2) { if (meus.some((i) => hud.faixa.bebe(i))) return T('beber', { tecla: E.nome('atalho5') }); const a = aguaPerto(sim, 45); return a ? T('achar_agua', { nome: hud.nomeDo({ tipo: 'objeto', obj: a.o }).toLowerCase(), lado: lado(jogo, a.x, a.z) }, { onde: { x: a.x, z: a.z } }) : T('achar_agua_longe'); }
    if (nv('fome') >= 2) return meus.some((i) => hud.faixa.come(i)) ? T('comer', { tecla: E.nome('atalho5') }) : T('achar_comida'); if (nv('sono') >= 3) return T('dormir', { tecla: E.nome('dormir') }); const h = sim.tempo.hora; if ((h > 16.8 || h < 5) && this.fora) return T('teto'); if (!q[0]) return T('arma'); if (!q[4]) return T('estoque');
    if ((h > 16 || h < 5) && !this.fora && hud.situacao.casa?.some((c) => c.id === 'porta' && c.estado === 'aberta')) return T('porta'); if (h > 15 && !q[2]) return T('luz');
    const o = seguro(() => sim.objetivos.quadro(), []).filter((x) => !x.feito && !x.largado).sort((a, b) => !!a.opcional - !!b.opcional)[0]; if (o) { const e = (o.etapas || []).find((x) => !x.feita); return { id: `obj:${o.id}:${e?.texto || ''}`, texto: e?.texto || o.titulo, como: e ? o.titulo : '', onde: o.onde || e?.onde }; } const m = j.motivo?.texto || (typeof j.motivo === 'string' ? j.motivo : ''); if (m) return { id: 'motivo', texto: temTexto(m) ? t(m) : m }; return T(h < 16 ? 'explorar' : 'amanha');
  }
}
