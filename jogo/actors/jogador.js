// O corpo do jogador no mundo: anda, corre, agacha, cai, escorrega e pula. As vontades vêm da tela em querer.
// O chão manda: escada, lama, água, mato e peso mudam o passo; sangue e escuro derrubam (tropecos.js).
import { limitar, seguir, giro, anguloPara } from '../core/contas.js';
import { PISOS, PAREDES } from '../world/tabelas.js';
import { passada, naJanela, encostar, contornar } from './tropecos.js';
export const VEL = { andar: 1.9, correr: 4.6, agachar: 0.95 };
const SOM = { correr: 'correr', agachar: 'agachado', andar: 'caminhar' };
export class Jogador {
  constructor(sim) {
    this.sim = sim; this.tipo = 'jogador'; this.id = 'jogador'; this.vivo = true;
    this.x = this.z = 0; this.y = 0; this.k = 0; this.ang = 0; this.xa = this.ya = this.za = this.anga = 0; this.r = 0.28; this.vel = 0; this.vy = 0; this.caindo = false; this.queda = 0; this.passada = 0;
    this.andar = 'parado'; this.pose = { acao: 'parado', t: 0, dur: 0 };
    this.querer = { x: 0, z: 0, correr: false, agachar: false, mira: null };   // mira: ângulo do mundo, ou null
    this.nome = ''; this.apelido = ''; this.origem = ''; this.profissao = ''; this.tracos = []; this.memoria = null;
    this.aparencia = { sexo: 'f', altura: 1.68, massa: 1, idade: 30, pele: '#8d5a3a', cabelo: { tipo: 'curto', cor: '#1c1410' }, roupas: {}, sangue: 0, faltando: [] };
    this.maos = { dir: null, esq: null }; this.vestindo = {}; this.bolsos = { id: 'bolsos', vol: 4, itens: [] };
    this.corpo = {}; this.saude = {}; this.mente = {}; this.sonoEstado = {}; this.infeccao = {}; this.habilidades = {}; this.caderno = { notas: [], marcas: [], lidos: [], receitas: [] };
    this.veiculo = null; this.dormindo = false; this.agarrado = null; this.nascidoEm = 0;
    /** Passo de cada um: perna comprida rende, idade encurta. Refeito com o peso. */ this.ritmo = 1; /** Segundos que ainda fica no chão depois de cair ou escorregar. */ this.noChao = 0; /** Peso carregado sobre o máximo (0..1+), refeito a cada meio segundo. */ this.cargaRel = 0; /** Fator do piso sob os pés (1 = firme) e se está subindo (1), descendo (-1) ou no plano (0): a animação lê. */ this.pisoFator = 1; this.ladeira = 0; this.metros = 0; /** Segundos que a roupa ainda queima e o relógio da queimadura (fogo_gente.js escreve). */ this.queimando = 0; this.tQueima = 0;
  }
  por(x, z, k) { this.x = this.xa = x; this.z = this.za = z; this.k = k; this.y = this.ya = this.sim.mundo.alturaSuave(x, z, k) || 0; this.caindo = false; this.vy = 0; this.noChao = 0; this.vel = 0; this.pulo = null; this.celula = null; }
  olharPara(x, z) { this.ang = anguloPara(x - this.x, z - this.z); }
  /** Pose curta com duração: golpe, empurrar, pegar, pular... */
  fazer(acao, dur, extra) { this.pose = { acao, t: 0, dur, ...extra }; }
  /** Vai ao chão por alguns segundos. motivo: 'queda'|'sangue'|'molhado'|'escuro'|'escuro_panico'|'ombro'|... */
  cairNoChao(segundos, motivo) { if (!this.vivo || this.veiculo) return; this.noChao = Math.max(this.noChao, segundos); this.pulo = null; this.fazer('cair', 0.35, { motivo }); this.sim.acoes.cancelar('caiu'); this.sim.eventos.emitir('jogador:no_chao', { segundos, motivo }); }
  pular(d) { this.pulo = { x0: this.x, z0: this.z, y0: this.y, x: d.x, z: d.z, k: d.k, y: this.sim.mundo.alturaSuave(d.x, d.z, d.k), t: 0, dur: 0.45 + d.n * 0.18 + (d.janela ? 0.35 : 0), janela: d.janela || null }; this.fazer('pular', this.pulo.dur); this.olharPara(d.x, d.z); this.sim.som.emitir({ tipo: 'pulo', x: this.x, z: this.z, k: this.k, fonte: this }); this.sim.habilidades.usar('escalada', d.n > 1 ? 0.8 : 0.3, d.n > 1 ? 0.6 : 0.3); }
  passo(dt) {
    this.xa = this.x; this.ya = this.y; this.za = this.z; this.anga = this.ang; this.pose.t += dt; if (this.pose.dur && this.pose.t >= this.pose.dur) this.pose = { acao: 'parado', t: 0, dur: 0 };
    if (!this.vivo || this.dormindo || this.veiculo) { this.vel = 0; return; }
    const { sim } = this, { mundo } = sim, q = this.querer, f = sim.corpo.fatores();
    if (this.pulo) return this.#voar(dt); if (this.noChao > 0) return this.#deitado(dt);
    const a = sim.dados['balance/pessoa'].andar, h = sim.habilidades; if (sim.segundos >= (this.pesarEm || 0)) { const p = sim.itens.peso(); this.cargaRel = p.max > 0 ? limitar(p.kg / p.max, 0, 2) : 0; this.pesarEm = sim.segundos + 0.5; const p1 = this.aparencia || {}; this.ritmo = limitar(1 + ((p1.altura || a.ritmo.altura_media) - a.ritmo.altura_media) * a.ritmo.por_metro - Math.max(0, (p1.idade || 30) - a.ritmo.idade_de) * a.ritmo.por_ano, a.ritmo.minimo, a.ritmo.maximo) * (p1.protese?.startsWith?.('perna') ? a.ritmo.protese : 1); }
    let dx = q.x, dz = q.z; const n = Math.hypot(dx, dz); if (n > 1) { dx /= n; dz /= n; }
    /* olho que fechou sozinho: a perna para */ const quer = n > 0.05 && !this.agarrado && !sim.sono.piscando; const reage = limitar(f.reacao ?? 1, 0.3, 1); const leva = sim.improviso?.costas.freio ?? 1; /* gente nas costas: devagar, e sem correr */ const corre = quer && q.correr && !q.agachar && f.correr !== false && q.mira === null && leva === 1; this.andar = !quer ? (q.agachar ? 'agachado' : 'parado') : corre ? 'correr' : q.agachar ? 'agachar' : 'andar';
    if (quer) this.rumo = anguloPara(dx, dz); const olha = q.mira ?? (quer ? this.rumo : this.ang); const sx = Math.sin(this.rumo ?? this.ang), sz = Math.cos(this.rumo ?? this.ang);
    // o que segura o passo: chão, ladeira, andar de costas. O peso já vem em corpo.fatores(); aqui ele só pesa no arranque e na corrida
    let alvo = 0; if (quer) { alvo = VEL[this.andar] * f.velocidade * leva * Math.min(1, n || 1) * (corre ? 1 - Math.min(1, this.cargaRel) ** 2 * a.peso_correr : 1) * this.#chao(a) * this.#subida(a, sx, sz, h); if (!corre) alvo *= this.ritmo; else alvo *= h.fator('velocidade_correr') * (1 + h.nivel('corrida') * 0.012); if (q.mira !== null) alvo *= Math.abs(giro(q.mira, this.rumo)) > 2 ? 0.72 * a.costas : 0.72; }
    else { this.ladeira = 0; }
    this.vel = seguir(this.vel, alvo, alvo > this.vel ? (a.taxa_arranque * reage) / (1 + this.cargaRel * a.peso_arranque) : a.taxa_freio / (1 + this.cargaRel * a.peso_arranque * 0.5), dt); if (this.vel < 0.02) this.vel = 0;
    this.ang += limitar(giro(this.ang, olha), -dt * 11 * reage, dt * 11 * reage);
    if (!this.caindo && this.vel > 0) {
      if (quer) { const e = encostar(sim, this, sx, sz, corre, dt); if (e < 1) this.vel *= seguir(1, e, 12, dt); }
      const quis = this.vel * dt; mundo.baixo = !!q.agachar; /* agachado passa em buraco de muro */ let andou = mundo.mover(this, sx * quis, sz * quis, { cair: corre }); if (andou < quis * 0.3 && quer) andou += contornar(sim, this, sx, sz, quis); mundo.baixo = false; if (andou < quis * 0.2) this.vel *= 0.6; this.passada += andou; this.metros += andou; this.#mureta(sim, corre, dt);
      const passo = corre ? 1.25 : 0.72; if (this.passada > passo) { this.passada -= passo; this.#pisar(sim, h, corre, passo); }
      sim.corpo.esforco(this.andar, dt);
    } else sim.corpo.esforco('parado', dt);
    this.cair(dt);
  }
  /** Fator do piso, refeito só quando muda de célula. Água e lama também molham e sujam. */
  #chao(a) { const x = Math.floor(this.x), z = Math.floor(this.z), c = x * 8192 + z + this.k * 1e8; if (c !== this.celula) { this.celula = c; const nome = PISOS[this.sim.mundo.piso(x, z, this.k)] || ''; this.pisoNome = nome; this.pisoFator = a.pisos[nome] ?? 1; } return this.pisoFator; }
  #subida(a, sx, sz, h) { const m = this.sim.mundo; const aqui = m.alturaSuave(this.x, this.z, this.k), la = m.alturaSuave(this.x + sx * 0.45, this.z + sz * 0.45, this.k); const s = Number.isNaN(la) || Number.isNaN(aqui) ? 0 : (la - aqui) / 0.45; if (Math.abs(s) < 0.12) { this.ladeira = 0; return 1; } this.ladeira = Math.sign(s); const u = Math.min(1, Math.abs(s) / 0.6); return s > 0 ? 1 - (1 - Math.min(1, a.sobe_escada * h.fator('velocidade_escada'))) * u : 1 - (1 - a.desce_escada) * u; }
  /** Um passo dado: som do pé, pegada, tropeço, e o que o chão faz com a roupa. */
  #pisar(sim, h, corre, metros) {
    const base = sim.dados.sons[SOM[this.andar] || 'caminhar']?.alcance ?? 6; const alcance = base * h.fator('barulho') * (1 - h.nivel('furtividade') * (this.andar === 'agachar' ? 0.06 : 0.025)) * (this.pisoNome === 'agua_rasa' || this.pisoNome === 'entulho' || this.pisoNome === 'brita' ? 1.35 : 1) * (this.vestindo.pes?.tipo === 'botina' ? 1.12 : 1);
    sim.som.emitir({ tipo: SOM[this.andar] || 'caminhar', x: this.x, z: this.z, k: this.k, fonte: this, alcance, piso: sim.mundo.piso(this.x, this.z, this.k) }); sim.eventos.emitir('passo', { ser: this });
    const a = sim.dados['balance/pessoa'].andar; if (this.pisoNome === 'agua_rasa') sim.corpo.molhar(a.molha_agua_rasa); else if (this.pisoNome === 'agua_funda') { sim.corpo.molhar(a.molha_agua_funda); sim.corpo.gastar(a.folego_agua_funda, 1); } else if (this.pisoNome === 'lama' || this.pisoNome === 'lama_mangue') this.aparencia.sujeira = Math.min(1, (this.aparencia.sujeira || 0) + a.suja_lama);
    if (this.ladeira > 0) h.contar('degraus', metros); if (this.cargaRel > 0.7) h.contar('esforco', (metros / Math.max(0.5, this.vel)) / sim.tempo.segundosPorMinuto);
    if (corre) { h.contar('corrida_m', metros); this.fuga = (this.fuga || 0) + metros; if (this.fuga >= 40) { this.fuga = 0; h.usar('corrida', 0.35, this.#perseguido(sim) ? 0.75 : 0.25); } }
    else if (this.andar === 'agachar') { this.espreita = (this.espreita || 0) + metros; if (this.espreita >= 8) { this.espreita = 0; const d = this.#perigoPerto(sim); if (d > 0) h.usar('furtividade', 0.45, d); } }
    passada(sim, this, corre);
  }
  #perseguido(sim) { for (const s of sim.serenados.lista) if (s.vivo && s.estado === 'perseguindo' && Math.abs(s.x - this.x) < 25 && Math.abs(s.z - this.z) < 25) return true; return false; }
  /** Furtividade só ensina perto de quem pode ouvir: quanto mais perto e acordado, mais difícil. */
  #perigoPerto(sim) { let maior = 0; for (const s of sim.serenados.lista) { if (!s.vivo || s.estado === 'perseguindo' || s.estado === 'atacando') continue; const d = Math.hypot(s.x - this.x, s.z - this.z); if (d < 14) maior = Math.max(maior, (1 - d / 14) * (0.35 + 0.65 * (s.atividade || 0))); } return maior; }
  /** Correndo contra mureta baixa, passa por cima sem parar para pensar. */
  #mureta(sim, corre, dt) {
    const b = this.bateu; if (!corre || !b || b.obj) { this.encosta = 0; return; } this.encosta = (this.encosta || 0) + dt; const c = sim.dados['balance/pessoa'].janela; if (this.encosta < c.mureta_s) return; this.encosta = -0.4;
    const x = Math.floor(this.x), z = Math.floor(this.z); if (Math.abs(giro(this.rumo, [Math.PI, Math.PI / 2, 0, -Math.PI / 2][b.lado])) > 0.9) return; const p = PAREDES[sim.mundo.parede(x, z, this.k, b.lado)]; const d = sim.portas.destino(b.lado); if (!d || d.janela || d.n > 1 || (p.pula && p.alt > 1.05)) return;
    const desce = sim.mundo.altura(x, z, this.k) - sim.mundo.altura(d.x, d.z, d.k); if (desce > c.mureta_queda_max) return; const v = this.vel; if (sim.comandos.executar('Passar', { lado: b.lado }).ok) { sim.corpo.gastar(c.mureta_folego, 1); this.vel = v * 0.7; }
  }
  #voar(dt) {
    const p = this.pulo; p.t += dt; const u = limitar(p.t / p.dur, 0, 1); this.x = p.x0 + (p.x - p.x0) * u; this.z = p.z0 + (p.z - p.z0) * u; this.y = p.y0 + (p.y - p.y0) * u + Math.sin(u * Math.PI) * (p.raso ? 0 : 0.55); if (u < 1) return;
    this.k = p.k; this.pulo = null; this.celula = null; if (p.janela) naJanela(this.sim, this, p.janela); this.#pousar(p.queda ?? p.y0 - p.y);
  }
  #deitado(dt) {
    this.noChao -= dt; this.andar = 'parado'; if (this.vel > 0.05) { this.vel = seguir(this.vel, 0, 5, dt); this.sim.mundo.mover(this, Math.sin(this.rumo ?? this.ang) * this.vel * dt, Math.cos(this.rumo ?? this.ang) * this.vel * dt); } else this.vel = 0;
    if (this.noChao > 0.45 && this.pose.acao === 'parado') this.fazer('caido', this.noChao - 0.45); if (this.noChao <= 0.45 && this.pose.acao !== 'levantar') this.fazer('levantar', 0.45); if (this.noChao <= 0) { this.noChao = 0; this.vel = 0; } this.sim.corpo.esforco('parado', dt); this.cair(dt);
  }
  /** Chegou ao chão. Quem vem correndo, com fôlego e sem peso demais, pode rolar: machuca menos e segue de pé. */
  #pousar(altura) { const { sim } = this, q = sim.dados['balance/pessoa'].queda; if (!(altura > q.sem_dano)) return; const c = sim.corpo, h = sim.habilidades; const pode = this.vivo && !this.agarrado && !this.dormindo && this.querer.correr && altura <= q.rola_max && (this.cargaRel || 0) <= q.rola_carga && c.c.folego > q.rola_folego && c.fatores().correr !== false; const rolou = !!pode && sim.sementes.para('pessoa').chance(limitar((q.rola_chance + h.nivel('escalada') * q.rola_nivel) * (c.fatores().equilibrio ?? 1), 0, 0.95)); sim.eventos.emitir('jogador:caiu', { altura, rolou }); }
  cair(dt) { const chao = this.sim.mundo.alturaSuave(this.x, this.z, this.k); if (Number.isNaN(chao)) return; if (this.y > chao + 0.9 || this.vy < 0) { this.caindo = true; this.vy -= 9.8 * dt; this.queda += -this.vy * dt; this.y += this.vy * dt; if (this.y <= chao) { this.y = chao; const alt = this.queda; this.vy = 0; this.queda = 0; this.caindo = false; this.#pousar(alt); } } else { this.caindo = false; this.y = seguir(this.y, chao, 18, dt); } }
  salvar() { const { sim, querer, pose, pulo, celula, pisoNome, bateu, firmeAte, ombroEm, pesarEm, encosta, ...d } = this; return JSON.parse(JSON.stringify(d)); }
  carregar(d) { Object.assign(this, d); this.querer = { x: 0, z: 0, correr: false, agachar: false, mira: null }; this.pose = { acao: 'parado', t: 0, dur: 0 }; this.agarrado = null; this.pulo = null; this.celula = null; }
}
