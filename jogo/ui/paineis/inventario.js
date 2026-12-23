// Inventário e recipiente: o que eu carrego de um lado, o que está ao alcance do outro, e a ficha do que escolhi embaixo da vista.
// Arrastar, duplo clique, vários de uma vez, menu com motivo. Só muda o jogo por comando.
import { campoBusca, miniaturaDe, escolha, focaveis, interruptor } from '../pecas.js';
import { t, temTexto, el, trocar, tocar, botao, dica, marcar, escrever, normaliza, ler, motivo, temComando, def, nomeItem, numero, kg, vivo, EVENTOS_ITENS, casar, recado, mandar, andamento, menu, fecharMenu, menuAberto, arrastar, vazio, guardar, lembrar } from './comum.js';
import { comparacao } from './comparar.js';

/** Onde se veste: ordem da cabeça aos pés. */
export const SLOTS = ['cabeca', 'olhos', 'rosto', 'casaco', 'tronco', 'maos', 'cintura', 'costas', 'pernas', 'pes'];
const GRUPOS = { comer: ['comida', 'bebida', 'recipiente_liquido'], curar: ['medico', 'curativo', 'remedio', 'desinfeta', 'higiene'], brigar: ['arma', 'municao', 'arremesso', 'fogo_arma'], ferramenta: ['ferramenta', 'luz', 'acende', 'radio', 'recipiente'], vestir: ['veste', 'roupa', 'coberta', 'bolsa_mao'], ler: ['livro', 'papel', 'ler', 'mapa', 'historia', 'caderno', 'chave'], material: ['material', 'peca', 'madeira', 'sucata', 'semente', 'pilha'] };
export function grupoDe(etiquetas = []) { for (const [g, l] of Object.entries(GRUPOS)) if (etiquetas.some((e) => l.includes(e))) return g; return 'outros'; }
const PREFERE = (id) => (id === 'costas' ? 0 : id.startsWith('item:') ? 1 : id === 'bolsos' ? 2 : id === 'cintura' ? 3 : id === 'mao_dir' ? 4 : 5);

/** Descrição de item com memória curta: só pergunta de novo quando algo do item mudou ou passou meia hora de jogo. */
export function fichario(sim) {
  const feitas = new Map(); return (item) => {
    const c = `${item.tipo}|${item.qtd}|${(item.cond ?? 1).toFixed(2)}|${(item.umid || 0).toFixed(1)}|${item.usos ?? ''}|${item.liquido ? item.liquido.litros?.toFixed(2) + item.liquido.tipo : ''}|${item.itens?.length ?? ''}|${item.sujo ?? ''}|${item.sangue ?? ''}|${Math.floor(sim.tempo.minutos / 30)}`; const tem = feitas.get(item.id); if (tem?.c === c) return tem.d;
    const d0 = ler(sim.itens, 'descricao', null, item), base = def(sim, item) || {}; const q = item.qtd || 1; const d = { nome: d0?.nome || nomeItem(sim, item), detalhe: d0?.detalhe || '', frases: d0?.frases || [], kg: d0?.kg ?? (base.peso_kg || 0) * q, vol: d0?.vol ?? (base.volume_l || 0) * q, lido: !!d0?.lido, grupo: grupoDe(base.etiquetas) }; d.busca = normaliza(`${d.nome} ${d.detalhe} ${t(`paineis.grupo.${d.grupo}`)}`); if (feitas.size > 1500) feitas.clear(); feitas.set(item.id, { c, d }); return d;
  };
}
const ORDENS = { nome: (a, b) => a.d.nome.localeCompare(b.d.nome, 'pt-BR'), peso: (a, b) => b.d.kg - a.d.kg, tipo: (a, b) => a.d.grupo.localeCompare(b.d.grupo) || a.d.nome.localeCompare(b.d.nome, 'pt-BR'), estado: (a, b) => (a.item.cond ?? 1) - (b.item.cond ?? 1) || a.d.nome.localeCompare(b.d.nome, 'pt-BR'), chegada: () => 0 };

export function abrirInventario(caixa, jogo, args = {}) {
  const { sim } = jogo; const ficha = fichario(sim); let busca = '', grupo = 'tudo', ordem = lembrar('ordem', 'chegada'), perto = args.obj ? `obj:${args.obj.id ?? args.obj}` : args.onde || lembrar('perto', null), escolhidos = new Map(), atual = null, lugares = [], ultimoClique = null; const fechados = new Set(lembrar('fechados', []));
  const aviso = recado(), acao = andamento(jogo);
  // ---- partes fixas
  const pesoTexto = el('b'), pesoFrase = el('small'), trilho = el('i'); const peso = el('div.carga', { role: 'img' }, el('div.carga-trilho', trilho, el('span')), el('p', pesoTexto, pesoFrase));
  const numeros = el('div.num-faixa', { role: 'group', 'aria-label': t('tela.faixa.titulo') }), topo = el('div.inv-topo'); const maos = el('div.maos'), vestindo = el('div.vestindo'), nu = el('p.vestir-aqui', { 'data-destino': 'vestir' }), meus = el('div.lugares'); const abasPerto = el('div.abas-lugar', { role: 'tablist', 'aria-label': t('paineis.inv.perto') }), listaPerto = el('div.itens.rolagem', { 'data-lado': 'perto' }), cabPerto = el('div.lugar-cab');
  const filtro = escolha([{ id: 'tudo', texto: t('paineis.grupo.tudo') }, ...[...Object.keys(GRUPOS), 'outros'].map((g) => ({ id: g, texto: t(`paineis.grupo.${g}`) }))], 'tudo', (g) => { grupo = g; pintar(); }, { rotulo: t('paineis.inv.filtrar'), classe: 'filtros' });
  const campo = campoBusca({ dica: t('paineis.inv.buscar'), aoMudar: (x) => { busca = x; pintar(); } }); const ordenar = el('select.ordem', { 'aria-label': t('paineis.inv.ordenar'), onchange: (e) => { ordem = e.target.value; guardar('ordem', ordem); pintar(); } }, Object.keys(ORDENS).map((o) => el('option', { value: o, selected: o === ordem }, t(`paineis.ordem.${o}`))));
  const fichaNo = el('div.it-ficha.folha.bloco'); const leva = el('div.leva', { hidden: true });
  const esquerda = el('section.folha.papel.lado-meu', { 'aria-label': t('paineis.inv.comigo') }, el('header.lado-cab', el('h2.cartaz', t('paineis.inv.comigo')), peso), maos, el('div.rolagem.lado-corpo', { 'data-lado': 'meu' }, meus, el('details.vestes', { open: lembrar('vestes', true), ontoggle: (e) => guardar('vestes', e.target.open) }, el('summary', t('paineis.inv.vestindo')), vestindo, nu)));
  const direita = el('section.folha.papel.lado-perto', { 'aria-label': t('paineis.inv.perto') }, el('header.lado-cab', el('h2.cartaz', t('paineis.inv.perto'))), abasPerto, cabPerto, listaPerto);
  topo.append(campo, ordenar, filtro); topo.hidden = true; const base = el('div.inv-base', el('section.num-caixa', el('p.num-titulo', el('b', t('paineis.inv2.numeros')), el('small', t('paineis.inv2.numeros_como'))), numeros), fichaNo);
  const raiz = el('div.pb-painel.pb-inv', topo, esquerda, direita, base, leva, el('footer.pb-pe', acao, aviso)); caixa.append(raiz); dica(peso, () => peso.__exato || '');

  // ---- contas
  const meusLugares = () => lugares.filter((l) => l.meu), pertoLugares = () => lugares.filter((l) => !l.meu); const lugarDe = (id) => lugares.find((l) => l.id === id); const deQuem = (item) => lugares.find((l) => l.itens.includes(item)) || null;
  const mover = (item, de, para, qtd) => ({ item, de, para, ...(qtd ? { qtd } : {}) });
  /** Melhor lugar meu para isto, ou o motivo de nenhum servir. */
  function ondeCabe(item, de) { let porque = null; for (const l of meusLugares().filter((x) => x.id !== de && x.id !== `item:${item.id}`).sort((a, b) => PREFERE(a.id) - PREFERE(b.id))) { const m = motivo(sim, 'Mover', mover(item, de, l.id)); if (!m) return { id: l.id }; porque ??= m; } return { motivo: porque || t('paineis.inv.sem_lugar') }; }
  const passa = (item, d) => (grupo === 'tudo' || d.grupo === grupo) && (!busca || busca.split(' ').every((p) => d.busca.includes(p)));
  const preparar = (l) => { const x = l.itens.map((item) => ({ item, d: ficha(item), onde: l })).filter((q) => passa(q.item, q.d)); return ordem === 'chegada' ? x : x.sort(ORDENS[ordem]); };
  // ---- linha de item
  function criarLinha({ item }) {
    const nome = el('span.it-nome'), det = el('small.it-det'), qtd = el('b.it-qtd'), pesoI = el('span.it-kg'), selo = el('span.it-selos'); const leve = el('button.it-leva', { type: 'button', tabIndex: -1, onclick: (e) => { e.stopPropagation(); transferir([n.__d]); } });
    const n = el('div.item', { tabIndex: -1, role: 'option', 'data-arrasta': '' }, el('span.it-fig', miniaturaDe(item, { nome: nomeItem(sim, item) })), qtd, el('div.it-texto', nome, det), selo, pesoI, leve); Object.assign(n, { nome, det, qtd, pesoI, selo, leve });
    n.addEventListener('click', (e) => clicar(n.__d, e)); n.addEventListener('dblclick', () => transferir([n.__d])); n.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); const r = n.getBoundingClientRect(); escolher(n.__d); abrirMenu(n.__d, e.clientX || r.left + 60, e.clientY || r.bottom); }); return n;
  }
  function pintarLinha(n, { item, d, onde }) {
    escrever(n.nome, d.nome); escrever(n.det, d.detalhe); escrever(n.qtd, item.qtd > 1 ? `×${numero(item.qtd, 0)}` : ''); escrever(n.pesoI, kg(d.kg)); n.leve.textContent = onde.meu ? '→' : '←'; n.leve.setAttribute('aria-label', onde.meu ? t('paineis.inv.largar_isto', { nome: d.nome }) : t('paineis.inv.pegar_isto', { nome: d.nome }));
    const s = [d.lido && 'lido', (item.sangue || 0) > 0.2 && 'sangue', (item.umid || 0) > 0.5 && 'molhado', (item.cond ?? 1) < 0.25 && 'acabando', item.itens?.length && 'cheio'].filter(Boolean).join(' '); if (n.__s !== s) { n.__s = s; trocar(n.selo, s.split(' ').filter(Boolean).map((x) => el(`span.selo.${x}`, t(`paineis.selo.${x}`)))); n.classList.toggle('ensanguentado', s.includes('sangue')); }
    marcar(n, 'escolhido', escolhidos.has(item.id)); n.setAttribute('aria-selected', escolhidos.has(item.id)); marcar(n, 'indo', !!indo.get(item.id));
  }
  const indo = new Map(); // o que está na fila de transferência, para a linha ficar apagada
  // ---- escolher
  function escolher(q, somar = false) { if (!somar) escolhidos.clear(); if (somar && escolhidos.has(q.item.id)) escolhidos.delete(q.item.id); else escolhidos.set(q.item.id, q); atual = q; pintarEscolha(); }
  function clicar(q, e) {
    if (e.shiftKey && ultimoClique) { const l = ordemNaTela(); const a = l.findIndex((x) => x.item.id === ultimoClique), b = l.findIndex((x) => x.item.id === q.item.id); if (a >= 0 && b >= 0) { for (const x of l.slice(Math.min(a, b), Math.max(a, b) + 1)) escolhidos.set(x.item.id, x); atual = q; pintarEscolha(); return; } }
    ultimoClique = q.item.id; tocar('passar'); escolher(q, e.ctrlKey || e.metaKey); linhaDe(q.item.id)?.focus({ preventScroll: true });
  }
  const linhas = () => [...raiz.querySelectorAll('.item[data-arrasta]')]; const linhaDe = (id) => linhas().find((n) => n.__d?.item.id === id); const ordemNaTela = () => linhas().map((n) => n.__d);
  function pintarEscolha() { for (const n of linhas()) { const s = escolhidos.has(n.__d.item.id); marcar(n, 'escolhido', s); n.setAttribute('aria-selected', s); } pintarFicha(); pintarLeva(); }
  // ---- transferir
  /** Manda o item para o outro lado (ou para o lugar pedido). */
  function transferir(qs, para) {
    let foram = 0, porque = null; for (const q of qs) { const de = deQuem(q.item)?.id ?? q.onde.id; let alvo = para; if (!alvo) { if (q.onde.meu) alvo = pertoLugares().some((l) => l.id === perto) ? perto : 'chao'; else { const c = ondeCabe(q.item, de); if (c.motivo) { porque = c.motivo; continue; } alvo = c.id; } } if (alvo === de) continue; const r = sim.comandos.executar('Mover', mover(q.item, de, alvo)); if (r.ok) { foram++; indo.set(q.item.id, sim.segundos); } else porque = r.motivo; }
    if (foram) tocar('apertar'); else if (porque) tocar('negar'); if (porque) aviso.dizer(foram ? t('paineis.inv.foram_parte', { n: foram, motivo: porque }) : porque, foram ? 'neutro' : 'ruim'); else if (foram > 1) aviso.dizer(t('paineis.inv.foram', { n: foram }), 'bom'); if (foram) { escolhidos.clear(); atual = null; } v.sujar();
  }
  /** Liga o item ao número: a partir daí a tecla puxa ele. Vale arrastar ou apertar 1 a 5 com o item escolhido. */
  function porNumero(n, q) { if (!q?.item || q.slot || !jogo.tela?.definirAtalho) return; if (!q.onde.meu) { transferir([q]); } jogo.tela.definirAtalho(n - 1, q.item); /* a faixa conta de 0 a 4 */ tocar('apertar'); aviso.dizer(t('paineis.inv2.no_numero', { nome: ficha(q.item).nome, n }), 'bom'); v.sujar(); }
  const slotDe = (item) => def(sim, item)?.veste || def(sim, item)?.slot || null;
  function soltarEm(destino, qs) {
    const d = destino.dataset.destino; if (d.startsWith('atalho:')) return porNumero(+d.slice(7), qs[0]); if (d === 'vestir') { for (const q of qs) mandar(jogo, aviso, 'Vestir', { item: q.item }); return v.sujar(); } if (d === 'mao_dir' || d === 'mao_esq') { mandar(jogo, aviso, 'Equipar', { item: qs[0].item, mao: d === 'mao_dir' ? 'dir' : 'esq' }); return v.sujar(); }
    if (qs[0].slot) { const r = mandar(jogo, aviso, 'Despir', { slot: qs[0].slot }); if (r.ok) v.sujar(); return; } transferir(qs, d);
  }
  // ---- ações
  function acoesDe(q) {
    const l = q.slot ? [{ texto: t('paineis.inv.despir'), comando: 'Despir', args: { slot: q.slot }, motivo: motivo(sim, 'Despir', { slot: q.slot }), prioridade: 10 }] : []; for (const o of ler(sim.itens, 'acoes', [], q.item, q.onde?.id ?? 'vestindo')) if (!l.some((x) => x.texto === o.texto)) l.push(o); return l;
  }
  const fazer = (o) => { if (o.painel) return jogo.tela?.abrirPainel?.(o.painel, o.args); const r = mandar(jogo, aviso, o.comando, o.args); if (r.ok) v.sujar(); return r; };
  function abrirMenu(q, x, y) {
    const varios = escolhidos.size > 1 && escolhidos.has(q.item.id) ? [...escolhidos.values()] : null; const ops = []; if (!varios) for (const o of acoesDe(q)) ops.push({ texto: o.texto, motivo: o.motivo, sub: o.sub, cmd: o.comando, fn: () => fazer(o) });
    if (!q.slot) { const de = deQuem(q.item)?.id ?? q.onde.id; for (const l of lugares) { if (l.id === de || l.id === `item:${q.item.id}` || (/^mao_/.test(l.id) && (!varios && ops.some((o) => o.cmd === 'Equipar') || l.itens.length)) || (l.id === 'chao' && !varios && ops.some((o) => o.cmd === 'Largar'))) continue; ops.push({ texto: t(l.meu ? 'paineis.inv.guardar_em' : 'paineis.inv.por_em', { onde: l.nome }), motivo: varios ? null : motivo(sim, 'Mover', mover(q.item, de, l.id)), fn: () => transferir(varios || [q], l.id) }); } if (q.item.qtd > 1 && !varios) { const pra = q.onde.meu ? perto || 'chao' : ondeCabe({ ...q.item, qtd: 1 }, de).id; if (pra) for (const [n, chave] of [[1, 'so_um'], [Math.floor(q.item.qtd / 2), 'metade']]) if (n >= 1 && n < q.item.qtd && !(chave === 'metade' && n === 1)) ops.push({ texto: t(`paineis.inv.${chave}`, { n, onde: lugarDe(pra)?.nome ?? '' }), motivo: motivo(sim, 'Mover', mover(q.item, de, pra, n)), fn: () => { mandar(jogo, aviso, 'Mover', mover(q.item, de, pra, n)); v.sujar(); } }); } }
    menu(x, y, varios ? t('paineis.inv.n_coisas', { n: varios.length }) : ficha(q.item).nome, ops);
  }
  function pintarFicha() {
    const q = atual && (escolhidos.has(atual.item.id) || atual.slot) ? atual : null; const chave = q ? `${q.item.id}|${q.slot || deQuem(q.item)?.id}|${JSON.stringify(ficha(q.item))}|${sim.acoes?.atual ? 1 : 0}|${Math.floor(sim.segundos)}` : `nada|${lugares.length}`; if (fichaNo.__c === chave) return; const foco = fichaNo.contains(document.activeElement) ? [...fichaNo.querySelectorAll('.botao')].indexOf(document.activeElement) : -1; fichaNo.__c = chave;
    if (!q) { trocar(fichaNo, el('p.mao.ficha-vazia', t('paineis.inv.ficha_vazia'))); return; }
    const d = ficha(q.item), base = def(sim, q.item) || {}; const todas = acoesDe(q), acoes = [...todas].sort((a, b) => !!a.motivo - !!b.motivo).slice(0, 4); trocar(fichaNo, el('header.ficha-cab', miniaturaDe(q.item, { nome: d.nome }), el('div', el('h3', d.nome), el('p.fraco', [d.detalhe, `${kg(d.kg)}, ${numero(d.vol, 1)} L`].filter(Boolean).join(' · ')))), el('div.ficha-corpo.rolagem', d.lido && el('p.carimbo-lido', t('paineis.inv.ja_li')), d.frases.map((f) => el('p.mao', f)), !q.slot && comparacao(sim, q.item, meusLugares().flatMap((l) => l.itens)), !d.frases.length && base.etiquetas && el('p.mao', t(`paineis.inv.serve_${d.grupo}`)), q.item.cond !== undefined && q.item.cond < 1 && el('div.estado-traço', { 'aria-label': t('paineis.inv.estado', { n: Math.round(q.item.cond * 100) }) }, el('i', { style: { transform: `scaleX(${q.item.cond})` } }))), el('div.ficha-acoes', acoes.map((o, i) => botao(o.texto, () => fazer(o), { motivo: o.motivo, pequeno: true, classe: i ? '' : 'forte' })), !q.slot && botao(q.onde.meu ? t('paineis.inv.passar') : t('paineis.inv.pegar'), () => transferir([q]), { pequeno: true, tecla: t('paineis.tecla.enter') }), todas.length > 4 && botao(t('paineis.inv2.mais'), (e) => { const r = e.currentTarget.getBoundingClientRect(); abrirMenu(q, r.left, r.top); }, { pequeno: true, tecla: 'X' })));
    if (foco >= 0) fichaNo.querySelectorAll('.botao')[Math.min(foco, fichaNo.querySelectorAll('.botao').length - 1)]?.focus();
  }
  function pintarLeva() {
    const n = escolhidos.size; leva.hidden = n < 2; if (n < 2) return; const qs = [...escolhidos.values()]; const total = qs.reduce((s, q) => s + ficha(q.item).kg, 0); const meu = qs.every((q) => q.onde.meu);
    trocar(leva, el('span', t('paineis.inv.leva', { n, kg: kg(total) })), botao(meu ? t('paineis.inv.largar_tudo') : t('paineis.inv.pegar_estes'), () => transferir(qs), { pequeno: true, classe: 'forte' }), botao(t('paineis.inv.soltar_escolha'), () => { escolhidos.clear(); atual = null; pintarEscolha(); }, { pequeno: true }));
  }
  // ---- cabeçalho e lista de um lugar
  /** O chão não enche: aí só o peso interessa. */
  const medeLugar = (l) => l.maxVol > 0 && l.maxVol < 5000;
  const cheioDe = (l) => Math.max(l.maxKg ? l.kg / l.maxKg : 0, l.maxVol ? l.vol / l.maxVol : 0);
  /** O que mais dá para fazer com um lugar já aberto: revirar o fundo e mandar para lá o que já tem igual. */
  const mexer = (nome, a) => { mandar(jogo, aviso, nome, a); v.sujar(); };
  const objDo = (l) => (l?.id.startsWith('obj:') ? sim.mundo.objetos.get(l.id.slice(4)) || null : null);
  function extrasLugar(l) {
    if (l.meu || l.revistado === false) return []; const obj = objDo(l), r = []; if (obj && !obj.revirado && ler(sim.saque, 'temFundo', false, obj)) r.push({ texto: t('paineis.inv.revirar'), nome: 'Revirar', args: { obj }, tecla: 'R' }); if (l.id !== 'chao' && l.itens.length && !motivo(sim, 'GuardarIguais', { para: l.id })) r.push({ texto: t('paineis.inv.guardar_iguais'), nome: 'GuardarIguais', args: { para: l.id }, tecla: 'G' }); if (l.id !== 'chao' && !motivo(sim, 'GuardarTudo', { para: l.id })) r.push({ texto: t('paineis.inv.guardar_tudo'), nome: 'GuardarTudo', args: { para: l.id } }); return r.filter((x) => temComando(sim, x.nome));
  }
  /** O que vale o peso de quem está com pressa: comer, curar, brigar e trabalhar, menos o que está estragado ou no fim. */
  const presta = (q) => { const e = def(sim, q.item)?.etiquetas || []; return ['comer', 'curar', 'brigar', 'ferramenta'].includes(q.d.grupo) && (q.item.cond ?? 1) >= 0.25 && !e.includes('podre') && !e.includes('lixo') && !e.includes('vazio') && !(e.includes('comida') && ler(sim.itens, 'frescor', 1, q.item) < 0.35); };
  const filtrando = () => grupo !== 'tudo' || !!busca; const pegarEscolhidos = () => { const l = lugarDe(perto); if (!l || l.meu) return; const qs = filtrando() ? preparar(l) : l.itens.map((item) => ({ item, d: ficha(item), onde: l })).filter(presta); if (qs.length) transferir(qs); else { tocar('negar'); aviso.dizer(t('paineis.inv.nada_presta'), 'neutro'); } };
  function cabecaLugar(l) { const m = temComando(sim, 'PegarTudo') ? motivo(sim, 'PegarTudo', { de: l.id }) : t('paineis.sem_comando'); return [el('div.lugar-medida', medeLugar(l) && el('div.medida', { class: cheioDe(l) > 0.92 ? 'cheia' : '', title: `${numero(l.kg)} / ${numero(l.maxKg)} kg` }, el('i', { style: { transform: `scaleX(${Math.min(1, cheioDe(l)).toFixed(3)})` } })), medeLugar(l) && el('small', { title: medidaDe(l) }, folga(l))), !l.meu && l.itens.length > 1 && botao(t(filtrando() ? 'paineis.inv.pegar_filtro' : 'paineis.inv2.pegar_presta'), pegarEscolhidos, { classe: 'forte presta', tecla: 'E' }), !l.meu && l.itens.length > 0 && botao(t('paineis.inv.pegar_tudo'), () => { mandar(jogo, aviso, 'PegarTudo', { de: l.id }); v.sujar(); }, { motivo: m, pequeno: true, tecla: 'T' }), ...extrasLugar(l).map((x) => botao(x.texto, () => mexer(x.nome, x.args), { pequeno: true, tecla: x.tecla, motivo: motivo(sim, x.nome, x.args) }))]; }
  const medidaDe = (l) => t('paineis.inv.medida', { kg: numero(l.kg), max: numero(l.maxKg || 0, 0), vol: numero(l.vol), volmax: numero(l.maxVol, 0) });
  /** Quanto ainda cabe, em palavra. A conta exata fica na dica. */
  const folga = (l) => { const c = cheioDe(l); return t(`paineis.inv2.folga_${!l.itens.length ? 'vazio' : c < 0.7 ? 'cabe' : c < 0.95 ? 'quase' : 'cheio'}`); };
  function criarLugar(l) {
    const nome = el('span'), conta = el('small'), med = el('i'), lst = el('div.itens'); const cab = el('button.lugar-nome', { type: 'button', 'aria-expanded': 'true', onclick: () => { fechados.has(l.id) ? fechados.delete(l.id) : fechados.add(l.id); guardar('fechados', [...fechados].slice(-30)); pintar(); } }, nome, conta, el('div.medida', med)); const n = el('div.lugar', { 'data-destino': l.id }, cab, lst); return Object.assign(n, { nome, conta, med, lst, cab });
  }
  function pintarLugar(n, l) {
    const itens = preparar(l); escrever(n.nome, l.nome); escrever(n.conta, medeLugar(l) ? folga(l) : ''); n.cab.title = medeLugar(l) ? medidaDe(l) : ''; n.med.style.transform = `scaleX(${Math.min(1, cheioDe(l)).toFixed(3)})`; marcar(n.med, 'cheia', cheioDe(l) > 0.92); const f = fechados.has(l.id) && !busca; marcar(n, 'fechado', f); n.cab.setAttribute('aria-expanded', !f);
    casar(n.lst, f ? [] : itens, (q) => q.item.id, criarLinha, pintarLinha); marcar(n, 'sem-nada', !itens.length); n.lst.dataset.vazio = !f && !itens.length && l.itens.length ? t('paineis.inv.nada_filtro') : '';
  }
  function criarMao(m) { const n = el('div.mao-slot', { 'data-destino': m.id }, el('small', t(`paineis.lugar.${m.id}`)), el('div.itens')); n.lst = n.lastChild; return n; }
  function criarNumero(x) { const n = el('button.num-slot', { type: 'button', 'data-destino': `atalho:${x.n}`, onclick: () => { if (atual && !atual.slot) porNumero(x.n, atual); else aviso.dizer(t('paineis.inv2.numeros_como'), 'neutro'); } }, el('kbd', String(x.n)), el('span.num-fig'), el('small')); return n; }
  function pintarNumero(n, x) { const c = x.item ? x.item.id : ''; if (n.__c === c) return; n.__c = c; trocar(n.children[1], x.item && miniaturaDe(x.item)); n.lastChild.textContent = x.item ? ficha(x.item).nome : t(x.n === 5 ? 'paineis.inv2.num_5b' : `paineis.inv2.num_${x.n}`); n.classList.toggle('nua', !x.item); }
  function criarVeste(s) { const n = el('button.veste', { type: 'button', 'data-destino': 'vestir', 'data-arrasta': '' }, el('small', t(`paineis.slot.${s.slot}`)), el('span.veste-mini'), el('span.veste-nome')); n.addEventListener('click', () => { if (!n.__d.item) return aviso.dizer(t('paineis.inv.slot_vazio'), 'neutro'); escolhidos.clear(); atual = { item: n.__d.item, slot: n.__d.slot, onde: { id: 'vestindo', meu: true } }; pintarEscolha(); }); n.addEventListener('dblclick', () => n.__d.item && mandar(jogo, aviso, 'Despir', { slot: n.__d.slot }) && v.sujar()); n.addEventListener('contextmenu', (e) => { e.preventDefault(); if (!n.__d.item) return; const r = n.getBoundingClientRect(); abrirMenu({ item: n.__d.item, slot: n.__d.slot, onde: { id: 'vestindo', meu: true } }, e.clientX || r.left, e.clientY || r.bottom); }); return n; }
  function pintarVeste(n, s) { const c = s.item ? `${s.item.id}${ficha(s.item).detalhe}` : ''; if (n.__c === c) return; n.__c = c; n.classList.toggle('nua', !s.item); n.children[2].textContent = s.item ? ficha(s.item).nome : t('paineis.inv.nada'); trocar(n.children[1], s.item && miniaturaDe(s.item)); }

  // ---- redesenho
  function pintar() {
    lugares = ler(sim.itens, 'lugares', []); for (const [id, q] of escolhidos) { const l = lugares.find((x) => x.itens.some((i) => i.id === id)); if (!l) escolhidos.delete(id); else q.onde = l; } for (const [id, quando] of indo) if (sim.segundos - quando > 12 || !sim.acoes.atual) indo.delete(id);
    const ps = pertoLugares(); if (!ps.some((l) => l.id === perto)) perto = (ps.find((l) => l.id !== 'chao' && l.itens.length) || ps.find((l) => l.itens.length) || ps[0])?.id ?? null;
    // peso
    const p = ler(sim.itens, 'peso', { kg: 0, max: 0, volume: 0, maxVolume: 0 }); const parte = p.max ? p.kg / p.max : 0; peso.__exato = t('paineis.inv.peso', { kg: numero(p.kg), max: numero(p.max, 0) }); escrever(pesoTexto, t(`paineis.inv2.peso_${parte > 0.95 ? 'demais' : parte > 0.7 ? 'cheio' : 'leve'}`)); escrever(pesoFrase, t(`paineis.inv.peso_${parte > 1.15 ? 4 : parte > 0.95 ? 3 : parte > 0.7 ? 2 : parte > 0.35 ? 1 : 0}`)); trilho.style.transform = `scaleX(${Math.min(1, parte / 1.25).toFixed(3)})`; marcar(peso, 'demais', parte > 0.95);
    // meu lado
    const m = meusLugares(); const mao = m.filter((l) => /^mao_/.test(l.id)); casar(maos, mao.length ? mao : [], (l) => l.id, criarMao, (n, l) => { casar(n.lst, l.itens.map((item) => ({ item, d: ficha(item), onde: l })), (q) => q.item.id, criarLinha, pintarLinha); n.lst.dataset.vazio = l.itens.length ? '' : t('paineis.inv.mao_vazia'); });
    casar(meus, m.filter((l) => !/^mao_/.test(l.id)), (l) => l.id, criarLugar, pintarLugar); const veste = sim.jogador.vestindo || {}; const com = SLOTS.filter((s) => veste[s]?.tipo), sem = SLOTS.filter((s) => !veste[s]?.tipo); casar(vestindo, com.map((slot) => ({ slot, item: veste[slot] })), (s) => s.slot, criarVeste, pintarVeste); escrever(nu, sem.length ? t('paineis.inv.sem_roupa', { onde: sem.map((s) => t(`paineis.slot.${s}`).toLowerCase()).join(', ') }) : '');
    // números: o que cada tecla puxa
    const faixa = jogo.tela?.hud?.faixa; faixa?.ler?.(sim); casar(numeros, faixa ? faixa.quem.map((item, i) => ({ item, n: i + 1 })) : [], (x) => x.n, criarNumero, pintarNumero); const quantos = lugares.reduce((s, l) => s + (l.meu || l.id === perto ? l.itens.length : 0), 0); topo.hidden = quantos <= 20 && !busca && grupo === 'tudo' && !topo.contains(document.activeElement);
    // lado de lá
    casar(abasPerto, ps, (l) => l.id, (l) => { const b = el('button.aba-lugar', { type: 'button', role: 'tab', 'data-destino': l.id, onclick: () => { perto = l.id; guardar('perto', l.id === 'chao' ? 'chao' : null); tocar('papel'); pintar(); } }, el('span'), el('b')); return b; }, (n, l) => { escrever(n.firstChild, l.nome); escrever(n.lastChild, l.revistado === false ? '?' : String(l.itens.length)); marcar(n, 'atual', l.id === perto); n.setAttribute('aria-selected', l.id === perto); marcar(n, 'revistado', l.revistado && !l.itens.length); });
    const l = lugarDe(perto); listaPerto.dataset.destino = perto || ''; if (l) { const c = `${l.id}|${l.kg?.toFixed(2)}|${l.itens.length}|${l.revistado}|${!!sim.acoes.atual}|${extrasLugar(l).length}|${filtrando()}|${Math.floor(sim.segundos / 2)}`; if (cabPerto.__c !== c && !cabPerto.contains(document.activeElement)) { cabPerto.__c = c; trocar(cabPerto, cabecaLugar(l)); } } else { cabPerto.__c = ''; trocar(cabPerto); }
    const fechadoAinda = l && l.revistado === false && !l.itens.length; const obj = l?.id.startsWith('obj:') ? sim.mundo.objetos.get(l.id.slice(4)) : null; const itens = l && !fechadoAinda ? preparar(l) : []; casar(listaPerto, itens, (q) => q.item.id, criarLinha, pintarLinha);
    const estado = !l ? 'longe' : fechadoAinda ? `ver|${l.id}|${!!sim.acoes.atual}` : itens.length ? '' : l.itens.length ? 'filtro' : l.id === 'chao' ? 'chao' : 'vazio'; if (listaPerto.__e !== estado) { listaPerto.__e = estado; recadoPerto?.remove(); recadoPerto = !estado ? null : estado.startsWith('ver') ? el('div.vazio-grande', el('p', t('paineis.inv.nao_mexi')), botao(t('paineis.inv.revistar'), () => { mandar(jogo, aviso, 'AbrirRecipiente', { obj }); v.sujar(); }, { motivo: obj ? motivo(sim, 'AbrirRecipiente', { obj }) : null, classe: 'forte', tecla: 'R' }), obj && temComando(sim, 'ForcarRecipiente') && ler(sim.saque, 'trancado', false, obj) && !ler(sim.saque, 'temChave', false, obj) && botao(t('paineis.inv.forcar'), () => mexer('ForcarRecipiente', { obj }), { motivo: motivo(sim, 'ForcarRecipiente', { obj }) })) : vazio(t(`paineis.inv.vazio_${estado}`), estado === 'vazio' ? t('paineis.inv.ja_revistei') : t(`paineis.inv.vazio_${estado}_sub`)); if (recadoPerto) listaPerto.after(recadoPerto); listaPerto.hidden = !!recadoPerto; }
    arrumarFoco(); pintarEscolha();
  }
  let recadoPerto = null;
  function arrumarFoco() { const l = linhas(); if (!l.length) return; const a = l.find((n) => n === document.activeElement) || l.find((n) => n.tabIndex === 0) || l[0]; for (const n of l) if (n.tabIndex !== (n === a ? 0 : -1)) n.tabIndex = n === a ? 0 : -1; }
  raiz.addEventListener('focusin', (e) => { const n = e.target.closest?.('.item[data-arrasta]'); if (n) for (const x of linhas()) x.tabIndex = x === n ? 0 : -1; });

  // ---- teclado
  /** As setas passam também pela roupa do corpo. Cada lado anda no seu: no fim da lista não se pula para o outro. */
  function andar(d) { const a = document.activeElement, lado = direita.contains(a) ? direita : esquerda, vale = (n) => n.getClientRects().length > 0; const l = [...lado.querySelectorAll('.item[data-arrasta], .veste')].filter(vale), i = l.indexOf(a); const n = l[i < 0 ? 0 : Math.max(0, Math.min(l.length - 1, i + d))] || linhas()[0]; if (!n) return; n.focus({ preventScroll: true }); n.scrollIntoView({ block: 'nearest' }); if (n.classList.contains('veste')) { escolhidos.clear(); atual = { item: n.__d.item, slot: n.__d.slot, onde: { id: 'vestindo', meu: true } }; pintarEscolha(); } else escolher(n.__d); }
  function trocarLado(lado) { const alvo = lado === 'perto' ? listaPerto : esquerda; const n = [...alvo.querySelectorAll('.item[data-arrasta]')].sort((a, b) => Math.abs(a.getBoundingClientRect().top - (document.activeElement?.getBoundingClientRect().top || 0)) - Math.abs(b.getBoundingClientRect().top - (document.activeElement?.getBoundingClientRect().top || 0)))[0]; if (n) { n.focus({ preventScroll: true }); n.scrollIntoView({ block: 'nearest' }); escolher(n.__d); } else focaveis(alvo)[0]?.focus(); }
  /** Setas na grade: vai para o desenho mais perto naquela direção, inclusive do outro lado da folha. */
  function irPara(dx, dy) {
    const l = [...raiz.querySelectorAll('.item[data-arrasta], .veste, .num-slot')].filter((n) => n.getClientRects().length); const a = document.activeElement, r0 = l.includes(a) && a.getBoundingClientRect(); if (!r0) return l[0]?.focus(); const cx = r0.left + r0.width / 2, cy = r0.top + r0.height / 2; let n = null, melhor = Infinity;
    for (const x of l) { if (x === a) continue; const r = x.getBoundingClientRect(), ex = r.left + r.width / 2 - cx, ey = r.top + r.height / 2 - cy, frente = ex * dx + ey * dy, lado = Math.abs(ex * dy) + Math.abs(ey * dx); if (frente < 6) continue; const nota = frente + lado * 2.4; if (nota < melhor) { melhor = nota; n = x; } } if (!n) return; n.focus({ preventScroll: true }); n.scrollIntoView({ block: 'nearest' }); if (n.classList.contains('num-slot')) return;
    if (n.classList.contains('veste')) { escolhidos.clear(); atual = { item: n.__d.item, slot: n.__d.slot, onde: { id: 'vestindo', meu: true } }; pintarEscolha(); } else escolher(n.__d);
  }
  function tecla(e) {
    if (menuAberto()) return false; const escreve = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName); if (escreve || e.ctrlKey || e.altKey || e.metaKey) return false; const foco = document.activeElement?.closest?.('.item[data-arrasta]'); const q = foco?.__d || atual;
    switch (e.key) {
      case '1': case '2': case '3': case '4': case '5': if (!q || q.slot) return false; porNumero(+e.key, q); break; case 'ArrowDown': irPara(0, 1); break; case 'ArrowUp': irPara(0, -1); break; case 'PageDown': andar(8); break; case 'PageUp': andar(-8); break; case 'ArrowRight': irPara(1, 0); break; case 'ArrowLeft': irPara(-1, 0); break;
      case 'Enter': if (!foco) return false; transferir(escolhidos.size > 1 ? [...escolhidos.values()] : [foco.__d]); setTimeout(() => { if (raiz.isConnected && document.activeElement === document.body) linhas()[0]?.focus(); }, 0); break;
      case ' ': if (!foco) return false; escolher(foco.__d, true); break; case '/': topo.hidden = false; campo.campo.focus(); break;
      case 'x': case 'X': case 'ContextMenu': if (!q) return false; { const r = (foco || document.activeElement?.closest?.('.veste') || linhaDe(q.item.id))?.getBoundingClientRect(); abrirMenu(q, r ? r.left + 60 : innerWidth / 2, r ? r.bottom : innerHeight / 2); } break;
      case ',': case '.': { const l = [...abasPerto.children]; if (l.length < 2) return false; const i = l.findIndex((n) => n.classList.contains('atual')); l[(i + (e.key === '.' ? 1 : -1) + l.length) % l.length].click(); trocarLado('perto'); break; }
      case 't': case 'T': if (e.repeat) break; { const l = lugarDe(perto), o = objDo(l); if (o && l.revistado === false) { mexer('AbrirRecipiente', { obj: o }); break; } } if (perto && lugarDe(perto)?.itens.length) { mandar(jogo, aviso, 'PegarTudo', { de: perto }); v.sujar(); } break;
      case 'e': case 'E': if (e.repeat) break; if (perto && lugarDe(perto)?.itens.length > 1) pegarEscolhidos(); break;
      case 'r': case 'R': case 'g': case 'G': { const l = lugarDe(perto), o = objDo(l), k = e.key.toUpperCase(); if (k === 'R' && o && l.revistado === false) { mexer('AbrirRecipiente', { obj: o }); break; } const x = l && extrasLugar(l).find((q) => q.tecla === k); if (!x) return false; mexer(x.nome, x.args); break; }
      case 'Escape': if (escolhidos.size > 1) { escolhidos.clear(); atual = null; pintarEscolha(); break; } return false; default: return false;
    } e.preventDefault?.(); return true;
  }
  const pararArraste = arrastar(raiz, {
    pegar: (n) => { if (n.classList.contains('veste')) return n.__d.item ? { carga: [{ item: n.__d.item, slot: n.__d.slot, onde: { id: 'vestindo', meu: true } }], fantasma: el('div', miniaturaDe(n.__d.item), ficha(n.__d.item).nome) } : null; const q = n.__d; if (!escolhidos.has(q.item.id)) escolher(q); const qs = [...escolhidos.values()]; return { carga: qs, fantasma: el('div', miniaturaDe(q.item.tipo), qs.length > 1 ? t('paineis.inv.n_coisas', { n: qs.length }) : ficha(q.item).nome) }; },
    pode: (destino, qs) => { const d = destino.dataset.destino; if (!d) return false; if (d.startsWith('atalho:')) return !qs[0].slot; if (d === 'vestir') return !motivo(sim, 'Vestir', { item: qs[0].item }); if (d === 'mao_dir' || d === 'mao_esq') return !motivo(sim, 'Equipar', { item: qs[0].item, mao: d.slice(4) }); if (qs[0].slot) return !motivo(sim, 'Despir', { slot: qs[0].slot }); return qs.some((q) => (deQuem(q.item)?.id ?? q.onde.id) !== d && !motivo(sim, 'Mover', mover(q.item, deQuem(q.item)?.id ?? q.onde.id, d))); }, soltar: soltarEm,
  });
  const v = vivo(jogo, pintar, { eventos: [...EVENTOS_ITENS, 'minuto'], cada: 1.5 }); v.pintar();
  if (args.obj) { const l = lugarDe(perto); const o = l && sim.mundo.objetos.get(perto.slice(4)); if (l?.revistado === false && o && !sim.acoes.atual && !sim.acoes.fila.length && !motivo(sim, 'AbrirRecipiente', { obj: o })) { mandar(jogo, aviso, 'AbrirRecipiente', { obj: o }, { som: 'abrir' }); v.sujar(); } }
  (linhas()[0] || raiz.querySelector('.num-slot'))?.focus?.({ preventScroll: true });
  return { quadro: (dt) => { v.quadro(dt); acao.quadro(); }, fechar: () => { v.fechar(); pararArraste(); fecharMenu(false); }, tecla, estado: () => ({ lugares, perto, escolhidos: [...escolhidos.keys()], vezes: v.vezes }) };
}
