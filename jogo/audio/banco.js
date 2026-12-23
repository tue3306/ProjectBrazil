// Guarda os sons prontos. O que falta é gravado pelos operários; o que não se usa há mais tempo sai quando a memória aperta.
//   tirar(id, { sexo }) → { buffer, v } ou null (e já manda gravar); quando(id, v, fn, p) avisa quando ficar pronto; aquecer([ids]) deixa pronto antes de precisar
import { receita, gravar } from './sintese/indice.js';
import { Sorteio } from '../core/sementes.js';
const OPERARIOS = 2, NA_MESA = 2;
export class Banco {
  /** aqui: grava na hora, sem operário (testes e navegador sem Worker) */
  constructor(ctx, { aqui = false, teto = 110e6, semente = 7 } = {}) {
    this.ctx = ctx; this.zero = performance.now(); this.teto = teto; this.s = new Sorteio(semente); this.prontos = new Map(); this.pedidos = new Map(); this.fila = []; this.ultima = new Map(); this.bytes = 0; this.n = 0; this.falhas = []; this.contas = { gravados: 0, tirados: 0, faltou: 0, jogados: 0 }; this.operarios = [];
    if (!aqui && typeof Worker !== 'undefined') try { for (let i = 0; i < OPERARIOS; i++) this.operarios.push(this.#contratar()); } catch { this.operarios.length = 0; }
  }
  /** Relógio próprio: o banco começa a gravar antes de o navegador liberar o som */
  get hora() { return (performance.now() - this.zero) / 1000; }
  #contratar() {
    const w = new Worker(new URL('./oficina.js', import.meta.url), { type: 'module' }), o = { w, mesa: new Map() };
    w.onmessage = ({ data }) => { const p = o.mesa.get(data.n); o.mesa.delete(data.n); if (p) { if (data.erro) this.#falhou(p, data.erro); else this.#guardar(p, data); } this.#distribuir(); };
    w.onerror = (e) => { for (const p of o.mesa.values()) this.#falhou(p, e.message || 'operário do som parou'); o.mesa.clear(); o.morto = true; this.operarios = this.operarios.filter((x) => x !== o); this.#distribuir(); }; return o;
  }
  #falhou(p, erro) { this.pedidos.delete(p.chave); if (this.falhas.length < 40) this.falhas.push(erro); }
  #guardar(p, { canais, sr }) {
    const b = this.ctx ? this.ctx.createBuffer(canais.length, canais[0].length, sr) : new AudioBuffer({ numberOfChannels: canais.length, length: canais[0].length, sampleRate: sr }); canais.forEach((c, i) => b.copyToChannel(c, i)); const g = { buffer: b, v: p.v, id: p.id, bytes: canais.length * canais[0].length * 4, uso: this.hora }; this.pedidos.delete(p.chave); this.prontos.set(p.chave, g); this.bytes += g.bytes; this.contas.gravados++; this.#aliviar(); for (const fn of p.avisar) fn(g); return g;
  }
  /** Joga fora o que ficou parado mais tempo. Som preso (música, fala da vez) espera a vez dele. */
  #aliviar() { if (this.bytes <= this.teto) return; const l = [...this.prontos].sort((a, b) => a[1].uso - b[1].uso); for (const [c, g] of l) { if (this.bytes <= this.teto * 0.85) break; if (this.hora - g.uso < 4) continue; this.prontos.delete(c); this.bytes -= g.bytes; this.contas.jogados++; } }
  chave(id, v, p) { return p ? `${id}#${p.sexo}${p.rouca ? 'r' : ''}${Math.round((p.tom || 1) * 50)}|${p.texto}` : `${id}#${v}`; }
  /** urgente: passa na frente da fila */
  pedir(id, v = 0, { p, urgente = false, avisar } = {}) {
    const c = this.chave(id, v, p), g = this.prontos.get(c); if (g) { g.uso = this.hora; avisar?.(g); return g; } let q = this.pedidos.get(c); if (q) { if (avisar) q.avisar.push(avisar); if (urgente && !q.urgente) { q.urgente = true; const i = this.fila.indexOf(q); if (i > 0) { this.fila.splice(i, 1); this.fila.unshift(q); } } return null; }
    q = { id, v, p, chave: c, urgente, avisar: avisar ? [avisar] : [] }; this.pedidos.set(c, q);
    if (!this.operarios.length) { try { return this.#guardar(q, gravar(id, v, p)); } catch (e) { this.#falhou(q, `${id}: ${e.message}`); return null; } }
    if (urgente) { let i = 0; while (i < this.fila.length && this.fila[i].urgente) i++; this.fila.splice(i, 0, q); } else this.fila.push(q); this.#distribuir(); return null;
  }
  #distribuir() { while (this.fila.length) { let o = null; for (const x of this.operarios) if (x.mesa.size < NA_MESA && (!o || x.mesa.size < o.mesa.size)) o = x; if (!o) return; const q = this.fila.shift(); q.n = ++this.n; o.mesa.set(q.n, q); o.w.postMessage({ n: q.n, id: q.id, v: q.v, p: q.p }); } }
  /** Uma variação diferente da última. Se a melhor ainda não ficou pronta, usa outra pronta e manda gravar a que falta. avisar: chamado só se nada estava pronto. */
  tirar(id, { sexo, avisar } = {}) {
    const r = receita(id), n = r.n, passo = r.porSexo ? 2 : 1, de = r.porSexo ? (sexo === 'f' ? 1 : 0) : 0, ult = this.ultima.get(id); this.contas.tirados++; const total = Math.floor((n - de + passo - 1) / passo) || 1, ini = Math.floor(this.s.n() * total); let falta = -1, achou = null, igual = null;
    for (let i = 0; i < total; i++) { const v = de + ((ini + i) % total) * passo, g = this.prontos.get(`${id}#${v}`); if (!g) { if (falta < 0) falta = v; } else if (v === ult && total > 1) igual = g; else if (!achou) achou = g; }
    // só a mesma de antes está pronta: espera a outra, para o ouvido nunca pegar a repetição
    const g = achou || (falta < 0 ? igual : null); if (falta >= 0) this.pedir(id, falta, { urgente: !g, avisar: g || !avisar || !this.operarios.length ? undefined : (n) => { this.ultima.set(id, n.v); avisar(n); } }); if (g) { g.uso = this.hora; this.ultima.set(id, g.v); return g; }
    if (!this.operarios.length) { const f = this.prontos.get(`${id}#${falta}`); if (f) { this.ultima.set(id, f.v); return f; } } this.contas.faltou++; return null;
  }
  /** quantas: até quantas variações de cada som deixar prontas */
  aquecer(ids, quantas = 3) { for (let k = 0; k < quantas; k++) for (const id of ids) { const r = receita(id); if (k < r.n) this.pedir(id, k); } }
  get esperando() { return this.pedidos.size; }
  fechar() { for (const o of this.operarios) o.w.terminate(); this.operarios.length = 0; this.fila.length = 0; this.pedidos.clear(); this.prontos.clear(); this.bytes = 0; }
}
