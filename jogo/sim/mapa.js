// O que a pessoa conhece do mapa: blocos vistos, lugares com nome, marcas de saque e de segurança, notas, rotas e mapas encontrados.
import { Sistema } from './sistema.js';
import { BLOCO, LARGURA, ALTURA_MAPA } from '../world/tabelas.js';
import { limitar } from '../core/contas.js';
import { mistura, Sorteio } from '../core/sementes.js';
import { variacao } from './historia_cena.js';
import { t, temTexto } from '../core/texto.js';

export const BX = LARGURA / BLOCO, BZ = ALTURA_MAPA / BLOCO;
const VAZIO = Object.freeze([]), LETRAS = 'ABC', VIAS = ['esteve', 'mapa', 'radio', 'gente', 'pista'];
const num = (v, a, b, p) => (typeof v === 'number' && Number.isFinite(v) ? limitar(v, a, b) : p);
/** Texto vindo de fora: sem caractere de controle, com tamanho limitado. */
export const limparTexto = (s, max) => (typeof s === 'string' ? s.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '');
/** Grade de regiões de 64 m guardada em data/lugares.json: número de repetições + letra. */
export function abrirGrade(g) { const v = new Uint8Array(g.larg * g.alt); let i = 0; for (const [, n, l] of g.mapa.matchAll(/(\d*)([a-z])/g)) { const q = n ? Number(n) : 1; v.fill(l.charCodeAt(0) - 97, i, i + q); i += q; } return v; }
/** Vistos em texto: repetição em base 36 + A (nunca), B (sabe) ou C (esteve). Um mapa inteiro cabe em poucas centenas de letras. */
export function compactar(v) { let s = '', n = 1; for (let i = 1; i <= v.length; i++) { if (i < v.length && v[i] === v[i - 1]) { n++; continue; } s += (n > 1 ? n.toString(36) : '') + LETRAS[v[i - 1]]; n = 1; } return s; }
export function expandir(s, tam) { const v = new Uint8Array(tam); if (typeof s !== 'string') return v; let i = 0; for (const [, n, l] of s.matchAll(/([0-9a-z]*)([ABC])/g)) { const q = Math.min(n ? parseInt(n, 36) : 1, tam - i); if (!(q > 0)) break; v.fill(LETRAS.indexOf(l), i, i + q); i += q; } return v; }

export class Mapa extends Sistema {
  constructor(sim) {
    super(sim); this.vistos = new Uint8Array(BX * BZ); this.fichas = new Map(); this.rotas = []; this.rastro = []; this.regioes = new Set(); this.fechadas = [];
    this.dono = null; this.espera = 0; this.bloco = -1; this.predioAtual = null; this.cacheLugares = null; this.ultimoId = 0; this.versao = 0; this.gradeV = null; this.sonoBom = false; this.medoEm = -1e9;
  }
  get eq() { return this.sim.dados['balance/historia'].mapa; }

  ligar() {
    const s = this.sim, { comandos: c, eventos: e } = s; e.em('setor:entrou', ({ setor }) => this.plantas(setor));
    c.registrar('Anotar', { validar: (_, a) => { if (!limparTexto(a.texto, 9)) return t('historia.motivo.nota_vazia'); return this.notas.filter((n) => n.tipo === 'nota').length >= this.eq.max_notas ? t('historia.motivo.caderno_cheio') : null; }, executar: (_, a) => ({ nota: this.anotar({ texto: a.texto, x: a.x, z: a.z, k: a.k, tipo: 'nota' }) }) });
    c.registrar('ApagarNota', { validar: (_, a) => (this.notas.some((n) => n.id === a.id) ? null : t('historia.motivo.nota_sumiu')), executar: (_, a) => { const l = this.notas, i = l.findIndex((n) => n.id === a.id); l.splice(i, 1); this.versao++; } });
    c.registrar('MarcarLugar', { validar: (_, a) => (this.fichas.has(a.id) ? null : t('historia.motivo.lugar_desconhecido')), executar: (_, a) => { const f = this.fichas.get(a.id); if (typeof a.seguro === 'boolean') { f.seguro = a.seguro; if (a.seguro) f.perigo = false; } if (typeof a.saqueado === 'boolean') { f.saqueado = a.saqueado; f.fixo = true; } if (typeof a.perigo === 'boolean') { f.perigo = a.perigo; if (a.perigo) f.seguro = false; } if (typeof a.nome === 'string' && limparTexto(a.nome, 40)) f.apelido = limparTexto(a.nome, 40); this.mudou(); } });
    c.registrar('TracarRota', { validar: (_, a) => { if (!Array.isArray(a.pontos) || a.pontos.filter((p) => Number.isFinite(p?.x) && Number.isFinite(p?.z)).length < 2) return t('historia.motivo.rota_curta'); return this.rotas.length >= this.eq.max_rotas ? t('historia.motivo.rotas_demais') : null; }, executar: (_, a) => ({ rota: this.guardarRota(a.nome, a.pontos) }) });
    c.registrar('GuardarCaminho', { validar: () => (this.rastro.length < 6 ? t('historia.motivo.rota_curta') : this.rotas.length >= this.eq.max_rotas ? t('historia.motivo.rotas_demais') : null), executar: (_, a) => { const p = []; for (let i = 0; i < this.rastro.length; i += 2) p.push({ x: this.rastro[i], z: this.rastro[i + 1] }); return { rota: this.guardarRota(a.nome, p) }; } });
    c.registrar('ApagarRota', { validar: (_, a) => (this.rotas.some((r) => r.id === a.id) ? null : t('historia.motivo.rota_sumiu')), executar: (_, a) => { this.rotas = this.rotas.filter((r) => r.id !== a.id); this.versao++; } });
    c.registrar('EstudarMapa', { validar: (_, { item }) => (!item || !this.ehMapa(item) ? t('historia.motivo.nao_e_mapa') : !s.jogador.vivo ? t('historia.motivo.agora_nao') : s.acoes.atual ? t('motivo.ocupado') : this.escuro() ? t('historia.motivo.escuro_ler') : null), executar: (_, { item }) => { s.acoes.comecar({ nome: t('historia.acao.estudando_mapa'), segundos: this.eq.ler_mapa_s, pose: 'ler', aoFim: () => this.abrirMapa(item) }); } });
    s.interacoes.registrar((_, a) => (a.tipo === 'item' && this.ehMapa(a.item) ? [{ texto: t(a.item.mapa?.lido ? 'historia.acao.rever_mapa' : 'historia.acao.abrir_mapa'), comando: 'EstudarMapa', args: { item: a.item }, prioridade: 7 }] : null));
    e.em('jogador:nasceu', ({ jogador }) => this.nasceu(jogador));
    e.em('objeto:mudou', ({ obj, campos }) => { if ('revistado' in campos || ('itens' in campos && obj.revistado)) this.revistou(obj); });
    e.em('ameaca', () => this.assustou()); e.em('dormiu', () => { this.sonoBom = true; });
    e.em('acordou', ({ horas }) => this.acordou(horas)); e.em('item:usou', ({ item }) => { if (item && this.ehMapa(item)) this.abrirMapa(item); });
    e.em('mundo:pronto', () => this.olhar());
  }
  ehMapa(item) { return !!this.sim.dados.itens[item?.tipo]?.etiquetas?.includes('mapa'); }
  escuro() { const j = this.sim.jogador; return this.sim.energia.claridade(j.x, j.z, j.k) < this.eq.claridade_ler; }

  // ---- blocos --------------------------------------------------------------------------------------------------
  /** 0 nunca viu, 1 sabe por mapa ou conversa, 2 já esteve lá */
  conhece(bx, bz) { return bx < 0 || bz < 0 || bx >= BX || bz >= BZ ? 0 : this.vistos[bz * BX + bx]; }
  conhecePonto(x, z) { return this.conhece(Math.floor(x / BLOCO), Math.floor(z / BLOCO)); }
  /** Marca blocos num raio em metros. nivel 1 (sabe) ou 2 (viu). Devolve quantos são novos. */
  revelar(x, z, raio, nivel = 1) {
    const b0 = Math.max(0, Math.floor((z - raio) / BLOCO)), b1 = Math.min(BZ - 1, Math.floor((z + raio) / BLOCO)), a0 = Math.max(0, Math.floor((x - raio) / BLOCO)), a1 = Math.min(BX - 1, Math.floor((x + raio) / BLOCO)); let novos = 0;
    for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) { const dx = Math.max(a * BLOCO - x, 0, x - (a + 1) * BLOCO), dz = Math.max(b * BLOCO - z, 0, z - (b + 1) * BLOCO); if (dx * dx + dz * dz > raio * raio) continue; const i = b * BX + a; if (this.vistos[i] < nivel) { if (!this.vistos[i]) novos++; this.vistos[i] = nivel; this.versao++; } }
    return novos;
  }
  /** Parte do mapa que a pessoa já pisou ou viu, de 0 a 1. */
  parteConhecida() { if (this.parteEm !== this.versao || this.parteDe !== this.vistos) { let n = 0; for (const v of this.vistos) if (v === 2) n++; this.parteV = n / this.vistos.length; this.parteEm = this.versao; this.parteDe = this.vistos; } return this.parteV; }

  passo(dt) { if ((this.espera -= dt) > 0) return; this.espera = this.eq.olhar_s; if (this.sim.jogador.vivo) this.olhar(); }
  olhar() {
    const { jogador: j, mundo: m } = this.sim; const b = Math.floor(j.z / BLOCO) * BX + Math.floor(j.x / BLOCO); const p = m.predio(j.x, j.z, j.k); if (p && p.id !== this.predioAtual) this.entrou(p); this.predioAtual = p ? p.id : null;
    const fora = !p; const q = this.eq; let raio = q.raio_dentro;
    if (fora) { const c = this.sim.clima.agora(j.x, j.z), luz = this.sim.energia.claridade(j.x, j.z, j.k); raio = q.raio_noite + (q.raio_dia - q.raio_noite) * limitar(luz, 0, 1); raio *= 1 - (c.neblina || 0) * q.neblina_corta - (c.chuva || 0) * q.chuva_corta; const alto = j.y - m.altura(j.x, j.z, 0); if (alto > q.alto_min && luz > q.claridade_mirante) { const longe = limitar(alto * q.mirante_por_m, 0, q.mirante_max) * (1 - (c.neblina || 0)); if (longe > raio) this.revelar(j.x, j.z, longe, 1); } }
    if (fora && b !== this.bloco) { this.guiado = this.guia(['motoboy', 'gari']); if (this.guia(['servidor_publico'])) this.plantas(null, true); } if (fora && this.guiado) raio *= 1.6; this.revelar(j.x, j.z, raio, 2); if (b !== this.bloco) { this.bloco = b; this.andou(j); this.chegou(j); }
  }
  /** Rastro do dia, com um ponto a cada bloco: serve para voltar pelo mesmo caminho e para guardar uma rota. */
  andou(j) { const r = this.rastro, n = r.length; if (n && Math.hypot(r[n - 2] - j.x, r[n - 1] - j.z) < this.eq.rastro_m) return; r.push(Math.round(j.x), Math.round(j.z)); if (r.length > this.eq.max_rastro * 2) r.splice(0, 2); }
  /** Primeira vez em cada região: uma frase, uma vez. */
  chegou(j) { const r = this.regiaoEm(j.x, j.z); if (!r || r === 'agua' || this.regioes.has(r)) return; this.regioes.add(r); const c = `historia.chegada.${r}`; if (this.regioes.size > 1 && temTexto(c)) this.sim.eventos.emitir('frase', { texto: t(c), tom: 'mundo' }); }

  // ---- onde estou ----------------------------------------------------------------------------------------------
  /** Nome da região (REGIOES) de qualquer ponto do mapa, sem precisar carregar o setor. */
  regiaoEm(x, z) { const g = this.sim.dados.lugares.grade; const v = (this.gradeV ??= abrirGrade(g)); const a = Math.floor(x / g.lado), b = Math.floor(z / g.lado); return a < 0 || b < 0 || a >= g.larg || b >= g.alt ? 'agua' : g.regioes[v[b * g.larg + a]]; }
  /** Bairro mais perto: { id, nome, dist } */
  bairro(x, z) { let m = null, d = Infinity; for (const [id, b] of Object.entries(this.sim.dados.lugares.bairros)) { const q = Math.hypot(b.x - x, b.z - z) - b.raio; if (q < d) { d = q; m = id; } } return { id: m, nome: t(`historia.bairro.${m}`), dist: Math.max(0, d) }; }
  /** Via principal a até max metros: { id, nome, dist } ou null. */
  viaPerto(x, z, max = 40) {
    let m = null, d = max; for (const [id, v] of Object.entries(this.sim.dados.vias)) for (let i = 1; i < (v.pontos?.length || 0); i++) { const [ax, az] = v.pontos[i - 1], [bx, bz] = v.pontos[i], dx = bx - ax, dz = bz - az; const u = limitar(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1); const q = Math.hypot(ax + dx * u - x, az + dz * u - z); if (q < d) { d = q; m = id; } }
    return m ? { id: m, nome: this.sim.dados.vias[m].nome, dist: d } : null;
  }
  /** Lugar com nome mais perto de um ponto, ou o bairro: { nome, bairro, id }. Serve às telas (pausa, morte, crônica). */
  lugarEm(x, z) { const k = this.sim.jogador.k, p = this.sim.mundo.predio(x, z, k) || this.sim.mundo.predio(x, z, 0), b = this.bairro(x, z), via = p ? null : this.viaPerto(x, z, 14)?.nome; const bairro = b.dist < this.eq.bairro_perto_m ? b.nome : t('historia.mapa.arredores', { bairro: b.nome }); const cima = p ? this.nomeDoPredio(p) : via; return { nome: cima ? `${cima[0].toUpperCase()}${cima.slice(1)}, ${bairro}` : bairro, bairro, id: p?.id ?? null }; }
  ondeEstou() { const j = this.sim.jogador; return this.lugarEm(j.x, j.z); }
  /** Bairro, arredores do bairro ou a via mais perto, em texto. */
  bairroOuVia(x, z) { const b = this.bairro(x, z), v = b.dist < this.eq.bairro_perto_m ? null : this.viaPerto(x, z, 160); return v ? v.nome : b.dist < this.eq.bairro_perto_m ? b.nome : t('historia.mapa.arredores', { bairro: b.nome }); }
  /** Para o canto do mapa: { regiao, bairro, via, predio } em texto. */
  aqui() { const { jogador: j, mundo: m } = this.sim; const p = m.predio(j.x, j.z, j.k), b = this.bairro(j.x, j.z); return { regiao: this.regiaoEm(j.x, j.z), bairro: b.dist < this.eq.bairro_perto_m ? b.nome : t('historia.mapa.arredores', { bairro: b.nome }), via: this.viaPerto(j.x, j.z)?.nome || null, predio: p ? this.nomeDoPredio(p) : null }; }
  /** Direção de a para b em palavras: "ao norte", "a leste"... */
  direcao(ax, az, bx, bz) { const n = Math.round(Math.atan2(bx - ax, az - bz) / (Math.PI / 4)); return t(`historia.direcao.${(n + 8) % 8}`); }

  // ---- lugares -------------------------------------------------------------------------------------------------
  /** Nome só daquele prédio ("Reservatório do Alto") ou null quando é uma casa como as outras. */
  nomeProprio(p) { return !p.nome || p.nome === `predio.${p.tipo}` ? null : temTexto(p.nome) ? t(p.nome) : p.nome; }
  nomeDoPredio(p) { const f = this.fichas.get(p.id), n = f?.apelido || this.nomeProprio(p); if (n) return n; const c = `historia.predio.${p.tipo}`; return temTexto(c) ? t(c) : t('historia.predio.outro'); }
  entrou(p) {
    let f = this.fichas.get(p.id); const { jogador: j, tempo } = this.sim;
    if (!f) { f = this.conhecer({ id: p.id, nome: this.nomeProprio(p), tipo: p.tipo, x: Math.round((p.x0 + p.x1) / 2), z: Math.round((p.z0 + p.z1) / 2), k: 0, via: 'esteve' }); }
    if (f.via !== 'esteve') { f.via = 'esteve'; this.mudou(); } f.dia = tempo.dia; if (f.total === undefined || f.total < 0) this.contar(p, f); if (j.k > 0) f.k = j.k;
  }
  /** Lugar novo no caderno: por ter ido, por mapa, por rádio, por gente ou por pista. */
  conhecer({ id, nome = null, tipo, x, z, k = 0, via = 'mapa' }) {
    let f = this.fichas.get(id); if (f) { if (VIAS.indexOf(via) < VIAS.indexOf(f.via)) { f.via = via; this.mudou(); } return f; }
    if (this.fichas.size >= this.eq.max_lugares) { let velho = null; for (const q of this.fichas.values()) if (!q.seguro && !q.apelido && (!velho || q.dia < velho.dia)) velho = q; if (velho) this.fichas.delete(velho.id); }
    f = { id, nome, tipo, x, z, k, via, dia: this.sim.tempo.dia, total: -1, vistos: 0, saqueado: false, seguro: false, perigo: false, fixo: false, apelido: null }; this.fichas.set(id, f); this.mudou(); return f;
  }
  /** Quantos recipientes o prédio tem e quantos já foram revistados. Só roda ao entrar e ao abrir coisa. */
  contar(p, f) {
    const { mundo: m, dados } = this.sim; let total = 0, vistos = 0; const x = (p.x0 + p.x1) / 2, z = (p.z0 + p.z1) / 2;
    for (const o of m.objetosPerto(x, z, Math.hypot(p.x1 - p.x0, p.z1 - p.z0) / 2)) { if (o.x < p.x0 || o.z < p.z0 || o.x >= p.x1 || o.z >= p.z1 || !dados.moveis[o.tipo].recipiente) continue; total++; if (o.revistado) vistos++; }
    const antes = f.saqueado; f.total = total; f.vistos = vistos; if (!f.fixo) f.saqueado = total > 0 && vistos / total >= this.eq.saqueado_parte; if (f.saqueado !== antes) this.mudou();
  }
  revistou(o) { const m = this.sim.mundo, p = m.predio(o.x, o.z, o.k); if (!p) return; const f = this.fichas.get(p.id); if (f) this.contar(p, f); }
  assustou() { const m = this.sim.tempo.minutos; this.sonoBom = false; if (m - this.medoEm < 5) return; this.medoEm = m; const f = this.fichas.get(this.predioAtual); if (f && !f.perigo) { f.perigo = true; f.seguro = false; this.mudou(); } }
  acordou(horas) { const f = this.fichas.get(this.predioAtual); if (!f || !this.sonoBom || !(horas >= this.eq.sono_seguro_h)) return; if (!f.seguro) { f.seguro = true; f.perigo = false; this.mudou(); this.sim.eventos.emitir('frase', { texto: variacao('historia.mapa.seguro', this.sim.sementes.para('historia')), tom: 'mundo' }); } }
  mudou() { this.cacheLugares = null; this.versao++; }
  /** [{ id, nome, tipo, x, z, k, saqueado, seguro, perigo, parte 0..1, visitado, via, dia }] */
  lugares() { return (this.cacheLugares ??= [...this.fichas.values()].map((f) => ({ id: f.id, nome: f.apelido || f.nome || t(temTexto(`historia.predio.${f.tipo}`) ? `historia.predio.${f.tipo}` : 'historia.predio.outro'), tipo: f.tipo, x: f.x, z: f.z, k: f.k, saqueado: f.saqueado, seguro: f.seguro, perigo: f.perigo, parte: f.total > 0 ? f.vistos / f.total : 0, visitado: f.via === 'esteve', via: f.via, dia: f.dia }))); }
  /** Lugares seguros, do mais recente para o mais antigo (a casa costuma ser o primeiro). */
  seguros() { return this.lugares().filter((l) => l.seguro).sort((a, b) => b.dia - a.dia); }
  /** Estrada fechada ou passagem nova: [{ id, x, z, texto, dia }] */
  fechar(d) { this.fechadas.push({ id: d.id, x: Math.round(d.x), z: Math.round(d.z), texto: d.texto, dia: this.sim.tempo.dia }); if (this.fechadas.length > 60) this.fechadas.shift(); this.versao++; }
  abrir(id) { const n = this.fechadas.length; this.fechadas = this.fechadas.filter((f) => f.id !== id); if (n !== this.fechadas.length) this.versao++; }

  // ---- notas e rotas -------------------------------------------------------------------------------------------
  /** [{ id, x, z, k, texto, tipo, dia, raio? }] tipo: 'nota' | 'pista' | 'lido' | 'lembranca'. Mora no caderno da pessoa. */
  get notas() { return this.sim.jogador.caderno?.notas || VAZIO; }
  /** Uso dos sistemas da história (sem limite de comando). marca evita nota repetida. */
  anotar({ texto, x, z, k, tipo = 'nota', raio, marca }) {
    const c = this.sim.jogador.caderno; if (!c) return null; c.notas ??= []; if (marca) { const v = c.notas.find((n) => n.marca === marca); if (v) return v; }
    const n = { id: `a${++this.ultimoId}`, texto: limparTexto(texto, tipo === 'nota' ? this.eq.max_letras : 900), tipo, dia: this.sim.tempo.dia }; if (Number.isFinite(x) && Number.isFinite(z)) { n.x = Math.round(limitar(x, 0, LARGURA)); n.z = Math.round(limitar(z, 0, ALTURA_MAPA)); n.k = num(k, -2, 8, 0); } if (raio > 0) n.raio = Math.round(raio); if (marca) n.marca = marca;
    c.notas.push(n); while (c.notas.length > this.eq.max_caderno) { const i = c.notas.findIndex((q) => q.tipo === 'lido'); c.notas.splice(i < 0 ? 0 : i, 1); } this.versao++; return n;
  }
  guardarRota(nome, pontos) { const p = []; const max = this.eq.max_pontos_rota, bons = pontos.filter((q) => Number.isFinite(q?.x) && Number.isFinite(q?.z)); const salto = Math.max(1, bons.length / max); for (let i = 0; i < bons.length; i += salto) { const q = bons[Math.floor(i)]; p.push(Math.round(limitar(q.x, 0, LARGURA)), Math.round(limitar(q.z, 0, ALTURA_MAPA))); } const u = bons.at(-1); if (p.at(-2) !== Math.round(u.x) || p.at(-1) !== Math.round(u.z)) p.push(Math.round(limitar(u.x, 0, LARGURA)), Math.round(limitar(u.z, 0, ALTURA_MAPA))); const r = { id: `r${++this.ultimoId}`, nome: limparTexto(nome, 40) || t('historia.mapa.rota', { n: this.rotas.length + 1 }), pontos: p, dia: this.sim.tempo.dia }; this.rotas.push(r); this.versao++; return r; }

  // ---- mapas encontrados ---------------------------------------------------------------------------------------
  /** Um mapa abre um pedaço: quase sempre daqui de perto, às vezes de outro lugar, onde a pessoa que o largou queria chegar. */
  recorte(item) {
    if (item.mapa && Number.isFinite(item.mapa.x) && Number.isFinite(item.mapa.z)) return item.mapa; const { jogador: j, semente, dados } = this.sim, q = this.eq, s = new Sorteio(mistura(semente, 'mapa', item.id, item.tipo)); let x = j.x + s.entre(-1, 1) * q.mapa_desvio_m, z = j.z + s.entre(-1, 1) * q.mapa_desvio_m;
    if (s.chance(q.mapa_de_longe)) { const b = s.um(Object.values(dados.lugares.bairros)); x = b.x; z = b.z; } return (item.mapa = { x: Math.round(limitar(x, 0, LARGURA - 1)), z: Math.round(limitar(z, 0, ALTURA_MAPA - 1)), r: Math.round(s.entre(...q.mapa_raio_m)) });
  }
  abrirMapa(item) {
    const m = this.recorte(item), s = new Sorteio(mistura(this.sim.semente, 'mapa', m.x, m.z)); let novos = 0;
    // folha retangular com dobras gastas: alguns pedaços sumiram de tanto dobrar
    for (let z = m.z - m.r * 0.7; z <= m.z + m.r * 0.7; z += BLOCO) for (let x = m.x - m.r; x <= m.x + m.r; x += BLOCO) if (!s.chance(this.eq.mapa_gasto)) novos += this.revelar(x, z, 1, 1);
    const nomes = this.lugaresNaFolha(m); const primeira = !m.lido; m.lido = true; for (const l of nomes) { const f = this.fichas.has(l.id); this.conhecer({ ...l, via: 'mapa' }); if (!f) novos++; }
    const risco = primeira ? this.sim.objetivos.riscoNoMapa?.(item, m) : null; const e = this.sim.eventos; e.emitir('mapa:abriu', { item, x: m.x, z: m.z, novos, risco });
    if (risco) e.emitir('frase', { texto: risco, tom: 'medo' }); else e.emitir('frase', { texto: t(novos ? 'historia.mapa.abriu' : 'historia.mapa.repetido', { bairro: this.bairro(m.x, m.z).nome }), tom: 'mundo' }); return novos;
  }
  /** Lugares impressos na folha: os nomes do mapa da cidade e os prédios públicos já carregados ali. */
  lugaresNaFolha(m) {
    const l = [], dentro = (x, z) => Math.abs(x - m.x) <= m.r && Math.abs(z - m.z) <= m.r * 0.7;
    for (const [reg, r] of Object.entries(this.sim.dados.regioes)) for (const p of r?.lugares || VAZIO) { if (!p.nome || !Number.isFinite(p.x) || !dentro(p.x, p.z)) continue; l.push({ id: `l_${reg}_${Math.round(p.x)}_${Math.round(p.z)}`, nome: temTexto(p.nome) ? t(p.nome) : p.nome, tipo: p.tipo || reg, x: Math.round(p.x), z: Math.round(p.z) }); }
    for (const s of this.sim.mundo.setores.values()) for (const p of s.predios) { const x = (p.x0 + p.x1) / 2, z = (p.z0 + p.z1) / 2; if (this.eq.no_mapa.includes(p.tipo) && dentro(x, z)) l.push({ id: p.id, nome: this.nomeProprio(p), tipo: p.tipo, x: Math.round(x), z: Math.round(z) }); }
    return l;
  }

  // ---- pessoa nova, salvar, carregar ---------------------------------------------------------------------------
  /** Quem nasce sabe um pouco de onde mora. Quem herda o caderno sabe o que o outro anotou. */
  nasceu(j) {
    if (this.sim.carregando) return; const heranca = this.sim.opcoes.heranca ?? 'anotacoes', antes = this.dono; this.bloco = -1; this.predioAtual = null; this.rastro = [];
    if (antes && antes !== j) { if (heranca === 'nada') { this.vistos.fill(0); this.fichas.clear(); this.rotas = []; this.regioes.clear(); this.fechadas = []; } else { for (let i = 0; i < this.vistos.length; i++) if (this.vistos[i] === 2) this.vistos[i] = 1; for (const f of this.fichas.values()) f.via = f.via === 'esteve' ? 'gente' : f.via; const tem = new Set((j.caderno.notas ??= []).map((n) => n.id)); for (const n of antes.caderno?.notas || VAZIO) if (!tem.has(n.id)) j.caderno.notas.push({ ...n }); } }
    this.dono = j; const h = this.sim.habilidades, ef = (id) => (typeof h.efeito === 'function' ? h.efeito(id) || 0 : 0); this.revelar(j.x, j.z, this.eq.raio_casa * (1 + ef('rotas') + (['superquadras', 'cidade_satelite', 'centro_porto', 'orla', 'suburbio', 'esplanada'].includes(this.regiaoEm(j.x, j.z)) ? ef('rotas_cidade') : 0)), 1); this.plantas(); this.mudou();
  }
  /** Anda comigo alguém desses ofícios? Quem rodava a cidade mostra o caminho; quem trabalhava em repartição diz onde fica cada uma. */
  guia(oficios) { const j = this.sim.jogador; return (this.sim.npcs?.lista || []).some((s) => s.vivo && s.segue && oficios.includes(s.profissao) && Math.hypot(s.x - j.x, s.z - j.z) < 30); }
  /** Servidor público conhece a planta: prédio público carregado por perto entra no mapa sem ter sido visitado. */
  plantas(setor, guia = false) { const h = this.sim.habilidades; if (!(guia || h?.efeito?.('plantas') > 0) || this.sim.jogador !== this.dono) return; const P = this.sim.dados.predios; for (const s of setor ? [setor] : this.sim.mundo.setores?.values?.() || []) for (const p of Object.values(s.predios || {})) if (p && P[p.tipo]?.plano === 'publico' && p.tipo !== 'hotel' && p.tipo !== 'predio_comercial' && !this.fichas.has(p.id)) this.conhecer({ id: p.id, nome: this.nomeProprio(p), tipo: p.tipo, x: Math.round((p.x0 + p.x1) / 2), z: Math.round((p.z0 + p.z1) / 2), k: 0, via: 'mapa' }); }
  salvar() {
    return { vistos: compactar(this.vistos), lugares: [...this.fichas.values()].map((f) => [f.id, f.nome, f.tipo, f.x, f.z, f.k, VIAS.indexOf(f.via), f.dia, f.total, f.vistos, (f.saqueado ? 1 : 0) | (f.seguro ? 2 : 0) | (f.perigo ? 4 : 0) | (f.fixo ? 8 : 0), f.apelido]), rotas: this.rotas, rastro: this.rastro, regioes: [...this.regioes], fechadas: this.fechadas, ultimoId: this.ultimoId, medoEm: Math.max(this.medoEm, -1), sonoBom: this.sonoBom };
  }
  carregar(d) {
    if (!d || typeof d !== 'object') return; const q = this.eq; this.vistos = expandir(d.vistos, BX * BZ); this.fichas.clear();
    for (const l of Array.isArray(d.lugares) ? d.lugares.slice(0, q.max_lugares) : []) { if (!Array.isArray(l) || typeof l[0] !== 'string' || typeof l[2] !== 'string') continue; const [id, nome, tipo, x, z, k, via, dia, total, vistos, m, apelido] = l; const b = num(m, 0, 15, 0) | 0; this.fichas.set(id, { id, nome: typeof nome === 'string' ? limparTexto(nome, 80) : null, tipo, x: num(x, 0, LARGURA, 0), z: num(z, 0, ALTURA_MAPA, 0), k: num(k, -2, 8, 0), via: VIAS[num(via, 0, 4, 1) | 0], dia: num(dia, 1, 1e6, 1), total: num(total, -1, 1e5, -1), vistos: num(vistos, 0, 1e5, 0), saqueado: !!(b & 1), seguro: !!(b & 2), perigo: !!(b & 4), fixo: !!(b & 8), apelido: typeof apelido === 'string' ? limparTexto(apelido, 40) : null }); }
    this.rotas = (Array.isArray(d.rotas) ? d.rotas : []).filter((r) => r && typeof r.id === 'string' && Array.isArray(r.pontos) && r.pontos.every(Number.isFinite)).slice(0, q.max_rotas).map((r) => ({ id: r.id, nome: limparTexto(r.nome, 40), pontos: r.pontos.slice(0, q.max_pontos_rota * 2 + 2), dia: num(r.dia, 1, 1e6, 1) }));
    this.rastro = (Array.isArray(d.rastro) ? d.rastro : []).filter(Number.isFinite).slice(0, q.max_rastro * 2); this.regioes = new Set((Array.isArray(d.regioes) ? d.regioes : []).filter((r) => typeof r === 'string')); this.fechadas = (Array.isArray(d.fechadas) ? d.fechadas : []).filter((f) => f && Number.isFinite(f.x) && Number.isFinite(f.z)).slice(0, 60); this.ultimoId = num(d.ultimoId, 0, 1e9, 0) | 0; this.medoEm = num(d.medoEm, -1, 1e9, -1e9); this.sonoBom = !!d.sonoBom; this.dono = this.sim.jogador; const p = this.sim.mundo.predio(this.sim.jogador.x, this.sim.jogador.z, this.sim.jogador.k); this.predioAtual = p ? p.id : null; const j = this.sim.jogador; this.bloco = Math.floor(j.z / BLOCO) * BX + Math.floor(j.x / BLOCO); this.mudou();
  }
}
