// O que o tempo faz com as coisas: comida azeda, lata estufa, papel desmancha, ferro enferruja, pilha acaba, vela pinga até o fim.
// A idade da comida é contada em minutos "de 24 graus": item.velho (até item.visto) mais o que passou desde então vezes item.fat (o fator do lugar onde ela está).
import { limitar } from '../core/contas.js';
import { t } from '../core/texto.js';
import { aviso, frase, marcas } from './itens_base.js';

export class Tempo {
  constructor(I) { this.I = I; this.sim = I.sim; this.b = I.b; }
  sorteio() { return this.sim.sementes.para('itens'); }
  validade(item) { const d = this.I.def(item); let v = item.validade_dias ?? d.validade_dias; if (!v) return 0; if (item.aberta) v = Math.min(v, this.b.frescor.aberta_dias); return v * 1440; }
  lataFechada(item) { return !item.aberta && this.I.tem(item, 'lata'); }
  /** Que ar pega este lugar: { temp, um, sol, nome }. o: móvel, item no chão ou nada (com o jogador). */
  ar(o = null, fechado = false) {
    const { sim, b } = this, p = o || sim.jogador, x = p.x, z = p.z, k = p.k; let temp = sim.clima.temperaturaEm(x, z, k), um = sim.clima.umidadeEm(x, z, k), sol = 0; if (!Number.isFinite(temp)) temp = b.frescor.ref_c; if (!Number.isFinite(um)) um = 0.6;
    if (o && !fechado && !sim.mundo.coberto(x, z, k)) { sol = sim.clima.agora(x, z).sol || 0; temp += sol * b.frescor.sol; }
    if (o) { const m = marcas(sim, o); if (m.includes('frio')) { const f = this.frio(o); const alvo = o.tipo === 'freezer' ? b.frescor.freezer_c : b.frescor.geladeira_c; temp += (Math.min(alvo, temp) - temp) * f; um = um * (1 - f) + 0.45 * f; } else if (m.includes('frio_passivo')) temp = temp * b.frescor.isopor + b.frescor.geladeira_c * (1 - b.frescor.isopor) * 1.6; }
    return { temp, um, sol };
  }
  frio(o) { const v = this.sim.energia.frio?.(o); if (typeof v === 'number' && Number.isFinite(v)) return limitar(v, 0, 1); return this.sim.energia.temEnergia(o.x, o.z, o.k) ? 1 : 0; }
  /** Quantas vezes mais depressa (ou devagar) estraga ali. */
  fator(item, ar) {
    const F = this.b.frescor, d = this.I.def(item); if (!d.validade_dias && !item.validade_dias) return 0; if (this.lataFechada(item)) return ar.temp > F.lata_quente_c ? F.lata * 2 : F.lata; const seco = d.etiquetas.includes('seco') && !item.cozido;
    let f = ar.temp <= F.congela_c ? F.congelado : F.q10 ** (limitar(ar.temp - F.ref_c, -22, 22) / (seco ? 20 : 10)); if (d.calor_critico && ar.temp > d.calor_critico) f *= 2; const umc = d.umidade_critica; if (umc !== undefined && ar.um > umc) f *= F.mofo; if ((item.umid || 0) > F.molhada_de && !d.etiquetas.includes('bebida')) f *= F.molhada; return f;
  }
  /** Pote de sílica guardado junto puxa a umidade do que está fechado com ele, até encher (secar no fogo é com o ambiente). */
  comSilica(lista, ar) {
    for (const i of lista) { if (!this.I.tem(i, 'seca') || (i.cheia || 0) >= 1) continue; const m = this.sim.tempo.minutos, U = this.b.umidade; if (i.visto !== undefined && m > i.visto && ar.um > U.silica_de) i.cheia = Math.min(1, Math.round(((i.cheia || 0) + ((m - i.visto) / 1440) * U.silica_dia * (ar.um - U.silica_de)) * 1e4) / 1e4); i.visto = Math.floor(m); return { ...ar, um: ar.um * U.silica }; } return ar;
  }
  /** Fecha a conta da idade até agora e passa a contar com o ar novo. */
  marcar(item, ar) {
    const d = this.I.def(item); if (item.itens) { const termica = d.termica ? { ...ar, temp: ar.temp * d.termica + this.b.frescor.geladeira_c * (1 - d.termica) } : ar; const la = item.itens.length > 1 ? this.comSilica(item.itens, termica) : termica; for (let i = item.itens.length - 1; i >= 0; i--) this.marcar(item.itens[i], la); }
    if (!d.validade_dias && !item.validade_dias) return; const m = this.sim.tempo.minutos, desde = item.visto ?? item.nasc; if (m > desde) { item.velho = (item.velho || 0) + (m - desde) * (item.fat ?? 1); item.visto = Math.floor(m); } else item.visto ??= Math.floor(m); item.fat = Math.round(this.fator(item, ar) * 1e4) / 1e4; this.apodrecer(item);
  }
  idade(item) { const m = this.sim.tempo.minutos; return (item.velho || 0) + Math.max(0, m - (item.visto ?? item.nasc ?? m)) * (item.fat ?? 1); }
  /** 0 podre, 1 fresco. O que não estraga vale 1. */
  frescor(item) { const d = this.I.def(item); if (!d) return 1; if (d.etiquetas.includes('podre')) return 0; if (item.estufada) return 0; const v = this.validade(item); return v ? limitar(1 - this.idade(item) / v, 0, 1) : 1; }
  apodrecer(item) {
    const v = this.validade(item); if (!v) return; const i = this.idade(item); if (this.lataFechada(item)) { if (i > v * 0.96 && !item.estufada) item.estufada = true; return; } if (i < v * this.b.frescor.vira_massa || !this.sim.dados.itens.comida_podre || item.tipo === 'comida_podre') return;
    const kg = this.I.def(item).peso_kg * (item.qtd ?? 1), eraDe = item.tipo; const id = item.id, nasc = item.nasc; const deixa = this.I.def(item).deixa; for (const k of Object.keys(item)) delete item[k]; Object.assign(item, { id, tipo: 'comida_podre', qtd: Math.max(1, Math.round(kg / this.sim.dados.itens.comida_podre.peso_kg)), cond: 1, nasc, umid: 0.5, era: eraDe }); if (deixa) item.em = deixa;
  }
  /** Traz para o presente tudo que está num móvel (geladeira de bairro sem luz conta as horas de luz que houve). */
  doMovel(o) {
    if (!o.itens?.length) return; const { sim } = this, m = sim.tempo.minutos, fria = marcas(sim, o).includes('frio'); const ar = o.itens.length > 1 ? this.comSilica(o.itens, this.ar(o, true)) : this.ar(o, true); if (!fria) { for (const i of o.itens) this.marcar(i, ar); return; }
    const E = sim.energia, liga = !o.quebrada && E.ligado?.(o) !== false && !E.queimado?.(o), alvo = o.tipo === 'freezer' ? this.b.frescor.freezer_c : this.b.frescor.geladeira_c; const amb = sim.clima.temperaturaEm(o.x, o.z, o.k);
    const contar = (i) => { if (i.itens) for (const q of i.itens) contar(q); const desde = i.visto ?? i.nasc; if (m - desde > 180 && this.validade(i)) { const luz = !liga ? 0 : E.rede?.fracao ? E.rede.fracao(o.x, o.z, desde, m) : this.frio(o); i.fat = this.fator(i, { temp: alvo, um: 0.45 }) * luz + this.fator(i, { temp: amb, um: ar.um }) * (1 - luz); } };
    for (const i of o.itens) { contar(i); this.marcar(i, ar); }
  }
  // ---- a cada minuto ----------------------------------------------------------------------------------------------
  minuto(m) {
    const { sim, b, I } = this, j = sim.jogador; if (!j.vivo) return; const c = sim.clima.agora(j.x, j.z), coberto = !!j.veiculo || sim.mundo.coberto(j.x, j.z, j.k); const chuva = coberto ? 0 : c.chuva || 0, vento = coberto ? 0 : c.vento?.forca || 0;
    const U = b.umidade, capa = I.def(j.vestindo.casaco || NADA)?.impermeavel ? 0 : 1; const acesos = this.acesos; acesos.length = 0;
    I.L.andar((i, onde, pai) => {
      if (i.ligado || i.aceso) acesos.push({ i, onde }); if (onde.startsWith('vestindo:')) return false; const d = I.def(i), fora = onde.startsWith('mao_') || onde === 'cintura' || onde === 'atravessado'; let molha = 0;
      if (chuva > 0.02) { const pd = pai && I.def(pai); molha = chuva * U.chuva_min * (fora ? 1 : onde === 'bolsos' ? 0.35 * capa : pd ? (pd.impermeavel || pd.rigido || pd.material === 'plastico' ? U.bolsa_impermeavel : U.bolsa * (1.4 - (pai.cond ?? 1) * 0.4)) : 0); }
      if (MOLHA.has(d.material)) { const u = i.umid || 0; if (molha > 0) i.umid = Math.min(1, u + molha); else if (u > 0) { const seca = (fora ? U.seca_min : U.seca_dentro) * limitar(1.15 - (c.umid ?? 0.6), 0.1, 1); i.umid = u - seca < 0.01 ? 0 : u - seca; } } return false;
    });
    for (const a of acesos) this.queimar(a.i, a.onde, chuva, vento); if (m % 10 === 0) { const ar = this.ar(); const l = j.vestindo; for (const s in l) if (l[s]?.itens) this.marcar(l[s], ar); for (const i of I.soltos()) this.marcar(i, ar); }
  }
  acesos = [];
  queimar(i, onde, chuva, vento) {
    const { b, I, sim } = this, L = b.luz, d = I.def(i), nome = I.nome(i); if (d.pilhas) {
      const antes = i.carga ?? 1; i.carga = Math.max(0, antes - 1 / (L.por_item[i.tipo] || L.pilha_min)); if (i.carga <= 0) { i.ligado = false; delete i.ligado; I.mexeu(); sim.eventos.emitir('luz:acabou', { item: i }); frase(sim, 'itens.luz.acabou_pilha', { nome }, 'medo'); this.susto(); } else if (antes > L.aviso && i.carga <= L.aviso) frase(sim, 'itens.luz.pilha_fraca', { nome }); return;
    }
    const Q = sim.dados['balance/lume'].mao; if (d.quimica || Q.abriga_chuva.includes(i.tipo)) { chuva = 0; vento = 0; } /* bastão, vela na garrafa e lampião não ligam para o tempo */ if (chuva > L.chuva_apaga || (vento > L.vento_apaga && this.sorteio().chance(0.35))) { delete i.aceso; I.mexeu(); frase(sim, chuva > L.chuva_apaga ? 'itens.luz.chuva_apagou' : 'itens.luz.vento_apagou', { nome }, 'medo'); this.susto(); return; }
    if (i.usos === undefined) return; i.usos -= 1; if (i.usos <= 0) { frase(sim, 'itens.luz.acabou', { nome }, 'medo'); delete i.aceso; this.susto(); sim.eventos.emitir('luz:acabou', { item: i }); I.acabar(i); } else if (i.usos === 15) frase(sim, 'itens.luz.no_fim', { nome });
  }
  susto() { const j = this.sim.jogador; if (this.sim.energia.claridade(j.x, j.z, j.k) < this.b.luz.medo_escuro_abaixo) this.sim.mente.abalar({ panico: this.b.luz.medo_apagou, motivo: t('itens.causa.apagou') }); }
  /** De hora em hora: ferrugem, papel molhado, roupa guardada úmida. */
  hora() {
    const { I, sim, b } = this, j = sim.jogador; I.L.andar((i) => { this.gastarPeloAr(i, this.umAqui ?? 0.6, 1); return false; }); this.umAqui = sim.clima.umidadeEm(j.x, j.z, j.k);
    for (const id of I.chao) { const o = sim.mundo.objetos.get(id); if (!o?.item) { I.chao.delete(id); continue; } const cob = sim.mundo.coberto(o.x, o.z, o.k), c = sim.clima.agora(o.x, o.z); const chuva = cob ? 0 : c.chuva || 0, i = o.item; if (chuva > 0.05) i.umid = Math.min(1, (i.umid || 0) + chuva * b.umidade.chao_chuva_h); else if (i.umid) i.umid = Math.max(0, i.umid - 0.06 * (1 + (c.sol || 0) * 2)); const ar = this.ar(o); this.gastarPeloAr(i, ar.um, 1); this.marcar(i, ar); }
    for (const id of I.abertos) { const o = sim.mundo.objetos.get(id); if (!o) I.abertos.delete(id); else this.doMovel(o); }
  }
  gastarPeloAr(i, um, horas) {
    const { b, sim } = this, d = this.I.def(i), F = b.ferrugem; if (d.material === 'metal' && !d.kcal) { const molhado = Math.max(i.umid || 0, um > 0.82 ? 0.3 : 0, (i.sangue || 0) * 0.5); if (molhado > F.de && (i.cond ?? 1) > F.piso) { const q = F.por_h * (molhado / 0.5) * (sim.clima.macro(sim.jogador.x) === 'litoral' ? F.maresia : 1) * horas; i.cond = Math.max(F.piso, (i.cond ?? 1) - q); i.ferrugem = Math.min(1, (i.ferrugem || 0) + q * 2.5); } }
    else if (d.material === 'papel' && (i.umid || 0) > b.umidade.papel_de) { i.cond = Math.max(0.02, (i.cond ?? 1) - b.umidade.papel_estraga_h * i.umid * horas); if (i.cond < 0.12) i.borrado = true; }
  }
}
const MOLHA = new Set(['tecido', 'papel', 'comida', 'metal', 'madeira', 'couro', 'eletronico', 'palha', 'corda']); const NADA = { tipo: '' };
