// Pesca em lago, açude, rio, mangue e mar: linha, covo e tarrafa. O peixe responde à hora, ao tempo, à isca, ao barulho e a quem já pescou ali.
import { Sistema } from './sistema.js';
import { limitar, degrauSuave } from '../core/contas.js';
import { PISO } from '../world/tabelas.js';
import { t } from '../core/texto.js';
import { tem, itensPerto, acharItem, aoAlcance, ferramenta, pertoDaCelula, pertoDoObjeto, impedido, agir, frase, aviso, nomeItem, entregar } from './criaturas_util.js';

const f = (k, v) => t(`criaturas.pesca.${k}`, v), m = (k, v) => t(`criaturas.motivo.${k}`, v);
const RASA = PISO.agua_rasa, FUNDA = PISO.agua_funda, MANGUE = PISO.lama_mangue, AREIA = PISO.areia, MOLHADA = PISO.areia_molhada;
const VAZIO = Object.freeze({ tipo: null, funda: false, perto: 0 });

export class Pesca extends Sistema {
  constructor(sim) {
    super(sim); this.b = sim.dados['balance/criaturas'].pesca;
    /** Pescaria em curso, ou null: { metodo: 'linha'|'tarrafa', x, z, k, agua, fase: 'esperando'|'puxou', falta (min), janela (s), pegos, item, isca } */ this.atual = null;
    /** "bx_bz" → { n 0..1 (quanto ainda há), dia, susto 0..1, quando (min) } */ this.pontos = {}; this.aguas = new Map();
  }
  ligar() {
    const { comandos, interacoes, eventos } = this.sim; const reg = (nome, validar, executar) => comandos.registrar(nome, { validar, executar }); const T = this.b.tempos;
    // Barulho alto perto da água espanta o cardume.
    eventos.em('som', (s) => { const a = this.atual; if (a && s.alcance >= 9 && s.fonte !== a && !(s.tipo === 'agua')) { const d = Math.hypot(s.x - a.x, s.z - a.z); if (d < s.alcance * 0.7) this.assustar(a.x, a.z, limitar((1 - d / (s.alcance * 0.7)) * 0.5, 0, 0.6)); } });
    eventos.em('celula:mudou', () => this.aguas.clear());

    reg('Pescar', (s, a) => this.podePescar(a), (s, a) => { this.#lancar(a); });
    reg('Fisgar', () => (this.atual?.fase === 'puxou' ? null : m('nada_puxou')), () => { this.#puxar(this.b.fisga.na_mao); });
    reg('PararPesca', () => (this.atual ? null : m('nada_puxou')), () => { this.sim.acoes.cancelar('parou'); });
    reg('JogarTarrafa', (s, { x, z, item }) => impedido(s) || (!this.aguaEm(x, z).tipo ? m('sem_agua_ali') : !pertoDaCelula(s, x, z, this.b.alcance.tarrafa) ? t('motivo.longe') : this.aguaEm(x, z).funda ? m('fundo_demais') : !(item ?? this.rede()) ? m('sem_tarrafa') : null), (s, { x, z, item }) => this.#tarrafa(x, z, item ?? this.rede()));
    reg('ArmarCovo', (s, { x, z, k = 0, item }) => impedido(s) || (!this.aguaEm(x, z, k).tipo ? m('sem_agua_ali') : !pertoDaCelula(s, x, z, this.b.alcance.covo) ? t('motivo.longe') : s.mundo.objetosEm(x, z, k).some((o) => o.tipo === 'covo_pesca') ? m('ja_tem_covo') : !(item ?? this.covo()) ? m('sem_covo') : null), (s, { x, z, k = 0, item, isca }) => {
      const c = item ?? this.covo(), i = isca ?? this.melhorIsca('covo'); if (!aoAlcance(s, c)) return { ok: false, motivo: m('sem_covo') }; agir(s, { nome: f('acao.armar_covo'), minutos: T.armar_covo, pose: 'agachar_mexer', som: { tipo: 'agua', cada: 3 }, alvo: { x: x + 0.5, z: z + 0.5 }, aoFim: () => { if (!aoAlcance(s, c)) return; const cond = c.cond ?? 1; s.itens.gastar(c, 1); if (i && aoAlcance(s, i)) s.itens.gastar(i, 1); s.mundo.por({ tipo: 'covo_pesca', x, z, k, r: 0, meu: true, armado: s.tempo.minutos, isca: i?.tipo ?? null, cond }); s.habilidades.usar('pesca', 0.3, 0.3); frase(s, f(i ? 'covo_armado' : 'covo_sem_isca')); } });
    });
    reg('RecolherCovo', (s, { obj }) => impedido(s) || (obj?.tipo !== 'covo_pesca' ? m('sem_covo') : !pertoDoObjeto(s, obj, 2.4) ? t('motivo.longe') : null), (s, { obj, rearmar = false }) => agir(s, { nome: f(rearmar ? 'acao.ver_covo' : 'acao.tirar_covo'), minutos: T.tirar_covo, pose: 'agachar_mexer', som: { tipo: 'agua', cada: 2.5 }, alvo: { x: obj.x + 0.5, z: obj.z + 0.5 }, aoFim: () => this.#abrirCovo(obj, rearmar) }));
    reg('ImprovisarLinha', (s) => impedido(s) || (!this.#fio() ? m('sem_fio') : !this.#anzol() ? m('sem_anzol') : null), (s) => { agir(s, { nome: f('acao.linha'), minutos: T.linha, pose: 'mexer', aoFim: () => { const fio = this.#fio(), a = this.#anzol(); if (!fio || !a) return; s.itens.gastar(fio, 1); s.itens.gastar(a, 1); const cond = limitar(0.5 + s.habilidades.nivel('pesca') * 0.05, 0.4, 1); s.itens.dar(s.itens.criar('linha_mao', { cond })); s.habilidades.usar('pesca', 0.4, 0.3); frase(s, f('fez_linha')); } }); });
    reg('ImprovisarCovo', (s) => impedido(s) || (this.#garrafas().n < this.b.covo.garrafas ? m('faltam_garrafas', { n: this.b.covo.garrafas }) : !this.#fio() ? m('sem_fio') : !ferramenta(s, 'faca', 'tesoura', 'facao', 'caco') ? m('sem_corte') : null), (s) => { agir(s, { nome: f('acao.covo'), minutos: T.covo, pose: 'agachar_mexer', som: { tipo: 'enfaixar', cada: 3 }, aoFim: () => { let falta = this.b.covo.garrafas; const g = this.#garrafas(), fio = this.#fio(); if (g.n < falta || !fio) return; for (const i of g.itens) { const q = Math.min(falta, i.qtd || 1); s.itens.gastar(i, q); falta -= q; if (!falta) break; } s.itens.gastar(fio, 1); s.itens.dar(s.itens.criar('covo', { cond: 0.75 })); s.habilidades.usar('pesca', 0.5, 0.35); frase(s, f('fez_covo')); } }); });
    reg('RemendarTarrafa', (s, { item }) => impedido(s) || (!item || !tem(s, item, 'rede') ? m('sem_tarrafa') : (item.cond ?? 1) > 0.92 ? m('rede_boa') : !this.#fio() ? m('sem_fio') : null), (s, { item }) => { agir(s, { nome: f('acao.remendar'), minutos: T.remendar, pose: 'mexer', aoFim: () => { const fio = this.#fio(); if (!fio || !aoAlcance(s, item)) return; s.itens.gastar(fio, 1); item.cond = Math.min(1, (item.cond ?? 1) + 0.3 + s.habilidades.nivel('pesca') * 0.02); s.habilidades.usar('pesca', 0.3, 0.3); } }); });
    reg('CavarMinhoca', (s, { x, z, k = 0 }) => impedido(s) || (!pertoDaCelula(s, x, z) ? t('motivo.longe') : !this.#temMinhoca(x, z, k) ? m('chao_sem_minhoca') : null), (s, { x, z, k = 0 }) => { const e = ferramenta(s, 'enxada', 'pa', 'pedreiro'); agir(s, { nome: f('acao.minhoca'), minutos: T.minhoca * (e ? 1 : 1.8), pose: 'cavar', som: { tipo: 'cavar', cada: 2.4 }, alvo: { x: x + 0.5, z: z + 0.5 }, aoFim: () => { const r = s.sementes.para('pesca'), umido = this.#temMinhoca(x, z, k); const n = Math.round(r.entre(0, 4) * umido + (umido > 0.6 ? 1 : 0)); if (n > 0) { s.itens.dar(s.itens.criar('isca', { qtd: n })); aviso(s, f('achou_minhoca', { n }), 'bom'); } else frase(s, f('sem_minhoca')); s.habilidades.usar('pesca', 0.1, 0.15); } }); });

    interacoes.registrar((s, a) => {
      if (a.tipo === 'celula') { const x = Math.floor(a.x), z = Math.floor(a.z), k = a.k ?? 0, l = []; if (this.atual) { if (this.atual.fase === 'puxou') l.push({ texto: f('op.fisgar'), comando: 'Fisgar', args: {}, prioridade: 20 }); l.push({ texto: f('op.parar'), comando: 'PararPesca', args: {}, prioridade: 2 }); return l; } const ag = this.aguaEm(x, z, k); if (!ag.tipo) return this.#temMinhoca(x, z, k) && (tem(s, s.jogador.maos.dir, 'enxada') || tem(s, s.jogador.maos.dir, 'pa')) ? [{ texto: f('op.minhoca'), comando: 'CavarMinhoca', args: { x, z, k }, prioridade: -4 }] : null; const linha = this.linha();
        l.push({ texto: f(linha?.tipo === 'vara_pesca' ? 'op.vara' : 'op.linha'), comando: 'Pescar', args: { x, z, k }, prioridade: 9 }); if (!linha && this.#fio() && this.#anzol()) l.push({ texto: f('op.fazer_linha'), comando: 'ImprovisarLinha', args: {}, prioridade: 8 }); if (this.rede()) l.push({ texto: f('op.tarrafa'), comando: 'JogarTarrafa', args: { x, z }, prioridade: 7 }); if (this.covo()) l.push({ texto: f('op.covo'), comando: 'ArmarCovo', args: { x, z, k }, prioridade: 6 }); return l; }
      if (a.tipo === 'objeto' && a.obj.tipo === 'covo_pesca') return [{ texto: f('op.ver_covo'), comando: 'RecolherCovo', args: { obj: a.obj, rearmar: true }, prioridade: 8 }, { texto: f('op.tirar_covo'), comando: 'RecolherCovo', args: { obj: a.obj }, prioridade: 7 }];
      if (a.tipo === 'item') { const i = a.item, l = []; if (tem(s, i, 'barbante')) l.push({ texto: f('op.fazer_linha'), comando: 'ImprovisarLinha', args: {}, prioridade: 2 }); if (i.tipo === 'garrafa_pet') l.push({ texto: f('op.fazer_covo'), comando: 'ImprovisarCovo', args: {}, prioridade: 1 }); if (tem(s, i, 'rede')) l.push({ texto: f('op.remendar'), comando: 'RemendarTarrafa', args: { item: i }, prioridade: 3 }); return l; }
      return null;
    });
  }
  // ---- água --------------------------------------------------------------------------------------------------------------
  /** Que água é essa: { tipo: 'lago'|'acude'|'rio'|'mangue'|'mar'|null, funda, perto (células de água em volta) } */
  aguaEm(x, z, k = 0) {
    x = Math.floor(x); z = Math.floor(z); const { mundo: w, clima } = this.sim, p = w.piso(x, z, k); if (p !== RASA && p !== FUNDA) return VAZIO; const c = `${x},${z},${k}`; let r = this.aguas.get(c); if (r) return r;
    let agua = 0, mangue = 0, areia = 0, n = 0; const R = this.b.olha_m; for (let b = -R; b <= R; b += 3) for (let a = -R; a <= R; a += 3) { const q = w.piso(x + a, z + b, 0); n++; if (q === RASA || q === FUNDA) agua++; else if (q === MANGUE) mangue++; else if (q === AREIA || q === MOLHADA) areia++; }
    const macro = clima.macro(x), parte = agua / n; const tipo = mangue > 1 ? 'mangue' : macro === 'litoral' ? (areia > 1 || parte > 0.6 ? 'mar' : 'rio') : parte > 0.45 ? 'lago' : parte > 0.2 && macro !== 'planalto' ? 'rio' : 'acude'; r = { tipo, funda: p === FUNDA, perto: agua }; if (this.aguas.size > 400) this.aguas.clear(); this.aguas.set(c, r); return r;
  }
  #ponto(x, z) { const c = `${Math.floor(x / 32)}_${Math.floor(z / 32)}`; let p = this.pontos[c]; const agora = this.sim.tempo.minutos; if (!p) { const nasce = 0.75 + 0.25 * ((Math.abs(Math.sin(Math.floor(x / 32) * 12.9 + Math.floor(z / 32) * 78.2)) * 437.5) % 1); p = this.pontos[c] = { n: nasce, susto: 0, quando: agora }; } const d = (agora - p.quando) / 1440; if (d > 0) { p.n = Math.min(1, p.n + d * this.b.volta_dia); p.susto = Math.max(0, p.susto - d * 1440 / this.b.susto_min); p.quando = agora; } return p; }
  assustar(x, z, quanto) { const p = this.#ponto(x, z); p.susto = Math.min(1, p.susto + quanto); }
  /** Quanto ainda há de peixe ali, 0..1. */
  estoque(x, z) { return this.#ponto(x, z).n; }
  /** Quanto o peixe está comendo agora, sem isca nem habilidade: hora, tempo, susto e estoque. 1 é um dia comum. */
  movimento(x, z, agua = this.aguaEm(x, z)) {
    if (!agua.tipo) return 0; const h = this.sim.tempo.hora, c = this.sim.clima.agora(x, z), p = this.#ponto(x, z); const manha = degrauSuave(3.8, 5.8, h) * (1 - degrauSuave(7.5, 10, h)), tarde = degrauSuave(15.5, 17.3, h) * (1 - degrauSuave(18.8, 21, h));
    let r = this.b.hora.dia + this.b.hora.pico * Math.max(manha, tarde); if (h > 21 || h < 4) r = this.b.hora.noite * (0.8 + c.lua * 0.5); r *= c.chuva > 0.5 ? 0.6 : c.chuva > 0.08 ? 1.15 : 1; r *= this.#vemChuva(x, z) && c.chuva < 0.1 ? 1.25 : 1; r *= limitar(1 - Math.abs(c.temp - 25) * 0.025, 0.45, 1); if (agua.tipo === 'mar') r *= 1 - (c.vento?.forca ?? 0) * 0.4; r *= this.#garca(x, z) ? 1.3 : 1; return r * this.b.fartura[agua.tipo] * (0.15 + 0.85 * p.n) * (1 - 0.85 * p.susto);
  }
  #vemChuva(x, z) { const p = this.sim.clima.previsao(x, z); return Array.isArray(p) && p.some((q) => (q.em ?? 99) <= 6 && /chuva|temporal|garoa|pancada|tempestade/.test(q.estado)); }
  #garca(x, z) { for (const a of this.sim.animais.lista) if (a.especie === 'garca' && !a.voando && Math.hypot(a.x - x, a.z - z) < 14) return true; return false; }

  // ---- o que se usa --------------------------------------------------------------------------------------------------------
  linha() { const l = itensPerto(this.sim, (i) => tem(this.sim, i, 'pesca') && !tem(this.sim, i, 'rede') && i.tipo !== 'covo' && (i.cond ?? 1) > 0.03); return l.find((i) => i.tipo === 'vara_pesca') || l[0] || null; }
  rede() { return acharItem(this.sim, (i) => tem(this.sim, i, 'rede') && (i.cond ?? 1) > 0.05) || acharItem(this.sim, (i) => tem(this.sim, i, 'mosquiteiro') && (i.cond ?? 1) > 0.1); }
  covo() { return acharItem(this.sim, (i) => i.tipo === 'covo'); }
  #fio() { return acharItem(this.sim, (i) => tem(this.sim, i, 'barbante') || i.tipo === 'agulha_linha'); }
  #anzol() { return acharItem(this.sim, (i) => ['prego', 'arame', 'agulha_linha', 'sucata_metal'].includes(i.tipo)); }
  #garrafas() { const itens = itensPerto(this.sim, (i) => i.tipo === 'garrafa_pet' && !(i.liquido?.litros > 0)); let n = 0; for (const i of itens) n += i.qtd || 1; return { itens, n }; }
  #temMinhoca(x, z, k) { if (k !== 0) return 0; const p = this.sim.mundo.piso(x, z, k), base = { [PISO.terra]: 0.6, [PISO.grama]: 0.8, [PISO.mato_alto]: 0.9, [PISO.lama]: 1, [PISO.terra_arada]: 0.8, [PISO.terra_vermelha]: 0.25, [PISO.grama_seca]: 0.25 }[p]; return base ? Math.min(1, base * (0.5 + this.sim.clima.umidadeEm(x, z, k))) : 0; }
  /** Isca que o peixe daqui mais aceita entre o que está à mão. */
  melhorIsca() { let melhor = null, nota = 0; for (const i of itensPerto(this.sim, (x) => this.valorDaIsca(x) > 0)) { const v = this.valorDaIsca(i); if (v > nota) { nota = v; melhor = i; } } return melhor; }
  valorDaIsca(i) { return this.b.iscas[i.tipo] ?? (tem(this.sim, i, 'isca') ? 1 : 0); }
  podePescar({ x, z, k = 0 }) { const s = this.sim; return impedido(s) || (this.atual ? t('motivo.ocupado') : !this.aguaEm(x, z, k).tipo ? m('sem_agua_ali') : !this.linha() ? m('sem_linha') : !pertoDaCelula(s, x, z, this.b.alcance[this.linha().tipo === 'vara_pesca' ? 'vara' : 'linha']) ? t('motivo.longe') : s.mundo.coberto(s.jogador.x, s.jogador.z, s.jogador.k) && s.mundo.comodo(s.jogador.x, s.jogador.z, s.jogador.k) ? m('dentro_de_casa') : null); }

  // ---- linha -------------------------------------------------------------------------------------------------------------
  #lancar({ x, z, k = 0, isca }) {
    const s = this.sim, item = this.linha(), agua = this.aguaEm(x, z, k); const i = isca ?? this.melhorIsca(); const a = (this.atual = { metodo: 'linha', x: x + 0.5, z: z + 0.5, k, agua: agua.tipo, funda: agua.funda, fase: 'esperando', falta: 0, janela: 0, pegos: 0, miudos: 0, item, isca: i?.tipo ?? null, iscaItem: i, minutos: 0, conta: 0 }); this.#esperar(a);
    s.som.emitir({ tipo: 'agua', x: a.x, z: a.z, k, fonte: s.jogador }); const acao = agir(s, { nome: f('acao.pescar'), minutos: this.b.sessao_min, pose: 'sentado', alvo: a, aoFim: () => this.#fim('cansou'), aoCancelar: () => this.#fim('parou') }); a.acao = acao; frase(s, i ? f(`jogou.${agua.tipo}`) : f('jogou_sem_isca'));
  }
  /** Sorteia quanto falta para a próxima beliscada. */
  #esperar(a) { const s = this.sim, r = s.sementes.para('pesca'), hab = s.habilidades.nivel('pesca'); const ritmo = this.movimento(a.x, a.z, { tipo: a.agua, funda: a.funda }) * (a.isca ? 0.55 + 0.45 * (this.b.iscas[a.isca] ?? 1) : this.b.sem_isca) * (1 + hab * 0.07) * (a.item.tipo === 'vara_pesca' ? 1.15 : 0.9) * (a.funda ? 1.12 : 1); a.fase = 'esperando'; a.falta = Math.min(600, (-Math.log(1 - r.n() * 0.995) * this.b.beliscada_min) / Math.max(0.04, ritmo)); }
  passo(dt) {
    const a = this.atual; if (!a) return; const s = this.sim; if (s.acoes.atual !== a.acao) { if (!s.acoes.fila.includes(a.acao)) this.#fim('parou'); return; }
    if (a.fase === 'puxou') { a.janela -= dt; if (a.janela <= 0) this.#puxar(0); return; } const min = dt / s.tempo.segundosPorMinuto; a.minutos += min; a.falta -= min; if ((a.conta += dt) > this.b.respinga_s) { a.conta = 0; s.som.emitir({ tipo: 'agua', x: a.x, z: a.z, k: a.k, fonte: s.jogador }); }
    if (a.falta <= 0) { a.fase = 'puxou'; a.janela = a.janelaTotal = this.b.janela_s; s.eventos.emitir('pesca:puxou', { x: a.x, z: a.z }); s.som.emitir({ tipo: 'agua', x: a.x, z: a.z, k: a.k, fonte: s.jogador }); frase(s, f('puxou')); }
  }
  #puxar(ajuda) {
    const a = this.atual, s = this.sim, r = s.sementes.para('pesca'), hab = s.habilidades.nivel('pesca'); const gastaIsca = () => { if (a.iscaItem && a.isca) { if (aoAlcance(s, a.iscaItem)) s.itens.gastar(a.iscaItem, 1); const outra = aoAlcance(s, a.iscaItem) ? a.iscaItem : this.melhorIsca(); a.iscaItem = outra; a.isca = outra?.tipo ?? null; if (!outra) frase(s, f('acabou_isca')); } };
    if (!r.chance(limitar(this.b.fisga.sozinha + ajuda + hab * 0.045, 0, 0.97))) { frase(s, f('escapou')); if (r.chance(0.6)) gastaIsca(); s.habilidades.usar('pesca', 0.15, 0.4); return this.#esperar(a); }
    if (r.chance(this.b.lixo[a.agua] * this.#cidade(a.x))) { this.#lixo(a, r); if (r.chance(0.5)) gastaIsca(); return this.atual && this.#esperar(a); }
    const p = this.sortearPeixe(a.agua, a.isca, r, a.funda), d = this.b.peixes[p]; const kg = Math.round((d.kg[0] + (d.kg[1] - d.kg[0]) * Math.pow(r.n(), 1.9)) * (0.7 + 0.3 * this.estoque(a.x, a.z)) * 100) / 100; const forca = d.luta * (0.4 + kg / d.kg[1]), segura = (a.item.tipo === 'vara_pesca' ? 0.75 : 0.5) * (0.5 + 0.5 * (a.item.cond ?? 1)) + hab * 0.05;
    if (r.chance(limitar(forca - segura, 0, 0.75))) { a.item.cond = Math.max(0, (a.item.cond ?? 1) - 0.25); gastaIsca(); frase(s, f('arrebentou')); s.habilidades.usar('pesca', 0.4, 0.8); if (a.item.cond <= 0.03) { frase(s, f('linha_acabou')); return s.acoes.cancelar('linha'); } return this.#esperar(a); }
    gastaIsca(); a.item.cond = Math.max(0, (a.item.cond ?? 1) - this.b.gasta_linha * (1 + kg * 0.3)); this.#tirou(a.x, a.z, a.agua, kg); s.habilidades.usar('pesca', 0.7 + Math.min(1, kg * 0.3), 0.3 + d.luta * 0.6);
    if (d.solta) { frase(s, f(`solta.${p}`)); return this.#esperar(a); } a.pegos++; if (kg < 0.2) { a.miudos += kg; frase(s, f('miudo', { peixe: t(`criaturas.peixe.${p}`) })); } else this.#guardar(p, kg); s.mente.aliviar({ tedio: 0.05, estresse: 0.03 }); s.eventos.emitir('pesca:pegou', { peixe: p, kg, x: a.x, z: a.z }); this.#esperar(a);
  }
  /** Peixe que cai nesta água, nesta hora, com esta isca. */
  sortearPeixe(agua, isca, r, funda) { const h = this.sim.tempo.hora, noite = h > 18.5 || h < 5.5; const pesos = {}; for (const [p, v] of Object.entries(this.b.aguas[agua])) { const d = this.b.peixes[p]; pesos[p] = v * (noite ? d.noite : 1) * (isca && d.gosta.includes(isca) ? 2 : 1) * (funda ? d.fundo : 1); } return r.porPeso(pesos); }
  #guardar(p, kg, soma) { const s = this.sim, qtd = Math.max(1, Math.round(kg / (s.dados.itens.peixe_cru.peso_kg || 0.5))); s.itens.dar(s.itens.criar('peixe_cru', { qtd, peixe: p, kg })); aviso(s, f(!soma && kg > this.b.peixes[p].kg[1] * 0.7 ? 'pegou_grande' : 'pegou', { peixe: t(`criaturas.peixe.${p}`), kg: String(kg).replace('.', ',') }), 'bom'); if (kg >= 4) s.cronica.registrar(f('cronica', { peixe: t(`criaturas.peixe.${p}`), kg: String(kg).replace('.', ',') }), 0.05); }
  #tirou(x, z, agua, kg) { const p = this.#ponto(x, z); p.n = Math.max(0, p.n - this.b.gasta_estoque[agua] * (0.5 + kg * 0.5)); }
  /** Perto de cidade vem mais lixo do que peixe. */
  #cidade(x) { const m = this.sim.clima.macro(x); return m === 'serra' ? 0.5 : 1; }
  #lixo(a, r) {
    const s = this.sim; if (r.chance(this.b.horror)) { frase(s, f('horror'), 'medo'); s.mente.abalar({ panico: 0.18, estresse: 0.12, tristeza: 0.05, motivo: f('motivo_horror') }); s.eventos.emitir('sangue', { x: s.jogador.x, y: s.jogador.y, z: s.jogador.z, k: s.jogador.k, dx: 0, dz: 1, qtd: 0.15, tipo: 'pingo', ser: null }); s.cronica.registrar(f('cronica_horror'), 0.1); return; }
    const id = r.um(this.b.lixo_itens); const def = s.dados.itens[id]; if (def) { s.itens.dar(s.itens.criar(id, { cond: r.entre(0.05, 0.4), umid: 1, sujo: true })); frase(s, f('lixo', { item: nomeItem(s, id) }), 'humor'); }
  }
  #fim(motivo) {
    const a = this.atual; if (!a) return; this.atual = null; const s = this.sim; if (a.miudos >= 0.28) { this.#guardar('lambari', Math.round(a.miudos * 100) / 100, true); } else if (a.miudos > 0) { s.itens.dar(s.itens.criar('isca', { qtd: Math.max(1, Math.round(a.miudos / 0.06)) })); frase(s, f('virou_isca')); } if (motivo === 'cansou' && s.jogador.vivo) frase(s, f(a.pegos ? 'cansou_com' : 'cansou_sem')); s.eventos.emitir('pesca:fim', { pegos: a.pegos });
  }
  // ---- tarrafa e covo ---------------------------------------------------------------------------------------------------
  #tarrafa(x, z, item) {
    const s = this.sim; if (!aoAlcance(s, item)) return { ok: false, motivo: m('sem_tarrafa') }; const improviso = !tem(s, item, 'rede'); agir(s, { nome: f('acao.tarrafa'), minutos: this.b.tempos.tarrafa, pose: 'golpe_cima', som: { tipo: 'agua', cada: 1.6 }, alvo: { x: x + 0.5, z: z + 0.5 }, aoFim: () => {
      if (!aoAlcance(s, item)) return; const r = s.sementes.para('pesca'), hab = s.habilidades.nivel('pesca'), ag = this.aguaEm(x, z); s.corpo.gastar(0.16, 18); const espera = this.movimento(x, z, ag) * this.b.tarrafa.media * (1 + hab * 0.09) * (improviso ? 0.45 : 0.5 + 0.5 * (item.cond ?? 1)); this.assustar(x, z, 0.32); let n = 0, l = Math.exp(-espera), k = 0, q = 1; do { k++; q *= r.n(); } while (q > l && k < 40); n = k - 1; let miudo = 0; const vem = {};
      for (let i = 0; i < n; i++) { let p = this.sortearPeixe(ag.tipo, null, r, false); const d = this.b.peixes[p]; const kg = d.kg[0] + (d.kg[1] - d.kg[0]) * Math.pow(r.n(), 2.6) * (improviso ? 0.2 : 0.7); if (d.solta || d.luta > 0.85) continue; if (kg < 0.2) miudo += kg * (1 + r.n() * 3); else { vem[p] = (vem[p] || 0) + kg; } this.#tirou(x, z, ag.tipo, kg); }
      const rasga = (improviso ? this.b.tarrafa.rasga_improviso : this.b.tarrafa.rasga) * (ag.tipo === 'mangue' ? 2 : 1) * r.entre(0.5, 1.5); item.cond = Math.max(0, (item.cond ?? 1) - rasga); if (rasga > 0.09) frase(s, f('rasgou')); for (const p in vem) this.#guardar(p, Math.round(vem[p] * 100) / 100, true); if (miudo >= 0.25) this.#guardar(ag.tipo === 'mar' ? 'sardinha' : 'lambari', Math.round(miudo * 100) / 100, true); else if (miudo > 0) { s.itens.dar(s.itens.criar('isca', { qtd: 2 })); }
      if (!n) frase(s, f('tarrafa_vazia')); s.habilidades.usar('pesca', 0.5, 0.45); if (item.cond <= 0.05) { s.itens.gastar(item, 1); frase(s, f('rede_acabou')); } } });
  }
  #abrirCovo(obj, rearmar) {
    const s = this.sim; if (!s.mundo.objetos.has(obj.id)) return; const r = s.sementes.para('pesca'), ag = this.aguaEm(obj.x, obj.z, obj.k), C = this.b.covo; const horas = Math.max(0, (s.tempo.minutos - (obj.armado ?? s.tempo.minutos)) / 60); const est = this.estoque(obj.x, obj.z); const media = Math.min(C.maximo, C.por_hora * Math.pow(Math.min(horas, 40), 0.85) * (0.3 + 0.7 * est) * (obj.isca ? 1 : 0.3) * (1 + s.habilidades.nivel('pesca') * 0.05)); let n = Math.floor(media + r.n()); const pesos = C.pega[ag.tipo] || C.pega.acude;
    if (horas > C.demora_h && r.chance(Math.min(0.75, (horas - C.demora_h) * 0.012))) { n = 0; frase(s, f('covo_roubado'), 'medo'); } const itens = [], nomes = []; let peixe = 0; for (let i = 0; i < n; i++) { const p = r.porPeso(pesos); if (p === 'caranguejo' || p === 'siri') { const q = itens.find((x) => x.tipo === 'caranguejo'); if (q) q.qtd++; else itens.push(s.itens.criar('caranguejo', { qtd: 1 })); } else { const d = this.b.peixes[p]; const kg = d.kg[0] + (d.kg[1] - d.kg[0]) * Math.pow(r.n(), 3) * 0.5; peixe += kg; nomes.push(p); this.#tirou(obj.x, obj.z, ag.tipo || 'acude', kg); } }
    if (peixe > 0) { const kg = Math.max(0.2, Math.round(peixe * 100) / 100); const velho = limitar((horas - 14) * 25, 0, 1500); itens.push(s.itens.criar('peixe_cru', { qtd: Math.max(1, Math.round(kg / 0.5)), peixe: nomes[0], kg, nasc: s.tempo.minutos - velho })); }
    if (itens.length) aviso(s, f('covo_deu', { lista: entregar(s, itens) }), 'bom'); else if (horas <= C.demora_h) frase(s, f(horas < 3 ? 'covo_cedo' : 'covo_vazio')); s.habilidades.usar('pesca', 0.3 + n * 0.15, 0.35); const cond = (obj.cond ?? 1) - 0.02 - horas * 0.0012; if (cond <= 0.05) { s.mundo.tirar(obj); return frase(s, f('covo_acabou')); }
    if (rearmar) { const i = this.melhorIsca(); if (i) s.itens.gastar(i, 1); s.mundo.mudar(obj, { armado: s.tempo.minutos, isca: i?.tipo ?? null, cond }); if (!i) frase(s, f('covo_sem_isca')); } else { s.mundo.tirar(obj); s.itens.dar(s.itens.criar('covo', { cond })); }
  }
  // ---- para a tela ------------------------------------------------------------------------------------------------------
  /** Pescaria em curso: { fase, metodo, frase, janela 0..1, pegos, x, z } ou null. */
  quadro() { const a = this.atual; return a ? { fase: a.fase, metodo: a.metodo, frase: f(a.fase === 'puxou' ? 'puxou' : 'esperando'), janela: a.fase === 'puxou' ? limitar(a.janela / a.janelaTotal, 0, 1) : 0, pegos: a.pegos, x: a.x, z: a.z } : null; }
  /** O que dá para saber desta água olhando: frases. */
  olhar(x, z, k = 0) { const ag = this.aguaEm(x, z, k); if (!ag.tipo) return []; const l = [f(`agua.${ag.tipo}`)], v = this.movimento(x, z, ag), p = this.#ponto(x, z); if (this.#garca(x, z)) l.push(f('tem_garca')); if (p.susto > 0.4) l.push(f('espantado')); else if (p.n < 0.3) l.push(f('pouco_peixe')); else l.push(f(v > 1.05 ? 'boa_hora' : v < 0.5 ? 'hora_ruim' : 'hora_media')); return l; }
  salvar() { return { pontos: this.pontos }; }
  carregar(d) { this.atual = null; this.pontos = {}; for (const [c, p] of Object.entries(d?.pontos || {})) if (p && Number.isFinite(p.n) && Number.isFinite(p.quando)) this.pontos[c] = { n: limitar(p.n, 0, 1), susto: limitar(p.susto || 0, 0, 1), quando: p.quando }; }
}
