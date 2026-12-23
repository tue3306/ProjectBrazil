// Conferências do fiscal sobre os dados: o que foi pedido e não está lá, o que está lá e ninguém lê, item sem origem ou sem uso, receita impossível, modelo, som e prédio.
import { campo } from './leitor.js'; import { casa } from './codigo.js';
const daMecanica = (c) => /^jogo\/(?:sim|actors)\//.test(c), esquema = (c) => c.startsWith('jogo/core/esquemas');
const liso = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Índice do código: onde cada palavra aparece como texto, como campo lido (.x, { x } = ...) e como nome de campo escrito (x:). */
function indice(P) {
  if (P.indice) return P.indice; const texto = new Map(), lido = new Map(), escrito = new Map(); const por = (m, k, c, l) => { let v = m.get(k); if (!v) m.set(k, (v = [])); v.push({ c: c.caminho, l }); };
  for (const c of P.jogo) {
    if (esquema(c.caminho)) continue;
    c.p.forEach((k, i) => { if (k.t === 'str') { if (c.eh(i + 1, ':') && c.eh(c.dono[i], '{') && (c.eh(i - 1, '{') || c.eh(i - 1, ','))) por(escrito, k.v, c, k.l); else por(texto, k.v, c, k.l); } else if (k.t === 'id') { if (c.eh(i - 1, '.') || c.eh(i - 1, '?.')) por(c.eh(i + 1, '=') ? escrito : lido, k.v, c, k.l); else if (c.eh(i + 1, ':') && c.eh(c.dono[i], '{') && (c.eh(i - 1, '{') || c.eh(i - 1, ','))) por(escrito, k.v, c, k.l); } });
    for (const l of c.decl.values()) for (const d of l) if (typeof d.chave === 'string') por(lido, d.chave, c, d.fn?.l ?? c.linha(d.escopo[0]));
  }
  return (P.indice = { texto, lido, escrito, em: (m, k, onde) => (m.get(k) || []).some((x) => onde(x.c)) });
}
/** Valores que chegam ao primeiro argumento (ou a um campo dele) das chamadas com estes nomes. donos: nomes aceitos antes do ponto. */
function ida(P, nomes, { donos, campo: qual, n = 0, onde = () => true } = {}) { const s = []; for (const c of P.jogo) if (!esquema(c.caminho) && onde(c.caminho)) for (const k of c.chamadas) if (nomes.includes(k.nome) && k.args[n] && !k.novo && (!donos || donos.includes(k.membro ? c.p[k.i - 2]?.v : null))) s.push([c, ...k.args[n], qual ? { modo: 'chave', chave: qual } : undefined]); return P.projeto.seguir(s); }
const serve = (r, id) => r.exatos.some((v) => v.v === id) || r.moldes.some((m) => m.partes.some((x) => x && x.length > 2) && casa(m.partes).test(id));
const linhaDe = (d, id) => d?.campos.find((k) => !k.caminho.length && k.chave === id)?.l || 1;
const tabela = (P, nome) => P.dados[nome]?.valor || {}; const linhas = (P, nome) => Object.entries(tabela(P, nome));
const nomeDe = (P, x) => { const v = P.textos.pt_BR.get(x?.nome)?.v ?? x?.nome; return typeof v === 'string' ? v : Array.isArray(v) ? String(v[0]) : ''; };

// ---- o que foi pedido e precisa estar nos dados ----------------------------------------------------------------
const PEDIDOS = {
  profissoes: ['seção 7.1 do prompt mestre', 'profissão', 'pedreiro, enfermagem, motoboy, eletricista, merendeira, agricultor, mecanic, servidor, gari, vigilante, professor, desempregad'],
  tracos: ['seção 7.2 do prompt mestre', 'traço', 'sono leve, sono pesado, ronc, insone|insonia, avestruz, alergic, enxerga mal|miope, ouvido bom|bom ouvido, altura, planta, calm, ansios, forte, asma, destrambelhad'],
  habilidades: ['seção 7.3 do prompt mestre', 'habilidade', 'furtividade, pontaria, primeiros socorros, cozinha, conservacao, agricultura, pesca, carpintaria, alvenaria, eletrica, hidraulica, mecanica, costura, eletronica, escalada, corrida, lideranca'],
  doencas: ['seção 6.4 do prompt mestre', 'doença', 'dengue, leptospirose, diarreia, tetano, gripe, pneumonia, cobra, escorpiao, aranha, insolacao'],
  ferimentos: ['seção 6.2 do prompt mestre', 'ferimento', 'arranhao, corte, perfuracao, mordida, queimadura, contusao, entorse, fratura, bolha, corpo estranho'],
  grupos: ['seção 11 do prompt mestre', 'grupo', 'associacao da alvorada, turno da noite, comboio, condominio lago sereno, povo da vereda, reparticao'],
  cultivos: ['seção 13.2 do prompt mestre', 'cultivo', 'mandioca, milho, feijao, abobora, couve, tomate, banana, cana, erva'],
  receitas: ['seção 13.1 do prompt mestre', 'prato', 'arroz e feijao|arroz com feijao|feijao com arroz, cuscuz, tapioca, farofa, moqueca, galinhada, feijoada, canjica, pao de queijo, caldo de mandioca|caldo de aipim, cafe'],
};
function ausentes({ P, achar }) {
  let n = 0; for (const [nome, d] of Object.entries(P.dados)) if (!d.erro && !Object.keys(d.valor || {}).length) achar('dado_ausente', nome, d.caminho, 1, `${d.caminho} está vazio: nada disso existe no jogo ainda`);
  for (const [nome, qual] of [['predios', 'prédio'], ['veiculos', 'veículo'], ['animais', 'animal'], ['sons', 'som']]) { const v = tabela(P, nome); for (const [id] of P.contrato[nome]) { n++; if (!v[id]) achar('dado_ausente', `${nome}.${id}`, P.dados[nome]?.caminho || `jogo/data/${nome}.json`, 1, `falta o ${qual} "${id}", que está na lista fixa do contrato`); } }
  const op = tabela(P, 'opcoes'); const T = op.tabela || op; for (const [id, l] of P.contrato.opcoes) { n++; if (!Object.hasOwn(T, id)) achar('dado_ausente', `opcoes.${id}`, 'docs/CONTRATO.md', l, `a opção de mundo "${id}", combinada no contrato, não está em data/opcoes.json`); }
  if (P.dados.opcoes) { const tem = liso(JSON.stringify(op) + [...P.textos.pt_BR].filter(([k]) => /predef|opcao/.test(k)).map(([, o]) => o.v).join('|')); for (const p of ['primeira viagem', 'vida dura', 'sem choro', 'construcao']) { n++; if (!tem.includes(p) && !tem.includes(p.replace(' ', '_'))) achar('dado_ausente', `opcoes.${p}`, 'jogo/data/opcoes.json', 1, `falta a predefinição "${p}", da seção 21 do prompt mestre`); } }
  for (const [nome, [onde, qual, lista]] of Object.entries(PEDIDOS)) { const L = linhas(P, nome).flatMap(([id, x]) => (id === nome && x && typeof x === 'object' ? Object.entries(x) : [[id, x]])); if (!L.length) continue; const nomes = L.map(([id, x]) => liso(`${id.replaceAll('_', ' ')} | ${nomeDe(P, x)}`)); for (const p of lista.split(', ')) { n++; if (!nomes.some((s) => p.split('|').some((q) => s.includes(q)))) achar('dado_ausente', `${nome}.${p}`, P.dados[nome].caminho, 1, `falta ${qual} "${p.split('|')[0]}", pedido na ${onde}`); } }
  // Código que pede um id que não está nos dados
  /** Nome de uso interno que um balanceamento liga ao nome de verdade: balance/combate.habilidades = { tiro: 'pontaria' }. */
  const apelido = (nome, v, id) => Object.entries(P.dados).some(([n, d]) => n.startsWith('balance/') && d.valor?.[nome] && Object.hasOwn(d.valor[nome], id) && Object.hasOwn(v, d.valor[nome][id]));
  const pede = (r, nome, qual, donoDe) => { const v = donoDe || tabela(P, nome); if (!Object.keys(v).length) return; const vistos = new Set(); for (const x of r.exatos) if (!x.numero && !x.longe && /^[a-z][a-z0-9_]*$/.test(x.v) && !Object.hasOwn(v, x.v) && !apelido(nome, v, x.v) && !vistos.has(x.v)) { vistos.add(x.v); achar('dado_ausente', `${nome}:${x.v}`, x.c.caminho, x.l, `pede ${qual} "${x.v}", que não existe em data/${nome}.json`); } };
  pede(ida(P, ['nivel', 'usar'], { donos: ['habilidades'] }), 'habilidades', 'a habilidade'); pede(ida(P, ['adoecer'], { donos: ['saude'] }), 'doencas', 'a doença'); pede(ida(P, ['tem'], { donos: ['habilidades'] }), 'tracos', 'o traço');
  pede(ida(P, ['criar'], { donos: ['itens'] }), 'itens', 'o item'); pede(ida(P, ['objeto'], { donos: ['planta', 'p', 'pl'] }), 'moveis', 'o objeto'); pede(ida(P, ['por'], { donos: ['mundo'], campo: 'tipo' }), 'moveis', 'o objeto');
  return { pedidos: n };
}

// ---- o que está nos dados e ninguém lê ---------------------------------------------------------------------------
const DESCRITIVO = new Set(['nome', 'nome_m', 'nome_f', 'texto', 'descricao', 'vantagem', 'desvantagem', 'custo', 'pontos', 'incompativel', 'grupo', 'icone', 'escolha', 'trauma', 'fora_de']);
function leitores({ P, achar }) {
  const I = indice(P); const fora = (c) => daMecanica(c) && c !== 'jogo/sim/efeitos.js' && c !== 'jogo/sim/pessoa.js'; const noCodigo = (id, onde = fora) => I.em(I.texto, id, onde) || I.em(I.lido, id, onde);
  const emDados = (id, menos) => Object.entries(P.dados).some(([n, d]) => !menos.includes(n) && (d.folhas.some((f) => f.v === id) || d.campos.some((k) => k.chave === id)));
  // Efeito de traço e profissão: alguém precisa perguntar por ele
  const efeitos = ida(P, ['efeito', 'fator', 'ef', 'efeitos'], { onde: (c) => daMecanica(c) && c !== 'jogo/sim/efeitos.js' }); const lidoE = (e) => serve(efeitos, e) || I.em(I.lido, e, (c) => fora(c) && /efeito/.test(c)); const quem = new Map(), mudos = new Set();
  for (const [arq, qual] of [['tracos', 'o traço'], ['profissoes', 'a profissão']]) for (const [id, x] of linhas(P, arq)) {
    const es = Object.keys(x.efeitos || {}); for (const e of es) { if (!quem.has(e)) quem.set(e, []); quem.get(e).push([arq, id, qual]); }
    const vale = es.some(lidoE) || noCodigo(id) || (x.habilidades && I.em(I.lido, 'habilidades', daMecanica)) || Object.keys(x).some((k) => !DESCRITIVO.has(k) && !['efeitos', 'habilidades', 'some', 'sem'].includes(k) && I.em(I.lido, k, daMecanica) && (!Array.isArray(x[k]) || x[k].length)); if (!vale) { mudos.add(id); achar('dado_sem_leitor', `${arq}.${id}`, P.dados[arq].caminho, linhaDe(P.dados[arq], id), `${qual} "${id}" não muda nada: nenhum sistema lê ${es.length ? `o que ele traz (${es.slice(0, 6).join(', ')})` : 'este id'}`); }
  }
  for (const [e, l] of quem) if (l.some((x) => !mudos.has(x[1])) && !lidoE(e) && !noCodigo(e, (c) => fora(c) && /habilidades|medos|jogador/.test(c))) { const [arq, id] = l[0]; achar('dado_sem_leitor', `efeito.${e}`, P.dados[arq].caminho, linhaDe(P.dados[arq], id), `o efeito "${e}" não é lido por nenhum sistema (está em ${l.slice(0, 5).map((x) => x[1]).join(', ')}${l.length > 5 ? ` e mais ${l.length - 5}` : ''})`); }
  // Habilidade: alguém consulta o nível, e alguém faz aprender
  const nivel = ida(P, ['nivel'], { donos: ['habilidades'] }), usar = ida(P, ['usar'], { donos: ['habilidades'] }); const soDados = ['habilidades', 'profissoes', 'tracos'];
  for (const [id] of linhas(P, 'habilidades')) { const l = linhaDe(P.dados.habilidades, id); if (!serve(nivel, id) && !emDados(id, soDados) && !I.em(I.texto, id, (c) => daMecanica(c) && !/habilidades/.test(c))) achar('dado_sem_leitor', `habilidades.${id}`, 'jogo/data/habilidades.json', l, `nenhum sistema consulta a habilidade "${id}": subir de nível não muda nada`); else if (!serve(usar, id) && !emDados(id, soDados) && !I.em(I.texto, id, daMecanica)) achar('dado_sem_leitor', `habilidades.${id}`, 'jogo/data/habilidades.json', l, `nenhuma ação treina a habilidade "${id}"`); }
  // Doença: alguém precisa poder pegar
  const pega = ida(P, ['adoecer', 'pegar', 'comecar'], { donos: ['saude', 'this', 'doencas', 's'] }); for (const [id, x] of linhas(P, 'doencas')) if (!serve(pega, id) && !I.em(I.texto, id, daMecanica) && !emDados(id, ['doencas']) && !(typeof x.origem === 'string' && I.em(I.texto, x.origem, daMecanica))) achar('dado_sem_leitor', `doencas.${id}`, 'jogo/data/doencas.json', linhaDe(P.dados.doencas, id), `ninguém no jogo pega "${id}": nenhum sistema chama saude.adoecer com ela`);
  for (const [id] of linhas(P, 'ferimentos')) if (!I.em(I.texto, id, daMecanica) && !I.em(I.escrito, id, daMecanica) && !emDados(id, ['ferimentos'])) achar('dado_sem_leitor', `ferimentos.${id}`, 'jogo/data/ferimentos.json', linhaDe(P.dados.ferimentos, id), `nada no jogo causa o ferimento "${id}"`);
  // Opção de mundo: sim.opcoes.x, const { x } = sim.opcoes, const o = sim.opcoes; o.x
  const lidas = new Set(); for (const c of P.jogo) { if (esquema(c.caminho) || /^jogo\/(?:ui|render)\//.test(c.caminho) || /sim\/opcoes\.js$/.test(c.caminho)) continue;
    const eOpcoes = (a, b) => b > a && (c.p[b - 1].v === 'opcoes' && c.p[b - 1].t === 'id' && !c.eh(b, '(') || (c.eh(b - 1, '}') && c.p.slice(a, b).some((k, i) => k.v === 'opcoes' && c.eh(a + i + 1, '||')))); const apelidos = new Map([['opcoes', null]]); for (const [nome, l] of c.decl) for (const d of l) if (d.tipo === 'valor' && d.expr && eOpcoes(...d.expr)) apelidos.set(nome, d); else if (d.tipo === 'parte' && d.expr && eOpcoes(...d.expr)) lidas.add(d.chave);
    c.p.forEach((k, i) => { if (k.t !== 'id' || !apelidos.has(k.v)) return; const d = apelidos.get(k.v); if (d && c.achar(k.v, i) !== d) return; if ((c.eh(i + 1, '.') || c.eh(i + 1, '?.')) && c.p[i + 2]?.t === 'id') lidas.add(c.p[i + 2].v); const j = c.eh(i + 1, '[') ? i + 1 : c.eh(i + 1, '?.') && c.eh(i + 2, '[') ? i + 2 : -1; if (j > 0) { const r = P.projeto.seguir([[c, j + 1, c.par[j]]]); for (const x of r.exatos) lidas.add(x.v); } }); }
  const op = tabela(P, 'opcoes'); const ids = new Set([...P.contrato.opcoes.keys(), ...Object.keys(op.tabela || {})]); for (const id of ids) if (!lidas.has(id)) { const d = P.dados.opcoes; const k = d?.campos.find((x) => x.chave === id && x.caminho.at(-1) === 'tabela'); achar('dado_sem_leitor', `opcoes.${id}`, k ? d.caminho : 'docs/CONTRATO.md', k?.l || P.contrato.opcoes.get(id) || 0, `a opção de mundo "${id}" aparece na tela e nenhum sistema lê sim.opcoes.${id}: mexer nela não muda a partida`); }
  return { opcoesLidas: lidas.size, efeitos: quem.size };
}

// ---- itens, receitas e construções -------------------------------------------------------------------------------
/** Lê "arroz_1kg*0.35kg", "#faca|tesoura", "~gasolina*0.2l" → [{ modo, id }] ou null se não é ingrediente. */
export function pedido(s) { const l = []; for (const q of String(s).split('|')) { const m = /^\s*([#~@]?)([a-z][a-z0-9_]*)(?:\s*[*x:]\s*\d+(?:\.\d+)?\s*(?:kg|g|l|ml|u|un)?)?\s*$/.exec(q); if (!m) return null; l.push({ modo: { '#': 'etiqueta', '~': 'liquido', '@': 'marca' }[m[1]] || 'id', id: m[2] }); } return l; }
const SAIDA = /^(?:da|rende|resultado|produz|produto|saida|sai|vira|colhe|seco|volta|devolve|deixa|sobra|carcaca|dropa|solta|faz|cria|ganha|resulta|serve)$/, ENTRADA = /^(?:papeis|aceita|precisa|usa|ingredientes?|ferramentas?|materiais|material|gasta|pede|consome|etapas|insumos|com|requer)$/;
const NEUTRO_ETIQUETA = new Set(['seco', 'lata', 'fresco', 'salgado', 'doce', 'limpo', 'sujo', 'metal', 'plastico', 'madeira', 'vidro', 'pano', 'papel', 'raro', 'vazio', 'podre', 'lixo', 'material', 'leve', 'pesado', 'fragil', 'eletronico', 'tecido', 'comida', 'cozinha']);
const NEUTRO_CAMPO = new Set(['nome', 'peso_kg', 'volume_l', 'etiquetas', 'material', 'loot', 'loot_qtd', 'loot_unico', 'validade_dias', 'umidade_critica', 'cores', 'deixa', 'rigido', 'calor_critico', 'vem', 'vazio', 'preco', 'valor', 'raridade', 'capuz', 'impermeavel', 'modelo', 'icone', 'descricao', 'cor']);

function economia(P) {
  if (P.economia) return P.economia; const itens = tabela(P, 'itens'), I = indice(P); const eItem = (s) => typeof s === 'string' && Object.hasOwn(itens, s); const origem = new Map(), uso = new Map(), pedidas = new Map(); const por = (m, id, o) => { if (!m.has(id)) m.set(id, o); };
  // Loot: o item diz em que fontes aparece, a tabela diz que fontes cada recipiente usa, e alguém precisa usar a tabela
  const L = P.dados.loot; const vivas = new Set(), mortas = new Map(); if (L) { const refer = new Set(); for (const [n, d] of Object.entries(P.dados)) if (n !== 'loot' && n !== 'itens') for (const f of d.folhas) if (typeof f.v === 'string' && Object.hasOwn(L.valor, f.v)) refer.add(f.v); for (const id of Object.keys(L.valor)) if (I.em(I.texto, id, (c) => /^jogo\/(?:sim|actors|world)\//.test(c)) || I.em(I.lido, id, daMecanica) && /^_|geral|comum/.test(id)) refer.add(id);
    for (const k of L.campos) { const t = k.caminho[0] ?? k.chave; if (refer.has(t)) vivas.add(k.chave); else mortas.set(k.chave, t); } for (const f of L.folhas) if (typeof f.v === 'string' && refer.has(f.caminho[0])) vivas.add(f.v); for (const id of refer) vivas.add(id); P.lootSemUso = Object.keys(L.valor).filter((id) => !refer.has(id)); }
  for (const [id, x] of Object.entries(itens)) { const l = Array.isArray(x.loot) ? x.loot : typeof x.loot === 'string' ? [x.loot] : Object.entries(x.loot || {}).filter(([, n]) => n !== 0).map(([k]) => k); if (l.some((f) => vivas.has(f))) origem.set(id, 'loot'); if (vivas.has(id)) por(origem, id, 'loot'); }
  // Roupa rara: sim/roupas_raras.js põe a peça no móvel e no prédio da ficha. Só conta se o sistema lê a ficha e os dois existem.
  { const R = tabela(P, 'balance/raras'), casas = tabela(P, 'predios'), guarda = new Set(Object.values(tabela(P, 'moveis')).map((m) => m?.recipiente?.loot)); if (I.em(I.texto, 'balance/raras', daMecanica) && (R.moveis || []).some((m) => guarda.has(m))) for (const [id, x] of Object.entries(R.pecas || {})) if (eItem(id) && x.peso > 0 && (x.predios || []).some((q) => Object.hasOwn(casas, q))) por(origem, id, `${P.dados['balance/raras'].caminho}`); }
  // Outros dados e o próprio código
  for (const [n, d] of Object.entries(P.dados)) { if (['itens', 'loot', 'receitas', 'construcoes'].includes(n)) continue; const ver = (s, cam, l) => { if (!eItem(s)) return; const perto = [...cam].reverse().find((x) => typeof x === 'string' && (SAIDA.test(x) || ENTRADA.test(x) || /^(?:sementes|dieta|quer|compra|remedios|pecas|poe|acessorios)$/.test(x))); if (perto && !SAIDA.test(perto)) por(uso, s, `${d.caminho}:${l}`); else { por(origem, s, `${d.caminho}:${l}`); if (/^(?:quer|procura|falta)/.test(perto || '')) por(uso, s, `${d.caminho}:${l}`); } }; for (const f of d.folhas) ver(f.v, f.caminho, f.l); for (const k of d.campos) ver(k.chave, k.caminho, k.l); }
  for (const [s, l] of I.texto) if (eItem(s)) for (const o of l) if (/^jogo\/(?:sim|actors|world)\//.test(o.c)) { por(origem, s, `${o.c}:${o.l}`); por(uso, s, `${o.c}:${o.l}`); } for (const [s, l] of I.escrito) if (eItem(s)) for (const o of l) if (daMecanica(o.c)) por(origem, s, `${o.c}:${o.l}`);
  for (const x of Object.values(itens)) for (const c of ['deixa', 'vazio', 'vem', 'rasga', 'vira', 'desmonta', 'podre']) for (const q of [x[c]].flat()) { const l = typeof q === 'string' ? [q] : q && typeof q === 'object' ? Object.keys(q).concat(Object.values(q).filter((v) => typeof v === 'string')) : []; for (const id of l) if (eItem(id)) por(origem, id, 'sobra de outro item'); }
  // Receitas e obras: o que pedem e o que rendem. O nome do campo diz de que lado está; sem campo conhecido, não é ingrediente
  const lado = (cam) => { const l = cam.filter((k) => typeof k === 'string'); let q = l.at(-1); if (q === 'id' && l.at(-2) === 'etapas') return null; /* nome da etapa, não é material */ if (q === 'material' && l.length === 1) return null; /* de que a peça é feita, não o que ela gasta */ if (/^(?:item|id|tipo|oque|de)$/.test(q)) q = l.at(-2); return !q ? null : SAIDA.test(q) ? 'sai' : /^(?:aceita|um_de|qualquer|ou)$/.test(q) || ENTRADA.test(q) ? 'entra' : null; };
  const ler = (arq, id, x) => { const pede = [], rende = new Set(), opcionais = [], ruins = []; const entra = (q, cam, opc) => (opc ? opcionais : pede).push({ q, onde: cam.filter((k) => k !== 'aceita').map((k) => (typeof k === 'number' ? k + 1 : k)).join(' › ') });
    const andar = (v, cam, opc) => { const l = lado(cam);
      if (typeof v === 'string') { if (!l) return; const q = pedido(v); if (!q) { if (l === 'entra' && /[a-z]/i.test(v)) ruins.push(v); return; } if (l === 'sai') for (const o of q) { if (o.modo === 'id') rende.add(o.id); } else entra(q, cam, opc); return; }
      if (Array.isArray(v)) { if (l === 'entra' && v.length && v.every((q) => typeof q === 'string') && /^(?:aceita|um_de|qualquer|ou)$/.test(cam.at(-1))) { for (const q of v) if (!pedido(q)) ruins.push(q); const q = v.flatMap((e) => pedido(e) || []); if (q.length) entra(q, cam, opc); return; } v.forEach((q, n) => andar(q, [...cam, n], opc)); return; }
      if (v && typeof v === 'object') { const o2 = opc || v.opcional === true || v.min === 0; const chaves = Object.keys(v); const mapa = l && typeof cam.at(-1) === 'string' && !/^(?:etapas|papeis)$/.test(cam.at(-1)) && chaves.length && chaves.every((k) => typeof v[k] === 'number' || (Array.isArray(v[k]) && v[k].every((n) => typeof n === 'number'))) && !chaves.some((k) => /^(?:n|qtd|quanto|min|max|chance)$/.test(k)); if (mapa) { for (const k of chaves) andar(k, cam, o2); return; } for (const k of chaves) andar(v[k], [...cam, k], o2); } };
    andar(x, [], false); return { arq, id, x, pede, rende, opcionais, ruins }; };
  const obras = [...linhas(P, 'receitas').map(([id, x]) => ler('receitas', id, x)), ...linhas(P, 'construcoes').map(([id, x]) => ler('construcoes', id, x))];
  // Quem dá para ter: loot, natureza, gente e código primeiro; depois o que sai de receita que dá para fazer
  const ha = new Set(origem.keys()); const liquidos = new Set(['agua']); for (const o of obras) for (const { q } of [...o.pede, ...o.opcionais]) for (const w of q) if (w.modo === 'liquido' && (I.em(I.texto, w.id, (c) => /^jogo\/(?:sim|actors|world)\//.test(c)) || Object.entries(P.dados).some(([n, d]) => !['receitas', 'construcoes'].includes(n) && d.folhas.some((f) => f.v === w.id && f.caminho.some((k) => /liquid|vem|tanque|combust/.test(k)))))) liquidos.add(w.id); const marcas = new Set(Object.keys(tabela(P, 'moveis'))); for (const m of Object.values(tabela(P, 'moveis'))) for (const k of m.marcas || []) marcas.add(k);
  const dePor = new Map(); const funcoes = P.dados['balance/oficio']?.valor?.funcoes || {}; const comTag = (t) => { if (!dePor.has(t)) { const l = Object.keys(itens).filter((i) => itens[i].etiquetas?.includes(t)); dePor.set(t, l); for (const m of funcoes[t]?.medidas || []) for (const w of pedido(m) || []) if (w.modo === 'id') l.push(w.id); else if (w.id !== t) l.push(...comTag(w.id)); } return dePor.get(t); };   // "#amarra" pode ser função de balance/oficio
  const tem = (w) => (w.modo === 'liquido' ? liquidos.has(w.id) : ha.has(w.id) || marcas.has(w.id) || (!Object.hasOwn(itens, w.id) && (w.id === 'agua' || comTag(w.id).some((i) => ha.has(i)))));
  for (const o of obras) for (const { q } of [...o.pede, ...o.opcionais]) for (const w of q) { if (w.modo === 'liquido') continue; if (Object.hasOwn(itens, w.id)) por(uso, w.id, `${o.arq} › ${o.id}`); else { pedidas.set(w.id, o.id); for (const i of comTag(w.id)) por(uso, i, `${o.arq} › ${o.id}`); } }
  for (let mudou = true; mudou;) { mudou = false; for (const o of obras) if (o.arq === 'receitas' && !o.feita && o.pede.every((e) => e.q.some(tem))) { o.feita = true; mudou = true; for (const r of o.rende) if (eItem(r) && !ha.has(r)) { ha.add(r); origem.set(r, `receita ${o.id}`); } } }
  return (P.economia = { itens, origem, uso, pedidas, obras, tem, ha, vivas, comTag, marcas });
}
function itens({ P, vivo, achar }) {
  const E = economia(P), I = indice(P), d = P.dados.itens; if (!d) return {}; const comandos = new Set(vivo?.comandosVivos || []); const le = (c) => /^jogo\/(?:sim|actors)\//.test(c); const deDados = new Set(); for (const [n, x] of Object.entries(P.dados)) if (!['itens', 'loot', 'receitas', 'construcoes', 'moveis'].includes(n)) for (const f of x.folhas) if (typeof f.v === 'string' && f.caminho.some((k) => /etiqueta|remedios|cuida|aceita|dieta|quer|precisa/.test(k))) deDados.add(f.v.replace(/^#/, ''));
  for (const [id, x] of Object.entries(E.itens)) {
    const l = linhaDe(d, id); if (!E.ha.has(id)) { const f = Object.keys(x.loot || {}); const r = E.obras.filter((o) => o.rende.has(id)); achar('item_sem_origem', id, d.caminho, l, `ninguém nunca encontra "${nomeDe(P, x) || id}": ${r.length ? `só sai de receita impossível (${r.map((o) => o.id).join(', ')})` : f.length ? `as fontes de loot dele (${f.join(', ')}) não estão em nenhum recipiente do jogo` : 'não está em loot, receita, venda, bicho, plantio nem início'}`); }
    if (E.uso.has(id)) continue; const etq = x.etiquetas || []; if (etq.some((e) => E.pedidas.has(e))) continue; if (etq.some((e) => !NEUTRO_ETIQUETA.has(e) && (I.em(I.texto, e, le) || deDados.has(e)))) continue; if (etq.includes('comida') && x.kcal > 0 && I.em(I.lido, 'kcal', le)) continue;
    if (Object.keys(x).some((k) => !NEUTRO_CAMPO.has(k) && x[k] !== 0 && x[k] !== false && (k === 'texto' || k === 'paginas' ? comandos.has('LerItem') || !vivo?.ligou && I.em(I.texto, 'LerItem', le) : I.em(I.lido, k, le)))) continue;
    achar('item_sem_uso', id, d.caminho, l, `"${nomeDe(P, x) || id}" não serve para nada: nenhuma receita, obra, conserto ou sistema usa o id, as etiquetas (${etq.join(', ')}) ou os campos dele`);
  }
  for (const id of P.lootSemUso || []) achar('item_sem_origem', `loot.${id}`, P.dados.loot.caminho, linhaDe(P.dados.loot, id), `a tabela de loot "${id}" não é usada por nenhum móvel, veículo ou sistema`);
  return { itens: Object.keys(E.itens).length, comOrigem: E.ha.size };
}
function receitas({ P, achar }) {
  const E = economia(P); const H = tabela(P, 'habilidades'), moveis = tabela(P, 'moveis'); const dizer = (w) => (w.modo === 'etiqueta' ? `algo com a etiqueta "${w.id}"` : w.modo === 'liquido' ? `líquido "${w.id}"` : `"${w.id}"`);
  for (const o of E.obras) {
    const tipo = o.arq === 'receitas' ? 'receita_impossivel' : 'construcao_impossivel', qual = o.arq === 'receitas' ? 'a receita' : 'a construção'; const d = P.dados[o.arq], l = linhaDe(d, o.id); const nao = (t) => achar(tipo, o.id, d.caminho, l, `${qual} "${o.id}" ${t}`);
    if (o.ruins.length) { nao(`tem ingrediente mal escrito: "${o.ruins[0]}"`); continue; }
    const falta = o.pede.find((e) => !e.q.some(E.tem)); if (falta) { const q = falta.q.map(dizer).join(' ou '); const nunca = falta.q.every((w) => w.modo !== 'liquido' && !Object.hasOwn(E.itens, w.id) && !E.comTag(w.id).length); nao(`pede ${q} (${falta.onde}), que ${nunca ? 'não existe nos dados' : 'ninguém consegue no jogo'}`); continue; }
    if (!o.pede.length && !o.opcionais.length) { nao('não pede ingrediente nem material nenhum que eu reconheça'); continue; } for (const r of o.rende) if (!Object.hasOwn(E.itens, r) && !Object.hasOwn(moveis, r) && o.arq === 'receitas' && !E.marcas.has(r)) { nao(`rende "${r}", que não existe em itens.json`); break; }
    const hs = []; const ver = (v, k) => { if (!v) return; if (typeof v === 'string') { const m = /^([a-z_]+)(?:[*: ]+(\d+))?$/.exec(v); if (m) hs.push([m[1], +(m[2] || 0)]); } else if (Array.isArray(v)) { if (typeof v[0] === 'string' && typeof v[1] === 'number') hs.push([v[0], v[1]]); else v.forEach((x) => ver(x)); } else if (v.id) hs.push([v.id, v.nivel ?? v.quer ?? 0]); else for (const [a, b] of Object.entries(v)) if (typeof b === 'number') hs.push([a, b]); }; ver(o.x.habilidade); ver(o.x.habilidades); if (Object.keys(H).length) for (const [h, n] of hs) { if (!Object.hasOwn(H, h)) nao(`pede a habilidade "${h}", que não existe`); else if (n > 10) nao(`pede ${h} no nível ${n}, e o máximo é 10`); }
    if (o.arq === 'construcoes') { const m = o.x.movel || o.x.vira || o.x.objeto; if (typeof m === 'string' && !Object.hasOwn(moveis, m)) nao(`ergue "${m}", que não existe em moveis.json`); }
    // Receita que precisa ser aprendida: por nível, profissão, livro que exista no jogo, ou alguém que ensina
    const a = o.x.aprende; const citada = () => Object.entries(P.dados).some(([n, q]) => n !== o.arq && n !== 'itens' && (q.folhas.some((f) => f.v === o.id) || q.campos.some((k) => k.chave === o.id))) || (indice(P).texto.get(o.id) || []).length > 0; const livro = (id) => E.ha.has(id) || Object.entries(E.itens).some(([i, x]) => x.ensina === id && E.ha.has(i));
    if (a && typeof a === 'object' && !((a.nivel !== undefined && a.nivel <= 10) || [a.profissao].flat().some((p) => Object.hasOwn(tabela(P, 'profissoes'), p)) || (a.origem && [a.origem].flat().length) || [a.livro].flat().some(livro) || citada())) nao(`precisa ser aprendida${a.livro ? ` no livro "${a.livro}", que ninguém encontra` : ''}, e nenhum nível, profissão, programa ou pessoa ensina`); else if (o.x.conhecida === false && !a && !citada()) nao('precisa ser aprendida, e ninguém ensina');
  }
  return { receitas: E.obras.filter((o) => o.arq === 'receitas').length, construcoes: E.obras.filter((o) => o.arq === 'construcoes').length };
}

// ---- modelos ------------------------------------------------------------------------------------------------------
function modelos({ P, vivo, achar }) {
  const tem = new Set(Object.keys(vivo?.modelos || {})); for (const c of P.jogo) if (/^jogo\/render\/modelos\//.test(c.caminho)) for (const d of c.decl.get('MODELOS') || []) if (d.tipo === 'valor' && d.expr) for (const v of P.projeto.chaves(c, ...d.expr).exatos) tem.add(v.v);
  const visual = new Set(); for (const c of P.jogo) if (/^jogo\/render\//.test(c.caminho)) c.p.forEach((k, i) => { if (k.t === 'str' || (k.t === 'id' && (c.eh(i + 1, ':') || c.eh(i + 1, '(') || (c.eh(i - 1, '.') && c.eh(i + 1, '='))))) visual.add(k.v); });
  for (const [id] of linhas(P, 'moveis')) if (!tem.has(id)) achar('sem_modelo', `movel.${id}`, P.dados.moveis.caminho, linhaDe(P.dados.moveis, id), `o móvel "${id}" não tem modelo em render/modelos/: no jogo ele não aparece`);
  for (const [arq, qual] of [['veiculos', 'veículo'], ['animais', 'animal']]) for (const id of new Set([...P.contrato[arq].keys(), ...Object.keys(tabela(P, arq))])) { const x = tabela(P, arq)[id]; if (!tem.has(id) && !visual.has(id) && !(typeof x?.modelo === 'string' && (tem.has(x.modelo) || visual.has(x.modelo)))) achar('sem_modelo', `${qual}.${id}`, x ? P.dados[arq].caminho : 'docs/CONTRATO.md', x ? linhaDe(P.dados[arq], id) : P.contrato[arq].get(id), `o ${qual} "${id}" não tem modelo em render/: no jogo ele não aparece`); }
  for (const m of vivo?.modelosRuins || []) achar('sem_modelo', `ruim.${m.id}`, m.arquivo, 0, `o modelo "${m.id}" dá erro ao ser montado: ${m.erro}`);
  return { modelos: tem.size };
}

// ---- sons ---------------------------------------------------------------------------------------------------------
function sons({ P, vivo, achar }) {
  const emitidos = new Map(); const por = (v, arquivo, linha) => { if (!emitidos.has(v)) emitidos.set(v, { arquivo, linha }); }; const cru = [];
  for (const c of P.jogo) { if (!/^jogo\/(?:sim|actors)\//.test(c.caminho)) continue; for (const k of c.chamadas) if (k.nome === 'emitir' && k.args[0] && c.p[k.i - 2]?.v === 'som') cru.push([c, ...k.args[0], { modo: 'chave', chave: 'tipo' }]); c.p.forEach((k, i) => { if (k.t === 'id' && k.v === 'som' && c.eh(i + 1, ':') && c.eh(i + 2, '{')) { const v = campo(c, i + 2, 'tipo'); if (v) cru.push([c, ...v]); } }); }
  const T = tabela(P, 'sons'); const r = P.projeto.seguir(cru); for (const v of r.exatos) if (!v.numero && (!v.longe || Object.hasOwn(T, v.v))) por(v.v, v.c.caminho, v.l); for (const m of r.moldes) for (const id of Object.keys(T)) if (m.partes.some((x) => x && x.length > 2) && casa(m.partes).test(id)) por(id, m.c.caminho, m.l);
  for (const [n, d] of Object.entries(P.dados)) if (n !== 'sons') for (const f of d.folhas) if (typeof f.v === 'string' && f.v && !(/^(?:barulho|ruido)$/.test(f.caminho.at(-1)) && /^(?:nenhum|pouco|medio|muito)$/.test(f.v)) /* quanto barulho faz, não qual */ && (/^(?:som|sons|barulho|ruido)$/.test(f.caminho.at(-1)) || (f.caminho.at(-1) === 'tipo' && f.caminho.some((x) => /^(?:som|sons)$/.test(x)))) && /^[a-z][a-z0-9_]*$/.test(f.v)) por(f.v, d.caminho, f.l);
  const toca = new Set(vivo?.receitasDeSom || []); for (const c of P.jogo) if (/^jogo\/audio\//.test(c.caminho)) c.p.forEach((k, i) => { if ((k.t === 'str' && !c.eh(i - 1, 'from')) || (k.t === 'id' && ((c.eh(i + 1, ':') && !c.eh(i - 1, '?')) || (c.eh(i - 1, '.') && c.eh(i + 1, '='))))) toca.add(k.v); });
  for (const [id, o] of emitidos) { if (Object.keys(T).length && !Object.hasOwn(T, id)) achar('som_sem_sintese', `tabela.${id}`, o.arquivo, o.linha, `emite o som "${id}", que não está em data/sons.json: sai com alcance de passo e sem legenda`); if (!toca.has(id)) achar('som_sem_sintese', id, o.arquivo, o.linha, `emite o som "${id}", e nada em audio/ sabe tocar`); }
  return { emitidos: emitidos.size };
}

// ---- prédios no mapa ------------------------------------------------------------------------------------------------
function predios({ P, achar }) {
  const usa = new Set(); for (const c of P.jogo) if (/^jogo\/world\/geracao\//.test(c.caminho) && !/\/(?:predios|plantas|mobilia|validar|patio|cenas|miudezas)[^/]*\.js$/.test(c.caminho)) c.p.forEach((k, i) => { if (k.t === 'str') { if (!['===', '!==', '==', 'case'].includes(c.p[i - 1]?.v) && !c.eh(i + 1, '===')) usa.add(k.v); } else if (k.t === 'id' && c.eh(i + 1, ':') && c.eh(c.dono[i], '{') && ['num', 'p'].includes(c.p[i + 2]?.t)) usa.add(k.v); });
  for (const n of ['regioes', 'lugares', 'balance/mundo', 'vias', 'blocos']) for (const x of P.dados[n] ? [...P.dados[n].folhas.map((f) => f.v), ...P.dados[n].campos.map((k) => k.chave)] : []) if (typeof x === 'string') usa.add(x);
  const T = tabela(P, 'predios'); for (const id of new Set([...P.contrato.predios.keys(), ...Object.keys(T)])) if (!usa.has(id)) achar('predio_sem_mapa', id, Object.hasOwn(T, id) ? P.dados.predios.caminho : 'docs/CONTRATO.md', Object.hasOwn(T, id) ? linhaDe(P.dados.predios, id) : P.contrato.predios.get(id), `nenhuma região do mapa ergue "${id}"`);
  return { tipos: new Set([...P.contrato.predios.keys(), ...Object.keys(T)]).size };
}
export const CONFERENCIAS = { ausentes, leitores, itens, receitas, modelos, sons, predios };
