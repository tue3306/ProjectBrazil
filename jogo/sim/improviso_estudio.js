// O estúdio de onde vinha o jornal. No quarto dia a moça da televisão diz no ar onde está. Quem vai até lá a tempo ainda a encontra; quem demora encontra a cadeira ocupada.
// A câmera continua funcionando. Com luz (da rua ou de gerador), a pessoa senta e fala: chama gente, conta o que aprendeu ou lê os nomes da portaria. Quem ouve vem nos dias seguintes, e nem todos vêm pelo mesmo motivo.
// Comando: EntrarNoAr { obj, msg: 'chamar' | 'avisar' | 'nomes' }. capitulo(dia) → a chave do capítulo que passa na televisão, conforme o que aconteceu aqui.
import { limitar, anguloPara } from '../core/contas.js';
import { t, frases } from '../core/texto.js';
import { mistura, Sorteio } from '../core/sementes.js';
import { mudar, deitar } from '../actors/serenado_mente.js';
const DX = [0, 1, 0, -1], DZ = [1, 0, -1, 0], MSG = ['chamar', 'avisar', 'nomes'], TIPOS = new Set(['gente', 'bando', 'mordido', 'nome', 'nome_morto']), EST = new Set(['la', 'comigo', 'foi', 'virou']);
export const REGINA = 'Regina Salgueiro', ADILSON = 'Adilson Prates';

export class Estudio {
  constructor(d) { this.d = d; this.sim = d.sim; this.zerar(); }
  /** e: o lugar e quem está nele. ar: a última transmissão { msg, em, com }. vem: visitas marcadas. viram: gente que me conhece da tela. bando: os dois que vieram pelo endereço. */
  zerar() { this.e = null; this.ar = null; this.vem = []; this.viram = []; this.bando = null; this.lidos = []; this.disse = {}; this.rel = 0; this.monitorAte = 0; this.vistos = new Map(); }
  get b() { return this.d.b.estudio; }
  get palco() { return this.sim.acontecimentos.palco; }
  get N() { return this.sim.npcs; }
  get agora() { return Math.floor(this.sim.tempo.minutos); }
  /** Quando o câmera foi ver a porta, e quando ela não estava mais viva. */
  get porta() { return (this.b.porta_dia - 1) * 1440 + this.b.porta_h * 60; }
  get fim() { return (this.b.fim_dia - 1) * 1440 + this.b.fim_h * 60; }

  ligar() {
    const { sim } = this, C = sim.comandos; sim.eventos.em('jogador:nasceu', () => this.zerar());
    C.registrar('EntrarNoAr', { validar: (_, { obj, msg }) => this.motivo(obj, msg), executar: (_, { obj, msg }) => { sim.jogador.ang = anguloPara(obj.x + 0.5 - sim.jogador.x, obj.z + 0.5 - sim.jogador.z); return sim.acoes.comecar({ nome: t('improviso.fazendo.no_ar'), segundos: this.b.fala_s, pose: 'falar', alvo: obj, som: { tipo: 'conversa', cada: 2.5 }, aoFim: () => this.noAr(msg, obj) }); } });
    sim.interacoes.registrar((_, a) => (a.tipo !== 'objeto' || a.obj?.tipo !== 'camera_estudio' ? null : MSG.filter((m) => m !== 'nomes' || this.#faltam().length).map((msg, i) => ({ texto: t(`improviso.op.no_ar_${msg}`), comando: 'EntrarNoAr', args: { obj: a.obj, msg }, prioridade: 12 - i }))));
    sim.eventos.em('dialogo', ({ ser, no }) => { if (no === 'inicio' && ser) this.#conversa(ser); });
    sim.eventos.em('comando:feito', ({ nome, args }) => { if (nome === 'Convidar' && args?.ser?.id && args.ser.id === this.e?.regina) this.#salva(); });
  }
  motivo(obj, msg) {
    if (obj?.tipo !== 'camera_estudio' || !MSG.includes(msg)) return t('improviso.motivo.nada_a_contar'); const m = this.d.impede(); if (m) return m; if (!this.d.alcanca(obj)) return t('motivo.longe'); if (obj.quebrada) return t('motivo.quebrada'); if (!this.monitor(obj)) return t('improviso.motivo.sem_luz_estudio');
    if (this.ar && this.agora - this.ar.em < this.b.folga_h * 60) return t('improviso.motivo.ja_falei'); if (msg === 'nomes' && !this.#faltam().length) return t('improviso.motivo.nada_a_contar'); return null;
  }
  /** A televisão do estúdio, acesa: sem ela não há como saber se a câmera está mandando imagem. */
  monitor(o) { const m = this.sim.mundo, sala = m.comodo(o.x, o.z, o.k)?.id; for (const q of this.sim.energia.telas) if (q.k === o.k && Math.hypot(q.x - o.x, q.z - o.z) < 8 && m.comodo(q.x, q.z, q.k)?.id === sala && this.d.televisao.acesa(q)) return q; return null; }

  // ---- o que passa na televisão ------------------------------------------------------------------------------------
  capitulo(dia) {
    const e = this.e, b = this.b, base = `improviso.tv.d${dia}`; if (!e || dia < b.porta_dia) return base; const fora = e.est === 'comigo' || e.est === 'foi'; if (dia === b.porta_dia) return fora ? 'improviso.tv.d5_outro' : base; if (dia <= b.fim_dia || !(fora || e.regMorta)) return base; return e.camMorto ? 'improviso.tv.d7_vazio' : 'improviso.tv.d7_outro';
  }
  /** A gravação da própria pessoa, que fica rodando nas telas por uns dias. */
  fita(m = this.sim.tempo.minutos) { if (!this.ar || m - this.ar.em > this.b.fita_h * 60) return null; const l = frases(`improviso.estudio.fita.${this.ar.msg}`), i = Math.floor(m / 9) % l.length; return { id: `fita:${i}`, texto: l[i], fita: true }; }

  /** Na televisão do próprio estúdio, entre um capítulo e outro, o que se vê é esta sala. */
  naTela(o) { const e = this.e; if (e?.montado !== 'pronto' || Math.hypot(o.x + 0.5 - e.cam.x, o.z + 0.5 - e.cam.z) > 4) return null; const g = e.regina && this.N.porId(e.regina), z = e.regZ && this.sim.serenados.porId(e.regZ), q = g?.vivo && g.ia && Math.hypot(g.x - e.cad.x, g.z - e.cad.z) < 4 ? 'viva' : z?.vivo && Math.hypot(z.x - e.cad.x, z.z - e.cad.z) < 1 ? 'virou' : 'vazia'; return { id: `aqui:${q}`, texto: t(`improviso.estudio.na_tela.${q}`) }; }

  // ---- achar o lugar -----------------------------------------------------------------------------------------------
  escolher() {
    if (this.e) return this.e; const { sim, b, palco } = this, casa = this.d.casa, A = sim.acontecimentos, serve = (p) => p.estado !== 'habitada' && !p.grupo && !casa.minha(p) && !A.usado(p.id) && p.id !== this.d.televisao.ponto?.pr && palco.entradas(p).some(({ fora: f }) => f.k === 0); let l = []; for (const tipos of b.lugares) { l = palco.predios(b.de_m, b.ate_m, (p) => (tipos.length ? tipos.includes(p.tipo) : !b.nunca.includes(p.tipo)) && serve(p) && !!this.#planta(p)); if (l.length) break; }
    if (!l.length) return null; const p = new Sorteio(mistura(sim.semente, 'estudio')).um(l), f = palco.entradas(p).find(({ fora: q }) => q.k === 0).fora; A.usar(p.id); return (this.e = { pr: p.id, x: f.x + 0.5, z: f.z + 0.5, nome: `${sim.mapa.nomeDoPredio(p)}, ${sim.mapa.bairro(f.x, f.z).nome}`, montado: '', est: 'la', regina: null, adilson: null, cam: null, cad: null });
  }
  /** Um retângulo de sala (largo × fundo) onde cabem o painel, a bancada e a câmera, sem tapar porta. Devolve { c, x, z, r } com x, z no canto do painel. */
  #planta(p) {
    const m = this.sim.mundo, mv = this.sim.dados.moveis, L = 3, F = this.b.fundo_m, salas = this.palco.comodos(p, (c) => c.k === 0).sort((a, b) => (b.x1 - b.x0) * (b.z1 - b.z0) - (a.x1 - a.x0) * (a.z1 - a.z0)).slice(0, 4);
    for (const c of salas) for (const r of [0, 1, 2, 3]) for (let z = c.z0; z < c.z1; z++) for (let x = c.x0; x < c.x1; x++) {
      const pe = (u, v) => this.#pe({ x, z, r }, u, v), dentro = (u, v) => { const q = pe(u, v); return m.comodo(q.x, q.z, 0)?.id === c.id && !Number.isNaN(m.altura(q.x, q.z, 0)); }; if (!dentro(0, 0) || !dentro(L - 1, F - 1) || !dentro(0, F - 1) || !dentro(L - 1, 0)) continue; let ok = true;
      for (let v = 0; v < F && ok; v++) for (let u = 0; u < L && ok; u++) { if (!dentro(u, v)) { ok = false; break; } const q = pe(u, v); for (const o of m.objetosEm(q.x, q.z, 0)) if (o.lado !== undefined ? mv[o.tipo].marcas?.includes('porta') && v < 3 : o.meu || mv[o.tipo].marcas?.includes('escada')) { ok = false; break; } }
      if (ok && !(dentro(-1, 2) || dentro(L, 2))) ok = false; /* sem passagem, a pessoa não chega à cadeira */ if (ok) return { c, x, z, r };
    } return null;
  }
  /** Do desenho para o mundo: u anda de lado, v anda do painel para a câmera. */
  #pe(q, u, v) { const lx = q.r % 2 ? 0 : 1; return { x: q.x + (lx ? u : v * DX[q.r]), z: q.z + (lx ? v * DZ[q.r] : u) }; }

  // ---- montar e envelhecer a cena ----------------------------------------------------------------------------------
  minuto() {
    const { sim } = this, j = sim.jogador; if (!j.vivo) return; for (const v of [...this.vem]) if (v.em <= this.agora) this.#visita(v); const e = this.e; if (!e) return; const g = e.regina && this.N.porId(e.regina); if (g && e.est === 'la' && (g.segue || g.morador)) this.#salva(); if (g && !g.vivo && (e.est === 'la' || e.est === 'comigo')) { e.est = 'foi'; e.regMorta = true; }
    if (this.palco.dist(e.x, e.z) > this.b.cena_m || !sim.mundo.pronto(e.x, e.z)) return; const p = this.d.casa.predioPor(e.pr, e.x, e.z); if (!p) return; if (!e.montado) { if (sim.mundo.predio(j.x, j.z, j.k)?.id !== p.id) this.#montar(p); } else this.#envelhecer(p);
  }
  #montar(p) {
    const { sim, palco, b } = this, e = this.e, m = sim.mundo, q = this.#planta(p); if (!q) { e.montado = 'nada'; return; } const no = (u, v) => this.#pe(q, u, v); for (let v = 0; v < b.fundo_m; v++) for (let u = 0; u < 3; u++) { const c = no(u, v); if (!palco.escondido(c.x + 0.5, c.z + 0.5, 0, 9)) return; }
    for (let v = 0; v < b.fundo_m; v++) for (let u = 0; u < 3; u++) { const c = no(u, v); for (const o of [...m.objetosEm(c.x, c.z, 0)]) if (o.lado === undefined) m.tirar(o); }
    const vira = (q.r + 2) % 4, por = (tipo, u, v, r, extra) => { const c = no(u, v); return m.por({ tipo, x: c.x, z: c.z, k: 0, r, ...extra }); }, volt = sim.energia.tensaoDe(q.x), tarde = this.agora >= this.fim; por('painel_estudio', 0, 0, q.r); por('bancada_jornal', 0, 2, q.r); if (!tarde) por('cadeira', 1, 1, q.r); else por('cadeira', 1, 1, q.r, { variante: 0 });
    const cam = por('camera_estudio', 1, 4, vira); por('televisao', 2, 4, vira, { ligado: true, queimado: false, volt }); for (const [u, ligado] of [[0, true], [2, !tarde]]) por('refletor_estudio', u, 3, vira, { ligado, queimado: false, volt }); e.cam = { x: cam.x + 0.5, z: cam.z + 0.5, id: cam.id }; const c = no(1, 1), tras = no(1, 5), a = m.comodo(tras.x, tras.z, 0)?.id === q.c.id && palco.livre(tras.x, tras.z, 0) ? tras : no(0, 4); e.cad = { x: c.x + 0.5, z: c.z + 0.5, ang: (q.r * Math.PI) / 2 }; e.op = { x: a.x + 0.5, z: a.z + 0.5, ang: (vira * Math.PI) / 2 };
    e.lista = this.#lista(); sim.energia.mudarCasa(p, { disj: true }); const salas = palco.comodos(p, (s) => s.k === 0), outra = salas.filter((s) => s.id !== q.c.id), g = outra.length ? outra[outra.length - 1] : q.c, gv = palco.noComodo(g), rua = sim.energia.rede.em(e.x, e.z).v > 0.3; if (gv) palco.por('gerador', gv.x, gv.z, 0, 0, { litros: tarde ? b.resto_l : b.tanque_l, ligado: !rua && !tarde }); e.montado = 'pronto';
    const mesa = no(2, 1); palco.bilhete('improviso.estudio.lista', no(0, 1).x, no(0, 1).z, 0, { n: 0, valores: { nomes: e.lista.map((n) => n.nome).join(', ') } }); for (const item of palco.itens(b.sobras)) { const v = palco.noComodo(q.c) || mesa; m.por({ tipo: 'item_chao', x: v.x, z: v.z, k: 0, item }); } for (let i = 0; i < b.colchoes; i++) { const v = palco.noComodo(g); if (v) palco.por(i ? 'papelao' : 'colchao', v.x, v.z, 0, 0); }
    if (tarde) { this.#virou(p); return; } const sai = Math.max(60, this.fim - this.agora), novo = (nome, sexo, onde) => palco.gente({ nome, sexo, x: onde.x, z: onde.z, k: 0, min: 6, espera: sai, conf: b.conf, evento: 'estudio' }); const r = novo(REGINA, 'f', e.cad); if (r) { r.ang = e.cad.ang; e.regina = r.id; } if (this.agora < this.porta) { const s = novo(ADILSON, 'm', e.op); if (s) { s.ang = e.op.ang; e.adilson = s.id; } } else this.#camera(p);
    sim.acontecimentos.vigiar({ frase: 'improviso.estudio.achei_viva', x: e.x, z: e.z, k: 0, r: 7 });
  }
  #lista() { const s = new Sorteio(mistura(this.sim.semente, 'portaria')), d = this.sim.dados.sumidos, sob = s.um(d.sobrenomes), l = []; for (let i = 0; i < this.b.nomes; i++) { const sexo = s.chance(0.5) ? 'f' : 'm', nome = `${s.um(d[sexo])} ${i < 3 ? sob : s.um(d.sobrenomes)}`; if (!l.some((q) => q.nome === nome)) l.push({ nome, sexo }); } return l; }
  #faltam() { return (this.e?.lista || []).filter((q) => !this.lidos.includes(q.nome)); }
  /** O homem da câmera depois que foi ver a porta: volta para o lugar dele. */
  #camera() { const e = this.e, { palco, sim } = this; if (e.camZ || e.camMorto || sim.opcoes.populacao === 0) return true; if (!palco.escondido(e.op.x, e.op.z, 0, 5)) return false; const g = e.adilson && this.N.porId(e.adilson); if (g?.vivo) { if (g.segue || g.morador) { e.camMorto = true; return true; } if (palco.aVista(g.x, g.z, g.k)) return false; this.N.tirarDoMundo(g); } else if (e.adilson && !g?.vivo) { e.camMorto = true; return true; } const s = this.#parado(ADILSON, 'm', e.op, 'congelado'); if (s) e.camZ = s.id; return !!s; }
  /** Ela na cadeira, de frente para a câmera. */
  #virou() { const e = this.e, { palco, sim } = this; this.#camera(); if (e.est !== 'la') return; const g = e.regina && this.N.porId(e.regina); if (!palco.escondido(e.cad.x, e.cad.z, 0, 5) || (g?.vivo && palco.aVista(g.x, g.z, g.k))) return; if (g?.vivo) this.N.tirarDoMundo(g); e.est = 'virou'; if (sim.opcoes.populacao === 0) return; const s = this.#parado(REGINA, 'f', e.cad, 'sentado'); if (s) e.regZ = s.id; }
  #parado(nome, sexo, onde, postura) { const S = this.sim.serenados, s = this.sim.acontecimentos.virar({ nome, apelido: nome.split(' ')[0], sexo, x: onde.x, z: onde.z, k: 0 }); if (!s) return null; s.x = onde.x; s.z = onde.z; s.ang = onde.ang; s.postura = postura; s.umid = 0.12; s.agito = s.base = s.atividade = 0; s.sono = Math.max(s.sono || 0, 0.3); /* parados há dias, no ar parado do estúdio */ deitar(S, s); mudar(S, s, 'dormente', 'secou'); s.ang = onde.ang; if (postura === 'sentado') s.pose.alt = 0.44; return s; }
  #envelhecer(p) { const e = this.e; if (e.montado !== 'pronto') return; if (this.agora >= this.porta && !e.camZ && !e.camMorto) this.#camera(p); if (this.agora >= this.fim && e.est === 'la') this.#virou(p); for (const [id, k] of [['camZ', 'camMorto'], ['regZ', 'regMorta']]) if (e[id] && !e[k]) { const s = this.sim.serenados.porId(e[id]); if (s && !s.vivo) e[k] = true; } }
  #salva() { const e = this.e; if (!e || e.est !== 'la') return; e.est = 'comigo'; this.sim.cronica.registrar(t('improviso.estudio.cronica.salvei'), 0.5, { tipo: 'gente', ser: e.regina }); }

  // ---- dentro do estúdio -------------------------------------------------------------------------------------------
  passo(dt) {
    if ((this.rel -= dt) > 0) return; this.rel = 0.5; const { sim, palco, b } = this, j = sim.jogador, e = this.e; if (!j.vivo || j.dormindo) return; this.#porta(); if (e?.montado !== 'pronto' || j.k !== 0 || Math.hypot(e.cam.x - j.x, e.cam.z - j.z) > 14) return;
    const z = e.regZ && sim.serenados.porId(e.regZ); if (z?.vivo) { if (z.estado === 'dormente' && z.postura === 'sentado') z.pose.alt = 0.44; const d = Math.hypot(z.x - j.x, z.z - j.z); if (d < 7 && palco.aVista(z.x, z.z, 0, 0.9) && (this.disse.fala || 0) < 4 && sim.segundos > (this.falaEm || 0)) { const l = frases('improviso.estudio.ela_repete'); palco.fala(z, l[(this.disse.fala || 0) % l.length], 5); this.falaEm = sim.segundos + 7; if (!this.disse.fala) { sim.mente.abalar({ tristeza: b.tristeza, panico: b.panico, motivo: t('improviso.estudio.motivo.ela') }); sim.cronica.registrar(t('improviso.estudio.cronica.tarde'), 0.45); } this.disse.fala = (this.disse.fala || 0) + 1; } }
    const o = sim.mundo.objetos.get(e.cam.id); if (!o || o.quebrada) return; if (sim.mundo.comodo(j.x, j.z, 0)?.id !== sim.mundo.comodo(o.x, o.z, 0)?.id || !this.monitor(o)) return; this.#olhar(o, e, j);
  }
  /** O monitor mostra a sala pelo lado de lá: dá para ver quem chega por trás. E a câmera às vezes acompanha. */
  #olhar(o, e, j) {
    const { sim, palco } = this, agora = sim.segundos, lado = (x, z) => { const a = Math.atan2(x - j.x, z - j.z) - j.ang; return Math.cos(a); }; if (!this.disse.eu && Math.hypot(e.cad.x - j.x, e.cad.z - j.z) < 3.4) { this.disse.eu = 1; this.d.diz('improviso.estudio.me_vejo', 'mundo'); this.monitorAte = agora + 6; return; }
    if (agora > this.monitorAte) for (const s of sim.serenados.perto(j.x, j.z, 8)) { if (!s.vivo || s.k !== 0 || s.estado === 'dormente' || lado(s.x, s.z) > -0.25 || agora - (this.vistos.get(s) ?? -99) < 40 || !sim.mundo.ve(o.x + 0.5, o.z + 0.5, sim.mundo.altura(o.x, o.z, 0) + 1.5, s.x, s.z, sim.mundo.altura(s.x, s.z, 0) + 1.2)) continue; this.vistos.set(s, agora); if (this.vistos.size > 30) this.vistos.clear(); this.monitorAte = agora + 9; this.d.diz('improviso.estudio.atras', 'medo'); sim.mente.abalar({ panico: 0.05, motivo: t('improviso.estudio.motivo.monitor') }); return; }
    const z = e.camZ && sim.serenados.porId(e.camZ); if (this.disse.virou || !z?.vivo || z.estado !== 'dormente' || lado(o.x + 0.5, o.z + 0.5) > 0.1) return; const dx = j.x - o.x - 0.5, dz = j.z - o.z - 0.5, r = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 1 : 3) : dz > 0 ? 0 : 2; if (r === o.r) return; sim.mundo.mudar(o, { r }); this.disse.virou = 1; this.monitorAte = agora + 8; palco.som('estalo', e.cam.x, e.cam.z, 0, 8); this.d.diz('improviso.estudio.camera_virou', 'medo'); sim.mente.abalar({ panico: 0.08, motivo: t('improviso.estudio.motivo.camera') });
  }
  #conversa(ser) {
    const e = this.e, { sim } = this, diz = (chave) => sim.npcs.conversar.diz(this.d.sorte.um(frases(chave))), v = this.viram.find((q) => q.id === ser.id);
    if (v && !v.falou) { v.falou = true; const s = this.d.sorte.um(frases(`improviso.estudio.viu.${v.tipo}`)); sim.npcs.conversar.diz(s.replace('{nome}', ser.nome)); return; }
    if (!v && this.famoso() && !ser.segue && !ser.morador && ser.id !== e?.regina && ser.id !== e?.adilson) { const viu = this.d.sorte.chance(this.b.fama); this.viram.push({ id: ser.id, tipo: 'gente', falou: true }); while (this.viram.length > 12) this.viram.shift(); if (viu) { ser.op.conf = limitar(ser.op.conf + this.b.fama_conf, -1, 1); diz('improviso.estudio.viu.gente'); return; } } if (!e) return;
    if (ser.id === e.adilson && !e.falouA) { e.falouA = true; diz('improviso.estudio.adilson'); return; } if (ser.id !== e.regina || ser.segue || ser.morador) return; const fase = this.agora < this.porta ? 'antes' : 'depois'; if (e.falouR === fase) return; e.falouR = fase; diz(`improviso.estudio.regina_${fase}`); if (!this.disse.camera) { this.disse.camera = 1; sim.mapa.anotar({ texto: t('improviso.estudio.nota.camera'), x: e.x, z: e.z, k: 0, tipo: 'pista', marca: 'tv:camera' }); }
  }

  // ---- no ar -------------------------------------------------------------------------------------------------------
  /** Onde quem ouviu vai bater: a porta da casa, ou a do estúdio para quem não tem casa. */
  #endereco() { const c = this.palco.casa(), f = c && this.palco.entradas(c).find(({ fora: q }) => q.k === 0)?.fora; return f ? { x: f.x + 0.5, z: f.z + 0.5, casa: true } : { x: this.e?.x ?? this.sim.jogador.x, z: this.e?.z ?? this.sim.jogador.z, casa: false }; }
  comigo(o) { const e = this.e, g = e?.regina && this.N.porId(e.regina); return !!(g?.vivo && g.ia && g.k === o.k && Math.hypot(g.x - o.x, g.z - o.z) < this.b.junto_m); }
  noAr(msg, o) {
    const { sim, b } = this, com = this.comigo(o), s = new Sorteio(mistura(sim.semente, 'no_ar', this.agora)), onde = this.#endereco(), marca = (tipo, h, mais) => this.vem.push({ tipo, em: this.agora + Math.round(h * 60), x: onde.x, z: onde.z, casa: onde.casa, ...mais }), quando = (q) => s.entre(b.vem_h[0], b.vem_h[1]) * (0.6 + 0.4 * q); this.ar = { msg, em: this.agora, com };
    if (msg === 'chamar') { const n = b.chama_n + (com ? 1 : 0), peso = b[com ? 'pesos_com' : 'pesos']; marca('gente', quando(0)); for (let i = 1; i < n; i++) marca(s.porPeso(peso), quando(i)); }
    else if (msg === 'avisar') marca('gente', quando(1), { grato: true });
    else { const l = this.#faltam().slice(0, b.le_nomes); for (const q of l) this.lidos.push(q.nome); const q = s.um(l); if (q) marca(s.chance(com ? b.nome_vivo_com : b.nome_vivo) ? 'nome' : 'nome_morto', quando(0), { nome: q.nome, sexo: q.sexo }); }
    while (this.vem.length > 8) this.vem.shift(); this.d.diz(`improviso.estudio.falei.${com ? 'com' : 'so'}`, 'mundo'); if (msg === 'nomes') sim.mente.abalar({ tristeza: 0.04, motivo: t('improviso.estudio.motivo.nomes') });
    sim.eventos.emitir('aviso', { texto: t(`improviso.estudio.aviso.${msg}${msg === 'chamar' && !onde.casa ? '_aqui' : ''}`), tipo: 'caderno' }); sim.cronica.registrar(t(`improviso.estudio.cronica.${msg}`), 0.5); sim.som.emitir({ tipo: 'conversa', x: o.x + 0.5, z: o.z + 0.5, k: o.k, fonte: sim.jogador, alcance: b.chama_m });
  }
  /** Quem me reconhece confia um pouco mais, durante uns dias. */
  famoso() { return !!this.ar && this.agora - this.ar.em < this.b.fama_h * 60; }

  // ---- quem vem ----------------------------------------------------------------------------------------------------
  #tira(v) { const i = this.vem.indexOf(v); if (i >= 0) this.vem.splice(i, 1); }
  #visita(v) {
    const { sim, palco, b } = this, j = sim.jogador; if (this.agora - v.em > b.espera_h * 60) { this.#tira(v); this.#perdeu(v); return; } if (j.dormindo || palco.dist(v.x, v.z) > b.perto_m || !sim.mundo.pronto(v.x, v.z) || this.bando) return;
    if (v.tipo === 'nome_morto') { const p = this.N.encontros.ponto(16, 34); if (!p || sim.opcoes.populacao === 0) return; const s = sim.acontecimentos.virar({ nome: v.nome, apelido: v.nome.split(' ')[0], sexo: v.sexo, x: p.x, z: p.z, k: p.k }); if (!s) return; s.dur = 0.5; this.#tira(v); this.veio = { id: s.id, nome: v.nome, x: v.x, z: v.z, ate: sim.segundos + 240 }; return; }
    const nasce = (d) => { const p = this.N.encontros.ponto(18, 42); return p && palco.gente({ ...d, x: p.x, z: p.z, k: p.k, min: 10, evento: 'televisao', conf: v.tipo === 'nome' ? 0.6 : v.grato ? 0.5 : 0.42 }); }, espera = { tipo: 'espera', x: v.x, z: v.z, k: 0, ate: this.agora + b.bate_h * 60, depois: { tipo: 'sumindo' } }, vai = (g, x = v.x, z = v.z) => { g.papel = { tipo: 'passagem', x: Math.round(x - 0.5), z: Math.round(z - 0.5), depois: { ...espera, x, z } }; };
    const g = nasce({ ...(v.nome ? { nome: v.nome, sexo: v.sexo } : palco.alguem()), ...(v.tipo === 'mordido' ? { infectado: true } : {}), ...(v.grato ? { itens: palco.itens(this.d.sorte.um(b.traz)) } : {}) }); if (!g) return; vai(g); this.#tira(v); if (v.tipo === 'bando') { const h = nasce(palco.alguem()); if (h) vai(h, v.x + 1, v.z + 1); this.bando = { a: g.id, b: h?.id || null, x: v.x, z: v.z, ate: this.agora + b.bate_h * 60 }; } else { this.viram.push({ id: g.id, tipo: v.grato ? 'grato' : v.tipo === 'nome' ? 'nome' : 'gente' }); while (this.viram.length > 12) this.viram.shift(); this.chega = { id: g.id, x: v.x, z: v.z }; }
  }
  /** Quem chega à porta bate; os dois do endereço cobram; quem veio pelo nome não bate. */
  #porta() {
    const { sim, palco } = this, j = sim.jogador, perto = (s, q, m) => s && Math.hypot(s.x - q.x, s.z - q.z) < m, q = this.chega; if (q) { const g = this.N.porId(q.id); if (!g?.vivo || g.segue) this.chega = null; else if (g.ia && perto(g, q, 3.2)) { this.chega = null; palco.som('batida_porta', q.x, q.z, 0, 26); if (palco.dist(q.x, q.z) < 26) this.d.diz('improviso.estudio.batem', 'medo'); } }
    const B = this.bando; if (B) { const l = [this.N.porId(B.a), B.b && this.N.porId(B.b)].filter((s) => s?.vivo && s.ia); if (!l.length || this.agora > B.ate) { if (!l.length && this.agora <= B.ate && [B.a, B.b].some((i) => i && this.N.porId(i)?.vivo)) return; this.bando = null; } else if (l.some((s) => Math.hypot(s.x - j.x, s.z - j.z) < 9 && s.k === j.k && palco.aVista(s.x, s.z, s.k))) { this.bando = null; const c = this.N.assalto.abrirCaso(l, { quer: this.d.sorte.um(['comida', 'agua', 'remedio']), x: B.x, z: B.z }); this.N.assalto.fase(c, 'exige'); this.N.fala.dizer(l[0], this.d.sorte.um(frases('improviso.estudio.viu.bando')), { alto: true }); sim.eventos.emitir('ameaca', { quem: l[0], dist: 5 }); sim.mente.abalar({ panico: 0.2, motivo: t('improviso.estudio.motivo.bando') }); sim.cronica.registrar(t('improviso.estudio.cronica.bando'), 0.4, { tipo: 'gente' }); } }
    const w = this.veio; if (w) { const s = sim.serenados.porId(w.id); if (!s?.vivo && !w.visto && s) { this.veio = null; return; } if (!s || sim.segundos > w.ate) { this.veio = null; return; } if (s.estado === 'vagando' && !s.mem.vale && !perto(s, w, 3)) { Object.assign(s.destino, { x: w.x, z: w.z, ang: null, vale: true, refugio: false }); s.espera = 0; s.tAnda = 0; } if (Math.hypot(s.x - j.x, s.z - j.z) < 11 && s.k === j.k && palco.aVista(s.x, s.z, s.k)) { this.veio = null; this.d.diz('improviso.estudio.veio_morto', 'medo', { nome: w.nome }); sim.mente.abalar({ culpa: this.b.culpa, panico: 0.08, motivo: t('improviso.estudio.motivo.nome') }); sim.cronica.registrar(t('improviso.estudio.cronica.veio_morto', { nome: w.nome }), 0.5, { tipo: 'gente' }); } }
  }
  /** Ninguém estava. Fica um papel na porta; quem veio por mal leva o que der. */
  #perdeu(v) { if (v.tipo === 'nome_morto') return; const p = this.palco; if (this.sim.mundo.pronto(v.x, v.z) && p.escondido(v.x, v.z, 0, 4)) p.bilhete(`improviso.estudio.papel.${v.tipo === 'bando' ? 'bando' : v.tipo === 'nome' ? 'nome' : 'gente'}`, v.x, v.z, 0, { n: this.d.sorte.inteiro(0, 20), valores: { nome: v.nome || '' } }); }

  // ---- salvar ------------------------------------------------------------------------------------------------------
  salvar() { return { e: this.e, ar: this.ar, vem: this.vem, viram: this.viram, bando: this.bando, lidos: this.lidos, disse: this.disse }; }
  carregar(d) {
    this.zerar(); if (!d || typeof d !== 'object') return; const f = Number.isFinite, txt = (v, n = 160) => typeof v === 'string' && v.length > 0 && v.length < n, id = (v) => (txt(v, 60) ? v : null), l = (v, n) => (Array.isArray(v) ? v : []).filter((q) => q && typeof q === 'object').slice(0, n), pt = (q) => (q && f(q.x) && f(q.z) ? { x: q.x, z: q.z, ...(f(q.ang) ? { ang: q.ang } : {}), ...(txt(q.id, 60) ? { id: q.id } : {}) } : null);
    if (MSG.includes(d.ar?.msg) && f(d.ar.em)) this.ar = { msg: d.ar.msg, em: d.ar.em, com: !!d.ar.com }; for (const v of l(d.vem, 8)) if (TIPOS.has(v.tipo) && f(v.em) && f(v.x) && f(v.z) && (!/^nome/.test(v.tipo) || txt(v.nome))) this.vem.push({ tipo: v.tipo, em: v.em, x: v.x, z: v.z, casa: !!v.casa, ...(v.grato ? { grato: true } : {}), ...(txt(v.nome) ? { nome: v.nome, sexo: v.sexo === 'f' ? 'f' : 'm' } : {}) });
    for (const q of l(d.viram, 12)) if (id(q.id) && ['gente', 'grato', 'nome'].includes(q.tipo)) this.viram.push({ id: q.id, tipo: q.tipo, ...(q.falou ? { falou: true } : {}) }); if (id(d.bando?.a) && f(d.bando.x) && f(d.bando.z) && f(d.bando.ate)) this.bando = { a: d.bando.a, b: id(d.bando.b), x: d.bando.x, z: d.bando.z, ate: d.bando.ate };
    this.lidos = (Array.isArray(d.lidos) ? d.lidos : []).filter((n) => txt(n)).slice(0, 40); for (const k of ['eu', 'virou', 'camera', 'fala']) if (f(d.disse?.[k])) this.disse[k] = limitar(Math.round(d.disse[k]), 0, 9);
    const e = d.e; if (!e || !(txt(e.pr) || Number.isInteger(e.pr)) || !f(e.x) || !f(e.z) || !txt(e.nome)) return; const cam = pt(e.cam), cad = pt(e.cad), op = pt(e.op), pronto = e.montado === 'pronto' && cam?.id && cad && op;
    this.e = { pr: e.pr, x: e.x, z: e.z, nome: e.nome, montado: pronto ? 'pronto' : e.montado === 'nada' ? 'nada' : '', est: EST.has(e.est) ? e.est : 'la', regina: id(e.regina), adilson: id(e.adilson), cam, cad, op, lista: l(e.lista, 20).filter((q) => txt(q.nome)).map((q) => ({ nome: q.nome, sexo: q.sexo === 'f' ? 'f' : 'm' })) }; for (const k of ['camZ', 'regZ']) if (id(e[k])) this.e[k] = e[k]; for (const k of ['camMorto', 'regMorta', 'falouA']) if (e[k]) this.e[k] = true; if (['antes', 'depois'].includes(e.falouR)) this.e.falouR = e.falouR;
  }
}
