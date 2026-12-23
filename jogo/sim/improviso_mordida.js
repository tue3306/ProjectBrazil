// A mordida que é do jogador: contar ou esconder de quem anda com ele. Ninguém sabe se vai virar, nem ele. O jogo nunca diz.
// Contar divide: um fica, um só fica se puder amarrar o jogador para dormir, um vai embora. Esconder não custa nada até alguém reparar: ferida sem pano, febre, sangue. Mentira descoberta pesa mais que mordida.
// Quem sabe pode espalhar. Se o prazo passa e a pessoa não vira, quem ficou lembra, e quem foi embora às vezes volta. Se ela morre e se levanta, faz diferença ter alguém avisado e uma corda no pulso.
// Comandos: ContarMordida { ser }. O resto é conversa: npcs.conversar no nó 'escolha'.
import { limitar } from '../core/contas.js';
import { t, frases } from '../core/texto.js';
import { mistura, Sorteio } from '../core/sementes.js';
const COMO = new Set(['disse', 'cobrado', 'calou', 'mentiu', 'ouviu', 'viu']), FEZ = new Set(['fica', 'amarra', 'vai']);
const casas = (v) => Math.round(v * 1000) / 1000;

export class Mordida {
  constructor(d) { this.d = d; this.sim = d.sim; this.zerar(); }
  /** m: a mordida em aberto. solta: segundos até desamarrarem. laco: morreu amarrado. voltam: [{ id, em }] de quem foi embora e soube que não virou. saindo: [{ id, s }] de quem já falou e ainda está ali, juntando as coisas. */
  zerar() { this.m = null; this.solta = 0; this.laco = 0; this.voltam = []; this.saindo = []; }
  get b() { return this.d.b.mordida; }
  get n() { return this.sim.npcs; }
  get agora() { return Math.floor(this.sim.tempo.minutos); }
  ligar() {
    const { sim } = this, ev = sim.eventos;
    sim.comandos.registrar('ContarMordida', { validar: (_, { ser }) => (this.podeContar(ser) ? this.n.conversar.motivo(ser) : t('improviso.motivo.nada_a_contar')), executar: (_, { ser }) => { const cv = this.n.conversar; if (!cv.com(ser)) cv.abrir(ser); if (this.m && !this.m.sabe[ser.id]) this.saber(ser, this.m.nega[ser.id] ? 'cobrado' : 'disse', cv); return { ser }; } });
    sim.interacoes.registrar((_, a) => (a.tipo === 'ser' && this.podeContar(a.ser) ? [{ texto: t('improviso.op.contar_mordida'), comando: 'ContarMordida', args: { ser: a.ser }, prioridade: -1 }] : null));
    ev.em('dialogo', ({ ser, no }) => { if (no === 'inicio' && this.m?.cobra?.quem === ser?.id) this.perguntar(ser); });
    ev.em('tratou', ({ ser, ferimento, por }) => { if (this.m && ser === sim.jogador && ferimento === this.ferida() && this.daTurma(por) && !this.m.sabe[por.id]) this.saber(por, this.m.nega[por.id] ? 'mentiu' : 'viu'); });
    ev.em('dormiu', () => this.aoDormir()); ev.em('acordou', () => this.aoAcordar()); ev.em('morte', ({ ser }) => { if (ser === sim.jogador) this.aoMorrer(); });
    ev.em('corpo:levanta', (d) => { if (d.era !== 'jogador' || !(this.laco > 0) || !d.criado) return; d.criado.tonto = Math.max(d.criado.tonto || 0, this.laco); this.laco = 0; });
    ev.em('jogador:nasceu', () => { const l = this.laco; this.zerar(); this.laco = l; });
  }

  // ---- o que se vê ------------------------------------------------------------------------------------------------
  ferida() { let m = null; for (const f of this.sim.jogador.saude?.f || []) if (f.sereno && f.tipo === 'mordida' && f.est !== 'cicatriz' && (!m || f.desde > m.desde)) m = f; return m; }
  aberta() { const f = this.ferida(); return !!f && !f.cura; }
  febril() { return this.sim.saude.febre() > this.b.febre_de; }
  /** Quem olha para o jogador agora sabe que é mordida? Pano por cima esconde; quem já soube não esquece. */
  marcado(s) { return !!this.m?.sabe[s?.id] || this.aberta(); }
  daTurma(s) { return !!s?.vivo && !!s.op && (s.segue || s.morador) && this.n.gente.has(s.id) && (s.idade ?? 30) >= this.b.idade; }
  podeContar(s) { return !!this.m && this.daTurma(s) && !this.m.sabe[s.id]; }

  // ---- o tempo ----------------------------------------------------------------------------------------------------
  minuto() {
    const { sim, b } = this, j = sim.jogador, agora = this.agora; if (!j.vivo) return; if (this.voltam.length) this.#voltar(); if (sim.infeccao.modo() === 'desligada') { this.m = null; return; }
    const f = this.ferida(); if (f && (!this.m || f.desde > this.m.em)) { const ate = Math.floor(f.desde + b.prazo_h * 60); if (this.m) { this.m.em = f.desde; this.m.ate = ate; } else this.m = { em: f.desde, ate, sabe: {}, fez: {}, desconfia: {}, nega: {}, cala: {}, foram: [], cobra: null, preso: null }; if (this.n.comunidade.turma().some((s) => this.daTurma(s))) this.d.diz('improviso.mordida.comeca', 'medo'); }
    const m = this.m; if (!m) return; if (agora >= m.ate) { if (sim.infeccao.estagio(j) === 'nenhuma' && !this.febril()) this.passou(); else m.ate = agora + 60; if (!this.m) return; }
    const aberta = this.aberta(), febre = this.febril(), sinal = (aberta ? b.sinal.aberta : b.sinal.coberta) + (febre ? b.sinal.febre : 0);
    for (const s of this.n.lista) {
      if (!s.ia || s.dormindo || m.sabe[s.id] || !this.daTurma(s) || s.k !== j.k || Math.hypot(s.x - j.x, s.z - j.z) > b.ve_m || !this.n.ve(s, j)) continue; const v = casas((m.desconfia[s.id] || 0) + sinal * (0.7 + (s.habilidades.primeiros_socorros || 0) * 0.06)); m.desconfia[s.id] = Math.min(1, v);
      if (v >= 1 && !m.cobra && !j.dormindo && !this.n.conversar.atual && this.n.ameacaPerto(s, 14) <= 0) { m.cobra = { quem: s.id, ate: agora + b.espera_min }; this.n.fala.dizer(s, this.um(m.nega[s.id] ? 'cobra_de_novo' : 'cobra')); sim.eventos.emitir('aviso', { texto: t('improviso.mordida.aviso', { nome: s.apelido }), tipo: 'ruim' }); }
    }
    if (m.cobra) { const s = this.n.porId(m.cobra.quem); if (!this.daTurma(s) || m.sabe[s.id]) m.cobra = null; else if (agora > m.cobra.ate && !this.n.conversar.com(s) && !j.dormindo) this.saber(s, m.nega[s.id] ? 'mentiu' : 'calou'); }
    if (agora % 60 === 0) this.#hora(aberta);
  }
  /** De hora em hora: quem prometeu calar às vezes não cala, quem ficou troca o curativo, e o segredo pesa. */
  #hora(aberta) {
    const { sim, b, m } = this, j = sim.jogador, turma = this.n.comunidade.turma().filter((s) => this.daTurma(s)), fora = () => turma.filter((s) => !m.sabe[s.id] && (s.segue || s.morador));
    for (const s of turma) {
      if (!m.sabe[s.id] || s.dormindo) continue; const l = fora(); if (l.length) { const p = (1 - (s.tracos.lealdade ?? 0.5) * 0.6 - s.op.conf * 0.4) * (m.cala[s.id] ? b.espalha : b.espalha * 3); if (this.d.sorte.chance(limitar(p, 0.01, 0.9))) { const o = this.d.sorte.um(l); if (o.ia && m.cala[s.id]) this.d.diz('improviso.mordida.contou', 'corpo', { nome: s.apelido, outro: o.apelido }); this.saber(o, 'ouviu'); } }
      const f = this.ferida(); if (aberta && f && !f.cura && m.fez[s.id] === 'fica' && s.ia && s.k === j.k && Math.hypot(s.x - j.x, s.z - j.z) < b.cuida_m && !j.dormindo && !sim.acoes.atual) { const i = this.n.itemCom(s, 'curativo') || sim.itens.todosDoJogador().find((q) => sim.itens.tem(q, 'curativo')); if (i) { this.n.corpoDe.curar(s, j, f, i); this.n.fala.dizer(s, this.um('cuida')); aberta = false; } }
    }
    if (turma.length && fora().length === turma.length) sim.mente.abalar({ culpa: b.culpa_h, motivo: t('improviso.mordida.motivo') });
  }

  // ---- a conversa -------------------------------------------------------------------------------------------------
  um(chave, v) { const l = frases(`improviso.mordida.${chave}`); const s = l.length ? this.d.sorte.um(l) : t(`improviso.mordida.${chave}`); return v ? s.replace(/\{(\w+)\}/g, (q, n) => v[n] ?? q) : s; }
  #escolher(cv, l) { const a = cv.atual; if (!a) return; a.no = 'escolha'; a.escolhas = l.map(([id, faz, v]) => ({ id: `mm_${id}`, texto: t(`improviso.mordida.op.${id}`, v), motivo: null, faz })); }
  /** Ela reparou e está esperando a resposta. */
  perguntar(s) {
    const cv = this.n.conversar; cv.diz(this.um(this.m.nega[s.id] ? 'cobra_de_novo' : 'cobra'));
    this.#escolher(cv, [['verdade', (c) => this.saber(s, this.m?.nega[s.id] ? 'mentiu' : 'cobrado', c)], ['mentir', (c) => this.mentir(s, c)], ['calar', (c) => this.saber(s, 'calou', c)]]);
  }
  chanceDeMentir(s) { const L = this.b.mente, f = this.ferida(); return limitar(L.base + s.op.conf * L.conf + this.sim.habilidades.nivel('conversa') * L.conversa + (f?.cura ? L.coberta : 0) - (this.febril() ? L.febre : 0) - (this.m?.nega[s.id] || 0) * L.repete - (s.habilidades.primeiros_socorros || 0) * L.socorros, 0.03, 0.9); }
  mentir(s, cv) {
    const m = this.m; if (!m) return; this.sim.mente.abalar({ culpa: this.b.culpa_mentira, motivo: t('improviso.mordida.motivo') }); this.sim.habilidades.usar('conversa', 1, 0.5); const passa = this.d.sorte.chance(this.chanceDeMentir(s)); m.nega[s.id] = (m.nega[s.id] || 0) + 1;
    if (!passa) return this.saber(s, 'mentiu', cv); m.cobra = null; m.desconfia[s.id] = this.b.sobra; cv.diz(this.um('acreditou'));
  }
  /** O que ela faz com a notícia. Sai do jeito dela e do que já viveram, não da sorte do momento: reabrir o mundo não muda a resposta. */
  reage(s, como) {
    const R = this.b.reage, q = s.tracos; const nota = s.op.conf * R.conf + (q.lealdade ?? 0.5) * R.lealdade + Math.max(0, s.op.afeto) * R.afeto + (q.coragem ?? 0.5) * R.coragem + (s.parente ? R.parente : 0) + (R.como[como] || 0) - (this.febril() ? R.febre : 0) + new Sorteio(mistura(this.sim.semente, 'mordida', s.id, this.m.em)).entre(-R.varia, R.varia); return nota >= R.fica ? 'fica' : nota >= R.amarra ? 'amarra' : 'vai';
  }
  saber(s, como, cv = null) {
    const { sim, m, n } = this; if (!m || m.sabe[s.id]) return null; const fez = this.reage(s, como), perto = s.ia && !s.dormindo; m.sabe[s.id] = como; m.fez[s.id] = fez; delete m.desconfia[s.id]; if (m.cobra?.quem === s.id) m.cobra = null;
    if (como === 'mentiu') n.vida.lembrar(s, 'mentiu'); else if (como === 'calou' || como === 'ouviu') n.vida.lembrar(s, 'mentiu', { peso: this.b.peso_calou }); else if (como === 'disse') { n.vida.lembrar(s, 'conversa'); s.op.conf = limitar(s.op.conf + this.b.franco, 0, 1); }
    s.estresse = limitar(s.estresse + this.b.estresse, 0, 1); const texto = `${this.um(`soube.${como}`)} ${this.um(`fez.${fez}`)}`; if (cv?.com(s)) cv.diz(texto); else if (perto) n.fala.dizer(s, texto); sim.cronica.registrar(t(`improviso.mordida.cronica.${como === 'disse' || como === 'cobrado' ? 'contei' : 'soube'}`, { nome: s.apelido }), 0.35, { tipo: 'gente', ser: s.id });
    if (fez === 'vai') { this.#foi(s, cv); return fez; } if (fez === 'fica') sim.mente.aliviar({ solidao: 0.12, panico: 0.08, culpa: 0.05 }); if (cv?.com(s)) this.#depois(s, cv, fez); return fez;
  }
  /** A última frase fica no ar antes da despedida. */
  #foi(s, cv) { this.m.foram.push(s.id); this.saindo.push({ id: s.id, s: this.b.despede_s }); if (cv?.com(s)) this.#escolher(cv, [['deixa', () => this.#parte(s.id)]]); }
  #parte(id) { const i = this.saindo.findIndex((q) => q.id === id), s = this.n.porId(id); if (i >= 0) this.saindo.splice(i, 1); if (!s?.vivo) return; if (this.n.conversar.com(s)) this.n.conversar.fechar(); if (s.segue || s.morador) this.n.comunidade.partir(s, 'confianca'); }
  /** Depois da notícia: o trato da corda, e se os outros vão saber. */
  #depois(s, cv, fez) {
    if (fez === 'amarra') return this.#escolher(cv, [['aceito', (c) => { c.diz(this.um('trato')); this.#segredo(s, c); }], ['recuso', (c) => { this.m.fez[s.id] = 'vai'; c.diz(this.um('fez.vai')); this.#foi(s, c); }]]); this.#segredo(s, cv);
  }
  #segredo(s, cv) {
    const m = this.m, outros = () => this.n.comunidade.turma().filter((o) => o !== s && this.podeContar(o)); if (!outros().length) return;
    this.#escolher(cv, [['segredo', (c) => { m.cala[s.id] = 1; c.diz(this.um(s.tracos.honestidade > 0.7 ? 'cala_mal' : 'cala')); }], ['todos', (c) => { c.diz(this.um('conta')); for (const o of outros()) if (o.ia && Math.hypot(o.x - s.x, o.z - s.z) < this.b.roda_m) this.saber(o, m.nega[o.id] ? 'mentiu' : 'disse'); }]]);
  }

  // ---- dormir amarrado --------------------------------------------------------------------------------------------
  #quemAmarra() { const j = this.sim.jogador; return this.n.lista.find((s) => this.m?.fez[s.id] === 'amarra' && this.daTurma(s) && s.ia && s.k === j.k && Math.hypot(s.x - j.x, s.z - j.z) < this.b.amarra_m) || null; }
  aoDormir() { const s = this.m && this.#quemAmarra(); if (!s) return; this.m.preso = s.id; this.d.diz('improviso.mordida.amarrou', 'corpo', { nome: s.apelido }); }
  aoAcordar() {
    const m = this.m, C = this.sim.combate; if (!m?.preso) return; const s = this.n.porId(m.preso); m.preso = null; if (!this.sim.jogador.vivo || C.atado) return; C.atado = { com: 'corda', parte: 0, espera: 0, puxoes: 0, em: this.agora };
    const vem = s?.vivo && s.ia; this.solta = vem ? (this.febril() ? this.b.solta_febre_s : this.b.solta_s) : 0; this.d.diz(vem ? (this.febril() ? 'improviso.mordida.nao_solta' : 'improviso.mordida.vai_soltar') : 'improviso.mordida.sozinho', 'medo', { nome: s?.apelido || '' });
  }
  passo(dt) { for (let i = this.saindo.length - 1; i >= 0; i--) if ((this.saindo[i].s -= dt) <= 0) this.#parte(this.saindo[i].id); if (!(this.solta > 0)) return; const C = this.sim.combate; if (!C.atado) { this.solta = 0; return; } if ((this.solta -= dt) > 0) return; this.solta = 0; C.atado = null; this.sim.som.emitir({ tipo: 'agachado', x: this.sim.jogador.x, z: this.sim.jogador.z, k: this.sim.jogador.k, alcance: 4, fonte: this.sim.jogador }); this.d.diz('improviso.mordida.soltou', 'corpo'); }

  // ---- como termina -----------------------------------------------------------------------------------------------
  /** O prazo passou e ela não virou. */
  passou() {
    const { sim, m, n } = this, ficaram = Object.keys(m.sabe).map((i) => n.porId(i)).filter((s) => this.daTurma(s)); for (const s of ficaram) { n.vida.lembrar(s, 'lutou_junto'); s.base = Math.max(s.base, this.b.base_depois); }
    const perto = ficaram.find((s) => s.ia && !s.dormindo && Math.hypot(s.x - sim.jogador.x, s.z - sim.jogador.z) < 8); if (perto) n.fala.dizer(perto, this.um('passou_dela')); this.d.diz(ficaram.length ? 'improviso.mordida.passou' : 'improviso.mordida.passou_so', 'corpo'); sim.mente.aliviar({ panico: 0.2, estresse: 0.2, culpa: ficaram.length ? 0.1 : 0 });
    sim.cronica.registrar(t(ficaram.length ? 'improviso.mordida.cronica.passou' : 'improviso.mordida.cronica.passou_so'), 0.6, { tipo: 'marco' }); for (const id of m.foram) if (n.porId(id)?.vivo && this.d.sorte.chance(this.b.volta)) this.voltam.push({ id, em: this.agora + Math.floor(this.d.sorte.entre(...this.b.volta_h) * 60) }); this.m = null;
  }
  /** Quem foi embora soube, e veio ver com os próprios olhos. Fica um tempo por perto; chamar de volta é com o jogador. */
  #voltar() {
    const { sim, n } = this, j = sim.jogador; for (let i = this.voltam.length - 1; i >= 0; i--) {
      const v = this.voltam[i], s = n.porId(v.id); if (!s?.vivo || s.segue || s.morador || s.virou) { this.voltam.splice(i, 1); continue; } if (this.agora < v.em || j.dormindo || j.veiculo) continue; const p = n.encontros.ponto(14, 30); if (!p) { v.em = this.agora + 20; continue; } this.voltam.splice(i, 1);
      Object.assign(s, { x: p.x, z: p.z, xa: p.x, za: p.z, k: p.k ?? 0, viagem: null, evita: null, dormindo: false }); const y = sim.mundo.alturaSuave(p.x, p.z, s.k); if (Number.isFinite(y)) s.y = s.ya = y; s.papel = { tipo: 'passagem', x: Math.round(j.x), z: Math.round(j.z), k: j.k }; if (s.ia) s.ia.meta = null; s.op.conf = Math.max(s.op.conf, this.b.conf_volta); s.op.medo = 0; s.falouHoje = {}; n.vida.lembrar(s, 'conversa');
      sim.eventos.emitir('aviso', { texto: t('improviso.mordida.voltou', { nome: s.apelido }), tipo: 'neutro' }); sim.cronica.registrar(t('improviso.mordida.cronica.voltou', { nome: s.apelido }), 0.45, { tipo: 'gente', ser: s.id });
    }
  }
  aoMorrer() { const m = this.m; if (!m) return; if (m.preso || this.sim.combate.atado) this.laco = this.b.laco_s; const sabiam = Object.keys(m.sabe).some((i) => this.daTurma(this.n.porId(i))), tinha = this.n.comunidade.turma().length > 0; if (tinha) this.sim.cronica.registrar(t(sabiam ? 'improviso.mordida.cronica.morri_sabiam' : 'improviso.mordida.cronica.morri_calado'), 0.6, { tipo: 'marco' }); this.m = null; this.solta = 0; }

  // ---- salvar -----------------------------------------------------------------------------------------------------
  salvar() { return { m: this.m, solta: casas(this.solta), laco: this.laco, voltam: this.voltam, saindo: this.saindo }; }
  carregar(d) {
    this.zerar(); if (!d || typeof d !== 'object') return; const num = (v, max = 1e9) => limitar(Number(v) || 0, 0, max), mapa = (o, f) => { const r = {}; if (o && typeof o === 'object' && !Array.isArray(o)) for (const [k, v] of Object.entries(o).slice(0, 80)) { const q = f(v); if (q) r[k] = q; } return r; };
    this.solta = num(d.solta, 600); this.laco = num(d.laco, 3600); this.voltam = (Array.isArray(d.voltam) ? d.voltam : []).filter((v) => v && typeof v.id === 'string' && Number.isFinite(v.em)).slice(0, 20).map((v) => ({ id: v.id, em: v.em })); this.saindo = (Array.isArray(d.saindo) ? d.saindo : []).filter((v) => v && typeof v.id === 'string').slice(0, 20).map((v) => ({ id: v.id, s: num(v.s, 60) })); const m = d.m; if (!m || typeof m !== 'object' || !Number.isFinite(m.em) || !Number.isFinite(m.ate)) return;
    this.m = { em: m.em, ate: m.ate, sabe: mapa(m.sabe, (v) => COMO.has(v) && v), fez: mapa(m.fez, (v) => FEZ.has(v) && v), desconfia: mapa(m.desconfia, (v) => num(v, 1)), nega: mapa(m.nega, (v) => num(v, 20)), cala: mapa(m.cala, (v) => (v ? 1 : 0)), foram: (Array.isArray(m.foram) ? m.foram : []).filter((i) => typeof i === 'string').slice(0, 40), cobra: m.cobra && typeof m.cobra.quem === 'string' && Number.isFinite(m.cobra.ate) ? { quem: m.cobra.quem, ate: m.cobra.ate } : null, preso: typeof m.preso === 'string' ? m.preso : null };
  }
}
