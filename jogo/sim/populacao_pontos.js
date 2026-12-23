// Os pontos que o mapa marcou para a pessoa achar: lugar com história (descoberta), bolsão de neblina que não sai (nevoa) e casa marcada com gente presa (ninho preso).
import { t, temTexto } from '../core/texto.js';
import { TAM } from '../world/tabelas.js';
import { lembrar } from '../actors/serenado_sentidos.js';
import { agitar, despertar } from '../actors/serenado_mente.js';

/** Cena pequena de beira de rua: vira só um pensamento. As outras ganham nome no mapa da pessoa. */
const SO_FRASE = new Set(['fuga', 'cruz_na_estrada', 'fogueira', 'sacos', 'pilha', 'compras', 'cadeira', 'ultimo_abrigo', 'covas', 'parque', 'ninho_seco', 'socorro']);
const MAX = 600;
export class Pontos {
  constructor(pop) { this.pop = pop; this.sim = pop.sim; this.ditos = new Set(); this.t = 1.3; this.dentro = false; }
  get P() { return this.pop.B.pontos; }
  passo(dt) {
    if ((this.t -= dt) > 0) return; this.t = this.P.a_cada_s; const { sim } = this, j = sim.jogador; if (!j.vivo || j.dormindo || sim.velocidade > 5) return;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { if ((dx || dz) && Math.floor((j.x + dx * 24) / TAM) === Math.floor(j.x / TAM) && Math.floor((j.z + dz * 24) / TAM) === Math.floor(j.z / TAM)) continue; const s = sim.mundo.setor(j.x + dx * 24, j.z + dz * 24); if (s?.pontos) for (const p of s.pontos) if (p.tipo === 'descoberta') this.#descobrir(p, j); else if (p.tipo === 'ninho' && p.preso) this.#presos(p, j); }
    const n = sim.clima.nevoaEm(j.x, j.z, j.k); if (n > 0.3 && !this.dentro) { this.dentro = true; sim.serenados.dizer('ameaca.nevoa', 'medo', 1500); } else if (n < 0.12) this.dentro = false;
  }
  #novo(p) { const id = `d_${Math.round(p.x)}_${Math.round(p.z)}_${p.k || 0}`; return this.ditos.has(id) ? null : id; }
  #marcar(id) { this.ditos.add(id); if (this.ditos.size > MAX) this.ditos.delete(this.ditos.values().next().value); }
  #descobrir(p, j) {
    const { sim, P } = this, cena = p.cena || (p.textoId === 'cena.lencol_socorro' ? 'socorro' : null), d = Math.hypot(p.x + 0.5 - j.x, p.z + 0.5 - j.z), k = p.k || 0; if (d > (SO_FRASE.has(cena) ? P.ve_pequena_m : P.ve_m)) return; const id = this.#novo(p); if (!id) return;
    if (d > 4) { const y = sim.mundo.altura(p.x, p.z, k); if (Math.abs((Number.isNaN(y) ? j.y : y) - j.y) > 9 || sim.energia.claridade(p.x, p.z, k) < P.claridade || !sim.mundo.ve(j.x, j.z, j.y + 1.6, p.x + 0.5, p.z + 0.5, (Number.isNaN(y) ? j.y : y) + 1.5)) return; } else if (Math.abs(k - j.k) > 1) return;
    const chave = cena ? `ameaca.cena.${cena}` : p.textoId; if (!chave || !temTexto(chave)) { this.#marcar(id); return; } if (sim.serenados.resumo.cacando) return; // correndo, ninguém repara em lugar
    this.#marcar(id); sim.eventos.emitir('frase', { texto: t(chave), tom: 'mundo' }); if (SO_FRASE.has(cena)) return;
    const nome = p.nome ? (temTexto(p.nome) ? t(p.nome) : String(p.nome)) : temTexto(`ameaca.lugar.${cena}`) ? t(`ameaca.lugar.${cena}`) : null; if (!nome) return;
    const nova = !sim.mapa.fichas?.has(id); sim.mapa.conhecer({ id, nome, tipo: 'marco', x: Math.round(p.x), z: Math.round(p.z), k, via: 'esteve' }); if (nova) { sim.eventos.emitir('aviso', { texto: t('ameaca.no_mapa', { nome }), tipo: 'neutro' }); sim.cronica.registrar(t('ameaca.achou', { nome }), 0.12); sim.mente.aliviar({ tedio: 0.12 }); }
  }
  /** Casa com X na porta: quem ficou lá dentro ouve a pessoa chegar e bate, uma vez só. */
  #presos(p, j) {
    const { sim, P } = this, k = p.k || 0; if (j.k !== k || Math.hypot(p.x - j.x, p.z - j.z) > P.preso_ouve_m) return; const id = this.#novo(p); if (!id) return; const l = sim.serenados.perto(p.x, p.z, 7, k).filter((s) => s.preso); if (!l.length || sim.mundo.comodo(j.x, j.z, j.k) === sim.mundo.comodo(p.x, p.z, k)) return;
    this.#marcar(id); for (const s of l) { agitar(sim.serenados, s, 1); lembrar(sim.serenados, s, j.x, j.z, j.k, 0.8, 'som:passo'); if (s.estado === 'dormente') despertar(sim.serenados, s, 'som'); } sim.serenados.dizer('ameaca.presos', 'medo', 60);
  }
  salvar() { return [...this.ditos]; }
  carregar(d) { this.ditos = new Set((Array.isArray(d) ? d : []).filter((v) => typeof v === 'string' && v.length < 40).slice(0, MAX)); }
}
