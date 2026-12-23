// O que a tela oferece perto de um avião, da bomba, da fonte e dos papéis, e a leitura do painel para quem está pilotando.
import { t } from '../core/texto.js';
import { nomeItem, itensPerto } from './veiculos_util.js';
import { nomeDaPeca } from './avioes_oficina.js';
import { pistaPrecisa, estolCom, forcaDe } from './avioes_voo.js';
const SERVE = new Set(['gasolina_aviacao', 'querosene', 'gasolina', 'etanol', 'diesel']);
export function registrarOpcoes(sis) {
  const { sim, oficina: of, cabine: cab } = sis, op = (k, comando, args, prioridade, x) => ({ texto: t(`aviao.op.${k}`, x), comando, args, prioridade });
  sim.interacoes.registrar((_, al) => (al.tipo === 'aviao' ? doAviao(al.aviao) : al.tipo === 'objeto' ? doObjeto(al.obj) : al.tipo === 'item' && sim.itens.tem(al.item, 'caderneta_voo') ? [op('caderneta', 'LerCadernetaDoAviao', { item: al.item }, 12)] : null));
  function doAviao(v) {
    const m = sis.modelo(v), l = [], a = { aviao: v }; if (!v.quebrado) { l.push(op('entrar', 'EntrarAviao', a, v.trancado && !cab.temChave(v) ? 30 : 60)); if (v.trancado && !cab.temChave(v)) l.push(op('arrombar', 'ArrombarAviao', a, 28)); else if (!v.direta && !cab.temChave(v)) l.push(op('direta', 'LigacaoDiretaAviao', a, 40)); } const sei = m.pecas.every((p) => v.sabe[p]) && v.sabe.agua; l.push(op(sei ? 'olhar_de_novo' : 'olhar', 'OlharAviao', a, sei ? 8 : 70));
    for (const p of m.pecas) {
      if (!v.sabe[p]) continue; const e = v.pecas[p], nova = of.serve(v, p), x = { peca: nomeDaPeca(p) }; if (!v.quebrado) { if (e < 0.6 || (nova && (nova.cond ?? 1) > e + 0.1)) l.push(op('trocar', 'TrocarPecaAviao', { ...a, peca: p, item: nova }, nova ? 52 - e * 10 : 20 - e * 10, x)); const r = of.b.pecas[p].remenda; if (r && e > 0.02 && e < r.ate - 0.05) l.push(op('remendar', 'RemendarAviao', { ...a, peca: p }, 24, x)); }
      if (e > 0.05) l.push(op('tirar', 'TirarPecaAviao', { ...a, peca: p }, v.quebrado ? 45 : 2, x));
    }
    if (!v.quebrado) { for (const i of itensPerto(sis, (q) => q.liquido?.litros > 0.05 && SERVE.has(q.liquido.tipo)).slice(0, 3)) l.push(op('abastecer', 'AbastecerAviao', { ...a, item: i }, i.liquido.tipo === m.combustivel ? 50 : 6, { liquido: t(`itens.liquido.${i.liquido.tipo}`) })); if (v.comb > 1.5 && (!v.sabe.agua || v.agua > 0.03)) l.push(op('drenar', 'DrenarAviao', a, v.sabe.agua ? 48 : 14)); if (v.pecas.bateria > 0.02 && v.carga < 0.4 && v.sabe.bateria) l.push(op('chupeta', 'ChupetaAviao', a, 22)); }
    if (!v.trancado) for (const i of new Set(Object.values(sim.jogador.maos).filter(Boolean))) l.push(op('por', 'GuardarNoAviao', { ...a, item: i }, 25, { item: nomeItem(sim, i.tipo) }));
    if (!v.trancado) l.push({ texto: t('aviao.op.bagageiro'), painel: 'recipiente', comando: 'AbrirBagageiroDoAviao', args: { ...a, onde: `veiculo:${v.id}` }, prioridade: 26 }); return l;
  }
  sim.comandos.registrar('AbrirBagageiroDoAviao', { validar: (_, a) => { const v = of.de(a), r = v === sis.meu ? null : of.aoPe(v); return r || (v.trancado ? of.m('trancado') : null); }, executar: (_, a) => ({ onde: `veiculo:${of.de(a).id}` }) });
  function doObjeto(o) {
    if (o.peca && of.b.pecas[o.peca] && !o.tirada) return [op('tirar_solta', 'TirarPecaSoltaDeAviao', { obj: o }, 20, { peca: nomeDaPeca(o.peca) })];
    if (o.tipo === 'fonte_patio') { const e = of.naFonte(o); return [op(e && !e.pecas ? 'fonte_bateria' : 'fonte', 'CarregarNaFonteDoAviao', { obj: o }, 18)]; }
    if (o.tipo !== 'bomba_aviacao' || !o.tanque) return null; const nome = t(`itens.liquido.${o.tanque}`), l = [], v = of.naMangueira(o); for (const i of itensPerto(sis, (q) => sim.dados.itens[q.tipo]?.liquido_l >= 1 && (!q.liquido || q.liquido.tipo === o.tanque)).sort((p, q) => sim.dados.itens[q.tipo].liquido_l - sim.dados.itens[p.tipo].liquido_l).slice(0, 3)) l.push(op('encher', 'EncherGalaoDeAviao', { obj: o, item: i }, 20, { item: nomeItem(sim, i.tipo), liquido: nome })); if (!l.length) l.push(op('encher', 'EncherGalaoDeAviao', { obj: o, item: null }, 20, { item: nomeItem(sim, 'galao_aviacao'), liquido: nome })); if (v) l.push(op('mangueira', 'PuxarMangueiraDoAviao', { obj: o }, 24, { aviao: of.nome(v) })); return l;
  }
}
/** O painel, como a tela mostra. Números de verdade só do que tem mostrador. */
export function quadroDoAviao(sis, v) {
  const m = sis.modelo(v), { sim } = sis, peso = sis.pesoLevado(v) / m.massa_kg, alto = sis.alto(v), vs = estolCom(m, peso), ligado = v.motor === 'ligado', agora = sim.segundos; if (v.solo && (v.medidoEm === undefined || agora - v.medidoEm > 0.8 || agora < v.medidoEm)) { v.medidoEm = agora; const piso = sis.pisos[sim.mundo.pronto(Math.floor(v.x), Math.floor(v.z)) ? sim.mundo.piso(Math.floor(v.x), Math.floor(v.z), 0) : 0] || [0.3, 0]; v.precisa = pistaPrecisa(m, sis.B, { peso, forca: forcaDe(v, m), atrito: piso[0] }); v.livre = sim.aeroporto?.pista?.livre?.(v.x, v.z, v.ang, { asa_m: m.enverga_m * 0.5 + 0.3, asa_y_m: m.asa_y_m, folga_m: m.comp_m * 0.3 }) ?? 0; }
  const avisos = []; if (v.estolado) avisos.push('estol'); else if (!v.solo && v.vel < vs * sis.B.voo.estol_avisa) avisos.push('devagar'); if (!v.solo && v.motor !== 'ligado') avisos.push('sem_motor'); if (v.engasga > 0) avisos.push('engasga'); if (v.trava > 0) avisos.push('trava'); if (v.comb < m.tanque_l * 0.12) avisos.push('reserva'); if (!v.solo && alto < 14 && v.gama < -0.12) avisos.push('chao'); if (v.solo && peso * m.massa_kg > m.carga_kg * 1.25 + v.comb * 0.76) avisos.push('pesado');
  return { nome: sis.oficina.nome(v), km: v.vel * 3.6, alto, pot: v.pot, ligado, tentando: !!v.partida, solo: v.solo, comb: v.comb, tanque: m.tanque_l, minutos: ligado ? v.comb / Math.max(0.1, m.consumo_l_min * (sis.B.partida.marcha_lenta + (1 - sis.B.partida.marcha_lenta) * Math.max(0.55, v.pot))) : null, rumo: ((v.ang * 180) / Math.PI + 360 + 180) % 360, gama: v.gama, inclina: v.inclina, minimo: vs * 3.6, precisa: v.solo ? v.precisa : null, livre: v.solo ? v.livre : null, mao: sis.maoDe(), avisos, acoes: acoesDe(sis, v), passageiros: v.passageiros.length };
}
function acoesDe(sis, v) {
  const { sim } = sis, l = [], por = (k, comando, args = {}, x) => l.push({ id: k, texto: t(`aviao.op.${k}`, x), comando, args, motivo: sim.comandos.motivo(comando, args) }); if (v.solo && v.vel < 0.6) { const q = sis.cabine.querem(v); if (q.length) por('chamar', 'ChamarParaAviao', {}, { nome: q[0].apelido || q[0].nome }); } if (!v.solo && v.itens.length) por('soltar', 'SoltarCargaAviao'); for (const f of sis.maisAcoes) f(v, por); return l;
}
