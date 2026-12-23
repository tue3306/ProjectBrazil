// Incêndio célula a célula: material, vento, secura, chuva, parede e porta mandam no caminho; o que queima vira ruína.
import { Sistema } from './sistema.js';
import { DX, DZ, OPOSTO, PISO, PAREDE, ACAB } from '../world/tabelas.js';
import { NADA } from '../world/mundo.js';
import { Chamas } from './fogo_chamas.js';
import { Gas } from './fogo_gas.js';
import { Queimadas } from './fogo_queimada.js';
import { Gente } from './fogo_gente.js';
import { ligarComandosDeFogo } from './fogo_comandos.js';
import { chave, frase, barulho, numero, marca, estacao } from './infra_base.js';
import { limitar, degrauSuave } from '../core/contas.js';
const { janela: JANELA, porta: PORTA, portao: PORTAO, tabuas: TABUAS } = PAREDE;
const PASSA = { 0: 1, [PAREDE.vao]: 1, [PAREDE.quebrada]: 1, [PAREDE.cerca]: 1, [PAREDE.grade]: 1, [PAREDE.guarda_corpo]: 0.9, [PAREDE.mureta]: 0.8, [PAREDE.cobogo]: 0.3 };
/** Chama jogada em cima de piso que não queima: dura o combustível que veio junto (minutos). */
const TRAZ = { coquetel: 1.6, veiculo: 1.2, gasolina: 2, explosao: 0.7, botijao: 1, 'serenado em chamas': 0.3 }; const RESISTE = new Set(['metal', 'vidro', 'louca', 'ceramica', 'pedra']);

export class Fogo extends Sistema {
  constructor(sim) {
    super(sim); const b = sim.dados['balance/infra']; this.b = b.fogo; this.bf = b.fumaca; this.mapa = new Map(); this.lista = []; this.molhadas = new Map(); this.ensopadas = new Map(); this.secura = new Map(); this.fora = {}; this.falta = 0; this.somEm = 0; this.hoje = 0; this.ditas = {}; this.r = { pega: 0, min: 0, forca: 0 };
    this.pisos = []; for (const [n, p] of Object.entries(this.b.piso)) this.pisos[PISO[n]] = p; this.tipos = {}; for (const [id, m] of Object.entries(sim.dados.moveis)) { const q = m.marcas || []; const a = q.includes('arvore') ? (id === 'arvore_seca' ? { ...this.b.arvore, pega: this.b.arvore_seca_pega } : this.b.arvore) : q.includes('capim') ? { ...this.b.material.planta, pega: this.b.capim_pega } : this.b.material[m.material]; if (a && !this.b.nao_queima.includes(id)) this.tipos[id] = a; }
    this.chamas = new Chamas(this); this.gas = new Gas(this); this.queimadas = new Queimadas(this); this.gente = new Gente(this);
  }
  get sorte() { return this.sim.sementes.para('fogo'); }
  get opcao() { const q = Number(this.sim.opcoes.fogo ?? 1); return Number.isFinite(q) && q >= 0 ? q : 1; }
  ligar() {
    const e = this.sim.eventos; e.em('setor:saindo', ({ setor }) => this.#largar(setor)); e.em('setor:entrou', ({ setor, minutosFora }) => { this.#voltar(setor, minutosFora); if (minutosFora > 1440) this.rebrotar(setor.ids); }); e.em('objeto:mudou', ({ obj, campos }) => { if (obj.lado !== undefined && (campos.aberta || campos.quebrada) && this.lista.length) this.#rajada(obj); }); this.chamas.ligar(); this.gas.ligar(); this.gente.ligar(); ligarComandosDeFogo(this);
  }
  // ---- o que os outros perguntam -------------------------------------------------------------------------------
  /** Células em chamas: [{ x, z, k, forca 0..1 }]. A lista é viva: leia e não guarde. */
  get focos() { return this.lista; }
  em(x, z, k) { return this.mapa.get(chave(Math.floor(x), Math.floor(z), k)) || null; }
  /** Quanto aquela vela, fogueira, fogão ou lampião está aceso, 0 a 1. */
  aceso(o) { return this.chamas.aceso(o); }
  /** Para a cozinha: { aceso, forca } daquele fogão ou fogueira. */
  calorDe(o) { const f = o ? this.chamas.aceso(o) : 0; return { aceso: f > 0, forca: f }; }
  /** Fumaça no ar, 0 a 1: do cômodo, ou da rua a favor do vento. */
  fumaca(x, z, k) {
    const c = this.sim.mundo.comodo(x, z, k); if (c) return this.sim.ambiente.ar.de(c).fumaca; if (!this.lista.length) return 0; const v = this.sim.clima.agora(x, z).vento, d0 = this.bf.fora_m, px = v.x * v.forca * d0, pz = v.z * v.forca * d0; let s = 0; for (const f of this.lista) { if (Math.abs(f.k - k) > 1) continue; const a = f.x + 0.5 + px - x, b = f.z + 0.5 + pz - z, d = a * a + b * b; if (d < d0 * d0 * 4) s += f.forca * Math.exp(-d / (d0 * d0 * 0.6)); } return Math.min(1, s * this.bf.fora_peso);
  }
  /** Fumaça de incêndio longe tapando o céu, 0 a 1. */
  fumacaNoCeu(x, z) { return Math.min(1, this.lista.length / this.b.max_focos * 0.6 + this.queimadas.fumaca(x, z)); }
  faisca(c, motivo) { return this.gas.faisca(c, motivo); }
  recebe(o, item) { return this.chamas.recebe(o, item); }
  // ---- o que há para queimar -----------------------------------------------------------------------------------
  /** Ficha de queima daquele móvel, ou null. */
  arde(o) { return this.tipos[o.tipo] || null; }
  combustivel(x, z, k, r = this.r) {
    const m = this.sim.mundo, p = this.pisos[m.piso(x, z, k)]; r.pega = p ? p.pega : 0; r.min = p ? p.min : 0; r.forca = p ? p.forca : 0;
    for (const o of m.objetosEm(x, z, k)) { let a = this.tipos[o.tipo]; if (o.tipo === 'item_chao') a = this.#itemArde(o.item); if (!a || (o.lado !== undefined && o.quebrada)) continue; const [w, d] = m.tamanho(o); r.pega = Math.max(r.pega, a.pega * (marca(this.sim, o, 'arvore') && estacao(this.sim) !== 'seca' ? 0.4 : 1)); r.min += a.min / Math.max(1, w * d * 0.6); r.forca = Math.max(r.forca, a.forca); }
    if (this.ensopadas.size) { const ate = this.ensopadas.get(chave(x, z, k)); if (ate > this.sim.tempo.minutos) { r.pega = 1; r.min += this.b.gasolina.min; r.forca = 1; } } return r;
  }
  #itemArde(i) { const d = i && this.sim.dados.itens[i.tipo]; return d ? (d.etiquetas.includes('inflamavel') ? this.b.material.papel : this.b.material[d.material]) || null : null; }
  /** 1 seco no ponto, 0 molhado demais para pegar. Guardado por quadra de 4 m. */
  seco(x, z, k) {
    const s = this.sim, agora = s.segundos, id = chave(x >> 2, z >> 2, k); let q = this.secura.get(id); if (!q || q.ate < agora) { const f = s.clima.agora(x, z), c = s.mundo.coberto(x, z, k), [a, b] = this.b.umidade_corta; const v = (1 - degrauSuave(a, b, s.clima.umidadeEm(x, z, k))) * (c ? 1 : Math.max(0, 1 - f.chuva * 1.6) * (1 - 0.7 * numero(f.molhado, 0, 0, 1))); if (!q) this.secura.set(id, (q = {})); q.v = v; q.ate = agora + 8; } const m = this.molhadas.get(chave(x, z, k)); return m > s.tempo.minutos ? q.v * 0.05 : q.v;
  }
  // ---- nascer e morrer -----------------------------------------------------------------------------------------
  /** Põe fogo na célula. Devolve o foco, ou null se ali não há o que queimar. */
  acender(x, z, k, forca = 0.5, motivo) {
    x = Math.floor(x); z = Math.floor(z); const s = this.sim, m = s.mundo; if (!m.pronto(x, z) || Number.isNaN(m.altura(x, z, k)) || !(forca > 0)) return null; const id = chave(x, z, k), tem = this.mapa.get(id); if (tem) { tem.forca = Math.max(tem.forca, Math.min(forca, tem.teto)); return tem; } if (this.lista.length >= this.b.max_focos) return null;
    const piso = m.piso(x, z, k); if (piso === PISO.agua_rasa || piso === PISO.agua_funda || (k < 0 && s.agua.nivel(x, z, k) > 0.03)) return null; const c = this.combustivel(x, z, k), traz = TRAZ[motivo] ?? 0; if (c.pega <= 0 && !traz) return null; if (!traz && this.seco(x, z, k) < 0.06) return null;
    const f = { x, z, k, forca: limitar(forca, 0.1, 1), min: c.min + traz, ini: c.min + traz, teto: Math.max(c.forca, traz ? 0.75 : 0.25), motivo: motivo || null }; f.forca = Math.min(f.forca, f.teto); this.mapa.set(id, f); this.lista.push(f); if (!s.carregando && !this.lista.some((q) => q !== f && q.k === k && Math.abs(q.x - x) < 3 && Math.abs(q.z - z) < 3)) s.eventos.emitir('fogo:comecou', { x: x + 0.5, z: z + 0.5, k }); const sala = m.comodo(x, z, k); if (sala) this.gas.faisca(sala, 'chama'); this.#avisar(f); const j = s.jogador; if (s.velocidade > 1 && j?.vivo && !s.carregando) { const pr = m.predio(j.x, j.z, j.k); if (pr && pr === m.predio(x, z, k)) s.eventos.emitir('ameaca', { fogo: f }); } return f;
  }
  #avisar(f) { const j = this.sim.jogador; if (!j?.vivo || this.sim.carregando) return; const d = Math.hypot(f.x - j.x, f.z - j.z), m = this.sim.tempo.minutos; if (d > 16 || m - (this.ditas.perto ?? -1e9) < 90) return; this.ditas.perto = m; const quais = { curto: 'curto', aparelho: 'curto', vela: 'vela', brasa: 'brasa', raio: 'raio', gas: 'gas', botijao: 'gas' }; frase(this.sim, `infra.fogo.${quais[f.motivo] || 'perto'}`, null, 'medo'); }
  #tirar(f) { this.mapa.delete(chave(f.x, f.z, f.k)); const i = this.lista.indexOf(f); if (i >= 0) { this.lista[i] = this.lista[this.lista.length - 1]; this.lista.pop(); } }
  /** Água, terra, manta ou pé: tira força dos focos em volta. molha: a célula fica encharcada. Devolve quantos morreram. */
  abafar(x, z, k, raio, poder, molha = false) {
    let n = 0; const ate = this.sim.tempo.minutos + this.b.apagar.molha_min; for (let i = this.lista.length - 1; i >= 0; i--) { const f = this.lista[i]; if (f.k !== k) continue; const d = Math.hypot(f.x + 0.5 - x, f.z + 0.5 - z); if (d > raio) continue; f.forca -= poder * (1 - (d / raio) * 0.45); if (f.forca <= 0.06) { this.#tirar(f); n++; if (n === 1) this.sim.eventos.emitir('fogo:apagou', { x: f.x + 0.5, z: f.z + 0.5, k }); } } if (molha) for (let b = Math.floor(z - raio); b <= z + raio; b++) for (let a = Math.floor(x - raio); a <= x + raio; a++) if (Math.hypot(a + 0.5 - x, b + 0.5 - z) <= raio) { this.molhadas.set(chave(a, b, k), ate); this.ensopadas.delete(chave(a, b, k)); } return n;
  }
  /** Combustível derramado: a célula pega na primeira faísca. */
  ensopar(x, z, k) { this.ensopadas.set(chave(x, z, k), this.sim.tempo.minutos + this.b.gasolina.evapora_min); }
  // ---- andar ---------------------------------------------------------------------------------------------------
  passo(dt) {
    this.gente.passo(dt); this.gas.passo(dt); if (!this.lista.length) return; this.falta += dt; const cada = this.sim.jogador.dormindo ? this.b.passo_s * 4 : this.b.passo_s; if (this.falta < cada) return; const min = this.falta / this.sim.tempo.segundosPorMinuto; this.falta = 0; this.#tique(min);
    if ((this.somEm -= cada) <= 0) { this.somEm = this.b.som_cada_s; const j = this.sim.jogador; let f = null, d0 = 1e9; for (const q of this.lista) { const d = (q.x - j.x) ** 2 + (q.z - j.z) ** 2; if (d < d0) { d0 = d; f = q; } } if (f) barulho(this.sim, 'fogo', { x: f.x + 0.5, z: f.z + 0.5, k: f.k }, null, { alcance: limitar(6 + this.lista.length * 0.6, 7, 34) }); }
  }
  #tique(min) {
    const s = this.sim, b = this.b, m = s.mundo, sorte = this.sorte, op = this.opcao; const cansa = this.hoje > b.cansa_celulas ? b.cansa_celulas / this.hoje / 2 : 1;
    for (let i = this.lista.length - 1; i >= 0; i--) {
      const f = this.lista[i]; if (!f) continue; const f0 = s.clima.agora(f.x, f.z), c = m.comodo(f.x, f.z, f.k), solto = !c && !m.coberto(f.x, f.z, f.k); f.min -= min * (0.4 + f.forca * 0.8); let teto = f.min < f.ini * 0.25 ? f.teto * (0.35 + (f.min / Math.max(0.01, f.ini)) * 2.6) : f.teto;
      if (c) { const ar = s.ambiente.ar.de(c).fumaca, v = s.ambiente.comodo(c).ventilado; if (ar > 0.75 && v < 0.12) teto = Math.min(teto, b.abafado); s.ambiente.ar.soltar(c, (this.bf.foco_m3_min * f.forca * min) / this.bf.sala_m3, (this.bf.foco_co * f.forca * min) / this.bf.sala_m3); }
      f.forca += (teto - f.forca) * (1 - Math.exp(-b.cresce_min * min * (f.forca < teto ? 0.5 + f.forca * 2 : 2.5))); if (solto && f0.chuva > 0.05) f.forca -= f0.chuva * b.chuva_apaga_min * min * (0.5 + 0.5 * (1 - f.forca)); if (f.k < 0 && s.agua.nivel(f.x, f.z, f.k) > 0.05) f.forca = 0;
      if (f.forca <= 0.05 || f.min <= 0) { this.#tirar(f); if (f.min <= f.ini * 0.35) this.#ruina(f); continue; }
      if (op <= 0 || f.forca < 0.12) continue; const vento = solto ? f0.vento : null, taxa = b.espalha_min * f.forca * op * cansa * min;
      for (let l = 0; l < 4; l++) { const x = f.x + DX[l], z = f.z + DZ[l]; const q = this.#caminho(f, x, z, l); if (q.k === NADA || q.q <= 0 || this.mapa.has(chave(x, z, q.k))) continue; const a = this.combustivel(x, z, q.k).pega; if (a <= 0) continue; let sopro = 1; if (vento) { const cos = vento.x * DX[l] + vento.z * DZ[l]; sopro = cos > 0 ? 1 + b.vento_mult * vento.forca * cos : Math.max(b.contra_vento, 1 + cos * vento.forca * 1.2); } if (sorte.chance(1 - Math.exp(-taxa * a * q.q * sopro * this.seco(x, z, q.k)))) this.acender(x, z, q.k, 0.22, 'espalhou'); }
      if (vento && vento.forca > 0.25 && f.forca > 0.5 && sorte.chance(b.fagulha_min * min * vento.forca * 2 * op * cansa)) this.#fagulha(f, vento, sorte); if (c && f.forca > 0.55 && sorte.chance(b.sobe_andar * min * op)) this.#subir(f, c, sorte); if (c && f.forca > b.radia_acima && sorte.chance(b.radia_min * f.forca * min * op * (s.ambiente.ar.de(c).fumaca > 0.5 ? 2 : 1))) this.#irradia(f, sorte);
    }
  }
  /** Por aquele lado o fogo passa? { k, q 0..1 }. Objeto reaproveitado. */
  #caminho(f, x, z, l) {
    const m = this.sim.mundo, r = (this.rc ??= { k: NADA, q: 0 }), k = m.camadaPerto(x, z, m.altura(f.x, f.z, f.k), 1.2); r.k = k; r.q = 0; if (k === NADA) return r; const a = this.#passa(m.parede(f.x, f.z, f.k, l), f.x, f.z, f.k, l); r.q = a <= 0 ? 0 : Math.min(a, this.#passa(m.parede(x, z, k, OPOSTO[l]), x, z, k, OPOSTO[l])); if (r.q > 0 && m.paredeFeita(f.x, f.z, f.k, l)) r.q = 0; return r;
  }
  #passa(t, x, z, k, l) { const p = PASSA[t]; if (p !== undefined) return p; const b = this.b; if (t === TABUAS) return b.parede_tabuas; if (t !== PORTA && t !== PORTAO && t !== JANELA) return 0; const o = this.sim.mundo.abertura(x, z, k, l); if (t === JANELA) return !o || o.quebrada || o.aberta ? b.janela : 0.01; if (!o || o.quebrada || o.aberta) return 1; return this.sim.dados.moveis[o.tipo].material === 'madeira' ? b.porta_fechada : 0.01; }
  #fagulha(f, v, sorte) { const d = sorte.entre(...this.b.fagulha_m) * (0.5 + v.forca), x = Math.floor(f.x + 0.5 + v.x * d + sorte.entre(-1.2, 1.2)), z = Math.floor(f.z + 0.5 + v.z * d + sorte.entre(-1.2, 1.2)), m = this.sim.mundo; if (!m.pronto(x, z)) return; const k = m.camadaAbaixo(x, z, m.altura(f.x, f.z, f.k) + 4); if (k === NADA || m.comodo(x, z, k)) return; const p = this.combustivel(x, z, k).pega; if (p > 0 && sorte.chance(p * this.b.fagulha_vento * this.seco(x, z, k) * 2)) this.acender(x, z, k, 0.2, 'fagulha'); }
  /** Dentro de casa o calor pula o ladrilho: o que está a dois ou três passos, à vista da chama, pega sem encostar. Por porta aberta também. */
  #irradia(f, sorte) { const m = this.sim.mundo, a = sorte.entre(0, Math.PI * 2), d = sorte.entre(...this.b.radia_m), x = Math.floor(f.x + 0.5 + Math.sin(a) * d), z = Math.floor(f.z + 0.5 + Math.cos(a) * d); if (!m.pronto(x, z) || this.mapa.has(chave(x, z, f.k)) || !m.comodo(x, z, f.k)) return; const p = this.combustivel(x, z, f.k).pega; if (!(p > 0) || !sorte.chance(p * this.seco(x, z, f.k))) return; const h = m.altura(f.x, f.z, f.k) + 1.2; if (m.ve(f.x + 0.5, f.z + 0.5, h, x + 0.5, z + 0.5, h)) this.acender(x, z, f.k, 0.2, 'calor'); }
  /** Pela escada, ou pela janela de baixo lambendo a de cima. */
  #subir(f, c, sorte) { const p = this.sim.ambiente.planta.de(c); for (const e of p.escadas) if (e.sobe && e.comodo) { const l = this.sim.ambiente.planta.de(e.comodo).celulas; if (l.length) { const i = Math.floor(sorte.entre(0, l.length / 2)) * 2; this.acender(l[i], l[i + 1], e.comodo.k, 0.25, 'subiu'); } return; } const m = this.sim.mundo; if (m.comodo(f.x, f.z, f.k + 1) && p.vaos.some((v) => v.fora && this.sim.ambiente.planta.ar(v) > 0.5) && sorte.chance(0.3)) this.acender(f.x, f.z, f.k + 1, 0.2, 'subiu'); }
  /** Fogo abafado atrás de porta fechada, 0 a 1: o que a mão sente na folha. x, z, k: de que lado a pessoa está. */
  atras(o) { let q = 0; const m = this.sim.mundo, meu = m.comodo(this.sim.jogador.x, this.sim.jogador.z, this.sim.jogador.k); for (let i = 0; i < 2; i++) { const c = m.comodo(o.x + DX[o.lado] * i, o.z + DZ[o.lado] * i, o.k); if (!c || c === meu) continue; for (const f of this.lista) if (f.k === c.k && m.comodo(f.x, f.z, f.k) === c) q = Math.max(q, f.teto); } return q; }
  /** Abriram a porta de um cômodo onde o fogo morria sem ar: ele respira, cresce de uma vez e sai pelo vão. */
  #rajada(o) {
    const s = this.sim, m = s.mundo, b = this.b.rajada; for (let i = 0; i < 2; i++) {
      const x = o.x + DX[o.lado] * i, z = o.z + DZ[o.lado] * i, c = m.comodo(x, z, o.k); if (!c || s.ambiente.ar.de(c).fumaca < b.fumaca) continue; let n = 0; for (const f of this.lista) if (f.k === c.k && f.forca < f.teto * 0.7 && f.min > f.ini * 0.1 && m.comodo(f.x, f.z, f.k) === c) { f.forca = f.teto; n++; } if (!n) continue;
      const fx = o.x + DX[o.lado] * (1 - i), fz = o.z + DZ[o.lado] * (1 - i), px = (x + fx) / 2 + 0.5, pz = (z + fz) / 2 + 0.5; this.acender(fx, fz, o.k, 0.5, 'explosao'); s.ambiente.ar.sala(c).fumaca *= 0.5; barulho(s, 'fogo', { x: px, z: pz, k: o.k }, null, { alcance: 34, forca: 1 }); s.eventos.emitir('fogo:rajada', { x: px, z: pz, k: o.k, dx: fx - x, dz: fz - z });
      for (const g of [s.jogador, ...s.npcs.lista]) { if (g.vivo === false || g.k !== o.k || m.comodo(g.x, g.z, g.k) === c) continue; const a = g.x - px, e = g.z - pz, d = Math.hypot(a, e); if (d > b.raio_m || a * (fx - x) + e * (fz - z) < -0.2) continue; const q = 1 - d / b.raio_m; s.saude.ferir(g, { parte: this.sorte.um(['cabeca', 'braco', 'mao', 'tronco']), tipo: 'queimadura', gravidade: limitar(b.gravidade * (0.45 + q), 0.05, 1), origem: 'fogo' }); if (g.vivo !== false && this.sorte.chance(b.pega * q)) this.gente.pegar(g, 4); if (g === s.jogador) { frase(s, 'infra.fogo.rajada', null, 'medo'); s.mente.abalar({ panico: 0.25, motivo: 'infra.causa.chamas' }); } } return;
    }
  }
  // ---- o que sobra ---------------------------------------------------------------------------------------------
  #ruina(f) {
    const s = this.sim, m = s.mundo, { x, z, k } = f, sorte = this.sorte; this.hoje++; let tinha = false; for (const o of [...m.objetosEm(x, z, k)]) { if (o.tipo === 'item_chao' ? !this.#itemArde(o.item) : !this.tipos[o.tipo]) continue; tinha = true; this.consumir(o); } const p = this.pisos[m.piso(x, z, k)], c = m.comodo(x, z, k); if (p) m.mudarCelula(x, z, k, { piso: PISO[p.vira], ...(c ? { acab: ACAB.queimado } : {}) }); else if (c && tinha) m.mudarCelula(x, z, k, { acab: ACAB.queimado });
    if (c) { const a = s.ambiente.comodo(c); a.sujeira = Math.min(1, a.sujeira + 0.04); a.mofo *= 0.93; a.sereno *= 0.88; } if (tinha && sorte.chance(this.b.cinzas) && !m.solido(x, z, k) && !m.objetosEm(x, z, k).some((o) => o.lado === undefined)) m.por({ tipo: 'cinzas', x, z, k });
  }
  /** O objeto acaba de queimar: some, vira carvão, osso ou entulho. Metal e vidro de dentro sobram no chão. */
  consumir(o) {
    const s = this.sim, m = s.mundo, d = s.dados.moveis[o.tipo], sorte = this.sorte; if (!m.objetos.has(o.id)) return; if (o.lado !== undefined) { if (!o.quebrada) s.construcao.danificar(o, 1e6, null, 'fogo'); return; } if (o.serenado && o.ser) return m.tirar(o); const base = { x: o.x, z: o.z, k: o.k, r: o.r || 0 }; const sobra = (o.itens || []).filter((i) => RESISTE.has(s.dados.itens[i.tipo]?.material) && sorte.chance(0.65)); const [w, p] = m.tamanho(o), arvore = marca(s, o, 'arvore'), morto = marca(s, o, 'cadaver'); m.tirar(o);
    if (arvore) m.por({ tipo: o.tipo === 'arvore_seca' ? 'tronco_queimado' : 'arvore_seca', ...base, ...(o.tipo === 'arvore_seca' ? {} : { era: o.tipo, queimou: s.tempo.minutos }) }); else if (morto && o.tipo !== 'ossada' && s.dados.moveis.ossada) m.por({ tipo: 'ossada', ...base, queimado: true }); else if (d.solido && w * p >= 2 && sorte.chance(this.b.ruina_entulho)) m.por({ tipo: 'entulho', x: o.x, z: o.z, k: o.k }); for (const i of sobra.slice(0, 5)) { i.cond = (i.cond ?? 1) * 0.55; if (i.liquido) delete i.liquido; s.itens.largar(i, o.x + 0.5, o.z + 0.5, o.k); }
  }
  // ---- por minuto ----------------------------------------------------------------------------------------------
  minuto(m) {
    this.chamas.minuto(m); this.gas.minuto(m); this.queimadas.minuto(m); this.gente.minuto(m); const s = this.sim, mu = s.mundo, b = this.b; if (this.molhadas.size && m % 5 === 0) for (const [id, ate] of this.molhadas) if (ate <= m) this.molhadas.delete(id); if (this.ensopadas.size && m % 5 === 0) for (const [id, ate] of this.ensopadas) if (ate <= m) this.ensopadas.delete(id); if (m % 30 === 0) this.secura.clear();
    for (const f of [...this.lista]) for (let l = 0; l < 4; l++) { const t = mu.parede(f.x, f.z, f.k, l); if (t === JANELA) { const o = mu.abertura(f.x, f.z, f.k, l); if (o && !o.quebrada && f.forca > 0.45 && this.sorte.chance(b.estoura_vidro * f.forca)) s.construcao.danificar(o, 1e6, null, 'fogo'); } else if (t === PORTA || t === PORTAO) { const o = mu.abertura(f.x, f.z, f.k, l); if (o && !o.quebrada && this.tipos[o.tipo]) s.construcao.danificar(o, (s.dados.moveis[o.tipo].vida / b.dano_porta_min) * f.forca * 1.3, null, 'fogo'); } else if (t === TABUAS && f.forca > 0.5 && this.sorte.chance(1 / b.dano_porta_min)) mu.mudarParede(f.x, f.z, f.k, l, 'quebrada'); }
  }
  dia() { this.hoje = 0; this.queimadas.dia(); this.gas.dia(); this.rebrotar(this.sim.mundo.objetos.keys()); }
  /** Árvore que só chamuscou por fora volta: em duas semanas com chuva, em mês e meio na seca. */
  rebrotar(ids) {
    const s = this.sim, m = s.mundo, espera = this.b.rebrota_dias[estacao(s)] * 1440, j = s.jogador; let viu = false; for (const id of [...ids]) { const o = m.objetos.get(id); if (!o?.era || o.tipo !== 'arvore_seca' || !s.dados.moveis[o.era] || !(s.tempo.minutos - numero(o.queimou, s.tempo.minutos) >= espera)) continue; const { x, z, k, r, era } = o; m.tirar(o); m.por({ tipo: era, x, z, k, r }); if (Math.hypot(x - j.x, z - j.z) < 18) viu = true; }
    if (viu && j.vivo && !j.dormindo) frase(s, 'infra.fogo.rebrotou');
  }
  // ---- longe dos olhos -----------------------------------------------------------------------------------------
  #largar(setor) { const l = []; for (const f of [...this.lista]) if (f.x >= setor.x0 && f.x < setor.x0 + 128 && f.z >= setor.z0 && f.z < setor.z0 + 128) { l.push([f.x, f.z, f.k, f.forca]); this.#tirar(f); } if (l.length) this.fora[`${setor.sx}_${setor.sz}`] = l; }
  /** O bloco voltou: o fogo que ficou lá andou sozinho. Faz a conta de uma vez e deixa o resultado. */
  #voltar(setor, fora) {
    const id = `${setor.sx}_${setor.sz}`, l = this.fora[id]; if (!l) return; delete this.fora[id]; if (this.sim.carregando || fora < 3) { for (const q of l) this.acender(q[0], q[1], q[2], q[3], 'voltou'); return; } const sorte = this.sorte, m = this.sim.mundo, max = Math.min(this.b.fora_max, l.length * 3 + fora * 0.35) * this.opcao, visto = new Set(), fila = l.map((q) => ({ x: q[0], z: q[1], k: q[2] })); let n = 0; for (const q of fila) visto.add(chave(q.x, q.z, q.k));
    while (fila.length && n < max) { const f = fila.shift(); if (!m.pronto(f.x, f.z)) continue; for (let l2 = 0; l2 < 4; l2++) { const x = f.x + DX[l2], z = f.z + DZ[l2]; if (!m.pronto(x, z)) continue; const q = this.#caminho(f, x, z, l2); if (q.k === NADA || visto.has(chave(x, z, q.k))) continue; const p = this.combustivel(x, z, q.k).pega * q.q * (0.25 + 0.75 * this.seco(x, z, q.k)); if (sorte.chance(Math.min(0.95, p * 1.4))) { visto.add(chave(x, z, q.k)); fila.push({ x, z, k: q.k }); } } this.#ruina(f); n++; }
    if (fora < 90) for (const q of fila.slice(0, 20)) this.acender(q.x, q.z, q.k, 0.5, 'voltou');
  }
  salvar() { return { focos: this.lista.map((f) => [f.x, f.z, f.k, f.forca, f.min, f.ini, f.teto, f.motivo]), molhadas: [...this.molhadas], ensopadas: [...this.ensopadas], fora: this.fora, hoje: this.hoje, ditas: this.ditas, falta: this.falta, somEm: this.somEm, gas: this.gas.salvar(), queimadas: this.queimadas.salvar(), gente: this.gente.salvar() }; }
  carregar(d) {
    this.mapa.clear(); this.lista.length = 0; this.secura.clear(); this.fora = {}; const par = (l) => new Map((Array.isArray(l) ? l : []).filter((q) => Array.isArray(q) && q.length === 2 && q.every(Number.isFinite))); this.molhadas = par(d?.molhadas); this.ensopadas = par(d?.ensopadas); this.hoje = numero(d?.hoje, 0, 0); this.falta = numero(d?.falta, 0, 0, 10); this.somEm = numero(d?.somEm, 0, 0, 60); this.ditas = d?.ditas && typeof d.ditas === 'object' ? { ...d.ditas } : {}; for (const [id, l] of Object.entries(d?.fora || {})) if (Array.isArray(l)) this.fora[id] = l.filter((q) => Array.isArray(q) && q.length === 4 && q.every(Number.isFinite));
    for (const q of (Array.isArray(d?.focos) ? d.focos : []).slice(0, this.b.max_focos)) { if (!Array.isArray(q) || !q.slice(0, 7).every(Number.isFinite)) continue; const f = { x: q[0], z: q[1], k: q[2], forca: limitar(q[3], 0, 1), min: q[4], ini: q[5], teto: limitar(q[6], 0, 1), motivo: typeof q[7] === 'string' ? q[7] : null }; this.mapa.set(chave(f.x, f.z, f.k), f); this.lista.push(f); } this.gas.carregar(d?.gas); this.queimadas.carregar(d?.queimadas); this.gente.carregar(d?.gente); this.chamas.refazer();
  }
}
