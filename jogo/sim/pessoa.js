// Quem é a pessoa: sorteio de gente brasileira de verdade, conta de pontos, conferência e a mala de quem nasce.
// Não é sistema: funções puras, menos arrumarPessoa, que habilidades.js chama quando o jogador nasce.
import { limitar } from '../core/contas.js';
import { t, frases, temTexto } from '../core/texto.js';
import { NOMES, SOBRENOMES, PARES_FAMOSOS, APELIDOS_DO_NOME, APELIDOS_DE_RUA, ORIGENS, PELES, cabelosDe, CORES_CABELO, GRISALHOS, ROUPAS, TONS, MESMA_ROUPA, LEMBRANCAS } from './pessoa_listas.js';
export { NOMES, ORIGENS, LEMBRANCAS, SOBRENOMES };

/** Sorteia uma linha de [valor, peso, ...]. */
const pesada = (sorteio, lista) => { let total = 0; for (const x of lista) total += x[1]; let v = sorteio.n() * total; for (const x of lista) { v -= x[1]; if (v < 0) return x; } return lista[lista.length - 1]; };
const cor = (sorteio, tom) => (!tom ? '#6b665c' : tom[0] === '#' ? tom : sorteio.um(TONS[tom]));
/** Balanço de reserva para quem sorteia sem os dados em mãos (npcs, serenados). */
const CHANCE = { chance_oculos: 0.24, chance_protese: 0.03, chance_apelido: 0.45, max_tracos: 12, tracos_sorteados: [2, 5] };

/** Corpo, rosto, cabelo e roupa no formato aparencia do contrato. op: { sexo?, idade?, profissao? (uma das 12, ou policial, medico, estudante, banhista, pescador, escritorio...), frio? (bool: põe agasalho), chuva? (bool), nu? (bool: sem roupa nenhuma) }.
    Usada pelo jogador, pelos moradores e pelos serenados. */
export function sortearAparencia(sorteio, op = {}) {
  const sexo = op.sexo === 'm' || op.sexo === 'f' ? op.sexo : sorteio.chance(0.51) ? 'f' : 'm';
  const idade = Number.isFinite(op.idade) ? Math.round(op.idade) : limitar(Math.round(38 + sorteio.sino() * 14), 18, 75);
  const altura = limitar(Math.round(((sexo === 'm' ? 1.72 : 1.595) + sorteio.sino() * 0.066 - Math.max(0, idade - 55) * 0.001) * 100) / 100, sexo === 'm' ? 1.52 : 1.42, sexo === 'm' ? 1.96 : 1.82);
  const massa = limitar(Math.round((1.03 + sorteio.sino() * 0.12 + (idade > 35 ? 0.03 : 0)) * 100) / 100, 0.8, 1.4);
  const [pele, , familia] = pesada(sorteio, PELES); const cabelo = pentear(sorteio, sexo, idade, familia); const a = { sexo, altura, massa, idade, pele, cabelo, roupas: {}, sangue: 0, molhado: 0, sujeira: Math.round(sorteio.entre(0.05, 0.25) * 100) / 100, faltando: [], feridas: [] };
  if (sexo === 'm' && sorteio.chance(idade < 22 ? 0.25 : 0.52)) a.barba = sorteio.porPeso(idade > 45 ? { curta: 3, cheia: 2, bigode: 3 } : { curta: 5, cheia: 2.5, bigode: 1 });
  if (sorteio.chance(CHANCE.chance_protese)) a.protese = 'perna_d'; if (!op.nu) a.roupas = vestir(sorteio, { ...op, sexo, idade }); return a;
}
function pentear(sorteio, sexo, idade, familia) {
  if (sexo === 'm' && sorteio.chance(limitar((idade - 28) / 90, 0, 0.42))) return { tipo: 'careca', cor: '#1c1410' };
  const branco = sorteio.chance(limitar((idade - 42) / 28, 0, sexo === 'f' ? 0.55 : 0.92)); let tipo = sorteio.porPeso(cabelosDe(familia, sexo)); if (branco && (tipo === 'curto' || tipo === 'raspado') && sorteio.chance(0.75)) tipo = 'grisalho_curto'; if (idade > 58 && (tipo === 'rabo' || tipo === 'liso_longo') && sorteio.chance(0.6)) tipo = 'coque';
  return { tipo, cor: branco || tipo === 'grisalho_curto' ? sorteio.um(GRISALHOS) : pesada(sorteio, CORES_CABELO[familia] || CORES_CABELO.parda)[0] };
}
/** Roupa coerente com ofício, idade e tempo: { slot: { tipo (id de item), cor } } */
export function vestir(sorteio, { sexo = 'f', idade = 30, profissao, frio = false, chuva = false } = {}) {
  const prof = ROUPAS[MESMA_ROUPA[profissao] || profissao]; const rua = (idade >= 58 ? ROUPAS.velho : ROUPAS.rua)[sexo]; const folga = !prof || prof === ROUPAS.rua || prof === ROUPAS.velho; const base = folga ? rua : prof; const r = {};
  for (const [slot, lista] of Object.entries(base)) { const x = pesada(sorteio, lista)[0]; if (x) r[slot] = { tipo: x.tipo, cor: cor(sorteio, x.tom) }; }
  if (sexo === 'm' && r.tronco?.tipo === 'vestido') r.tronco = { tipo: 'camisa_social', cor: cor(sorteio, 'claro') }; if (!r.tronco) r.tronco = { tipo: 'camiseta', cor: cor(sorteio, 'camiseta') };
  if (r.tronco.tipo === 'vestido') delete r.pernas; else if (!r.pernas) r.pernas = { tipo: 'calca_jeans', cor: cor(sorteio, 'calca') }; if (sexo === 'm' && r.pernas?.tipo === 'saia') r.pernas = { tipo: 'calca_jeans', cor: cor(sorteio, 'calca') };
  if (frio && !r.casaco) r.casaco = { tipo: sorteio.chance(0.7) ? 'moletom' : 'jaqueta_jeans', cor: cor(sorteio, 'camiseta') }; if (frio && r.pernas?.tipo === 'bermuda') r.pernas = { tipo: 'calca_moletom', cor: r.pernas.cor }; if (chuva && !r.casaco) r.casaco = sorteio.chance(0.5) ? { tipo: 'capa_saco', cor: '#1f2426' } : { tipo: 'capa_chuva', cor: '#8b7a3a' };
  if (sorteio.chance(CHANCE.chance_oculos * (idade > 45 ? 1.7 : 0.8))) r.olhos = { tipo: 'oculos', cor: '#1c1b19' }; return r;
}
/** Nome coerente com sexo, idade e origem: { nome, apelido } */
export function sortearNome(sorteio, { sexo = 'f', idade = 35, origem = 'planalto', aparencia, chanceApelido = CHANCE.chance_apelido } = {}) {
  const l = NOMES[sexo] || NOMES.f; const faixa = idade >= 52 ? { velho: 7, meio: 3 } : idade >= 33 ? { meio: 7, velho: 1.5, novo: 1.5 } : { novo: 7, meio: 2.4, velho: 0.6 }; const primeiro = sorteio.um(l[sorteio.porPeso(faixa)]);
  const reg = SOBRENOMES[ORIGENS[origem]?.sobrenomes] || SOBRENOMES.comum; const s1 = sorteio.um(sorteio.chance(0.45) ? reg : SOBRENOMES.comum); let s2 = sorteio.um(SOBRENOMES.comum); if (s2 === s1) s2 = SOBRENOMES.comum[(SOBRENOMES.comum.indexOf(s2) + 7) % SOBRENOMES.comum.length]; const comum = SOBRENOMES.comum, livre = (s, outro) => { for (let i = 0; i < comum.length && (PARES_FAMOSOS.has(`${primeiro} ${s}`) || s === outro); i++) s = comum[(comum.indexOf(s) + 1) % comum.length]; return s; }; const ultimo = livre(s1); s2 = livre(s2, ultimo); const nome = `${primeiro} ${sorteio.chance(0.3) ? `${s2} ` : ''}${ultimo}`; let apelido = '';
  if (sorteio.chance(chanceApelido)) { const doNome = APELIDOS_DO_NOME[primeiro]; if (doNome && sorteio.chance(0.72)) apelido = sorteio.um(doNome); else { const p = { origem, aparencia: aparencia || { massa: 1, altura: 1.65, cabelo: {}, roupas: {} } }; const serve = APELIDOS_DE_RUA[sexo].filter((x) => typeof x === 'string' || x.serve(p)).map((x) => x.nome || x); apelido = sorteio.um(serve); } }
  return { nome, apelido };
}
/** Pontos que sobram: os da profissão menos o custo dos traços. Precisa dar 0 ou mais. */
export function saldo(dados, profissao, tracos = []) { let s = dados.profissoes[profissao]?.pontos ?? 0; for (const x of tracos) s -= dados.tracos[x]?.custo ?? 0; return s; }
/** Por que este traço não pode entrar agora, em texto, ou null. Para a tela de criação. */
export function motivoDoTraco(dados, profissao, tracos, id) {
  const d = dados.tracos[id]; if (!d || d.escolha === false) return t('pessoa.criar.so_a_vida'); if (tracos.includes(id)) return null; const briga = tracos.find((x) => d.incompativel.includes(x) || dados.tracos[x]?.incompativel.includes(id)); if (briga) return t('pessoa.criar.briga', { nome: t(dados.tracos[briga].nome) });
  if (d.fora_de?.includes(profissao)) return t('pessoa.criar.fora_da_profissao', { nome: t(dados.profissoes[profissao].nome) }); if (tracos.length >= maximo(dados)) return t('pessoa.criar.tracos_demais', { n: maximo(dados) }); const falta = d.custo - saldo(dados, profissao, tracos); return falta > 0 ? t(falta === 1 ? 'pessoa.criar.falta_um_ponto' : 'pessoa.criar.falta_ponto', { n: falta }) : null;
}
const maximo = (dados) => dados['balance/pessoa']?.criacao?.max_tracos ?? CHANCE.max_tracos;
/** Tudo o que impede esta pessoa de existir: lista de textos (vazia = pode). Não confia em nada do que recebe. */
export function conferirPessoa(dados, p) {
  const m = []; if (!p || typeof p !== 'object') return [t('pessoa.criar.vazia')]; const nome = typeof p.nome === 'string' ? p.nome.trim() : ''; if (!nome) m.push(t('pessoa.criar.sem_nome')); else if (nome.length > 40) m.push(t('pessoa.criar.nome_longo')); if (p.apelido && (typeof p.apelido !== 'string' || p.apelido.length > 24)) m.push(t('pessoa.criar.apelido_longo'));
  if (!Object.hasOwn(dados.profissoes, p.profissao)) m.push(t('pessoa.criar.sem_profissao')); if (p.origem && !Object.hasOwn(ORIGENS, p.origem)) m.push(t('pessoa.criar.sem_origem')); if (p.memoria && !Object.hasOwn(LEMBRANCAS, p.memoria)) m.push(t('pessoa.criar.sem_lembranca'));
  const tr = Array.isArray(p.tracos) ? p.tracos : []; if (new Set(tr).size !== tr.length) m.push(t('pessoa.criar.traco_repetido')); for (const x of tr) { const d = Object.hasOwn(dados.tracos, x) ? dados.tracos[x] : null; if (!d || d.escolha === false) m.push(t('pessoa.criar.traco_invalido', { nome: String(x).slice(0, 30) })); else { if (d.fora_de?.includes(p.profissao)) m.push(t('pessoa.criar.fora_da_profissao', { nome: t(dados.profissoes[p.profissao].nome) })); for (const y of d.incompativel) if (x < y && tr.includes(y)) m.push(t('pessoa.criar.brigam', { a: t(d.nome), b: t(dados.tracos[y].nome) })); } }
  if (tr.length > maximo(dados)) m.push(t('pessoa.criar.tracos_demais', { n: maximo(dados) })); const s = saldo(dados, p.profissao, tr); if (s < 0) m.push(t(s === -1 ? 'pessoa.criar.passa_um_ponto' : 'pessoa.criar.faltam_pontos', { n: -s }));
  const a = p.aparencia; if (a && typeof a === 'object') { if (!(a.idade >= 18 && a.idade <= 90)) m.push(t('pessoa.criar.idade')); if (!(a.altura >= 1.3 && a.altura <= 2.1) || !(a.massa >= 0.7 && a.massa <= 1.5)) m.push(t('pessoa.criar.corpo')); for (const [slot, r] of Object.entries(a.roupas || {})) if (r && dados.itens[r.tipo]?.veste !== slot) m.push(t('pessoa.criar.roupa', { nome: String(r?.tipo).slice(0, 30) })); }
  return m;
}
/** Gente inteira, pronta para jogar: { nome, apelido, origem, profissao, tracos, memoria, aparencia }. op fixa o que quiser: { sexo, idade, profissao, origem, tracos, frio }. */
export function sortearPessoa(dados, sorteio, op = {}) {
  const cr = { ...CHANCE, ...(dados['balance/pessoa']?.criacao || {}) }; const profissao = dados.profissoes[op.profissao] ? op.profissao : sorteio.um(Object.keys(dados.profissoes)); const origem = ORIGENS[op.origem] ? op.origem : sorteio.porPeso(Object.fromEntries(Object.entries(ORIGENS).map(([k, o]) => [k, o.peso])));
  const FEM = { tecnica_enfermagem: 0.78, merendeira: 0.86, professora: 0.72, agricultora: 0.55, pedreiro: 0.12, motoboy: 0.18, mecanico: 0.12, eletricista: 0.25, vigilante: 0.25, gari: 0.45 }; const sexo = op.sexo || (sorteio.chance(FEM[profissao] ?? 0.51) ? 'f' : 'm'); const minimo = { professora: 23, servidor_publico: 22, tecnica_enfermagem: 20, vigilante: 21 }[profissao] ?? 18; const idade = op.idade ?? limitar(Math.round(38 + sorteio.sino() * 14), minimo, 75); const aparencia = sortearAparencia(sorteio, { ...op, sexo, idade, profissao });
  let tracos = Array.isArray(op.tracos) ? [...op.tracos] : sortearTracos(dados, sorteio, profissao, cr.tracos_sorteados); if (tracos.includes('enxerga_mal')) aparencia.roupas.olhos ??= { tipo: 'oculos', cor: '#1c1b19' };
  const { nome, apelido } = sortearNome(sorteio, { sexo, idade: aparencia.idade, origem, aparencia, chanceApelido: cr.chance_apelido }); const serve = Object.entries(LEMBRANCAS).filter(([, l]) => aparencia.idade >= (l.de ?? 0) && aparencia.idade <= (l.ate ?? 200)); const memoria = sorteio.porPeso(Object.fromEntries(serve.map(([k, l]) => [k, l.peso])));
  return { nome, apelido, origem, profissao, tracos, memoria, aparencia };
}
/** Uns traços que combinam e cabem nos pontos: primeiro os defeitos, depois gasta o que eles deram. */
export function sortearTracos(dados, sorteio, profissao, [min, max] = CHANCE.tracos_sorteados) {
  const todos = Object.entries(dados.tracos).filter(([, d]) => d.escolha !== false && !d.fora_de?.includes(profissao)); const quer = sorteio.inteiro(min, max); const l = []; const cabe = (id, d) => !l.includes(id) && !l.some((x) => d.incompativel.includes(x) || dados.tracos[x].incompativel.includes(id));
  const ruins = sorteio.embaralhar(todos.filter(([, d]) => d.custo < 0)); for (const [id, d] of ruins) { if (l.length >= Math.ceil(quer / 2)) break; if (cabe(id, d)) l.push(id); }
  const bons = sorteio.embaralhar(todos.filter(([, d]) => d.custo > 0)); for (const [id, d] of bons) { if (l.length >= quer) break; if (cabe(id, d) && d.custo <= saldo(dados, profissao, l)) l.push(id); } while (saldo(dados, profissao, l) < 0) { const i = l.findIndex((x) => dados.tracos[x].custo > 0); if (i < 0) break; l.splice(i, 1); } return l;
}
export const nomeDaProfissao = (dados, id, sexo) => { const p = dados.profissoes[id]; return p ? t(sexo === 'm' ? p.nome_m : p.nome_f) : t('pessoa.prof.nenhuma'); };
/** Como chamam a pessoa: apelido se tiver, senão o primeiro nome. */
export const chamado = (p) => p?.apelido || String(p?.nome || '').split(' ')[0] || t('pessoa.alguem');
/** Frase com o jeito de falar de cada lugar. Cai na frase comum quando a origem não tem a sua. */
export function falaDaOrigem(origem, qual, sorteio) { const chave = `pessoa.fala.${origem}.${qual}`; const l = frases(temTexto(chave) ? chave : `pessoa.fala.comum.${qual}`); return l.length ? (sorteio ? sorteio.um(l) : l[0]) : ''; }

/** Ao nascer: a roupa do corpo vira item vestido, a ferramenta do ofício e a lembrança vão para o bolso, e as receitas da terra natal para o caderno. */
export function arrumarPessoa(sim, j) {
  const { dados, itens } = sim, so = sim.sementes.para('pessoa'); if (!j.aparencia || typeof j.aparencia !== 'object') j.aparencia = sortearAparencia(so, { profissao: j.profissao }); const a = j.aparencia; a.roupas ??= {}; a.faltando ??= []; a.feridas ??= []; a.sangue ??= 0; a.molhado ??= 0; a.sujeira ??= 0.1; j.vestindo ??= {}; j.maos ??= { dir: null, esq: null };
  const c = (j.caderno ??= {}); for (const k of ['notas', 'marcas', 'lidos', 'receitas']) if (!Array.isArray(c[k])) c[k] = [];
  if (j.tracos.includes('enxerga_mal')) a.roupas.olhos ??= { tipo: 'oculos', cor: '#1c1b19' };
  for (const [slot, r] of Object.entries(a.roupas)) { if (!r || dados.itens[r.tipo]?.veste !== slot) { delete a.roupas[slot]; continue; } if (!j.vestindo[slot]) { const d = dados.itens[r.tipo]; j.vestindo[slot] = itens.criar(r.tipo, { cor: r.cor, cond: Math.round(so.entre(0.55, 0.95) * 100) / 100, sujo: a.sujeira, ...(d.recipiente_l ? { itens: [] } : {}) }); } }
  for (const tipo of dados.profissoes[j.profissao]?.itens || []) if (dados.itens[tipo]) { const slot = dados.itens[tipo].veste; const extra = { cor: undefined, cond: Math.round(so.entre(0.6, 0.95) * 100) / 100, ...(tipo === 'chave' ? { abre: 'predio_publico' } : {}), ...(dados.itens[tipo].pilhas ? { carga: Math.round(so.entre(0.35, 0.8) * 100) / 100 } : {}) }; delete extra.cor; const it = itens.criar(tipo, extra); if (slot && !j.vestindo[slot] && tipo !== 'capacete_moto') { j.vestindo[slot] = it; a.roupas[slot] = { tipo, cor: corDe(tipo) }; it.cor = corDe(tipo); } else itens.dar(it); }
  if (j.memoria && dados.itens[j.memoria]) { const k = `pessoa.lembranca.${j.memoria}`; const lista = frases(k); const historia = lista.length ? so.um(lista) : ''; j.lembranca = { tipo: j.memoria, historia }; itens.dar(itens.criar(j.memoria, { cond: 0.7, lembranca: true, historia, dono: j.nome })); }
  for (const r of ORIGENS[j.origem]?.receitas || []) if (!c.receitas.includes(r)) c.receitas.push(r);
}
const corDe = (tipo) => ({ capacete_obra: '#a8862f', luva_borracha: '#8a7a2c', capacete_moto: '#6b2f2a' })[tipo] || '#4a463e';
