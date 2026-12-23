// Um lugar de prova para cada tipo de obra, e a conferência de que ela sai do papel e muda o mundo.
import { patio, erguer, dados, assert, DX, DZ, semFalhas, dar } from './ajuda.js';
const FORA = [34.5, 26.5, 0];
/** Onde esta receita se faz no pátio: { pe: [x, z, k], alvo: [x, z, k, r, lado], antes? } */
export function cenaDe(id) {
  const C = dados.construcoes[id], F = C.faz, q = C.quer || [];
  switch (C.onde) {
    case 'abertura': { const janela = F.em?.[0] === 'janela'; return janela ? { pe: [14.5, 36.5, 0], alvo: [14, 37, 0, 2, 2], antes: ['plastico', 'vidro'].includes(F.qual) ? (s) => { const j = s.mundo.abertura(14, 37, 0, 2); s.mundo.mudar(j, { quebrada: true, vida: 0 }); } : null } : { pe: [12.5, 36.5, 0], alvo: [12, 37, 0, 2, 2] }; }
    case 'parede': { const [x, z, k] = FORA; const p = F.em.includes('muro') ? 'muro' : F.em.includes('tabuas') ? 'tabuas' : 'parede'; return { pe: FORA, alvo: [Math.floor(x), Math.floor(z) - 1, k, 0, 0], antes: (s) => { s.mundo.mudarParede(Math.floor(x), Math.floor(z) - 1, k, 0, p); s.mundo.mudarCelula(Math.floor(x), Math.floor(z) - 1, k, { acab: s.construcao.acab('tijolo') }); } }; }
    case 'acima': return { pe: [20.5, 35.5, 0], alvo: [20, 34, 0, 0] };
    case 'ponte': return { pe: [19.5, 34.5, 1], alvo: [20, 34, 1, 1] };
    case 'escada': return { pe: [14.5, 41.4, 0], alvo: [14, 40, 0, 0] };
    case 'torre': return { pe: [34.5, 28.5, 0], alvo: [35, 29, 0, 3] };
    case 'arvore': return { pe: [36.5, 36.5, 0], alvo: [36, 34, 0, 2] };
    case 'lado': return q.includes('andar') ? { pe: [14.5, 34.5, 1], alvo: [14, 33, 1, 0, 0] } : { pe: FORA, alvo: [34, 25, 0, 0, 0] };
  }
  if (q.includes('andar')) return { pe: [14.5, 34.5, 1], alvo: [14, 33, 1, 0] }; if (q.includes('chegada')) return { pe: [14.5, 39.5, 0], alvo: [14, 38, 0, 0] }; if (q.includes('parede') || C.dentro) return { pe: [12.5, 34.5, 0], alvo: null, sala: true };
  if (C.sobre) return { pe: [20.5, 35.5, 0], alvo: [20, 34, 0, 0] }; return { pe: FORA, alvo: [34, 24, 0, 0] };
}
const foto = (s, x, z) => { const m = s.mundo, l = []; for (let k = 0; k <= 2; k++) for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) { const X = x + a, Z = z + b; l.push(m.altura(X, Z, k), m.piso(X, Z, k), s.construcao.acabEm(X, Z, k), s.construcao.tintaEm(X, Z, k)); for (let q = 0; q < 4; q++) l.push(m.parede(X, Z, k, q)); } for (const o of m.objetosPerto(x + 0.5, z + 0.5, 4)) if (o.tipo !== 'item_chao') { const { itens, ...r } = o; l.push(JSON.stringify(r)); } for (const e of s.construcao.estrutura.celulas.values()) l.push(`${e.x},${e.z},${e.k},${e.t},${e.manta || ''}`); return l.join('|'); };
/** Faz a obra e devolve null, ou a frase do que deu errado. */
export async function provar(id) {
  const c = cenaDe(id), sim = await patio({ x: c.pe[0], z: c.pe[1], k: c.pe[2], nivel: 9, semente: `t_${id}` }); sim.construcao.descobrir(id); c.antes?.(sim); let alvo = c.alvo;
  if (c.sala) { for (let z = 34; z <= 37 && !alvo; z++) for (let x = 10; x <= 15 && !alvo; x++) for (let r = 0; r < 4 && !alvo; r++) if (sim.construcao.obras.lugar.achar(id, x, z, 0, r).motivo === undefined) alvo = [x, z, 0, r]; if (!alvo) return `${id}: não coube em canto nenhum da sala`; }
  const [x, z, k, r, lado] = alvo, antes = foto(sim, x, z), lugar = sim.construcao.obras.lugar.achar(id, x, z, k, r, lado); if (lugar.motivo) return `${id}: ${lugar.motivo}`; const vazio = sim.construcao.pode(id, x, z, k, r, lado), C = dados.construcoes[id]; const pede = C.etapas[0]; if ((Object.keys(pede.usa).length || pede.ferramentas.length) && !vazio) return `${id}: de mãos vazias, o jogo deixou começar`;
  const q = erguer(sim, id, x, z, k, r, lado); if (!q.ok) return `${id}: ${q.motivo}`; if (!(q.segundos >= 1)) return `${id}: saiu em ${q.segundos} s`; if (sim.mundo.objetosPerto(x + 0.5, z + 0.5, 4).some((o) => o.obra)) return `${id}: sobrou obra aberta no lugar`; if (foto(sim, x, z) === antes) return `${id}: nada mudou no mundo`; try { semFalhas(sim, 'construcao'); } catch (e) { return `${id}: ${e.message}`; } return null;
}
export async function provarFatia(parte, de) { const ids = Object.keys(dados.construcoes).filter((_, i) => i % de === parte), ruins = []; for (const id of ids) { let r; try { r = await provar(id); } catch (e) { r = `${id}: ${e.stack.split('\n').slice(0, 4).join(' ')}`; } if (r) ruins.push(r); } assert.equal(ruins.length, 0, `${ruins.length} de ${ids.length} construções não saem:\n  ${ruins.join('\n  ')}`); return ids.length; }
export { DX, DZ, dar };
