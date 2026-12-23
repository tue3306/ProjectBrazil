// "Como abrir", "Como resolver" e "Como fazer". O cartão aparece sozinho quando a pessoa trava: tentou e o jogo recusou, ou parou na frente de uma coisa fechada.
// Na primeira vez vem inteiro; depois é uma linha, que abre com a tecla de opções. Some ao se afastar, ao resolver ou quando o perigo chega. Nunca pausa.
// O que ele diz está em data/ensino.json e em sim/como_abrir.js; aqui só se decide a hora.
import { t, frases } from '../core/texto.js';
import { el, trocar, tocar, marcar, miniaturaDe } from './pecas.js';
import { montar, itensDaFrase } from './ensino_receita.js';
import { folhaDoEnsino, tiraDoEnsino } from './ensino_folha.js';
import { situacao } from '../actors/veiculos_frota.js';

const CHAVE = 'pb.ensino', CALMAS = new Set(['andando', 'corpo', 'casa', 'dirigindo']), LONGE = 3.3, LINHAS = 5, ditos = new Set(), seguro = (fn, v) => { try { return fn() ?? v; } catch (e) { if (!ditos.has(e.message)) { ditos.add(e.message); console.error('Cartão de ajuda:', e); } return v; } };
const ler = () => { try { const v = JSON.parse(localStorage.getItem(CHAVE)); return v?.v === 1 && v.vistos ? v.vistos : {}; } catch { return {}; } };
const guardar = (vistos) => { try { localStorage.setItem(CHAVE, JSON.stringify({ v: 1, vistos })); } catch { /* vale só agora */ } };
/** Recusas que falam da mesma coisa em várias áreas: o que falta vem escrito dentro da própria frase. */
const COM_NOME = ['oficio.motivo.falta_ferramenta', 'oficio.motivo.falta', 'base.motivo.falta_ferramenta', 'base.motivo.falta', 'veiculos.motivo.falta_ferramenta', 'veiculos.motivo.falta_material', 'veiculos.motivo.falta_material_n', 'veiculos.motivo.falta_peca'];
/** Recusas que não travam ninguém: passam sozinhas. */
const PASSA = ['motivo.longe', 'motivo.ocupado', 'portas.motivo.sem_folego', 'portas.motivo.ja_tem_carga'];
const molde = (frase) => new RegExp(`^${frase.split(/\{[^}]+\}/).map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(.+?)')}$`);

export class Ensino {
  constructor(hud) { this.hud = hud; this.tela = hud.tela; this.jogo = hud.jogo; this.no = el('section.hud-ensino', { hidden: true, role: 'status', 'aria-live': 'polite' }); this.agora = null; this.vistos = ler(); this.t = 0; }
  get ligado() { return this.jogo.ajustes.aprender !== false; }
  /** Aberto inteiro: a frase do canto espera, para a pessoa ler uma coisa de cada vez. */
  get inteiro() { return !this.no.hidden && !!this.agora?.inteiro; }
  get aberto() { return !this.no.hidden; }

  ligar(sim, solturas) {
    this.sim = sim; this.fechar(true); this.vistos = ler(); this.parado = { id: null, s: 0, x: 0, z: 0 }; this.calado = null; this.#lerMotivos(); const em = (n, f) => solturas.push(sim.eventos.em(n, (d) => seguro(() => f(d), null))), eu = sim.jogador;
    em('comando:feito', ({ nome, args }) => { if (nome === 'OlharFechadura') this.abrir(this.#daPorta(args.obj), { tipo: 'objeto', obj: args.obj }); else if (nome === 'Ligar' && args.obj && args.obj.ligado && !seguro(() => sim.energia.temEnergia(args.obj.x, args.obj.z, args.obj.k), true)) this.travou('luz', { tipo: 'objeto', obj: args.obj }); });
    em('veiculo:partida', ({ veiculo, pegou, motivo }) => { if (!pegou && veiculo === sim.veiculos.meu) this.travou(this.#assunto((a) => a.partida?.includes(motivo)), { tipo: 'veiculo', veiculo }); });
    em('item:pegou', ({ item }) => { const id = item && this.#assunto((a) => a.ganha?.includes(item.tipo)); if (id && !this.vistos[id]) this.travou(id, null); });
    em('erro_golpe', ({ de, motivo }) => { if (de === eu && motivo === 'travou') this.aprendeu('arma_travada'); }); em('agarrou', ({ alvo }) => { if (alvo === eu) this.aprendeu('agarrado'); }); em('cordao:fase', ({ n }) => { if (n === 1 && !this.vistos.cordao) this.travou('cordao', null); });
    em('porta:abriu', ({ obj }) => { if (obj && obj === this.agora?.alvo?.obj) this.fechar(true); });
  }
  #assunto(f) { return Object.entries(this.sim.dados.ensino.assuntos).find(([, a]) => f(a))?.[0] || null; }
  #daPorta(o) { const c = this.sim.forcar?.classe(o); return c ? this.#assunto((a) => a.classes?.includes(c)) : null; }
  /** Frase de recusa → assunto. Feito uma vez por partida, com os textos do idioma escolhido. */
  #lerMotivos() {
    const E = this.sim.dados.ensino, por = (chave, d) => { for (const f of frases(chave)) this.motivos.push({ re: molde(f), ...d }); }; this.motivos = []; this.passa = PASSA.flatMap((k) => frases(k).map(molde));
    for (const [id, a] of Object.entries(E.assuntos)) for (const k of a.motivos || []) por(k, { id, marca: a.marca }); for (const [k, pedidos] of Object.entries(E.faltas)) por(k, { id: 'falta', pedidos }); for (const k of COM_NOME) por(k, { id: 'falta', nomes: true });
  }

  /* ---------- quando aparece ---------- */
  /** Uma recusa apareceu na tela. */
  recusou(frase) {
    if (!this.sim || !this.ligado || !frase || this.passa.some((r) => r.test(frase))) return; const alvo = this.hud.alvo, o = alvo?.obj; if (o && this.sim.forcar?.classe(o) && this.sim.forcar.fechada(o)) return this.travou(this.#daPorta(o), alvo);
    const marcas = o ? this.sim.dados.moveis[o.tipo]?.marcas || [] : []; const peso = (m) => (m.marca ? 0 : m.pedidos ? 1 : m.nomes ? 3 : 2); let achou = null; /* a recusa mais precisa ganha: "Falta a chave" antes de "Falta {o}" */ for (const m of this.motivos) { if ((achou && peso(achou) <= peso(m)) || (m.marca && !m.marca.some((x) => marcas.includes(x)))) continue; const r = m.re.exec(frase); if (r) achou = { ...m, resto: r[1] }; } if (!achou) return;
    const pedidos = achou.nomes ? itensDaFrase(this.sim.dados, achou.resto) : achou.pedidos; if (achou.id === 'falta' && !pedidos?.length) return; const meu = this.sim.veiculos.meu; this.travou(achou.id, alvo || (meu ? { tipo: 'veiculo', veiculo: meu } : null), { pedidos });
  }
  /** Apertou usar com a porta trancada na frente. O que a tecla faz (espiar, procurar a chave) não abre: o cartão diz o que abre. */
  apertou(alvo) { const o = alvo?.obj; if (this.sim && this.ligado && o && this.#preso('porta', alvo) && !String(this.hud.principal()?.comando).startsWith('Forcar_')) this.travou(this.#daPorta(o), alvo); }
  /** Travou num assunto: inteiro na primeira vez, uma linha nas outras; insistir com a linha na tela abre inteiro. */
  travou(id, alvo, mais = {}) {
    if (!id || !this.ligado || !this.sim) return; const a = this.sim.dados.ensino.assuntos[id], mesmo = this.agora?.id === id && this.#mesmoAlvo(alvo); if (!a) return; if (a.mudo) return this.aprendeu(id);
    if (mesmo) { if (!this.agora.inteiro && this.t - this.agora.desde > 1.2) this.#inteiro(); this.agora.ate = this.t + 16; return; } this.#por(id, alvo, { ...mais, inteiro: !this.vistos[id] || !!this.vistos[id].curto });
  }
  /** Pedido da pessoa ("Como se abre?"): inteiro sempre, com o tutorial ligado ou não. */
  abrir(id, alvo, mais = {}) { if (id && this.sim) this.#por(id, alvo, { ...mais, inteiro: true, pedido: true }); }
  /** A tela já ensinou de outro jeito: só fica no caderno. curto: foi uma lição de uma frase, então o cartão ainda aparece inteiro na primeira vez. */
  aprendeu(id, curto = false) { const v = this.vistos[id]; if (!this.sim || (v && (curto || !v.curto))) return; this.vistos[id] = { dia: v?.dia ?? this.sim.tempo.dia, em: Date.now(), ...(curto ? { curto: true } : {}) }; guardar(this.vistos); }
  #mesmoAlvo(b) { const a = this.agora?.alvo; return (a?.obj || a?.veiculo || null) === (b?.obj || b?.veiculo || null); }
  #por(id, alvo, d) { const j = this.sim.jogador, cs = this.sim.dados.ensino.assuntos[id]; if (!cs) return; this.agora = { id, alvo: alvo?.obj || alvo?.veiculo ? alvo : null, pedidos: d.pedidos || null, inteiro: !!d.inteiro, pedido: !!d.pedido, todas: !!d.pedido, desde: this.t, ate: this.t + (cs.parado && alvo ? 1e9 : 16), x: j.x, z: j.z, lido: 0 }; this.cara = ''; this.#pintar(); if (this.agora?.inteiro && !this.no.hidden) tocar('papel'); }
  #inteiro() { this.agora.inteiro = true; this.agora.ate = Math.max(this.agora.ate, this.t + 16); this.cara = ''; tocar('papel'); this.#pintar(); }
  /** Fecha. Devolve true se havia cartão. Fechado na mão, não volta sozinho enquanto a pessoa não sair dali. */
  fechar(quieto = false) { const a = this.agora; if (!a) return false; if (!quieto) { this.calado = a.alvo?.obj || a.alvo?.veiculo || a.id; tocar('fechar'); } this.agora = null; this.cara = ''; this.no.hidden = true; return true; }
  recomecar() { this.vistos = {}; try { localStorage.removeItem(CHAVE); } catch { /* nada a fazer */ } this.fechar(true); }

  /* ---------- parado na frente ---------- */
  /** A coisa ainda está travada? Responde para cada valor de "parado" em data/ensino.json. */
  #preso(qual, a) {
    const { sim } = this, o = a?.obj, v = a?.veiculo, D = o && sim.dados.moveis[o.tipo], marca = (m) => !!D?.marcas?.includes(m), agua = () => seguro(() => sim.agua.em(o), null);
    switch (qual) {
      case 'porta': return !!o && !!sim.forcar?.classe(o) && sim.forcar.fechada(o); case 'pregada': return marca('janela') && !!o.tabuas && !o.quebrada; case 'movel': return !!D?.recipiente && !!o.trancada && !sim.portas.temChave(o); case 'bomba': return marca('combustivel');
      case 'torneira': return marca('agua') && !((agua()?.litros ?? 0) > 0.05); case 'suja': { const q = !!o && ['agua', 'agua_poco', 'agua_bica', 'reservatorio'].some(marca) && agua(); return !!q && q.litros > 0.05 && !q.tratada && (q.turva > 0.45 || q.contaminada || q.quimica > 0.2); }
      case 'luz': return !!o && !!o.ligado && !seguro(() => sim.energia.temEnergia(o.x, o.z, o.k), true); case 'carro': return !!v && !!v.trancado && sim.comandos.motivo('EntrarVeiculo', { veiculo: v }) === t('veiculos.motivo.trancado'); case 'pneu': return !!v && ['roda', 'pneu'].includes(seguro(() => situacao(sim.veiculos, v)?.falta[0], ''));
    } return false;
  }
  #olhar(dt) {
    const { hud, sim } = this, j = sim.jogador, a = hud.alvo, id = a?.obj || a?.veiculo || null, p = this.parado, andou = Math.hypot(j.x - p.x, j.z - p.z) > 0.25; if (this.calado && this.calado !== id && typeof this.calado === 'object') this.calado = null;
    if (!id || id !== p.id || andou || sim.acoes.atual || hud.opcoesAbertas) { this.parado = { id, s: 0, x: j.x, z: j.z }; return; } p.s += dt; if (p.s < sim.dados.ensino.parado_s || p.disse) return; p.disse = true; if (this.calado === id || (this.agora && this.#mesmoAlvo(a))) return;
    const qual = Object.entries(sim.dados.ensino.assuntos).find(([, x]) => x.parado && x.parado !== 'luz' && (!x.classes || x.classes.includes(sim.forcar?.classe(a.obj))) && this.#preso(x.parado, a)); if (qual) this.travou(qual[0], a);
  }

  /* ---------- quadro ---------- */
  quadro(dt) {
    const { sim, hud } = this; if (!sim) return; this.t += dt; const j = sim.jogador, tela = this.tela, coberto = !!tela.painel || !!tela.pagina, calmo = CALMAS.has(hud.sit) && !j.agarrado && !j.dormindo && j.vivo; if (!coberto && calmo && this.ligado) this.#olhar(dt); const a = this.agora; if (!a) return;
    if (!calmo) return void this.fechar(true); if (coberto || sim.acoes.atual) { if (!this.no.hidden) this.no.hidden = true; a.ate = Math.max(a.ate, this.t + 6); if (sim.acoes.atual && !a.pedido && a.lido > 1.5) a.inteiro = false; this.cara = ''; return; }
    const D = sim.dados.ensino.assuntos[a.id], c = a.alvo && seguro(() => (a.alvo.obj ? sim.mundo.centro(a.alvo.obj) : sim.veiculos.meu === a.alvo.veiculo ? j : sim.veiculos.pontoPerto(a.alvo.veiculo, j.x, j.z)), null), longe = c ? Math.hypot(c.x - j.x, c.z - j.z) > LONGE : Math.hypot(a.x - j.x, a.z - j.z) > 6; if (longe || this.t > a.ate || (a.alvo?.obj && !sim.mundo.objetos.has(a.alvo.obj.id)) || (D.parado && a.alvo && !this.#preso(D.parado, a.alvo))) return void this.fechar(true);
    if (hud.opcoesAbertas && !(a.inteiro && a.todas) && (!a.alvo || hud.menuAlvo?.obj === a.alvo.obj)) { a.todas = true; this.#inteiro(); } if (a.inteiro) { a.lido += dt; if (a.lido > 1.5) this.aprendeu(a.id); } if ((this.tPinta = (this.tPinta || 0) - dt) <= 0) { this.tPinta = 0.4; this.#pintar(); }
  }
  /** As teclas que fazem a linha dali mesmo: E quando é a ação principal; senão a lista e o número dela. */
  #teclas(l) {
    const E = this.tela.entrada, { hud } = this; if (l.op && l.da) { if (hud.principal()?.comando === l.comando) return [E.nome('usar')]; const n = hud.op.findIndex((q) => q.comando === l.comando); if (n < 0) return hud.alvo ? null : [E.nome('opcoes')]; /* dentro do carro a lista abre com a mesma tecla */ const cabe = hud.op.length + 1 > 6 ? 5 : 6; return E.usandoPad || n >= cabe ? [E.nome('opcoes')] : [E.nome('opcoes'), String(n + 1)]; } return l.tecla && !l.falta ? [E.nome(l.tecla)].filter(Boolean) : null;
  }
  #pintar() {
    const a = this.agora; if (!a) return; const E = this.tela.entrada, nome = a.alvo ? this.hud.nomeDo(a.alvo) : ''; const r = seguro(() => montar(this.jogo, a.id, { alvo: a.alvo, nome, pedidos: a.pedidos, nomeTecla: (k) => E.nome(k) }), null); if (!r) return void this.fechar(true);
    const cara = JSON.stringify([a.inteiro, a.todas, r.titulo, r.curto, r.saida, E.usandoPad, r.linhas.map((l) => [l.id, l.sub, l.foto, l.tem, l.da, l.tempo, this.#teclas(l)])]); this.no.hidden = false; if (cara === this.cara) return; const novo = !this.cara; this.cara = cara; marcar(this.no, 'curta', !a.inteiro); const foto = !a.inteiro && r.linhas.find((l) => l.foto)?.foto;
    if (a.inteiro) trocar(this.no, folhaDoEnsino(r, { teclas: (l) => this.#teclas(l), maximo: a.todas ? 99 : document.documentElement.dataset.larg === 'p' ? LINHAS - 1 : LINHAS, teclaMais: E.nome('opcoes'), aoMais: () => { a.todas = true; this.#pintar(); }, aoFazer: (l) => { this.hud.fecharOpcoes(); this.tela.escolherOpcao(l.op, a.alvo); } }), el('button.ens-fecha', { type: 'button', onclick: () => this.fechar(), 'aria-label': t('ensino.encolher') }, '×')); else trocar(this.no, foto && miniaturaDe(foto), tiraDoEnsino(r, E.nome('opcoes'), () => this.#inteiro())); if (novo) { this.no.classList.remove('entra'); void this.no.offsetWidth; this.no.classList.add('entra'); }
  }

  /* ---------- caderno ---------- */
  /** O que já apareceu, do mais novo para o mais antigo: { id, titulo, grupo, dia, receita }. */
  paginas() { return Object.entries(this.vistos).filter(([id]) => this.sim?.dados.ensino.assuntos[id]).sort((a, b) => (b[1].em || 0) - (a[1].em || 0)).map(([id, v]) => { const r = montar(this.jogo, id, { nomeTecla: (k) => this.tela.entrada.nome(k) }); return { id, titulo: r.titulo, grupo: r.grupo, dia: v.dia, receita: r }; }); }
}
