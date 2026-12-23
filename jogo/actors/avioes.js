// Aviões pequenos: onde estão, em que estado, quem está dentro, chão, batida e queda. O voo em si é avioes_voo.js; mexer, abastecer e dar partida é avioes_oficina.js; o que a tela oferece é avioes_opcoes.js.
// Só existe no mapa novo (versão 2). Jogo salvo antes do aeroporto ganha os aviões parados nos hangares quando abre.
import { Sistema } from '../sim/sistema.js';
import { limitar } from '../core/contas.js';
import { Sorteio, mistura } from '../core/sementes.js';
import { PISOS, PAREDES, DX, DZ } from '../world/tabelas.js';
import { versaoDe } from '../world/mapas.js';
import { voar, estolCom } from './avioes_voo.js';
import { Oficina } from './avioes_oficina.js';
import { Cabine } from './avioes_comandos.js';
import { registrarOpcoes, quadroDoAviao } from './avioes_opcoes.js';
const PI = Math.PI, numero = (v, p) => (Number.isFinite(v) ? v : p), seguro01 = (v, p) => limitar(numero(v, p), 0, 1);
const GRUPO = { asfalto: 'asfalto', asfalto_velho: 'asfalto', faixa_branca: 'asfalto', faixa_amarela: 'asfalto', cimento: 'cimento', cimento_queimado: 'cimento', calcada: 'liso', laje: 'cimento', terra: 'terra', terra_vermelha: 'terra', brita: 'terra', terra_arada: 'mole', grama: 'grama', grama_seca: 'grama', mato_alto: 'mole', areia: 'areia', areia_molhada: 'areia', lama: 'mole', lama_mangue: 'mole', agua_rasa: 'agua', agua_funda: 'agua', entulho: 'mole', trilho: 'mole', paralelepipedo: 'terra', pedra: 'terra', canaleta: 'mole' };

export class Avioes extends Sistema {
  /** lista de v: { id, modelo, pintura, x, y, z, ang (0 = +z, cresce para +x), xa, ya, za, anga, vel, gama, inclina, arfagem, pot, giro, solo, motor: 'desligado'|'ligado', partida, engasga, trava, estolado, quebrado,
      pecas: { motor, helice, pneu, bateria, comando } (0..1; 0 = não presta), sabe: { peça: true } (o que a pessoa já olhou), carga (bateria 0..1), comb (litros), agua (0..1 no tanque), errado (0..1 de combustível trocado), chave, direta, trancado, papeis, itens: [], quem: 'jogador'|null, passageiros: [ids], horas, entrada } */
  constructor(sim) { super(sim); this.lista = []; this.B = sim.dados['balance/avioes']; this.pisos = PISOS.map((n) => this.B.pisos[GRUPO[n] || 'liso']); this.nasceu = false; this.lento = 0; this.amb = null; this.oficina = new Oficina(this); this.cabine = new Cabine(this); /** Quem mais tem o que oferecer no painel: fn(v, por(id, comando, args, valores)) */ this.maisAcoes = []; }
  get sorteio() { return this.sim.sementes.para('avioes'); }
  modelo(v) { return this.B.modelos[v.modelo]; }
  porId(id) { return this.lista.find((v) => v.id === id) || null; }
  /** Avião em que o jogador está, ou null. */
  get meu() { const id = this.sim.jogador.veiculo; return typeof id === 'string' && id.startsWith('aviao_') ? this.porId(id) : null; }
  /** Está no ar, alto o bastante para nada do chão alcançar? */
  noAr(v = this.meu) { return !!v && !v.solo && this.alto(v) > this.B.voo.voa_acima_m; }
  alto(v) { const y = this.chao(v.x, v.z); return y === null ? Math.max(0, v.y - numero(v.yb, 0)) : v.y - y; }
  ligar() { this.oficina.ligar(); this.cabine.ligar(); registrarOpcoes(this); const e = this.sim.eventos; e.em('mundo:pronto', () => { if (!this.nasceu && versaoDe(this.sim.dados) >= 2) this.#nascer(); this.#assentar(); }); e.em('setor:entrou', () => this.#assentar()); e.em('jogador:morreu', () => this.#morreu()); }
  /** O painel para a tela (ui/hud_aviao.js). */
  quadro(v = this.meu) { return v ? quadroDoAviao(this, v) : null; }
  /** Bagageiros ao alcance, no formato dos veículos (sim/itens_lugares.js). */
  recipientes() { return this.lista.length ? this.cabine.recipientes() : []; }
  // ---- nascer ---------------------------------------------------------------------------------------------------
  #nascer() { this.nasceu = true; for (const l of this.B.lugares) if (!this.porId('aviao_' + l.id)) this.lista.push(this.#novo(l)); }
  /** O estado de cada avião sai da semente do mundo: cada partida tem o seu quebra-cabeça. Um defeito 'gasto' se conserta; um 'perdido' só com peça. */
  #novo(l) {
    const m = this.B.modelos[l.modelo], so = new Sorteio(mistura(this.sim.semente, 'aviao', l.id)), pecas = {}; for (const p of m.pecas) pecas[p] = so.entre(0.72, 0.95); const ruins = so.embaralhar([...m.pecas]).slice(0, l.defeitos); ruins.forEach((p, i) => { pecas[p] = i < Math.ceil(l.defeitos / 2) ? 0 : so.entre(0.2, 0.42); });
    return { id: 'aviao_' + l.id, lugar: l.id, modelo: l.modelo, pintura: l.pintura || 0, x: l.x, z: l.z, y: 0, ang: l.ang, xa: l.x, ya: 0, za: l.z, anga: l.ang, vel: 0, gama: 0, inclina: 0, arfagem: 0, pot: 0, giro: 0, solo: true, motor: 'desligado', partida: null, engasga: 0, trava: 0, estolado: false, quebrado: false, pecas, sabe: {}, carga: pecas.bateria > 0 ? so.entre(0.05, 0.3) : 0, comb: numero(l.combustivel_l, 0), agua: numero(l.agua, 0), errado: 0, chave: false, direta: false, trancado: true, papeis: false, itens: [], quem: null, passageiros: [], horas: 0, entrada: { pot: 0, volta: 0, sobe: 0, freio: 0 }, posto: false };
  }
  /** Avião parado encosta no chão assim que o pedaço do mapa chega. */
  #assentar() { for (const v of this.lista) { if (!v.solo || v.vel > 0) continue; const y = this.chao(v.x, v.z); if (y !== null && Math.abs(v.y - y) > 0.01) { v.y = v.ya = y; } if (y !== null) v.posto = true; } }
  // ---- chão e obstáculo -----------------------------------------------------------------------------------------
  chao(x, z) { const m = this.sim.mundo, X = Math.floor(x), Z = Math.floor(z); if (!m.pronto(X, Z)) return null; const y = m.altura(X, Z, 0); return Number.isNaN(y) ? null : y; }
  /** Altura do que houver de mais alto naquele ponto (telhado, árvore, poste), em metros do mundo; -Infinity se nada. */
  topo(x, z) {
    const m = this.sim.mundo, X = Math.floor(x), Z = Math.floor(z), s = m.pronto(X, Z) ? m.setor(X, Z) : null; if (!s) return -Infinity; let t = -Infinity;
    for (const k of s.ks) { if (k < 0) continue; const y = m.altura(X, Z, k); if (Number.isNaN(y)) continue; if (m.comodo(X, Z, k)) t = Math.max(t, y + (m.predio(X, Z, k)?.cobertura === 'casca' ? 6.5 : 3.3)); else if (k > 0) t = Math.max(t, y + 0.4); for (const o of m.objetosEm(X, Z, k)) { const f = m.dados.moveis[o.tipo]; if (f && (f.solido || f.alto > 3) && !o.quebrada && !o.aberta) t = Math.max(t, y + (o.sobe || 0) + (f.alto || 0)); } }
    return t;
  }
  /** Pontos do avião que batem: [frente, asa direita, altura do ponto acima da roda, de asa]. */
  #pontos(m) { return (m.pts ||= [[m.comp_m * 0.46, 0, 0.9, 0], [m.comp_m * 0.18, 0, 0.6, 0], [-m.comp_m * 0.42, 0, 0.8, 0], [m.asa_z_m, m.enverga_m * 0.48, m.asa_y_m, 1], [m.asa_z_m, -m.enverga_m * 0.48, m.asa_y_m, 1], [m.asa_z_m, m.enverga_m * 0.27, m.asa_y_m, 1], [m.asa_z_m, -m.enverga_m * 0.27, m.asa_y_m, 1]]); }
  doAviao(v, a, b) { const s = Math.sin(v.ang), c = Math.cos(v.ang); return [v.x + s * a - c * b, v.z + c * a + s * b]; }
  /** Bateu em alguma coisa? Devolve { x, z, asa, o } ou null. */
  bate(v, m) {
    const mundo = this.sim.mundo, vh = this.alto(v); if (vh > 34) return null; const si = Math.sin(v.inclina);
    for (const [a, b, h, asa] of this.#pontos(m)) {
      const [x, z] = this.doAviao(v, a, b), X = Math.floor(x), Z = Math.floor(z); if (!mundo.pronto(X, Z)) continue; const y = v.y + h - b * si + a * Math.sin(v.arfagem) * 0.5; if (vh > 4) { if (y < this.topo(x, z)) return { x, z, asa }; continue; }
      const g = mundo.altura(X, Z, 0); if (Number.isNaN(g) || y < g - 0.1) return { x, z, asa, morro: true }; if (mundo.comodo(X, Z, 0) && mundo.predio(X, Z, 0)?.cobertura !== 'casca') return { x, z, asa };
      for (const o of mundo.objetosEm(X, Z, 0)) { const f = mundo.dados.moveis[o.tipo]; if (!f || o.quebrada || o.aberta || !f.solido) continue; if (g + (o.sobe || 0) + (f.alto || 0) > y - (asa ? 0.1 : 0.45) && g + (o.sobe || 0) < y + 0.4) return { x, z, asa, o }; }
      if (!asa || y - g < 2.1) { const l = v.vel > 0.05 ? this.#ladoDaFrente(v.ang) : -1; if (l >= 0) { const p = PAREDES[mundo.parede(X, Z, 0, l)]; if (p && p.alt > y - g && mundo.passo(X, Z, 0, l) === -99) { const bx = X + 0.5 + DX[l] * 0.5, bz = Z + 0.5 + DZ[l] * 0.5; if (Math.abs(DX[l] ? x - bx : z - bz) < 0.4) return { x, z, asa, parede: true }; } } }
    }
    for (const c of this.sim.veiculos.lista) { if (Math.abs(c.x - v.x) > 14 || Math.abs(c.z - v.z) > 14) continue; for (const [a, b, h, asa] of this.#pontos(m)) { const [x, z] = this.doAviao(v, a, b); if (v.y + h - (c.y || 0) > 1.9) continue; const p = this.sim.veiculos.pontoPerto(c, x, z); if (Math.hypot(p.x - x, p.z - z) < 0.35) return { x, z, asa, carro: c }; } }
    return null;
  }
  #ladoDaFrente(ang) { const s = Math.sin(ang), c = Math.cos(ang); return Math.abs(s) > Math.abs(c) ? (s > 0 ? 1 : 3) : c > 0 ? 2 : 0; }
  /** Ponto do corpo do avião mais perto de (x, z): é onde a pessoa mexe. */
  pontoPerto(v, x, z) { const m = this.modelo(v), s = Math.sin(v.ang), c = Math.cos(v.ang), dx = x - v.x, dz = z - v.z, a = limitar(dx * s + dz * c, -m.comp_m * 0.46, m.comp_m * 0.46), b = limitar(-dx * c + dz * s, -m.largo_m * 0.5, m.largo_m * 0.5), [px, pz] = this.doAviao(v, a, b); return { x: px, z: pz, a, b }; }
  distancia(v, x, z) { const p = this.pontoPerto(v, x, z); return Math.hypot(p.x - x, p.z - z); }
  perto(x, z, raio = 2.2) { let m = null, d0 = raio; for (const v of this.lista) { if (Math.abs(v.x - x) > 12 || Math.abs(v.z - z) > 12) continue; const d = this.distancia(v, x, z); if (d < d0) { d0 = d; m = v; } } return m; }
  // ---- passo ----------------------------------------------------------------------------------------------------
  passo(dt) {
    const { sim } = this; if (!this.lista.length) return; const meu = this.meu; let perto = false;
    for (const v of this.lista) {
      v.xa = v.x; v.ya = v.y; v.za = v.z; v.anga = v.ang; if (v.longe) { perto = true; continue; } /* viagem longa: sim/aeroporto_fim.js cuida */ const ativo = v === meu || !v.solo || v.vel > 0 || v.giro > 0.004; if (!ativo && Math.abs(v.x - sim.jogador.x) + Math.abs(v.z - sim.jogador.z) > 60) continue; perto = true;
      if (ativo) this.#andar(v, dt); if (v === meu) this.#levar(v);
    }
    if (perto) this.#segurar();
  }
  ambiente(v, m) {
    const { sim } = this, a = (this.amb ||= { vento: { x: 0, z: 0 }, rajada: 0, mao: 0, escuro: 0, t: 0, peso: 0, chao: (x, z) => this.chao(x, z), piso: (x, z) => { const X = Math.floor(x), Z = Math.floor(z); return sim.mundo.pronto(X, Z) ? this.pisos[sim.mundo.piso(X, Z, 0)] : this.B.pisos.liso; }, diz: null }); a.t = sim.segundos;
    if (a.quando === undefined || a.t - a.quando > 0.5 || a.t < a.quando || a.de !== v) { a.quando = a.t; a.de = v; const c = sim.clima.agora(v.x, v.z), V = this.B.voo, w = c.vento || {}, f = limitar(w.forca || 0, 0, 1), n = Math.hypot(w.x || 0, w.z || 0) || 1; a.vento.x = ((w.x || 0) / n) * f * V.vento_ms; a.vento.z = ((w.z || 0) / n) * f * V.vento_ms; a.rajada = f > 0.35 ? (f - 0.35) * V.rajada_ms * 0.4 : 0; a.mao = this.maoDe(); a.escuro = this.escuroEm(v); a.peso = this.pesoLevado(v) / m.massa_kg; } return a;
  }
  /** Quanto a pessoa sabe pilotar, 0 a 1 (sim/aeroporto_escola.js guarda; sem escola, é zero). */
  maoDe() { return limitar(this.sim.aeroporto?.escola?.nivel ?? 0, 0, 1); }
  /** Escuro que atrapalha: noite sem as luzes da pista por perto. */
  escuroEm(v) { const s = this.sim.clima.agora(v.x, v.z).solAltura; const noite = limitar((0.06 - (Number.isFinite(s) ? s : 1)) / 0.12, 0, 1); return noite * (this.sim.aeroporto?.pistaAcesa?.(v.x, v.z) ? 0.25 : 1); }
  pesoLevado(v) { let kg = v.comb * 0.76; if (v.quem === 'jogador') kg += (this.sim.jogador.aparencia?.peso || 72) + (this.sim.itens.peso?.().kg || 0); kg += v.passageiros.length * 70; for (const i of v.itens) kg += this.sim.itens.L.kg(i); return kg; }
  #andar(v, dt) {
    const m = this.modelo(v), amb = this.ambiente(v, m), { sim } = this; amb.diz = (ev, d) => this.#aconteceu(v, m, ev, d); if (v !== this.meu) { v.entrada.volta = 0; v.entrada.sobe = 0; v.entrada.pot = -1; v.entrada.freio = v.solo ? 1 : 0; }
    this.oficina.passo(v, m, dt); voar(v, m, this.B, amb, dt); if (v.ang > PI) { v.ang -= 2 * PI; v.anga -= 2 * PI; } else if (v.ang < -PI) { v.ang += 2 * PI; v.anga += 2 * PI; }
    if (v.vel > 0.6 && !v.quebrado) { const b = this.bate(v, m); if (b) this.#bateu(v, m, b); } else if (v.solo && v.vel > 0 && !v.quebrado && this.bate(v, m)) { const n = { x: v.x, z: v.z, ang: v.ang }; v.x = v.xa; v.z = v.za; v.ang = v.anga; if (this.bate(v, m)) Object.assign(v, n); else v.vel = 0; } /* bem devagar também não se atravessa portão; quem já está encostado consegue sair */ if (!v.quebrado) this.cabine.passo(v, m, dt);
    if (v.motor === 'ligado') { v.horas += dt / 3600; if (v.solo) v.yb = v.y; } if (v.giro > 0.12 && (v.somEm || 0) <= sim.segundos) { v.somEm = sim.segundos + 1.6; sim.som.emitir({ tipo: sim.dados.sons.motor_aviao ? 'motor_aviao' : 'motor', x: v.x, z: v.z, k: 0, fonte: v, alcance: m.som_m * (0.35 + 0.65 * v.giro) * (v.solo ? 1 : 0.8) }); }
  }
  /** Quem está dentro vai junto. No ar o jogador fica com a altura do chão: para o mundo de baixo ele passou longe. */
  /** Lá de cima se vê o mapa: quanto mais alto, mais longe; noite e neblina encurtam. */
  #doAlto(v) { const R = this.B.do_alto, h = this.alto(v); if (h < R.de_m || !this.sim.mapa) return; const r = Math.min(R.max_m, R.base_m + h * R.por_m) * (1 - R.noite_corta * this.escuroEm(v)) * (1 - R.neblina_corta * (this.sim.clima.agora(v.x, v.z).neblina || 0)); if (r > 30) this.sim.mapa.revelar(v.x, v.z, r, 1); }
  #levar(v) { const j = this.sim.jogador, y = this.chao(v.x, v.z); j.x = v.x; j.z = v.z; j.k = 0; if (y !== null) j.y = y; j.ang = v.ang; j.vel = 0; j.caindo = false; const at = v.vel; if (at > 18 && (this.lento -= 1) <= 0) { this.lento = 20; this.#doAlto(v); const f = this.B.voo.olha_m + at * 3.2, s = Math.sin(v.ang), c = Math.cos(v.ang); for (const d of [f * 0.6, f]) for (const l of [-50, 0, 50]) { const x = v.x + s * d - c * l, z = v.z + c * d + s * l; if (x > 0 && z > 0) this.sim.mundo.pedir((x / 128) | 0, (z / 128) | 0); } } }
  #aconteceu(v, m, ev, d) {
    const { sim } = this; if (ev === 'decolou') { v.voando = true; sim.eventos.emitir('aviao:decolou', { aviao: v }); } else if (ev === 'pousou') { v.voando = false; sim.eventos.emitir('aviao:pousou', { aviao: v, ...d }); } else if (ev === 'duro') sim.eventos.emitir('aviao:duro', { aviao: v, ...d }); else if (ev === 'estol') sim.eventos.emitir('aviao:estol', { aviao: v, ...d });
    else if (ev === 'degrau') this.#bateu(v, m, { x: v.x, z: v.z, asa: 0, morro: true }); else if (ev === 'quebrou') this.quebrar(v, d.desce * 2.2, 'pouso'); else if (ev === 'caiu') this.quebrar(v, Math.max(d.desce * 2.4, d.asa ? v.vel * 0.6 : 0, d.buraco >= 1 ? v.vel * 0.55 : 0), d.buraco >= 1 ? 'agua' : 'queda');
  }
  #bateu(v, m, b) { const V = this.B.voo; if (v.vel < V.batida_quebra_ms) { if (b.asa && v.vel > 1.5) v.pecas.comando = Math.max(0.04, v.pecas.comando - V.asa_encosta); /* ponta de asa em marcha de manobra entorta, não acaba com o avião */ v.vel = 0; v.x = v.xa; v.z = v.za; v.ang = v.anga; if (v.giro > 0.25 && !b.asa && m.helice) v.pecas.helice = Math.max(0, v.pecas.helice - this.B.desgaste.helice_coisa * 0.4); this.sim.som.emitir({ tipo: 'batida_parede', x: b.x, z: b.z, k: 0, fonte: v }); this.sim.eventos.emitir('aviao:encostou', { aviao: v, em: b }); return; } this.quebrar(v, v.vel * (b.asa ? 0.7 : 1), 'batida', b); }
  /** O avião acabou. forca em m/s: decide se quem está dentro se machuca ou morre. */
  quebrar(v, forca, motivo, b) {
    const { sim, B } = this, V = B.voo; if (v.quebrado) return; v.quebrado = true; v.motor = 'desligado'; v.partida = null; v.pot = 0; v.giro = 0; const m = this.modelo(v); if (!v.solo) { const y = this.chao(v.x, v.z); v.quedaDe = v.y - (y ?? v.y); forca = Math.max(forca, Math.sqrt(2 * 9.8 * Math.max(0, v.quedaDe)) * 0.9 + v.vel * 0.25); if (y !== null) v.y = y; v.solo = true; }
    v.vel *= 0.25; v.gama = 0; v.inclina = (this.sorteio.chance(0.5) ? 1 : -1) * 0.22; v.arfagem = -0.12; for (const p of m.pecas) v.pecas[p] = Math.max(0, v.pecas[p] - this.sorteio.entre(0.3, 1)); if (m.helice) v.pecas.helice = 0;
    sim.som.emitir({ tipo: 'batida_carro' in sim.dados.sons ? 'batida_carro' : 'explosao', x: v.x, z: v.z, k: 0, fonte: v, alcance: 160 }); sim.eventos.emitir('aviao:quebrou', { aviao: v, forca, motivo, em: b }); const fogo = forca > V.batida_mata_ms * 0.8 && v.comb > 3; if (fogo) sim.fogo.acender?.(Math.floor(v.x), Math.floor(v.z), 0, 0.9); if (v === this.meu) this.cabine.feridos(v, forca, motivo); v.comb *= fogo ? 0 : 0.4;
  }
  #morreu() { const v = this.meu; if (v) { v.quem = null; v.pot = 0; v.entrada = { pot: -1, volta: 0, sobe: 0, freio: 1 }; } }
  /** Corpo do avião parado barra gente, serenado e bicho: ninguém atravessa a fuselagem. */
  #segurar() { const { sim } = this; for (const v of this.lista) { if (!v.solo || this.alto(v) > 1.5) continue; const m = this.modelo(v), r = m.comp_m * 0.5 + 1; for (const s of sim.seres()) { if (s.vivo === false || s.veiculo || s.k !== 0 || Math.abs(s.x - v.x) > r || Math.abs(s.z - v.z) > r) continue; const p = this.pontoPerto(v, s.x, s.z), dx = s.x - p.x, dz = s.z - p.z, d = Math.hypot(dx, dz), f = 0.26; if (d >= f) continue; let nx, nz, q; if (d > 1e-4) { nx = dx / d; nz = dz / d; q = f - d; } else { const l = p.b >= 0 ? 1 : -1; nx = -Math.cos(v.ang) * l; nz = Math.sin(v.ang) * l; q = m.largo_m * 0.5 - Math.abs(p.b) + f; } sim.mundo.mover(s, nx * Math.min(q, 0.3), nz * Math.min(q, 0.3)); } } }
  estol(v) { return estolCom(this.modelo(v), this.pesoLevado(v) / this.modelo(v).massa_kg); }
  // ---- guardar --------------------------------------------------------------------------------------------------
  salvar() { if (!this.nasceu) return undefined; return { nasceu: true, lista: this.lista.map((v) => { const { xa, ya, za, anga, somEm, travado, medidoEm, precisa, livre, partida, ...r } = v; return r; }), reservas: this.oficina.salvar() }; }
  carregar(d) {
    if (!d || typeof d !== 'object' || !Array.isArray(d.lista)) return; this.nasceu = d.nasceu === true; this.lista = []; this.oficina.carregar(d.reservas); const vistos = new Set();
    for (const c of d.lista.slice(0, 40)) { if (!c || typeof c.id !== 'string' || !c.id.startsWith('aviao_') || vistos.has(c.id) || !this.B.modelos[c.modelo] || !Number.isFinite(c.x) || !Number.isFinite(c.z)) continue; vistos.add(c.id); const l = this.B.lugares.find((q) => 'aviao_' + q.id === c.id) || { id: c.id.slice(6), modelo: c.modelo, x: c.x, z: c.z, ang: 0, defeitos: 0 }; const v = this.#novo(l), m = this.B.modelos[c.modelo]; v.modelo = c.modelo;
      for (const n of ['x', 'z', 'y', 'ang', 'vel', 'gama', 'inclina', 'arfagem', 'horas', 'comb', 'altoMax', 'yb']) if (Number.isFinite(c[n])) v[n] = c[n]; v.vel = limitar(v.vel, 0, m.maximo_ms); v.comb = limitar(v.comb, 0, m.tanque_l); for (const n of ['pot', 'giro', 'agua', 'errado', 'carga']) v[n] = seguro01(c[n], v[n]); for (const n of ['solo', 'chave', 'direta', 'trancado', 'papeis', 'quebrado', 'estolado', 'voando', 'longe', 'posto']) if (typeof c[n] === 'boolean') v[n] = c[n];
      for (const p of m.pecas) v.pecas[p] = seguro01(c.pecas?.[p], v.pecas[p]); if (c.sabe && typeof c.sabe === 'object') for (const p of [...m.pecas, 'comb', 'agua']) if (c.sabe[p]) v.sabe[p] = true; v.motor = c.motor === 'ligado' ? 'ligado' : 'desligado'; v.pintura = Number.isInteger(c.pintura) ? c.pintura : 0; v.itens = Array.isArray(c.itens) ? c.itens.filter((i) => i && this.sim.dados.itens[i.tipo]) : []; v.passageiros = Array.isArray(c.passageiros) ? c.passageiros.filter((q) => typeof q === 'string').slice(0, 6) : []; v.quem = c.quem === 'jogador' && this.sim.jogador.veiculo === v.id ? 'jogador' : null; v.xa = v.x; v.ya = v.y; v.za = v.z; v.anga = v.ang; this.lista.push(v); } if (this.nasceu) this.#nascer(); /* partida antiga ganha o avião que ainda não existia */
    const j = this.sim.jogador; if (typeof j.veiculo === 'string' && j.veiculo.startsWith('aviao_') && !this.meu) j.veiculo = null; if (this.meu) this.meu.quem = 'jogador';
  }
}
