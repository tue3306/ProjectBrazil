// Umidade, calor, mofo, goteira, ventilação, sujeira e praga de cada cômodo. Perto do jogador a conta anda por minuto; longe, só quando alguém pergunta.
import { Sistema } from './sistema.js';
import { PlantaDeAr } from './infra_planta.js';
import { Ar } from './ambiente_ar.js';
import { Pragas } from './ambiente_pragas.js';
import { ligarComandosDeAmbiente } from './ambiente_comandos.js';
import { fixo, faixa, numero, estacao, frase } from './infra_base.js';
import { limitar } from '../core/contas.js';
import { t } from '../core/texto.js';
const DIA = 1440, CAMPOS = ['umidade', 'calor', 'mofo', 'ventilado', 'goteira', 'sujeira', 'sereno', 'ratos', 'baratas', 'furo', 'parede', 't'];
const chega = (de, alvo, min, tau) => de + (alvo - de) * (1 - Math.exp(-min / tau)); const casas = (v) => Math.round(v * 1e8) / 1e8; // o mofo anda milésimos por dia: arredondar mais que isto engole o crescimento por minuto

export class Ambiente extends Sistema {
  constructor(sim) {
    super(sim); this.b = sim.dados['balance/infra'].ambiente; this.planta = new PlantaDeAr(sim); this.ar = new Ar(this); this.pragas = new Pragas(this); this.salas = new Map(); this.contas = new Map(); this.perto = []; this.onde = null; this.ditas = {}; this.px = 1e9; this.pz = 0; this.pk = 0;
    this.papel = {}; for (const [id, m] of Object.entries(sim.dados.moveis)) { const q = m.marcas || [], p = q.includes('ninho') ? 'ninho' : q.includes('cadaver') && id !== 'ossada' && id !== 'corpo_ensacado' ? 'cadaver' : q.includes('sangue') ? 'sangue' : /lixo/.test(id) ? 'lixo' : q.includes('ratoeira') ? 'ratoeira' : id === 'desumidificador' ? 'desum' : id === 'silica' ? 'silica' : q.includes('vento') ? 'vento' : id === 'mofo' ? 'mofo' : null; if (p) this.papel[id] = p; }
  }
  ligar() {
    const e = this.sim.eventos, velha = ({ obj }) => { const c = this.sim.mundo.comodo(obj.x, obj.z, obj.k), q = c && this.contas.get(c.id); if (q) q.m = -1e9; };
    e.em('objeto:novo', velha); e.em('objeto:saiu', velha); e.em('objeto:mudou', ({ obj, campos }) => { if (campos.aberta && obj.vedada) this.sim.mundo.mudar(obj, { vedada: false }); if ('itens' in campos) velha({ obj }); });
    e.em('setor:entrou', () => { this.px = 1e9; }); e.em('setor:saiu', ({ setor }) => { for (const c of setor.comodos) if (c) { this.contas.delete(c.id); const s = this.salas.get(c.id); if (s && !s.visto) this.salas.delete(c.id); } this.px = 1e9; });
    this.ar.ligar(); ligarComandosDeAmbiente(this);
  }
  // ---- o estado de um cômodo -----------------------------------------------------------------------------------
  /** Estado do cômodo, criado quando preciso: { umidade 0..1 (some à regional; negativa seca), calor (°C a mais), mofo 0..1, ventilado 0..1, goteira 0..1, sujeira 0..1, sereno 0..1 (mofo do Sereno), ratos 0..1, baratas 0..1, furo 0..1 }. Pode ser mudado por fora; a conta segue dali. */
  comodo(c) { let s = this.salas.get(c.id); if (!s) this.salas.set(c.id, (s = this.#novo(c))); const min = this.sim.tempo.minutos - s.t; if (min >= this.b.roda_min) this.#avancar(s, c, min); return s; }
  predio(c) { return this.sim.mundo.setores.get(c.setor)?.predios[c.predio] || null; }
  /** Como o cômodo estava antes de alguém chegar: sai do estado do prédio, do telhado e da sorte. */
  #novo(c) {
    const b = this.b, u = (n) => fixo(this.sim, n, c.id), p = this.predio(c), est = p?.estado || 'abandonada', mar = this.sim.clima.macro(c.x0, c.z0) === 'litoral'; const s = { umidade: 0, calor: 0, mofo: 0, ventilado: 0.3, goteira: 0, sujeira: 0, sereno: 0, ratos: 0, baratas: 0, furo: 0, parede: 0.5, t: this.sim.tempo.minutos }; const faixaMofo = b.mofo.ini[est] || b.mofo.ini.abandonada;
    s.mofo = limitar(faixa(u('mofo'), faixaMofo) * (mar ? b.mofo.litoral : 1) + (c.k < 0 ? b.mofo.subsolo * u('mofo_sub') : 0) + (c.tipo === 'banheiro' ? 0.08 : 0), 0, 1); s.sujeira = limitar((b.sujeira.ini[est] ?? 0.4) * (0.6 + u('sujo') * 0.8), 0, 1); s.ratos = u('rato') < b.ratos.ini * s.sujeira ? 0.25 + u('ratos') * 0.5 : 0; s.baratas = u('barata') < b.baratas.ini * (0.4 + s.sujeira) ? 0.25 + u('baratas') * 0.55 : 0;
    s.furo = this.#furoInicial(c, p); s.parede = this.sim.clima.agora(c.x0, c.z0).umidade; s.umidade = (est === 'mofada' ? b.mofada : 0) + s.furo * (estacao(this.sim) === 'seca' ? 0 : 0.08); s.ventilado = this.#vento(this.planta.de(c), null); return s;
  }
  #furoInicial(c, p) { if (!p || c.k < 0 || p.cobertura === 'casca') return 0; const q = this.b_furo, chance = (q[p.cobertura] ?? q.telha) * (q.estado[p.estado || 'abandonada'] ?? 1); return fixo(this.sim, 'furo', c.id) < chance && this.planta.de(c).topo ? 0.25 + fixo(this.sim, 'buraco', c.id) * 0.75 : 0; }
  /** Rombo aberto no telhado daquele cômodo, por onde entram chuva e luz: { x, z, raio } ou null. Telha e zinco abrem; laje só infiltra. */
  buraco(c) { const p = c && c.k >= 0 ? this.predio(c) : null; if (!p || (p.cobertura !== 'telha' && p.cobertura !== 'zinco')) return null; const f = this.salas.get(c.id)?.furo ?? this.#furoInicial(c, p), q = this.b_furo; if (f < q.abre) return null; const a = this.pingo(c); return { x: a.x, z: a.z, raio: q.raio_m[0] + (q.raio_m[1] - q.raio_m[0]) * ((f - q.abre) / (1 - q.abre)) }; }
  /** Esta célula está debaixo do rombo? */
  aCeuAberto(x, z, k) { const b = this.buraco(this.sim.mundo.comodo(x, z, k)); return !!b && Math.hypot(Math.floor(x) - b.x, Math.floor(z) - b.z) <= b.raio; }
  get b_furo() { return this.sim.dados['balance/infra'].agua.furo; }
  /** O que há dentro do cômodo que muda o ar. Refeito a cada poucos minutos ou quando algo entra e sai. */
  conta(c) {
    const m = this.sim.tempo.minutos; let q = this.contas.get(c.id); if (q && m - q.m < this.b.conta_min && m >= q.m) return q; if (!q) this.contas.set(c.id, (q = { m: 0, ninho: 0, cadaver: 0, sangue: 0, lixo: 0, podre: 0, mofo: 0, desum: [], silica: [], vento: [], ratoeira: [], watts: [], chamas: [], comida: [], balde: null, vistos: new Set() }));
    const { mundo, dados } = this.sim; q.m = m; q.ninho = q.cadaver = q.sangue = q.lixo = q.podre = q.mofo = 0; q.desum.length = q.silica.length = q.vento.length = q.ratoeira.length = q.watts.length = q.chamas.length = q.comida.length = 0; q.balde = null; q.vistos.clear(); const l = this.planta.de(c).celulas;
    for (let i = 0; i < l.length; i += 2) for (const o of mundo.objetosEm(l[i], l[i + 1], c.k)) {
      if (o.lado !== undefined || q.vistos.has(o.id)) continue; q.vistos.add(o.id); const p = this.papel[o.tipo], d = dados.moveis[o.tipo]; if (p) { if (Array.isArray(q[p])) q[p].push(o); else q[p]++; } if (d.watts && p !== 'desum') q.watts.push(o); if (d.marcas?.includes('cozinhar') || d.marcas?.includes('fogo') || d.marcas?.includes('luz_fogo')) q.chamas.push(o); if (o.tipo === 'balde_goteira') q.balde = o;
      if (o.itens?.length) { let come = false; for (const it of o.itens) { const e = dados.itens[it.tipo]?.etiquetas; if (!e) continue; if (e.includes('podre')) q.podre += it.qtd || 1; if (e.includes('comida')) come = true; } if (come) q.comida.push(o); }
    }
    return q;
  }
  /** Quanto aquele cômodo abre para a rua: porta aberta para uma sala com janela aberta faz o vento atravessar a casa. */
  #saida(c) { let s = 0; for (const v of this.planta.de(c).vaos) if (v.fora) s += this.planta.ar(v); return s; }
  /** 0 fechado a 1 vento cruzado. */
  #vento(p, q) {
    let rua = 0, dentro = 0, lados = 0, f0 = 0, f1 = 0, f2 = 0, f3 = 0; let casa = 0; for (const v of p.vaos) { const a = this.planta.ar(v); if (!v.fora) { dentro += a; if (a > 0.5 && v.viz) casa = Math.max(casa, this.#saida(v.viz)); continue; } if (v.lado === 0) f0 += a; else if (v.lado === 1) f1 += a; else if (v.lado === 2) f2 += a; else f3 += a; } for (const f of [f0, f1, f2, f3]) { rua += Math.min(3, f); if (f > 0.4) lados++; }
    let sopra = 0; if (q) for (const o of q.vento) sopra += this.sim.energia.funcionando(o); const b = this.b.vento; return casas(limitar(1 - Math.exp(-(rua * (lados > 1 ? b.cruzado : 1) * b.vao + Math.min(3, dentro) * b.porta + (rua > 0.4 ? Math.min(2, casa) * b.casa : 0) + sopra * b.ventilador + b.fresta) * (b.volume / (b.volume + p.volume * 0.5))), 0.02, 1));
  }
  #avancar(s, c, min) {
    const { sim, b } = this, m = sim.tempo.minutos; s.t = m; const p = this.planta.de(c), q = this.conta(c), pr = this.predio(c), x = c.x0 + ((c.x1 - c.x0) >> 1), z = c.z0 + ((c.z1 - c.z0) >> 1), f = sim.clima.agora(x, z), est = pr?.estado, dias = min / DIA, longo = min > 180, seca = estacao(sim) === 'seca'; const v = (s.ventilado = this.#vento(p, q)), cabe = limitar(30 / p.volume, 0.35, 1.4);
    // Água que entra: telhado, cano, porão e janela aberta na chuva.
    const chuva = longo ? (seca ? 0.02 : 0.14) : f.chuva, molhou = s.furo > 0 && c.k >= 0 ? s.furo * Math.min(1, chuva * 1.5) : 0; s.goteira = casas(chega(s.goteira, molhou, min, molhou > s.goteira ? 7 : this.b_furo.seca_min[pr?.cobertura] ?? 30)); let entra = 0; if (chuva > 0.05) for (const w of p.vaos) if (w.fora && !w.coberto && w.obj && this.planta.ar(w) > 0.3) entra += w.obj.lado === undefined ? 0 : 0.5;
    const cano = pr && sim.agua.jorrando(pr), vaza = cano && sim.mundo.comodo(cano.x, cano.z, cano.k) === c ? 1 : 0, alaga = c.k < 0 ? limitar(sim.agua.nivel(x, z, c.k) / 0.25, 0, 1) : 0; const pinga = q.balde && sim.agua.litros(q.balde) < sim.agua.maximo(q.balde) - 0.1 ? 0.25 : 1; if (s.goteira > 0.05 && q.balde && !longo) sim.agua.pingar(q.balde, (this.b_furo.lh * s.goteira * min) / 60);
    // O que seca: aparelho, sílica, calor de fogo.
    let tira = 0; for (const o of q.desum) tira += this.#desumidificar(o, min, s) * sim.dados.moveis.desumidificador.seca; for (const o of q.silica) { const cheia = numero(o.cheia, 0, 0, 1); tira += 1 - cheia; if (cheia < 1) sim.mundo.mudar(o, { cheia: limitar(cheia + b.silica_enche_dia * dias * (1 + v * 2), 0, 1) }); } let watts = 0, chama = 0, sopra = 0; for (const o of q.watts) { const w = sim.energia.funcionando(o); if (w > 0) watts += w * sim.dados.moveis[o.tipo].watts; } for (const o of q.chamas) chama += sim.fogo.aceso(o) * (sim.dados.moveis[o.tipo].marcas.includes('luz_fogo') && o.tipo !== 'braseiro' ? 0.08 : 1); for (const o of q.vento) sopra += sim.energia.funcionando(o);
    s.parede = casas(chega(s.parede, longo ? (f.umidade + s.parede) / 2 : f.umidade, min, 60 * (b.parede_h[0] + (b.parede_h[1] - b.parede_h[0]) * v))); const guarda = (s.parede - f.umidade) * b.parede;
    const alvo = ((s.goteira * b.goteira * pinga + vaza * b.vazamento + alaga * b.alagado + (q.ninho ? b.ninho : 0) + (est === 'mofada' ? b.mofada : 0) + Math.min(1, entra) * chuva * b.chuva_entra) * (1 - 0.55 * v) + guarda * (1 - 0.75 * v)) - Math.min(b.seca_max, (tira * b.seca_ponto * cabe + chama * b.chama_seca) * (1 - 0.85 * v)); const demora = alvo < s.umidade ? (b.secar.parado + (b.secar.vento - b.secar.parado) * v) * (1 + Math.max(0, f.umidade - b.secar.rua_umida) * b.secar.rua_peso * v) : 1; s.umidade = casas(limitar(chega(s.umidade, alvo, min, b.molhado_min * demora), b.limite[0], b.limite[1]));
    const h = b.calor; s.calor = casas(limitar(chega(s.calor, ((watts / 1000) * h.aparelho_kw + chama * h.fogo) * cabe * (1 - 0.6 * v) + sopra * h.ventilador, min, h.min_para_mudar), h.min, h.max));
    // Mofo: a conta usa o ar inteiro do cômodo, com a rua, o porão e a parede.
    const o = b.mofo, u = longo ? limitar((seca ? 0.5 : 0.72) + s.umidade + (c.k < 0 ? 0.25 : 0), 0, 1) : sim.clima.umidadeEm(x, z, c.k); if (u > o.acima) s.mofo += ((u - o.acima) / (1 - o.acima)) * o.sobe_dia * dias * (1 - v * o.ventila_corta) * (1 + s.mofo); else if (u < o.acima - 0.1) s.mofo -= o.desce_dia * dias * (1 + v * 2) * (1 + Math.max(0, 0.5 - u) * 3); s.mofo = limitar(s.mofo, 0, 1);
    s.sereno = casas(limitar(q.ninho ? chega(s.sereno, o.sereno_ninho, min, DIA / 2) : s.sereno > 0.05 && u > o.acima && s.mofo > 0.5 ? s.sereno + o.sereno_dia * dias * s.mofo * (1 - v) : s.sereno * Math.exp(-dias * (0.25 + v)), 0, 1)); s.mofo = casas(Math.max(s.mofo, s.sereno * 0.7));
    const j = b.sujeira; s.sujeira = casas(limitar(s.sujeira + dias * (j.dia + Math.min(3, q.cadaver) * j.cadaver_dia + Math.min(4, q.lixo) * j.lixo_dia + Math.min(6, q.podre) * j.podre_dia + Math.min(4, q.sangue) * j.sangue_dia), 0, 1)); this.pragas.avancar(s, c, q, dias, u);
  }
  /** Quanto o desumidificador está rendendo. O balde dele enche e ele para sozinho. */
  #desumidificar(o, min, s) { const f = this.sim.energia.funcionando(o); if (f <= 0) return 0; const max = this.b.desumidificador_balde_l, l = numero(o.litros, 0, 0, max); if (l >= max) return 0; const novo = Math.min(max, l + ((this.b.desumidificador_lh * min) / 60) * f * limitar(0.6 + s.umidade + s.parede * 0.6, 0.2, 1.4)); this.sim.mundo.mudar(o, { litros: novo, turva: 0.15 }); if (novo >= max && this.#ouve(o, 12)) frase(this.sim, 'infra.ambiente.balde_cheio'); return f; }
  #ouve(o, d) { const j = this.sim.jogador; return o.k === j.k && Math.hypot(o.x - j.x, o.z - j.z) < d; }
  // ---- o que os outros sistemas da casa perguntam ----------------------------------------------------------------
  /** Goteira caindo naquela célula, 0 a 1. */
  goteiraEm(x, z, k) { const c = this.sim.mundo.comodo(x, z, k), s = c && this.salas.get(c.id); if (!s || !(s.goteira > 0.05)) return 0; const p = this.pingo(c); return Math.max(Math.abs(p.x - Math.floor(x)), Math.abs(p.z - Math.floor(z))) <= 1 ? s.goteira : 0; }
  /** Célula em que a goteira daquele cômodo cai. */
  pingo(c) { const l = this.planta.de(c).celulas, n = l.length / 2, i = n ? Math.floor(fixo(this.sim, 'pingo', c.id) * n) * 2 : 0; return { x: l[i] ?? c.x0, z: l[i + 1] ?? c.z0, k: c.k }; }
  soltarFumaca(c, fumaca, co = 0) { this.ar.soltar(c, fumaca, co); }
  acendeu(c) { if (c) this.pragas.acendeu(c); }
  // ---- o tempo -------------------------------------------------------------------------------------------------
  minuto(m) {
    const j = this.sim.jogador; if (Math.abs(j.x - this.px) + Math.abs(j.z - this.pz) > 6 || j.k !== this.pk || m % 10 === 0) this.#listar(j); for (const c of this.perto) { const s = this.comodo(c); s.visto = true; if (m - s.t >= 1) this.#avancar(s, c, m - s.t); } this.pragas.minuto(m);
  }
  #listar(j) { this.px = j.x; this.pz = j.z; this.pk = j.k; this.perto.length = 0; const r = this.b.perto_m; for (const s of this.sim.mundo.setores.values()) { if (s.x0 > j.x + r || s.z0 > j.z + r || s.x0 + 128 < j.x - r || s.z0 + 128 < j.z - r) continue; for (const c of s.comodos) if (c && c.x0 < j.x + r && c.x1 > j.x - r && c.z0 < j.z + r && c.z1 > j.z - r && Math.abs(c.k - j.k) <= 1) this.perto.push(c); } }
  hora() { this.pragas.hora(); const m = this.sim.tempo.minutos, b = this.b_furo; for (const c of this.perto) { const s = this.comodo(c); if (!this.planta.de(c).topo || c.k < 0) continue; const f = this.sim.clima.agora(c.x0, c.z0); if (f.chuva > 0.7 && this.sim.sementes.para('ambiente').chance(b.abre_no_temporal * (b.estado[this.predio(c)?.estado] ?? 1))) { s.furo = Math.min(1, s.furo + 0.35); this.sim.eventos.emitir('telhado:mudou', { predio: this.predio(c) }); if (c === this.onde) frase(this.sim, 'infra.goteira.abriu', null, 'medo'); } } for (const id in this.ditas) if (m - this.ditas[id] > this.b.frase_cada_min) delete this.ditas[id]; }
  dia() { for (const c of this.perto) { const s = this.comodo(c); if (s.furo > 0) s.furo = Math.min(1, s.furo + this.b_furo.piora_dia); this.#ninho(c, s); } for (const [id, s] of this.salas) if (!s.visto) this.salas.delete(id); }
  /** Quarto fechado, molhado e tomado pelo mofo do Sereno acaba virando ninho. Só quando ninguém está olhando. */
  #ninho(c, s) {
    const o = this.b.mofo; if (s.sereno < o.vira_ninho_em * 0.9 || s.mofo < o.vira_ninho_em || c === this.onde || this.conta(c).ninho || !this.sim.sementes.para('ambiente').chance(o.vira_ninho_dia)) return; const m = this.sim.mundo, l = this.planta.de(c).celulas, j = this.sim.jogador;
    for (let i = 0; i < l.length; i += 2) { const x = l[i], z = l[i + 1]; if (Math.hypot(x - j.x, z - j.z) < 7) continue; let livre = true; for (let b = 0; b < 2 && livre; b++) for (let a = 0; a < 2; a++) if (m.comodo(x + a, z + b, c.k) !== c || m.solido(x + a, z + b, c.k)) { livre = false; break; } if (livre) { m.por({ tipo: 'ninho_sereno', x, z, k: c.k }); return; } }
  }
  passo(dt) { this.ar.passo(dt); const j = this.sim.jogador, c = this.sim.mundo.comodo(j.x, j.z, j.k); if (c !== this.onde) { this.onde = c; if (c && j.vivo) this.#entrou(c); } }
  /** Entrar em um cômodo: a pior coisa dele é a primeira que se nota. */
  #entrou(c) {
    if (this.sim.carregando) return; const s = this.comodo(c), m = this.sim.tempo.minutos; s.visto = true; if (m - (this.ditas[c.id] ?? -1e9) < this.b.frase_cada_min) return; const q = this.notar(c, s); if (!q) return; this.ditas[c.id] = m; frase(this.sim, `infra.entrar.${q}`, null, q === 'sereno' || q === 'gas' ? 'medo' : 'mundo'); if (q === 'sereno' || q === 'gas') this.sim.mente.abalar({ panico: 0.05, motivo: `infra.causa.${q}` });
  }
  /** O defeito que mais salta aos olhos (ou ao nariz), ou null. */
  notar(c, s = this.comodo(c)) { const q = this.conta(c), a = this.ar.de(c); if (this.ar.gas(c) > this.ar.g.cheiro) return 'gas'; if (s.sereno > 0.3) return 'sereno'; if (a.fumaca > 0.15) return 'fumaca'; if (c.k < 0 && this.sim.agua.nivel(c.x0, c.z0, c.k) > 0.05) return 'alagado'; if (s.goteira > 0.2) return 'goteira'; if (s.mofo > 0.55) return 'mofo'; if (q.cadaver && s.sujeira > 0.5) return 'podre'; if (s.ratos > this.b.ratos.ve_em) return 'ratos'; if (s.sujeira > 0.7) return 'sujo'; if (s.ventilado < 0.08 && s.calor > 6) return 'abafado'; return null; }
  // ---- telas ---------------------------------------------------------------------------------------------------
  /** O que se percebe do ar dali, em palavras: { frases, umidade, mofo, ventilado, goteira, sujeira, sereno, gas, fumaca } ou null na rua. */
  quadro(x, z, k = this.sim.jogador.k) {
    const c = this.sim.mundo.comodo(x, z, k); if (!c) return null; const s = this.comodo(c), a = this.ar.de(c), u = this.sim.clima.umidadeEm(x, z, k), l = []; const diz = (n, v, cortes) => { let i = 0; while (i < cortes.length && v >= cortes[i]) i++; if (i) l.push(t(`infra.ar.${n}.${i}`)); };
    diz('umido', u, [0.62, 0.75, 0.88]); if (u < 0.35) l.push(t('infra.ar.seco')); diz('mofo', s.mofo, [0.2, 0.5, 0.8]); if (s.sereno > 0.12) l.push(t('infra.ar.sereno')); diz('goteira', s.goteira, [0.08, 0.45]); l.push(t(`infra.ar.vento.${s.ventilado < 0.1 ? 0 : s.ventilado < 0.35 ? 1 : s.ventilado < 0.65 ? 2 : 3}`)); diz('sujeira', s.sujeira, [0.3, 0.6, 0.85]); diz('ratos', s.ratos, [0.2, 0.55]); diz('baratas', s.baratas, [0.3, 0.65]); const gas = this.ar.gas(c); if (gas > this.ar.g.cheiro) l.push(t('infra.ar.gas')); if (a.fumaca > 0.08) l.push(t('infra.ar.fumaca')); if (s.furo > 0.05 && s.goteira <= 0.08) l.push(t('infra.ar.furo'));
    return { frases: l, umidade: u, mofo: s.mofo, ventilado: s.ventilado, goteira: s.goteira, sujeira: s.sujeira, sereno: s.sereno, gas, fumaca: a.fumaca };
  }
  salvar() { const salas = {}; for (const [id, s] of this.salas) if (s.visto) salas[id] = CAMPOS.map((n) => s[n]); return { salas, ditas: this.ditas, ar: this.ar.salvar(), pragas: this.pragas.salvar() }; }
  carregar(d) {
    this.salas.clear(); this.contas.clear(); this.ditas = {}; this.px = 1e9; for (const [id, v] of Object.entries(d?.salas || {})) { if (!Array.isArray(v)) continue; const s = { visto: true }; CAMPOS.forEach((n, i) => { s[n] = n === 't' ? Math.min(numero(v[i], 0, 0), this.sim.tempo.minutos) : numero(v[i], 0, n === 'umidade' ? -1 : n === 'calor' ? -20 : 0, n === 'calor' ? 100 : 1); }); this.salas.set(id, s); }
    for (const [id, m] of Object.entries(d?.ditas || {})) if (Number.isFinite(m)) this.ditas[id] = m; this.ar.carregar(d?.ar); this.pragas.carregar(d?.pragas); const j = this.sim.jogador; this.onde = this.sim.mundo.comodo(j.x, j.z, j.k);
  }
}
