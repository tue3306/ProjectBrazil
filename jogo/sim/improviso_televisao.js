// As últimas transmissões. Nos primeiros dias ainda há um jornal, com hora marcada e em capítulos; quem perde um capítulo, perdeu. Depois fica a câmera ligada no estúdio vazio, e por fim só a tela acesa.
// O que ela diz vale no mundo: o ponto de apoio existe e está no mapa, o dia em que a luz acaba é o dia de verdade. O jornal também erra, e o lugar que ele mandou procurar muda depois.
// Tela acesa chama e segura os serenados: eles param na frente e ficam. Dá para usar isso contra eles, enquanto houver luz na tomada.
import { t, frases } from '../core/texto.js';
import { limitar } from '../core/contas.js';
import { mistura, Sorteio } from '../core/sementes.js';
import { mudar } from '../actors/serenado_mente.js';
const ANTES = new Set(['vagando', 'investigando', 'procurando']);
/** De frente para a tela, isto não tira ninguém do lugar: o som dela mesma, um vulto, a porta que bate, o gemido do lado. Som alto e gente vista de verdade tiram. */
const FRACO = new Set(['som:radio', 'vulto', 'som:batida_porta', 'som:porta', 'som:gemido', 'som:passo']);
/** O que cada linha do jornal entrega, por dia: número da linha → aviso. */
const MARCAS = { 1: { 1: 'ponto' }, 2: { 1: 'ar', 3: 'ponto' }, 3: { 1: 'luz', 2: 'caiu' }, 4: { 2: 'estudio' }, 5: { 1: 'tela' } };

export class Televisao {
  constructor(d) { this.d = d; this.sim = d.sim; this.presos = new Map(); this.zerar(); }
  /** ponto: o ponto de apoio { pr, x, z, nome, caiu (minuto), montado: ''|'aberto'|'caiu', povo: [{ id, nome, sexo }] }. dias: capítulos já vistos. disse: avisos que só saem uma vez. */
  zerar() { this.ponto = null; this.dias = new Set(); this.disse = {}; this.linha = ''; this.rel = 0; this.seg = 0; this.presos.clear(); }
  get b() { return this.d.b.tv; }
  get palco() { return this.sim.acontecimentos.palco; }
  get agora() { return Math.floor(this.sim.tempo.minutos); }
  ligar() {
    const e = this.sim.eventos; e.em('jogador:nasceu', () => this.zerar());
    e.em('dialogo', ({ ser, no }) => { const P = this.ponto; if (no !== 'inicio' || P?.montado !== 'aberto') return; const q = P.povo.find((g) => g.id === ser?.id); if (!q || q.falou) return; q.falou = true; this.sim.npcs.conversar.diz(this.d.sorte.um(frases(this.dias.has(3) ? 'improviso.tv.povo_avisado' : 'improviso.tv.povo'))); });
  }

  // ---- programação -----------------------------------------------------------------------------------------------
  horas(dia) { return dia < 1 || dia > this.b.dias ? [] : dia <= this.b.cheios ? this.b.horas : this.b.horas.slice(-1); }
  /** O que está na tela neste minuto: { id, dia, i, texto, ultima } no jornal; { id, texto } parada entre um e outro; e só a luz depois que tudo acaba. */
  programa(m = this.sim.tempo.minutos, volta = false) {
    const dia = Math.floor(m / 1440) + 1, q = this.sim.dados['balance/historia'].radio, seg = this.sim.tempo.segundosPorMinuto, h = this.horas(dia), min = m % 1440;
    const fita = this.d.estudio.fita(m);
    if (h.length) {
      const cap = this.d.estudio.capitulo(dia), l = frases(cap), outro = cap !== `improviso.tv.d${dia}`; for (const a of h) { let em = a * 60; if (min < em) break; for (let i = 0; i < l.length; i++) { em += limitar(l[i].length * q.linha_por_letra_s, q.linha_min_s, q.linha_max_s) / seg; if (min < em) return { id: `d${dia}:${i}`, dia, i, outro, texto: l[i], ultima: i === l.length - 1 }; } }
      if (fita) return fita; const prox = h.find((a) => a * 60 > min) ?? (dia < this.b.anuncia ? this.horas(dia + 1)[0] : null); if (dia >= this.b.sozinha) return { id: 'parada', texto: this.#fixa('parada', dia) }; return { id: `espera:${prox}`, texto: prox === null ? this.#fixa('parada', dia) : t('improviso.tv.espera', { hora: `${prox}h` }) };
    }
    if (fita) return fita; if (volta) { const l = frases('improviso.tv.volta'), i = Math.floor(min / 8) % l.length; return { id: `volta:${i}`, texto: l[i], volta: true }; } return { id: 'vazio', texto: this.#fixa('vazio', dia) };
  }
  #fixa(chave, n) { const l = frases(`improviso.tv.${chave}`); return l[n % l.length]; }
  acesa(o) { return !o.quebrada && this.sim.energia.funcionando(o) > 0.2; }
  /** A tela que o jogador está vendo: acesa, no mesmo cômodo e perto. */
  tela() {
    const { sim, b } = this, j = sim.jogador, sala = sim.mundo.comodo(j.x, j.z, j.k)?.id; let m = null, d = b.ve_m; for (const o of sim.energia.telas) { if (o.k !== j.k) continue; const c = sim.mundo.centro(o), q = Math.hypot(c.x - j.x, c.z - j.z); if (q < d && sim.mundo.comodo(o.x, o.z, o.k)?.id === sala && this.acesa(o)) { d = q; m = o; } } return m;
  }

  passo(dt) {
    for (const s of this.presos.keys()) if (s.vivo && s.mem.vale && FRACO.has(s.mem.origem) && ANTES.has(s.estado)) { s.mem.vale = false; s.desconfia = 0; if (s.estado !== 'vagando') { mudar(this.sim.serenados, s, 'vagando', 'tela'); s.espera = 1; } }
    if ((this.seg -= dt) <= 0) { this.seg = 0.5; this.#segurar(); } if ((this.rel -= dt) > 0) return; this.rel = 0.5; const { sim } = this, j = sim.jogador; if (!j.vivo || j.dormindo) { this.linha = ''; return; }
    const o = this.tela(); if (!o) { this.linha = ''; this.#dicas(); return; } let p = this.programa(sim.tempo.minutos, sim.energia.rede.em(o.x, o.z).fase === 'voltou'); if (!p.dia) p = this.d.estudio.naTela(o) || p; if (p.id === this.linha) return; this.linha = p.id; this.#mostrar(p);
  }
  #mostrar(p) {
    const { sim, b } = this, o = this.tela(), onde = o ? { x: o.x + 0.5, z: o.z + 0.5, k: o.k } : {}, v = p.dia && !p.outro ? this.#aviso(MARCAS[p.dia]?.[p.i], p) : null; let s = v?.troca || p.texto; s = s.replace(/\{(\w+)\}/g, (q, n) => v?.[n] ?? q); const nome = t('improviso.tv.nome');
    if (/^["“]/.test(s)) sim.eventos.emitir('radio', { texto: s, voz: 'mulher', estacao: nome, id: 'tv', sinal: 0.9, ...onde }); else sim.eventos.emitir('radio', { texto: s, voz: null, estacao: nome, id: 'tv', sinal: 0.3, ...onde });
    if (p.volta && !this.disse.volta) { this.disse.volta = 1; sim.mente.abalar({ panico: b.volta_panico, motivo: t('improviso.tv.motivo.volta') }); }
    if (!p.dia || !p.ultima || this.dias.has(p.dia)) return; this.dias.add(p.dia); if (p.dia >= b.sozinha) sim.mente.abalar({ tristeza: b.tristeza, ...(p.dia >= b.dias ? { panico: b.panico } : {}), motivo: t('improviso.tv.motivo.viu') }); if (p.dia === b.anuncia) sim.cronica.registrar(t('improviso.tv.cronica.saiu'));
  }
  /** O que o jornal informa vira anotação no mapa do jogador. Devolve os nomes que faltam na frase. */
  #aviso(marca, p) {
    if (!marca) return null; const { sim } = this, nota = (q, v, em) => sim.mapa.anotar({ texto: t(`improviso.tv.nota.${q}`, v), x: em?.x, z: em?.z, tipo: 'pista', marca: `tv:${q}` });
    if (marca === 'ar' || marca === 'tela') { nota(marca); return null; }
    if (marca === 'luz') { const m = sim.energia.rede.fimDoBairro(sim.jogador.x, sim.jogador.z), dia = Math.floor(m / 1440) + 1; if (!Number.isFinite(m) || (sim.opcoes.queda_energia ?? 1) >= 50) return { troca: t('improviso.tv.luz_fica') }; if (dia <= p.dia) return { luz: t('improviso.tv.a_qualquer_hora') }; const luz = t('improviso.tv.no_dia', { dia }); nota('luz', { luz }); return { luz }; }
    if (marca === 'estudio') { const E = this.d.estudio.escolher(); if (!E) return { troca: t('improviso.tv.sem_estudio') }; nota('estudio', { estudio: E.nome }, E); return { estudio: E.nome }; }
    const P = (this.ponto ||= this.#escolher()); if (!P) return { troca: t(marca === 'caiu' ? 'improviso.tv.caiu_outro' : 'improviso.tv.sem_ponto') }; nota(marca, { ponto: P.nome }, P); return { ponto: P.nome };
  }
  #dicas() {
    const { sim, b } = this, j = sim.jogador, dia = sim.tempo.dia; if (dia > b.anuncia) return; const pr = sim.mundo.predio(j.x, j.z, j.k); if (!pr) return;
    for (const o of sim.energia.telas) {
      const d = Math.hypot(o.x + 0.5 - j.x, o.z + 0.5 - j.z); if (d > b.ouve_m || o.k !== j.k || o.quebrada || sim.mundo.predio(o.x, o.z, o.k)?.id !== pr.id) continue;
      if (this.acesa(o)) { const p = this.programa(); if (p.dia && this.disse.ouvi !== p.dia) { this.disse.ouvi = p.dia; this.d.diz('improviso.tv.outra_sala', 'mundo'); } }
      else if (!this.disse.dica && d < b.ve_m && !sim.energia.ligado(o) && sim.energia.rede.em(o.x, o.z).v > 0.4) { this.disse.dica = 1; this.d.diz('improviso.tv.dica', 'corpo'); }
    }
  }

  // ---- a tela segura os serenados ----------------------------------------------------------------------------------
  #segurar() {
    const { sim, b, presos } = this, j = sim.jogador, S = sim.serenados; for (const [s, q] of presos) if (!s.vivo || !this.acesa(q.o) || !ANTES.has(s.estado) || S.lista.indexOf(s) < 0) { presos.delete(s); if (s.vivo && s.estado === 'vagando') { s.espera = 0; s.roda = null; } }
    for (const o of sim.energia.telas) {
      const c = sim.mundo.centro(o); if (Math.abs(c.x - j.x) > 60 || Math.abs(c.z - j.z) > 60 || !this.acesa(o)) continue;
      for (const s of S.perto(c.x, c.z, b.prende_m)) {
        if (!s.vivo || s.k !== o.k || s.chefe || s.horda || s.costume || s.agarra || !ANTES.has(s.estado) || (s.mem.vale && !FRACO.has(s.mem.origem))) continue; const d = Math.hypot(s.x - c.x, s.z - c.z); let q = presos.get(s);
        if (!q) { if (presos.size >= b.max) continue; const y = sim.mundo.altura(s.x, s.z, s.k); if (!sim.mundo.ve(s.x, s.z, y + 1.4, c.x, c.z, y + 0.8)) continue; const vaga = this.#vaga(o, c); if (!vaga) continue; q = { o, ...vaga }; presos.set(s, q); }
        s.mem.vale = false; s.desconfia = 0; if (s.estado !== 'vagando') mudar(S, s, 'vagando', 'tela'); s.canta = 0; const ang = Math.atan2(c.x - s.x, c.z - s.z); s.roda = { x: c.x, z: c.z, ate: sim.segundos + 4 };
        if (Math.hypot(q.x - s.x, q.z - s.z) < 0.5 || (d < b.para_m && (q.t = (q.t || 0) + 1) > 12)) { s.destino.vale = false; s.espera = 2; s.olhaPara = ang; } else if (!s.destino.vale || s.destino.x !== q.x) { s.espera = 0; s.tAnda = 0; Object.assign(s.destino, { x: q.x, z: q.z, ang, vale: true, refugio: false }); }
      }
    }
    if (presos.size >= 2 && !this.disse.presos && j.vivo && !j.dormindo) for (const s of presos.keys()) if (s.espera > 0 && Math.hypot(s.x - j.x, s.z - j.z) < 12 && this.palco.aVista(s.x, s.z, s.k)) { this.disse.presos = 1; this.d.diz('improviso.tv.presos', 'medo'); break; }
  }
  /** Um lugar vazio na frente da tela, para eles não se amontoarem no mesmo ponto. */
  #vaga(o, c) {
    const { sim, b } = this, sala = sim.mundo.comodo(o.x, o.z, o.k)?.id, so = this.d.sorte; let m = null, n = Infinity; for (let z = Math.floor(c.z - b.para_m); z <= c.z + b.para_m; z++) for (let x = Math.floor(c.x - b.para_m); x <= c.x + b.para_m; x++) {
      const px = x + 0.5, pz = z + 0.5, d = Math.hypot(px - c.x, pz - c.z); if (d < 1.1 || d > b.para_m || sim.mundo.comodo(x, z, o.k)?.id !== sala || !this.palco.livre(x, z, o.k)) continue; let perto = 0; for (const q of this.presos.values()) if (Math.hypot(q.x - px, q.z - pz) < 0.9) perto = 9; const v = Math.abs(d - 2) + perto + so.n() * 0.6; if (v < n) { n = v; m = { x: px, z: pz }; }
    } return m;
  }

  // ---- o ponto de apoio --------------------------------------------------------------------------------------------
  #escolher() {
    const { sim, b, palco } = this, casa = this.d.casa, A = sim.acontecimentos, serve = (p) => p.estado !== 'habitada' && !p.grupo && !casa.minha(p) && !A.usado(p.id) && palco.entradas(p).some(({ fora: f }) => f.k === 0); let l = []; for (const tipos of b.lugares) { l = palco.predios(b.de_m, b.ate_m, (p) => tipos.includes(p.tipo) && serve(p)); if (l.length) break; }
    if (!l.length) return null; const p = new Sorteio(mistura(sim.semente, 'ponto_apoio')).um(l), f = palco.entradas(p).find(({ fora: q }) => q.k === 0).fora; A.usar(p.id); return { pr: p.id, x: f.x + 0.5, z: f.z + 0.5, nome: `${sim.mapa.nomeDoPredio(p)}, ${sim.mapa.bairro(f.x, f.z).nome}`, caiu: (b.caiu_dia - 1) * 1440 + b.caiu_h * 60, montado: '', povo: [] };
  }
  minuto() {
    const P = this.ponto, { sim, b, palco } = this; if (!P || P.montado === 'caiu' || palco.dist(P.x, P.z) > b.cena_m || !sim.mundo.pronto(P.x, P.z)) return; const p = this.d.casa.predioPor(P.pr, P.x, P.z); if (!p) return; const j = sim.jogador, dentro = sim.mundo.predio(j.x, j.z, j.k)?.id === p.id, salas = palco.comodos(p, (c) => c.k === 0); if (!salas.length || dentro) return;
    if (this.agora < P.caiu) { if (!P.montado) this.#abrir(P, salas); return; } this.#cair(P, salas);
  }
  #espalhar(salas, n) { const l = []; for (let i = 0; i < n * 4 && l.length < n; i++) { const v = palco1(this.palco, salas, i); if (v && !l.some((q) => q.x === v.x && q.z === v.z)) l.push(v); } return l; }
  #doar(lista, salas) { const l = this.palco.itens(lista), v = this.#espalhar(salas, l.length); l.forEach((item, i) => { const q = v[i % Math.max(1, v.length)]; if (q) this.sim.mundo.por({ tipo: 'item_chao', x: q.x, z: q.z, k: q.k, item }); }); for (const q of this.#espalhar(salas, this.b.colchonetes)) this.palco.por(this.d.sorte.chance(0.5) ? 'colchao' : 'esteira', q.x, q.z, q.k, 0); }
  /** Antes de cair: gente esperando o que a televisão prometeu. O médico não veio. */
  #abrir(P, salas) {
    const { b, palco } = this, l = this.#espalhar(salas, b.povo); if (!l.length || l.some((v) => !palco.escondido(v.x + 0.5, v.z + 0.5, v.k, 8))) return; P.montado = 'aberto'; this.#doar(b.doado, salas);
    l.forEach((v, i) => { const g = palco.gente({ x: v.x + 0.5, z: v.z + 0.5, k: v.k, min: 8, espera: Math.max(60, P.caiu - this.agora), conf: 0.35, evento: 'ponto_apoio', ferido: i === 0 ? 0.3 : undefined }); if (g) P.povo.push({ id: g.id, nome: g.nome, sexo: g.sexo }); });
  }
  /** Depois: fecharam por dentro com alguém já mordido. Quem o jogador tirou de lá está com ele; os outros ficaram. */
  #cair(P, salas) {
    const { sim, b, palco } = this, l = this.#espalhar(salas, b.eles + P.povo.length); if (!l.length || l.some((v) => !palco.escondido(v.x + 0.5, v.z + 0.5, v.k, 8))) return; for (const q of P.povo) { const g = sim.npcs.porId(q.id); if (g && palco.aVista(g.x, g.z, g.k)) return; }
    const novo = P.montado !== 'aberto'; P.montado = 'caiu'; if (novo) this.#doar(b.doado, salas); const cheio = sim.opcoes.populacao !== 0; let i = 0;
    for (const q of P.povo) { const g = sim.npcs.porId(q.id); if (!g?.vivo || g.segue || Math.hypot(g.x - P.x, g.z - P.z) > 40) continue; sim.npcs.tirarDoMundo(g); const v = l[i++]; if (v && cheio) sim.acontecimentos.virar({ nome: q.nome, apelido: q.nome.split(' ')[0], sexo: q.sexo, x: v.x + 0.5, z: v.z + 0.5, k: v.k }); q.ficou = true; }
    if (cheio) for (let n = 0; n < b.eles && l[i]; n++, i++) sim.serenados.criar({ x: l[i].x + 0.5, z: l[i].z + 0.5, k: l[i].k, estado: 'dormente', umid: 0.7, tipo: 'comum' }); for (const v of l.slice(0, 3)) palco.sangue(v.x, v.z, v.k, 2);
    const e = palco.entradas({ ...this.d.casa.predioPor(P.pr, P.x, P.z) }); for (const { obj: o } of e) if (!o.quebrada) sim.mundo.mudar(o, { aberta: false, trancada: true }); const v = l.at(-1); palco.bilhete('improviso.tv.bilhete', v.x, v.z, v.k, { n: this.d.sorte.inteiro(0, 20) });
    const alguem = P.povo.some((q) => q.ficou); sim.acontecimentos.vigiar({ frase: alguem ? 'improviso.tv.achei_eles' : 'improviso.tv.achei', x: P.x, z: P.z, k: 0, r: 7 });
  }

  // ---- salvar ------------------------------------------------------------------------------------------------------
  salvar() { return { ponto: this.ponto, dias: [...this.dias], disse: this.disse }; }
  carregar(d) {
    this.zerar(); if (!d || typeof d !== 'object') return; const f = Number.isFinite, txt = (v) => typeof v === 'string' && v.length > 0 && v.length < 160; for (const n of Array.isArray(d.dias) ? d.dias : []) if (Number.isInteger(n) && n > 0 && n <= this.b.dias) this.dias.add(n); for (const k of ['ouvi', 'dica', 'presos', 'volta']) if (Number.isInteger(d.disse?.[k])) this.disse[k] = d.disse[k];
    const P = d.ponto; if (!P || !(txt(P.pr) || Number.isInteger(P.pr)) || !f(P.x) || !f(P.z) || !txt(P.nome) || !f(P.caiu)) return; this.ponto = { pr: P.pr, x: P.x, z: P.z, nome: P.nome, caiu: P.caiu, montado: ['aberto', 'caiu'].includes(P.montado) ? P.montado : '', povo: (Array.isArray(P.povo) ? P.povo : []).filter((q) => q && txt(q.id) && txt(q.nome)).slice(0, 8).map((q) => ({ id: q.id, nome: q.nome, sexo: q.sexo === 'f' ? 'f' : 'm', ...(q.falou ? { falou: true } : {}), ...(q.ficou ? { ficou: true } : {}) })) };
  }
}
const palco1 = (palco, salas, i) => palco.noComodo(salas[i % salas.length]);
