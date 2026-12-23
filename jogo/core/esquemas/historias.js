// Esquema de data/historias.json: cenas montadas dentro dos cômodos, bilhetes e cartazes. Os textos ficam em locale/pt_BR/mundo.json (bilhete.<id>, cartaz.<id>).
// cena: { comodos, estados?, tipos? (de prédio), regioes?, andar? ('terreo'|'alto'|'fundo'), areaMin?, areaMax?, peso?, passos: [{ faz, ... }] }. Quem monta e explica cada passo: world/geracao/historias.js (PASSOS).
// papel: { fio?, ordem? (posição no fio), comodos?, tipos?, regioes?, estados?, peso?, cena? (true: só aparece dentro de uma cena) }
const FAZ = new Set(['por', 'item', 'bilhete', 'sangue', 'arrasto', 'movel', 'tirar', 'porta', 'janela', 'roda', 'ponto', 'agua']);
const ESTADOS = new Set(['habitada', 'abandonada', 'saqueada', 'mofada', 'queimada']);
export default {
  forma: 'objeto', campos: { cenas: 'mapa:qualquer', bilhetes: 'mapa:qualquer', cartazes: 'mapa:qualquer' },
  extra(d, tudo, erro) {
    const lista = (onde, l, tem, nome) => { if (l === undefined) return; if (!Array.isArray(l) || !l.length) return erro(onde, 'esperava uma lista com pelo menos um valor'); for (const q of l) if (!tem(q)) erro(onde, `${nome} que não existe: "${q}"`); };
    const comum = (onde, h) => { lista(`${onde} › tipos`, h.tipos, (t) => !tudo.predios || tudo.predios[t], 'tipo de prédio'); lista(`${onde} › estados`, h.estados, (t) => ESTADOS.has(t), 'estado'); if (h.peso !== undefined && !(h.peso > 0)) erro(`${onde} › peso`, 'esperava um número maior que 0'); };
    for (const [id, h] of Object.entries(d.cenas || {})) {
      const onde = `cenas › ${id}`; comum(onde, h); lista(`${onde} › comodos`, h.comodos ?? [], () => true, 'cômodo'); if (!h.passos?.length) { erro(onde, 'cena sem passos'); continue; } if (!h.passos.some((p) => p.obriga) && !h.passos.some((p) => p.faz === 'agua')) erro(onde, 'pelo menos um passo precisa ser obrigatório');
      h.passos.forEach((p, i) => { const q = `${onde} › passo ${i + 1}`; if (!FAZ.has(p.faz)) erro(q, `não sei fazer "${p.faz}"`); const tipos = [].concat(p.tipo ?? []); if (p.faz === 'por' || p.faz === 'roda') { if (!tipos.length) erro(q, 'falta tipo'); for (const t of tipos) if (tudo.moveis && !tudo.moveis[t]) erro(q, `móvel que não existe: ${t}`); } if (p.faz === 'item') { if (!tipos.length) erro(q, 'falta tipo'); for (const t of tipos) if (tudo.itens && !tudo.itens[t]) erro(q, `item que não existe: ${t}`); }
        if (p.faz === 'bilhete') { for (const t of [].concat(p.texto ?? [])) if (!d.bilhetes?.[t]) erro(q, `bilhete que não existe: ${t}`); if (p.fio && !Object.values(d.bilhetes || {}).some((b) => b.fio === p.fio)) erro(q, `nenhum bilhete no fio "${p.fio}"`); } if (p.campos?.textoId?.startsWith('cartaz.') && !d.cartazes?.[p.campos.textoId.slice(7)]) erro(q, `cartaz que não existe: ${p.campos.textoId}`); });
    }
    for (const nome of ['bilhetes', 'cartazes']) for (const [id, b] of Object.entries(d[nome] || {})) { comum(`${nome} › ${id}`, b); if (b.fio && !Number.isInteger(b.ordem)) erro(`${nome} › ${id}`, 'bilhete de um fio precisa de ordem'); }
  },
};
