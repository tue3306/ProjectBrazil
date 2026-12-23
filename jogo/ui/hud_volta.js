// O que há de útil em volta. Um brilho discreto até 4 m; segurando a tecla (Alt), o nome de tudo o que se pode usar.
import { el, escrever, estilo, marcar, maiuscula } from './pecas.js';
const USA = ['porta', 'portao', 'dormir', 'agua', 'agua_filtro', 'agua_poco', 'agua_bica', 'reservatorio', 'cozinhar', 'fogo', 'radio', 'gerador', 'bancada', 'ler', 'historia', 'combustivel', 'bateria', 'subir', 'carrinho', 'coletor'];
const AGUA = ['agua', 'agua_filtro', 'agua_bica', 'agua_poco', 'reservatorio'];
export class Volta {
  constructor(hud) { this.hud = hud; this.brilhos = []; this.nomes = []; this.no = el('div.hud-volta', { 'aria-hidden': 'true' }); this.lista = []; this.t = 0; /** Quando preenchido, só este objeto brilha (a primeira torneira). */ this.so = null; }
  zerar() { this.lista = []; this.so = null; this.t = 0; this.#limpar(0, 0); }
  #limpar(b, n) { for (let i = b; i < this.brilhos.length; i++) if (!this.brilhos[i].hidden) this.brilhos[i].hidden = true; for (let i = n; i < this.nomes.length; i++) if (!this.nomes[i].hidden) this.nomes[i].hidden = true; }
  /** Vale mostrar? 2 = útil agora (brilha), 1 = dá para usar (só o nome). */
  #valor(o) {
    const { sim } = this.hud, M = sim.dados.moveis[o.tipo]; if (!M && o.tipo !== 'item_chao') return 0; if (o.tipo === 'item_chao') return o.item ? 2 : 0; const m = M.marcas || []; if (M.recipiente && !m.includes('cadaver')) return o.revistado ? 1 : 2; if (m.includes('cadaver')) return M.recipiente ? 1 : 0;
    if (AGUA.some((x) => m.includes(x))) { let q = null; try { q = sim.agua.em(o); } catch { /* sem água aqui */ } return q?.litros > 0.05 ? 2 : 1; } return m.some((x) => USA.includes(x)) ? 1 : 0;
  }
  #ler(todos) {
    const { sim } = this.hud, j = sim.jogador, { cena } = this.hud.jogo, raio = todos ? 8 : 4, l = []; for (const o of sim.mundo.objetosPerto(j.x, j.z, raio, j.k)) { const v = this.#valor(o); if (!v || (!todos && v < 2)) continue; const c = sim.mundo.centro(o); let ve = true; try { ve = cena.visao.ve(c.x, c.z, o.k) >= 0.3; } catch { /* sem visão ainda */ } if (!ve) continue; l.push({ o, x: c.x, z: c.z, y: (Number.isNaN(j.y) ? 0 : j.y || 0) + (o.tipo === 'item_chao' ? 0.12 : 0.8), d: Math.hypot(c.x - j.x, c.z - j.z), v, nome: maiuscula(this.hud.nomeDo({ tipo: 'objeto', obj: o })) }); }
    if (todos) for (const v of sim.veiculos.lista) { const d = Math.hypot(v.x - j.x, v.z - j.z); if (d < 14) l.push({ o: v, x: v.x, z: v.z, y: 1.3, d, v: 1, nome: maiuscula(this.hud.nomeDo({ tipo: 'veiculo', veiculo: v })) }); } l.sort((a, b) => b.v - a.v || a.d - b.d); this.lista = l.filter((x) => x.nome || !todos).slice(0, todos ? 16 : 6); const so = !todos && this.so; /* a coisa da lição brilha de qualquer distância, mesmo que não seja das que brilham sempre (porta, escada, bomba) */ if (so && !this.lista.some((q) => q.o === so)) { const c = so.tipo ? sim.mundo.centro(so) : so; this.lista.push({ o: so, x: c.x, z: c.z, y: (Number.isNaN(j.y) ? 0 : j.y || 0) + (so.tipo === 'item_chao' ? 0.12 : so.escada ? 1.7 : 1), d: 0, v: 2, nome: '' }); }
  }
  quadro(dt, mostra, todos) {
    this.t -= dt; if (!mostra) { if (this.lista.length) { const so = this.so; this.zerar(); this.so = so; /* a primeira torneira volta a brilhar depois do susto */ } return; } if (this.t <= 0 || this.todos !== todos) { this.t = todos ? 0.25 : 0.5; this.todos = todos; this.#ler(todos); } const { cena } = this.hud.jogo, alvo = this.hud.alvo?.obj; let b = 0, n = 0; const caixas = [];
    for (const q of this.lista) {
      if (!todos && this.so && q.o !== this.so) continue; const p = cena.naTela(q.x, q.y, q.z); if (!p?.visivel) continue;
      if (todos) { let no = this.nomes[n]; if (!no) { this.nomes.push((no = el('span.volta-nome'))); this.no.append(no); } n++; if (no.hidden) no.hidden = false; if (no.__txt !== q.nome) { escrever(no, q.nome); no.__l = 0; } const l = (no.__l ||= no.offsetWidth || 80), h = 26; let y = p.y; for (let v = 0; v < 6; v++) { const bate = caixas.find((c) => Math.abs(c.x - p.x) < (c.l + l) / 2 + 4 && Math.abs(c.y - y) < h); if (!bate) break; y = bate.y - h; } caixas.push({ x: p.x, y, l }); estilo(no, 'transform', `translate(${Math.round(p.x)}px,${Math.round(y)}px) translate(-50%,-50%)`); marcar(no, 'util', q.v === 2); }
      else if (q.o !== alvo) { let no = this.brilhos[b]; if (!no) { this.brilhos.push((no = el('i.volta-brilho'))); this.no.append(no); } b++; if (no.hidden) no.hidden = false; estilo(no, 'transform', `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`); marcar(no, 'forte', q.o === this.so); }
    } this.#limpar(b, n);
  }
}

