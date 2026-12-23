// Parar e escutar: encostar o ouvido na porta antes de abrir, ou prender a respiração na rua. Usa a mesma malha do som.
// Chuva, vento e gerador atrapalham; quem dorme só se ouve de perto; e silêncio nunca é garantia.
import { limitar } from '../core/contas.js';
import { DX, DZ } from '../world/tabelas.js';
import { t } from '../core/texto.js';
import { ladoDe } from './clima_sinais.js';

export class Escuta {
  constructor(sim, som) { this.sim = sim; this.som = som; this.b = som.b.escuta; }
  ligar() {
    const { comandos, interacoes, dados } = this.sim, porta = (o) => o && o.lado !== undefined && !o.aberta && !o.quebrada && dados.moveis[o.tipo]?.marcas?.some((m) => m === 'porta' || m === 'portao');
    comandos.registrar('Escutar', { validar: (s, { obj } = {}) => this.impede(obj), executar: (s, { obj } = {}) => { s.acoes.comecar({ nome: t(obj ? 'clima.fazendo.ouvido' : 'clima.fazendo.escutar'), segundos: this.b.segundos, pose: 'parado', alvo: obj ? s.mundo.centro(obj) : undefined, aoFim: () => this.contar(obj) }); } });
    interacoes.registrar((s, a) => {
      if (a.tipo === 'objeto' && porta(a.obj)) return [{ texto: t('clima.acao.ouvido'), comando: 'Escutar', args: { obj: a.obj }, prioridade: 2 }];
      if (a.tipo === 'celula' && Math.hypot(a.x + 0.5 - s.jogador.x, a.z + 0.5 - s.jogador.z) < 1.5) return [{ texto: t('clima.acao.escutar'), comando: 'Escutar', args: {}, prioridade: 0 }]; return null;
    });
  }
  impede(obj) { const { jogador: j, mundo: m, acoes } = this.sim; if (j.dormindo || j.veiculo) return t('clima.motivo.agora_nao'); if (acoes.atual) return t('motivo.ocupado'); if (obj) { const c = m.centro(obj); if (obj.k !== j.k || Math.hypot(c.x - j.x, c.z - j.z) > 1.9) return t('motivo.longe'); } return null; }
  /** O lado da porta em que a pessoa não está. */
  #outroLado(o) { const { mundo: m, jogador: j } = this.sim, x = o.x + DX[o.lado], z = o.z + DZ[o.lado], a = Math.hypot(o.x + 0.5 - j.x, o.z + 0.5 - j.z), b = Math.hypot(x + 0.5 - j.x, z + 0.5 - j.z); if (a >= b) return { x: o.x, z: o.z, k: o.k }; const k = m.camadaPerto(x, z, m.altura(o.x, o.z, o.k)); return { x, z, k: k === -99 ? o.k : k }; }
  /** Conta o que o ouvido pega: { ruido, achados: [{ ser, metros, dorme, gente }] }, do mais perto para o mais longe. */
  achar(obj) {
    const { sim, som, b } = this, j = sim.jogador, de = obj ? this.#outroLado(obj) : { x: j.x, z: j.z, k: j.k }, ouvido = 1 + limitar(sim.habilidades.efeito?.('audicao') || 0, -0.7, 1), ruido = som.ruidoEm(j.x, j.z, j.k), alc = (obj ? b.porta_m : b.livre_m) * ouvido * (1 - ruido * b.ruido), achados = [], sorte = sim.sementes.para('escuta');
    if (alc > 1) { const campo = som.malha.campo(de.x, de.z, de.k, alc); const olha = (lista, gente) => { for (const s of lista) { if (s.vivo === false) continue; const m = campo.em(s.x, s.z, s.k ?? 0), dorme = !gente && (s.estado === 'dormente' || s.estado === 'despertando'); if (!(m <= (dorme ? alc * b.dormindo : alc))) continue; if (dorme && sorte.chance(b.perde / ouvido)) continue; achados.push({ ser: s, metros: m, dorme, gente }); } }; olha(sim.serenados.lista, false); olha(sim.npcs.lista, true); }
    return { ruido, alcance: alc, achados: achados.sort((a, c) => a.metros - c.metros) };
  }
  contar(obj) {
    const { sim, b } = this, j = sim.jogador, { ruido, achados } = this.achar(obj), onde = obj ? 'porta' : 'rua', maus = achados.filter((a) => !a.gente), acordados = maus.filter((a) => !a.dorme).length; let chave;
    if (!achados.length) chave = ruido >= b.abafa_de ? 'abafado' : `${onde}.nada`; else if (!maus.length) chave = `${onde}.gente`; else if (maus.length >= b.muitos) chave = `${onde}.muitos`; else if (maus.length > 1) chave = `${onde}.${acordados ? 'varios' : 'varios_dormem'}`; else chave = `${onde}.${acordados ? (maus[0].metros <= b.perto_m ? 'um_perto' : 'um') : 'um_dorme'}`;
    const p = (maus[0] || achados[0])?.ser, lado = p ? t(`clima.lado.${ladoDe(j.x - p.x, j.z - p.z)}`) : ''; sim.eventos.emitir('frase', { texto: t(`clima.escuta.${chave}`, { lado }), tom: maus.length ? 'medo' : 'mundo' });
    for (const a of achados.slice(0, b.setas)) { const s = a.ser, d = Math.hypot(s.x - j.x, s.z - j.z) || 1; sim.eventos.emitir('ouviu', { tipo: a.gente ? 'conversa' : a.dorme ? 'ronco' : 'gemido', x: s.x, z: s.z, k: s.k ?? 0, forca: limitar(1 - a.metros / (obj ? b.porta_m : b.livre_m), 0.05, 1), dist: d, dx: (s.x - j.x) / d, dz: (s.z - j.z) / d, importante: true, texto: t(a.gente ? 'clima.som.conversa' : a.dorme ? 'clima.escuta.respira' : 'clima.som.gemido'), fonte: s, escuta: true }); }
    sim.eventos.emitir('escutou', { obj: obj?.id ?? null, quantos: maus.length, gente: achados.length - maus.length, abafado: ruido >= b.abafa_de });
  }
}
