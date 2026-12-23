// Corpo por partes: ferimentos que evoluem, sangue, dor, desmaio e morte. Doenças em saude_doencas.js, tratamento em saude_tratar.js, perigos do chão e do mato em saude_perigos.js.
// Tudo aqui é simplificado para jogo. O jogo não é manual médico.
import { Sistema } from './sistema.js';
import { limitar } from '../core/contas.js';
import { PISOS } from '../world/tabelas.js';
import { t } from '../core/texto.js';
import { frase, rodizio, traduzir, faixa } from './saude_texto.js';
import { Doencas } from './saude_doencas.js';
import { Tratar } from './saude_tratar.js';
import { Perigos } from './saude_perigos.js';

const TIPOS_APELIDO = { perfura: 'perfuracao', tiro: 'perfuracao', fogo: 'queimadura', carro: 'contusao', batida: 'contusao', caco: 'corpo_estranho', mordida_serenado: 'mordida' };
const SEM_NADA = Object.freeze([]);
const fatoresNovos = () => ({ velocidade: 1, forca: 1, mira: 1, percepcao: 1, acao: 1, folego: 1, equilibrio: 1, correr: true });
/** O ferimento foi feito por um infectado? origem: texto ou o próprio ser. */
export const veioDeSerenado = (o) => !!o && (typeof o === 'string' ? o.includes('serenado') : !!o.serenado || o.atividade !== undefined);

export class Saude extends Sistema {
  constructor(sim) { super(sim); this.guardado = new WeakMap(); this.versao = 0; this.n = 0; this.ditas = {}; this.doencas = new Doencas(this); this.tratar = new Tratar(this); this.perigos = new Perigos(this); }
  get B() { return this.sim.dados['balance/saude']; }
  ligar() {
    const { eventos } = this.sim; this.sorteio = this.sim.sementes.para('saude');
    eventos.em('jogador:nasceu', ({ jogador }) => { this.de(jogador); this.recalcular(jogador); });
    eventos.em('morte', ({ ser }) => { if (ser === this.sim.jogador) { const c = this.cache(ser); c.vaza = 0; } });
    eventos.em('comando:feito', () => { this.versao++; }); eventos.em('item:pegou', () => { this.versao++; }); eventos.em('item:usou', () => { this.versao++; });
    // Passar por cima de tudo quando a pessoa está desacordada: só anotar continua valendo.
    const { comandos } = this.sim; comandos.travas?.push((nome, args) => (this.sim.jogador.desmaiado && !LIVRES.has(nome) ? t('saude.motivo.desmaiado') : null));
    this.tratar.ligar(); this.doencas.ligar(); this.perigos.ligar();
  }
  // ---- quem -----------------------------------------------------------------------------------------------------
  /** Gente de verdade (jogador ou npc), não serenado nem bicho. */
  ehGente(s) { return !!s && (s === this.sim.jogador || s.tipo === 'jogador' || this.sim.npcs.lista.includes(s)); }
  ehJogador(s) { return s === this.sim.jogador; }
  *gente() { yield this.sim.jogador; for (const n of this.sim.npcs.lista) yield n; }
  efeito(id, alvo) { return this.ehJogador(alvo) ? this.sim.habilidades.efeito?.(id) || 0 : 0; }
  /** Estado que vai para o salvamento, criado na primeira vez. */
  de(ser) {
    const s = ser.saude; if (s && s.f) return s;
    const v = this.B.vacina, r = this.sorteio?.n() ?? 1; const vacina = r < v.em_dia ? 2 : r < v.em_dia + v.velha ? 1 : 0;
    return (ser.saude = { sangue: 1, f: [], doencas: [], imune: {}, alivio: {}, umid: {}, repouso: 0.5, crise: 0, desmaio: 0, ardor: 0, vacina, sabe: {}, lepto: 0, sol: 0, fumaca: 0, mole: 0 });
  }
  cache(ser) { let c = this.guardado.get(ser); if (!c) { c = { dor: 0, dorBruta: 0, vaza: 0, febre: 0, manca: null, mancada: 0, partes: {}, sintomas: {}, fat: fatoresNovos(), gota: 0, parado: 0, tosse: 20, pegadas: 0, corre: 0, anda: 0, avisos: {}, quadro: null, quadroV: -1, quadroS: 0 }; for (const p in this.sim.dados.partes) c.partes[p] = 0; this.guardado.set(ser, c); } return c; }
  // ---- leitura --------------------------------------------------------------------------------------------------
  /** 0..1, já com remédio e adrenalina. */
  dor(alvo = this.sim.jogador) { return this.cache(alvo).dor; }
  /** 1 cheio, 0 vazio. */
  sangue(alvo = this.sim.jogador) { return this.de(alvo).sangue; }
  /** 0..1: quanto está sangrando agora (rastro, cheiro). */
  sangrando(alvo = this.sim.jogador) { return Math.min(1, this.cache(alvo).vaza); }
  /** Multiplicadores de ferida, dor, sangue e doença, no formato de corpo.fatores() (mais folego). O corpo junta os dele com estes e com sim.mente.fatores(). Não aloca. */
  fatores(alvo = this.sim.jogador) { return this.cache(alvo).fat; }
  desmaiado(alvo = this.sim.jogador) { return !!alvo.desmaiado; }
  /** Graus acima do normal, 0 a 4: soma ferida infectada, doença e o que mais houver. */
  febre(alvo = this.sim.jogador) { return this.cache(alvo).febre; }
  /** { febre: 0..1, tosse, ... } forças de agora. Só leitura. */
  sintomas(alvo = this.sim.jogador) { return this.cache(alvo).sintomas; }
  /** Dá para a pessoa se virar sozinha? 0 = bem, 1 = morrendo. Para a cabeça dos npcs. */
  gravidade(alvo = this.sim.jogador) { const s = this.de(alvo), c = this.cache(alvo); return limitar(Math.max(1 - s.sangue, c.vaza * 1.5, c.dor * 0.7, s.crise, c.febre / 5), 0, 1); }
  acharFerimento(ref) { if (!ref) return null; const id = typeof ref === 'string' ? ref : ref.id; for (const ser of this.gente()) { const f = ser.saude?.f?.find((x) => x.id === id); if (f) return { ser, f }; } return null; }
  aberta(f) { return f.est !== 'cicatriz'; }
  // ---- ferir ----------------------------------------------------------------------------------------------------
  /** alvo: jogador ou npc. f: { parte? (partes.json, ou 'braco'|'perna'|'mao'|'pe'|'tronco'), tipo (ferimentos.json, ou 'perfura'|'tiro'|'fogo'|'carro'), gravidade 0..1, sujo? 0..1, origem: texto ou o ser que feriu, corpo?: ficou algo dentro }.
      A roupa pode amortecer ou segurar tudo (devolve null). Mordida e arranhão de serenado já expõem à infecção aqui dentro: não chame infeccao.expor junto. Queda (jogador:caiu) já é tratada aqui. */
  ferir(alvo, f = {}) {
    if (!alvo || alvo.vivo === false || !this.ehGente(alvo)) return null; const { dados } = this.sim, B = this.B, tipo = TIPOS_APELIDO[f.tipo] || f.tipo, T = dados.ferimentos[tipo]; if (!T) return null;
    const s = this.de(alvo), r = this.sorteio, parte = this.sortearParte(f, tipo), P = dados.partes[parte], sereno = veioDeSerenado(f.origem); let grav = limitar(Number(f.gravidade ?? 0.3) || 0, 0, 1); if (grav <= 0) return null;
    const prot = limitar(this.protecao(alvo, parte) * T.roupa, 0, 0.94);
    if (prot > 0) { this.gastarRoupa(alvo, parte, grav, T); if (r.chance(prot * B.roupa.segura)) { if (sereno) this.sim.infeccao.barrar?.(alvo, tipo); if (this.ehJogador(alvo)) this.dizer('segurou', t('saude.roupa.segurou'), 'corpo', 20); return null; } grav *= 1 - prot * B.roupa.amortece; }
    if (grav < B.ferida.minima) return null;
    const minuto = Math.floor(this.sim.tempo.minutos); let novo = null;
    // Muita ferida igual no mesmo lugar vira uma só, pior.
    if (s.f.length >= B.ferida.maximo) novo = s.f.find((x) => x.parte === parte && x.tipo === tipo && this.aberta(x) && !x.cura);
    if (novo) { novo.agora = novo.grav = limitar(Math.max(novo.agora, grav) + 0.08, 0, 1); novo.sangra = Math.min(1, novo.sangra + T.sangra * grav * P.sangra); novo.sujo = Math.max(novo.sujo, f.sujo ?? T.sujeira); novo.limpo = 0; }
    else {
      novo = { id: `${alvo.id}.f${++this.n}`, parte, tipo, grav, agora: grav, sangra: Math.min(1.2, T.sangra * grav * P.sangra * (1 + this.efeito('sangra', alvo))), sujo: limitar(f.sujo ?? T.sujeira, 0, 1), inf: 0, est: 'aberto', desde: minuto, origem: typeof f.origem === 'string' ? f.origem : sereno ? 'serenado' : f.origem?.tipo || '' };
      if (tipo === 'corpo_estranho' || f.corpo) novo.corpo = 1; if (sereno) novo.sereno = 1; if (f.bicho) novo.bicho = f.bicho; s.f.push(novo);
    }
    s.sangue = Math.max(0, s.sangue - T.choque * grav * P.sangra); if (!this.ehJogador(alvo) && sereno) novo.oculto = r.chance(B.sereno.npc_esconde) ? 1 : 0;
    if (sereno && (tipo === 'mordida' || tipo === 'arranhao')) this.sim.infeccao.expor(alvo, tipo, 0.55 + grav * 0.9, novo);
    if (T.tetano && novo.sujo >= B.ferida.tetano_sujo) { novo.tet = T.tetano; if (this.ehJogador(alvo) && s.vacina < 2) this.dizer('vacina', t(s.vacina ? 'saude.vacina.velha' : 'saude.vacina.nenhuma'), 'corpo', 1440); }
    this.sim.eventos.emitir('ferido', { ser: alvo, ferimento: novo, parte, tipo, origem: f.origem }); if (novo.sangra > 0.06) this.pingar(alvo, Math.min(1, novo.sangra), 'pingo');
    const batida = parte === 'cabeca' && grav > B.ferida.desmaio_cabeca && tipo === 'contusao'; const fatal = P.vital * grav;
    if (this.ehJogador(alvo)) this.aoSeFerir(alvo, novo, T, P, f); this.recalcular(alvo);
    if (fatal > B.ferida.golpe_fatal[0] && T.choque > 0.01 && r.chance((fatal - B.ferida.golpe_fatal[0]) / (B.ferida.golpe_fatal[1] - B.ferida.golpe_fatal[0])) || this.trauma(s) >= B.ferida.trauma_fatal || s.sangue <= B.sangue.morre) this.matar(alvo, this.causaDaFerida(novo));
    else if (batida) this.desmaiar(alvo, r.entre(1, 4), 'pancada'); return novo;
  }
  aoSeFerir(j, f, T, P, orig) {
    if (this.sim.acoes.atual && !orig.calado) this.sim.acoes.cancelar('golpe'); const em = t(`saude.em.${f.parte}`); this.dizer('levei', frase(`saude.levei.${f.tipo}`, f.id, { em }), 'corpo', 1.5);
    if (f.grav > 0.3) this.sim.cronica.registrar(t('saude.cronica.ferida', { tipo: t(T.nome), em, origem: this.nomeDaOrigem(f.origem) }), 0.2 + f.grav * 0.5, { tipo: 'ferida', parte: f.parte });
    this.sim.mente.levou?.(f, P); const a = j.aparencia; if (a && T.sangra > 0.1) a.sangue = Math.min(1, (a.sangue || 0) + f.grav * 0.12);
  }
  nomeDaOrigem(o) { const c = `saude.origem.${o || 'nada'}`; const x = traduzir(c); return x === c ? (o ? traduzir(o) : t('saude.origem.nada')) : x; }
  causaDaFerida(f) { return t('saude.morte.ferida', { tipo: t(this.sim.dados.ferimentos[f.tipo].nome).toLowerCase(), em: t(`saude.em.${f.parte}`), origem: this.nomeDaOrigem(f.origem) }); }
  sortearParte(f, tipo) {
    const P = this.sim.dados.partes, r = this.sorteio; let p = f.parte; if (P[p]) return p; const lado = r.chance(0.5) ? '_e' : '_d';
    if (p === 'tronco') return r.chance(0.58) ? 'torax' : 'abdome'; if (p === 'perna') return (r.chance(0.42) ? 'coxa' : 'perna') + lado; if (p === 'perna_e' || p === 'perna_d') return p; if (P[`${p}_e`]) return p + lado; if (p === 'braco_esq') return 'braco_e'; if (p === 'braco_dir') return 'braco_d';
    const peso = tipo === 'mordida' || tipo === 'arranhao' ? 'mordida' : f.origem === 'queda' ? 'queda' : 'alvo'; let total = 0; for (const k in P) total += P[k][peso]; let v = r.n() * total; for (const k in P) { v -= P[k][peso]; if (v < 0) return k; } return 'torax';
  }
  peca(ser, slot) { const v = ser.vestindo?.[slot]; if (v) return v; const a = ser.aparencia?.roupas?.[slot]; return a?.tipo ? a : null; }
  /** 0..1: quanto a roupa protege aquela parte. */
  protecao(ser, parte) { const cobre = this.sim.dados.partes[parte].roupa, itens = this.sim.dados.itens; let aberto = 1; for (const slot in cobre) { const p = this.peca(ser, slot), d = p && itens[p.tipo]; if (!d) continue; const base = (d.protege || 0) + (d.calor > 0.3 ? this.B.roupa.grossa * d.calor : 0); aberto *= 1 - base * cobre[slot] * (0.35 + 0.65 * (p.cond ?? 1)); } return 1 - aberto; }
  gastarRoupa(ser, parte, grav, T) { const cobre = this.sim.dados.partes[parte].roupa, B = this.B.roupa; for (const slot in cobre) { const p = ser.vestindo?.[slot]; if (!p || cobre[slot] < 0.3) continue; p.cond = Math.max(0.05, (p.cond ?? 1) - grav * (T.fura ? B.rasga : B.gasta)); if (T.sangra > 0.1) p.sangue = Math.min(1, (p.sangue || 0) + grav * B.mancha); } }
  // ---- tempo ----------------------------------------------------------------------------------------------------
  passo(dt) {
    this.perigos.passo(dt); this.#sangrar(this.sim.jogador, dt); const l = this.sim.npcs.lista; for (let i = 0; i < l.length; i++) if (l[i].saude) this.#sangrar(l[i], dt);
    const j = this.sim.jogador; if (j.desmaiado && j.vivo) { j.querer.x = 0; j.querer.z = 0; j.querer.correr = false; if (j.pose.acao !== 'caido') j.fazer('caido', 0); }
    this.doencas.passo(dt);
  }
  #sangrar(ser, dt) {
    if (!ser.vivo) return; const c = this.guardado.get(ser); if (!c || c.vaza < 0.035) return; const andando = ser.vel > 0.25; c.parado = andando ? 0 : c.parado + dt; c.gota -= dt * (0.35 + c.vaza * 2.2) * (andando ? 1.3 : 0.6); if (c.gota > 0) return; c.gota = 1;
    if (!andando && c.parado > 4 && c.vaza > 0.12) { c.parado = 1; this.pingar(ser, Math.min(1, 0.25 + c.vaza), 'poca'); } else if (c.peVaza > 0.05 && andando) this.pingar(ser, Math.min(1, 0.3 + c.peVaza), 'pegada'); else this.pingar(ser, Math.min(1, 0.15 + c.vaza * 0.8), ser.desmaiado && andando ? 'arrasto' : 'pingo');
  }
  pingar(ser, qtd, tipo) { const r = this.sorteio, a = ser.ang || 0; this.sim.eventos.emitir('sangue', { x: ser.x + r.entre(-0.18, 0.18), y: (ser.y || 0) + (tipo === 'pingo' ? 0.8 : 0.02), z: ser.z + r.entre(-0.18, 0.18), k: ser.k, dx: Math.sin(a) * 0.2, dz: Math.cos(a) * 0.2, qtd, tipo, ser }); }
  minuto(m) {
    this.versao++; this.doencas.relogio(m); const j = this.sim.jogador; if (j.vivo) this.#minuto(j, m); const l = this.sim.npcs.lista; for (let i = 0; i < l.length; i++) { const n = l[i]; if (n.vivo === false) continue; if (n.saude?.f || (m + i) % 10 === 0) this.#minuto(n, m); }
    this.perigos.minuto(m); if (j.vivo) this.tratar.minuto(m); if (m % 60 === 0) { if (j.vivo) this.doencas.hora(j); for (const n of [...l]) if (n.vivo !== false) this.doencas.hora(n); }
  }
  #minuto(ser, m) {
    const s = this.de(ser), c = this.cache(ser), B = this.B; const jog = this.ehJogador(ser);
    const quieto = ser.dormindo || ser.desmaiado || ser.pose?.acao === 'dormindo' ? 1 : ser.pose?.acao === 'deitado' ? 0.95 : ser.pose?.acao === 'sentado' ? 0.75 : ser.vel > 2.5 ? 0 : ser.vel > 0.2 ? 0.2 : 0.55; s.repouso += (quieto - s.repouso) / B.doenca.repouso_min;
    for (const k in s.alivio) { s.alivio[k] -= (s.alivio[k] + 0.15) / ((B.remedio[k]?.horas || 5) * 60 * 0.75); if (s.alivio[k] <= 0.01) delete s.alivio[k]; }
    if (s.ardor > 0) s.ardor = Math.max(0, s.ardor - 1 / B.dor.ardor_min * 0.4); const molhado = this.molhado(ser); this.#molhar(ser, s, molhado); let perdeu = 0;
    for (let i = s.f.length - 1; i >= 0; i--) if (this.aberta(s.f[i])) { perdeu += this.vaza(s.f[i]); this.#evoluir(ser, s, c, s.f[i], Math.max(molhado, s.umid[s.f[i].parte] || 0)); }
    c.corre = c.anda = 0; const bem = jog ? this.alimentado() : 0.7;
    if (perdeu > 0.004) s.sangue -= perdeu * B.sangue.perda_min; else if (s.sangue < 1) s.sangue = Math.min(1, s.sangue + (B.sangue.recupera_h / 60) * (0.35 + bem) * (0.6 + s.repouso * 0.6));
    if (!jog && m % 5 === 0) this.tratar.sozinho(ser, s);
    this.doencas.minuto(ser, s, c, m); if (ser.vivo === false) return; this.recalcular(ser);
    if (s.sangue <= B.sangue.morre) return void this.matar(ser, this.#causaDoSangue(s)); this.#desmaio(ser, s, c); if (jog) this.#avisar(ser, s, c);
  }
  /** Pé na poça molha só o pé; água na cintura molha da cintura para baixo. Seca com o tempo, e mais depressa ao sol. */
  #molhar(ser, s, geral) {
    const { mundo, agua, dados } = this.sim, U = this.B.umidade; let fundo = agua.nivel?.(ser.x, ser.z, ser.k) || 0; const poca = U.piso[PISOS[mundo.piso(ser.x, ser.z, ser.k)]] || 0; if (poca > fundo) fundo = poca; if (fundo < 0.02 && !this.algoMolhado(s)) return;
    const seca = (this.sim.clima.agora(ser.x, ser.z).sol > 0.3 && !mundo.coberto(ser.x, ser.z, ser.k) ? U.sol : 1) / U.seca_min; const pes = this.peca(ser, 'pes'), bota = !!pes && !!dados.itens[pes.tipo]?.etiquetas?.includes('impermeavel');
    for (const p in dados.partes) { const alto = U.altura[LADO.test(p) ? p.slice(0, -2) : p], limite = bota && dados.partes[p].regiao === 'pe' ? U.bota_ate : alto; if (alto !== undefined && fundo > limite) s.umid[p] = 1; else if (s.umid[p] > 0) { s.umid[p] -= seca * (1 - geral * 0.8); if (s.umid[p] <= 0) delete s.umid[p]; } }
    // Pé que passa horas molhado amolece e esfola.
    const pe = Math.max(s.umid.pe_e || 0, s.umid.pe_d || 0); if (pe > 0.4) { s.mole += 1; if (s.mole > U.mole_min) { s.mole = U.mole_min * 0.4; this.ferir(ser, { parte: 'pe', tipo: 'bolha', gravidade: this.sorteio.entre(0.3, 0.6), sujo: 0.35, origem: 'umidade', calado: true }); } else if (s.mole === U.mole_avisa && this.ehJogador(ser)) this.dizer('pe_mole', frase('saude.pe_mole', this.sim.tempo.dia), 'corpo', 600); } else if (s.mole > 0) s.mole = Math.max(0, s.mole - 2);
  }
  algoMolhado(s) { for (const k in s.umid) if (s.umid[k] > 0) return true; return s.mole > 0; }
  /** 0..1: quanto aquela parte está molhada (a roupa toda molhada conta para todas). */
  umidade(ser, parte) { return Math.max(this.molhado(ser), ser.saude?.umid?.[parte] || 0); }
  #causaDoSangue(s) { let pior = null, v = -1; for (const f of s.f) { const q = f.grav * (f.est === 'cicatriz' ? 0.1 : 1) * this.sim.dados.ferimentos[f.tipo].sangra; if (q > v) { v = q; pior = f; } } return pior ? t('saude.morte.sangue', { em: t(`saude.em.${pior.parte}`), origem: this.nomeDaOrigem(pior.origem) }) : t('saude.morte.sangue_interno'); }
  /** Quanto sangue sai por esta ferida agora, contando curativo, ponto e mão apertando. */
  vaza(f) { if (!(f.sangra > 0)) return 0; const B = this.B.ferida; return f.sangra * (f.cura ? 1 - f.cura.q * B.curativo_segura * (1 - f.cura.suja * 0.3) : 1) * (f.ponto ? 1 - f.ponto * B.ponto_segura : 1) * (f.pressao ? 1 - 0.85 * Math.min(1, f.pressao) : 1) * (f.corpo ? B.corpo_tampa : 1); }
  #evoluir(ser, s, c, f, molhado) {
    const { dados } = this.sim, T = dados.ferimentos[f.tipo], P = dados.partes[f.parte], B = this.B.ferida, cura = f.cura, h = 1 / 60; const chao = P.regiao === 'pe' || P.regiao === 'perna'; const antib = s.alivio.infeccao || 0;
    // Uso: andar com pé ruim piora e reabre.
    if (chao && T.pesaAoUsar && (c.anda || c.corre)) { f.agora = Math.min(1, f.agora + (c.anda + c.corre * 2.5) * B.uso_piora * T.pesaAoUsar * (f.imob ? 1 - f.imob.q * 0.8 : 1)); if (f.agora > f.grav) f.grav = f.agora; }
    if (c.corre > 8 && T.sangra > 0.3 && f.agora > 0.25 && !(f.ponto > 0.4) && f.sangra < 0.05 && this.sorteio.chance(c.corre * B.reabre_corrida * (cura ? 0.5 : 1))) { f.sangra = f.agora * T.sangra * P.sangra * 0.6; delete f.coag; if (this.ehJogador(ser)) this.dizer('reabriu', t('saude.reabriu', { em: t(`saude.em.${f.parte}`) }), 'corpo', 60); }
    // Sangue: estanca sozinho se for pouca coisa; ferida grave volta a escorrer até coagular, e só coagula com aperto demorado, pano bom ou ponto.
    const funda = f.agora > B.grave && T.sangra > 0.3 && !(f.coag >= 1); if (funda) f.coag = (f.coag || 0) + (f.pressao || 0) / B.coagula_pressao_min + (cura ? cura.q / B.coagula_curativo_min : 0) + (f.ponto || 0) / B.coagula_ponto_min + s.repouso / B.coagula_repouso_min;
    if (f.sangra > 0 || funda) { const seg = 1 + (cura ? B.estanca_curativo * cura.q : 0) + (f.pressao ? B.estanca_pressao * f.pressao : 0) + (f.ponto ? 3 * f.ponto : 0) + B.estanca_repouso * s.repouso; f.sangra -= T.estanca * seg * (c.sangraSolto ? 0.2 : 1) / (1 + this.efeito('sangra', ser)); const cuidada = Math.max(f.pressao > 0.2 ? 0.9 : 0, (f.ponto || 0) * 3, cura ? cura.q * B.curativo_estanca : 0); const piso = funda && cuidada < 0.9 ? f.agora * B.escorre * P.sangra * (1 - cuidada) : 0; if (f.sangra < piso) f.sangra = piso; if (f.sangra < 0.004) f.sangra = 0; }
    if (f.pressao) { f.pressao -= 1 / B.pressao_min; if (f.pressao <= 0) delete f.pressao; }
    // Sujeira: o curativo segura, até ficar velho.
    if (cura) { cura.suja = Math.min(1, cura.suja + B.suja_h * h + f.sangra * B.suja_sangue + f.inf * B.suja_pus + molhado * B.suja_molhado_h * h + (chao ? (c.anda + c.corre) * B.suja_chao_passo : 0)); if (cura.suja > B.curativo_velho && f.sujo < B.curativo_teto) f.sujo = Math.min(B.curativo_teto, f.sujo + (cura.suja - B.curativo_velho) * 2.5 * B.curativo_contamina_h * h); }
    else if (T.infecta > 0 && !f.ponto) f.sujo = Math.min(1, f.sujo + B.poeira_h * h * (chao ? 1.8 : 1) * (1 + molhado));
    if (f.limpo) { f.limpo -= h / B.limpo_dura_h * (cura ? 0.35 : 1); if (f.limpo <= 0) delete f.limpo; }
    // Infecção da ferida (comum, de sujeira).
    if (T.infecta > 0) { f.inf = limitar(f.inf + (T.infecta * f.sujo * B.infecta_h * (B.infecta_rasa + f.agora) * (1 - antib * 0.85) * (f.corpo ? 1.6 : 1) * (s.sangue < 0.6 ? 1.25 : 1) - ((B.imune_h + B.imune_repouso * s.repouso + (cura ? B.imune_coberta * cura.q * (1 - cura.suja) : 0)) * (1 + this.efeito('imunidade', ser)) * (this.ehJogador(ser) ? this.sim.corpo.fatores().imunidade ?? 1 : 1) + antib * B.antibiotico_h)) * h, 0, 1); if (f.inf > B.espalha_acima && this.sorteio.chance(B.espalha_chance_h * h * Math.min(1, f.agora * 2))) this.adoecer('sangue_sujo', f.inf, ser); }
    if (f.tet && this.sim.tempo.minutos - f.desde >= B.tetano_h * 60) this.#tetano(ser, s, f);
    // Cura.
    let r = B.cura_base + (cura ? B.cura_coberta * cura.q * (1 - cura.suja) : 0) + (f.limpo ? B.cura_limpa : 0) + (f.ponto ? B.cura_ponto * f.ponto : 0) + B.cura_repouso * s.repouso; r *= 1 + this.efeito('cicatriza', ser); const F = this.ehJogador(ser) ? this.sim.corpo.fatores() : null; if (F) r *= B.cura_fraco + (1 - B.cura_fraco) * Math.min(this.alimentado(), F.cicatrizar ?? 1);
    if (T.exige) { if (f.imob) { f.tala = (f.tala || 0) + 1; r *= 0.45 + 0.75 * f.imob.q; } else r *= B.sem_tala; } else if (f.imob) r *= 1 + 0.35 * f.imob.q; if (f.corpo) r *= 0.05; if (f.sangra > 0.05) r *= B.sangrando_cura; if (f.inf > B.infectada) r = -(f.inf - B.infectada) * B.piora_infectada;
    f.agora = limitar(f.agora - (f.grav * r * P.cicatriza) / (T.horas * 60 * (0.45 + 0.75 * f.grav)), 0, 1); if (f.agora > f.grav) f.grav = f.agora;
    if (f.agora <= 0.012) this.#sarou(ser, s, f, T); else this.#estado(ser, f);
  }
  #tetano(ser, s, f) { const peso = f.tet * f.sujo * (f.limpo ? 0.3 : 1); delete f.tet; if (f.sujo > this.B.ferida.tetano_limpo) this.doencas.riscoTetano(ser, s, peso); }
  #sarou(ser, s, f, T) {
    if (f.tet) this.#tetano(ser, s, f);
    const i = s.f.indexOf(f), marca = f.grav >= T.cicatriz || f.sereno && T.abre; if (!marca) s.f.splice(i, 1);
    else { const torta = T.exige && (f.tala || 0) < (this.sim.tempo.minutos - f.desde) * this.B.ferida.torta_a_partir ? 1 : 0; const n = { id: f.id, parte: f.parte, tipo: f.tipo, grav: f.grav, agora: 0, sangra: 0, sujo: 0, inf: 0, est: 'cicatriz', desde: f.desde, sarou: Math.floor(this.sim.tempo.minutos), origem: f.origem }; if (torta) n.torta = 1; s.f[i] = n; const cic = s.f.filter((x) => x.est === 'cicatriz' && !x.torta); if (cic.length > this.B.ferida.maximo_cicatrizes) s.f.splice(s.f.indexOf(cic.sort((a, b) => a.grav - b.grav)[0]), 1); }
    this.versao++; this.sim.eventos.emitir('ferimento', { ser, ferimento: f, antes: f.est, depois: marca ? 'cicatriz' : 'sarou' }); if (this.ehJogador(ser)) this.dizer(`sarou${f.id}`, frase(marca ? (s.f[i]?.torta ? 'saude.torta' : 'saude.cicatrizou') : 'saude.sarou', f.id, { em: t(`saude.em.${f.parte}`), do: t(`saude.do.${f.parte}`) }), 'corpo', 1);
  }
  estadoDe(f) { const B = this.B.ferida; if (f.est === 'cicatriz') return 'cicatriz'; if (f.inf >= B.infectada) return 'infectado'; if (f.agora < f.grav * B.fechando && f.sangra <= 0.02 && !f.corpo) return 'cicatrizando'; if (f.cura || f.imob) return 'coberto'; if (f.limpo) return 'limpo'; return 'aberto'; }
  #estado(ser, f) { const antes = f.est, depois = this.estadoDe(f); if (antes === depois) return; f.est = depois; this.versao++; this.sim.eventos.emitir('ferimento', { ser, ferimento: f, antes, depois }); const virou = depois === 'infectado' ? 'saude.virou.infectado' : depois === 'cicatrizando' && f.grav > 0.3 ? 'saude.virou.cicatrizando' : null; if (virou && this.ehJogador(ser)) this.dizer(`est${depois}`, frase(virou, f.id, { em: t(`saude.em.${f.parte}`), do: t(`saude.do.${f.parte}`) }), 'corpo', 30); }
  trauma(s) { let n = 0; for (const f of s.f) if (f.est !== 'cicatriz' && f.tipo !== 'arranhao' && f.tipo !== 'bolha') n += f.agora * this.sim.dados.partes[f.parte].vital; return n; }
  molhado(ser) { return limitar((this.ehJogador(ser) ? this.sim.corpo.quadro?.()?.molhado : undefined) ?? ser.aparencia?.molhado ?? 0, 0, 1); }
  /** 0 (fome e sede no fim) a 1: quanto o corpo tem de sobra para sarar. */
  alimentado() { const l = this.sim.corpo.niveis?.() || SEM_NADA; let pior = 0; for (const n of l) if (n.id === 'fome' || n.id === 'sede') pior = Math.max(pior, n.nivel); return 1 - pior / 4; }
  // ---- somas ----------------------------------------------------------------------------------------------------
  /** Refaz dor, sangramento, febre, sintomas e multiplicadores daquela pessoa. */
  recalcular(ser) {
    const s = this.de(ser), c = this.cache(ser), { ferimentos: FT, partes: PT } = this.sim.dados, B = this.B, fat = c.fat; let livre = 1, vaza = 0, pe = 0, febreFerida = 0; for (const p in c.partes) c.partes[p] = 0; fat.velocidade = fat.forca = fat.mira = fat.percepcao = fat.acao = fat.folego = 1; fat.correr = true; let mE = 0, mD = 0;
    for (const f of s.f) {
      const P = PT[f.parte], T = FT[f.tipo]; if (f.est === 'cicatriz') { const q = (f.torta ? B.ferida.torta_peso : 0); if (q) { for (const u in P.usa) fat[u] *= 1 - P.usa[u] * q; if (P.usa.velocidade) { if (P.lado === 'e') mE = Math.max(mE, q); else mD = Math.max(mD, q); } } if (f.doi) { c.partes[f.parte] = 1 - (1 - c.partes[f.parte]) * (1 - B.cicatriz.dor * f.grav); livre *= 1 - B.cicatriz.dor * f.grav; } continue; }
      const v = this.vaza(f); vaza += v; if (P.regiao === 'pe') pe += v; let d = f.agora * T.dor * P.dor * (1 + (f.inf > 0.2 ? f.inf * B.dor.infectada * 1.5 : 0) + (f.cura ? B.dor.coberta : 0) + (f.pomada > this.sim.tempo.minutos ? B.dor.pomada : 0) + (f.imob ? B.dor.imobilizada * f.imob.q : 0)); if (f.corpo) d *= 1.2; d = limitar(d, 0, 0.97); c.partes[f.parte] = 1 - (1 - c.partes[f.parte]) * (1 - d);
      const tolhe = Math.min(1, d * B.dor.peso_parte + (f.tipo === 'fratura' ? f.agora * 0.5 * (f.imob ? 1 - f.imob.q * 0.6 : 1) : 0)); for (const u in P.usa) fat[u] *= 1 - Math.min(0.92, P.usa[u] * tolhe); if (P.usa.velocidade > 0.3) { if (P.lado === 'e') mE = Math.max(mE, tolhe); else mD = Math.max(mD, tolhe); if (f.tipo === 'fratura' && f.agora > 0.2 || tolhe > B.dor.correr_ate) fat.correr = false; }
      livre *= 1 - d * 0.86; if (f.inf > B.ferida.febre_acima) febreFerida = Math.max(febreFerida, ((f.inf - B.ferida.febre_acima) / (1 - B.ferida.febre_acima)) * B.ferida.febre_graus);
    }
    c.vaza = vaza; c.peVaza = pe; c.febreFerida = febreFerida; const doe = this.doencas.somar(ser, s, c); livre *= 1 - doe.dor; livre *= 1 - (s.ardor || 0) * 0.8; const bruta = limitar((1 - livre) * (1 + this.efeito('dor', ser)), 0, 1); c.dorBruta = bruta; const panico = this.ehJogador(ser) ? this.sim.mente.valor?.('panico') || 0 : 0; const antes = c.dor;
    c.dor = limitar(bruta * (1 - (s.alivio.dor || 0) * 0.75) * (1 - panico * B.dor.adrenalina), 0, 1); c.tendencia = c.dor > antes + 0.01 ? 1 : c.dor < antes - 0.01 ? -1 : 0;
    // Dor geral, sangue pouco e doença pesam no corpo todo.
    const S = B.sangue, fraco = limitar((S.fraco - s.sangue) / (S.fraco - 0.12), 0, 1), dg = Math.max(0, c.dor - 0.25); fat.velocidade *= (1 - fraco * 0.45) * (1 - dg * 0.22) * (1 - doe.fraco * 0.32); fat.forca *= (1 - fraco * 0.55) * (1 - dg * 0.3) * (1 - doe.fraco * 0.45); fat.mira *= (1 - fraco * 0.4) * (1 - dg * 0.4) * (1 - doe.tremor * 0.4); fat.percepcao *= (1 - fraco * 0.4) * (1 - dg * 0.12) * (1 - doe.confuso * 0.5); fat.acao *= (1 - fraco * 0.4) * (1 - dg * 0.35) * (1 - doe.fraco * 0.35); fat.folego *= (1 - fraco * 0.5) * (1 - doe.ar * 0.6) * (1 - doe.fraco * 0.3);
    if (s.sangue < S.muito_fraco || doe.fraco > 0.85 || doe.rigido > 0.5) fat.correr = false; if (ser.desmaiado) { fat.velocidade = 0; fat.forca = 0; fat.acao = 0; fat.percepcao = 0.05; fat.correr = false; }
    for (const u of ['velocidade', 'forca', 'mira', 'percepcao', 'acao', 'folego']) if (!ser.desmaiado && fat[u] < 0.12) fat[u] = 0.12;
    c.mancada = Math.max(mE, mD) > B.dor.mancar ? Math.max(mE, mD) : 0; c.manca = c.mancada ? (mE >= mD ? 'e' : 'd') : null; fat.equilibrio = Math.max(0.2, (1 - c.mancada * 0.4) * (1 - (c.sintomas.tontura || 0) * 0.4) * (1 - fraco * 0.3)); ser.mancando = c.manca; ser.mancada = c.mancada; this.#aparencia(ser, s, c); this.versao++;
  }
  /** Carne exposta, curativo e palidez para quem desenha. Listas só trocam quando mudam. */
  #aparencia(ser, s, c) { const a = ser.aparencia; if (!a) return; const FT = this.sim.dados.ferimentos, PT = this.sim.dados.partes; let fer = '', cur = ''; for (const f of s.f) { if (f.est === 'cicatriz') continue; const m = PT[f.parte].membro; if (f.cura || f.imob) { if (!cur.includes(f.parte)) cur += `${f.parte},`; } else if (FT[f.tipo].abre && f.agora > 0.32 && !fer.includes(m)) fer += `${m},`; } if (fer !== c.apFer) { c.apFer = fer; a.feridas = fer ? fer.slice(0, -1).split(',') : []; } if (cur !== c.apCur) { c.apCur = cur; a.curativos = cur ? cur.slice(0, -1).split(',') : []; } a.palidez = Math.round(limitar((0.9 - s.sangue) * 1.6, 0, 1) * 20) / 20; a.febril = Math.round(limitar(c.febre / 3, 0, 1) * 10) / 10; }
  // ---- desmaio e morte ------------------------------------------------------------------------------------------
  #desmaio(ser, s, c) {
    const B = this.B.sangue, r = this.sorteio; if (ser.desmaiado) { s.desmaio--; if (s.desmaio <= 0 && s.sangue > B.nao_acorda && s.crise < 0.9) this.acordarDoDesmaio(ser); return; } if (ser.dormindo) return;
    const deitado = s.repouso > 0.85 ? 0.35 : 1; let p = s.sangue < B.desmaia ? (0.015 + ((B.desmaia - s.sangue) / B.desmaia) * B.chance_desmaio * 0.35) * deitado : 0, motivo = 'sangue'; if (c.dor > this.B.dor.desmaia) { p += this.B.dor.chance_desmaio; if (!(s.sangue < B.desmaia)) motivo = 'dor'; } if ((c.sintomas.tontura || 0) > 0.75) { p += 0.012 * deitado; if (p < 0.02) motivo = 'tontura'; } if (s.crise > 0.7) p += 0.01;
    if (p > 0 && r.chance(p)) this.desmaiar(ser, r.entre(...B.desmaio_min), motivo);
  }
  /** Apaga a pessoa por alguns minutos de jogo. */
  desmaiar(ser, minutos, motivo = 'fraqueza') {
    if (ser.vivo === false || ser.desmaiado) return; const s = this.de(ser); ser.desmaiado = true; s.desmaio = minutos; if (this.ehJogador(ser)) { this.sim.acoes.cancelar('desmaio'); if (ser.dormindo) { ser.desmaiado = false; return; } ser.querer.x = ser.querer.z = 0; ser.fazer('caido', 0); if (ser.maos?.dir) this.soltarDaMao('dir'); this.sim.mudarVelocidade(1); this.sim.cronica.registrar(t('saude.cronica.desmaio'), 0.45, { tipo: 'desmaio' }); this.sim.mente.levarSusto?.('desmaio'); } else ser.pose = { acao: 'caido', t: 0, dur: 0 };
    this.recalcular(ser); this.sim.som.emitir({ tipo: 'corpo_cai', x: ser.x, z: ser.z, k: ser.k, fonte: ser }); this.sim.eventos.emitir('desmaiou', { ser, motivo, minutos });
  }
  acordarDoDesmaio(ser) { ser.desmaiado = false; this.de(ser).desmaio = 0; ser.pose = { acao: 'levantar', t: 0, dur: 1.4 }; this.recalcular(ser); this.sim.eventos.emitir('voltou_a_si', { ser }); if (this.ehJogador(ser)) this.dizer('voltou', rodizio(this.ditas, 'saude.voltou'), 'corpo', 1); }
  soltarDaMao(mao) { const j = this.sim.jogador, item = j.maos?.[mao]; if (!item) return false; const r = this.sim.comandos.lista.has('Largar') ? this.sim.comandos.lista.get('Largar').executar(this.sim, { item }) : null; if (j.maos[mao] === item) { j.maos[mao] = null; if (j.maos[mao === 'dir' ? 'esq' : 'dir'] === item) j.maos[mao === 'dir' ? 'esq' : 'dir'] = null; if (r === null) this.sim.itens.largar(item, j.x, j.z, j.k); } this.versao++; return true; }
  /** Única porta para a morte de gente (jogador ou npc): marca vivo = false, emite 'morte' e, no jogador, 'jogador:morreu'. causa: texto. */
  matar(alvo, causa) {
    if (!alvo || alvo.vivo === false) return; alvo.vivo = false; alvo.causaMorte = causa; alvo.desmaiado = false; alvo.vel = 0; alvo.morreuEm = this.sim.tempo.minutos; const jog = this.ehJogador(alvo); if (jog) { this.sim.acoes.cancelar('morte'); alvo.dormindo = false; alvo.fazer('morto', 0); this.sim.cronica.registrar(causa, 1, { tipo: 'morte' }); } else alvo.pose = { acao: 'morto', t: 0, dur: 0 };
    this.pingar(alvo, 0.6, 'poca'); this.sim.eventos.emitir('morte', { ser: alvo, causa }); if (jog) this.sim.eventos.emitir('jogador:morreu', { causa, linha: this.sim.cronica.linha() });
  }
  // ---- avisos ---------------------------------------------------------------------------------------------------
  /** Pensamento em primeira pessoa, com descanso (minutos de jogo) por assunto. */
  dizer(assunto, texto, tom = 'corpo', descanso = 60) { const c = this.cache(this.sim.jogador), agora = this.sim.tempo.minutos; if (c.avisos[assunto] !== undefined && agora - c.avisos[assunto] < descanso) return false; c.avisos[assunto] = agora; this.sim.eventos.emitir('frase', { texto, tom }); return true; }
  #avisar(j, s, c) {
    const n = 4 - faixa(s.sangue, [0.3, 0.5, 0.68, 0.84]); if (n > (c.nSangue || 0)) this.dizer(`sangue${n}`, frase(`saude.sangue.${n}`, this.sim.tempo.dia), 'corpo', 90); c.nSangue = n;
    if (j.desmaiado) return; const d = faixa(c.dor, [0.2, 0.42, 0.64, 0.84]); if (d > (c.nDor || 0) && d > 1) this.dizer(`dor${d}`, frase(`saude.dor.${d}`, `${this.sim.tempo.dia}.${d}`), 'corpo', 150); c.nDor = d;
    if (c.vaza > 0.12) this.dizer('vazando', frase('saude.sangrando', Math.floor(this.sim.tempo.minutos / 7)), 'corpo', 9); for (const f of s.f) if (f.cura && f.cura.suja > this.B.ferida.curativo_velho) { this.dizer('curativo_sujo', frase('saude.curativo_sujo', f.id + Math.floor(f.cura.suja * 5), { em: t(`saude.em.${f.parte}`), do: t(`saude.do.${f.parte}`) }), 'corpo', 200); break; }
  }
  // ---- doenças e bichos -------------------------------------------------------------------------------------------
  /** id em doencas.json (dengue, leptospirose, diarreia, tetano, gripe, pneumonia, insolacao, intoxicacao, picada_cobra, picada_escorpiao, picada_aranha, alergia, sangue_sujo, febre_passageira). dose 0..1 */
  adoecer(id, dose = 1, alvo = this.sim.jogador) { return this.doencas.pegar(alvo, id, dose); }
  /** Bicho peçonhento: 'cobra' | 'escorpiao' | 'aranha' (ou o id do bicho: jararaca). A roupa daquela parte pode segurar. */
  picar(alvo, bicho, parte) { return this.perigos.picar(alvo, bicho, parte); }
  // ---- telas ------------------------------------------------------------------------------------------------------
  quadro(alvo = this.sim.jogador) {
    const c = this.cache(alvo), agora = this.sim.segundos; if (c.quadro && c.quadroV === this.versao && agora - c.quadroS < 0.5) return c.quadro; const s = this.de(alvo), { partes, ferimentos } = this.sim.dados, eu = this.ehJogador(alvo); const inv = this.tratar.inventario(); const molhado = this.molhado(alvo);
    const q = { sangue: s.sangue, dor: c.dor, desmaiado: !!alvo.desmaiado, sangrando: Math.min(1, c.vaza), mancando: c.manca, resumo: this.#resumo(alvo, s, c), partes: [], doencas: this.doencas.frases(alvo, s, c), aviso: t('saude.aviso') };
    for (const id in partes) { const fs = []; for (const f of s.f) if (f.parte === id && (eu || !f.oculto)) fs.push({ id: f.id, tipo: f.tipo, nome: t('saude.nome_ferida', { tipo: t(ferimentos[f.tipo].nome), em: t(`saude.em.${id}`) }), estado: f.est, estadoNome: t(`saude.estado.${f.est}`), gravidade: f.est === 'cicatriz' ? f.grav : f.agora, sangra: Math.min(1, this.vaza(f)), infeccao: f.est === 'infectado', curativo: f.cura ? { tipo: f.cura.tipo, sujo: f.cura.suja, frase: t(`saude.curativo.${faixa(f.cura.suja, [0.3, 0.6, 0.85])}`) } : null, tala: f.imob ? f.imob.q : 0, imobilizada: !!f.imob, ponto: f.ponto || 0, costurada: f.ponto > 0, corpo: !!f.corpo, frase: this.descrever(f), tratamentos: f.est === 'cicatriz' ? [] : this.tratar.opcoes(alvo, f, inv) });
      const umid = Math.max(molhado, s.umid[id] || 0); let sg = 0, inf = 0, cob = 0, abertas = 0; for (const f of fs) { sg += f.sangra; if (f.infeccao) inf = 1; if (f.estado !== 'cicatriz') { abertas++; if (f.curativo || f.imobilizada) cob++; } } q.partes.push({ id, nome: t(partes[id].nome), dor: c.partes[id], sangramento: Math.min(1, sg), infeccao: !!inf, curativo: abertas > 0 && cob === abertas, protecao: this.protecao(alvo, id), umidade: umid, molhada: umid > 0.3, ferimentos: fs }); }
    c.quadro = q; c.quadroV = this.versao; c.quadroS = agora; return q;
  }
  descrever(f) { const v = { em: t(`saude.em.${f.parte}`), do: t(`saude.do.${f.parte}`) }; if (f.corpo && f.est !== 'infectado') return frase('saude.f.com_corpo', f.id, v); if (f.torta) return frase('saude.f.torta', f.id, v); if (f.est === 'aberto' && this.vaza(f) > 0.18) return frase('saude.f.jorrando', f.id, v); const base = `saude.f.${f.tipo}.${f.est}`; const a = frase(base, f.id, v); return a.startsWith('saude.f.') ? frase(`saude.f.geral.${f.est}`, f.id, v) : a; }
  #resumo(alvo, s, c) { if (alvo.desmaiado) return t('saude.resumo.desmaiado'); const n = 4 - faixa(s.sangue, [0.3, 0.5, 0.68, 0.84]); if (c.vaza > 0.12) return frase('saude.sangrando', s.f.length); if (n >= 2) return frase(`saude.sangue.${n}`, this.sim.tempo.dia); if (c.dor > 0.42) return frase(`saude.dor.${faixa(c.dor, [0.2, 0.42, 0.64, 0.84])}`, this.sim.tempo.dia); if (c.febre > 0.8) return frase('saude.resumo.febre', this.sim.tempo.dia); return frase(s.f.some((f) => f.est !== 'cicatriz') ? 'saude.resumo.leve' : 'saude.resumo.bem', this.sim.tempo.dia); }
  // ---- salvar -----------------------------------------------------------------------------------------------------
  salvar() { const j = this.sim.jogador, c = this.cache(j); return { n: this.n, ditas: { ...this.ditas }, proxSint: c.proxSint || 0, avisos: { ...c.avisos }, nSangue: c.nSangue || 0, nDor: c.nDor || 0, dor: c.dor, perigos: this.perigos.salvar(), doencas: this.doencas.salvar() }; }
  carregar(d) {
    this.n = Number.isInteger(d?.n) ? d.n : 0; this.ditas = d?.ditas && typeof d.ditas === 'object' ? { ...d.ditas } : {}; this.perigos.carregar(d?.perigos || {}); this.doencas.carregar(d?.doencas || {}); const j = this.sim.jogador; conferir(this.de(j), this.sim.dados); const c = this.cache(j); if (d?.avisos && typeof d.avisos === 'object') for (const k in d.avisos) if (Number.isFinite(d.avisos[k])) c.avisos[k] = d.avisos[k]; c.nSangue = limitar(Number(d?.nSangue) || 0, 0, 4); c.nDor = limitar(Number(d?.nDor) || 0, 0, 4); c.dor = limitar(Number(d?.dor) || 0, 0, 1); c.proxSint = Number(d?.proxSint) || 0; this.recalcular(j);
  }
}
const LADO = /_[ed]$/;
const LIVRES = new Set(['Anotar', 'ApagarNota', 'Acordar']);
const num = (v, a, b, p) => (typeof v === 'number' && Number.isFinite(v) ? limitar(v, a, b) : p);
/** Estado vindo de arquivo: tira o que não existe mais e traz cada número para a faixa certa. */
export function conferir(s, dados) {
  s.f = (Array.isArray(s.f) ? s.f : []).filter((f) => f && dados.partes[f.parte] && dados.ferimentos[f.tipo] && typeof f.id === 'string'); for (const f of s.f) { f.grav = num(f.grav, 0, 1, 0.3); f.agora = num(f.agora, 0, 1, f.grav); f.sangra = num(f.sangra, 0, 2, 0); f.sujo = num(f.sujo, 0, 1, 0); f.inf = num(f.inf, 0, 1, 0); if (f.cura) { f.cura.q = num(f.cura.q, 0, 1, 0.3); f.cura.suja = num(f.cura.suja, 0, 1, 0.5); } }
  s.doencas = (Array.isArray(s.doencas) ? s.doencas : []).filter((d) => d && dados.doencas[d.id]); for (const d of s.doencas) { d.t = num(d.t, 0, 1e6, 0); d.sev = num(d.sev, 0, 1, 0); } s.sangue = num(s.sangue, 0, 1, 1); s.crise = num(s.crise, 0, 1, 0); s.desmaio = num(s.desmaio, 0, 600, 0); s.repouso = num(s.repouso, 0, 1, 0.5); for (const k of ['imune', 'alivio', 'umid', 'sabe']) if (!s[k] || typeof s[k] !== 'object') s[k] = {}; for (const k in s.alivio) s.alivio[k] = num(s.alivio[k], 0, 1, 0); for (const k in s.umid) if (dados.partes[k]) s.umid[k] = num(s.umid[k], 0, 1, 0); else delete s.umid[k]; s.mole = num(s.mole, 0, 1e4, 0); return s;
}
