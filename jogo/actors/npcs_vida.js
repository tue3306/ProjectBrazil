// O que se passa por dentro de cada pessoa: fome, sede, sono, companhia, ânimo, memória, opinião sobre o jogador, luto, febre escondida.
import { limitar } from '../core/contas.js';
const MAX_MEM = 28;

export class Vida {
  constructor(npcs) { this.n = npcs; this.sim = npcs.sim; }
  get B() { return this.sim.dados['balance/sociedade']; }
  // ---- necessidades ------------------------------------------------------------------------------------------------
  /** Passa horas na vida de alguém. acordado e onde contam; comer e beber são atos (alimentar). */
  passar(s, horas, { dormindo = s.dormindo, conforto = 0.7 } = {}) {
    const N = this.B.necessidades, q = s.nec; const calor = this.#calor(s);
    q.fome = limitar(q.fome + N.fome * horas * (dormindo ? 0.6 : 1), 0, 1.6); q.sede = limitar(q.sede + N.sede * horas * (dormindo ? 0.5 : 1) * calor, 0, 1.6);
    q.sono = dormindo ? Math.max(0, q.sono - N.descanso * horas * (0.6 + conforto * 0.5)) : limitar(q.sono + N.sono * horas, 0, 1.3); q.social = limitar(q.social + N.social * horas * (0.4 + (s.tracos.sociavel ?? 0.5)), 0, 1);
    // corpo sem comida e sem água apaga devagar; com os dois, volta
    const falta = Math.max(0, q.fome - 0.9) * N.dano_fome + Math.max(0, q.sede - 0.9) * N.dano_sede; s.vigor = limitar(s.vigor - falta * horas + (falta === 0 && q.fome < 0.6 && q.sede < 0.6 ? N.recupera * horas * (dormindo ? 1.6 : 1) : 0), 0, 1);
    s.estresse = limitar(s.estresse - N.acalma * horas * (dormindo ? 1.5 : 1) + (q.fome > 0.75 || q.sede > 0.75 ? 0.012 * horas : 0), 0, 1); s.tristeza = limitar(s.tristeza - N.consola * horas, 0, 1);
    s.animo = this.animo(s); if (s.vigor <= 0 && s.vivo) this.n.morrer(s, q.sede > q.fome ? 'sede' : 'fome');
  }
  #calor(s) { const c = this.sim.clima.agora(s.x, s.z); return c && c.temp > 29 ? 1 + (c.temp - 29) * 0.06 : 1; }
  /** 0..1: vontade de continuar. Fome, luto, estresse e gente ruim em volta puxam para baixo. */
  animo(s) { const q = s.nec; let a = 0.78; a -= Math.max(0, q.fome - 0.45) * 0.5 + Math.max(0, q.sede - 0.5) * 0.4 + Math.max(0, q.sono - 0.65) * 0.4 + s.estresse * 0.28 + s.tristeza * 0.34 + (1 - s.vigor) * 0.25 + Math.max(0, q.social - 0.6) * 0.15; if (s.segue) a += (s.op.conf - 0.45) * 0.4 + s.op.afeto * 0.15; return limitar(a, 0, 1); }
  /** Quanto um item mata de fome (0..1). */
  sustento(item) { const d = this.sim.dados.itens[item.tipo]; return ((d?.kcal || 0) * (item.parte ?? 1) / 2000) * this.B.necessidades.por_2000kcal; }
  /** Dá para comer já? Cru e podre só no desespero. */
  comestivel(item, desespero = false) { const e = this.sim.dados.itens[item.tipo]?.etiquetas; if (!e || !e.includes('comida')) return false; if (e.includes('podre') || e.includes('toxico_cru') || this.sim.itens.frescor(item) < 0.12) return false; if (e.includes('precisa_cozinhar') || e.includes('precisa_processar')) return desespero && !e.includes('base') && !e.includes('seco'); return !e.includes('tempero') && !e.includes('conserva') && !e.includes('gordura') || e.includes('pronto'); }
  // ---- memória e opinião ---------------------------------------------------------------------------------------------
  /** Guarda o que o jogador fez. dados: { quem?, sobre?, peso?, boato? } */
  lembrar(s, tipo, dados = {}) {
    const M = this.B.memorias[tipo]; if (!M || !s.vivo) return; const f = (dados.peso ?? 1) * (dados.boato ? this.B.boato.forca : 1); const t = s.tracos; const op = s.op;
    const fc = M.conf < 0 ? 0.75 + (t.genio ?? 0.5) * 0.5 : 0.75 + (t.bondade ?? 0.5) * 0.5; const antes = op.conf; // quem confia menos dá menos crédito a gesto repetido
    const repetido = s.mem.filter((m) => m.tipo === tipo && this.sim.tempo.minutos - m.t < 2880).length; const desconto = M.conf > 0 ? 1 / (1 + repetido * 0.7) : 1;
    op.conf = limitar(op.conf + M.conf * f * fc * desconto, 0, 1); op.afeto = limitar(op.afeto + M.afeto * f * desconto, -1, 1); op.medo = limitar(op.medo + (M.medo || 0) * f * (1.3 - (t.coragem ?? 0.5)), 0, 1);
    if (M.estresse) s.estresse = limitar(s.estresse + M.estresse * f, 0, 1); if (M.tristeza) s.tristeza = limitar(s.tristeza + M.tristeza * f, 0, 1);
    s.mem.push({ t: Math.floor(this.sim.tempo.minutos), tipo, f: Math.round(f * 100) / 100, ...(dados.quem ? { quem: dados.quem } : {}), ...(dados.sobre ? { sobre: dados.sobre } : {}), ...(dados.boato ? { boato: 1 } : {}) }); if (s.mem.length > MAX_MEM) this.#esquecer(s);
    if (s.grupo && !dados.boato && M.rep) this.sim.grupos.mudarRep(s.grupo, M.rep * f * (s.lider ? 1.5 : 1), tipo); return op.conf - antes;
  }
  /** Some a lembrança mais fraca e mais velha primeiro. */
  #esquecer(s) { let pior = 0, nota = Infinity; const agora = this.sim.tempo.minutos; s.mem.forEach((m, i) => { const M = this.B.memorias[m.tipo]; const n = Math.abs(M.conf) * m.f * 100 - (agora - m.t) / 1440; if (n < nota) { nota = n; pior = i; } }); s.mem.splice(pior, 1); }
  /** Lembra disso nos últimos dias? Devolve a lembrança mais nova ou null. */
  memoria(s, tipo, dias) { const ate = this.sim.tempo.minutos - (dias ?? this.B.memorias[tipo]?.dias ?? 30) * 1440; for (let i = s.mem.length - 1; i >= 0; i--) if (s.mem[i].tipo === tipo && s.mem[i].t >= ate) return s.mem[i]; return null; }
  /** Um dia passa: a opinião volta devagar para o que a pessoa é, a não ser no que não se perdoa. */
  diaOpiniao(s) {
    const B = this.B.memorias, agora = this.sim.tempo.minutos; let piso = 0, teto = 1; for (const m of s.mem) { const M = B[m.tipo]; if (!M || (agora - m.t) / 1440 > M.dias) continue; if (M.marca < 0) teto = Math.min(teto, 1 + M.marca * m.f); if (M.marca > 0) piso = Math.max(piso, M.marca * m.f); }
    s.op.conf = limitar(s.op.conf + (s.base - s.op.conf) * this.B.boato.esfria, Math.min(piso, teto), teto); s.op.medo *= 0.9; s.op.afeto *= 0.985; s.falouHoje = {}; s.mem = s.mem.filter((m) => (agora - m.t) / 1440 < (B[m.tipo]?.dias ?? 20) * 1.5);
  }
  /** Quem mora junto conta. O que é grave corre mais. */
  fofoca(r, s, lista) { const F = this.B.boato; for (const m of s.mem) { if (m.boato || this.sim.tempo.minutos - m.t > 2880 || Math.abs(this.B.memorias[m.tipo].conf) < F.minimo) continue; for (const o of lista) { if (o === s || !o.vivo || (s.vinculos[o.id]?.v ?? 0) < -0.2 || !r.chance(F.chance * (0.5 + (s.tracos.sociavel ?? 0.5)))) continue; if (o.mem.some((k) => k.tipo === m.tipo && Math.abs(k.t - m.t) < 5760)) continue; this.lembrar(o, m.tipo, { boato: true, quem: m.quem, peso: m.f }); } } }
  // ---- luto ----------------------------------------------------------------------------------------------------------
  /** Morreu alguém: cada um sente conforme o laço. */
  enlutar(morto, causa) {
    const L = this.B.luto; for (const s of this.n.gente.values()) { if (s === morto || !s.vivo) continue; const v = s.vinculos[morto.id], mesmo = !!morto.grupo && s.grupo === morto.grupo || (s.segue && morto.segue); let grau = v ? Math.max(0, v.v) : 0; if (v && (v.tipo === 'familia' || v.tipo === 'amor' || v.tipo === 'familia_escolhida')) grau = Math.max(grau, 0.9); if (mesmo) grau = Math.max(grau, 0.22); if (v?.tipo === 'desafeto') grau *= 0.4; if (grau < 0.2) continue;
      const soube = mesmo || Math.hypot(s.x - morto.x, s.z - morto.z) < 260; if (!soube && grau < 0.6) continue;
      if (!s.luto || s.luto.grau <= grau) s.luto = { quem: morto.id, nome: morto.apelido || morto.nome, tipo: v?.tipo || 'vizinho', grau, ate: this.sim.tempo.minutos + L.dias * 1440 * (0.4 + grau), enterrado: false }; s.tristeza = limitar(s.tristeza + L.tristeza * grau, 0, 1); s.estresse = limitar(s.estresse + L.estresse * grau, 0, 1); }
  }
  // ---- febre escondida ------------------------------------------------------------------------------------------------
  /** Mordida que a pessoa carrega longe dos olhos dos outros sistemas (viagem, elenco que já começa mordido). 0 = nada, 1 = vira hoje. */
  febreParte(s) { if (!s.mordida) return 0; return limitar((this.sim.tempo.minutos - s.mordida.em) / s.mordida.prazo, 0, 1); }
  /** O jogador percebe? Suor, manga puxada, distância. */
  sinalFebre(s) { if (s.mordida && this.febreParte(s) > this.B.febre.sinal) return true; const g = s.infeccao; if (g && (g.estagio === 'febre' || g.estagio === 'delirio' || g.estagio === 'conversao')) return true; return !!s.saude?.f?.some((f) => f.sereno && f.oculto && f.est !== 'cicatriz'); }
  passarFebre(s) {
    if (!s.mordida || !s.vivo || this.sim.opcoes.letalidade === 'desligada') return; const p = this.febreParte(s); if (p > 0.55) { s.nec.sede = limitar(s.nec.sede + 0.02, 0, 1.5); s.estresse = limitar(s.estresse + 0.01, 0, 1); }
    if (p >= 1) { if (this.sim.opcoes.letalidade === 'raros_casos' && this.n.sorteio.chance(this.B.febre.rara_cura)) { s.mordida = null; s.vigor = Math.min(s.vigor, 0.4); return; } this.n.morrer(s, 'mordida', { vira: true }); }
  }
  morder(s) { if (s.mordida) return; const F = this.B.febre; const r = this.n.sorteio; s.mordida = { em: Math.floor(this.sim.tempo.minutos), esconde: r.chance(F.esconde * (1.5 - (s.tracos.honestidade ?? 0.5)) * (1.4 - s.op.conf * 0.6)), prazo: Math.floor(F.prazo_dias * 1440 * r.entre(0.7, 1.35)) }; }
}
