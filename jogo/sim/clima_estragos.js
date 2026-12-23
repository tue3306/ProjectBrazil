// O que o tempo ruim faz de verdade perto da pessoa: vento bate porta aberta, granizo e rajada quebram vidro.
import { limitar } from '../core/contas.js';
import { DX, DZ } from '../world/tabelas.js';
import { t } from '../core/texto.js';
export class Estragos {
  constructor(sim, clima) { this.sim = sim; this.clima = clima; this.b = clima.b.estragos; this.ultimaPorta = -1e9; this.vidros = 0; }
  ligar() {
    const { comandos, interacoes, eventos, dados } = this.sim; const porta = (o) => dados.moveis[o?.tipo]?.marcas?.includes('porta') && o.lado !== undefined;
    const longe = (s, o) => { const c = s.mundo.centro(o); return Math.hypot(c.x - s.jogador.x, c.z - s.jogador.z) > 2.1 || o.k !== s.jogador.k; };
    comandos.registrar('EscorarPorta', { validar: (s, { obj }) => (!porta(obj) || obj.quebrada ? t('motivo.quebrada') : longe(s, obj) ? t('motivo.longe') : !obj.aberta ? t('clima.motivo.abra_antes') : null), executar: (s, { obj }) => { s.mundo.mudar(obj, { escorada: !obj.escorada }); } });
    interacoes.registrar((s, a) => (a.tipo === 'objeto' && a.obj.aberta && porta(a.obj) && !a.obj.quebrada ? [{ texto: t(a.obj.escorada ? 'clima.acao.soltar_porta' : 'clima.acao.escorar_porta'), comando: 'EscorarPorta', args: { obj: a.obj }, prioridade: 1 }] : null));
    eventos.em('objeto:mudou', ({ obj, campos }) => { if (campos.aberta === false && obj.escorada) obj.escorada = false; });
  }
  virou(r, estado) { if (estado === 'temporal') this.vidros = 0; }
  /** 0 a 1: só no miolo do temporal com vento forte. */
  granizo(r) { const g = this.b.granizo_vento, v = r.v; return r.gelo && v.chuva > 0.7 && v.ventoForca > g ? limitar(((v.ventoForca - g) / (1 - g)) * (v.chuva - 0.7) * 3.3, 0, 1) : 0; }
  minuto() {
    const { jogador: j, sementes, tempo, mundo } = this.sim, f = this.clima.agora(j.x, j.z), b = this.b; if (f.vento.forca <= b.vento_porta) return; const s = sementes.para('estragos');
    if (tempo.minutos - this.ultimaPorta >= b.porta_cada_min && s.chance((b.porta_por_min * (f.vento.forca - b.vento_porta)) / (1 - b.vento_porta))) { const o = this.#sortear(s, b.porta_raio_m, (o, m) => o.aberta && !o.escorada && !o.quebrada && !o.tabuas && m.marcas?.includes('porta') && m.material !== 'metal' && !this.sim.portas.alguemNoVao(o)); if (o) { this.ultimaPorta = tempo.minutos; mundo.mudar(o, { aberta: false }); this.#barulho(o, 'batida_porta'); } }
    if (f.granizo > 0.05 && this.vidros < b.janelas_por_temporal && s.chance(b.janela_por_min * f.granizo * 3)) { const o = this.#sortear(s, b.janela_raio_m, (o, m) => !o.quebrada && !o.tabuas && m.material === 'vidro' && o.k >= 0 && (m.marcas?.includes('janela') || m.marcas?.includes('porta'))); if (o) { this.vidros++; mundo.mudar(o, { quebrada: true }); if (!mundo.objetosEm(o.x, o.z, o.k).some((x) => x.lado === undefined)) mundo.por({ tipo: 'vidro_quebrado', x: o.x, z: o.z, k: o.k }); this.#barulho(o, 'vidro'); } }
  }
  /** Só vão que dá para fora: vento não entra em corredor fechado. */
  #sortear(s, raio, fn) { const { mundo, jogador: j, dados } = this.sim, l = []; for (const o of mundo.objetos.values()) { if (o.lado === undefined || Math.abs(o.x - j.x) > raio || Math.abs(o.z - j.z) > raio || !fn(o, dados.moveis[o.tipo])) continue; if (!mundo.comodo(o.x, o.z, o.k) || !mundo.comodo(o.x + DX[o.lado], o.z + DZ[o.lado], o.k)) l.push(o); } return l.length ? s.um(l) : null; }
  #barulho(o, tipo) { const c = this.sim.mundo.centro(o); this.sim.som.emitir({ tipo, x: c.x, z: c.z, k: o.k, fonte: { tipo: 'vento', id: 'vento' } }); }
  salvar() { return { ultimaPorta: this.ultimaPorta, vidros: this.vidros }; }
  carregar(d) { this.ultimaPorta = Number.isFinite(d?.ultimaPorta) ? d.ultimaPorta : -1e9; this.vidros = Number.isInteger(d?.vidros) ? limitar(d.vidros, 0, 99) : 0; }
}
