// O Sinaleiro. Lindolfo prometeu levar o 1187 de volta ao portão e não largou os bastões. De noite, na neblina ou com a pista acesa, ele anda pelo pátio e uma tropa anda com ele.
// Bastões balançando: a tropa anda e não repara em ninguém que não esbarre nela. Apito curto: vai cruzar. Bastões cruzados: tudo para e escuta, e quem se mexer à vista dele é o único que se mexeu.
// Ele não corre atrás de ninguém. Caído, larga os bastões, e a pessoa passa a mandar parar por alguns segundos. Comando: Sinalizar { item }.
// Os corpos são serenados comuns com costume 'sinaleiro' (ele) ou 'sinal' (tropa); o gancho é o mesmo da fila (sim/improviso.js).
import { t } from '../core/texto.js';
import { anguloPara, limitar } from '../core/contas.js';
import { mudar, ir, veloz, virar, pose } from '../actors/serenado_mente.js';
import { lembrar } from '../actors/serenado_sentidos.js';
/** Por onde ele anda: do 1187 ao portão 2, e o pátio dos hangares. */
const RONDA = [[1012, 4838], [1008, 4900], [990, 4962], [968, 5010], [940, 5040], [966, 5090], [990, 5140], [1000, 5200], [1000, 5270], [990, 5330], [978, 5392], [976, 5440], [984, 5490], [1012, 5530]];
const OBEDECE = new Set(['vagando', 'investigando', 'procurando', 'perseguindo', 'atacando']), CACA = new Set(['perseguindo', 'atacando']);
export class Sinaleiro {
  constructor(a) { this.a = a; this.sim = a.sim; this.zerar(); }
  /** fase: 'aceno' (andam) | 'apito' (vai cruzar) | 'cruza' (ninguém se mexe) | 'aponta' (viu alguém). */
  zerar() { this.s = null; this.id = null; this.morto = false; this.fase = 'aceno'; this.t = 0; this.dur = 12; this.mexeu = 0; this.tenta = 2; this.ponto = 0; this.sentido = 1; this.gela = null; this.podeEm = 0; this.toque = 0; this.viuLonge = false; this.lento = 0; this.indo = null; }
  get b() { return this.a.b.sinaleiro; }
  get S() { return this.sim.serenados; }
  ligar() {
    const { sim, a } = this, I = sim.improviso; I.sinaleiro = { costume: (sis, s, dt, c) => this.#guia(sis, s, dt, c) }; I.sinal = { costume: (sis, s, dt, c) => this.#tropa(sis, s, dt, c) };
    sim.eventos.em('morte', ({ ser }) => { if (ser && ser.id === this.id) this.#caiu(ser); });
    sim.eventos.em('som', (q) => { if (!this.s || !q || q.fonte?.serenado || !sim.dados.sons[q.tipo]?.alerta || !((q.alcance ?? sim.dados.sons[q.tipo].alcance) >= 85)) return; for (const s of this.S.perto(this.s.x, this.s.z, this.b.manda_m)) if (s.costume === 'sinal' && Math.hypot(q.x - s.x, q.z - s.z) < q.alcance && (s.semente & 1)) { s.costume = null; lembrar(this.S, s, q.x, q.z, q.k ?? 0, 0.9, 'som:' + q.tipo); mudar(this.S, s, 'investigando', 'som:' + q.tipo); } });
    const bastao = (q) => (q?.item && sim.itens.tem(q.item, 'bastoes_sinaleiro') ? q.item : a.sim.improviso.achar(['bastoes_sinaleiro']));
    sim.comandos.registrar('Sinalizar', { validar: (_, q) => { const i = bastao(q); return !i ? t('aeroporto.motivo.sem_bastao') : a.impede() || ((i.carga ?? 1) < this.b.bastao_carga ? t('aeroporto.motivo.bastao_fraco') : sim.segundos < this.podeEm ? t('aeroporto.motivo.bastao_espera') : null); }, executar: (_, q) => { const i = bastao(q); sim.acoes.comecar({ nome: t('aeroporto.fazendo.sinalizar'), segundos: 0.8, pose: 'maos_ao_alto', aoFim: () => this.#cruzei(i) }); } });
    sim.interacoes.registrar((_, al) => (al.tipo === 'item' && sim.itens.tem(al.item, 'bastoes_sinaleiro') ? [{ texto: t('aeroporto.op.sinalizar'), comando: 'Sinalizar', args: { item: al.item }, prioridade: 14 }] : null));
  }
  /** Hora dele: noite, neblina ou pista acesa. */
  hora() { const h = this.sim.tempo.hora, [de, ate] = this.b.noite, c = this.sim.clima.agora(980, 5100); return h >= de || h < ate || (c.neblina || 0) > 0.45 || this.a.forca.viva('pista'); }
  #zona(x, z, folga = 0) { const [x0, z0, x1, z1] = this.b.zona; return x > x0 - folga && x < x1 + folga && z > z0 - folga && z < z1 + folga; }
  dist(q = this.sim.jogador) { return this.s ? Math.hypot(this.s.x - q.x, this.s.z - q.z) : Infinity; }
  // ---- chegar e ir embora ---------------------------------------------------------------------------------------
  #chegar() {
    const { sim, b, S } = this, j = sim.jogador, p = sim.acontecimentos.palco; if (this.morto || sim.opcoes.populacao === 0 || sim.tempo.dia < b.dia_min || !j.vivo || !this.#zona(j.x, j.z, 40) || !this.hora()) return;
    if (this.id) { const v = S.porId(this.id); if (v?.vivo) { this.s = v; v.costume = 'sinaleiro'; return; } }
    const l = RONDA.map(([x, z], i) => [Math.hypot(x - j.x, z - j.z), i, x, z]).filter(([d, , x, z]) => d > b.nasce_m[0] && d < b.nasce_m[1] * 1.6 && sim.mundo.pronto(x, z)).sort((q, w) => q[0] - w[0]); const m = l.find(([, , x, z]) => p.escondido(x, z, 0, b.nasce_m[0])) || l.find(([d]) => d > 58); if (!m) return; const [, i, x, z] = m;
    const s = S.criar({ x, z, k: 0, tipo: 'comum', traje: 'operario', umid: 0.8, estado: 'vagando', nome: 'Lindolfo' }); for (const q in s.partes) s.partes[q] *= b.corpo; s.costume = 'sinaleiro'; this.s = s; this.id = s.id; this.ponto = i; this.#ir('aceno', 12);
    const so = this.a.sorte; let tem = S.perto(x, z, b.manda_m, 0).length - 1; for (let n = 0; tem < b.guardas && n < b.guardas * 4; n++) { const a = so.n() * Math.PI * 2, d = so.entre(5, 14), gx = x + Math.sin(a) * d, gz = z + Math.cos(a) * d; if (!p.livre(gx, gz, 0) || !p.escondido(gx, gz, 0, 26)) continue; S.criar({ x: gx, z: gz, k: 0, tipo: so.chance(0.2) ? 'encharcado' : 'comum', umid: 0.7, estado: 'vagando' }).costume = 'sinal'; tem++; } this.#recrutar();
  }
  #sumir() { const s = this.s; this.s = null; this.#soltar(); if (s?.vivo) this.S.tirar(s); this.id = null; }
  #soltar() { for (const q of this.S.lista) if (q.costume === 'sinal' && !this.#gelado(q)) q.costume = null; }
  #caiu(ser) { const { sim, a } = this; this.morto = true; this.s = null; this.id = null; this.#soltar(); const i = sim.acontecimentos.palco.item('bastoes_sinaleiro', ser.x, ser.z, ser.k, { carga: 1 }); a.diz('sinal_morreu', 'medo'); a.cronica('sinaleiro', 5); sim.eventos.emitir('aeroporto:sinaleiro', { caiu: true, item: i }); }
  /** O avião chegou: ele baixa os braços, larga os bastões no nariz do 1187 e não volta. */
  livrar() { const { sim, a, s } = this, era = this.morto; this.morto = true; this.id = null; this.#soltar(); if (era) return; if (s?.vivo) { s.costume = null; s.estado = 'vagando'; this.indo = s; } this.s = null; sim.acontecimentos.palco.item('bastoes_sinaleiro', 1012, 4776, 0, { carga: 0.6 }); a.diz('sinal_paz'); a.cronica('sinal_paz', 5); }
  // ---- o ciclo --------------------------------------------------------------------------------------------------
  #ir(fase, dur) { this.fase = fase; this.t = 0; this.dur = dur; this.mexeu = 0; }
  passo(dt) {
    const { sim, b, a } = this; if (this.gela && sim.segundos > this.gela.ate) { this.gela = null; if (!this.s) this.#soltar(); }
    if (this.indo && !sim.acontecimentos.palco.aVista(this.indo.x, this.indo.z, this.indo.k)) { if (this.indo.vivo) this.S.tirar(this.indo); this.indo = null; }
    if (!this.s) { if (!this.a.perto || (this.tenta -= dt) > 0) return; this.tenta = 2; this.#chegar(); return; }
    const s = this.s, d = this.dist(); if (!s.vivo || s.sumir) { this.s = null; return; } if (d > b.some_m || ((this.lento -= dt) <= 0 && ((this.lento = 3), !this.hora() && !sim.acontecimentos.palco.aVista(s.x, s.z, s.k)))) return this.#sumir();
    if (!this.viuLonge && d < 60 && sim.acontecimentos.palco.aVista(s.x, s.z, 0)) { this.viuLonge = true; a.diz('sinal_longe', 'medo'); }
    this.t += dt; const perto = d < b.olho_m; if (this.fase === 'cruza') this.#olhar(dt, d); if (this.t < this.dur) return; const so = a.sorte;
    if (this.fase === 'aceno') { this.#ir('apito', b.apito_s); a.som('apito', s.x, s.z, 0, b.apito_m, s); this.#recrutar(); if (perto) a.diz('sinal_apito', 'medo', undefined, true); }
    else if (this.fase === 'apito') { this.#ir('cruza', so.entre(...b.cruza_s)); if (perto) { a.diz('sinal_cruza', 'medo', undefined, true); sim.mente.abalar({ panico: b.panico, motivo: 'saude.causa.susto' }); } }
    else { const era = this.fase; this.#ir('aceno', so.entre(...b.aceno_s)); if (perto && era === 'cruza') a.diz('sinal_anda', 'mundo', undefined, true); }
  }
  /** Bastões cruzados: qualquer coisa que se mexa à vista dele. Parado, agachado atrás de um carrinho ou dentro de prédio, não. */
  #olhar(dt, d) {
    const { sim, b, s } = this, j = sim.jogador; if (!j.vivo || d > b.olho_m || j.escondido) return; const av = sim.avioes?.meu, c = !av && j.veiculo ? sim.veiculos.lista.find((v) => v.id === j.veiculo) : null, vel = av ? Math.max(av.vel, av.giro * 2) : c ? Math.abs(c.vel || 0) : j.vel;
    const ve = j.k === 0 && !sim.mundo.comodo(Math.floor(j.x), Math.floor(j.z), 0) && sim.mundo.ve(s.x, s.z, s.y + 1.6, j.x, j.z, (j.y || 0) + (j.andar === 'agachar' ? 0.75 : 1.4)); if (ve && vel > b.mexe_ms) { this.mexeu += dt; if (this.mexeu >= b.tolera_s) this.#viu(); } else this.mexeu = Math.max(0, this.mexeu - dt * 0.5);
  }
  #viu() { const { sim, b, s, a } = this; this.#ir('aponta', 4); a.som('apito', s.x, s.z, 0, b.apito_m, s); a.diz('sinal_viu', 'medo'); sim.eventos.emitir('ameaca', { ser: s }); for (const q of this.S.perto(s.x, s.z, b.manda_m, 0)) if (q !== s && !q.chefe && !q.preso && !this.#gelado(q) && q.estado !== 'dormente' && q.estado !== 'despertando') this.cacar(q); }
  cacar(q) { const j = this.sim.jogador, { S } = this; if (q.costume === 'sinal') q.costume = null; if (q.costume) return; q.agito = 1; q.alvo = j; q.nota = 1; q.vendo = this.sim.segundos; lembrar(S, q, j.x, j.z, j.k, 1, 'viu'); if (q.estado !== 'atacando') mudar(S, q, 'perseguindo', 'viu'); }
  #recrutar() { const { s, b, S, sim } = this; if (!s) return; for (const q of S.perto(s.x, s.z, b.manda_m, 0)) { if (q === s || q.chefe || q.preso || q.costume || q.agarra || q.fogo > 0 || !OBEDECE.has(q.estado) || sim.mundo.comodo(Math.floor(q.x), Math.floor(q.z), 0)) continue; q.costume = 'sinal'; q.mem.vale = false; q.alvo = null; if (q.estado !== 'vagando') mudar(S, q, 'vagando', 'sinal'); } }
  // ---- os corpos ------------------------------------------------------------------------------------------------
  #guia(sis, s, dt, completo) {
    if (s !== this.s || this.morto) { if (s.id === this.id && !this.morto) this.s = s; else { s.costume = null; return false; } } if (s.fogo > 0 || s.estado === 'caido' || s.agarra) return false; const { b, sim } = this, j = sim.jogador, d = this.dist(); if (s.estado !== 'vagando') mudar(sis, s, 'vagando', 'sinal');
    if (j.vivo && !j.veiculo && j.k === s.k && d < b.toca_m && (s.recupera = Math.max(0, (s.recupera || 0) - dt)) <= 0) { this.toque += dt; virar(s, anguloPara(j.x - s.x, j.z - s.z), 6 * dt); if (this.toque > 0.7) { this.toque = 0; if (this.fase !== 'aponta') this.#viu(); if (d < 1.1) sis.agarrar(s, j); } } else this.toque = Math.max(0, this.toque - dt);
    if (this.fase !== 'aceno') { s.vel = 0; pose(s, this.fase === 'aponta' ? 'apontar' : 'maos_ao_alto'); if (d < b.olho_m) virar(s, anguloPara(j.x - s.x, j.z - s.z), 2.4 * dt); return true; }
    const [x, z] = RONDA[this.ponto]; if (Math.hypot(x - s.x, z - s.z) < 2.2) this.#proximo(); const r = ir(sis, s, x, z, 0, b.passo_ms, dt, completo, false); if (r === 'preso' && (s.tPreso = (s.tPreso || 0) + dt) > 3) { s.tPreso = 0; this.#proximo(); } if (s.vel < 0.05) pose(s, 'acenar'); return true;
  }
  #proximo() { let n = this.ponto + this.sentido; if (n < 0 || n >= RONDA.length || !this.sim.mundo.pronto(...RONDA[n])) { this.sentido = -this.sentido; n = this.ponto + this.sentido; } this.ponto = limitar(n, 0, RONDA.length - 1); }
  #gelado(q) { const g = this.gela; return !!g && q.gelaAte === g.ate; }
  #tropa(sis, q, dt, completo) {
    const { s, b, sim } = this, gelo = this.#gelado(q), j = sim.jogador; if (!gelo && (!s?.vivo || Math.hypot(q.x - s.x, q.z - s.z) > b.manda_m * 1.35)) { q.costume = null; return false; } if (q.fogo > 0 || q.agarra || q.estado === 'caido') return false; if (CACA.has(q.estado)) { q.costume = null; return false; } /* apanhou: a ordem não vale mais */
    if (gelo || this.fase === 'cruza' || this.fase === 'apito') { q.vel = 0; pose(q, q.rasteja ? 'rastejar' : 'parado'); const o = gelo ? this.gela : s; virar(q, anguloPara(o.x - q.x, o.z - q.z), 3 * dt); return true; }
    if (j.vivo && !j.escondido && j.k === q.k && Math.hypot(j.x - q.x, j.z - q.z) < b.toca_m && sim.mundo.ve(q.x, q.z, q.y + 1.4, j.x, j.z, (j.y || 0) + 1)) { this.cacar(q); this.S.avistou(q, j); return false; }
    const h = q.semente, a = ((h % 628) / 100) + this.ponto * 0.4, r = 5 + ((h >>> 10) % 11), x = s.x + Math.sin(a) * r, z = s.z + Math.cos(a) * r; if (Math.hypot(x - q.x, z - q.z) > 1.8) ir(sis, q, x, z, 0, veloz(sis, q, sis.B.movimento.vagar), dt, completo, false); else { q.vel = 0; if (!q.rasteja) pose(q, 'parado'); virar(q, s.ang, dt); } return true;
  }
  // ---- nas mãos da pessoa ---------------------------------------------------------------------------------------
  #cruzei(i) {
    const { sim, b, S, a } = this, j = sim.jogador; i.carga = Math.max(0, (i.carga ?? 1) - b.bastao_carga); this.podeEm = sim.segundos + b.bastao_espera_s; const ate = sim.segundos + b.bastao_s; let n = 0; this.gela = { ate, x: j.x, z: j.z };
    for (const q of S.perto(j.x, j.z, b.bastao_m, j.k)) { if (q.chefe || q.preso || q === this.s || q.agarra || q.fogo > 0 || !OBEDECE.has(q.estado) || (q.costume && q.costume !== 'sinal') || !sim.mundo.ve(q.x, q.z, q.y + 1.5, j.x, j.z, (j.y || 0) + 1.7)) continue; q.gelaAte = ate; q.costume = 'sinal'; if (q.estado !== 'vagando') mudar(S, q, 'vagando', 'sinal'); q.mem.vale = false; q.alvo = null; n++; } a.diz(n ? 'bastao' : 'bastao_nada'); sim.eventos.emitir('aeroporto:bastao', { n, ate });
  }
  /** Luz dos bastões, para o chão ficar vermelho em volta dele. */
  luzes() { const s = this.s; if (!s?.vivo) return []; const l = (this.luz ||= [{ id: 'sinaleiro_luz', tipo: 'lampada', x: 0, y: 0, z: 0, k: 0, cor: '#ff3a26', alcance: 7, forca: 0.6, pisca: false }]); l[0].x = s.x; l[0].z = s.z; l[0].y = s.y + 2; l[0].k = s.k; return l; }
  salvar() { return { id: this.s ? this.id : null, morto: this.morto, viuLonge: this.viuLonge, ponto: this.ponto }; }
  carregar(d) { this.zerar(); this.morto = d?.morto === true; this.viuLonge = d?.viuLonge === true; if (typeof d?.id === 'string') this.id = d.id; if (Number.isInteger(d?.ponto) && RONDA[d.ponto]) this.ponto = d.ponto; }
}
