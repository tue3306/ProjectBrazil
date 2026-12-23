// Hordas errantes: gente tirada de quarteirões de verdade, que atravessa o mapa junta. Opção de partida "ondas": desligadas, irregulares ou marcadas.
import { limitar, misturar } from '../core/contas.js';
import { BLOCO, LARGURA, ALTURA_MAPA } from '../world/tabelas.js';
import { compacto } from '../actors/serenado_corpo.js';
import { mudar } from '../actors/serenado_mente.js';
export class Hordas {
  /** lista de { id, x, z, rumo: { x, z }, sem (sem nome ainda), seres (compactos), fase: 'andando'|'em_cena', ate (minuto), avisou } */
  constructor(pop) { this.pop = pop; this.sim = pop.sim; this.B = pop.B; this.lista = []; this.proxima = 0; this.n = 0; }
  get modo() { const v = this.sim.opcoes.ondas; return v === 'desligadas' || v === false || v === 0 ? 'desligadas' : v === 'marcadas' ? 'marcadas' : 'irregulares'; }
  total() { let v = 0; for (const h of this.lista) v += h.sem + h.seres.length; return v; }
  minuto(agora) {
    const H = this.B.horda, so = this.pop.sorteio, dia = Math.floor(agora / 1440) + 1, hora = (agora % 1440) / 60; const m = this.modo;
    if (m === 'irregulares') { if (!this.proxima) this.proxima = Math.max((H.primeiro_dia - 1) * 1440, agora) + Math.floor(so.entre(0.2, H.intervalo_dias[1] - H.intervalo_dias[0]) * 1440); const aperto = this.sim.acontecimentos; if (agora >= this.proxima && !aperto.folga(agora)) this.proxima = agora + 60; if (agora >= this.proxima && this.pop.diretor.tregua(agora) && (this.adiada || 0) < this.B.respiro.adia_max) { this.adiada = (this.adiada || 0) + 1; this.proxima = agora + 60; } if (agora >= this.proxima) { this.adiada = 0; aperto.apertoEm = agora; this.proxima = agora + Math.floor(so.entre(...H.intervalo_dias) * 1440); this.juntar(); } }
    else if (m === 'marcadas' && dia % H.marcada_dias === 0) { if (agora % 1440 === 9 * 60) this.sim.serenados.dizer('ameaca.horda_marcada', 'medo', 600); if (hora === H.marcada_hora) this.juntar(1.6); }
    for (const h of this.lista) if (h.fase === 'andando') this.#andar(h); this.lista = this.lista.filter((h) => h.fase !== 'fim');
  }
  /** Reúne gente num ponto longe e aponta a caminhada para passar perto do jogador. vezes: tamanho. Devolve a horda ou null se não há gente bastante. */
  juntar(vezes = 1) {
    const { pop, sim } = this, H = this.B.horda, so = pop.sorteio, j = sim.jogador; if (!j.vivo || pop.semGente(j.x, j.z)) return null; const quer = Math.round(Math.min(H.max, (so.entre(...H.seres) + H.por_dia * sim.tempo.dia) * vezes * (sim.opcoes.populacao ?? 1) * (sim.colapso?.efeito('horda', j.x, j.z) ?? 1)));
    for (let t = 0; t < 14; t++) {
      const a = so.n() * Math.PI * 2, d = so.entre(...H.longe_m), x = limitar(j.x + Math.sin(a) * d, 40, LARGURA - 40), z = limitar(j.z + Math.cos(a) * d, 40, ALTURA_MAPA - 40); if (pop.regioes[pop.bloco(x, z)] === 0 || Math.hypot(x - j.x, z - j.z) < H.longe_m[0] * 0.8) continue; const blocos = []; let soma = 0; const cx = Math.floor(x / BLOCO), cz = Math.floor(z / BLOCO);
      for (let b = -7; b <= 7; b++) for (let c = -7; c <= 7; c++) { const q = pop.bloco((cx + c) * BLOCO, (cz + b) * BLOCO); if (q < 0 || pop.montados.has(q) || pop.regioes[q] === 0) continue; const v = pop.n[q] + (pop.reg.get(q)?.seres.length || 0); if (v) { blocos.push([Math.hypot(b, c), q, v]); soma += v; } } if (soma < Math.max(8, quer * 0.5)) continue; blocos.sort((p, q) => p[0] - q[0]);
      const h = { id: `h${++this.n}`, x, z, rumo: null, sem: 0, seres: [], fase: 'andando', ate: Math.floor(sim.tempo.minutos) + H.dura_h * 60, avisou: false, passou: false }; let falta = quer; for (const [, q, v] of blocos) { if (falta <= 0) break; const g = pop.tirarDoBloco(q, Math.min(falta, Math.ceil(v * 0.8))); h.sem += g.sem; h.seres.push(...g.com); falta -= g.sem + g.com.length; } for (const c of h.seres) c.h = h.id;
      const lado = so.chance(0.5) ? 1 : -1, l = so.entre(0.3, 1) * H.passa_perto_m; const ux = (j.x - x) / d, uz = (j.z - z) / d; h.rumo = { x: limitar(j.x - uz * l * lado, 20, LARGURA - 20), z: limitar(j.z + ux * l * lado, 20, ALTURA_MAPA - 20), alemX: limitar(j.x + ux * 520, 20, LARGURA - 20), alemZ: limitar(j.z + uz * 520, 20, ALTURA_MAPA - 20) }; this.lista.push(h); sim.eventos.emitir('horda', { id: h.id, x, z, n: h.sem + h.seres.length, fase: 'juntou' }); return h;
    } return null;
  }
  #andar(h) {
    const { sim, pop } = this, H = this.B.horda, j = sim.jogador, ativ = pop.atividadeEm(h.x, h.z); if (sim.tempo.minutos > h.ate) return this.#desfazer(h); if (ativ < 0.1) return; // no ar seco param onde estão
    let dx = h.rumo.x - h.x, dz = h.rumo.z - h.z, d = Math.hypot(dx, dz); if (d < 24) { if (h.passou) return this.#desfazer(h); h.passou = true; h.rumo.x = h.rumo.alemX; h.rumo.z = h.rumo.alemZ; return; } const v = H.vel * misturar(0.3, 1, ativ) * (sim.opcoes.velocidade_serenados ?? 1) * sim.tempo.segundosPorMinuto; h.x += (dx / d) * v; h.z += (dz / d) * v;
    const perto = Math.hypot(h.x - j.x, h.z - j.z); if (!h.avisou && perto < H.avisa_m && j.vivo && !j.dormindo) { h.avisou = true; sim.serenados.dizer('ameaca.horda_longe', 'medo', 60); sim.eventos.emitir('horda', { id: h.id, x: h.x, z: h.z, n: h.sem + h.seres.length, fase: 'perto' }); }
  }
  /** Chegou à borda da área em cena: ganha corpo ali, fora da vista, e segue a pé. */
  cena() {
    const { sim, pop } = this, j = sim.jogador, D = this.B.populacao.desmonta_m - 14; for (const h of this.lista) {
      if (h.fase === 'andando') { if (Math.hypot(h.x - j.x, h.z - j.z) < D && sim.mundo.pronto(h.x, h.z) && !pop.semGente(h.x, h.z)) this.#entrar(h); }
      else if (h.fase === 'em_cena') { let vivos = 0, sx = 0, sz = 0, la = 0; this.#marco(h); for (const s of sim.serenados.lista) if (s.vivo && s.horda === h.id) { if (Math.hypot(s.x - h.x, s.z - h.z) > this.B.horda.perde_m) { this.#largar(s); continue; } vivos++; sx += s.x; sz += s.z; if (Math.hypot(s.x - h.px, s.z - h.pz) < 9) la++; if (!s.cansado && (s.estado === 'vagando' || (s.mem.origem === 'horda' && !s.porta && (s.estado === 'investigando' || s.estado === 'procurando')))) this.#guiar(h, s); } if (vivos) { h.x = sx / vivos; h.z = sz / vivos; if (la >= vivos * 0.55) h.px = null; } if (Math.hypot(h.rumo.x - h.x, h.rumo.z - h.z) < 18) { if (h.passou) { this.#soltarEmCena(h); continue; } h.passou = true; h.rumo.x = h.rumo.alemX; h.rumo.z = h.rumo.alemZ; } if (!vivos || sim.tempo.minutos > h.ate) this.#soltarEmCena(h); }
    }
  }
  /** O próximo ponto do grupo: um só para todos (um campo de caminho só), a céu aberto, na direção do rumo. Emperrou, tenta contornar pelos lados. */
  #marco(h) {
    const { sim, pop } = this, m = sim.mundo, H = this.B.horda; if (Number.isFinite(h.px) && h.px !== null && sim.segundos < h.pt) return; const emperrou = Number.isFinite(h.px) && h.px !== null; h.gira = emperrou ? (h.gira || 0) + 1 : 0; const dx = h.rumo.x - h.x, dz = h.rumo.z - h.z, d = Math.hypot(dx, dz) || 1, a = Math.atan2(dx, dz), passo = Math.min(H.marco_m, d);
    for (let n = h.gira; n < h.gira + 12; n++) { const lado = n % 2 ? 1 : -1, g = a + lado * Math.ceil(n / 2) * 0.42, r = passo * (n > 6 ? 0.6 : 1); for (let q = 0; q < 6; q++) { const x = h.x + Math.sin(g) * r + pop.sorteio.entre(-3, 3), z = h.z + Math.cos(g) * r + pop.sorteio.entre(-3, 3); if (m.pronto(x, z) && !m.coberto(x, z, 0) && pop.lugares.peso(Math.floor(x), Math.floor(z), 0, pop.sorteio) > 0.3) { h.px = Math.floor(x) + 0.5; h.pz = Math.floor(z) + 0.5; h.pt = sim.segundos + H.marco_s; return; } } }
    h.px = h.x; h.pz = h.z; h.pt = sim.segundos + 4;
  }
  #largar(s) { s.horda = undefined; if (s.mem.origem === 'horda') s.mem.vale = false; }
  #guiar(h, s) { // quem chegou na frente espera o resto, balançando, em vez de sair vasculhando
    if (Math.hypot(h.px - s.x, h.pz - s.z) < 4 + (s.semente % 40) / 10) { if (s.estado !== 'vagando') mudar(this.sim.serenados, s, 'vagando', 'horda'); s.mem.vale = false; s.destino.vale = false; s.espera = Math.max(s.espera, 1.5); return; }
    Object.assign(s.mem, { vale: true, x: h.px, z: h.pz, k: 0, t: this.sim.segundos + 20, certeza: 0.3, origem: 'horda', vx: 0, vz: 0 }); if (s.estado === 'vagando') s.espera = 0;
  }
  #entrar(h) {
    const { sim, pop } = this, so = pop.sorteio, B = this.B, raio = B.horda.raio_junta; const vagas = B.niveis.cena_max - sim.serenados.resumo.vivos; if (vagas < 4) return; const nomes = h.seres.splice(0, vagas); let sem = Math.min(h.sem, vagas - nomes.length); h.sem -= sem; let entrou = 0; const j = sim.jogador;
    const ponto = () => { for (let n = 0; n < 30; n++) { const a = so.n() * Math.PI * 2, d = Math.sqrt(so.n()) * raio * (1 + n * 0.05), x = h.x + Math.sin(a) * d, z = h.z + Math.cos(a) * d; if (!sim.mundo.pronto(x, z) || Math.hypot(x - j.x, z - j.z) < 60) continue; if (pop.lugares.peso(Math.floor(x), Math.floor(z), 0, so) > 0.3 && !sim.mundo.coberto(x, z, 0) && pop.lugares.escondido(x, z, 0)) return { x, z, k: 0 }; } return null; };
    for (const c of nomes) { const p = ponto(); if (!p) { h.seres.push(c); continue; } if (pop.trazer(c, p, h.id)) entrou++; } while (sem-- > 0) { const p = ponto(); if (!p) { h.sem += sem + 1; break; } if (pop.trazer(null, p, h.id)) entrou++; }
    if (!entrou) return; if (h.sem + h.seres.length) { pop.porNoBloco(pop.bloco(h.x, h.z), h.sem, h.seres.splice(0)); h.sem = 0; } h.fase = 'em_cena'; sim.eventos.emitir('horda', { id: h.id, x: h.x, z: h.z, n: entrou, fase: 'chegou' }); if (!h.avisou && j.vivo && !j.dormindo) { h.avisou = true; sim.serenados.dizer('ameaca.horda_longe', 'medo', 60); }
  }
  #soltarEmCena(h) { for (const s of this.sim.serenados.lista) if (s.horda === h.id) this.#largar(s); h.fase = 'fim'; if (h.avisou) this.sim.serenados.dizer('ameaca.horda_foi', 'mundo', 60); this.lista = this.lista.filter((o) => o !== h); this.sim.eventos.emitir('horda', { id: h.id, x: h.x, z: h.z, n: 0, fase: 'dispersou' }); }
  #desfazer(h) { const { pop } = this, b = pop.bloco(h.x, h.z); for (const c of h.seres) delete c.h; const partes = [b, b + 1, b - 1, b + 192, b - 192].filter((q) => q >= 0 && q < 24576 && pop.regioes[q] !== 0 && !pop.montados.has(q)); const l = partes.length ? partes : [b]; let i = 0; const cada = Math.ceil(h.sem / l.length); while (h.sem > 0) { const q = Math.min(cada, h.sem); pop.porNoBloco(l[i++ % l.length], q); h.sem -= q; } h.seres.forEach((c, q) => pop.porNoBloco(l[q % l.length], 0, [c])); h.seres = []; h.fase = 'fim'; }
  salvar() { return { lista: this.lista.map((h) => ({ ...h, x: Math.round(h.x * 10) / 10, z: Math.round(h.z * 10) / 10 })), proxima: this.proxima, n: this.n }; }
  carregar(d) { this.lista = (Array.isArray(d?.lista) ? d.lista : []).filter((h) => h && Number.isFinite(h.x) && Number.isFinite(h.z) && h.rumo && Array.isArray(h.seres)); this.proxima = Number(d?.proxima) || 0; this.n = Number(d?.n) || 0; }
}
export { compacto };
