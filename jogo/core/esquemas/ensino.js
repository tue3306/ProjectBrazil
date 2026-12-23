// Esquema de data/ensino.json: uma receita por coisa que trava o jogador. Aqui se confere que todo item, tabela de saque e número citado existe de verdade.
/** Teclas que uma receita pode mostrar (nomes de ui/entrada.js › ACOES). */
const ACOES_DE_TELA = ['usar', 'opcoes', 'empurrar', 'golpear', 'chutar', 'recarregar', 'lanterna', 'itens', 'corpo', 'fabricar', 'obra', 'mapa', 'celular', 'caderno', 'grupo', 'atalho1', 'atalho2', 'atalho3', 'atalho4', 'atalho5'];
const BARULHO = ['nenhum', 'pouco', 'medio', 'muito'], VEM = ['porta', 'falta'], LIQUIDOS = ['gasolina', 'etanol', 'diesel', 'agua'];
/** Valor de 'balance/portas:carga.por_s', ou undefined. */
export const valorDe = (tudo, ref) => { if (typeof ref !== 'string') return ref; const i = ref.indexOf(':'); if (i < 0) return undefined; let v = tudo[ref.slice(0, i)]; for (const p of ref.slice(i + 1).split('.')) v = v?.[p]; return v; };
const numero = (v) => Number.isFinite(v) || (Array.isArray(v) && v.length === 2 && v.every(Number.isFinite));
const VAZIO = { parado_s: 2, lugares: {}, faltas: {}, assuntos: {} };
const esquema = { forma: 'objeto', campos: { notas: 'texto?', parado_s: 'numero', lugares: 'mapa:qualquer', faltas: 'mapa:qualquer', assuntos: 'mapa:qualquer' }, extra(d, tudo, erro) {
  const etiquetas = new Set(Object.values(tudo.itens || {}).flatMap((i) => i.etiquetas || [])), pedidos = (onde, l) => { for (const p of l || []) { const id = String(p).replace(/^[#~@]/, ''); if (p[0] === '#' ? !etiquetas.has(id) : p[0] === '~' ? !LIQUIDOS.includes(id) : p[0] === '@' ? id !== 'arma' : tudo.itens && !Object.hasOwn(tudo.itens, id)) erro(onde, `pede o que não existe: ${p}`); } };
  for (const [id, l] of Object.entries(d.lugares)) for (const c of l) if (tudo.loot && !Object.hasOwn(tudo.loot, c)) erro(`lugares › ${id}`, `tabela de saque que não existe: ${c}`);
  for (const [k, l] of Object.entries(d.faltas)) pedidos(`faltas › ${k}`, l);
  const classes = tudo['balance/portas']?.classes;
  for (const [id, a] of Object.entries(d.assuntos)) {
    const o = `assuntos › ${id}`; if (!a.grupo) erro(o, 'falta grupo'); if (a.vem && !VEM.includes(a.vem)) erro(o, `vem desconhecido: ${a.vem}`); if (!a.vem && !a.jeitos?.length) erro(o, 'precisa de pelo menos um jeito'); for (const c of a.classes || []) if (classes && !classes[c]) erro(o, `classe de porta que não existe: ${c}`); pedidos(o, a.ganha);
    const vistos = new Set(); for (const j of a.jeitos || []) { const q = `${o} › ${j.id}`; if (!j.id || vistos.has(j.id)) erro(o, `jeito sem nome ou repetido: ${j.id}`); vistos.add(j.id); pedidos(q, j.pede); if (j.tecla && !ACOES_DE_TELA.includes(j.tecla)) erro(q, `tecla desconhecida: ${j.tecla}`); if (j.s !== undefined && !numero(valorDe(tudo, j.s))) erro(q, `tempo que não existe: ${j.s}`); if (j.barulho !== undefined && !BARULHO.includes(j.barulho) && !numero(valorDe(tudo, j.barulho))) erro(q, `barulho que não existe: ${j.barulho}`); }
  }
} };
/** Cartão de ajuda não pode impedir o jogo de abrir: tira só as entradas com erro, avisando, e devolve o resto. Sem arquivo, devolve tudo vazio. */
esquema.leve = (d, tudo, avisar = () => {}) => {
  const bom = { ...VAZIO }; if (Number.isFinite(d?.parado_s)) bom.parado_s = d.parado_s;
  for (const parte of ['lugares', 'faltas', 'assuntos']) { bom[parte] = {}; for (const [id, v] of Object.entries(d?.[parte] || {})) { const erros = []; try { esquema.extra({ ...VAZIO, [parte]: { [id]: v } }, tudo, (onde, m) => erros.push(`${onde}: ${m}`)); } catch (e) { erros.push(`${parte} › ${id}: ${e.message}`); } if (erros.length) erros.forEach(avisar); else bom[parte][id] = v; } }
  return bom;
};
export default esquema;
