// Internet de casa. A do ar caiu na primeira semana; a do fio dura enquanto a central do bairro tiver quem a alimente, e umas poucas casas têm antena própria.
// Quem entra na rede recebe o que anda pelo grupo da rua: previsão do ar, onde estão os serenados, lugares úteis e o relógio do satélite acertado.
import { mistura, Sorteio } from '../core/sementes.js';
import { t, frases } from '../core/texto.js';
export class Rede {
  constructor(celular) { this.c = celular; this.sim = celular.sim; this.b = celular.b.rede; this.zerar(); }
  zerar() { /** Casas cuja senha já se sabe */ this.senhas = {}; /** Última vez que cada casa entregou notícia: id → minuto */ this.leu = {}; this.ligadaEm = null; this.certo = -1e9; this.ver = null; this.vista = 0; }
  ligar() {
    const { sim, c } = this;
    sim.comandos.registrar('EntrarNaRede', { validar: (_, a) => { const i = c.de(a), p = this.#aqui(); return c.nega(i) || (i.pifou ? t('celular.motivo.molhado') : i.carga <= 0 ? t('celular.motivo.sem_carga') : !p || !this.temFio(p) ? t('celular.motivo.sem_internet') : !this.viva(p) ? t('celular.motivo.internet_morta') : this.ligadaEm === p.id ? t('celular.motivo.ja_na_rede') : sim.acoes.atual ? t('motivo.ocupado') : null); },
      executar: (_, a) => { const p = this.#aqui(), entra = () => { this.senhas[p.id] = true; if (this.#aqui()?.id !== p.id || !this.viva(p)) return; if (!c.ligado) c.acender(c.de(a)); this.ligadaEm = p.id; this.#receber(p); }; if (this.sei(p)) return entra(); sim.acoes.comecar({ nome: t('celular.fazendo.senha'), segundos: this.b.senha_s, pose: 'mexer', aoFim: entra }); } });
  }
  /** A senha da própria casa a pessoa sabe. */
  sei(p) { return !!this.senhas[p.id] || this.sim.inicio?.casa?.id === p.id; }
  #aqui() { const j = this.sim.jogador; return this.sim.mundo.predio(j.x, j.z, j.k); }
  /** 'fio', 'antena' ou null. Fixo por casa. */
  temFio(p) { const s = new Sorteio(mistura(this.sim.semente, 'internet', p.id)), C = this.b.casas, de = C[p.tipo] ?? (/^(casa_|sobrado|bloco_|predio_)/.test(p.tipo) ? C.casa : 0); if (!s.chance(de)) return null; return s.chance(this.b.antena) ? 'antena' : 'fio'; }
  /** Dia em que a central deste pedaço da cidade para. */
  acaba(x, z) { const m = this.b.bairro_m, s = new Sorteio(mistura(this.sim.semente, 'central', Math.floor(x / m), Math.floor(z / m))); return s.inteiro(...this.b.dura_d); }
  viva(p) { const f = this.temFio(p); if (!f) return false; const x = (p.x0 + p.x1) / 2, z = (p.z0 + p.z1) / 2; if (f === 'fio' && this.sim.tempo.dia > this.acaba(x, z)) return false; const j = this.sim.jogador; return this.#aqui()?.id === p.id ? this.sim.energia.temEnergia(j.x, j.z, j.k) : this.sim.energia.temEnergia(x, z, 0); }
  /** O que a barra de cima mostra: 'rede' (ligado), 'perto' (dá para entrar aqui) ou null. */
  estado() { return this.ver; }
  opcoes(i) { const p = this.#aqui(); return p && this.ligadaEm !== p.id && this.viva(p) ? [{ texto: t(this.sei(p) ? 'celular.acao.rede' : 'celular.acao.senha'), comando: 'EntrarNaRede', args: { item: i }, prioridade: 8 }] : []; }
  /** Chamado duas vezes por segundo com a tela acesa. */
  passo() {
    const p = this.#aqui(); if (this.ligadaEm && (p?.id !== this.ligadaEm || !this.viva(p))) { const caiu = p?.id === this.ligadaEm; this.ligadaEm = null; if (caiu) this.c.diz('celular.frase.rede_caiu'); }
    const antes = this.ver; this.ver = this.ligadaEm ? 'rede' : p && this.viva(p) ? 'perto' : null; if (this.ver === 'perto' && antes === null && this.sim.segundos - this.vista > 90) { this.vista = this.sim.segundos; this.c.diz(this.sei(p) ? 'celular.frase.rede_sei' : 'celular.frase.rede_perto'); }
  }
  /** Rede ligada acerta o relógio do satélite por uns dias. */
  margem(m) { const d = (this.sim.tempo.minutos - this.certo) / 1440; return d < this.b.acerta_d ? m * (0.45 + 0.55 * (d / this.b.acerta_d)) : m; }
  #receber(p) {
    const { sim, b } = this, agora = sim.tempo.minutos; this.certo = agora; if (agora - (this.leu.tudo ?? -1e9) < b.cada_h * 60) return void this.c.diz('celular.frase.nada_novo'); this.leu.tudo = agora;
    const s = sim.sementes.para('celular'), l = [], j = sim.jogador; const prev = sim.clima.previsao(j.x, j.z); if (Array.isArray(prev)) for (const q of prev.slice(0, 2)) if (q.texto) l.push(t('celular.rede.ceu', { texto: q.texto }));
    const onde = this.#maisCheio(j); if (onde) l.push(t(`celular.rede.${onde.n > 12 ? 'cheio' : 'alguns'}`, { lado: t(`celular.lado.${onde.lado}`), n: onde.n })); else l.push(t('celular.rede.vazio'));
    const novos = this.#lugares(j, s); if (novos.length) l.push(t('celular.rede.lugares', { lista: novos.join(', ') })); const g = frases('celular.rede.grupo'); if (g.length) l.push(s.um(g));
    sim.mapa.anotar({ texto: t('celular.rede.nota', { texto: l.join('\n') }), tipo: 'pista', x: j.x, z: j.z, k: 0, marca: `rede:${p.id}:${sim.tempo.dia}` }); this.ultimas = l; sim.eventos.emitir('celular:rede', { predio: p.id, l, lugares: novos.length }); sim.mente?.abalar?.({ solidao: -b.alivia, motivo: t('celular.rede.causa') }); if (!this.c.meu()?.mudo) this.c.som('aviso_celular');
  }
  /** Para que lado há mais serenados, a até tantos metros. */
  #maisCheio(j) { const n = { norte: 0, sul: 0, leste: 0, oeste: 0 }; for (const s of this.sim.serenados.lista) { if (!s.vivo) continue; const dx = s.x - j.x, dz = s.z - j.z, d = Math.hypot(dx, dz); if (d < 12 || d > this.b.olha_m) continue; n[Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 'leste' : 'oeste') : dz > 0 ? 'sul' : 'norte']++; } let m = null; for (const k in n) if (n[k] >= 3 && (!m || n[k] > m.n)) m = { lado: k, n: n[k] }; return m; }
  /** Marca no mapa até três lugares úteis que ainda não estavam nele. */
  #lugares(j, s) { const l = []; for (const q of this.sim.mundo.setores.values()) for (const p of q.predios) { if (!this.b.uteis.includes(p.tipo) || this.sim.mapa.fichas.has(p.id)) continue; const x = (p.x0 + p.x1) / 2, z = (p.z0 + p.z1) / 2; l.push({ p, x, z, nota: Math.hypot(x - j.x, z - j.z) * s.entre(0.7, 1.3) }); } l.sort((a, b) => a.nota - b.nota); const vistos = new Set(), nomes = []; for (const { p, x, z } of l) { if (vistos.has(p.tipo) || nomes.length >= this.b.lugares) continue; vistos.add(p.tipo); this.sim.mapa.conhecer({ id: p.id, tipo: p.tipo, x: Math.round(x), z: Math.round(z), via: 'pista' }); nomes.push(this.sim.mapa.lugares().find((q) => q.id === p.id)?.nome || p.tipo); } return nomes; }
  salvar() { return { senhas: Object.keys(this.senhas), leu: this.leu.tudo, certo: this.certo }; }
  carregar(d) { this.zerar(); if (Array.isArray(d?.senhas)) for (const k of d.senhas.slice(0, 400)) if (typeof k === 'string') this.senhas[k] = true; if (Number.isFinite(d?.leu)) this.leu.tudo = d.leu; if (Number.isFinite(d?.certo)) this.certo = d.certo; }
}
