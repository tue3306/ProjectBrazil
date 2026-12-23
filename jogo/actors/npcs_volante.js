// Gente no volante: segue o asfalto, desvia do que está parado, buzina, freia para gente (nem sempre a tempo) e não freia para serenado.
// Serve a quem passa pela rua (acontecimento carro_passa) e a quem leva um carro para a garagem do jogador (comando MandarLevar).
import { limitar } from '../core/contas.js';
import { t } from '../core/texto.js';

const DESVIOS = [0, -2.2, 2.2, -4, 4, -6, 6];
export class Volante {
  constructor(npcs) { this.n = npcs; this.sim = npcs.sim; /** Quem está dirigindo: [{ v, s, modo: 'passa'|'leva', rota: [[x, z]], i, pressa, ate }] */ this.corridas = []; }
  get C() { return this.n.B.volante; }
  de(id) { return this.corridas.find((c) => c.v === id) || null; }
  /** Põe a pessoa para dirigir o carro por ali. Ela já tem de estar no banco da frente. ms: velocidade própria (passo de gente); plano: a rota já vem livre, é só seguir os pontos, e no fim quem mandou resolve pelo evento 'volante:parou'. */
  dirigir(s, v, rota, { modo = 'passa', pressa = false, ms = 0, plano = false } = {}) {
    if (!rota?.length || v.bancos[0]?.id !== s.id) return null; const V = this.sim.veiculos; this.corridas = this.corridas.filter((c) => c.v !== v.id); if (v.motor !== 'ligado') { v.motor = 'ligado'; v.rotacao = 0.3; v.engasgo = 0; } const j = this.sim.jogador; if (!v.farol && this.sim.energia.claridade(v.x, v.z, v.k) < 0.4) v.farol = true; v.piloto = true; V.acordar(v); V.tocado(v);
    const c = { v: v.id, s: s.id, modo, rota: rota.map(([x, z]) => [Math.round(x * 10) / 10, Math.round(z * 10) / 10]), i: 0, pressa, preso: 0, re: 0, falhas: 0, desvio: 0, buzina: 0, espera: 0, reage: 0, ate: Math.floor(this.sim.tempo.minutos + this.C.max_min), perto: Math.hypot(v.x - j.x, v.z - j.z), ...(ms > 0 ? { ms } : {}), ...(plano ? { plano: true } : {}) }; this.corridas.push(c); return c;
  }
  /** Levar o carro do jogador para a garagem dele, à vista de quem ficou. Longe, quem conta o resto é veiculos.levando. */
  levar(s, v, garagem) { return this.dirigir(s, v, [...this.trajeto(v, garagem), [garagem.x, garagem.z]], { modo: 'leva' }); }
  /** Pontos do asfalto entre dois lugares, sem voltar atrás para pegar o primeiro cruzamento. */
  trajeto(a, b) { const l = this.sim.grupos.caravanas.rota(a, b).slice(1, -1), d = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]), eu = [a.x, a.z]; while (l.length > 1 && (d(eu, l[0]) < 6 || d(eu, l[1]) < d(l[0], l[1]))) l.shift(); return l; }

  passo(dt) { for (let i = this.corridas.length - 1; i >= 0; i--) { const c = this.corridas[i], fim = this.#guiar(c, dt); if (fim) { const k = this.corridas.indexOf(c); if (k >= 0) this.corridas.splice(k, 1); this.#acabar(c, fim); } } }
  #guiar(c, dt) {
    const { sim, C } = this, V = sim.veiculos, v = V.porId(c.v), s = this.n.porId(c.s), j = sim.jogador; if (!v || !s) return 'sumiu'; if (!v.f) { V.acordar(v); return null; } if (!s.vivo || s.desmaiado || v.bancos[0]?.id !== s.id) return 'caiu'; if (v.motor !== 'ligado') { if (v.partida) return null; return 'enguicou'; } if (v.tombado || v.fogo > 0 || v.afunda > 0.5) return 'enguicou';
    const e = v.entrada, dj = Math.hypot(v.x - j.x, v.z - j.z); if (c.modo === 'passa' && (!sim.mundo.pronto(v.x, v.z) || (dj > C.some_m && dj > c.perto) || sim.tempo.minutos > c.ate && dj > 40)) return 'longe'; c.perto = Math.max(0, Math.min(c.perto, dj + 20)); V.acordar(v);
    while (c.i < c.rota.length - 1 && Math.hypot(c.rota[c.i][0] - v.x, c.rota[c.i][1] - v.z) < (c.plano ? 4 : 8)) c.i++; const [ax, az] = c.rota[c.i], resta = Math.hypot(ax - v.x, az - v.z), ultimo = c.i === c.rota.length - 1; if (ultimo && resta < C.chega_m) return 'chegou';
    // mira um pouco adiante, na mão direita, com o desvio que o caminho pedir
    const [bx, bz] = c.i > 0 ? c.rota[c.i - 1] : [v.x, v.z], L = Math.hypot(ax - bx, az - bz) || 1, ux = (ax - bx) / L, uz = (az - bz) / L, anda = (v.x - bx) * ux + (v.z - bz) * uz, frente = Math.min(L, anda + 7 + Math.abs(v.vel) * 0.55); if ((c.olha = (c.olha || 0) - dt) <= 0) { c.olha = 0.2; c.desvio = c.plano ? 0 : this.#livre(v, ux, uz, c.desvio); }
    const lado = (c.plano || (ultimo && resta < 14) ? 0 : C.mao_m) + c.desvio, px = bx + ux * frente - uz * lado, pz = bz + uz * frente + ux * lado; let erro = Math.atan2(px - v.x, pz - v.z) - v.ang; erro = Math.atan2(Math.sin(erro), Math.cos(erro));
    let alvo = (c.ms || (c.pressa ? C.corre_ms : C.anda_ms)) * Math.max(0.24, 1 - Math.abs(erro) * 1.25) * (Math.abs(c.desvio) > 0.1 ? 0.6 : 1); if (resta < 18 && c.i < c.rota.length - 1) { const [nx, nz] = c.rota[c.i + 1], g = Math.abs(Math.atan2(Math.sin(Math.atan2(nx - ax, nz - az) - Math.atan2(ux, uz)), Math.cos(Math.atan2(nx - ax, nz - az) - Math.atan2(ux, uz)))); alvo *= Math.max(0.35, 1 - g * 0.6); } if (ultimo && c.modo === 'leva') alvo = Math.min(alvo, 1.5 + resta * 0.45);
    if (c.ms) alvo = Math.max(alvo, c.ms * 0.7); // em passo de gente, reduzir mais é parar
    // gente na frente: buzina, e o pé leva um tempo para chegar no freio
    const g = this.#naFrente(v, s); if (g) { c.espera += dt; if ((c.buzina -= dt) <= 0) { c.buzina = this.n.sorteio.entre(1.6, 4); v.buzinando = 0.5; v.tBuzina = 0; if (dj < 14 && c.espera > 2.5) this.n.fala.dizer(s, t(`sociedade.volante.sai.${this.n.sorteio.inteiro(0, 2)}`)); } if (!c.pressa || c.espera > 3) { if ((c.reage += dt) > C.reage_s) alvo = 0; } if (c.espera > 6 && !c.plano) c.desvio = 4; } else { c.espera = Math.max(0, c.espera - dt * 2); c.reage = 0; }
    if (c.re > 0) { c.re -= dt; e.acel = -0.7; e.volante = limitar(erro * 1.6, -1, 1); e.freio = 0; return null; } e.volante = limitar(-erro * 1.9, -1, 1); e.acel = limitar((alvo - v.vel) * (c.ms ? 1.1 : 0.55), -1, 1); if (alvo < 0.2 && v.vel < 0.6) { e.acel = 0; e.freio = 1; } else e.freio = 0; e.forte = false;
    if (alvo > (c.ms ? 0.6 : 1) && Math.abs(v.vel) < (c.ms ? 0.25 : 0.5)) { if ((c.preso += dt) > 2.4) { c.preso = 0; c.re = 1.7; if (++c.falhas > C.tentativas) return 'preso'; } } else c.preso = Math.max(0, c.preso - dt); return null;
  }
  /** O desvio mais curto que deixa passar: olha o chão da largura do carro, uns quinze metros adiante. */
  #livre(v, ux, uz, atual) {
    const m = this.sim.mundo, f = v.f, y = v.y, de = f.hl + 1.2, larg = f.hw + 0.2, base = this.C.mao_m; const passa = (d) => { for (let q = de; q < de + 13; q += 1.6) for (const w of [-larg, 0, larg]) { const a = d, x = Math.floor(v.x + ux * q - uz * (w + a)), z = Math.floor(v.z + uz * q + ux * (w + a)); if (!m.pronto(x, z)) return true; const h = m.altura(x, z, v.k); if (Number.isNaN(h) || Math.abs(h - y) > 0.5 + q * 0.25 || m.solido(x, z, v.k) || m.comodo(x, z, v.k) || (m.ocupacao.get(x + z * 8192) === v.k && !v.celulas?.includes(x + z * 8192))) return false; } return true; };
    if (passa(0)) return Math.abs(atual) < 0.3 ? 0 : atual * 0.86; for (const d of DESVIOS) if (d && passa(d)) return limitar(atual + d, -base - 4, 5); return atual;
  }
  /** Gente em pé no caminho. Serenado não conta. */
  #naFrente(v, eu) { const s = Math.sin(v.ang), c = Math.cos(v.ang), ate = v.f.hl + 4 + Math.abs(v.vel) * 1.1, larg = v.f.hw + 0.7, j = this.sim.jogador; const la = (g) => { if (g === eu || g.vivo === false || g.veiculo || g.k !== v.k) return false; const dx = g.x - v.x, dz = g.z - v.z, f = dx * s + dz * c; return f > 0 && f < ate && Math.abs(-dx * c + dz * s) < larg; }; if (la(j)) return j; for (const g of this.n.lista) if (la(g)) return g; return null; }

  #acabar(c, como) {
    const { sim } = this, V = sim.veiculos, v = V.porId(c.v), s = this.n.porId(c.s); if (v) { delete v.piloto; Object.assign(v.entrada, { acel: 0, volante: 0, freio: 1, forte: false }); } if (como === 'sumiu') { if (v && !s) { v.bancos[0] = null; if (c.modo === 'passa' && Math.hypot(v.x - sim.jogador.x, v.z - sim.jogador.z) > 60) V.tirar(v); else V.morrer(v, 'chave'); } return; }
    if (c.plano) return void sim.eventos.emitir('volante:parou', { veiculo: v, ser: s, como }); // quem mandou por rota planejada decide o que acontece agora
    if (como === 'longe') { for (const q of v.bancos) { const g = q?.quem === 'npc' ? this.n.porId(q.id) : null; if (g) { g.veiculo = null; this.n.tirarDoMundo(g); } } V.tirar(v); return; }
    if (c.modo === 'leva' && como !== 'chegou') { if (como === 'caiu') V.levando = V.levando.filter((l) => l.v !== v.id); return; } // espera o jogador sair de perto e segue pela conta dos veículos
    if (como === 'chegou' && c.modo === 'passa') { const p = this.#seguir(c, v, s); if (p) return; } if (c.modo === 'leva') { V.levando = V.levando.filter((l) => l.v !== v.id); V.avisar('veiculos.aviso.levar_chegou', 'bom', { nome: s.apelido || s.nome, veiculo: V.nome(v) }); }
    // parou de vez: quem estava dentro desce e segue a pé. O carro fica, com a chave
    if (v.motor === 'ligado') V.morrer(v, 'chave'); v.farol = false; v.trancado = false; for (let i = 0; i < v.bancos.length; i++) { const q = v.bancos[i], g = q?.quem === 'npc' ? this.n.porId(q.id) : null; if (!g) continue; const p = V.saida(v, i); if (!p) continue; V.desembarcar(v, p, g); if (!g.vivo || g.segue || g.morador) continue; const [x, z] = c.rota.at(-1); g.papel = { tipo: 'passagem', x: Math.round(x), z: Math.round(z), some: true, corre: c.pressa }; if (i === 0 && Math.hypot(sim.jogador.x - v.x, sim.jogador.z - v.z) < 16) this.n.fala.dizer(g, t(`sociedade.volante.quebrou.${this.n.sorteio.inteiro(0, 2)}`)); }
    sim.eventos.emitir('volante:parou', { veiculo: v, ser: s, como });
  }
  /** Chegou ao fim do trecho ainda à vista: escolhe outro pedaço de asfalto para a frente. */
  #seguir(c, v, s) { const r = this.n.sorteio; for (let i = 0; i < 6; i++) { const a = v.ang + r.entre(-0.7, 0.7), p = { x: v.x + Math.sin(a) * 160, z: v.z + Math.cos(a) * 160 }, l = this.trajeto(v, p).filter(([x, z]) => Math.hypot(x - v.x, z - v.z) > 10); if (l.length < 2 || c.voltas > 3) continue; const n = this.dirigir(s, v, l, { modo: 'passa', pressa: c.pressa, ms: c.ms }); if (n) { n.voltas = (c.voltas || 0) + 1; n.ate = c.ate; return n; } } return null; }
  salvar() { return this.corridas; }
  carregar(d) { this.corridas = (Array.isArray(d) ? d : []).filter((c) => c?.v && c.s && Array.isArray(c.rota) && c.rota.length); }
}
