// O que acontece sem ninguém pedir: sorteia pelo que o mundo oferece, espaça, não repete, e deixa consequência que fica.
// Regras: nada nasce à vista; evento tenso não vem em cima de briga; o diretor nunca cria serenado, só chama os que já existem.
// Dados em data/eventos.json; miolo de cada um em historia_eventos_*.js; o que é montado no chão em historia_cenas.js.
// Comandos daqui: CalarAlarme { veiculo }, AtenderTelefone { obj }, FalarNaPorta { obj, modo: 'quem'|'ouvir'|'embora' }, PassarPelaFresta { obj, item }, BaterPanela { obj },
//   LerBilhete { obj | item }, LerRastro { obj }, AbrirPassagem { obj }.
import { Sistema } from './sistema.js';
import { t, temTexto, frases } from '../core/texto.js';
import { limitar } from '../core/contas.js';
import { LARGURA, ALTURA_MAPA } from '../world/tabelas.js';
import { Palco, variacao, fixo } from './historia_cena.js';
import { perto, acharItem } from './infra_base.js';
import { RUA } from './historia_eventos_rua.js';
import { CEU, lugarDeEncosta } from './historia_eventos_ceu.js';
import { PORTA, DEPOIS, serve, dizer } from './historia_eventos_porta.js';
import { GENTE, DEPOIS_GENTE, ligarGente, opcoesGente, abriuMala, conversaDeCena } from './historia_eventos_gente.js';
import { Comeco } from './historia_comeco.js';
import { CENAS as DO_MUNDO } from './historia_cenas.js';
import { ACHADOS } from './historia_achados.js';
import { VIVOS, DEPOIS_VIVOS, ligarVivos } from './vivos.js';
import { eixoDaVia, emObra, novaBarreira, cavarBarreira } from './historia_terra.js';

const FEITOS = { ...RUA, ...CEU, ...PORTA, ...GENTE, ...VIVOS }, MARCADOS = { ...DEPOIS, ...DEPOIS_GENTE, ...DEPOIS_VIVOS }, CENAS = { ...DO_MUNDO, ...ACHADOS };
const PANELA = ['superquadras', 'cidade_satelite', 'sol_da_chapada', 'suburbio', 'centro_porto', 'orla', 'morro_da_alvorada'];
const lista = (v, max = 400) => (Array.isArray(v) ? v.slice(0, max) : []);
const objeto = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const ehNumero = Number.isFinite;

export class Acontecimentos extends Sistema {
  constructor(sim) { super(sim); this.palco = new Palco(sim); this.comeco = new Comeco(this); this.zerar(); }
  zerar() { this.comeco.zerar(); this.gotas = []; this.gota = null; this.proximo = null; this.ativos = []; this.vezes = {}; this.ultima = {}; this.anterior = null; this.barreiras = []; this.cenas = []; this.depois = []; this.vigias = []; this.historico = []; this.ditas = {}; this.fatos = {}; this.gente = []; this.usados = []; this.n = 0; this.epoca = null; this.epocas = []; this.panela = { dia: 0, n: 0, ate: 0, bati: 0 }; this.medoEm = -1e9; this.apertoEm = -1e9; this.tCena = 0; this.tVigia = 0; this.casaEm = -1; this.casaI = null; }
  get eq() { return this.sim.dados['balance/historia'].eventos; }
  get s() { return this.palco.s; }
  /** Multiplicador da opção de mundo: 0 desliga os acontecimentos sorteados. */
  get ritmo() { const v = Number(this.sim.opcoes.eventos ?? 1); return ehNumero(v) ? limitar(v, 0, 5) : 1; }
  /** O helicóptero que está no ar agora, para desenhar: { x, y, z, ang, farol, fx, fz } ou null. */
  get noCeu() { const a = this.ativos.find((q) => q.alto !== undefined && q.tipo.startsWith('heli')); if (!a) return null; const m = this.sim.mundo, chao = m.pronto(a.x, a.z) ? m.altura(a.x, a.z, 0) || 0 : this.sim.jogador.y; return { x: a.x, y: chao + a.alto, z: a.z, ang: a.ang, farol: !!a.farol, fx: a.fx, fz: a.fz, tipo: a.tipo }; }

  ligar() {
    const s = this.sim, e = s.eventos; e.em('ameaca', () => { this.medoEm = s.tempo.minutos; }); e.em('setor:entrou', () => { this.tCena = 0; }); e.em('objeto:mudou', ({ obj, campos }) => { if (campos.aberta && this.ativos.length) { const a = this.ativos.find((q) => q.tipo === 'ferido' && q.porta === obj.id && q.est === 'vivo'); if (a) this.portaAbriu(a, obj); } });
    e.em('radio', ({ marca }) => { if (marca) this.ouviuRadio(marca); }); e.em('jogador:nasceu', () => { this.casaEm = -1; }); this.#comandos(); ligarGente(this); ligarVivos(this); this.comeco.ligar(); s.interacoes.registrar((_, a) => this.#opcoes(a)); s.interacoes.registrar((_, a) => opcoesGente(this, a));
  }
  comecar() { const m = this.sim.tempo.minutos; this.proximo = m + this.s.entre(...this.eq.primeiro_h) * 60 / Math.max(0.2, this.ritmo || 1); this.epocas = this.#ordemDasEpocas(); }

  // ---- ajudas para os eventos -------------------------------------------------------------------------------------
  eixo(x, z, max, aceita) { return eixoDaVia(this.sim, x, z, max, aceita); }
  casaId() { const m = this.sim.tempo.minutos; if (this.casaEm !== m) { this.casaEm = m; this.casaI = this.sim.mapa.seguros()[0]?.id ?? null; } return this.casaI; }
  /** Prédio que já serviu a uma cena não serve de novo. */
  usar(id) { this.usados.push(id); if (this.usados.length > 300) this.usados.shift(); } usado(id) { return this.usados.includes(id); }
  fato(id, n = 1) { this.fatos[id] = (this.fatos[id] || 0) + n; return this.fatos[id]; }
  ajudou(nome, como) { if (this.gente.some((g) => g.nome === nome && g.como === como)) return; this.gente.push({ nome, como, dia: this.sim.tempo.dia }); this.fato('ajudas'); this.sim.eventos.emitir('historia:ajudou', { nome, como }); }
  /** Cena para montar quando der: { tipo, x, z, ... } */
  cena(c) { const n = { id: `c${++this.n}`, falhas: 0, ...c }; this.cenas.push(n); this.tCena = 0; return n; }
  marcar(em, acao, d = {}) { this.depois.push({ em, acao, d }); }
  /** Frase guardada para quando a pessoa chegar a um ponto ou entrar num prédio. */
  vigiar(v) { this.vigias.push(v); if (this.vigias.length > 60) this.vigias.shift(); }
  /** O que a pessoa deixou no chão em volta de casa e leva até a porta: lixo e sangue. Quem limpa não deixa caminho. */
  trilhaDaCasa() { const p = this.palco.casa(), q = this.eq.trilha, I = this.sim.dados.itens; if (!p) return []; const x = (p.x0 + p.x1) / 2, z = (p.z0 + p.z1) / 2; return this.sim.mundo.objetosPerto(x, z, q.perto_m, 0).filter((o) => (o.meu && o.tipo === 'poca_sangue') || (o.tipo === 'item_chao' && o.item && (I[o.item.tipo]?.etiquetas.includes('lixo') || I[o.item.tipo]?.etiquetas.includes('vazio')) && !this.sim.mundo.comodo(o.x, o.z, o.k))); }
  /** Sangrando, a pessoa deixa gota de tempos em tempos. Fica no chão até alguém limpar ou até haver gotas demais. */
  #gotejar(j) { const q = this.eq.trilha; if (this.sim.saude.sangrando() < 0.05 || j.veiculo) return; const g = this.gota; if (g && Math.hypot(g.x - j.x, g.z - j.z) < q.gota_m) return; this.gota = { x: j.x, z: j.z }; if (!this.palco.livre(j.x, j.z, j.k)) return; const o = this.sim.mundo.por({ tipo: 'poca_sangue', x: Math.floor(j.x), z: Math.floor(j.z), k: j.k, r: 0, meu: true }); this.gotas.push(o.id); if (this.gotas.length > q.max) { const v = this.sim.mundo.objetos.get(this.gotas.shift()); if (v) this.sim.mundo.tirar(v); } }
  /** Gente que vira na frente da história. Aceita ser do sistema de gente ou só os dados. */
  virar(g) { const S = this.sim.serenados, N = this.sim.npcs; if (this.sim.opcoes.populacao === 0) return null; const s = S.converter({ ...g, x: g.x, z: g.z, k: g.k ?? 0 }, { minutos: 0 }); if (g.id && N.porId(g.id) === g) { if (typeof N.tirar === 'function') N.tirar(g); else g.vivo = false; } return s; }
  /** Quanto a encosta está pesada de chuva, 0..1+. */
  riscoDeEncosta(x) { const c = this.sim.clima; return typeof c.chuvaGuardada === 'function' ? c.chuvaGuardada(x).risco || 0 : 0; }
  /** Terra que desce: fecha a via mais perto (ou o beco) e avisa o mapa. Devolve a barreira ou null. */
  deslizar({ x, z, comSirene = false, forca }) {
    const e = this.eixo(x, z, 30, (id, v) => !emObra(this.sim, id, x, z)) || { id: null, nome: null, x, z, dx: 1, dz: 0, meia: 2.5 }; const s = this.s, id = `b${++this.n}`; const b = novaBarreira(this.sim, id, e, forca ?? s.entre(0.35, 1), { bairro: this.sim.mapa.bairro(e.x, e.z).nome, sirene: comSirene, tipo: 'deslizamento' }); if (this.barreiras.some((q) => !q.aberta && Math.hypot(q.x - b.x, q.z - b.z) < 60)) return null; if (!b.via) b.via = b.bairro; this.barreiras.push(b); this.cena({ tipo: 'barreira', x: b.x, z: b.z, b: id });
    this.palco.som('explosao', b.x, b.z, 0, 170); if (this.palco.ouve(b.x, b.z, 260)) this.palco.frase('historia.ev.deslizamento.ouve', 'medo'); this.sim.eventos.emitir('deslizamento', { x: b.x, z: b.z, id }); this.fato('deslizamentos'); return b;
  }

  // ---- diretor ----------------------------------------------------------------------------------------------------
  /** Este evento cabe agora? (sem olhar o lugar: isso é com o próprio evento) */
  cabe(id, e, m = this.sim.tempo.minutos) {
    const { sim } = this, j = sim.jogador, dia = sim.tempo.dia, h = (m % 1440) / 60; if (e.tom === 'tensa' && !this.folga(m)) return false; if ((e.dia_min && dia < e.dia_min) || (e.dia_max && dia > e.dia_max) || (e.vezes && (this.vezes[id] || 0) >= e.vezes) || id === this.anterior) return false; if (m - (this.ultima[id] ?? -1e9) < (e.descanso * 1440) / Math.max(1, this.ritmo) || this.ativos.some((a) => a.tipo === id)) return false;
    if (e.horas && !(e.horas[0] <= e.horas[1] ? h >= e.horas[0] && h < e.horas[1] : h >= e.horas[0] || h < e.horas[1])) return false; if (e.regioes && !e.regioes.includes(sim.mapa.regiaoEm(j.x, j.z))) return false; if (e.macros && !e.macros.includes(sim.clima.macro(j.x))) return false; const dentro = !!sim.mundo.comodo(j.x, j.z, j.k); if (e.dentro && !dentro) return false;
    const c = sim.clima.agora(j.x, j.z); if ((e.chuva_min !== undefined && !(c.chuva >= e.chuva_min)) || (e.chuva_max !== undefined && c.chuva > e.chuva_max) || (e.vento_min !== undefined && !(c.vento.forca >= e.vento_min)) || (e.umidade_min !== undefined && c.umidade < e.umidade_min) || (e.umidade_max !== undefined && c.umidade > e.umidade_max)) return false;
    if (e.casa) { const l = sim.mapa.seguros()[0]; if (!l) return false; const d = Math.hypot(l.x - j.x, l.z - j.z); if ((e.longe && d < e.longe) || d > 170) return false; } if (e.radio && !sim.dados.radio.aberta) return false; return true;
  }
  /** Nos primeiros dias, uma desgraça por vez: evento tenso, horda e matilha esperam a anterior esfriar. */
  folga(m = this.sim.tempo.minutos) { const C = this.eq.calma; return this.sim.tempo.dia > C.ate_dia || m - this.apertoEm >= C.folga_h * 60; }
  peso(id, e) { let p = e.peso * this.eq.novidade ** (this.vezes[id] || 0); const ant = this.sim.dados.eventos[this.anterior]; if (ant && ant.tom === 'tensa' && e.tom === 'tensa') p *= this.eq.folga_apos_tensa; const q = this.epoca && this.sim.dados['balance/historia'].epocas[this.epoca.id]; return p * (q?.pesos?.[id] ?? 1); }
  /** Começa um evento agora, sem passar pelo sorteio. Devolve o evento ou null. */
  comecarEvento(id, dados) {
    const e = this.sim.dados.eventos[id], f = FEITOS[id]; if (!e || !f) return null; const m = this.sim.tempo.minutos; const a = { id: `e${++this.n}`, tipo: id, ini: m, fim: m + Math.max(1, Math.round(this.s.entre(...e.dura))), ...dados }; if (!dados && f.pode && !f.pode(this, e)) return null; if (f.comeca(this, a, e) === false) return null;
    this.ativos.push(a); this.vezes[id] = (this.vezes[id] || 0) + 1; this.ultima[id] = m; this.anterior = id; if (e.tom === 'tensa') this.apertoEm = m; this.historico.push({ dia: this.sim.tempo.dia, m, tipo: id }); if (this.historico.length > 400) this.historico.shift(); this.sim.eventos.emitir('acontecimento', { tipo: id, id: a.id, x: a.x, z: a.z }); return a;
  }
  sortear() {
    const pesos = {}; let ha = false; for (const [id, e] of Object.entries(this.sim.dados.eventos)) if (FEITOS[id] && this.cabe(id, e)) { pesos[id] = this.peso(id, e); ha = true; } for (let i = 0; i < 6 && ha; i++) { const id = this.s.porPeso(pesos); if (!id) return null; const a = this.comecarEvento(id); if (a) return a; delete pesos[id]; ha = Object.keys(pesos).length > 0; } return null;
  }
  /** Alguém levantou a tampa de um porta-malas que tinha dono. true = a história cuidou do que saiu. */
  abriuMala(v) { return abriuMala(this, v); }
  /** Conversa de quem tem uma cena só sua (s.cena). */
  conversaDeCena(cv, s) { conversaDeCena(this, cv, s); }
  /** O momento aceita mais uma coisa? */
  calmo(m) { const j = this.sim.jogador; return j.vivo && this.sim.cordao?.serve(j.x, j.z) !== false && this.ativos.length < this.eq.ao_mesmo_tempo && m - this.medoEm >= this.eq.luta_min && this.sim.populacao.tensao <= this.eq.tensao_max; }

  passo(dt) {
    this.comeco.passo(dt); for (let i = 0; i < this.ativos.length; i++) { const a = this.ativos[i]; FEITOS[a.tipo].passo?.(this, a, dt); if (a.fim === 0) this.#acabar(i--, a); } if ((this.tCena -= dt) <= 0) { this.tCena = 3; if (this.cenas.length) this.montarCenas(); } if ((this.tVigia -= dt) <= 0) { this.tVigia = 0.5; if (this.sim.jogador.vivo) this.#gotejar(this.sim.jogador); if (this.vigias.length) this.#olharVigias(); }
  }
  #acabar(i, a) { this.ativos.splice(i, 1); FEITOS[a.tipo].fim?.(this, a); this.sim.eventos.emitir('acontecimento:fim', { tipo: a.tipo, id: a.id }); }
  /** Chuva lava pegada que ficou ao relento. */
  #lavar() { const j = this.sim.jogador, w = this.sim.mundo; if ((this.sim.clima.agora(j.x, j.z).chuva || 0) < 0.3) return; for (const o of w.objetosPerto(j.x, j.z, 45, 0)) if (o.tipo === 'pegadas' && !w.coberto(o.x, o.z, o.k) && this.palco.s.chance(0.2)) w.tirar(o); }
  minuto(m) {
    if (m % 3 === 0) this.#lavar(); this.comeco.minuto(m);
    for (let i = 0; i < this.ativos.length; i++) { const a = this.ativos[i], f = FEITOS[a.tipo]; f.minuto?.(this, a, m); if (m >= a.fim) this.#acabar(i--, a); }
    for (let i = 0; i < this.depois.length; i++) { const d = this.depois[i]; if (m >= d.em && (MARCADOS[d.acao]?.(this, d.d) ?? true)) this.depois.splice(i--, 1); } this.#panelas(m);
    if (this.ritmo <= 0) return; this.proximo ??= m + this.s.entre(...this.eq.primeiro_h) * 60; if (m < this.proximo) return; const ok = this.calmo(m) && (!this.sim.jogador.dormindo || this.s.chance(0.5)) && this.sortear(); this.proximo = m + (ok ? (this.s.entre(...this.eq.intervalo_h) * 60) / this.ritmo : this.s.entre(...this.eq.tenta_de_novo_min));
  }
  dia() { this.#encostas(); this.#virarEpoca(); }

  // ---- cenas e frases de chegada ----------------------------------------------------------------------------------
  montarCenas() {
    const j = this.sim.jogador, w = this.sim.mundo; for (let i = 0; i < this.cenas.length; i++) { const c = this.cenas[i], T = CENAS[c.tipo]; if (!T) { this.cenas.splice(i--, 1); continue; } if (Math.hypot(c.x - j.x, c.z - j.z) > 330) continue; const r = T.raio; let ok = true; for (const [a, b] of [[0, 0], [-r, -r], [r, -r], [-r, r], [r, r]]) if (!w.pronto(limitar(c.x + a, 0, LARGURA - 1), limitar(c.z + b, 0, ALTURA_MAPA - 1))) ok = false; if (!ok) continue; const min = T.min ?? Math.max(16, r + 6); if (!j.dormindo && !T.confere && (!this.palco.escondido(c.x, c.z, 0, min) || !this.palco.areaEscondida(c.x - r * 0.6, c.z - r * 0.6, r * 1.2, r * 1.2, 0, Math.min(min, 14)))) continue;
      if (T.monta(this, c)) { this.cenas.splice(i--, 1); this.sim.eventos.emitir('cena:montada', { tipo: c.tipo, x: c.x, z: c.z }); } else if (++c.falhas > 12 && !c.firme) this.cenas.splice(i--, 1); }
  }
  #olharVigias() { const j = this.sim.jogador; if (!j.vivo || j.dormindo) return; const pr = this.sim.mundo.predio(j.x, j.z, j.k)?.id; for (let i = 0; i < this.vigias.length; i++) { const v = this.vigias[i]; if (v.pr !== undefined ? v.pr !== pr : j.k !== v.k || Math.hypot(v.x - j.x, v.z - j.z) > v.r) continue; this.vigias.splice(i, 1); this.palco.frase(v.frase || `historia.ev.${v.tipo}.acha`); return; } }

  // ---- encosta: risco diário nas estradas da serra e no morro, com ou sem alguém por perto ---------------------------
  #encostas() {
    const { sim } = this, q = this.eq.encosta, s = fixo(sim, 'encosta', sim.tempo.dia); for (const [regiao, vias, x0] of [['serra', ['rodovia', 'estrada_velha'], 2900], ['morro', null, 4348]]) {
      const risco = this.riscoDeEncosta(x0); if (risco < q.risco_min || !s.chance(limitar((risco - q.risco_min) * q.por_dia, 0, 0.9))) continue; if (this.barreiras.filter((b) => !b.aberta && b.lugar === regiao).length >= q.max) continue; let p = null;
      if (vias) { const v = sim.dados.vias[s.chance(0.75) ? vias[0] : vias[1]] || sim.dados.vias[vias[0]]; for (let i = 0; i < 40 && !p; i++) { const n = s.inteiro(1, v.pontos.length - 1), [ax, az] = v.pontos[n - 1], [bx, bz] = v.pontos[n], u = s.n(), x = ax + (bx - ax) * u, z = az + (bz - az) * u; if (sim.clima.macro(x, z) === 'serra' && !emObra(sim, 'rodovia', x, z) && !emObra(sim, 'estrada_velha', x, z)) p = { x, z }; } } else p = { x: 4348 + s.entre(-300, 300), z: 1072 + s.entre(-260, 260) };
      if (!p) continue; const d = this.palco.dist(p.x, p.z); if (regiao === 'morro') { const a = d < 420 ? this.comecarEvento('sirene') : null; if (a) { if (d < 420 && sim.mapa.regiaoEm(sim.jogador.x, sim.jogador.z) !== 'morro_da_alvorada') { a.x = p.x; a.z = p.z; } a.cai = true; a.lugar = regiao; continue; } } const b = this.deslizar({ ...p, comSirene: regiao === 'morro' }); if (b) b.lugar = regiao;
    }
  }
  /** A pá devolveu a passagem inteira. */
  abriu(b) { this.sim.mapa.abrir(b.id); this.palco.frase('historia.obj.rota_da_serra.passo', 'mundo'); this.sim.radio.cache?.clear(); this.sim.eventos.emitir('barreira:aberta', { id: b.id, via: b.via, x: b.x, z: b.z, tipo: b.tipo }); this.fato('barreiras'); }
  ouviuRadio(marca) { if (marca.startsWith('barreira:')) { const b = this.barreiras.find((q) => q.id === marca.slice(9)); if (b) this.#saberDaBarreira(b); } else if (marca.startsWith('socorro:')) { const a = this.ativos.find((q) => q.id === marca.slice(8)); if (a && !a.ouvido) { a.ouvido = true; a.est = 'ouvido'; this.sim.mapa.conhecer({ id: a.pr, nome: null, tipo: a.tipoLugar, x: a.x, z: a.z, k: 0, via: 'radio' }); this.sim.mapa.anotar({ texto: t('historia.ev.socorro.nota', { lugar: a.lugar, bairro: a.bairro, dia: this.sim.tempo.dia }), x: a.x, z: a.z, tipo: 'pista', marca }); this.sim.objetivos.pedido?.(a); } } }
  #saberDaBarreira(b) { if (b.sabida) return; b.sabida = true; this.sim.mapa.fechar({ id: b.id, x: b.x, z: b.z, texto: t('historia.ev.deslizamento.mapa', { via: b.via }) }); }
  /** Avisado pelo próprio evento quando o pedido de socorro termina, bem ou mal. */
  resolver(a) { this.sim.radio.cancelar(`socorro:${a.id}`); this.sim.objetivos.pedidoFim?.(a); }

  // ---- alguém na porta --------------------------------------------------------------------------------------------
  portaAbriu(a, o) {
    a.est = 'abriu'; a.fim = 0; const p = this.palco, { sim } = this, g = a.ser ? sim.npcs.porId(a.ser) : null; this.fato('porta_abriu'); p.cronica('historia.ev.ferido.cronica_abriu', 0.35, { nome: a.nome });
    if (g?.vivo) { this.ajudou(a.nome, 'porta'); sim.npcs.lembrar(g, 'salvou'); if (a.mal) this.marcar(sim.tempo.minutos + p.s.inteiro(50, 260), 'virar', { ser: g.id }); return; } if (a.mal) { this.virar({ x: a.x, z: a.z, k: a.k, nome: a.nome }); sim.mente.abalar({ panico: 0.4, motivo: a.nome }); return; }
    // sem ninguém para entrar: demorou, e a pessoa seguiu
    p.por('poca_sangue', a.x, a.z, a.k); p.frase('historia.ev.ferido.abriu_ninguem'); this.fatos.porta_abriu--; sim.mente.abalar({ culpa: 0.08, tristeza: 0.06, motivo: a.nome });
  }
  visita(obj) { return obj && this.ativos.find((a) => a.tipo === 'ferido' && a.porta === obj.id && a.est === 'vivo'); }

  // ---- panelaço ---------------------------------------------------------------------------------------------------
  /** Oito da noite: cada casa com gente bate um pouco. O número só diminui. */
  #panelas(m) {
    const q = this.eq.panela, { sim } = this, p = this.panela, h = m % 1440; if (h === q.hora * 60) { const dia = sim.tempo.dia, j = sim.jogador; const s = fixo(sim, 'panela', dia), n = Math.max(0, Math.round(q.inicio - (dia - 1) * q.perde_dia - s.n() * 1.6)); const antes = p.n; if (!PANELA.includes(sim.mapa.regiaoEm(j.x, j.z))) { p.dia = dia; p.ate = 0; return; } p.dia = dia; p.n = n; p.ate = n ? m + q.dura_min : 0; p.t = 0; p.bati = 0; p.pontos = []; for (let i = 0; i < n; i++) { const a = s.n() * Math.PI * 2, d = s.entre(28, q.raio_m); p.pontos.push([Math.round(j.x + Math.sin(a) * d), Math.round(j.z + Math.cos(a) * d)]); }
      const chave = !n ? (antes > 0 ? 'nenhuma' : null) : n === 1 ? 'uma' : n < antes && dia > 2 ? 'menos' : 'ouve'; if (chave) this.palco.frase(`historia.ev.panelas.${chave}`, n ? 'mundo' : 'medo', { n }); if (n) { this.fato('panelas'); sim.mente.aliviar({ solidao: 0.015 * n }); } }
    if (p.ate && m <= p.ate) for (const [x, z] of p.pontos || []) this.palco.som('panela', x, z, 0, 42); else if (p.ate) { p.ate = 0; p.pontos = []; }
  }

  // ---- épocas: a cada quinze dias o mundo muda de assunto, em ordem que ninguém decora --------------------------------
  #ordemDasEpocas() { const l = Object.keys(this.sim.dados['balance/historia'].epocas); return fixo(this.sim, 'epocas').embaralhar(l); }
  #virarEpoca() {
    const E = this.sim.dados['balance/historia'].epocas, dia = this.sim.tempo.dia, cada = this.eq.epoca_dias; if ((dia - 1) % cada !== 0 || dia === 1) return; if (!this.epocas.length) this.epocas = this.#ordemDasEpocas(); const mes = this.sim.tempo.data.mes; const i = this.epocas.findIndex((id) => E[id] && (!E[id].meses || E[id].meses.includes(mes)) && dia >= (E[id].dia_min || 0)); if (i < 0) return; const id = this.epocas.splice(i, 1)[0]; if (!this.epocas.length) this.epocas = this.#ordemDasEpocas().filter((q) => q !== id);
    this.epoca = { id, dia }; this.fato('epocas'); const texto = variacao(`historia.epoca.${id}`, this.s); this.sim.cronica.registrar(texto, 0.25, { origem: 'historia', epoca: id }); this.sim.mapa.anotar({ texto, tipo: 'lembranca', marca: `epoca:${id}:${dia}` }); this.palco.frase(`historia.epoca.${id}`, 'medo'); this.sim.eventos.emitir('epoca', { id, dia, texto }); const m = this.sim.tempo.minutos; if (temTexto(`historia.epoca.${id}.radio`)) this.sim.radio.agendar({ estacao: E[id].estacao || 'aberta', texto: variacao(`historia.epoca.${id}.radio`, this.s), ini: m, fim: m + 4 * 1440, marca: `epoca:${id}` });
    if (E[id].corta_luz_h) this.sim.energia.rede?.cortar?.(this.sim.jogador.x, this.sim.jogador.z, m + E[id].corta_luz_h * 60);
  }

  // ---- comandos ---------------------------------------------------------------------------------------------------
  #comandos() {
    const { sim } = this, c = sim.comandos, p = this.palco, ocupado = () => (sim.acoes.atual ? t('motivo.ocupado') : null); const alcanca = (o, r) => (!o || !sim.mundo.objetos.has(o.id) ? t('historia.motivo.nota_sumiu') : perto(sim, o, r) ? null : t('motivo.longe'));
    const doCarro = (v) => { const q = sim.veiculos.pontoPerto(v, sim.jogador.x, sim.jogador.z); return Math.hypot(q.x - sim.jogador.x, q.z - sim.jogador.z) < 2.6; };
    c.registrar('CalarAlarme', { validar: (_, { veiculo: v }) => (!(v?.alarme?.toca > 0) ? t('historia.motivo.parou_de_tocar') : !doCarro(v) ? t('motivo.longe') : ocupado()), executar: (_, { veiculo: v }) => { sim.acoes.comecar({ nome: t('historia.acao.calando'), segundos: this.eq.calar_s, pose: 'mexer', alvo: v, aoFim: () => { v.alarme.toca = 0; v.alarme.tem = false; const a = this.ativos.find((q) => q.tipo === 'alarme_carro' && q.v === v.id); if (a) { a.calado = true; a.fim = 0; } p.frase('historia.ev.alarme_carro.cala', 'medo', null, { sempre: true }); } }); } });
    const tocando = (o) => this.ativos.find((a) => a.tipo === 'telefone' && a.obj === o?.id);
    c.registrar('AtenderTelefone', { validar: (_, { obj }) => (!tocando(obj) ? t('historia.motivo.parou_de_tocar') : alcanca(obj, 2.3) || ocupado()), executar: (_, { obj }) => { const a = tocando(obj); a.atendeu = true; a.fim = 0; const n = p.inedita('historia.ev.telefone.voz'), pista = sim.objetivos.pistaPor?.('telefone'); sim.acoes.comecar({ nome: t('historia.acao.lendo_telefone'), segundos: this.eq.atender_s, pose: 'falar', alvo: { x: a.x, z: a.z }, aoFim: () => { const texto = pista || variacao('historia.ev.telefone.voz', n); p.fala({ id: `voz_${a.id}`, x: a.x, z: a.z, k: a.k, nome: t('historia.voz.telefone') }, texto); sim.mapa.anotar({ texto, x: a.x, z: a.z, k: a.k, tipo: pista ? 'pista' : 'lido' }); sim.mente.abalar({ tristeza: 0.06, motivo: t('historia.voz.telefone') }); sim.mente.aliviar({ solidao: 0.08 }); } }); } });
    c.registrar('FalarNaPorta', { validar: (_, { obj, modo }) => (!this.visita(obj) ? t('historia.motivo.sem_visita') : !['quem', 'ouvir', 'embora'].includes(modo) ? t('historia.motivo.agora_nao') : alcanca(obj, 2.4)), executar: (_, { obj, modo }) => { const a = this.visita(obj); if (modo === 'ouvir') { a.ouvi = true; p.frase(a.mal ? 'historia.ev.ferido.ouvir_mal' : 'historia.ev.ferido.ouvir_bem', a.mal ? 'medo' : 'mundo', null, { sempre: true }); return; } sim.som.emitir({ tipo: 'conversa', x: sim.jogador.x, z: sim.jogador.z, k: sim.jogador.k, fonte: sim.jogador }); if (modo === 'quem') { a.disse = true; dizer(this, a, 'historia.ev.ferido.quem'); a.prox = sim.tempo.minutos + 4; sim.mente.aliviar({ solidao: 0.04 }); } else { a.mandou = true; dizer(this, a, 'historia.ev.ferido.embora_fala'); p.frase('historia.ev.ferido.embora'); this.fato('porta_negou'); sim.mente.abalar({ culpa: 0.12, motivo: a.nome }); p.cronica('historia.ev.ferido.cronica_negou', 0.25, { nome: a.nome }); a.fim = 0; } } });
    c.registrar('PassarPelaFresta', { validar: (_, { obj, item }) => (!this.visita(obj) ? t('historia.motivo.sem_visita') : !item || !(serve(sim, item, 'agua') || serve(sim, item, 'comida') || serve(sim, item, 'remedio')) ? t('historia.motivo.sem_item') : alcanca(obj, 2.4)), executar: (_, { obj, item }) => { const a = this.visita(obj); sim.itens.gastar(item, 1); a.deu++; a.fim = Math.min(a.fim, sim.tempo.minutos + 25); p.frase('historia.ev.ferido.recebe', 'mundo', null, { sempre: true }); sim.mente.aliviar({ solidao: 0.08, culpa: 0.1, tristeza: 0.04 }); p.cronica('historia.ev.ferido.cronica_agua', 0.2, { nome: a.nome }); this.ajudou(a.nome, 'fresta'); } });
    c.registrar('BaterPanela', { validar: (_, { obj }) => (!(this.panela.ate >= sim.tempo.minutos) ? t('historia.motivo.agora_nao') : this.panela.bati >= 2 ? t('historia.motivo.ja_bati') : alcanca(obj, 2.4)), executar: () => { const j = sim.jogador; this.panela.bati++; sim.som.emitir({ tipo: 'panela', x: j.x, z: j.z, k: j.k, fonte: j, alcance: 38 }); j.fazer('mexer', 1.2); p.frase('historia.ev.panelas.bati', 'mundo', null, { sempre: true }); sim.mente.aliviar({ solidao: 0.14, tristeza: 0.05 }); this.fato('bati_panela'); } });
    // ler: bilhete, cartaz, lençol, papel de bolso
    const texto = (o) => this.textoDe(o); c.registrar('LerBilhete', { validar: (_, { obj, item }) => (!texto(obj || item) ? t('historia.motivo.nada_escrito') : (obj ? alcanca(obj, 3) : null) || (sim.mapa.escuro() ? t('historia.motivo.escuro_ler') : null)), executar: (_, { obj, item }) => ({ texto: this.ler(obj || item, obj) }) });
    c.registrar('LerRastro', { validar: (_, { obj }) => (!ehNumero(obj?.desde) ? t('historia.motivo.nada_escrito') : alcanca(obj, 3)), executar: (_, { obj }) => { const h = (sim.tempo.minutos - obj.desde) / 60, faixa = h < 3 ? 'agora' : h < 14 ? 'hoje' : h < 48 ? 'ontem' : h < 24 * 7 ? 'dias' : 'velho'; const texto = variacao(`historia.rastro.${faixa}`, p.inedita(`historia.rastro.${faixa}`), { n: Math.max(2, Math.round(h / 24)) }); sim.eventos.emitir('frase', { texto, tom: 'mundo' }); return { texto, horas: h }; } });
    const pa = () => acharItem(sim, (i, e) => ['pa', 'enxada', 'picareta', 'marreta', 'machado', 'alavanca'].some((q) => e.includes(q)));
    c.registrar('AbrirPassagem', { validar: (_, { obj }) => { const b = this.barreiras.find((q) => q.id === obj?.barreira); return !b || b.aberta ? t('historia.motivo.agora_nao') : alcanca(obj, 3) || (!pa() ? t('historia.motivo.falta_pa') : ocupado()); }, executar: (_, { obj }) => { const b = this.barreiras.find((q) => q.id === obj.barreira), B = sim.dados['balance/historia'].objetivos, i = pa(); const lento = sim.dados.itens[i.tipo].etiquetas.some((e) => e === 'pa' || e === 'enxada' || e === 'picareta') ? 1 : 1.6; sim.acoes.comecar({ nome: t('historia.acao.abrindo_caminho'), segundos: B.abrir_s * lento, pose: 'cavar', alvo: sim.mundo.centro(obj), som: { tipo: 'cavar', cada: 1.6 }, aoFim: () => { sim.corpo.gastar(0.3, B.abrir_kcal); this.#saberDaBarreira(b); if (cavarBarreira(this, b, B.faixa_livre)) this.abriu(b); } }); } });
  }
  #opcoes(a) {
    const l = []; if (a.tipo === 'veiculo') { if (a.veiculo.alarme?.toca > 0) l.push({ texto: t('historia.acao.calar_alarme'), comando: 'CalarAlarme', args: { veiculo: a.veiculo }, prioridade: 20 }); return l; } if (a.tipo === 'item') { if (this.textoDe(a.item)) l.push({ texto: t(a.item.lido ? 'historia.acao.reler' : 'historia.acao.ler'), comando: 'LerBilhete', args: { item: a.item }, prioridade: 8 }); return l; } if (a.tipo !== 'objeto') return null; const o = a.obj;
    if (o.textoId) l.push({ texto: t(o.lido ? 'historia.acao.reler' : 'historia.acao.ler'), comando: 'LerBilhete', args: { obj: o }, prioridade: 10 }); if (ehNumero(o.desde)) l.push({ texto: t('historia.acao.ver_rastro'), comando: 'LerRastro', args: { obj: o }, prioridade: 1 }); if (o.barreira) l.push({ texto: t('historia.acao.abrir_caminho'), comando: 'AbrirPassagem', args: { obj: o }, prioridade: 7 }); if (!this.ativos.length && !this.panela.ate) return l;
    if (o.tipo === 'orelhao' && this.ativos.some((q) => q.tipo === 'telefone' && q.obj === o.id)) l.push({ texto: t('historia.acao.atender'), comando: 'AtenderTelefone', args: { obj: o }, prioridade: 20 }); const v = this.visita(o); if (v) { l.push({ texto: t('historia.acao.porta_quem'), comando: 'FalarNaPorta', args: { obj: o, modo: 'quem' }, prioridade: 15 }, { texto: t('historia.acao.porta_ouvir'), comando: 'FalarNaPorta', args: { obj: o, modo: 'ouvir' }, prioridade: 16 }, { texto: t('historia.acao.porta_embora'), comando: 'FalarNaPorta', args: { obj: o, modo: 'embora' }, prioridade: 12 }); for (const pedido of ['agua', 'comida', 'remedio']) { const i = this.sim.itens.todosDoJogador().find((q) => serve(this.sim, q, pedido)); if (i) l.push({ texto: t('historia.acao.porta_passar', { item: t(this.sim.dados.itens[i.tipo].nome) }), comando: 'PassarPelaFresta', args: { obj: o, item: i }, prioridade: 14 }); } }
    if (this.panela.ate >= this.sim.tempo.minutos && this.sim.dados.moveis[o.tipo].marcas?.includes('janela')) l.push({ texto: t('historia.acao.bater_panela'), comando: 'BaterPanela', args: { obj: o }, prioridade: 11 }); return l;
  }
  /** O que está escrito ali, ou null. n escolhe a variação; valores preenche nomes. */
  textoDe(o) { if (!o?.textoId || !temTexto(o.textoId)) return null; const l = frases(o.textoId); const n = ehNumero(o.n) && o.n >= 0 ? o.n : fixo(this.sim, 'texto', o.id).inteiro(0, l.length - 1); return variacao(o.textoId, n % l.length, o.valores); }
  /** Ler guarda no caderno, reconhece nome da lista e pode trazer uma pista no verso. */
  ler(o, obj) {
    const { sim } = this, texto = this.textoDe(o), primeira = !o.lido, c = obj ? sim.mundo.centro(obj) : sim.jogador; if (primeira) { if (obj) sim.mundo.mudar(obj, { lido: true }); else o.lido = true; } if (Array.isArray(o.quem)) for (const n of o.quem) sim.objetivos.reconhecer?.(n, false); sim.jogador.fazer('ler', 2); const verso = primeira ? sim.objetivos.verso?.(o, obj) : null; const tudo = verso ? `${texto} ${verso}` : texto; if (primeira) { sim.mapa.anotar({ texto: tudo, x: c.x, z: c.z, k: c.k, tipo: verso || o.pista ? 'pista' : 'lido', marca: `lido:${o.id}` }); this.fato('lidos'); } sim.eventos.emitir('leu', { texto: tudo, obj, item: obj ? null : o, textoId: o.textoId, primeira }); sim.eventos.emitir('frase', { texto: tudo, tom: 'mundo', leitura: true }); return tudo;
  }

  // ---- salvar -----------------------------------------------------------------------------------------------------
  salvar() { const d = {}; for (const c of ['proximo', 'ativos', 'vezes', 'ultima', 'anterior', 'barreiras', 'cenas', 'depois', 'vigias', 'historico', 'ditas', 'fatos', 'gente', 'usados', 'n', 'epoca', 'epocas', 'panela', 'gotas', 'gota']) d[c] = this[c]; d.comeco = this.comeco.salvar(); d.medoEm = Math.max(-1, this.medoEm); d.apertoEm = Math.max(-1e6, this.apertoEm); return d; }
  carregar(d) {
    this.zerar(); d = objeto(d); this.comeco.carregar(d.comeco); const E = this.sim.dados.eventos, ponto = (q) => q && ehNumero(q.x) && ehNumero(q.z); this.proximo = ehNumero(d.proximo) ? d.proximo : null; this.ativos = lista(d.ativos, 12).filter((a) => a && E[a.tipo] && FEITOS[a.tipo] && ehNumero(a.ini) && ehNumero(a.fim)); for (const c of ['vezes', 'ultima', 'ditas', 'fatos']) for (const [k, v] of Object.entries(objeto(d[c]))) if (ehNumero(v)) this[c][k] = v; this.anterior = E[d.anterior] ? d.anterior : null;
    this.barreiras = lista(d.barreiras, 80).filter((b) => ponto(b) && typeof b.id === 'string' && ehNumero(b.ca) && ehNumero(b.lb) && ehNumero(b.dx) && ehNumero(b.dz)); this.cenas = lista(d.cenas, 120).filter(ponto); this.depois = lista(d.depois, 120).filter((q) => q && ehNumero(q.em) && MARCADOS[q.acao]).map((q) => ({ em: q.em, acao: q.acao, d: objeto(q.d) })); this.vigias = lista(d.vigias, 60).filter((v) => v && (ponto(v) || typeof v.pr === 'string')); this.historico = lista(d.historico).filter((q) => q && ehNumero(q.dia)); this.gente = lista(d.gente).filter((g) => typeof g?.nome === 'string'); this.usados = lista(d.usados, 300).filter((q) => typeof q === 'string'); this.n = ehNumero(d.n) ? d.n : 0; this.gotas = lista(d.gotas, 200).filter((q) => typeof q === 'string'); this.gota = ponto(d.gota) ? d.gota : null;
    const ep = this.sim.dados['balance/historia'].epocas; this.epoca = d.epoca && ep[d.epoca.id] ? { id: d.epoca.id, dia: Number(d.epoca.dia) || 1 } : null; this.epocas = lista(d.epocas, 40).filter((q) => ep[q]); this.panela = { dia: 0, n: 0, ate: 0, bati: 0, ...objeto(d.panela) }; this.medoEm = ehNumero(d.medoEm) ? d.medoEm : -1e9; this.apertoEm = ehNumero(d.apertoEm) ? d.apertoEm : -1e9;
  }
}
export { FEITOS, lugarDeEncosta };
