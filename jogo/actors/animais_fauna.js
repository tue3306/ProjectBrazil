// Quem vive onde. Cada setor tem o seu registro: o que nasceu ali, o que ficou, há quanto tempo ninguém olha. Longe, a vida é conta;
// quando a pessoa volta, os dias que passaram são cobrados de uma vez. Urubu e matilha chegam de fora, nunca à vista.
import { Sorteio, mistura } from '../core/sementes.js';
import { limitar } from '../core/contas.js';
import { PISOS } from '../world/tabelas.js';
import { t } from '../core/texto.js';
import { ladoDe } from '../sim/criaturas_util.js';
import { CAPIM, acharAgua } from './animais_atos.js';
import { casaDas, proxima } from './animais_cerebros.js';
import { naAgua } from './animais_corpo.js';

const DIA = 1440, TAM = 128; const chave = (s) => s.sx * 1000 + s.sz; const setorDe = (x, z) => Math.floor(x / TAM) * 1000 + Math.floor(z / TAM);
const CACHORROS = ['cachorro_caramelo', 'cachorro_preto'];
const MORTO = new Set(['corpo', 'corpo_animal']);

/** Em que regiões o bicho anda: lista simples, ou { regiao: peso }. */
const pesoAqui = (r, regiao) => !r ? 1 : Array.isArray(r) ? (r.includes(regiao) ? 1 : 0) : r[regiao] ?? 0;

/** Faixa do gás, na beira do mapa: bicho não nasce para morrer ali. */
const BEIRA = 185, naBeira = (sim, x, z) => { const g = sim.dados.lugares?.grade; return !!g?.mapa && (x < BEIRA || z < BEIRA || x > g.larg * g.lado - BEIRA || z > g.alt * g.lado - BEIRA); };

export class Fauna {
  constructor(sis) { this.sis = sis; this.zerar(); }
  get sim() { return this.sis.sim; }
  zerar() { /** 'sx*1000+sz' → { visto (minuto), bichos: [ficha compacta] } */ this.setores = new Map(); /** Corpos a céu aberto no mapa carregado. */ this.mortos = new Map(); this.comecou = false; /** Matilha em cena: { id, foge, alvo, desde, espera, n0 } */ this.g = null; this.proximaMatilha = 0; this.nm = 0; this.tMatilha = 0; this.sapo = { hora: -1, em: {} }; this.falados = new Set(); }
  ligar() {
    const e = this.sim.eventos; e.em('setor:entrou', ({ setor }) => { this.#cadaveres(setor); if (this.comecou && !this.sim.carregando) this.#entrou(setor); }); e.em('setor:saindo', ({ setor }) => this.#saindo(setor));
    e.em('objeto:novo', ({ obj }) => { if (MORTO.has(obj.tipo)) this.mortos.set(obj.id, obj); }); e.em('objeto:saiu', ({ obj }) => { this.mortos.delete(obj.id); });
    e.em('jogador:nasceu', ({ jogador: j }) => { for (const a of [...this.sis.lista, ...this.sis.guardados]) if (a.ficha.grupo === 'peconhento' && Math.hypot(a.x - j.x, a.z - j.z) < 12) this.sis.tirar(a); });
  }
  comecar() { const mortos = this.mortos; this.zerar(); this.mortos = mortos; this.comecou = true; const B = this.sis.B.matilha; this.proximaMatilha = this.sim.tempo.minutos + (B.desde_dia - 1) * DIA; for (const s of this.sim.mundo.setores.values()) { this.#cadaveres(s); this.#entrou(s); } }
  #cadaveres(s) { for (const id of s.ids) { const o = this.sim.mundo.objetos.get(id); if (o && MORTO.has(o.tipo)) this.mortos.set(id, o); } }

  // ---- entrar e sair do mapa -----------------------------------------------------------------------------------------
  #entrou(s) { const c = chave(s), reg = this.setores.get(c), agora = this.sim.tempo.minutos; if (!reg) { this.setores.set(c, { visto: agora, bichos: [] }); this.#povoar(s); return; } this.#voltar(s, reg, agora); }
  #saindo(s) {
    const c = chave(s), agora = this.sim.tempo.minutos; const reg = this.setores.get(c) || { visto: agora, bichos: [] }; reg.visto = agora; const dentro = (a) => a.x >= s.x0 && a.x < s.x0 + TAM && a.z >= s.z0 && a.z < s.z0 + TAM; const { sis } = this;
    for (const a of [...sis.lista, ...sis.guardados]) { if (!dentro(a) || a.montado || a.colo || a.atrelado || a.noCarro) continue; if (a.vivo && !a.matilha && a.especie !== 'urubu') reg.bichos.push({ ...sis.compacto(a), ate: a.escondidoAte ?? undefined, onde: a.onde || undefined }); sis.tirar(a); } this.setores.set(c, reg); for (const id of s.ids) this.mortos.delete(id);
  }
  #voltar(s, reg, agora) {
    const l = reg.bichos; reg.bichos = []; const dias = Math.max(0, agora - reg.visto) / DIA; const { sis } = this, novos = []; for (const q of l) { const a = sis.criar({ ...q, tipo: q.especie, guardado: q.ate !== undefined && q.ate > agora }); if (!a) continue; if (a && q.ate > agora) { a.escondidoAte = q.ate; a.onde = q.onde || null; a.estado = 'escondido'; } novos.push(a); }
    if (dias > 0.05) this.#passouTempo(s, novos, dias); reg.visto = agora; if (dias > this.sis.B.fauna.repovoa_dias) this.#habitat(s, new Sorteio(mistura(this.sim.semente, 'volta', s.sx, s.sz, Math.floor(agora / DIA))), new Set(novos.filter((a) => a.vivo).map((a) => a.especie)));
  }
  /** Os dias em que ninguém olhou: come o que tem no cocho, no pasto ou no mato; quem estava preso sem nada paga por isso. */
  #passouTempo(s, l, dias) {
    const { sis, sim } = this, F = sis.B.fora, S = sis.r, m = sim.mundo; const cochos = []; for (const id of s.ids) { const o = m.objetos.get(id); if (o?.tipo === 'cocho' && (o.comida > 0 || o.agua_l > 0)) cochos.push(o); }
    for (const a of l) {
      const f = a.ficha; if (f.grupo === 'silvestre' || f.grupo === 'praga' || f.grupo === 'peconhento') { a.fome = S.entre(0.1, 0.55); a.sede = S.entre(0, 0.3); a.corpo = limitar(a.corpo + S.entre(-0.12, 0.12), 0.25, 0.95); a.medo = 0; a.sangra = 0; continue; }
      const cercado = sim.plantio.cercado({ x: Math.floor(a.x), z: Math.floor(a.z), k: a.k }); let pasto = 0; for (let i = 0; i < 16; i++) { const v = CAPIM[m.piso(a.x + S.entre(-9, 9), a.z + S.entre(-9, 9), a.k)]; if (v) pasto += v / 16; } const agua = !cercado || !!acharAgua(sis, a, 20); const casa = f.cerebro === 'galinha' ? casaDas(sis, a) : null; let falta = Math.min(dias, F.max_dias);
      while (falta > 0 && a.vivo) {
        const d = Math.min(1, falta); falta -= d; sis.envelhecer(a, d * DIA); if (!a.vivo) break; if (agua) a.sede = Math.min(a.sede, 0.25); if (pasto > 0.1 && f.dieta.pasto) a.fome = Math.max(0.12, a.fome - d * pasto * 1.6); const cheio = f.kcal_dia * (0.3 + 0.7 * a.porte) * f.fome_dias;
        for (const c of cochos) { if (Math.hypot(c.x - a.x, c.z - a.z) > 30) continue; if (c.comida > 0 && a.fome > 0.1) { const k = Math.min(c.comida, a.fome * cheio); sis.comer(a, k); c.comida -= k; } if (c.agua_l > 0 && a.sede > 0.1) { const L = Math.min(c.agua_l, a.sede * f.agua_dia_l * (0.3 + 0.7 * a.porte) * f.sede_dias); sis.beber(a, L); c.agua_l -= L; } }
        if (!cercado && f.cerebro !== 'pasto' && S.chance(F.acha_dia[f.cerebro] ?? 0.5)) a.fome = Math.max(0, a.fome - S.entre(0.3, 0.7)); if (f.cerebro === 'galinha') { a.fome = Math.max(0, a.fome - d * F.cisca_dia); if (d >= 1 && this.querBotar(a) && !a.chocando) this.porOvo(a, casa, sim.tempo.minutos - falta * DIA); }
        const pega = (f.massa_kg < 6 ? F.pega_dia : a.porte < 0.6 ? F.pega_dia * 0.5 : 0) * (casa?.fechado ? 0.05 : cercado ? 0.4 : 1) * d; if (f.grupo !== 'companheiro' && S.chance(pega)) { this.#levado(a); break; } if (d >= 1) sis.virarDia(a); if (a.fora) break;
      }
      if (a.vivo && !a.fora && !this.sis.guardados.includes(a) && a.ordem !== 'ficar') { const q = this.livrePerto(a.lar?.x ?? a.x, a.lar?.z ?? a.z, a.k, cercado ? 2 : 7, S); if (q && (!cercado || Math.hypot(q.x - a.x, q.z - a.z) < 0.1)) { a.x = a.xa = q.x; a.z = a.za = q.z; a.y = a.ya = m.alturaSuave(a.x, a.z, a.k) || a.y; } }
    }
    for (const c of cochos) m.mudar(c, { comida: Math.max(0, Math.round(c.comida || 0)), agua_l: Math.max(0, c.agua_l || 0) });
  }
  /** Um bicho do mato levou: às vezes sobra o corpo, às vezes só o sangue. */
  #levado(a) { const { x, z, k, especie } = a, m = this.sim.mundo; this.sis.matar(a, 'bicho'); if (this.sis.r.chance(0.6)) { const o = m.objetosEm(Math.floor(x), Math.floor(z), k).find((q) => q.tipo === 'corpo_animal' && q.especie === especie); if (o) m.tirar(o); } m.por({ tipo: 'poca_sangue', x: Math.floor(x), z: Math.floor(z), k, r: 0, de: especie }); }

  // ---- povoar pela primeira vez -------------------------------------------------------------------------------------------
  livrePerto(x, z, k, raio, S = this.sis.r) { const m = this.sim.mundo; for (let i = 0; i < 24; i++) { const r = i === 0 ? 0 : S.entre(0.4, raio), g = S.entre(-Math.PI, Math.PI), px = Math.floor(x + Math.sin(g) * r) + 0.5, pz = Math.floor(z + Math.cos(g) * r) + 0.5; if (!Number.isNaN(m.altura(px, pz, k)) && !m.solido(Math.floor(px), Math.floor(pz), k)) return { x: px, z: pz, k }; } return null; }
  #povoar(s) {
    const { sis, sim } = this, S = new Sorteio(mistura(sim.semente, 'fauna', s.sx, s.sz)), F = sis.B.fauna, dia = sim.tempo.dia, m = sim.mundo, qt = limitar(Number(sim.opcoes.fauna ?? 1), 0, 3); const ja = new Set(); const luz = sim.tempo.hora >= 6.5 && sim.tempo.hora < 17.5;
    for (const p of s.pontos || []) {
      if (p.tipo !== 'bicho') continue; const especie = p.especie === 'cachorro' ? S.um(CACHORROS) : p.especie; const f = sim.dados.animais[especie]; if (!f) continue; const k = p.k ?? 0, n = Math.min(12, p.qtd || 1); ja.add(especie);
      for (let i = 0; i < n; i++) {
        const q = this.livrePerto(p.x, p.z, k, 1 + n * 0.7, S); if (!q) continue; if (especie === 'urubu') { if (luz) this.#urubu(q.x + S.entre(-8, 8), q.z + S.entre(-8, 8), { centro: { x: p.x, z: p.z }, alt: 14 + S.entre(0, 6) }); continue; }
        const preso = !p.guarda && f.grupo === 'criacao'; if (preso && S.chance(Math.min(F.morta_max, (dia - 1) * F.morta_dia))) { m.por({ tipo: S.chance(0.5) ? 'ossada' : 'corpo_animal', x: Math.floor(q.x), z: Math.floor(q.z), k, r: S.inteiro(0, 3), especie, porte: 1, pelagem: S.um(f.cores), magro: 0.8, morreu: Math.floor(sim.tempo.minutos - S.entre(1, 6) * DIA), causa: 'fome', comido: S.entre(0, 0.7) }); continue; }
        this.#nascer(especie, q, S, { guarda: !!p.guarda, manso: p.manso ?? preso, porte: i > 1 && S.chance(0.25) ? S.entre(0.3, 0.7) : 1, corpo: limitar(S.entre(0.4, 0.8) - (preso ? dia * 0.01 : 0), 0.18, 0.9) });
      }
    }
    if (qt <= 0) return; this.#habitat(s, S, ja, qt); const casas = s.predios?.length || 0;
    if (casas) { const lote = (l, especies, extra) => { let v = l * qt; while (v > 0) { if (S.n() < v) { const x = s.x0 + S.entre(4, TAM - 4), z = s.z0 + S.entre(4, TAM - 4); const q = this.livrePerto(x, z, 0, 5, S); if (q && !m.comodo(q.x, q.z, 0) && !naAgua(m, q.x, q.z, 0)) this.#nascer(S.um(especies), q, S, { corpo: limitar(S.entre(0.35, 0.75) - dia * 0.004, 0.2, 0.8), porte: S.chance(0.12) ? S.entre(0.3, 0.6) : 1, ...extra }); } v -= 1; } }; const cheio = Math.min(1, casas / 10); if (!ja.has('cachorro_caramelo') && !ja.has('cachorro_preto')) lote(F.cachorro_setor * cheio, CACHORROS); if (!ja.has('gato')) lote(F.gato_setor * cheio, ['gato']); }
    this.#frestas(s, S, qt);
  }
  /** Rato no lixo, escorpião e aranha no entulho, galinha no galinheiro. Ficam dentro até a hora deles. */
  #frestas(s, S, qt) {
    const { sis, sim } = this, F = sis.B.fauna, m = sim.mundo; let ratos = 0, miudos = 0, gal = 0; const escuro = sim.tempo.hora >= 18 || sim.tempo.hora < 6;
    for (const id of s.ids) { const o = m.objetos.get(id); if (!o || o.k < 0) continue; const lixo = o.tipo === 'saco_lixo' || o.tipo === 'cacamba_lixo', velho = o.tipo === 'entulho' || o.tipo === 'pilha_lenha' || o.tipo === 'tijolos';
      if (lixo && ratos < F.ratos_max && S.chance(F.rato_lixo * qt)) { for (let i = S.inteiro(1, 3); i > 0; i--) { ratos++; const q = this.livrePerto(o.x + 0.5, o.z + 0.5, o.k, 2, S); if (q) this.#guardar(this.#nascer('rato', q, S), escuro ? 0 : proxima(sis, 18.2 + S.n() * 2), o.id); } }
      else if (velho && miudos < F.miudos_max && S.chance(F.miudo_entulho * qt)) { miudos++; const q = this.livrePerto(o.x + 0.5, o.z + 0.5, o.k, 1.5, S); if (q) this.#guardar(this.#nascer(S.chance(0.55) ? 'escorpiao' : 'aranha', q, S), escuro ? 0 : proxima(sis, 18.6 + S.n() * 3), o.id); }
      else if (o.tipo === 'galinheiro' && gal < 2 && !sis.lista.some((a) => a.ficha.cerebro === 'galinha' && Math.hypot(a.x - o.x, a.z - o.z) < 14) && S.chance(Math.max(0.08, F.galinheiro_vivo - sim.tempo.dia * 0.02))) { gal++; for (let i = S.inteiro(2, 5); i > 0; i--) { const q = this.livrePerto(o.x + 1, o.z + 2.4, o.k, 2.5, S); if (q) this.#nascer(i === 1 && S.chance(0.6) ? 'galo' : 'galinha', q, S, { manso: true }); } } }
  }
  #guardar(a, ate, obj) { if (a && ate) this.sis.esconder(a, ate, { obj }); }
  #nascer(especie, q, S, extra = {}) { const { sim, sis } = this, v = Number(sim.opcoes.animais_infectados ?? 0) || 0; const f = sim.dados.animais[especie]; const I = sis.B.infectado; const doente = v > 0 && I.especies.includes(f.cerebro) && S.chance(Math.min(1, v) * I.chance * Math.min(1, sim.tempo.dia / I.dia_cheio)); return sis.criar({ tipo: especie, x: q.x, z: q.z, k: q.k, infectado: doente, ...extra }); }
  /** Bicho do mato: quantos cabem depende do chão que o setor tem. */
  #habitat(s, S, ja, qt = 1) {
    const { sim } = this, m = sim.mundo, macro = sim.clima.macro(s.x0 + 64, s.z0 + 64); const regiao = this.regiaoEm(s.x0 + 64, s.z0 + 64); const amostra = []; for (let i = 0; i < 90; i++) { const x = s.x0 + S.inteiro(1, TAM - 2), z = s.z0 + S.inteiro(1, TAM - 2); if (naBeira(sim, x, z)) continue; amostra.push({ x, z, piso: PISOS[m.piso(x, z, 0)] }); } if (!amostra.length) return;
    for (const [especie, f] of Object.entries(sim.dados.animais)) {
      const h = f.habitat; let aqui = 1; if (!h || ja.has(especie) || !h.macros.includes(macro) || !(aqui = pesoAqui(h.regioes, regiao)) || (h.maximo && this.#quantos(especie) >= h.maximo)) continue; let soma = 0; const bons = []; for (const c of amostra) { const w = h.pisos[c.piso]; if (w) { soma += w; bons.push(c); } } if (!bons.length) continue; let v = h.por_setor * Math.min(1, (soma / amostra.length) * 2.2) * qt * aqui; const cabe = bons.filter((c) => (!h.agua_m || this.#aguaPerto(c.x, c.z, h.agua_m)) && (!h.arvore || this.#arvore(c.x, c.z)) && (!h.longe_de_casa_m || !this.#casaPerto(s, c.x, c.z, h.longe_de_casa_m)) && (!h.perto_de_casa_m || this.#casaPerto(s, c.x, c.z, h.perto_de_casa_m)) && !m.comodo(c.x, c.z, 0) && !m.solido(c.x, c.z, 0)); if (!cabe.length) continue;
      if (h.agua_m) v = Math.max(v, h.por_setor * 0.45 * qt); while (v > 0) { if (S.n() < v) { const c = S.um(cabe); if (!this.sis.aVista(c.x, c.z, 0)) for (let i = Math.min(S.inteiro(...h.bando), h.maximo ? h.maximo - this.#quantos(especie) : 99); i > 0; i--) { const q = this.livrePerto(c.x + 0.5, c.z + 0.5, 0, h.raio_m ?? 4, S); if (q && !m.comodo(q.x, q.z, 0) && (f.nada || !naAgua(m, q.x, q.z, 0) || f.cerebro === 'garca')) { const solta = f.grupo === 'criacao'; if (solta && i === 1 && S.chance(Math.min(0.5, sim.dados['balance/criaturas'].bichos.fauna.morta_solta + sim.tempo.dia * sim.dados['balance/criaturas'].bichos.fauna.morta_dia))) { m.por({ tipo: sim.tempo.dia > 6 && S.chance(0.5) ? 'ossada' : 'corpo_animal', x: Math.floor(q.x), z: Math.floor(q.z), k: 0, r: S.inteiro(0, 3), especie, porte: 1, pelagem: S.um(f.cores), magro: 0.5, morreu: Math.floor(sim.tempo.minutos - S.entre(0.3, 3) * DIA), causa: 'mordida', comido: S.entre(0.05, 0.6) }); continue; } /* uma do bando não passou da noite: é dela o urubu */ this.#nascer(especie, q, S, { ...(solta ? { manso: S.entre(0.12, 0.38), corpo: limitar(S.entre(0.5, 0.9) - sim.tempo.dia * 0.003, 0.25, 0.9) } : {}), ...(i > 2 && S.chance(0.35) ? { porte: S.entre(0.25, 0.6) } : {}) }); } } } v -= 1; }
    }
  }
  #quantos(especie) { let n = 0; for (const a of this.sis.lista) if (a.especie === especie) n++; for (const a of this.sis.guardados) if (a.especie === especie) n++; return n; }
  /** Região do mapa naquele ponto ('cerrado', 'serra_mata'…), pela grade de lugares.json, ou null. */
  regiaoEm(x, z) { const g = this.sim.dados.lugares?.grade; if (!g?.mapa) return null; if (!this.grade) { this.grade = []; const re = /(\d*)([a-z])/g; let q; while ((q = re.exec(g.mapa))) for (let i = Number(q[1] || 1); i > 0; i--) this.grade.push(q[2].charCodeAt(0) - 97); } const c = Math.floor(x / g.lado), l = Math.floor(z / g.lado); return c < 0 || l < 0 || c >= g.larg || l >= g.alt ? null : g.regioes[this.grade[l * g.larg + c]] ?? null; }
  #aguaPerto(x, z, r) { const m = this.sim.mundo; if (naAgua(m, x, z, 0)) return true; for (let i = 0; i < 12; i++) for (const q of [0.35, 0.7, 1]) { const g = (i / 12) * Math.PI * 2; if (naAgua(m, x + Math.sin(g) * r * q, z + Math.cos(g) * r * q, 0)) return true; } return false; }
  #arvore(x, z) { const { mundo, dados } = this.sim; return mundo.objetosPerto(x, z, 9, 0).some((o) => dados.moveis[o.tipo]?.marcas?.includes('arvore')); }
  #casaPerto(s, x, z, r) { return (s.predios || []).some((p) => p && x > p.x0 - r && x < p.x1 + r && z > p.z0 - r && z < p.z1 + r); }
  /** Um lugar no chão, fora de casa e fora da vista, entre as distâncias. */
  escondido(dmin, dmax) { const { sim, sis } = this, j = sim.jogador, m = sim.mundo, S = sis.r; for (let i = 0; i < 50; i++) { const g = S.entre(-Math.PI, Math.PI), d = S.entre(dmin, dmax), x = Math.floor(j.x + Math.sin(g) * d) + 0.5, z = Math.floor(j.z + Math.cos(g) * d) + 0.5; if (!m.pronto(x, z) || Number.isNaN(m.altura(x, z, 0)) || m.solido(Math.floor(x), Math.floor(z), 0) || m.comodo(x, z, 0) || naAgua(m, x, z, 0) || sis.aVista(x, z, 0)) continue; return { x, z, k: 0 }; } return null; }

  // ---- o relógio da fauna ---------------------------------------------------------------------------------------------------
  passo(dt) { if (this.g && (this.tMatilha -= dt) <= 0) { this.tMatilha = 1; this.#guiar(); } }
  minuto(min) { if (min % 3 === 0) this.#urubus(); }
  hora() { this.#chegaMatilha(); this.#quemFicou(); this.sapo.hora = -1; }
  dia() { for (const a of [...this.sis.lista, ...this.sis.guardados]) if (this.querBotar(a)) a.ovo = 1; }
  querBotar(a) { const p = a.ficha.produz?.ovo_dia; return !!p && a.vivo && a.porte >= 1 && a.sexo === 'f' && !a.chocando && a.corpo > 0.35 && a.fome < 0.8 && a.sede < 0.75 && this.sis.r.chance(p * (0.4 + 0.6 * a.corpo)); }
  /** Ovo no ninho do galinheiro, ou no chão, para quem achar. Com galo por perto e o ninho esquecido, ela choca. */
  porOvo(a, g, quando = this.sim.tempo.minutos) { a.ovo = 0; const m = this.sim.mundo; quando = Math.floor(quando); if (!g) { this.sim.itens.largar(this.sim.itens.criar('ovo', { nasc: quando }), a.x, a.z, a.k); return; } const V = this.sis.B.ninho, ovos = [...(g.ovos || []), quando].slice(-V.cabe); const galo = this.sis.lista.concat(this.sis.guardados).some((q) => q.especie === 'galo' && q.vivo && Math.hypot(q.x - g.x, q.z - g.z) < 18); if (galo && ovos.length >= V.choca_com && quando - ovos[0] > V.choca_dias * DIA && this.sis.r.chance(V.choca_chance)) { a.chocando = { ovos: ovos.length, nasce: this.sim.tempo.minutos + a.ficha.cria.gestacao_dias * DIA / this.sis.pressa }; m.mudar(g, { ovos: [] }); return; } m.mudar(g, { ovos }); }
  /** Corpo comido até o fim. Quem carregava alguma coisa continua carregando. */
  virarOssada(o) { const m = this.sim.mundo; this.mortos.delete(o.id); if (o.tipo === 'corpo' && (o.itens?.length || o.vestindo || o.pessoa)) { m.mudar(o, { comido: 1, roido: true }); return; } const { id, tipo, comido, ...resto } = o; m.tirar(o); m.por({ ...resto, tipo: 'ossada' }); }

  // ---- urubu ---------------------------------------------------------------------------------------------------------------------
  #urubu(x, z, { centro, corpo, alt }) { const a = this.sis.criar({ tipo: 'urubu', x, z, k: 0, voando: true, confianca: 0, fome: 0.5 }); if (!a) return null; a.centro = centro || null; a.corpoAlvo = corpo || null; a.y = a.ya = (this.sim.mundo.altura(x, z, 0) || 0) + alt; a.estado = 'circulando'; return a; }
  #urubus() {
    const { sim, sis } = this, U = sis.B.urubu, j = sim.jogador, h = sim.tempo.hora; if (h < U.de || h > U.ate || !this.mortos.size || !j.vivo) return; if (sim.clima.agora(j.x, j.z).chuva > 0.35) return; const agora = sim.tempo.minutos; let total = 0; const conta = new Map(); for (const a of sis.lista) if (a.especie === 'urubu') { total++; if (a.corpoAlvo) conta.set(a.corpoAlvo, (conta.get(a.corpoAlvo) || 0) + 1); }
    for (const o of this.mortos.values()) {
      const c = sim.mundo.centro(o), d = Math.hypot(c.x - j.x, c.z - j.z); if (d > U.alcance_m || o.comido >= 1 || o.k !== 0 || agora - (o.morreu ?? -1e9) < U.depois_h * 60 || sim.mundo.coberto(o.x, o.z, o.k)) continue; const massa = o.especie ? sim.dados.animais[o.especie]?.massa_kg * (o.porte || 1) : 62; if (!(massa >= U.massa_min)) continue; const n = conta.get(o.id) || 0;
      if (n && !this.falados.has(o.id) && d > 14 && sis.lista.some((a) => a.corpoAlvo === o.id && a.estado === 'circulando' && Math.hypot(a.x - c.x, a.z - c.z) < 20)) { this.falados.add(o.id); sis.dizer('urubu_roda', { lado: ladoDe(c.x - j.x, c.z - j.z) }, 'medo', 90); } if (total >= U.maximo || n >= Math.min(U.por_corpo, 1 + massa / 16) || !sis.r.chance(U.chega)) continue;
      const g = sis.r.entre(-Math.PI, Math.PI), r = sis.r.entre(...U.nasce_m); const x = j.x + Math.sin(g) * r, z = j.z + Math.cos(g) * r; if (this.#urubu(x, z, { corpo: o.id, centro: { x: c.x, z: c.z }, alt: sis.r.entre(18, 26) })) { total++; conta.set(o.id, n + 1); }
    }
  }
  // ---- sapo: sabe da chuva antes da nuvem -----------------------------------------------------------------------------------------
  /** null, ou { em: horas até a chuva } (0 = já chove ou a terra ainda está molhada). */
  saposCantam(a) { const { sim } = this, h = sim.tempo.hora; if (this.sapo.hora !== Math.floor(h)) { this.sapo.hora = Math.floor(h); this.sapo.em = {}; } const macro = sim.clima.macro(a.x); if (this.sapo.em[macro] === undefined) this.sapo.em[macro] = this.#chuvaEm(a.x); const em = this.sapo.em[macro]; if (em === null) return null; if (em === 0 && h > 6 && h < 17) return null; return { em }; }
  #chuvaEm(x) { const { clima, tempo, dados } = this.sim, r = clima.regiao(x), S = this.sis.B.sapo; if (!r?.ceu) return null; if (r.v.chuva > 0.08 || r.v.molhado > 0.55) return 0; r.ceu.garantir(tempo.minutos, tempo.minutos + S.antes_h * 60 + 60); for (let q = 1; q <= S.antes_h; q++) if (dados.climas[r.ceu.segmentoEm(tempo.minutos + q * 60).e]?.molha) return q; return null; }
  sapoCantou(a, canta) { if (canta.em > 0 && this.sis.distancia(a) < 45) this.sis.dizer('sapo_chuva', null, 'mundo', 600); }

  // ---- matilha -------------------------------------------------------------------------------------------------------------------------
  matilha(id) { return this.g && this.g.id === id ? this.g : null; }
  #chegaMatilha() { const { sim, sis } = this, B = sis.B.matilha, h = sim.tempo.hora, j = sim.jogador, op = Number(sim.opcoes.matilha ?? 1); if (this.g || !(op > 0) || !j.vivo || sim.tempo.minutos < this.proximaMatilha || !(h >= B.de || h < B.ate - 2)) return; const cheiro = Math.min(1, sim.itens.fedor?.().total || 0); if (!sis.r.chance(B.chance_h * op * (1 + cheiro)) || !sim.acontecimentos.folga()) return; if (this.chamarMatilha()) sim.acontecimentos.apertoEm = sim.tempo.minutos; }
  /** Traz a matilha de fora da vista. Devolve o grupo, ou null se não há por onde chegar. */
  chamarMatilha(n) { const { sis, sim } = this, B = sis.B.matilha, S = sis.r; const p = this.escondido(...B.nasce_m); if (!p) return null; const id = 'm' + ++this.nm; n ??= S.inteiro(...B.tamanho); const l = []; for (let i = 0; i < n; i++) { const q = this.livrePerto(p.x, p.z, 0, 4) || p; const a = sis.criar({ tipo: S.um(CACHORROS), x: q.x, z: q.z, k: 0, matilha: id, fome: S.entre(0.6, 0.95), corpo: S.entre(0.2, 0.5), confianca: 0, sujeira: 1, perso: { coragem: S.entre(0.45, 0.95), latidor: S.entre(0.3, 0.9), apego: 0.1, teimosia: 0.9, esperteza: S.entre(0.3, 0.9) } }); if (a) l.push(a); } if (!l.length) return null; this.g = { id, foge: false, alvo: null, desde: sim.segundos, espera: 0, n0: l.length }; if (S.chance(0.6)) sis.som(l[0], 'longe'); sis.dizer('uivo', { lado: ladoDe(p.x - sim.jogador.x, p.z - sim.jogador.z) }, 'medo', 200); return this.g; }
  #guiar() {
    const { sis, sim } = this, g = this.g, B = sis.B.matilha; const l = sis.lista.filter((a) => a.matilha === g.id && a.vivo); const h = sim.tempo.hora; if (!l.length) { this.g = null; this.proximaMatilha = sim.tempo.minutos + sis.r.entre(...B.descanso_dias) * DIA; return; } let medo = 0; for (const a of l) medo += a.medo / l.length; const chefe = l[0];
    if (!g.foge && (l.length <= g.n0 * 0.5 || medo > B.medo_foge || chefe.vida < chefe.ficha.vida * 0.4 || (h >= B.ate && h < B.de))) { g.foge = true; for (const a of l) { a.faz = null; a.perigo = a.perigo || { ser: sim.jogador, x: sim.jogador.x, z: sim.jogador.z, d: 9, nota: 0.9, quando: sim.segundos }; } sis.som(chefe, 'dor'); if (sis.distancia(chefe) < 40) sis.dizer('matilha_vai', null, 'mundo', 60); } if (g.alvo && (g.alvo.vivo === false || g.alvo.fora)) g.alvo = null;
    if (g.foge) for (const a of l) { a.medo = Math.max(a.medo, 0.8); if (a.perigo) a.perigo.quando = sim.segundos; if (sis.distancia(a) > B.some_m && !sis.aVista(a.x, a.z, a.k)) sis.tirar(a); }
  }

  // ---- quem ficou para trás -------------------------------------------------------------------------------------------------------------
  /** Cachorro perdido volta pelo faro, magro e sujo, se for esperto e gostar da pessoa. */
  #quemFicou() {
    const { sis, sim } = this, j = sim.jogador, T = sis.B.trato; if (!j.vivo || j.veiculo) return; const agora = sim.tempo.minutos;
    for (const reg of this.setores.values()) for (let i = reg.bichos.length - 1; i >= 0; i--) {
      const q = reg.bichos[i]; if (q.dono !== 'jogador' || q.ordem === 'ficar' || q.ordem === 'guardar' || sim.dados.animais[q.especie].grupo !== 'companheiro') continue; const d = Math.hypot(q.x - j.x, q.z - j.z); if (d > T.volta_m || !sis.r.chance(T.volta_h * (0.3 + q.perso.esperteza * 0.6 + q.perso.apego * 0.4) * (q.confianca || 0))) continue; const p = this.escondido(35, 65); if (!p) continue;
      reg.bichos.splice(i, 1); const h = (agora - reg.visto) / 60; const a = sis.criar({ ...q, tipo: q.especie, ...p, ordem: 'seguir', perdido: null, guardado: false }); if (!a) continue; sis.envelhecer(a, Math.min(h * 60, 4 * DIA)); if (!a.vivo) continue; a.sujeira = 1; a.fome = Math.max(a.fome, 0.6); sis.dizer('voltou', { nome: sis.nomeDe(a) }, 'mundo', 0); sim.mente.aliviar({ tristeza: 0.08, solidao: 0.08 });
    }
  }
  longeDoJogador() { const l = []; for (const reg of this.setores.values()) for (const q of reg.bichos) if (q.dono === 'jogador') l.push({ ...q, vivo: true, longe: true, tipo: q.especie, ficha: this.sim.dados.animais[q.especie], aparencia: { pelagem: q.pelagem, magro: 1 - (q.corpo ?? 0.5), porte: q.porte } }); return l; }
  semDono() { for (const reg of this.setores.values()) for (const q of reg.bichos) if (q.dono === 'jogador') { q.dono = null; q.ordem = null; } }
  morreu() { if (this.g) this.tMatilha = 0; }
  sinais() { const { sis, sim } = this, l = [], j = sim.jogador; const u = sis.lista.filter((a) => a.especie === 'urubu' && a.estado === 'circulando'); if (u.length) { const x = u.reduce((s, a) => s + (a.centro?.x ?? a.x), 0) / u.length, z = u.reduce((s, a) => s + (a.centro?.z ?? a.z), 0) / u.length; l.push(t('criaturas.bicho.sinal.urubu', { lado: ladoDe(x - j.x, z - j.z), n: u.length })); } const canta = sis.lista.some((a) => a.especie === 'sapo' && a.estado === 'cantando' && sis.distancia(a) < 45); if (canta && this.saposCantam(j)?.em > 0) l.push(t('criaturas.bicho.sinal.sapo')); if (this.g && !this.g.foge) l.push(t('criaturas.bicho.sinal.matilha')); if (sis.lista.some((a) => a.especie === 'mico' && sim.segundos - (a.alarme ?? -99) < 12 && sis.distancia(a) < 50)) l.push(t('criaturas.bicho.sinal.mico')); return l; }

  salvar() { const setores = {}; for (const [c, r] of this.setores) setores[c] = { v: Math.floor(r.visto), b: r.bichos }; return { setores, g: this.g ? { id: this.g.id, foge: this.g.foge, n0: this.g.n0, espera: this.g.espera } : null, nm: this.nm, prox: this.proximaMatilha }; }
  carregar(d) { const mortos = this.mortos; this.zerar(); this.mortos = mortos; this.comecou = true; for (const [c, r] of Object.entries(d?.setores || {})) if (r && Number.isFinite(r.v)) this.setores.set(Number(c), { visto: r.v, bichos: Array.isArray(r.b) ? r.b.filter((q) => q && this.sim.dados.animais[q.especie] && Number.isFinite(q.x) && Number.isFinite(q.z)) : [] }); this.nm = Number(d?.nm) || 0; this.proximaMatilha = Number.isFinite(d?.prox) ? d.prox : 0; if (d?.g?.id) this.g = { id: String(d.g.id), foge: !!d.g.foge, alvo: null, desde: this.sim.segundos, espera: Number(d.g.espera) || 0, n0: Number(d.g.n0) || 3 }; }
  /** Depois de carregar: o que caiu fora do mapa carregado vai para o registro; setor carregado que ninguém povoou nasce agora. */
  acertar() { const { sis, sim } = this; for (const a of [...sis.lista, ...sis.guardados]) if (!sim.mundo.pronto(a.x, a.z) && !a.montado && !a.colo && !a.atrelado) { const c = setorDe(a.x, a.z); const reg = this.setores.get(c) || { visto: sim.tempo.minutos, bichos: [] }; if (!a.matilha && a.especie !== 'urubu') reg.bichos.push({ ...sis.compacto(a), ate: a.escondidoAte ?? undefined, onde: a.onde || undefined }); this.setores.set(c, reg); sis.tirar(a); } for (const s of sim.mundo.setores.values()) { const reg = this.setores.get(chave(s)); if (!reg || reg.bichos.length) this.#entrou(s); } }
}
