// Fichas de gente: o elenco fixo de data/npcs.json e as pessoas sorteadas dos assentamentos e da estrada.
import { limitar } from '../core/contas.js';
import { mistura, Sorteio } from '../core/sementes.js';

const PELES = ['#3b2417', '#5a3826', '#74492f', '#8d5a3a', '#a8714a', '#9a6844', '#c99a72', '#d9b08c'];
const ESCURO = ['#17110e', '#1f1712', '#2b1c14', '#3a2517'], GRISALHO = ['#6e675f', '#8c867c', '#b9b3a8'];
const TRONCO = ['#5d6a5a', '#7a3a32', '#46526a', '#8a7a52', '#5e4a58', '#a08a6c', '#3f5552', '#6a6a66', '#8d5640'], PERNAS = ['#2c313b', '#3d4a5c', '#4a4436', '#33323d', '#5a5142'];
export const TRACOS_GENTE = ['coragem', 'bondade', 'lealdade', 'honestidade', 'genio', 'sociavel'];
const PROF_DO_OFICIO = { cozinha: ['cozinheiro', 'merendeira', 'padeiro'], obra: ['pedreiro', 'marceneiro', 'encanador'], guarda: ['vigilante', 'porteiro'], busca: ['ambulante', 'motoboy', 'gari', 'desempregado'], plantio: ['agricultora'], agua: ['encanador', 'diarista'], eletrica: ['eletricista'], mecanica: ['mecanico', 'caminhoneiro'], pesca: ['pescadora'], saude: ['tecnica_enfermagem'], cuidado: ['diarista', 'manicure'], comercio: ['comerciante', 'ambulante'], papel: ['servidor_publico', 'telefonista'] };

/** Cara e roupa de alguém que ninguém escreveu. Roupa gasta, cor de poeira. */
export function aparenciaSorteada(r, { sexo, idade, oficio }) {
  const velho = idade > 54; const m = sexo === 'm';
  const cab = velho && r.chance(0.75) ? (m && r.chance(0.35) ? 'careca' : 'grisalho_curto') : m ? r.um(['raspado', 'curto', 'crespo', 'curto', 'black', 'careca']) : r.um(['crespo', 'cacheado', 'liso_medio', 'liso_longo', 'tranca', 'coque', 'rabo', 'black']);
  const roupas = { tronco: { tipo: r.um(['camiseta', 'camiseta', 'regata', 'camisa_social', 'moletom']), cor: r.um(TRONCO) }, pernas: { tipo: !m && r.chance(0.22) ? 'saia' : r.um(['calca_jeans', 'calca_jeans', 'calca_moletom', 'bermuda']), cor: r.um(PERNAS) }, pes: { tipo: r.um(['tenis', 'botina', 'chinelo']), cor: r.um(['#2a2421', '#3b322c', '#1c1917']) } };
  if (oficio === 'obra') roupas.cabeca = { tipo: 'capacete_obra', cor: '#b98a2a' }; else if (oficio === 'plantio' || r.chance(0.16)) roupas.cabeca = { tipo: r.um(['bone', 'chapeu_palha', 'gorro']), cor: r.um(['#8f7a45', '#4a4a48', '#6a3a30']) };
  if (oficio === 'saude') roupas.casaco = { tipo: 'jaleco', cor: '#cfc9b6' }; else if (oficio === 'guarda') roupas.casaco = { tipo: 'jaqueta_jeans', cor: '#33405a' };
  if (r.chance(0.2)) roupas.rosto = { tipo: 'mascara_pano', cor: '#8f8a7c' }; if (r.chance(0.18)) roupas.olhos = { tipo: 'oculos', cor: '#22262a' }; if (r.chance(0.3)) roupas.costas = { tipo: r.um(['mochila', 'mochila_escolar']), cor: r.um(['#4a5636', '#5b3d33', '#3a4152']) };
  return { sexo, idade, altura: limitar((m ? 1.73 : 1.61) + r.sino() * 0.06, 1.46, 1.94), massa: limitar(0.98 + r.sino() * 0.11, 0.8, 1.35), pele: r.um(PELES), cabelo: { tipo: cab, cor: velho ? r.um(GRISALHO) : r.um(ESCURO) }, ...(m && r.chance(0.55) ? { barba: r.um(['curta', 'cheia', 'bigode', 'curta']) } : {}), ...(idade > 14 && r.chance(0.03) ? { protese: 'perna_d' } : {}), roupas };
}
const novaAparencia = (a) => ({ ...JSON.parse(JSON.stringify(a)), sangue: 0, molhado: 0, sujeira: a.sujeira ?? 0.35, faltando: [], feridas: [] });

/** Ser de gente com tudo zerado. */
export function fichaVazia(id) {
  return { tipo: 'npc', id, nome: '', apelido: '', sexo: 'f', idade: 30, profissao: 'desempregado', oficio: 'busca', grupo: null, fala: 'df', fixo: false, lider: false, vivo: true,
    x: 0, y: 0, z: 0, k: 0, ang: 0, xa: 0, ya: 0, za: 0, anga: 0, r: 0.28, vel: 0, pose: { acao: 'parado', t: 0, dur: 0 }, aparencia: null, maos: { dir: null, esq: null }, bolsos: { id: `npc:${id}`, vol: 14, itens: [] }, vestindo: {}, habilidades: {}, forca: 1,
    dormindo: false, segue: false, tracos: {}, nec: { fome: 0.25, sede: 0.2, sono: 0.2, social: 0.3 }, animo: 0.6, estresse: 0.2, tristeza: 0.15, vigor: 1, op: { conf: 0.2, afeto: 0, medo: 0 }, base: 0.2, mem: [], vinculos: {}, luto: null, turno: 'dia',
    lar: null, tarefa: null, viagem: null, conheceu: null, visto: null, conversou: null, camada: 0, credito: 0, divida: null, favor: null, falouHoje: {}, doente: null, mordida: null, saude: {}, mente: {}, infeccao: {}, corpo: {} };
}
/** Põe o corpo no lugar, sem pulo de interpolação. */
export function por(s, mundo, x, z, k) { s.x = s.xa = x; s.z = s.za = z; s.k = k; const y = mundo.alturaSuave(x, z, k); s.y = s.ya = Number.isFinite(y) ? y : s.y || 0; s.anga = s.ang; }

export class Cartorio {
  constructor(npcs) { this.n = npcs; this.sim = npcs.sim; }
  get D() { return this.sim.dados.npcs; }
  get B() { return this.sim.dados['balance/sociedade']; }
  item(tipo, extra) { return this.sim.itens.criar(tipo, extra); }
  darItens(s, mapa) { for (const [tipo, qtd] of Object.entries(mapa || {})) if (this.sim.dados.itens[tipo]) s.bolsos.itens.push(this.item(tipo, { qtd, ...this.#cheio(tipo) })); }
  /** Garrafa e cantil saem com água dentro. */
  #cheio(tipo) { return tipo === 'garrafa_agua' || tipo === 'garrafa_pet' || tipo === 'cantil' ? { liquido: { tipo: 'agua', litros: 0.5, tratada: true, turva: 0, quimica: 0 } } : {}; }
  naMao(s, tipo) { if (tipo && this.sim.dados.itens[tipo]) s.maos.dir = this.item(tipo, { cond: 0.75 }); }
  doElenco(id) {
    const d = this.D.elenco[id], s = fichaVazia(id); Object.assign(s, { fixo: true, nome: d.nome, apelido: d.apelido, sexo: d.sexo, idade: d.idade, profissao: d.profissao, oficio: d.oficio, grupo: d.grupo, fala: d.fala, lider: !!d.lider, turno: d.turno, tracos: { ...d.tracos }, habilidades: { ...d.habilidades } });
    s.aparencia = novaAparencia({ ...d.aparencia, idade: d.idade }); s.lar = { x: d.lar.x ?? null, z: d.lar.z ?? null, k: 0 }; s.base = d.conf; s.op.conf = d.conf; s.forca = limitar(1.12 - Math.max(0, d.idade - 45) * 0.012, 0.6, 1.15);
    for (const [q, [tipo, v]] of Object.entries(d.vinculos)) s.vinculos[q] = { tipo, v }; this.darItens(s, d.itens); this.naMao(s, d.mao); this.#vestir(s);
    if (d.mordido) s.mordida = { em: this.sim.tempo.minutos - 1440 * 1.5, esconde: true, prazo: this.B.febre.prazo_dias * 1440 }; if (d.ferida) s.chaga = 1; return s;
  }
  /** pedido: { oficio?, grupo?, idade?, sexo?, macro?, fala?, profissao?, nome?, conf? } */
  sortear(r, pedido = {}) {
    const S = this.D.sorteio, id = pedido.id || `g${++this.n.ultimoId}`, s = fichaVazia(id); const sexo = pedido.sexo || (r.chance(0.5) ? 'f' : 'm'); const idade = pedido.idade || r.inteiro(18, 68), oficio = pedido.oficio || r.um(['cozinha', 'obra', 'busca', 'busca', 'cuidado', 'plantio', 'guarda', 'agua']);
    const usados = new Set(), doMesmo = new Set(); for (const g of this.n.gente.values()) { usados.add(g.nome); if (g.vivo && (g.grupo || null) === (pedido.grupo || null)) doMesmo.add(g.nome.split(' ')[0]); } let nome = pedido.nome; for (let i = 0; !nome && i < 40; i++) { const c = `${r.um(S[sexo])} ${r.um(S.sobrenomes)}`; if (i === 39 || (!usados.has(c) && (i > 30 || !doMesmo.has(c.split(' ')[0])))) nome = c; }
    const apelido = idade > 58 ? `${sexo === 'f' ? 'Dona' : 'Seu'} ${nome.split(' ')[0]}` : nome.split(' ')[0]; const profissao = pedido.profissao || r.um(PROF_DO_OFICIO[oficio] || ['desempregado']);
    Object.assign(s, { nome, apelido, sexo, idade, oficio, profissao, grupo: pedido.grupo ?? null, fala: pedido.fala || r.um(S.falas[pedido.macro] || S.falas.planalto), turno: pedido.turno || (oficio === 'guarda' && r.chance(0.5) ? 'noite' : 'dia') });
    for (const q of TRACOS_GENTE) s.tracos[q] = limitar(0.5 + r.sino() * 0.19, 0.05, 0.95); for (const [h, v] of Object.entries(this.D.oficios[oficio].habilidades)) s.habilidades[h] = limitar(Math.round(v + r.sino() * 1.6), 1, 9);
    s.base = limitar(pedido.conf ?? 0.2 + (s.tracos.sociavel - 0.5) * 0.2, 0.02, 0.6); s.op.conf = s.base; s.forca = limitar(1.05 + r.sino() * 0.08 - Math.max(0, idade - 45) * 0.012, 0.6, 1.2);
    s.texto = { historia: r.inteiro(0, 99), mania: r.inteiro(0, 99), medo: r.inteiro(0, 99), desejo: r.inteiro(0, 99), segredo: r.inteiro(0, 99), quem: r.inteiro(0, 99) };
    s.aparencia = novaAparencia(this.aparencia(r, { sexo, idade, oficio, profissao })); const n = r.inteiro(1, 3); for (let i = 0; i < n; i++) this.darItens(s, { [r.porPeso(S.bolso)]: 1 }); this.naMao(s, S.ferramentas[oficio]); this.#vestir(s); if (pedido.itens) for (const i of pedido.itens) s.bolsos.itens.push(typeof i === 'string' ? this.item(i) : i); return s;
  }
  aparencia(r, d) { return aparenciaSorteada(r, d); }
  /** Roupa como item de verdade, para proteger e para cair com o corpo. */
  #vestir(s) { for (const [slot, d] of Object.entries(s.aparencia.roupas)) if (this.sim.dados.itens[d.tipo]) s.vestindo[slot] = this.item(d.tipo, { cond: 0.6, cor: d.cor, sujo: 0.35 }); }
  /** Vínculos de quem mora junto: quase todo mundo se gosta um pouco; sempre há um par que não se bica. */
  enturmar(r, lista) { for (const a of lista) for (const b of lista) { if (a === b || a.vinculos[b.id]) continue; const v = limitar(0.18 + r.sino() * 0.22, -0.6, 0.7); a.vinculos[b.id] = { tipo: v < -0.25 ? 'desafeto' : v > 0.45 ? 'amigo' : 'vizinho', v }; b.vinculos[a.id] ??= { tipo: a.vinculos[b.id].tipo, v: limitar(v + r.sino() * 0.08, -0.7, 0.8) }; } }
  /** Sorteio fixo de uma pessoa ou grupo: não depende da ordem em que as coisas acontecem. */
  sorteioDe(...partes) { return new Sorteio(mistura(this.sim.semente, 'gente', ...partes)); }
}
