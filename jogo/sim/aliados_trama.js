// O outro lado da companhia: quem quer o que é seu avisa sem querer. Sinais primeiro, traição depois, e nunca sem os sinais.
// s.trama = { feitos: [{ id, em }], limite, prox, hora (null = não trai), h (história contada), pego, vigiado }; s.motivo = por que faria isso.
import { giro, anguloPara } from '../core/contas.js';
import { t, frases } from '../core/texto.js';
import { tirarDaLista } from '../actors/npcs_corpo.js';

const DIA = 1440, MOTIVOS = ['divida', 'fome', 'medo'], SINAIS = { firme: ['pergunta', 'mochila', 'some'], interesseiro: ['pergunta', 'mochila', 'historia', 'some'], falso: ['pergunta', 'mochila', 'historia', 'some', 'luz'] };
const doRadio = (h) => h >= 19 || h < 5;
export class Trama {
  constructor(a) { this.a = a; this.sim = a.sim; }
  zerar() { /** Quem traiu e ainda anda por aí: [{ ser, volta }] */ this.sumidos = []; }
  get B() { return this.a.B.trama; }
  get r() { return this.a.r; }
  get n() { return this.sim.npcs; }
  /** Começa a contar. Até gente firme dá um sinal torto às vezes: quem acusa sem prova magoa um inocente. */
  comecar(s, folga = 0) {
    const i = this.a.indole(s), T = this.B[i], r = this.r, m = this.a.agora; if (s.trama || !T || !r.chance(T.chance)) return; s.motivo ||= r.um(MOTIVOS);
    s.trama = { feitos: [], limite: r.inteiro(...T.sinais), prox: Math.round(m + folga * DIA + r.entre(...T.primeiro_h) * 60), hora: i === 'firme' ? null : Math.round(m + folga * DIA + r.entre(...T.dias) * DIA) };
  }
  anotar(s, id) { if (s.trama.feitos.some((f) => f.id === id)) return; s.trama.feitos.push({ id, em: this.a.agora }); this.n.registrar('sinal', { quem: s.id, sinal: id }); this.sim.cronica.registrar(t(`aliados.cronica.sinal.${id}`, { nome: s.apelido }), 0.2, { tipo: 'gente', ser: s.id }); }

  // ---- de cinco em cinco minutos, para cada um da turma -----------------------------------------------------------------------------------
  minuto(s, m) {
    if (s.teste && m >= s.teste.ate) this.#provar(s, m); const T = s.trama; if (!T || !s.vivo) return;
    if (T.feitos.length < T.limite && m >= T.prox) { if (this.#sinal(s)) T.prox = Math.round(m + this.r.entre(...this.B.entre_h) * 60); else T.prox = m + 15; return; }
    if (T.hora !== null && m >= T.hora && T.feitos.length >= this.B.minimo && !s.mordida && !s.viagem) this.#trair(s, m);
  }
  #sinal(s) { const feitos = new Set(s.trama.feitos.map((f) => f.id)); for (const id of this.r.embaralhar(SINAIS[this.a.indole(s)].filter((q) => !feitos.has(q)))) if (this[`_${id}`](s)) { this.anotar(s, id); return true; } return false; }
  _pergunta(s) { if (!this.a.perto(s, this.B.perto_m) || !this.a.calma(s)) return false; this.a.diz(s, 'aliados.sinal.pergunta'); return true; }
  /** Só quando você está de costas; o que você vê é ele virando o rosto. */
  _mochila(s) { const j = this.sim.jogador; if (!this.a.perto(s, 4.5) || !this.a.calma(s) || Math.abs(giro(j.ang, anguloPara(s.x - j.x, s.z - j.z))) < this.B.costas) return false; s.ia.olha = anguloPara(j.x - s.x, j.z - s.z); s.pose = { acao: 'mexer', t: 0, dur: 1.4 }; this.a.pensar('aliados.sinal.mochila', { nome: s.apelido }, 'medo'); return true; }
  /** Conta uma vida hoje e outra depois. */
  _historia(s) { if (!this.a.perto(s, this.B.perto_m) || !this.a.calma(s)) return false; const T = s.trama, l = frases('aliados.historia.antes'), d = frases('aliados.historia.depois'); if (T.h === undefined) { T.h = this.r.inteiro(0, Math.min(l.length, d.length) - 1); this.n.fala.dizer(s, l[T.h]); T.prox = this.a.agora + 60; T.hEm = this.a.agora; return false; } if (this.a.agora - T.hEm < 240) return false; this.n.fala.dizer(s, d[T.h] ?? d[0]); this.contradiz = { ser: s.id, em: this.sim.segundos + 4 }; return true; }
  /** Dormindo, você só acha o rastro: a cama vazia de madrugada e o barro que entrou. */
  _some(s) { const h = (this.a.agora % DIA) / 60, j = this.sim.jogador; if (!j.dormindo || h > 5) return false; const nome = s.apelido; this.n.contar(() => this.a.pensar('aliados.sinal.some', { nome })); const p = this.sim.acontecimentos.palco, pr = p?.casa?.(), e = pr && p.entradas(pr)[0]; if (e) p.pegadas(e.fora.x + (e.fora.x - e.dentro.x) * 9, e.fora.z + (e.fora.z - e.dentro.z) * 9, e.fora.x, e.fora.z, e.fora.k); return true; }
  _luz(s) { if (!doRadio((this.a.agora % DIA) / 60) || !this.a.perto(s, 22) || !this.a.calma(s)) return false; s.pose = { acao: 'mexer', t: 0, dur: 2 }; this.a.pensar('aliados.sinal.luz', { nome: s.apelido }, 'medo'); return true; }
  /** Outra pessoa conhece a peça e conta, se você perguntar o que há de novo. */
  denuncia(quem) { for (const s of this.n.comunidade.turma()) { if (s === quem || !s.trama || this.a.indole(s) === 'firme' || s.trama.feitos.some((f) => f.id === 'conhecido') || !this.r.chance(this.B.denuncia)) continue; this.anotar(s, 'conhecido'); return t(`aliados.sinal.conhecido.${this.r.inteiro(0, 2)}`, { nome: s.apelido }); } return null; }
  passo() { const c = this.contradiz; if (c && this.sim.segundos > c.em) { this.contradiz = null; const s = this.n.porId(c.ser); if (s?.ia) this.a.pensar('aliados.sinal.historia', { nome: s.apelido }); } for (const v of this.sumidos) { const s = v.la && this.n.porId(v.ser); if (s?.ia && !v.vi && this.a.perto(s, 11) && this.n.ve(this.sim.jogador, s)) { v.vi = true; this.a.pensar('aliados.traidor.vi', { nome: s.apelido }, 'medo'); } } }

  // ---- testar com pouca coisa ---------------------------------------------------------------------------------------------------------------------
  /** Coisa pequena para deixar com ela: comida barata ou o que valer pouco. */
  isca() { const n = this.n, E = this.sim.escambo, l = n.assalto.valiosos().filter((i) => !i.lembranca && E.valor(i) > 0.4).sort((a, b) => E.valor(a) - E.valor(b)); return l.find((i) => n.vida.comestivel(i)) || l[0] || null; }
  testar(s) { const i = this.isca(); if (!i) return null; const { sim } = this, u = i.qtd > 1 ? sim.itens.separar(i, 1) : (sim.itens.tirar(i), i); u.meu = true; s.bolsos.itens.push(u); s.teste = { item: u.id, nome: sim.itens.nome(u).toLowerCase(), ate: Math.round(this.a.agora + this.r.entre(...this.a.B.teste.horas) * 60) }; return s.teste; }
  #provar(s, m) {
    const C = this.a.B.teste, q = s.teste; if (!this.a.perto(s, 12) || !this.a.calma(s)) { q.ate = m + 10; return; } s.teste = null; const i = s.bolsos.itens.find((x) => x.id === q.item), some = !i || this.r.chance(C.falha[this.a.indole(s)]); if (i) s.bolsos.itens.splice(s.bolsos.itens.indexOf(i), 1);
    if (some) { this.a.diz(s, i ? 'aliados.teste.some' : 'aliados.teste.gastou', { item: q.nome }); if (i) { s.trama ||= { feitos: [], limite: 2, prox: m + 600, hora: this.a.indole(s) === 'firme' ? null : m + 2 * DIA }; this.anotar(s, 'teste'); } return; }
    delete i.meu; this.sim.itens.dar(i); this.a.diz(s, 'aliados.teste.devolve', { item: q.nome }); s.provado = m; s.op.conf = Math.min(1, s.op.conf + C.passou_conf); if (this.a.indole(s) === 'firme') s.trama = null; else if (s.trama?.hora) s.trama.hora += C.respiro_dias * DIA;
  }

  // ---- trair -----------------------------------------------------------------------------------------------------------------------------------------------
  #trair(s, m) {
    const j = this.sim.jogador, n = this.n, b = n.base, falso = this.a.indole(s) === 'falso'; if (!j.vivo || j.veiculo) return; if (j.dormindo) { const h = (m % DIA) / 60; if (h > 4.5 && h < 22) return; const outro = n.lista.some((o) => o !== s && o.tarefa?.id === 'vigiar' && !o.dormindo && o.segue); return (s.trama.vigiado || 0) > m || (outro && n.tarefa.vigia(j.x, j.z, j.k) > this.B.vigia_basta) ? this.#flagrante(s, m) : this.furtar(s, m); }
    if (!this.a.calma(s) || !this.a.perto(s, 12)) return; if (!falso) { if (!n.conversar.motivo(s) && n.assalto.valiosos().length >= 3 && !s.trama.exigiu) { s.trama.exigiu = true; n.conversar.abrir(s); if (n.conversar.com(s)) this.a.papo.exigir(n.conversar, s); } return; }
    if (this.sim.mundo.comodo(j.x, j.z, j.k) || (b && Math.hypot(b.x - j.x, b.z - j.z) < this.B.longe_m)) return; this.emboscar(s);
  }
  #flagrante(s, m) { const nome = s.apelido; s.trama.pego = true; s.trama.hora = m + 2 * DIA; s.estresse = Math.min(1, s.estresse + 0.2); this.anotar(s, 'pego'); this.n.contar(() => this.a.pensar('aliados.flagrante', { nome }, 'medo')); }
  /** O que ele alcança: a despensa e, se você dorme ao lado, a sua mochila. */
  #aoAlcance(s) {
    const { sim } = this, E = sim.escambo, b = this.n.base, l = []; if (b && sim.mundo.pronto(b.x, b.z)) for (const o of sim.mundo.objetosPerto(b.x, b.z, 18)) if (o.itens?.length && sim.dados.moveis[o.tipo].recipiente && !o.trancada && !this.n.lugares.marca(o, 'cadaver')) for (const i of o.itens) if (!i.itens?.length) l.push([E.valor(i) * i.qtd, i, o]);
    if (s.segue && s.ia && this.a.perto(s, 25)) for (const i of this.n.assalto.valiosos()) l.push([E.valor(i) * i.qtd, i, null]); return l.sort((x, y) => y[0] - x[0]);
  }
  furtar(s, m) {
    const { sim, n } = this, falso = this.a.indole(s) === 'falso', foi = this.#aoAlcance(s).slice(0, this.B.leva[falso ? 'falso' : 'interesseiro']).map(([, i, o]) => { if (o) { tirarDaLista(sim, o.itens, i, i.qtd); sim.mundo.mudar(o, { itens: o.itens }); } else sim.itens.tirar(i); return i; }); s.bolsos.itens.push(...foi); const nomes = foi.map((i) => sim.itens.nome(i).toLowerCase()).slice(0, 4).join(', '), nome = s.apelido;
    this.#marcar(s, m, foi); if (falso) { const p = sim.acontecimentos.palco, pr = p?.casa?.(), e = pr && p.entradas(pr)[0]; if (e && !e.obj.quebrada && !e.obj.tabuas) sim.mundo.mudar(e.obj, { aberta: true, trancada: false }); } n.comunidade.desligar(s); if (s.ia) n.longe.sair(s); s.papel = null; this.longe(s);
    n.contar(() => { this.a.avisar(foi.length ? 'aliados.aviso.furtou' : 'aliados.aviso.fugiu', { nome, itens: nomes }, 'ruim'); this.a.pensar(falso ? 'aliados.trai.porta_aberta' : 'aliados.trai.de_noite', { nome }, 'medo'); });
  }
  /** Some no mundo: passa a viver longe daqui, até a estrada juntar os dois de novo. */
  longe(s) { const g = s.grupo && this.sim.grupos.porId(s.grupo), j = this.sim.jogador, a = this.r.entre(0, 6.283), d = this.B.longe_vive_m; s.lar = g ? { x: Math.round(g.x), z: Math.round(g.z), k: 0 } : { x: Math.round(j.x + Math.sin(a) * d), z: Math.round(j.z + Math.cos(a) * d), k: 0 }; s.x = s.xa = s.lar.x; s.z = s.za = s.lar.z; s.k = 0; }
  /** Leva você para onde os outros esperam. */
  emboscar(s) { const c = this.a.bando(this.r.inteiro(...this.B.comparsas), { com: s }); if (!c) return false; this.n.comunidade.desligar(s); s.grupo = null; this.#marcar(s, this.a.agora, []); if (s.papel?.caso !== c.id) s.papel = { tipo: 'hostil', caso: c.id, fase: 'ronda' }; if (s.ia) s.ia.meta = null; this.n.assalto.fase(c, 'exige'); this.a.diz(s, 'aliados.trai.emboscada', { nome: this.sim.jogador.apelido || '' }, { alto: true }); this.sim.eventos.emitir('ameaca', { quem: s, dist: 5 }); return true; }
  #marcar(s, m, itens) { s.trama = null; s.teste = null; s.combinado = null; s.traiu = m; if (itens.length) s.roubou = { itens, em: m, resolvido: false }; this.sumidos = this.sumidos.filter((v) => v.ser !== s.id); this.sumidos.push({ ser: s.id, volta: Math.round(m + this.r.entre(...this.B.volta_dias) * DIA) }); if (this.sumidos.length > 8) this.sumidos.shift(); this.n.registrar('traiu', { quem: s.id, motivo: s.motivo }, 0.4); this.sim.cronica.registrar(t('aliados.cronica.traiu', { nome: s.apelido }), 0.7, { tipo: 'gente', ser: s.id }); this.sim.mente.abalar({ solidao: 0.15, tristeza: 0.12, estresse: 0.1, motivo: t('aliados.motivo_mente.traiu', { nome: s.apelido }) }); }
  /** O traidor reaparece dias depois, na estrada e em situação pior. Dá para cobrar, perdoar ou virar as costas. */
  andar(m) {
    const { sim, n } = this, j = sim.jogador; for (let i = this.sumidos.length - 1; i >= 0; i--) { const v = this.sumidos[i], s = n.porId(v.ser); if (!s?.vivo || !s.traiu || s.segue || m - v.volta > 20 * DIA) { this.sumidos.splice(i, 1); continue; } if (v.la) { if (!s.ia) { v.la = v.vi = false; v.volta = m + DIA; } continue; } if (s.ia) { v.la = true; continue; } const h = (m % DIA) / 60;
      if (m < v.volta || h < 6 || h > 20 || n.encontros.atual || j.dormindo || j.veiculo || !j.vivo || sim.mundo.comodo(j.x, j.z, j.k)) continue; const p = n.encontros.ponto(22, 46); if (!p || !this.a.porEmCena(s, p)) { v.volta = m + 30; continue; } v.la = true; s.inimigo = null; s.nec.fome = Math.max(s.nec.fome, 0.85); if (this.r.chance(0.5)) n.machucar(s, { partes: ['braco_e', 'perna_d'], gravidade: 0.35, seco: true }); s.papel = { tipo: 'espera', x: s.x, z: s.z, k: s.k, ate: m + 300, sentado: true, chamou: true, depois: { tipo: 'passagem', x: Math.round(s.x + 60), z: Math.round(s.z), some: false, casa: true } }; return; }
  }
}
