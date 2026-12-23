// Encontro marcado pelo rádio: a pessoa chama, alguém responde, e os dois combinam hora e lugar. Quem responde pode estar falando a verdade, pode atrasar, ou pode ser dois esperando um.
// Dá para perguntar mais antes de aceitar, chegar cedo e olhar de longe, chegar na hora, ou não ir. O outro lado não sabe esperar para sempre: quem esperou à toa vai embora magoado, ou morre no lugar combinado.
// caso: 'firme' vem na hora | 'tarda' vem, mas demora | 'falso' são dois, e um fica escondido. Decidido quando a voz responde; reabrir o mundo não troca.
// Comandos: MarcarEncontro | PerguntarEncontro | CombinarEncontro { horas } | EntregarEncontro { ser } | NegarEncontro { ser }.
import { limitar } from '../core/contas.js';
import { t, frases } from '../core/texto.js';
import { mistura, Sorteio } from '../core/sementes.js';
const CASOS = new Set(['firme', 'tarda', 'falso']), EST = new Set(['proposta', 'marcado', 'cena']), BENS = new Set(['comida', 'agua', 'remedio']), COMO = new Set(['foi', 'morto']);
const MORADIA = /^(casa|barraco|sobrado|cortico|kitnet|apart|bloco|predio)/, doisDig = (n) => String(n).padStart(2, '0');
export const horaEscrita = (m) => { const q = ((Math.floor(m) % 1440) + 1440) % 1440, min = q % 60; return `${Math.floor(q / 60)}h${min ? doisDig(min) : ''}`; };

export class Encontro {
  constructor(d) { this.d = d; this.sim = d.sim; this.zerar(); }
  /** e: o encontro em aberto. em: minuto da última chamada. restos: o que ficou no lugar de quem esperou à toa, montado quando o jogador chega perto. */
  zerar() { this.e = null; this.em = -1e9; this.restos = []; this.rel = 0; this.n = 0; }
  get b() { return this.d.b.encontro; }
  get palco() { return this.sim.acontecimentos.palco; }
  get N() { return this.sim.npcs; }
  get agora() { return Math.floor(this.sim.tempo.minutos); }
  get radio() { return this.sim.itens.todosDoJogador().find((i) => i.tipo === 'radio_comunicador') || null; }
  /** Quem ficou de ir (o honesto, ou a isca). */
  get ser() { return this.e?.ser ? this.N.porId(this.e.ser) : null; }

  ligar() {
    const { sim, b } = this, C = sim.comandos, fala = (segundos, aoFim) => { const i = this.radio; return sim.acoes.comecar({ nome: t('improviso.fazendo.radio'), segundos, pose: 'falar', som: { tipo: 'conversa', cada: 2 }, aoFim: () => { i.carga = Math.max(0, sim.radio.carga({ item: i }) - b.gasta); aoFim(); } }); };
    const pode = () => this.d.impede() || sim.aliados.motivoRadio(), proposta = () => pode() || (this.e?.est === 'proposta' ? null : t('improviso.motivo.ninguem_no_radio')), daqui = (ser) => (!this.e || this.e.ser !== ser?.id || !this.podeEntregar(ser) ? t('improviso.motivo.nada_a_contar') : this.d.impede() || (Math.hypot(ser.x - sim.jogador.x, ser.z - sim.jogador.z) > 2.6 || ser.k !== sim.jogador.k ? t('motivo.longe') : null));
    C.registrar('MarcarEncontro', { validar: () => pode() || (this.e ? t('improviso.motivo.ja_marcado') : this.agora - this.em < b.folga_h * 60 ? t('improviso.motivo.so_chiado') : null), executar: () => fala(b.chama_s, () => this.chamar()) });
    C.registrar('PerguntarEncontro', { validar: () => proposta() || (this.e.perguntou >= 2 ? t('improviso.motivo.nao_responde_mais') : null), executar: () => fala(b.fala_s, () => { const e = this.e; if (!e) return; e.perguntou++; this.#voz(`pergunta.${e.caso}`, e.perguntou - 1); }) });
    C.registrar('CombinarEncontro', { validar: (_, { horas }) => proposta() || (b.horas.includes(horas) ? null : t('improviso.motivo.ninguem_no_radio')), executar: (_, { horas }) => fala(b.fala_s, () => this.combinar(horas)) });
    C.registrar('EntregarEncontro', { validar: (_, { ser }) => daqui(ser) || (this.coisa() ? null : t('improviso.motivo.sem_combinado', { bem: t(`sociedade.bem.${this.e.quer}`) })), executar: (_, { ser }) => this.entregar(ser) });
    C.registrar('NegarEncontro', { validar: (_, { ser }) => daqui(ser), executar: (_, { ser }) => this.negar(ser) });
    sim.interacoes.registrar((_, a) => this.#opcoes(a)); sim.eventos.em('jogador:nasceu', () => this.zerar());
    sim.eventos.em('dialogo', ({ ser, no }) => { if (no === 'inicio' && this.e?.caso === 'falso' && !this.e.abriu && (ser?.id === this.e.ser || ser?.id === this.e.par)) this.#bote(); });
  }
  #opcoes(a) {
    const e = this.e; if (a.tipo === 'ser' && e && a.ser?.id === e.ser && this.podeEntregar(a.ser)) return [{ texto: t('improviso.op.entregar_combinado', { bem: t(`sociedade.bem.${e.quer}`) }), comando: 'EntregarEncontro', args: { ser: a.ser }, prioridade: 13 }, { texto: t('improviso.op.nao_trouxe'), comando: 'NegarEncontro', args: { ser: a.ser }, prioridade: -2 }];
    const meu = a.tipo === 'item' && a.item?.tipo === 'radio_comunicador'; if (!meu && !(a.tipo === 'jogador' && e?.est === 'proposta')) return null; if (!e) return [{ texto: t('improviso.op.chamar_radio'), comando: 'MarcarEncontro', args: {}, prioridade: 6 }]; if (e.est !== 'proposta') return null;
    return [...this.b.horas.map((h, i) => ({ texto: t('improviso.op.combinar', { lugar: e.lugar, hora: horaEscrita(this.horaDe(h)) }), comando: 'CombinarEncontro', args: { horas: h }, prioridade: 13 - i })), { texto: t('improviso.op.perguntar_radio'), comando: 'PerguntarEncontro', args: {}, prioridade: 14 }];
  }
  #voz(chave, n) { const e = this.e, l = frases(`improviso.encontro.${chave}`), s = Number.isInteger(n) ? l[n % l.length] : this.d.sorte.um(l); this.sim.eventos.emitir('radio', { texto: s.replace(/\{(\w+)\}/g, (q, k) => ({ nome: e.nome.split(' ')[0], lugar: e.lugar, bairro: e.bairro, bem: t(`sociedade.bem.${e.quer}`), hora: e.hora ? horaEscrita(e.hora) : '' })[k] ?? q), voz: 'aberta', estacao: e.nome.split(' ')[0], id: 'aberta', sinal: 0.7 }); }

  // ---- combinar ----------------------------------------------------------------------------------------------------
  horaDe(horas) { return Math.ceil((this.agora + horas * 60) / 30) * 30; }
  /** Prédio com porta para a rua, carregado, longe o bastante para ser uma saída e perto o bastante para ir a pé. */
  #lugar(s) {
    const { b, palco, sim } = this, minha = this.d.casa, serve = (p) => { const q = !minha.minha(p) && palco.entradas(p).find(({ fora: f }) => f.k === 0 && palco.livre(f.x, f.z, 0)); return !!q; }; let l = palco.predios(b.de_m, b.ate_m, (p) => !MORADIA.test(p.tipo) && serve(p)); if (!l.length) l = palco.predios(b.de_m, b.ate_m, serve); if (!l.length) return null;
    const p = s.um(l), { fora } = palco.entradas(p).find(({ fora: f }) => f.k === 0 && palco.livre(f.x, f.z, 0)); return { pr: p.id, x: fora.x + 0.5, z: fora.z + 0.5, lugar: sim.mapa.nomeDoPredio(p), bairro: sim.mapa.bairro(fora.x, fora.z).nome };
  }
  chamar() {
    const { sim, b } = this, s = new Sorteio(mistura(sim.semente, 'encontro', ++this.n, sim.tempo.dia)); this.em = this.agora; const l = (sim.opcoes.npcs ?? 1) > 0 && s.chance(b.responde) ? this.#lugar(s) : null; if (!l) { this.em -= (b.folga_h - b.tenta_h) * 60; this.d.diz('improviso.encontro.chiado', 'mundo'); return; }
    let caso = s.porPeso(b.casos); if (caso === 'falso' && !(this.N.assalto.dose > 0)) caso = 'firme'; this.e = { id: `en${this.n}_${sim.tempo.dia}`, est: 'proposta', caso, ...this.palco.alguem(), ...l, quer: s.porPeso(b.quer), da: s.inteiro(0, b.da.length - 1), ate: this.agora + b.proposta_min, hora: 0, perguntou: 0, ser: null, par: null };
    this.#voz('responde'); sim.eventos.emitir('aviso', { texto: t('improviso.encontro.aviso_resposta', { nome: this.e.nome.split(' ')[0], bem: t(`sociedade.bem.${this.e.quer}`), lugar: this.e.lugar }), tipo: 'bom' });
  }
  combinar(horas) {
    const e = this.e, { sim } = this; if (e?.est !== 'proposta') return; e.est = 'marcado'; e.hora = this.horaDe(horas); this.#voz('combinado'); const v = { lugar: e.lugar, bairro: e.bairro, hora: horaEscrita(e.hora), nome: e.nome.split(' ')[0], bem: t(`sociedade.bem.${e.quer}`) };
    sim.mapa.anotar({ texto: t('improviso.encontro.nota', v), x: e.x, z: e.z, k: 0, tipo: 'pista', marca: `encontro:${e.id}` }); sim.eventos.emitir('aviso', { texto: t('improviso.encontro.aviso_marcado', v), tipo: 'caderno' }); sim.cronica.registrar(t('improviso.encontro.cronica.marquei', v), 0.15, { tipo: 'gente' });
  }

  // ---- o tempo -----------------------------------------------------------------------------------------------------
  /** Quando a pessoa chega e quando cansa de esperar. */
  prazos(e = this.e) { const { b } = this, em = e.hora + (e.caso === 'tarda' ? b.tarda_min : e.caso === 'falso' ? -b.falso_min : -b.antes_min); return { em, vai: Math.max(e.hora, em) + b.espera_min }; }
  minuto() {
    const { sim, b } = this, e = this.e, j = sim.jogador; for (const r of this.restos) if (!r.pronto) this.#montarResto(r); this.restos = this.restos.filter((r) => !r.pronto && this.agora - r.em < b.resto_dias * 1440); if (!e || !j.vivo) return;
    if (e.est === 'proposta') { if (this.agora > e.ate) { if (this.radio && !j.dormindo) this.#voz('desistiu'); this.e = null; } return; } const { em, vai } = this.prazos(), falta = e.hora - this.agora;
    if (!j.dormindo && !e.avisou && falta <= b.lembra_min && falta > 0) { e.avisou = true; this.d.diz('improviso.encontro.falta', 'corpo', { lugar: e.lugar, hora: horaEscrita(e.hora) }); }
    if (e.est === 'marcado' && this.agora >= em && this.agora <= vai) this.#chegar(vai); if (this.agora > vai && !j.dormindo && !(this.N.conversar.atual && this.N.conversar.com(this.ser))) this.acabou();
  }
  /** Põe em cena quem ficou de ir: já no lugar, se o jogador ainda não olha para lá; senão, chegando a pé de onde ele não vê. */
  #chegar(vai) {
    const e = this.e, { palco, b, sim } = this; if (palco.dist(e.x, e.z) > b.cena_m || !sim.mundo.pronto(e.x, e.z)) return; const espera = { tipo: 'espera', x: e.x, z: e.z, k: 0, ate: vai, depois: { tipo: 'sumindo' } }, fome = e.caso === 'falso' ? {} : { itens: palco.itens(b.da[e.da]) };
    const nascer = (d, x, z) => { if (palco.escondido(x, z, 0, 10)) { const g = palco.gente({ ...d, x, z, k: 0, min: 10, evento: 'encontro', conf: 0.3 }); if (g) { g.papel = { ...espera, x, z }; return g; } } const p = this.N.encontros.ponto(18, 45); const g = p && palco.gente({ ...d, x: p.x, z: p.z, k: p.k, min: 10, evento: 'encontro', conf: 0.3 }); if (g) g.papel = { tipo: 'passagem', x: Math.round(x), z: Math.round(z), depois: { ...espera, x, z } }; return g || null; };
    const g = this.ser || nascer({ nome: e.nome, sexo: e.sexo, ...fome }, e.x, e.z); if (!g) return; e.ser = g.id;
    if (e.caso === 'falso') { const q = this.#tocaia(), c = q && nascer({ ...palco.alguem() }, q.x, q.z); if (c) e.par = c.id; else if ((e.tenta = (e.tenta || 0) + 1) < 5 && palco.dist(e.x, e.z) > 25) return; /* sem canto para o segundo, vem um só */ } e.est = 'cena';
  }
  /** Canto livre a uns passos do combinado, fora da vista de quem chega. */
  #tocaia() { const e = this.e, { palco, sim } = this, s = new Sorteio(mistura(sim.semente, 'tocaia', e.id)), l = []; for (let q = 0; q < 24; q++) { const a = (q / 24) * 6.283, r = 6 + (q % 3) * 2.5, x = Math.floor(e.x + Math.sin(a) * r) + 0.5, z = Math.floor(e.z + Math.cos(a) * r) + 0.5; if (palco.livre(x, z, 0) && !sim.mundo.comodo(x, z, 0)) l.push({ x, z }); } return l.length ? s.um(l) : null; }

  passo(dt) {
    if ((this.rel -= dt) > 0) return; this.rel = 0.4; const e = this.e, { sim, b, palco } = this, j = sim.jogador; if (e?.est !== 'cena' || !j.vivo || j.dormindo) return; const g = this.ser; if (!g?.vivo) { this.#morreu(g); return; } const d = Math.hypot(g.x - j.x, g.z - j.z), vejo = (s) => s?.vivo && !!s.ia && s.k === j.k && Math.hypot(s.x - j.x, s.z - j.z) < b.nota_m && palco.aVista(s.x, s.z, s.k);
    if (e.caso === 'falso') { const c = this.N.porId(e.par); if (e.abriu) return; if (!e.viu && c?.vivo && vejo(g) && vejo(c)) { e.viu = true; this.d.diz('improviso.encontro.dois', 'medo'); sim.mente.abalar({ panico: 0.06, motivo: t('improviso.encontro.motivo.cilada') }); } if (d < b.bote_m && g.ia && palco.aVista(g.x, g.z, g.k)) this.#bote(); return; }
    if (e.saudou || d > b.fala_m || !vejo(g)) return; e.saudou = true; const { em } = this.prazos(), atraso = this.agora - Math.max(e.hora, em), jeito = e.caso === 'tarda' ? 'demorei' : this.agora <= e.hora ? 'cedo' : atraso <= b.tolera_min ? 'na_hora' : 'tarde'; this.N.fala.dizer(g, this.#frase(jeito)); g.conheceu ??= this.agora; if (jeito === 'tarde') g.op.conf = limitar(g.op.conf - b.atraso_conf, -1, 1);
  }
  #frase(q) { const e = this.e; return this.d.sorte.um(frases(`improviso.encontro.${q}`)).replace(/\{(\w+)\}/g, (s, k) => ({ bem: t(`sociedade.bem.${e.quer}`), nome: e.nome.split(' ')[0] })[k] ?? s); }

  // ---- frente a frente ---------------------------------------------------------------------------------------------
  podeEntregar(s) { const e = this.e; return e?.est === 'cena' && e.caso !== 'falso' && !!s?.vivo && s.id === e.ser && !e.saiu && !this.N.hostil(s); }
  /** A coisa combinada mais barata que eu carrego: ninguém dá o melhor sem querer. */
  coisa() { const e = this.e; return e ? this.N.assalto.doBem(e.quer).sort((a, b) => this.sim.escambo.valor(a) - this.sim.escambo.valor(b))[0] || null : null; }
  entregar(s) {
    const { sim, b } = this, e = this.e, i = this.coisa(); if (!i) return null; const I = sim.itens, um = i.qtd > 1 && !i.liquido ? I.separar(i, 1) : (I.tirar(i), i); I.mexeu(); s.bolsos.itens.push(um); s.pose = { acao: 'mexer', t: 0, dur: 1.2 };
    const nomes = []; for (const [tipo, n] of b.da[e.da]) { const k = s.bolsos.itens.findIndex((q) => q.tipo === tipo); const l = k >= 0 ? s.bolsos.itens.splice(k, 1)[0] : I.criar(tipo, { qtd: n }); nomes.push(I.nome(l).toLowerCase()); I.dar(l); }
    this.N.lembrar(s, 'pagou'); s.op.conf = Math.max(s.op.conf, b.conf_depois); s.conheceu ??= this.agora; sim.mente.aliviar({ solidao: b.alivio, tristeza: b.alivio / 2 }); this.N.fala.dizer(s, this.#frase('trocou')); sim.eventos.emitir('aviso', { texto: t('improviso.encontro.aviso_trocou', { nome: s.apelido, itens: nomes.join(', ') }), tipo: 'bom' });
    sim.cronica.registrar(t('improviso.encontro.cronica.trocou', { nome: s.apelido, lugar: e.lugar }), 0.35, { tipo: 'gente' }); this.#despedir(s, b.fica_min); return { deu: um.tipo, recebeu: b.da[e.da].map(([tipo]) => tipo) };
  }
  /** Foi e não levou nada. Uns viram as costas; uns dão assim mesmo, porque já andaram até ali. */
  negar(s) {
    const { sim, b } = this, e = this.e, bom = (s.tracos.bondade ?? 0.5) > b.bondade; if (bom) { const [tipo, n] = b.da[e.da][0], k = s.bolsos.itens.findIndex((q) => q.tipo === tipo), l = k >= 0 ? s.bolsos.itens.splice(k, 1)[0] : sim.itens.criar(tipo, { qtd: n }); sim.itens.dar(l); } this.N.fala.dizer(s, this.#frase(bom ? 'nega_bom' : 'nega')); if (!bom) this.N.lembrar(s, 'mentiu');
    sim.mente.abalar({ culpa: bom ? b.culpa * 1.5 : b.culpa, motivo: t('improviso.encontro.motivo.nao_levei') }); sim.cronica.registrar(t(`improviso.encontro.cronica.${bom ? 'deu_assim' : 'sem_nada'}`, { nome: s.apelido }), 0.25, { tipo: 'gente' }); this.#despedir(s, 1); return { bom };
  }
  #despedir(s, min) { this.e = null; if (s.segue || s.morador) return; s.papel = { tipo: 'espera', x: s.x, z: s.z, k: s.k, ate: this.agora + min, depois: { tipo: 'sumindo' } }; if (s.ia) s.ia.meta = null; }
  /** Os dois aparecem. A partir daqui é assalto como outro qualquer: dá para entregar, correr, encarar ou se render. */
  #bote() {
    const e = this.e, l = [this.ser, this.N.porId(e.par)].filter((s) => s?.vivo && s.ia); if (!l.length) return; e.abriu = true; const c = this.N.assalto.abrirCaso(l, { quer: e.quer, x: e.x, z: e.z }); this.N.assalto.fase(c, 'exige'); this.N.fala.dizer(l[0], this.#frase('bote'), { alto: true }); this.sim.eventos.emitir('ameaca', { quem: l[0], dist: 5 }); this.sim.mente.abalar({ panico: e.viu ? 0.12 : 0.3, motivo: t('improviso.encontro.motivo.cilada') });
    this.sim.cronica.registrar(t('improviso.encontro.cronica.cilada', { nome: e.nome.split(' ')[0], lugar: e.lugar }), 0.45, { tipo: 'gente' }); this.e = null;
  }
  #morreu(g) { const e = this.e; this.e = null; if (e.caso === 'falso' || !g) return; this.sim.mente.abalar({ tristeza: 0.1, culpa: this.b.culpa, motivo: t('improviso.encontro.motivo.morreu') }); this.sim.cronica.registrar(t('improviso.encontro.cronica.morreu', { nome: e.nome.split(' ')[0], lugar: e.lugar }), 0.35, { tipo: 'gente' }); }

  // ---- quem esperou à toa --------------------------------------------------------------------------------------------
  acabou() {
    const e = this.e, { sim, b } = this, g = this.ser; this.e = null; const tem = this.radio && !sim.aliados.motivoRadio(), voz = (q) => { this.e = e; if (tem) this.#voz(q); this.e = null; }; if (e.caso === 'falso') { voz('esperto'); return; } if (e.saudou) return; // conversou e não resolveu: a pessoa só vai embora
    const s = new Sorteio(mistura(sim.semente, 'esperou', e.id)), noite = sim.tempo.hora < 6 || sim.tempo.hora > 18.5, p = sim.opcoes.populacao === 0 ? 0 : b.morre + (noite ? b.morre_noite : 0); let como = s.chance(p) ? 'morto' : 'foi'; if (g?.ia) { if (this.palco.escondido(g.x, g.z, g.k, 10)) this.N.tirarDoMundo(g); else como = 'foi'; }
    voz(como === 'morto' ? 'cortou' : 'esperei'); this.restos.push({ x: e.x, z: e.z, nome: e.nome, sexo: e.sexo, da: e.da, como, deixa: como === 'morto' || s.chance(b.deixa), n: s.inteiro(0, 20), em: this.agora, hora: e.hora }); if (this.restos.length > 6) this.restos.shift();
    sim.mente.abalar({ culpa: como === 'morto' ? b.culpa * 2 : b.culpa, motivo: t('improviso.encontro.motivo.nao_fui') }); sim.cronica.registrar(t('improviso.encontro.cronica.nao_fui', { nome: e.nome.split(' ')[0], lugar: e.lugar }), 0.3, { tipo: 'gente' });
  }
  /** O lugar combinado, visto depois: recado e pegada de quem foi embora, ou a pessoa, ainda ali, de outro jeito. */
  #montarResto(r) {
    const { palco, sim, b } = this; if (palco.dist(r.x, r.z) > b.cena_m || !sim.mundo.pronto(r.x, r.z) || !palco.escondido(r.x, r.z, 0, 12)) return; r.pronto = true; palco.bilhete(`improviso.encontro.bilhete.${r.como}`, r.x, r.z, 0, { n: r.n }); if (r.deixa) palco.porPerto('mochila_largada', r.x, r.z, 0, 0, { itens: palco.itens(b.da[r.da]) });
    if (r.como === 'morto') { palco.sangue(r.x, r.z, 0, 4); sim.acontecimentos.virar({ nome: r.nome, apelido: r.nome.split(' ')[0], sexo: r.sexo, x: r.x, z: r.z, k: 0 }); sim.acontecimentos.vigiar({ frase: 'improviso.encontro.achei_morto', x: r.x, z: r.z, k: 0, r: 9 }); } else { palco.pegadas(r.x, r.z, r.x + 7, r.z + 6, 0, r.hora + b.espera_min); sim.acontecimentos.vigiar({ frase: 'improviso.encontro.achei_recado', x: r.x, z: r.z, k: 0, r: 6 }); }
  }

  // ---- salvar --------------------------------------------------------------------------------------------------------
  salvar() { return { e: this.e, em: this.em, n: this.n, restos: this.restos }; }
  carregar(d) {
    this.zerar(); if (!d || typeof d !== 'object') return; const f = Number.isFinite, txt = (v) => typeof v === 'string' && v.length > 0 && v.length < 120, da = (v) => Number.isInteger(v) && v >= 0 && v < this.b.da.length; if (f(d.em)) this.em = d.em; if (Number.isInteger(d.n) && d.n >= 0) this.n = d.n;
    const e = d.e; if (e && typeof e === 'object' && txt(e.id) && CASOS.has(e.caso) && EST.has(e.est) && BENS.has(e.quer) && txt(e.nome) && txt(e.lugar) && f(e.x) && f(e.z) && f(e.ate) && f(e.hora) && da(e.da)) this.e = { id: e.id, est: e.est, caso: e.caso, nome: e.nome, sexo: e.sexo === 'f' ? 'f' : 'm', pr: e.pr, x: e.x, z: e.z, lugar: e.lugar, bairro: txt(e.bairro) ? e.bairro : '', quer: e.quer, da: e.da, ate: e.ate, hora: e.hora, perguntou: f(e.perguntou) ? e.perguntou : 0, ser: txt(e.ser) ? e.ser : null, par: txt(e.par) ? e.par : null, avisou: !!e.avisou, viu: !!e.viu, saudou: !!e.saudou };
    for (const r of (Array.isArray(d.restos) ? d.restos : []).slice(0, 6)) if (r && f(r.x) && f(r.z) && txt(r.nome) && COMO.has(r.como) && f(r.em) && f(r.hora) && da(r.da)) this.restos.push({ x: r.x, z: r.z, nome: r.nome, sexo: r.sexo === 'f' ? 'f' : 'm', da: r.da, como: r.como, deixa: !!r.deixa, n: Number.isInteger(r.n) ? r.n : 0, em: r.em, hora: r.hora });
  }
}
