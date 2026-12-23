// A Fila. Na porta de um posto de saúde eles esperam em pé, um atrás do outro, de olho aberto. Ninguém empurra. Uma voz no alto-falante chama a próxima senha, o primeiro dá meia-volta e vai para o fim.
// Quem entra no fim e anda junto não é notado. Quem fura, corre ou sangra faz a fila inteira virar a cabeça; sair de perto na hora ainda salva. Chegou a vez, a porta destranca: há gente viva lá dentro, e é a voz dela que os mantém ali.
// Se ninguém chamar, eles batem. "Atendimento encerrado" manda todos embora até a manhã seguinte. Barulho forte desmancha tudo.
// Comando: ChamarSenha { obj, que: 'proxima' | 'encerrar' }. costume(sis, s, dt, completo) → quem está na fila é guiado daqui (gancho em actors/serenado_mente.js).
import { limitar, anguloPara } from '../core/contas.js';
import { t, frases } from '../core/texto.js';
import { mistura, Sorteio } from '../core/sementes.js';
import { DX, DZ } from '../world/tabelas.js';
import { NADA } from '../world/mundo.js';
import { mudar, deitar, ir, veloz, virar } from '../actors/serenado_mente.js';
import { lembrar } from '../actors/serenado_sentidos.js';
const SOLTOS = new Set(['vagando', 'investigando', 'procurando']), CACA = new Set(['perseguindo', 'atacando']), QUE = ['proxima', 'encerrar'], EST = new Set(['anda', 'furada', 'fechada']);

export class Fila {
  constructor(d) { this.d = d; this.sim = d.sim; this.zerar(); }
  /** f: { pr, x, z (de fora da porta), dx, dz (de dentro), porta (id), nome, tipo, pts: [[x, z]] da porta para o fim, ids: [quem espera, em ordem], mo (quem chama), n (senha), est, volta (minuto), eu (lugar do jogador ou null), avisos }. */
  zerar() { this.f = null; this.rel = 0; this.passoEm = 0; this.olham = 0; this.vez = 0; this.fecha = 0; this.calado = 0; this.fora = 0; this.cheiro = 0; this.atendido = 0; this.lugar = new Map(); this.disse = {}; this.tenta = 0; this.barulho = null; }
  get b() { return this.d.b.fila; }
  get palco() { return this.sim.acontecimentos.palco; }
  get agora() { return Math.floor(this.sim.tempo.minutos); }
  ligar() {
    const { sim } = this, b = () => this.b; sim.eventos.em('jogador:nasceu', () => this.zerar());
    sim.comandos.registrar('ChamarSenha', { validar: (_, { obj, que }) => this.motivo(obj, que), executar: (_, { obj, que }) => sim.acoes.comecar({ nome: t(`improviso.fazendo.senha_${que}`), segundos: que === 'encerrar' ? b().encerra_s : b().fala_s, pose: 'falar', alvo: obj, aoFim: () => (que === 'encerrar' ? this.#encerrar() : this.#andar(true)) }) });
    sim.interacoes.registrar((_, a) => (a.tipo !== 'objeto' || !a.obj?.senha || !this.f ? null : QUE.map((que, i) => ({ texto: t(`improviso.op.senha_${que}`), comando: 'ChamarSenha', args: { obj: a.obj, que }, prioridade: 14 - i }))));
    sim.eventos.em('dialogo', ({ ser, no }) => { if (no === 'inicio' && ser && ser.id === this.f?.mo) this.#conversa(ser); });
    // só barulho forte de gente, e perto, tira eles da fila: grito de outro serenado eles nem escutam
    sim.eventos.em('som', (q) => { const f = this.f; if (f?.est !== 'anda' || !q || q.fonte?.serenado || q.tipo === 'batida_porta' || !sim.dados.sons[q.tipo]?.alerta) return; const m = this.#pt(Math.floor(f.ids.length / 2)); if (Math.hypot(q.x - m.x, q.z - m.z) < Math.min(q.alcance ?? sim.dados.sons[q.tipo].alcance ?? 0, this.b.quebra_m)) this.barulho = { x: q.x, z: q.z }; });
    sim.eventos.em('morte', ({ ser }) => { const f = this.f; if (f?.est === 'anda' && ser?.serenado && f.ids.includes(ser.id)) { f.ids.splice(f.ids.indexOf(ser.id), 1); if (this.palco.dist(ser.x, ser.z) < 9) this.#furar(); } });
  }
  motivo(obj, que) { if (!this.f || !obj?.senha || !QUE.includes(que)) return t('improviso.motivo.sem_fila'); const m = this.d.impede(); if (m) return m; if (!this.d.alcanca(obj)) return t('motivo.longe'); if (this.f.est !== 'anda') return t('improviso.motivo.sem_fila'); return null; }

  // ---- achar o lugar e montar ---------------------------------------------------------------------------------------
  minuto() {
    const { sim, b, palco } = this, j = sim.jogador; if (!j.vivo || sim.opcoes.populacao === 0) return; const f = this.f;
    if (!f) { if (sim.tempo.dia < b.dia || this.agora < this.tenta) return; this.tenta = this.agora + b.tenta_min; this.#escolher(); return; }
    if (f.est !== 'anda' && this.agora >= f.volta && palco.dist(f.x, f.z) > 14 && !palco.aVista(f.x, f.z)) { f.ids = f.ids.filter((id) => { const s = sim.serenados.porId(id); return !s || s.vivo; }); if (f.ids.length < b.min) { f.volta = this.agora + 1440; return; } f.est = 'anda'; f.avisos = 0; f.eu = null; }
  }
  #escolher() {
    const { sim, b, palco } = this, A = sim.acontecimentos, casa = this.d.casa, serve = (p) => p.estado !== 'habitada' && !p.grupo && !casa.minha(p) && !A.usado(p.id); const s = new Sorteio(mistura(sim.semente, 'fila', this.agora));
    for (const tipos of b.lugares) { const l = palco.predios(b.de_m, b.ate_m, (p) => tipos.includes(p.tipo) && serve(p)); while (l.length) { const p = l.splice(s.inteiro(0, l.length - 1), 1)[0]; if (palco.dist((p.x0 + p.x1) / 2, (p.z0 + p.z1) / 2) > b.cena_m) continue; if (this.#montar(p, s)) return; } }
  }
  /** Da porta para longe, uma célula por pessoa, sem encostar em si mesma. Tenta cada lado e fica com a mais comprida. */
  #caminho(e, quer) {
    const { palco } = this, m = this.sim.mundo, serve = (x, z) => palco.livre(x, z, 0) && palco.aoAr(x, z) && !m.predio(x, z, 0), sai = [0, 1, 2, 3].find((l) => e.fora.x - e.dentro.x === (l === 1 ? 1 : l === 3 ? -1 : 0) && e.fora.z - e.dentro.z === (l === 2 ? 1 : l === 0 ? -1 : 0)); if (sai === undefined || !serve(e.fora.x, e.fora.z)) return []; let melhor = [];
    for (const lado of [1, 3]) for (let reto = 0; reto < 4; reto++) {
      const l = [[e.fora.x, e.fora.z]], tem = new Set([`${l[0]}`]), anda = (dir) => { const [x, z] = l.at(-1), a = x + (dir === 1 ? 1 : dir === 3 ? -1 : 0), c = z + (dir === 2 ? 1 : dir === 0 ? -1 : 0); if (tem.has(`${a},${c}`) || !serve(a, c) || m.passo(x, z, 0, dir) === NADA) return false; for (const [p, q] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if ((a + p !== x || c + q !== z) && tem.has(`${a + p},${c + q}`)) return false; l.push([a, c]); tem.add(`${a},${c}`); return true; };
      for (let i = 0; i < reto && anda(sai); i++); let dir = (sai + lado) % 4, preso = 0; while (l.length < quer && preso < 4) { if (anda(dir)) { preso = 0; continue; } preso++; if (anda(sai) && anda(sai)) { dir = (dir + 2) % 4; preso = 0; } else dir = (dir + (preso % 2 ? 2 : 1)) % 4; } if (l.length > melhor.length) melhor = l;
    } return melhor;
  }
  #montar(p, s) {
    const { sim, b, palco } = this, m = sim.mundo, n = Math.round(b.gente * limitar(sim.opcoes.populacao ?? 1, 0.5, 1.4)); let e = null, pts = []; const es = palco.entradas(p); if (!es.length || es.some((q) => q.obj.quebrada)) return false; for (const q of es) { if (q.fora.k !== 0 || q.dentro.k !== 0 || !m.comodo(q.dentro.x, q.dentro.z, 0)) continue; const l = this.#caminho(q, n + 4); if (l.length > pts.length) { pts = l; e = q; } }
    if (!e || pts.length < b.min + 4) return false; if (pts.some(([x, z]) => !palco.escondido(x + 0.5, z + 0.5, 0, 20))) return false; const sala = palco.comodos(p, (c) => c.id === m.comodo(e.dentro.x, e.dentro.z, 0).id)[0], lugar = sala && this.#dentro(sala, e); if (!lugar) return false;
    const g = palco.gente({ ...palco.alguem(), x: lugar.x + 0.5, z: lugar.z + 0.5, k: 0, min: 8, espera: 30 * 1440, conf: b.conf, evento: 'fila' }); if (!g) return false; const mesa = palco.porPerto('mesa_som', lugar.x, lugar.z, 0, 0, { senha: true }, 2); if (!mesa) { sim.npcs.tirarDoMundo(g); return false; }
    sim.acontecimentos.usar(p.id); for (const q of palco.entradas(p)) if (!q.obj.quebrada) m.mudar(q.obj, { aberta: false, trancada: true });
    const nome = `${sim.mapa.nomeDoPredio(p)}, ${sim.mapa.bairro(e.fora.x, e.fora.z).nome}`; this.f = { pr: p.id, x: e.fora.x + 0.5, z: e.fora.z + 0.5, dx: e.dentro.x + 0.5, dz: e.dentro.z + 0.5, porta: e.obj.id, nome, tipo: p.tipo, pts, ids: [], mo: g.id, n: s.inteiro(140, 380), est: 'anda', volta: 0, eu: null, avisos: 0 };
    const comida = b.comida.includes(p.tipo); for (const item of palco.itens(b.guarda[comida ? 'comida' : 'remedio'])) { const v = palco.noComodo(sala) || lugar; m.por({ tipo: 'item_chao', x: v.x, z: v.z, k: 0, item }); }
    for (let i = 0; i < Math.min(n, pts.length - 4); i++) { const [x, z] = pts[i], [ax, az] = pts[i - 1] || [e.dentro.x, e.dentro.z], q = sim.serenados.criar({ x: x + 0.5, z: z + 0.5, k: 0, ang: anguloPara(ax - x, az - z), estado: 'vagando', umid: 0.7, tipo: 'comum' }); q.costume = 'fila'; this.f.ids.push(q.id); }
    this.#lugares(); return true;
  }
  /** Um canto da sala de onde se vê a porta sem ficar colado nela. */
  #dentro(sala, e) { let m = null, n = -1; for (let i = 0; i < 12; i++) { const v = this.palco.noComodo(sala, (x, z) => Math.hypot(x - e.dentro.x, z - e.dentro.z) > 1.5); if (!v) break; const d = Math.min(6, Math.hypot(v.x - e.dentro.x, v.z - e.dentro.z)); if (d > n) { n = d; m = v; } } return m; }

  // ---- quem está na fila --------------------------------------------------------------------------------------------
  /** Lugar de cada um agora: quem está atrás do jogador fica uma casa para trás. */
  #lugares() { const f = this.f; this.lugar.clear(); f.ids.forEach((id, i) => this.lugar.set(id, f.eu !== null && i >= f.eu ? i + 1 : i)); }
  #pt(i) { const l = this.f.pts, p = l[Math.min(i, l.length - 1)]; return { x: p[0] + 0.5, z: p[1] + 0.5 }; }
  /** Guia um deles. Devolve false quando ele não está mais na fila e volta a ser como os outros. */
  /** Dá para ver a fila: a porta, ou qualquer um dos que esperam. Quem chega pelo fim dela também repara. */
  #vejo(m) { const { b, palco } = this, f = this.f; if (m < b.ve_m && palco.aVista(f.x, f.z, 0)) return true; for (let i = f.ids.length - 1; i >= 0; i -= 4) { const s = this.sim.serenados.porId(f.ids[i]); if (s?.vivo && palco.dist(s.x, s.z) < b.ve_m * 0.7 && palco.aVista(s.x, s.z, s.k)) return true; } return false; }
  costume(sis, s, dt, completo) {
    const f = this.f, i = this.lugar.get(s.id); if (f?.est === 'fechada' && this.agora < f.sai) return this.#sair(sis, s, dt, completo); if (f?.est !== 'anda' || i === undefined) { s.costume = null; return false; } if (s.estado === 'dormente' || s.estado === 'caido' || s.estado === 'despertando') return false; if (!SOLTOS.has(s.estado)) return false;
    s.mem.vale = false; s.desconfia = 0; s.nota = 0; s.canta = 0; if (s.estado !== 'vagando') mudar(sis, s, 'vagando', 'fila');
    if (s.atividade < sis.B.atividade.dorme + s.sono * 0.5) { s.vel = 0; s.postura = 'congelado'; deitar(sis, s); mudar(sis, s, 'dormente', 'secou'); return true; } // seco, trava em pé no lugar, de olho aberto
    const p = this.#pt(i), d = Math.hypot(p.x - s.x, p.z - s.z), j = this.sim.jogador; if (d > 0.5) { const r = ir(sis, s, p.x, p.z, 0, veloz(sis, s, sis.B.movimento.vagar), dt, completo, false); if (r === 'andou' && s.vel > 0.05) return true; } s.vel = 0; const q = i ? this.#pt(i - 1) : { x: f.dx, z: f.dz }; virar(s, this.olham > 0 ? anguloPara(j.x - s.x, j.z - s.z) : anguloPara(q.x - s.x, q.z - s.z), (this.olham > 0 ? 5 : 2) * dt); return true;
  }
  /** Mandaram voltar amanhã: vão embora devagar, cada um para um lado, sem ouvir gemido nem batida. Só quem encosta neles na rua é visto. */
  #sair(sis, s, dt, completo) {
    const f = this.f, { sim } = this, j = sim.jogador; if (!SOLTOS.has(s.estado) || s.k !== 0) { s.costume = null; return false; } const fora = Math.hypot(s.x - f.x, s.z - f.z);
    if (j.vivo && !j.veiculo && !j.escondido && j.k === s.k && Math.hypot(j.x - s.x, j.z - s.z) < this.b.solta_m * 0.8 && sim.mundo.predio(j.x, j.z, j.k)?.id !== f.pr && sim.mundo.ve(s.x, s.z, s.y + 1.4, j.x, j.z, j.y + 1)) { s.costume = null; s.nota = 1; lembrar(sis, s, j.x, j.z, j.k, 1, 'viu'); return false; }
    s.mem.vale = false; s.desconfia = 0; s.nota = 0; s.canta = 0; if (s.estado !== 'vagando') mudar(sis, s, 'vagando', 'fila'); if (fora > 40) { s.costume = null; s.recuo = 30; s.centro = { x: f.x, z: f.z }; s.destino.vale = false; return true; } if (s.espera > 0) { s.espera -= dt; s.vel = 0; return true; }
    const h = s.semente >>> 3, a = (fora > 1.5 ? anguloPara(s.x - f.x, s.z - f.z) : anguloPara(f.dx - f.x, f.dz - f.z)) + ((h % 13) - 6) * 0.12 + (s.volta || 0), r = ir(sis, s, s.x + Math.sin(a) * 8, s.z + Math.cos(a) * 8, 0, veloz(sis, s, sis.B.movimento.vagar) * 1.1, dt, completo, false); if (r !== 'andou') { s.volta = (s.volta ? -s.volta * 1.3 : h & 1 ? 0.8 : -0.8); if (Math.abs(s.volta) > 3) s.volta = 0; } return true;
  }

  // ---- a cada instante ------------------------------------------------------------------------------------------------
  passo(dt) {
    const f = this.f; if (!f) return; if ((this.rel -= dt) > 0) return; const d = 0.25 - Math.min(0, this.rel); this.rel = 0.25; const { sim, b, palco } = this, j = sim.jogador; if (!sim.mundo.pronto(f.x, f.z) || palco.dist(f.x, f.z) > 130) return; if (this.atendido > 0) this.atendido -= d; if (f.est === 'fechada' && this.agora < f.sai) for (const id of f.ids) { const s = sim.serenados.porId(id); if (s?.vivo && !s.costume && SOLTOS.has(s.estado) && !s.mem.vale && Math.hypot(s.x - f.x, s.z - f.z) < 38) s.costume = 'fila'; } if (f.est !== 'anda' || !j.vivo) return;
    const S = sim.serenados; let vivos = 0, secos = 0; if (this.barulho) { const q = this.barulho; this.barulho = null; this.d.diz('improviso.fila.barulho', 'medo'); this.#desmanchar(q); return; } for (const id of f.ids) { const s = S.porId(id); if (!s?.vivo) continue; vivos++; if (s.estado === 'dormente') secos++; else if (CACA.has(s.estado)) { this.#furar(s.alvo); return; } s.costume = 'fila'; }
    this.#lugares(); const chama = this.#quemChama(), dentro = sim.mundo.predio(j.x, j.z, j.k)?.id === f.pr; this.#silencio(d, chama, dentro, vivos); if (f.est !== 'anda') return;
    if (this.vez > 0) this.#naVez(d, dentro); else if (this.fecha > 0) this.#fechando(d, dentro); else if ((this.passoEm -= d) <= 0) { this.passoEm = b.passo_s; if (chama && secos < vivos / 2) this.#andar(false); }
    if (f.est === 'anda' && !dentro && !j.dormindo && j.k === 0) this.#jogador(d, secos >= vivos, chama);
  }
  #quemChama() { const g = this.sim.npcs.porId(this.f.mo); return g?.vivo && !g.segue && !g.morador && Math.hypot(g.x - this.f.dx, g.z - this.f.dz) < 14 ? g : null; }
  /** Passa a senha: o primeiro dá meia-volta e vai para o fim. */
  #andar(minha) {
    const f = this.f, { b, palco } = this; if (!f || f.est !== 'anda') return; f.n++; this.calado = 0; this.passoEm = b.passo_s; if (!minha && palco.dist(f.x, f.z) < b.ouve_m && !this.sim.jogador.dormindo) this.sim.eventos.emitir('radio', { texto: t('improviso.fila.senha', { n: f.n }), voz: this.#quemChama()?.sexo === 'm' ? 'homem' : 'mulher', estacao: t('improviso.fila.falante'), id: 'fila', rua: true, x: f.x, z: f.z, k: 0, sinal: limitar(1.1 - palco.dist(f.x, f.z) / b.ouve_m, 0.2, 1) });
    if (f.eu === 0) { this.#chegou(); return; } const id = f.ids.shift(); if (id) f.ids.push(id); if (f.eu !== null) { f.eu--; this.fora = 0; const k = f.eu; if (k === 0) this.d.diz('improviso.fila.proximo', 'medo'); else if (k % 5 === 0) this.d.diz('improviso.fila.faltam', 'mundo', { n: k }); else if (k % 3 === 1) this.d.diz('improviso.fila.espera', 'corpo'); } this.#lugares();
  }
  #porta() { const o = this.sim.mundo.objetos.get(this.f.porta); return o && !o.quebrada ? o : null; }
  #tranca(v) { const o = this.#porta(); if (o) this.sim.mundo.mudar(o, v ? { aberta: false, trancada: true } : { trancada: false }); }
  #chegou() { const g = this.#quemChama(); if (!g) return; this.vez = this.b.vez_s; this.#tranca(false); this.palco.som('porta', this.f.x, this.f.z, 0, 6); this.palco.fala(g, this.d.sorte.um(frases('improviso.fila.entra')), 5); this.d.diz('improviso.fila.destrancou', 'medo'); }
  #naVez(d, dentro) { const f = this.f; if (dentro) { this.vez = 0; f.eu = null; this.fecha = this.b.fecha_s; this.d.diz('improviso.fila.fecha', 'medo'); return; } if ((this.vez -= d) > 0) return; this.vez = 0; this.#tranca(true); if (f.eu !== null) { f.eu = f.ids.length; this.d.diz('improviso.fila.perdi', 'mundo'); } this.passoEm = 3; }
  #fechando(d, dentro) {
    const o = this.#porta(), f = this.f; if (o && !o.aberta) { this.fecha = 0; this.passoEm = 4; f.avisos = 0; if (!dentro) return; this.#tranca(true); if (!f.entrei) { f.entrei = true; this.d.diz('improviso.fila.dentro', 'mundo'); this.sim.mente.aliviar({ panico: 0.15 }); this.sim.cronica.registrar(t('improviso.fila.cronica.entrei'), 0.5, { tipo: 'gente', ser: f.mo }); } return; }
    if ((this.fecha -= d) <= 0) { this.fecha = 0; this.#furar(); }
  }
  /** Sem voz, eles esperam um pouco. Depois batem. */
  #silencio(d, chama, dentro, vivos) {
    const { b } = this, f = this.f; if (chama || !dentro || !vivos) { this.calado = 0; return; } const antes = this.calado; this.calado += d; if (antes < b.calou_s / 2 && this.calado >= b.calou_s / 2) { this.palco.som('batida_porta', f.x, f.z, 0, 14); this.d.diz('improviso.fila.calou', 'medo'); } if (this.calado < b.calou_s) return; this.calado = 0; this.d.diz('improviso.fila.batem', 'medo'); this.sim.mente.abalar({ panico: b.panico, motivo: t('improviso.fila.motivo') }); this.#desmanchar({ x: f.dx, z: f.dz });
  }

  // ---- o jogador perto da fila ------------------------------------------------------------------------------------------
  #jogador(d, dormem, chama) {
    const { sim, b, palco } = this, f = this.f, j = sim.jogador, n = f.ids.length, dist = (i) => { const p = this.#pt(i); return Math.hypot(p.x - j.x, p.z - j.z); }; let i0 = 0, m = Infinity; for (let i = 0; i < n + (f.eu === null ? 0 : 1); i++) { const q = dist(i); if (q < m) { m = q; i0 = i; } }
    if (!this.disse.vi && !sim.jogador.dormindo && this.#vejo(m)) { this.disse.vi = 1; this.d.diz('improviso.fila.vi', 'medo'); sim.mente.abalar({ panico: b.panico, motivo: t('improviso.fila.motivo') }); sim.mapa.anotar({ texto: t('improviso.fila.nota', { nome: f.nome }), x: f.x, z: f.z, tipo: 'pista', marca: 'fila' }); }
    if (dormem) { this.olham = 0; if (chama && Math.hypot(f.x - j.x, f.z - j.z) < 1.6 && this.fecha <= 0) { this.vez = b.vez_s; this.#tranca(false); palco.fala(chama, this.d.sorte.um(frases('improviso.fila.entra_seco')), 5); } return; }
    if (this.olham > 0) { if (m > b.solta_m || (f.eu !== null && dist(f.eu) < 0.9 && j.vel < 1)) { this.olham = 0; this.cheiro = 0; this.d.diz('improviso.fila.voltaram', 'mundo'); } else if ((this.olham -= d) <= 0) this.#furar(); return; }
    if (this.atendido > 0) return; if (j.vel > b.corre && m < 6) { this.#olhar('corri'); return; }
    if (f.eu === null) { const fim = dist(n); if (fim < 0.95 && fim <= m) { f.eu = n; this.fora = 0; this.cheiro = 0; this.#lugares(); this.d.diz('improviso.fila.entrei', 'mundo', { n: n }); return; } if (!this.disse.fim && fim < 4) { this.disse.fim = 1; this.d.diz('improviso.fila.lugar', 'mundo'); } if (m < b.fura_m && !(i0 === n - 1 && fim < 1.8)) this.#olhar('furei'); return; }
    if (sim.saude.sangrando(j) > b.sangue) { const a = this.cheiro; this.cheiro += d; if (a < b.cheira_s * 0.4 && this.cheiro >= b.cheira_s * 0.4) this.d.diz('improviso.fila.cheiro', 'medo'); if (this.cheiro > b.cheira_s) { this.#olhar('sangue'); return; } } else this.cheiro = 0;
    const meu = dist(f.eu); if (meu < b.lugar_m) { this.fora = 0; return; } if (i0 < f.eu - 1 && m < b.fura_m) { this.#olhar('furei'); return; } if ((this.fora += d) < b.tolera_s) return; this.fora = 0; f.eu = null; this.#lugares(); this.d.diz('improviso.fila.sai', 'mundo');
  }
  /** A fila inteira vira a cabeça. Ainda dá para se afastar, umas poucas vezes. */
  #olhar(por) { const { b, sim } = this, f = this.f; f.avisos++; if (f.avisos > b.avisos) { this.#furar(); return; } this.olham = b.graca_s; this.d.diz(`improviso.fila.olham.${por}`, 'medo'); sim.mente.abalar({ panico: b.panico, motivo: t('improviso.fila.motivo') }); sim.eventos.emitir('ameaca', { ser: sim.serenados.porId(f.ids[0]) }); }
  #manha() { const m = this.agora + 240, h = this.b.volta_h * 60, d = Math.floor(m / 1440); return m <= d * 1440 + h ? d * 1440 + h : (d + 1) * 1440 + h; }
  #acaba(est) { const f = this.f; f.est = est; f.eu = null; f.volta = this.#manha(); this.olham = this.vez = this.fecha = this.calado = 0; this.lugar.clear(); const l = f.ids.map((id) => this.sim.serenados.porId(id)).filter((s) => s?.vivo); for (const s of l) if (s.costume === 'fila') s.costume = null; return l; }
  #furar(quem) { const S = this.sim.serenados, eu = this.sim.jogador, j = quem?.vivo ? quem : eu; for (const s of this.#acaba('furada')) { if (!SOLTOS.has(s.estado)) continue; s.agito = 1; s.alvo = j; s.nota = 1; s.vendo = this.sim.segundos; lembrar(S, s, j.x, j.z, j.k, 1, 'viu'); mudar(S, s, 'perseguindo', 'viu'); } if (j !== eu) return; this.d.diz('improviso.fila.furou', 'medo'); this.sim.mente.abalar({ panico: this.b.panico * 2, motivo: t('improviso.fila.motivo') }); this.sim.cronica.registrar(t('improviso.fila.cronica.furei'), 0.4); }
  /** Sem culpado à vista: vão atrás do barulho, ou da porta que parou de responder. */
  #desmanchar(onde) { const S = this.sim.serenados; for (const s of this.#acaba('furada')) if (onde && SOLTOS.has(s.estado)) { s.agito = Math.max(s.agito, 0.6); lembrar(S, s, onde.x, onde.z, 0, 1, 'som:batida_porta'); mudar(S, s, 'investigando', 'som:batida_porta'); } }
  #encerrar() { const f = this.f; if (f?.est !== 'anda') return; f.sai = this.agora + Math.ceil(this.b.recuo_s / 2.5); for (const s of this.#acaba('fechada')) { if (SOLTOS.has(s.estado)) s.costume = 'fila'; s.volta = 0; s.espera = this.d.sorte.entre(0.3, 5); s.destino.vale = false; s.nota = 0; s.mem.vale = false; } this.atendido = this.b.recuo_s; this.d.diz('improviso.fila.encerrei', 'mundo'); this.sim.cronica.registrar(t('improviso.fila.cronica.encerrei'), 0.5); }
  #conversa(g) { const f = this.f, fase = f.est === 'fechada' ? 'fechada' : f.falou ? 'depois' : 'primeira'; if (f.falou === fase) return; f.falou = fase; this.sim.npcs.conversar.diz(this.d.sorte.um(frases(`improviso.fila.ela.${fase}`)).replace('{nome}', g.nome)); }

  // ---- salvar ----------------------------------------------------------------------------------------------------------
  salvar() { return this.f || Object.keys(this.disse).length ? { f: this.f, disse: this.disse } : undefined; }
  carregar(d) {
    this.zerar(); if (!d || typeof d !== 'object') return; const n = Number.isFinite, txt = (v) => typeof v === 'string' && v.length > 0 && v.length < 160, id = (v) => txt(v) || Number.isInteger(v); for (const k of ['vi', 'fim']) if (d.disse?.[k]) this.disse[k] = 1;
    const f = d.f; if (!f || typeof f !== 'object' || !id(f.pr) || ![f.x, f.z, f.dx, f.dz, f.n].every(n) || !id(f.porta) || !id(f.mo) || !txt(f.nome) || !EST.has(f.est)) return; const pts = (Array.isArray(f.pts) ? f.pts : []).filter((p) => Array.isArray(p) && Number.isInteger(p[0]) && Number.isInteger(p[1])).slice(0, 60).map((p) => [p[0], p[1]]), ids = (Array.isArray(f.ids) ? f.ids : []).filter(txt).slice(0, 40); if (pts.length < 4) return;
    this.f = { pr: f.pr, x: f.x, z: f.z, dx: f.dx, dz: f.dz, porta: f.porta, nome: f.nome, tipo: txt(f.tipo) ? f.tipo : '', pts, ids, mo: f.mo, n: Math.round(f.n), est: f.est, volta: n(f.volta) ? f.volta : 0, ...(n(f.sai) ? { sai: f.sai } : {}), eu: Number.isInteger(f.eu) && f.eu >= 0 && f.eu <= ids.length ? f.eu : null, avisos: Number.isInteger(f.avisos) ? limitar(f.avisos, 0, 9) : 0, ...(f.entrei ? { entrei: true } : {}), ...(['primeira', 'depois', 'fechada'].includes(f.falou) ? { falou: f.falou } : {}) }; this.#lugares();
  }
}
