// O carro de som que não para. Toda noite, na mesma hora, passa a mesma gravação de venda. Atrás dela vem uma multidão. Quem dirige está vivo, e se parar morre.
// Regra de um só: enquanto a gravação toca, eles seguem e escutam, sem procurar ninguém (menos quem fica a pé no meio deles). Calou, avançam.
// Umas noites depois acaba a gasolina. O carro fica parado, cercado, tocando até a bateria morrer. Barulho forte longe dali tira eles de perto. Quem salva o motorista fica com o carro, e com o poder de levar a multidão embora.
// Comando: SomDoCarro { veiculo }. costume(...) guia quem segue (gancho em actors/serenado_mente.js). falante() → o carro que leva as cornetas no teto, para a cena.
import { limitar, anguloPara } from '../core/contas.js';
import { t, frases } from '../core/texto.js';
import { mistura, Sorteio } from '../core/sementes.js';
import { mudar, ir, veloz, virar } from '../actors/serenado_mente.js';
import { lembrar } from '../actors/serenado_sentidos.js';
const SOLTOS = new Set(['vagando', 'investigando', 'procurando']), FASES = new Set(['espera', 'roda', 'parado', 'livre', 'fim']);

export class Carro {
  constructor(d) { this.d = d; this.sim = d.sim; this.zerar(); }
  /** c: { fase, v (carro), s (quem dirige), nome, noite, proxima (minuto), toca, ate (minuto em que a bateria acaba, só parado), meus: [ids criados aqui] }. */
  zerar() { this.desvio = null; this.c = null; this.rel = 0; this.frase = 0; this.i = 0; this.disse = {}; this.puxa = 0; this.barulho = null; }
  get b() { return this.d.b.carro; }
  get palco() { return this.sim.acontecimentos.palco; }
  get agora() { return Math.floor(this.sim.tempo.minutos); }
  get V() { return this.sim.veiculos; }
  carro() { return this.c?.v ? this.V.porId(this.c.v) : null; }
  falante() { return this.carro(); }
  tocando() { const v = this.carro(); return v && this.c.toca && !v.queimado ? v : null; }
  ligar() {
    const { sim } = this; sim.eventos.em('jogador:nasceu', () => this.zerar());
    sim.comandos.registrar('SomDoCarro', { validar: (_, a) => this.motivo(a.veiculo), executar: () => { this.#som(!this.c.toca); return { toca: this.c.toca }; } });
    sim.interacoes.registrar((_, a) => { const v = a.tipo === 'veiculo' ? a.veiculo : null; return v && this.c?.v === v.id && this.c.fase === 'livre' ? [{ texto: t(`improviso.op.som_${this.c.toca ? 'cala' : 'toca'}`), comando: 'SomDoCarro', args: { veiculo: v }, prioridade: 57 }] : null; });
    sim.eventos.em('volante:parou', ({ veiculo, como }) => { if (this.c?.fase === 'roda' && veiculo?.id === this.c.v) this.#acabouRota(veiculo, como); });
    sim.eventos.em('som', (q) => { const v = this.tocando(); if (!v || !q || q.fonte?.serenado || q.fonte === v || q.tipo === 'buzina' || !sim.dados.sons[q.tipo]?.alerta) return; const d = Math.hypot(q.x - v.x, q.z - v.z); if (d > this.b.longe_m && d < (q.alcance ?? 0)) this.barulho = { x: q.x, z: q.z, k: q.k || 0, tipo: q.tipo }; });
  }
  motivo(v) { const { sim } = this, j = sim.jogador, c = this.c; if (!v || c?.v !== v.id || c.fase !== 'livre' || v.queimado) return t('improviso.motivo.sem_falante'); if (!j.vivo || j.dormindo || j.agarrado) return t('motivo.ocupado'); if (!this.V.dentro(v) && Math.hypot(v.x - j.x, v.z - j.z) > (v.f?.hl || 2.4) + 1.8) return t('motivo.longe'); if (!c.toca && this.#bateria(v) < this.b.minimo) return t('improviso.motivo.sem_bateria'); return null; }
  #bateria(v) { return v.pecas?.bateria > 0.05 ? v.carga ?? 0 : 0; }
  #som(liga) { const c = this.c; c.toca = liga; this.frase = 0; this.i = 0; this.d.diz(`improviso.carro.${liga ? 'liguei' : 'calei'}`, liga ? 'mundo' : 'medo'); if (!liga) this.#calou(this.carro()); }

  // ---- a hora dele --------------------------------------------------------------------------------------------------
  #noite(dia) { return (dia - 1) * 1440 + Math.round(this.b.hora * 60); }
  minuto(m) {
    const { sim, b, palco } = this, j = sim.jogador; if (!j.vivo || (sim.opcoes.npcs ?? 1) <= 0 || sim.opcoes.populacao === 0) return; const c = (this.c ||= { fase: 'espera', v: null, s: null, nome: '', noite: 0, proxima: this.#noite(b.dia), toca: false, ate: 0, meus: [] });
    if (c.fase === 'espera') { if (this.agora < c.proxima) return; if (this.agora > c.proxima + b.janela_min) { c.proxima = this.#noite(Math.floor(this.agora / 1440) + (this.agora % 1440 > b.hora * 60 ? 2 : 1)); return; } if (!sim.mundo.comodo(j.x, j.z, j.k) || j.k <= 1) this.#sair(); return; }
    const v = this.carro(); if (!v) return; if (c.fase === 'livre' && c.toca) { v.carga = Math.max(0, (v.carga ?? 0) - (v.motor === 'ligado' ? b.gasta_ligado : b.gasta_min) * (m || 1)); if (this.#bateria(v) < b.minimo * 0.5) { c.toca = false; this.d.diz('improviso.carro.morreu_som', 'medo'); this.#calou(v); } }
    if (c.fase === 'parado' && this.agora >= c.ate) { const g = this.#quem(); c.toca = false; if (palco.dist(v.x, v.z) < 60) { this.d.diz('improviso.carro.morreu_som', 'medo'); this.#calou(v, g); c.fase = 'livre'; c.perdido = true; } else this.#tarde(v, g); }
  }
  #quem() { return this.c?.s ? this.sim.npcs.porId(this.c.s) : null; }
  /** Entra pela rua, longe da vista, com a multidão atrás. Mesma ideia do carro que passa, em passo de gente. */
  #sair() {
    const { sim, b, palco: p } = this, c = this.c, j = sim.jogador, N = sim.npcs, A = sim.acontecimentos; if (N.volante.corridas.length) return; let q = null, l = null;
    for (let i = 0; i < 9 && !l; i++) { const r = p.naRua(b.de_m, b.ate_m), e = r && A.eixo(r.x, r.z, 14); if (!e || !sim.mundo.pronto(e.x, e.z) || p.dist(e.x, e.z) < b.de_m * 0.8 || !p.escondido(e.x, e.z, 0, 40) || this.V.lista.some((o) => Math.hypot(o.x - e.x, o.z - e.z) < 9)) continue; const w = N.volante.trajeto(e, { x: j.x + (j.x - e.x) * 1.1, z: j.z + (j.z - e.z) * 1.1 }); if (w.length < 2 || this.#perto([[e.x, e.z], ...w], j) > b.perto_m) continue; const c = this.#corredor(e, w); if (!c) continue; q = { x: c[0][0], z: c[0][1] }; l = c.slice(1); }
    if (!l) return; const s = new Sorteio(mistura(sim.semente, 'carro_som', c.noite)), v = p.carro({ modelo: 'van', x: q.x, z: q.z, ang: Math.atan2(l[0][0] - q.x, l[0][1] - q.z), sujeira: 0.8, sangue: Math.min(1, 0.4 + c.noite * 0.2), carga: 0.95, chaveOnde: 'ignicao', trancado: true }); if (!v) return;
    for (const k in v.pecas) if (v.pecas[k] !== null) v.pecas[k] = Math.max(v.pecas[k], 0.6); const tipo = this.V.modelo(v).combustiveis?.[0] || 'gasolina', ultima = c.noite >= b.noites; v.tanque[tipo] = ultima ? 0.6 : this.V.tanqueMax(v) * 0.3; if (v.f) v.f.sujo = true; const quem = { nome: c.nome || `${s.um(sim.dados.sumidos.m)} ${s.um(sim.dados.sumidos.sobrenomes)}`, sexo: 'm' }, g = p.gente({ x: q.x, z: q.z, ...quem, evento: 'carro_som', min: 20, conf: b.conf }); if (!g) { this.V.tirar(v); return; }
    this.V.sentarNo(v, 0, g); const r = N.volante.dirigir(g, v, l, { modo: 'passa', ms: b.anda_ms, plano: true }); if (!r) { g.veiculo = null; N.tirarDoMundo(g); this.V.tirar(v); return; } r.ate = this.agora + 90; Object.assign(c, { fase: 'roda', v: v.id, s: g.id, nome: g.nome, sexo: g.sexo, toca: true, meus: [], noite: c.noite + 1, ultima, perto: Infinity }); this.disse.passa = 0;
    const n = Math.round(b.gente * limitar(sim.opcoes.populacao ?? 1, 0.5, 1.4)), sx = -Math.sin(v.ang), sz = -Math.cos(v.ang); for (let i = 0, t0 = 0; i < n && t0 < n * 6; t0++) { const d = 5 + (t0 % (n * 2)) * 0.8, w = s.entre(-2.4, 2.4), x = v.x + sx * d + sz * w, z = v.z + sz * d - sx * w; if (!p.livre(x, z, 0) || !p.escondido(x, z, 0, 20)) continue; const o = sim.serenados.criar({ x, z, k: 0, ang: v.ang, estado: 'vagando', umid: 0.85, tipo: 'comum' }); o.costume = 'carro'; c.meus.push(o.id); i++; }
  }
  /** Por onde uma van passa entre os carros largados: a cada metro, os lados em que ela cabe inteira (largura e comprimento), e o caminho que menos guina. Rua fechada: null. */
  #corredor(de, l, eu) {
    const m = this.sim.mundo, P = [[de.x, de.z], ...l], A = [], N = 6, W = N * 2 + 1; for (let i = 1; i < P.length && A.length < 240; i++) { const [ax, az] = P[i - 1], [bx, bz] = P[i], L = Math.hypot(bx - ax, bz - az); if (L < 0.5) continue; const ux = (bx - ax) / L, uz = (bz - az) / L; for (let q = 0; q < L; q++) A.push([ax + ux * q, az + uz * q, -uz, ux]); } if (A.length < 12) return null;
    const livre = (x, z) => { const a = Math.floor(x), c = Math.floor(z); if (!m.pronto(a, c)) return true; if (Number.isNaN(m.altura(a, c, 0)) || m.solido(a, c, 0) || m.comodo(a, c, 0)) return false; return !carro(a, c); }, carro = (a, c) => { const g = a + c * 8192; return m.ocupacao.get(g) === 0 && !eu?.celulas?.includes(g); }, rente = (x, z) => { const a = Math.floor(x), c = Math.floor(z); return carro(a + 1, c) || carro(a - 1, c) || carro(a, c + 1) || carro(a, c - 1); };
    // folga de cada lado em cada metro: 0 bate, 1 raspa, 2 passa bem
    const F = A.map(([x, z, nx, nz]) => { const c = []; for (let w = -N - 2; w <= N + 2; w++) c.push(livre(x + nx * w, z + nz * w)); const perto = c.map((v, i) => v && rente(x + nx * (i - N - 2), z + nz * (i - N - 2))); return Array.from({ length: W }, (_, o) => (c[o + 1] && c[o + 2] && c[o + 3] ? (c[o] && c[o + 4] && !perto[o + 1] && !perto[o + 2] && !perto[o + 3] ? 2 : 1) : 0)); });
    const cabe = (i, o) => { let r = 2; for (let k = Math.max(eu ? 3 : 0, i - 3); k <= Math.min(A.length - 1, i + 3); k++) r = Math.min(r, F[k][o]); return r; }; let antes = null; const T = [];
    for (let i = 0; i < A.length; i++) { const C = new Array(W).fill(Infinity), V = new Array(W).fill(-1), g = i % 3 === 0 ? 1 : 0; for (let o = 0; o < W; o++) { const r = cabe(i, o), d = Math.abs(o - N); if (!r) continue; const paga = (r < 2 ? 12 : 0) + Math.abs(o - N - 1) * 0.12; if (!antes) { C[o] = d * 0.3 + paga; continue; } for (let a = Math.max(0, o - g); a <= Math.min(W - 1, o + g); a++) { const c = antes[a] + paga + Math.abs(a - o) * 2.5; if (c < C[o]) { C[o] = c; V[o] = a; } } } if (C.every((c) => c === Infinity)) return null; T.push(V); antes = C; }
    let o = antes.indexOf(Math.min(...antes)); const r = []; for (let i = A.length - 1; i >= 0; i--) { const [x, z, nx, nz] = A[i], d = o - N; if (i === 0 || i % 3 === 0 || i === A.length - 1) r.push([x + nx * d, z + nz * d]); if (i) o = T[i][o]; } return r.reverse();
  }
  #perto(l, j) { let d = Infinity; for (let i = 1; i < l.length; i++) { const [ax, az] = l[i - 1], [bx, bz] = l[i], L = (bx - ax) ** 2 + (bz - az) ** 2 || 1, u = limitar(((j.x - ax) * (bx - ax) + (j.z - az) * (bz - az)) / L, 0, 1); d = Math.min(d, Math.hypot(ax + (bx - ax) * u - j.x, az + (bz - az) * u - j.z)); } return d; }
  /** A rota acabou ou o carro enroscou. Longe da vista, some até amanhã; à vista, segue; enroscado de vez, é hoje que ele para. */
  #acabouRota(v, como) {
    const c = this.c, g = this.#quem(), N = this.sim.npcs; if (como === 'longe') { this.#embora(v, g); return; } if ((como === 'chegou' || como === 'preso') && g?.vivo && (c.voltas = (c.voltas || 0) + 1) < 9) for (const a of [0, 0.6, -0.6, 1.4, -1.4, Math.PI]) { const w = N.volante.trajeto(v, { x: v.x + Math.sin(v.ang + a) * 150, z: v.z + Math.cos(v.ang + a) * 150 }).filter(([x, z]) => Math.hypot(x - v.x, z - v.z) > 10), l = w.length > 1 ? this.#corredor(v, w, v) : null; if (!l) continue; const r = N.volante.dirigir(g, v, l.slice(1), { modo: 'passa', ms: this.b.anda_ms, plano: true }); if (r) { r.ate = this.agora + 90; return; } }
    if (this.palco.escondido(v.x, v.z, 0, 45)) { this.#embora(v, g); return; } this.#parou(v);
  }
  #embora(v, g) { if (g) { g.veiculo = null; v.bancos[0] = null; this.sim.npcs.tirarDoMundo(g); } this.V.tirar(v); this.#passou(); }
  /** Foi embora com a noite: quem veio atrás some junto, e quem era da rua ele levou. */
  #passou() { const c = this.c, S = this.sim.serenados; for (const s of [...S.lista]) if (s.costume === 'carro') { s.costume = null; if (this.palco.escondido(s.x, s.z, s.k, 24)) S.tirar(s); } Object.assign(c, { fase: 'espera', v: null, s: null, toca: false, meus: [], voltas: 0, proxima: this.#noite(Math.floor(this.agora / 1440) + 2) }); }
  #parou(v) {
    const c = this.c, { sim, b } = this; c.fase = 'parado'; c.ate = this.agora + b.bateria_h * 60; c.toca = true; sim.npcs.volante.corridas = sim.npcs.volante.corridas.filter((r) => r.v !== v.id); delete v.piloto; Object.assign(v.entrada, { acel: 0, volante: 0, freio: 1, forte: false }); if (v.motor === 'ligado') this.V.morrer(v, 'seco');
    const g = this.#quem(); if (g && this.palco.dist(v.x, v.z) < 70) { this.palco.fala(g, this.d.sorte.um(frases('improviso.carro.parou')), 6); this.d.diz('improviso.carro.vi_parar', 'medo'); } sim.mapa.anotar({ texto: t('improviso.carro.nota.parou'), x: v.x, z: v.z, tipo: 'pista', marca: 'carro_som' }); sim.cronica.registrar(t('improviso.carro.cronica.parou'), 0.4);
  }
  /** Calou. Quem escutava acorda do transe: avança em quem estiver dentro, ou em quem estiver perto. */
  #calou(v, quem) { if (!v) return; const { sim } = this, S = sim.serenados, j = sim.jogador, alvo = quem?.vivo ? quem : j.vivo && Math.hypot(j.x - v.x, j.z - v.z) < 16 ? j : null; for (const s of S.lista) { if (s.costume !== 'carro') continue; s.costume = null; if (!SOLTOS.has(s.estado) || !alvo || Math.hypot(s.x - v.x, s.z - v.z) > 18) continue; s.agito = 1; s.alvo = alvo; s.nota = 1; s.vendo = sim.segundos; lembrar(S, s, alvo.x, alvo.z, alvo.k, 1, 'viu'); mudar(S, s, 'perseguindo', 'viu'); } }
  /** Amanheceu e ninguém foi. O carro fica; ele, não. */
  #tarde(v, g) { const c = this.c, { sim, palco } = this; c.fase = 'livre'; c.perdido = true; for (const s of sim.serenados.lista) if (s.costume === 'carro') s.costume = null; if (g) { v.bancos[0] = null; g.veiculo = null; const nome = g.nome, sexo = g.sexo; sim.npcs.tirarDoMundo(g); const p = palco.livre(v.x + 2, v.z, 0) ? [v.x + 2, v.z] : [v.x - 2, v.z]; sim.acontecimentos.virar({ nome, apelido: nome.split(' ')[0], sexo, x: p[0], z: p[1], k: 0 }); } v.trancado = false; palco.bilhete('improviso.carro.bilhete', Math.floor(v.x + 1), Math.floor(v.z + 2), 0, { n: 0, valores: { nome: c.nome } }); }
  #salvar(v, g) {
    const c = this.c, { sim, palco } = this, p = this.V.saida(v, 0); if (!p) return; this.V.desembarcar(v, p, g); v.trancado = false; v.chaveOnde = 'ignicao'; c.fase = 'livre'; c.salvo = true; g.papel = { tipo: 'espera', x: g.x, z: g.z, k: g.k, ate: this.agora + 240, depois: { tipo: 'sumindo' } }; g.op.conf = limitar(Math.max(g.op.conf ?? 0, this.b.conf_salvo), -1, 1); sim.npcs.lembrar(g, 'salvou');
    palco.fala(g, this.d.sorte.um(frases('improviso.carro.salvo')), 7); this.d.diz('improviso.carro.salvei', 'mundo'); sim.mente.aliviar({ tristeza: 0.12, panico: 0.15 }); sim.cronica.registrar(t('improviso.carro.cronica.salvei', { nome: g.nome }), 0.7, { tipo: 'gente', ser: g.id });
  }

  // ---- a cada instante ------------------------------------------------------------------------------------------------
  passo(dt) {
    if ((this.rel -= dt) > 0) return; const d = 0.25 - Math.min(0, this.rel); this.rel = 0.25; const c = this.c, { sim, b, palco } = this, j = sim.jogador; if (!c || c.fase === 'espera' || c.fase === 'fim') return; const v = this.carro(); if (!v) { if (c.fase === 'roda') this.#passou(); return; }
    const m = palco.dist(v.x, v.z); if (this.barulho && this.tocando()) this.#distrair(v); if (!this.tocando()) return; if ((this.puxa -= d) <= 0) { this.puxa = 1; this.#puxar(v); } this.#gravacao(v, m, d); if (!j.vivo) return;
    const g = this.#quem(); if (c.fase === 'roda') { if (g && !g.vivo) { this.#parou(v); return; } c.perto = Math.min(c.perto ?? Infinity, m); if (c.ultima && m < b.para_m && (m > c.perto + 1.5 || m < 14)) { this.#parou(v); return; } if (!this.disse.passa && m < b.ve_m && palco.aVista(v.x, v.z, 0) && !j.dormindo) { this.disse.passa = 1; this.d.diz(c.noite > 1 ? 'improviso.carro.de_novo' : 'improviso.carro.vi', 'medo'); sim.mente.abalar({ panico: b.panico, motivo: t('improviso.carro.motivo') }); if (c.noite === 1) sim.mapa.anotar({ texto: t('improviso.carro.nota.hora', { hora: this.#hora() }), tipo: 'pista', marca: 'carro_som' }); } }
    else if (c.fase === 'parado' && g?.vivo && m < 3.4 && !j.agarrado && !sim.serenados.perto(v.x, v.z, b.limpo_m).some((s) => s.vivo && s.estado !== 'dormente')) this.#salvar(v, g);
  }
  #hora() { const h = Math.floor(this.b.hora), m = Math.round((this.b.hora - h) * 60); return `${h}h${String(m).padStart(2, '0')}`; }
  /** A mesma gravação, de novo e de novo. Entre uma e outra, às vezes, ele fala. */
  #gravacao(v, m, d) {
    const { sim, b } = this, c = this.c, j = sim.jogador; if ((this.frase -= d) > 0) return; this.frase = b.cada_s; sim.som.emitir({ tipo: 'musica', x: v.x, z: v.z, k: v.k, fonte: v, alcance: b.som_m }); if (m > b.ouve_m || j.dormindo || !j.vivo) return; const l = frases('improviso.carro.gravacao'), g = this.#quem(), fala = c.fase !== 'livre' && g?.vivo && this.i % 4 === 3, pedidos = frases(c.fase === 'parado' ? 'improviso.carro.preso' : 'improviso.carro.pede');
    const texto = fala ? pedidos[Math.floor(this.i / 4) % pedidos.length] : l[(this.i - Math.floor(this.i / 4)) % l.length]; this.i++; sim.eventos.emitir('radio', { texto, voz: 'aberta', estacao: t('improviso.carro.nome'), id: 'carro_som', rua: true, x: v.x, z: v.z, k: v.k, sinal: limitar(1.1 - m / b.ouve_m, 0.2, 1) });
    if (!this.disse.ouvi && m > 22) { this.disse.ouvi = 1; this.d.diz('improviso.carro.ouvi', 'medo'); }
  }
  /** Quem está solto por perto vai atrás. */
  #puxar(v) { const { sim, b } = this, S = sim.serenados; let n = 0; for (const s of S.lista) if (s.costume === 'carro') n++; if (n >= b.max) return; for (const s of S.perto(v.x, v.z, b.puxa_m)) { if (n >= b.max) return; if (!s.vivo || s.costume || s.chefe || s.agarra || s.rasteja || !SOLTOS.has(s.estado) || s.k !== v.k || (s.foiEm ?? -1e9) > sim.segundos - b.foge_s) continue; s.costume = 'carro'; n++; } }
  /** Barulho mais forte, longe daqui: uma parte larga o carro, vai ver e fica por lá um tempo. Depois a gravação chama de volta. É a janela de quem quer chegar no carro. */
  #distrair(v) { const q = this.barulho; this.barulho = null; const { sim, b } = this, S = sim.serenados; let n = 0; const g = this.#quem(), ate = sim.segundos + b.distrai_s; this.desvio = { x: q.x, z: q.z, k: q.k }; for (const s of S.lista) { const nele = !s.costume && g && s.alvo === g; if (!s.vivo || s.agarra || s.chefe || (!nele && (s.costume !== 'carro' || !SOLTOS.has(s.estado))) || !this.d.sorte.chance(b.distrai)) continue; if (nele) { s.alvo = null; s.nota = 0; mudar(S, s, 'vagando', 'carro'); s.costume = 'carro'; } s.desviado = ate; n++; } if (n > 2 && palcoPerto(this, v)) this.d.diz('improviso.carro.distrai', 'mundo'); }
  costume(sis, s, dt, completo) {
    const v = this.tocando(), { sim, b } = this, j = sim.jogador; if (!v || !SOLTOS.has(s.estado) || s.k !== v.k || s.atividade < sis.B.atividade.dorme + s.sono * 0.5) { if (!v || s.estado !== 'caido') s.costume = null; return false; }
    if (j.vivo && !j.veiculo && !j.escondido && j.k === s.k && Math.hypot(j.x - s.x, j.z - s.z) < b.pega_m && sim.mundo.ve(s.x, s.z, s.y + 1.4, j.x, j.z, j.y + 1)) { s.costume = null; s.foiEm = sim.segundos; s.nota = 1; lembrar(sis, s, j.x, j.z, j.k, 1, 'viu'); return false; }
    s.mem.vale = false; s.desconfia = 0; s.nota = 0; if (s.estado !== 'vagando') mudar(sis, s, 'vagando', 'carro'); if (this.desvio && s.desviado > sim.segundos) return this.#foiVer(sis, s, dt, completo); const h = s.semente >>> 3, para = Math.abs(v.vel || 0) < 0.35, hl = v.f?.hl || 2.4; let x, z; if (para) { const a = ((h % 97) / 97) * Math.PI * 2, r = hl + 0.5 + (h % 5) * 0.55; x = v.x + Math.sin(a) * r; z = v.z + Math.cos(a) * r; } else { const d = hl + 1.6 + (h % 11) * 1.05, w = (((h >>> 4) % 7) - 3) * 0.75, sx = Math.sin(v.ang), sz = Math.cos(v.ang); x = v.x - sx * d + sz * w; z = v.z - sz * d - sx * w; }
    const d = Math.hypot(x - s.x, z - s.z); if (d > (para ? 0.9 : 0.6)) { const r = ir(sis, s, x, z, v.k, Math.max(b.segue_ms * (d > 7 ? 1.35 : 1), veloz(sis, s, sis.B.movimento.vagar)), dt, completo, false); if (r === 'andou') return true; } s.vel = 0; virar(s, anguloPara(v.x - s.x, v.z - s.z), 3 * dt); return true;
  }
  /** No lugar do barulho: chega, para em volta e procura quem fez. */
  #foiVer(sis, s, dt, completo) { const q = this.desvio, h = s.semente >>> 4, a = ((h % 89) / 89) * Math.PI * 2, r = 1 + (h % 7) * 0.7, x = q.x + Math.sin(a) * r, z = q.z + Math.cos(a) * r; if (Math.hypot(x - s.x, z - s.z) > 1.2 && ir(sis, s, x, z, q.k, veloz(sis, s, sis.B.movimento.investigar), dt, completo, false) === 'andou') return true; s.vel = 0; virar(s, s.ang + Math.sin(this.sim.segundos * 0.7 + h) * 0.6, 1.6 * dt); return true; }

  // ---- salvar ----------------------------------------------------------------------------------------------------------
  salvar() { return this.c ? { c: this.c, disse: this.disse } : undefined; }
  carregar(d) {
    this.zerar(); if (!d || typeof d !== 'object') return; const n = Number.isFinite, txt = (v) => typeof v === 'string' && v.length > 0 && v.length < 120, c = d.c; for (const k of ['ouvi', 'passa']) if (d.disse?.[k]) this.disse[k] = 1; if (!c || !FASES.has(c.fase) || !n(c.proxima)) return;
    const vazio = !txt(c.v); this.c = { fase: vazio && c.fase !== 'fim' ? 'espera' : c.fase, v: vazio ? null : c.v, s: txt(c.s) ? c.s : null, nome: txt(c.nome) ? c.nome : '', ...(c.sexo === 'f' || c.sexo === 'm' ? { sexo: c.sexo } : {}), noite: Number.isInteger(c.noite) ? limitar(c.noite, 0, 99) : 0, proxima: c.proxima, toca: !!c.toca && !vazio, ate: n(c.ate) ? c.ate : 0, meus: (Array.isArray(c.meus) ? c.meus : []).filter(txt).slice(0, 60), ...(c.ultima ? { ultima: true } : {}), ...(c.salvo ? { salvo: true } : {}), ...(c.perdido ? { perdido: true } : {}), ...(Number.isInteger(c.voltas) ? { voltas: limitar(c.voltas, 0, 9) } : {}), ...(n(c.perto) ? { perto: c.perto } : {}) };
  }
}
const palcoPerto = (q, v) => q.palco.dist(v.x, v.z) < 60;
