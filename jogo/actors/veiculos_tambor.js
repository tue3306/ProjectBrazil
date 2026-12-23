// Tambor de combustível: o que sobrou em oficina, cais, obra, galpão e sítio. Só tambor que já estava no mundo e onde ninguém guardou água; o que a pessoa constrói é da chuva.
import { t } from '../core/texto.js';
import { Sorteio, mistura } from '../core/sementes.js';
import { preso, veiculoDe } from './veiculos_util.js';

/** Onde este tambor está, pelo prédio, pelo lugar da região ou pela bomba do lado. */
const PREDIO = { oficina: 'oficina', oficina_moto: 'oficina', borracharia: 'oficina', estaleiro: 'oficina', posto_gasolina: 'bomba', galpao: 'galpao', armazem: 'galpao', deposito_construcao: 'obra', casa_sitio: 'sitio', curral: 'sitio', casa_farinha: 'sitio' };
const LUGAR = { canteiro_obra: 'obra', madeireira: 'obra', rancho: 'sitio', vila_rural: 'sitio', fazenda_queimada: 'sitio', pista: 'oficina', posto: 'bomba', borracharia: 'oficina', pesqueiro: 'cais' };

export function registrarTambor(sis) {
  const { sim } = sis, F = sis.b.combustivel, T = F.tambor, memo = new WeakMap(), m = (k, x) => t(`veiculos.motivo.${k}`, x);
  function onde(o) {
    const M = sim.mundo, ehBomba = (q) => sim.dados.moveis[q.tipo]?.marcas?.includes('combustivel'); if (M.objetosPerto(o.x, o.z, T.perto_bomba, o.k).some(ehBomba)) return 'bomba';
    const p = M.predio(o.x, o.z, o.k); if (p) return PREDIO[p.tipo] || null; const s = M.setor(o.x, o.z); for (const q of s?.predios || []) if (PREDIO[q.tipo] && o.x >= q.x0 - 6 && o.x <= q.x1 + 6 && o.z >= q.z0 - 6 && o.z <= q.z1 + 6) return PREDIO[q.tipo];
    for (const r of Object.values(sim.dados.regioes || {})) for (const l of r?.lugares || []) if (LUGAR[l.tipo] && o.x >= l.x - 4 && o.x <= l.x + (l.w || 0) + 4 && o.z >= l.z - 4 && o.z <= l.z + (l.d || 0) + 4) return LUGAR[l.tipo];
    const c = sim.dados.lugares?.bairros?.centro_porto; return c && Math.hypot(o.x - c.x, o.z - c.z) < (c.raio || 0) ? 'cais' : null;
  }
  /** O combustível deste tambor: { tipo, litros, nasc, agua }, ou null se ele for de água, estiver seco ou nunca teve. */
  sis.tamborDe = (o) => {
    if (!o || o.tipo !== 'tambor') return null; if (o.combustivel) return o.combustivel.litros > 0.05 ? o.combustivel : null; if (String(o.id)[0] === 'n' || typeof o.litros === 'number') return null; if (memo.has(o)) return memo.get(o);
    const lugar = onde(o), S = new Sorteio(mistura(sim.semente, 'tambor', o.id)); let r = null; if (lugar && S.chance(Math.min(1, (T.chance[lugar] || 0) * (sim.opcoes.combustivel ?? 1)))) r = { tipo: S.porPeso(T.tipos[lugar] || T.tipos.resto), litros: +S.entre(...T.litros).toFixed(1), nasc: -S.inteiro(10, 60) * 1440, agua: S.chance(0.2) ? +S.entre(0.01, 0.06).toFixed(3) : 0 }; memo.set(o, r); return r;
  };
  const pode = (a) => { const r = preso(sis); if (r) return r; const j = sim.jogador, o = a?.obj; if (j.veiculo) return m('saia_antes'); if (!o || !sim.mundo.objetos.has(o.id)) return m('sumiu'); const c = sim.mundo.centro(o); if (Math.hypot(c.x - j.x, c.z - j.z) > 2.4) return m('longe'); const q = sis.tamborDe(o); return q ? sis.vasilhaServe(a.item, q.tipo) : m('tambor_seco'); };
  sim.comandos.registrar('EncherNoTambor', { validar: (_, a) => pode(a), executar: (_, a) => {
    const o = a.obj, q = sis.tamborDe(o), cabe = sim.dados.itens[a.item.tipo].liquido_l - (a.item.liquido?.litros || 0), l = Math.min(cabe, q.litros); let ja = 0;
    const passa = (parte) => { const d = l * parte - ja, x = sis.tamborDe(o); if (d <= 0.01 || !x) return; ja += d; sis.encherVasilha(a.item, x.tipo, d, { nasc: x.nasc, agua: x.agua }); const resta = +(x.litros - d).toFixed(2); sim.mundo.mudar(o, resta > 0.05 ? { combustivel: { ...x, litros: resta } } : { combustivel: null, litros: 0, quimica: 0.6, turva: 0.5 }); };
    sim.acoes.comecar({ nome: t('veiculos.fazendo.tambor'), segundos: T.abre_s + l / T.l_s, pose: 'agachar_mexer', som: { tipo: 'agua', cada: 1.6 }, alvo: sim.mundo.centro(o), aoCancelar: (s, parte) => passa(parte), aoFim: () => { passa(1); sis.dizer(sis.tamborDe(o) ? 'veiculos.frase.tambor' : 'veiculos.frase.tambor_acabou', 'corpo', 0); } });
  } });
  /** Olhar a bomba: diz o que ainda tem dentro e o que falta para levar. Funciona de mãos vazias, para ninguém passar reto. */
  sim.comandos.registrar('OlharBomba', { validar: (_, a) => { const r = preso(sis); if (r) return r; const o = a?.obj; if (sim.jogador.veiculo) return m('saia_antes'); if (!o || !sim.mundo.objetos.has(o.id)) return m('sumiu'); const c = sim.mundo.centro(o); return Math.hypot(c.x - sim.jogador.x, c.z - sim.jogador.z) > 2.4 ? m('longe') : null; }, executar: (_, a) => {
    const c = sim.mundo.centro(a.obj); sim.acoes.comecar({ nome: t('veiculos.fazendo.olhar_bomba'), segundos: 1.6, pose: 'mexer', alvo: c, aoFim: () => { const r = sis.bomba(a.obj), tem = ['gasolina', 'etanol', 'diesel'].filter((k) => r[k] > 0.05); if (!tem.length) return sis.avisar('veiculos.motivo.bomba_seca', 'ruim'); sis.avisar(sis.vasilhas().length || sis.carroNaBomba(c) ? 'veiculos.frase.bomba_tem' : 'veiculos.frase.bomba_tem_sem_vasilha', 'bom', { lista: tem.map((k) => `${t(`veiculos.combustivel.${k}`)}, uns ${Math.max(1, Math.round(r[k]))} litros`).join('; ') }); } });
  } });
  sim.comandos.registrar('BatizarVeiculo', { validar: (_, a) => { const v = veiculoDe(sis, a); return !v || !v.batismo ? m('sem_nome') : sis.dentro(v) || sis.aoLado(v) ? null : m('longe'); }, executar: (_, a) => { sis.batizar(veiculoDe(sis, a), a.nome); } });
}
