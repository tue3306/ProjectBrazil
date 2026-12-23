// Esquema de data/pessoas_modelo.json: gente escrita à mão para a tela Jogar. Uma por linha.
//   inicio: id de início em regioes.json. estilo: o jeito de jogar (a tela nunca mostra dois iguais). forte e fraco: { desenho (ui/menus/desenhos.js), traco (id ou null, quando vem do ofício), texto }.
//   escondidos: traços que a pessoa tem e a tela não conta; o jogador descobre vivendo (sim/pessoa_descobertas.js). Os textos ficam em locale/pt_BR/pessoa.json (pessoa.modelo.<id>.*).
import { ORIGENS, LEMBRANCAS } from '../../sim/pessoa_listas.js';
export const ESTILOS = ['gente', 'cabeca', 'corpo', 'estrada', 'constroi', 'cuida', 'conserta', 'escondido', 'mato', 'corre', 'briga'];
export default {
  forma: 'mapa', campos: { nome: 'texto', apelido: 'qualquer?', sexo: 'um:f|m', idade: 'inteiro', profissao: 'id:profissoes', origem: 'texto', inicio: 'texto', estilo: `um:${ESTILOS.join('|')}`, acorda: 'texto', forte: 'qualquer', fraco: 'qualquer', escondidos: 'lista:id:tracos', move: 'texto', memoria: 'id:itens', aparencia: 'qualquer' },
  extra(d, tudo, erro) {
    const inicios = new Set(Object.values(tudo.regioes || {}).flatMap((r) => (r.inicios || []).map((i) => i.id))), porOficio = {};
    for (const [id, p] of Object.entries(d)) {
      porOficio[p.profissao] = (porOficio[p.profissao] || 0) + 1; if (inicios.size && !inicios.has(p.inicio)) erro(`${id} › inicio`, `início que não existe: ${p.inicio}`); if (!ORIGENS[p.origem]) erro(`${id} › origem`, `origem que não existe: ${p.origem}`); if (!LEMBRANCAS[p.memoria]) erro(`${id} › memoria`, `lembrança que não existe: ${p.memoria}`); if (!(p.idade >= 18 && p.idade <= 90)) erro(`${id} › idade`, 'precisa ser de 18 a 90');
      const tr = [p.forte?.traco, p.fraco?.traco, ...(p.escondidos || [])].filter(Boolean); let s = tudo.profissoes?.[p.profissao]?.pontos ?? 0;
      for (const q of ['forte', 'fraco']) if (typeof p[q]?.texto !== 'string' || typeof p[q]?.desenho !== 'string') erro(`${id} › ${q}`, 'precisa de desenho e texto');
      for (const x of tr) { const t = tudo.tracos?.[x]; if (!t) { if (tudo.tracos) erro(`${id} › tracos`, `traço que não existe: ${x}`); continue; } s -= t.custo; if (t.escolha === false) erro(`${id} › tracos`, `${x}: só a vida dá`); if (t.fora_de?.includes(p.profissao)) erro(`${id} › tracos`, `${x} não combina com ${p.profissao}`); for (const y of tr) if (t.incompativel?.includes(y)) erro(`${id} › tracos`, `${x} briga com ${y}`); }
      if (tudo.profissoes && s < 0) erro(`${id} › tracos`, `a conta não fecha (${s}): ponha um fraco ou tire um forte`);
      for (const [slot, r] of Object.entries(p.aparencia?.roupas || {})) if (tudo.itens && tudo.itens[r.tipo]?.veste !== slot) erro(`${id} › aparencia › ${slot}`, `${r.tipo} não veste aí`);
    }
    if (tudo.profissoes) for (const o in tudo.profissoes) if ((porOficio[o] || 0) < 2) erro(o, 'cada ofício precisa de pelo menos duas pessoas');
  },
};
