// O que se ouve ao longe: tiro, grito, cachorro e sirene morrendo. Raro, e sempre de verdade: sai de um lugar do mapa,
// puxa os serenados de lá e deixa rastro. Quem for ver onde gritaram encontra o corpo.
import { limitar } from '../core/contas.js';
import { PISO } from '../world/tabelas.js';
import { t } from '../core/texto.js';
import { ladoDe } from './clima_sinais.js';
const TAU = Math.PI * 2;
export class Distantes {
  constructor(sim, som) { this.sim = sim; this.som = som; this.b = sim.dados['balance/clima'].distante; this.proximo = null; this.agendados = []; this.sirene = null; this.falou = {}; this.dita = {}; }
  ligar() { this.sim.eventos.em('ouviu', (e) => this.#comentar(e)); }
  minuto() {
    const { tempo, sementes, jogador: j } = this.sim, s = sementes.para('distante'), agora = tempo.minutos; const rareia = 1 + tempo.dia / this.b.rareia_dias; this.proximo ??= agora + s.entre(...this.b.cada_min); if (agora < this.proximo || !j.vivo) return;
    this.proximo = agora + (this.#acontecer(s) ? s.entre(...this.b.cada_min) * rareia : this.b.tenta_min);
  }
  passo() {
    const seg = this.sim.segundos; for (let i = 0; i < this.agendados.length; i++) { const a = this.agendados[i]; if (a.em > seg) continue; this.agendados.splice(i--, 1); this.som.emitir({ tipo: a.tipo, x: a.x, z: a.z, k: a.k, alcance: a.alcance, fonte: { tipo: 'longe', id: 'longe' } }); }
    const v = this.sirene; if (v && seg >= v.em) { const falta = (v.ate - seg) / (v.ate - v.de); if (falta <= 0) { this.sirene = null; return; } v.em = seg + this.b.sirene_cada_s * (2 - falta); this.som.emitir({ tipo: 'sirene', x: v.x, z: v.z, k: 0, alcance: this.b.alcance.sirene * (this.b.sirene_acaba + (1 - this.b.sirene_acaba) * falta), bateria: limitar(falta, 0, 1), fonte: { tipo: 'longe', id: 'sirene' } }); }
  }
  #acontecer(s) {
    const { sim, b } = this, gente = (sim.opcoes.npcs ?? 1) > 0, mortos = (sim.opcoes.populacao ?? 1) > 0, dia = sim.tempo.dia, cai = (ate) => Math.max(0, 1 - dia / ate), p = b.peso;
    const pesos = { tiro: gente ? p.tiro * cai(b.tiro_ate_dias) : 0, grito: gente && mortos ? p.grito * cai(b.grito_ate_dias) : 0, latido: p.latido, sirene: this.sirene ? 0 : p.sirene * cai(b.sirene_ate_dias) }; const tipo = s.porPeso(pesos);
    if (tipo === 'sirene') { const v = this.#viatura(); if (!v) return false; const seg = sim.segundos; this.sirene = { x: v.x, z: v.z, de: seg, em: seg, ate: seg + s.entre(...b.sirene_min) * sim.tempo.segundosPorMinuto }; return true; }
    const l = this.#lugar(s, b.alcance[tipo] * b.fracao_longe); if (!l) return false; const seg = sim.segundos;
    if (tipo === 'latido') { if (mortos && sim.populacao.noBloco(Math.floor(l.x / 32), Math.floor(l.z / 32)) < b.latido_horda && !s.chance(0.35)) return false; let em = seg; for (let n = s.inteiro(4, 11); n > 0; n--) { this.agendados.push({ tipo, ...l, alcance: b.alcance.latido, em }); em += s.entre(0.35, 1.1); } return true; }
    if (tipo === 'tiro') { let em = seg; for (let n = s.inteiro(...b.tiros); n > 0; n--) { this.agendados.push({ tipo, ...l, alcance: b.alcance.tiro, em }); em += s.entre(...b.tiro_cada_s); } } else this.agendados.push({ tipo, ...l, alcance: b.alcance.grito, em: seg });
    if (tipo === 'grito' || s.chance(b.corpo)) this.#rastro(s, l); return true;
  }
  /** Chão de verdade, carregado, a céu aberto e fora da vista. */
  #lugar(s, longe) {
    const { mundo: m, jogador: j } = this.sim, perto = this.b.minimo_m; for (let n = 0; n < 24; n++) { const a = s.n() * TAU, d = s.entre(perto, longe), x = Math.floor(j.x + Math.sin(a) * d), z = Math.floor(j.z + Math.cos(a) * d); if (!m.pronto(x, z) || Number.isNaN(m.altura(x, z, 0)) || m.solido(x, z, 0) || m.comodo(x, z, 0)) continue; const p = m.piso(x, z, 0); if (p === PISO.agua_rasa || p === PISO.agua_funda || p === PISO.nada) continue; return { x: x + 0.5, z: z + 0.5, k: 0 }; } return null;
  }
  #viatura() { const j = this.sim.jogador; return this.sim.veiculos.lista.find((v) => /viatura|ambulancia/.test(v.modelo ?? v.tipo ?? '') && !v.motor?.ligado && Math.hypot(v.x - j.x, v.z - j.z) > this.b.minimo_m * 0.6) || null; }
  #rastro(s, l) { const m = this.sim.mundo, x = Math.floor(l.x), z = Math.floor(l.z); if (m.objetosEm(x, z, 0).length) return; m.por({ tipo: 'corpo', x, z, k: 0, r: s.inteiro(0, 3), estado: 'novo', sangue: 1 }); for (let n = s.inteiro(1, 3); n > 0; n--) { const a = x + s.inteiro(-2, 2), c = z + s.inteiro(-2, 2); if (m.pronto(a, c) && !m.objetosEm(a, c, 0).length && !m.comodo(a, c, 0) && !Number.isNaN(m.altura(a, c, 0))) m.por({ tipo: 'poca_sangue', x: a, z: c, k: 0 }); } }
  #comentar(e) { const id = e.fonte?.tipo === 'longe' ? e.tipo : null; if (!id || !e.forca || this.sim.tempo.minutos - (this.falou[id] ?? -1e9) < 180) return; this.falou[id] = this.sim.tempo.minutos; let texto = ''; for (let n = 0; n < 8; n++) { texto = t(`clima.longe.${id}`, { lado: t(`clima.lado.${ladoDe(-e.dx, -e.dz)}`) }); if (texto.slice(0, 9) !== this.dita[id]) break; } this.dita[id] = texto.slice(0, 9); this.sim.eventos.emitir('frase', { texto, tom: 'mundo' }); }
  salvar() { return { proximo: this.proximo, agendados: this.agendados, sirene: this.sirene, falou: this.falou }; }
  carregar(d) {
    const n = Number.isFinite; this.proximo = n(d?.proximo) ? d.proximo : null; this.agendados = (Array.isArray(d?.agendados) ? d.agendados : []).slice(0, 40).filter((a) => a && this.b.alcance[a.tipo] && n(a.x) && n(a.z) && n(a.em)).map((a) => ({ tipo: a.tipo, x: a.x, z: a.z, k: 0, alcance: this.b.alcance[a.tipo], em: a.em }));
    const s = d?.sirene; this.sirene = s && ['x', 'z', 'de', 'em', 'ate'].every((c) => n(s[c])) && s.ate > s.de ? { x: s.x, z: s.z, de: s.de, em: s.em, ate: s.ate } : null; this.falou = {}; for (const k of Object.keys(this.b.alcance)) if (n(d?.falou?.[k])) this.falou[k] = d.falou[k];
  }
}
