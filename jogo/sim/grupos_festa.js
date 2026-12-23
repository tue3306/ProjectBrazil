// Noite de festa: fogueira acesa, violão e um dedo de café para cada um. Acontece quando o grupo tem o que comer e não está de luto; em junho e julho, quase sempre.
// Quem está na roda desaba menos no dia seguinte. O preço é o barulho: música e gente rindo chamam quem está lá fora.
import { t } from '../core/texto.js';

export class Festas {
  constructor(grupos) { this.g = grupos; this.sim = grupos.sim; /** { grupo, dia, falou, viu } */ this.atual = null; }
  get C() { return this.sim.dados['balance/sociedade'].festa; }
  /** Este grupo está em festa agora? */
  de(id) { return !!id && this.atual?.grupo === id && this.atual.dia === this.sim.tempo.dia; }
  hora(h) {
    const { sim, C } = this; if (this.atual && (this.atual.dia !== sim.tempo.dia || h >= C.fim)) this.atual = null; if (h !== C.inicio || sim.tempo.dia % 7 !== C.dia_semana || this.atual) return; const junina = C.meses.includes(sim.tempo.data.mes), j = sim.jogador;
    const l = [...this.g.lista.values()].filter((g) => !g.fim && !g.bando && !g.tropa && g.moral > C.moral && this.g.dias(g, 'comida') > C.comida_dias && this.g.gente(g).length >= C.gente && !this.g.gente(g).some((s) => sim.npcs.grupoDeLuto(s)) && !(sim.clima.agora(g.x, g.z).chuva > 0.1)); if (!l.length) return; l.sort((a, b) => Math.hypot(a.x - j.x, a.z - j.z) - Math.hypot(b.x - j.x, b.z - j.z)); const g = l[0]; if (!this.g.sorteio.chance(junina ? C.chance_junina : C.chance)) return;
    this.atual = { grupo: g.id, dia: sim.tempo.dia, junina, falou: false, viu: false }; const n = this.g.gente(g).length; g.estoque.comida = Math.max(0, (g.estoque.comida || 0) - n * C.come); if (g.estoque.cafe) g.estoque.cafe = Math.max(0, g.estoque.cafe - n * C.cafe); g.moral = Math.min(1, g.moral + C.anima); this.g.anotar(g.id, 'festa', { junina }); if (this.g.meu === g.id || (g.conhecido && Math.hypot(g.x - j.x, g.z - j.z) < C.ouve_m)) sim.eventos.emitir('aviso', { texto: t(junina ? 'sociedade.festa.aviso_junina' : 'sociedade.festa.aviso', { grupo: this.g.nome(g.id) }), tipo: 'bom' });
  }
  minuto(m) {
    const f = this.atual; if (!f || m % 4) return; const { sim, C } = this, g = this.g.porId(f.grupo), j = sim.jogador, n = sim.npcs; if (!g || !g.montada || !sim.mundo.pronto(g.x, g.z)) return; const roda = n.lista.filter((s) => s.vivo && s.grupo === g.id && s.ia?.sentado === 'roda'); if (roda.length < 2) return;
    let toca = roda.find((s) => s.pose.acao === 'violao'); if (!toca) { toca = roda.find((s) => s.toca) || roda[f.dia % roda.length]; toca.pose = { acao: 'violao', t: 0, dur: 40, sentado: true }; toca.ia.somV = 0; } sim.som.emitir({ tipo: 'violao', x: toca.x, z: toca.z, k: toca.k, fonte: toca, alcance: C.barulho_m });
    for (const s of roda) { s.tristeza = Math.max(0, s.tristeza - C.alivia); s.nec.social = Math.max(0, s.nec.social - C.alivia * 3); } if (!f.falou) { f.falou = true; const c = (g.estoque.cafe || 0) > 1 && n.fala.escolher(toca, 'grupo_festa', {}, ['tem_cafe']); n.fala.dizer(toca, c || t('sociedade.festa.chama')); }
    const d = Math.hypot(j.x - toca.x, j.z - toca.z); if (!j.vivo || j.dormindo || d > C.junto_m || Math.abs(j.k - toca.k) > 1) return; sim.mente.aliviar({ solidao: C.jogador, tristeza: C.jogador * 0.6, estresse: C.jogador * 0.5, tedio: C.jogador }); if (f.viu) return; f.viu = true; for (const s of roda) if (!n.hostil(s)) n.vida.lembrar(s, 'conversa'); sim.eventos.emitir('frase', { texto: t(f.junina ? 'sociedade.festa.junina' : 'sociedade.festa.junto'), tom: 'mundo' }); sim.cronica.registrar(t('sociedade.festa.cronica', { grupo: this.g.nome(g.id) }), 0.3, { tipo: 'gente' });
  }
  salvar() { return this.atual; }
  carregar(d) { this.atual = d?.grupo ? d : null; }
}
