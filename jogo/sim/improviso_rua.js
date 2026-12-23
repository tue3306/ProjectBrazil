// Ferro velho da rua que ainda serve: hidrante que jorra, orelhão que chama outro orelhão, sirene ligada à mão. Os três fazem barulho, e o barulho escolhe onde eles vão estar.
// No objeto: hidrante.jorra; sirene.ligado e sirene.bateria (0..1) com bateriaEm (minuto da última conta). Aqui: numeros anotados e o que está tocando.
import { t } from '../core/texto.js';
import { mistura, Sorteio } from '../core/sementes.js';
import { limitar } from '../core/contas.js';
import { existe, barulho } from './base_util.js';
import { eixoDaVia } from './historia_terra.js';
const DIA = 1440, LADO8 = ['norte', 'nordeste', 'leste', 'sudeste', 'sul', 'sudoeste', 'oeste', 'noroeste'];
export const ladoDe = (dx, dz) => LADO8[(Math.round((Math.atan2(dx, -dz) / (Math.PI * 2)) * 8) + 8) % 8];
export class Rua {
  constructor(dono) { this.d = dono; this.sim = dono.sim; this.h = dono.b.hidrante; this.o = dono.b.orelhao; this.s = dono.b.sirene; this.zerar(); }
  zerar() { /** id do hidrante aberto → { x, z, k, t } */ this.jatos = new Map(); /** id do orelhão → { x, z, k, rua } */ this.numeros = {}; /** { x, z, k, ate, t } */ this.toque = null; /** id da sirene → { ate, t } */ this.sirenes = new Map(); }
  ligar() {
    const { sim, d, h, o: O, s: S } = this, C = sim.comandos, e = sim.eventos, acao = (nome, seg, obj, pose, som, fim) => sim.acoes.comecar({ nome: t(nome), segundos: seg, pose, alvo: sim.mundo.centro(obj), ...(som ? { som } : {}), aoFim: () => { if (existe(sim, obj)) fim(); } });
    const mexe = (tipo, obj, outro) => d.impede() || (obj?.tipo !== tipo ? t('base.motivo.nada') : !d.alcanca(obj) ? t('motivo.longe') : obj.quebrada ? t('motivo.quebrada') : outro());
    C.registrar('AbrirHidrante', { validar: (_, { obj }) => mexe('hidrante', obj, () => (obj.jorra ? t('improviso.motivo.ja_jorra') : d.achar(['chave_inglesa']) ? null : t('improviso.motivo.sem_chave_inglesa'))), executar: (_, { obj }) => acao('improviso.fazendo.abrir_hidrante', h.abre_s, obj, 'agachar_mexer', { tipo: 'largar_metal', cada: 1.7 }, () => { const f = d.achar(['chave_inglesa']); if (f) sim.itens.desgastar(f, 0.01); if (this.pressao(obj) <= h.pressao) { d.diz('improviso.hidrante.seco', 'mundo'); return; } sim.mundo.mudar(obj, { jorra: true }); d.diz('improviso.hidrante.abriu', 'mundo'); }) });
    C.registrar('FecharHidrante', { validar: (_, { obj }) => mexe('hidrante', obj, () => (!obj.jorra ? t('base.motivo.nada') : d.achar(['chave_inglesa']) ? null : t('improviso.motivo.sem_chave_inglesa'))), executar: (_, { obj }) => acao('improviso.fazendo.fechar_hidrante', h.fecha_s, obj, 'agachar_mexer', { tipo: 'largar_metal', cada: 1.7 }, () => { sim.mundo.mudar(obj, { jorra: undefined }); d.diz('improviso.hidrante.fechou', 'corpo'); }) });
    C.registrar('AnotarNumero', { validar: (_, { obj }) => mexe('orelhao', obj, () => (this.numeros[obj.id] ? t('improviso.motivo.ja_anotado') : null)), executar: (_, { obj }) => acao('improviso.fazendo.anotar', O.anota_s, obj, 'ler', null, () => { const l = Object.keys(this.numeros); if (l.length >= O.numeros_max) delete this.numeros[l[0]]; this.#anotar(obj); d.diz(this.viva(obj) ? 'improviso.orelhao.anotou' : 'improviso.orelhao.anotou_mudo', 'mundo', { rua: this.numeros[obj.id].rua }); }) });
    C.registrar('LigarOrelhao', { validar: (_, { obj, para }) => mexe('orelhao', obj, () => (!this.viva(obj) ? t('improviso.motivo.sem_linha') : this.toque ? t('improviso.motivo.linha_ocupada') : this.numeros[para] && para !== obj.id ? null : t('improviso.motivo.sem_numero'))), executar: (_, { obj, para }) => acao('improviso.fazendo.discar', O.liga_s, obj, 'falar', { tipo: 'tranca', cada: 0.8 }, () => this.chamar(obj, para)) });
    C.registrar('LigarSirene', { validar: (_, { obj }) => mexe('sirene', obj, () => (obj.presa || obj.ligado ? t('improviso.motivo.ja_toca') : this.bateria(obj) < S.gasta ? t('improviso.motivo.sem_bateria') : null)), executar: (_, { obj }) => acao('improviso.fazendo.sirene', S.liga_s, obj, 'mexer', { tipo: 'tranca', cada: 1.5 }, () => { sim.mundo.mudar(obj, { ligado: true, bateria: Math.round((this.bateria(obj) - S.gasta) * 100) / 100, bateriaEm: Math.floor(sim.tempo.minutos) }); this.sirenes.set(obj.id, { ate: sim.segundos + S.toca_s, t: 0 }); d.diz('improviso.sirene.ligou', 'medo'); sim.cronica?.registrar?.(t('improviso.cronica.sirene'), 2, { tipo: 'perigo' }); }) });
    C.registrar('DesligarSirene', { validar: (_, { obj }) => mexe('sirene', obj, () => (obj.ligado && !obj.presa ? null : t('base.motivo.nada'))), executar: (_, { obj }) => acao('improviso.fazendo.calar_sirene', 1.5, obj, 'mexer', null, () => this.#calar(obj)) });
    sim.interacoes.registrar((_, a) => {
      if (a.tipo !== 'objeto' || a.obj.quebrada) return null; const o = a.obj, args = { obj: o };
      if (o.tipo === 'hidrante') return [o.jorra ? { texto: t('improviso.op.fechar_hidrante'), comando: 'FecharHidrante', args, prioridade: 3 } : { texto: t('improviso.op.abrir_hidrante'), comando: 'AbrirHidrante', args, prioridade: 6 }];
      if (o.tipo === 'sirene' && !o.presa) return [o.ligado ? { texto: t('improviso.op.calar_sirene'), comando: 'DesligarSirene', args, prioridade: 8 } : { texto: t('improviso.op.sirene'), comando: 'LigarSirene', args, prioridade: 6 }];
      if (o.tipo !== 'orelhao') return null; const l = this.numeros[o.id] ? [] : [{ texto: t('improviso.op.anotar'), comando: 'AnotarNumero', args, prioridade: 7 }]; if (this.viva(o)) for (const q of this.alcance(o)) l.push({ texto: t('improviso.op.discar', { rua: q.rua, dist: Math.round(q.d / 10) * 10, lado: t(`improviso.lado.${ladoDe(q.x - o.x, q.z - o.z)}`) }), comando: 'LigarOrelhao', args: { obj: o, para: q.id }, prioridade: 6 - q.d / 200 }); return l;
    });
    const olha = (obj) => { if (!obj || obj.tipo !== 'hidrante') return; const tem = this.jatos.has(obj.id); if (obj.jorra && !obj.quebrada && existe(sim, obj)) { if (!tem) { this.jatos.set(obj.id, { x: obj.x + 0.5, z: obj.z + 0.5, k: obj.k, t: 0, som: 0 }); sim.clima.local?.esquecer?.(); } } else if (tem) { this.jatos.delete(obj.id); sim.clima.local?.esquecer?.(); } };
    e.em('objeto:mudou', ({ obj }) => olha(obj)); e.em('setor:entrou', ({ setor }) => { for (const id of setor.ids) { const obj = sim.mundo.objetos.get(id); olha(obj); if (obj?.tipo === 'sirene' && obj.ligado && !obj.presa && !this.sirenes.has(id)) this.sirenes.set(id, { ate: sim.segundos + S.toca_s * 0.4, t: 0 }); } }); e.em('setor:saiu', ({ setor }) => { for (const id of setor.ids) { if (this.jatos.delete(id)) sim.clima.local?.esquecer?.(); this.sirenes.delete(id); } }); e.em('objeto:saiu', ({ obj }) => { if (this.jatos.delete(obj.id)) sim.clima.local?.esquecer?.(); this.sirenes.delete(obj.id); });
  }

  // ---- hidrante ------------------------------------------------------------------------------------------------------
  pressao(o) { return this.sim.agua.rede(o.x, o.z).pressao || 0; }
  /** A água que dá para beber e encher ali. agua.js pergunta quando o hidrante está aberto. */
  agua(o) { const r = this.sim.agua.rede(o.x, o.z); return { litros: this.h.litros, tratada: r.fase === 'normal', turva: limitar(r.turva + 0.1, 0, 1), quimica: 0, contaminada: false, de: 'rua' }; }
  /** Quanto o jato molha o ar daquele ponto. */
  umidade(x, z) { if (!this.jatos.size) return 0; let v = 0; for (const q of this.jatos.values()) { const u = 1 - Math.hypot(q.x - x, q.z - z) / this.h.ar_m; if (u > 0) v = Math.max(v, this.h.ar * Math.min(1, u * 1.6)); } return v; }
  #jorra(dt) {
    const { sim, h } = this, j = sim.jogador; for (const [id, q] of this.jatos) {
      if ((q.t -= dt) > 0) continue; q.t = 0.5; const o = sim.mundo.objetos.get(id); if (!o) { this.jatos.delete(id); continue; } if (this.pressao(o) <= h.pressao) { sim.mundo.mudar(o, { jorra: undefined }); if (Math.hypot(q.x - j.x, q.z - j.z) < 30) this.d.diz('improviso.hidrante.acabou', 'mundo'); continue; }
      if ((q.som -= 0.5) <= 0) { q.som = h.som_s; barulho(sim, 'agua', q.x, q.z, q.k, o, { alcance: h.som_m }); } sim.fogo.abafar(q.x, q.z, q.k, h.fogo_m, h.fogo, true); for (const s of sim.serenados.perto(q.x, q.z, h.acorda_m, q.k)) sim.serenados.molhar(s, 0.35);
      if (j.vivo && !j.veiculo && j.k === q.k && Math.hypot(q.x - j.x, q.z - j.z) < h.molha_m) { sim.corpo.molhar(h.molha); if (j.queimando > 0) j.queimando = 0; }
    }
  }

  // ---- orelhão -------------------------------------------------------------------------------------------------------
  /** A central do bairro ainda atende? A mesma que segura a internet de casa, com alguns dias de sobra. */
  viva(o) { const r = this.sim.celular?.rede; return !r || this.sim.tempo.dia <= r.acaba(o.x, o.z) + this.o.sobra_d; }
  #anotar(o) { const v = eixoDaVia(this.sim, o.x, o.z, 40); this.numeros[o.id] = { x: o.x, z: o.z, k: o.k, rua: v?.nome ? t(v.nome) : t('improviso.orelhao.sem_nome') }; }
  alcance(o) { const { o: O } = this, l = []; for (const [id, q] of Object.entries(this.numeros)) { if (id === o.id) continue; const d = Math.hypot(q.x - o.x, q.z - o.z); if (d >= O.de_m && d <= O.ate_m) l.push({ id, d, ...q }); } return l.sort((a, b) => a.d - b.d).slice(0, O.opcoes); }
  chamar(o, para) {
    const { sim, o: O, d } = this, q = this.numeros[para]; if (!q || this.toque) return; const la = sim.mundo.pronto(q.x, q.z) ? sim.mundo.objetos.get(para) : true; if (!la || la.quebrada || !this.viva(q)) { d.diz('improviso.orelhao.mudo', 'mundo'); return; } if (!this.numeros[o.id]) this.#anotar(o);
    if (d.sorte.chance(O.respira)) { d.diz('improviso.orelhao.atendeu', 'medo'); sim.mente.abalar({ panico: 0.12, motivo: t('improviso.causa.orelhao') }); return; } this.toque = { x: q.x + 0.5, z: q.z + 0.5, k: q.k || 0, ate: sim.segundos + O.toca_s, t: 0 }; d.diz('improviso.orelhao.chama', 'mundo', { rua: q.rua }); sim.eventos.emitir('orelhao:chamou', { de: o, x: q.x, z: q.z });
  }

  // ---- sirene -------------------------------------------------------------------------------------------------------
  bateria(o) { const { s: S, sim } = this, de = Number.isFinite(o.bateria) ? o.bateria : new Sorteio(mistura(sim.semente, 'sirene', o.id)).entre(...S.carga); const em = Number.isFinite(o.bateriaEm) ? o.bateriaEm : sim.tempo.minutos, luz = sim.energia.rede?.em?.(o.x, o.z)?.v > 0.4; return limitar(de + (luz ? (sim.tempo.minutos - em) / (S.recarrega_d * DIA) : 0), 0, 1); }
  #calar(o) { this.sirenes.delete(o.id); this.sim.mundo.mudar(o, { ligado: false }); this.d.diz('improviso.sirene.calou', 'mundo'); }

  passo(dt) {
    const { sim } = this; if (this.jatos.size) this.#jorra(dt); const q = this.toque; if (q) { if (sim.segundos > q.ate) this.toque = null; else if ((q.t -= dt) <= 0) { q.t = this.o.cada_s; sim.som.emitir({ tipo: 'telefone', x: q.x, z: q.z, k: q.k, alcance: this.o.alcance, fonte: null }); } }
    for (const [id, v] of this.sirenes) { const o = sim.mundo.objetos.get(id); if (!o || !o.ligado || o.quebrada) { this.sirenes.delete(id); continue; } if (sim.segundos > v.ate) { this.#calar(o); continue; } if ((v.t -= dt) <= 0) { v.t = this.s.cada_s; barulho(sim, 'sirene', o.x + 0.5, o.z + 0.5, o.k, o, { alcance: this.s.alcance }); } }
  }
  salvar() { return Object.keys(this.numeros).length ? { numeros: this.numeros } : undefined; }
  carregar(d) { this.zerar(); for (const [id, q] of Object.entries(d?.numeros || {}).slice(0, this.o.numeros_max)) if (q && Number.isFinite(q.x) && Number.isFinite(q.z)) this.numeros[id] = { x: q.x, z: q.z, k: Number.isFinite(q.k) ? q.k : 0, rua: typeof q.rua === 'string' ? q.rua.slice(0, 80) : '' }; for (const o of this.sim.mundo.objetos.values()) if (o.tipo === 'hidrante' && o.jorra) this.jatos.set(o.id, { x: o.x + 0.5, z: o.z + 0.5, k: o.k, t: 0, som: 0 }); else if (o.tipo === 'sirene' && o.ligado && !o.presa) this.sirenes.set(o.id, { ate: this.sim.segundos + this.s.toca_s * 0.4, t: 0 }); }
}
