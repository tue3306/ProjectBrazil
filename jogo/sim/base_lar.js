// O lugar que a pessoa chama de seu: várias casas ao mesmo tempo, o que há em cada uma, quem dorme lá, e o quanto está fechado.
import { t } from '../core/texto.js';
import { limitar } from '../core/contas.js';
import { TAM } from '../world/tabelas.js';
import { movel, marca, frase, aviso, registrar, distJogador, casas, chave, DX, DZ, PAREDES, PAREDE, NADA } from './base_util.js';

const AGUA = new Set(['reservatorio', 'coletor']);
export class Lar {
  constructor(dono) { this.dono = dono; this.sim = dono.sim; /** [{ id, nome, predio, x, z, k, x0, z0, x1, z1, desde, visto }] */ this.lista = []; this.n = 0; this.dentroDe = null; this.saiu = {}; }
  get B() { return this.sim.dados['balance/base'].lar; }

  // ---- declarar --------------------------------------------------------------------------------------------------------
  /** A base deste ponto. Quintais e acampamentos podem se encostar: dentro de um prédio vale o prédio; na rua, o acampamento, e depois a casa mais perto. */
  em(x, z, k = 0) {
    const m = this.sim.mundo, p = m.predio(x, z, k)?.id ?? null; let perto = null, nota = Infinity; for (const b of this.lista) {
      if (!(x >= b.x0 - 0.01 && x < b.x1 && z >= b.z0 - 0.01 && z < b.z1)) continue; if (p && b.predio === p) return b; const f = this.B.quintal_m; const d = b.predio ? 50 + Math.hypot(Math.max(0, b.x0 + f - x, x - b.x1 + f), Math.max(0, b.z0 + f - z, z - b.z1 + f)) : Math.hypot(x - b.x - 0.5, z - b.z - 0.5); if (d < nota) { nota = d; perto = b; }
    } return p && m.comodo(x, z, k) ? null : perto;
  }
  /** Outro acampamento já ocupa este chão? Quintal de casa minha não impede: pode-se morar na casa e ter um acampamento atrás. */
  acampado(x, z) { const r = this.B.acampamento_m; return this.lista.some((b) => !b.predio && Math.max(Math.abs(b.x + 0.5 - x), Math.abs(b.z + 0.5 - z)) <= r); }
  area(x, z, k) { const p = this.sim.mundo.predio(x, z, k), f = this.B.quintal_m; if (p) return { predio: p.id, x0: p.x0 - f, z0: p.z0 - f, x1: p.x1 + f, z1: p.z1 + f }; const r = this.B.acampamento_m; return { predio: null, x0: Math.floor(x) - r, z0: Math.floor(z) - r, x1: Math.floor(x) + r + 1, z1: Math.floor(z) + r + 1 }; }
  motivo({ x, z, k }) {
    const { sim } = this, m = sim.mundo; if (!Number.isFinite(x) || !Number.isFinite(z) || Number.isNaN(m.altura(x, z, k ?? 0))) return t('base.motivo.lugar'); if (distJogador(sim, x + 0.5, z + 0.5) > 5) return t('motivo.longe'); const a = this.area(x, z, k ?? 0); if (a.predio ? this.lista.some((b) => b.predio === a.predio) : this.acampado(Math.floor(x) + 0.5, Math.floor(z) + 0.5)) return t('base.motivo.ja_e_sua'); for (const s of sim.serenados.lista) if (s.vivo && s.x >= a.x0 && s.x < a.x1 && s.z >= a.z0 && s.z < a.z1 && m.predio(s.x, s.z, s.k)?.id === a.predio && a.predio) return t('base.motivo.tem_dono_morto'); return null;
  }
  nomeLivre(nome) { let n = nome, i = 2; while (this.lista.some((b) => b.nome === n)) n = `${nome} ${i++}`; return n; }
  declarar({ x, z, k = 0, nome }) {
    const { sim } = this, a = this.area(x, z, k), p = sim.mundo.predio(x, z, k); const b = { id: `b${++this.n}`, nome: (typeof nome === 'string' && nome.trim().slice(0, 40)) || this.nomeLivre(p?.nome || t('base.lar.acampamento')), x: Math.floor(x), z: Math.floor(z), k, desde: Math.floor(sim.tempo.minutos), ...a, visto: null }; this.lista.push(b); this.dentroDe = b.id; this.olhar(b); aviso(sim, 'base.lar.agora', { nome: b.nome }, 'bom'); sim.cronica.registrar(t('base.cronica.lar', { nome: b.nome }), 0.6); if (sim.comandos.lista.has('Anotar')) sim.comandos.executar('Anotar', { texto: t('base.lar.nota', { nome: b.nome }), x: b.x, z: b.z, k: b.k }); sim.eventos.emitir('base:nova', { base: b }); return { base: b };
  }

  // ---- o que há -----------------------------------------------------------------------------------------------------------
  perto(b) { const s = this.sim.mundo.setores; for (let z = Math.floor(b.z0 / TAM); z <= Math.floor((b.z1 - 0.01) / TAM); z++) for (let x = Math.floor(b.x0 / TAM); x <= Math.floor((b.x1 - 0.01) / TAM); x++) if (!s.has(x * 1000 + z)) return false; return true; }
  /** Conta o que está guardado e atualiza a lembrança desta casa. */
  olhar(b) {
    const { sim } = this, m = sim.mundo, d = sim.dados.itens; const e = { kcal: 0, agua: 0, remedio: 0, municao: 0, material: 0, itens: 0 }; const soma = (l) => { for (const i of l) { const D = d[i.tipo]; if (!D) continue; const q = i.qtd ?? 1; e.itens += q; if (D.kcal > 0 && !D.etiquetas.includes('toxico_cru') && sim.itens.frescor(i) > 0.15) e.kcal += D.kcal * q; if (i.liquido?.tipo === 'agua') e.agua += i.liquido.litros; if (D.etiquetas.includes('remedio') || D.etiquetas.includes('curativo')) e.remedio += q; if (D.etiquetas.includes('municao')) e.municao += q; if (D.etiquetas.includes('material')) e.material += q; if (i.itens) soma(i.itens); } };
    let camas = 0, horta = 0, defesas = 0, luz = 0; for (const o of m.objetosPerto((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, Math.hypot(b.x1 - b.x0, b.z1 - b.z0) / 2)) { if (o.x < b.x0 || o.x >= b.x1 || o.z < b.z0 || o.z >= b.z1 || (this.lista.length > 1 && this.em(o.x + 0.5, o.z + 0.5, o.k) !== b)) continue; const M = movel(sim, o), q = M.marcas || []; if (o.itens && (o.revistado || o.guardado)) soma(o.itens); if (o.item) soma([o.item]); if (q.some((x) => AGUA.has(x))) e.agua += sim.agua.litros?.(o) || 0; if (q.includes('dormir') || q.includes('cama')) camas++; if (o.planta && !o.planta.morta) horta++; if (o.minha && (q.includes('armadilha') || q.includes('alarme') || q.includes('estacas') || q.includes('barricada') || o.tipo === 'torreta')) defesas++; if (q.includes('eletrico') && sim.energia.funcionando(o) > 0.4) luz++; }
    const moradores = sim.npcs.lista.filter((s) => s.vivo && s.x >= b.x0 && s.x < b.x1 && s.z >= b.z0 && s.z < b.z1 && this.nosso(s) && (this.lista.length < 2 || this.em(s.x, s.z, s.k) === b)).map((s) => s.apelido || s.nome); const seg = this.seguranca(b.x, b.z, b.k); b.visto = { em: Math.floor(sim.tempo.minutos), kcal: Math.round(e.kcal), agua: casas(e.agua), remedio: e.remedio, municao: e.municao, material: e.material, itens: e.itens, camas, horta, defesas, luz: luz > 0, moradores, nota: casas(seg.nota), frases: seg.frases.slice(0, 6) }; return b.visto;
  }
  nosso(s) { return !!(s.segue || s.morador || s.tarefa); }
  /** Para as telas: [{ id, nome, x, z, k, aqui, desde (dia), estoque: { kcal, agua, dias, frase }, moradores: [nome], camas, defesa: { nota, frase }, visto (minuto) }] */
  quadro() { const { sim } = this, j = sim.jogador; return this.lista.map((b) => { const v = b.visto || {}, bocas = 1 + (v.moradores?.length || 0), dias = (v.kcal || 0) / (this.B.kcal_dia * bocas); return { id: b.id, nome: b.nome, x: b.x, z: b.z, k: b.k, aqui: this.em(j.x, j.z, j.k) === b, acampamento: !b.predio, frases: v.frases || [], defesas: v.defesas || 0, desde: Math.floor(b.desde / 1440) + 1, estoque: { kcal: v.kcal || 0, agua: v.agua || 0, remedio: v.remedio || 0, municao: v.municao || 0, material: v.material || 0, dias: casas(dias), frase: t(dias < 0.5 ? 'base.lar.vazia' : dias < 3 ? 'base.lar.pouca' : dias < 10 ? 'base.lar.alguma' : 'base.lar.farta', { n: Math.max(1, Math.round(dias)) }) }, moradores: v.moradores || [], camas: v.camas || 0, horta: v.horta || 0, luz: !!v.luz, defesa: { nota: v.nota || 0, frase: t((v.nota || 0) > 0.75 ? 'base.lar.fechada' : (v.nota || 0) > 0.45 ? 'base.lar.meia' : 'base.lar.aberta') }, visto: v.em ?? null }; }); }

  // ---- quão fechado ------------------------------------------------------------------------------------------------------------
  /** { nota 0..1, aberturas, frases } */
  seguranca(x, z, k) {
    const { sim } = this, m = sim.mundo, S = sim.dados['balance/base'].seguranca; const p = m.predio(x, z, k); if (!p) return { nota: 0.05, aberturas: 0, frases: [t('base.seguro.rua')] }; const s = m.setores.get(p.setor); let risco = 0, aberturas = 0; const conta = { aberta: 0, porta_fraca: 0, vidro: 0, sem_porta: 0, rombo: 0, podre: 0 }; let alarme = false;
    for (const c of s?.comodos || []) {
      if (!c || c.predio !== p.i || c.k < 0) continue; const alto = c.k > 0; for (let b = c.z0; b < c.z1; b++) for (let a = c.x0; a < c.x1; a++) {
        if (m.comodo(a, b, c.k) !== c) continue; const h = m.altura(a, b, c.k); for (let l = 0; l < 4; l++) {
          const xn = a + DX[l], zn = b + DZ[l], kn = m.camadaPerto(xn, zn, h); if (kn === NADA || m.predio(xn, zn, kn) === p) continue; const T = m.parede(a, b, c.k, l) || m.parede(xn, zn, kn, (l + 2) % 4), nome = PAREDES[T].nome; if (alto && !PAREDES[T].anda) continue; const peso = alto ? S.alto : 1;
          if (T === PAREDE.nada || nome === 'vao') { if (c.tipo === 'varanda') continue; conta.sem_porta++; aberturas++; risco += S.sem_porta * peso; } else if (nome === 'quebrada') { conta.rombo++; aberturas++; risco += S.rombo * peso; }
          else if (nome === 'porta' || nome === 'portao' || nome === 'janela') { const o = m.abertura(a, b, c.k, l); if (!o) { conta.sem_porta++; risco += S.sem_porta * peso; aberturas++; continue; } aberturas++; if (o.sino || o.latas) alarme = true; const r = this.dono.dano.resistencia(o); if ((o.quebrada || o.aberta) && !o.tabuas && !o.chapa) { conta.aberta++; risco += (nome === 'janela' ? S.janela_aberta : S.sem_porta) * peso; continue; } if (o.pregado?.cond < 0.35 || o.feito?.cond < 0.35) conta.podre++; const boa = limitar(r.vida / S.vida_boa, 0, 1); risco += (nome === 'janela' ? S.janela_vidro : S.porta_fraca) * (1 - boa) * peso; if (boa < 0.4) conta[nome === 'janela' ? 'vidro' : 'porta_fraca']++; }
        }
      }
    }
    const frases = []; const diz = (c, n) => { if (n) frases.push(t(`base.seguro.${c}${n > 1 ? '_n' : ''}`, { n })); }; diz('rombo', conta.rombo); diz('sem_porta', conta.sem_porta); diz('aberta', conta.aberta); diz('porta_fraca', conta.porta_fraca); diz('vidro', conta.vidro); diz('podre', conta.podre); if (!frases.length) frases.push(t('base.seguro.boa')); if (alarme) { risco -= S.alarme; frases.push(t('base.seguro.alarme')); } return { nota: limitar(1 - risco, 0, 1), aberturas, frases };
  }
  /** O cuidado que alguém teve com este cômodo: tapete, quadro, parede pintada, planta. 0 a 1. */
  capricho(c) { if (!c) return 0; const m = this.sim.mundo, D = this.sim.dados.construcoes, vistos = new Set(); const cor = new Map(); let v = 0, n = 0; for (let b = c.z0; b < c.z1; b++) for (let a = c.x0; a < c.x1; a++) { if (m.comodo(a, b, c.k) !== c) continue; n++; const p = this.dono.obras.pinturas.get(chave(a, b, c.k)); if (p) cor.set(p.receita, (cor.get(p.receita) || 0) + 1); for (const o of m.objetosEm(a, b, c.k)) { if (o.quebrada) continue; if (o.pintura && !vistos.has('pintura')) { vistos.add('pintura'); v += this.sim.dados['balance/base'].pintura.movel_humor; } const h = D[o.feito?.receita]?.humor; if (h > 0 && !vistos.has(o.tipo)) { vistos.add(o.tipo); v += h; } } } for (const [id, q] of cor) v += (D[id]?.faz.humor || 0) * Math.min(1, q / Math.max(1, n * this.B.pintado)); return limitar(v * this.B.capricho, 0, 1); }

  minuto(m) {
    const { sim } = this, j = sim.jogador; if (!this.lista.length) return; if (m % this.B.olha_min === 0) for (const b of this.lista) if (this.perto(b)) this.olhar(b); const b = this.em(j.x, j.z, j.k), id = b?.id ?? null; if (id === this.dentroDe) return; if (this.dentroDe) this.saiu[this.dentroDe] = m; this.dentroDe = id; if (!b) return; const fora = m - (this.saiu[id] ?? m); if (fora > this.B.saudade_min) { frase(sim, fora > 1440 ? 'base.lar.voltou_dias' : 'base.lar.voltou', { nome: b.nome }); sim.mente.aliviar({ estresse: this.B.alivio, panico: this.B.alivio, motivo: 'casa' }); }
  }
  hora() { const { sim } = this, j = sim.jogador, c = sim.mundo.comodo(j.x, j.z, j.k); if (!c) return; const q = this.capricho(c); if (q > 0.02) sim.mente.aliviar({ tristeza: q * this.B.conforto_h, tedio: q * this.B.conforto_h, motivo: 'casa' }); }
  ligar() {
    const { sim } = this, acha = (id) => this.lista.find((b) => b.id === id); registrar(sim, 'DeclararBase', { validar: (s, a) => this.motivo(a), executar: (s, a) => this.declarar(a) });
    registrar(sim, 'RenomearBase', { validar: (s, { id, nome }) => (!acha(id) || typeof nome !== 'string' || !nome.trim() ? t('base.motivo.nada') : null), executar: (s, { id, nome }) => { acha(id).nome = nome.trim().slice(0, 40); } });
    registrar(sim, 'DeixarBase', { validar: (s, { id }) => (acha(id) ? null : t('base.motivo.nada')), executar: (s, { id }) => { const b = acha(id); this.lista = this.lista.filter((q) => q !== b); if (this.dentroDe === id) this.dentroDe = null; frase(s, 'base.lar.deixou', { nome: b.nome }); s.eventos.emitir('base:deixou', { base: b }); } });
  }
  /** Na rua, só vira acampamento onde já há alguma coisa de quem vai ficar: barraca, fogueira, cama, obra minha. */
  temRastro(x, z, k) { const r = this.B.acampamento_m; for (const o of this.sim.mundo.objetosPerto(x + 0.5, z + 0.5, r, k)) if (o.minha || o.feito || o.tipo === 'fogueira' || marca(this.sim, o, 'dormir') || marca(this.sim, o, 'cama')) return true; return false; }
  opcoes(a, l) { if (!Number.isInteger(a.x) || !Number.isInteger(a.z)) return; const dentro = !!this.sim.mundo.comodo(a.x, a.z, a.k); if (!dentro && (this.acampado(a.x + 0.5, a.z + 0.5) || !this.temRastro(a.x, a.z, a.k))) return; if (dentro && this.em(a.x + 0.5, a.z + 0.5, a.k)) return; if (!this.motivo(a)) l.push({ texto: t(dentro ? 'base.op.declarar' : 'base.op.acampar'), comando: 'DeclararBase', args: { x: a.x, z: a.z, k: a.k }, prioridade: -6 }); }
  salvar() { return { lista: this.lista, n: this.n, dentroDe: this.dentroDe, saiu: this.saiu }; }
  carregar(d) { this.lista = (Array.isArray(d?.lista) ? d.lista : []).filter((b) => b && b.id && Number.isFinite(b.x0) && Number.isFinite(b.x1)); this.n = Number.isInteger(d?.n) ? d.n : this.lista.length; this.dentroDe = d?.dentroDe ?? null; this.saiu = d?.saiu && typeof d.saiu === 'object' ? d.saiu : {}; }
}
export { marca };
