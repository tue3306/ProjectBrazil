// Crises: dezesseis jeitos de uma região desandar por alguns dias. sim/colapso.js marca quando e onde; aqui a crise ganha aviso, efeito e marca no chão.
// Também é daqui a decadência: mato, lixo, tábua, cova e fumaça que aparecem conforme a pressão da região sobe.
// Quem pergunta: rede(x, z, r), umidade(x, z), preco(x, z), medo(x, z), mosquito(x, z), semLuz(x, z), ativaEm(x, z), boato(ser).
// Dados em data/balance/crises.json. Comando: CortarSirene { obj }.
import { Sistema } from './sistema.js';
import { Sorteio, mistura } from '../core/sementes.js';
import { limitar } from '../core/contas.js';
import { t, temTexto } from '../core/texto.js';
import { Palco, variacao } from './historia_cena.js';
import { CENAS_DE_CRISE, CENAS_DE_DECADENCIA } from './crises_cenas.js';
import { EFEITOS } from './crises_efeitos.js';
import { eixoDaVia } from './historia_terra.js';
import { perto, acharItem } from './infra_base.js';
import { PISO } from '../world/tabelas.js';

const CENAS = { ...CENAS_DE_CRISE, ...CENAS_DE_DECADENCIA }, NADA = Object.freeze({}), num = Number.isFinite, lista = (v, max) => (Array.isArray(v) ? v.slice(0, max) : []);
const RUA = new Set([PISO.asfalto, PISO.asfalto_velho, PISO.paralelepipedo, PISO.terra_vermelha, PISO.faixa_branca, PISO.faixa_amarela]);
const BARRO = new Set([PISO.terra, PISO.terra_vermelha]); const BEIRA = new Set([PISO.calcada, PISO.cimento, PISO.pedra_portuguesa]), VERDE = new Set([PISO.grama, PISO.grama_seca, PISO.mato_alto, PISO.terra, PISO.terra_vermelha]);

export class Crises extends Sistema {
  constructor(sim) { super(sim); this.palco = new Palco(sim); this.zerar(); }
  zerar() {
    /** Peças planejadas e ainda não montadas: { cena, x, z, crise?, tipo, degrau?, falhas }. */ this.fila = [];
    /** Quadras já planejadas: 'crise:sx,sz' ou 'd:sx,sz' → degrau. */ this.feitas = {};
    /** Coisa que continua acontecendo no lugar: { tipo: 'som'|'fumo'|'seco'|'sirene', x, z, crise, ... } */ this.pontos = [];
    /** Chão que volta a ser o que era quando a crise acaba: crise → [[x, z, altura, piso]]. */ this.chao = {};
    this.regiao = {}; this.quadras = []; this.t = 0; this.tPonto = 0; this.dito = {}; this.memoria = {}; this.vindos = {};
  }
  get B() { return this.sim.dados['balance/crises']; }
  get s() { return this.sim.sementes.para('crises'); }
  tipo(id) { return this.B.tipos[id] || NADA; }

  ligar() {
    const { eventos: e, comandos: c, interacoes } = this.sim;
    e.em('surto:sinal', ({ surto, sinal }) => this.#sinal(surto, sinal)); e.em('surto:comecou', ({ surto }) => this.#comecou(surto)); e.em('surto:fim', ({ surto }) => this.#acabou(surto));
    e.em('setor:entrou', ({ setor }) => this.quadras.push([setor.x0, setor.z0])); e.em('mundo:pronto', () => { this.#refazer(); this.#todas(); }); e.em('colapso:mudou', (d) => { this.#mudouFaixa(d); this.#todas(); });
    e.em('radio', ({ marca }) => { if (marca?.startsWith?.('crise:')) this.#saber(this.sim.colapso.surtos.find((s) => s.id === marca.slice(6))); });
    c.registrar('CortarSirene', { validar: (_, { obj }) => (!obj?.presa || !this.sim.mundo.objetos.has(obj.id) || !obj.ligado ? t('crises.motivo.ja_calou') : perto(this.sim, obj, 2.3) ? (this.#alicate() ? (this.sim.acoes.atual ? t('motivo.ocupado') : null) : t('crises.motivo.sem_alicate')) : t('motivo.longe')), executar: (_, { obj }) => { const { sim } = this; sim.acoes.comecar({ nome: t('crises.acao.cortando_sirene'), segundos: this.B.sirene.corta_s, pose: 'mexer', alvo: sim.mundo.centro(obj), aoFim: () => this.calarSirene(obj) }); } });
    interacoes.registrar((_, a) => (a.tipo === 'objeto' && a.obj.presa && a.obj.ligado ? [{ texto: t('crises.acao.cortar_sirene'), comando: 'CortarSirene', args: { obj: a.obj }, prioridade: 20 }] : null));
  }
  comecar() { this.#refazer(); }
  #alicate() { return acharItem(this.sim, (i, e) => e.includes('alicate') || i.tipo === 'alicate' || e.includes('machado') || e.includes('corta')); }

  // ---- o que cada região sente agora ----------------------------------------------------------------------------------------------
  /** Junta os efeitos das crises em curso por região. Refeito só quando uma começa ou acaba. */
  #refazer() {
    const m = this.sim.tempo.minutos; this.regiao = {}; for (const s of this.sim.colapso.surtos) { if (m < s.de || m >= s.ate || !s.comecou) continue; const T = this.tipo(s.tipo); this.regiao[s.regiao] = { s, turva: T.turva || 0, pressao: T.pressao ?? 1, umidade: T.umidade || 0, preco: T.preco || 1, medo: T.medo || 0, mosquito: T.mosquito || 0, luz: !T.apaga }; }
    this.tem = Object.keys(this.regiao).length > 0; this.sim.clima.local?.esquecer?.(); this.sim.energia.rede?.guarda?.clear?.();
  }
  #aqui(x, z) { return this.tem ? this.regiao[this.sim.colapso.regiaoEm(x, z)] || null : null; }
  /** Crise em curso naquele ponto: { id, tipo, ... } ou null. */
  ativaEm(x, z) { return this.#aqui(x, z)?.s || null; }
  ativa(id) { const s = this.sim.colapso.surtos.find((q) => q.id === id), m = this.sim.tempo.minutos; return !!s && m >= s.de - 1 && m < s.ate; }
  /** Encanamento da rua: crise e pressão da região sujam e enfraquecem a água. Muda e devolve r. */
  rede(x, z, r) {
    if (this.sim.acontecimentos.comeco?.semAgua(x, z)) { r.fase = 'baixa'; r.pressao = r.sobe = 0; return r; }
    const c = this.sim.colapso, q = this.#aqui(x, z); if (c?.pronto && r.pressao > 0) { const suja = c.efeito('agua_suja', x, z); if (suja > 0.02) { r.turva = Math.max(r.turva, suja * this.B.agua.turva_max); if (suja >= this.B.agua.suja_de && r.fase !== 'morro') r.fase = 'suja'; } }
    if (q && r.fase !== 'morro') { if (q.turva) { r.turva = Math.max(r.turva, q.turva); if (q.turva > 0.4) r.fase = r.fase === 'seca' ? 'seca' : 'suja'; } if (q.pressao < 1) { r.pressao *= q.pressao; r.sobe *= q.pressao; } } return r;
  }
  /** Quanto o ar fica mais molhado (ou mais seco, perto do sal derramado). */
  umidade(x, z) { let v = (this.#aqui(x, z)?.umidade || 0) - (this.sim.chefes?.seco(x, z) || 0); if (this.secos?.length) for (const p of this.secos) { const d = Math.hypot(p.x - x, p.z - z); if (d < p.raio) v -= this.B.sal.seca * (1 - d / p.raio); } return v; }
  preco(x, z) { const c = this.sim.colapso; return (c?.pronto ? c.efeito('preco', x, z) : 1) * (this.#aqui(x, z)?.preco || 1); }
  medo(x, z) { const c = this.sim.colapso; return limitar((c?.pronto ? c.efeito('medo_de_gente', x, z) : 0) + (this.#aqui(x, z)?.medo || 0), 0, 1); }
  mosquito(x, z) { return this.#aqui(x, z)?.mosquito || 0; }
  semLuz(x, z, m = null) { if (m !== null && m < this.sim.tempo.minutos) { const r = this.sim.colapso.regiaoEm(x, z); return this.sim.colapso.surtos.some((s) => s.regiao === r && s.comecou && m >= s.de && m < s.ate && !!this.tipo(s.tipo)?.apaga); } const q = this.#aqui(x, z); return !!q && !q.luz; }
  /** O que uma pessoa dali comenta quando perguntam das novidades. null se não sabe de nada. */
  boato(ser) {
    const c = this.sim.colapso, m = this.sim.tempo.minutos, r = c.regiaoEm(ser.x, ser.z), perto = new Set([r, ...c.vizinhas(r)]); const l = c.surtos.filter((s) => perto.has(s.regiao) && m >= s.avisa && m < s.ate && !(ser.crisesDitas || []).includes(s.id)); if (!l.length) return null; const s = l.at(-1); ser.crisesDitas = [...(ser.crisesDitas || []).slice(-6), s.id]; this.#saber(s); return variacao(`crises.${s.tipo}.gente`, this.s, this.valores(s));
  }
  valores(s) { const c = this.sim.colapso; return { regiao: t(this.sim.dados.regioes[s.regiao].nome), estado: c.comoSeDiz(s.regiao), dias: Math.max(1, Math.round((s.ate - s.de) / 1440)) }; }

  // ---- aviso, começo e fim ------------------------------------------------------------------------------------------------------------
  dentro(s) { const j = this.sim.jogador; return this.sim.colapso.regiaoEm(j.x, j.z) === s.regiao; }
  vizinho(s) { const j = this.sim.jogador, c = this.sim.colapso; return c.vizinhas(s.regiao).includes(c.regiaoEm(j.x, j.z)); }
  fala(s, qual, tom = 'medo') { const k = `crises.${s.tipo}.${qual}`; if (temTexto(k)) this.palco.frase(k, tom, this.valores(s)); }
  /** Três avisos: o rádio e o mapa; depois o céu, a gente e a primeira marca no chão; por fim o que se ouve de longe. */
  #sinal(s, n) {
    const T = this.tipo(s.tipo); if (!T.marcas) return; const E = EFEITOS[s.tipo] || NADA;
    if (n === 0) this.sim.radio.agendar({ estacao: T.radio || 'aberta', texto: variacao(`crises.${s.tipo}.radio`, this.s, this.valores(s)), ini: s.avisa, fim: s.ate, marca: `crise:${s.id}` });
    if (n === 1) { if (this.dentro(s)) { this.fala(s, 'sinal'); this.#saber(s); } this.#todas(); } if (n === 2 && (this.dentro(s) || this.vizinho(s))) this.fala(s, 'vem'); E.sinal?.(this, s, n);
  }
  #comecou(s) {
    const T = this.tipo(s.tipo); if (!T.marcas) return; this.#refazer(); this.memoria[s.regiao] = { ...(this.memoria[s.regiao] || {}), [s.tipo]: this.sim.tempo.dia };
    if (T.clima) this.sim.clima.forcar(T.clima.estado, T.clima.horas, this.sim.dados.regioes[s.regiao].macro); if (this.dentro(s)) { this.fala(s, 'comeca'); this.#saber(s); this.palco.cronica(`crises.${s.tipo}.cronica`, 0.35, this.valores(s)); } EFEITOS[s.tipo]?.comeca?.(this, s); this.#todas(); this.sim.eventos.emitir('crise:comecou', { id: s.id, tipo: s.tipo, regiao: s.regiao });
  }
  #acabou(s) {
    this.#refazer(); this.pontos = this.pontos.filter((p) => p.crise !== s.id || p.ate > this.sim.tempo.minutos + 1); this.#secos(); if (this.dentro(s)) this.fala(s, 'fim', 'mundo'); EFEITOS[s.tipo]?.fim?.(this, s); for (const p of this.fila) if (p.crise === s.id) p.resto = true; this.sim.eventos.emitir('crise:acabou', { id: s.id, tipo: s.tipo, regiao: s.regiao });
  }
  /** Fica anotado no mapa, com a data de quando se soube. */
  #saber(s) { if (!s || s.sabida) return; s.sabida = true; const [x, z] = this.sim.colapso.meio?.[s.regiao] || [this.sim.jogador.x, this.sim.jogador.z]; this.sim.mapa.anotar({ texto: t(`crises.${s.tipo}.nota`, { ...this.valores(s), dia: this.sim.tempo.dia }), x, z, k: 0, raio: 300, tipo: 'pista', marca: `crise:${s.id}` }); }
  #mudouFaixa({ regiao, faixa, antes }) { const j = this.sim.jogador; if (this.sim.colapso.regiaoEm(j.x, j.z) !== regiao) return; const F = ['quieto', 'tenso', 'perdido', 'tomado', 'engolido']; const pior = F.indexOf(faixa) > F.indexOf(antes); this.palco.frase(`crises.faixa.${pior ? faixa : 'melhora'}`, pior ? 'medo' : 'mundo', { regiao: t(this.sim.dados.regioes[regiao].nome) }); }

  // ---- planejar uma quadra ------------------------------------------------------------------------------------------------------------
  #todas() { for (const s of this.sim.mundo.setores.values()) this.quadras.push([s.x0, s.z0]); }
  /** Um ponto da quadra que sirva: 'rua' (no eixo), 'beira' (calçada ou canto), 'verde', 'casa' (perto de prédio), 'trilho', 'mar'. */
  #ponto(s, x0, z0, onde) {
    const { sim, palco: p } = this, m = sim.mundo; for (let i = 0; i < 22; i++) { const x = x0 + s.inteiro(3, 124) + 0.5, z = z0 + s.inteiro(3, 124) + 0.5; if (!m.pronto(x, z) || m.comodo(x, z, 0) || m.coberto(x, z, 0) || sim.aeroporto?.pavimento(x, z)) continue; const q = m.piso(x, z, 0);
      if (onde === 'rua') { if (!RUA.has(q)) continue; const e = eixoDaVia(sim, x, z, 14, (_, v) => v.tipo !== 'trilho'); const na = e && Math.hypot(e.x - x, e.z - z) <= e.meia + 0.5; if (!na && BARRO.has(q)) continue; if (p.livre(x, z)) return { x, z, ...(na ? { dx: e.dx, dz: e.dz } : this.#rumo(x, z)) }; continue; }
      if (onde === 'trilho') { const e = eixoDaVia(sim, x, z, 60, (_, v) => v.tipo === 'trilho'); return e && sim.cordao?.serve(e.x, e.z) !== false && e.x >= x0 && e.x < x0 + 128 && e.z >= z0 && e.z < z0 + 128 ? { x: e.x, z: e.z, dx: e.dx, dz: e.dz } : null; } if (onde === 'mar') { if (AGUAS.has(q) || !(m.altura(x, z, 0) < this.B.ressaca.ate_m) || !p.livre(x, z)) continue; return { x, z, dx: 0, dz: 1 }; }
      if (onde === 'verde' ? !VERDE.has(q) : onde === 'beira' ? !(BEIRA.has(q) || VERDE.has(q)) : false) continue; if (!p.livre(x, z)) continue; if (onde === 'casa' && !p.predios(0, 9, null, { x, z }).length) continue; if (onde === 'beira') { const r = this.#rumo(x, z); return { x, z, dx: r.dz, dz: r.dx }; } return { x, z, dx: 0, dz: 1 }; } return null;
  }
  /** Para que lado corre uma rua de bairro, que não tem traçado próprio: conta o calçamento nos dois sentidos. */
  #rumo(x, z) { const m = this.sim.mundo, conta = (a, b) => { let n = 0; for (let i = -9; i <= 9; i++) if (RUA.has(m.piso(x + a * i, z + b * i, 0))) n++; return n; }; return conta(1, 0) > conta(0, 1) ? { dx: 1, dz: 0 } : { dx: 0, dz: 1 }; }
  #plano(s, x0, z0, l, base) { for (const [cena, quantos, onde = 'rua'] of l) { let n = Math.floor(quantos); if (s.chance(quantos - n)) n++; for (let i = 0; i < n; i++) { const q = CENAS[cena] && this.#ponto(s, x0, z0, onde); if (q) this.fila.push({ cena, ...q, semente: s.inteiro(1, 1e9), falhas: 0, ...base }); } } }
  /** Crise em curso ou já passada deixa marca nas quadras da região; depois vem o desgaste do tempo. */
  #quadra([x0, z0]) {
    const { sim } = this, c = sim.colapso, m = sim.tempo.minutos; if (!c.pronto || !sim.mundo.pronto(x0 + 64, z0 + 64)) return; const r = c.regiaoEm(x0 + 64, z0 + 64); if (!r || r === 'agua') return; const id = `${x0 / 128},${z0 / 128}`;
    for (const s of c.surtos) {
      if (s.regiao !== r) continue; const T = this.tipo(s.tipo); if (!T.marcas) continue; const f = (qual) => new Sorteio(mistura(sim.semente, 'crise', s.id, x0, z0, qual)), base = { crise: s.id, tipo: s.tipo };
      if (s.avisos >= 2 && m < s.ate && !this.feitas[`a${s.id}:${id}`]) { this.feitas[`a${s.id}:${id}`] = 1; this.#plano(f('antes'), x0, z0, T.antes || [], { ...base, passa: true }); }
      if (!s.comecou || this.feitas[`${s.id}:${id}`]) continue; this.feitas[`${s.id}:${id}`] = 1; const acabou = m >= s.ate, peso = acabou ? this.B.sobra * Math.max(0, 1 - (m - s.ate) / (this.B.sobra_dias * 1440)) : 0.7 + s.forca * 2; if (peso > 0.05) this.#plano(f('marca'), x0, z0, T.marcas.map(([a, q, o]) => [a, q * peso, o]), { ...base, passa: true });
    }
    this.#decair(r, x0, z0, id);
  }
  /** Decadência por degraus: cada quadra guarda até onde já foi, e só recebe a diferença. */
  #decair(r, x0, z0, id) {
    const { sim } = this, D = this.B.decadencia, v = sim.colapso.efeitoDe('decadencia', r), quer = Math.floor(limitar(v, 0, 1) * D.degraus), antes = this.feitas[`d:${id}`] || 0; if (quer <= antes || sim.opcoes.ameaca_crescente === 0) return; const cheia = limitar(this.#densidade(x0, z0), 0.25, 1);
    for (let g = antes + 1; g <= quer; g++) { const s = new Sorteio(mistura(sim.semente, 'decai', x0, z0, g)); const faixa = g <= D.degraus * 0.3 ? 1 : g <= D.degraus * 0.55 ? 2 : g <= D.degraus * 0.8 ? 3 : 4; this.#plano(s, x0, z0, D.faixas[faixa - 1].map(([a, q, o]) => [a, (q * cheia) / D.divide, o]), { tipo: 'decadencia', degrau: faixa }); } this.feitas[`d:${id}`] = quer;
  }
  /** Rua com prédio desaba mais à vista que mato fechado. */
  #densidade(x0, z0) { const s = this.sim.mundo.setor(x0 + 1, z0 + 1); return s ? Math.min(1, 0.3 + s.predios.length / 14) : 0.3; }

  // ---- montar, fora de vista ----------------------------------------------------------------------------------------------------------
  /** Ferramentas da peça que está sendo montada. */
  #ctx(q) {
    const self = this, p = this.palco, marca = (d) => (d.crise ? { crise: d.crise, ...(d.passa ? { passa: true } : {}) } : {}); return { sim: this.sim, p, m: this.sim.mundo, s: new Sorteio(q.semente || 1), marca, por: (tipo, x, z, extra = {}) => p.por(tipo, x, z, 0, 0, { ...extra }), ativa: (d) => !!d.crise && !d.resto && self.ativa(d.crise),
      lembrarChao: (d, l) => { (self.chao[d.crise] ??= []).push(...l); }, fonte: (d, tipo, alcance, cada) => self.pontos.push({ tipo: 'som', som: tipo, x: d.x, z: d.z, alcance, cada, crise: d.crise }), fumo: (d, forca, dura = 0) => self.pontos.push({ tipo: 'fumo', x: d.x, z: d.z, forca, crise: d.crise, ...(dura ? { ate: Math.floor(self.sim.tempo.minutos) + dura } : {}) }),
      seco: (d, raio) => { self.pontos.push({ tipo: 'seco', x: d.x, z: d.z, raio, crise: d.crise }); self.#secos(); }, guardarSirene: (d, o) => self.pontos.push({ tipo: 'sirene', x: o.x + 0.5, z: o.z + 0.5, obj: o.id, crise: d.crise }), gente: (d, n, x, z) => self.trazer(n, x, z) };
  }
  #secos() { this.secos = this.pontos.filter((p) => p.tipo === 'seco'); this.sim.clima.local?.esquecer?.(); }
  /** Quem já vivia morto noutro quarteirão chega para cá. Devolve quantos vieram. */
  trazer(n, x, z) { const P = this.sim.populacao; if (!P.gerado || P.semGente(x, z)) return 0; const para = P.bloco(x, z), bx = Math.floor(x / 32), bz = Math.floor(z / 32); let veio = 0; for (let r = 3; r <= 14 && veio < n; r++) for (let i = 0; i < 6 && veio < n; i++) { const a = this.s.n() * Math.PI * 2, de = P.bloco((bx + Math.sin(a) * r) * 32, (bz + Math.cos(a) * r) * 32); if (de >= 0 && de !== para && !P.montados.has(de)) veio += P.mover(de, para, Math.min(4, n - veio), { x, z, k: 0 }); } return veio; }
  #montar() {
    const { sim, palco: p } = this, j = sim.jogador; let feitas = 0; for (let i = 0; i < this.fila.length && feitas < this.B.por_vez; i++) { const q = this.fila[i], d = Math.hypot(q.x - j.x, q.z - j.z); if (d > 260 || !sim.mundo.pronto(q.x, q.z)) continue; if (!j.dormindo && (d < 24 || (d < 66 && !p.areaEscondida(q.x - 4, q.z - 4, 8, 8, 0, 24)))) continue; feitas++; this.fila.splice(i--, 1); const f = CENAS[q.cena]; if (!f || (q.resto && SO_NA_HORA.has(q.cena))) continue; if (!f(this.#ctx(q), q) && ++q.falhas < 2) { const o = this.#ponto(new Sorteio((q.semente || 1) + q.falhas), Math.floor(q.x / 128) * 128, Math.floor(q.z / 128) * 128, 'rua'); if (o) this.fila.push({ ...q, ...o }); } }
    if (this.fila.length > 700) this.fila.splice(0, this.fila.length - 700);
  }
  /** Água que baixou, sirene que calou: o que era só da crise some quando ninguém olha, e o chão volta. */
  #recolher() {
    const { sim, palco: p } = this, m = sim.mundo, j = sim.jogador; for (const id of Object.keys(this.chao)) { if (this.ativa(id)) continue; const l = this.chao[id]; let n = 0; for (let i = l.length - 1; i >= 0 && n < 90; i--) { const [x, z, y, piso] = l[i]; if (!m.pronto(x, z) || (!j.dormindo && Math.hypot(x - j.x, z - j.z) < 60 && !p.escondido(x, z, 0, 18))) continue; const agora = m.piso(x, z, 0), seca = agora === PISO.agua_rasa; m.mudarCelula(x, z, 0, { altura: y, piso: seca && (x * 7 + z * 13) % 5 === 0 ? PISO.lama : piso }); l.splice(i, 1); n++; } if (!l.length) delete this.chao[id]; }
    for (const o of m.objetosPerto(j.x, j.z, 110, 0)) if (o.passa && o.crise && !this.ativa(o.crise) && !this.#avisando(o.crise) && (j.dormindo || p.escondido(o.x, o.z, 0, 24))) m.tirar(o);
  }
  #avisando(id) { const s = this.sim.colapso.surtos.find((q) => q.id === id); return !!s && this.sim.tempo.minutos < s.ate; }

  // ---- o que continua acontecendo no lugar --------------------------------------------------------------------------------------
  calarSirene(obj) {
    const { sim } = this, s = sim.colapso.surtos.find((q) => q.id === obj.presa), c = sim.mundo.centro(obj); sim.mundo.mudar(obj, { ligado: false, presa: undefined }); this.pontos = this.pontos.filter((p) => p.obj !== obj.id); this.palco.frase('crises.sirene_presa.calou', 'mundo', null, { sempre: true }); sim.mente.aliviar({ panico: 0.2, estresse: 0.15 }); sim.eventos.emitir('historia:ajudou', { nome: '', como: 'sirene' }); this.palco.cronica('crises.sirene_presa.cronica_calou', 0.4); if (s && this.ativa(s.id) && !this.pontos.some((p) => p.tipo === 'sirene' && p.crise === s.id)) { s.ate = Math.floor(sim.tempo.minutos) + 1; } sim.som.emitir({ tipo: 'golpe', x: c.x, z: c.z, k: 0, fonte: sim.jogador, alcance: 8 });
  }
  #acontece(dt) {
    const { sim } = this, j = sim.jogador, m = sim.tempo.minutos, seg = sim.segundos; for (let i = this.pontos.length - 1; i >= 0; i--) {
      const q = this.pontos[i]; if (q.ate && m > q.ate) { this.pontos.splice(i, 1); continue; } const d = Math.hypot(q.x - j.x, q.z - j.z); if (d > 340) continue;
      if (q.tipo === 'fumo') { if (d < 150) sim.eventos.emitir('fumaca', { x: q.x + this.s.entre(-0.6, 0.6), z: q.z + this.s.entre(-0.6, 0.6), k: 0, qtd: 0.6 * q.forca }); }
      else if (q.tipo === 'som') { if (seg >= (q.em || 0) && d < q.alcance * 1.3) { q.em = seg + q.cada; this.palco.som(q.som, q.x, q.z, 0, q.alcance); } }
      else if (q.tipo === 'sirene' && seg >= (q.em || 0)) { q.em = seg + this.B.sirene.cada_s; const o = sim.mundo.pronto(q.x, q.z) ? sim.mundo.objetos.get(q.obj) : true; if (o && (o === true || o.ligado)) this.palco.som('sirene', q.x, q.z, 0, this.B.sirene.alcance_m); }
    }
  }

  // ---- relógio ------------------------------------------------------------------------------------------------------------------------
  passo(dt) {
    if ((this.tPonto -= dt) <= 0) { this.tPonto = 0.4; if (this.pontos.length) this.#acontece(0.4); } if ((this.t -= dt) > 0) return; this.t = 0.5; let n = 0; while (this.quadras.length && n++ < 2) this.#quadra(this.quadras.shift()); if (this.fila.length) this.#montar();
    if (this.tem) { const j = this.sim.jogador, s = this.ativaEm(j.x, j.z); if (s) EFEITOS[s.tipo]?.passo?.(this, s, 0.5); }
  }
  minuto(m) { if (m % 5 === 0) this.#recolher(); if (this.tem) { const j = this.sim.jogador, s = this.ativaEm(j.x, j.z); if (s && this.dito[s.id] === undefined) { this.dito[s.id] = 1; if (m > s.de + 30) { this.fala(s, 'comeca'); this.#saber(s); } } if (s) EFEITOS[s.tipo]?.minuto?.(this, s, m); } }
  hora() { this.#refazer(); const j = this.sim.jogador, s = this.ativaEm(j.x, j.z); if (s && j.vivo) EFEITOS[s.tipo]?.hora?.(this, s, Math.floor(this.sim.tempo.hora)); }
  /** Uma vez por dia as quadras em volta são conferidas de novo: o que piorou ganha mais uma camada. */
  dia() { this.#todas(); }

  salvar() { return { fila: this.fila, feitas: this.feitas, pontos: this.pontos.map(({ em, ...p }) => p), chao: this.chao, dito: this.dito, memoria: this.memoria, vindos: this.vindos }; }
  carregar(d) {
    this.zerar(); if (!d || typeof d !== 'object') return; const ponto = (q) => q && num(q.x) && num(q.z); this.fila = lista(d.fila, 700).filter((q) => ponto(q) && CENAS[q.cena]); this.pontos = lista(d.pontos, 300).filter((q) => ponto(q) && ['som', 'fumo', 'seco', 'sirene'].includes(q.tipo)); for (const c of ['feitas', 'dito', 'vindos']) for (const [k, v] of Object.entries(d[c] && typeof d[c] === 'object' ? d[c] : {})) if (num(v)) this[c][k] = v;
    for (const [k, l] of Object.entries(d.chao && typeof d.chao === 'object' ? d.chao : {})) { const b = lista(l, 4000).filter((q) => Array.isArray(q) && q.length === 4 && q.every(num)); if (b.length) this.chao[k] = b; } this.memoria = d.memoria && typeof d.memoria === 'object' ? d.memoria : {}; this.secos = this.pontos.filter((p) => p.tipo === 'seco');
  }
}
const AGUAS = new Set([PISO.agua_rasa, PISO.agua_funda]);
/** Peça que só faz sentido com a crise acontecendo. */
const SO_NA_HORA = new Set(['sirene', 'velas', 'mar_na_rua', 'jorro', 'poca_fina', 'aviso', 'barranco', 'doentes']);
