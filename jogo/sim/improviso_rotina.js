// Eles lembram da rotina. Às seis da tarde, quem anda solto perto de um ponto de ônibus vai para lá e espera. Domingo à tarde, vão para a praça.
// Enquanto esperam, não procuram ninguém: só quem chega a um braço, ou faz barulho forte por perto, tira alguém do lugar. As ruas em volta ficam vazias, e quem sabe a hora usa isso.
// Se um ônibus encosta no ponto com gente no volante, eles sobem um por um e sentam. Buzina, batida ou freada acorda todos. No ponto seguinte, eles descem. Se quem dirige se levanta, levantam também.
// costume(...) guia quem espera (gancho em actors/serenado_mente.js). Passageiro é banco { quem: 'serenado', linha: true } e não acorda sozinho (ganchos em actors/veiculos.js).
import { limitar, anguloPara } from '../core/contas.js';
import { t } from '../core/texto.js';
import { mudar, ir, veloz, virar } from '../actors/serenado_mente.js';
import { lembrar } from '../actors/serenado_sentidos.js';
const SOLTOS = new Set(['vagando', 'investigando', 'procurando']), ONIBUS = new Set(['onibus', 'onibus_escolar', 'onibus_blindado']);

export class Rotina {
  constructor(d) { this.d = d; this.sim = d.sim; this.zerar(); }
  /** pontos: id → { id, tipo: 'onibus'|'praca', x, z, rx, rz (para onde olham), ids }. viagem: { v, x, z, n } enquanto há passageiro. */
  zerar() { this.pontos = new Map(); this.quem = new Map(); this.viagem = null; this.rel = 0; this.sobe = null; this.espera = 0; this.disse = {}; this.susto = 0; this.conta = 0; this.fala = 0; this.desce = null; }
  get b() { return this.d.b.rotina; }
  get palco() { return this.sim.acontecimentos.palco; }
  get domingo() { return this.sim.tempo.dia % this.b.semana === 0; }
  /** Qual rotina vale agora: 'onibus', 'praca' ou null. */
  hora() { const h = (this.sim.tempo.minutos % 1440) / 60, b = this.b; if (this.sim.tempo.dia < b.dia) return null; if (this.domingo) return h >= b.praca_de && h < b.praca_ate ? 'praca' : null; return h >= b.de && h < b.ate ? 'onibus' : null; }
  ligar() {
    const { sim } = this; sim.eventos.em('jogador:nasceu', () => this.zerar());
    sim.eventos.em('som', (q) => { if (!q || q.fonte?.serenado) return; const v = this.onibus(); if (v && q.tipo === 'buzina' && q.fonte === v) { this.#buzinou(v); return; } if (q.tipo === 'batida_porta' || (v && q.fonte === v) || !sim.dados.sons[q.tipo]?.alerta) return; for (const p of this.pontos.values()) if (Math.hypot(q.x - p.x, q.z - p.z) < Math.min(q.alcance ?? 0, this.b.quebra_m)) this.#larga(p, { x: q.x, z: q.z, tipo: q.tipo }); });
    sim.eventos.em('veiculo:saiu', ({ veiculo }) => { if (this.viagem?.v === veiculo?.id) this.#levantou(veiculo); });
  }
  onibus() { return this.viagem ? this.sim.veiculos.porId(this.viagem.v) : null; }
  #aBordo(v) { let n = 0; for (const q of v.bancos) if (q?.quem === 'serenado' && q.vivo && q.linha) n++; return n; }

  // ---- a hora ----------------------------------------------------------------------------------------------------------
  minuto() {
    const { sim, b, palco } = this, j = sim.jogador, tipo = this.hora(); for (const p of [...this.pontos.values()]) { p.ids = p.ids.filter((id) => sim.serenados.porId(id)?.costume === 'rotina'); if (p.tipo !== tipo) this.#embora(p); else if (palco.dist(p.x, p.z) > b.larga_m) this.#fecha(p); } if (!tipo || !j.vivo || sim.opcoes.populacao === 0) return;
    if (this.pontos.size < b.pontos) for (const p of this.#procura(tipo)) if (!this.pontos.has(p.id) && this.pontos.size < b.pontos) this.pontos.set(p.id, p); for (const p of this.pontos.values()) this.#chama(p);
  }
  #procura(tipo) {
    const { sim, b, palco } = this, j = sim.jogador, l = []; for (const o of sim.mundo.objetosPerto(j.x, j.z, b.acha_m, 0)) {
      if (tipo === 'onibus' ? o.tipo !== 'placa_onibus' : o.tipo !== 'fonte' && o.tipo !== 'estatua') continue; const c = sim.mundo.centro(o); if (sim.mundo.comodo(Math.floor(c.x), Math.floor(c.z), 0)) continue; let rx = 0, rz = 0;
      if (tipo === 'onibus') { for (let a = -9; a < 10; a++) for (let e = -9; e < 10; e++) { const m = Math.hypot(a, e); if (m < 1 || m > 9 || !palco.ehRua(Math.floor(c.x + a), Math.floor(c.z + e))) continue; rx += a / m; rz += e / m; } /* para que lado há mais asfalto: a avenida pode correr torta */ const m = Math.hypot(rx, rz); if (m < 6) continue; rx = Math.round((rx / m) * 100) / 100; rz = Math.round((rz / m) * 100) / 100; } else if (sim.mundo.objetosPerto(c.x, c.z, 9, 0).filter((q) => q.tipo === 'banco_praca').length < 2) continue;
      l.push({ id: o.id, tipo, x: c.x, z: c.z, rx, rz, ids: [], d: palco.dist(c.x, c.z) });
    } return l.sort((p, q) => p.d - q.d).map(({ d, ...p }) => p);
  }
  /** Quem está solto na rua, por perto, larga o que fazia e vai. */
  #chama(p) { const { sim, b } = this, S = sim.serenados; for (const s of S.perto(p.x, p.z, b.raio_m, 0)) { if (p.ids.length >= b.max) return; if (!s.vivo || s.costume || s.chefe || s.agarra || s.rasteja || s.comendo || s.horda || s.cerco || s.estado !== 'vagando' || (s.foiEm ?? -1e9) > sim.segundos - b.volta_s || sim.mundo.comodo(Math.floor(s.x), Math.floor(s.z), 0)) continue; s.costume = 'rotina'; p.ids.push(s.id); this.quem.set(s.id, p.id); } }
  #solta(id) { const s = this.sim.serenados.porId(id); if (s?.costume === 'rotina') { s.costume = null; s.foiEm = this.sim.segundos; } this.quem.delete(id); return s; }
  /** Passou da hora e o ônibus não veio: desistem aos poucos. */
  #embora(p) { let n = 0; for (const id of [...p.ids]) if (this.d.sorte.chance(0.4)) { const s = this.#solta(id); if (s) { s.recuo = this.d.sorte.entre(10, 40); s.centro = { x: p.x, z: p.z }; s.destino.vale = false; s.espera = this.d.sorte.entre(0.2, 3); } p.ids.splice(p.ids.indexOf(id), 1); n++; } if (n && !this.disse.foram && this.palco.dist(p.x, p.z) < this.b.ve_m) { this.disse.foram = 1; this.d.diz(`improviso.rotina.${p.tipo}.foram`, 'mundo'); } if (!p.ids.length) this.pontos.delete(p.id); }
  #fecha(p) { for (const id of p.ids) this.#solta(id); this.pontos.delete(p.id); }
  #larga(p, q) { const { sim } = this, S = sim.serenados; let n = 0; for (const id of p.ids) { const s = this.#solta(id); if (!s || !SOLTOS.has(s.estado)) continue; lembrar(S, s, q.x, q.z, 0, 1, `som:${q.tipo}`); mudar(S, s, 'investigando', `som:${q.tipo}`); n++; } p.ids = []; this.pontos.delete(p.id); if (n && this.palco.dist(p.x, p.z) < this.b.ve_m * 1.5) this.d.diz('improviso.rotina.barulho', 'medo'); }

  // ---- a cada instante ------------------------------------------------------------------------------------------------
  passo(dt) {
    if (this.retoma) { this.retoma = false; this.retomar(); } if ((this.rel -= dt) > 0) return; const d = 0.25 - Math.min(0, this.rel); this.rel = 0.25; const { sim } = this, j = sim.jogador; if (this.desce) this.#descendo(d); if (this.viagem) this.#viaja(d); if (!j.vivo || !this.pontos.size) { this.sobe = null; return; } this.#reparo(); this.#encosta(d);
  }
  #reparo() {
    const { sim, b, palco } = this, j = sim.jogador; if (j.dormindo) return; for (const p of this.pontos.values()) { const d = palco.dist(p.x, p.z); if (d > b.ve_m) continue; let n = 0; for (const id of p.ids) { const s = sim.serenados.porId(id); if (s && Math.hypot(s.x - p.x, s.z - p.z) < 7) n++; } if (n < 3 || !palco.aVista(Math.floor(p.x), Math.floor(p.z), 0)) continue; const dia = sim.tempo.dia; if (this.disse[p.tipo] === dia) continue;
      this.d.diz(`improviso.rotina.${p.tipo}.${this.disse[p.tipo] ? 'de_novo' : 'vi'}`, 'medo'); if (!this.disse[p.tipo]) { sim.mente.abalar({ panico: b.panico, motivo: t('improviso.rotina.motivo') }); sim.mapa.anotar({ texto: t(`improviso.rotina.${p.tipo}.nota`), x: Math.floor(p.x), z: Math.floor(p.z), tipo: 'pista', marca: `rotina_${p.tipo}` }); } this.disse[p.tipo] = dia; this.disse.foram = 0; }
  }
  costume(sis, s, dt, completo) {
    const p = this.pontos.get(this.quem.get(s.id)), { sim, b } = this, j = sim.jogador; if (!p || !SOLTOS.has(s.estado) || s.k !== 0 || s.atividade < sis.B.atividade.dorme + s.sono * 0.5) { if (p) { p.ids = p.ids.filter((id) => id !== s.id); this.quem.delete(s.id); } s.costume = null; return false; }
    if (j.vivo && !j.veiculo && !j.escondido && j.k === 0 && Math.hypot(j.x - s.x, j.z - s.z) < b.pega_m && sim.mundo.ve(s.x, s.z, s.y + 1.4, j.x, j.z, j.y + 1)) { p.ids = p.ids.filter((id) => id !== s.id); this.#solta(s.id); s.nota = 1; lembrar(sis, s, j.x, j.z, j.k, 1, 'viu'); return false; }
    s.mem.vale = false; s.desconfia = 0; s.nota = 0; if (s.estado !== 'vagando') mudar(sis, s, 'vagando', 'rotina'); const i = Math.max(0, p.ids.indexOf(s.id)); let x, z, olha;
    if (this.sobe?.id === s.id) { x = this.sobe.x; z = this.sobe.z; olha = anguloPara(x - s.x, z - s.z); if (Math.hypot(x - s.x, z - s.z) < 1.1) { s.vel = 0; this.sobe.chegou = true; return true; } }
    else if (p.tipo === 'onibus') { const l = ((i >> 1) + 0.6) * 0.95 * (i % 2 ? 1 : -1), f = 0.75 + (i % 3) * 0.55; x = p.x - p.rz * l + p.rx * (f - 0.2); z = p.z + p.rx * l + p.rz * (f - 0.2); olha = anguloPara(p.rx, p.rz); if (sim.segundos % b.olha_s < 4) olha += p.rx + p.rz > 0 ? 1 : -1; }
    else { const a = i * 2.4, r = 3.2 + (i % 4) * 1.15; x = p.x + Math.sin(a) * r; z = p.z + Math.cos(a) * r; olha = anguloPara(p.x - s.x, p.z - s.z); }
    const d = Math.hypot(x - s.x, z - s.z); if (d > 0.7 && !(s.quietoAte > sim.segundos)) { const r = ir(sis, s, x, z, 0, veloz(sis, s, sis.B.movimento.vagar) * b.anda, dt, completo, false); if (r === 'andou') return true; if (d < 5 || r === 'preso') s.quietoAte = sim.segundos + 8; }
    s.vel = 0; virar(s, olha, 2.2 * dt); return true;
  }

  // ---- o ônibus ----------------------------------------------------------------------------------------------------------
  /** O ônibus do jogador, com ele no volante e parado, encostado neste ponto. */
  #parado(p) { const { sim, b } = this, v = sim.veiculos.meu; if (!v || !ONIBUS.has(v.modelo) || v.bancos[0]?.quem !== 'jogador' || Math.abs(v.vel || 0) > b.parado_ms || v.tombado || v.queimado) return null; const s = Math.sin(v.ang), c = Math.cos(v.ang), hl = v.f?.hl || 5, u = limitar((p.x - v.x) * s + (p.z - v.z) * c, -hl, hl); return Math.hypot(v.x + s * u - p.x, v.z + c * u - p.z) < b.encosta_m ? v : null; }
  #encosta(d) {
    let p = null, v = null; for (const q of this.pontos.values()) if (q.tipo === 'onibus' && q.ids.length && (v = this.#parado(q))) { p = q; break; } if (!p || this.desce || (this.viagem && this.viagem.p === p.id && this.viagem.saiu)) { this.sobe = null; return; } const { sim, b } = this;
    if (v.trancado) { if (this.disse.tranca !== v.id) { this.disse.tranca = v.id; this.d.diz('improviso.rotina.trancado', 'medo'); } this.sobe = null; return; } if (this.disse.encosta !== `${p.id}:${sim.tempo.dia}`) { this.disse.encosta = `${p.id}:${sim.tempo.dia}`; this.d.diz('improviso.rotina.encostei', 'medo'); sim.mente.abalar({ estresse: b.estresse * 2, motivo: t('improviso.rotina.motivo') }); this.espera = 2.5; }
    if ((this.espera -= d) > 0) return; const vago = v.bancos.findIndex((q, i) => i > 0 && !q); if (vago < 0) { if (!this.disse.lotou) { this.disse.lotou = 1; this.d.diz('improviso.rotina.lotou', 'medo'); } this.sobe = null; return; }
    if (this.sobe) { this.sobe.t += d; if (this.sobe.chegou) this.#sobeUm(v, p, vago); else if (this.sobe.t > b.desiste_s) { p.ids.push(p.ids.splice(p.ids.indexOf(this.sobe.id), 1)[0]); this.sobe = null; } return; }
    const q = sim.veiculos.saida(v, 1); if (!q) return; let m = null; for (const id of p.ids) { const s = sim.serenados.porId(id); if (!s) continue; const e = Math.hypot(s.x - q.x, s.z - q.z); if (!m || e < m.e) m = { id, e }; } if (m) { this.sobe = { id: m.id, x: q.x, z: q.z, t: 0, chegou: false }; const s = sim.serenados.porId(m.id); s.quietoAte = 0; }
  }
  #sobeUm(v, p, i) {
    const { sim, b } = this, s = sim.serenados.porId(this.sobe.id); this.sobe = null; this.espera = b.sobe_s; if (!s) return; v.bancos[i] = { quem: 'serenado', vivo: true, vida: 1, acordado: false, linha: true, semente: s.semente, aparencia: s.aparencia, ...(s.nome ? { nome: s.nome } : {}) }; p.ids = p.ids.filter((id) => id !== s.id); this.quem.delete(s.id); sim.serenados.tirar(s); if (v.f) v.f.sujo = true; sim.veiculos.tocado(v); v.tranco = 0.12; sim.som.emitir({ tipo: 'caminhar', x: v.x, z: v.z, k: v.k, fonte: { presoDe: v.id, x: v.x, z: v.z }, alcance: 5 });
    this.viagem ||= { v: v.id, x: p.x, z: p.z, p: p.id, n: 0 }; this.viagem.p = p.id; this.viagem.n++; this.susto = 0; sim.mente.abalar({ estresse: b.estresse, motivo: t('improviso.rotina.motivo') }); this.d.diz(this.viagem.n === 1 ? 'improviso.rotina.primeiro' : 'improviso.rotina.subiu', 'medo');
  }
  /** Com passageiro: eles olham para a frente. Parar no ponto seguinte abre a descida. */
  #viaja(d) {
    const w = this.viagem, { sim, b } = this, v = this.onibus(), n = v ? this.#aBordo(v) : 0; if (!v || !n) { this.viagem = null; this.desce = null; return; } if (v.bancos.some((q) => q?.quem === 'serenado' && q.acordado)) { this.#acordou(v); return; } const m = Math.hypot(v.x - w.x, v.z - w.z); if (m > 25) w.saiu = true; if (this.desce || v.bancos[0]?.quem !== 'jogador') return;
    if (Math.abs(v.vel || 0) > 3 && (this.fala -= d) <= 0) { this.fala = b.fala_s; this.d.diz('improviso.rotina.viagem', 'medo'); } if (m < b.linha_m || Math.abs(v.vel || 0) > b.parado_ms) return;
    for (const o of sim.mundo.objetosPerto(v.x, v.z, b.encosta_m + 6, 0)) if (o.tipo === 'placa_onibus' && this.#parado(sim.mundo.centro(o))) { this.desce = { t: 1.5, ponto: true, n: 0 }; this.d.diz('improviso.rotina.chegou', 'mundo'); return; }
  }
  #descendo(d) {
    const q = this.desce, v = this.onibus(), { sim, b } = this; if (!v) { this.desce = null; return; } if ((q.t -= d) > 0) return; q.t = b.desce_s; const i = v.bancos.findIndex((g) => g?.quem === 'serenado' && g.vivo && g.linha); if (i < 0) { this.desce = null; if (q.ponto) { sim.cronica.registrar(t('improviso.rotina.cronica', { n: q.n }), 0.8); this.d.diz('improviso.rotina.final', 'mundo'); sim.mente.aliviar({ estresse: 0.1, panico: 0.1 }); } this.viagem = null; return; }
    if (q.ponto && Math.abs(v.vel || 0) > b.parado_ms) return; const g = v.bancos[i], p = sim.veiculos.saida(v, i); if (!p) return; v.bancos[i] = null; if (v.f) v.f.sujo = true; sim.veiculos.tocado(v); const s = sim.serenados.criar({ x: p.x, z: p.z, k: p.k ?? v.k, ang: v.ang, estado: 'vagando', umid: 0.8, tipo: 'comum', aparencia: g.aparencia }); s.atividade = 0.75; if (g.nome) s.nome = g.nome; s.recuo = b.recuo_s; s.centro = { x: v.x, z: v.z }; s.foiEm = sim.segundos; q.n++;
  }
  #levantou(v) { if (!this.#aBordo(v)) { this.viagem = null; return; } this.sobe = null; this.desce = { t: this.b.levanta_s, ponto: false, n: 0 }; this.d.diz('improviso.rotina.levantei', 'medo'); }
  #buzinou(v) { if (!this.#aBordo(v) || this.sim.segundos < (this.sustoEm ?? -1e9) + 2) return; this.sustoEm = this.sim.segundos; if (++this.susto === 1) { this.d.diz('improviso.rotina.buzina', 'medo'); this.sim.mente.abalar({ panico: this.b.panico, motivo: t('improviso.rotina.motivo') }); } else this.sim.veiculos.acordarPresos(v); }
  #acordou(v) { for (const q of v.bancos) if (q?.quem === 'serenado' && q.vivo) { q.acordado = true; delete q.linha; } this.viagem = null; this.desce = null; this.sobe = null; this.d.diz('improviso.rotina.acordaram', 'medo'); }

  // ---- salvar ----------------------------------------------------------------------------------------------------------
  salvar() { return { p: [...this.pontos.values()], v: this.viagem, disse: this.disse, desce: this.desce }; }
  carregar(d) {
    this.zerar(); if (!d || typeof d !== 'object') return; const n = Number.isFinite, txt = (v) => typeof v === 'string' && v.length > 0 && v.length < 120; for (const p of Array.isArray(d.p) ? d.p.slice(0, 6) : []) { if (!p || !txt(p.id) || (p.tipo !== 'onibus' && p.tipo !== 'praca') || ![p.x, p.z, p.rx, p.rz].every(n) || !Array.isArray(p.ids)) continue; const ids = p.ids.filter(txt).slice(0, 60); this.pontos.set(p.id, { id: p.id, tipo: p.tipo, x: p.x, z: p.z, rx: limitar(p.rx, -1, 1), rz: limitar(p.rz, -1, 1), ids }); for (const id of ids) this.quem.set(id, p.id); }
    if (d.v && txt(d.v.v) && n(d.v.x) && n(d.v.z)) this.viagem = { v: d.v.v, x: d.v.x, z: d.v.z, p: txt(d.v.p) ? d.v.p : '', n: Number.isInteger(d.v.n) ? limitar(d.v.n, 0, 99) : 1, ...(d.v.saiu ? { saiu: true } : {}) }; if (this.viagem && d.desce && n(d.desce.t)) this.desce = { t: limitar(d.desce.t, 0, 5), ponto: !!d.desce.ponto, n: Number.isInteger(d.desce.n) ? limitar(d.desce.n, 0, 99) : 0 };
    for (const k of ['onibus', 'praca', 'foram', 'lotou']) if (n(d.disse?.[k])) this.disse[k] = d.disse[k]; for (const k of ['tranca', 'encosta']) if (txt(d.disse?.[k])) this.disse[k] = d.disse[k]; this.retoma = true;
  }
  /** Depois de abrir o jogo, quem estava no ponto volta a esperar. */
  retomar() { for (const id of this.quem.keys()) { const s = this.sim.serenados.porId(id); if (s) s.costume = 'rotina'; } const v = this.onibus(); if (v) for (const q of v.bancos) if (q?.quem === 'serenado' && q.vivo && !q.acordado) q.linha = true; }
}
