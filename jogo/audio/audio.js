// Som do jogo. Tudo é feito na hora, na conta: nenhum arquivo de áudio. O navegador só deixa tocar depois do primeiro clique ou tecla; as gravações começam antes para nada atrasar.
//   motor.js mesa e vozes | banco.js + oficina.js gravações | sintese/ receitas | acontecimentos.js o que o mundo faz | novos.js porta, celular, tropa, chefes e cerco | seres.js vozes, passos e motores | corpo.js o jogador | ambiente.js o ar do lugar | musica.js trilha
//   Para conferir: jogo.audio.registro, .ambientes(), .canais(), .tocando(), .trilha(), .falhas. Página de prova: /audio/prova.html
import { Banco } from './banco.js'; import { Motor } from './motor.js'; import { Acontecimentos } from './acontecimentos.js'; import { Seres } from './seres.js'; import { Corpo } from './corpo.js'; import { Ambiente } from './ambiente.js'; import { Musica } from './musica.js';
const CLIQUES = { passar: 'ui_passar', apertar: 'ui_clicar', negar: 'ui_erro', abrir: 'ui_abrir', fechar: 'ui_fechar', papel: 'papel', voltar: 'ui_voltar', risco: 'ui_risco', carimbo: 'ui_carimbo', nota: 'ui_nota', comecar: 'ui_comecar', trovao: 'trovao_longe' };
/** Prontos antes de precisar: o que não pode atrasar nem um quadro */
const TELA = ['ui_passar', 'ui_clicar', 'ui_erro', 'ui_abrir', 'ui_fechar', 'papel'], MENU = ['tex_fita', 'vento', 'grilos'], JOGO = ['passo_cimento', 'passo_azulejo', 'passo_terra', 'passo_mato', 'passo_asfalto', 's_ataca', 's_geme', 's_grito', 's_ofega', 's_estalo', 's_respira', 's_dor', 'arrasta_pe', 'golpe_ar', 'corte_carne', 'pancada_carne', 'pancada_osso', 'jorro_sangue', 'pingo_sangue', 'corpo_cai', 'coracao', 'respira_forte', 'respira_medo', 'dor_curta', 'dor_forte', 'porta_abre', 'porta_fecha', 'roupa', 'mordida', 'bate_porta', 'passo_taco', 'passo_brita', 'passo_agua', 's_desperta', 's_murmura', 's_morre', 'esmaga_cabeca', 'corte_osso', 'arranca_membro', 'membro_cai', 'furo_carne', 'quebra_osso', 'vidro_quebra', 'golpe_porta', 'golpe_ar_pesado', 'tiro_revolver', 'revira', 'pega', 'larga', 'mus_susto', 's_engasga', 'geme_dor', 's_busca', 'bate_madeira', 'bate_alvenaria', 'bate_ferro', 'alivio', 'mira_aviso', 'tiro_pistola', 'cauda_dentro', 'cauda_cidade', 'colete_segura', 'bala_passa', 'porta_ombro', 'porta_pe', 'madeira_lasca', 'porta_arromba', 'clarao_estoura', 'bip_carga', 'bip_final', 'alarme_loja', 'explosao', 'explosao_cauda', 'estilhaco_cai', 'lanterna_liga', 'lanterna_falha', 'suspensao_bate'];
export class Audio {
  constructor() { this.ajustes = {}; this.modo = null; this.falhas = []; this.t = 0; this.ctx = null; const w = globalThis.window; if (w?.addEventListener) { this.gesto = () => this.acordar(); for (const e of ['pointerdown', 'keydown', 'touchend']) w.addEventListener(e, this.gesto, { capture: true, passive: true }); w.document?.addEventListener('visibilitychange', () => this.#janela()); } }
  #banco() { return (this.banco ??= new Banco(null)); }
  /** Só depois de um gesto do jogador. Pode chamar quantas vezes quiser. */
  acordar() {
    if (this.ctx) { if (this.ctx.state === 'suspended' && !this.escondido) this.ctx.resume().catch(() => {}); return; } const C = globalThis.AudioContext || globalThis.webkitAudioContext; if (!C || this.semSom) return; try { this.ctx = new C({ latencyHint: 'interactive' }); } catch (e) { this.semSom = true; this.falhas.push(`sem placa de som: ${e.message}`); return; } this.ctx.resume?.().catch(() => {});
    this.montar(this.ctx, this.#banco()); if (this.modo === 'menu') this.musica.abrirMenu(); else if (this.modo === 'jogo') this.#ligarTudo();
  }
  /** Monta a mesa num contexto qualquer (a página de prova usa um contexto parado para medir) */
  montar(ctx, banco) { this.ctx = ctx; this.banco = banco; banco.ctx = ctx; const m = (this.motor = new Motor(ctx, { banco })); this.seres = new Seres(m); this.acontecimentos = new Acontecimentos(m, this.seres); this.corpo = new Corpo(m, this.seres); this.ambiente = new Ambiente(m, this.seres); this.musica = new Musica(m, this.seres); this.partes = [this.acontecimentos, this.seres, this.corpo, this.ambiente]; m.opcoes(this.ajustes); return m; }
  // ---- chamado pelo jogo --------------------------------------------------------------------------------------------
  menu() { this.modo = 'menu'; this.sim = null; if (globalThis.Worker) this.#banco().aquecer([...TELA, ...MENU], 3); if (this.motor) this.musica.abrirMenu(); }
  /** Pode ser chamado de novo na mesma partida: outra pessoa começou no mesmo mundo */
  ligar(sim, cena) { this.modo = 'jogo'; this.sim = sim; this.cena = cena; if (globalThis.Worker) this.#banco().aquecer([...TELA, ...JOGO], 3); if (this.motor) this.#ligarTudo(); }
  #ligarTudo() { const m = this.motor; m.pararTudo(1.2, 'interface'); Object.assign(m.estado, { sono: 0, panico: 0, delirio: 0, surdo: 0, agua: 0 }); m.pausa = false; for (const p of this.partes) p.ligar(this.sim); this.musica.ligar(this.sim); this.#ouvido(); }
  desligar() { this.modo = null; this.sim = null; this.cena = null; if (!this.motor) return; for (const p of this.partes) p.desligar(); this.musica.desligar(); this.motor.pararTudo(0.7, 'interface'); Object.assign(this.motor.estado, { sono: 0, panico: 0, delirio: 0, surdo: 0, agua: 0 }); this.motor.pausa = false; this.motor.fundo = 1; }
  /** volume, volume_efeitos, volume_ambiente, volume_corpo, volume_musica (0 a 1), som_fundo (continua com a janela escondida), som_mono (as duas caixas iguais), sustos_suaves (o que assusta entra baixo e macio) */
  opcoes(o) { Object.assign(this.ajustes, o); this.motor?.opcoes(this.ajustes); }
  /** Som de tela: passar, apertar, negar, abrir, fechar, papel, voltar, risco, carimbo, nota, comecar */
  clique(tipo = 'apertar') { const id = CLIQUES[tipo] || CLIQUES.apertar; if (!this.motor) return; this.motor.tocar(id, { canal: 'interface', espera: tipo === 'passar' ? 0.045 : 0.02, iguais: 3, prazo: 0.12, vol: id === 'papel' ? 0.8 : 1 }); }
  quadro(dt) {
    this.t += dt; const m = this.motor; if (!m || this.ctx.state === 'closed') return; const { sim } = this; this.#passo(() => { if (sim) { this.#ouvido(); m.pausa = !!sim.pausado; if (!sim.pausado) for (const p of this.partes) this.#passo(() => p.quadro(dt)); } else this.#arDoMenu(); }); this.#passo(() => this.musica.quadro(dt, this.ambiente.c)); m.quadro(dt);
  }
  /** Erro de som nunca derruba o jogo: fica anotado em falhas */
  #passo(fn) { try { fn(); } catch (e) { const l = `${e.message} ${(e.stack || '').split('\n')[1] || ''}`; if (this.falhas.length < 40 && !this.falhas.includes(l)) this.falhas.push(l); } }
  #ouvido() { const j = this.sim.jogador, c = this.cena, o = { x: j.x, z: j.z, k: j.k, y: j.y, mundo: this.sim.mundo, cabine: !!this.ambiente.c?.cabine }; if (c?.direcao) { const f = c.direcao(0, 1), d = c.direcao(1, 0); if (f && d) { const a = Math.hypot(f.x, f.z) || 1, b = Math.hypot(d.x, d.z) || 1; o.frente = { x: f.x / a, z: f.z / a }; o.direita = { x: d.x / b, z: d.z / b }; } } this.motor.ouvir(o); }
  /** No menu, a rua vazia de madrugada por baixo da música */
  #arDoMenu() { const m = this.motor; if (this.modo !== 'menu') return; const op = { guarda: 1, sai: 2, entra: 4 }; m.manter('menu:vento', 'vento', { ...op, vol: 0.42 }); m.manter('menu:grilos', 'grilos', { ...op, vol: 0.3, corte: 5200, canal: 'bicho' }); { const ch = this.chuvaDoMenu?.() || 0; if (ch > 0.03) { m.manter('menu:chuva', 'chuva_forte', { ...op, vol: 0.5 * ch, canal: 'ambiente' }); m.manter('menu:zinco', 'chuva_zinco', { ...op, vol: 0.22 * ch, canal: 'ambiente' }); } } if (this.t > (this.longe || 0)) { if (this.longe) m.tocar(m.s.um(['latido', 'latido', 'coruja', 's_geme', 'porta_ferro_fecha']), { vol: 0.16, corte: 1300, pan: m.s.n() * 1.6 - 0.8, molhado: 0.6, canal: 'ambiente', prazo: 2 }); this.longe = this.t + 14 + m.s.n() * 22; } }
  #janela() { this.escondido = !!globalThis.document?.hidden && !this.ajustes.som_fundo; if (!this.ctx) return; if (this.escondido) this.ctx.suspend?.().catch(() => {}); else this.ctx.resume?.().catch(() => {}); }
  // ---- para conferir --------------------------------------------------------------------------------------------------
  /** Os últimos sons: { t, id, canal, vol, lado (-1 esquerda, 1 direita), frente, dist, abafado, corte, motivo } */
  get registro() { return this.motor?.registro || []; }
  ambientes() { return this.motor ? this.ambiente.ativos() : {}; }
  canais() { return this.motor?.canais() || {}; }
  tocando() { return this.motor?.tocando() || []; }
  trilha() { return this.musica?.historico || []; }
  estado() { const m = this.motor; return { ligado: !!m, contexto: this.ctx?.state, vozes: m?.vozes.size || 0, lacos: m?.lacos.size || 0, contas: m && { ...m.contas }, banco: this.banco && { ...this.banco.contas, prontos: this.banco.prontos.size, mb: Math.round(this.banco.bytes / 1e5) / 10, esperando: this.banco.esperando }, sala: m?.sala.id, tensao: this.musica && Math.round(this.musica.tensao * 100) / 100, falhas: [...this.falhas, ...(this.banco?.falhas || [])] }; }
}
