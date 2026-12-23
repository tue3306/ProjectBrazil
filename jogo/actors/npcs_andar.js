// Pernas: caminho por células, porta aberta e fechada atrás de si, desvio de quem está no vão, e o jeito de não ficar preso.
import { limitar, giro, anguloPara, seguir } from '../core/contas.js';
import { DX, DZ } from '../world/tabelas.js';
import { NADA } from '../world/mundo.js';

export const andando = (s) => s.ia?.rota != null;
export class Andar {
  constructor(npcs) { this.n = npcs; this.sim = npcs.sim; this.gasto = 0; this.saida = { dx: 0, dz: 0 }; }
  get A() { return this.sim.dados['balance/sociedade'].andar; }
  novoPasso() { this.gasto = 0; }
  parar(s) { s.ia.rota = null; s.ia.alvo = null; s.ia.quer = 0; }
  /** Manda ir. Devolve 'chegou' | 'indo' | 'sem_caminho'. op: { perto (m), ritmo: 'andar'|'correr'|'agachar', refaz (m que o alvo pode mudar antes de refazer) } */
  ir(s, x, z, k, { perto = 0.45, ritmo = 'andar', refaz = 1.2 } = {}) {
    const ia = s.ia, d = Math.hypot(x - s.x, z - s.z); if (d <= perto && s.k === k) { this.parar(s); return 'chegou'; } if (this.sim.cordao?.nega(s, x, z)) { this.parar(s); this.sim.cordao.recusou(s); return 'sem_caminho'; } ia.quer = this.A[ritmo]; ia.ritmo = ritmo;
    const mudou = !ia.alvo || ia.alvo.k !== k || Math.hypot(ia.alvo.x - x, ia.alvo.z - z) > refaz; let velho = ia.rota && ia.rotaV !== this.sim.mundo.versao && this.sim.segundos - ia.rotaT > 1.5; if (velho && !mudou && this.#aindaVale(s)) { velho = false; ia.rotaV = this.sim.mundo.versao; ia.rotaT = this.sim.segundos; }
    if (mudou || !ia.rota || velho) {
      if (ia.semCaminho && !mudou && this.sim.segundos - ia.semCaminho < Math.min(40, 2.5 * 2 ** (ia.perdidas || 0))) return 'sem_caminho';
      if (this.gasto >= this.A.rotas_por_passo || (ia.rotaT && ia.rota && this.sim.segundos - ia.rotaT < 0.35)) return 'indo'; this.gasto++; if (mudou) ia.perdidas = 0; const c = this.#pe(s, x, z, k);
      const rota = c && this.sim.nav.caminho({ x: s.x, z: s.z, k: s.k }, c, { quem: 'gente', maximo: Math.min(this.A.nos, 500 + d * this.A.nos_m) }); ia.rotaT = this.sim.segundos; ia.rotaV = this.sim.mundo.versao; ia.alvo = { x, z, k };
      if (!rota) { ia.rota = null; ia.semCaminho = this.sim.segundos; ia.perdidas = Math.min(6, (ia.perdidas || 0) + 1); ia.quer = 0; if (this.sim.segundos - (ia.ilhaEm ?? -99) > 40) { ia.ilhaEm = this.sim.segundos; if (this.#ilhado(s)) ia.perdidas = 0; } return 'sem_caminho'; } ia.semCaminho = 0; ia.rota = rota; ia.passoRota = 0; ia.preso = 0; if (!rota.length) { if (d <= 1.2) { this.parar(s); return 'chegou'; } }
      const u = rota.at(-1); if (u && Math.floor(u.x) === Math.floor(x) && Math.floor(u.z) === Math.floor(z)) { u.x = x; u.z = z; }
    }
    return 'indo';
  }
  /** Célula onde se pisa para chegar ali: a própria, ou a do lado quando o alvo é um móvel. */
  #pe(s, x, z, k) {
    const m = this.sim.mundo, cx = Math.floor(x), cz = Math.floor(z); if (!m.solido(cx, cz, k)) return { x: cx, z: cz, k }; let melhor = null, v = Infinity; const h = m.altura(cx, cz, k);
    for (let l = 0; l < 4; l++) { const a = cx + DX[l], b = cz + DZ[l], q = m.camadaPerto(a, b, h); if (q === NADA || m.solido(a, b, q) || m.passo(a, b, q, (l + 2) % 4, 'serenado') === NADA && m.parede(a, b, q, (l + 2) % 4)) continue; const d = Math.hypot(a + 0.5 - s.x, b + 0.5 - s.z); if (d < v) { v = d; melhor = { x: a, z: b, k: q }; } } return melhor;
  }
  /** Preso num quintal ou cômodo sem saída: abre por dentro o que estiver trancado; sem porta, e sem ninguém olhando, volta para a porta de casa. */
  #ilhado(s) {
    const m = this.sim.mundo, vistos = new Set(), fila = [[Math.floor(s.x), Math.floor(s.z), s.k]]; vistos.add(`${fila[0]}`); let porta = null; for (let i = 0; i < fila.length; i++) { if (i > 150) return false; const [x, z, k] = fila[i]; for (let l = 0; l < 4; l++) { const q = m.passo(x, z, k, l, 'gente'); if (q === NADA) { const o = m.vao; if (o && !porta && o.trancada && !o.tabuas && !o.quebrada && this.sim.dados.moveis[o.tipo].marcas?.includes('porta')) porta = o; continue; } const c = [x + DX[l], z + DZ[l], q], ch = `${c}`; if (!vistos.has(ch)) { vistos.add(ch); fila.push(c); } } }
    if (porta) { m.mudar(porta, { trancada: false }); this.sim.som.emitir({ tipo: 'tranca', x: porta.x + 0.5, z: porta.z + 0.5, k: porta.k, fonte: s }); return true; }
    if (this.n.jogadorVe(s.x, s.z, s.k)) return false; const c = this.n.casaDe(s)?.porta?.fora, p = c && this.n.lugares.livrePerto(c.x, c.z, c.k, 60, null, s); if (!p || this.n.jogadorVe(p.x, p.z, p.k)) return false; s.x = s.xa = p.x; s.z = s.za = p.z; s.k = p.k; const y = m.alturaSuave(p.x, p.z, p.k); if (Number.isFinite(y)) s.y = y; return true;
  }
  /** O mapa mudou em algum canto. O resto do caminho continua livre? */
  #aindaVale(s) { const r = s.ia.rota, m = this.sim.mundo; for (let i = s.ia.passoRota, f = Math.min(r.length - 1, i + 60); i < f; i++) { const a = r[i], b = r[i + 1], x = Math.floor(a.x), z = Math.floor(a.z), dx = Math.floor(b.x) - x, dz = Math.floor(b.z) - z; if (m.passo(x, z, a.k, dx > 0 ? 1 : dx < 0 ? 3 : dz > 0 ? 2 : 0, 'gente') !== b.k) return false; } return true; }
  /** Um passo do corpo: segue a rota, cuida de porta e de quem está na frente. */
  passo(s, dt) {
    const ia = s.ia, m = this.sim.mundo; const f = this.sim.saude.fatores(s); let alvoVel = 0, rumo = ia.olha ?? s.ang;
    if (ia.rota && ia.espera > 0) { ia.espera -= dt; } else if (ia.rota) {
      const p = this.#ponto(s); if (!p) { ia.rota = null; ia.quer = 0; }
      else { const dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz); rumo = anguloPara(dx, dz); const resta = d + (ia.rota.length - ia.passoRota - 1); alvoVel = ia.quer * (f?.velocidade ?? 1) * this.#animo(s) * limitar(resta / 0.5, 0.35, 1); if (Math.abs(giro(s.ang, rumo)) > 1.2) alvoVel *= 0.45; }
    }
    s.vel = seguir(s.vel, alvoVel, 9, dt); if (s.vel < 0.02) s.vel = 0; const vira = dt * (s.vel > 0.1 ? 9 : 6); s.ang += limitar(giro(s.ang, rumo), -vira, vira);
    const e = this.#empurra(s, dt); let mx = Math.sin(rumo) * s.vel * dt + e.dx, mz = Math.cos(rumo) * s.vel * dt + e.dz;
    if (mx || mz) {
      const andou = m.mover(s, mx, mz); if (s.bateu?.obj && ia.rota) this.#porta(s, s.bateu.obj);
      if (s.vel > 0.1) { ia.passada = (ia.passada || 0) + andou; if (ia.passada > (ia.ritmo === 'correr' ? 1.25 : 0.72)) { ia.passada = 0; this.sim.som.emitir({ tipo: ia.ritmo === 'correr' ? 'correr' : ia.ritmo === 'agachar' ? 'agachado' : 'caminhar', x: s.x, z: s.z, k: s.k, fonte: s, piso: m.piso(s.x, s.z, s.k) }); this.sim.eventos.emitir('passo', { ser: s }); } this.#presa(s, andou, alvoVel, dt); }
    }
    if (ia.fecha) this.#fecharAtras(s); const y = m.alturaSuave(s.x, s.z, s.k); if (Number.isFinite(y)) s.y = seguir(s.y, y, 16, dt);
  }
  #animo(s) { return s.nec.sono > 0.9 || s.nec.fome > 1.1 ? 0.75 : 1; }
  /** Próximo ponto da rota, cortando caminho quando a reta está livre. */
  #ponto(s) {
    const r = s.ia.rota; let i = s.ia.passoRota; while (i < r.length && (s.k === r[i].k || i < r.length - 1) && Math.hypot(r[i].x - s.x, r[i].z - s.z) < (i === r.length - 1 ? 0.12 : 0.3)) { i++; s.ia.corte = -1; } s.ia.passoRota = i; if (i >= r.length) return null;
    if (s.ia.corte !== i) { s.ia.corte = i; let melhor = i; for (let n = Math.min(r.length - 1, i + 5); n > i; n--) if (r[n].k === s.k && this.reta(s.x, s.z, s.k, r[n].x, r[n].z)) { melhor = n; break; } s.ia.passoRota = melhor; s.ia.corte = melhor; return r[melhor]; } return r[i];
  }
  /** Dá para ir em linha reta, com a largura do corpo, sem mudar de nível e sem porta fechada? */
  reta(ax, az, k, bx, bz) {
    const m = this.sim.mundo, d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 0.3); if (n < 1) return true; const px = -(bz - az) / d * 0.27, pz = (bx - ax) / d * 0.27;
    for (const l of [-1, 1]) { let cx = Math.floor(ax + px * l), cz = Math.floor(az + pz * l), q = k; if ((cx !== Math.floor(ax) || cz !== Math.floor(az)) && !this.#vizinha(ax, az, cx, cz, k)) return false; for (let i = 1; i <= n; i++) { const x = Math.floor(ax + ((bx - ax) * i) / n + px * l), z = Math.floor(az + ((bz - az) * i) / n + pz * l); if (x === cx && z === cz) continue; if (x !== cx && z !== cz) { const a = this.#lado(cx, cz, q, x, cz), b = a === NADA ? NADA : this.#lado(x, cz, a, x, z), c = this.#lado(cx, cz, q, cx, z), e = c === NADA ? NADA : this.#lado(cx, z, c, x, z); if (b === NADA || e === NADA) return false; q = b; } else { const a = this.#lado(cx, cz, q, x, z); if (a === NADA) return false; q = a; } if (q !== k) return false; cx = x; cz = z; } } return true;
  }
  #lado(x, z, k, xn, zn) { const l = xn > x ? 1 : xn < x ? 3 : zn > z ? 2 : 0; return this.sim.mundo.passo(x, z, k, l, 'corpo'); }
  #vizinha(ax, az, cx, cz, k) { const x = Math.floor(ax), z = Math.floor(az); if (x !== cx && z !== cz) { const a = this.#lado(x, z, k, cx, z); return a !== NADA && this.#lado(cx, z, a, cx, cz) !== NADA; } return this.#lado(x, z, k, cx, cz) !== NADA; }
  /** Não ocupar o mesmo lugar que outra pessoa; dar passagem ao jogador. */
  #empurra(s, dt) {
    const o = this.saida; o.dx = o.dz = 0; const j = this.sim.jogador; if (s.dormindo || s.ia.sentado) return o; const lista = this.n.lista;
    for (let i = -1; i < lista.length; i++) { const q = i < 0 ? j : lista[i]; if (q === s || !q.vivo || q.k !== s.k || q.veiculo) continue; const dx = s.x - q.x, dz = s.z - q.z, d = dx * dx + dz * dz; if (d > 0.36) continue; const n = Math.sqrt(d) || 0.01; const f = (0.6 - n) * (i < 0 ? 3.2 : 2) * dt; const lx = n < 0.02 ? Math.sin(s.ang + 1.6) : dx / n, lz = n < 0.02 ? Math.cos(s.ang + 1.6) : dz / n; o.dx += lx * f; o.dz += lz * f; }
    return o;
  }
  #porta(s, obj) {
    const ia = s.ia; if (!this.sim.dados.moveis[obj.tipo].marcas?.includes('porta') || obj.aberta || obj.quebrada) return; if (obj.trancada && !this.n.podeDestrancar(s, obj)) { ia.rota = null; ia.semCaminho = this.sim.segundos; return; } if (obj.tabuas) { ia.rota = null; ia.semCaminho = this.sim.segundos; return; }
    this.sim.mundo.mudar(obj, { aberta: true, trancada: false }); this.sim.som.emitir({ tipo: 'porta', x: obj.x + 0.5, z: obj.z + 0.5, k: obj.k, fonte: s }); ia.espera = this.A.abre_porta; ia.fecha = { obj, t: this.sim.segundos, trancada: !!obj.trancada }; ia.rotaV = this.sim.mundo.versao; s.pose = { acao: 'mexer', t: 0, dur: 0.35 };
  }
  /** Fecha a porta que abriu, quando já passou e não há ninguém no vão nem vindo atrás. */
  #fecharAtras(s) {
    const f = s.ia.fecha, c = this.sim.mundo.centro(f.obj), d = Math.hypot(s.x - c.x, s.z - c.z); if (this.sim.segundos - f.t > 14 || f.obj.quebrada || !f.obj.aberta) { s.ia.fecha = null; return; } if (d < 0.85) return; if (d > 3.4) { s.ia.fecha = null; return; }
    const j = this.sim.jogador; const vem = (q) => q !== s && q.vivo && Math.abs(q.k - f.obj.k) <= 1 && Math.hypot(q.x - c.x, q.z - c.z) < (q === j ? 2 : 1.6); if (vem(j) || this.n.lista.some(vem)) return; s.ia.fecha = null; this.sim.mundo.mudar(f.obj, { aberta: false }); this.sim.som.emitir({ tipo: 'porta', x: f.obj.x + 0.5, z: f.obj.z + 0.5, k: f.obj.k, fonte: s });
    for (const q of this.n.lista) if (q.ia && q.ia.rota) q.ia.rotaV = this.sim.mundo.versao;
  }
  /** Tentando andar e não sai do lugar: refaz a rota, dá um passo de lado e, longe dos olhos, aparece adiante no caminho. */
  #presa(s, andou, queria, dt) {
    const ia = s.ia; if (!ia.rota || ia.espera > 0) return; if (andou > queria * dt * 0.25) { ia.preso = Math.max(0, (ia.preso || 0) - dt * 2); return; } ia.preso = (ia.preso || 0) + dt; if (ia.preso < 0.9) return; ia.preso = 0; ia.travou = (ia.travou || 0) + 1; ia.alvo = null; ia.semCaminho = 0;
    const l = this.n.sorteio.inteiro(0, 3), k = this.sim.mundo.passo(Math.floor(s.x), Math.floor(s.z), s.k, l, 'corpo'); if (k !== NADA) this.sim.mundo.mover(s, DX[l] * 0.35, DZ[l] * 0.35);
    if (ia.travou >= 5 && ia.rota?.length > ia.passoRota) { const p = ia.rota[Math.min(ia.rota.length - 1, ia.passoRota + 2)]; if (!this.n.jogadorVe(p.x, p.z, p.k) && !this.n.jogadorVe(s.x, s.z, s.k)) { s.x = s.xa = p.x; s.z = s.za = p.z; s.k = p.k; } ia.travou = 0; }
  }
}
