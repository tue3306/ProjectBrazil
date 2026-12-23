// O mato toma o que ninguém cuida: rachadura de calçada, quintal, terreno. Cresce por conta, sem gastar passo: cada setor tem seus pontos sorteados pela semente e cada ponto tem o seu dia.
// Quem roça ganha uns dias de chão limpo e perde a palha onde a jararaca se esconde. Vive dentro do plantio (plantio.mato).
import { Sorteio, mistura } from '../core/sementes.js';
import { limitar } from '../core/contas.js';
import { PISOS } from '../world/tabelas.js';
import { t } from '../core/texto.js';
import { ferramenta, pertoDaCelula, impedido, agir, frase } from './criaturas_util.js';

const TAM = 128, DIA = 1440, f = (k, v) => t(`criaturas.mato.${k}`, v);
/** Objetos que são mato e saem no facão. */
export const MATO = new Set(['capim', 'mato_rachadura', 'folhas_secas', 'arbusto']);
export class Mato {
  constructor(sim) {
    this.sim = sim; this.b = sim.dados['balance/criaturas'].mato; /** "sx_sz" → idade do mato já posta no chão daquele setor. */ this.feito = {}; /** "x,z" → { m: minuto do corte, i: idade na hora do corte } */ this.cortes = {};
    /** Dias de crescimento por região: na chuva um dia vale mais que um, na seca menos. */ this.idade = { planalto: 0, serra: 0, litoral: 0 }; this.pontos = new Map();
  }
  comecar() { const d = Math.max(0, this.sim.tempo.dia - 1); for (const m in this.idade) this.idade[m] = d; }
  ligar() {
    const { eventos, comandos, interacoes } = this.sim; eventos.em('setor:entrou', ({ setor }) => { if (!this.sim.carregando) this.crescer(setor, true); }); eventos.em('setor:saindo', ({ setor }) => this.pontos.delete(`${setor.sx}_${setor.sz}`));
    eventos.em('objeto:saiu', ({ obj }) => { if (MATO.has(obj.tipo) && obj.k === 0) this.cortes[`${obj.x},${obj.z}`] = { t: obj.tipo, i: this.idade[this.sim.clima.macro(obj.x)] }; });
    const m = (k) => t(`criaturas.motivo.${k}`); const lamina = (s) => ferramenta(s, 'foice', 'facao', 'enxada');
    comandos.registrar('Rocar', { validar: (s, { x, z, k = 0 }) => impedido(s) || (!pertoDaCelula(s, Math.floor(x), Math.floor(z), 2.4) ? t('motivo.longe') : !this.perto(x, z, k).length ? m('sem_mato') : !lamina(s) ? m('sem_foice') : null), executar: (s, { x, z, k = 0 }) => {
      const n = this.perto(x, z, k).length; agir(s, { nome: f('acao'), minutos: this.b.rocar_min * (0.5 + n * 0.25), pose: 'golpe_lado', som: { tipo: 'golpe', cada: 1.5 }, alvo: { x: Math.floor(x) + 0.5, z: Math.floor(z) + 0.5 }, aoFim: () => { const l = this.perto(x, z, k); for (const o of l) s.mundo.tirar(o); s.corpo.gastar(0.04 + l.length * 0.015, 8 + l.length * 3); s.habilidades.usar('agricultura', 0.15, 0.2); const i = lamina(s); if (i) i.cond = Math.max(0, (i.cond ?? 1) - 0.004 * l.length); this.#debaixo(x, z, k, l.length); } });
    } });
    interacoes.registrar((s, a) => { const c = a.tipo === 'celula' ? a : a.tipo === 'objeto' && MATO.has(a.obj.tipo) ? a.obj : null; if (!c || !this.perto(c.x, c.z, c.k ?? 0).length) return null; return [{ texto: f('op'), comando: 'Rocar', args: { x: Math.floor(c.x), z: Math.floor(c.z), k: c.k ?? 0 }, prioridade: a.tipo === 'objeto' ? 2 : -3 }]; });
  }
  perto(x, z, k = 0) { const c = { x: Math.floor(x) + 0.5, z: Math.floor(z) + 0.5 }; return this.sim.mundo.objetosPerto(c.x, c.z, this.b.raio_m, k).filter((o) => MATO.has(o.tipo) && o.k === k); }
  /** Quem dormia no mato acorda. De vez em quando a lâmina acha o que estava ali. */
  #debaixo(x, z, k, n) {
    const s = this.sim, r = s.sementes.para('mato'); const bichos = s.animais?.sacudir?.(x + 0.5, z + 0.5, k, this.b.raio_m + 0.6) || 0; if (bichos) frase(s, f('mexeu'), 'medo'); else if (n >= 3 && r.chance(this.b.osso)) { const lugar = s.mundo.objetosEm(Math.floor(x), Math.floor(z), k).length ? null : { x: Math.floor(x), z: Math.floor(z), k }; if (lugar) { s.mundo.por({ tipo: 'ossada', ...lugar, r: r.inteiro(0, 3) }); frase(s, f('osso'), 'medo'); s.mente.abalar({ tristeza: 0.06, estresse: 0.05, motivo: f('motivo_osso') }); } } else if (r.chance(0.35)) frase(s, f('limpou'));
  }
  /** Os pontos daquele setor, em ordem de dia: moitas juntas e fiapos espalhados. */
  #sortear(sx, sz) {
    const c = `${sx}_${sz}`; let l = this.pontos.get(c); if (l) return l; const r = new Sorteio(mistura(this.sim.semente, 'mato', sx, sz)), b = this.b; l = []; const por = (x, z, moita) => { if (x < 0 || z < 0 || x >= TAM || z >= TAM) return; l.push({ x: sx * TAM + Math.floor(x), z: sz * TAM + Math.floor(z), d: b.primeiro_dia + Math.pow(r.n(), b.pressa_inicio) * b.ate_dia, a: r.n() < b.arbusto * (moita ? 1.6 : 0.4) }); };
    for (let i = 0; i < b.moitas; i++) { const x = r.entre(0, TAM), z = r.entre(0, TAM), raio = r.entre(...b.moita_raio); for (let q = 0; q < b.por_moita; q++) por(x + r.sino() * raio * 0.5, z + r.sino() * raio * 0.5, true); } for (let i = 0; i < b.soltos; i++) por(r.entre(0, TAM), r.entre(0, TAM), false); l.sort((p, q) => p.d - q.d); this.pontos.set(c, l); return l;
  }
  /** Que mato nasce neste chão, ou null. */
  #serve(x, z, arbusto) { const w = this.sim.mundo; const p = PISOS[w.piso(x, z, 0)]; const tipo = this.b.pisos[p]; if (!tipo || w.solido(x, z, 0) || w.coberto(x, z, 0) || w.comodo(x, z, 0)) return null; for (const o of w.objetosEm(x, z, 0)) if (o.tipo !== 'folhas_secas') return null; return tipo === 'capim' && arbusto ? 'arbusto' : tipo; }
  crescer(setor, escondido) {
    const c = `${setor.sx}_${setor.sz}`, idade = this.idade[this.sim.clima.macro(setor.sx * TAM + 64, setor.sz * TAM + 64)], ja = this.feito[c] ?? 0; const j = this.sim.jogador; if (idade > ja) { this.feito[c] = idade; for (const p of this.#sortear(setor.sx, setor.sz)) { if (p.d <= ja) continue; if (p.d > idade) break; const ch = `${p.x},${p.z}`; if (this.cortes[ch]) continue; const tipo = this.#serve(p.x, p.z, p.a && idade > this.b.arbusto_dia); if (!tipo) continue; if (!escondido && j && Math.hypot(p.x - j.x, p.z - j.z) < this.b.longe_m) { this.cortes[ch] = { t: tipo, i: idade - this.b.volta_dias }; continue; } this.sim.mundo.por({ tipo, x: p.x, z: p.z, k: 0, r: (p.x + p.z) & 3 }); } }
    for (const ch in this.cortes) { const v = ch.indexOf(','), x = +ch.slice(0, v), z = +ch.slice(v + 1); if (Math.floor(x / TAM) !== setor.sx || Math.floor(z / TAM) !== setor.sz) continue; const q = this.cortes[ch]; if (idade - q.i < this.b.volta_dias * (0.7 + ((x * 7 + z * 13) % 10) / 14)) continue; if (!escondido && j && Math.hypot(x - j.x, z - j.z) < this.b.longe_m) continue; delete this.cortes[ch]; if (this.sim.dados.moveis[q.t] && this.#serve(x, z, q.t === 'arbusto')) this.sim.mundo.por({ tipo: q.t, x, z, k: 0, r: (x + z) & 3 }); }
  }
  /** Uma vez por dia: o céu decide quanto cresceu. */
  dia() { const { clima, mundo } = this.sim; for (const m in this.idade) { const v = clima.regioes[m].v; this.idade[m] += limitar(this.b.seco + (v.molhado ?? 0.3) * this.b.chuva, 0.2, 2); } for (const s of mundo.setores.values()) this.crescer(s, false); }
  salvar() { return { feito: this.feito, cortes: this.cortes, idade: this.idade }; }
  carregar(d) { this.feito = {}; this.cortes = {}; for (const [k, v] of Object.entries(d?.feito || {})) if (Number.isFinite(v)) this.feito[k] = v; for (const [k, v] of Object.entries(d?.cortes || {})) if (Number.isFinite(v?.i) && MATO.has(v.t)) this.cortes[k] = v; const n = Math.max(0, this.sim.tempo.dia - 1); for (const m in this.idade) this.idade[m] = Number.isFinite(d?.idade?.[m]) ? d.idade[m] : n; }
}
