// Três pessoas para escolher, vindas de data/pessoas_modelo.json: lugar, ofício e jeito de jogar sempre diferentes. Funções puras.
import { ORIGENS } from './pessoa_listas.js';
const copia = (o) => JSON.parse(JSON.stringify(o));

/** Todos os inícios de regioes.json: [{ id, nome, x, z, regiao, descricao }] */
export const iniciosDe = (dados) => Object.entries(dados.regioes).flatMap(([regiao, r]) => (r.inicios || []).map((i) => ({ ...i, regiao })));

/** Pacote escrito à mão → pessoa pronta para sim.comecar({ pessoa }). */
export function pessoaDoModelo(dados, id) {
  const m = dados.pessoas_modelo[id]; if (!m) return null; const a = copia(m.aparencia);
  return { nome: m.nome, apelido: m.apelido || '', origem: ORIGENS[m.origem] ? m.origem : 'planalto', profissao: m.profissao, memoria: m.memoria, modelo: id, sabidos: [m.forte.traco, m.fraco.traco].filter(Boolean),
    tracos: [m.forte.traco, m.fraco.traco, ...m.escondidos].filter(Boolean), aparencia: { sexo: m.sexo, idade: m.idade, ...a, roupas: a.roupas || {}, sangue: 0, molhado: 0, sujeira: 0.14, faltando: [], feridas: [] } };
}

/** Lugar em que a pessoa acorda, no formato de sim.comecar({ lugar }). */
export function lugarDoModelo(dados, id) { const l = iniciosDe(dados), i = l.find((x) => x.id === dados.pessoas_modelo[id]?.inicio) || l[0]; return { x: i.x, z: i.z, procurar: true, id: i.id }; }

/** Sorteia n ids que não repetem lugar, ofício nem jeito. fora: ids a evitar (os já vistos e quem já morreu neste mundo). Quando acaba a gente nova, recomeça a lista. */
export function sortearTrio(dados, sorteio, { fora = [], n = 3 } = {}) {
  const todos = Object.keys(dados.pessoas_modelo), evita = new Set(fora); const montar = (l) => { for (let i = 0; i < 40; i++) { const r = [], u = new Set(); for (const id of sorteio.embaralhar([...l])) { const p = dados.pessoas_modelo[id], k = [`l${p.inicio}`, `o${p.profissao}`, `e${p.estilo}`]; if (k.some((x) => u.has(x))) continue; r.push(id); for (const x of k) u.add(x); if (r.length === n) break; } if (r.length === n && new Set(r.map((x) => dados.pessoas_modelo[x].sexo)).size > 1) return r; if (i === 39 && r.length === n) return r; } return null; };
  return montar(todos.filter((x) => !evita.has(x))) || montar(todos) || todos.slice(0, n);
}

/** Alguém vivo do mundo que o morto conhecia bem, ou null. Quem ele mais queria bem vem primeiro. */
export function conhecidoVivo(sim) {
  let melhor = null, nota = 0.2;
  for (const s of sim.npcs?.gente?.values?.() || []) { if (!s?.vivo || !s.nome || !s.aparencia || !(s.conheceu > 0 || s.parente || s.comigo) || s.mordido || s.especie === 'serenado' || (s.aparencia.idade ?? s.idade) < 18) continue; const v = (s.parente ? 1 : 0) + (s.comigo ? 0.6 : 0) + (Number(s.op?.conf) || 0) * 0.5 + (Number(s.op?.afeto) || 0) * 0.5; if (v > nota) { nota = v; melhor = s; } }
  return melhor;
}

/** Esse conhecido como pessoa de jogar: o mesmo corpo, os traços dele, o mesmo lugar. O mundo não muda; quem muda é por quais olhos se vê. */
export function pessoaDoConhecido(ser) {
  const a = copia(ser.aparencia); return { pessoa: { nome: ser.nome, apelido: ser.apelido || '', origem: ORIGENS[ser.origem] ? ser.origem : 'planalto', profissao: ser.profissao || 'desempregado', memoria: 'foto_familia', tracos: [...(ser.tracos || [])], aparencia: { ...a, sexo: a.sexo || ser.sexo || 'f', idade: a.idade || ser.idade || 34, roupas: a.roupas || {}, faltando: a.faltando || [], feridas: a.feridas || [] } }, lugar: { x: ser.x, z: ser.z, k: ser.k || 0 } };
}
/** Tira o conhecido da lista de gente, porque agora ele é quem joga. */
export function assumirConhecido(sim, ser) { sim.npcs.tirarDoMundo?.(ser); sim.npcs.gente.delete(ser.id); }
