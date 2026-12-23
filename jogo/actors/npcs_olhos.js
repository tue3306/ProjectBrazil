// O que uma pessoa enxerga e com o que ela conta: perigo por perto, quem vê quem, arma na mão, ferida, coisa no bolso, quem está do lado dela.
import { limitar, anguloPara, giro } from '../core/contas.js';

const CORTA = new Set(['corte', 'perfuracao', 'mordida', 'queimadura', 'arranhao', 'corpo_estranho']);
export class Olhos {
  constructor(npcs) { this.n = npcs; this.sim = npcs.sim; }
  get C() { return this.sim.dados['balance/sociedade'].cena; }
  /** Vista livre de um ponto a outro, na altura do rosto e do peito. */
  livre(ax, az, ak, bx, bz, bk) { const m = this.sim.mundo, a = m.alturaSuave(ax, az, ak), b = m.alturaSuave(bx, bz, bk); return Number.isFinite(a) && Number.isFinite(b) && m.ve(ax, az, a + 1.55, bx, bz, b + 1.1); }
  /** A pessoa a enxerga b? De noite a vista encurta; pelas costas, só de muito perto. */
  ve(a, b) { const d = Math.hypot(b.x - a.x, b.z - a.z); if (d < 0.6) return true; if (a.cego > this.sim.segundos || this.sim.combate.tapaVista(a.x, a.z, b.x, b.z)) return false; const h = (this.sim.tempo.minutos % 1440) / 60, noite = h >= 18.6 || h < 5.4; let max = this.C.visao_m * (noite ? 0.5 : 1); const c = this.sim.clima.agora(a.x, a.z); if (c.neblina > 0.35) max *= 0.6; if (b === this.sim.jogador && (b.andar === 'agachado' || b.andar === 'agachar')) max *= 0.7; if (d > max) return false; if (d > 3 && Math.abs(giro(a.ang, anguloPara(b.x - a.x, b.z - a.z))) > 1.75) return false; return this.livre(a.x, a.z, a.k, b.x, b.z, b.k); }
  /** O ponto está à vista de quem joga? Coisa e gente só entram e saem de cena fora daqui. */
  jogadorVe(x, z, k) { const j = this.sim.jogador; if (j.dormindo) return false; const d = Math.hypot(x - j.x, z - j.z); if (d > 34) return false; if (d < 2) return true; return this.livre(j.x, j.z, j.k, x, z, k); }
  /** Quem ameaça s a até raio metros: { n, dist, quem, alvo }. longe: olho de vigia, conta o que se vê ao longe. soSerenado: ignora gente. */
  ameacas(s, raio, longe = false, soSerenado = false) {
    const r = { n: 0, dist: Infinity, quem: null, alvo: s }, L = this.sim.serenados.lista, r2 = raio * raio; let vistos = 0; for (let i = 0; i < L.length; i++) { const z = L[i]; const dx = z.x - s.x; if (dx > raio || dx < -raio) continue; const dz = z.z - s.z, d2 = dx * dx + dz * dz; if (d2 > r2 || !z.vivo || Math.abs(z.k - s.k) > 1) continue; const d = Math.sqrt(d2); if (z.estado === 'dormente' && d > 1.8) continue; if (d > 3 && vistos < 6) { vistos++; if (!this.livre(s.x, s.z, s.k, z.x, z.z, z.k)) continue; } r.n++; if (d < r.dist) { r.dist = d; r.quem = z; } }
    if (!soSerenado) { const j = this.sim.jogador, A = this.n.assalto; if (s !== j && j.vivo && !j.veiculo && A.hostil(s) && !(s.papel?.tipo === 'hostil' && s.papel.fase === 'exige')) { const d = Math.hypot(j.x - s.x, j.z - s.z); if (d < Math.max(raio, 14) && (d < 4 || this.livre(s.x, s.z, s.k, j.x, j.z, j.k))) { r.n++; if (d < r.dist) { r.dist = d; r.quem = j; } } } for (const o of this.n.lista) { if (o === s || !o.vivo) continue; const d = Math.hypot(o.x - s.x, o.z - s.z); if (d > raio || Math.abs(o.k - s.k) > 1) continue; const mau = s === j ? A.hostil(o) && o.papel?.fase !== 'exige' : A.contra(s, o); if (!mau) continue; r.n++; if (d < r.dist) { r.dist = d; r.quem = o; } } }
    return r;
  }
  /** Só a conta de serenados acordados por perto, sem olhar parede. s pode ser null (o jogador). */
  ameacaPerto(s, raio) { const q = s || this.sim.jogador, L = this.sim.serenados.lista, r2 = raio * raio; let n = 0; for (let i = 0; i < L.length; i++) { const z = L[i], dx = z.x - q.x, dz = z.z - q.z; if (dx * dx + dz * dz < r2 && z.vivo && z.estado !== 'dormente' && Math.abs(z.k - q.k) <= 1) n++; } return n; }
  aliadosPerto(s, raio) { let n = 0; const j = this.sim.jogador; if (s.segue && j.vivo && Math.hypot(j.x - s.x, j.z - s.z) < raio) n++; for (const o of this.n.lista) if (o !== s && o.vivo && !o.dormindo && !o.rendido && Math.hypot(o.x - s.x, o.z - s.z) < raio && ((s.grupo && o.grupo === s.grupo) || ((s.segue || s.morador) && (o.segue || o.morador)) || (s.papel?.caso && o.papel?.caso === s.papel.caso))) n++; return n; }

  armaDe(q) { for (const m of ['dir', 'esq']) { const i = q?.maos?.[m]; if (i && this.sim.itens.tem(i, 'arma')) return i; } return null; }
  /** O jogador está com a arma apontada para esta pessoa? */
  miraEm(s) { const j = this.sim.jogador, m = j.querer?.mira; if (m === null || m === undefined || !this.armaDe(j) || s.k !== j.k) return false; const d = Math.hypot(s.x - j.x, s.z - j.z); return d < 14 && Math.abs(giro(m, anguloPara(s.x - j.x, s.z - j.z))) < Math.max(0.12, 0.5 / Math.max(1, d)); }
  /** 0..1: quanto está machucada. */
  ferida(q) { const S = q.saude; if (!S?.f) return (q.chaga || 0) * 0.15; let v = 1 - (S.sangue ?? 1); for (const f of S.f) if (f.est !== 'cicatriz') v = Math.max(v, (f.agora ?? f.grav) * (f.cura ? 0.75 : 1)); return limitar(Math.max(v, S.crise || 0), 0, 1); }
  /** A pior ferida que pede curativo e que dá para ver. */
  feridaAberta(q) { const S = q.saude; if (!S?.f) return null; let m = null, v = 0.14; for (const f of S.f) { if (f.est === 'cicatriz' || !CORTA.has(f.tipo) || (f.oculto && !q.mordidaSabida && q !== this.sim.jogador)) continue; if (f.cura && f.cura.suja < 0.7) continue; const n = (f.agora ?? f.grav) + (f.sangra || 0) * 0.5; if (n > v) { v = n; m = f; } } return m; }
  itemCom(s, etq) { return s.bolsos.itens.find((i) => this.sim.itens.tem(i, etq)) || null; }
  temBem(s, tipo) { if (s.bolsos.itens.some((i) => i.tipo === tipo)) return true; const c = this.n.casaDe(s); return !!c && c.caixas.some((o) => o.itens?.some((i) => i.tipo === tipo)); }
  /** 0..1 de um incômodo do jogador: 'fome' | 'sede' | 'sujeira' | 'molhado' ... */
  nivelJog(id) { const q = id === 'sujeira' ? 'higiene' : id; for (const l of this.sim.corpo.niveis()) if (l.id === q) return limitar((l.nivel || 0) / 4, 0, 1); return 0; }
  /** Comida que o jogador daria sem sofrer: pronta, da menos rara para a mais rara. */
  comidaDoJogador() { const v = new Set(Object.values(this.sim.jogador.vestindo || {})); let m = null, n = Infinity; for (const i of this.sim.itens.todosDoJogador()) { if (v.has(i) || i.itens?.length || !this.n.vida.comestivel(i)) continue; const q = this.sim.escambo.valor(i) + this.sim.itens.frescor(i) * 0.5; if (q < n) { n = q; m = i; } } return m; }
  /** O que o jogador tem e o grupo precisa: primeiro o que mais falta. */
  doacao(gid) { const g = gid && this.sim.grupos.porId(gid); if (!g || g.fim) return null; const v = new Set([...Object.values(this.sim.jogador.vestindo || {}), this.sim.jogador.maos?.dir, this.sim.jogador.maos?.esq]); const l = this.sim.itens.todosDoJogador().filter((i) => !v.has(i) && !i.itens?.length); for (const b of [...this.sim.grupos.faltas(gid), 'comida', 'remedio']) { const i = l.find((x) => this.sim.escambo.ehBem(x, b)); if (i) return i; } return null; }
  /** Prédios que valem uma busca, dos melhores para os piores: { predio, x, z, perigo, cheio, dist }. */
  lugaresDeSaque(s, min, max) {
    const c = this.cacheL; if (c && this.sim.segundos - c.em < 5 && Math.hypot(c.x - s.x, c.z - s.z) < 6 && c.min === min && c.max === max) return c.l; const l = [], P = this.sim.populacao, b = this.n.base; const casas = new Set(); for (const g of this.sim.grupos.lista.values()) if (g.predio) casas.add(g.predio);
    for (const p of this.n.lugares.predios()) { if (casas.has(p.id) || !p.tipo || /muro|igreja|necroterio|passarela|barragem|torre/.test(p.tipo)) continue; const x = (p.x0 + p.x1) / 2, z = (p.z0 + p.z1) / 2, d = Math.hypot(x - s.x, z - s.z); if (d < min || d > max || (b && Math.hypot(b.x - x, b.z - z) < 9)) continue; const cheio = this.cheio(p); if (cheio < 0.05) continue; const perigo = limitar(P.perigo?.(x, z) ?? 0.3, 0, 1); l.push({ predio: p, x, z, perigo, cheio, dist: d, nota: cheio * this.valeAPena(p.tipo) - perigo * 0.8 - d / 900 }); }
    l.sort((q, w) => w.nota - q.nota); this.cacheL = { em: this.sim.segundos, x: s.x, z: s.z, min, max, l }; return l;
  }
  valeAPena(tipo) { return /mercad|farmacia|distribuidora|hospital|posto_saude|deposito|armazem|galpao/.test(tipo) ? 1 : /padaria|restaurante|bar|loja|escola|oficina|posto_gas|quiosque/.test(tipo) ? 0.75 : 0.5; }
  /** 0..1: quanto ainda não foi mexido ali. */
  cheio(p) { const r = this.n.longe.raspados[p.id]; const st = this.sim.mundo.setores.get(p.setor); if (!st) return r ? 0.15 : 0.6; let n = 0, v = 0; for (const id of st.ids) { const o = this.sim.mundo.objetos.get(id); if (!o || o.x < p.x0 || o.x >= p.x1 || o.z < p.z0 || o.z >= p.z1 || !this.sim.dados.moveis[o.tipo].recipiente) continue; n++; if (!o.revistado && !o.guardado) v++; } return n ? (v / n) * (r ? 0.3 : 1) : 0; }
}
