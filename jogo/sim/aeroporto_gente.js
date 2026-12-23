// Os Retidos: quem ficou no aeroporto e mora no quartel dos bombeiros da pista. Jandira manda e carrega o 1187 nas costas; Seu Evaristo ensina a voar; Tarcísio quer ir embora, com ou sem você.
// Ajudam (cartão da torre, aula, pista limpa) a quem ajuda. Maltratados, ou diante de um avião pronto e de um lugar prometido a ninguém, um deles some com a bateria de madrugada.
// A conversa entra por actors/npcs_conversa.js: a opção 'aeroporto' pergunta vale(ser) e chama conversar(conversa, ser).
import { t, temTexto } from '../core/texto.js';
import { BOMBEIROS, PISTA } from '../world/geracao/regioes/aeroporto_traco.js';
const G = 'retidos', DELES = new Set(['jandira', 'evaristo', 'tarcisio']), REMEDIO = ['analgesico', 'antitermico', 'antibiotico', 'vitamina', 'calmante'], ESCONDE = [BOMBEIROS.x + 7, BOMBEIROS.z + 6];
export class Gente {
  constructor(a) { this.a = a; this.sim = a.sim; this.zerar(); }
  /** contou: até onde Jandira contou. deve: ferros que vão tirar da pista. paga: remédio que Evaristo já recebeu. lugar: promessa a Tarcísio ('sim'|'nao'|null). furto: { aviao, carga, achada }. */
  zerar() { this.contou = 0; this.livre = false; this.cartao = false; this.deve = 0; this.pistaDia = -9; this.paga = 0; this.lugar = null; this.furto = null; this.dia = -1; this.lento = 0; this.senha = false; }
  get b() { return this.a.b.gente; }
  get rep() { return this.sim.grupos.rep(G); }
  ligar() { this.sim.eventos.em('aviao:decolou', ({ aviao }) => { if (aviao === this.sim.avioes.meu && this.lugar === 'sim' && !aviao.passageiros.includes('tarcisio') && this.#vivo('tarcisio')) { this.lugar = 'traido'; this.sim.grupos.mudarRep(G, -0.12, 'mentiu'); this.a.diz('deixou_tarcisio', 'medo'); } }); }
  #vivo(id) { const s = this.sim.npcs.porId(id); return s?.vivo ? s : null; }
  vale(s) { return DELES.has(s.id) && s.vivo && s.grupo === G; }
  // ---- conversa ---------------------------------------------------------------------------------------------------
  conversar(c, s) {
    const l = this[`_${s.id}`](c, s).filter(Boolean); c.atual.no = 'escolha'; c.atual.escolhas = [...l.map(([id, motivo, faz, v]) => ({ id: `ae_${id}`, texto: t(`aeroporto.gente.op.${id}`, v), motivo, faz })), { id: 'ae_volta', texto: t('aeroporto.gente.op.volta'), faz: () => {} }]; c.diz(this.#txt(`${s.id}.abre`));
  }
  #txt(c, v) { const n = `aeroporto.gente.${c}`; if (temTexto(n)) return t(n, v); let q = 0; while (temTexto(`${n}.${q + 1}`)) q++; return q ? t(`${n}.${this.a.sorte.inteiro(1, q)}`, v) : ''; }
  #pouca(min) { return this.rep < min ? t('aeroporto.gente.motivo.rep') : null; }
  _jandira(c, s) {
    const { a, b } = this, dia = this.sim.tempo.dia; return [
      this.contou < 3 && ['sexta', this.contou === 2 && this.rep < b.rep_ajuda ? t('aeroporto.gente.motivo.rep') : null, () => { this.contou++; c.diz(this.#txt(`jandira.sexta${this.contou}`)); this.sim.npcs.lembrar(s, 'conversa', { peso: 1 }); if (this.contou === 3) this.sim.grupos.mudarRep(G, 0.04, 'ouviu'); }],
      a.voo.livre && !this.livre && ['livre', null, () => { this.livre = true; this.sim.grupos.mudarRep(G, 0.25, 'libertou'); this.sim.npcs.lembrar(s, 'ajudou', { peso: 1.5 }); c.diz(this.#txt('jandira.livre')); if (!this.cartao) this.#darCartao(); }],
      !this.cartao && ['cartao', this.#pouca(b.rep_ajuda), () => { this.#darCartao(); c.diz(this.#txt('jandira.cartao')); }],
      ['pista', this.#pouca(b.rep_ajuda) || (this.deve > 0 || dia - this.pistaDia < b.pista_dias ? t('aeroporto.gente.motivo.ja_pediu') : this.#comida() < b.pista_comida ? t('aeroporto.gente.motivo.comida', { n: b.pista_comida }) : null), () => { this.#comer(b.pista_comida); this.deve = b.pista_tira; this.pistaDia = dia; this.pistaEm = this.sim.tempo.minutos + 300; c.diz(this.#txt('jandira.pista')); }],
      this.furto && !this.furto.achada && ['furto_lider', null, () => { this.#devolve(); c.diz(this.#txt('jandira.furto')); }],
    ];
  }
  _evaristo(c, s) {
    const { a, b } = this, falta = b.remedios - this.paga, E = a.escola, V = this.sim.avioes; return [
      falta > 0 && ['remedio', this.#remedios().length ? null : t('aeroporto.gente.motivo.remedio'), () => { const i = this.#remedios()[0]; if (!i) return; const q = i.qtd > 1 ? this.sim.itens.separar(i, 1) : (this.sim.itens.tirar(i), i); s.bolsos.itens.push(q); this.paga++; this.sim.npcs.lembrar(s, 'presente', { peso: 1 }); this.sim.grupos.mudarRep(G, 0.06, 'remedio'); c.diz(this.#txt(this.paga >= b.remedios ? 'evaristo.pago' : 'evaristo.falta')); }, { n: falta }],
      ['aula', falta > 0 ? t('aeroporto.gente.motivo.paga') : this.#pouca(b.rep_trai) || E.falta(), () => { c.fechar?.(); this.sim.acoes.comecar({ nome: t('aeroporto.fazendo.aula'), segundos: E.b.aula_s, pose: 'ler', aoFim: () => { if (E.aula()) this.sim.eventos.emitir('fala', { ser: s, texto: this.#txt('evaristo.aula'), dur: 6 }); } }); }],
      falta <= 0 && !this.senha && ['senha', null, () => { this.senha = true; a.cofres.lidos['aeroporto.bilhete.escola'] = 1; c.diz(this.#txt('evaristo.senha', { senha: a.cofres.senha('escola') })); }],
      ['olhar', V.lista.some((v) => !v.quebrado && Math.hypot(v.x - s.x, v.z - s.z) < 700) ? null : t('aeroporto.gente.motivo.sem_aviao'), () => { const v = V.lista.filter((q) => !q.quebrado).sort((p, q) => Math.hypot(p.x - s.x, p.z - s.z) - Math.hypot(q.x - s.x, q.z - s.z))[this.voltaOlha = ((this.voltaOlha ?? -1) + 1) % Math.min(3, V.lista.filter((q) => !q.quebrado).length)]; const ruins = V.modelo(v).pecas.filter((p) => v.pecas[p] < 0.45); for (const p of V.modelo(v).pecas) v.sabe[p] = true; c.diz(this.#txt(ruins.length ? 'evaristo.olhar' : 'evaristo.olhar_bom', { aviao: t(`aviao.lugar.${v.lugar}`), lista: ruins.map((p) => t(`aviao.peca.${p}`)).join(', ') })); }],
    ];
  }
  _tarcisio(c, s) {
    const { b } = this; return [
      ['azul', null, () => c.diz(this.#txt('tarcisio.azul'))],
      this.lugar === null && ['lugar_sim', null, () => { this.lugar = 'sim'; this.sim.npcs.lembrar(s, 'ajudou', { peso: 0.8 }); this.sim.grupos.mudarRep(G, 0.03, 'prometeu'); c.diz(this.#txt('tarcisio.sim')); }],
      this.lugar === null && ['lugar_nao', null, () => { this.lugar = 'nao'; c.diz(this.#txt('tarcisio.nao')); }],
      this.furto && !this.furto.achada && ['furto', s.op.conf < 0.12 && this.sim.habilidades.nivel('conversa') < 3 ? t('aeroporto.gente.motivo.nega') : null, () => { this.#devolve(); c.diz(this.#txt('tarcisio.furto')); }],
      this.lugar === 'sim' && ['pronto', null, () => c.diz(this.#txt(this.sim.avioes.lista.some((v) => v.chave && !v.quebrado) ? 'tarcisio.pronto' : 'tarcisio.espera'))],
    ];
  }
  #darCartao() { this.cartao = true; this.sim.itens.dar(this.sim.itens.criar('cartao_torre', { abre: 'torre_aeroporto', deOnde: t('aeroporto.serve.torre_aeroporto') })); }
  #remedios() { return this.sim.itens.todosDoJogador().filter((i) => REMEDIO.includes(i.tipo)); }
  #comidas() { const I = this.sim.itens; return I.todosDoJogador().filter((i) => I.tem(i, 'comida') && I.frescor(i) > 0.3); }
  #comida() { return this.#comidas().reduce((n, i) => n + (i.qtd || 1), 0); }
  #comer(n) { for (const i of this.#comidas()) { if (n <= 0) return; const q = Math.min(n, i.qtd || 1), p = (i.qtd || 1) > q ? this.sim.itens.separar(i, q) : (this.sim.itens.tirar(i), i); n -= q; this.sim.grupos.porItem(G, p); } }
  // ---- o que fazem quando ninguém olha ----------------------------------------------------------------------------
  /** A bateria aparece onde ele escondeu. */
  #devolve() { if (!this.furto || this.furto.achada) return; this.furto.achada = true; const [ex, ez] = ESCONDE; for (const o of this.sim.mundo.objetosPerto(ex, ez, 4, 0)) if (o.item && o.item.id === this.furto.item) this.sim.mundo.tirar(o); this.sim.itens.dar(this.sim.itens.criar('bateria_aviao', { carga: this.furto.carga, cond: 0.8 })); this.sim.grupos.mudarRep(G, 0.02, 'devolveu'); }
  /** De madrugada, longe dos olhos: a bateria do avião mais pronto vai parar debaixo de uma cama do quartel. */
  #furtar() {
    const { sim, b } = this, j = sim.jogador, tenta = this.lugar === 'traido' || this.lugar === 'nao' || this.rep <= b.rep_trai; if (this.furto || !tenta || !this.#vivo('tarcisio') || sim.tempo.dia < b.furto_dia) return; const v = sim.avioes.lista.find((q) => !q.quebrado && q.solo && !q.quem && q.x > 884 && q.x < 1110 && q.z > 4400 && q.z < 5620 && q.pecas.bateria > 0.4 && Object.values(q.pecas).filter((p) => p > 0.45).length >= Math.min(b.furto_pecas, Object.keys(q.pecas).length)); if (!v || Math.hypot(v.x - j.x, v.z - j.z) < 45 && !j.dormindo) return;
    this.furto = { aviao: v.id, carga: v.carga, achada: false }; v.pecas.bateria = 0; v.carga = 0; delete v.sabe.bateria; const p = sim.acontecimentos.palco; if (sim.mundo.pronto(v.x, v.z)) p.bilhete('aeroporto.bilhete.furto', Math.floor(v.x + 2), Math.floor(v.z + 2), 0); else this.furto.papel = [Math.floor(v.x + 2), Math.floor(v.z + 2)];
  }
  passo(dt) {
    if ((this.lento -= dt) > 0) return; this.lento = 1.5; const { sim } = this, p = sim.acontecimentos.palco, f = this.furto; if (f?.papel && sim.mundo.pronto(...f.papel)) { p.bilhete('aeroporto.bilhete.furto', ...f.papel, 0); f.papel = null; }
    if (f && !f.achada && !f.posta && sim.mundo.pronto(...ESCONDE)) { const it = p.item('bateria_aviao', ...ESCONDE, 0, { carga: f.carga, cond: 0.8 }); f.posta = true; if (it) f.item = it.id; } if (f?.item && !f.achada && sim.itens.todosDoJogador().some((i) => i.id === f.item)) f.achada = true;
    if (this.deve > 0 && sim.tempo.minutos >= (this.pistaEm || 0)) for (const o of sim.mundo.objetosPerto(sim.jogador.x, sim.jogador.z, 110, 0)) { if (!o.pista || o.x < PISTA.x0 - 1 || o.x > PISTA.x1 + 1 || !p.escondido(o.x, o.z, 0, 30)) continue; sim.mundo.tirar(o); if (--this.deve <= 0) break; }
  }
  minuto() { const T = this.sim.tempo; if (T.hora >= 2 && T.hora < 5 && this.dia !== T.dia) { this.dia = T.dia; this.#furtar(); } }
  salvar() { const { contou, livre, cartao, deve, pistaDia, pistaEm, paga, lugar, furto, dia, senha } = this; return { contou, livre, cartao, deve, pistaDia, pistaEm, paga, lugar, furto, dia, senha }; }
  carregar(d) {
    this.zerar(); if (!d || typeof d !== 'object') return; for (const c of ['contou', 'deve', 'pistaDia', 'pistaEm', 'paga', 'dia']) if (Number.isFinite(d[c])) this[c] = d[c]; for (const c of ['livre', 'cartao', 'senha']) this[c] = d[c] === true; if (['sim', 'nao', 'traido'].includes(d.lugar)) this.lugar = d.lugar;
    const f = d.furto; if (f && typeof f.aviao === 'string') this.furto = { aviao: f.aviao, carga: Number.isFinite(f.carga) ? Math.min(1, Math.max(0, f.carga)) : 0.2, achada: f.achada === true, posta: f.posta === true, item: f.item, papel: Array.isArray(f.papel) && f.papel.every(Number.isFinite) && f.papel.length === 2 ? f.papel : null };
  }
}
