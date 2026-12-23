// O homem do leito 14: o primeiro doente tinha nome, mulher e roça. Quem segue os papéis até a casa dele escolhe o que fazer com o que achou.
// A resposta verdadeira está em docs/HISTORIA.md. No jogo ninguém a conta inteira: cada um sabe um pedaço.
// Comandos: FalarDoLeito { item, modo: 'nome'|'lugar' }, FecharLeito { obj } (a porta da casa). Enterrar o Amâncio também encerra.
// Estado (objetivos.d.leito): escolha '' | 'nome' | 'lugar' | 'fechou' | 'terra'; calou: dia em que o silêncio virou a escolha.
import { t, temTexto } from '../core/texto.js';
import { variacao, fixo } from './historia_cena.js';
import { perto, contar, gastarTipo } from './infra_base.js';

export const LEITO = () => ({ pistas: {}, montado: false, achou: 0, nome: 0, escolha: '', morto: 0, luzinete: 0, calou: 0, porta: '', falou: {}, x: 0, z: 0, fim: 0 });
const DIA = 1440, SAL = 2, CALA_EM = 12, SABEM = ['anselmo', 'bene', 'tereza', 'zuleide'];
/** O que cada escolha põe a andar: [dias depois, acontecimento, dados]. */
const ECOS = {
  nome: [[0.6, 'leito_ar', { estacao: 'reparticao', n: 0 }], [1.5, 'leito_ar', { estacao: 'vigilia', n: 0 }], [1.5, 'leito_rep', { grupo: 'turno_da_noite', quanto: 0.14 }], [1.5, 'leito_rep', { grupo: 'reparticao', quanto: -0.14 }], [4, 'leito_carta', { n: 0 }], [6, 'leito_ar', { estacao: 'turno', n: 0 }]],
  lugar: [[1, 'leito_ar', { estacao: 'aberta', n: 0 }], [2, 'leito_fogo', {}], [2.5, 'leito_ar', { estacao: 'comboio', n: 0 }], [2.5, 'leito_rep', { grupo: 'vereda', quanto: -0.3 }], [5, 'leito_carta', { n: 0 }], [8, 'leito_ar', { estacao: 'vigilia', n: 0 }]],
  fechou: [[2, 'leito_rep', { grupo: 'vereda', quanto: 0.16 }], [3, 'leito_carta', { n: 0, presente: [['mel'], ['mandioca', 3], ['vela', 2]] }], [9, 'leito_ar', { estacao: 'vigilia', n: 0 }]],
  terra: [[2, 'leito_rep', { grupo: 'vereda', quanto: 0.1 }], [3, 'leito_carta', { n: 0 }], [7, 'leito_ar', { estacao: 'vigilia', n: 0 }]],
  calou: [[1, 'leito_abre', {}], [3, 'leito_ar', { estacao: 'comboio', n: 0 }], [7, 'leito_ar', { estacao: 'vigilia', n: 0 }]],
};
const doente = (h) => h.sim.serenados.lista.find((s) => s.vivo && s.era === 'leito') || null;

export class Leito {
  constructor(o) { this.o = o; }
  get sim() { return this.o.sim; } get d() { return this.o.d.leito; } get hoje() { return this.o.hoje; }
  /** Onde a casa está: a de verdade depois de montada, o ponto do sorteio antes disso. */
  lugar() { const l = this.o.def.leito.lugares, i = fixo(this.sim, 'leito').inteiro(0, l.length - 1), D = this.d; return { lugar: i, ...l[i], ...(D.montado ? { x: D.x, z: D.z } : {}) }; }
  posto() { const A = this.o.A; if (this.d.montado || A.cenas.some((c) => c.tipo === 'leito')) return; const l = this.lugar(); A.cena({ tipo: 'leito', x: l.x, z: l.z, firme: true }); }

  ligar() {
    const { sim } = this, c = sim.comandos, e = sim.eventos, radio = (i) => (i?.tipo !== 'radio_comunicador' ? t('historia.motivo.sem_comunicador') : !(sim.radio.carga({ item: i }) > this.o.eq.parou_dias * 0.01) ? t('historia.motivo.sem_pilha') : null), ocupado = () => (sim.acoes.atual ? t('motivo.ocupado') : null);
    e.em('morte', ({ ser }) => { if (ser?.era !== 'leito' || this.d.morto) return; this.d.morto = this.hoje; this.o.palco.frase('historia.obj.leito.matou', 'mundo', null, { sempre: true }); });
    e.em('corpo:enterrado', ({ nome }) => { if (nome === 'Luzinete' && !this.d.luzinete) { this.d.luzinete = this.hoje; this.o.palco.frase('historia.obj.leito.luzinete', 'mundo', null, { sempre: true }); } if (nome === 'Amâncio' && this.d.achou) { this.d.morto ||= this.hoje; if (this.podeEscolher()) this.escolher('terra'); else this.o.palco.frase('historia.obj.leito.terra_depois', 'mundo', null, { sempre: true }); } });
    c.registrar('FalarDoLeito', { validar: (_, { item, modo }) => radio(item) || (!['nome', 'lugar'].includes(modo) || !this.podeEscolher() ? t('historia.motivo.agora_nao') : ocupado()), executar: (_, { item, modo }) => sim.acoes.comecar({ nome: t('historia.acao.transmitindo'), segundos: this.o.eq.transmitir_s, pose: 'falar', som: { tipo: 'conversa', cada: 2 }, aoFim: () => { if (!this.podeEscolher()) return; item.carga = Math.max(0, sim.radio.carga({ item }) - sim.dados['balance/historia'].radio.consumo_transmitir); this.escolher(modo); } }) });
    c.registrar('FecharLeito', { validar: (_, { obj }) => (!this.fechavel(obj) ? t('historia.motivo.agora_nao') : !perto(sim, obj, 2.6) ? t('motivo.longe') : contar(sim, 'sal') < SAL ? t('historia.motivo.sem_sal') : ocupado()), executar: (_, { obj }) => sim.acoes.comecar({ nome: t('historia.acao.leito_fechar'), segundos: 9, pose: 'agachar_mexer', alvo: sim.mundo.centro(obj), som: { tipo: 'agachado', cada: 2 }, aoFim: () => { if (!this.fechavel(obj) || !gastarTipo(sim, 'sal', SAL)) return; sim.mundo.mudar(obj, { aberta: false }); this.escolher('fechou'); } }) });
  }
  podeEscolher() { const D = this.d; return !!(D.achou && D.nome && !D.escolha && !D.calou); }
  fechavel(o) { return !!(o && o.id === this.d.porta && !o.quebrada && !this.d.morto && this.podeEscolher() && this.sim.mundo.objetos.has(o.id)); }

  opcoes(a) {
    if (!this.podeEscolher()) return []; if (a.tipo === 'item' && a.item.tipo === 'radio_comunicador') return ['nome', 'lugar'].map((modo, i) => ({ texto: t(`historia.acao.leito_${modo}`), comando: 'FalarDoLeito', args: { item: a.item, modo }, prioridade: 9 - i }));
    if (a.tipo === 'objeto' && this.fechavel(a.obj)) return [{ texto: t('historia.acao.leito_fechar'), comando: 'FecharLeito', args: { obj: a.obj }, prioridade: 6 }]; return [];
  }
  escolher(modo) {
    const D = this.d, l = this.lugar(), v = { ref: t(l.ref) }; D.escolha = modo; const m = this.sim.tempo.minutos; for (const [dias, acao, d] of ECOS[modo]) this.o.A.marcar(m + dias * DIA, acao, { modo, ...d, ref: v.ref }); this.o.concluir('leito', `historia.obj.leito.fim_${modo}`);
  }
  leu(o) { if (o.leito === 'nome' && !this.d.nome) { this.d.nome = this.hoje; this.o.palco.frase('historia.obj.leito.nome', 'mundo', null, { sempre: true }); this.o.avanca('leito', ''); } }
  chegada(j) { const D = this.d; if (D.montado && !D.achou && Math.abs(j.k) < 1 && Math.hypot(D.x - j.x, D.z - j.z) < this.o.def.leito.alcance) return true; return false; }
  /** Quem viveu um pedaço disso responde uma vez por situação, e só a quem já sabe perguntar. */
  fala(ser) {
    const D = this.d; if (!SABEM.includes(ser.id) || !(Object.keys(D.pistas).length || D.achou)) return null; const est = D.escolha || (D.calou ? 'calou' : D.nome ? 'nome_sabido' : 'antes'), marca = `${ser.id}:${est}`, chave = `historia.leito.fala.${ser.id}.${est}`; if (D.falou[marca] || !temTexto(chave)) return null; D.falou[marca] = this.hoje; return variacao(chave, 0);
  }
  /** Quem acha a casa e não faz nada também decidiu. */
  dia() { const D = this.d; this.posto(); if (!D.achou || D.escolha || D.calou || D.morto || this.hoje - D.achou < CALA_EM) return; D.calou = this.hoje; const m = this.sim.tempo.minutos, ref = t(this.lugar().ref); for (const [dias, acao, d] of ECOS.calou) this.o.A.marcar(m + dias * DIA, acao, { modo: 'calou', ...d, ref }); }
  etapas() { const D = this.d, p = D.pistas; return [1, p[2] || D.achou, p[3] || p[4] || p[5] || D.achou, D.achou, D.nome, D.escolha || D.calou]; }
  texto() { const D = this.d; return D.escolha ? variacao(`historia.obj.leito.fim_${D.escolha}`, 0) : t(`historia.obj.leito.${D.calou ? 'texto_calou' : D.nome ? 'texto_nome' : 'texto'}`); }
  epilogo() { const D = this.d; return D.escolha ? `historia.epilogo.leito_${D.escolha}` : D.calou || D.nome ? 'historia.epilogo.leito_calou' : null; }
}

/** A casa: duas cadeiras de frente uma para a outra, o que ela usou para secar o ar, e as cruzes no quintal. */
export function montarLeito(h, c) {
  const p = h.palco, { sim } = h, D = sim.objetivos.d.leito, meio = (r) => [(r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2], longe = (r) => Math.hypot(meio(r)[0] - c.x, meio(r)[1] - c.z) + (r.estado === 'habitada' ? 400 : r.estado === 'queimada' ? 200 : 0);
  const casas = p.predios(0, 130, (r) => r.tipo === 'casa_sitio' && r.id !== h.casaId() && !h.usado(r.id) && p.escondido(...meio(r), 0, 24), c).sort((a, b) => longe(a) - longe(b));
  for (const pr of casas) {
    const e = p.entradas(pr).find((q) => !q.obj.quebrada), sala = p.comodos(pr, (q) => q.k === 0).sort((a, b) => (b.x1 - b.x0) * (b.z1 - b.z0) - (a.x1 - a.x0) * (a.z1 - a.z0))[0]; if (!e || !sala) continue;
    const livre2 = (x, z) => p.livre(x + 1, z) && p.livre(x + 2, z) && sim.mundo.comodo(x + 2, z, 0)?.id === sala.id, q = p.noComodo(sala, livre2) || p.noComodo(sala); if (!q) continue;
    h.usar(pr.id); const { x, z } = q; Object.assign(D, { montado: true, x: x + 0.5, z: z + 0.5, porta: e.obj.id }); sim.mundo.mudar(e.obj, { aberta: false, trancada: false });
    const pulseira = p.itens([['documento', 1, { apelido: t('historia.item.pulseira'), papel: { nome: t('historia.item.pulseira') } }]]);
    if (sim.opcoes.populacao === 0) p.porPerto('corpo', x, z, 0, 0, { nome: 'Amâncio', estado: 'seco', sangue: 0, itens: pulseira }); else sim.serenados.criar({ tipo: 'ressecado', nome: 'Amâncio', era: 'leito', traje: 'roca', x: x + 0.5, z: z + 0.5, k: 0, estado: 'dormente', umid: 0.08, itens: pulseira });
    p.porPerto('cadeira', x + 2, z, 0, 3, {}, 2); p.porPerto('corpo', x + 2, z + 1, 0, 0, { nome: 'Luzinete', estado: 'seco', sangue: 0, itens: p.itens([['foto_familia'], ['terco']]) }); p.bilhete('historia.cena.leito.3', x + 1, z + 1, 0, { n: 0, pista: 'leito' }); p.bilhete('historia.cena.leito.2', x + 1, z, 0, { n: 0, pista: 'leito', leito: 'nome' });
    for (let i = 0; i < 2; i++) { const s = p.noComodo(sala); if (s) p.por('silica', s.x, s.z, 0, 0, { leito: true }); } p.porPerto('cinzas', x - 1, z + 1, 0, 0, {}, 2); p.porPerto('balde_goteira', x + 3, z - 1, 0, 0, {}, 2);
    const outro = p.comodos(pr, (r) => r.k === 0 && r.id !== sala.id).map((r) => p.noComodo(r)).find(Boolean) || q; p.bilhete('historia.cena.leito.1', outro.x, outro.z, 0, { n: 0, pista: 'leito' });
    // quintal: quatro covas fechadas, a aberta que ela deixou para si, e o que ele escreveu antes de adoecer
    const f = p.ponto(4, 22, (a, b) => { for (let i = 0; i < 5; i++) for (const k of [-1, 0, 1]) if (!p.livre(a + i * 2, b + k) || sim.mundo.predio(a + i * 2, b + k, 0)) return false; return true; }, { centro: { x: e.fora.x, z: e.fora.z }, tentativas: 160, escondido: false });
    if (f) { const a = Math.floor(f.x), b = Math.floor(f.z); for (let i = 0; i < 4; i++) { p.por('cova', a + i * 2, b, 0, 0, { nome: '' }); p.por('cruz_madeira', a + i * 2, b - 1, 0, 0); } p.por('cova', a + 8, b, 0, 0, { aberta: true }); p.item('pa', a + 9, b, 0, { cond: 0.5 }); p.bilhete('historia.cena.leito.4', a + 2, b + 2, 0, { n: 0, pista: 'leito' }); h.vigiar({ frase: 'historia.obj.leito.quintal', x: a + 4, z: b, k: 0, r: 7 }); }
    return true;
  } return false;
}

const daqui = (h, d) => h.sim.objetivos.d.leito;
export const DEPOIS_LEITO = {
  /** Alguém fala disso no ar. Estação calada não fala: o assunto morre com ela. */
  leito_ar(h, d) { const R = h.sim.radio, m = h.sim.tempo.minutos, chave = `historia.leito.ar.${d.modo}.${d.estacao}`; if (R.viva(d.estacao) && temTexto(chave)) R.agendar({ estacao: d.estacao, texto: variacao(chave, d.n || 0, { ref: d.ref || '' }), ini: m, fim: m + 2 * DIA, marca: `leito:${d.modo}` }); return true; },
  leito_rep(h, d) { h.sim.grupos.mudarRep(d.grupo, d.quanto, 'leito'); return true; },
  /** Papel por baixo da porta de casa. Sem casa, espera até haver uma. */
  leito_carta(h, d) {
    const p = h.palco, casa = p.casa(), e = casa && p.entradas(casa)[0]; if (!e) return false; const q = e.fora; if (!p.escondido(q.x + 0.5, q.z + 0.5, q.k, 3)) return false;
    p.bilhete(`historia.leito.carta.${d.modo}`, q.x, q.z, q.k, { n: d.n || 0, pista: 'leito' }); if (Array.isArray(d.presente)) p.porPerto('caixa_papelao', q.x, q.z, q.k, 0, { itens: p.itens(d.presente.map(([tipo, n]) => (n ? [tipo, n] : [tipo]))) }, 2); return true;
  },
  /** Foram lá. Só acontece com o lugar carregado e ninguém olhando; quem chegar depois acha feito. */
  leito_fogo(h, d) {
    const p = h.palco, m = h.sim.mundo, D = daqui(h, d); if (!D.montado) return true; if (!m.pronto(D.x, D.z) || !p.escondido(D.x, D.z, 0, 40)) return false; const pr = m.predio(D.x, D.z, 0), s = doente(h); if (s) h.sim.serenados.tirar(s); D.morto ||= h.sim.tempo.dia;
    const porta = m.objetos.get(D.porta); if (porta) m.mudar(porta, { quebrada: true, aberta: true }); if (pr) for (const o of p.objetosDo(pr, (q) => ['bilhete', 'cadeira', 'silica', 'mesa', 'colchao', 'corpo'].includes(q.tipo))) { const { x, z, k } = o; m.tirar(o); p.por('cinzas', x, z, k); }
    for (const o of m.objetosPerto(D.x, D.z, 40, 0).filter((q) => q.tipo === 'cruz_madeira')) m.tirar(o); p.espalhar([['vidro_quebrado', 3], ['lixo_solto', 3], ['cinzas', 4]], D.x, D.z, 0, 9); p.bilhete('historia.cena.leito.fogo', D.x - 1, D.z + 1, 0, { n: 0, pista: 'leito' }); h.vigiar({ frase: 'historia.obj.leito.fogo', x: D.x, z: D.z, k: 0, r: 9 }); return true;
  },
  /** O sal empedrou e ninguém trocou. A porta abre, o ar entra, e o resto é a umidade que faz. */
  leito_abre(h, d) {
    const p = h.palco, m = h.sim.mundo, D = daqui(h, d); if (!D.montado) return true; if (!m.pronto(D.x, D.z) || !p.escondido(D.x, D.z, 0, 30)) return false; for (const o of m.objetosPerto(D.x, D.z, 14, 0).filter((q) => q.leito)) m.tirar(o); const porta = m.objetos.get(D.porta); if (porta) m.mudar(porta, { aberta: true, trancada: false });
    const s = doente(h); if (s) { s.umid = Math.max(s.umid, 0.6); h.vigiar({ frase: 'historia.obj.leito.saiu', x: D.x, z: D.z, k: 0, r: 6 }); } return true;
  },
};
