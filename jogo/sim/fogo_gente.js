// Gente em chamas: a roupa pega, corre-se, e correr piora. Rolar no chão ou entrar na água salva. ser.queimando = segundos que faltam.
import { frase, barulho, numero } from './infra_base.js';
import { PISO } from '../world/tabelas.js';
import { t } from '../core/texto.js';
const PARTES = ['tronco', 'braco', 'perna', 'mao', 'braco', 'perna', 'cabeca'];

export class Gente {
  constructor(fogo) { this.fogo = fogo; this.sim = fogo.sim; this.b = fogo.b.gente; this.bf = fogo.bf; this.falta = 0; this.tontos = 1; }
  ligar() {
    const { comandos, interacoes, eventos } = this.sim; eventos.em('jogador:morreu', () => { this.sim.jogador.queimando = 0; });
    comandos.registrar('RolarNoChao', { validar: (s) => (!(s.jogador.queimando > 0) ? t('infra.motivo.nao_queimando') : s.jogador.noChao > 0 ? t('motivo.ocupado') : null), executar: (s) => { const j = s.jogador; j.cairNoChao(this.b.rolar_s, 'rolar'); j.queimando = Math.max(0, j.queimando - this.b.rolar_tira_s * (s.mundo.comodo(j.x, j.z, j.k) || s.clima.agora(j.x, j.z).chuva > 0.1 ? 1.2 : 1)); barulho(s, 'corpo_cai', { x: j.x, z: j.z, k: j.k }, j); if (!(j.queimando > 0)) this.#apagou(j); } });
    interacoes.registrar((s) => (s.jogador.queimando > 0 ? [{ texto: t('infra.op.rolar'), comando: 'RolarNoChao', args: {}, prioridade: 99 }] : null));
  }
  #apagou(ser) { ser.queimando = 0; if (ser === this.sim.jogador) frase(this.sim, 'infra.gente.apagou', null, 'corpo'); }
  /** A roupa pega fogo. segundos: quanto dura se ninguém fizer nada. */
  pegar(ser, segundos = this.b.dura_s) { if (ser.vivo === false || ser.queimando > 0) return; if (this.#molhado(ser) > 0.75) return; ser.queimando = segundos; if (ser === this.sim.jogador) { this.sim.acoes.cancelar('fogo'); frase(this.sim, 'infra.gente.pegou', null, 'medo'); this.sim.mente.abalar({ panico: 0.45, motivo: 'infra.causa.chamas' }); if (ser.dormindo) this.sim.sono.perturbar(1, 'fogo'); } barulho(this.sim, 'grito', { x: ser.x, z: ser.z, k: ser.k }, ser); }
  #molhado(ser) { return ser.aparencia?.molhado ?? 0; }
  passo(dt) { if ((this.falta += dt) < 0.25) return; const d = this.falta; this.falta = 0; const s = this.sim, tem = this.fogo.lista.length > 0; if (s.jogador.vivo) this.#um(s.jogador, d, tem); const l = s.npcs.lista; for (let i = 0; i < l.length; i++) if (l[i].vivo !== false) this.#um(l[i], d, tem); }
  #um(ser, d, tem) {
    const s = this.sim, b = this.b, sorte = this.fogo.sorte, f = tem ? this.fogo.em(ser.x, ser.z, ser.k) : null; if (!(ser.queimando > 0)) { if (f && f.forca > 0.4 && !ser.veiculo && sorte.chance(b.pega_fogo * f.forca * d * (1 - this.#molhado(ser) * b.molhado_corta))) this.pegar(ser); return; }
    const piso = s.mundo.piso(ser.x, ser.z, ser.k), solto = !s.mundo.coberto(ser.x, ser.z, ser.k); if (piso === PISO.agua_funda || piso === PISO.agua_rasa || s.agua.nivel(ser.x, ser.z, ser.k) > 0.25 || (solto && s.clima.agora(ser.x, ser.z).chuva > 0.7)) return this.#apagou(ser);
    ser.queimando -= d * (f ? 0.4 : 1); ser.tQueima = numero(ser.tQueima, 0) - d; if (ser.tQueima <= 0) { ser.tQueima = b.fere_s; s.saude.ferir(ser, { parte: sorte.um(PARTES), tipo: 'queimadura', gravidade: b.gravidade * sorte.entre(0.6, 1.3) * ((ser.vel || 0) > 3 ? 1.3 : 1), origem: 'fogo' }); if (ser !== s.jogador) { barulho(s, 'grito', { x: ser.x, z: ser.z, k: ser.k }, ser); if (sorte.chance(0.35)) ser.queimando = Math.min(ser.queimando, 1); } }
    if (sorte.chance(b.espalha_s * d)) this.fogo.acender(ser.x, ser.z, ser.k, 0.2, 'gente'); if (ser.queimando <= 0) this.#apagou(ser);
  }
  /** Monóxido: não tem cheiro, não acorda ninguém. Dói a cabeça, dá sono, e quem dorme não levanta. A dose fica em corpo.co (jogador) ou em ser.co. */
  minuto(m) { const s = this.sim, j = s.jogador; if (!s.ambiente.ar.salas.size && !(j.corpo?.co > 0) && !this.tontos) return; if (j.vivo && j.corpo) this.#respira(j, j.corpo, m); this.tontos = 0; for (const n of s.npcs.lista) if (n.vivo !== false) { this.#respira(n, n, m); if (n.co > 0) this.tontos++; } }
  #respira(ser, dose, m) {
    const s = this.sim, v = this.bf.veneno, c = s.mundo.comodo(ser.x, ser.z, ser.k), ar = c && !ser.veiculo ? s.ambiente.ar.de(c).co : 0, antes = numero(dose.co, 0, 0, 1); if (ar <= v.acima) { if (antes > 0) dose.co = Math.max(0, antes - v.melhora_min * (c ? 1 : 2)); return; } const agora = Math.min(1, antes + ar * v.min * (ser.dormindo ? 0.85 : 1)); dose.co = agora; const eu = ser === s.jogador, sorte = this.fogo.sorte;
    if (eu && !ser.dormindo && !ser.desmaiado) { const n = agora > v.avisa[1] ? 'infra.veneno.2' : agora > v.avisa[0] ? 'infra.veneno.1' : null; if (n && m - (this.fogo.ditas.veneno ?? -1e9) > v.frase_cada_min) { this.fogo.ditas.veneno = m; frase(s, n, null, 'corpo'); } } if (eu && ser.dormindo && antes < v.acorda && agora >= v.acorda && sorte.chance(v.acorda_chance)) { s.sono.perturbar(0.8, 'fumaca'); frase(s, 'infra.veneno.acorda', null, 'corpo'); }
    if (agora >= v.mata && sorte.chance(ser.dormindo || ser.desmaiado ? 0.25 : 0.06)) s.saude.matar(ser, t(eu && ser.dormindo ? 'infra.morte.veneno_sono' : 'infra.morte.veneno')); else if (agora > v.desmaia && !ser.dormindo && !ser.desmaiado && sorte.chance((agora - v.desmaia) * 0.35)) s.saude.desmaiar(ser, sorte.entre(6, 14), 'fumaca');
  }
  salvar() { return { jogador: numero(this.sim.jogador.queimando, 0), t: numero(this.sim.jogador.tQueima, 0), falta: this.falta }; }
  carregar(d) { this.falta = numero(d?.falta, 0, 0, 1); this.sim.jogador.queimando = numero(d?.jogador, 0, 0, 60); this.sim.jogador.tQueima = numero(d?.t, 0, -5, 5); }
}
