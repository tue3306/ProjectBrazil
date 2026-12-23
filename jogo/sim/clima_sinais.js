// O que o corpo percebe do tempo (cigarra, terra molhada, céu fechando, formiga, dor na cicatriz) e a previsão que erra.
import { limitar } from '../core/contas.js';
import { mistura, Sorteio } from '../core/sementes.js';
import { t } from '../core/texto.js';
import { mesDoDia } from './clima_ceu.js';
const GRAVE = { temporal: 7, chuva: 6, garoa: 5, neblina: 4, queimada: 3, nublado: 2, limpo: 1 };
const LADOS = ['norte', 'leste', 'sul', 'oeste'];
/** De onde o vento vem, em palavra. */
export const ladoDe = (x, z) => LADOS[Math.abs(x) > Math.abs(z) ? (x > 0 ? 3 : 1) : z > 0 ? 0 : 2];
/* Cada sinal: como se percebe (ceu precisa ver o céu; som e cheiro atravessam; corpo é sempre), tom da frase e quando aparece.
   agouro: fala do que ainda vem, então às vezes engana e às vezes falha. c: { v, f (foto), hora, mes, noite, chuva, temporal, frente (minutos até lá), chove, cicatriz, b (balance) } */
const SINAIS = {
  trovao_longe: { por: 'som', agouro: 'temporal', vale: (c) => c.temporal <= c.b.trovao_min && !c.chove },
  ceu_fechando: { por: 'ceu', agouro: 'chuva', vale: (c) => c.chuva <= c.b.fechando_min && c.v.nuvens > 0.4 && !c.chove && !c.noite },
  terra_molhada: { por: 'cheiro', agouro: 'chuva', certo: true, vale: (c) => c.chuva <= c.b.terra_min && c.v.molhado < 0.35 && !c.chove },
  urubu_baixo: { por: 'ceu', agouro: 'temporal', vale: (c) => c.temporal <= c.b.urubu_min && !c.noite && !c.chove },
  vento_sul: { por: 'ceu', agouro: 'frente', vale: (c) => c.frente <= c.b.vento_sul_min && c.regime !== 'frente_fria' },
  cicatriz: { por: 'corpo', tom: 'corpo', agouro: 'chuva', vale: (c) => c.cicatriz && !c.chove && (c.chuva <= c.b.cicatriz_min || c.frente <= c.b.cicatriz_min * 2) },
  formiga: { por: 'perto', agouro: 'chuva', vale: (c) => c.chuva <= c.b.formiga_min && c.v.molhado < 0.4 && c.f.temp > 17 && !c.noite },
  cupim: { por: 'perto', agouro: 'chuva', vale: (c) => c.mes >= 9 && c.mes <= 12 && c.hora >= 18 && c.hora < 21.5 && !c.chove && (c.chuva <= c.b.cupim_min || c.v.semChuva < 1440) && c.f.temp > 19 },
  cigarra: { por: 'som', agouro: 'chuva', vale: (c) => (c.mes >= 9 || c.mes <= 2) && c.f.temp >= 26 && c.hora > 9 && c.hora < 19 && !c.chove && c.chuva <= c.b.cigarra_min },
  sapo: { por: 'som', agouro: 'chuva', vale: (c) => c.noite && c.f.temp > 16 && c.f.umidade > 0.6 && !c.chove && c.chuva <= c.b.sapo_min },
  halo_lua: { por: 'ceu', agouro: 'chuva', vale: (c) => c.noite && c.f.lua > 0.2 && c.v.nuvens > 0.08 && c.chuva <= c.b.halo_min },
  chuva_abafa: { por: 'som', vale: (c) => c.f.chuva > 0.6 },
  fumaca: { por: 'cheiro', vale: (c) => c.f.fumaca > 0.3 },
  neblina: { por: 'ceu', vale: (c) => c.f.neblina > 0.4 },
  abafado: { por: 'corpo', tom: 'corpo', vale: (c) => c.f.temp > 30 && c.hora > 9 && c.hora < 19 },
  frio: { por: 'corpo', tom: 'corpo', vale: (c) => c.f.temp < 11 },
  ar_seco: { por: 'corpo', tom: 'corpo', vale: (c) => c.f.umidade < 0.28 },
  sereno: { por: 'ceu', vale: (c) => c.noite && c.f.umidade > 0.68 && !c.chove && c.f.neblina < 0.3 },
  lua_cheia: { por: 'ceu', vale: (c) => c.f.lua > 0.55 && c.noite },
  sem_lua: { por: 'ceu', vale: (c) => c.noite && c.f.lua < 0.03 && c.f.nuvens < 0.4 && c.hora > 20 && (c.f.luaFase < 0.14 || c.f.luaFase > 0.86) },
};

export class Sinais {
  constructor(sim, clima) { this.sim = sim; this.clima = clima; this.b = clima.b.sinais; this.ativos = new Map(); this.ditos = {}; this.ultimaFrase = -1e9; this.textos = []; this.chovia = false; this.pratica = 0; this.guardada = {}; this.c = {}; }
  ligar() {
    const { comandos, interacoes } = this.sim;
    comandos.registrar('OlharCeu', { validar: (s, { obj } = {}) => this.impede(obj), executar: (s) => { s.acoes.comecar({ nome: t('clima.acao.olhar_ceu'), segundos: this.b.olhar_s, pose: 'parado', aoFim: () => this.ler() }); } });
    interacoes.registrar((s, a) => {
      if (a.tipo === 'objeto' && s.dados.moveis[a.obj.tipo]?.marcas?.includes('janela')) return [{ texto: t('clima.acao.olhar_ceu'), comando: 'OlharCeu', args: { obj: a.obj }, prioridade: 1 }];
      if (a.tipo === 'celula' && (a.k ?? 0) >= 0 && !s.mundo.comodo(a.x, a.z, a.k ?? 0) && Math.hypot(a.x + 0.5 - s.jogador.x, a.z + 0.5 - s.jogador.z) < 2) return [{ texto: t('clima.acao.olhar_ceu'), comando: 'OlharCeu', args: {}, prioridade: 0 }]; return null;
    });
  }
  get #jeito() { return limitar((this.sim.habilidades.efeito?.('previsao') || 0) + this.pratica, 0, 1); }
  impede(obj) {
    const { jogador: j, mundo: m } = this.sim; if (j.k < 0) return t('clima.motivo.sem_ceu');
    if (obj) { const c = m.centro(obj); if (Math.hypot(c.x - j.x, c.z - j.z) > 2.1 || obj.k !== j.k) return t('motivo.longe'); if (obj.cortina) return t('clima.motivo.cortina'); if ((obj.tabuas || 0) >= 3) return t('clima.motivo.tabuas'); return null; }
    return m.coberto(j.x, j.z, j.k) ? t('clima.motivo.teto') : null;
  }
  /** Vê o céu daqui? Ao ar livre ou perto de janela sem cortina. */
  #veCeu() { const { jogador: j, mundo: m, dados } = this.sim; if (j.k < 0) return false; if (!m.comodo(j.x, j.z, j.k)) return true; for (const o of m.objetosPerto(j.x, j.z, 2.6, j.k)) if (o.lado !== undefined && !o.cortina && (o.tabuas || 0) < 3 && (dados.moveis[o.tipo].marcas?.includes('janela') || o.aberta)) return true; return false; }
  #cicatriz() { const p = this.sim.jogador.saude?.partes; if (!p) return !!this.sim.jogador.saude?.cicatrizes?.length; for (const n in p) for (const f of p[n]?.ferimentos || []) if (f.estado === 'cicatriz') return true; return false; }
  #contexto() {
    const { tempo, jogador: j } = this.sim, r = this.clima.regiao(j.x), ceu = r.ceu, agora = tempo.minutos, c = this.c; c.r = r; c.v = r.v; c.f = this.clima.agora(j.x, j.z); c.hora = tempo.hora; c.mes = mesDoDia(tempo.diaDoAno).mes + 1; c.noite = r.solAltura < -0.05; c.regime = r.regime; c.b = this.b; c.chove = c.f.chuva > 0.06;
    c.chuva = ceu.ate(agora, (k) => k.molha); c.temporal = ceu.ate(agora, (k) => k.raios_h > 10); c.frente = ceu.ateRegime(agora, 'frente_fria'); c.cicatriz = this.#cicatriz();
    // engano só acontece quando o mês permite: em julho no Planalto ninguém sente cheiro de chuva à toa
    const m = ceu.mesPara(agora); let tudo = 0, molha = 0, ruim = 0, dias = 0; for (const e in m.ceu) { tudo += m.ceu[e]; if (this.sim.dados.climas[e].molha) molha += m.ceu[e]; if (e === 'temporal') ruim += m.ceu[e]; } for (const e in m.dias) dias += m.dias[e]; c.pode = { chuva: limitar((molha / tudo) * 4, 0, 1), temporal: limitar((ruim / tudo) * 6, 0, 1), frente: limitar((m.dias.frente_fria / dias) * 4, 0, 1) }; return c;
  }
  minuto() {
    const { tempo, jogador: j, eventos } = this.sim, agora = tempo.minutos; if (!j.vivo) return; const c = this.#contexto(); this.#chuva(c);
    const ve = this.#veCeu(), comodo = this.sim.mundo.comodo(j.x, j.z, j.k), abafado = comodo && (this.sim.ambiente.comodo(comodo)?.ventilado ?? 0.3) < 0.15, erra = 1 - this.#jeito, dia = tempo.dia; let mudou = false; const real = { chuva: c.chuva, temporal: c.temporal, frente: c.frente };
    for (const id in SINAIS) {
      const s = SINAIS[id], a = this.ativos.get(id); let vale = false; const percebe = j.k < 0 ? s.por === 'corpo' : s.por === 'ceu' ? ve : s.por === 'cheiro' ? !abafado : s.por === 'perto' ? !comodo || comodo.k === 0 : true;
      if (percebe) { if (s.agouro && !s.certo) { const d = mistura(this.clima.base, id, dia) / 4294967296; if (d < this.b.falso * erra * c.pode[s.agouro]) c[s.agouro] = 1; else if (d > 1 - this.b.perde * erra) c[s.agouro] = Infinity; } vale = s.vale(c); if (s.agouro) c[s.agouro] = real[s.agouro]; }                                    // cheiro de terra molhada não mente
      if (vale && !a) { const texto = t(`clima.sinal.${id}`, { lado: t(`clima.lado.${ladoDe(c.f.vento.x, c.f.vento.z)}`) }); this.ativos.set(id, { desde: agora, texto }); mudou = true; if (!j.dormindo && agora - this.ultimaFrase >= (s.certo ? this.b.frase_certa_min : this.b.frase_cada_min) && agora - (this.ditos[id] ?? -1e9) >= this.b.repete_dias * 1440) { this.ultimaFrase = agora; this.ditos[id] = agora; eventos.emitir('frase', { texto, tom: s.tom || 'mundo' }); } }
      else if (a && !vale && (agora - a.desde >= this.b.dura_min || !percebe)) { this.ativos.delete(id); mudou = true; }
    }
    if (mudou) this.#listar();
  }
  #listar() { this.textos = []; for (const id in SINAIS) if (this.ativos.has(id)) this.textos.push(this.ativos.get(id).texto); }
  /** Começou ou parou de chover em cima da pessoa. */
  #chuva(c) { const j = this.sim.jogador, chove = c.f.chuva > (this.chovia ? 0.04 : 0.12); if (chove === this.chovia) return; this.chovia = chove; if (j.dormindo || j.k < 0) return; if (chove && this.calaChuva) { this.calaChuva = false; return; } this.sim.eventos.emitir('frase', { texto: t(chove ? `clima.vira.${this.sim.dados.climas[c.r.ceuAgora]?.molha ? c.r.ceuAgora : 'chuva'}` : 'clima.vira.parou'), tom: 'mundo' }); }
  /** O céu da região mudou de nome (chamado por Clima). */
  virou(r, antes, depois) { const j = this.sim.jogador; if (r.macro !== this.clima.macro(j.x) || j.dormindo || !j.vivo || j.k < 0 || this.sim.dados.climas[depois]?.molha || !['neblina', 'queimada', 'frente_fria', 'onda_de_calor', 'veranico', 'seca'].includes(depois) || this.sim.tempo.minutos - (this.ditos[`v_${depois}`] ?? -1e9) < (this.sim.dados.climas[depois].tipo === 'regime' ? this.b.repete_regime_dias : 1) * 1440) return; this.ditos[`v_${depois}`] = this.sim.tempo.minutos; this.sim.eventos.emitir('frase', { texto: t(`clima.vira.${depois}`), tom: 'mundo' }); }
  primeiraChuva(r, dias) { const j = this.sim.jogador; if (r.macro !== this.clima.macro(j.x) || j.dormindo || !j.vivo) return; this.calaChuva = true; this.ultimaFrase = this.sim.tempo.minutos; this.sim.eventos.emitir('frase', { texto: t('clima.vira.primeira', { dias }), tom: 'mundo' }); }
  frases() { return this.textos; }
  /** [{ id, desde }] do que está ativo, para som ambiente e tela. */
  get percebidos() { return [...this.ativos].map(([id, a]) => ({ id, desde: a.desde })); }

  // ---- ler o céu e prever --------------------------------------------------------------------------------------
  /** A pessoa parou para olhar o céu: diz o que acha das próximas 12 horas, e aprende um pouco. */
  ler() {
    const c = this.#contexto(), s = new Sorteio(mistura(this.clima.base, c.r.macro, 'leitura', Math.floor(this.sim.tempo.minutos / (this.clima.b.previsao.emissao_h * 60)))), /* o palpite vale pelo turno: olhar de novo o mesmo céu não muda a opinião */ erra = (1 - this.clima.b.previsao.certeza_ja + 0.2) * (1 - this.#jeito); let chuva = c.chuva, temporal = c.temporal; if (s.chance(erra)) { chuva = chuva <= 720 ? Infinity : s.entre(60, 700); temporal = Infinity; }
    const tipo = c.chove ? (c.r.ceu.ate(this.sim.tempo.minutos, (k) => !k.molha) <= 90 ? 'passando' : 'demora') : temporal <= 480 ? 'temporal' : chuva <= 150 ? 'chuva_ja' : chuva <= 720 ? 'chuva_hoje' : c.frente <= 1080 ? 'frio' : c.v.nuvens > 0.55 ? 'fechado' : 'firme';
    this.pratica = Math.min(0.35, this.pratica + this.b.olhar_pratica); this.leitura = { tipo, minuto: this.sim.tempo.minutos }; this.sim.eventos.emitir('frase', { texto: t(`clima.leitura.${tipo}`), tom: 'mundo' }); return tipo;
  }
  /** O pior céu perto daquele minuto; com céu aberto, vale o regime. */
  #ceuEm(ceu, alvo, janela) { let pior = null; for (const s of ceu.fila) if (s.ate > alvo - janela && s.de < alvo + janela && (!pior || GRAVE[s.e] > GRAVE[pior])) pior = s.e; const g = ceu.regimeEm(alvo)?.e; return (pior === 'limpo' || !pior) && g && g !== 'normal' ? g : pior || 'limpo'; }
  certeza(horas) { const p = this.clima.b.previsao; return p.certeza_min + (p.certeza_ja - p.certeza_min) * Math.exp(-horas / p.certeza_cai_h); }
  previsao(r) {
    const p = this.clima.b.previsao, climas = this.sim.dados.climas, agora = this.sim.tempo.minutos, em = p.emissao_h * 60, saiu = Math.floor(agora / em), g = this.guardada[r.macro];
    if (g?.saiu !== saiu) {
      const lista = []; r.ceu.garantir(agora, saiu * em + (Math.max(...p.horas) + 12) * 60); const ajuda = 1 - 0.5 * limitar(this.sim.habilidades.efeito?.('previsao') || 0, 0, 1);
      let teto = 1; for (const h of p.horas) {                              // quanto mais longe, menos certeza, sempre
        const alvo = saiu * em + h * 60, s = new Sorteio(mistura(this.clima.base, r.macro, 'previsao', saiu, h)), cert = 1 - (1 - this.certeza(h)) * ajuda, mes = r.ceu.mesPara(alvo); let estado = this.#ceuEm(r.ceu, alvo, p.janela_h * 60);
        if (s.n() > cert) { const outros = {}; for (const e in mes.ceu) if (e !== estado && mes.ceu[e] > 0) outros[e] = mes.ceu[e]; estado = s.porPeso(outros) || 'nublado'; }
        const molha = !!climas[estado].molha, meio = (climas[estado].temp + (climas[r.ceu.regimeEm(alvo)?.e]?.temp || 0)), erro = () => s.sino() * p.erro_temp_dia * Math.sqrt(h / 24), certeza = Math.min(teto - 0.01, limitar(cert + s.entre(-0.06, 0.06), 0.2, 0.97)), nivel = certeza >= 0.78 ? 'alta' : certeza >= 0.6 ? 'media' : 'baixa';
        teto = certeza; lista.push({ alvo, em: h, estado, certeza, chance: molha ? certeza : (1 - certeza) * 0.6, temp: [Math.round(mes.t[0] + meio * 0.6 + erro()), Math.round(mes.t[1] + meio + erro())], chave: `clima.previsao.${nivel}.${s.inteiro(1, 3)}` });
      }
      this.guardada[r.macro] = { saiu, lista };
    }
    const l = this.guardada[r.macro].lista; for (const q of l) { q.em = Math.max(0, Math.round((q.alvo - agora) / 60)); q.texto = t(q.chave, { estado: t(climas[q.estado].nome), quando: this.#quando(q.alvo, agora) }); } return l;
  }
  #quando(alvo, agora) { const dias = Math.floor(alvo / 1440) - Math.floor(agora / 1440), h = (alvo % 1440) / 60, parte = t(`clima.parte.${h < 6 ? 'madrugada' : h < 12 ? 'manha' : h < 18 ? 'tarde' : 'noite'}`); return t(dias <= 0 ? 'clima.quando.hoje' : dias === 1 ? 'clima.quando.amanha' : dias === 2 ? 'clima.quando.depois' : 'clima.quando.dias', { parte, dias }); }

  salvar() { return { ativos: [...this.ativos].map(([id, a]) => ({ id, ...a })), ditos: this.ditos, ultimaFrase: this.ultimaFrase, chovia: this.chovia, pratica: this.pratica }; }
  carregar(d) {
    this.ativos.clear(); this.ditos = {}; for (const a of Array.isArray(d?.ativos) ? d.ativos.slice(0, 40) : []) if (SINAIS[a?.id] && Number.isFinite(a.desde) && typeof a.texto === 'string') this.ativos.set(a.id, { desde: a.desde, texto: a.texto.slice(0, 300) });
    for (const [k, v] of Object.entries(d?.ditos || {})) if (Number.isFinite(v) && (SINAIS[k] || k.startsWith('v_'))) this.ditos[k] = v; this.ultimaFrase = Number.isFinite(d?.ultimaFrase) ? d.ultimaFrase : -1e9; this.chovia = !!d?.chovia; this.pratica = limitar(Number(d?.pratica) || 0, 0, 0.35); this.#listar();
  }
}
export { SINAIS };
