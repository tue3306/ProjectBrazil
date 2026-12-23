// Levar gente nas costas: quem não anda mais só sai dali se alguém carregar. Não dá para levar a mochila junto, nem correr, nem usar as mãos. Quem sangra pinga pelo caminho.
// O dilema é do jogador: largar as coisas para levar a pessoa, ou pôr a pessoa no chão quando eles chegam. Ela lembra de um jeito ou de outro, e a volta para casa conta.
// Comandos: LevarNasCostas { ser } | DescerDasCostas { obj? } (obj: cama ou colchão).
import { limitar } from '../core/contas.js';
import { t, frases } from '../core/texto.js';
/** Com alguém nas costas ainda dá para isto. O resto pede as mãos. */
const PODE = new Set(['DescerDasCostas', 'AbrirPorta', 'FecharPorta', 'Conversar', 'Responder', 'EncerrarConversa', 'RenderSe', 'Chamar', 'Gritar', 'Escutar', 'Observar', 'OlharCeu', 'Respirar', 'Rezar', 'Anotar', 'ApagarNota', 'EstudarMapa', 'TracarRota', 'ApagarRota', 'MarcarLugar', 'LargarObjetivo', 'AceitarObjetivo', 'RecusarObjetivo', 'RetomarObjetivo', 'MudarDicas', 'Assobiar', 'Ordenar']);
const CAMAS = new Set(['cama_solteiro', 'cama_casal', 'beliche', 'maca', 'sofa', 'colchao', 'colchonete']);

export class Costas {
  constructor(d) { this.d = d; this.sim = d.sim; this.zerar(); }
  /** id: quem está nas costas. m: metros já andados. deixou: { id, x, z, em } de quem ficou no chão com perigo perto, até se saber se eu voltei. */
  zerar() { const s = this.ser; if (s) delete s.nasCostas; this.id = null; this.m = 0; this.t = 0; this.pinga = 0; this.fala = 0; this.deixou = null; }
  get b() { return this.d.b.costas; }
  get N() { return this.sim.npcs; }
  get ser() { return this.id ? this.sim.npcs.porId(this.id) : null; }
  /** Multiplicador do passo de quem leva. 1 = mãos livres. */
  get freio() { return this.id ? this.b.velocidade : 1; }

  ligar() {
    const { sim } = this, C = sim.comandos;
    C.registrar('LevarNasCostas', { validar: (_, { ser }) => this.motivo(ser), executar: (_, { ser }) => sim.acoes.comecar({ nome: t('improviso.fazendo.levantar', { nome: ser.apelido }), segundos: this.b.pega_s, pose: 'agachar_mexer', alvo: ser, som: { tipo: 'agachado', cada: 1.6 }, aoFim: () => { if (!this.motivo(ser, true)) this.pegar(ser); } }) });
    C.registrar('DescerDasCostas', { validar: (_, { obj } = {}) => (!this.ser ? t('motivo.ocupado') : obj && (!CAMAS.has(obj.tipo) || !this.d.alcanca(obj)) ? t('motivo.longe') : null), executar: (_, { obj } = {}) => { this.soltar(null, obj); } });
    C.travas.push((nome) => (this.id && !PODE.has(nome) && !nome.startsWith('Depurar') && this.ser ? t('improviso.motivo.nas_costas', { nome: this.ser.apelido }) : null));
    sim.interacoes.registrar((_, a) => this.#opcoes(a)); sim.eventos.em('jogador:nasceu', () => this.zerar()); sim.eventos.em('morte', ({ ser }) => { if (ser && ser === this.ser) this.#morreu(ser); });
  }
  #opcoes(a) {
    const s = this.ser; if (s) { if (a.tipo === 'objeto' && CAMAS.has(a.obj.tipo)) return [{ texto: t('improviso.op.deitar', { nome: s.apelido }), comando: 'DescerDasCostas', args: { obj: a.obj }, prioridade: 20 }]; if (a.tipo === 'jogador' || a.tipo === 'ser' || a.tipo === 'chao') return [{ texto: t('improviso.op.por_no_chao', { nome: s.apelido }), comando: 'DescerDasCostas', args: {}, prioridade: 18 }]; return null; }
    if (a.tipo !== 'ser' || !a.ser?.op || !this.precisa(a.ser) || this.N.hostil(a.ser)) return null; return [{ texto: t(this.mochila() ? 'improviso.op.largar_e_levar' : 'improviso.op.levar_costas', { nome: a.ser.apelido }), comando: 'LevarNasCostas', args: { ser: a.ser }, prioridade: a.ser.desmaiado ? 9 : 3 }];
  }
  mochila() { const v = this.sim.jogador.vestindo?.costas; return v?.itens ? v : null; }
  /** Quem não vai longe por conta própria: desmaiado, machucado de verdade, ou no fim das forças. */
  precisa(s) { return !!s?.vivo && !!s.ia && !s.veiculo && !s.nasCostas && (!!s.desmaiado || this.N.ferida(s) > this.b.ferida || (!!s.papel?.sentado && this.N.feridaAberta(s)) || s.vigor < this.b.fraco); }
  motivo(s, agindo = false) {
    const { sim, b } = this, j = sim.jogador, f = sim.corpo.fatores(); if (this.id) return t('motivo.ocupado'); const nao = agindo ? null : this.d.impede(); if (nao) return nao; if (!s?.vivo || !s.ia || s.k !== j.k || Math.hypot(s.x - j.x, s.z - j.z) > b.alcance_m) return t('motivo.longe'); if (!this.precisa(s)) return t('improviso.motivo.anda_so');
    if (!s.desmaiado && !s.segue && !s.morador && !s.papel?.sentado && s.op.conf < 0) return t('improviso.motivo.nao_deixa'); if (this.N.hostil(s) || s.agarrado) return t('sociedade.motivo.lutando'); if ((f.forca ?? 1) < b.forca_min) return t('improviso.motivo.sem_forca'); return sim.corpo.c.folego < b.comeca ? t('improviso.motivo.sem_folego') : null;
  }
  pegar(s) {
    const { sim, b } = this, j = sim.jogador, m = this.mochila(); if (m) { sim.itens.tirar(m); sim.itens.largar(m, j.x, j.z, j.k); sim.mapa.anotar({ texto: t('improviso.costas.nota', { nome: s.apelido }), x: j.x, z: j.z, k: j.k, tipo: 'pista', marca: `mochila:${m.id}` }); this.d.diz('improviso.costas.larguei', 'corpo'); } else this.d.diz('improviso.costas.peguei', 'corpo');
    if (this.N.conversar.com(s)) this.N.conversar.fechar(); this.N.andar.parar(s); s.nasCostas = true; s.sentado = false; if (s.ia) { s.ia.meta = null; s.ia.sentado = false; } this.id = s.id; this.m = 0; this.pinga = 0; this.fala = this.d.sorte.entre(...b.fala_s); this.deixou = null; sim.corpo.gastar(b.folego_pega, 1); this.#segurar(s);
  }
  /** Prende o corpo dela nas costas de quem leva. */
  #segurar(s) {
    const { b } = this, j = this.sim.jogador; s.x = j.x - Math.sin(j.ang) * b.atras_m; s.z = j.z - Math.cos(j.ang) * b.atras_m; s.k = j.k; s.y = j.y + b.altura_m; s.ang = j.ang; s.vel = 0; if (s.pose?.acao !== 'nas_costas') s.pose = { acao: 'nas_costas', t: 0, dur: 0 }; if (j.pose.acao === 'parado') j.fazer('levando', 0);
  }
  passo(dt) {
    const { sim, b } = this, j = sim.jogador; if (this.deixou) this.#olharParaTras(); if (!this.id) return; const s = this.ser; if (!s?.ia) { this.#limpar(s); return; } if (!s.vivo) { this.#morreu(s); return; }
    if (!j.vivo || j.desmaiado || j.agarrado || j.noChao > 0 || j.veiculo || j.pulo || j.dormindo || s.agarrado) { this.soltar('caiu'); return; } this.#segurar(s); const andou = j.vel * dt; this.m += andou;
    if (andou > 0) { const f = limitar(sim.corpo.fatores().forca ?? 1, 0.4, 1.6); sim.corpo.gastar(b.folego_s * dt / f, 0.03 * dt); if (this.N.feridaAberta(s) && (this.pinga += andou) > 3) { this.pinga = 0; sim.saude.pingar(s, 0.5, 'pingo'); } } if (sim.corpo.c.folego < b.minimo) { this.soltar('canso'); return; }
    if ((this.fala -= dt) > 0) return; this.fala = this.d.sorte.entre(...b.fala_s); const l = sim.serenados.perto(s.x, s.z, b.perigo_m, s.k).some((q) => q.vivo && q.estado !== 'dormente'); if (s.desmaiado) this.d.diz('improviso.costas.calada', 'corpo'); else this.N.fala.dizer(s, this.#um(l ? 'perigo' : 'fala'));
  }
  #um(q) { return this.d.sorte.um(frases(`improviso.costas.${q}`)); }
  #limpar(s) { if (s) delete s.nasCostas; this.id = null; const j = this.sim.jogador; if (j.pose?.acao === 'levando') j.fazer('parado', 0); }
  /** Põe no chão (ou na cama). como: null foi por vontade | 'caiu' | 'canso'. */
  soltar(como, cama = null) {
    const { sim, b, N } = this, s = this.ser, j = sim.jogador, m = Math.round(this.m); this.#limpar(s); if (!s) return; const p = cama ? { ...sim.mundo.centro(cama), k: cama.k } : N.lugares.livrePerto(j.x - Math.sin(j.ang) * 0.7, j.z - Math.cos(j.ang) * 0.7, j.k, 30, null, s) || { x: j.x, z: j.z, k: j.k };
    s.x = s.xa = p.x; s.z = s.za = p.z; s.k = p.k; const y = sim.mundo.alturaSuave(p.x, p.z, p.k); s.y = s.ya = (y === y ? y : j.y) + (cama ? sim.dados.moveis[cama.tipo].alto * 0.8 : 0); s.pose = { acao: s.desmaiado || cama ? 'deitado' : 'sentado', t: 0, dur: s.desmaiado ? 0 : 40 }; if (s.ia) { s.ia.meta = null; s.ia.lugar = null; }
    if (como) { this.d.diz(`improviso.costas.${como}`, 'corpo', { nome: s.apelido }); if (como === 'caiu') sim.som.emitir({ tipo: 'corpo_cai', x: s.x, z: s.z, k: s.k, fonte: s, alcance: 8 }); } if (!s.segue && !s.morador) s.papel = { tipo: 'espera', x: s.x, z: s.z, k: s.k, ate: Math.floor(sim.tempo.minutos + b.descansa_min), sentado: true, depois: { tipo: 'sumindo' } };
    if (m >= b.conta_m && this.#emCasa(s, cama)) { this.#chegou(s, m); return; } if (this.#perigo(s)) this.deixou = { id: s.id, x: s.x, z: s.z, em: Math.floor(sim.tempo.minutos) };
  }
  #perigo(s) { return this.sim.serenados.perto(s.x, s.z, this.b.perigo_m, s.k).some((q) => q.vivo && q.estado !== 'dormente'); }
  #emCasa(s, cama) { const { sim } = this, p = sim.mundo.predio(s.x, s.z, s.k), B = this.N.base; return !!cama || (!!p && p.id === sim.acontecimentos.casaId()) || (!!B && Math.hypot(B.x - s.x, B.z - s.z) < this.b.casa_m); }
  #chegou(s, m) {
    const { sim, b } = this; this.N.lembrar(s, 'salvou'); s.op.conf = Math.max(s.op.conf, b.conf_depois); s.conheceu ??= Math.floor(sim.tempo.minutos); if (s.desmaiado) this.d.diz('improviso.costas.casa', 'corpo'); else this.N.fala.dizer(s, this.#um('grato')); sim.mente.aliviar({ culpa: b.alivio, tristeza: b.alivio / 2 }); sim.cronica.registrar(t('improviso.costas.cronica.levei', { nome: s.apelido, m }), 0.5, { tipo: 'gente' }); sim.habilidades.contar('esforco', m);
  }
  /** Pus no chão com eles perto. Se eu for embora, foi isso que eu fiz. Se eu ficar ou voltar, não. */
  #olharParaTras() {
    const q = this.deixou, { sim, b } = this, j = sim.jogador, s = this.N.porId(q.id); if (!s?.vivo || Math.floor(sim.tempo.minutos) - q.em > b.deixa_min || !this.#perigo(s)) { this.deixou = null; return; } if (Math.hypot(s.x - j.x, s.z - j.z) < b.deixa_m || !j.vivo) return; this.deixou = null;
    this.N.lembrar(s, 'deixou'); this.d.diz('improviso.costas.larguei_la', 'medo', { nome: s.apelido }); sim.mente.abalar({ culpa: b.culpa, tristeza: b.culpa / 2, motivo: t('improviso.costas.motivo.deixei', { nome: s.apelido }) }); sim.cronica.registrar(t('improviso.costas.cronica.deixei', { nome: s.apelido }), 0.55, { tipo: 'gente' });
  }
  #morreu(s) { const { sim, b } = this; this.#limpar(s); const y = sim.mundo.alturaSuave(s.x, s.z, s.k); if (y === y) s.y = s.ya = y; this.d.diz('improviso.costas.morreu', 'corpo'); sim.mente.abalar({ tristeza: b.culpa, culpa: b.culpa / 3, motivo: t('improviso.costas.motivo.morreu', { nome: s.apelido }) }); sim.cronica.registrar(t('improviso.costas.cronica.morreu', { nome: s.apelido }), 0.6, { tipo: 'gente' }); }

  salvar() { return { id: this.id, m: Math.round(this.m), deixou: this.deixou }; }
  carregar(d) { this.zerar(); if (!d || typeof d !== 'object') return; if (typeof d.id === 'string' && d.id.length < 60) { this.id = d.id; const s = this.ser; if (s?.vivo) s.nasCostas = true; else this.id = null; this.m = Number.isFinite(d.m) ? Math.max(0, d.m) : 0; this.fala = 10; } const q = d.deixou; if (q && typeof q.id === 'string' && [q.x, q.z, q.em].every(Number.isFinite)) this.deixou = { id: q.id, x: q.x, z: q.z, em: q.em }; }
}
