// O que cada pessoa diz: escolhe a frase pelo que está acontecendo com ela, com o jogador e com o tempo, sem repetir.
import { limitar } from '../core/contas.js';
import { t, temTexto } from '../core/texto.js';

const HORA = (s) => s.tempo.minutos % 1440 / 60;
export class Fala {
  constructor(npcs) { this.n = npcs; this.sim = npcs.sim; this.usadas = new Map(); this.ultima = -99; this.cats = null; }
  get F() { return this.sim.dados['balance/sociedade'].fala; }
  get r() { return this.n.sorteio; }
  /** categoria → [{ id, quando, peso, n }] */
  indice() { if (this.cats) return this.cats; const c = new Map(); for (const [id, f] of Object.entries(this.sim.dados.dialogos.falas)) { let n = 0; while (temTexto(`sociedade.fala.${id}.${n + 1}`)) n++; if (!n) continue; if (!c.has(f.cat)) c.set(f.cat, []); c.get(f.cat).push({ id, quando: f.quando || [], peso: f.peso ?? 1, n }); } return (this.cats = c); }

  // ---- situação ------------------------------------------------------------------------------------------------------
  /** Uma condição do contexto. s pode ser null (só o mundo). */
  vale(s, q) {
    const { sim } = this, j = sim.jogador, A = sim.dados['balance/sociedade'].amizade, h = HORA(sim);
    switch (q) {
      case 'conhecido': return !!s.conheceu; case 'amigo': return s.op.conf >= A.amigo && s.op.afeto > -0.1; case 'desconfia': return s.op.conf < A.desconfia || s.op.medo > 0.45; case 'companheiro': return !!s.segue;
      case 'manha': return h >= 5.5 && h < 10; case 'tarde': return h >= 13 && h < 18; case 'noite': return h >= 18.6 || h < 5.3;
      case 'chuva': return this.ceu(s).chuva > 0.12; case 'neblina': return this.ceu(s).neblina > 0.35; case 'calor': return this.ceu(s).temp > 30; case 'frio': return this.ceu(s).temp < 14; case 'seca': return this.ceu(s).umidade < 0.35 && this.ceu(s).chuva === 0; case 'chuva_vem': return this.ceu(s).chuva <= 0.12 && this.chuvaVem(s) > 0.5;
      case 'jog_ferido': return !!j.saude?.f?.some((f) => f.est !== 'cicatriz' && f.agora > 0.25); case 'jog_sangrando': return sim.saude.sangrando(j) > 0.12; case 'jog_mordido': return !!j.saude?.f?.some((f) => f.sereno && f.est !== 'cicatriz') && sim.improviso.mordida.marcado(s); case 'jog_armado': return !!this.n.armaDe(j); case 'jog_sujo': return (j.aparencia?.sangue || 0) > 0.45 || (j.aparencia?.sujeira || 0) > 0.75;
      case 'jog_sumido': return s.visto !== null && sim.tempo.minutos - s.visto > 4320; case 'jog_cansado': return (sim.sono.fadiga?.() ?? 0) > 72; case 'jog_faminto': return this.n.nivelJog('fome') > 0.45; case 'jog_corre': return !!j.querer?.correr && j.vel > 2.6; case 'jog_dormindo': return !!j.dormindo; case 'jog_mira_npc': return this.n.miraEm(s);
      case 'npc_luto': return !!s.luto && sim.tempo.minutos < s.luto.ate; case 'npc_ferido': return this.n.ferida(s) > 0.2; case 'npc_sangrando': return sim.saude.sangrando(s) > 0.08; case 'npc_precisa_curativo': return !!this.n.feridaAberta(s); case 'npc_faminto': return s.nec.fome > 0.62; case 'npc_sedento': return s.nec.sede > 0.62; case 'npc_doente': return !!s.doente || sim.saude.febre(s) > 1; case 'npc_triste': return s.tristeza > 0.5; case 'npc_cansado': return s.nec.sono > 0.72; case 'npc_medo': return s.estresse > 0.6 || (s.tracos.coragem < 0.3 && this.perigo(s) > 0); case 'npc_animo_baixo': return s.animo < 0.35; case 'npc_folego_baixo': return s.vigor < 0.45;
      case 'devo': return !!sim.escambo.divida(s.id); case 'mem_salvou': return !!this.n.vida.memoria(s, 'salvou'); case 'mem_roubou': return !!this.n.vida.memoria(s, 'roubou'); case 'mem_mentiu': return !!this.n.vida.memoria(s, 'mentiu'); case 'mem_ajudou': return !!(this.n.vida.memoria(s, 'ajudou') || this.n.vida.memoria(s, 'tratou') || this.n.vida.memoria(s, 'salvou')); case 'mem_deixou': return !!this.n.vida.memoria(s, 'deixou'); case 'mem_boato': return s.mem.some((m) => m.boato && sim.dados['balance/sociedade'].memorias[m.tipo].conf < -0.1);
      case 'cadaver_perto': return sim.mundo.objetosPerto(s.x, s.z, 7, s.k).some((o) => sim.dados.moveis[o.tipo].marcas?.includes('cadaver')); case 'em_casa': return !!sim.mundo.comodo(s.x, s.z, s.k) && ((!!this.n.base && Math.hypot(this.n.base.x - s.x, this.n.base.z - s.z) < 16) || !!this.sim.mapa.seguros?.().some((l) => Math.hypot(l.x - s.x, l.z - s.z) < 22)); case 'perigo_muitos': return this.perigo(s) >= 4; case 'perigo_perto': return this.n.ameacaPerto(s, 5) > 0;
      case 'esconde_mordida': return this.n.vida.sinalFebre(s); case 'delirio': return !!s.delirio || (s.mordida && this.n.vida.febreParte(s) > 0.8); case 'tem_grupo': return !!s.grupo; case 'na_roda': return s.ia?.meta === 'roda' || s.ia?.sentado === 'roda'; case 'grupo_luto': return this.n.lista.some((o) => o !== s && o.grupo === s.grupo && o.luto); case 'violao_toca': return this.n.lista.some((o) => o.pose.acao === 'violao' && Math.hypot(o.x - s.x, o.z - s.z) < 9); case 'quer_falar': return !!s.favor && s.favor.estado === 'oferece'; case 'no_mutirao': return s.ia?.meta === 'mutirao'; case 'acordou_assustado': case 'vigia': case 'deu_comida': case 'deu_remedio': case 'foi_tratado': return false;
    }
    if (q.startsWith('dia_')) return sim.tempo.dia >= Number(q.slice(4)); if (q.startsWith('macro_')) return sim.clima.macro(s?.x ?? j.x) === q.slice(6); if (q.startsWith('fazendo_')) return s.tarefa?.id === q.slice(8) && s.ia?.meta === 'tarefa' && !s.viagem; if (q === 'trabalhando') return s.vel < 0.1 && (s.ia?.meta === 'tarefa' ? !!s.tarefa : s.ia?.meta === 'r_trabalho'); if (q === 'casa_sem_comida') return !!this.n.base && this.n.comunidade.diasDeComida() < 1.2;
    if (q.startsWith('reg_')) return s.fala === q.slice(4) || (q === 'reg_rio' && s.fala === 'litoral'); return this.n.conversar.vale(s, q);
  }
  ceu(s) { return this.sim.clima.agora(s?.x ?? this.sim.jogador.x, s?.z ?? this.sim.jogador.z); }
  /** 0..1 de chance de chuva nas próximas 24 h (guardado por 20 min de jogo). */
  chuvaVem(s) { const m = Math.floor(this.sim.tempo.minutos / 20), x = s?.x ?? this.sim.jogador.x, c = `${m}|${this.sim.clima.macro(x)}`; if (this.cv?.c !== c) { const p = this.sim.clima.previsao(x) || []; let v = 0; for (const q of p) if (q.alvo - this.sim.tempo.minutos < 1440 && q.alvo > this.sim.tempo.minutos - 60) v = Math.max(v, q.chance || 0); this.cv = { c, v }; } return this.cv.v; }
  perigo(s) { return this.n.ameacaPerto(s, 14); }
  passa(s, quando, extras) { for (const q of quando) { const nao = q[0] === '!', id = nao ? q.slice(1) : q; if ((extras?.includes(id) || this.vale(s, id)) === nao) return false; } return true; }

  // ---- escolher e dizer ------------------------------------------------------------------------------------------------
  /** Texto pronto, ou null. valores que faltam na frase tiram a frase da roda. extras: condições verdadeiras só agora. */
  escolher(s, cat, valores = {}, extras, { sub, folga = 0 } = {}) {
    const c = this.indice().get(cat); if (!c) return null; const l = [], agora = this.sim.tempo.minutos, corte = folga ? agora - folga * 1440 : Infinity; let soma = 0; for (const f of c) { if (sub ? f.id !== `${cat}_${sub}` : !this.passa(s, f.quando, extras)) continue; const p = f.peso * (1 + f.quando.length * 1.4); l.push([f, p]); soma += p; }
    for (let n = 0; n < 10 && l.length; n++) { let v = this.r.n() * soma, i = 0; while (i < l.length - 1 && (v -= l[i][1]) > 0) i++; const [f, p] = l[i]; let melhor = null, velha = Infinity; const a = this.r.inteiro(1, f.n); for (let q = 0; q < f.n; q++) { const k = `${f.id}.${((a + q - 1) % f.n) + 1}`, u = this.usadas.get(k) ?? -1; if (u < velha) { const tx = this.preencher(s, `sociedade.fala.${k}`, valores); if (!tx) continue; velha = u; melhor = [k, tx]; if (u < 0) break; } } if (melhor && velha > corte) melhor = null; if (melhor && (velha < 0 || n >= 3 || l.length === 1)) { this.usadas.delete(melhor[0]); this.usadas.set(melhor[0], agora); return melhor[1]; } if (!melhor) { soma -= p; l.splice(i, 1); } } return null;
  }
  preencher(s, chave, valores) { const x = t(chave, { ...valores, eu: s?.apelido }); return /\{\w+\}/.test(x) ? null : x[0].toUpperCase() + x.slice(1); }
  /** Fala da pessoa mesma (elenco) ou de sorteio: 'historia'|'mania'|'medo'|'desejo'|'segredo'|'saudar'|'solta'|'favor'|'favor_feito'. i a partir de 0. */
  propria(s, tipo, i = 0) {
    const base = s.fixo ? `sociedade.pessoa.${s.id}.${tipo}` : `sociedade.sorteio.${tipo}`; let n = 0; while (temTexto(`${base}.${n + 1}`)) n++; if (!n) return null; if (s.fixo && i >= n) return null; const q = s.fixo ? i : ((s.texto?.[tipo] ?? 0) + i) % n; return this.preencher(s, `${base}.${q + 1}`, { profissao: this.profissao(s) });
  }
  profissao(s) { const c = `sociedade.prof.${s.profissao}.${s.sexo === 'm' ? 'm' : 'f'}`; return temTexto(c) ? t(c) : t('sociedade.prof.desempregado.m'); }
  quem(s) { return s.parente ? t('sociedade.parente.quem', { nome: s.nome, laco: this.n.familia.laco(s) }) : s.fixo ? t(`sociedade.pessoa.${s.id}.quem`) : this.propria(s, 'quem') || ''; }
  /** Solta uma frase no mundo: bolha, som que os serenados escutam, boca que mexe. */
  dizer(s, texto, { alto = false } = {}) {
    if (!texto || !s.vivo) return false; const F = this.F, dur = limitar(F.dur_base + texto.length * F.dur_letra, 1.6, 7); s.ia.falou = this.sim.segundos; this.ultima = this.sim.segundos; s.ia.boca = dur; if (s.pose.acao === 'parado' && s.vel < 0.1) s.pose = { acao: alto ? 'acenar' : 'falar', t: 0, dur }; this.sim.som.emitir({ tipo: alto ? 'grito' : 'conversa', x: s.x, z: s.z, k: s.k, fonte: s, ...(alto ? {} : { alcance: 7 }) }); this.sim.eventos.emitir('fala', { ser: s, texto, dur }); return true;
  }
  /** Fala por contexto. forca: diz mesmo que tenha acabado de falar. */
  solta(s, cat, valores, { extras, forca = false, alto = false, sub, folga = 0 } = {}) {
    if (s.camada > 1 || !s.vivo || s.dormindo) return false; const agora = this.sim.segundos; if (!forca) { if (agora - this.ultima < this.F.minimo_s || agora - (s.ia.falou ?? -99) < this.F.pessoa_s) return false; } const x = this.escolher(s, cat, valores, extras, { sub, folga }); return x ? this.dizer(s, x, { alto }) : false;
  }
  /** Aviso de perigo. Um avisa, os outros não repetem; colado em alguém, grita de qualquer jeito. */
  alertar(s, extras) { const agora = this.sim.segundos; if (agora - (this.alertou ?? -999) < (this.n.ameacaPerto(s, 3) > 0 ? 4 : this.F.alerta_s)) return false; this.alertou = agora; return this.solta(s, 'alerta', {}, { extras, forca: true, alto: s.tracos.coragem < 0.35 || extras?.includes('vigia') }); }
  /** Conversa fiada de quem está por perto: pouca, e na hora certa. Chamada a cada pensamento da pessoa. */
  avulsa(s) {
    const F = this.F, j = this.sim.jogador, agora = this.sim.segundos; if (s.dormindo || agora - this.ultima < F.minimo_s || agora - (s.ia.falou ?? -99) < F.pessoa_s || this.n.conversar.atual || s.k !== j.k || !j.vivo) return; const d = Math.hypot(s.x - j.x, s.z - j.z); if (d > F.raio || this.n.ameacaPerto(s, 16) > 0 || (s.segue && (j.querer?.agachar || j.andar === 'agachado' || j.andar === 'agachar'))) return; // quem anda junto cala quando o jogador se esconde
    if (!s.segue && (!s.visto || this.sim.tempo.minutos - s.visto > 240) && d < 5 && !this.n.ehHostil(s) && this.n.ve(s, j)) { s.visto = Math.floor(this.sim.tempo.minutos); const p = s.fixo && this.r.chance(0.45) ? this.propria(s, 'saudar', this.r.inteiro(0, 1)) : null; if (p) this.dizer(s, p); else this.solta(s, 'saudar', { nome: j.apelido || j.nome, dias: '3' }, { forca: true }); return; }
    if (agora - this.ultima < F.avulsa_s || agora - (s.ia.falou ?? -999) < F.avulsa_pessoa_s || !this.r.chance(F.chance * 0.12)) return; const v = this.n.valoresLuto(s); if (this.vale(s, 'na_roda') && this.solta(s, 'roda', v, { extras: this.n.extrasRoda(s), folga: F.roda_dias })) return; if (this.vale(s, 'trabalhando') && this.solta(s, 'trabalho', v, { folga: F.repete_dias })) return; if (s.fixo && this.r.chance(0.3)) { const p = this.propria(s, 'solta', this.r.inteiro(0, 2)); if (p && this.usadas.get(p) === undefined) { this.usadas.set(p, this.sim.tempo.minutos); this.dizer(s, p); return; } } this.solta(s, 'queixa', v, { folga: F.repete_dias });
  }
  salvar() { return { usadas: [...this.usadas].slice(-420) }; }
  carregar(d) { this.usadas = new Map(Array.isArray(d?.usadas) ? d.usadas.filter((x) => Array.isArray(x) && typeof x[0] === 'string') : []); }
}
