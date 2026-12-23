// O que dá para fazer com cada coisa. Cada sistema registra uma função que devolve opções para um alvo.
import { Sistema } from './sistema.js';
import { giro, anguloPara } from '../core/contas.js';
/** Degraus de importância: 3 salva a vida, 2 é o que o corpo pede agora, 1 é abrir, pegar e usar, 0 é arrumação da casa. O que não dá para fazer vem sempre depois do que dá. */
const VIDA = new Set(['SoltarSe', 'TratarFerida', 'ApagarFogo', 'RolarNoChao', 'SairDoEsconderijo', 'EntrarVeiculo']), ESCONDE = new Set(['EntrarNoEsconderijo', 'Esconder']); // esconder-se só vem na frente com alguém atrás de mim
const PEDE = { BeberDe: 'sede', BeberItem: 'sede', Encher: 'sede', ComerItem: 'fome', Dormir: 'sono', Descansar: 'sono' };
const RESTO = new Set(['TrocarLampada', 'PegarLuz', 'PorLuz', 'LavarRoupa', 'LavarLouca', 'EstenderRoupa', 'RecolherRoupa', 'Limpar', 'LimparCaixa', 'AbrirCortina', 'FecharCortina', 'Cortina', 'MexerCortina', 'OlharCaixa', 'OlharGas', 'OlharMaquina', 'OlharEspelho', 'OlharCeu', 'VerEtiqueta', 'PegarBotijao', 'PorBotijao', 'TrocarMangueiraGas', 'TrocarDisjuntor', 'VedarGoteira', 'TirarVedacao', 'Dedetizar', 'EscovarDentes', 'ArmarRatoeira', 'SubirAgua', 'Rezar', 'Sentar', 'Arrastar', 'Desmontar', 'Desmanchar', 'Quebrar', 'QuebrarParede', 'AtearFogo', 'DerramarCombustivel', 'BaterPanela', 'CatarPedra', 'Escutar', 'PendurarMosquiteiro', 'RecolherMosquiteiro', 'ConsertarObj', 'VirarAgua', 'UsarBanheiro', 'MexerRegistro', 'MexerDisjuntor', 'MexerGas', 'TrocarTensao', 'Pintar', 'TratarMadeira', 'Experimentar', 'Regar', 'CuidarFiltro', 'Fumar', 'Lavar', 'BaterPorta', 'Chutar', 'VedarFrestas', 'Empilhar', 'Desempilhar', 'MarcarItem', 'ApagarLuz']);
export class Interacoes extends Sistema {
  constructor(sim) { super(sim); this.fontes = []; this.pedeEm = -1; this.pede = new Set(); }
  /** fn(sim, alvo) → lista de { texto, comando, args, prioridade?, motivo? }. alvo: { tipo: 'objeto', obj } | { tipo: 'ser', ser } | { tipo: 'veiculo', veiculo } | { tipo: 'celula', x, z, k } | { tipo: 'item', item, onde } */
  registrar(fn) { this.fontes.push(fn); }
  /** O que o corpo está pedindo, lido no máximo uma vez por segundo. */
  #corpoPede() { const agora = Math.floor(this.sim.segundos || 0); if (agora !== this.pedeEm) { this.pedeEm = agora; let n = []; try { n = this.sim.corpo.niveis() || []; } catch { /* corpo ainda não nasceu */ } this.pede = new Set(n.filter((x) => x.nivel >= 2).map((x) => x.id)); } return this.pede; }
  /** Tem alguém me caçando ali perto? Lido no máximo uma vez por segundo. */
  #cacado() { const agora = Math.floor(this.sim.segundos || 0); if (agora !== this.cacaEm) { this.cacaEm = agora; const j = this.sim.jogador; this.caca = (this.sim.serenados?.lista || []).some((s) => s.vivo && (s.estado === 'perseguindo' || s.estado === 'atacando') && Math.hypot(s.x - j.x, s.z - j.z) < 26); } return this.caca; }
  degrau(o) { return VIDA.has(o.comando) || (ESCONDE.has(o.comando) && this.#cacado()) ? 3 : ESCONDE.has(o.comando) ? 0 : PEDE[o.comando] && this.#corpoPede().has(PEDE[o.comando]) ? 2 : RESTO.has(o.comando) ? 0 : 1; }
  /** Todas as opções, da mais importante para a menos: primeiro o que dá, depois o degrau, depois a prioridade. Opção impossível vem com motivo em texto, no fim. */
  opcoes(alvo) { const l = []; for (const f of this.fontes) for (const o of f(this.sim, alvo) || []) { const q = { prioridade: 0, ...o, motivo: o.motivo ?? this.sim.comandos.motivo(o.comando, o.args) }; q.degrau = o.degrau ?? this.degrau(q); /* quem oferece pode dizer: apagar a fogueira do acampamento não é urgência */ l.push(q); } return l.sort((a, b) => !!a.motivo - !!b.motivo || b.degrau - a.degrau || b.prioridade - a.prioridade); }
  /** Alvo mais natural perto do jogador: perto, na direção em que ele olha, e com algo que preste para fazer. O que só tem arrumação, ou nada possível, perde a vez. */
  alvoPerto(raio = 1.7) {
    const j = this.sim.jogador, m = this.sim.mundo; let melhor = null, nota = Infinity;
    /* o que está do outro lado de uma parede só ganha se não houver nada do meu lado */
    const atras = (o, x, z) => { const ms = this.sim.dados.moveis[o.tipo]?.marcas || []; if (ms.includes('porta') || ms.includes('janela') || m.comodo(j.x, j.z, j.k) === m.comodo(x, z, o.k)) return false; const a = m.alturaSuave(j.x, j.z, j.k), b = m.alturaSuave(x, z, o.k); return Number.isFinite(a) && Number.isFinite(b) && !m.ve(j.x, j.z, a + 1.5, x, z, b + 1.1); };
    const testar = (alvo, x, z) => { const d = Math.hypot(x - j.x, z - j.z); if (d > raio + 0.6) return; const n = d + Math.abs(giro(j.ang, anguloPara(x - j.x, z - j.z))) * 0.55; if (n - 0.9 >= nota) return; const o = this.opcoes(alvo)[0]; if (!o) return; let v = n + (o.motivo ? 10 : [1.3, 0, -0.45, -0.9][o.degrau]); if (v < nota && alvo.obj && atras(alvo.obj, x, z)) v += 4; if (v < nota) { nota = v; melhor = { ...alvo, px: x, pz: z }; } };
    for (const o of m.objetosPerto(j.x, j.z, raio, j.k)) { const c = m.centro(o); testar({ tipo: 'objeto', obj: o }, c.x, c.z); }
    for (const s of this.sim.seresPerto(j.x, j.z, raio + 0.5)) if (s !== j && s.k === j.k) testar({ tipo: 'ser', ser: s }, s.x, s.z);
    for (const v of this.sim.veiculos.lista) if (Math.hypot(v.x - j.x, v.z - j.z) < 5) { const p = this.sim.veiculos.pontoPerto(v, j.x, j.z); testar({ tipo: 'veiculo', veiculo: v }, p.x, p.z); }
    if (j.k === 0) for (const v of this.sim.avioes?.lista || []) if (Math.abs(v.x - j.x) < 12 && Math.abs(v.z - j.z) < 12) { const p = this.sim.avioes.pontoPerto(v, j.x, j.z); testar({ tipo: 'aviao', aviao: v }, p.x, p.z); }
    return melhor;
  }
}
