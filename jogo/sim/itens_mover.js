// Passar coisa de um lugar para outro leva tempo. Uma fila só: enquanto as mãos trabalham, dá para mandar mais, e andar interrompe.
// Comandos: Mover, PegarTudo, GuardarTudo, GuardarIguais, Largar, MarcarItem, AbrirRecipiente, Revirar, ForcarRecipiente.
import { t } from '../core/texto.js';
import { limitar } from '../core/contas.js';
import { aviso, barulho, comando, frase, marcas } from './itens_base.js';

export function ligarMover(I) {
  const { sim, b, L } = I, { interacoes, acoes } = sim; I.leva = null;
  const parado = () => (!sim.jogador.vivo || sim.jogador.dormindo ? t('itens.motivo.agora_nao') : sim.jogador.agarrado ? t('itens.motivo.agarrado') : null);
  const ocupado = () => parado() || (acoes.atual && !I.leva && !acoes.atual.daLeva ? t('motivo.ocupado') : null);
  const noEscuro = () => { const j = sim.jogador; return sim.energia.claridade(j.x, j.z, j.k) < b.tempo.escuro_abaixo; };
  /** Segundos para passar qtd unidades de um lugar para outro. */
  I.tempoDeMover = (item, qtd, de, para) => { const T = b.tempo, um = { ...item, qtd }; if (de?.tipo === 'mao' && (para.tipo === 'cintura' || para.tipo === 'chao')) return T.min_s; let s = T.base_s + L.kg(um) * T.por_kg_s + L.vol(um) * T.por_l_s + Math.min(20, qtd) * T.por_unidade_s; for (const l of [de, para]) if (l?.tipo === 'bolsa' && !l.noCorpo) s += T.fundo_s; if (noEscuro()) s *= T.escuro; return limitar(s, T.min_s, T.max_s); };
  const destino = (item, para, qtd, de) => { para = L.apelido(para); de = L.apelido(de); if (para !== 'auto' && para) { const lugar = L.achar(para); return lugar ? { lugar, ...L.cabe(item, lugar, qtd) } : { motivo: t(para === 'costas' ? 'itens.motivo.sem_mochila' : 'itens.motivo.lugar_sumiu') }; } const m = L.melhor(item, qtd, [de]); return m.lugar ? m : { motivo: m.motivo }; };
  /** Por que não dá para mover (ou null). */
  I.motivoMover = (item, para, qtd) => {
    if (!item || typeof item !== 'object' || !I.def(item)) return t('itens.motivo.item_sumiu'); const onde = L.onde(item); if (!onde) return t('itens.motivo.item_sumiu'); if (onde.slot) { if (para === 'costas' || para === `vestindo:${onde.slot}`) return t('itens.motivo.ja_ali'); } if (qtd !== undefined && !(qtd > 0)) return t('itens.motivo.quantidade');
    const origem = L.achar(onde.onde); if (origem?.motivo) return origem.motivo; if (onde.onde === L.apelido(para)) return t('itens.motivo.ja_ali'); const q = Math.min(qtd ?? item.qtd, item.qtd), d = destino(item, para, q, onde.onde); if (d.motivo) return d.motivo; if (!(d.n > 0)) return t('itens.motivo.sem_espaco', { onde: d.lugar.nome.toLowerCase() });
    if (d.lugar.meu && !onde.meu && L.sobraKg() < L.kg({ ...item, qtd: Math.min(1, d.n), itens: item.itens })) return t('itens.motivo.peso_demais'); return null;
  };
  /** Passa de verdade, sem esperar. Devolve quantas unidades foram. */
  I.moverJa = (item, para, qtd) => {
    if (I.motivoMover(item, para, qtd)) return 0; { const alvo = para && para !== 'auto' ? L.achar(para) : null; if (alvo?.porAbrir) { I.abrirJa(alvo.obj); if (I.motivoMover(item, para, qtd)) return 0; } } const onde = L.onde(item); const d = destino(item, para, Math.min(qtd ?? item.qtd, item.qtd), onde.onde); let n = d.n; const lugar = d.lugar; if (lugar.meu && !onde.meu) { const um = L.kg({ ...item, qtd: 1 }); n = Math.min(n, item.qtd <= 1 ? item.qtd : Math.max(1, Math.floor(L.sobraKg() / Math.max(1e-3, um) + 1e-6))); } n = Math.min(n, item.qtd);
    const origem = L.achar(onde.onde); I.T.marcar(item, I.T.ar(origem?.obj || null, true)); let vai = item; if (n < item.qtd - 1e-9) { vai = I.separar(item, n); I.sujouMovel(item); } else I.tirar(item, onde); if (onde.slot) delete vai.empunhado; if (lugar.tipo !== 'chao' && escapou(vai)) return n; I.colocar(vai, lugar); if (lugar.meu && !onde.meu) sim.eventos.emitir('item:pegou', { item: vai, de: onde.onde }); if (!lugar.meu && onde.meu) { sim.eventos.emitir('item:deixou', { item: vai, para: lugar.id }); if (lugar.tipo === 'chao') somDeLargar(vai); } return n;
  };
  /** Mão destrambelhada: a coisa cai no chão, faz barulho, e vidro às vezes não sobrevive. */
  const escapou = (i) => { const p = sim.habilidades.efeito?.('derruba') || 0, S = I.sorteio(); if (!(p > 0) || !S.chance(p * (noEscuro() ? b.tempo.escuro : 1))) return false; const d = I.def(i), some = d.material === 'vidro' && S.chance(b.tempo.vidro_quebra); if (some) { const j = sim.jogador; if (i.liquido) sim.eventos.emitir('liquido:derramou', { x: j.x, z: j.z, k: j.k, ...i.liquido }); I.colocar(I.criar('caco_vidro'), L.achar('chao')); barulho(sim, 'lata', b.som.lata_no_chao); } else { I.colocar(i, L.achar('chao')); somDeLargar(i); if (I.L.kg(i) <= 1.5) barulho(sim, 'largar', b.som.largar); } frase(sim, some ? 'itens.mover.quebrou' : 'itens.mover.escapou', { nome: I.nome(i).toLowerCase() }, 'corpo'); return true; };
  const somDeLargar = (i) => { const d = I.def(i), S = b.som; if (i.tipo === 'lata_vazia') barulho(sim, 'lata', S.lata_no_chao); else if (d.material === 'metal' && L.kg(i) > 0.4) barulho(sim, 'largar_metal', S.largar_metal); else if (L.kg(i) > 1.5) barulho(sim, 'largar', S.largar); };
  const proximo = () => {
    const v = I.leva; if (!v) return; let m; while ((m = v.fila.shift())) { m.motivo = I.motivoMover(m.item, m.para, m.qtd); if (!m.motivo) break; v.ficou++; v.porque = m.motivo; }
    if (!m) { I.leva = null; if (v.ficou && v.total > 1) aviso(sim, 'itens.aviso.leva_parte', { n: v.feitos, total: v.total, motivo: v.porque }, 'ruim'); return; }
    const onde = L.onde(m.item), q = Math.min(m.qtd ?? m.item.qtd, m.item.qtd), d = destino(m.item, m.para, q, onde.onde), de = L.achar(onde.onde), fora = !de?.meu || !d.lugar.meu, alvo = de?.obj || d.lugar.obj; const resta = v.fila.length; const agacha = de?.tipo === 'chao' || d.lugar.tipo === 'chao';
    const a = acoes.comecar({ nome: t(resta ? 'itens.fazendo.leva' : d.lugar.meu ? (onde.meu ? 'itens.fazendo.arrumar' : 'itens.fazendo.pegar') : 'itens.fazendo.guardar', { nome: I.nome(m.item), n: v.feitos + 1, total: v.total }), segundos: I.tempoDeMover(m.item, d.n, de, d.lugar), pose: agacha ? 'pegar' : 'mexer', parado: fora, alvo: alvo ? sim.mundo.centro(alvo) : undefined, daLeva: true, aoFim: () => { if (I.leva !== v) return; const n = I.moverJa(m.item, m.para, m.qtd); if (n > 0) v.feitos++; else v.ficou++; proximo(); }, aoCancelar: () => { if (I.leva === v) { I.leva = null; if (v.fila.length) aviso(sim, 'itens.aviso.parou', { n: v.feitos, total: v.total }); } } }); a.daLeva = true;
  };
  /** Põe pedidos na fila: [{ item, para, qtd? }]. */
  I.enfileirar = (l) => { if (I.leva) { I.leva.fila.push(...l); I.leva.total += l.length; return I.leva; } I.leva = { fila: [...l], total: l.length, feitos: 0, ficou: 0, porque: null }; proximo(); return I.leva; };

  comando(sim, 'Mover', { validar: (s, { item, para, qtd }) => ocupado() || I.motivoMover(item, para || 'auto', qtd), executar: (s, { item, para, qtd }) => { I.enfileirar([{ item, para: para || 'auto', qtd }]); } });
  comando(sim, 'PegarTudo', {
    validar: (s, { de }) => { const l = L.achar(de); if (!l) return t('itens.motivo.lugar_sumiu'); if (l.motivo) return l.motivo; if (l.longe) return t('motivo.longe'); if (!l.itens.length) return t('itens.motivo.nada_ali'); const o = ocupado(); if (o) return o; let m = null; for (const i of l.itens) { m = I.motivoMover(i, 'auto'); if (!m) return null; } return m; },
    executar: (s, { de }) => { const tudo = L.achar(de).itens, bom = tudo.filter((i) => !I.tem(i, 'podre')); const l = (bom.length ? bom : tudo).filter((i) => !I.motivoMover(i, 'auto')); I.enfileirar(l.map((item) => ({ item, para: 'auto' }))); return { n: l.length }; },
  });
  const meus = () => { const l = []; const j = sim.jogador; for (const s in j.vestindo) for (const i of j.vestindo[s]?.itens || []) l.push(i); for (const i of j.bolsos.itens) l.push(i); return l.filter((i) => !i.marcado && !i.lembranca && !I.tem(i, 'chave')); };
  const guardaveis = (para, iguais) => { const lugar = L.achar(para); let l = meus(); if (iguais) { const tipos = new Set(lugar.itens.map((i) => i.tipo)); l = l.filter((i) => tipos.has(i.tipo)); } return l.filter((i) => !I.motivoMover(i, para)); };
  const guardar = (iguais) => ({ validar: (s, { para }) => { const l = L.achar(para); return !l ? t('itens.motivo.lugar_sumiu') : (l.porAbrir ? null : l.motivo) || (l.longe ? t('motivo.longe') : l.meu ? t('itens.motivo.ja_ali') : ocupado() || (guardaveis(para, iguais).length ? null : t(iguais ? 'itens.motivo.nada_igual' : 'itens.motivo.nada_para_guardar'))); }, executar: (s, { para }) => { const l = guardaveis(para, iguais); I.enfileirar(l.map((item) => ({ item, para }))); return { n: l.length }; } });
  comando(sim, 'GuardarTudo', guardar(false)); comando(sim, 'GuardarIguais', guardar(true));
  comando(sim, 'Largar', { validar: (s, { item }) => { const m = I.motivoMover(item, 'chao'); return m || parado() || (L.onde(item)?.meu ? null : t('itens.motivo.nao_e_meu')); }, executar: (s, { item, qtd }) => { const o = L.onde(item); if (o.mao || acoes.atual) { I.moverJa(item, 'chao', qtd); sim.eventos.emitir('item:largou', { item }); } else I.enfileirar([{ item, para: 'chao', qtd }]); } });
  comando(sim, 'MarcarItem', { validar: (s, { item }) => (item && I.def(item) && L.onde(item)?.meu ? null : t('itens.motivo.nao_e_meu')), executar: (s, { item }) => { if (item.marcado) delete item.marcado; else item.marcado = true; I.mexeu(); } });

  // ---- abrir, revirar, forçar ------------------------------------------------------------------------------------------------
  const semVer = (s, o) => { if (!o || !L.recipiente(o)) return t('itens.motivo.nao_abre'); if (!L.alcanca(o)) return t('motivo.longe'); if (o.fogo > 0 || sim.fogo.queimando?.(o)) return t('itens.motivo.queimando'); return null; };
  comando(sim, 'AbrirRecipiente', {
    validar: (s, { obj }) => semVer(s, obj) || (sim.saque.trancado(obj) ? (sim.saque.temChave(obj) ? null : t('itens.motivo.trancado')) : null) || (acoes.atual && !I.leva ? t('motivo.ocupado') : parado()),
    executar: (s, { obj }) => {
      const r = L.recipiente(obj), A = b.abrir, cadaver = marcas(sim, obj).includes('cadaver'); if (obj.revistado && obj.itens) { I.T.doMovel(obj); I.abertos.add(obj.id); sim.eventos.emitir('recipiente:abriu', { obj, itens: obj.itens, deNovo: true }); return { obj }; }
      const seg = limitar((cadaver ? A.corpo_s : A.base_s) + r.vol * A.por_l_s, A.base_s, A.max_s) * (noEscuro() ? b.tempo.escuro : 1) / (sim.habilidades.fator?.('revistar') || 1); if (I.leva) { I.leva = null; acoes.cancelar('trocou'); }
      acoes.comecar({ nome: t(cadaver ? 'itens.fazendo.revistar_corpo' : 'itens.fazendo.abrir', { nome: t(sim.dados.moveis[obj.tipo].nome) }), segundos: seg, pose: sim.dados.moveis[obj.tipo].alto < 0.7 ? 'revistar' : 'mexer', alvo: sim.mundo.centro(obj), aoFim: () => { if (sim.mundo.objetos.get(obj.id) === obj) I.abrirJa(obj); } }); return { obj };
    },
  });
  /** Abre sem esperar (os testes e os NPCs usam). */
  I.abrirJa = (obj) => {
    const nota = sim.saque.preparar(obj); if (sim.saque.trancado(obj)) sim.mundo.mudar(obj, { trancada: false }); sim.mundo.mudar(obj, { itens: obj.itens, revistado: true, ...(marcas(sim, obj).includes('grade_armas') ? { aberta: true } : {}) }); I.abertos.add(obj.id); I.T.doMovel(obj); I.mexeu(); if (!marcas(sim, obj).includes('cadaver')) barulho(sim, 'vasculhar', b.som.vasculhar, { x: obj.x + 0.5, z: obj.z + 0.5, k: obj.k });
    sim.eventos.emitir('recipiente:abriu', { obj, itens: obj.itens }); sim.saque.contar(obj, nota); return obj.itens;
  };
  comando(sim, 'Revirar', {
    validar: (s, { obj }) => semVer(s, obj) || (sim.saque.trancado(obj) ? t('itens.motivo.trancado') : !obj.revistado ? t('itens.motivo.abra_antes') : obj.revirado ? t('itens.motivo.ja_revirei') : ocupado()),
    executar: (s, { obj }) => { const r = L.recipiente(obj), A = b.abrir, seg = limitar(A.base_s + r.vol * A.por_l_s, A.base_s, A.max_s) * A.revirar; acoes.comecar({ nome: t('itens.fazendo.revirar', { nome: t(sim.dados.moveis[obj.tipo].nome) }), segundos: seg, pose: 'mexer', alvo: sim.mundo.centro(obj), som: { tipo: sim.dados.sons.vasculhar ? 'vasculhar' : 'enfaixar', cada: b.tempo.som_cada }, aoFim: () => { if (sim.mundo.objetos.get(obj.id) !== obj) return; barulho(sim, 'vasculhar', b.abrir.revirar_som, { x: obj.x + 0.5, z: obj.z + 0.5, k: obj.k }); const achou = sim.saque.revirar(obj); I.mexeu(); if (achou.length) frase(sim, 'itens.revirar.achou', { lista: I.X.lista(achou, 3) }); else frase(sim, 'itens.revirar.nada'); sim.eventos.emitir('recipiente:abriu', { obj, itens: obj.itens, revirado: true }); } }); },
  });
  const ferramentaDeForcar = () => { let m = null; for (const { item } of I.porPerto((i) => (i.cond ?? 1) > 0.08)) for (const e of b.forcar.ferramentas) if (I.tem(item, e) && (!m || b.forcar.fator[e] > b.forcar.fator[m.e])) m = { item, e }; return m; };
  comando(sim, 'ForcarRecipiente', {
    validar: (s, { obj }) => semVer(s, obj) || (!sim.saque.trancado(obj) ? t('itens.motivo.nao_trancado') : ferramentaDeForcar() ? ocupado() : t('itens.motivo.sem_alavanca')),
    executar: (s, { obj }) => {
      const F = b.forcar, f = ferramentaDeForcar(), nome = t(sim.dados.moveis[obj.tipo].nome); acoes.comecar({ nome: t('itens.fazendo.forcar', { nome }), segundos: F.segundos / F.fator[f.e], pose: 'pregar', alvo: sim.mundo.centro(obj), som: { tipo: 'arrombar', cada: 3 }, aoFim: () => {
        if (sim.mundo.objetos.get(obj.id) !== obj) return; if (marcas(sim, obj).includes('grade_armas')) barulho(sim, 'arrombar', F.grade_som, { x: obj.x + 0.5, z: obj.z + 0.5, k: obj.k }); /* vergalhão de arsenal: o tranco final ecoa no quarteirão */ const r = I.sorteio(); I.desgastar(f.item, F.gasta); sim.corpo.gastar(0.18, 4); const forca = sim.corpo.fatores().forca || 1; if (r.chance(limitar(F.chance * F.fator[f.e] * forca + sim.habilidades.nivel('mecanica') * F.por_nivel, 0.08, 0.97))) { sim.mundo.mudar(obj, { trancada: false, arrombado: true }); frase(sim, 'itens.forcar.abriu', { nome }); I.abrirJa(obj); }
        else { frase(sim, 'itens.forcar.nao_abriu', { nome }); if (r.chance(F.corta) && !sim.jogador.vestindo.maos) sim.saude.ferir(sim.jogador, { parte: r.chance(0.5) ? 'mao_d' : 'mao_e', tipo: 'corte', gravidade: b.comer.corte_grav, sujo: 0.4, origem: 'metal' }); }
      } });
    },
  });
  interacoes.registrar((s, a) => {
    if (a.tipo === 'objeto') {
      const o = a.obj; if (!L.recipiente(o) || (o.cofre && o.trancada)) return null; /* armário com senha: sim/aeroporto_cofres.js */ const nome = t(sim.dados.moveis[o.tipo].nome), l = [], cad = marcas(sim, o).includes('cadaver'); if (sim.saque.trancado(o)) { if (sim.saque.temChave(o)) l.push({ texto: t('itens.acao.destrancar'), comando: 'AbrirRecipiente', args: { obj: o }, prioridade: 8 }); else l.push({ texto: t('itens.acao.forcar'), comando: 'ForcarRecipiente', args: { obj: o }, prioridade: 7 }); return l; }
      const visto = o.revistado && o.itens; l.push({ texto: t(cad ? (visto ? 'itens.acao.ver_corpo' : 'itens.acao.revistar_corpo') : visto ? (o.itens.length ? 'itens.acao.abrir_de_novo' : 'itens.acao.abrir_vazio') : 'itens.acao.abrir', { nome }), comando: 'AbrirRecipiente', args: { obj: o }, prioridade: visto && !o.itens.length ? 2 : marcas(sim, o).some((m) => PRIMEIRO_OUTRO.has(m)) ? 4 : 8 });
      if (visto && !o.revirado && sim.saque.temFundo(o)) l.push({ texto: t('itens.acao.revirar'), comando: 'Revirar', args: { obj: o }, prioridade: 1 }); if (visto && o.guardado && guardaveis(`obj:${o.id}`, true).length) l.push({ texto: t('itens.acao.guardar_iguais'), comando: 'GuardarIguais', args: { para: `obj:${o.id}` }, prioridade: 1 }); return l;
    }
    if (a.tipo === 'ser' && a.ser !== sim.jogador && !a.ser.vivo && sim.npcs.lista?.includes(a.ser)) { const id = `npc:${a.ser.id}`, l = L.achar(id); return l?.itens.length ? [{ texto: t('itens.acao.pegar_tudo'), comando: 'PegarTudo', args: { de: id }, prioridade: 6 }] : null; }
    if (a.tipo !== 'item') return null; const i = a.item, onde = L.ondeOu(i, a.onde); if (!onde) return null; const l = []; if (!onde.meu) l.push({ texto: t('itens.acao.levar'), comando: 'Mover', args: { item: i, de: onde.onde, para: 'auto' }, prioridade: 4 }); else { l.push({ texto: t('itens.acao.largar'), comando: 'Largar', args: { item: i }, prioridade: -5 }, { texto: t(i.marcado ? 'itens.acao.desmarcar' : 'itens.acao.marcar'), comando: 'MarcarItem', args: { item: i }, prioridade: -6 }); } if (onde.meu && I.tem(i, 'duas_maos') && onde.onde !== 'atravessado') l.push({ texto: t('itens.acao.atravessar'), comando: 'Mover', args: { item: i, de: onde.onde, para: 'atravessado' }, prioridade: 2 }); return l;
  });
}
const PRIMEIRO_OUTRO = new Set(['dormir', 'sentar', 'cozinhar', 'agua', 'lavar', 'rezar', 'arvore', 'eletrico']);
