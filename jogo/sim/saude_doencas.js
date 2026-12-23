// Doenças do lugar, simplificadas para jogo: de onde vêm (mosquito, enxurrada, frio, ferida suja, bicho), como andam e o que a pessoa sente.
// A tela nunca recebe o nome da doença, só o sintoma: febre é febre, venha de onde vier.
import { limitar, degrauSuave } from '../core/contas.js';
import { mistura } from '../core/sementes.js';
import { PISO } from '../world/tabelas.js';
import { t } from '../core/texto.js';
import { frase, faixa, rodizio } from './saude_texto.js';

const SOMA = { dor: 0, fraco: 0, tremor: 0, confuso: 0, ar: 0, rigido: 0 };
const AGUA_SUJA = new Set([PISO.agua_rasa, PISO.lama, PISO.lama_mangue]), RUA = new Set([PISO.terra_vermelha, PISO.terra, PISO.asfalto, PISO.asfalto_velho, PISO.calcada, PISO.pedra_portuguesa, PISO.paralelepipedo, PISO.cimento, PISO.degrau_cimento, PISO.entulho, PISO.brita]);
const junta = (a, b) => 1 - (1 - a) * (1 - b);

export class Doencas {
  constructor(saude) { this.saude = saude; this.sim = saude.sim; this.chuvaMin = 0; this.ultimaChuvaForte = undefined; this.repelente = null; this.protetor = null; }
  get B() { return this.saude.B; }
  get r() { return this.saude.sorteio; }
  ligar() {
    const { comandos, interacoes } = this.sim;
    comandos.registrar('VirarAgua', { validar: (s, { obj }) => (!obj || !this.ehFoco(obj) ? t('saude.motivo.sem_agua') : longe(s, obj) ? t('motivo.longe') : !this.temAgua(obj) ? t('saude.motivo.sem_agua') : null), executar: (s, { obj }) => { s.acoes.comecar({ nome: t('saude.acao.virar_agua'), segundos: this.B.tratar.segundos.agua_parada, pose: 'agachar_mexer', alvo: s.mundo.centro(obj), som: { tipo: 'agua', cada: 2 }, aoFim: () => this.virar(obj) }); } });
    interacoes.registrar((s, a) => (a.tipo === 'objeto' && this.ehFoco(a.obj) && this.temAgua(a.obj) ? [{ texto: t(this.larva(a.obj) ? 'saude.acao.virar_larva' : 'saude.acao.virar_agua'), comando: 'VirarAgua', args: { obj: a.obj }, prioridade: 1 }] : null));
    // O repelente é passado no corpo pelo comando UsarRepelente.
    comandos.registrar('UsarRepelente', { validar: (s, { item }) => (!item || !s.itens.tem(item, 'repelente') ? t('saude.motivo.falta_item') : null), executar: (s, { item }) => { s.acoes.comecar({ nome: t('saude.acao.repelente'), segundos: this.B.tratar.segundos.remedio, aoFim: () => { s.itens.gastar(item, 1); this.repelente = s.tempo.minutos + this.B.mosquito.repelente_h * 60; s.eventos.emitir('item:usou', { item }); this.saude.dizer('repelente', t('saude.repelente'), 'corpo', 5); } }); } });
    comandos.registrar('UsarProtetor', { validar: (s, { item }) => (!item || !s.itens.tem(item, 'protege_sol') ? t('saude.motivo.falta_item') : null), executar: (s, { item }) => { s.acoes.comecar({ nome: t('saude.acao.protetor'), segundos: this.B.tratar.segundos.remedio, aoFim: () => { s.itens.gastar(item, 1); this.protetor = s.tempo.minutos + this.B.calor.protetor_h * 60; s.eventos.emitir('item:usou', { item }); this.saude.dizer('protetor', t('saude.protetor'), 'corpo', 5); } }); } });
    interacoes.registrar((s, a) => (a.tipo === 'item' && s.dados.itens[a.item.tipo]?.etiquetas?.includes('protege_sol') ? [{ texto: t('saude.acao.protetor'), comando: 'UsarProtetor', args: { item: a.item }, prioridade: 5 }] : null));
    interacoes.registrar((s, a) => (a.tipo === 'item' && s.dados.itens[a.item.tipo]?.etiquetas?.includes('repelente') ? [{ texto: t('saude.acao.repelente'), comando: 'UsarRepelente', args: { item: a.item }, prioridade: 5 }] : null));
  }
  // ---- pegar ----------------------------------------------------------------------------------------------------
  /** Devolve a doença nova, ou null se não pegou. */
  pegar(ser, id, dose = 1) {
    const D = this.sim.dados.doencas[id]; if (!D || !ser || ser.vivo === false || !this.saude.ehGente(ser)) return null; dose = limitar(Number(dose) || 0, 0, 1); if (dose <= 0) return null; const s = this.saude.de(ser), agora = this.sim.tempo.minutos, bicho = D.origem === 'bicho' || D.origem === 'quimica'; const opcao = this.sim.opcoes.doencas ?? 1; const mult = typeof opcao === 'number' ? opcao : opcao === false ? 0 : 1;
    if (!bicho && D.origem !== 'calor' && mult <= 0) return null; if (s.imune[id] > agora) return null; const ja = s.doencas.find((d) => d.id === id); if (ja) { ja.dose = Math.max(ja.dose, dose); return ja; }
    if (!bicho && mult < 1 && !this.r.chance(mult)) return null; const imun = this.saude.efeito('imunidade', ser); if (!bicho && imun > 0 && this.r.chance(imun * 0.6)) return null; if (!bicho && imun < 0) dose = Math.min(1, dose * (1 - imun * 0.4)); /* corpo mal comido, mal dormido e com frio pega a doença mais forte e demora mais a largar */ const fraco = !bicho && this.saude.ehJogador(ser) ? 1 - (this.sim.corpo.fatores().imunidade ?? 1) : 0; if (fraco > 0) dose = Math.min(1, dose * (1 + fraco * this.B.doenca.fraco_dose));
    const nova = { id, dose, inc: Math.round(this.r.entre(...D.incubacao_h) * 60), dur: Math.round(this.r.entre(...D.duracao_h) * 60 * (1 + Math.max(0, fraco) * this.B.doenca.fraco_dura)), t: 0, p: 0, sev: 0, desde: Math.floor(agora) }; s.doencas.push(nova); this.sim.eventos.emitir('adoeceu', { ser, id, origem: D.origem }); return nova;
  }
  riscoTetano(ser, s, peso) { const v = this.B.vacina; const protege = s.vacina === 2 ? v.protege_em_dia : s.vacina === 1 ? v.protege_velha : 0; if (this.r.chance(this.B.ferida.tetano_chance * peso * (1 - protege))) this.pegar(ser, 'tetano', this.r.entre(0.72, 1) * (s.vacina ? v.ameniza : 1)); }
  // ---- por minuto -----------------------------------------------------------------------------------------------
  minuto(ser, s, c, m) {
    const B = this.B.doenca, jog = this.saude.ehJogador(ser); c.sangraSolto = false; let crise = 0, culpada = null, pior = 0;
    for (let i = s.doencas.length - 1; i >= 0; i--) {
      const d = s.doencas[i], D = this.sim.dados.doencas[d.id]; d.t++; if (d.t < d.inc) continue; const cuidado = this.cuidado(ser, s, D);
      d.p = (d.p || 0) + (1 + cuidado * B.cuidado_encurta) / d.dur; const alvo = d.dose * degrauSuave(0, B.sobe, d.p) * (1 - degrauSuave(1 - B.desce, 1, d.p)) * (1 - cuidado * B.cuidado_ameniza); d.sev += (alvo - d.sev) * Math.min(1, 30 / d.dur + 0.02);
      if (D.sangra) { c.sangraSolto = d.sev > 0.35; s.sangue = Math.max(0, s.sangue - (d.sev * D.sangra * B.sangue_h) / 60); }
      if (D.seca && jog) this.sim.corpo.perderAgua?.((D.seca * d.sev * B.agua_l_h) / 60);
      if (D.letal && d.sev > B.crise_grave) { const q = (D.letal * ((d.sev - B.crise_grave) / (1 - B.crise_grave)) * Math.max(0, 1 - cuidado * 1.15) * B.crise_curso * (1 + (1 - s.sangue) * B.crise_sangue)) / d.dur; crise += q; if (q > pior) { pior = q; culpada = d.id; } }
      if (D.piora && !d.virou && d.p > B.remissao_repouso) { d.virou = 1; if (this.r.chance(D.piora.chance * (1 - Math.min(0.9, cuidado * 1.2)) * (0.5 + d.dose))) this.pegar(ser, D.piora.para, 0.7 + d.dose * 0.3); }
      if (d.p >= 1) { s.doencas.splice(i, 1); if (D.imune_h) s.imune[d.id] = Math.floor(this.sim.tempo.minutos + D.imune_h * 60); this.sim.eventos.emitir('sarou', { ser, id: d.id }); if (jog) this.saude.dizer(`melhorei${d.id}`, frase('saude.melhorei', d.desde), 'corpo', 1); }
    }
    if (crise > 0) { s.crise += crise; s.criseDe = culpada; if (s.crise >= 1) return void this.saude.matar(ser, t(`saude.morte.doenca.${culpada}`)); } else if (s.crise > 0) s.crise = Math.max(0, s.crise - B.crise_alivia_h / 60);
    if (jog && s.crise > 0.45) { const c2 = this.saude.cache(ser); if (!(m - (c2.avisos.crise ?? -1e9) < B.crise_avisa_min)) this.saude.dizer('crise', rodizio(this.saude.ditas, 'saude.crise'), 'medo', B.crise_avisa_min); }
    this.#agua(ser, s, c); if (jog) this.#calor(ser, s); if (!jog && m % 5 === 0) this.#npcFala(ser, s, c, m);
  }
  /** 0..1: quanto a pessoa está sendo cuidada para aquela doença. */
  cuidado(ser, s, D) { let n = 0; for (const k in D.cuida) n += D.cuida[k] * this.#tem(ser, s, k); return limitar(n, 0, 1); }
  #tem(ser, s, k) {
    if (k === 'repouso') return limitar((s.repouso - 0.42) / 0.4, 0, 1); if (k === 'hidrata') { const a = s.alivio.hidrata || 0; if (!this.saude.ehJogador(ser)) return Math.max(a, 0.45); let sede = 0; for (const n of this.sim.corpo.niveis?.() || VAZIO) if (n.id === 'sede') sede = n.nivel; return Math.max(Math.min(1, a * 1.3), sede === 0 ? 0.7 : sede === 1 ? 0.45 : 0); }
    if (k === 'sombra') return this.sim.mundo.coberto(ser.x, ser.z, ser.k) ? 1 : 1 - Math.min(1, (this.sim.clima.agora(ser.x, ser.z).sol || 0) * 1.4); if (k === 'calor') return this.sim.clima.temperaturaEm(ser.x, ser.z, ser.k) > 21 && this.saude.molhado(ser) < 0.2 ? 1 : 0; return Math.min(1, (s.alivio[k] || 0) * 1.15);
  }
  /** Andar em água suja ou na enxurrada com ferida no pé. */
  #agua(ser, s, c) {
    const { mundo } = this.sim, piso = mundo.piso(ser.x, ser.z, ser.k), B = this.B.enxurrada; let risco = 0; const fora = !mundo.coberto(ser.x, ser.z, ser.k); if (AGUA_SUJA.has(piso) || (fora && this.enchente() > 0.05 && RUA.has(piso)) || this.sim.agua.alagado?.(ser.x, ser.z, ser.k)) risco = AGUA_SUJA.has(piso) && this.enchente() < 0.05 ? B.poca_por_min : B.por_min * Math.max(0.35, this.enchente()); c.naEnxurrada = risco > 0; if (!risco) { if (s.lepto > 0) s.lepto = Math.max(0, s.lepto - B.limpa_min); return; }
    let ferida = 0; for (const f of s.f) if (f.est !== 'cicatriz' && (f.parte.startsWith('pe_') || f.parte.startsWith('perna_') || f.parte.startsWith('coxa_')) && this.sim.dados.ferimentos[f.tipo].infecta) { ferida = Math.max(ferida, f.cura ? 0.5 : 1); f.sujo = Math.min(1, f.sujo + 0.05); if (f.cura) f.cura.suja = Math.min(1, f.cura.suja + 0.12); }
    const pes = this.saude.peca(ser, 'pes'); const bota = pes && this.sim.dados.itens[pes.tipo]?.etiquetas?.includes('impermeavel') ? B.bota : 1; const rato = this.sim.animais.lista.some((a) => (a.tipo === 'rato' || a.especie === 'rato') && Math.abs(a.x - ser.x) < 15 && Math.abs(a.z - ser.z) < 15) ? B.rato : 1; s.lepto = Math.min(3, s.lepto + risco * (ferida || B.sem_ferida) * bota * rato);
    if (this.saude.ehJogador(ser) && ferida && bota === 1) this.saude.dizer('enxurrada', frase('saude.enxurrada', this.sim.tempo.dia), 'corpo', 120);
  }
  /** 0..1: quanto a rua virou enxurrada. Sobe com chuva forte que não para, escoa depois. */
  enchente() { const B = this.B.enxurrada; return limitar((this.chuvaMin - B.demora_min) / B.demora_min, 0, 1); }
  /** Insolação: ou o corpo passou do ponto (a temperatura é de sim.corpo), ou o sol foi somando na cabeça de quem trabalha com sede. Sombra, água e chapéu seguram. */
  #calor(j, s) {
    const C = this.B.calor, { clima, mundo, corpo, dados } = this.sim, fora = !mundo.coberto(j.x, j.z, j.k); const chapeu = this.saude.peca(j, 'cabeca'); const sente = clima.temperaturaEm(j.x, j.z, j.k) + (fora ? (clima.agora(j.x, j.z).sol || 0) * C.sol_graus * (chapeu && dados.itens[chapeu.tipo]?.etiquetas?.includes('sombra') ? C.chapeu : 1) * (this.protetor > this.sim.tempo.minutos ? C.protetor : 1) : 0); const antes = s.sol || 0;
    if (sente > C.de) { const met = Math.max(corpo.met || 1, this.sim.acoes.atual ? C.acao_met : 1), lida = limitar((met - 1) / C.lida_met, 0, 1); let sede = 0; for (const n of corpo.niveis?.() || VAZIO) if (n.id === 'sede') sede = n.nivel; s.sol = Math.min(1.2, antes + ((((sente - C.de) / C.faixa) * (C.parado + (1 - C.parado) * lida) * (C.agua + C.sede * sede)) / 60) * (1 - 0.5 * limitar(this.saude.efeito('calor', j), -1, 1))); } else if (antes > 0) s.sol = Math.max(0, antes - (C.alivia_h * (1 + (s.alivio.hidrata || 0))) / 60);
    const n = faixa(s.sol || 0, C.avisa); if (n > faixa(antes, C.avisa) && !j.dormindo) this.saude.dizer(`sol${n}`, frase(`saude.sol.${n}`, this.sim.tempo.dia), 'corpo', 90); if (s.sol >= 1 && this.pegar(j, 'insolacao', this.r.entre(...C.dose_sol))) s.sol = 0.6; this.#quente(j);
  }
  #quente(j) { const T = this.sim.corpo.quadro?.()?.temperatura; if (!(T >= this.B.calor.corpo_c)) return; const c = this.saude.cache(j); if (T - (c.febre || 0) >= this.B.calor.corpo_c - 0.3) this.pegar(j, 'insolacao', limitar(0.5 + (T - this.B.calor.corpo_c) * this.B.calor.por_grau, 0.5, 1)); }
  #npcFala(n, s, c, m) { if (n.desmaiado || n.dormindo || !(c.maior > 0.45) || m - (c.falou || -1e9) < this.B.doenca.npc_fala_min) return; const j = this.sim.jogador; if (Math.hypot(n.x - j.x, n.z - j.z) > 9) return; c.falou = m; this.sim.eventos.emitir('fala', { ser: n, texto: frase('saude.npc.doente', m), dur: 3.5 }); }
  // ---- por hora ---------------------------------------------------------------------------------------------------
  hora(ser) {
    const s = this.saude.de(ser), c = this.saude.cache(ser), B = this.B, r = this.r, { clima } = this.sim, jog = this.saude.ehJogador(ser);
    if (s.lepto > 0.02 && r.chance(1 - Math.exp(-s.lepto * B.enxurrada.contrai))) { if (this.pegar(ser, 'leptospirose', limitar(0.55 + s.lepto * 0.4, 0, 1))) s.lepto = 0; }
    const mosca = this.mosquitos(ser); if (mosca > 0.02) { if (jog && mosca > 0.08) this.saude.dizer('mosquito', frase('saude.mosquito', Math.floor(this.sim.tempo.minutos / 60)), 'corpo', 360); if (r.chance(mosca * B.mosquito.transmite)) this.pegar(ser, 'dengue', r.entre(0.55, 1)); }
    // Frio, roupa molhada e corpo cansado abrem a porta da gripe.
    const F = B.frio, temp = clima.temperaturaEm(ser.x, ser.z, ser.k), molhado = this.saude.molhado(ser); if (temp < F.temp || molhado > F.molhado) { let p = F.chance_h * (1 + Math.max(0, F.temp - temp) * 0.12) * (1 + molhado); if (jog && this.sim.sono.fadiga() > F.cansaco) p *= F.cansado; if (clima.umidadeEm(ser.x, ser.z, ser.k) > 0.8) p *= F.umido; if (s.alivio.vitamina) p *= F.vitamina; if (s.sangue < 0.6) p *= 1.4; if (r.chance(Math.min(0.4, p))) this.pegar(ser, 'gripe', r.entre(0.5, 1)); }
    if (!jog && temp > B.calor.npc_temp && !this.sim.mundo.coberto(ser.x, ser.z, ser.k) && r.chance(B.calor.npc_chance_h)) this.pegar(ser, 'insolacao', r.entre(0.5, 0.8));
    // Quem tosse passa para quem está perto.
    const pega = s.doencas.find((d) => (d.id === 'gripe' || d.id === 'pneumonia') && d.sev > 0.15); if (pega) for (const o of this.saude.gente()) { if (o === ser || o.vivo === false || o.k !== ser.k || Math.hypot(o.x - ser.x, o.z - ser.z) > B.doenca.contagia_raio) continue; if (r.chance(B.doenca.contagia_h * pega.sev * (1 - this.filtro(o)) * (1 - this.filtro(ser) * 0.7))) this.pegar(o, 'gripe', r.entre(0.45, 0.95)); }
    if (jog) c.focos = null;
  }
  /** Quanto a máscara filtra, 0..1. */
  filtro(ser) { const p = this.saude.peca(ser, 'rosto'); return p ? (this.sim.dados.itens[p.tipo]?.filtra || 0) * (0.4 + 0.6 * (p.cond ?? 1)) : 0; }
  // ---- mosquito e água parada ---------------------------------------------------------------------------------------
  ehFoco(o) { return this.B.mosquito.focos.includes(o.tipo) && !o.quebrada && !this.sim.veiculos?.tamborDe?.(o); }
  /** Tem água parada ali? Usa a conta de quem cuida de água, quando existe; senão, a chuva que caiu. */
  temAgua(o) { if (o.parada !== undefined && o.parada > 0) return true; const l = o.litros ?? o.agua ?? o.liquido?.litros; if (typeof l === 'number') return l > 0.05; const agora = this.sim.tempo.minutos, S = this.B.mosquito; if (o.virado !== undefined && (!S.volta_a_encher.includes(o.tipo) || !(this.ultimaChuvaForte > o.virado))) return false; if (this.ultimaChuvaForte !== undefined && agora - this.ultimaChuvaForte < S.agua_seca_h * 60) return true; return mistura('agua', o.id) / 4294967296 < S.com_agua; }
  larva(o) { const S = this.B.mosquito; const desde = o.virado ?? -1e9; return this.temAgua(o) && this.sim.tempo.minutos - desde > S.larva_h * 60; }
  virar(o) { const tinha = this.larva(o); const m = { virado: Math.floor(this.sim.tempo.minutos) }; if (o.parada !== undefined) m.parada = 0; if (GUARDA_AGUA.has(o.tipo)) this.saude.dizer('virou', t(tinha ? 'saude.virou_agua.limpou' : 'saude.virou_agua.tampou'), 'mundo', 1); else { if (typeof o.litros === 'number') m.litros = 0; if (typeof o.agua === 'number') m.agua = 0; this.saude.dizer('virou', frase(tinha ? 'saude.virou_agua.larva' : 'saude.virou_agua.seca', o.id), 'mundo', 1); } this.sim.mundo.mudar(o, m); this.saude.cache(this.sim.jogador).focos = null; this.sim.mente.aliviar?.({ estresse: 0.01, tedio: 0.02 }); }
  /** Criadouros vivos a até raio metros. */
  focos(x, z) { let n = 0; for (const o of this.sim.mundo.objetosPerto(x, z, this.B.mosquito.raio)) if (this.ehFoco(o) && this.larva(o)) n++; return n; }
  /** Risco de picada por hora, 0..maximo. */
  mosquitos(ser) {
    const S = this.B.mosquito, { clima, mundo, tempo } = this.sim, temp = clima.temperaturaEm(ser.x, ser.z, ser.k); if (temp < S.temp_minima) return 0; const c = this.saude.cache(ser); const focos = c.focos ?? (c.focos = this.focos(ser.x, ser.z)); const crise = this.sim.crises?.mosquito(ser.x, ser.z) || 0; if (!focos && !crise) return 0; const h = Math.floor(tempo.hora); let v = Math.min(S.maximo, focos * S.por_foco + crise); if (!S.horas_fortes.includes(h)) v *= S.fora_de_hora; v *= 1 - (clima.agora(ser.x, ser.z).vento?.forca || 0) * S.vento; const eu = this.saude.ehJogador(ser);
    if (eu && this.repelente > tempo.minutos) v *= S.repelente; if (mundo.comodo(ser.x, ser.z, ser.k)) v *= S.fechado; if (ser.dormindo && this.#mosquiteiro(ser)) v *= S.mosquiteiro; return v;
  }
  #mosquiteiro(ser) { if (!this.saude.ehJogador(ser)) return false; return !!ser.mosquiteiro || !!this.sim.sono.mosquiteiro || this.sim.itens.porPerto((i) => i.tipo === 'mosquiteiro').length > 0; }
  // ---- somar o que se sente ---------------------------------------------------------------------------------------
  /** Preenche c.sintomas e c.febre. Devolve o que pesa no corpo (sempre o mesmo objeto). */
  somar(ser, s, c) {
    const S = c.sintomas, B = this.B.doenca; for (const k in S) S[k] = 0; let graus = c.febreFerida || 0, maior = 0;
    for (const d of s.doencas) { if (d.sev <= 0.01) continue; const D = this.sim.dados.doencas[d.id]; for (const k in D.sintomas) { const v = D.sintomas[k] * d.sev; if (k === 'febre') graus = Math.max(graus, v * B.febre_graus); else S[k] = junta(S[k] || 0, v); } }
    graus = Math.max(graus, this.sim.infeccao.somar?.(ser, S) || 0); if (c.febreFerida > 0.4) S.calafrio = junta(S.calafrio || 0, c.febreFerida * 0.3); if (s.alivio.enjoo && S.enjoo) S.enjoo *= 1 - s.alivio.enjoo; if (s.alivio.tosse) { if (S.tosse) S.tosse *= 1 - s.alivio.tosse; if (S.garganta) S.garganta *= 1 - s.alivio.tosse * 0.5; } if (s.alivio.intestino) { if (S.intestino) S.intestino *= 1 - s.alivio.intestino; if (S.colica) S.colica *= 1 - s.alivio.intestino; } if (s.alivio.calma && S.espasmo) S.espasmo *= 1 - s.alivio.calma * 0.4; if (s.sol > 0.5) S.tontura = junta(S.tontura || 0, Math.min(0.5, s.sol - 0.45)); if (s.fumaca > 0.1) { S.tosse = junta(S.tosse || 0, Math.min(1, s.fumaca)); S.falta_ar = junta(S.falta_ar || 0, Math.min(1, s.fumaca * 0.8)); S.tontura = junta(S.tontura || 0, Math.min(1, s.fumaca * 0.7)); }
    c.febre = limitar(graus * (1 - (s.alivio.febre || 0) * B.febre_remedio), 0, 4); S.febre = limitar(c.febre / 3, 0, 1); for (const k in S) if (S[k] > maior) maior = S[k]; c.maior = maior; for (const q in SOMA) { let v = 0; const P = B.pesa[q]; for (const k in P) if (S[k]) v = junta(v, Math.min(0.95, S[k] * P[k])); SOMA[q] = v; }
    if (this.saude.ehJogador(ser)) this.#avisar(ser, S); return SOMA;
  }
  #avisar(j, S) { if (j.desmaiado || j.dormindo) return; const c = this.saude.cache(j), N = (c.nivelSint ??= {}), agora = this.sim.tempo.minutos; let qual = null, forca = 0; for (const k in S) { const n = faixa(S[k], this.B.doenca.nivel); if (n > (N[k] || 0) && S[k] > forca) { qual = k; forca = S[k]; } else if (n < (N[k] || 0)) N[k] = n; } if (!qual || agora < (c.proxSint || 0)) return; const n = faixa(forca, this.B.doenca.nivel); N[qual] = n; c.proxSint = agora + this.B.doenca.sintoma_cada_min / n; this.saude.dizer(`sint.${qual}.${n}`, frase(`saude.sint.${qual}.${n}`, `${this.sim.tempo.dia}.${qual}`), 'corpo', this.B.doenca.avisa_h * 60); }
  /** Para a tela: só sintoma, do mais forte para o mais fraco. */
  frases(ser, s, c) { const l = []; for (const k in c.sintomas) { const v = c.sintomas[k], n = faixa(v, this.B.doenca.nivel); if (n) l.push({ id: k, nivel: n, forca: v, frase: frase(`saude.sint.${k}.${n}`, `${this.sim.tempo.dia}.${k}`) }); } return l.sort((a, b) => b.forca - a.forca); }
  // ---- tosse --------------------------------------------------------------------------------------------------------
  passo(dt) { this.#tossir(this.sim.jogador, dt); const l = this.sim.npcs.lista; for (let i = 0; i < l.length; i++) this.#tossir(l[i], dt); }
  #tossir(ser, dt) {
    if (!ser.vivo || ser.desmaiado) return; const c = this.saude.guardado.get(ser); const v = c?.sintomas.tosse || 0; if (v < 0.12) return; c.tosse -= dt * (0.35 + v * 1.3); if (c.tosse > 0) return; const B = this.B.doenca; c.tosse = this.r.entre(...B.tosse_s); const eu = this.saude.ehJogador(ser);
    const segura = eu && ser.querer.agachar && !ser.dormindo; if (segura) this.sim.corpo.gastar(B.tosse_folego, 0); this.sim.som.emitir({ tipo: 'tosse', x: ser.x, z: ser.z, k: ser.k, fonte: ser, ...(segura || this.filtro(ser) > 0.2 ? { alcance: B.tosse_baixa } : {}) }); if (ser.pose?.acao === 'parado' && ser.vel < 0.3 && !ser.dormindo) { if (ser.fazer) ser.fazer('engasgar', 0.9); else ser.pose = { acao: 'engasgar', t: 0, dur: 0.9 }; } if (segura) this.saude.dizer('segurou_tosse', frase('saude.segurei_tosse', this.sim.tempo.dia), 'medo', 60);
  }
  /** A cada minuto, uma vez só (não por pessoa). */
  relogio(m) { const j = this.sim.jogador, a = this.sim.clima.agora(j.x, j.z), B = this.B.enxurrada; if (a.chuva > B.chuva) this.chuvaMin = Math.min(B.demora_min * 2.2, this.chuvaMin + a.chuva); else this.chuvaMin = Math.max(0, this.chuvaMin - (B.demora_min * 2) / B.escoa_min); if (a.chuva > 0.25) this.ultimaChuvaForte = m; }
  salvar() { return { chuvaMin: this.chuvaMin, chuva: this.ultimaChuvaForte ?? null, repelente: this.repelente, protetor: this.protetor }; }
  carregar(d) { this.chuvaMin = Number(d.chuvaMin) || 0; this.ultimaChuvaForte = Number.isFinite(d.chuva) ? d.chuva : undefined; this.repelente = Number.isFinite(d.repelente) ? d.repelente : null; this.protetor = Number.isFinite(d.protetor) ? d.protetor : null; }
}
const VAZIO = Object.freeze([]);
const GUARDA_AGUA = new Set(['caixa_dagua', 'cisterna', 'tambor', 'fonte']);
const longe = (sim, o) => { const c = sim.mundo.centro(o), j = sim.jogador; return Math.hypot(c.x - j.x, c.z - j.z) > 2.4 || Math.abs((o.k ?? 0) - j.k) > 1; };
