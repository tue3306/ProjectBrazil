// Dentro dos jatos: quem morreu no cinto continua no cinto. Não levanta, não persegue, mas estica o braço para o corredor. Devagar e agachado eles demoram a reparar; correr acorda a cabine inteira.
// Cada um tem a sua poltrona (ponto 'passageiro' do mapa). Nascem quando a pessoa chega perto e somem quando ela vai longe; morto não volta.
import { anguloPara, giro, limitar } from '../core/contas.js';
import { pose } from '../actors/serenado_mente.js';
const NASCE = 34, SOME = 62;
export class Cabine {
  constructor(a) { this.a = a; this.sim = a.sim; this.zerar(); }
  zerar() { this.pts = new Map(); this.vivos = new Map(); this.mortos = {}; this.tenta = 0; }
  get b() { return this.a.b.cabine; }
  ligar() { this.sim.improviso.cabine = { costume: (sis, s, dt) => this.#costume(sis, s, dt) }; this.sim.eventos.em('morte', ({ ser }) => { if (ser?.poltrona) { this.mortos[ser.poltrona] = 1; this.vivos.delete(ser.poltrona); } }); }
  pontos(setor, entra) { for (const p of setor.pontos) if (p.tipo === 'passageiro') { const c = `${p.jato}_${p.lugar}_${p.x}`; if (entra) this.pts.set(c, { x: p.x + 0.5, z: p.z + 0.5, k: p.k, ang: p.ang, lugar: p.lugar, jato: p.jato }); else this.pts.delete(c); } }
  passo(dt) {
    if (!this.pts.size && !this.vivos.size) return; if ((this.tenta -= dt) > 0) return; this.tenta = 0.6; const { sim, b } = this, S = sim.serenados, j = sim.jogador; if (sim.opcoes.populacao === 0) return;
    for (const [c, s] of this.vivos) if (!s.vivo || !S.ids.has(s.id)) this.vivos.delete(c); else if (!this.pts.has(c) || Math.hypot(s.x - j.x, s.z - j.z) > SOME) { this.vivos.delete(c); S.tirar(s); }
    if (this.vivos.size >= b.vivos_max) return; const l = []; for (const [c, p] of this.pts) { if (this.mortos[c] || this.vivos.has(c)) continue; const d = Math.hypot(p.x - j.x, p.z - j.z); if (d < NASCE) l.push([d, c, p]); } l.sort((q, w) => q[0] - w[0]);
    for (const [d, c, p] of l.slice(0, b.vivos_max - this.vivos.size)) { let s = S.lista.find((q) => q.vivo && q.preso && q.k === p.k && Math.hypot(q.x - p.x, q.z - p.z) < 0.6); if (!s) { if (d < 7 && j.k === p.k && sim.acontecimentos.palco.aVista(p.x, p.z, p.k)) continue; s = S.criar({ x: p.x, z: p.z, k: p.k, ang: p.ang, tipo: 'comum', umid: 0.55, estado: 'vagando', preso: true }); } s.costume = 'cabine'; s.poltrona = c; s.desperto = false; s.tCab = 0; this.vivos.set(c, s); }
  }
  #costume(sis, s, dt) {
    const p = this.pts.get(s.poltrona); if (!p) return true; if (s.fogo > 0 && s.estado === 'morto') return false; const { sim, b } = this, j = sim.jogador; s.x = p.x; s.z = p.z; s.k = p.k; s.vel = 0; s.travessia = null; s.caindo = false; s.empurraT = 0; if (s.agarra) sis.soltar(s, 'cinto'); if (s.estado !== 'vagando') { s.estado = 'vagando'; s.desperto = true; } pose(s, 'sentado'); s.pose.alt = 0.46;
    const d = Math.hypot(j.x - s.x, j.z - s.z), aqui = j.vivo && !j.dormindo && j.k === s.k && d < b.vira_m; if (!aqui) { s.desperto = false; s.ang += giro(s.ang, p.ang) * Math.min(1, dt * 2); return true; }
    if (!s.desperto) { if (d < b.acorda_m && (j.vel > 1.5 || (d < 1.5 && j.vel > 0.9))) { s.desperto = true; s.tCab = sim.segundos + this.a.sorte.entre(0.5, 1.2); sis.gemer(s, 'gemido'); this.a.diz('cinto', 'medo', undefined, true); for (const q of this.vivos.values()) if (q !== s && !q.desperto && Math.hypot(q.x - s.x, q.z - s.z) < 3.5 && this.a.sorte.chance(0.45)) { q.desperto = true; q.tCab = sim.segundos + 1; } } return true; }
    const quer = anguloPara(j.x - s.x, j.z - s.z), vira = limitar(giro(p.ang, quer), -1.25, 1.25); s.ang += giro(s.ang, p.ang + vira) * Math.min(1, dt * 5); if (d < b.morde_m && sim.segundos >= (s.tCab || 0)) { s.tCab = sim.segundos + this.a.sorte.entre(...b.cada_s); if (this.a.sorte.chance(b.chance * (j.andar === 'agachar' ? 0.6 : 1))) sis.machucar(s, j, this.a.sorte.chance(0.28) ? 'mordida' : 'arranhao', this.a.sorte.entre(...b.gravidade)); } return true;
  }
  salvar() { return { mortos: Object.keys(this.mortos) }; }
  carregar(d) { this.mortos = {}; this.vivos.clear(); for (const c of Array.isArray(d?.mortos) ? d.mortos : []) if (typeof c === 'string') this.mortos[c] = 1; }
}
