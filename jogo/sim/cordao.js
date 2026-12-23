// O CORDÃO: o gás verde em volta da região. Ninguém sai por terra nem por mar. De longe para perto: só sinais (aviso_m), ar que arde (gas_m, de 45 a 60 s até o fim)
// e a linha, onde se cai em linha_s segundos andando, correndo ou dirigindo. A forma da linha está em world/cordao_linha.js; os números, em data/balance/cordao.json.
//
// PARA QUEM USA DE FORA
//   folga(x, z)          metros até a linha que mata: positivo dentro, negativo depois dela
//   dose(x, z)           quanto o ar pesa ali, de 0 (bom) a 1 (na linha)
//   serve(x, z, min?)    dá para nascer, morar ou acontecer alguma coisa ali? (min: folga em metros, padrão faixa.nasce_m)
//   puxar(x, z, min?)    { x, z } o mesmo ponto, trazido para dentro até servir
//   fatores()            multiplicadores do corpo de quem está respirando aquilo (sim/corpo_estado.js usa)
//   nega(ser, x, z)      true se aquela pessoa se recusa a ir até ali (actors/npcs_andar.js usa)
//   sinal(x, z)          quanto do rádio chega: perto da beira só chiado
//   exposto, fim, fase, sequela, morte: o estado do jogador. linha: a Linha desta partida (o desenho e o mapa leem linha.campo e linha.versao)
// Eventos daqui: 'cordao:fase' { n } (1 garganta, 2 tosse, 3 olhos, 4 sangue, 5 tontura, 6 joelhos), 'cordao:linha' {}, 'cordao:recuou' {}.
import { Sistema } from './sistema.js';
import { limitar, misturar, degrauSuave } from '../core/contas.js';
import { t, frases } from '../core/texto.js';
import { NADA } from '../world/mundo.js';
import { linhaDaPartida, SEM_LINHA, beira } from '../world/cordao_linha.js';
import { virarTipo } from '../actors/serenado_mente.js';

const num = (v, r, a, b) => (Number.isFinite(v) ? limitar(v, a, b) : r); const UM = Object.freeze({});
export class Cordao extends Sistema {
  constructor(sim) { super(sim); this.meus = []; this.f = { velocidade: 1, visao: 1, equilibrio: 1, percepcao: 1, reacao: 1, recuperar: 1, correr: true }; this.rumo = { x: 0, z: 0 }; this.zerar(); this.sabe = false; this.vistos = new Set(); this.ditas = {}; this.mudo = {}; this.visto = false; }
  zerar() { /** 0..1: quanto já respirou. */ this.exposto = 0; /** 0..1: o relógio de depois da linha. */ this.fim = 0; this.fase = 0; this.sequela = 0; /** { x, z, dx, dz (rumo do gás), modo, texto } de quem morreu aqui, para a cena da morte. */ this.morte = null; this.pico = 0; this.tTosse = null; this.tJoelho = 0; this.tMuda = 0; this.tropecou = false; this.ondeFolga = 1e3; this.ativo = false; }
  get B() { return this.sim.dados['balance/cordao']; }
  get s() { return this.sim.sementes.para('cordao'); }
  ligar() {
    const { sim } = this, e = sim.eventos; /* só no mapa 2, e só quando o mundo declara que é o mapa de verdade: pátio de prova e mapa pequeno não têm cordão */ this.vale = sim.versaoMapa >= 2 && sim.mundo.gerador?.cordao === true; this.linha = this.vale ? linhaDaPartida(sim.dados) : SEM_LINHA; this.tOutros = 0; this.tSai = 20;
    e.em('jogador:nasceu', () => { this.zerar(); if (!sim.carregando) this.#ilha(sim.jogador, this.B.antigo.pessoa_m); }); e.em('jogador:voltou', () => this.#devolver()); e.em('mundo:pronto', () => { if (!this.visto) { this.visto = true; this.#antigo(); } });
    e.em('comando:feito', ({ nome, args }) => { if (nome === 'LerBilhete' && String(args?.obj?.textoId || args?.item?.textoId || '').startsWith('cordao.')) this.aprender(); });
  }
  comecar() { this.zerar(); this.visto = true; }
  // ---- perguntas -------------------------------------------------------------------------------------------------
  folga(x, z) { return this.linha.folga(x, z); }
  dose(x, z) { return limitar(1 - this.linha.folga(x, z) / this.B.faixa.gas_m, 0, 1); }
  serve(x, z, min = this.B.faixa.nasce_m) { return this.linha.folga(x, z) >= min; }
  puxar(x, z, min = this.B.faixa.nasce_m) { return this.linha.puxar(x, z, min); }
  sinal(x, z) { const f = this.linha.folga(x, z), v = this.B.faixa.vista_m; return f >= v ? 1 : misturar(0.12, 1, degrauSuave(0, v, f)); }
  /** Quanto de bicho ainda canta em volta do jogador: perto da beira, nada. */
  vida() { const F = this.B.faixa, f = this.vale ? this.linha.folga(this.sim.jogador.x, this.sim.jogador.z) : 1e3; return degrauSuave(F.gas_m, F.aviso_m + 70, f); }
  nega(ser, x, z) { const P = this.B.outros.gente_para_m, f = this.linha.folga(x, z); return f < P && ser !== this.sim.jogador && f < this.linha.folga(ser.x, ser.z) - 0.5; }
  /** Quem segue o jogador para onde o ar ainda presta, e diz por quê. */
  recusou(ser) { if (!ser.segue || ser.dormindo) return; const m = this.sim.tempo.minutos; if (m - (ser.negouGas ?? -1e9) < this.B.outros.gente_fala_min) return; ser.negouGas = m; this.fala(ser, 'cordao.gente.para'); }
  fala(ser, chave) { const texto = this.#uma(chave); if (texto) this.sim.eventos.emitir('fala', { ser, texto, dur: Math.max(2.6, texto.length * 0.07) }); }
  /** Leu, ouviu ou viu: a beira inteira passa a aparecer no mapa de papel. */
  aprender() { this.sabe = true; }
  conhece(x, z) { return this.sabe || this.vistos.has(this.#bloco(x, z)); }
  #bloco(x, z) { const b = this.B.mapa.bloco_m; return Math.floor(x / b) + Math.floor(z / b) * 64; }
  /** Multiplicadores do corpo. O mesmo objeto sempre; devolve vazio quando não há nada a dizer. */
  fatores() {
    if (!(this.exposto > 0.02 || this.fim > 0 || this.sequela > 0.02)) return UM; const { f } = this, C = this.B.corpo, F = this.B.fases, e = degrauSuave(F[1] * 0.6, 1, this.exposto), l = degrauSuave(0.12, 0.8, this.fim), p = 1 - this.B.fim.pesa * l;
    f.velocidade = misturar(1, C.velocidade, e) * p; f.visao = misturar(1, C.visao, Math.max(e, l)); f.equilibrio = misturar(1, C.equilibrio, e); f.percepcao = misturar(1, C.percepcao, e); f.reacao = misturar(1, C.reacao, Math.max(e, l)); f.recuperar = 1 - this.B.sequela.folego * Math.max(this.sequela, e); f.correr = this.exposto < C.corre_ate && this.fim < 0.34; return f;
  }
  /** Quanto o que está no rosto segura, 0..1. Pano molhado ajuda um pouco mais que pano seco. */
  protecao(ser) { const p = this.sim.saude.peca(ser, 'rosto'); let v = this.sim.saude.doencas.filtro(ser); const D = this.B.dose; if (p?.id && v < 0.5 && v > 0 && (p.umid || 0) >= D.molhado_de) v += D.pano_molhado; return Math.min(1, v); }
  // ---- o passo ---------------------------------------------------------------------------------------------------
  passo(dt) {
    if (!this.vale) return; const { sim, B } = this, j = sim.jogador; this.#carros(dt); if ((this.tOutros -= dt) <= 0) { const p = 0.25 - this.tOutros; this.tOutros = 0.25; this.#outros(Math.min(p, 0.5)); } if (!j.vivo) return;
    const f = (this.ondeFolga = this.linha.folga(j.x, j.z)); const longe = f > B.faixa.vista_m + 20; if (longe && !this.ativo) return; const mexe = this.exposto > 0 || this.fim > 0 || this.sequela > 0; this.ativo = !longe || mexe;
    this.#ver(f, dt); if (f >= B.faixa.gas_m && !mexe) return; if (j.dormindo && f < B.faixa.gas_m * 0.96) { sim.sono.acordar('fumaca'); this.#dizer('dormiu', 'cordao.dormiu', 'medo', 30); }
    const d = limitar(1 - f / B.faixa.gas_m, 0, 1), D = B.dose, prot = d > 0 ? this.protecao(j) : 0; if (d > 0) this.#filtro(j, d, dt, prot);
    if (f > 0) {
      this.fim = Math.max(0, this.fim - dt / B.fim.volta_s); if (this.fim === 0) this.tropecou = false; const meu = sim.veiculos.meu, fechado = meu && meu.f?.m?.bitola;
      if (d > 0.02) this.exposto = Math.min(1, this.exposto + (d ** D.expoente / D.encher_s) * (1 - prot * D.mascara) * (fechado ? D.carro : 1) * (j.andar === 'correr' ? D.corre : 1) * dt); if (d < 0.12) this.exposto = Math.max(0, this.exposto - (1 - d / 0.12) * (dt / D.limpa_s));
      if (this.exposto >= 1) this.fim = Math.max(this.fim, 0) + dt * (1 / B.fim.volta_s + 1 / D.cai_s);
    } else {
      if (this.fim === 0) { this.#dizer('linha', 'cordao.linha', 'medo', 0); sim.eventos.emitir('cordao:linha', {}); }
      this.fim += dt / (B.fim.linha_s + B.fim.mascara_s * limitar((prot - 0.5) / 0.47, 0, 1)); this.exposto = Math.max(this.exposto, misturar(B.fim.minimo, 1, Math.min(1, this.fim)));
      if (this.fim > B.fim.tropeca_em && !this.tropecou) { this.tropecou = true; if (sim.animais.monta?.atual) sim.animais.monta.apear('jogado'); j.cairNoChao(0.8, 'cordao'); }
    }
    if (this.fim >= 1) return void this.#morrer(j, f); this.#fases(j, f, dt); this.#tossir(j, dt, prot); this.pico = Math.max(this.pico, this.exposto); const S = B.sequela; if (this.exposto > S.de) this.sequela = Math.max(this.sequela, (this.exposto - S.de) / (1 - S.de)); if ((this.tMuda -= dt) <= 0) { this.tMuda = 0.25; sim.corpo.mudou(); }
  }
  /** Corpo reagindo: cada degrau avisa uma vez e mexe em alguma coisa. */
  #fases(j, f, dt) {
    const { sim, B } = this, F = B.fases; let n = 0; while (n < F.length && this.exposto >= F[n]) n++; if (n > this.fase) {
      this.fase = n; sim.eventos.emitir('cordao:fase', { n }); if (this.fim === 0) this.#dizer(`fase${n}`, `cordao.fase.${n}`, n > 3 ? 'medo' : 'corpo', 1); if (n >= 4) { sim.saude.pingar(j, 0.18, 'pingo'); j.aparencia.sangue = Math.min(1, (j.aparencia.sangue || 0) + 0.04); } if (n === 2) sim.mente.abalar?.({ panico: 0.22, estresse: 0.15 }); if (n === 5) sim.mente.abalar?.({ panico: 0.3 });
    } else if (n < this.fase) { this.fase = n; if (!n && this.pico >= F[1]) { this.#dizer('voltou', 'cordao.voltou', 'corpo', 60); if (this.pico >= F[2]) sim.cronica.registrar(this.#uma('cordao.cronica.voltou'), 0.45, { tipo: 'cordao' }); this.pico = 0; } }
    if (j.veiculo || j.dormindo || j.noChao > 0 || sim.animais.monta?.atual) return; const tonto = Math.max(degrauSuave(F[4] * 0.85, 1, this.exposto), degrauSuave(0.2, 0.6, this.fim)); if (tonto > 0 && j.vel > 0.2) { const g = j.rumo ?? j.ang, lado = Math.sin(sim.segundos * 1.9) * B.corpo.balanco_m_s * tonto * dt; sim.mundo.mover(j, Math.cos(g) * lado, -Math.sin(g) * lado); }
    if (n >= 6 && this.fim === 0 && (this.tJoelho -= dt) <= 0) { this.tJoelho = B.corpo.joelho_cada_s; j.cairNoChao(B.corpo.joelho_s, 'cordao'); }
  }
  #tossir(j, dt, prot) {
    const { sim } = this, T = this.B.tosse, F = this.B.fases, gas = this.exposto >= F[1], resto = this.sequela > 0.04; if (!gas && !resto) { this.tTosse = null; return; } this.tTosse ??= gas ? 0.8 : this.s.entre(...T.sequela_cada_s); if (gas) this.tTosse = Math.min(this.tTosse, T.cada_s[0]); if ((this.tTosse -= dt) > 0) return;
    this.tTosse = gas ? misturar(T.cada_s[0], T.cada_s[1], this.exposto) * this.s.entre(0.75, 1.25) : this.s.entre(...T.sequela_cada_s) / (0.45 + 0.55 * this.sequela); if (j.dormindo && !gas) return; const alto = gas ? misturar(T.alcance_m[0], T.alcance_m[1], this.exposto) : T.sequela_alcance_m * (0.5 + 0.5 * this.sequela), abafa = j.querer.agachar || prot > 0.5 ? 0.55 : 1;
    sim.som.emitir({ tipo: 'tosse', x: j.x, z: j.z, k: j.k, fonte: j, alcance: alto * abafa }); sim.corpo.gastar(gas ? 0.05 : 0.02, 0); if (j.pose.acao === 'parado' && j.vel < 0.4 && !j.veiculo && !j.dormindo) j.fazer('engasgar', 0.9); if (!gas) this.#dizer('sequela', 'cordao.sequela', 'corpo', 90); else if (this.exposto > F[3]) sim.saude.pingar(j, 0.14, 'pingo');
  }
  #filtro(j, d, dt, prot) { const p = this.sim.saude.peca(j, 'rosto'); if (!p?.id || prot < 0.5) return; const antes = p.cond ?? 1; p.cond = Math.max(0, antes - (d * dt) / this.B.dose.gasta_s); this.#dizer('mascara', 'cordao.dono.mascara', 'corpo', 240); if (antes > 0.4 && p.cond <= 0.4) this.#dizer('filtro', 'cordao.filtro', 'corpo', 5); if (antes > 0.08 && p.cond <= 0.08) this.#dizer('filtro_fim', 'cordao.filtro_fim', 'medo', 5); }
  #morrer(j, f) {
    const { sim } = this, v = sim.veiculos.meu; let modo = 'pe'; if (v) modo = sim.dados.veiculos[v.modelo]?.classe === 'barco' ? 'barco' : 'carro'; else if (sim.animais.monta?.atual) modo = 'cavalo'; else if (/^agua/.test(j.pisoNome || '')) modo = 'agua'; else if (f > 0) modo = 'faixa'; else if (this.protecao(j) > 0.5) modo = 'mascara';
    this.fim = 1; this.exposto = 1; this.fase = 7; this.paraFora(j.x, j.z); this.morte = { x: j.x, z: j.z, modo, dx: this.rumo.x, dz: this.rumo.z, texto: this.#uma('cordao.fim') }; if (f <= 0) sim.cronica.registrar(this.#uma('cordao.cronica.chegou'), 0.95, { tipo: 'cordao' }); sim.saude.matar(j, t(`cordao.causa.${modo}`));
  }
  /** Direção em que o gás engrossa, em this.rumo. */
  paraFora(x, z) { const r = this.linha.paraDentro(x, z, this.rumo); r.x = -r.x; r.z = -r.z; return r; }
  // ---- o que se vê e se guarda -------------------------------------------------------------------------------------
  #ver(f, dt) {
    if ((this.tVer = (this.tVer ?? 0) - dt) > 0) return; this.tVer = 1; const { sim, B } = this, j = sim.jogador; if (j.dormindo) return; const b = B.mapa.bloco_m;
    if (f < B.mapa.ve_m) for (let z = -1; z <= 1; z++) for (let x = -1; x <= 1; x++) { const px = j.x + x * b * 0.7, pz = j.z + z * b * 0.7; if (this.linha.folga(px, pz) < B.faixa.aviso_m) this.vistos.add(this.#bloco(px, pz)); }
    if (f > B.faixa.aviso_m || sim.mundo.coberto(Math.floor(j.x), Math.floor(j.z), j.k)) return; const r = this.paraFora(j.x, j.z), mar = this.#mar(j.x + r.x * 60, j.z + r.z * 60); if (this.#dizer('ve', mar ? 'cordao.ve_mar' : 'cordao.ve_longe', 'mundo', 720) && !this.mudo.cronica) { this.mudo.cronica = 1; sim.cronica.registrar(this.#uma('cordao.cronica.viu'), 0.3, { tipo: 'cordao' }); }
    if (f < B.faixa.gas_m + 46 && f > B.faixa.gas_m) this.#dizer('quieto', 'cordao.quieto', 'mundo', 720); if (f < 44 && f > 0 && this.fase < 4) this.#dizer('ultimo', this.s.chance(0.5) ? 'cordao.ultimo' : 'cordao.vi_gente', 'medo', 720); if (f < B.faixa.gas_m * 0.9 && sim.veiculos.meu?.f?.m?.bitola) this.#dizer('vidro', 'cordao.vidro', 'medo', 720);
  }
  #mar(x, z) { const m = this.sim.mundo, X = Math.floor(x), Z = Math.floor(z); return m.pronto(X, Z) && this.sim.mapa.regiaoEm(x, z) === 'agua'; }
  minuto() { this.#radio(); if (this.sequela > 0) { const antes = this.sequela; if (this.exposto <= this.B.sequela.de) this.sequela = Math.max(0, this.sequela - 1 / (this.B.sequela.horas * 60)); if (antes > 0 && this.sequela === 0) { this.#dizer('sem', 'cordao.sequela_fim', 'corpo', 0); this.sim.corpo.mudou(); } } }
  /** Perto da beira, no meio do chiado, uma voz que não é daqui. Cada frase uma vez por partida, na ordem. */
  #radio() {
    const { sim, B } = this, j = sim.jogador; if (!this.vale || !j.vivo || j.dormindo || !(this.ondeFolga < B.faixa.vista_m) || this.fim > 0) return; const l = frases('cordao.radio.beira'), n = this.mudo.vozes || 0, m = sim.tempo.minutos; if (n >= l.length || m - (this.mudo.voz ?? -1e9) < B.radio.descanso_min || !this.s.chance(B.radio.chance_min) || !sim.radio.aparelho()) return;
    this.mudo.voz = m; this.mudo.vozes = n + 1; sim.eventos.emitir('radio', { texto: l[n], voz: 'aberta', estacao: t('cordao.radio.nome'), id: 'aberta', sinal: 0.45 }); if (n >= 1) this.aprender();
  }
  #uma(chave) { const l = frases(chave); if (!l.length) return ''; const n = (this.ditas[chave] = ((this.ditas[chave] ?? this.s.inteiro(0, l.length - 1)) + 1) % l.length); return l[n]; }
  /** Pensamento em voz alta. descanso: minutos de jogo até poder repetir o assunto. */
  #dizer(assunto, chave, tom, descanso) { const m = this.sim.tempo.minutos; if (this.mudo[assunto] !== undefined && m - this.mudo[assunto] < descanso) return false; this.mudo[assunto] = m; const texto = this.#uma(chave); if (!texto) return false; this.sim.eventos.emitir('frase', { texto, tom }); return true; }
  // ---- carro, barco, gente, bicho e serenado -----------------------------------------------------------------------
  /** Motor sem ar engasga na faixa e morre na linha; dali em diante as rodas travam aos poucos: velocidade nenhuma atravessa. */
  #carros(dt) {
    const V = this.sim.veiculos, C = this.B.carro; for (const v of V.ativos) {
      if (beira(v.x, v.z) > 900) continue; const f = this.linha.folga(v.x, v.z), d = 1 - f / this.B.faixa.gas_m; if (d <= 0) { v.gas = 0; continue; } if (f > 0) { v.gas = 0; if (v.motor === 'ligado' && d > C.engasga_em && (v.tGas = (v.tGas ?? 1) - dt) <= 0) { v.tGas = this.s.entre(...C.engasga_cada_s) * (1.6 - d); v.engasgo = Math.max(v.engasgo || 0, 0.35 + d * 0.8); if (V.dentro(v)) V.dizer('veiculos.engasga.gas', 'corpo', 20); } continue; }
      if (v.motor === 'ligado') V.morrer(v, 'gas'); v.partida = null; v.gas = Math.min(9, (v.gas || 0) + dt); if (V.modelo(v).classe === 'barco') { const q = Math.exp(-C.barco_freia * dt); v.vx *= q; v.vz *= q; } else v.segura = (v.segura || 0) + misturar(C.trava_g[0], C.trava_g[1], Math.min(1, v.gas / C.trava_s)) * 9.8 * (v.f?.massa || V.modelo(v).massa || 1000);
    }
  }
  #outros(dt) {
    const { sim, B } = this, O = B.outros, j = sim.jogador, meu = sim.veiculos.meu, seg = this.B.fim.linha_s; for (const s of [...sim.npcs.lista]) {
      if (!s.vivo || beira(s.x, s.z) > 900) continue; const f = this.linha.folga(s.x, s.z); if (f <= 0) { s.gas = (s.gas || 0) + dt; if (s.gas >= seg) sim.saude.matar(s, t('cordao.causa.outro')); continue; } s.gas = 0; if (!s.segue || s.dormindo || !j.vivo) continue; if (meu && s.veiculo === meu.id) { if (f < O.gente_para_m + 40) this.#gritar(s, 'cordao.gente.carro'); } else if (this.ondeFolga < O.gente_para_m * 0.5 && Math.hypot(s.x - j.x, s.z - j.z) < 90) this.#gritar(s, 'cordao.gente.chama');
    }
    for (const a of [...sim.animais.lista]) {
      if (!a.vivo || a.colo || beira(a.x, a.z) > 900) continue; const f = this.linha.folga(a.x, a.z); if (f <= 0) { a.gas = (a.gas || 0) + dt; if (a.gas >= seg) { sim.animais.matar(a, 'gas'); continue; } } else a.gas = 0; if (f < O.bicho_foge_m) { const r = this.paraFora(a.x, a.z); a.perigo = { ser: null, x: a.x + r.x * 5, z: a.z + r.z * 5, d: 5, nota: 1, quando: sim.segundos, como: 'ouviu' }; if (sim.animais.monta?.atual === a) sim.animais.monta.assustou(a, 0.09); }
    }
    for (const s of sim.serenados.lista) { if (!s.vivo || beira(s.x, s.z) > 900 || this.linha.folga(s.x, s.z) > -2) { s.gas = 0; continue; } s.gas = (s.gas || 0) + dt; if (s.gas >= O.sereno_muda_s && s.tipo !== 'encharcado' && s.tipo !== 'coro' && !s.chefe) { virarTipo(s, 'encharcado'); s.umid = 1; s.agua = sim.dados['balance/ameaca'].evolui.agua_min; s.doGas = true; } }
    if (j.vivo && !j.dormindo && this.ondeFolga < B.faixa.aviso_m) this.#sair(dt);
  }
  #gritar(s, chave) { const m = this.sim.tempo.minutos; if (m - (s.gritouGas ?? -1e9) < 4) return; s.gritouGas = m; this.fala(s, chave); }
  /** Do verde sai gente que não devia estar de pé: encharcada, atraída pela tosse. */
  #sair(dt) {
    const { sim } = this, O = this.B.outros, j = sim.jogador, f = this.ondeFolga; this.tSai -= dt * (this.fase >= 2 ? 1.8 : 1); if (this.tSai > 0) return; this.tSai = this.s.entre(...O.sai_cada_s); if (f < 4 || f > O.sai_longe_m[1] * 2 || !((sim.opcoes.populacao ?? 1) > 0) || sim.populacao.semGente(j.x, j.z)) return; let tem = 0; for (const s of sim.serenados.lista) if (s.vivo && s.doGas) tem++; let quer = Math.min(this.s.inteiro(...O.sai_quantos), O.sai_max - tem); const r = this.paraFora(j.x, j.z), g0 = Math.atan2(r.x, r.z), m = sim.mundo;
    for (let i = 0; i < 14 && quer > 0; i++) { const g = g0 + this.s.entre(-0.9, 0.9), d = Math.max(this.s.entre(...O.sai_longe_m), f + 6), x = Math.floor(j.x + Math.sin(g) * d), z = Math.floor(j.z + Math.cos(g) * d); if (this.linha.folga(x, z) > -3 || !m.pronto(x, z) || Number.isNaN(m.altura(x, z, 0)) || m.solido(x, z, 0) || m.comodo(x, z, 0)) continue; const s = sim.serenados.criar({ tipo: 'encharcado', x: x + 0.5, z: z + 0.5, k: 0, umid: 1, marcas: true, estado: 'investigando', mem: { vale: true, x: j.x, z: j.z, k: j.k, ha: 0, certeza: 0.6, origem: 'som', vx: 0, vz: 0 } }); if (s) { s.doGas = true; quer--; } }
  }
  // ---- nascer, voltar e mundo antigo -------------------------------------------------------------------------------
  /** Ninguém nasce respirando aquilo: onde a pessoa nasce, a linha dá a volta. */
  #ilha(q, r) { if (!this.vale || this.linha.folga(q.x, q.z) >= this.B.faixa.gas_m + 20) return; this.recuar({ x: Math.round(q.x), z: Math.round(q.z), r, casa: true }); }
  recuar(r) { this.meus.push(r); this.linha.abrir(r); this.sim.eventos.emitir('cordao:recuou', {}); }
  /** Mundo salvo antes do cordão existir: a linha contorna a casa, a cama e o lugar onde a pessoa estava. */
  #antigo() { const { sim } = this, A = this.B.antigo; for (const b of sim.construcao.lar.lista || []) if (Number.isFinite(b.x)) this.#ilha(b, Math.max(A.casa_m, Math.hypot(b.x1 - b.x0, b.z1 - b.z0) / 2 + 14)); let l = []; try { l = sim.mapa.seguros(); } catch { l = []; } for (const p of l.slice(0, 6)) if (Number.isFinite(p.x) && Number.isFinite(p.z)) this.#ilha(p, A.casa_m); this.#ilha(sim.jogador, A.pessoa_m); }
  /** Morte que não é o fim: quem acorda, acorda do lado de dentro, sem o gás no peito. A linha não sai do lugar por isso. */
  #devolver() {
    const { sim } = this, j = sim.jogador, m = sim.mundo; this.zerar(); this.sequela = 0.6; if (this.serve(j.x, j.z, this.B.faixa.gas_m + 10)) return; const d = { x: 0, z: 0 }; let x = j.x, z = j.z, bom = null; for (let i = 0; i < 120 && this.linha.folga(x, z) < this.B.faixa.nasce_m; i++) { this.linha.paraDentro(x, z, d); x += d.x * 4; z += d.z * 4; const X = Math.floor(x), Z = Math.floor(z), k = m.pronto(X, Z) ? m.camadaAbaixo(X, Z, 1e6) : NADA; if (k !== NADA && !Number.isNaN(m.altura(X, Z, k)) && !m.solido(X, Z, k)) bom = { x: X + 0.5, z: Z + 0.5, k }; } if (bom) j.por(bom.x, bom.z, bom.k);
  }
  salvar() { return { v: 1, exposto: this.exposto, fim: this.fim, sequela: this.sequela, pico: this.pico, recuos: this.meus, sabe: this.sabe, vistos: [...this.vistos], mudo: this.mudo, morte: this.morte }; }
  carregar(d) {
    this.zerar(); this.visto = true; if (!d || typeof d !== 'object') return; this.exposto = num(d.exposto, 0, 0, 1); this.fim = num(d.fim, 0, 0, 0.99); this.sequela = num(d.sequela, 0, 0, 1); this.pico = num(d.pico, 0, 0, 1); this.sabe = d.sabe === true; this.vistos = new Set((Array.isArray(d.vistos) ? d.vistos : []).filter(Number.isInteger).slice(0, 2000)); this.mudo = {}; for (const [k, v] of Object.entries(d.mudo || {})) if (Number.isFinite(v)) this.mudo[k] = v;
    this.meus = (Array.isArray(d.recuos) ? d.recuos : []).filter((r) => r && Number.isFinite(r.x) && Number.isFinite(r.z) && r.r > 0 && r.r < 400).slice(0, 40).map((r) => ({ x: r.x, z: r.z, r: r.r, casa: true })); if (this.vale) this.linha = linhaDaPartida(this.sim.dados, this.meus); this.ativo = true; const q = d.morte; if (q && [q.x, q.z, q.dx, q.dz].every(Number.isFinite)) this.morte = { x: q.x, z: q.z, dx: q.dx, dz: q.dz, modo: String(q.modo), texto: String(q.texto || '').slice(0, 300) }; let n = 0; while (n < this.B.fases.length && this.exposto >= this.B.fases[n]) n++; this.fase = n;
  }
}
