// O celular da pessoa. Não há rede, mas o satélite ainda responde: mostra onde ela está e o caminho até a marca, enquanto a bateria deixar.
// Quem desenha: sim.celular.ligado, .fixo() → { x, z, margem, teto }, .destino, .rota, .falta(), .carga, .carregando, .rede.estado(), .poupa.
// Bateria em celular_carga.js, internet das casas em celular_rede.js, toque e isca em celular_toque.js.
import { Sistema } from './sistema.js';
import { t, frases } from '../core/texto.js';
import { Rotas, comprimento, detalhar } from './celular_rota.js'; import { Cargas } from './celular_carga.js'; import { Rede } from './celular_rede.js'; import { Toque } from './celular_toque.js';
const limitar = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)); const num = (v, r) => (Number.isFinite(v) ? v : r);
export class Celular extends Sistema {
  constructor(sim) { super(sim); this.b = sim.dados['balance/inicio'].celular; this.cargas = new Cargas(this); this.rede = new Rede(this); this.toque = new Toque(this); this.#zerar(); }
  #zerar() { /** { x, z, nome } */ this.destino = null; /** [[x, z], ...] do ponto onde a rota foi feita até o destino */ this.rota = null; /** Onde acaba o pedaço da rota feito rua por rua */ this.detalheAte = null; this.versao = 0; this.t = 0; this.feitaEm = -99; this.ponto = null; this.leu = false; this.visto = -1; this.item = null; this.recebe = false; this.rede.zerar(); this.toque.zerar(); }
  ligar() {
    const { sim } = this, c = sim.comandos, e = sim.eventos, nega = (i) => this.nega(i), de = (a) => this.de(a);
    c.registrar('UsarCelular', { validar: (_, a) => { const i = de(a); return nega(i) || (i.tela ? null : i.pifou ? t('celular.motivo.molhado') : i.carga <= 0 ? t('celular.motivo.sem_carga') : null); }, executar: (_, a) => { const i = de(a); if (i.tela) this.#apagar(i); else this.acender(i); return { ligado: !!i.tela }; } });
    for (const [nome, campo] of [['PouparBateria', 'poupa'], ['LanternaDoCelular', 'flash'], ['CelularMudo', 'mudo']]) c.registrar(nome, { validar: (_, a) => { const i = de(a); return nega(i) || (campo === 'flash' && !i.flash && (i.pifou || i.carga <= 0) ? t('celular.motivo.sem_carga') : null); }, executar: (_, a) => { const i = de(a); if (i[campo]) delete i[campo]; else i[campo] = true; sim.itens.mexeu(); return { ligado: !!i[campo] }; } });
    c.registrar('IrPara', { validar: (_, a) => (!Number.isFinite(a?.x) || !Number.isFinite(a?.z) ? t('celular.motivo.sem_lugar') : nega(this.meu()) || (this.meu().carga <= 0 ? t('celular.motivo.sem_carga') : this.meu().pifou ? t('celular.motivo.molhado') : null)), executar: (_, a) => { this.destino = { x: a.x, z: a.z, nome: String(a.nome || t('celular.marca')).slice(0, 40) }; if (!this.ligado) this.acender(this.meu()); this.#tracar(); return { destino: this.destino }; } });
    c.registrar('LargarDestino', { validar: () => (this.destino ? null : t('celular.motivo.sem_lugar')), executar: () => { this.destino = this.rota = null; this.versao++; } });
    const opcoes = (_, a) => {
      if (a.tipo !== 'item') return null; const i = a.item; if (sim.itens.tem(i, 'bateria_bolso')) return this.cargas.opcoes(i); if (!sim.itens.tem(i, 'celular')) return null; const args = { item: i }, muda = (campo, comando, p) => ({ texto: t(`celular.acao.${campo}.${i[campo] ? 'desliga' : 'liga'}`), comando, args, prioridade: p });
      const l = [{ texto: t(i.tela ? 'celular.acao.apagar' : 'celular.acao.acender'), comando: 'UsarCelular', args, prioridade: 9 }, ...this.rede.opcoes(i), ...this.cargas.opcoes(i), muda('flash', 'LanternaDoCelular', 3), muda('poupa', 'PouparBateria', 3), ...this.toque.opcoes(i), muda('mudo', 'CelularMudo', 1)]; if (this.destino) l.push({ texto: t('celular.acao.largar', { nome: this.destino.nome }), comando: 'LargarDestino', args: {}, prioridade: 1 }); return l;
    };
    this.cargas.ligar(); this.rede.ligar(); this.toque.ligar();
    sim.interacoes.registrar(opcoes); (sim.itens.fontesDeUso ??= []).push(opcoes); e.em('jogador:nasceu', () => { if (!sim.carregando) this.#zerar(); });
  }
  nega(i) { const j = this.sim.jogador; return !i ? t('celular.motivo.sem') : !j.vivo || j.dormindo ? t('celular.motivo.agora_nao') : null; }
  de(a) { return a?.item && this.sim.itens.tem(a.item, 'celular') ? a.item : this.meu(); }
  // ---- o aparelho
  /** O celular bom que a pessoa carrega, com mais bateria. Só relê quando a mochila muda. */
  meu() { const I = this.sim.itens; if (this.visto !== I.versao) { this.visto = I.versao; let m = null; for (const i of I.todosDoJogador()) if (I.tem(i, 'celular') && (!m || i.tela || (i.carga > m.carga && !m.tela))) m = i; this.item = m; } return this.item; }
  get ligado() { const i = this.meu(); return !!i?.tela && i.carga > 0; }
  get carga() { return this.meu()?.carga ?? 0; }
  get carregando() { return !!this.recebe; }
  get poupa() { return !!this.meu()?.poupa; }
  diz(chave, v) { const l = frases(chave); this.sim.eventos.emitir('frase', { texto: l.length ? this.sim.sementes.para('celular').um(l) : t(chave, v), tom: 'mundo' }); }
  som(tipo) { const j = this.sim.jogador; this.sim.som.emitir({ tipo, x: j.x, z: j.z, k: j.k, fonte: j }); }
  acender(i) { for (const q of this.sim.itens.todosDoJogador()) if (q.tela) delete q.tela; i.tela = true; this.sim.itens.mexeu(); this.feitaEm = -99; this.sim.eventos.emitir('celular', { ligado: true }); if (!this.leu) { this.leu = true; this.#mensagens(); } }
  #apagar(i) { delete i.tela; this.sim.itens.mexeu(); this.sim.eventos.emitir('celular', { ligado: false }); }
  // ---- onde estou
  /** O que o satélite diz: { x, z, margem (m), teto }. Debaixo de laje erra mais; com os meses, sem ninguém acertando o relógio dele, erra sempre um pouco. */
  fixo() { return this.ponto ?? this.#medir(); }
  #medir() {
    const { sim } = this, j = sim.jogador, m = this.b.margem, teto = sim.mundo.coberto(j.x, j.z, j.k), c = sim.clima.agora(j.x, j.z); const margem = this.rede.margem(Math.min(m.max, m.rua + (teto ? m.teto : 0) + ((c.chuva || 0) > 0.6 ? m.temporal : 0) + sim.tempo.dia * m.por_dia));
    const a = sim.segundos / 23, r = margem * 0.45; return (this.ponto = { x: j.x + Math.sin(a) * r, z: j.z + Math.cos(a * 0.83 + 1) * r, margem, teto });
  }
  // ---- o caminho
  #tracar() { if (!this.destino) return; const { sim } = this, p = this.#medir(); this.mapa ??= new Rotas(sim.dados.vias, this.b.rota, sim.dados['balance/rodovia']?.gps?.vale); const d = detalhar(sim.mundo, this.mapa.tracar(p.x, p.z, this.destino.x, this.destino.z)); this.rota = d.l; this.detalheAte = d.ate; this.feitaEm = sim.segundos; this.versao++; }
  /** Metros que faltam pelo caminho, contados do ponto da linha mais perto de quem anda. */
  falta() { const l = this.rota; if (!l) return 0; const p = this.fixo(), m = this.#naLinha(l, p); return m.d + Math.hypot(l[m.i][0] - m.x, l[m.i][1] - m.z) + comprimento(l.slice(m.i)); }
  /** O ponto da rota mais perto de p: { d, x, z, i }, com i no fim do trecho. */
  #naLinha(l, p) { let m = { d: Infinity, x: p.x, z: p.z, i: l.length - 1 }; for (let i = 1; i < l.length; i++) { const [ax, az] = l[i - 1], dx = l[i][0] - ax, dz = l[i][1] - az, u = limitar(((p.x - ax) * dx + (p.z - az) * dz) / (dx * dx + dz * dz || 1)), x = ax + dx * u, z = az + dz * u, d = Math.hypot(x - p.x, z - p.z); if (d < m.d) m = { d, x, z, i }; } return m; }
  passo(dt) {
    this.toque.passo(dt); if ((this.t -= dt) > 0) return; this.t = this.poupa ? 3 : 0.5; if (!this.ligado) return void (this.rede.ver = this.rede.ligadaEm = null); this.rede.passo(); const { sim } = this, p = this.#medir(), d = this.destino; if (!d) return;
    if (Math.hypot(sim.jogador.x - d.x, sim.jogador.z - d.z) < this.b.chegou_m + p.margem * 0.4) { this.destino = this.rota = null; this.versao++; sim.eventos.emitir('aviso', { texto: t('celular.chegou', { nome: d.nome }), tipo: 'bom' }); sim.eventos.emitir('celular:chegou', d); return; }
    if (!this.rota || (sim.segundos - this.feitaEm > this.b.refaz_s && (this.#naLinha(this.rota, p).d > this.b.refaz_m + p.margem || (this.detalheAte && Math.hypot(this.detalheAte[0] - p.x, this.detalheAte[1] - p.z) < this.b.detalhe_m)))) this.#tracar();
  }
  // ---- bateria
  minuto() {
    const { sim, b } = this, i = this.meu(); this.toque.minuto(); this.recebe = false; if (i) { i.carga = limitar(num(i.carga, 0)); if (!i.pifou && (i.umid || 0) > b.molha) { i.pifou = true; if (i.tela) this.#apagar(i); this.diz('celular.frase.molhou'); } else if (i.pifou && (i.umid || 0) < b.seca) { delete i.pifou; this.diz('celular.frase.secou'); } }
    const fraco = this.cargas.minuto(i); if (!i) return; this.recebe = fraco; const antes = i.carga; const gasto = (1 / (i.tela ? b.tela_min : b.parado_min)) * (i.poupa ? b.poupa_gasto : 1) + (i.flash ? 1 / b.flash_min : 0); if ((i.fio || this.cargas.noCarro) && fraco) return; i.carga = Math.max(0, antes - gasto);
    for (const a of b.aviso) if (antes > a && i.carga <= a && i.tela) sim.eventos.emitir('aviso', { texto: t('celular.fraca', { n: Math.round(a * 100) }), tipo: 'ruim' }); if (antes > b.aviso[0] && i.carga <= b.aviso[0]) this.diz(this.cargas.cabo() ? 'celular.frase.procura_luz' : 'celular.frase.procura_cabo'); if (antes > 0 && i.carga <= 0) { delete i.flash; if (i.tela) this.#apagar(i); this.diz('celular.frase.morreu'); }
  }
  /** A tela acesa ilumina o rosto e denuncia quem segura. Na mochila aberta ou no bolso, não. */
  luzes() {
    const j = this.sim.jogador, l = this.b.luz, r = (this.lista ??= []); r.length = 0; this.toque.luzes(r); const i = this.meu(); if (!i || !j.vivo || j.dormindo || !(i.carga > 0)) return r; const pisca = i.carga < 0.05;
    if (i.tela) r.push({ id: 'luz_celular', tipo: 'tela', x: j.x + Math.sin(j.ang) * 0.85, y: j.y + 1.36, z: j.z + Math.cos(j.ang) * 0.85, k: j.k, cor: l.cor, alcance: l.alcance, forca: l.forca * (i.poupa ? 0.5 : 1), ang: 0, abertura: 0, pisca });
    if (i.flash) r.push({ id: 'flash_celular', tipo: 'lanterna', x: j.x, y: j.y + 1.15, z: j.z, k: j.k, cor: l.flash_cor, alcance: l.flash_m, forca: l.flash_forca, ang: j.ang, abertura: l.flash_abre, pisca }); return r;
  }
  // ---- o que chegou antes de a rede cair
  /** Na primeira vez que a tela acende caem as mensagens atrasadas. A última diz onde alguém deixou alguma coisa. */
  #mensagens() {
    const { sim, b } = this, s = sim.sementes.para('celular'), l = frases('celular.mensagens'); if (!l.length) return; const quem = s.um(frases('celular.quem')), m = [];
    while (m.length < 2) { const f = s.um(l); if (!m.includes(f)) m.push(f); } const alvo = this.casaPerto(s, b.mensagens.perto_m, b.mensagens.longe_m);
    const j2 = sim.tempo; if (alvo) { m.push(s.um(frases('celular.pista'))); this.marcarCasa(alvo, quem); this.pista = { predio: alvo.p.id, x: alvo.x, z: alvo.z, quem }; }
    const texto = m.map((x) => x.replaceAll('{quem}', quem)).join('\n'); sim.mapa.anotar({ texto: t('celular.nota', { quem, texto }), tipo: alvo ? 'pista' : 'lembranca', marca: 'celular', ...(alvo ? { x: alvo.x, z: alvo.z, k: 0 } : {}) }); this.recebidas = { quem, l: m.map((x) => x.replaceAll('{quem}', quem)), dia: j2.dia }; sim.eventos.emitir('celular:mensagens', this.recebidas); this.som('radio');
  }
  /** Uma casa de alguém a tantos metros, sorteada. { p, x, z } ou null */
  casaPerto(s, de, ate) { const j = this.sim.jogador; let alvo = null; for (const q of this.sim.mundo.setores.values()) for (const p of q.predios) { const x = (p.x0 + p.x1) / 2, z = (p.z0 + p.z1) / 2, d = Math.hypot(x - j.x, z - j.z); if (d < de || d > ate || !CASAS.test(p.tipo) || this.sim.mapa.fichas.get(p.id)?.apelido) continue; const nota = s.n() - d / 900; if (!alvo || nota > alvo.nota) alvo = { p, x, z, nota }; } return alvo; }
  marcarCasa({ p, x, z }, quem) { const m = this.sim.mapa; m.conhecer({ id: p.id, tipo: p.tipo, x: Math.round(x), z: Math.round(z), via: 'pista' }).apelido ??= t('celular.casa_de', { quem }); m.mudou(); }
  salvar() { return { destino: this.destino, leu: this.leu, pista: this.pista, recebidas: this.recebidas, rede: this.rede.salvar(), toque: this.toque.salvar() }; }
  carregar(d) { this.#zerar(); this.rede.carregar(d?.rede); this.toque.carregar(d?.toque); const q = d?.destino; this.destino = q && Number.isFinite(q.x) && Number.isFinite(q.z) ? { x: q.x, z: q.z, nome: String(q.nome || '').slice(0, 40) } : null; this.leu = !!d?.leu; this.pista = d?.pista; this.recebidas = d?.recebidas && Array.isArray(d.recebidas.l) ? d.recebidas : undefined; }
}
const CASAS = /^(casa_|sobrado|barraco|palafita|mansao|bloco_superquadra|predio_orla)/;
