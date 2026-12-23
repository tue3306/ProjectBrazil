// Fogo e luz dos outros: tambor aceso na esquina, acampamento largado com a cinza ainda quente, vela na garrafa em cima do meio-fio e luz de jardim nas casas de quem tinha dinheiro. À noite, um ponto de luz longe é convite e aviso.
import { PISO } from '../world/tabelas.js';
const RICAS = new Set(['mansao', 'sobrado', 'clube', 'hotel', 'casa_media']), VERDE = new Set(['grama', 'grama_seca', 'terra', 'calcada', 'terra_vermelha'].map((n) => PISO[n]));
export class LumeRua {
  constructor(l) { this.l = l; this.sim = l.sim; this.b = l.b.rua; this.lista = []; this.ultima = -1e9; this.jardins = new Set(); this.fila = []; this.t = 0; }
  ligar() { this.sim.eventos.em('setor:entrou', ({ setor }) => { this.fila.push(setor); }); }
  passo(dt) { if ((this.t -= dt) > 0 || !this.fila.length) return; this.t = 0.4; const s = this.fila.shift(); if (s && this.sim.mundo.setores?.size) this.#jardim(s); }
  /** Luz de jardim: uma fila curta na frente de casa boa, uma vez só por setor. */
  #jardim(s) {
    const { sim, b } = this, so = this.l.sorte, m = sim.mundo; const nome = `${s.x0}_${s.z0}`; if (this.jardins.has(nome)) return; this.jardins.add(nome); for (const p of s.predios || []) {
      if (!RICAS.has(p.tipo) || (p.k ?? 0) > 0) continue; if (!so.chance(b.jardim_chance * (p.tipo === 'casa_media' ? 0.18 : p.tipo === 'sobrado' ? 0.5 : 1))) continue; let falta = so.inteiro(2, b.jardim_max); const lado = so.inteiro(0, 3); for (let i = 1; i < 40 && falta > 0; i += 2) {
        const x = lado === 1 ? p.x1 + 1 : lado === 3 ? p.x0 - 2 : p.x0 + i, z = lado === 0 ? p.z0 - 2 : lado === 2 ? p.z1 + 1 : p.z0 + i; if (x > p.x1 + 1 || z > p.z1 + 1) break; if (!m.pronto(x, z) || m.comodo(x, z, 0) || m.solido(x, z, 0) || !VERDE.has(m.piso(x, z, 0)) || m.objetosEm(x, z, 0).length) continue; m.por({ tipo: 'luz_jardim', x, z, k: 0, r: so.inteiro(0, 3), deItem: sim.itens.criar('luz_solar', { carga: Math.round(so.entre(0.25, 0.95) * 100) / 100, cond: Math.round(so.entre(0.4, 0.9) * 100) / 100 }) }); falta--;
      }
    }
  }
  minuto(m) {
    const { sim, b } = this, j = sim.jogador; if (m % 10 === 0) this.lista = this.lista.filter((q) => { const o = sim.mundo.objetos.get(q.id); if (!o) return m - q.m < 4320; if (Math.hypot(o.x - j.x, o.z - j.z) > b.some_m) { sim.mundo.tirar(o); return false; } return true; });
    const h = sim.tempo.hora; if (!j.vivo || j.dormindo || (h < b.de_h && h > b.ate_h) || m - this.ultima < b.folga_min || this.lista.length >= b.max || !this.l.sorte.chance(b.chance_min) || sim.mundo.comodo(j.x, j.z, j.k)) return; this.criar(this.l.sorte.porPeso(b.peso));
  }
  #ponto() { const { sim, b } = this, so = this.l.sorte, j = sim.jogador, m = sim.mundo, n = sim.npcs; for (let i = 0; i < 20; i++) { const a = so.entre(0, 6.283), d = so.entre(b.de_m, b.ate_m), x = j.x + Math.sin(a) * d, z = j.z + Math.cos(a) * d; if (!m.pronto(x, z)) continue; const p = n.lugares.livrePerto(x, z, 0, 40, (c, e, k) => k === 0 && !m.coberto(c, e, k) && !m.objetosEm(c, e, k).length); if (p && !n.jogadorVe(p.x, p.z, p.k)) return { x: Math.floor(p.x), z: Math.floor(p.z), k: p.k || 0 }; } return null; }
  /** tipo: 'tambor' | 'cinza' | 'morna' | 'vela'. Devolve o objeto, ou null se não achou lugar. */
  criar(tipo, onde = null) {
    const { sim, b } = this, so = this.l.sorte, p = onde || this.#ponto(); if (!p) return null; const m = Math.floor(sim.tempo.minutos); let o; if (sim.clima.agora(p.x, p.z).chuva > 0.15 && tipo !== 'cinza') tipo = 'cinza';
    if (tipo === 'tambor') { o = sim.mundo.por({ tipo: 'tambor_fogo', ...p, aceso: true, queima: Math.round(so.entre(...b.queima)), brasa: 20 }); if ((sim.opcoes.npcs ?? 1) > 0 && !sim.npcs.encontros.atual && so.chance(b.gente)) { const q = sim.npcs.lugares.livrePerto(p.x + 1.5, p.z + 0.5, p.k, 20); if (q) sim.npcs.encontros.criar('ferido', q); } }
    else if (tipo === 'vela') o = sim.mundo.por({ tipo: 'garrafa_vela', ...p, aceso: true, queima: Math.round(so.entre(60, 220)) });
    else { const foi = tipo === 'morna' ? so.entre(300, 660) : so.entre(...b.saiu); o = sim.mundo.por({ tipo: 'fogueira', ...p, aceso: false, queima: so.chance(0.4) ? Math.round(so.entre(15, 60)) : 0, brasa: 0, cinza: true, apagou: Math.floor(m - foi) }); for (let i = so.inteiro(...b.achados_n); i > 0; i--) { const id = so.um(b.achados), a = so.entre(0, 6.283); if (sim.dados.itens[id]) { const it = sim.itens.criar(id); if (sim.dados.itens[id].usos) it.usos = Math.max(1, Math.round(sim.dados.itens[id].usos * so.entre(0.15, 0.6))); sim.itens.largar(it, p.x + 0.5 + Math.sin(a) * 1.5, p.z + 0.5 + Math.cos(a) * 1.5, p.k); } } }
    this.lista.push({ id: o.id, m }); this.ultima = m; sim.eventos.emitir('lugar:fogo', { obj: o, tipo }); return o;
  }
  salvar() { return { lista: this.lista, ultima: Math.round(this.ultima), jardins: [...this.jardins] }; }
  carregar(d) { this.lista = Array.isArray(d?.lista) ? d.lista.filter((q) => q && typeof q.id === 'string') : []; this.ultima = Number.isFinite(d?.ultima) ? d.ultima : -1e9; this.jardins = new Set(Array.isArray(d?.jardins) ? d.jardins : []); }
}
