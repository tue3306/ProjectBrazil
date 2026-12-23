// Em que situação a pessoa está agora: disso sai o que o HUD mostra e o que ele cala. Só lê a simulação.
// dormindo | dirigindo | lutando | perigo | corpo | casa | andando. Quem manda no topo da lista manda na tela.
const RUINS = new Set(['grito', 'gemido', 'coro', 'passo_arrastado', 'batida_porta', 'arrombar', 'mastigar', 'tiro', 'explosao', 'rosnado', 'quebra_madeira', 'vidro']);
const seguro = (fn, v) => { try { return fn() ?? v; } catch { return v; } };

export class Situacao {
  constructor() { this.zerar(); }
  zerar() { this.nome = 'andando'; this.desde = 0; this.ate = 0; this.lutaAte = 0; this.sustoAte = 0; this.t = 0; this.predio = null; this.casa = null; this.casaAte = 0; }
  /** Troquei ou levei pancada. */
  brigou(t) { this.lutaAte = Math.max(this.lutaAte, t + 3.5); }
  /** Ouvi algo ruim ali perto: por uns segundos vale como perigo, mesmo sem ver ninguém. */
  ouviu(d, t) { if (RUINS.has(d.tipo) && (d.dist ?? 99) < 16 && (d.forca ?? 0) > 0.25) this.sustoAte = Math.max(this.sustoAte, t + 6); }
  /** urgente: há algo grave no corpo. completo: opção "HUD completo". */
  ler(sim, t, urgente) {
    const j = sim.jogador; this.t = t; let n = this.#agora(sim, j, t); const casa = n === 'andando' && this.#emCasa(sim, j, t); if (n === 'andando') n = urgente ? 'corpo' : casa ? 'casa' : 'andando';
    /* perigo e luta entram na hora e saem devagar: a tela não pode piscar no meio da fuga */
    const peso = { lutando: 2, perigo: 1 }; if ((peso[n] || 0) < (peso[this.nome] || 0) && t < this.ate && n !== 'dormindo' && n !== 'dirigindo') return this.nome; if (peso[n]) this.ate = t + (n === 'lutando' ? 2 : 3.5); if (n !== this.nome) { this.nome = n; this.desde = t; } return this.nome;
  }
  #agora(sim, j, t) {
    if (j.dormindo) return 'dormindo'; if (j.veiculo != null) return 'dirigindo'; if (j.agarrado || seguro(() => sim.combate.atado, null)) return 'lutando'; let perto = Infinity;
    for (const s of sim.serenados.lista) { if (!s.vivo || (s.estado !== 'perseguindo' && s.estado !== 'atacando')) continue; if (s.alvo && s.alvo !== j) continue; const d = Math.hypot(s.x - j.x, s.z - j.z) + Math.abs((s.k || 0) - j.k) * 5; if (d < perto) perto = d; }
    for (const s of sim.npcs.lista) { if (!s.vivo || s.k !== j.k) continue; const d = Math.hypot(s.x - j.x, s.z - j.z); if (d < 16 && d < perto && seguro(() => sim.npcs.hostil(s), false)) perto = d; }
    if (perto < 2.8 || (t < this.lutaAte && perto < 9)) return 'lutando'; if (perto < 26 || t < this.sustoAte) return 'perigo'; return 'andando';
  }
  #emCasa(sim, j, t) {
    const p = seguro(() => sim.mundo.predio(j.x, j.z, j.k), null), dentro = !!p && seguro(() => sim.mundo.coberto(j.x, j.z, j.k), false); if (!dentro) { if (this.predio && !p) { this.predio = null; this.saiuEm = t; } this.casa = null; return false; }
    if (this.predio !== p.id) { this.predio = p.id; this.casa = estadoDaCasa(sim, p, j.k); this.casaAte = t + 8; this.leuCasa = t; } else if (t - (this.leuCasa || 0) > 3) { this.leuCasa = t; this.casa = estadoDaCasa(sim, p, j.k); } return true;
  }
}
/** Porta, luz e água deste prédio, para mostrar ao entrar: [{ id, estado, bom }]. */
export function estadoDaCasa(sim, p, k = 0) {
  const { mundo, dados } = sim, l = []; let abertas = 0, portas = 0, tranca = 0, agua = null; const cx = (p.x0 + p.x1) / 2, cz = (p.z0 + p.z1) / 2, r = Math.hypot(p.x1 - p.x0, p.z1 - p.z0) / 2 + 1;
  for (const o of seguro(() => mundo.objetosPerto(cx, cz, r), [])) {
    if (o.x < p.x0 - 1 || o.x > p.x1 || o.z < p.z0 - 1 || o.z > p.z1) continue; const m = dados.moveis[o.tipo]?.marcas || [];
    if (m.includes('porta') && o.k === 0) { const c = mundo.centro(o), fora = [[0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.8]].some(([a, b]) => mundo.predio(c.x + a, c.z + b, 0)?.id !== p.id); if (!fora) continue; portas++; if (o.aberta || o.quebrada) abertas++; else if (o.trancada || o.tranca) tranca++; }
    if ((m.includes('agua') || m.includes('agua_filtro')) && !agua) agua = seguro(() => sim.agua.em(o), null)?.litros > 0.05 ? 'sim' : 'nao';
  }
  if (portas) l.push({ id: 'porta', estado: abertas ? 'aberta' : tranca === portas ? 'trancada' : 'fechada', bom: !abertas }); const luz = !!seguro(() => sim.energia.temEnergia(sim.jogador.x, sim.jogador.z, k), false); l.push({ id: 'luz', estado: luz ? 'sim' : 'nao', bom: luz }); if (agua) l.push({ id: 'agua', estado: agua, bom: agua === 'sim' }); return l;
}
