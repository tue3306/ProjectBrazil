// O começo: a casa é da pessoa, a porta amanhece trancada, o celular está no bolso e a mochila de saída ao pé da cama.
import { Sistema } from './sistema.js';
import { t, frases } from '../core/texto.js';
import { DX, DZ, PAREDES } from '../world/tabelas.js';
export class Inicio extends Sistema {
  constructor(sim) { super(sim); this.b = sim.dados['balance/inicio']; this.casa = null; this.kit = null; }
  ligar() {
    this.sim.eventos.em('jogador:nasceu', () => { if (!this.sim.carregando && (this.sim.opcoes.modo ?? 'vida') === 'vida') this.#nasceu(); });
    this.sim.comandos.registrar('MudarJeito', { validar: (_, a) => (this.b.jeitos[a?.jeito] ? null : t('inicio.motivo.jeito')), executar: (s, { jeito }) => { const o = s.dados.opcoes.predefinicoes[this.b.jeitos[jeito]].opcoes; for (const k in o) if (!this.b.jeito_fica.includes(k)) s.opcoes[k] = o[k]; s.eventos.emitir('jeito', { jeito }); return { jeito }; } });
  }
  /** Qual dos três jeitos este mundo segue, ou null se é outro modo. */
  jeito() { const { opcoes, dados } = this.sim; for (const [j, p] of Object.entries(this.b.jeitos)) { const o = dados.opcoes.predefinicoes[p].opcoes; if (Object.keys(o).every((k) => this.b.jeito_fica.includes(k) || opcoes[k] === undefined || opcoes[k] === o[k])) return j; } return null; }
  #nasceu() {
    const { sim } = this, j = sim.jogador, s = sim.sementes.para('inicio_kit'), p = sim.mundo.predio(j.x, j.z, j.k); if (this.casa) { const f = sim.mapa.fichas.get(this.casa.id); if (f && f.apelido === t('inicio.casa')) f.apelido = t('inicio.casa_de_antes'); } this.casa = null; this.kit = null;
    if (p) this.#fecharCasa(p, j); if (sim.opcoes.celular !== false) { this.#darCelular(s); this.#carregador(p, j); } if (sim.opcoes.mochila !== false) this.#mochila(s, j); sim.eventos.emitir('inicio:pronto', { casa: this.casa, kit: this.kit });
  }
  /** Porta da rua fechada, com a chave no bolso; janela fechada; o lugar já no mapa como casa. */
  #fecharCasa(p, j) {
    const { sim } = this, { mundo } = sim, x = (p.x0 + p.x1) / 2, z = (p.z0 + p.z1) / 2; const f = sim.mapa.conhecer({ id: p.id, tipo: p.tipo, x: Math.round(x), z: Math.round(z), k: j.k, via: 'esteve' }); Object.assign(f, { via: 'esteve', apelido: t('inicio.casa'), seguro: true, perigo: false }); sim.mapa.mudou(); this.casa = { id: p.id, x: j.x, z: j.z, k: j.k };
    const apto = /bloco_superquadra|predio_orla/.test(p.tipo); let chave = null; for (const o of mundo.objetosPerto(apto ? j.x : x, apto ? j.z : z, apto ? 9 : Math.max(p.x1 - p.x0, p.z1 - p.z0) / 2 + 2, apto ? j.k : undefined)) {
      const M = sim.dados.moveis[o.tipo]?.marcas || []; if (o.lado === undefined || o.quebrada || o.tabuas || (!M.includes('porta') && !M.includes('janela'))) continue; const ax = o.x + DX[o.lado], az = o.z + DZ[o.lado], dentro = mundo.predio(o.x, o.z, o.k), fora = mundo.predio(ax, az, o.k); if (dentro?.id !== p.id && fora?.id !== p.id) continue;
      const daRua = apto ? (mundo.comodo(o.x, o.z, o.k)?.tipo === 'corredor') !== (mundo.comodo(ax, az, o.k)?.tipo === 'corredor') : dentro?.id !== fora?.id; if (!daRua) continue; if (!M.includes('porta')) { if (o.aberta) mundo.mudar(o, { aberta: false }); continue; } chave ??= o.chave || `casa_${p.id}`; mundo.mudar(o, { aberta: false, trancada: true, chave });
    }
    if (!chave) return; const I = sim.itens, tem = I.todosDoJogador().find((i) => i.tipo === 'chave' && i.abre === chave); if (tem) tem.deOnde = t('inicio.casa_minuscula'); else I.dar(I.criar('chave', { abre: chave, deOnde: t('inicio.casa_minuscula') }));
  }
  #darCelular(s) { const I = this.sim.itens; for (const q of I.todosDoJogador()) if (q.tipo === 'celular' && !q.lembranca) { I.tirar(q); break; } I.dar(I.criar('celular_bom', { carga: Math.round(s.entre(...this.b.celular.nasce_carga) * 100) / 100, cond: Math.round(s.entre(0.6, 0.85) * 100) / 100, dono: undefined })); }
  /** O carregador ficou em casa, na gaveta mais perto da cama. Sem gaveta, vai no bolso. */
  #carregador(p, j) {
    const { sim } = this, I = sim.itens, i = I.criar('carregador', { cond: 0.6 }); let o = null, perto = 1e9; if (p) for (const q of sim.mundo.objetosPerto(j.x, j.z, 14, j.k)) { if (!GAVETA.test(q.tipo) || !sim.dados.moveis[q.tipo]?.recipiente || sim.mundo.predio(q.x, q.z, q.k)?.id !== p.id || sim.saque.trancado?.(q)) continue; const d = Math.hypot(q.x - j.x, q.z - j.z); if (d < perto) { perto = d; o = q; } }
    if (!o) return void I.dar(i); sim.saque.preparar(o); (o.itens ??= []).push(i); sim.mundo.mudar(o, { itens: o.itens }); this.carregador = o.id; sim.eventos.emitir('frase', { texto: frases('celular.frase.casa')[0] || t('celular.frase.casa'), tom: 'mundo' });
  }
  /** Sorteia a mochila e deixa no chão do quarto, a um passo da pessoa. */
  #mochila(s, j) {
    const { sim } = this, I = sim.itens, M = this.b.mochila, ids = Object.keys(M.kits); let total = 0; for (const id of ids) total += M.kits[id].peso; let r = s.n() * total, id = ids[0]; for (const q of ids) { r -= M.kits[q].peso; if (r <= 0) { id = q; break; } }
    const K = M.kits[id], bolsa = I.criar('mochila', { cond: Math.round(s.entre(0.55, 0.9) * 100) / 100, saida: id, historia: t(`inicio.mochila.${id}`) }), por = (tipo, n) => { const d = sim.dados.itens[tipo], junta = !d.veste && !d.recipiente_l && !d.liquido_l; for (let q = 0; q < (junta ? 1 : n); q++) bolsa.itens.push(I.criar(tipo, { qtd: junta ? n : 1, ...(d.pilhas ? { carga: Math.round(s.entre(0.55, 0.95) * 100) / 100 } : {}), ...(d.golpe ? { cond: Math.round(s.entre(0.6, 0.9) * 100) / 100 } : {}) })); };
    for (const [tipo, n] of K.leva) por(tipo, n); const [sur, q] = s.um(K.surpresa); por(sur, q); let fogo = null; if (s.chance(M.arma_de_fogo)) { const [arma, bala, balas] = s.um(M.fogo); por(arma, 1); por(bala, balas); fogo = arma; }
    const v = this.#aoLado(j), o = v ? I.largar(bolsa, v.x, v.z, j.k) : (I.dar(bolsa), null); this.kit = { id, surpresa: sur, fogo, obj: o?.id ?? null };
  }
  /** Um lugar livre, no mesmo cômodo, a um passo dali. */
  #aoLado(j) { const m = this.sim.mundo, x = Math.floor(j.x), z = Math.floor(j.z), c = m.comodo(x, z, j.k); for (let l = 0; l < 4; l++) { const a = x + DX[l], b = z + DZ[l]; if (PAREDES[m.parede(x, z, j.k, l)].anda && !m.solido(a, b, j.k) && m.comodo(a, b, j.k) === c && Math.abs(m.altura(a, b, j.k) - m.altura(x, z, j.k)) < 0.4) return { x: a + 0.5, z: b + 0.5 }; } return { x: j.x, z: j.z }; }
  salvar() { return { casa: this.casa, kit: this.kit }; }
  carregar(d) { this.casa = d?.casa && d.casa.id ? d.casa : null; this.kit = d?.kit || null; }
}
const GAVETA = /^(criado_mudo|comoda|guarda_roupa|mesa_gaveta|escrivaninha|rack_tv|estante|armario)/;
