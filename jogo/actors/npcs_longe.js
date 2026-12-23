// Gente longe dos olhos: vive por conta de hora em hora, viaja, busca coisa em lugar de verdade e volta (ou não). Entra e sai de cena sem ninguém ver.
import { TAM } from '../world/tabelas.js';
import { limitar } from '../core/contas.js';
import { t } from '../core/texto.js';
import { por } from './npcs_gente.js';
import { horaDe } from './npcs_agir.js';

const TABELAS = { mercadinho: ['mercado', 'bebidas', 'caixa'], distribuidora: ['bebidas', 'galpao'], padaria: ['padaria', 'cozinha'], farmacia: ['farmacia', 'remedios'], posto_saude: ['remedios', 'banheiro'], hospital: ['remedios', 'vestiario'], deposito_construcao: ['ferramentas', 'galpao'], galpao: ['galpao', 'ferramentas'], armazem: ['galpao', 'mercado'], oficina: ['oficina', 'ferramentas'], oficina_moto: ['oficina'], borracharia: ['oficina'], posto_gasolina: ['oficina', 'bebidas'], restaurante: ['cozinha', 'cozinha_seco'], bar: ['bebidas', 'cozinha'], frigorifico: ['acougue', 'vestiario'], escola: ['escola', 'cozinha_seco'], loja: ['guarda_roupa', 'caixa'], ministerio: ['escritorio', 'arquivo'], predio_comercial: ['escritorio', 'arquivo'] };
const PADRAO = ['cozinha_seco', 'guarda_roupa', 'cozinha', 'banheiro', 'criado_mudo'];

export class Longe {
  constructor(npcs) { this.n = npcs; this.sim = npcs.sim; this.relogio = 0; /** predio → dia em que gente nossa raspou, para o que saiu de lá não aparecer duas vezes */ this.raspados = {}; this.perdidos = []; }
  get B() { return this.sim.dados['balance/sociedade']; }
  get C() { return this.B.cena; }
  get r() { return this.n.sorteio; }

  // ---- entrar e sair de cena -----------------------------------------------------------------------------------------------------
  passo(dt) {
    if ((this.relogio -= dt) > 0) return; this.relogio = 0.8; const j = this.sim.jogador; let n = 0;
    for (let i = this.n.lista.length - 1; i >= 0; i--) { const s = this.n.lista[i]; const d = Math.hypot(s.x - j.x, s.z - j.z); if (!this.sim.mundo.pronto(s.x, s.z)) { this.sair(s); continue; } if (d > this.C.sai_m && !(s.segue && !s.morador && !s.tarefa)) this.sair(s); }
    for (const s of this.n.gente.values()) { if (s.ia || !s.vivo || s.viagem) continue; if (Math.abs(s.x - j.x) > this.C.entra_m + 40 || Math.abs(s.z - j.z) > this.C.entra_m + 40) { if (!s.grupo && !s.lar) continue; } if (n < 3 && this.entrar(s)) n++; }
  }
  /** Onde ela estaria a esta hora. null = ainda não dá para pôr em cena. */
  lugarDe(s) {
    const { sim } = this, j = sim.jogador, m = sim.mundo, max = this.C.entra_m; const cabe = (p) => p && m.pronto(p.x, p.z) && Math.hypot(p.x - j.x, p.z - j.z) < max; if (s.papel?.tipo === 'passagem' || s.papel?.tipo === 'espera' || s.papel?.tipo === 'caravana' || s.segue || s.morador || s.solto) { const b = s.morador && s.lar?.x != null ? s.lar : s; return cabe(b) ? this.n.lugares.livrePerto(b.x, b.z, b.k, 60, null, s) : null; }
    if (s.papel?.tipo === 'hostil') { const c = this.n.assalto.caso(s); if (c && cabe(c)) return this.n.lugares.livrePerto(c.x + this.r.entre(-6, 6), c.z + this.r.entre(-6, 6), 0, 60, null, s); }
    const c = this.n.casaDe(s); if (!c) return null; const p = c.porta?.dentro || { x: (c.predio.x0 + c.predio.x1) / 2, z: (c.predio.z0 + c.predio.z1) / 2, k: 0 }; if (!cabe(p)) return null; const q = this.n.agir.rotina(s);
    if (q === 'dormir') { const l = this.n.corpoDe.leito(s); if (l) return { ...l, dorme: true }; } if (q === 'roda' && c.roda) { const l = c.roda.lugares.find((a) => !this.n.lugares.ocupado(a.x, a.z, a.k, s)); if (l) return l; } if (q === 'trabalho') { const l = this.n.lugares.posto(c, s.oficio, s); if (l) return l; } return this.n.lugares.dentroDe(c.predio, null, this.r) || this.n.lugares.livrePerto(p.x, p.z, p.k, 80, null, s);
  }
  entrar(s, lugar = null, { forcar = false } = {}) {
    const p = lugar || this.lugarDe(s); if (!p) return false; const j = this.sim.jogador; if (!forcar && !p.dorme && Math.hypot(p.x - j.x, p.z - j.z) < this.C.esconde_m && this.n.jogadorVe(p.x, p.z, p.k)) return false;
    por(s, this.sim.mundo, p.x, p.z, p.k); s.vel = 0; s.pose = { acao: 'parado', t: 0, dur: 0 }; s.ia = { t: 0, pensar: this.r.entre(0, 0.8) }; s.camada = 1; s.solto = false; s.agarrado = null; this.sim.saude.recalcular?.(s); 
    this.n.lista.push(s); if (s.chaga) { const g = s.chaga; s.chaga = 0; this.n.machucar(s, { tipo: 'corte', gravidade: 0.35 + g * 0.1, seco: true }); } if (p.dorme) { s.dormindo = true; s.ia.meta = 'r_dormir'; s.ia.leito = p.obj || null; if (p.deita) { s.x = s.xa = p.deita.x; s.z = s.za = p.deita.z; s.ang = s.anga = p.deita.ang; } s.pose = { acao: 'dormindo', t: 0, dur: 9999, deitado: true }; } return true;
  }
  sair(s) { const i = this.n.lista.indexOf(s); if (i >= 0) this.n.lista.splice(i, 1); if (this.n.conversar.com(s)) this.n.conversar.fechar(); if (s.dormindo) s.dormindo = this.n.agir.rotina(s) === 'dormir'; if (s.agarrado) for (const q of this.sim.serenados.quemAgarra(s)) this.sim.serenados.soltar(q, 'sumiu'); s.ia = null; s.vel = 0; s.briga = null; if (s.pose) s.pose = { acao: 'parado', t: 0, dur: 0 }; if (s.papel?.tipo === 'sumindo' || (s.papel?.tipo === 'passagem' && s.papel.some)) this.n.tirarDoMundo(s); else if (s.papel?.tipo === 'passagem' && s.papel.casa) s.papel = null; }

  // ---- viagem ------------------------------------------------------------------------------------------------------------------------
  horas(s, dist) { const S = this.B.saquear; return S.minimo_h + (dist / 100) * S.por_100m_h * 2 * (s.vigor < 0.5 ? 1.4 : 1); }
  partir(s, id, alvo = {}) {
    const agora = Math.floor(this.sim.tempo.minutos); if (id === 'cacar') { const a = this.r.entre(0, 6.283), d = this.r.entre(90, 200); alvo = { x: Math.round(s.x + Math.sin(a) * d), z: Math.round(s.z + Math.cos(a) * d) }; } const d = Math.hypot(alvo.x - s.x, alvo.z - s.z); const h = this.horas(s, d) + (id === 'cacar' ? 2.5 : 0) + this.r.entre(0, 1.4); const casa = s.morador && s.lar?.x != null ? s.lar : this.n.base || this.sim.jogador;
    s.viagem = { id, predio: alvo.predio || null, x: alvo.x, z: alvo.z, sai: agora, volta: Math.floor(agora + h * 60), de: { x: Math.round(casa.x), z: Math.round(casa.z), k: casa.k } }; if (!s.tarefa || s.tarefa.id !== id) s.tarefa = { id, em: agora, feito: 0, alvo }; this.n.registrar('saiu', { quem: s.id, tarefa: id, lugar: alvo.predio || null, motivo: 'ordem' });
  }
  /** Ainda à vista: vai andando para lá e some quando ninguém enxerga. */
  aPe(s) { const v = s.viagem, j = this.sim.jogador; if (!v) { s.tarefa = null; return; } const d = Math.hypot(s.x - j.x, s.z - j.z); if (d > 16 && !this.n.jogadorVe(s.x, s.z, s.k) || s.ia.t > 45 && !this.n.jogadorVe(s.x, s.z, s.k)) { this.sair(s); return; } const p = s.papel; this.n.papeis.passagem(s, 0, { tipo: 'passagem', x: v.x, z: v.z, falhas: 0 }, s.ia); if (s.papel !== p) s.papel = p; }
  minuto(m) { for (const s of this.n.gente.values()) if (s.viagem && s.vivo && m >= s.viagem.volta) { if (s.ia) this.sair(s); this.voltar(s); } }
  /** Sorte e jeito decidem: volta com coisa, volta ferido, volta escondendo a mordida, foge com o que achou, não volta. */
  voltar(s) {
    const { sim } = this, v = s.viagem, S = this.B.saquear, r = this.r; s.viagem = null; const furt = (s.habilidades.furtividade || 0) / 10, luta = Math.max(s.habilidades.corte || 0, s.habilidades.contusao || 0, s.habilidades.perfuracao || 0) / 10; const h = Math.floor(v.sai / 60) % 24, noite = h >= 18 || h < 5; if (v.id !== 'casa') {
      const risco = limitar(((sim.populacao.perigo?.(v.x, v.z) ?? 0.3) * 0.8 + 0.12) * S.perigo * 2 * (noite ? 1.4 : 1) * (1 - (furt * 0.6 + luta * 0.3) * S.habilidade * 1.5) * (s.maos.dir ? 0.85 : 1.1) * (0.7 + (1 - s.vigor) * 0.8), 0.01, 0.7);
      if (r.chance(risco)) { const q = r.n(); if (q < S.morre) { this.#naoVolta(s, v); return; } if (q < S.morre + S.mordido) { this.n.vida.morder(s); s.chaga = 1; } else s.chaga = r.inteiro(1, 3); s.estresse = limitar(s.estresse + 0.25, 0, 1); }
      const itens = v.id === 'cacar' ? this.#caca(s) : this.#achar(s, v); s.trouxe = itens.length; s.bolsos.itens.push(...itens); this.aprender(s, v.id); if (itens.length > 2 && s.op.conf < S.fuga_conf && r.chance(0.5 - s.tracos.lealdade * 0.4)) { this.#fugiu(s, itens); return; } this.n.registrar('voltou', { quem: s.id, itens: itens.map((i) => i.tipo), ferido: !!s.chaga });
    }
    s.nec.fome = limitar(s.nec.fome + 0.1, 0, 1.2); s.nec.sede = limitar(s.nec.sede + 0.15, 0, 1.2); s.nec.sono = limitar(s.nec.sono + 0.12, 0, 1.1); const j = sim.jogador, b = v.de; s.x = b.x; s.z = b.z; s.k = b.k; s.solto = true; s.tarefa = s.bolsos.itens.some((i) => !i.meu) && s.trouxe ? { id: 'guardar', em: Math.floor(sim.tempo.minutos), feito: 0 } : s.morador ? { id: 'casa', em: Math.floor(sim.tempo.minutos), feito: 0 } : Math.hypot(j.x - b.x, j.z - b.z) < 60 ? null : { id: 'esperar', x: b.x, z: b.z, k: b.k, em: Math.floor(sim.tempo.minutos), feito: 0 };
    if (s.segue || s.morador) { const perto = Math.hypot(j.x - b.x, j.z - b.z) < this.C.entra_m; if (perto && sim.mundo.pronto(b.x, b.z)) { const a = this.#borda(s, b); if (a) { this.entrar(s, a, { forcar: true }); s.ia.chegou = true; } } this.n.contar(() => sim.eventos.emitir('aviso', { texto: t('sociedade.aviso.voltou', { nome: s.apelido }), tipo: 'neutro' })); this.n.falarAoChegar(s, s.chaga || this.n.ferida(s) > 0.2 ? 'ferido' : s.mordida?.esconde ? 'esconde' : s.trouxe > 3 ? 'cheio' : s.trouxe > 0 ? 'pouco' : 'vazio'); } s.trouxe = 0;
  }
  /** Um ponto de chegada fora da vista, a uns 20 m, do lado de fora. */
  #borda(s, b) { for (let i = 0; i < 10; i++) { const a = this.r.entre(0, 6.283), d = this.r.entre(15, 28), x = b.x + Math.sin(a) * d, z = b.z + Math.cos(a) * d; if (!this.sim.mundo.pronto(x, z) || this.n.jogadorVe(x, z, 0)) continue; const p = this.n.lugares.livrePerto(x, z, 0, 30, (c, e, k) => !this.sim.mundo.comodo(c, e, k), s); if (p && !this.n.jogadorVe(p.x, p.z, p.k)) return p; } return null; }
  aprender(s, id) { this.n.tarefa.aprender(s, id === 'cacar' ? 'pesca' : 'furtividade', 0.06); }
  #achar(s, v) {
    const S = this.B.saquear, { sim } = this, p = v.predio && this.n.lugares.achaPredio(v.predio), max = S.vol; if (p) { const l = []; let kg = 0; for (const o of sim.mundo.objetosPerto((p.x0 + p.x1) / 2, (p.z0 + p.z1) / 2, Math.hypot(p.x1 - p.x0, p.z1 - p.z0) / 2 + 1)) { if (kg > max * 0.7 || o.x < p.x0 - 1 || o.x > p.x1 || o.z < p.z0 - 1 || o.z > p.z1 || o.guardado || !sim.dados.moveis[o.tipo].recipiente) continue; for (const i of sim.saque.levar(o, { kg: 3 })) { l.push(i); kg += sim.itens.kg(i); } } this.raspados[v.predio] = { em: Math.floor(sim.tempo.minutos), kg: 0 }; return l; }
    const ja = this.raspados[v.predio]; const quanto = this.r.inteiro(...S.itens) * (ja ? 0.3 : 1) * (0.75 + (s.habilidades.furtividade || 0) * 0.04) * (sim.opcoes.saque ?? 1); const l = [], ts = TABELAS[this.sim.mapa.fichas?.get(v.predio)?.tipo] || TABELAS[v.tipo] || PADRAO; let kg = 0; const so = this.n.cartorio.sorteioDe('saque', v.predio, Math.floor(sim.tempo.minutos)); for (let i = 0; i < 9 && l.length < quanto; i++) for (const q of sim.saque.sortear(so.um(ts), { x: v.x, z: v.z, k: 0, id: v.predio || 'x' }, { sorteio: so })) { const c = sim.saque.categoria(q.tipo); if (c === 'outros' && so.chance(0.7)) continue; const p2 = sim.itens.kg(q); if (kg + p2 > max || l.length >= quanto) continue; kg += p2; l.push(q); } if (v.predio) this.raspados[v.predio] = { em: Math.floor(sim.tempo.minutos), kg: Math.round((kg + (ja?.kg || 0)) * 10) / 10 }; return l;
  }
  #caca(s) { const n = this.r.chance(0.55 + (s.habilidades.furtividade || 0) * 0.03) ? this.r.inteiro(1, 2) : 0; return n ? [this.sim.itens.criar('carne_crua', { qtd: n })] : []; }
  /** O prédio raspado por gente nossa aparece raspado. */
  setorEntrou(setor) { for (const p of setor.predios || []) { const q = this.raspados[p.id]; if (!q || q.feito || !(q.kg > 0)) continue; q.feito = true; let kg = q.kg; for (const id of setor.ids) { const o = this.sim.mundo.objetos.get(id); if (!o || kg <= 0 || o.x < p.x0 || o.x >= p.x1 || o.z < p.z0 || o.z >= p.z1 || o.guardado || o.revistado || !this.sim.dados.moveis[o.tipo].recipiente) continue; for (const i of this.sim.saque.levar(o, { kg })) kg -= this.sim.itens.kg(i); } } this.#acharCorpos(setor); }
  #naoVolta(s, v) { const { sim } = this; this.perdidos.push({ id: s.id, nome: s.apelido, x: v.x, z: v.z, itens: [...s.bolsos.itens, s.maos.dir, s.maos.esq].filter(Boolean), aparencia: { ...s.aparencia, sangue: 0.8 }, vira: this.r.chance(0.5) }); s.bolsos.itens = []; s.maos = { dir: null, esq: null }; s.x = v.x; s.z = v.z; this.n.morrer(s, 'busca', { longe: true }); if (s.segue || s.morador) this.n.contar(() => sim.eventos.emitir('aviso', { texto: t('sociedade.aviso.nao_voltou', { nome: s.apelido }), tipo: 'ruim' })); }
  /** Quem não voltou está lá, no lugar para onde foi mandado: caído, ou de pé. */
  #acharCorpos(setor) { for (const c of [...this.perdidos]) { if (c.x < setor.x0 || c.x >= setor.x0 + TAM || c.z < setor.z0 || c.z >= setor.z0 + TAM) continue; const p = this.n.lugares.livrePerto(c.x, c.z, 0, 200); if (!p) continue; this.perdidos.splice(this.perdidos.indexOf(c), 1); const s = this.n.porId(c.id); if (c.vira && s) { const z = this.sim.serenados.criar({ tipo: 'recente', x: p.x, z: p.z, k: p.k, y: this.sim.mundo.alturaSuave(p.x, p.z, p.k) || 0, ang: 0, estado: 'dormente', aparencia: { ...c.aparencia, faltando: [], podre: 0.1, seco: 0, gotas: 0.25 } }); if (z) { z.nome = c.nome; z.era = 'npc'; z.eraId = c.id; this.sim.mundo.por({ tipo: 'mochila_largada', x: Math.floor(p.x), z: Math.floor(p.z), k: p.k, r: 0, itens: c.itens, preparado: true }); continue; } } this.n.porCorpo({ id: c.id, nome: c.nome, aparencia: c.aparencia, ang: 0 }, p, c.itens); } }
  #fugiu(s, itens) { this.n.registrar('fugiu', { quem: s.id, itens: itens.map((i) => i.tipo), motivo: 'confianca' }, 0.3); s.segue = s.morador = false; s.tarefa = null; s.funcao = null; s.some = true; s.traiu = true; this.n.contar(() => this.sim.eventos.emitir('aviso', { texto: t('sociedade.aviso.nao_voltou', { nome: s.apelido }), tipo: 'ruim' })); this.sim.cronica.registrar(t('sociedade.cronica.partiu', { nome: s.apelido }), 0.35, { tipo: 'gente', ser: s.id }); const c = s.origemGrupo; if (c && this.sim.grupos.porId(c)) s.grupo = c; }

  // ---- de hora em hora --------------------------------------------------------------------------------------------------------------------
  hora() {
    const { sim } = this, h = Math.floor(horaDe(sim)), N = this.B.necessidades; for (const s of [...this.n.gente.values()]) {
      if (!s.vivo) continue; if (!s.ia && !s.fixo && !s.grupo && !s.segue && !s.morador && !s.viagem && !s.lar) { if ((s.horasFora = (s.horasFora || 0) + 1) > 8) { this.n.tirarDoMundo(s); continue; } } else if (s.horasFora) s.horasFora = 0; this.n.vida.passarFebre(s); if (!s.vivo || s.ia) continue; const rot = this.n.agir.rotina(s, h + 0.5); s.dormindo = !s.viagem && rot === 'dormir'; this.n.vida.passar(s, 1, { dormindo: s.dormindo, conforto: 0.75 }); if (!s.vivo) continue;
      if (s.saude?.f?.length) for (const f of s.saude.f) if (f.est !== 'cicatriz') { f.agora = Math.max(0, f.agora - 0.006); f.sangra *= 0.4; }
      if (s.viagem) { const c = s.bolsos.itens.find((i) => s.nec.fome > 0.6 && this.n.vida.comestivel(i)); if (c) { this.n.corpoDe.tirar(s, { onde: 'bolso', item: c }); this.n.corpoDe.alimentar(s, c); } s.nec.sede = Math.min(s.nec.sede, 0.7); s.nec.fome = Math.min(s.nec.fome, 0.85); continue; }
      if (s.segue || s.morador) { this.n.comunidade.comerLonge(s, h); continue; }
      if (s.grupo) { const g = sim.grupos.porId(s.grupo); if (!g) continue; if (h === 7 || h === 12 || h === 19) s.nec.fome = Math.max(0.05, s.nec.fome - 0.34 * g.racao); if (h % 4 === 0) s.nec.sede = Math.max(0.05, s.nec.sede - 0.3 * g.racaoAgua); if (rot === 'roda') s.nec.social = Math.max(0, s.nec.social - 0.2); continue; }
      // sozinho: come da própria despensa e sai quando ela baixa
      const d = (s.despensa ||= { comida: this.r.entre(2, 6), agua: this.r.entre(2, 5) }); if (s.nec.fome > N.come_em && d.comida > 0.3) { d.comida -= 0.4; s.nec.fome = Math.max(0.05, s.nec.fome - 0.5); } if (s.nec.sede > N.bebe_em && d.agua > 0.3) { d.agua -= 0.35; s.nec.sede = 0.05; } if (h >= 8 && h <= 16 && (d.comida < 1.5 || d.agua < 1.2) && !s.papel && this.r.chance(0.35)) this.#sairSozinho(s, d);
    }
  }
  #sairSozinho(s, d) { const S = this.B.saquear, falta = d.agua < 1.2 ? 'agua' : 'comida', r = this.r; const risco = 0.012 * (1.4 - (s.habilidades.furtividade || 0) * 0.08) * (1.3 - s.vigor * 0.4); const ok = r.chance(0.72 + (s.habilidades.furtividade || 0) * 0.02); if (ok) { d.agua += r.entre(1.5, 3); d.comida += r.entre(1, 2.4); } this.n.registrar('buscou', { quem: s.id, bem: falta, motivo: `falta_${falta}`, ok }, 0.05); if (r.chance(risco)) { if (r.chance(S.morre)) this.n.morrer(s, 'busca', { longe: true }); else s.chaga = Math.min(3, (s.chaga || 0) + 1); } }
  salvar() { return { raspados: this.raspados, perdidos: this.perdidos }; }
  carregar(d) { this.raspados = d?.raspados && typeof d.raspados === 'object' ? d.raspados : {}; this.perdidos = Array.isArray(d?.perdidos) ? d.perdidos : []; }
}

