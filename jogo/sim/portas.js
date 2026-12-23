// Portas, portões, janelas e cortinas; e passar por cima de muretas, janelas e vãos.
import { Sistema } from './sistema.js';
import { DX, DZ, PAREDES, PAREDE, OPOSTO } from '../world/tabelas.js';
import { NADA } from '../world/mundo.js';
import { t } from '../core/texto.js';
const perto = (sim, o) => { const c = sim.mundo.centro(o); return Math.hypot(c.x - sim.jogador.x, c.z - sim.jogador.z) < 2.1 && Math.abs(o.k - sim.jogador.k) <= 1; };
const marca = (sim, o, m) => sim.dados.moveis[o.tipo].marcas?.includes(m);
export class Portas extends Sistema {
  ligar() {
    const { comandos, interacoes } = this.sim;
    comandos.registrar('AbrirPorta', { validar: (s, { obj }) => (!perto(s, obj) ? t('motivo.longe') : obj.quebrada ? t('motivo.quebrada') : obj.tabuas ? t('motivo.pregada') : obj.trancada && !this.temChave(obj) ? t('motivo.trancada') : s.construcao.motivoAbrir?.(obj) || null), executar: (s, { obj }) => { this.mudar(obj, true); s.eventos.emitir('gesto', { quem: s.jogador, acao: 'abrir_porta', dur: 0.6 }); } });
    comandos.registrar('FecharPorta', { validar: (s, { obj }) => (!perto(s, obj) ? t('motivo.longe') : obj.quebrada ? t('motivo.quebrada') : this.alguemNoVao(obj) ? t('motivo.vao_ocupado') : null), executar: (s, { obj }) => { this.mudar(obj, false); s.eventos.emitir('gesto', { quem: s.jogador, acao: 'abrir_porta', dur: 0.55 }); } });
    comandos.registrar('TrancarPorta', { validar: (s, { obj }) => (!perto(s, obj) ? t('motivo.longe') : obj.aberta ? t('motivo.feche_antes') : obj.semFecho && !obj.trancada ? t('portas.motivo.fechadura_estourada') : this.temChave(obj) || this.porDentro(obj) ? null : t(obj.cofre ? 'motivo.trancada' : 'motivo.so_por_dentro')), executar: (s, { obj }) => { s.mundo.mudar(obj, { trancada: !obj.trancada }); s.som.emitir({ tipo: 'tranca', x: obj.x + 0.5, z: obj.z + 0.5, k: obj.k, fonte: s.jogador }); } });
    comandos.registrar('MexerCortina', { validar: (s, { obj }) => (perto(s, obj) ? null : t('motivo.longe')), executar: (s, { obj }) => { s.mundo.mudar(obj, { cortina: !obj.cortina }); } });
    comandos.registrar('Passar', { validar: (s, { lado }) => (this.destino(lado) ? (s.jogador.pose.acao === 'pular' ? t('motivo.ocupado') : null) : t('motivo.nada_para_pular')), executar: (s, { lado }) => { const d = this.destino(lado); s.jogador.pular(d); s.corpo.gastar(0.08, 1); } });
    interacoes.registrar((s, a) => {
      if (a.tipo !== 'objeto') return null; const o = a.obj, l = [];
      if (marca(s, o, 'porta') && !o.quebrada) { l.push(o.aberta ? { texto: t('acao.fechar'), comando: 'FecharPorta', args: { obj: o }, prioridade: 10 } : { texto: t('acao.abrir'), comando: 'AbrirPorta', args: { obj: o }, prioridade: 10 }); if (!o.aberta) l.push({ texto: t(o.trancada ? 'acao.destrancar' : 'acao.trancar'), comando: 'TrancarPorta', args: { obj: o }, prioridade: 3 }); }
      if (marca(s, o, 'janela')) { l.push({ texto: t('acao.pular_janela'), comando: 'Passar', args: { lado: this.ladoDoJogador(o) }, prioridade: 6 }, { texto: t(o.cortina ? 'acao.abrir_cortina' : 'acao.fechar_cortina'), comando: 'MexerCortina', args: { obj: o }, prioridade: 2 }); if (!o.quebrada && o.tipo !== 'janela_grade') l.push(o.aberta ? { texto: t('acao.fechar'), comando: 'FecharPorta', args: { obj: o }, prioridade: 5 } : { texto: t('acao.abrir'), comando: 'AbrirPorta', args: { obj: o }, prioridade: 5 }); }
      return l;
    });
  }
  /** Sem chave, a tranca só gira por dentro. Porta de sala guardada (cofre = número do cômodo) só conta como "dentro" de lá. */
  porDentro(o) { const j = this.sim.jogador, c = this.sim.mundo.comodo(j.x, j.z, j.k); return !!c && (!o.cofre || c.i === o.cofre); }
  temChave(o) { return (!!o.chave && this.sim.itens.todosDoJogador().some((i) => i.tipo === 'chave' && i.abre === o.chave)) || !!this.sim.chefes?.abre(o) || !!this.sim.aeroporto?.abre(o); }
  mudar(o, aberta) { this.sim.mundo.mudar(o, { aberta, ...(aberta ? { trancada: false } : {}) }); this.sim.som.emitir({ tipo: 'porta', x: o.x + 0.5, z: o.z + 0.5, k: o.k, fonte: this.sim.jogador }); }
  alguemNoVao(o) { const c = this.sim.mundo.centro(o); return this.sim.seresPerto(c.x, c.z, 0.45).some((s) => s.k === o.k); }
  ladoDoJogador(o) { const j = this.sim.jogador; return Math.floor(j.x) === o.x && Math.floor(j.z) === o.z ? o.lado : OPOSTO[o.lado]; }
  /** Para onde vai quem pula deste lado: mureta, janela aberta ou quebrada, ou vão de até 2 m entre lajes. */
  destino(lado) {
    const { mundo: m, jogador: j } = this.sim; const x = Math.floor(j.x), z = Math.floor(j.z), h = m.altura(x, z, j.k); const t1 = m.parede(x, z, j.k, lado);
    const chega = (n) => { const a = x + DX[lado] * n, b = z + DZ[lado] * n; let k = m.camadaPerto(a, b, h, 1.3); if (k === NADA && n > 0) { const q = m.camadaAbaixo(a, b, h); if (q !== NADA && h - m.altura(a, b, q) < 3.4) k = q; } return k === NADA || m.solido(a, b, k) === 2 ? null : { x: a + 0.5, z: b + 0.5, k, n }; };
    const um = chega(1); const t2 = um ? m.parede(x + DX[lado], z + DZ[lado], um.k, OPOSTO[lado]) : 0; const tipo = t1 || t2;
    if (tipo === PAREDE.janela) { const o = m.abertura(x, z, j.k, lado); return um && o && !o.tabuas && !o.grade && o.tipo !== 'janela_grade' && o.tipo !== 'basculante' && (o.aberta || o.quebrada) ? { ...um, janela: o } : null; }
    if (tipo && PAREDES[tipo].pula) return PAREDES[tipo].alt > 1.4 && !this.sim.habilidades.nivel('escalada') && this.sim.corpo.fatores().forca < 0.8 ? null : um;
    if (tipo && !PAREDES[tipo].anda) return null;
    for (const n of [2, 3]) { const d = chega(n); if (d && Math.abs(m.altura(d.x, d.z, d.k) - h) < 1.3 && (!um || h - m.altura(um.x, um.z, um.k) > 1)) return d; }
    if (um && m.solido(Math.floor(um.x), Math.floor(um.z), um.k) === 0 && Math.abs(m.altura(um.x, um.z, um.k) - h) > 0.8) return um; return null;
  }
}
