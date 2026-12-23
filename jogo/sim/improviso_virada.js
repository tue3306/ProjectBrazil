// A virada do ano. A queima de fogos ficou programada na beira d'água, num computador que perdeu a data: uma noite, entre a segunda e a terceira semana, ele acha que é 31 de dezembro.
// Avisa antes: dois dias antes, às oito da noite, três tiros de teste; na véspera, dois. Dez minutos antes, a contagem no alto-falante. À meia-noite, o céu acende.
// Todos os da rua largam o que fazem, até a caça, e vão ver. Até as quatro da manhã o bairro é de quem está vivo, e a beira d'água é o pior lugar do mundo. Depois eles voltam.
// No 31 de dezembro de verdade acontece de novo. Quem acha a central pode adiantar para esta noite ou desligar. Comando: CentralDosFogos { obj, que: 'hoje' | 'desligar' }.
// Eventos: 'fogos' { x, z, cor, dist, grande } no instante do clarão; 'fogos:som' { x, z, dist, grande } quando o estouro chega. costume(...) guia quem vai (gancho em actors/serenado_mente.js).
import { limitar, anguloPara } from '../core/contas.js';
import { t, frases } from '../core/texto.js';
import { mistura, Sorteio } from '../core/sementes.js';
import { mudar, ir, veloz, virar, despertar } from '../actors/serenado_mente.js';
import { lembrar } from '../actors/serenado_sentidos.js';
const SOLTOS = new Set(['vagando', 'investigando', 'procurando']), FASES = new Set(['espera', 'show', 'praia', 'volta']), QUE = ['hoje', 'desligar'], CORES = ['#ff5a4a', '#ffd36a', '#7dff8a', '#6fb7ff', '#ff8af0', '#ffffff', '#ffb04a'], DIA = 1440;

export class Virada {
  constructor(d) { this.d = d; this.sim = d.sim; this.zerar(); }
  /** v: { noite (minuto da meia-noite), fase, x, z, tipo: 'praia'|'agua'|'bairro', nome, avisos, vieram, central }. */
  zerar() { this.v = null; this.rel = 0; this.tiro = 0; this.sons = []; this.disse = {}; this.puxa = 0; this.fila = 0; }
  get b() { return this.d.b.virada; }
  get palco() { return this.sim.acontecimentos.palco; }
  get agora() { return Math.floor(this.sim.tempo.minutos); }
  get puxando() { return this.v?.fase === 'show' || this.v?.fase === 'praia'; }
  ligar() {
    const { sim } = this; sim.eventos.em('jogador:nasceu', () => this.zerar());
    sim.comandos.registrar('CentralDosFogos', { validar: (_, { obj, que }) => this.motivo(obj, que), executar: (_, { obj, que }) => sim.acoes.comecar({ nome: t(`improviso.fazendo.fogos_${que}`), segundos: this.b.central_s, pose: 'mexer', alvo: obj, aoFim: () => this.#mexer(que) }) });
    sim.interacoes.registrar((_, a) => (a.tipo === 'objeto' && a.obj?.central_fogos ? QUE.map((que, i) => ({ texto: t(`improviso.op.fogos_${que}`), comando: 'CentralDosFogos', args: { obj: a.obj, que }, prioridade: 60 - i })) : null));
  }
  motivo(o, que) { const { sim, v } = this, j = sim.jogador; if (!o?.central_fogos || !QUE.includes(que)) return t('improviso.motivo.sem_central'); if (!j.vivo || j.dormindo || j.agarrado || j.veiculo) return t('motivo.ocupado'); if (!this.d.alcanca(o, 2)) return t('motivo.longe'); if (!v || v.fase !== 'espera' || v.central !== o.id) return t('improviso.motivo.fogos_foi'); if (que === 'hoje' && v.noite - this.agora <= DIA) return t('improviso.motivo.fogos_ja'); return null; }
  #mexer(que) { const v = this.v; if (!v) return; if (que === 'hoje') { v.noite = Math.ceil((this.agora + 1) / DIA) * DIA; v.avisos = 2; this.d.diz('improviso.virada.adiantei', 'medo'); } else { this.#proxima(v); this.d.diz('improviso.virada.desliguei', 'mundo'); } this.sim.som.emitir({ tipo: 'baixo', x: this.sim.jogador.x, z: this.sim.jogador.z, k: 0, fonte: this.sim.jogador, alcance: 3 }); }

  // ---- o calendário ----------------------------------------------------------------------------------------------------
  /** Meia-noite do próximo 31 de dezembro de verdade. */
  #reveillon() { const T = this.sim.tempo; let n = (364 - T.diaDoAno + 365) % 365; if (this.agora >= (T.dia + n) * DIA - 30) n += 365; return (T.dia + n) * DIA; }
  #proxima(v) { Object.assign(v, { noite: this.#reveillon(), fase: 'espera', avisos: 0, vieram: 0, x: null, z: null, tipo: '', nome: '', central: null }); this.disse = {}; }
  minuto() {
    const { sim, b } = this, j = sim.jogador; if (!j.vivo || sim.opcoes.populacao === 0) return; if (!this.v) { const [a, z] = b.dia, s = new Sorteio(mistura(sim.semente, 'virada')); this.v = { noite: 0, fase: 'espera', avisos: 0, vieram: 0, x: null, z: null, tipo: '', nome: '', central: null }; this.v.noite = Math.min(s.inteiro(a, z) * DIA, this.#reveillon()); if (this.v.noite < this.agora) this.#proxima(this.v); }
    const v = this.v, falta = v.noite - this.agora; if (v.fase === 'espera') {
      if (falta < -60) { this.#proxima(v); return; } if (falta > b.teste1_min) return; if (v.x === null && !this.#lugar()) return;
      if (v.avisos < 1 && falta > b.teste2_min) { v.avisos = 1; this.#teste(3); } else if (v.avisos < 2 && falta <= b.teste2_min && falta > 30) { v.avisos = 2; this.#teste(2); }
      this.#central(); if (falta <= b.conta_min && !this.disse.conta) { this.disse.conta = 1; if (this.palco.dist(v.x, v.z) > b.longe_m) this.#lugar(); this.#conta(); } if (falta <= 0) this.#comeca(); return;
    }
    const foi = -falta; if (v.fase === 'show' && foi >= b.show_min) { v.fase = 'praia'; this.d.diz('improviso.virada.calou', 'mundo'); } else if (v.fase === 'praia') { if (!this.disse.falta && foi >= (b.praia_h - 0.5) * 60) { this.disse.falta = 1; this.d.diz('improviso.virada.falta', 'medo'); } if (foi >= b.praia_h * 60) { v.fase = 'volta'; this.#solta(); this.d.diz('improviso.virada.voltam', 'medo'); } } else if (v.fase === 'volta' && foi >= b.volta_h * 60) this.#proxima(v);
    if (this.puxando && foi % 5 === 0) sim.som.emitir({ tipo: 'rojao', x: v.x, z: v.z, k: 0, fonte: null, alcance: b.alcance }); // quem ninguém está vendo também vem: a população do bairro migra para som grande
  }
  /** Onde os fogos estão armados: praia por perto, senão beira de água, senão o centro do bairro. Só olha o mapa, não carrega nada. */
  #lugar() {
    const { sim, b, v } = this, j = sim.jogador, P = sim.populacao, terra = (x, z) => { const r = P.regiaoEm(x, z); return r !== 'agua' && r; }; let agua = null; for (let r = b.acha_m[0]; r <= b.acha_m[1]; r += b.passo_m) for (let i = 0; i < 24; i++) { const a = i * 0.2618, x = j.x + Math.sin(a) * r, z = j.z + Math.cos(a) * r, g = terra(x, z); if (!g || terra(x + Math.sin(a) * b.passo_m, z + Math.cos(a) * b.passo_m)) continue; if (g === 'orla') return this.#fica(v, x, z, 'praia'); if (!agua && r <= b.agua_m) agua = [x, z]; }
    if (agua) return this.#fica(v, ...agua, 'agua'); const q = sim.mapa.bairro(j.x, j.z), l = Object.entries(sim.dados.lugares.bairros).map(([id, w]) => ({ id, x: w.x, z: w.z, d: Math.hypot(w.x - j.x, w.z - j.z) })).filter((w) => w.d > b.acha_m[0] && w.d < b.acha_m[1]).sort((m, n) => m.d - n.d)[0]; if (l) return this.#fica(v, l.x, l.z, 'bairro', t(`historia.bairro.${l.id}`));
    const s = new Sorteio(mistura(sim.semente, 'virada', 'lugar')); for (let i = 0; i < 16; i++) { const a = s.entre(0, 6.283), x = j.x + Math.sin(a) * 320, z = j.z + Math.cos(a) * 320; if (terra(x, z)) return this.#fica(v, x, z, 'bairro', q.nome); } return false;
  }
  #fica(v, x, z, tipo, nome = '') { v.x = Math.round(x); v.z = Math.round(z); v.tipo = tipo; v.nome = nome; return true; }
  onde() { const v = this.v; return v?.tipo === 'bairro' ? v.nome : t(`improviso.virada.lugar.${v?.tipo || 'agua'}`); }
  #teste(n) {
    const { sim, v, palco } = this, j = sim.jogador; for (let i = 0; i < n; i++) this.#estoura(i * 1.4, false, CORES[5]); if (j.dormindo || palco.dist(v.x, v.z) > this.b.longe_m) return; this.d.diz(n === 3 ? 'improviso.virada.teste1' : 'improviso.virada.teste2', 'medo', { direcao: palco.direcao(v.x, v.z), lugar: this.onde() });
    if (n === 3) sim.mapa.anotar({ texto: t('improviso.virada.nota.teste', { lugar: this.onde() }), x: v.x, z: v.z, tipo: 'pista', marca: 'virada' }); else sim.mapa.anotar({ texto: t('improviso.virada.nota.hoje'), x: v.x, z: v.z, tipo: 'pista', marca: 'virada' });
  }
  /** Perto do lugar, e só antes da noite: a mesa de comando ligada numa bateria e o recado de quem armou. */
  #central() { const { sim, v, palco } = this; if (v.central || v.avisos < 1 || v.semLugar === this.sim.tempo.dia || palco.dist(v.x, v.z) > 90 || !sim.mundo.pronto(v.x, v.z)) return; for (let r = 3; r < 26; r += 2) for (let i = 0; i < 12; i++) { const x = Math.floor(v.x + Math.sin(i * 0.524) * r), z = Math.floor(v.z + Math.cos(i * 0.524) * r); if (!palco.livre(x, z, 0) || !palco.aoAr(x, z) || !palco.escondido(x, z, 0, 10)) continue; const o = palco.por('mesa_som', x, z, 0, 0, { central_fogos: true }); if (!o) continue; v.central = o.id; palco.bilhete('improviso.virada.recado', x + 1, z, 0, { n: 0 }); return; } v.semLugar = this.sim.tempo.dia; }
  #conta() { const { sim, v, b, palco } = this, j = sim.jogador, m = palco.dist(v.x, v.z); if (m > b.longe_m) return; if (!j.dormindo) { sim.eventos.emitir('radio', { texto: t('improviso.virada.contagem'), voz: 'homem', estacao: t('improviso.virada.falante'), id: 'fogos', rua: true, x: v.x, z: v.z, k: 0, sinal: limitar(1.05 - m / b.longe_m, 0.25, 1) }); this.d.diz('improviso.virada.dez', 'medo', { lugar: this.onde() }); } }

  // ---- a noite ----------------------------------------------------------------------------------------------------------
  #comeca() {
    const { sim, v, b, palco } = this, j = sim.jogador, m = palco.dist(v.x, v.z); v.fase = 'show'; v.vieram = 0; this.tiro = 0; if (j.dormindo) sim.sono.perturbar(limitar(1.1 - m / 1500, 0.45, 0.95), 'rojao'); const S = sim.serenados; let caca = 0;
    for (const s of S.lista) if (s.estado === 'perseguindo' && s.vivo && !s.chefe && !s.agarra && Math.hypot(s.x - j.x, s.z - j.z) > b.solta_m) { s.nota = 0; s.mem.vale = false; s.alvo = null; mudar(S, s, 'vagando', 'fogos'); if (s.alvo === j || Math.hypot(s.x - j.x, s.z - j.z) < 30) caca++; }
    if (!j.dormindo) { this.d.diz(caca ? 'improviso.virada.largaram' : 'improviso.virada.comecou', 'medo', { lugar: this.onde() }); const g = sim.npcs.lista.find((n) => n.vivo && (n.segue || n.morador) && !n.desmaiado && Math.hypot(n.x - j.x, n.z - j.z) < 12); if (g) { palco.fala(g, this.d.sorte.um(frases('improviso.virada.companhia')), 7); sim.mente.aliviar({ solidao: b.alivio * 1.5, tristeza: b.alivio }); } else sim.mente.abalar({ tristeza: b.alivio * 0.5, motivo: t('improviso.virada.motivo') }); }
    sim.cronica.registrar(t('improviso.virada.cronica'), 0.8);
  }
  #estoura(daqui, grande, cor) { const { sim, v, b, palco } = this, s = this.d.sorte, x = v.x + s.entre(-26, 26), z = v.z + s.entre(-26, 26); this.sons.push({ em: sim.segundos + daqui, x, z, grande, cor, dist: palco.dist(x, z), luz: true }); }
  #ceu() { const { sim, b } = this; if (!this.sons.length) return; const l = this.sons; this.sons = []; for (const q of l) { if (q.em > sim.segundos) { this.sons.push(q); continue; } if (q.luz) { sim.eventos.emitir('fogos', { x: q.x, z: q.z, cor: q.cor, dist: q.dist, grande: q.grande }); this.sons.push({ ...q, luz: false, em: sim.segundos + Math.min(4, q.dist / b.vento_ms) }); } else sim.eventos.emitir('fogos:som', { x: q.x, z: q.z, dist: q.dist, grande: q.grande }); } }
  passo(dt) {
    if (!this.v || this.v.x === null) return; if ((this.rel -= dt) > 0) return; const d = 0.1 - Math.min(0, this.rel); this.rel = 0.1; this.#ceu(); if (!this.puxando) return; const { sim, v, b, palco } = this, j = sim.jogador;
    if (v.fase === 'show' && (this.tiro -= d) <= 0) { const s = this.d.sorte, resta = v.noite + b.show_min - sim.tempo.minutos; this.tiro = resta < 4 ? s.entre(0.12, 0.4) : s.entre(...b.tiro_s); if (palco.dist(v.x, v.z) < b.longe_m) this.#estoura(0, s.chance(0.35) || resta < 4, s.um(CORES)); }
    if ((this.puxa -= d) > 0) return; this.puxa = 1; this.#chama(); if (!j.vivo) return; const m = palco.dist(v.x, v.z); if (m < b.perto_m) { this.#multidao(m); if (!this.disse.praia && m < 45) { this.disse.praia = 1; this.d.diz('improviso.virada.praia', 'medo'); sim.mente.abalar({ panico: b.panico * 1.5, motivo: t('improviso.virada.motivo') }); } }
    else if (!this.disse.passaram && !j.dormindo) { const n = sim.serenados.perto(j.x, j.z, 22, j.k).filter((s) => s.costume === 'virada' && palco.aVista(Math.floor(s.x), Math.floor(s.z), s.k)).length; if (n >= 2) { this.disse.passaram = 1; this.d.diz('improviso.virada.passaram', 'medo'); sim.mapa.anotar({ texto: t('improviso.virada.nota.vazio'), tipo: 'pista', marca: 'virada' }); } }
  }
  /** Quem está na rua vai. Quem dormia de pé acorda com o clarão. Quem está trancado em casa fica. */
  #chama() { const { sim, d } = this, S = sim.serenados; for (const s of S.lista) { if (!s.vivo || s.costume || s.chefe || s.agarra || s.rasteja || s.comendo || s.k !== 0 || (s.foiEm ?? -1e9) > sim.segundos - this.b.volta_s || sim.mundo.comodo(Math.floor(s.x), Math.floor(s.z), 0)) continue; if (s.estado === 'dormente') { if (this.v.fase === 'show' && !s.oculto && d.sorte.chance(0.08)) { s.agito = Math.max(s.agito || 0, 0.6); despertar(S, s, 'som'); } continue; } if (SOLTOS.has(s.estado)) s.costume = 'virada'; } }
  #multidao(m) { const { sim, v, b, palco } = this, S = sim.serenados, s = this.d.sorte, cabe = limitar(sim.opcoes.populacao ?? 1, 0.4, 1.4), falta = Math.min(Math.round(b.multidao * cabe) - v.vieram, Math.round(b.lota * cabe) - S.perto(v.x, v.z, 45).length); for (let i = 0, t0 = 0, n = Math.min(4, falta); i < n && t0 < 30; t0++) { const a = s.entre(0, 6.283), r = s.entre(5, 38), x = v.x + Math.sin(a) * r, z = v.z + Math.cos(a) * r; if (!palco.livre(x, z, 0) || sim.mundo.comodo(Math.floor(x), Math.floor(z), 0) || palco.dist(x, z) < 26 || (m < 60 && !palco.escondido(Math.floor(x), Math.floor(z), 0, 26))) continue; const o = S.criar({ x, z, k: 0, ang: anguloPara(v.x - x, v.z - z), estado: 'vagando', umid: 0.9, tipo: 'comum' }); o.costume = 'virada'; v.vieram++; i++; } }
  #solta() { const { sim, v, d } = this; for (const s of sim.serenados.lista) if (s.costume === 'virada') { s.costume = null; s.recuo = d.sorte.entre(20, 60); s.centro = { x: v.x, z: v.z }; s.destino.vale = false; s.espera = d.sorte.entre(0.5, 9); } }
  costume(sis, s, dt, completo) {
    const { sim, v, b } = this, j = sim.jogador; if (!this.puxando || !SOLTOS.has(s.estado) || s.k !== 0) { s.costume = null; return false; }
    if (j.vivo && !j.veiculo && !j.escondido && j.k === s.k && Math.hypot(j.x - s.x, j.z - s.z) < b.pega_m && sim.mundo.ve(s.x, s.z, s.y + 1.4, j.x, j.z, j.y + 1)) { s.costume = null; s.foiEm = sim.segundos; s.nota = 1; lembrar(sis, s, j.x, j.z, j.k, 1, 'viu'); return false; }
    s.mem.vale = false; s.desconfia = 0; s.nota = 0; if (s.estado !== 'vagando') mudar(sis, s, 'vagando', 'fogos'); const dx = v.x - s.x, dz = v.z - s.z, m = Math.hypot(dx, dz), a0 = anguloPara(dx, dz), h = s.semente >>> 2, chega = 6 + (h % 30);
    if (m < chega || (v.fase === 'show' && (sim.segundos + h % 17) % 17 < 2.2)) { s.vel = 0; virar(s, a0, 2.4 * dt); return true; } // para e olha para o céu
    if (s.tVolta > sim.segundos) { const a = a0 + s.volta, r = ir(sis, s, s.x + Math.sin(a) * 7, s.z + Math.cos(a) * 7, 0, veloz(sis, s, sis.B.movimento.vagar) * b.anda, dt, completo, false); if (r === 'andou') return true; s.volta = -s.volta * 1.2; if (Math.abs(s.volta) > 2.6) s.volta = 0.7; return true; }
    const a = a0 + (((h >>> 5) % 9) - 4) * 0.05, p = Math.min(14, m), r = ir(sis, s, s.x + Math.sin(a) * p, s.z + Math.cos(a) * p, 0, veloz(sis, s, sis.B.movimento.vagar) * b.anda, dt, completo, false); if (r !== 'andou') { s.tVolta = sim.segundos + 4; s.volta ||= h & 1 ? 0.9 : -0.9; } else if (completo && (s.tPreso = (s.tPreso || 0) + dt) > 3) { if (Math.hypot(s.x - (s.px ?? 1e9), s.z - (s.pz ?? 1e9)) < 0.8) { s.tVolta = sim.segundos + 4; s.volta = (s.volta || (h & 1 ? 0.9 : -0.9)) * -1.2; if (Math.abs(s.volta) > 2.6) s.volta = 0.7; } s.tPreso = 0; s.px = s.x; s.pz = s.z; } return true;
  }

  // ---- salvar ----------------------------------------------------------------------------------------------------------
  salvar() { return this.v ? { v: this.v, disse: this.disse } : undefined; }
  carregar(d) {
    this.zerar(); const v = d?.v, n = Number.isFinite; if (!v || typeof v !== 'object' || !FASES.has(v.fase) || !n(v.noite)) return; const tem = n(v.x) && n(v.z); if (!tem && v.fase !== 'espera') return;
    this.v = { noite: v.noite, fase: v.fase, avisos: Number.isInteger(v.avisos) ? limitar(v.avisos, 0, 2) : 0, vieram: Number.isInteger(v.vieram) ? limitar(v.vieram, 0, 200) : 0, x: tem ? v.x : null, z: tem ? v.z : null, tipo: ['praia', 'agua', 'bairro'].includes(v.tipo) ? v.tipo : tem ? 'agua' : '', nome: typeof v.nome === 'string' ? v.nome.slice(0, 80) : '', central: typeof v.central === 'string' ? v.central : null }; for (const k of ['conta', 'falta', 'praia', 'passaram']) if (d.disse?.[k]) this.disse[k] = 1;
  }
}
