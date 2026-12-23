// O que há dentro de cada recipiente do mapa, conforme cômodo, região, renda, dias e saques.
// O conteúdo nasce na primeira olhada e depende só da semente do mundo, do móvel e do dia: abrir antes ou depois de outro móvel não muda nada.
// Tabelas: data/loot.json (o que cada móvel guarda e as cenas que ele pode contar) e itens.json › loot (a que grupos cada item pertence).
import { Sistema } from './sistema.js';
import { t, frases } from '../core/texto.js';
import { limitar } from '../core/contas.js';
import { mistura, Sorteio } from '../core/sementes.js';
import { frase, marcas } from './itens_base.js';
import { fazerItem, familia, itemDaCena } from './saque_coisas.js';
const DIA = 1440;

/** Onde ninguém tem coragem de entrar sobra o que é raro: a diferença entre comum e raro encolhe. */
const achatar = (pesos) => { const r = {}; for (const k in pesos) r[k] = pesos[k] ** 0.45; return r; };
export class Saque extends Sistema {
  constructor(sim) { super(sim); this.b = sim.dados['balance/itens'].saque; this.grupos = null; }
  ligar() { const e = this.sim.eventos; e.em('setor:entrou', ({ setor, minutosFora }) => { if (minutosFora > this.b.volta.horas_min * 60) this.passaram(setor, minutosFora); }); e.em('jogador:nasceu', ({ jogador }) => this.casaDoComeco(jogador)); }
  /** A casa onde a pessoa acorda foi habitada até ontem: se o sorteio deixou menos que o mínimo de comida, água e coisa de bater, completa num móvel dela. O resto fica como o mundo quis. */
  casaDoComeco(j) {
    const { sim } = this, m = sim.mundo, p = m.predio(j.x, j.z, j.k), Q = this.b.inicio, op = limitar(sim.opcoes.saque ?? 1, 0, 1.6); if (sim.carregando || !p || !Q || !(op > 0) || m.setor(j.x, j.z)?.semGente) return; const D = sim.dados.itens, A = sim.dados['balance/combate'].armas, CAMPOS = ['itens', 'preparado', 'sabido', 'cena', 'sangue', 'moscas', 'mexido'];
    const l = m.objetosPerto(j.x, j.z, Q.raio_m).filter((o) => m.predio(o.x, o.z, o.k)?.id === p.id && sim.dados.moveis[o.tipo]?.recipiente && this.tabela(o) && !o.revistado && !this.trancado(o)); if (!l.length) return; let kcal = 0, agua = 0, arma = false; const ver = (i) => { const d = D[i.tipo]; if (!d.etiquetas.includes('podre')) kcal += (d.kcal || 0) * (i.qtd || 1); agua += i.liquido?.tipo === 'agua' ? i.liquido.litros : 0; if ((A[i.tipo]?.dano || 0) >= Q.dano) arma = true; for (const f of i.itens || []) ver(f); };
    for (const o of l) { const era = CAMPOS.map((c) => [c, c in o, o[c]]); this.espiando = true; this.preparar(o); this.espiando = false; for (const i of o.itens) ver(i); for (const [c, tinha, v] of era) if (tinha) o[c] = v; else delete o[c]; } const s = this.sorteio(l[0], 'comeco'), nota = (o) => (m.comodo(o.x, o.z, o.k)?.tipo === 'cozinha' ? 4 : 0) + (this.tabela(o).fontes?.despensa ? 2 : 0) + (o.k === j.k ? 1 : 0) - Math.hypot(o.x - j.x, o.z - j.z) * 0.02; l.sort((a, b) => nota(b) - nota(a)); let falta = Q.kcal * op - kcal;
    const o = l[0], ctx = { o, L: this.lugar(o), s, T: this.tabela(o), passou: null, ...familia(this, o, this.lugar(o)) }, mais = []; const por = (id, g) => { const i = D[id] && fazerItem(this, id, ctx, g); if (i) mais.push(i); return i; }; for (let n = 0; n < Q.max * 3 && falta > 0 && mais.length < Q.max; n++) { const g = s.porPeso(Q.grupos), id = s.porPeso(this.porGrupo(g)), k = D[id].kcal || 0; if (k < 120 || k > falta * 1.6 + 500 || D[id].etiquetas.includes('podre')) continue; const i = por(id, g); if (i) falta -= k * (i.qtd || 1); }
    if (!arma) por(s.porPeso(Q.armas), 'louca'); if (agua < Q.agua_l * op) { const i = sim.itens.criar('garrafa_pet'); if (D.garrafa_pet.liquido_l) { i.liquido = { tipo: 'agua', litros: Math.min(D.garrafa_pet.liquido_l, Q.agua_l), tratada: true, turva: 0, quimica: 0 }; mais.push(i); } } if (!mais.length) return;
    for (const i of mais) for (const q of l.slice(0, 6)) { this.preparar(q); const cabe = this.caber([i], q, 1.1).length > 0; if (cabe) q.itens.push(i); m.mudar(q, { itens: q.itens, preparado: undefined }); if (cabe) break; }
  }
  // ---- tabelas -----------------------------------------------------------------------------------------------------------
  /** { grupo: { item: peso } }, montado uma vez a partir de itens.json. */
  porGrupo(g) { if (!this.grupos) { this.grupos = {}; const it = this.sim.dados.itens; for (const id in it) for (const k in it[id].loot || {}) (this.grupos[k] ??= {})[id] = it[id].loot[k]; } return this.grupos[g] || null; }
  tabela(o) { const l = this.sim.dados.loot, r = this.sim.dados.moveis[o.tipo]?.recipiente; return (o.arsenal && l[o.arsenal]) || l[o.tipo] || (r && l[r.loot]) || null; } /* arsenal: a sala de armas do quartel não guarda o mesmo que a da delegacia */
  sorteio(o, ...mais) { return new Sorteio(mistura(this.sim.semente, 'saque', o.id, ...mais)); }
  /** Onde o móvel está: { predio, comodo (tipo), estado, renda, dia, macro }. */
  lugar(o) { const m = this.sim.mundo, c = m.comodo(o.x, o.z, o.k), p = c ? m.predio(o.x, o.z, o.k) : null; return { predio: p, comodo: c?.tipo || null, estado: p?.estado || 'abandonada', renda: limitar(p?.renda ?? 1, 0, 3), dia: this.sim.tempo.dia || 0, macro: this.sim.clima.macro?.(o.x), regiao: this.sim.mapa?.regiaoEm?.(o.x, o.z) }; }
  // ---- outros sobreviventes ------------------------------------------------------------------------------------------------
  /** Em que dia (pode ser antes do começo) outra gente limpou este prédio. Infinity se ainda não limparam. */
  diaDoSaque(chave, taxa) { const f = taxa * (this.sim.opcoes.saqueadores ?? 1); if (!(f > 0)) return Infinity; const u = mistura(this.sim.semente, 'limparam', chave) / 4294967296; return -Math.log(1 - Math.min(u, 0.999999)) / f - this.b.dias_antes; }
  /** Já passaram por aqui? Devolve há quantos dias, ou null. */
  passou(o, L = this.lugar(o)) {
    if (o.lacrado || (o.arsenal && (o.trancada || o.arrombado))) return null; /* a grade ainda estava fechada: ninguém levou nada dali */
    const agora = (this.sim.tempo.minutos || 0) / DIA; let chave, taxa; if (L.predio) { chave = L.predio.id; taxa = this.b.taxa_dia[L.predio.tipo] ?? this.b.taxa_dia.padrao; if (L.estado === 'saqueada') return Math.max(0, this.b.dias_antes * 0.5 + agora); if (L.estado === 'habitada') taxa *= 0.4; } else { chave = o.id; taxa = marcas(this.sim, o).includes('cadaver') ? this.b.corpo_dia : this.b.rua_dia; } taxa *= this.b.fator_macro[L.macro] ?? 1; const d = this.diaDoSaque(chave, taxa); return d <= agora ? agora - d : null;
  }
  categoria(id) { const e = this.sim.dados.itens[id].etiquetas; if (this.sim.dados.itens[id].calibre) return 'arma'; if (this.sim.dados.itens[id].recipiente_l && this.sim.dados.itens[id].recipiente_l > 5) return 'bolsa'; if (this.sim.dados.itens[id].veste) return 'roupa'; for (const c of CATEGORIAS) if (e.includes(c)) return c; return 'outros'; }
  /** O que sobra de uma lista depois que gente com fome passou. */
  peneirar(l, s) { const S = this.b.sobra; return l.filter((i) => { if (i.itens?.length) i.itens = this.peneirar(i.itens, s); return s.chance(S[this.categoria(i.tipo)] ?? S.outros); }); }
  /** Voltei depois de dias: o que deixei aberto pela rua pode ter ido embora. O que eu mesmo guardei fica. */
  passaram(setor, minutos) {
    const dias = minutos / DIA, p = 1 - Math.exp(-this.b.volta.taxa_dia * dias * (this.sim.opcoes.saqueadores ?? 1)); const l = setor.objetos?.values ? setor.objetos.values() : setor.objetos || []; for (const o of l) { if (!o.itens?.length || !o.revistado || o.guardado || !this.tabela(o)) continue; const L = this.lugar(o), chave = L.predio?.id || o.id; const s = new Sorteio(mistura(this.sim.semente, 'voltaram', chave, Math.floor(this.sim.tempo.minutos / DIA))); if (!s.chance(p)) continue; const antes = o.itens.length, fica = this.peneirar(o.itens, this.sorteio(o, 'volta', this.sim.tempo.dia)); if (fica.length < antes) { o.itens = fica; this.sim.mundo.mudar(o, { itens: fica, mexido: true }); } }
  }
  /** Um NPC (ou grupo) revista um móvel e leva o que quer. quer: etiquetas em ordem de vontade. Devolve os itens que levou (já fora do móvel). */
  levar(o, { quer = ['remedio', 'comida', 'bebida', 'arma', 'municao', 'luz'], kg = this.b.leva_npc_kg, para = null } = {}) {
    if (!this.tabela(o) || this.trancado(o)) return []; this.preparar(o); const I = this.sim.itens, nota = (i) => { const n = quer.findIndex((e) => I.tem(i, e)); return n < 0 ? 99 : n; }; const l = [...o.itens].filter((i) => nota(i) < 99 && I.frescor(i) > 0.05).sort((a, b) => nota(a) - nota(b)), foi = []; let leva = 0; for (const i of l) { const p = I.kg(i); if (leva + p > kg) continue; leva += p; foi.push(i); }
    if (foi.length) { this.sim.mundo.mudar(o, { itens: o.itens.filter((i) => !foi.includes(i)), mexido: true }); if (para) para.push(...foi); } else this.sim.mundo.mudar(o, { itens: o.itens }); return foi;
  }
  // ---- trancas --------------------------------------------------------------------------------------------------------------
  trancado(o) { if (!o) return false; if (o.trancada !== undefined) return !!o.trancada && !o.quebrada; const T = this.tabela(o)?.tranca; if (!T || o.revistado || o.itens || o.quebrada) return false; return this.sorteio(o, 'tranca').chance(T) && this.passou(o) === null; }
  temChave(o) { return !!o.chave && this.sim.itens.todosDoJogador().some((i) => i.abre && i.abre === o.chave); }
  // ---- encher ----------------------------------------------------------------------------------------------------------------
  /** Preenche obj.itens na primeira vez que alguém abre ou olha. Devolve { cena, passou, novo }. */
  preparar(obj) {
    const T = this.tabela(obj); if (obj.itens && !this.renasce(obj, T)) { for (const i of obj.itens) this.completar(i); if (!obj.preparado) { obj.preparado = true; return { cena: obj.cena || null, passou: null, novo: true }; } return { cena: null, passou: null, novo: false }; }
    if (!T) { obj.itens = []; return { cena: null, passou: null, novo: true }; } const ciclo = obj.ciclo || 0, s = this.sorteio(obj, ciclo), L = this.lugar(obj), passou = T.regenera_dias ? null : this.passou(obj, L); obj.preparado = true; obj.sabido = Math.floor(this.sim.tempo.minutos); if (T.meses && !T.meses.includes(this.sim.tempo.data?.mes)) { obj.itens = []; return { cena: null, passou: null, novo: true, foraDeEpoca: true }; }
    const ctx = { o: obj, L, s, T, passou, ...familia(this, obj, L) }; const cena = ciclo ? null : this.cena(ctx, false); let l = []; if (cena) l = this.daCena(cena, ctx); if (!cena?.so) l.push(...this.rolar(T, ctx, cena ? 0.6 : 1)); if (marcas(this.sim, obj).includes('cadaver') && !ciclo) l.push(...this.roupaDoCorpo(ctx)); if (passou !== null && !cena?.so) l = this.peneirar(l, s); /* a peça única vem antes de tudo, para sempre caber */ const unica = ciclo || this.espiando ? null : this.sim.roupas_raras?.talvez(this.sim.dados.moveis[obj.tipo]?.recipiente?.loot, L, this.sorteio(obj, 'rara')); if (unica) l.unshift(unica);
    obj.itens = this.caber(l, obj); if (cena) { obj.cena = cena.id; if (cena.sangue) obj.sangue = Math.max(obj.sangue || 0, 0.55); if (cena.moscas) obj.moscas = true; } if (passou !== null) obj.mexido = true; return { cena: cena?.id || null, passou, novo: true };
  }
  /** Pé de fruta volta a dar na época. */
  renasce(o, T) { if (!T?.regenera_dias || o.itens.length || o.sabido === undefined) return false; if (this.sim.tempo.minutos - o.sabido < T.regenera_dias * DIA * (this.sim.opcoes.natureza ?? 1)) return false; if (T.meses && !T.meses.includes(this.sim.tempo.data?.mes)) return false; o.ciclo = (o.ciclo || 0) + 1; return true; }
  fontes(T, L) { const f = { ...((L.comodo && T.comodos?.[L.comodo]) || T.fontes) }, R = this.b.grupo_por_renda; for (const g in f) if (R[g]) f[g] *= R[g][L.renda]; const M = this.b.grupo_por_macro[L.macro]; if (M) for (const g in f) if (M[g]) f[g] *= M[g]; const E = this.b.grupo_por_regiao[L.regiao]; if (E) for (const g in f) if (E[g] > 1) f[g] *= E[g]; return f; }
  /** Cada bairro do Planalto tem o seu forte: o que falta nele falta mesmo, em vez de virar outra coisa na mesma gaveta. */
  faltaAqui(g, L, s) { const E = this.b.grupo_por_regiao[L.regiao]?.[g]; return E !== undefined && E < 1 && !s.chance(E); }
  /** Quanto da comida ainda está lá: quem morava comeu nos primeiros dias, e quem ficou preso continua comendo. Onde ainda mora gente há mais, porque alguém repõe. */
  sobrouComida(L) { const C = this.b.comeram, m = C.macro[L.macro] ?? 1; if (L.estado === 'habitada') return Math.min(1, m * C.habitada); const casa = L.predio && C.casas.includes(L.predio.tipo); return Math.min(1, m * (casa ? C.casa : C.loja) * Math.exp(-(casa ? C.casa_dia : C.loja_dia) * L.dia)); }
  /** Dentro de casa come-se primeiro o que enche: o pacote de quilo some antes do sachê e da lata pequena. */
  sobraEssa(id, come, L) { const C = this.b.comeram, k = this.sim.dados.itens[id].kcal || 0; return !k || !L.predio || !C.casas.includes(L.predio.tipo) ? come : Math.min(1, come * limitar((C.enche_kcal / k) ** C.enche_pesa, ...C.enche_lim)); }
  /** Sorteios comuns de uma tabela. */
  rolar(T, ctx, mult = 1) {
    const { s, L } = ctx, b = this.b, c = this.sim.colapso, raro = c?.efeitoDe('saque_raro', L.regiao) ?? 0, op = (this.sim.opcoes.saque ?? 1) * (c?.efeitoDe('saque_comum', L.regiao) ?? 1), come = this.sobrouComida(L), itens = this.sim.dados.itens, l = [], unicos = new Set(); for (const id in T.certo || {}) if (s.chance(limitar(T.certo[id] * (T.farto ? op ** T.farto : op) * b.por_renda[L.renda] * (T.farto ? 1 : this.sobraEssa(id, come, L)), 0, 1))) { const i = fazerItem(this, id, ctx, 'certo'); if (i) l.push(i); }
    if (!T.rolos[1] || s.chance(T.vazio)) return l; const f = T.regenera_dias ? 1 : op * (b.por_estado[L.estado] ?? 1) * b.por_renda[L.renda] * b.ajuste; const quer = s.entre(T.rolos[0], T.rolos[1] + 0.999) * f * mult * (T.regenera_dias ? 1 : this.sim.habilidades.fator?.('saque') || 1), n = Math.min(b.max_rolos, Math.floor(quer) + (s.chance(quer % 1) ? 1 : 0)), fontes = this.fontes(T, L); if (!Object.keys(fontes).length) return l;
    for (let i = 0; i < n; i++) { const g = s.porPeso(fontes), dono = this.porGrupo(g); if (!dono || this.faltaAqui(g, L, s)) continue; const id = s.porPeso(raro > 0 && s.chance(raro) ? achatar(dono) : dono), d = itens[id]; if (T.certo?.[id] !== undefined || (d.kcal && !T.regenera_dias && !d.etiquetas.includes('podre') && !s.chance(this.sobraEssa(id, come, L)))) continue; if (d.loot_unico) { if (unicos.has(id)) continue; unicos.add(id); } const item = fazerItem(this, id, ctx, g); if (item) l.push(item); } return l;
  }
  /** Tabela solta (porta-malas, carga largada, troca): itens prontos. onde: { x, z, k, id } ou móvel. */
  sortear(tabela, onde, { sorteio, mult = 1 } = {}) { const T = this.sim.dados.loot[tabela]; if (!T) return []; const o = { x: 0, z: 0, k: 0, id: tabela, ...onde }, L = this.lugar(o), s = sorteio || this.sorteio(o, tabela); return this.rolar(T, { o, L, s, T, passou: null, ...familia(this, o, L) }, mult); }
  // ---- cenas -------------------------------------------------------------------------------------------------------------------
  cena(ctx, fundo) {
    const { o, L, s, T, passou } = ctx, H = T.historias; if (!H || !s.chance(H.chance * (this.sim.opcoes.historias ?? 1))) return null; const E = this.sim.energia; const luz = marcas(this.sim, o).includes('frio') ? (E.frio?.(o) ?? 0) > 0.4 : false; const p = {}; for (let n = 0; n < H.l.length; n++) { const h = H.l[n]; if (!!h.fundo !== fundo || (h.comodos && !h.comodos.includes(L.comodo)) || (h.estados && !h.estados.includes(L.estado)) || (h.semLuz && luz) || (h.comLuz && !luz) || (h.recente && !(passou !== null && passou < 2))) continue; p[n] = h.peso; } const k = s.porPeso(p); return k === undefined ? null : H.l[k];
  }
  /** A fome vale para a cena também: comida de verdade só está lá se ninguém comeu antes. */
  daCena(h, ctx) { const l = [], C = this.b.comeram, come = Math.min(1, this.sobrouComida(ctx.L) * C.cena); for (const q of h.itens) { const d = this.sim.dados.itens[q.t]; if ((d.kcal || 0) * (q.c?.qtd ?? 1) > C.cena_kcal && !d.etiquetas.includes('podre') && !q.c?.velho && !ctx.s.chance(come)) continue; if (q.p !== undefined && !ctx.s.chance(q.p)) continue; const i = itemDaCena(this, q, ctx); if (i) l.push(i); } return l; }
  temFundo(o) { const T = this.tabela(o); return !!T && !o.revirado && (!!T.fundo || !!T.historias?.l.some((h) => h.fundo)) && !o.guardado; }
  /** Revira até o fundo: gaveta forrada, bolso de casaco, atrás das panelas. Devolve o que apareceu. */
  revirar(o) { const T = this.tabela(o); this.preparar(o); if (!T || o.revirado) return []; const L = this.lugar(o), s = this.sorteio(o, 'fundo'), ctx = { o, L, s, T, passou: null, ...familia(this, o, L) }; const h = this.cena(ctx, true); let l = h ? this.daCena(h, ctx) : []; if (T.fundo) l.push(...this.rolar({ ...T.fundo, vazio: 0.25, comodos: null }, ctx)); if (this.passou(o, L) !== null) l = this.peneirar(l, s); l = this.caber(l, o, 1.15); for (const i of l) o.itens.push(i); this.sim.mundo.mudar(o, { itens: o.itens, revirado: true }); if (h && l.length) frase(this.sim, `itens.cena.${h.id}`); return l; }
  roupaDoCorpo(ctx) {
    const { o, s } = ctx, r = o.aparencia?.roupas; if (!r || o.revirado) return []; const l = []; for (const slot in r) { const v = r[slot]; if (!v?.tipo || !this.sim.dados.itens[v.tipo] || !s.chance(this.b.corpo_vestido)) continue; const i = this.sim.itens.criar(v.tipo, { cor: v.cor, cond: Math.round(s.entre(0.2, 0.7) * 100) / 100, sujo: Math.round(s.entre(0.4, 0.95) * 100) / 100, sangue: Math.round(limitar((o.sangue || 0.3) * s.entre(0.5, 1.2), 0, 1) * 100) / 100, umid: Math.round(s.entre(0, 0.3) * 100) / 100, doCorpo: slot }); l.push(i); } return l;
  }
  /** Só cabe o que cabe. O que é da roupa do corpo não ocupa. */
  caber(l, o, folga = 0.95) { const max = this.sim.dados.moveis[o.tipo].recipiente?.vol * folga || 10, I = this.sim.itens, r = []; let v = 0; for (const i of o.itens || []) v += i.doCorpo ? 0 : I.volume(i); for (const i of l) { const q = i.doCorpo ? 0 : I.volume(i); if (v + q > max) { if (i.qtd > 1) { const cabe = Math.floor((max - v) / (q / i.qtd)); if (cabe >= 1) { i.qtd = cabe; r.push(i); v = max; } } continue; } v += q; const igual = r.find((x) => I.iguais(x, i)); if (igual) I.juntar(igual, i); else r.push(i); } return r; }
  /** Item que veio pronto do mapa pode chegar sem cor, sem carga, sem texto: completa. */
  completar(i) { const d = this.sim.dados.itens[i.tipo]; if (!d || i.pronto) return i; const s = new Sorteio(mistura(this.sim.semente, 'completar', i.id)); if (d.usos && i.usos === undefined) i.usos = Math.max(1, Math.round(d.usos * s.entre(0.3, 1))); if (d.recipiente_l && !i.itens) i.itens = []; if (d.pilhas && i.carga === undefined) i.carga = s.chance(0.4) ? 0 : Math.round(s.entre(0.1, 0.8) * 100) / 100; if (d.cores?.length && !i.cor) i.cor = s.um(d.cores); if (d.texto && !i.papel) { const n = nomesSoltos(this.sim, s); i.papel = { c: d.texto, n: s.inteiro(0, Math.max(0, frases(`itens.papel.${d.texto}`).length - 1)), ...n }; } i.qtd ??= 1; i.cond ??= 1; i.umid ??= 0; i.nasc ??= 0; return i; }
  // ---- o que se pensa ao abrir -----------------------------------------------------------------------------------------------------
  contar(o, nota) {
    if (!nota?.novo) return; const cad = marcas(this.sim, o).includes('cadaver'); if (nota.cena) { frase(this.sim, `itens.cena.${nota.cena}`); if (PESA.has(nota.cena)) this.sim.mente.abalar({ tristeza: 0.03, estresse: 0.01, motivo: t('itens.causa.cena') }); else if (o.moscas) this.sim.mente.abalar({ estresse: 0.02, motivo: t('itens.causa.podre') }); return; }
    if (o.itens.length) { if (nota.passou !== null && nota.passou < 2) frase(this.sim, 'itens.abrir.mexeram_agora'); return; } frase(this.sim, nota.foraDeEpoca ? 'itens.abrir.fora_de_epoca' : cad ? 'itens.abrir.corpo_vazio' : nota.passou !== null ? 'itens.abrir.levaram' : 'itens.abrir.vazio');
  }
  /** Chave que abre alguma porta trancada do prédio (ou da rua, para quem morreu fora). Devolve o código, ou null. */
  chaveDaqui(o, L) { const m = this.sim.mundo, p = L.predio; const x = p ? (p.x0 + p.x1) / 2 : o.x, z = p ? (p.z0 + p.z1) / 2 : o.z, raio = p ? Math.max(p.x1 - p.x0, p.z1 - p.z0) / 2 + 1.5 : 18; for (const q of m.objetosPerto(x, z, raio)) if (q.trancada && marcas(this.sim, q).includes('porta') && !q.quebrada) { if (!q.chave) m.mudar(q, { chave: `porta_${q.id}` }); return { abre: q.chave, onde: m.predio(q.x, q.z, q.k)?.nome || p?.nome || null }; } return null; }
  salvar() { return undefined; }
}
const CATEGORIAS = ['municao', 'arma', 'remedio', 'medico', 'comida', 'bebida', 'luz', 'pilha', 'combustivel', 'tabaco', 'ferramenta', 'dinheiro', 'roupa', 'bolsa', 'material'];
const PESA = new Set(['mala_duas_criancas', 'mala_bebe', 'presente_embrulhado', 'esconderijo_crianca', 'enxoval', 'febre_anotada', 'bicho_no_freezer', 'racionamento', 'bolsa_de_morta', 'mochila_de_escola', 'corpo_chave_na_mao', 'corpo_pao', 'caixa_do_filho', 'conteiner_gente', 'fotos_viradas', 'remedio_vazio', 'promessa']);
export function nomesSoltos(sim, s) { const N = sim.dados['balance/itens'].nomes; const sob = s.um(N.sobrenomes), f = s.chance(0.5); return { nome: `${s.um(f ? N.f : N.m)} ${sob}`, outro: s.um(s.chance(0.5) ? N.f : N.m), terceiro: s.um(s.chance(0.5) ? N.f : N.m) }; }
