// Vistoria de um setor pronto: cada etapa do gerador constrói sem ver a seguinte (a casa abre a janela antes de o vizinho existir, a rua põe o poste
// depois da porta). Aqui se olha o conjunto e vale a regra de gente: toda porta dá em algum lugar e está livre, todo cômodo se alcança da rua,
// janela olha para fora, carro cabe onde está. Só nos mundos do mapa novo. Sem sorteio: a mesma entrada dá sempre a mesma saída.
import { TAM, AREA, DX, DZ, OPOSTO, PAREDE as P, PAREDES, PISO, PISOS, DEGRAU, K_MIN, K_MAX } from '../tabelas.js';
import { conferirEscadas } from './escadas.js'; import { versaoDe } from '../mapas.js';
const NK = K_MAX - K_MIN + 1, DI = [-TAM, 1, TAM, -1], ANDA = PAREDES.map((p) => !!p.anda), COSTAS = [0, 3, 2, 1], NAO_VI = -2;
const lista = (...l) => { const a = new Uint8Array(16); for (const t of l) a[t] = 1; return a; };
const CEGA = lista(P.parede, P.muro, P.tabuas, P.zinco), VAO = lista(P.porta, P.portao, P.vao), MURO = lista(P.muro, P.mureta, P.grade, P.cerca, P.tabuas, P.zinco, P.portao), ABERTURA = lista(P.porta, P.portao, P.vao, P.janela, P.quebrada);
const PISTA = PISOS.map((n) => /^asfalto|^faixa_/.test(n)), DEGRAUS = PISOS.map((n) => n.startsWith('degrau')), AGUA = PISOS.map((n) => n.startsWith('agua'));
/** Quanto custa atravessar cada cômodo para chegar ao outro. */
const ATRAVESSA = { corredor: 0, hall: 0, recepcao: 1, portaria: 1, escada: 1, sala_espera: 2, sala: 2, barraco: 2, varanda: 3, mercado: 3, loja: 3, bar: 3, restaurante: 3, cozinha: 4, area_servico: 5, garagem: 6, escritorio: 8, deposito: 9, quarto: 12, quarto_crianca: 13, hotel_quarto: 14, banheiro: 40, sala_armas: 60 };
/** Cômodo que pode olhar para a área coberta de fora. */
const CLARO = new Set(['varanda', 'pilotis', 'tunel', 'estacao', 'posto_gasolina', 'galpao', 'garagem']);
/** Cômodo que tem parede dos quatro lados. */
const FECHADO = new Set('quarto quarto_crianca cozinha banheiro sala deposito escritorio corredor area_servico barraco hotel_quarto consultorio enfermaria sala_aula'.split(' '));
const DE_CALCADA = /^(poste|placa_|semaforo|orelhao|arvore|ipe$|coqueiro|mangueira|buriti|pinheiro|outdoor|cacamba|hidrante|lixeira|banca|banco_praca|transformador|estatua)/;
/** Têm porta, gaveta ou boca na frente; os do segundo grupo ainda pedem parede ou outro móvel nas costas. */
const COM_FRENTE = new Set('geladeira fogao guarda_roupa comoda estante estante_livros armario_cozinha pia_cozinha rack_tv freezer geladeira_bebida armario_remedio armario_aco arquivo prateleira_mercado prateleira_farmacia prateleira_ferramenta prateleira_galpao armario_armas pia_banheiro tanque maquina_lavar vaso_sanitario sofa poltrona fogao_lenha expositor_pao expositor_carne altar'.split(' '));
const DE_COSTAS = new Set('geladeira fogao guarda_roupa comoda pia_cozinha rack_tv armario_remedio pia_banheiro tanque vaso_sanitario armario_cozinha'.split(' ')), PENDURADO = new Set('quadro armario_aereo armario_banheiro quadro_negro medidores ar_velho'.split(' '));
/** Coisa leve, que se puxa de lado; coisa solta, que muda de canto; assento, que aceita mesa na frente. */
const LEVE = new Set('cadeira cadeira_plastico botijao lixeira caixa_papelao planta_vaso ventilador criado_mudo saco_lixo filtro_barro caixote mesa_plastico'.split(' ')), SOLTA = /^(entulho|mesa|isopor|tambor|pneu|colchao|sacos|balde|comoda|maquina_lavar|tanque|escrivaninha|poltrona|estante|geladeira_bebida|freezer|carteira)/, ASSENTO = new Set(['sofa', 'poltrona']), MESAS = new Set(['mesa', 'mesa_centro', 'escrivaninha', 'bancada']), FRENTE = [2, 1, 0, 3];
/** Coisa que alguém levou para usar lá em cima: sem escada, ninguém levou. */
const SOBE_NA_LAJE = /^(varal|churrasqueira|mesa|cadeira|rede|piscina|colchao|cama|sofa|banco)/;
const E_PORTA = /^port(a|ao)_/, E_JANELA = /^janela|^basculante/;
/** Guarda-roupa ou estante que tampa uma passagem (o risco no chão conta que ele anda): fica onde está, quem sai é o vizinho. */
const DISFARCE = new WeakSet();
/** Guarda história, senha ou recado: pode sair da frente, nunca sumir. */
/** Nasceu no terreno antes de a casa chegar. */
const DO_MATO = /^(pedra_(pequena|grande)|tronco|toco|arvore_|poste_madeira|cupinzeiro)/;
const DA_RUA = /^(outdoor|placa_(rua|estrada|br|onibus|saida))$/, guarda = (o) => !!(o.chave || (o.textoId && !DA_RUA.test(o.tipo)) || o.historia || o.cofre || o.minha || DISFARCE.has(o));

export function vistoriar(s, dados) { return new Vistoria(s, dados).fazer(); }
/** Depois das últimas mãos do setor (portão novo no muro, móvel que esconde passagem): nada fica na frente do que acabou de abrir. */
export function revistar(s, dados) { return versaoDe(dados) < 2 || !s.camadas[0] ? null : new Vistoria(s, dados).revistar(); }

class Vistoria {
  constructor(s, dados) {
    Object.assign(this, { s, moveis: dados.moveis, veiculos: dados.veiculos, X0: s.sx * TAM, Z0: s.sz * TAM, conta: {}, fora: new Set() });
    this.cam = Array.from({ length: NK }, (_, n) => s.camadas[n + K_MIN] || null); this.ns = [...this.cam.keys()].filter((n) => this.cam[n]);
    this.viz = new Int32Array(NK * AREA * 4).fill(NAO_VI); this.sol = new Int32Array(NK * AREA); this.naPorta = new Uint8Array(NK * AREA); this.carro = new Uint8Array(NK * AREA); this.folhas = new Map(); this.topo = new Map(); const ids = new Set(s.objetos.map((o) => o.id));
    s.objetos.forEach((o, n) => { if (o.sobre) { if (!ids.has(o.sobre) && !guarda(o)) this.fora.add(o); /* sumiu a mesa, some o que estava nela */ (this.topo.get(o.sobre) || this.topo.set(o.sobre, []).get(o.sobre)).push(o); return; } const c = this.em(o); if (c < 0) return; if (o.lado !== undefined) { this.folhas.set(c * 4 + o.lado, o); return; } if (this.solido(o)) for (const q of this.pegada(o)) this.sol[q] = n + 1; });
  }
  fazer() {
    if (!this.cam[-K_MIN]) return this.conta; this.fecharBuracos(); this.ruaForaDeCasa(); const fechadas = this.portas(); this.religar(fechadas); this.janelas(); this.marcarPortas(); this.marcarCarros(); this.livrarPortas(); this.livrarEscadas(); this.livrarPista(); this.carros(); this.desobstruir(); this.portoesDeCarro(); if (this.conta.portao_de_carro) this.carros(); const antes = this.mexidas(); this.comSaida(); this.desvirar(); this.aoAlcance(); if (this.mexidas() !== antes) this.desobstruir(); /* o que mudou de canto pode ter fechado outro */ this.pendurados();
    return this.fechar();
  }
  /** Placa e outdoor nascem com a rua, antes das casas: os que ficaram dentro de cômodo saem. */
  ruaForaDeCasa() { this.s.objetos.forEach((o, n) => { if (!(DA_RUA.test(o.tipo) || DO_MATO.test(o.tipo)) || guarda(o)) return; const c = this.em(o); if (c < 0 || !this.pegada(o).some((q) => FECHADO.has(this.sala(q)?.tipo))) return; for (const q of this.pegada(o)) if (this.sol[q] === n + 1) this.sol[q] = 0; this.fora.add(o); this.soma('saiu'); }); }
  mexidas() { return Object.values(this.conta).reduce((n, v) => n + v, 0); }
  fechar() { if (this.fora.size) this.s.objetos = this.s.objetos.filter((o) => !this.fora.has(o)); const ha = new Set(this.s.objetos.map((o) => o.id)); for (const o of this.s.objetos) if (o.sobre && !ha.has(o.sobre)) { delete o.sobre; delete o.alt; this.soma('no_chao'); } /* a mesa saiu e a vela da cena ficou: ela desce para o chão */ return this.conta; }
  revistar() {
    for (const o of this.s.objetos) { if (o.tipo !== 'risco_piso') continue; const c = this.em(o); for (let l = 0; l < 4 && c >= 0; l++) { const j = this.lado(c, l), m = j >= 0 && this.sol[j] && this.s.objetos[this.sol[j] - 1]; if (m && /^(guarda_roupa|estante)$/.test(m.tipo)) DISFARCE.add(m); } }
    for (const [q, o] of this.folhas) { if (!E_PORTA.test(o.tipo)) continue; const c = q >> 2, j = this.vizinha(c, q & 3); this.naPorta[c] = 1; if (j >= 0) this.naPorta[j] = 1; } /* só porta com folha: a passagem escondida continua escondida */
    this.marcarCarros(); this.livrarPortas(); this.carros(); this.desobstruir(); this.parapeito(); return this.fechar();
  }
  /** Laje alta e pronta em que se sobe tem beira: mureta onde há queda. Fica aberta para a laje do vizinho, para a escada e onde o ferro de espera mostra que a obra parou. */
  parapeito() {
    const v = new Uint8Array(NK * AREA), f = [], anda = (e) => { v[e] = 1; f.push(e); }; for (const c of this.rua()) if (!this.sol[c] && !v[c]) anda(c); while (f.length) { const c = f.pop(); for (let l = 0; l < 4; l++) { const j = this.passa(c, l); if (j >= 0 && !v[j] && !this.sol[j]) anda(j); } }
    const obra = new Set(); for (const o of this.s.objetos) if (o.tipo === 'vergalhoes') for (const c of this.pegada(o)) obra.add(c); const feito = new Uint8Array(NK * AREA), laje = (c) => c >= 0 && !this.com(c) && this.piso(c) === PISO.laje;
    for (const n of this.ns) { if (n + K_MIN < 2) continue; for (let i = 0; i < AREA; i++) {
      const a = n * AREA + i; if (feito[a] || !laje(a)) continue; const g = [a]; feito[a] = 1; for (let q = 0; q < g.length; q++) for (let l = 0; l < 4; l++) { const j = this.lado(g[q], l); if (j >= 0 && !feito[j] && laje(j) && Math.abs(this.alt(j) - this.alt(g[q])) < 0.35) { feito[j] = 1; g.push(j); } }
      if (!g.some((c) => v[c]) || g.some((c) => obra.has(c))) continue; for (const c of g) for (let l = 0; l < 4; l++) if (this.cai(c, l)) { this.poe(c, l, P.mureta); this.soma('parapeito'); }
    } }
  }
  /** Quem passa deste lado da célula despenca? */
  cai(c, l) { const q = this.lado(c, l), n = (c / AREA) | 0; if (q < 0 || this.w(c, l) || this.w(q, OPOSTO[l])) return false; const h = this.alt(c), j = q % AREA; for (const m of this.ns) { const e = this.cam[m].altura[j]; if (m >= n ? Math.abs(e - h) < 2.6 : e > h - 2) return false; } return !DEGRAUS[this.cam[n - 1]?.piso[j] ?? 0]; }
  soma(n, q = 1) { this.conta[n] = (this.conta[n] || 0) + q; }

  // ---- a grade ----------------------------------------------------------------------------------------------------
  em(o) { const x = o.x - this.X0, z = o.z - this.Z0; return x < 0 || z < 0 || x >= TAM || z >= TAM || !this.cam[o.k - K_MIN] ? -1 : (o.k - K_MIN) * AREA + z * TAM + x; }
  c(x, z, n) { return x < 0 || z < 0 || x >= TAM || z >= TAM ? -1 : n * AREA + z * TAM + x; }
  alt(c) { return this.cam[(c / AREA) | 0].altura[c % AREA]; }
  piso(c) { return this.cam[(c / AREA) | 0].piso[c % AREA]; }
  com(c) { return this.cam[(c / AREA) | 0].comodo[c % AREA]; }
  sala(c) { return this.s.comodos[this.com(c)] || null; }
  w(c, l) { return (this.cam[(c / AREA) | 0].parede[c % AREA] >> (l * 4)) & 15; }
  poe(c, l, t) { const p = this.cam[(c / AREA) | 0].parede, i = c % AREA; p[i] = (p[i] & ~(15 << (l * 4))) | (t << (l * 4)); }
  /** Célula ao lado na mesma camada, ou -1 na borda. */
  lado(c, l) { const i = c % AREA, x = i % TAM; return (l === 1 && x === TAM - 1) || (l === 3 && !x) || (l === 0 && i < TAM) || (l === 2 && i >= AREA - TAM) ? -1 : c + DI[l]; }
  /** Célula em que se pisa indo para o lado l, em qualquer camada, ou -1. Não olha parede. */
  vizinha(c, l) { const q = c * 4 + l; let v = this.viz[q]; if (v !== NAO_VI) return v; v = -1; if (this.lado(c, l) >= 0) { const j = (c % AREA) + DI[l], h = this.alt(c); let d = DEGRAU + 1e-4; for (const n of this.ns) { const e = Math.abs(this.cam[n].altura[j] - h); if (e < d) { d = e; v = n * AREA + j; } } } return (this.viz[q] = v); }
  passa(c, l) { const j = this.vizinha(c, l); return j >= 0 && ANDA[this.w(c, l)] && ANDA[this.w(j, OPOSTO[l])] ? j : -1; }
  solido(o) { return !!this.moveis[o.tipo]?.solido && o.lado === undefined && !o.atravessa && !o.sobre; }
  tam(o) { const t = this.moveis[o.tipo].tam; return o.r & 1 ? [t[1], t[0]] : t; }
  pegada(o, dx = 0, dz = 0) { const [w, d] = this.tam(o), x = o.x - this.X0 + dx, z = o.z - this.Z0 + dz, n = o.k - K_MIN, l = []; for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) { const c = this.c(x + a, z + b, n); if (c >= 0) l.push(c); } return l; }
  /** Chão de rua: pista, calçada ou a borda do setor a céu aberto. */
  rua() { if (this.ruas) return this.ruas; const l = [], b = -K_MIN * AREA; for (let i = 0; i < AREA; i++) { const c = b + i; if (!(this.alt(c) === this.alt(c)) || this.com(c)) continue; const x = i % TAM, z = (i / TAM) | 0; if (PISTA[this.piso(c)] || this.piso(c) === PISO.calcada || !x || !z || x === TAM - 1 || z === TAM - 1) l.push(c); } return (this.ruas = l); }
  andar(sementes, v = new Uint8Array(NK * AREA)) { const f = []; for (const c of sementes) if (!v[c]) { v[c] = 1; f.push(c); } while (f.length) { const c = f.pop(); for (let l = 0; l < 4; l++) { const j = this.passa(c, l); if (j >= 0 && !v[j]) { v[j] = 1; f.push(j); } } } return v; }

  /** Casa cavada no barranco: onde o vizinho está mais alto ou mais baixo e ninguém ergueu parede, ergue. Não fecha passagem, porque ali não se passa. */
  fecharBuracos() { for (const n of this.ns) { const com = this.cam[n].comodo; for (let i = 0; i < AREA; i++) { if (!com[i]) continue; const c = n * AREA + i, r = this.sala(c); if (!r || !FECHADO.has(r.tipo)) continue; for (let l = 0; l < 4; l++) { if (this.w(c, l)) continue; const j = this.lado(c, l); if (j < 0 || this.vizinha(c, l) >= 0 || this.w(j, OPOSTO[l]) || this.sala(j)?.predio === r.predio) continue; this.poe(c, l, P.parede); this.soma('buraco_fechado'); } } } }

  // ---- 1. porta dá em algum lugar ---------------------------------------------------------------------------------
  /** Porta que abre em parede, barranco ou na casa do vizinho. Dentro da mesma casa sai a segunda parede; de fora, ganha degrau; sem jeito, vira parede. */
  portas() {
    const fechadas = []; for (const o of this.s.objetos) {
      if (o.lado === undefined || !E_PORTA.test(o.tipo)) continue; const c = this.em(o), l = o.lado; if (c < 0 || this.lado(c, l) < 0 || !(this.alt(c) === this.alt(c))) continue; const j = this.vizinha(c, l), a = this.sala(c);
      if (j >= 0) { const b = this.sala(j), livre = ANDA[this.w(j, OPOSTO[l])]; if (a && b && a.predio === b.predio) { if (!livre) { const q = this.folhas.get(j * 4 + OPOSTO[l]); if (q) { this.fora.add(q); this.folhas.delete(j * 4 + OPOSTO[l]); } this.poe(j, OPOSTO[l], 0); this.soma('parede_dupla'); } continue; } if (livre && (!(a && b) || [a, b].some((r) => /^(passagem|tunel)$/.test(this.s.predios[r.predio]?.tipo)))) continue; } else if (this.degrau(c, l)) { this.soma('degrau_na_porta'); continue; }
      if (guarda(o) && o.chave === undefined) continue; fechadas.push([o, c, l, this.w(c, l)]); this.poe(c, l, a ? P.parede : P.muro); this.folhas.delete(c * 4 + l); this.fora.add(o); this.soma('porta_no_nada');
    }
    if (this.meus) for (const d of conferirEscadas(this.s)) { const i = (d.z - this.Z0) * TAM + d.x - this.X0; if (d.k === 0 && this.meus.has(i)) this.cam[-K_MIN].piso[i] = PISO.cimento; } /* espremido entre muros não dá lance de escada: vira soleira de cimento */ return fechadas;
  }
  /** Porta de fora alta ou baixa demais: um a três degraus até o chão. */
  degrau(c, l) {
    const h = this.alt(c), chao = -K_MIN, j0 = chao * AREA + (c % AREA) + DI[l]; if (!this.sala(c)) return false; const cels = []; let j = j0;
    for (let n = 0; n <= 3; n++) {
      if (j < 0 || !(this.alt(j) === this.alt(j)) || this.com(j) || AGUA[this.piso(j)] || !ANDA[this.w(j, OPOSTO[l])] || (n && !ANDA[this.w(cels[n - 1], l)])) return false; const hj = this.alt(j), passo = (hj - h) / (n + 1);
      if (n && Math.abs(passo) <= DEGRAU - 0.05) { for (const q of [...cels, j]) this.abrirPassagem(q); cels.forEach((q, m) => { const i = q % AREA, k = this.cam[chao]; k.altura[i] = h + passo * (m + 1); k.piso[i] = PISO.degrau_cimento; (this.meus ??= new Set()).add(i); }); for (const q of cels) for (const v of [q, ...[0, 1, 2, 3].map((m) => this.lado(q, m))]) if (v >= 0) for (const e of this.ns) for (let m = 0; m < 4; m++) this.viz[(e * AREA + (v % AREA)) * 4 + m] = NAO_VI; return true; }
      if (PISTA[this.piso(j)] || (this.sol[j] && guarda(this.s.objetos[this.sol[j] - 1])) || cels.length === 3) return false; cels.push(j); const v = this.lado(j, l); if (v < 0) return false; j = v;
    } return false;
  }

  /** Botijão ou vaso no lugar do degrau muda de canto; defensa de estrada na frente de porta sai. */
  abrirPassagem(c) { const n = this.sol[c], o = n && this.s.objetos[n - 1]; if (!o || guarda(o)) return; if (o.tipo !== 'guard_rail') { this.tirarDaFrente(c, 'porta_livre'); return; } for (const q of this.pegada(o)) if (this.sol[q] === n) this.sol[q] = 0; this.fora.add(o); this.soma('saiu'); }

  // ---- 2. todo cômodo se alcança ----------------------------------------------------------------------------------
  /** Cômodo que ficou sem caminho ganha uma porta para o vizinho mais natural da mesma casa, ou para fora. */
  religar(fechadas) {
    const v = this.andar(this.rua()); { const ar = []; for (let i = 0; i < AREA; i++) { const c = -K_MIN * AREA + i; if (this.alt(c) === this.alt(c) && !this.com(c)) ar.push(c); } this.andar(ar, v); }
    const tenta = () => { for (let volta = 0; volta < 60; volta++) {
      let melhor = null, nota = 90; for (const n of this.ns) for (let i = 0; i < AREA; i++) {
        const c = n * AREA + i; if (v[c]) continue; const a = this.sala(c); if (!a || DEGRAUS[this.piso(c)] || this.sol[c]) continue;
        for (let l = 0; l < 4; l++) { const j = this.vizinha(c, l); if (j < 0 || !v[j] || DEGRAUS[this.piso(j)] || this.sol[j]) continue; const b = this.sala(j); if (b ? b.predio !== a.predio || b.unidade !== a.unidade || (a.tipo === 'laje' && b.tipo === 'banheiro') /* telhado sem acesso é normal; porta por cima do vaso, não */ : AGUA[this.piso(j)]) continue; const t = this.w(c, l) || this.w(j, OPOSTO[l]); let q = b ? ATRAVESSA[b.tipo] ?? 9 : a.k ? 25 : 14; q += (ATRAVESSA[a.tipo] ?? 9) * 0.3 + (t === P.janela ? 12 : 0) + (t === P.guarda_corpo || t === P.mureta ? 30 : 0) + this.quina(c, l) * 3; if (q < nota) { nota = q; melhor = [c, l, j, b]; } }
      }
      if (!melhor) return; const [c, l, j, b] = melhor; this.tiraFolha(c, l); this.tiraFolha(j, OPOSTO[l]); this.poe(j, OPOSTO[l], 0); this.abrir(c, l, b ? 'porta_madeira' : 'porta_metal'); this.soma('porta_nova'); this.andar([c], v);
    } }; tenta();
    for (const [o, c, l, t] of fechadas) { if (v[c]) continue; this.poe(c, l, t); this.folhas.set(c * 4 + l, o); this.fora.delete(o); this.soma('porta_devolvida'); }
  }
  /** Portas e janelas que já dividem a quina com esta célula. */
  quina(c, l) { let n = 0; for (let m = 0; m < 4; m++) if (m !== l && ABERTURA[this.w(c, m)]) n++; return n; }
  tiraFolha(c, l) { const o = this.folhas.get(c * 4 + l); if (o) { this.fora.add(o); this.folhas.delete(c * 4 + l); } }
  abrir(c, l, tipo) { const i = c % AREA, k = ((c / AREA) | 0) + K_MIN; this.poe(c, l, tipo.startsWith('portao') ? P.portao : P.porta); const o = { id: `o${this.s.sx}_${this.s.sz}_${this.s.proximoId++}`, tipo, x: this.X0 + (i % TAM), z: this.Z0 + ((i / TAM) | 0), k, r: l, lado: l, aberta: false, trancada: false }; this.s.objetos.push(o); this.folhas.set(c * 4 + l, o); return o; }

  // ---- 3. janela olha para fora -----------------------------------------------------------------------------------
  /** O que se vê deste lado: true se é céu aberto na altura da janela. */
  abre(c, l) {
    const j = this.lado(c, l); if (j < 0) return true; const h = this.alt(c), i = j % AREA, meu = this.sala(c); for (const n of this.ns) { const q = n * AREA + i, a = this.alt(q); if (!(a === a)) continue; const r = this.sala(q); if (r) { if (a > h - 1.8 && a < h + 2.2 && !(CLARO.has(r.tipo) || CLARO.has(meu?.tipo))) return false; } else if (n === -K_MIN && a > h + 1.2) return false; }
    const v = this.vizinha(c, l); return v < 0 || !CEGA[this.w(v, OPOSTO[l])];
  }
  /** Janela para o tijolo do vizinho ou para dentro de outro cômodo vira parede; se há outra parede do mesmo cômodo virada para fora, ela muda para lá. */
  janelas() {
    const cels = new Map(); const doComodo = (c) => { const m = this.com(c); let l = cels.get(m); if (!l) { l = []; const r = this.s.comodos[m], n = (c / AREA) | 0; for (let z = r.z0 - this.Z0; z < r.z1 - this.Z0; z++) for (let x = r.x0 - this.X0; x < r.x1 - this.X0; x++) { const q = this.c(x, z, n); if (q >= 0 && this.com(q) === m) l.push(q); } cels.set(m, l); } return l; };
    for (const o of this.s.objetos) {
      if (o.lado === undefined || !E_JANELA.test(o.tipo) || o.guiche /* a bilheteria olha para o cais, não para o céu */ || this.fora.has(o) || guarda(o)) continue; const c = this.em(o), l = o.lado; if (c < 0 || !this.sala(c) || this.w(c, l) !== P.janela || this.abre(c, l)) continue; this.poe(c, l, P.parede); this.folhas.delete(c * 4 + l); this.soma('janela_cega'); let vai = null;
      if (!doComodo(c).some((q) => [0, 1, 2, 3].some((m) => this.w(q, m) === P.janela || this.w(q, m) === P.cobogo || this.w(q, m) === P.vidro))) for (const q of doComodo(c)) { if (DEGRAUS[this.piso(q)] || this.quina(q, -1)) continue; const t = this.sol[q] && this.s.objetos[this.sol[q] - 1]; if (t && this.moveis[t.tipo].alto > 1) continue; for (let m = 0; m < 4 && !vai; m++) if (this.w(q, m) === P.parede && this.paraFora(q, m) && this.abre(q, m)) vai = [q, m]; if (vai) break; }
      if (!vai) { this.fora.add(o); continue; } const [q, m] = vai, i = q % AREA; o.x = this.X0 + (i % TAM); o.z = this.Z0 + ((i / TAM) | 0); o.lado = o.r = m; this.poe(q, m, P.janela); this.folhas.set(q * 4 + m, o); this.soma('janela_mudou');
    }
  }
  /** Do outro lado desta parede não há cômodo do mesmo prédio nem folha de outra porta. */
  paraFora(c, l) { const j = this.lado(c, l); if (j < 0) return false; const r = this.sala(j); return !r && !this.w(j, OPOSTO[l]) && !this.folhas.has(j * 4 + OPOSTO[l]); }

  // ---- 4. nada na frente da porta ---------------------------------------------------------------------------------
  marcarPortas() { for (const n of this.ns) { const par = this.cam[n].parede; for (let i = 0; i < AREA; i++) { if (!par[i]) continue; const c = n * AREA + i; for (let l = 0; l < 4; l++) if (VAO[this.w(c, l)]) { this.naPorta[c] = 1; const j = this.vizinha(c, l); if (j >= 0) this.naPorta[j] = 1; } } } }
  livrarPortas() { for (const n of this.ns) for (let i = 0; i < AREA; i++) { const c = n * AREA + i; if (this.naPorta[c] && this.sol[c]) this.tirarDaFrente(c, 'porta_livre'); } }
  /** Degrau, pé e topo de escada sem nada em cima. */
  livrarEscadas() {
    for (const n of this.ns) { const c0 = this.cam[n]; for (let i = 0; i < AREA; i++) if (this.sol[n * AREA + i] && DEGRAUS[c0.piso[i]]) this.tirarDaFrente(n * AREA + i, 'escada_livre'); }
    for (const e of this.s.pontos) { if (e.tipo !== 'escada') continue; const c = this.em(e); if (c < 0) continue; const x = e.x - this.X0, z = e.z - this.Z0, l = e.lado, pe = this.vizinha(c, OPOSTO[l]), fim = this.c(x + DX[l] * 2, z + DZ[l] * 2, e.k - K_MIN), topo = fim < 0 ? -1 : this.vizinha(fim, l); for (const q of [pe, topo]) if (q >= 0) { this.naPorta[q] = 1; if (this.sol[q]) this.tirarDaFrente(q, 'escada_livre'); } }
  }
  /** Árvore, poste, orelhão e lixeira no meio do asfalto vão para a beira. No canto da rua podem ficar; barricada, entulho e feira são da rua mesmo. */
  livrarPista() { const b = -K_MIN * AREA; for (const c of this.rua()) { if (!this.sol[c] || !PISTA[this.piso(c)]) continue; const o = this.s.objetos[this.sol[c] - 1]; if (!DE_CALCADA.test(o.tipo) || c < b) continue; if (this.noMeio(c)) { this.tirarDaFrente(c, 'pista_livre', 7); continue; } const n = this.sol[c], cels = this.pegada(o); for (const q of cels) if (this.sol[q] === n) this.sol[q] = 0; const vai = this.lugarPerto(o, cels, 2.9); if (vai) { this.levar(o, ...vai); this.soma('pista_livre'); } for (const q of this.pegada(o)) this.sol[q] = n; } }
  noMeio(c) { for (let l = 0; l < 4; l++) { const j = this.lado(c, l); if (j >= 0 && (!PISTA[this.piso(j)] || this.com(j) || !(this.alt(j) === this.alt(j)))) return false; } return true; }
  /** Tira da célula o que estiver sólido: muda de lugar se couber perto, sai se não. Falso se é coisa de história sem para onde ir. */
  tirarDaFrente(c, motivo, longe = 4.5) {
    const n = this.sol[c], o = n && this.s.objetos[n - 1]; if (!o) return true; if (DISFARCE.has(o)) return false; const cels = this.pegada(o); for (const q of cels) if (this.sol[q] === n) this.sol[q] = 0; const vai = this.lugarPerto(o, cels, longe);
    if (vai) { this.levar(o, ...vai); for (const q of this.pegada(o)) this.sol[q] = n; this.soma(motivo); return true; }
    if (guarda(o)) { for (const q of cels) this.sol[q] = n; return false; } this.fora.add(o); for (const t of this.topo.get(o.id) || []) this.fora.add(t); this.soma(motivo); this.soma('saiu'); return true;
  }
  /** Leva o objeto, o que está em cima dele e o fio que sai do poste. */
  levar(o, dx, dz) { const fx = o.x, fz = o.z; for (const t of [o, ...(this.topo.get(o.id) || [])]) { t.x += dx; t.z += dz; } if (!/^poste|^torre/.test(o.tipo)) return; for (const p of this.s.pontos) { if (p.tipo !== 'fio') continue; if (Math.floor(p.x) === fx && Math.floor(p.z) === fz) { p.x += dx; p.z += dz; } if (p.x2 !== undefined && Math.floor(p.x2) === fx && Math.floor(p.z2) === fz) { p.x2 += dx; p.z2 += dz; } } }
  /** Deslocamento até o lugar livre mais perto: mesmo cômodo, mesmo chão, sem tampar porta, carro nem passagem. */
  lugarPerto(o, antes, longe) {
    const c0 = antes[0], h = this.alt(c0), m = this.com(c0), calcada = this.piso(c0) === PISO.calcada, costas = m ? COSTAS[o.r & 3] : -1, encosta = costas >= 0 && antes.some((q) => { const j = this.vizinha(q, costas); return this.w(q, costas) || j < 0 || this.w(j, OPOSTO[costas]); });
    for (const [dx, dz] of VOLTA) {
      if (dx * dx + dz * dz > longe * longe) break; const l = this.pegada(o, dx, dz); if (l.length !== antes.length) continue; const tem = new Set(l); let bom = true, atras = 0;
      for (const q of l) { if (!(Math.abs(this.alt(q) - h) < 0.35) || this.com(q) !== m || this.sol[q] || this.naPorta[q] || this.frentes?.[q] || this.carro[q] || DEGRAUS[this.piso(q)] || AGUA[this.piso(q)] || (!m && PISTA[this.piso(q)]) || (calcada && this.piso(q) !== PISO.calcada)) { bom = false; break; } for (const e of [1, 2]) { const j = this.lado(q, e); if (j >= 0 && tem.has(j) && this.passa(q, e) !== j) bom = false; } if (encosta) { const j = this.lado(q, costas); if (this.w(q, costas) && !ABERTURA[this.w(q, costas)]) atras++; else if (j >= 0 && tem.has(j)) atras++; } }
      if (!bom || (encosta && atras < l.length) || !this.sobraPasso(o, dx, dz, m)) continue; return [dx, dz];
    } return null;
  }
  /** Em volta do lugar novo ainda se passa? Conta os trechos livres do anel: mais de um quer dizer que a coisa cortaria o caminho. */
  sobraPasso(o, dx, dz, m) {
    const [w, d] = this.tam(o), x = o.x - this.X0 + dx, z = o.z - this.Z0 + dz, n = o.k - K_MIN, anel = []; for (let a = -1; a <= w; a++) anel.push([a, -1]); for (let b = 0; b <= d; b++) anel.push([w, b]); for (let a = w - 1; a >= -1; a--) anel.push([a, d]); for (let b = d - 1; b >= 0; b--) anel.push([-1, b]);
    const livre = anel.map(([a, b]) => { const c = this.c(x + a, z + b, n); return c >= 0 && this.alt(c) === this.alt(c) && this.com(c) === m && !this.sol[c]; }); let trechos = 0; for (let i = 0; i < livre.length; i++) if (livre[i] && !livre[(i || livre.length) - 1]) trechos++; return trechos === 1 || (trechos === 0 && livre[0]);
  }

  // ---- 5. carro cabe onde está ------------------------------------------------------------------------------------
  celulasDoCarro(p, x = p.x, z = p.z, modelo = p.modelo) { const v = this.veiculos[modelo], cs = Math.cos(p.ang || 0), sn = Math.sin(p.ang || 0), L = v.larg / 2 - 0.15, C = v.comp / 2 - 0.15, l = new Set(); for (let a = -1; a <= 1.001; a += 0.25) for (let b = -1; b <= 1.001; b += 0.1) { const lx = a * L, lz = b * C, c = this.c(Math.floor(x + lx * cs + lz * sn - this.X0), Math.floor(z - lx * sn + lz * cs - this.Z0), (p.k || 0) - K_MIN); if (c >= 0) l.add(c); } return l; }
  marcarCarros() { for (const p of this.s.pontos) if (p.tipo === 'veiculo' && this.veiculos[p.modelo] && this.cam[(p.k || 0) - K_MIN]) for (const c of this.celulasDoCarro(p)) this.carro[c]++; }
  /** O carro parado aqui não entra em parede, porta, móvel nem outro carro? */
  carroCabe(cels, m, batido) { for (const c of cels) { if (!(this.alt(c) === this.alt(c)) || this.com(c) !== m || this.naPorta[c] || this.carro[c] || (this.sol[c] && !batido) || (m && DEGRAUS[this.piso(c)])) return false; for (const l of [1, 2]) { const j = this.lado(c, l); if (j < 0 || !cels.has(j)) continue; if (!ANDA[this.w(c, l)] || !ANDA[this.w(j, OPOSTO[l])] || Math.abs(this.alt(c) - this.alt(j)) > 1.1) return false; } } return true; }
  carros() {
    const { pontos } = this.s, sai = new Set(); for (const p of pontos) {
      const v = p.tipo === 'veiculo' && this.veiculos[p.modelo]; if (!v || v.classe === 'barco' || !this.cam[(p.k || 0) - K_MIN]) continue; const cels = this.celulasDoCarro(p), c0 = this.c(Math.floor(p.x) - this.X0, Math.floor(p.z) - this.Z0, (p.k || 0) - K_MIN); if (c0 < 0) continue; const m = this.com(c0), batido = p.estado === 'batido' && !m; for (const c of cels) this.carro[c]--;
      let vai = this.carroCabe(cels, m, batido) ? [0, 0, p.modelo] : null; if (!vai) for (const modelo of v.classe === 'carro' && p.modelo !== 'hatch' && p.modelo !== 'viatura' ? [p.modelo, 'hatch'] : [p.modelo]) { for (const [dx, dz] of PERTO) { const a = this.c(Math.floor(p.x + dx) - this.X0, Math.floor(p.z + dz) - this.Z0, (p.k || 0) - K_MIN); if (a < 0 || this.com(a) !== m || Math.abs(this.alt(a) - this.alt(c0)) > 1.1) continue; if (this.carroCabe(this.celulasDoCarro(p, p.x + dx, p.z + dz, modelo), m, batido)) { vai = [dx, dz, modelo]; break; } } if (vai) break; }
      if (!vai) { sai.add(p); this.soma('carro_saiu'); continue; } if (vai[0] || vai[1] || vai[2] !== p.modelo) this.soma('carro_mudou'); p.x += vai[0]; p.z += vai[1]; p.modelo = vai[2]; for (const c of this.celulasDoCarro(p)) this.carro[c]++;
    } if (sai.size) this.s.pontos = pontos.filter((p) => !sai.has(p));
  }

  /** Cabe um carro no quadrado de 2 × 2 com canto em c (camada do chão)? */
  quadra(c) { const e = this.lado(c, 1), s = this.lado(c, 2), d = e < 0 ? -1 : this.lado(e, 2); return d >= 0 && s >= 0 && !this.sol[c] && !this.sol[e] && !this.sol[s] && !this.sol[d] && this.passa(c, 1) === e && this.passa(s, 1) === d && this.passa(c, 2) === s && this.passa(e, 2) === d; }
  /** Espalha de quadra em quadra a partir das sementes. Marca o canto (v) e devolve as células cobertas (cel). */
  rodar(sementes, v = new Uint8Array(AREA), cel = new Uint8Array(AREA)) { const b = -K_MIN * AREA, f = []; const entra = (c) => { if (c >= 0 && !v[c - b] && this.quadra(c)) { v[c - b] = 1; f.push(c); } }; for (const c of sementes) entra(c); while (f.length) { const c = f.pop(); for (const q of [c, c + 1, c + TAM, c + TAM + 1]) cel[q - b] = 1; for (let l = 0; l < 4; l++) entra(this.lado(c, l)); } return { v, cel }; }
  /** Quintal, pátio ou garagem com carro dentro tem por onde ele entrou: abre um portão de 3 m no muro da rua. Sem muro que dê para a rua, o carro não está ali. */
  portoesDeCarro() {
    const b = -K_MIN * AREA, sementes = []; for (const c of this.rua()) { const i = c - b, x = i % TAM, z = (i / TAM) | 0; if (PISTA[this.piso(c)] || !x || !z || x === TAM - 2 || z === TAM - 2) sementes.push(c); } const { v, cel } = this.rodar(sementes); const sai = new Set();
    const abre = (cels) => { // cels: por onde o carro anda lá dentro
      let melhor = null, nota = 1e9; for (let c = b; c < b + AREA; c++) { if (!cels[c - b]) continue; for (let l = 0; l < 4; l++) { const e = l & 1 ? 2 : 1; let q = c, bom = true, custo = 0; for (let n = 0; n < 3 && bom; n++) { const j = q < 0 ? -1 : this.lado(q, l); if (q < 0 || j < 0 || !cels[q - b] || !cel[j - b] || this.vizinha(q, l) !== j) { bom = false; break; } const w = this.w(q, l) || this.w(j, OPOSTO[l]), r = this.sala(q); if (!w || (this.w(q, l) && this.w(j, OPOSTO[l]) && this.w(q, l) !== this.w(j, OPOSTO[l])) || (r ? r.tipo !== 'garagem' || !(w === P.parede || w === P.portao) || this.sala(j) : !MURO[w]) || this.sala(j)) { bom = false; break; } custo += VAO[w] ? 0 : 1; q = this.lado(q, e); } if (bom && custo < nota) { nota = custo; melhor = [c, l, e]; } } }
      if (!melhor) return false; const [c, l, e] = melhor; for (let n = 0, q = c; n < 3; n++, q = this.lado(q, e)) { const j = this.lado(q, l); this.tiraFolha(q, l); this.tiraFolha(j, OPOSTO[l]); this.poe(j, OPOSTO[l], 0); this.abrir(q, l, 'portao_ferro'); this.naPorta[q] = this.naPorta[j] = 1; } this.soma('portao_de_carro'); this.rodar([c, c - 1, c - TAM, c - TAM - 1].filter((q) => q >= b), v, cel); return true; };
    for (const p of this.s.pontos) { const m = p.tipo === 'veiculo' && this.veiculos[p.modelo]; if (!m || !['carro', 'pesado', 'trator'].includes(m.classe) || (p.k || 0) !== 0) continue; const meu = [...this.celulasDoCarro(p)]; if (!meu.length || meu.some((c) => cel[c - b])) continue; const la = this.rodar(meu.flatMap((c) => [c, c - 1, c - TAM, c - TAM - 1]).filter((c) => c >= b && c < b + AREA)); if (abre(la.cel) || p.historia || p.chave) continue; for (const c of meu) this.carro[c]--; sai.add(p); this.soma('carro_saiu'); }
    if (sai.size) this.s.pontos = this.s.pontos.filter((p) => !sai.has(p));
    for (const r of this.s.comodos) { if (!r || r.tipo !== 'garagem' || r.k !== 0) continue; const meu = []; for (let z = r.z0 - this.Z0; z < r.z1 - this.Z0; z++) for (let x = r.x0 - this.X0; x < r.x1 - this.X0; x++) { const c = this.c(x, z, -K_MIN); if (c >= 0 && this.sala(c) === r) meu.push(c); } if (meu.length < 8 || meu.some((c) => cel[c - b])) continue; const la = this.rodar(meu); if (la.cel.some((q) => q)) abre(la.cel); }
  }

  // ---- 6. caminho livre -------------------------------------------------------------------------------------------
  /** Anda da rua até cada cômodo e quintal. Onde só coisa solta impede, sai a menor quantidade dela que abre o caminho. */
  /** Quanto custa tirar da frente: primeiro a cadeira, depois a mesa, por último a estante. */
  peso(c) { const o = this.sol[c] && this.s.objetos[this.sol[c] - 1]; return !o ? 0 : guarda(o) ? 6 : LEVE.has(o.tipo) ? 1 : SOLTA.test(o.tipo) ? 2 : 3; }
  desobstruir() {
    for (let volta = 0; volta < 5; volta++) {
      const dist = new Uint8Array(NK * AREA).fill(255), pai = new Int32Array(NK * AREA).fill(-1), feito = new Uint8Array(NK * AREA); let agora = [], mexeu = 0; const alvos = []; for (const c of this.rua()) if (!this.sol[c]) { dist[c] = 0; agora.push(c); }
      const niveis = [agora]; for (let custo = 0; custo < 24; custo++) { agora = niveis[custo]; if (!agora) continue; while (agora.length) { const c = agora.pop(); if (dist[c] !== custo || feito[c]) continue; feito[c] = 1; if (custo && !this.sol[c]) alvos.push(c); for (let l = 0; l < 4; l++) { const j = this.passa(c, l); if (j < 0) continue; const d = custo + this.peso(j); if (d < dist[j]) { dist[j] = d; pai[j] = c; (niveis[d] ??= []).push(j); } } } }
      const visto = new Uint8Array(NK * AREA); for (const a of alvos) {
        if (visto[a]) continue; const grupo = [a]; visto[a] = 1; let serve = false; for (let n = 0; n < grupo.length; n++) { const c = grupo[n]; if (this.com(c) || this.naPorta[c]) serve = true; for (let l = 0; l < 4; l++) { const j = this.passa(c, l); if (j >= 0 && !visto[j] && !this.sol[j]) { visto[j] = 1; grupo.push(j); } } } if (!serve && (grupo.length < 10 || a < -K_MIN * AREA || a >= (1 - K_MIN) * AREA)) continue;
        let ini = a; for (const c of grupo) if (dist[c] < dist[ini]) ini = c; for (let c = ini; c >= 0 && dist[c]; c = pai[c]) if (this.sol[c]) { this.naPorta[c] = 1; if (this.tirarDaFrente(c, 'caminho_livre')) mexeu++; }
      } if (!mexeu) return;
    }
  }

  /** Soleira de porta de fora e ponta de escada continuam para algum lado: um passo cercado de tambor e entulho não é saída. */
  comSaida() {
    const olha = (c, volta) => { if (c < 0 || this.sol[c]) return; let tampa = -1; for (let l = 0; l < 4; l++) { if (l === volta) continue; const j = this.passa(c, l); if (j < 0) { if (this.lado(c, l) < 0) return; continue; } if (!this.sol[j]) return; if (tampa < 0) tampa = j; } if (tampa >= 0) { this.naPorta[c] = this.naPorta[tampa] = 1; this.tirarDaFrente(tampa, 'passo_livre'); } };
    for (const n of this.ns) { const par = this.cam[n].parede; for (let i = 0; i < AREA; i++) { if (!par[i]) continue; const c = n * AREA + i; for (let l = 0; l < 4; l++) { if (!VAO[this.w(c, l)]) continue; const j = this.passa(c, l); if (j < 0) continue; const a = this.com(c), b = this.com(j); if (a && !b) olha(j, OPOSTO[l]); else if (b && !a) olha(c, l); } } }
    for (const e of this.s.pontos) { if (e.tipo !== 'escada') continue; const c = this.em(e); if (c < 0) continue; const l = e.lado, fim = this.c(e.x - this.X0 + DX[l] * 2, e.z - this.Z0 + DZ[l] * 2, e.k - K_MIN); olha(this.vizinha(c, OPOSTO[l]), l); if (fim >= 0) olha(this.vizinha(fim, l), OPOSTO[l]); }
  }

  // ---- 7. móvel que serve para alguma coisa -----------------------------------------------------------------------
  /** Células da beira do móvel do lado l. */
  beira(o, l) { const [w, d] = this.tam(o), x = o.x - this.X0, z = o.z - this.Z0, n = o.k - K_MIN, r = []; for (let a = 0, t = l & 1 ? d : w; a < t; a++) { const c = this.c(l === 1 ? x + w - 1 : l === 3 ? x : x + a, l === 2 ? z + d - 1 : l === 0 ? z : z + a, n); if (c >= 0) r.push(c); } return r; }
  frenteLivre(o, l) { return this.beira(o, l).some((c) => { const j = this.passa(c, l); if (j < 0) return false; const t = this.sol[j] && this.s.objetos[this.sol[j] - 1].tipo; return !t || LEVE.has(t) || (ASSENTO.has(o.tipo) && MESAS.has(t)); }); }
  apoiado(o, l) { return this.beira(o, l).some((c) => { const j = this.vizinha(c, l); return this.w(c, l) || j < 0 || this.w(j, OPOSTO[l]) || this.sol[j]; }); }
  /** Tira a coisa solta que tampa o lado l do móvel. */
  afastar(o, l) {
    for (const q of this.beira(o, l)) {
      const j = this.passa(q, l), t = j >= 0 && this.sol[j] && this.s.objetos[this.sol[j] - 1]; if (!t || !SOLTA.test(t.tipo)) continue; const cels = this.pegada(t), m = this.sol[j]; for (const e of cels) if (this.sol[e] === m) this.sol[e] = 0; const antes = this.frentes[j]; this.frentes[j] = 1; const lugar = this.lugarPerto(t, cels, 4.5);
      if (lugar) { this.levar(t, ...lugar); for (const e of this.pegada(t)) this.sol[e] = m; return true; } if (t.tipo === 'entulho' && !guarda(t)) { this.fora.add(t); return true; } for (const e of cels) this.sol[e] = m; this.frentes[j] = antes;
    } return false;
  }
  /** Armário, fogão e vaso de cara para a parede: vira para o lado livre; se é coisa solta que tampa, ela muda de canto. */
  desvirar() {
    this.frentes = new Uint8Array(NK * AREA); /* o que sai da frente de um não vai parar na frente de outro */ for (const o of this.s.objetos) if (COM_FRENTE.has(o.tipo) && !o.sobre && !this.fora.has(o) && this.em(o) >= 0) for (const c of this.beira(o, FRENTE[o.r & 3])) { const j = this.passa(c, FRENTE[o.r & 3]); if (j >= 0) this.frentes[j] = 1; }
    for (let n = 0; n < this.s.objetos.length; n++) {
      const o = this.s.objetos[n]; if (!COM_FRENTE.has(o.tipo) || o.sobre || this.fora.has(o)) continue; const c = this.em(o); if (c < 0 || !this.com(c) || this.sol[c] !== n + 1 || this.frenteLivre(o, FRENTE[o.r & 3])) continue; const [w, d] = this.tam(o); let vai = -1, nota = -1;
      for (const g of w === d ? [2, 1, 3] : [2]) { const r = (o.r + g) & 3; if (!this.frenteLivre(o, FRENTE[r])) continue; const t = this.apoiado(o, COSTAS[r]) ? 1 : DE_COSTAS.has(o.tipo) ? -1 : 0; if (t > nota) { nota = t; vai = r; } }
      if (vai >= 0) { for (const t of this.topo.get(o.id) || []) if (t.r === o.r) t.r = vai; o.r = vai; this.soma('movel_virou'); continue; }
      const [w0, d0] = this.tam(o); let virou = false; for (const g of w0 === d0 ? [0, 1, 3, 2] : [0, 2]) { const r = (o.r + g) & 3; if (g && DE_COSTAS.has(o.tipo) && !this.apoiado(o, COSTAS[r])) continue; if (!this.afastar(o, FRENTE[r])) continue; o.r = r; virou = true; this.soma('frente_livre'); break; }
      if (virou || w0 !== d0 || this.beira(o, FRENTE[o.r & 3]).some((q) => this.passa(q, FRENTE[o.r & 3]) >= 0)) continue; /* de cara para a parede é o pior: melhor sem encosto */ for (const g of [1, 3, 2]) if (this.frenteLivre(o, FRENTE[(o.r + g) & 3])) { o.r = (o.r + g) & 3; this.soma('movel_virou'); break; }
    }
  }
  /** Guardado que nenhuma mão alcança: em laje sem escada sai; no cômodo, quem sai da frente é a mesa ou a cadeira. */
  aoAlcance() {
    const v = new Uint8Array(NK * AREA), f = []; for (const c of this.rua()) if (!this.sol[c] && !v[c]) { v[c] = 1; f.push(c); } const anda = () => { while (f.length) { const c = f.pop(); for (let l = 0; l < 4; l++) { const j = this.passa(c, l); if (j >= 0 && !v[j] && !this.sol[j]) { v[j] = 1; f.push(j); } } } }; anda();
    const perto = (o) => { const [w, d] = this.tam(o), m = this.com(this.em(o)), x = o.x - this.X0, z = o.z - this.Z0, n = o.k - K_MIN; for (let b = -2; b < d + 2; b++) for (let a = -2; a < w + 2; a++) { const da = Math.max(-a, a - w + 1, 0), db = Math.max(-b, b - d + 1, 0); if (da + db > 3) continue; const c = this.c(x + a, z + b, n); if (c >= 0 && v[c] && this.com(c) === m) return true; } return false; };
    for (const o of this.s.objetos) {
      if (!(this.moveis[o.tipo]?.recipiente || (o.k > 0 && SOBE_NA_LAJE.test(o.tipo) && !this.com(this.em(o)))) || o.sobre || o.enterrado || o.lado !== undefined || this.fora.has(o)) continue; const c = this.em(o); if (c < 0 || perto(o)) continue;
      if (!this.com(c)) { if (o.k > 0 && !guarda(o)) { this.fora.add(o); for (const t of this.topo.get(o.id) || []) this.fora.add(t); for (const q of this.pegada(o)) if (this.sol[q] && this.s.objetos[this.sol[q] - 1] === o) this.sol[q] = 0; this.soma('laje_limpa'); } continue; }
      // caminho mais curto por cima das coisas soltas até uma célula já alcançada
      const pai = new Map(), fila = []; for (const q of this.pegada(o)) for (let l = 0; l < 4; l++) { const j = this.passa(q, l); if (j >= 0 && !pai.has(j)) { pai.set(j, -1); fila.push(j); } } let fim = -1; for (let i = 0; i < fila.length && i < 200; i++) { const q = fila[i]; if (v[q]) { fim = q; break; } for (let l = 0; l < 4; l++) { const j = this.passa(q, l); if (j >= 0 && !pai.has(j) && this.sol[j] !== this.sol[c]) { pai.set(j, q); fila.push(j); } } }
      for (let q = fim; q >= 0; q = pai.get(q)) { if (this.sol[q]) { this.naPorta[q] = 1; if (!this.tirarDaFrente(q, 'ao_alcance')) break; } if (!v[q]) { v[q] = 1; f.push(q); } } anda();
    }
  }
  /** Quadro, armário aéreo e medidor cuja parede sumiu passam para a parede mais perto do cômodo. */
  pendurados() {
    for (const o of this.s.objetos) {
      if (!PENDURADO.has(o.tipo) || this.fora.has(o)) continue; const c = this.em(o); if (c < 0) continue; const firme = (q, l) => { if (q < 0) return false; const a = this.w(q, l), j = this.lado(q, l), b = j < 0 ? 0 : this.w(j, OPOSTO[l]); return (a || b) && !ABERTURA[a] && !ABERTURA[b]; }, [w, d] = this.tam(o), l0 = COSTAS[o.r & 3], bem = w * d === 1 ? firme(c, l0) : this.beira(o, l0).every((q) => firme(q, l0)); if (bem) continue;
      let vai = null; if (w * d === 1) for (const [dx, dz] of [[0, 0], ...VOLTA]) { if (dx * dx + dz * dz > 10) break; const q = this.c(o.x - this.X0 + dx, o.z - this.Z0 + dz, o.k - K_MIN); if (q < 0 || this.com(q) !== this.com(c) || !(Math.abs(this.alt(q) - this.alt(c)) < 0.35) || (this.sol[q] && this.moveis[this.s.objetos[this.sol[q] - 1].tipo].alto > 1.2)) continue; const r = [0, 1, 2, 3].find((m) => firme(q, COSTAS[m])); if (r !== undefined) { vai = [dx, dz, r]; break; } }
      if (vai) { o.x += vai[0]; o.z += vai[1]; o.r = vai[2]; delete o.dx; delete o.dz; this.soma('quadro_mudou'); } else if (!guarda(o)) { this.fora.add(o); this.soma('quadro_saiu'); }
    }
  }
}
/** Vizinhança em ordem de distância, para mudar uma coisa de lugar o mínimo possível. */
const VOLTA = []; for (let b = -7; b <= 7; b++) for (let a = -7; a <= 7; a++) if (a || b) VOLTA.push([a, b]); VOLTA.sort((p, q) => Math.hypot(...p) - Math.hypot(...q) || p[1] - q[1] || p[0] - q[0]);
const PERTO = []; for (let b = -6; b <= 6; b++) for (let a = -6; a <= 6; a++) if (a || b) PERTO.push([a / 2, b / 2]); PERTO.sort((p, q) => Math.hypot(...p) - Math.hypot(...q) || p[1] - q[1] || p[0] - q[0]);
