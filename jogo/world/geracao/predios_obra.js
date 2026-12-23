// O canteiro: ergue um prédio num quadro próprio (u ao longo da rua, v da rua para os fundos) e traduz para o mundo.
// Lados locais: 0 fundos (v+), 1 direita (u+), 2 frente (v-), 3 esquerda (u-).
import { PE_DIREITO, PAREDE, PAREDES } from '../tabelas.js'; import { versaoDe } from '../mapas.js';
export const DU = [0, 1, 0, -1], DV = [1, 0, -1, 0], OP = [2, 3, 0, 1];
export const FUNDOS = 0, DIREITA = 1, FRENTE = 2, ESQUERDA = 3;
// O que cada célula tem: sólido, coisa no chão, passagem que não se tampa, frente de móvel, janela (só coisa baixa), degrau, vão de escada, janela de fuga.
export const SOLIDO = 1, COISA = 2, PASSA = 4, USO = 8, BAIXO = 16, DEGRAU = 32, FURO = 64, FUGA = 128;
const NADA = -1, VAO = -2;
/** Coisas que ficam na parede, no teto ou em cima de um móvel: não ocupam o chão. */
export const SUSPENSO = new Set(['quadro', 'cartaz', 'armario_aereo', 'armario_banheiro', 'quadro_negro', 'fio_eletrico', 'lampada', 'luz_fria', 'bandeirola', 'panela_fogo', 'radio', 'abajur', 'vela_acesa', 'lampiao', 'bilhete', 'fogareiro', 'silica', 'item_chao', 'poca_sangue', 'marca_arrasto', 'mofo', 'vidro_quebrado', 'tapete']);
/** Coisas de parede com fundo: não cabem na quina de uma porta nem por cima de móvel alto. */
const FUNDO_PAREDE = new Set(['armario_aereo', 'armario_banheiro']); const ALTO_AEREO = 1.4;
/** Passar por dentro de um cômodo para chegar em outro: quanto menor, melhor. */
const ATRAVESSA = { corredor: 0, hall: 0, pilotis: 0, recepcao: 1, quintal: 1, escada: 1, portaria: 1, sala_espera: 2, sala: 2, varanda: 3, posto_gasolina: 1, estacao: 1, quadra: 2, galpao: 2, mercado: 3, igreja: 3, bar: 3, restaurante: 3, padaria: 3, farmacia: 3, loja: 3, oficina: 3, salao_beleza: 4, lan_house: 4, associacao: 3, creche: 5, cozinha: 5, area_servico: 6, garagem: 6, plenario: 6, escritorio: 8, delegacia: 4, frigorifico: 7, deposito: 9, arquivo: 9, tunel: 2, barraco: 2, quarto: 12, quarto_crianca: 13, hotel_quarto: 12, enfermaria: 9, consultorio: 12, sala_aula: 14, biblioteca: 9, cirurgia: 14, casa_maquinas: 9, necroterio: 10, banheiro: 60, sala_armas: 40, alojamento: 9 };
/** Pares que combinam (de → para): desconto no custo. */
const COMBINA = { 'cozinha>area_servico': -7, 'sala>cozinha': -2, 'corredor>banheiro': -2, 'area_servico>quintal': -4, 'cozinha>quintal': -3, 'sala>varanda': -3, 'quarto>varanda': -9, 'cozinha>deposito': -3, 'sala>garagem': -1, 'cozinha>garagem': -2, 'quintal>banheiro': 18, 'quintal>quarto': 16, 'quintal>quarto_crianca': 20, 'sala>quintal': 6, 'quarto>quintal': 12, 'corredor>quintal': 1.5, 'escada>quintal': 4, 'banheiro>quintal': 30, 'cozinha>banheiro': 4, 'cozinha>quarto': 6, 'mercado>deposito': -7, 'loja>deposito': -7, 'padaria>cozinha': -3, 'bar>cozinha': -3, 'restaurante>cozinha': -3 };

/** Células em volta de um retângulo, em ordem: [du, dv, é de lado (1) ou de quina (0)]. */
const ANEIS = new Map(), LIVRES = new Uint8Array(256);
function anelDe(du, dv) {
  const c = du * 64 + dv; let l = ANEIS.get(c); if (l) return l; l = []; for (let a = 0; a < du; a++) l.push(a, -1, 1); l.push(du, -1, 0); for (let b = 0; b < dv; b++) l.push(du, b, 1); l.push(du, dv, 0); for (let a = du - 1; a >= 0; a--) l.push(a, dv, 1); l.push(-1, dv, 0); for (let b = dv - 1; b >= 0; b--) l.push(-1, b, 1); l.push(-1, -1, 0); ANEIS.set(c, (l = Int16Array.from(l))); return l;
}

export class Obra {
  constructor(planta, pedido, linha, s) {
    Object.assign(this, { pl: planta, pedido, linha, s, base: pedido.base });
    const f = (this.frente = ((pedido.frente ?? 2) + 4) % 4), deitado = f % 2 === 0; const W = (this.W = deitado ? pedido.w : pedido.d), D = (this.D = deitado ? pedido.d : pedido.w);
    this.espelho = s.chance(0.5); this.giro = (f + 2) % 4; const { x0, z0 } = pedido;
    // x = ox + u·ux + v·vx ; z = oz + u·uz + v·vz
    const [ux, uz, vx, vz] = [[-1, 0, 0, 1], [0, -1, -1, 0], [1, 0, 0, -1], [0, 1, 1, 0]][f]; let ox = f === 0 ? x0 + W - 1 : f === 1 ? x0 + D - 1 : x0, oz = f === 1 ? z0 + W - 1 : f === 2 ? z0 + D - 1 : z0;
    this.ux = ux; this.uz = uz; this.vx = vx; this.vz = vz; if (this.espelho) { ox += ux * (W - 1); oz += uz * (W - 1); this.ux = -ux; this.uz = -uz; } this.ox = ox; this.oz = oz;
    this.niveis = new Map(); this.salas = []; this.escadas = []; this.portas = []; this.janelas = []; this.moveisT = planta.dados.moveis; this.novo = versaoDe(planta.dados) >= 2; /* mundo salvo no mapa 1 guarda o que mudou pelo número do objeto: lá a conta não pode mudar */ this.acab = null; this.divisoria = 'parede';
  }
  x(u, v) { return this.ox + u * this.ux + v * this.vx; }
  z(u, v) { return this.oz + u * this.uz + v * this.vz; }
  /** Lado do mundo que corresponde ao lado local. */
  lm(l) { return ((this.espelho && l & 1 ? 4 - l : l) + this.giro) & 3; }
  nivel(k) { let n = this.niveis.get(k); if (!n) { const t = this.W * this.D; this.niveis.set(k, (n = { k, mapa: new Int16Array(t).fill(NADA), oc: new Uint8Array(t), mur: new Uint8Array(t), abre: new Uint8Array(t), era: null })); } return n; }
  em(u, v) { return u >= 0 && v >= 0 && u < this.W && v < this.D; }
  salaEm(k, u, v) { const n = this.niveis.get(k); if (!n || !this.em(u, v)) return null; const r = n.mapa[v * this.W + u]; return r >= 0 ? this.salas[r] : null; }
  oc(k, u, v) { return this.em(u, v) ? this.niveis.get(k).oc[v * this.W + u] : 255; }
  marca(k, u, v, f) { if (this.em(u, v)) this.niveis.get(k).oc[v * this.W + u] |= f; }

  // ---- cômodos -------------------------------------------------------------------------------------------------
  /** Cria um cômodo. op: piso, ar (céu aberto), externa (tipo da parede de fora), ap (unidade), nome... */
  sala(k, tipo, u, v, w, d, op = {}) {
    const r = { n: this.salas.length, tipo, k, u0: u, v0: v, u1: u + w, v1: v + d, cels: [], portas: [], moveis: [], abertos: null, i: 0, ...op }; this.salas.push(r); this.#pinta(r, u, v, w, d); return r;
  }
  /** Soma um pedaço a um cômodo (cômodos em L). */
  junta(r, u, v, w, d) { this.#pinta(r, u, v, w, d); r.u0 = Math.min(r.u0, u); r.v0 = Math.min(r.v0, v); r.u1 = Math.max(r.u1, u + w); r.v1 = Math.max(r.v1, v + d); return r; }
  #pinta(r, u, v, w, d) { const m = this.nivel(r.k).mapa; for (let b = Math.max(0, v); b < Math.min(this.D, v + d); b++) for (let a = Math.max(0, u); a < Math.min(this.W, u + w); a++) { const i = b * this.W + a; if (m[i] >= 0) { const q = this.salas[m[i]].cels; q.splice(q.indexOf(i), 1); } m[i] = r.n; r.cels.push(i); } }
  /** Dois cômodos sem parede entre si. */
  abrir(a, b) { (a.abertos ??= new Set()).add(b.n); (b.abertos ??= new Set()).add(a.n); }
  /** Lance de escada de k para k + 1: approach em (u, v), três degraus para o lado l, chegada na 4ª célula adiante. */
  lance(k, u, v, l) { this.escadas.push({ k, u, v, l }); }
  /** Caixa de escada de k0 até k1 numa zona de 5 células de comprimento. eixo 0: ao longo de v; 1: ao longo de u. faixas: 1 ou 2 posições de través. */
  escadaria(u, v, eixo, k0, k1, faixas) {
    for (let k = k0; k < k1; k++) { const par = (k - k0) % 2, f = faixas[par % faixas.length], ini = par ? 4 : 0; const l = eixo ? (par ? 3 : 1) : (par ? 2 : 0); this.lance(k, eixo ? u + ini : u + f, eixo ? v + f : v + ini, l); }
  }

  /** Rampa de carro: entra pela frente em (u, v) e desce para os fundos até o subsolo. */
  rampa(k, u, v, larg, comp) { const r = this.sala(k, 'garagem', u, v, larg, comp, { piso: 'cimento', rampa: true, luzFria: true }); return { r, k, u, v, larg, comp }; }
  /** Tira o piso de um pedaço de um andar (antes de erguer). */
  vazio(k, u, v, w, d) { const m = this.nivel(k).mapa; for (let b = v; b < v + d; b++) for (let a = u; a < u + w; a++) { const i = b * this.W + a; if (m[i] >= 0) { const q = this.salas[m[i]].cels; q.splice(q.indexOf(i), 1); m[i] = NADA; } } }
  /** Depois de erguer: inclina o piso da rampa e abre a boca dela no subsolo. */
  assentarRampa({ r, k, u, v, larg, comp }) {
    const y = this.p.base + k * PE_DIREITO; for (let b = 0; b < comp; b++) for (let a = 0; a < larg; a++) this.pl.piso(this.x(u + a, v + b), this.z(u + a, v + b), k, y - (PE_DIREITO * (b + 0.5)) / comp, 'cimento', r.i);
    const n = this.nivel(k), W = this.W; for (let a = 0; a < larg; a++) { const i = (v + comp - 1) * W + u + a; this.pl.parede(this.x(u + a, v + comp - 1), this.z(u + a, v + comp - 1), k, this.lm(FUNDOS), 'nada'); n.mur[i] |= 1; const j = this.nivel(k - 1); this.pl.parede(this.x(u + a, v + comp), this.z(u + a, v + comp), k - 1, this.lm(FRENTE), 'nada'); j.mur[(v + comp) * W + u + a] &= ~(1 << FRENTE); this.marca(k - 1, u + a, v + comp, PASSA); for (let b = 1; b < comp; b++) this.marca(k, u + a, v + b, DEGRAU); if (v + comp < this.D && n.mapa[(v + comp) * W + u + a] >= 0) this.pl.parede(this.x(u + a, v + comp), this.z(u + a, v + comp), k, this.lm(FRENTE), 'parede'); }
    this.pl.ponto('rampa', this.x(u, v), this.z(u, v), k, { predio: this.p.id });
  }

  /** Cômodo que ficou em pedaços soltos (cortado por outro) vira um cômodo por pedaço. */
  separar(r) {
    const W = this.W, area = (r.u1 - r.u0) * (r.v1 - r.v0); if (!r.cels.length) return; if (r.cels.length !== area) { let a = 1e9, b = 1e9, c = -1, d = -1; for (const i of r.cels) { const u = i % W, v = (i / W) | 0; a = Math.min(a, u); c = Math.max(c, u); b = Math.min(b, v); d = Math.max(d, v); } Object.assign(r, { u0: a, v0: b, u1: c + 1, v1: d + 1 }); } else return;
    const m = this.nivel(r.k).mapa, resto = new Set(r.cels), partes = []; while (resto.size) { const [i0] = resto, pilha = [i0], p = []; resto.delete(i0); while (pilha.length) { const i = pilha.pop(); p.push(i); for (let l = 0; l < 4; l++) { const u = (i % W) + DU[l], v = ((i / W) | 0) + DV[l]; if (this.em(u, v) && resto.delete(v * W + u)) pilha.push(v * W + u); } } partes.push(p); }
    if (partes.length < 2) return; partes.sort((a, b) => b.length - a.length); r.cels = partes[0].sort((a, b) => a - b); for (const p of partes.slice(1)) { const { n, cels, portas, moveis, abertos, i, ...op } = r; const q = { ...op, n: this.salas.length, cels: p.sort((a, b) => a - b), portas: [], moveis: [], abertos: abertos ? new Set(abertos) : null, i: 0 }; if (abertos) for (const x of abertos) this.salas[x].abertos.add(q.n); if (!r.ar && p.length < 14 && ['garagem', 'galpao', 'mercado', 'loja'].includes(r.tipo)) q.tipo = 'deposito'; this.salas.push(q); for (const c of p) m[c] = q.n; this.#medir(q); } this.#medir(r);
  }
  #medir(r) { const W = this.W; let a = 1e9, b = 1e9, c = -1, d = -1; for (const i of r.cels) { const u = i % W, v = (i / W) | 0; a = Math.min(a, u); c = Math.max(c, u); b = Math.min(b, v); d = Math.max(d, v); } Object.assign(r, { u0: a, v0: b, u1: c + 1, v1: d + 1 }); }

  // ---- erguer --------------------------------------------------------------------------------------------------
  /** Registra o prédio, os cômodos, os pisos, as escadas e as paredes automáticas. */
  erguer(p) {
    this.p = p; const { pl } = this, W = this.W; for (const r of [...this.salas]) if (!r.ar) this.separar(r);
    for (const e of this.escadas) {
      const a = this.nivel(e.k), b = this.nivel(e.k + 1); this.marca(e.k, e.u, e.v, PASSA); this.marca(e.k + 1, e.u + DU[e.l] * 4, e.v + DV[e.l] * 4, PASSA); this.marca(e.k, e.u + DU[e.l] * 4, e.v + DV[e.l] * 4, 0);
      for (let n = 1; n <= 3; n++) { const u = e.u + DU[e.l] * n, v = e.v + DV[e.l] * n, i = v * W + u; a.oc[i] |= DEGRAU; b.oc[i] |= FURO; const r = b.mapa[i]; if (r >= 0) { (b.era ??= new Map()).set(i, r); const q = this.salas[r].cels; q.splice(q.indexOf(i), 1); } b.mapa[i] = VAO; }
    }
    const { comodos } = pl.s;
    for (const r of this.salas) {
      if (!r.cels.length) continue; const h = p.base + r.k * PE_DIREITO;
      if (!r.ar) {
        const us = r.u0, vs = r.v0, ue = r.u1 - 1, ve = r.v1 - 1; const xa = this.x(us, vs), xb = this.x(ue, ve), za = this.z(us, vs), zb = this.z(ue, ve); r.i = comodos.length;
        comodos.push({ i: r.i, id: `c${pl.s.sx}_${pl.s.sz}_${r.i}`, predio: p.i, tipo: r.tipo, k: r.k, x0: Math.min(xa, xb), z0: Math.min(za, zb), x1: Math.max(xa, xb) + 1, z1: Math.max(za, zb) + 1, area: r.cels.length, ...(r.ap !== undefined ? { unidade: r.ap } : {}), ...(r.dado || {}) });
      }
      const piso = r.piso || 'cimento_queimado', misto = Array.isArray(piso);
      for (const i of r.cels) { const u = i % W, v = (i / W) | 0; const nome = r.pisoEm ? r.pisoEm(u, v) : misto ? this.s.um(piso) : piso; if (nome) pl.piso(this.x(u, v), this.z(u, v), r.k, h, nome, r.i); }
    }
    for (const e of [...this.escadas].sort((a, b) => a.k - b.k)) { const u = e.u + DU[e.l], v = e.v + DV[e.l]; pl.escada(this.x(u, v), this.z(u, v), e.k, this.lm(e.l), this.degrau || 'degrau_cimento'); this.#alturaDoDegrau(e, p); }
    for (const n of this.niveis.values()) this.#paredes(n);
    for (const e of this.escadas) { this.#soleira(e.k, e.u, e.v); this.#soleira(e.k + 1, e.u + DU[e.l] * 4, e.v + DV[e.l] * 4); }
  }
  /** Pé ou topo de escada que se abre para outro cômodo sem porta: a célula do lado de lá também fica livre. */
  #soleira(k, u, v) { const n = this.nivel(k), W = this.W, i = v * W + u, a = n.mapa[i]; for (let l = 0; l < 4; l++) { const nu = u + DU[l], nv = v + DV[l]; if (n.mur[i] & (1 << l) || !this.em(nu, nv)) continue; const b = n.mapa[nv * W + nu]; if (b >= 0 && b !== a) this.marca(k, nu, nv, PASSA); } }
  #alturaDoDegrau(e, p) { for (let n = 1; n <= 3; n++) { const u = e.u + DU[e.l] * n, v = e.v + DV[e.l] * n, r = this.salaEm(e.k, u, v); this.pl.piso(this.x(u, v), this.z(u, v), e.k, p.base + e.k * PE_DIREITO + 0.75 * n, this.degrau || 'degrau_cimento', r?.i || 0); } }
  /** De quem é a parede naquele lado: devolve [u, v, l] da célula dona. Interna: a de noroeste. Externa: a de dentro. */
  dona(n, u, v, l) {
    const W = this.W, a = n.mapa[v * W + u], nu = u + DU[l], nv = v + DV[l]; const b = this.em(nu, nv) ? n.mapa[nv * W + nu] : NADA;
    if (b < 0) return a === VAO && b === NADA ? [u, v, l] : [u, v, l]; if (a < 0) return [nu, nv, OP[l]];
    const sa = this.salas[a], sb = this.salas[b]; if (!!sa.ar !== !!sb.ar) return sa.ar ? [nu, nv, OP[l]] : [u, v, l];
    const da = n.oc[v * W + u] & DEGRAU, db = n.oc[nv * W + nu] & DEGRAU; if (da && !db) return [nu, nv, OP[l]]; if (db && !da) return [u, v, l];
    const m = this.lm(l); return m === 1 || m === 2 ? [u, v, l] : [nu, nv, OP[l]];
  }
  /** Muda o tipo da parede e a memória de por onde se passa. */
  parede(k, u, v, l, tipo, acab) {
    const n = this.nivel(k), W = this.W; const [a, b, c] = this.dona(n, u, v, l); this.pl.parede(this.x(a, b), this.z(a, b), k, this.lm(c), tipo, acab);
    const anda = PAREDES[PAREDE[tipo]].anda, nu = u + DU[l], nv = v + DV[l], bit = 1 << l, op = 1 << OP[l], i = v * W + u;
    if (anda) { n.mur[i] &= ~bit; } else { n.mur[i] |= bit; const ra = n.mapa[i], rb = this.em(nu, nv) ? n.mapa[nv * W + nu] : -1; if (ra >= 0) this.salas[ra].borda = null; if (rb >= 0) this.salas[rb].borda = null; } if (tipo !== 'nada' && anda) n.abre[i] |= bit; else n.abre[i] &= ~bit;
    if (this.em(nu, nv)) { const j = nv * W + nu; if (anda) n.mur[j] &= ~op; else n.mur[j] |= op; if (tipo !== 'nada' && anda) n.abre[j] |= op; else n.abre[j] &= ~op; }
  }
  #paredes(n) {
    const { W, D, salas } = this, { mapa, oc, k } = n;
    for (let v = 0; v < D; v++) for (let u = 0; u < W; u++) {
      const i = v * W + u, a = mapa[i]; if (a === NADA) continue;
      for (let l = 0; l < 4; l++) {
        const nu = u + DU[l], nv = v + DV[l], fora = !this.em(nu, nv), b = fora ? NADA : mapa[nv * W + nu]; if (l > 1 && b !== NADA) continue; // cada par uma vez
        if (a === VAO && b === VAO) continue; const j = nv * W + nu;
        if (b === NADA) { // borda do prédio, do lote ou de um pavimento recuado
          const r = a >= 0 ? salas[a] : this.salaDoVao(k, u, v); const t = r ? (typeof r.externa === 'function' ? r.externa(u, v, l) : r.externa) ?? (r.ar ? 'nada' : 'parede') : 'parede'; if (t === 'nada') continue;
          if (r?.ar && fora && this.vizinhoTemParede(k, u, v, l)) { n.mur[i] |= 1 << l; continue; } this.parede(k, u, v, l, t, r?.ar ? this.acabMuro || this.acab : r?.acab || this.acab); continue;
        }
        if (a === VAO || b === VAO) { const r = salas[a === VAO ? b : a]; const d = this.salaDoVao(k, a === VAO ? u : nu, a === VAO ? v : nv); const chega = this.chegada(k, a === VAO ? nu : u, a === VAO ? nv : v, a === VAO ? u : nu, a === VAO ? v : nv); if (chega) { this.parede(k, u, v, l, 'nada'); continue; } this.parede(k, u, v, l, !d || d === r || d.abertos?.has(r.n) || r.abertos?.has(d.n) || r.ar ? 'guarda_corpo' : 'parede'); continue; }
        const da = oc[i] & DEGRAU, db = oc[j] & DEGRAU; const ra = salas[a], rb = salas[b];
        if (a === b) { if ((da || db) && !(da && db && this.mesmoLance(k, u, v, nu, nv)) && !this.entrada(k, u, v, nu, nv)) this.parede(k, u, v, l, 'guarda_corpo'); continue; }
        if (ra.abertos?.has(b)) { if (da || db) { if (!this.entrada(k, u, v, nu, nv)) this.parede(k, u, v, l, ra.ar || rb.ar ? 'guarda_corpo' : da && db ? 'parede' : 'guarda_corpo'); } continue; }
        if (ra.ar && rb.ar) { const t = ra.divide || rb.divide; if (t) this.parede(k, u, v, l, t, this.acabMuro); continue; }
        if (ra.ar || rb.ar) { const r = ra.ar ? rb : ra, q = ra.ar ? ra : rb; const t = typeof r.externa === 'function' ? r.externa(ra.ar ? nu : u, ra.ar ? nv : v, ra.ar ? OP[l] : l) : r.externa; if (t !== 'nada' && !(q.k > 0 && t === 'nada')) this.parede(k, u, v, l, t ?? 'parede', r.acab || this.acab); continue; }
        this.parede(k, u, v, l, ra.divisoria || rb.divisoria || this.divisoria);
      }
    }
  }
  /** Cômodo que havia neste andar antes de abrir o vão da escada (é ele quem manda na parede de fora). */
  salaDoVao(k, u, v) { const r = this.nivel(k).era?.get(v * this.W + u); return r === undefined ? null : this.salas[r]; }
  mesmoLance(k, u, v, nu, nv) { return this.escadas.some((e) => { if (e.k !== k) return false; const p = (a, b) => { const n = (a - e.u) * DU[e.l] + (b - e.v) * DV[e.l], t = (a - e.u) * DV[e.l] - (b - e.v) * DU[e.l]; return t === 0 && n >= 0 && n <= 3 ? n : -9; }; return Math.abs(p(u, v) - p(nu, nv)) === 1; }); }
  /** É o pé da escada (célula de onde se pisa no primeiro degrau)? */
  entrada(k, u, v, nu, nv) { return this.escadas.some((e) => e.k === k && ((e.u === u && e.v === v && e.u + DU[e.l] === nu && e.v + DV[e.l] === nv) || (e.u === nu && e.v === nv && e.u + DU[e.l] === u && e.v + DV[e.l] === v))); }
  /** (u,v) é a chegada do lance cujo último degrau é (fu,fv)? */
  chegada(k, u, v, fu, fv) { return this.escadas.some((e) => e.k === k - 1 && e.u + DU[e.l] * 4 === u && e.v + DV[e.l] * 4 === v && e.u + DU[e.l] * 3 === fu && e.v + DV[e.l] * 3 === fv); }
  /** O terreno ou prédio de fora já tem parede encostada aqui? (não levanta muro duplo) */
  vizinhoTemParede(k, u, v, l) { const x = this.x(u + DU[l], v + DV[l]), z = this.z(u + DU[l], v + DV[l]); const t = this.pl.qualParede(x, z, k, OP[this.lm(l)]); return t === PAREDE.parede || t === PAREDE.muro || t === PAREDE.janela; }
  /** Dá para abrir janela para esse lado? Falso se há prédio encostado ou barranco na frente. */
  livreFora(k, u, v, l) {
    const nu = u + DU[l], nv = v + DV[l]; if (this.em(nu, nv)) { const r = this.salaEm(k, nu, nv); return !r || !!r.ar || r.tipo === 'varanda'; }
    if (this.pedido.cegas?.includes(this.lm(l))) return false; const x = this.x(nu, nv), z = this.z(nu, nv), { pl } = this; if (!pl.dentro(x, z)) return true; const i = pl.i(x, z), y = this.p.base + k * PE_DIREITO;
    for (const [q, c] of pl.lista()) { const h = c.altura[i]; if (Number.isNaN(h)) continue; if (c.comodo[i] && Math.abs(h - y) < 2.6) return false; if (q === 0 && h > y + 1.2) return false; } return true;
  }

  // ---- portas --------------------------------------------------------------------------------------------------
  /** Porta num lado da célula. tipo null = vão sem folha. */
  porta(k, u, v, l, tipo = 'porta_madeira', extra = {}) {
    const n = this.nivel(k), [a, b, c] = this.dona(n, u, v, l), nu = u + DU[l], nv = v + DV[l]; this.parede(k, u, v, l, tipo === null ? 'vao' : tipo.startsWith('portao') ? 'portao' : 'porta', undefined);
    this.marca(k, u, v, PASSA); this.marca(k, nu, nv, PASSA); const ra = this.salaEm(k, u, v), rb = this.salaEm(k, nu, nv); let o = null;
    if (tipo) { o = this.pl.objeto(tipo, this.x(a, b), this.z(a, b), k, this.lm(c), { lado: this.lm(c), aberta: false, trancada: false, ...extra }); }
    const p = { o, k, u, v, l, de: ra, para: rb, fora: !rb || !!rb.ar || !!ra?.ar }; this.portas.push(p); ra?.portas.push(p); if (rb && rb !== ra) rb.portas.push(p); return p;
  }
  /** Todas as posições onde dá para abrir porta entre cômodos do nível: Map "a,b" → [[u, v, l], ...] */
  fronteiras(k) {
    const n = this.nivel(k), { W, D } = this, m = new Map();
    for (let v = 0; v < D; v++) for (let u = 0; u < W; u++) { const i = v * W + u, a = n.mapa[i]; if (a < 0 || n.oc[i] & DEGRAU) continue; for (let l = 0; l < 2; l++) { const nu = u + DU[l], nv = v + DV[l]; if (nu >= W || nv >= D) continue; const j = nv * W + nu, b = n.mapa[j]; if (b < 0 || b === a || n.oc[j] & DEGRAU) continue; const c = a < b ? a * 4096 + b : b * 4096 + a; let q = m.get(c); if (!q) m.set(c, (q = [])); q.push(a < b ? [u, v, l] : [nu, nv, OP[l]]); } }
    return m;
  }
  /** Liga todos os cômodos do nível a partir das raízes, passando pelos lugares certos. */
  ligar(k, raizes, op = {}) {
    const fr = this.fronteiras(k); const viz = new Map(); for (const [c, q] of fr) { const a = (c / 4096) | 0, b = c % 4096; (viz.get(a) || viz.set(a, []).get(a)).push([b, q, false]); (viz.get(b) || viz.set(b, []).get(b)).push([a, q, true]); }
    const ligados = new Set(); const fila = raizes.filter(Boolean).map((r) => r.n); for (const r of fila) ligados.add(r); const grupo = (n) => { ligados.add(n); for (const o of [...(this.salas[n].abertos || []), ...(this.salas[n].contato || [])]) if (!ligados.has(o) && this.salas[o].k === k) grupo(o); }; for (const r of fila) grupo(r);
    const ja = (a, b) => this.salas[a].portas.some((p) => p.para?.n === b || p.de?.n === b);
    // arestas que saem do que já está ligado, com o custo guardado: a cada volta entra o cômodo mais barato
    const arestas = [], vistos = new Set(); const soma = () => { for (const a of ligados) { if (vistos.has(a)) continue; vistos.add(a); for (const [b, q, inv] of viz.get(a) || []) if (!ligados.has(b)) arestas.push([this.custoPassar(this.salas[a], this.salas[b]), a, b, q, inv]); } }; soma();
    for (;;) {
      let m = -1; for (let i = arestas.length - 1; i >= 0; i--) { if (ligados.has(arestas[i][2])) { arestas[i] = arestas[arestas.length - 1]; if (m === arestas.length - 1) m = i; arestas.pop(); continue; } if (m < 0 || arestas[i][0] < arestas[m][0]) m = i; }
      if (m < 0) break; const [, a, b, q, inv] = arestas[m]; this.passagem(this.salas[a], this.salas[b], q, inv, op); grupo(b); soma();
    }
    // segundas passagens: cozinha para o quintal, área para o quintal, corredor para a cozinha
    for (const [c, q] of fr) { const a = this.salas[(c / 4096) | 0], b = this.salas[c % 4096]; if (ja(a.n, b.n) || a.abertos?.has(b.n)) continue; const t = [a.tipo, b.tipo].sort().join('>'); const pr = { 'area_servico>quintal': 0.95, 'cozinha>quintal': 0.6, 'corredor>quintal': 0.7, 'corredor>cozinha': 0.45, 'cozinha>sala': 0.5, 'deposito>quintal': 0.5, 'garagem>sala': 0.35, 'galpao>quintal': 0.6, 'hall>quintal': 0.8, 'mercado>quintal': 0.2, 'corredor>corredor': 1, 'corredor>hall': 1, 'quintal>varanda': 0.9, 'quarto>varanda': 0.8, 'corredor>varanda': 0.8 }[t]; if (pr && a.ap === b.ap && this.s.chance(pr)) this.passagem(a, b, q, false, op); }
    return this.salas.filter((r) => r.k === k && r.cels.length && !ligados.has(r.n));
  }
  custoPassar(a, b) { if (b.pai !== undefined) return b.pai === a.n ? -50 : 200 + (ATRAVESSA[a.tipo] ?? 9); let c = (ATRAVESSA[a.tipo] ?? 9) + (COMBINA[`${a.tipo}>${b.tipo}`] || 0); if (a.ap !== b.ap) c += 400; // de um apartamento não se passa para outro, nem do hall direto para o quarto
    if (a.ar && b.ar) c -= 5; else if (a.ar) c += 40; return c; }
  /** Das posições de porta, as que não dividem a quina com outra porta ou janela (as folhas se atravessariam). Sem nenhuma, fica com todas. */
  semQuina(k, q) { if (!this.novo || q.length < 2) return q; const b = q.filter(([u, v, l]) => !this.vaosEm(k, u, v) && !this.vaosEm(k, u + DU[l], v + DV[l])); return b.length ? b : q; }
  passagem(a, b, posicoes, inv, op = {}) {
    let q = posicoes; const n = this.nivel(a.k); const livres = q.filter(([u, v, l]) => !(n.oc[v * this.W + u] & (SOLIDO | FURO)) && !(n.oc[(v + DV[l]) * this.W + u + DU[l]] & (SOLIDO | FURO))); if (livres.length) q = livres; q = this.semQuina(a.k, q);
    // de preferência perto de uma ponta da parede, para sobrar parede inteira para os móveis
    let i = q.length < 3 ? this.s.inteiro(0, q.length - 1) : this.s.chance(0.72) ? (this.s.chance(0.5) ? 0 : q.length - 1) : this.s.inteiro(1, q.length - 2); const grandes = a.cels.length > 50 && b.cels.length > 50; if (grandes) i = q.length >> 1; const [u, v, l] = q[i];
    const par = [a.tipo, b.tipo]; const tem = (t) => par.includes(t); let tipo = op.porta || this.portaInterna || 'porta_madeira';
    if (a.ar && b.ar) tipo = this.portaoLote || 'portao_madeira'; else if (a.ar || b.ar) { const r = a.ar ? b : a; tipo = r.portaFora || (r.tipo === 'garagem' ? 'portao_ferro' : this.portaFundos || 'porta_madeira'); }
    else if (b.portaTipo !== undefined) tipo = b.portaTipo; else if (tem('escada') || (tem('corredor') && ((tem('sala') && this.s.chance(0.8)) || par[0] === par[1] || tem('hall') || (tem('cozinha') && this.s.chance(0.5)))) || (tem('hall') && (tem('recepcao') || tem('sala')))) tipo = a.ap === b.ap ? null : tipo; else if (tem('cozinha') && tem('sala')) tipo = this.s.chance(0.6) ? null : tipo; else if (tem('cozinha') && tem('area_servico')) tipo = this.s.chance(0.45) ? null : tipo; else if (tem('varanda')) tipo = this.linha?.renda?.[1] > 2 ? 'porta_vidro' : tipo;
    return this.porta(a.k, u, v, l, tipo);
  }
  /** Porta entre o cômodo r e outro (alvo ou o que passar no filtro) na face l. */
  portaDeSala(r, alvo, l, tipo, filtro) { const n = this.nivel(r.k), W = this.W; let c = []; for (const i of r.cels) { const u = i % W, v = (i / W) | 0; if (n.oc[i] & (DEGRAU | FURO | SOLIDO)) continue; const q = this.salaEm(r.k, u + DU[l], v + DV[l]); if (!q || q === r || (alvo ? q !== alvo : !filtro(q)) || n.oc[(v + DV[l]) * W + u + DU[l]] & (DEGRAU | FURO)) continue; c.push([u, v]); } if (!c.length) return null; c = this.semQuina(r.k, c.map(([u, v]) => [u, v, l])); const [u, v] = c[c.length > 2 && this.s.chance(0.6) ? (this.s.chance(0.5) ? 0 : c.length - 1) : this.s.inteiro(0, c.length - 1)]; return this.porta(r.k, u, v, l, tipo); }
  /** Porta de fora numa face do cômodo. onde: 'meio' | 'canto' | (candidatas) → [u,v,l]. n: quantas células seguidas. */
  portaDeFora(r, l, tipo, { onde = 'solto', quantas = 1, extra = {} } = {}) {
    const n = this.nivel(r.k), W = this.W; const c = []; for (const i of r.cels) { const u = i % W, v = (i / W) | 0, nu = u + DU[l], nv = v + DV[l]; const viz = this.em(nu, nv) ? n.mapa[nv * W + nu] : NADA; if (n.oc[i] & (DEGRAU | FURO | SOLIDO)) continue; if (viz === NADA || (viz >= 0 && this.salas[viz].ar && !r.ar)) c.push([u, v]); }
    if (!c.length) return null; if (this.pedido.portaOk && r.k === 0 && l === FRENTE) { const b = c.filter(([u, v]) => v === 0 && this.pedido.portaOk(this.x(u, v), this.z(u, v))); if (b.length) c.splice(0, c.length, ...b); } c.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const m = c.length; quantas = Math.min(quantas, m); let i = onde === 'meio' ? (m - quantas) >> 1 : onde === 'canto' ? (this.s.chance(0.5) ? 0 : m - quantas) : m < 3 ? 0 : this.s.inteiro(m > 4 ? 1 : 0, Math.max(0, m - quantas - (m > 4 ? 1 : 0))); i = Math.max(0, Math.min(m - quantas, i));
    let p = null; for (let q = 0; q < quantas; q++) p = this.porta(r.k, c[i + q][0], c[i + q][1], l, tipo, extra); return p;
  }

  /** Garante uma porta entre o corpo da casa e o quintal do lado l. */
  portaParaFora(k, q, l, ordem) {
    let melhor = null, nota = Infinity; const n = this.nivel(k), W = this.W; for (const i of q.cels) { const u = (i % W) + DU[OP[l]], v = ((i / W) | 0) + DV[OP[l]], r = this.salaEm(k, u, v); if (!r || r.ar || n.oc[v * W + u] & (DEGRAU | FURO) || n.oc[i] & (DEGRAU | SOLIDO)) continue; if (n.abre[v * W + u] & (1 << l)) return null; const p = ordem.indexOf(r.tipo); if (p < 0) continue; const t = p + this.s.n() * 0.8; if (t < nota) { nota = t; melhor = [u, v]; } }
    return melhor && this.porta(k, melhor[0], melhor[1], l, this.portaFundos || 'porta_madeira');
  }
  /** Última conferência: anda pelo nível a partir das passagens; se um móvel prendeu alguém, o móvel sai. */
  desentupir(k) {
    const n = this.nivel(k), { W, D } = this, t = W * D; const visto = new Uint8Array(t), pilha = []; const bloco = SOLIDO | DEGRAU;
    const entra = (i) => { if (n.mapa[i] >= 0 && !visto[i] && !(n.oc[i] & bloco)) { visto[i] = 1; pilha.push(i); } }; const corre = () => { while (pilha.length) { const i = pilha.pop(), u = i % W, v = (i / W) | 0; for (let l = 0; l < 4; l++) if (!(n.mur[i] & (1 << l))) { const a = u + DU[l], b = v + DV[l]; if (this.em(a, b)) entra(b * W + a); } } };
    for (const e of this.escadas) { if (e.k === k && k < 0) entra(e.v * W + e.u); if (e.k + 1 === k && k > 0) entra((e.v + DV[e.l] * 4) * W + e.u + DU[e.l] * 4); } for (const p of this.portas) if (p.k === k && k === 0 && (!this.em(p.u + DU[p.l], p.v + DV[p.l]) || n.mapa[(p.v + DV[p.l]) * W + p.u + DU[p.l]] < 0)) entra(p.v * W + p.u); if (k === 0) { const beira = (u, v, l) => { const i = v * W + u; if (n.mapa[i] >= 0 && !(n.mur[i] & (1 << l))) entra(i); }; for (let u = 0; u < W; u++) { beira(u, 0, FRENTE); beira(u, D - 1, FUNDOS); } for (let v = 0; v < D; v++) { beira(0, v, ESQUERDA); beira(W - 1, v, DIREITA); } } corre();
    if (k === 0 && !visto.includes(1)) for (const r of this.salas) if (r.k === 0 && r.raiz) for (const i of r.cels) entra(i); corre();
    for (let volta = 0; volta < 40; volta++) { let i = -1; for (let q = 0; q < t; q++) if (n.mapa[q] >= 0 && !visto[q] && !(n.oc[q] & bloco)) { i = q; break; } if (i < 0) return 0;
      // procura, a partir da célula presa, o móvel mais perto que encosta no lado livre
      const de = new Map([[i, -1]]), fila = [i]; let achou = -1; while (fila.length && achou < 0) { const q = fila.shift(), u = q % W, v = (q / W) | 0; for (let l = 0; l < 4; l++) { if (n.mur[q] & (1 << l)) continue; const a = u + DU[l], b = v + DV[l]; if (!this.em(a, b)) continue; const j = b * W + a; if (n.mapa[j] < 0 || de.has(j) || n.oc[j] & DEGRAU) continue; de.set(j, q); if (visto[j]) { achou = j; break; } fila.push(j); } }
      if (achou < 0) { visto[i] = 1; pilha.push(i); corre(); continue; } for (let q = de.get(achou); q >= 0; q = de.get(q)) if (n.oc[q] & SOLIDO) this.tirarEm(k, q % W, (q / W) | 0); entra(de.get(achou)); corre();
    } return 1;
  }
  tirarEm(k, u, v) { const r = this.salaEm(k, u, v); if (!r) return; for (const g of [...r.moveis]) if (this.moveisT[g.tipo].solido && u >= g.u && u < g.u + g.du && v >= g.v && v < g.v + g.dv) this.tirar(g); this.nivel(k).oc[v * this.W + u] &= ~SOLIDO; }
  /** Desfaz um móvel (e o que estava apoiado nele). */
  tirar(g) { const r = g.sala; const some = (q) => { (this.mortos ??= new Set()).add(q.o); const j = r ? r.moveis.indexOf(q) : -1; if (j >= 0) r.moveis.splice(j, 1); }; if (r) for (const q of r.moveis.filter((x) => x.o.sobre === g.o.id)) some(q); some(g); if (this.moveisT[g.tipo].solido && !g.o.sobre) for (let b = 0; b < g.dv; b++) for (let a = 0; a < g.du; a++) this.nivel(g.k).oc[(g.v + b) * this.W + g.u + a] &= ~SOLIDO; else if (this.novo && !g.o.sobre && g.o.lado === undefined) for (let b = 0; b < g.dv; b++) for (let a = 0; a < g.du; a++) this.nivel(g.k).oc[(g.v + b) * this.W + g.u + a] &= ~COISA; }

  /** Tira de verdade do setor tudo o que foi desfeito. inicio: onde começam os objetos deste prédio. */
  varrer(inicio) { if (!this.mortos) return; const l = this.pl.s.objetos; let j = inicio; for (let i = inicio; i < l.length; i++) if (!this.mortos.has(l[i])) l[j++] = l[i]; l.length = j; this.mortos = null; }

  /** Coberto sem parede de um lado (pista, vaga, plataforma): quem está em a já está em b, sem porta. */
  encostam(a, b) { (a.contato ??= new Set()).add(b.n); (b.contato ??= new Set()).add(a.n); }

  // ---- janelas -------------------------------------------------------------------------------------------------
  /** Janela num lado da célula. fuga: por ela uma pessoa sai (a célula fica livre). */
  janela(k, u, v, l, tipo = 'janela_vidro', extra = {}) {
    const n = this.nivel(k), [a, b, c] = this.dona(n, u, v, l); this.parede(k, u, v, l, 'janela'); const fuga = tipo !== 'janela_grade' && tipo !== 'basculante'; this.marca(k, u, v, fuga && k <= 1 ? BAIXO | FUGA : BAIXO);
    const o = this.pl.objeto(tipo, this.x(a, b), this.z(a, b), k, this.lm(c), { lado: this.lm(c), aberta: false, quebrada: false, ...extra }); const j = { o, k, u, v, l, sala: this.salaEm(k, u, v), fuga }; this.janelas.push(j); return j;
  }
  /** Trechos de parede de fora do cômodo, por lado: [{ l, cels: [[u, v], ...] }] só onde há ar livre. */
  faces(r, soLivres = true) {
    const W = this.W, n = this.nivel(r.k), saida = []; for (let l = 0; l < 4; l++) { const cs = []; for (const i of r.cels) { const u = i % W, v = (i / W) | 0; if (!(n.mur[i] & (1 << l)) || n.oc[i] & (DEGRAU | FURO)) continue; const nu = u + DU[l], nv = v + DV[l]; if (this.em(nu, nv)) { const q = n.mapa[nv * W + nu]; if (q === VAO || (q >= 0 && !this.salas[q].ar && this.salas[q].tipo !== 'varanda')) continue; if (q >= 0 && this.salas[q].tipo === 'varanda' && this.salas[q] === r) continue; } if (soLivres && !this.livreFora(r.k, u, v, l)) continue; cs.push([u, v]); }
      cs.sort((a, b) => (l & 1 ? a[1] - b[1] || a[0] - b[0] : a[0] - b[0] || a[1] - b[1])); let t = []; for (const c of cs) { const p = t[t.length - 1]; if (p && (l & 1 ? c[1] !== p[1] + 1 || c[0] !== p[0] : c[0] !== p[0] + 1 || c[1] !== p[1])) { saida.push({ l, cels: t }); t = []; } t.push(c); } if (t.length) saida.push({ l, cels: t }); }
    return saida;
  }
  /** Espalha até n janelas pelas faces livres, no meio dos trechos. */
  janelar(r, n, tipo, op = {}) {
    let f = this.faces(r).filter((t) => (op.lados ? op.lados.includes(t.l) : true)); if (!f.length || n <= 0) return 0; f.sort((a, b) => b.cels.length - a.cels.length); let postas = 0;
    for (let volta = 0; volta < 3 && postas < n; volta++) for (const t of f) { if (postas >= n) break; const m = t.cels.length; const pos = volta === 0 ? (m >> 1) - (m % 2 === 0 && this.s.chance(0.5) ? 1 : 0) : volta === 1 ? (m > 3 ? (m >> 1) - 2 : -1) : m > 4 ? (m >> 1) + 2 : -1; if (pos < 0 || pos >= m) continue; const [u, v] = t.cels[pos]; const nv = this.nivel(r.k); if (!(nv.mur[v * this.W + u] & (1 << t.l)) || nv.oc[v * this.W + u] & PASSA && m > 2) continue; if (this.jaTemJanela(r.k, u, v, t.l) || (this.novo && m > 1 && this.vaosEm(r.k, u, v))) continue; this.janela(r.k, u, v, t.l, tipo); postas++; } return postas;
  }
  jaTemJanela(k, u, v, l) { return this.janelas.some((j) => j.k === k && j.u === u && j.v === v && j.l === l); }

  /** Lados da célula com porta, vão ou janela, dos dois lados da parede: um bit por lado. */
  vaosEm(k, u, v) { let b = 0; for (const l of [this.portas, this.janelas]) for (const p of l) { if (p.k !== k) continue; if (p.u === u && p.v === v) b |= 1 << p.l; else if (p.u + DU[p.l] === u && p.v + DV[p.l] === v) b |= 1 << OP[p.l]; } return b; }
  /** A coisa de parede cabe neste trecho sem entrar em janela, porta, outro armário ou móvel alto? */
  paredeLivre(r, tipo, u, v, l, lar, usados) {
    const fundo = FUNDO_PAREDE.has(tipo), ao = l & 1; for (let a = 0; a < lar; a++) {
      const uu = ao ? u : u + a, vv = ao ? v + a : v, vaos = this.vaosEm(r.k, uu, vv); if (vaos & (1 << l)) return false; if (!fundo) continue;
      if ((a === 0 && vaos & (1 << (ao ? FRENTE : ESQUERDA))) || (a === lar - 1 && vaos & (1 << (ao ? FUNDOS : DIREITA)))) return false; const i = vv * this.W + uu; for (let q = 0; q < 4; q++) if (usados.has(i * 4 + q)) return false;
      if (r.moveis.some((g) => uu >= g.u && uu < g.u + g.du && vv >= g.v && vv < g.v + g.dv && this.moveisT[g.tipo].alto > ALTO_AEREO && !SUSPENSO.has(g.tipo))) return false;
    } return true;
  }
  // ---- móveis --------------------------------------------------------------------------------------------------
  pegada(tipo, face) { const t = this.moveisT[tipo].tam; return face & 1 ? [t[1], t[0]] : t; }
  /** Põe um objeto com o canto menor em (u, v), virado para o lado local face. Não confere nada. */
  por(tipo, u, v, k, face = FRENTE, extra) {
    const [du, dv] = this.pegada(tipo, face), m = this.moveisT[tipo]; const xa = this.x(u, v), xb = this.x(u + du - 1, v + dv - 1), za = this.z(u, v), zb = this.z(u + du - 1, v + dv - 1);
    const o = this.pl.objeto(tipo, Math.min(xa, xb), Math.min(za, zb), k, (6 - this.lm(face)) % 4, extra); if (!o) return null; const r = this.salaEm(k, u, v); const f = SUSPENSO.has(tipo) ? 0 : m.solido ? SOLIDO : COISA; if (f) for (let b = 0; b < dv; b++) for (let a = 0; a < du; a++) this.marca(k, u + a, v + b, f);
    const g = { o, tipo, k, u, v, du, dv, face, sala: r }; r?.moveis.push(g); return g;
  }
  /** Células do cômodo que têm parede. */
  borda(r) { if (r.borda) return r.borda; const { mur } = this.nivel(r.k); return (r.borda = r.cels.filter((i) => mur[i])); }
  /** Marcas que impedem este tipo de ficar numa célula. */
  proibe(m, op) { return m.solido || op.comoSolido ? SOLIDO | COISA | PASSA | DEGRAU | FURO | (op.usa ? 0 : USO) | (m.alto > 1 && !op.tapaJanela ? BAIXO : 0) | FUGA : SOLIDO | COISA | DEGRAU | FURO | (op.naPassagem ? 0 : PASSA) | (this.novo && m.alto > 1 && !op.tapaJanela ? BAIXO : 0); }
  sobAereo(n, u, v, du, dv) { for (let b = 0; b < dv; b++) for (let a = 0; a < du; a++) if (n.aereos.has((v + b) * this.W + u + a)) return true; return false; }
  /** O retângulo está inteiro no cômodo, sem parede no meio e sem nada proibido? */
  vago(n, r, u, v, du, dv, proibe) {
    const W = this.W, { mapa, oc, mur } = n; if (u < 0 || v < 0 || u + du > W || v + dv > this.D) return false;
    for (let b = 0, l = v * W + u; b < dv; b++, l += W) for (let a = 0; a < du; a++) { const i = l + a; if (mapa[i] !== r.n || oc[i] & proibe) return false; if (a && mur[i] & 8) return false; if (b && mur[i] & 4) return false; } return true;
  }
  /** Cabe aqui sem bater em nada, sem tampar passagem e sem isolar parte do cômodo? */
  cabe(r, tipo, u, v, face, op = {}) {
    const m = this.moveisT[tipo], du = m.tam[face & 1], dv = m.tam[1 - (face & 1)]; if (!this.vago(this.niveis.get(r.k), r, u, v, du, dv, this.proibe(m, op))) return false;
    return !(m.solido || op.comoSolido) || op.semTeste || this.naoIsola(r, u, v, du, dv);
  }
  /** O resto do cômodo continua ligado se este retângulo virar sólido? */
  naoIsola(r, u, v, du, dv) {
    const n = this.niveis.get(r.k), W = this.W, D = this.D, { mapa, oc, mur } = n, N = r.n; const anel = anelDe(du, dv), t = anel.length / 3; const an = LIVRES; let ini = -1;
    for (let q = 0, j = 0; q < t; q++, j += 3) { const a = u + anel[j], b = v + anel[j + 1]; let ok = 0; if (a >= 0 && b >= 0 && a < W && b < D) { const i = b * W + a; ok = mapa[i] === N && !(oc[i] & (SOLIDO | DEGRAU)) ? 1 : 0; } an[q] = ok; if (!ok) ini = q; } if (ini < 0) return true;
    let arcos = 0, dentro = false, algum = false, quina = true; for (let q = 1; q <= t; q++) { let i = ini + q; if (i >= t) i -= t; if (an[i]) { if (!dentro) { dentro = true; quina = true; } if (anel[i * 3 + 2]) { quina = false; algum = true; } } else if (dentro) { dentro = false; if (!quina) arcos++; } }
    if (!algum) return false; if (arcos <= 1) return true;
    // caso difícil: inunda o cômodo e conta
    const T = W * D; let visto = this.visto; if (!visto || visto.length < T) { visto = this.visto = new Int32Array(T); this.vez = 0; this.pilha = new Int32Array(T); } const vez = ++this.vez, pilha = this.pilha; for (let b = 0; b < dv; b++) for (let a = 0; a < du; a++) visto[(v + b) * W + u + a] = vez;
    let livres = 0, i0 = -1; for (const i of r.cels) if (visto[i] !== vez && !(oc[i] & (SOLIDO | DEGRAU))) { livres++; i0 = i; } if (!livres) return false; let topo = 0, achei = 1; pilha[topo++] = i0; visto[i0] = vez;
    while (topo) { const i = pilha[--topo], m = mur[i], a = i % W; for (let l = 0; l < 4; l++) { if (m & (1 << l)) continue; let j; if (l === 0) { j = i + W; if (j >= T) continue; } else if (l === 1) { if (a === W - 1) continue; j = i + 1; } else if (l === 2) { j = i - W; if (j < 0) continue; } else { if (!a) continue; j = i - 1; } if (visto[j] === vez || mapa[j] !== N || oc[j] & (SOLIDO | DEGRAU)) continue; visto[j] = vez; achei++; pilha[topo++] = j; } }
    return achei === livres;
  }
  /** Encosta um móvel na parede do cômodo, no melhor lugar. op: perto (móvel), longe (móvel), lado(s), nota(u, v, l) → número, janela (gosta de ficar embaixo da janela), canto, frente (precisa de célula livre na frente; padrão: sim para recipiente), extra. */
  encostar(r, tipo, op = {}) {
    const n = this.nivel(r.k), W = this.W, m = this.moveisT[tipo], lar = m.tam[0], pro = m.tam[1], { oc, mur, mapa } = n, s = this.s, N = r.n; const frente = (op.frente ?? !!(m.recipiente || m.marcas?.length)) && m.solido; const proibe = this.proibe(m, op), sorte = op.sorte ?? 1, { perto, longe, lados } = op; const cand = [];
    for (const i of this.borda(r)) {
      const mu = mur[i]; if (!mu || oc[i] & (SOLIDO | DEGRAU | FURO)) continue; const u = i % W, v = (i / W) | 0;
      for (let l = 0; l < 4; l++) {
        if (!(mu & (1 << l)) || (lados && !lados.includes(l))) continue; const ao = l & 1; // parede leste/oeste: largura corre em v
        const cu = l === DIREITA ? u - pro + 1 : u, cv = l === FUNDOS ? v - pro + 1 : v, du = ao ? pro : lar, dv = ao ? lar : pro; if (!this.vago(n, r, cu, cv, du, dv, proibe)) continue; if (this.novo && n.aereos && m.alto > ALTO_AEREO && this.sobAereo(n, cu, cv, du, dv)) continue;
        let ok = true; for (let a = 1, j = i; a < lar && ok; a++) { j += ao ? W : 1; ok = (mur[j] & (1 << l)) !== 0; } if (!ok) continue;
        if (frente) { let livre = false; for (let a = 0; a < lar && !livre; a++) { const fu = ao ? (l === DIREITA ? cu - 1 : cu + du) : cu + a, fv = ao ? cv + a : l === FUNDOS ? cv - 1 : cv + dv; if (fu < 0 || fv < 0 || fu >= W || fv >= this.D) continue; const j = fv * W + fu; livre = mapa[j] === N && !(oc[j] & (SOLIDO | DEGRAU)); } if (!livre) continue; }
        let t = s.n() * sorte; if (perto || longe) { const x = cu + du / 2, y = cv + dv / 2; if (perto) t -= (Math.abs(x - perto.u - perto.du / 2) + Math.abs(y - perto.v - perto.dv / 2)) * 1.2; if (longe) t += (Math.abs(x - longe.u - longe.du / 2) + Math.abs(y - longe.v - longe.dv / 2)) * 0.6; }
        if (op.canto) { const c = ao ? 5 : 10, f = ao ? (cv + lar - 1) * W + u : v * W + cu + lar - 1; if (mu & c || mur[f] & c) t += op.canto; } if (op.janela && oc[i] & BAIXO) t += op.janela; if (op.nota) t += op.nota(cu, cv, l, du, dv);
        if (op.minimo === undefined || t >= op.minimo) cand.push([t, cu, cv, du, dv, OP[l]]);
      }
    }
    const melhor = this.#escolher(r, cand, m.solido); if (!melhor) return null; const g = this.por(tipo, melhor[1], melhor[2], r.k, melhor[5], op.extra); if (g && frente) this.reservar(g); return g;
  }
  /** O melhor candidato que não isola parte do cômodo. */
  #escolher(r, cand, solido) { for (let volta = 0, t = cand.length; volta < t; volta++) { let b = 0; for (let i = 1; i < cand.length; i++) if (cand[i][0] > cand[b][0]) b = i; const c = cand[b]; if (!solido || this.naoIsola(r, c[1], c[2], c[3], c[4])) return c; cand[b] = cand[cand.length - 1]; cand.pop(); } return null; }
  /** Marca a faixa na frente do móvel para ninguém tampar. */
  reservar(g) { const { u, v, du, dv, face, k } = g; if (face & 1) for (let b = 0; b < dv; b++) this.marca(k, face === DIREITA ? u + du : u - 1, v + b, USO); else for (let a = 0; a < du; a++) this.marca(k, u + a, face === FUNDOS ? v + dv : v - 1, USO); }
  /** Solta um móvel no meio do cômodo. op: perto, face, nota, folga (margem livre em volta), extra */
  soltar(r, tipo, op = {}) {
    const W = this.W, D = this.D, s = this.s, m = this.moveisT[tipo], n = this.nivel(r.k), { oc, mapa } = n, solido = !!(m.solido || op.comoSolido), proibe = this.proibe(m, op), sorte = op.sorte ?? 1.5, { perto, centro } = op; const cu = (r.u0 + r.u1) / 2, cv = (r.v0 + r.v1) / 2; const total = r.cels.length; const f1 = op.face ?? s.inteiro(0, 3), f2 = op.face ?? s.inteiro(0, 3); const faces = f1 === f2 ? [f1] : m.tam[0] === m.tam[1] ? [f1] : [f1, f2]; const cand = [];
    // cômodo grande: basta provar parte das células, sorteando por onde começa
    const salto = total > 600 ? 7 : total > 220 ? 3 : 1;
    for (const face of faces) { const du = m.tam[face & 1], dv = m.tam[1 - (face & 1)]; for (let q = salto > 1 ? s.inteiro(0, salto - 1) : 0; q < total; q += salto) { const i = r.cels[q]; if (oc[i] & proibe) continue; const u = i % W, v = (i / W) | 0; if (!this.vago(n, r, u, v, du, dv, proibe)) continue; let t = s.n() * sorte; if (perto) t -= (Math.abs(u + du / 2 - perto.u - perto.du / 2) + Math.abs(v + dv / 2 - perto.v - perto.dv / 2)) * 1.2; else if (centro) t -= (Math.abs(u + du / 2 - cu) + Math.abs(v + dv / 2 - cv)) * centro; if (op.nota) t += op.nota(u, v, face, du, dv); if (op.folga) { let livre = 0; for (let b = -1; b <= dv; b++) for (let a = -1; a <= du; a++) { const x = u + a, y = v + b; if (x < 0 || y < 0 || x >= W || y >= D) continue; const j = y * W + x; if (mapa[j] === r.n && !(oc[j] & SOLIDO)) livre++; } t += livre * op.folga; } if (op.minimo === undefined || t >= op.minimo) cand.push([t, u, v, du, dv, face]); } }
    const melhor = this.#escolher(r, cand, solido); if (!melhor) return null; const g = this.por(tipo, melhor[1], melhor[2], r.k, melhor[5], op.extra); if (g && op.reservar && m.solido) this.reservar(g); return g;
  }
  /** Coisa pendurada numa parede do cômodo (quadro, cartaz, armário de cima). */
  pendurar(r, tipo, op = {}) {
    const n = this.nivel(r.k), W = this.W, lar = this.moveisT[tipo].tam[0], usados = (n.pendurados ??= new Set()); let melhor = null, nota = op.minimo ?? -Infinity;
    for (const i of this.borda(r)) { const mur = n.mur[i]; if (!mur || n.oc[i] & (DEGRAU | FURO)) continue; const u = i % W, v = (i / W) | 0; for (let l = 0; l < 4; l++) { if (!(mur & (1 << l)) || (op.lados && !op.lados.includes(l))) continue; let t = this.s.n(); if (op.perto) t -= Math.abs(u + 0.5 - op.perto.u - op.perto.du / 2) + Math.abs(v + 0.5 - op.perto.v - op.perto.dv / 2); if (op.nota) t += op.nota(u, v, l); if (t <= nota || usados.has(i * 4 + l) || (n.oc[i] & BAIXO && this.jaTemJanela(r.k, u, v, l))) continue; if (n.oc[i] & SOLIDO && !op.sobre) { const g = r.moveis.find((x) => u >= x.u && u < x.u + x.du && v >= x.v && v < x.v + x.dv && this.moveisT[x.tipo].solido); if (g && this.moveisT[g.tipo].alto > 1.15) continue; } let ok = true; for (let a = 1; a < lar && ok; a++) { const uu = l & 1 ? u : u + a, vv = l & 1 ? v + a : v; ok = this.em(uu, vv) && n.mapa[vv * W + uu] === r.n && !!(n.mur[vv * W + uu] & (1 << l)); } if (!ok || (this.novo && !this.paredeLivre(r, tipo, u, v, l, lar, usados))) continue; nota = t; melhor = [u, v, l, i]; } }
    if (!melhor) return null; const [u, v, l, i] = melhor; usados.add(i * 4 + l); if (FUNDO_PAREDE.has(tipo)) for (let a = 0; a < lar; a++) (n.aereos ??= new Set()).add(l & 1 ? i + a * W : i + a); return this.por(tipo, u, v, r.k, OP[l], op.extra);
  }
  /** Coisa pequena em cima de um móvel. */
  emCima(g, tipo, extra = {}) { if (!g) return null; const a = this.s.inteiro(0, g.du - 1), b = this.s.inteiro(0, g.dv - 1); return this.por(tipo, g.u + a, g.v + b, g.k, g.face, { alt: this.moveisT[g.tipo].alto, sobre: g.o.id, ...extra }); }
  /** Célula solta do cômodo, sem sólido. Prefere sem coisa. */
  chaoLivre(r, op = {}) { const n = this.nivel(r.k), W = this.W, s = this.s; if (!op.perto && !op.nota) { const t = r.cels.length, nao = SOLIDO | DEGRAU | FURO | (op.mesmoComCoisa ? 0 : COISA) | (op.semPassagem ? PASSA | USO : 0); for (let q = 0; q < 10 && t; q++) { const i = r.cels[(s.n() * t) | 0]; if (!(n.oc[i] & nao)) return { u: i % W, v: (i / W) | 0, du: 1, dv: 1, k: r.k, sala: r }; } }
    let melhor = -1, nota = -Infinity; const passo = r.cels.length > 300 ? 5 : 1; for (let q = passo > 1 ? s.inteiro(0, 4) : 0; q < r.cels.length; q += passo) { const i = r.cels[q], o = n.oc[i]; if (o & (SOLIDO | DEGRAU | FURO) || (o & COISA && !op.mesmoComCoisa)) continue; const u = i % W, v = (i / W) | 0; let t = s.n() * 2 - (op.semPassagem && o & (PASSA | USO) ? 4 : 0); if (op.perto) t -= Math.abs(u + 0.5 - op.perto.u - op.perto.du / 2) + Math.abs(v + 0.5 - op.perto.v - op.perto.dv / 2); if (op.nota) t += op.nota(u, v); if (t > nota) { nota = t; melhor = i; } } return melhor < 0 ? null : { u: melhor % W, v: (melhor / W) | 0, du: 1, dv: 1, k: r.k, sala: r }; }
  ponto(tipo, u, v, k, extra) { this.pl.ponto(tipo, this.x(u, v), this.z(u, v), k, { predio: this.p?.id, ...extra }); }
  /** Ângulo do mundo (0 = +z, cresce para +x) de quem olha para o lado local. */
  ang(l) { return [Math.PI, Math.PI / 2, 0, -Math.PI / 2][this.lm(l)]; }
}
