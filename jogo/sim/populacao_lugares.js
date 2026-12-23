// Onde um infectado cabe dentro de um bloco carregado: rua, casa, subsolo, laje. Nunca à vista do jogador nem dentro de lugar que ele já limpou.
import { TAM, BLOCO, PISOS, DX, DZ } from '../world/tabelas.js';
import { NADA } from '../world/mundo.js';
import { anguloPara } from '../core/contas.js';
import { retaLivre } from '../actors/serenado_rumo.js';
const PESO_PISO = { asfalto: 1, asfalto_velho: 1, calcada: 1, paralelepipedo: 1, pedra_portuguesa: 1, cimento: 0.9, faixa_branca: 0.9, faixa_amarela: 0.9, terra_vermelha: 0.7, terra: 0.7, brita: 0.7, trilho: 0.6, grama: 0.5, grama_seca: 0.45, areia: 0.5, areia_molhada: 0.5, mato_alto: 0.35, lama: 0.6, lama_mangue: 0.35, agua_rasa: 0.5, agua_funda: 0, nada: 0 };
const PISO_PESO = PISOS.map((n) => PESO_PISO[n] ?? 0.6);
const MAX_PESO = 3.2;
/** Para onde cada cômodo os faz olhar: eles ainda encaram o altar, a televisão, o balcão. */
const FOCO = { igreja: ['altar', 'oratorio'], sala_aula: ['quadro_negro'], creche: ['quadro_negro'], sala: ['televisao', 'rack_tv'], quarto: ['televisao'], bar: ['balcao', 'televisao'], mercado: ['caixa_registradora'], padaria: ['balcao', 'expositor_pao'], farmacia: ['balcao'], loja: ['caixa_registradora', 'balcao'], recepcao: ['balcao', 'escrivaninha'], sala_espera: ['televisao', 'balcao'], enfermaria: ['maca'], cirurgia: ['maca'], plenario: ['bancada', 'mesa'], estacao: ['placa_onibus'], delegacia: ['escrivaninha'], restaurante: ['balcao'] };

export class Lugares {
  constructor(pop) { this.pop = pop; this.sim = pop.sim; this.B = pop.B; }
  /** Está fora da vista do jogador? Longe, ou perto mas com parede no meio. */
  escondido(x, z, k) { const j = this.sim.jogador, P = this.B.populacao; if (!j.vivo) return true; const d = Math.hypot(x - j.x, z - j.z); if (d >= P.nasce_longe_m * 1.6) return true; const m = this.sim.mundo, y = m.altura(x, z, k); const ve = m.ve(j.x, j.z, j.y + 1.55, x, z, y + 1.4) || m.ve(j.x, j.z, j.y + 1.55, x, z, y + 0.3); return !ve && d >= P.escondido_m; }
  /** Quanto este ponto atrai (0 = não cabe). */
  peso(x, z, k, so) {
    const m = this.sim.mundo, s = m.setor(x, z), c = s?.camadas[k]; if (!c) return 0; const i = (z - s.z0) * TAM + x - s.x0; if (Number.isNaN(c.altura[i]) || s.solido[k][i]) return 0; const P = this.B.populacao, com = c.comodo[i]; if (!com) { if (k > 0) return P.laje; return k < 0 ? P.subsolo * 0.6 : PISO_PESO[c.piso[i]]; }
    const q = s.comodos[com], pr = s.predios[q?.predio]; return P.dentro * (P.lugares[pr?.tipo] ?? 0.7) * (k < 0 ? P.subsolo : 1) * (q.tipo === 'escada' || q.tipo === 'corredor' ? 1.2 : 1);
  }
  /** Pilotis, marquise, passarela ou copa de árvore: no Planalto, quem sobrou de pé foi parar ali. */
  sombra(x, z) { const m = this.sim.mundo; if (m.coberto(x, z, 0)) return true; const f = this.sim.dados.moveis; for (const o of m.objetosPerto(x + 0.5, z + 0.5, 2.6, 0)) if (f[o.tipo].marcas?.includes('arvore')) return true; return false; }
  /** Lugar sorteado no bloco. onde: 'qualquer' | 'fora' (ao ar livre: é por onde chega quem migrou). Devolve { x, z, k } em metros ou null. */
  achar(bx, bz, so, onde = 'qualquer', tentativas = 46) {
    const m = this.sim.mundo, x0 = bx * BLOCO, z0 = bz * BLOCO, s = m.setor(x0, z0); if (!s) return null; const livre = this.pop.abrigo, P = this.B.populacao, raio = P.inicio_livre_m, seca = this.sim.clima.macro(x0) === 'planalto';
    for (let n = 0; n < tentativas; n++) {
      const x = x0 + so.inteiro(0, BLOCO - 1), z = z0 + so.inteiro(0, BLOCO - 1); let k = 0; if (onde !== 'fora' && s.ks.length > 1 && so.chance(0.45)) k = so.um(s.ks); let p = this.peso(x, z, k, so); if (p <= 0) continue; if (seca && k === 0 && !m.comodo(x, z, 0)) p *= this.sombra(x, z) ? P.sombra : P.sol; if (so.n() * MAX_PESO > p) continue; if (onde === 'fora' && m.coberto(x, z, k)) continue;
      if (livre && (Math.hypot(x - livre.x, z - livre.z) < raio || (livre.predio && m.predio(x, z, k)?.id === livre.predio))) continue; if (!this.escondido(x + 0.5, z + 0.5, k)) continue; return { x: x + so.entre(0.25, 0.75), z: z + so.entre(0.25, 0.75), k };
    }
    return null;
  }
  /** Um lugar a poucos passos de outro (gente que morreu junta). */
  aoLado(l, so) { const m = this.sim.mundo, casa = this.pop.abrigo, raio = this.B.populacao.inicio_livre_m; for (let n = 0; n < 8; n++) { const a = so.n() * Math.PI * 2, d = so.entre(0.8, 4.5), x = l.x + Math.sin(a) * d, z = l.z + Math.cos(a) * d; if (m.pronto(x, z) && !(casa && Math.hypot(x - casa.x, z - casa.z) < raio) && retaLivre(m, l, x, z) && !m.solido(Math.floor(x), Math.floor(z), l.k) && this.escondido(x, z, l.k)) return { x, z, k: m.camadaPerto(Math.floor(x), Math.floor(z), m.altura(l.x, l.z, l.k)) }; } return null; }
  /** Melhor canto do bloco para um ninho: o ponto que o mapa marcou, ou o cômodo mais escuro e molhado. */
  cantoDeNinho(bx, bz, so) {
    const m = this.sim.mundo, s = m.setor(bx * BLOCO, bz * BLOCO); if (!s) return null; const dentro = (x, z) => Math.floor(x / BLOCO) === bx && Math.floor(z / BLOCO) === bz; for (const p of s.pontos) if (p.tipo === 'ninho' && !p.preso && dentro(p.x, p.z)) return { x: p.x + 0.5, z: p.z + 0.5, k: p.k || 0, marcado: true, seres: Number(p.quantos ?? p.tam ?? p.forca) || 0 };
    let melhor = null, nota = 0; const V = { tunel: 3, bueiro: 4, casa_maquinas: 2.5, garagem: 1.6, necroterio: 3, deposito: 1.3, banheiro: 1.2, galpao: 1.1, frigorifico: 1.8, estacao: 1.5 }; for (const c of s.comodos) { if (!c || c.area < 6 || !dentro((c.x0 + c.x1) / 2, (c.z0 + c.z1) / 2)) continue; const v = (V[c.tipo] || 0.2) * (c.k < 0 ? 2.5 : 1) * so.entre(0.7, 1.3); if (v > nota && v > 0.9) { nota = v; melhor = c; } }
    if (!melhor) return null; for (let n = 0; n < 20; n++) { const x = so.inteiro(melhor.x0, melhor.x1 - 1), z = so.inteiro(melhor.z0, melhor.z1 - 1); if (!m.solido(x, z, melhor.k) && !Number.isNaN(m.altura(x, z, melhor.k))) return { x: x + 0.5, z: z + 0.5, k: melhor.k }; } return null;
  }
  /** Vira o corpo para o que ele encarava em vida, se houver no cômodo. */
  encarar(l, so) { const m = this.sim.mundo, c = m.comodo(l.x, l.z, l.k); let tipos = FOCO[c?.tipo], raio = 7; if (!c) { tipos = ['placa_onibus', 'porta_vidro']; raio = 4; } if (!tipos || !so.chance(0.6)) return null; for (const o of m.objetosPerto(l.x, l.z, raio, l.k)) if (tipos.includes(o.tipo) && (!c || m.comodo(o.x, o.z, o.k) === c)) { const p = m.centro(o); if (Math.hypot(p.x - l.x, p.z - l.z) > 0.6) return anguloPara(p.x - l.x, p.z - l.z); } return null; }
}
export { DX, DZ, NADA };
