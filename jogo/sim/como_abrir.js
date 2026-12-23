// O que dá para dizer a quem parou diante de uma porta que não abre: os jeitos que servem naquela porta, com tempo e barulho tirados das contas de verdade,
// se a pessoa já tem o que precisa, onde a chave costuma estar e por onde mais se entra. Aqui só se lê; quem muda alguma coisa são os comandos.
import { t } from '../core/texto.js';
import { DX, DZ, OPOSTO, PAREDES, PAREDE } from '../world/tabelas.js';
import { FERRAMENTA } from './portas_forcar.js';

const meio = (l) => (Array.isArray(l) ? (l[0] + l[1]) / 2 : l);
/** Quanto barulho, de 0 a 3, com os mesmos cortes que a lista de opções usa. */
export const nivelDoBarulho = (ruido) => (ruido <= 3 ? 0 : ruido <= 9 ? 1 : ruido <= 16 ? 2 : 3);
/** Porta com lugar marcado no mundo: a chave dela é prêmio de chefe. Devolve true quando algum deles guarda a que abre esta. */
const comChefe = (sim, o) => !!o.chave && Object.values(sim.dados.chefes?.chefes || {}).some((c) => (c.premio?.itens || []).some((i) => i[0] === 'chave' && i[2]?.abre === o.chave));

/** Os jeitos de abrir esta porta, do mais fácil para o mais difícil. null quando ela não está fechada para a pessoa.
 *  { classe, pregada, jeitos: [{ id, comando, motivo, pede, tem, ruido, s, custa?, pista? }] }. custa: o que o tempo não conta (fechadura que falha, carro que precisa estar ligado). */
export function comoAbrir(sim, o) {
  const F = sim.forcar, classe = F?.classe(o); if (!classe || !F.fechada(o)) return null;
  const { b } = F, args = { obj: o }, pregada = !!(o.tabuas || o.chapa), l = [], longe = t('motivo.longe'), pode = (nome) => { const m = sim.comandos.motivo(nome, args); return m === longe ? null : m || null; };
  const cheio = b.classes[classe].fecho + (o.ferrolho || 0) + (o.escora || 0) + (o.corrente || 0), T = sim.dados['balance/base'], resta = (Number.isFinite(o.fecho) ? o.fecho : cheio) * (o.trancada ? 1 : 0) + (o.tabuas || 0) * T.tabua.vida + (o.chapa ? T.reforco.chapa : 0), forca = sim.corpo.fatores?.().forca || 1;
  if (o.trancada && !pregada && sim.portas.porDentro?.(o)) l.push({ id: 'dentro', comando: 'TrancarPorta', motivo: pode('TrancarPorta'), pede: [], tem: true, ruido: 1, s: 1 });
  if (o.trancada && !pregada && o.chave) { const m = pode('ProcurarChave'), pista = comChefe(sim, o) ? 'chefe' : o.cofre || o.arsenal ? 'predio' : m ? 'procurou' : 'perto', aqui = pista === 'perto'; l.push({ id: 'chave', comando: aqui ? 'ProcurarChave' : null, motivo: m, pede: ['chave'], tem: false, ruido: aqui ? 1 : null, s: aqui ? sim.dados['balance/improviso'].chave.procura_s : 0, pista }); }
  for (const [id, J] of Object.entries(b.jeitos)) {
    const corta = id === 'cortar' && (o.corrente || o.cadeado), tira = J.tira?.[classe], chance = J.chance?.[classe]; if (!corta && !tira && !chance) continue;
    if (pregada && !['alavanca', 'marreta', 'carro'].includes(id)) continue; if (id === 'gazua' && (o.ferrolho || o.escora || o.corrente)) continue;
    const f = F.ferramenta(id), pede = FERRAMENTA[id] || [], s = corta && !tira ? J.s : tira ? Math.ceil(resta / Math.max(1, meio(tira) * (id === 'cortar' || id === 'macarico' || id === 'carro' ? 1 : forca))) * J.s : J.s / (chance * (f?.tipo === 'arame' ? J.arame : 1));
    l.push({ id, comando: `Forcar_${id}`, motivo: pode(`Forcar_${id}`), pede, tem: !pede.length || !!f, com: f?.tipo, ruido: J.ruido, s, custa: chance ? (1 - chance) * 8 : id === 'carro' ? 8 : 0 });
  }
  l.push({ id: 'carga', comando: 'PorCargaNaPorta', motivo: pode('PorCargaNaPorta'), pede: ['carga_porta'], tem: sim.itens.todosDoJogador().some((i) => i.tipo === 'carga_porta'), ruido: b.carga.ruido, s: b.carga.por_s + b.carga.pavio_s });
  return { classe, pregada, jeitos: l };
}

/** Por onde mais se entra no prédio desta porta, sem contar a própria: { tipo: 'janela'|'porta'|'vao', x, z, k, aberta }. */
export function outrasEntradas(sim, o) {
  const m = sim.mundo, k = o.k, lados = [[o.x, o.z], [o.x + DX[o.lado], o.z + DZ[o.lado]]].map(([x, z]) => m.predio(x, z, k) || null), p = lados.find((q, i) => q && q !== lados[1 - i]); if (!p) return [];
  const dentro = (x, z) => m.predio(x, z, k) === p, l = [], F = sim.forcar, minha = F?.classe(o), dura = { madeira: 1, vidro: 1, reforcada: 2, enrolar: 3, ferro: 3, blindada: 4 };
  for (let x = p.x0; x <= p.x1; x++) for (let z = p.z0; z <= p.z1; z++) {
    if (x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1) continue; if (!dentro(x, z)) continue;
    for (let d = 0; d < 4; d++) {
      const a = x + DX[d], c = z + DZ[d]; if (dentro(a, c)) continue; const w = m.parede(x, z, k, d) || m.parede(a, c, k, OPOSTO[d]), q = m.abertura?.(x, z, k, d); if (q === o) continue; const y = { x: x + 0.5 + DX[d] * 0.5, z: z + 0.5 + DZ[d] * 0.5, k };
      if (w === PAREDE.janela) { if (q && !q.tabuas && !q.chapa && !q.grade && q.tipo !== 'janela_grade' && q.tipo !== 'basculante') l.push({ tipo: 'janela', aberta: !!(q.aberta || q.quebrada), ...y }); }
      else if (q && sim.dados.moveis[q.tipo]?.marcas?.includes('porta')) { const fechada = !q.aberta && !q.quebrada && (q.trancada || q.tabuas || q.chapa); if (!fechada || (!q.tabuas && !q.chapa && (dura[F?.classe(q)] ?? 3) < (dura[minha] ?? 3))) l.push({ tipo: 'porta', aberta: !fechada, ...y }); }
      else if (!q && PAREDES[w]?.anda && w !== 0) l.push({ tipo: 'vao', aberta: true, ...y });
    }
  }
  return l;
}
