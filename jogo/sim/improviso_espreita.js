// Desconfiar das coisas: alguém se trancou no guarda-roupa e nunca saiu, ou parou debaixo da cama. O móvel avisa antes (mancha, raspada), e a pessoa escolhe: ouvir, amarrar, abrir preparada ou deixar quieto.
// Também daqui: deitar entre os corpos, procurar a chave escondida perto da porta e catar roupa e sapato largados.
// Quem está dentro é decidido pela semente do mundo e do móvel, sem guardar nada; no móvel ficam só os sinais: vazioDe (já saiu), amarrado, guardou, olhado.
import { t } from '../core/texto.js';
import { mistura, Sorteio } from '../core/sementes.js';
import { lembrar } from '../actors/serenado_sentidos.js';
import { mudar, pose } from '../actors/serenado_mente.js';
import { existe, barulho, marca, nomeMovel, minusculo } from './base_util.js';
const CATA = new Set(['roupa_espalhada', 'sapato_perdido']), dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export class Espreita {
  constructor(dono) { this.d = dono; this.sim = dono.sim; this.lidas = new WeakMap(); this.b = dono.b.espreita; this.c = dono.b.corpos; this.zerar(); }
  zerar() { this.t = 0; this.sabidos = new Set(); this.ouvidos = {}; this.pilha = null; }
  get sorte() { return this.d.sorte; }
  fixo(o, que) { return new Sorteio(mistura(this.sim.semente, que, o.id)); }
  ligar() {
    const { sim, d, b } = this, C = sim.comandos;
    C.registrar('OuvirMovel', { validar: (_, { obj }) => d.impede() || (d.alcanca(obj) ? null : t('motivo.longe')), executar: (_, { obj }) => { sim.acoes.comecar({ nome: t('improviso.fazendo.ouvir'), segundos: b.ouvir_s, pose: 'parado', alvo: sim.mundo.centro(obj), aoFim: () => { const tem = this.ocupado(obj); this.ouvidos[obj.id] = true; if (tem) { this.sabidos.add(obj.id); sim.mente.abalar({ panico: 0.06, motivo: t('improviso.causa.movel') }); } d.diz(tem ? 'improviso.movel.tem' : 'improviso.movel.nada', tem ? 'medo' : 'mundo', { nome: minusculo(nomeMovel(sim, obj)) }); } }); } });
    C.registrar('AmarrarMovel', { validar: (_, { obj }) => d.impede() || (!d.alcanca(obj) ? t('motivo.longe') : obj.amarrado ? t('improviso.motivo.ja_amarrado') : d.achar(b.amarra) ? null : t('improviso.motivo.sem_amarra')), executar: (_, { obj }) => { const i = d.achar(b.amarra); sim.acoes.comecar({ nome: t('improviso.fazendo.amarrar_movel'), segundos: b.amarra_s, pose: 'mexer', alvo: sim.mundo.centro(obj), som: { tipo: 'enfaixar', cada: 1.4 }, aoFim: () => { if (!existe(sim, obj) || !sim.itens.L.onde(i)) return; sim.itens.gastar(i, 1); sim.mundo.mudar(obj, { amarrado: true }); d.diz(this.ocupado(obj) ? 'improviso.movel.amarrou_tem' : 'improviso.movel.amarrou', 'corpo'); } }); } });
    C.registrar('DesamarrarMovel', { validar: (_, { obj }) => d.impede() || (!d.alcanca(obj) ? t('motivo.longe') : obj.amarrado ? null : t('base.motivo.nada')), executar: (_, { obj }) => { sim.acoes.comecar({ nome: t('improviso.fazendo.desamarrar'), segundos: 2.2, pose: 'mexer', alvo: sim.mundo.centro(obj), aoFim: () => { if (existe(sim, obj)) sim.mundo.mudar(obj, { amarrado: undefined }); } }); } });
    C.registrar('AbrirPreparado', { validar: (_, { obj }) => d.impede() || (!d.alcanca(obj) ? t('motivo.longe') : obj.amarrado ? t('improviso.motivo.amarrado') : null), executar: (_, { obj }) => { sim.acoes.comecar({ nome: t('improviso.fazendo.abrir'), segundos: 1.8, pose: 'mexer', alvo: sim.mundo.centro(obj), som: { tipo: 'porta', cada: 5 }, aoFim: () => { if (!existe(sim, obj)) return; if (this.ocupado(obj)) this.estoura(obj, true); else { this.sabidos.delete(obj.id); d.diz('improviso.movel.vazio', 'corpo'); if (sim.itens.L.recipiente(obj) && !sim.saque.trancado(obj)) sim.comandos.executar('AbrirRecipiente', { obj }); } } }); } });
    C.registrar('OlharEmbaixo', { validar: (_, { obj }) => d.impede() || (d.alcanca(obj) ? null : t('motivo.longe')), executar: (_, { obj }) => { sim.acoes.comecar({ nome: t('improviso.fazendo.olhar'), segundos: b.olhar_s, pose: 'agachar_mexer', alvo: sim.mundo.centro(obj), aoFim: () => { if (existe(sim, obj)) this.olhou(obj); } }); } });
    C.registrar('ProcurarChave', { validar: (_, { obj }) => d.impede() || (!d.alcanca(obj, 2.3) ? t('motivo.longe') : !obj.trancada || sim.portas.temChave(obj) ? t('base.motivo.destrancada') : (obj.procurou ?? -1e9) > sim.tempo.minutos - d.b.chave.descansa_h * 60 ? t('improviso.motivo.ja_procurou') : null), executar: (_, { obj }) => { sim.acoes.comecar({ nome: t('improviso.fazendo.chave'), segundos: d.b.chave.procura_s, pose: 'agachar_mexer', alvo: sim.mundo.centro(obj), som: { tipo: 'vasculhar', cada: 1.6 }, aoFim: () => { if (existe(sim, obj)) this.chave(obj); } }); } });
    C.registrar('CatarRoupa', { validar: (_, { obj }) => d.impede() || (!CATA.has(obj?.tipo) ? t('base.motivo.nada') : d.alcanca(obj) ? null : t('motivo.longe')), executar: (_, { obj }) => { sim.acoes.comecar({ nome: t('improviso.fazendo.catar'), segundos: d.b.catar.s, pose: 'agachar_mexer', alvo: sim.mundo.centro(obj), som: { tipo: 'vasculhar', cada: 2 }, aoFim: () => { if (existe(sim, obj)) this.catar(obj); } }); } });
    sim.interacoes.registrar((_, a) => {
      if (a.tipo !== 'objeto') return null; const o = a.obj, l = []; if (CATA.has(o.tipo)) return [{ texto: t('improviso.op.catar'), comando: 'CatarRoupa', args: { obj: o }, prioridade: 2 }];
      if (o.tipo in b.moveis) { const sabe = this.sabidos.has(o.id); if (o.amarrado) return [{ texto: t('improviso.op.desamarrar'), comando: 'DesamarrarMovel', args: { obj: o }, prioridade: 3 }]; if (sabe || !o.revistado) l.push({ texto: t('improviso.op.ouvir'), comando: 'OuvirMovel', args: { obj: o }, prioridade: sabe && !this.ouvidos[o.id] ? 12 : -2 }); if (sabe) l.push({ texto: t('improviso.op.abrir_preparado'), comando: 'AbrirPreparado', args: { obj: o }, prioridade: 11 }, { texto: t('improviso.op.amarrar_movel'), comando: 'AmarrarMovel', args: { obj: o }, prioridade: 10 }); else if (o.tipo === 'banheiro_quimico') l.push({ texto: t('improviso.op.abrir_preparado'), comando: 'AbrirPreparado', args: { obj: o }, prioridade: 1 }); return l; }
      if (b.camas.includes(o.tipo)) return [{ texto: t('improviso.op.olhar_embaixo'), comando: 'OlharEmbaixo', args: { obj: o }, prioridade: o.olhado ? -3 : 0 }];
      if (o.trancada && o.chave && marca(sim, o, 'porta') && !sim.portas.temChave(o)) return [{ texto: t('improviso.op.chave'), comando: 'ProcurarChave', args: { obj: o }, prioridade: 11 }]; return null;
    });
    // quem abre sem desconfiar leva o susto: a mão já está na maçaneta
    const abrir = sim.itens.abrirJa; sim.itens.abrirJa = (o, ...r) => { if (!this.ocupado(o)) return abrir(o, ...r); if (!d.alcanca(o, 2.8)) { sim.mundo.mudar(o, { vazioDe: true, guardou: true }); return abrir(o, ...r); } // foi outra pessoa que abriu, longe daqui: ela resolveu
      this.estoura(o, false); return { ok: false }; };
    for (const nome of ['AbrirRecipiente', 'Esconder']) { const c = C.lista.get(nome), antes = c?.validar; if (c) c.validar = (s, a) => (a?.obj?.amarrado ? t('improviso.motivo.amarrado') : antes?.(s, a) || null); }
    sim.eventos.em('recipiente:abriu', ({ obj }) => this.#entregar(obj)); sim.eventos.em('escondeu', ({ ser, obj }) => this.#escondeu(ser, obj));
    sim.eventos.em('saiu_do_esconderijo', () => { this.pilha = null; }); sim.eventos.em('jogador:nasceu', () => { this.pilha = null; });
  }

  // ---- quem está dentro --------------------------------------------------------------------------------------------
  /** Casa de gente viva e a casa do começo nunca têm ninguém: lar é para ser seguro. */
  #lugar(o) { const p = this.sim.mundo.predio(o.x, o.z, o.k); return !(p && (p.estado === 'habitada' || p.id === this.sim.inicio?.casa?.id)) && !o.minha; }
  ocupado(o) { const c = o && this.b.moveis[o.tipo]; return !!c && !o.vazioDe && !o.revistado && !o.aberta && !o.quebrada && !o.guardado && this.#lugar(o) && this.fixo(o, 'espreita').chance(c); }
  passo(dt) {
    const { sim, b } = this, j = sim.jogador; this.#pilha(dt); if ((this.t -= dt) > 0) return; this.t = b.cada_s; if (!j.vivo || j.veiculo || j.dormindo) return; const aqui = sim.mundo.comodo(j.x, j.z, j.k);
    for (const o of sim.mundo.objetosPerto(j.x, j.z, b.ouve_m + 3, j.k)) {

      if (!(o.tipo in b.moveis) || !this.ocupado(o)) continue; const c = sim.mundo.centro(o); if (dist(c, j) > b.ouve_m || (aqui && sim.mundo.comodo(c.x, c.z, o.k) !== aqui)) continue; if (!(o.sangue > 0.2)) sim.mundo.mudar(o, { sangue: 0.4 });
      if (this.sabidos.has(o.id) ? !this.sorte.chance(b.raspa * 0.35) : !this.sorte.chance(b.raspa)) continue; barulho(sim, 'vasculhar', c.x, c.z, o.k, o, { alcance: b.raspa_som_m }); sim.eventos.emitir('poeira', { x: c.x, z: c.z, k: o.k, qtd: 0.12 });
      if (!this.sabidos.has(o.id)) { this.sabidos.add(o.id); this.d.diz('improviso.movel.raspa', 'medo', { nome: minusculo(nomeMovel(sim, o)) }); sim.mente.abalar({ panico: 0.05, motivo: t('improviso.causa.movel') }); }
    }
  }
  /** Camas de um setor, lidas uma vez só. */
  #camas(s) { let l = this.lidas.get(s); if (!l) { l = []; for (const id of s.ids) { const o = this.sim.mundo.objetos.get(id); if (o && this.b.camas.includes(o.tipo)) l.push(o); } this.lidas.set(s, l); } return l; }
  /** O quarteirão entrou em cena, ainda longe: quem parou debaixo da cama já está lá quando a pessoa chega. Cama à vista ou perto demais fica para a próxima vez. Devolve quantos. */
  deitarNoBloco(bx, bz, lado) {
    const { sim, b } = this, m = sim.mundo, j = sim.jogador, P = sim.populacao, s = m.setor(bx * lado, bz * lado); if (!s?.ids || sim.opcoes.populacao === 0) return 0; let n = 0;
    for (const o of this.#camas(s)) { if (Math.floor(o.x / lado) !== bx || Math.floor(o.z / lado) !== bz || o.vazioDe || o.olhado || m.objetos.get(o.id) !== o || !this.fixo(o, 'cama').chance(b.cama) || !this.#lugar(o)) continue; const c = m.centro(o); if (dist(c, j) < P.B.populacao.nasce_longe_m || !P.lugares.escondido(c.x, c.z, o.k)) continue; if (this.#deitarEmbaixo(o)) n++; } return n;
  }
  /** Um dormente de verdade embaixo da cama: daí em diante valem as regras dele (o ar acorda, a mão agarra). */
  #deitarEmbaixo(o) { const { sim } = this, c = sim.mundo.centro(o); sim.mundo.mudar(o, { vazioDe: true }); if (sim.serenados.perto(c.x, c.z, 1, o.k).length) return null; return sim.serenados.criar({ x: c.x, z: c.z, k: o.k, estado: 'dormente', postura: 'debaixo', oculto: true, umid: 0.25, tipo: 'comum', rasteja: this.fixo(o, 'tipo').chance(0.3), marcas: true, ang: (o.r * Math.PI) / 2 }); }
  olhou(o) {
    const { sim, d } = this, c = sim.mundo.centro(o), s = sim.serenados.perto(c.x, c.z, 1.7, o.k).find((q) => q.vivo && q.postura === 'debaixo'); sim.mundo.mudar(o, { olhado: true }); if (s) { s.oculto = false; d.diz('improviso.cama.tem', 'medo'); sim.mente.abalar({ panico: 0.14, motivo: t('improviso.causa.cama') }); sim.eventos.emitir('ameaca', { ser: s }); return; }
    const u = this.fixo(o, 'embaixo'); if (!o.catado && u.chance(0.12)) { sim.mundo.mudar(o, { catado: true }); const tipo = u.porPeso({ chinelo: 4, meia: 3, pilha: 2, isqueiro: 1, analgesico: 1 }); sim.itens.dar(sim.itens.criar(tipo, { cond: 0.5 })); d.diz('improviso.cama.achou', 'mundo'); return; } d.diz('improviso.cama.nada', 'corpo');
  }
  /** Célula livre do lado do móvel, de preferência entre ele e a pessoa. */
  #saida(o) { const { mundo: m, jogador: j } = this.sim, [w, d] = m.tamanho(o); let melhor = null, nota = 1e9; for (let z = o.z - 1; z <= o.z + d; z++) for (let x = o.x - 1; x <= o.x + w; x++) { if (x >= o.x && x < o.x + w && z >= o.z && z < o.z + d) continue; if (!m.pronto(x, z) || Number.isNaN(m.altura(x, z, o.k)) || m.solido(x, z, o.k)) continue; const q = Math.abs(dist({ x: x + 0.5, z: z + 0.5 }, j) - 0.9); if (q < nota) { nota = q; melhor = { x: x + 0.5, z: z + 0.5 }; } } return melhor; }
  /** A porta do móvel abre com alguém atrás dela. Quem abriu preparado ganha dois segundos; quem abriu distraído ganha um abraço. */
  estoura(o, preparado) {
    const { sim, b, d } = this, S = sim.serenados, j = sim.jogador, p = this.#saida(o) || { x: j.x, z: j.z }; this.sabidos.delete(o.id); sim.mundo.mudar(o, { vazioDe: true, guardou: true, sangue: Math.max(o.sangue || 0, 0.7) }); if (sim.jogador.escondido) S.esconde?.sair?.();
    const s = S.criar({ x: p.x, z: p.z, k: o.k, estado: 'vagando', umid: 0.55, agito: 0.7, marcas: true, tipo: 'comum' }); if (!s) return null; sim.eventos.emitir('fecharPainel', { motivo: 'susto' }); s.alvo = j; s.vendo = sim.segundos; s.nota = 1; lembrar(S, s, j.x, j.z, j.k, 1, 'viu'); S.perigoEm = sim.segundos; barulho(sim, 'porta', p.x, p.z, o.k, s, { alcance: 12 });
    if (preparado) { mudar(S, s, 'perseguindo', 'achou'); s.tonto = b.tonto_s; pose(s, 'cambalear', b.tonto_s); d.diz('improviso.movel.sai', 'medo'); sim.mente.abalar({ panico: b.susto * 0.35, motivo: t('improviso.causa.movel') }); }
    else { mudar(S, s, 'atacando', 'achou'); s.preparo = 0.5; s.recupera = 0; pose(s, 'agarrar', 0.75); S.som?.('grito', s, true); j.olharPara(s.x, s.z); d.diz('improviso.movel.pula', 'medo'); sim.mente.abalar({ panico: b.susto, motivo: t('improviso.causa.movel') }); sim.eventos.emitir('preparou', { de: s, alvo: j, segundos: 0.5, bote: true }); }
    sim.eventos.emitir('ameaca', { ser: s }); sim.cronica?.registrar?.(t('improviso.cronica.movel', { nome: minusculo(nomeMovel(sim, o)) }), 2, { tipo: 'perigo' }); return s;
  }
  /** Quem se escondeu levou o que tinha. Fica no fundo do móvel. */
  #entregar(o) { if (!o?.guardou || !o.itens) return; const { sim, b } = this, s = this.fixo(o, 'guardou'), pesos = Object.fromEntries(b.guardou.map((g) => [g[0], g[2]])), n = s.inteiro(...b.guardou_n); for (let i = 0; i < n; i++) { const tipo = s.porPeso(pesos); delete pesos[tipo]; sim.itens.guardarEm(sim.itens.criar(tipo, { qtd: b.guardou.find((g) => g[0] === tipo)[1] }), o.itens); } sim.mundo.mudar(o, { guardou: undefined, itens: o.itens }); this.d.diz('improviso.movel.guardou', 'mundo'); }

  // ---- entre os corpos ----------------------------------------------------------------------------------------------
  #escondeu(ser, o) {
    const { sim, c, d } = this; if (ser !== sim.jogador) return; if (this.ocupado(o)) { this.estoura(o, false); return; } if (o.tipo !== 'pilha_corpos' && o.tipo !== 'caixao') return; const S = sim.serenados; S.tFrase = 0; d.diz(`improviso.corpos.${o.tipo}`, 'medo'); sim.mente.abalar({ estresse: c.estresse, tristeza: c.tristeza, motivo: t('improviso.causa.corpos') }); if (o.tipo === 'caixao') return;
    S.disfarce = Math.max(S.disfarce || 0, sim.tempo.minutos + c.disfarce_min); ser.aparencia.sujeira = Math.min(1, (ser.aparencia.sujeira || 0) + c.sujeira); ser.aparencia.sangue = Math.min(1, (ser.aparencia.sangue || 0) + c.sujeira); sim.infeccao.expor(ser, 'fluido', c.exposicao); if (!o.mexeu && this.fixo(o, 'pilha').chance(c.vivo)) this.pilha = { id: o.id, t: 0, fase: 0 };
  }
  /** Nem todo mundo na pilha está morto. Um dedo, depois a mão. */
  #pilha(dt) {
    const q = this.pilha; if (!q) return; const { sim, c, d } = this, e = sim.jogador.escondido, o = sim.mundo.objetos.get(q.id); if (!e || e.obj !== q.id || !o) { this.pilha = null; return; } q.t += dt; if (q.fase === 0 && q.t > c.avisa_s) { q.fase = 1; d.diz('improviso.corpos.dedo', 'medo'); barulho(sim, 'gemido', o.x + 1, o.z + 1, o.k, o, { alcance: 4 }); } else if (q.fase === 1 && q.t > c.avisa_s + c.agarra_s) { this.pilha = null; const m = sim.mundo.centro(o); sim.mundo.mudar(o, { mexeu: true }); sim.serenados.esconde?.sair?.(); const s = sim.serenados.criar({ x: m.x, z: m.z, k: o.k, estado: 'vagando', umid: 0.6, agito: 0.8, rasteja: true, tipo: 'comum', marcas: true }); if (s) { const p = this.#saida(o); if (p) { s.x = p.x; s.z = p.z; } s.alvo = sim.jogador; lembrar(sim.serenados, s, sim.jogador.x, sim.jogador.z, o.k, 1, 'viu'); mudar(sim.serenados, s, 'perseguindo', 'achou'); sim.eventos.emitir('ameaca', { ser: s }); } d.diz('improviso.corpos.agarra', 'medo'); sim.mente.abalar({ panico: 0.25, motivo: t('improviso.causa.corpos') }); }
  }

  // ---- chave escondida e coisa largada -------------------------------------------------------------------------------
  chave(o) {
    const { sim, d } = this, c = sim.mundo.centro(o), k = d.b.chave; sim.mundo.mudar(o, { procurou: Math.floor(sim.tempo.minutos) }); let achou = null; for (const q of sim.mundo.objetosPerto(c.x, c.z, k.raio_m, o.k)) if (q.tipo === 'item_chao' && q.item?.tipo === 'chave' && q.item.abre === o.chave) { achou = q; break; }
    if (!achou || !this.fixo(o, 'achar').chance(k.acha)) { d.diz(achou ? 'improviso.chave.quase' : 'improviso.chave.nada', 'corpo'); return; } const item = achou.item, perto = sim.mundo.objetosPerto(achou.x + 0.5, achou.z + 0.5, 1.6, o.k).find((q) => q !== achou && ['planta_vaso', 'vaso_lata', 'tapete', 'medidores', 'capela_esquina', 'arbusto', 'xaxim'].includes(q.tipo)); sim.mundo.tirar(achou); sim.itens.dar(item); d.diz(perto ? 'improviso.chave.embaixo' : 'improviso.chave.achou', 'mundo', { nome: perto ? minusculo(nomeMovel(sim, perto)) : '' }); sim.habilidades.usar('furtividade', 0.2, 0.2);
  }
  catar(o) {
    const { sim, d } = this, b = d.b.catar, s = this.fixo(o, 'catar'), sapato = o.tipo === 'sapato_perdido'; sim.mundo.tirar(o); const dar = (tipo, extra) => sim.itens.dar(sim.itens.criar(tipo, extra)); if (sapato) dar(s.porPeso(b.sapatos), { cond: s.entre(...b.cond), sujo: 0.6 }); else { dar('retalho', { qtd: s.inteiro(...b.retalho) }); if (s.chance(b.peca)) dar(s.porPeso(b.pecas), { cond: s.entre(...b.cond), sujo: 0.7 }); if (s.chance(b.bolso)) { dar(s.porPeso(b.bolsos), {}); d.diz('improviso.catar.bolso', 'mundo'); return; } }
    if (s.chance(b.nome)) { d.diz(sapato ? 'improviso.catar.crianca' : 'improviso.catar.nome', 'corpo'); sim.mente.abalar({ tristeza: 0.03, motivo: t('improviso.causa.catar') }); } else d.diz(sapato ? 'improviso.catar.sapato' : 'improviso.catar.roupa', 'corpo');
  }
  salvar() { return this.sabidos.size ? { sabidos: [...this.sabidos].slice(-200) } : undefined; }
  carregar(d) { this.zerar(); if (Array.isArray(d?.sabidos)) for (const i of d.sabidos.slice(0, 200)) if (typeof i === 'string') this.sabidos.add(i); for (const s of this.sim.serenados.lista) if (s.oculto && this.sim.mundo.objetosPerto(s.x, s.z, 2.2, s.k).some((o) => o.olhado && this.b.camas.includes(o.tipo))) s.oculto = false; }
}
