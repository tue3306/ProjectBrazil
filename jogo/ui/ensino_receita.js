// O que vai escrito em cada cartão de "Como abrir", "Como resolver" e "Como fazer". Nada de regra aqui: a porta responde por sim/como_abrir.js,
// o resto sai das opções que o jogo oferece agora, dos números de balance/ e das tabelas de saque.
import { t, temTexto } from '../core/texto.js';
import { valorDe } from '../core/esquemas/ensino.js';
import { ondeFica } from '../sim/onde_achar.js';
import { comoAbrir, outrasEntradas, nivelDoBarulho } from '../sim/como_abrir.js';
import { maiuscula, normaliza } from './pecas.js';

const NIVEL = { nenhum: 0, pouco: 1, medio: 2, muito: 3 }, meio = (v) => (Array.isArray(v) ? (v[0] + v[1]) / 2 : v), seguro = (fn, v) => { try { return fn() ?? v; } catch { return v; } };
/** 'Porta de ferro' é trancada, 'Portão de ferro' é trancado. */
const fechado = (chave, nome) => t(`ensino.${chave}${/^\S*a(s)?( |$)/i.test(nome) ? 'a' : 'o'}`, { nome });
const texto = (k, v) => (temTexto(k) ? t(k, v) : ''), minusculo = (s) => (s ? s.charAt(0).toLowerCase() + s.slice(1) : '');
export const junta = (l) => (l.length < 2 ? l[0] || '' : t('ensino.uma_de', { a: l.slice(0, -1).join(', '), b: l[l.length - 1] }));
/** Tempo para ler de relance: de 5 em 5 segundos, depois em minutos. */
export const tempo = (s) => (!(s > 0) ? '' : s < 60 ? t('ensino.seg', { n: s < 10 ? Math.max(1, Math.round(s)) : Math.round(s / 5) * 5 }) : t('ensino.min', { n: Math.round(s / 60) }));

/** 'pe_de_cabra', '#alavanca', '~gasolina' ou '@arma' viram { id, tipos, tenho, nome }. tipos vem do mais fácil de achar para o mais difícil. */
function pedido(sim, p) {
  const { itens } = sim.dados, meus = sim.itens.todosDoJogador(), id = p.replace(/^[#~@]/, ''), sorte = (k) => Object.values(itens[k].loot || {}).reduce((a, b) => a + b, 0);
  if (p[0] === '~') { const i = meus.find((q) => q.liquido?.tipo === id && q.liquido.litros > 0.05); return { tipos: ['galao_gasolina'], tenho: i || null, nome: t(`ensino.liquido.${id}`), liquido: id }; }
  if (p[0] === '@') { const F = sim.dados['balance/combate'].fogo, j = sim.jogador, arma = [j.maos.dir, j.maos.esq, ...meus].find((i) => i && F[i.tipo]?.municao?.length), l = arma ? F[arma.tipo].municao : ['municao_revolver']; return { tipos: l, tenho: meus.find((i) => l.includes(i.tipo)) || null, nome: t(itens[l[0]].nome) }; }
  const solto = p[0] !== '#' && itens[id], tipos = solto ? [id] : Object.keys(itens).filter((k) => itens[k].etiquetas?.includes(id)).sort((a, b) => sorte(b) - sorte(a)); const tenho = meus.find((i) => (solto ? i.tipo === id : sim.itens.tem(i, id)) && (i.cond ?? 1) > 0) || null;
  return { tipos, tenho, nome: tipos[0] ? t(itens[tipos[0]].nome) : id };
}
/** O nome da linha já diz a coisa? 'Forçar a porta' não diz que pede um pé de cabra. */
const jaDiz = (nome, coisa) => { const n = normaliza(nome); return normaliza(coisa).split(/[^a-z0-9]+/).some((x) => x.length > 3 && n.includes(x.slice(0, 5))) || n.includes(normaliza(coisa)); };
/** Onde uma coisa costuma estar, em poucas palavras. coisa: o nome dela, quando a linha não diz. */
export function ondeAchar(sim, pedidos, tecla, coisa = '') {
  const { dados } = sim, limpos = pedidos.map((p) => (p[0] === '@' ? pedido(sim, p).tipos[0] : p)).filter((p) => p[0] !== '~'); if (!limpos.length) return '';
  const r = ondeFica(dados, dados.ensino.lugares, limpos), l = []; for (const x of r.lugares) { const n = t(`ensino.lugar.${x}`); if (!l.length || l.join(', ').length + n.length < 25) l.push(n); } if (l.length) return t(`ensino.${r.raro ? 'raro' : 'procure'}${coisa ? '_item' : ''}`, { onde: l.join(', '), nome: coisa });
  const faz = Object.values(dados.receitas).some((q) => limpos.includes(q.resultado)); return faz && tecla ? t('ensino.faz', { tecla: tecla('fabricar') }) : t('ensino.sem_onde');
}
const comoEtiqueta = (dados, e) => (dados.itens[e] ? e : `#${e}`);
/** Uma linha do cartão: { id, nome, sub, foto, tem, falta, comando, tecla, barulho, tempo, esforco }. */
function linha(sim, { id, nome, como, pede = [], tem, motivo, comando, op, tecla, barulho, s, nomeTecla, onde, dita = false }) {
  const p = pede.map((x) => pedido(sim, x)), meu = p.find((x) => x.tenho), possui = tem ?? (pede.length ? !!meu : null), foto = (meu?.tenho?.tipo || p[0]?.tipos[0]) ?? null, da = !!op && !op.motivo, falta = pede.length > 0 && !possui;
  const nomeMeu = meu ? maiuscula(seguro(() => sim.itens.descricao(meu.tenho).nome, meu.nome)) : ''; let sub = como || ''; if (onde) sub = onde; else if (falta) sub = ondeAchar(sim, pede, nomeTecla, dita || p.some((x) => jaDiz(nome, x.nome)) ? '' : maiuscula(p[0].nome)) || sub; else if (motivo && !da) sub = motivo; else if (nomeMeu && normaliza(nomeMeu) !== normaliza(nome)) sub = nomeMeu;
  return { id, nome, sub, foto, tem: possui, falta, da, op, comando, tecla, barulho, tempo: tempo(meio(s)), segundos: meio(s) || 0 };
}
/** Do mais fácil para o mais difícil: o que dá para fazer agora, o que falta pouco e, por fim, o que ainda se procura. */
const esforco = (sim, l) => (l.da ? 0 : l.falta ? 60 : 25) + l.segundos / 25 + (l.barulho ?? 0) * 0.5 + (l.custa || 0) + (l.falta && l.pede?.length ? -Math.log10(Math.max(1e-4, ondeFica(sim.dados, sim.dados.ensino.lugares, l.pede).v)) * 10 : 0);

function linhasDaPorta(sim, o, ops, nomeTecla) {
  const c = comoAbrir(sim, o); if (!c) return null; const { dados } = sim;
  const l = c.jeitos.filter((j) => j.id !== 'carga' || j.tem || ['ferro', 'enrolar', 'blindada'].includes(c.classe)).map((j) => {
    const pede = j.id === 'chave' ? [] : j.pede.map((e) => comoEtiqueta(dados, e)), op = ops.find((q) => q.comando === j.comando) || null, q = linha(sim, { id: j.id, nome: t(`ensino.porta.${j.id}`), dita: true, como: texto(`ensino.porta.${j.id}.como`), pede, tem: pede.length ? j.tem : null, motivo: j.motivo, comando: j.comando, op, barulho: j.ruido === null ? null : nivelDoBarulho(j.ruido), s: j.s, nomeTecla, onde: j.pista ? t(`ensino.porta.chave.${j.pista}`) : '' }); if (j.id === 'chave') q.foto = 'chave'; return { ...q, pede, custa: j.custa };
  });
  return { classe: c.classe, pregada: c.pregada, linhas: l.sort((a, b) => esforco(sim, a) - esforco(sim, b)) };
}
/** Porta sem porta: para o caderno, todos os jeitos que a classe aceita. */
function linhasDaClasse(sim, classe, nomeTecla) {
  const b = sim.dados['balance/portas'], fecho = b.classes[classe].fecho, l = []; const FERRA = { alavanca: ['#alavanca'], marreta: ['marreta', '#machado'], gazua: ['gazua', 'arame'], cortar: ['corta_vergalhao'], macarico: ['macarico'], carro: ['corda'] };
  for (const [id, J] of Object.entries(b.jeitos)) { const tira = J.tira?.[classe], ch = J.chance?.[classe]; if (!tira && !ch) continue; const pede = FERRA[id] || []; l.push({ ...linha(sim, { id, nome: t(`ensino.porta.${id}`), dita: true, como: texto(`ensino.porta.${id}.como`), pede, barulho: nivelDoBarulho(J.ruido), s: tira ? Math.ceil(fecho / meio(tira)) * J.s : J.s / ch, nomeTecla }), pede, custa: ch ? (1 - ch) * 8 : id === 'carro' ? 8 : 0 }); }
  if (['ferro', 'blindada'].includes(classe)) l.push({ ...linha(sim, { id: 'carga', nome: t('ensino.porta.carga'), pede: ['carga_porta'], barulho: 3, s: b.carga.por_s + b.carga.pavio_s, nomeTecla }), pede: ['carga_porta'] });
  return l.sort((x, y) => esforco(sim, x) - esforco(sim, y));
}
/** De onde a chave do carro costuma sair; o que o jogo sabe daquele carro, sem dizer o ponto. */
const ondeAChave = (v) => t(`ensino.onde_carro.${!v ? 'geral' : ['ignicao', 'dono', 'quartel', 'casa'].includes(v.chaveOnde) ? v.chaveOnde : v.chaveOnde === 'cabine' && !v.revistado ? 'cabine' : 'sumiu'}`);
/** Para que lado da tela. */
const lado = (jogo, x, z) => { const j = jogo.sim.jogador, r = jogo.cena.direcao(1, 0), u = jogo.cena.direcao(0, 1), dx = x - j.x, dz = z - j.z, h = dx * r.x + dz * r.z, v = dx * u.x + dz * u.z; return t(`ensino.lado.${Math.abs(h) > Math.abs(v) ? (h > 0 ? 'direita' : 'esquerda') : v > 0 ? 'cima' : 'baixo'}`); };
/** Outro caminho: só diz onde fica o que está à vista; o resto é "dê a volta". */
function saida(jogo, o) {
  const { sim, cena } = jogo, j = sim.jogador, l = seguro(() => outrasEntradas(sim, o), []); if (!l.length) return ''; const ve = l.filter((e) => seguro(() => cena.visao.ve(e.x, e.z, e.k) >= 0.3, false)).sort((a, b) => b.aberta - a.aberta || Math.hypot(a.x - j.x, a.z - j.z) - Math.hypot(b.x - j.x, b.z - j.z))[0];
  return ve ? maiuscula(t(`ensino.saida.${ve.tipo}${ve.aberta && ve.tipo !== 'vao' ? '_aberta' : ''}`, { lado: lado(jogo, ve.x, ve.z) })) : t('ensino.saida.tem');
}
const nomeDoCodigo = new Map();
/** 'Falta martelo ou marreta.' → os itens com esses nomes. */
export function itensDaFrase(dados, frase) {
  if (!nomeDoCodigo.size) { for (const [k, i] of Object.entries(dados.itens)) { const n = normaliza(t(i.nome)); if (!nomeDoCodigo.has(n)) nomeDoCodigo.set(n, k); } for (const i of Object.values(dados.itens)) for (const e of i.etiquetas || []) { const n = temTexto(`oficio.et.${e}`) && normaliza(t(`oficio.et.${e}`)); if (n && !nomeDoCodigo.has(n)) nomeDoCodigo.set(n, `#${e}`); } }
  return [...new Set(String(frase).split(/,| ou | or | e | and /).map((x) => nomeDoCodigo.get(normaliza(x).replace(/[.:]/g, '').replace(/^(um|uma|a|an) /, ''))).filter(Boolean))].slice(0, 4);
}

/** O cartão inteiro. alvo: { tipo: 'objeto', obj } | { tipo: 'veiculo', veiculo } | null (caderno). pedidos: o que faltou, no assunto "falta". */
export function montar(jogo, id, { alvo = null, nome = '', pedidos = null, nomeTecla = null } = {}) {
  const { sim } = jogo, a = sim.dados.ensino.assuntos[id]; if (!a) return null; const ops = alvo ? seguro(() => sim.interacoes.opcoes(alvo), []) : [], T = (k, v) => texto(`ensino.${id}.${k}`, v), base = { id, grupo: t(`ensino.grupo.${a.grupo}`), passos: !!a.passos, chamada: t(a.passos ? 'ensino.como.fazer' : a.vem === 'porta' || id === 'movel_trancado' || id === 'porta_malas' ? 'ensino.como.abrir' : 'ensino.como.resolver'), saida: '' };
  if (a.vem === 'porta') {
    const r = alvo?.obj ? linhasDaPorta(sim, alvo.obj, ops, nomeTecla) : null; if (alvo && !r) return null; const linhas = r?.linhas || linhasDaClasse(sim, a.classes[0], nomeTecla), chamado = maiuscula(nome) || T('titulo'); const curtos = linhas.filter((l) => l.id !== 'chave' || l.da).slice(0, 3).map((l) => (l.id === 'carga' ? l.nome : minusculo(l.nome)));
    return { ...base, titulo: r ? fechado(r.pregada ? 'pregad' : 'trancad', chamado) : T('titulo'), curto: r ? t('ensino.curto', { nome: chamado, jeitos: junta(curtos) }) : T('curto'), linhas, saida: r ? saida(jogo, alvo.obj) : t('ensino.saida.procure') };
  }
  if (a.vem === 'falta') { const linhas = (pedidos || []).map((p) => { const q = pedido(sim, p); return { ...linha(sim, { id: p, nome: maiuscula(q.nome), pede: [p], nomeTecla }), pede: [p] }; }); return { ...base, titulo: T('titulo'), curto: t('ensino.falta.curto', { jeitos: junta(linhas.map((l) => minusculo(l.nome))) }), linhas, nota: linhas.length ? '' : T('texto') }; }
  const chaveDele = alvo?.obj || alvo?.veiculo, linhas = a.jeitos.filter((j) => j.id !== 'chave' || !chaveDele || chaveDele.chave).map((j) => { const op = (j.comando && ops.filter((q) => j.comando.includes(q.comando)).sort((x, y) => !!x.motivo - !!y.motivo)[0]) || null, v = valorDe(sim.dados, j.barulho); return { ...linha(sim, { id: j.id, nome: T(j.id), como: T(`${j.id}.como`), pede: j.pede, motivo: op?.motivo, comando: j.comando?.[0], op, tecla: j.tecla, barulho: NIVEL[j.barulho] ?? (v === undefined ? null : nivelDoBarulho(meio(v))), s: valorDe(sim.dados, j.s), nomeTecla, onde: j.onde === 'chave_carro' ? ondeAChave(alvo?.veiculo) : j.id === 'chave' ? T('chave.como') : '' }), pede: j.pede }; }); if (!a.passos) linhas.sort((x, y) => !!y.da - !!x.da);
  const deste = alvo && nome ? { nome: maiuscula(nome) } : { nome: T('titulo_solto') || T('titulo') }; return { ...base, titulo: !T('titulo_solto') ? T('titulo', deste) : alvo && nome ? fechado('trancad', deste.nome) : T('titulo_solto'), curto: T('curto', deste), linhas };
}
