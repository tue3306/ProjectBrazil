// O celular que toca. O da pessoa, deixado no chão, chama os serenados para longe dela. O dos outros toca sozinho, no bolso de quem já morreu.
// chao: id do objeto → { de, ate } em minutos de jogo. bolso: { id, ser?, x, z, k, ate }.
import { t, frases } from '../core/texto.js';
export class Toque {
  constructor(celular) { this.c = celular; this.sim = celular.sim; this.b = celular.b.toque; this.zerar(); }
  zerar() { this.chao = {}; this.bolso = null; this.t = 0; this.ultimo = -1e9; }
  ligar() {
    const { sim, c, b } = this, R = sim.comandos, livre = () => (sim.acoes.atual ? t('motivo.ocupado') : null);
    R.registrar('DeixarTocando', { validar: (_, a) => { const i = c.de(a); return c.nega(i) || (i.pifou ? t('celular.motivo.molhado') : i.carga < b.minima ? t('celular.motivo.sem_carga') : sim.jogador.veiculo != null ? t('celular.motivo.agora_nao') : livre()); }, executar: (_, a) => { const i = c.de(a), j = sim.jogador; sim.acoes.comecar({ nome: t('celular.fazendo.toque'), segundos: b.arma_s, pose: 'agachar_mexer', aoFim: () => { if (!sim.itens.todosDoJogador().includes(i)) return; delete i.fio; delete i.tela; sim.itens.tirar(i); const o = sim.itens.largar(i, j.x + Math.sin(j.ang) * 0.6, j.z + Math.cos(j.ang) * 0.6, j.k), de = sim.tempo.minutos + b.espera_min; this.chao[o.id] = { de, ate: de + b.toca_min }; c.diz('celular.frase.armou'); } }); } });
    R.registrar('AtenderMorto', { validar: (_, a) => (!this.bolso || this.bolso.id !== a?.obj?.id ? t('celular.motivo.parou') : Math.hypot(a.obj.x + 0.5 - sim.jogador.x, a.obj.z + 0.5 - sim.jogador.z) > 2.4 ? t('motivo.longe') : livre()), executar: (_, a) => { sim.acoes.comecar({ nome: t('celular.fazendo.atender'), segundos: 2.2, pose: 'agachar_mexer', alvo: sim.mundo.centro(a.obj), aoFim: () => { if (this.bolso?.id === a.obj.id) this.#atendeu(); } }); } });
    sim.interacoes.registrar((_, a) => (a.tipo === 'objeto' && this.bolso && a.obj?.id === this.bolso.id ? [{ texto: t('celular.acao.atender'), comando: 'AtenderMorto', args: { obj: a.obj }, prioridade: 30 }] : null));
    sim.eventos.em('item:pegou', ({ item }) => { if (sim.itens.tem(item, 'celular')) for (const id in this.chao) if (!sim.mundo.objetos.get(id)?.item) delete this.chao[id]; });
  }
  opcoes(i) { return i.carga >= this.b.minima && !i.pifou ? [{ texto: t('celular.acao.toque'), comando: 'DeixarTocando', args: { item: i }, prioridade: 4 }] : []; }
  passo(dt) {
    if ((this.t -= dt) > 0) return; const { sim, b } = this; this.t = b.cada_s; const m = sim.tempo.minutos;
    for (const id in this.chao) {
      const q = this.chao[id], o = sim.mundo.objetos.get(id), i = o?.item; if (m >= q.ate || (o && (!i || !sim.itens.tem(i, 'celular') || i.carga <= 0))) { delete this.chao[id]; continue; } if (!o || m < q.de) continue; const x = o.x + 0.5 + (o.dx || 0), z = o.z + 0.5 + (o.dz || 0); sim.som.emitir({ tipo: 'telefone', x, z, k: o.k, alcance: b.alcance, fonte: o }); i.carga = Math.max(0, i.carga - b.gasta);
      if (!sim.serenados.lista.some((s) => s.vivo && s.k === o.k && Math.hypot(s.x - x, s.z - z) < b.pisa_m) || !sim.sementes.para('celular').chance(b.pisa)) continue; i.cond = Math.max(0, (i.cond ?? 1) - b.estraga); if (i.cond <= 0.05) { delete this.chao[id]; const casco = sim.itens.criar('celular', { cond: 0.05 }); sim.mundo.mudar(o, { item: casco }); sim.som.emitir({ tipo: 'vidro', x, z, k: o.k, alcance: 7, fonte: o }); if (Math.hypot(sim.jogador.x - x, sim.jogador.z - z) < 40) this.c.diz('celular.frase.quebraram'); } else sim.mundo.mudar(o, { item: i });
    }
    const q = this.bolso; if (!q) return; const s = q.ser && sim.serenados.porId?.(q.ser); if (m >= q.ate || (q.ser && !s?.vivo) || (!q.ser && !sim.mundo.objetos.get(q.id))) { this.bolso = null; return; } if (s) { q.x = s.x; q.z = s.z; q.k = s.k; } sim.som.emitir({ tipo: 'telefone', x: q.x, z: q.z, k: q.k, alcance: b.alcance * 0.8, fonte: s || sim.mundo.objetos.get(q.id) });
  }
  /** De vez em quando, enquanto ainda há central viva, alguém liga para quem não vai atender. */
  minuto() {
    const { sim, b } = this, j = sim.jogador, m = sim.tempo.minutos, h = sim.tempo.hora; if (this.bolso || !j.vivo || j.dormindo || m - this.ultimo < b.descansa_h * 60 || sim.tempo.dia > this.c.rede.acaba(j.x, j.z) + 4) return; const s = sim.sementes.para('celular_toque'); if (!s.chance((b.por_hora * (h < 6 || h >= 18 ? 1.6 : 1)) / 60)) return; const [de, ate] = b.longe_m, l = [];
    for (const o of sim.mundo.objetosPerto(j.x, j.z, ate, j.k)) if (o.tipo === 'corpo' && Math.hypot(o.x - j.x, o.z - j.z) > de) l.push({ id: o.id, x: o.x + 0.5, z: o.z + 0.5, k: o.k }); for (const q of sim.serenados.lista) { if (!q.vivo || q.k !== j.k) continue; const d = Math.hypot(q.x - j.x, q.z - j.z); if (d > de && d < ate) l.push({ id: `ser_${q.id}`, ser: q.id, x: q.x, z: q.z, k: q.k }); }
    if (!l.length) return; this.bolso = { ...s.um(l), ate: m + b.bolso_min }; this.ultimo = m; this.t = 0; this.c.diz(this.bolso.ser ? 'celular.frase.toca_andando' : 'celular.frase.toca_morto');
  }
  #atendeu() {
    const { sim } = this, s = sim.sementes.para('celular'), quem = s.um(frases('celular.quem')), fala = s.um(frases('celular.atende')).replaceAll('{quem}', quem); this.bolso = null; const alvo = this.c.casaPerto(s, 60, 520); if (alvo) this.c.marcarCasa(alvo, quem);
    sim.mapa.anotar({ texto: t(alvo ? 'celular.ligacao_casa' : 'celular.ligacao', { quem, texto: fala }), tipo: 'pista', marca: `ligacao:${sim.tempo.dia}:${quem}`, ...(alvo ? { x: alvo.x, z: alvo.z, k: 0 } : {}) }); sim.eventos.emitir('frase', { texto: fala, tom: 'mundo' }); sim.eventos.emitir('celular:ligacao', { quem, casa: alvo?.p.id ?? null }); sim.mente?.abalar?.({ tristeza: 0.03, estresse: 0.02, motivo: t('celular.causa_ligacao') });
  }
  /** A tela que acende no chão e no bolso, no ritmo do toque. */
  luzes(l) { const { sim } = this, L = this.c.b.luz, m = sim.tempo.minutos, poe = (id, x, z, k) => { if (!sim.mundo.pronto(x, z)) return; l.push({ id, tipo: 'tela', x, y: (sim.mundo.altura(x, z, k) || 0) + 0.35, z, k, cor: L.cor, alcance: 3.6, forca: 0.34, ang: 0, abertura: 0, pisca: true }); }; for (const id in this.chao) { const o = sim.mundo.objetos.get(id); if (o && m >= this.chao[id].de) poe(`toque_${id}`, o.x + 0.5, o.z + 0.5, o.k); } if (this.bolso) poe('toque_bolso', this.bolso.x, this.bolso.z, this.bolso.k); }
  salvar() { return { chao: this.chao, ultimo: this.ultimo }; }
  carregar(d) { this.zerar(); for (const [id, q] of Object.entries(d?.chao || {})) if (Number.isFinite(q?.de) && Number.isFinite(q?.ate)) this.chao[id] = { de: q.de, ate: q.ate }; if (Number.isFinite(d?.ultimo)) this.ultimo = d.ultimo; }
}
