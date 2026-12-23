// A Febre do Sereno em quem ainda é gente: exposição, incubação, febre, delírio, conversão, e o corpo que se levanta depois.
// Nada aqui diz ao jogador que ele está infectado: só sintoma, que também aparece em gripe, ferida ruim e susto. A dúvida é de propósito.
// Eventos daqui: 'corpo:levanta' { ser, nome, era: 'jogador'|'npc', x, z, k, ang, aparencia, criado: null } — quem criar o serenado põe o ser novo em dado.criado; se ninguém puser, ele sai por sim.serenados.criar.
//                'vulto' { x, z, k, dur (s), forma: 'gente'|'serenado', falso: true } e 'ouviu' com falso: true, no delírio.
import { Sistema } from './sistema.js';
import { limitar, degrauSuave, misturar } from '../core/contas.js';
import { mistura } from '../core/sementes.js';
import { t } from '../core/texto.js';
import { frase } from './saude_texto.js';

const FASES = ['incubacao', 'febre', 'delirio', 'conversao'];
const ENGANOS = { batida_porta: 5, gemido: 4, conversa: 4, corpo_cai: 2, porta: 3, caminhar: 5, grito: 1, tosse: 2 };
const novo = () => ({ carga: 0, pega: false, via: null, estagio: 'nenhuma', p: 0, pend: [] });

export class Infeccao extends Sistema {
  constructor(sim) { super(sim); this.corpos = []; this.engano = 30; this.barrado = new WeakMap(); this.recente = new WeakMap(); }
  get S() { return this.sim.dados['balance/saude'].sereno; }
  ligar() {
    this.r = this.sim.sementes.para('infeccao'); const { eventos } = this.sim;
    eventos.em('leu', ({ item }) => { if (item?.tipo === 'prontuario') this.folha(item); });
    eventos.em('morte', ({ ser }) => this.aoMorrer(ser)); eventos.em('corpo:enterrado', ({ id }) => this.enterrar(id));
  }
  de(ser) { const i = ser.infeccao; if (i && i.pend) return i; return (ser.infeccao = novo()); }
  modo() { const l = this.sim.opcoes.letalidade ?? 'sempre'; return l === 'desligada' || l === 'raros_casos' ? l : 'sempre'; }
  /** 'nenhuma' | 'incubacao' | 'febre' | 'delirio' | 'conversao'. Para outros sistemas; nunca mostre ao jogador. */
  estagio(alvo = this.sim.jogador) { return alvo.infeccao?.estagio || 'nenhuma'; }
  delirando(alvo = this.sim.jogador) { return alvo.infeccao?.estagio === 'delirio' || alvo.infeccao?.estagio === 'conversao'; }
  // ---- exposição ------------------------------------------------------------------------------------------------
  /** A roupa segurou a mordida: uma chamada separada de expor, do mesmo golpe, não vale. */
  barrar(alvo, via) { this.barrado.set(alvo, { via, s: this.sim.segundos }); }
  /** via: 'mordida' | 'arranhao' | 'fluido' | 'mofo'. Mordida e arranhão feitos por saude.ferir(…, origem: serenado) já passam por aqui. */
  expor(alvo, via, dose = 1, ferimento = null) {
    const S = this.S; if (this.modo() === 'desligada' || !alvo || alvo.vivo === false || !this.sim.saude.ehGente(alvo) || !(S.chance[via] > 0)) return; dose = limitar(Number(dose) || 0, 0, 1.5); if (dose <= 0) return; const st = this.de(alvo), agora = this.sim.segundos;
    if (via === 'fluido') { dose *= this.porta(alvo); if (dose <= 0) return; }
    if (via === 'mofo') { st.carga = Math.min(1, st.carga + dose * S.mofo_min * (1 - this.sim.saude.doencas.filtro(alvo))); return; }
    if (via !== 'fluido') { const b = this.barrado.get(alvo); if (b && b.via === via && agora - b.s < S.dedupe_s) return; const u = this.recente.get(alvo); if (!ferimento && u && u.via === via && agora - u.s < S.dedupe_s) return; this.recente.set(alvo, { via, s: agora }); }
    if (st.pega) { if (st.estagio === 'incubacao' && via === 'mordida') st.p = Math.min(0.98, st.p + 0.06); return; } st.pend.push({ via, c: Math.min(0.97, S.chance[via] * dose), em: Math.floor(this.sim.tempo.minutos) + S.espera_min, f: ferimento?.id || null }); if (st.pend.length > 12) st.pend.shift();
  }
  /** Por onde o fluido entra: 1 com ferida aberta, pouco com ferida coberta, nada em pele inteira. */
  porta(ser) { let p = 0; const FT = this.sim.dados.ferimentos; for (const f of ser.saude?.f || []) if (f.est !== 'cicatriz' && FT[f.tipo].infecta > 0 && FT[f.tipo].abre) p = Math.max(p, f.cura ? this.S.fluido_coberta : 1); return p; }
  /** Lavar logo ajuda um pouco. Arranhão mais que mordida. */
  lavou(ser, f, q) { const st = ser.infeccao; if (!st?.pend || this.sim.tempo.minutos - f.desde > this.S.lavar_ate_min) return; for (const p of st.pend) if (p.f === f.id && !p.lavado) { p.c *= 1 - (1 - (this.S.lavar_ajuda[p.via] ?? 1)) * q; p.lavado = 1; } }
  pegar(ser, via = 'mordida') {
    const st = this.de(ser), S = this.S, r = this.r; if (st.pega) return; Object.assign(st, { pega: true, via, estagio: 'incubacao', p: 0, dur: { incubacao: r.entre(...S.incubacao_h[via]) * 60, febre: r.entre(...S.febre_h) * 60, delirio: r.entre(...S.delirio_h) * 60, conversao: r.entre(...S.conversao_min) }, trat: 0, desde: Math.floor(this.sim.tempo.minutos), resiste: this.modo() === 'raros_casos' && r.chance(S.raro) }); st.pend = [];
  }
  // ---- tempo ----------------------------------------------------------------------------------------------------
  minuto(m) { const j = this.sim.jogador; if (j.vivo) this.#minuto(j, m, 1); const l = this.sim.npcs.lista; for (let i = 0; i < l.length; i++) if (l[i].vivo !== false && (l[i].infeccao?.pega || l[i].infeccao?.pend?.length || (m + i) % 10 === 0)) this.#minuto(l[i], m, l[i].infeccao?.pega ? 1 : 10); if (this.corpos.length) this.#esperar(); }
  #minuto(ser, m, passo) {
    if (this.modo() === 'desligada') return; const st = this.de(ser), S = this.S, r = this.r, jog = ser === this.sim.jogador;
    for (let i = st.pend.length - 1; i >= 0; i--) { const p = st.pend[i]; if (!p) { st.pend.splice(i, 1); continue; } /* pegar() esvazia a fila no meio do laço */ if (m < p.em) continue; st.pend.splice(i, 1); if (st.pega) continue; if (r.chance(p.c)) this.pegar(ser, p.via); else if (p.via === 'mordida' && r.chance(S.reacao_chance)) this.sim.saude.adoecer('febre_passageira', r.entre(0.5, 1), ser); }
    this.#mofo(ser, st, m, passo, jog); if (!st.pega) return;
    const dur = st.dur[st.estagio] || 60; let ritmo = 1; if (st.estagio !== 'conversao') { const u = this.sim.clima.umidadeEm(ser.x, ser.z, ser.k); ritmo -= S.seco_atrasa * (1 - degrauSuave(0.25, 0.85, u)); if (st.estagio !== 'incubacao') { const c = this.sim.saude.doencas.cuidado(ser, this.sim.saude.de(ser), CUIDA); ritmo -= S.cuidado_atrasa * c; if (st.estagio === 'febre') st.trat = Math.min(1, (st.trat || 0) + (c * ritmo) / dur); } } st.p += ritmo / dur; if (st.p < 1) { if (!jog && m % 4 === 0) this.#npc(ser, st, m); return; }
    if (st.estagio === 'febre' && st.resiste && (st.trat || 0) >= S.raro_exige) { Object.assign(st, novo()); st.venceu = Math.floor(m); this.sim.saude.recalcular(ser); if (jog) this.sim.saude.dizer('melhorei_sereno', frase('saude.melhorei', m), 'corpo', 1); this.sim.eventos.emitir('sarou', { ser, id: 'febre' }); return; }
    const i = FASES.indexOf(st.estagio); if (i < 3) { st.estagio = FASES[i + 1]; st.p = 0; ser.delirio = st.estagio === 'delirio' || st.estagio === 'conversao'; if (st.estagio === 'conversao') { if (jog) this.sim.saude.dizer('conversao', frase('saude.sereno.fim', m), 'medo', 0); this.sim.saude.desmaiar(ser, st.dur.conversao + 5, 'febre'); } this.sim.saude.recalcular(ser); return; }
    this.sim.saude.matar(ser, t('saude.morte.sereno'));
  }
  /** Mofo do sereno no ar: 0..1, já descontando a ventilação. */
  mofoEm(x, z, k) {
    const { mundo } = this.sim, S = this.S, c = mundo.comodo(x, z, k), a = c ? this.sim.ambiente.comodo(c) : null; let v = a?.mofo || 0; for (const o of mundo.objetosPerto(x, z, S.mofo_perto, k)) { const forte = o.tipo === 'ninho_sereno' ? S.mofo_ninho : o.tipo === 'mofo' ? S.mofo_mancha : 0; if (!forte) continue; const m = mundo.centro(o); if (c && mundo.comodo(m.x, m.z, k) !== c) continue; v += forte * Math.max(0, 1 - Math.hypot(m.x - x, m.z - z) / (S.mofo_perto + 1)); } return limitar(Math.min(1, v) * (1 - (a ? a.ventilado ?? 0.3 : 0.75) * 0.8), 0, 1);
  }
  #mofo(ser, st, m, passo, jog) {
    const S = this.S, v = this.mofoEm(ser.x, ser.z, ser.k); if (v > 0.04) { const filtro = this.sim.saude.doencas.filtro(ser); st.carga = Math.min(1, st.carga + S.mofo_min * v * passo * (1 - filtro)); if (filtro && jog) { const p = this.sim.saude.peca(ser, 'rosto'); if (p?.id) p.cond = Math.max(0, (p.cond ?? 1) - S.filtro_gasta * passo * (0.4 + v)); } if (jog && v > 0.25) this.sim.saude.dizer(filtro > 0.4 ? 'mofo_mascara' : 'mofo', frase(filtro > 0.4 ? 'saude.mofo.mascara' : 'saude.mofo.ar', this.sim.tempo.dia + ser.k), 'medo', 240); } else if (st.carga > 0) st.carga = Math.max(0, st.carga - (S.mofo_limpa_h / 60) * passo);
    if (!st.pega && m % 60 < passo && st.carga > S.mofo_pega && this.r.chance(S.mofo_chance_h * ((st.carga - S.mofo_pega) / (1 - S.mofo_pega)) * 2)) this.pegar(ser, 'mofo');
  }
  /** Soma os sintomas da febre aos que a pessoa já tem. Devolve os graus acima do normal. */
  somar(ser, S) {
    const st = ser.infeccao; if (!st) return 0; const poe = (k, v) => { if (v > (S[k] || 0)) S[k] = v; }; if (st.carga > this.S.mofo_tosse) poe('tosse', (st.carga - this.S.mofo_tosse) * 0.9); if (!st.pega) return 0; const p = st.p, G = this.S.febre_graus;
    if (st.estagio === 'incubacao') { if (p > 0.55) { const q = (p - 0.55) / 0.45; poe('fraqueza', 0.42 * q); poe('sede', 0.4 * q); poe('calafrio', 0.22 * q); return 0.6 * q; } return 0; }
    if (st.estagio === 'febre') { poe('calafrio', 0.45 + 0.3 * p); poe('suor', 0.35 + 0.35 * p); poe('fraqueza', 0.42 + 0.3 * p); poe('dor_corpo', 0.4); poe('sede', 0.4 + 0.3 * p); if (p < 0.8) { poe('tosse', 0.34 * (1 - p)); poe('garganta', 0.32 * (1 - p)); } return misturar(G[0], G[1], Math.sqrt(p)); }
    if (st.estagio === 'delirio') { poe('confusao', 0.4 + 0.55 * p); poe('fraqueza', 0.6); poe('suor', 0.7); poe('sede', 0.8 - p * 0.6); poe('luz', 0.3 + 0.6 * p); poe('tremor', 0.35 + 0.4 * p); return G[1] + 0.3 * p; } poe('frio_estranho', 1); poe('confusao', 1); return 0;
  }
  // ---- delírio: a percepção mente ----------------------------------------------------------------------------------
  passo(dt) {
    const j = this.sim.jogador; if (!j.vivo || j.desmaiado) return; const st = j.infeccao; const delira = st?.estagio === 'delirio'; const febril = !delira && this.sim.saude.febre() > 2.2; if (!delira && !febril) return; this.engano -= dt * (delira ? 0.6 + st.p : this.S.engano_febre * 1.5); if (this.engano > 0) return; this.engano = this.r.entre(...this.S.engano_s); this.enganar();
  }
  /** Um som que ninguém fez, um vulto que não está lá, ou a voz de quem já morreu. */
  enganar() {
    const j = this.sim.jogador, r = this.r, a = r.entre(0, Math.PI * 2), d = r.entre(4, 13), dx = Math.sin(a), dz = Math.cos(a), x = j.x + dx * d, z = j.z + dz * d, sorte = r.n(); const s = this.sim.saude;
    if (sorte < 0.6 || j.dormindo) { const tipo = r.porPeso(ENGANOS); this.sim.eventos.emitir('ouviu', { tipo, x, z, k: j.k, forca: limitar(1 - d / 16, 0.2, 0.9), dist: d, dx, dz, importante: tipo !== 'conversa' && tipo !== 'tosse', falso: true }); if (tipo === 'conversa') s.dizer('delirio_voz', frase('saude.delirio.voz', Math.floor(this.sim.tempo.minutos / 9)), 'medo', 8); }
    else if (sorte < 0.85) { this.sim.eventos.emitir('vulto', { x, z, k: j.k, dur: r.entre(0.6, 2.2), forma: r.chance(0.5) ? 'serenado' : 'gente', falso: true }); s.dizer('delirio_vulto', frase('saude.delirio.vulto', Math.floor(this.sim.tempo.minutos / 9)), 'medo', 8); }
    else { const mortos = this.sim.mente.lutos?.() || []; const quem = mortos.length ? r.um(mortos).nome : null; this.sim.eventos.emitir('ouviu', { tipo: 'conversa', x, z, k: j.k, forca: 0.6, dist: d, dx, dz, importante: false, falso: true }); s.dizer('delirio_nome', quem ? frase('saude.delirio.morto', Math.floor(this.sim.tempo.minutos), { nome: quem }) : frase('saude.delirio.nome', Math.floor(this.sim.tempo.minutos), { nome: j.apelido || j.nome || t('saude.alguem') }), 'medo', 6); }
    this.sim.mente.abalar?.({ panico: 0.16, motivo: 'saude.causa.delirio' });
  }
  #npc(n, st, m) {
    if (n.desmaiado || n.dormindo || !(m >= (st.fala || 0))) return; const j = this.sim.jogador; if (Math.hypot(n.x - j.x, n.z - j.z) > 11 || n.k !== j.k) return; const escondida = n.saude?.f?.some((f) => f.oculto); let base = null; if (st.estagio === 'delirio') base = 'saude.npc.delirio'; else if (st.estagio === 'febre' || (st.estagio === 'incubacao' && st.p > 0.5)) base = escondida ? 'saude.npc.esconde' : 'saude.npc.febre'; if (!base) return; st.fala = m + Math.round(this.r.entre(...this.S.npc_fala_min) * (st.estagio === 'delirio' ? 1 : 6)); this.sim.eventos.emitir('fala', { ser: n, texto: frase(base, m, { nome: j.apelido || j.nome || '' }), dur: 4 });
  }
  /** O que um olho treinado nota, sem certeza. Uma gripe forte engana do mesmo jeito. */
  pista(ser, hab = 0) {
    const st = ser.infeccao, eu = ser === this.sim.jogador, dia = this.sim.tempo.dia; const f = st?.pega ? st.estagio : 'nenhuma'; const base = eu ? 'saude.espelho' : 'saude.exame'; if (f === 'delirio' || f === 'conversao') return frase(`${base}.olho`, dia); const engana = this.sim.saude.febre(ser) > 1.4 && mistura('engana', ser.id, dia) % 100 < 22; if ((f === 'febre' && hab + st.p > 0.55) || engana) return frase(`${base}.suor`, dia); return null;
  }
  /** Quem lê prontuário descobre o que os hospitais aprenderam tarde: na maioria das partidas, que nada segura; onde há cura rara, o que fez diferença. */
  folha(item) {
    const modo = this.modo(), j = this.sim.jogador; if (modo === 'desligada' || !this.r.chance(this.S.folha_chance)) return; const s = this.sim.saude.de(j), id = modo === 'raros_casos' ? 'folha_cura' : 'folha_fim'; if (s.sabe[id]) return; s.sabe[id] = true; const texto = t(`saude.${id}`);
    this.sim.saude.dizer(id, texto, 'medo', 0); this.sim.mapa?.anotar?.({ texto, tipo: 'lido' }); this.sim.cronica.registrar(t(`saude.${id}.cronica`), 0.3, { tipo: 'aprendi' });
  }
  // ---- depois da morte ------------------------------------------------------------------------------------------------
  aoMorrer(ser) {
    if (!ser || this.modo() === 'desligada' || ser.serenado || ser.atividade !== undefined || !ser.infeccao?.pega) return; if (ser.aparencia?.faltando?.includes('cabeca')) return; if (this.corpos.some((c) => c.id === ser.id && c.nome === ser.nome)) return; const r = this.r, S = this.S, estagio = ser.infeccao.estagio; const pressa = estagio === 'conversao' ? 0.4 : estagio === 'delirio' ? 0.7 : estagio === 'febre' ? 1 : 1.6;
    this.corpos.push({ id: ser.id, nome: ser.nome || '', era: ser === this.sim.jogador ? 'jogador' : 'npc', x: ser.x, z: ser.z, k: ser.k, ang: ser.ang || 0, falta: r.entre(...S.levanta_min) * pressa, aparencia: JSON.parse(JSON.stringify(ser.aparencia || {})), grupo: ser.grupo ?? null });
  }
  /** Corpo enterrado, queimado ou sem cabeça não se levanta mais. */
  enterrar(id) { const n = this.corpos.length; this.corpos = this.corpos.filter((c) => c.id !== id); return n !== this.corpos.length; }
  vaiLevantar(id) { return this.corpos.some((c) => c.id === id); }
  #esperar() {
    const { clima, mundo, npcs, jogador: j } = this.sim, S = this.S; for (let i = this.corpos.length - 1; i >= 0; i--) {
      const c = this.corpos[i]; const corpo = this.#ondeEsta(c); if (corpo) { c.x = corpo.x; c.z = corpo.z; c.k = corpo.k; if (corpo.aparencia?.faltando?.includes('cabeca')) { this.corpos.splice(i, 1); continue; } } if (!mundo.pronto(c.x, c.z)) continue; const u = clima.umidadeEm(c.x, c.z, c.k); const antes = c.falta; c.falta -= S.levanta_seco + (1 - S.levanta_seco) * degrauSuave(0.25, 0.85, u);
      if (antes > 2.5 && c.falta <= 2.5 && j.vivo && j.k === c.k && Math.hypot(j.x - c.x, j.z - c.z) < 9) { this.sim.saude.dizer(`mexeu${c.id}`, frase('saude.sereno.mexeu', c.id, { nome: c.nome || t('saude.alguem') }), 'medo', 0); this.sim.mente.abalar?.({ panico: 0.25, motivo: 'saude.causa.corpo' }); } if (c.falta > 0) continue; this.corpos.splice(i, 1); this.erguer(c, npcs.lista.find((n) => n.id === c.id) || null);
    }
  }
  #ondeEsta(c) { const n = this.sim.npcs.lista.find((x) => x.id === c.id); if (n) return n; for (const o of this.sim.mundo.objetosPerto(c.x, c.z, 2.5, c.k)) if (o.pessoa === c.id || o.ser === c.id || o.deQuem === c.id) { const m = this.sim.mundo.centro(o); return { x: m.x, z: m.z, k: o.k, aparencia: o.aparencia, obj: o }; } return null; }
  erguer(c, ser) {
    const a = { ...c.aparencia, sangue: Math.max(0.35, c.aparencia.sangue || 0), podre: 0.05, seco: 0, gotas: 0.25, faltando: c.aparencia.faltando || [] }; const dado = { ser, id: c.id, nome: c.nome, era: c.era, x: c.x, z: c.z, k: c.k, ang: c.ang, aparencia: a, grupo: c.grupo, criado: null }; this.sim.eventos.emitir('corpo:levanta', dado);
    const s = dado.criado || this.sim.serenados.criar({ tipo: 'recente', x: c.x, z: c.z, k: c.k, y: this.sim.mundo.alturaSuave(c.x, c.z, c.k) || 0, ang: c.ang, estado: 'despertando', aparencia: a }); if (s) { s.nome ??= c.nome; s.era ??= c.era; s.eraId ??= c.id; } for (const o of this.sim.mundo.objetosPerto(c.x, c.z, 2.5, c.k)) if (o.pessoa === c.id || o.ser === c.id || o.deQuem === c.id) this.sim.mundo.tirar(o); if (ser) ser.levantou = true;
    this.sim.som.emitir({ tipo: 'gemido', x: c.x, z: c.z, k: c.k, fonte: s || undefined }); this.sim.mente.levantou?.(c, s); return s;
  }
  // ---- salvar -----------------------------------------------------------------------------------------------------------
  salvar() { return { corpos: this.corpos, engano: this.engano }; }
  carregar(d) { this.engano = limitar(Number(d?.engano) || 30, 0, 200); this.corpos = (Array.isArray(d?.corpos) ? d.corpos : []).filter((c) => c && Number.isFinite(c.x) && Number.isFinite(c.z) && Number.isFinite(c.falta) && c.aparencia).map((c) => ({ ...c, k: Number.isInteger(c.k) ? c.k : 0 })); const st = this.sim.jogador.infeccao; if (st && !(st.estagio === 'nenhuma' || FASES.includes(st.estagio))) this.sim.jogador.infeccao = novo(); if (st?.pega && !st.dur) this.sim.jogador.infeccao = novo(); }
}
const CUIDA = Object.freeze({ cuida: Object.freeze({ repouso: 0.35, hidrata: 0.2, febre: 0.1, infeccao: 0.35 }) });
