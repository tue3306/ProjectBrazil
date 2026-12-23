// Ferramentas da equipe de história: achar lugar fora de vista, montar cena com o que existe no mundo e falar com os outros sistemas.
// Regra de ouro: nada aparece na frente do jogador. Todo objeto, corpo ou pessoa que nasce aqui passa por escondido().
import { DX, DZ, PISOS, PISO, OPOSTO, BLOCO } from '../world/tabelas.js';
import { NADA } from '../world/mundo.js';
import { anguloPara } from '../core/contas.js';
import { Sorteio, mistura } from '../core/sementes.js';
import { t, frases } from '../core/texto.js';

const OLHO = 1.55; const AGUA = new Set(['agua_rasa', 'agua_funda'].map((n) => PISO[n]));
const RUA = new Set(['asfalto', 'asfalto_velho', 'calcada', 'pedra_portuguesa', 'paralelepipedo', 'faixa_branca', 'faixa_amarela', 'terra_vermelha', 'terra', 'cimento'].map((n) => PISO[n]));
/** Coisa miúda da natureza ou do chão que uma cena pode afastar sem ninguém dar falta. */
const MIUDO = new Set(['capim', 'arbusto', 'samambaia', 'pedra_pequena', 'saco_lixo', 'cone', 'poca_sangue', 'mofo', 'vidro_quebrado', 'item_chao', 'lixo_solto', 'folhas_secas', 'garrafas_vazias', 'jornal_velho', 'buraco_asfalto', 'rachadura', 'mato_rachadura', 'mancha_oleo', 'marca_pneu', 'marca_arrasto', 'pegadas', 'sapato_perdido', 'roupa_espalhada', 'cinzas', 'pneu_solto', 'tapete']);
export const nomeDoPiso = (i) => PISOS[i];
/** Escolhe a variação n de um texto, sem depender de sorte solta. */
export function variacao(chave, s, valores) { const l = frases(chave); if (!l.length) return chave; const f = l[typeof s === 'number' ? s % l.length : Math.floor(s.n() * l.length)]; return valores ? f.replace(/\{(\w+)\}/g, (tudo, n) => valores[n] ?? tudo) : f; }

/** Papel com texto da história sai do sorteio comum de papéis. */
const papel = (e) => (e?.textoId ? { papel: { c: 'historia' }, ...e } : e?.nome && !e.papel ? { ...e, papel: { nome: e.nome } } : { ...e });

const VISTA_M = 58;
export class Palco {
  constructor(sim) { this.sim = sim; }
  get s() { return this.sim.sementes.para('historia'); }
  get j() { return this.sim.jogador; }
  get m() { return this.sim.mundo; }
  som(tipo, x, z, k = 0, alcance) { const d = this.sim.dados.sons, s = d[tipo] ? tipo : 'batida_porta'; this.sim.som.emitir({ tipo: s, x, z, k, ...(alcance ? { alcance } : d[tipo] ? {} : { alcance: 24 }), fonte: null }); }
  /** Pensamento em voz alta. Cada variação sai uma vez só na partida; gastas todas, fica o silêncio (salvo sempre, para resposta de comando). */
  frase(chave, tom = 'mundo', valores, { sempre = false, ...extra } = {}) { if (this.j.dormindo || !this.j.vivo) return ''; const n = this.inedita(chave, sempre); if (n < 0) return ''; const texto = variacao(chave, n, valores); this.sim.eventos.emitir('frase', { texto, tom, ...extra }); return texto; }
  /** Número de uma variação que ainda não saiu, ou -1. */
  inedita(chave, sempre = true) { const n = frases(chave).length, d = (this.sim.acontecimentos.ditas ??= {}); if (!n) return 0; let usadas = d[chave] ?? 0; const livres = []; for (let i = 0; i < n; i++) if (!(usadas & (1 << i))) livres.push(i); if (!livres.length) { if (!sempre) return -1; usadas = 0; for (let i = 0; i < n; i++) livres.push(i); } const q = this.s.um(livres); d[chave] = usadas | (1 << q); return q; }
  /** Dá para ouvir daqui algo que alcança tantos metros? */
  ouve(x, z, alcance) { return this.j.vivo && !this.j.dormindo && this.dist(x, z) <= alcance; }
  direcao(x, z) { return this.sim.mapa.direcao(this.j.x, this.j.z, x, z); }
  fala(quem, texto, dur) { this.sim.eventos.emitir('fala', { ser: quem, texto, dur: dur ?? Math.max(2.5, texto.length * 0.06) }); }
  cronica(chave, peso, valores) { const texto = variacao(chave, this.s, valores); this.sim.cronica.registrar(texto, peso, { origem: 'historia' }); return texto; }
  dist(x, z) { return Math.hypot(x - this.j.x, z - this.j.z); }

  // ---- enxergar e achar lugar ----------------------------------------------------------------------------------
  /** O jogador consegue ver este ponto agora? (acordado, com linha livre, dentro do alcance da vista) */
  /** Cabe na tela e tem linha de visão. Mais longe que VISTA_M a câmera não mostra nem com o zoom todo aberto. */
  aVista(x, z, k = 0, alto = 1) { const { j, m } = this; if (!j.vivo || j.dormindo) return false; const d = this.dist(x, z); if (d > VISTA_M) return false; const y = m.altura(x, z, k); if (Number.isNaN(y)) return false; return m.ve(j.x, j.z, j.y + OLHO, x, z, y + alto) || m.ve(j.x, j.z, j.y + OLHO, x, z, y + 0.3); }
  escondido(x, z, k = 0, min = 16) { return this.dist(x, z) >= min && !this.aVista(x, z, k); }
  /** Uma área inteira fora de vista (cantos e meio). */
  areaEscondida(x0, z0, w, d, k = 0, min = 16) { for (const [a, b] of [[0.5, 0.5], [0, 0], [1, 0], [0, 1], [1, 1]]) if (!this.escondido(x0 + w * a, z0 + d * b, k, min)) return false; return true; }
  pronto(x, z) { return this.m.pronto(x, z); }
  /** Célula com piso, sem água, sem móvel nem parede no caminho. */
  livre(x, z, k = 0) { x = Math.floor(x); z = Math.floor(z); const { m } = this; if (!m.pronto(x, z) || this.sim.cordao?.serve(x, z) === false || Number.isNaN(m.altura(x, z, k)) || m.solido(x, z, k) || AGUA.has(m.piso(x, z, k))) return false; for (const o of m.objetosEm(x, z, k)) if (!MIUDO.has(o.tipo)) return false; return true; }
  aoAr(x, z) { return !this.m.comodo(x, z, 0) && !this.m.coberto(x, z, 0); }
  ehRua(x, z) { return RUA.has(this.m.piso(x, z, 0)) && !this.sim.aeroporto?.pavimento(x, z); }
  /** Sorteia um ponto entre dmin e dmax do jogador que passe em aceita(x, z). */
  ponto(dmin, dmax, aceita, { tentativas = 60, k = 0, centro = this.j, escondido = true } = {}) { const s = this.s; for (let i = 0; i < tentativas; i++) { const a = s.n() * Math.PI * 2, d = dmin + (dmax - dmin) * Math.sqrt(s.n()); const x = Math.floor(centro.x + Math.sin(a) * d) + 0.5, z = Math.floor(centro.z + Math.cos(a) * d) + 0.5; if (!this.livre(x, z, k) || (aceita && !aceita(x, z))) continue; if (escondido && !this.escondido(x, z, k)) continue; return { x, z, k }; } return null; }
  naRua(dmin, dmax, op) { return this.ponto(dmin, dmax, (x, z) => this.ehRua(x, z) && this.aoAr(x, z), op); }
  /** Prédios carregados cuja beirada está entre dmin e dmax metros. */
  predios(dmin, dmax, filtro, centro = this.j) { const l = []; for (const s of this.m.setores.values()) for (const p of s.predios) { const dx = Math.max(p.x0 - centro.x, 0, centro.x - p.x1), dz = Math.max(p.z0 - centro.z, 0, centro.z - p.z1), d = Math.hypot(dx, dz); if (d >= dmin && d <= dmax && (!filtro || filtro(p, d))) l.push(p); } return l; }
  comodos(p, filtro) { const s = this.m.setores.get(p.setor); return s ? s.comodos.filter((c) => c && c.predio === p.i && (!filtro || filtro(c))) : []; }
  /** Célula livre dentro de um cômodo. */
  noComodo(c, aceita) { const s = this.s; for (let i = 0; i < 24; i++) { const x = s.inteiro(c.x0, c.x1 - 1), z = s.inteiro(c.z0, c.z1 - 1); if (this.m.comodo(x, z, c.k)?.id === c.id && this.livre(x, z, c.k) && (!aceita || aceita(x, z))) return { x, z, k: c.k }; } return null; }
  /** Portas de entrada do prédio: porta num lado que dá para fora. [{ obj, fora: { x, z, k }, dentro: { x, z, k } }] */
  entradas(p) {
    const { m, sim } = this, l = []; const vistos = new Set(); for (const o of m.objetosPerto((p.x0 + p.x1) / 2, (p.z0 + p.z1) / 2, Math.hypot(p.x1 - p.x0, p.z1 - p.z0) / 2 + 2)) {
      if (o.lado === undefined || !sim.dados.moveis[o.tipo].marcas?.includes('porta') || sim.dados.moveis[o.tipo].marcas.includes('portao') || vistos.has(o.id)) continue; vistos.add(o.id);
      const a = { x: o.x, z: o.z, k: o.k }, bx = o.x + DX[o.lado], bz = o.z + DZ[o.lado], kb = m.camadaPerto(bx, bz, m.altura(o.x, o.z, o.k)); if (kb === NADA) continue; const b = { x: bx, z: bz, k: kb }; const pa = m.predio(a.x, a.z, a.k), pb = m.predio(b.x, b.z, b.k); if ((pa?.id === p.id) === (pb?.id === p.id)) continue; const dentro = pa?.id === p.id ? a : b, fora = dentro === a ? b : a; if (pa && pb) continue; l.push({ obj: o, fora, dentro });
    } return l;
  }
  /** Prédio em que a pessoa mais descansou: a casa. */
  casa() { const seg = this.sim.mapa.seguros()[0]; if (!seg) return null; for (const s of this.m.setores.values()) for (const p of s.predios) if (p.id === seg.id) return p; return null; }
  objetosDo(p, filtro) { return this.m.objetosPerto((p.x0 + p.x1) / 2, (p.z0 + p.z1) / 2, Math.hypot(p.x1 - p.x0, p.z1 - p.z0) / 2).filter((o) => o.x >= p.x0 && o.z >= p.z0 && o.x < p.x1 && o.z < p.z1 && (!filtro || filtro(o))); }

  // ---- pôr coisas ----------------------------------------------------------------------------------------------
  /** Põe um objeto se a base inteira estiver livre e no mesmo nível (até 0,9 m). Afasta miudeza. Devolve o objeto ou null. */
  por(tipo, x, z, k = 0, r = 0, extra = {}) {
    x = Math.floor(x); z = Math.floor(z); const { m, sim } = this, def = sim.dados.moveis[tipo]; if (!def) return null; const [w, d] = r % 2 ? [def.tam[1], def.tam[0]] : def.tam; const h = m.altura(x, z, k);
    for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) { if (!m.pronto(x + a, z + b) || !this.livre(x + a, z + b, k) || Math.abs(m.altura(x + a, z + b, k) - h) > 0.9) return null; if (def.solido && Math.floor(this.j.x) === x + a && Math.floor(this.j.z) === z + b && this.j.k === k) return null; }
    if (def.solido) for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) for (const o of [...m.objetosEm(x + a, z + b, k)]) if (MIUDO.has(o.tipo)) m.tirar(o);
    return m.por({ tipo, x, z, k, r: ((r % 4) + 4) % 4, ...extra });
  }
  /** Tenta em volta do ponto até caber. */
  porPerto(tipo, x, z, k = 0, r = 0, extra = {}, raio = 3) { for (let q = 0; q <= raio; q++) for (let b = -q; b <= q; b++) for (let a = -q; a <= q; a++) { if (Math.max(Math.abs(a), Math.abs(b)) !== q) continue; const o = this.por(tipo, x + a, z + b, k, r, extra); if (o) return o; } return null; }
  item(tipo, x, z, k = 0, extra = {}) { if (!this.sim.dados.itens[tipo]) return null; const it = this.sim.itens.criar(tipo, papel(extra)); const o = this.por('item_chao', x, z, k, 0, { item: it, dx: 0, dz: 0 }) || this.porPerto('item_chao', x, z, k, 0, { item: it, dx: 0, dz: 0 }, 2); return o ? it : null; }
  /** Itens vivos para dentro de um objeto montado aqui: 'agua'... lista de [tipo, qtd] ou tipo. */
  itens(lista) { const l = []; for (const e of lista) { const [tipo, n = 1, extra] = Array.isArray(e) ? e : [e]; if (!this.sim.dados.itens[tipo]) continue; for (let i = 0; i < n; i++) l.push(this.sim.itens.criar(tipo, papel(extra))); } return l; }
  sangue(x, z, k = 0, n = 3) { const s = this.s; for (let i = 0; i < n; i++) this.por('poca_sangue', x + s.inteiro(-2, 2), z + s.inteiro(-2, 2), k, s.inteiro(0, 3)); }
  /** Quem andou por aqui, de um ponto a outro. A chuva apaga (acontecimentos.js); dentro de casa, só limpando. */
  pegadas(ax, az, bx, bz, k = 0, desde = this.sim.tempo.minutos) { const dx = bx - ax, dz = bz - az, d = Math.hypot(dx, dz), n = Math.min(16, Math.floor(d)); let q = 0; const r = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 1 : 3) : dz > 0 ? 0 : 2; for (let i = 0; i <= n; i++) if (this.s.chance(0.8) && this.por('pegadas', ax + dx * (n ? i / n : 0), az + dz * (n ? i / n : 0), k, r, { desde: Math.floor(desde) })) q++; return q; }
  /** Rastro de arrasto entre dois pontos, a cada 2 m. */
  arrasto(ax, az, bx, bz, k = 0) { const d = Math.hypot(bx - ax, bz - az), n = Math.min(14, Math.floor(d / 2)); for (let i = 0; i <= n; i++) { const u = n ? i / n : 0; this.por(this.s.chance(0.7) ? 'marca_arrasto' : 'poca_sangue', ax + (bx - ax) * u, az + (bz - az) * u, k, Math.abs(bx - ax) > Math.abs(bz - az) ? 1 : 0); } }
  corpo(x, z, k = 0, extra = {}) { const c = this.por('corpo', x, z, k, this.s.inteiro(0, 3), { sangue: 0.7, estado: 'novo', ...extra }) || this.porPerto('corpo', x, z, k, 0, { sangue: 0.7, estado: 'novo', ...extra }, 2); if (c) this.sangue(c.x, c.z, k, 2); return c; }
  bilhete(chave, x, z, k = 0, extra = {}, tipo = 'bilhete') { return this.por(tipo, x, z, k, 0, { textoId: chave, ...extra }) || this.porPerto(tipo, x, z, k, 0, { textoId: chave, ...extra }, 3); }
  /** Molha o chão e o ar de um cômodo: é o que acorda quem dorme encostado na parede. */
  molharComodo(c, quanto) { const a = this.sim.ambiente.comodo(c); if (a && !Object.isFrozen(a)) { a.umidade = Math.min(1, (a.umidade || 0) + quanto); if ('goteira' in a) a.goteira = Math.max(a.goteira || 0, quanto); } return a; }

  // ---- gente, bicho e carro: pelos sistemas donos, só se eles souberem criar ------------------------------------
  get sabeGente() { return typeof this.sim.npcs.criar === 'function'; }
  gente(d) { if (!this.sabeGente || !this.escondido(d.x, d.z, d.k ?? 0, d.min ?? 14)) return null; const { min, ...resto } = d; return this.sim.npcs.criar({ k: 0, ...resto, y: this.m.altura(d.x, d.z, d.k ?? 0) }) || null; }
  get sabeBicho() { return typeof this.sim.animais.criar === 'function'; }
  bicho(tipo, x, z, extra = {}) { return this.sabeBicho && this.sim.dados.animais[tipo] && this.escondido(x, z, 0, 14) ? this.sim.animais.criar(tipo, { x, z, k: 0, ...extra }) || null : null; }
  /** Carro pelo sistema de veículos. d: { modelo, x, z, ang, ... } Só fora de vista. */
  carro(d) { const V = this.sim.veiculos, modelos = Object.keys(this.sim.dados.veiculos); if (typeof V.criar !== 'function' || !this.escondido(d.x, d.z, 0, 20)) return null; const modelo = this.sim.dados.veiculos[d.modelo] ? d.modelo : this.s.um(modelos.filter((m) => /carro|gol|fusca|sedan|hatch|picape|kombi/.test(m))) || modelos[0]; return V.criar({ k: 0, ang: 0, ...d, modelo }) || null; }
  /** Vários objetos soltos em volta de um ponto. l: [[tipo, quantos, extra?], ...] */
  espalhar(l, x, z, k = 0, raio = 4) { const s = this.s, r = []; for (const [tipo, n = 1, extra] of l) for (let i = 0; i < n; i++) for (let q = 0; q < 6; q++) { const o = this.por(tipo, x + s.entre(-raio, raio), z + s.entre(-raio, raio), k, s.inteiro(0, 3), { ...extra }); if (o) { r.push(o); break; } } return r; }
  /** Nome de gente que não existe em lugar nenhum: { nome, sexo } */
  alguem() { const d = this.sim.dados.sumidos, s = this.s, sexo = s.chance(0.5) ? 'f' : 'm'; return { nome: `${s.um(d[sexo])} ${s.um(d.sobrenomes)}`, sexo }; }
  /** Um serenado que já existe, longe da vista, muda de lugar também longe da vista. Ninguém nasce: ele andou enquanto ninguém olhava. */
  trazer(x, z, k, { raio = 90, ...extra } = {}) { const S = this.sim.serenados; if (!this.escondido(x, z, k, 6)) return null; let m = null, d = raio; for (const s of S.lista) { if (!s.vivo || s.trazido === this.sim.segundos || s.estado !== 'dormente' && s.estado !== 'vagando' || s.agarra || this.aVista(s.x, s.z, s.k)) continue; const q = Math.hypot(s.x - x, s.z - z); if (q < d) { d = q; m = s; } } if (!m) return null; S.tirar(m); const n = S.criar({ tipo: m.tipo, semente: m.semente, traje: m.traje, nome: m.nome, era: m.era, itens: m.itens, aparencia: m.aparencia, x: Math.floor(x) + 0.5, z: Math.floor(z) + 0.5, k, partes: { ...m.partes }, rasteja: m.rasteja, umid: m.umid, estado: 'dormente', acomodar: true, ...extra }); if (n) n.trazido = this.sim.segundos; /* quem acabou de chegar não é movido de novo pela mesma cena */ return n; }
  olhandoPara(ax, az, bx, bz) { return anguloPara(bx - ax, bz - az); }
}
/** Sorteio que não depende da ordem das coisas: mesmo mundo, mesmo resultado. */
export const fixo = (sim, ...partes) => new Sorteio(mistura(sim.semente, 'historia', ...partes));
export { OPOSTO, BLOCO, MIUDO };
