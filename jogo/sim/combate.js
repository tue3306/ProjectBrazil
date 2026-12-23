// Golpe, empurrão, agarrão, finalizar, tiro e recarga; sangue e pedaços. O miolo está em combate_golpe.js, combate_perto.js, combate_tiro.js e combate_corpo.js.
// Comandos: Atacar { ang, forte?, parte? }, Empurrar { ang }, Chutar { ang }, Recuar { ang? }, Finalizar { ser, jeito? }, SoltarSe, Atirar { ang }, Recarregar, Descarregar { item }, LimparArma { item }, Arremessar { item, x, z }, BaterPorta { obj }, Tombar { obj }, ArrancarArma { ser }, CatarPedra, PorAcessorio { arma, item }, TirarAcessorio { arma, id }, MandarRender { ser }, Revistar { ser }, Amarrar { ser }, Desamarrar { ser }, Desacordar { ser }.
// Eventos a mais: 'violencia' { de, em, letal, forca 0..1, defesa: bool, testemunhas: [npc] }, 'puxao' { ser, dentro, parte }, 'finalizar' { de, em, jeito, arma, dur }, 'arma:quebrou' { de, tipo, vira }, 'arremesso' { de, tipo, x, z }, 'impacto' { x, y, z, k, tipo: 'tiro'|'vidro'|'rojao', lado? }, 'rendeu' { ser, de }, 'amarrou' { de, ser, com }, 'escapou_da_corda' { ser }, 'jato' { de, x, y, z, k, dx, dz, dist, forca 0..1 }, 'cortou_mato' { de, x, z, k, tipo }.
import { Sistema } from './sistema.js';
import { limitar, anguloPara } from '../core/contas.js';
import { t, temTexto } from '../core/texto.js';
import { caiu, especie, fichaDaArma, itemDeBater, itemDeTiro, cansaco, dor, noChao, tiraDaMao, semBraco } from './combate_base.js';
import { ferir, impulso, derrubar, pingar, passoImpulsos, passoQuedas, passoChao, passoJorros, respingar, baterNoObstaculo } from './combate_corpo.js';
import { lancar, passoVoos } from './combate_voo.js';
import { golpear, empurrar, chutar, recuar, natural, impedido, passoGolpes } from './combate_golpe.js';
import { passoLuta, soltarSe, finalizar, finalizacoes, motivoFinalizar, exposto, baterPorta, motivoPorta, noVao, tombar, motivoTombar } from './combate_perto.js';
import { passoRajadas, passoRecargas, passoProjeteis, atirar, recarregar, motivoRecarga, arremessar, motivoArremesso, abertura, quantas, temPedraNoChao } from './combate_tiro.js';
import { passoTropa, usarDaMao, naNevoa, raioDaNevoa, luzesDeTropa, rebaterNoEscudo, atrasDoEscudo } from './combate_tropa.js';
import { passoMira, motivoPorAcessorio, porAcessorio, motivoTirarAcessorio, tirarAcessorio, opcoesDeAcessorio, montados, inercia } from './combate_mira.js';
import { mandarRender, motivoRender, revistar, motivoRevistar, amarrar, motivoAmarrar, desamarrar, motivoDesamarrar, desacordar, motivoDesacordar, entregue, minutoPresos, passoAtado, puxarCorda, talvezAmarrem, prenderJogador } from './combate_vivos.js';

const num = (v, p = 0) => (Number.isFinite(v) ? v : p);
export class Combate extends Sistema {
  constructor(sim) {
    super(sim); this.B = sim.dados['balance/combate']; this.sorteio = sim.sementes.para('combate'); this.fichas = new Map();
    this.golpes = new Map(); this.recargas = new Map(); this.chao = new Map(); this.impulsos = []; this.quedas = []; this.jorros = []; this.recuos = new Map();
    this.cansados = new Map(); this.folegos = new Map(); this.marcas = new Map(); this.danos = new Map(); this.cravados = new Map(); this.falou = new Map(); this.brigas = new Map(); /** npc amarrado: id → { com, item, em } */ this.presos = new Map(); this.ordens = new Map();
    /** Jogador amarrado, ou null: { com: 'corda'|'fita'|'barbante', parte 0..1, espera, puxoes, em } */ this.atado = null;
    /** Marcas de sangue do chão em lista de números (render/gore.js monta e devolve). */ this.sangueNoMundo = []; this.pocas = []; this.iPoca = 0; this.relogioPingo = 0; this.miraAng = null; /** Para onde o cano aponta enquanto corre atrás da mira (rad), ou null. */ this.cano = null; this.semEspaco = false; this.nProjetil = 0; this.surdez = 1; this.quadroUltimo = null;
    /** No ar agora: [{ id, tipo (item), x, y, z, xa, ya, za, k, vx, vy, vz, gira (rad) }]. O visual desenha. */ this.projeteis = [];
    /** Tiros que faltam da rajada. */ this.rajadas = []; /** Fumaça de granada: [{ x, y, z, k, t, dura }]. */ this.nevoas = []; /** Sinalizadores acesos no chão: [{ id, x, y, z, k, t, dura }]. */ this.lampejos = []; this.sinais = [];
    /** Agarrão em cima do jogador, ou null: { parte 0..1, ponteiro 0..1, janela: [a, b], quantos, pe } */ this.luta = null;
    /** 0..1: ouvido zunindo depois de tiro. */ this.zumbido = 0; /** 0..1: firmeza da mira do jogador. */ this.mira = 0;
    /** Corpos no ar ou escorregando: ser → voo. */ this.voos = new Map();
    this.conta = { acertos: 0, erros: 0, tiros: 0, portas: 0, serenados: 0, gente: 0, bichos: 0, finalizados: 0, primeira: false };
  }
  get recarga() { return this.recargas.get(this.sim.jogador.id) || null; }

  // ---- para os outros sistemas ----------------------------------------------------------------------------------
  /** Qualquer ser com maos: { dir, esq } bate com a arma que tem (ou com a mão limpa). op: { ang, forte?, parte? ('cabeca'|'perna'|...) }. Devolve null se começou, ou o motivo (texto). O dano sai no meio do movimento, em passo(). */
  golpear(ser, op = {}) { return golpear(this, ser, op); }
  /** Empurrão de qualquer ser. op: { ang } */
  empurrar(ser, op = {}) { return empurrar(this, ser, op); }
  chutar(ser, op = {}) { return chutar(this, ser, op); }
  recuar(ser, op = {}) { return recuar(this, ser, op); }
  /** Tiro, flecha ou pedra de estilingue de qualquer ser com a arma carregada na mão. op: { ang } */
  atirar(ser, op = {}) { return atirar(this, ser, op); }
  recarregar(ser) { return recarregar(this, ser); }
  arremessar(ser, item, x, z) { return arremessar(this, ser, item, x, z); }
  finalizar(ser, alvo, jeito) { return finalizar(this, ser, alvo, jeito); }
  /** Bicho (ou gente sem arma) ataca um alvo ao alcance. tipo: 'mordida'|'unhada'|'coice'|'chifrada'|'bicada'|'picada'. Devolve null se começou, ou o motivo. */
  natural(ser, alvo, tipo) { return natural(this, ser, alvo, tipo); }
  /** Está no meio de um golpe, caído ou se levantando? */
  ocupado(ser) { return this.golpes.has(ser.id) || caiu(this, ser) || this.recargas.has(ser.id); }
  /** Metros até onde a arma da mão deste ser alcança. */
  alcance(ser) { return fichaDaArma(this, itemDeBater(this, ser)?.tipo ?? 'maos_vazias').alcance; }
  /** Dano em qualquer corpo: serenado, npc, bicho ou jogador, com sangue, pedaço e queda. golpe: { parte?, dano (pontos: tronco de adulto = 110), tipo: 'corte'|'contusao'|'perfura'|'fogo'|'tiro'|'carro', dx, dz, de, arma }. Devolve { parte, dano, letal, arrancou, caiu }. */
  ferir(alvo, golpe) { return ferir(this, alvo, golpe); }
  /** Desloca um corpo aos poucos (empurrão, coice, explosão): bate na parede, cai da laje. metros na direção (dx, dz). */
  impulso(ser, dx, dz, metros, de) { impulso(this, ser, dx, dz, metros, de); }
  /** Corpo jogado longe por carro: arco no ar, quique, escorregão. Ver combate_voo.js. */
  lancar(ser, op) { return lancar(this, ser, op); }
  voando(ser) { return this.voos.size > 0 && this.voos.has(ser); }
  /** Chamado por veiculos.passo, depois que todos já guardaram de onde saíram neste passo. */
  voar(dt) { if (this.voos.size) passoVoos(this, dt); }
  baterNaParede(i, b) { baterNoObstaculo(this, i, b); }
  /** Joga no chão por uns segundos. */
  derrubar(ser, segundos, dx, dz, de) { return derrubar(this, ser, segundos, dx, dz, de); }
  caido(ser) { return noChao(this, ser); }
  /** Fumaça de granada tapando a vista entre dois pontos? */
  tapaVista(ax, az, bx, bz) { return this.nevoas.length > 0 && naNevoa(this, ax, az, bx, bz); }
  /** Sinalizadores acesos, no formato das luzes que andam. */
  luzes() { return this.sinais.length || this.lampejos.length ? luzesDeTropa(this) : VAZIO; }
  raioDaNuvem(n) { return raioDaNevoa(this, n); }
  /** O escudo segurou o agarrão de quem vem? */
  escudoSegura(ser, de) { return !!ser.maos?.esq && rebaterNoEscudo(this, ser, de); }
  /** Escudo que cobre este lado, ou null. (dx, dz): para onde a pancada vai. */
  escudo(ser, dx, dz) { return atrasDoEscudo(this, ser, dx, dz); }
  /** Amarra o jogador (bando que assalta e vai embora). Ele se solta com SoltarSe. */
  amarrarJogador(com = 'corda') { prenderJogador(this, com); }
  /** Quem ainda não me conhece pelo nome é 'a pessoa'. */
  nomeDaGente(s) { return (s.conheceu || s.segue || s.morador) && (s.apelido || s.nome) ? s.apelido || s.nome : t('combate.a_pessoa'); }
  /** Interrompe o golpe em andamento. */
  largarGolpe(ser) { if (this.golpes.delete(ser.id) && ser.pose && ser.vivo) ser.pose = { acao: 'atingido', t: 0, dur: 0.25 }; }
  /** Itens fincados neste corpo. */
  cravadosEm(ser) { return this.cravados.get(ser.id)?.itens || VAZIO; }
  dorDe(ser) { return dor(this, ser); }
  cansacoDe(ser) { return cansaco(this, ser); }

  // ---- por dentro -----------------------------------------------------------------------------------------------
  comecarGolpe(ser, g) { if (ser === this.sim.jogador) { this.sim.acoes.cancelar('ataque'); if (this.recargas.has(ser.id)) this.pararRecarga('ataque', ser); } this.golpes.set(ser.id, g); }
  pararRecarga(motivo, ser = this.sim.jogador) { if (this.recargas.delete(ser.id) && ser.pose?.acao === 'recarregar') ser.pose = { acao: 'parado', t: 0, dur: 0 }; }
  piorarLuta(q) { if (this.luta) this.luta.parte = Math.max(0, this.luta.parte - q); }
  quemSegura(alvo) { if (!alvo.agarrado) return VAZIO; const { serenados, npcs } = this.sim, l = serenados.quemAgarra?.(alvo); if (l?.length) return l; const ids = alvo.agarrado.de || (alvo.agarrado.id ? [alvo.agarrado.id] : [alvo.agarrado]); return ids.map((i) => serenados.lista.find((s) => s.id === i) || npcs.lista.find((s) => s.id === i)).filter((s) => s?.vivo); }
  hostil(npc) { return !!(this.sim.npcs.hostil?.(npc) ?? npc.hostil); }
  naPoca(x, z, k) { for (const p of this.pocas) if (p.k === k && Math.abs(p.x - x) < 0.6 && Math.abs(p.z - z) < 0.6 && this.sim.segundos - p.em < 240) return true; return false; }
  /** Pensamento em primeira pessoa, sem repetir antes de `espera` segundos. */
  pensar(chave, tom = 'corpo', espera = 8, valores) { const em = this.falou.get(chave); if (em !== undefined && this.sim.segundos - em < espera) return; const c = `combate.frase.${chave}`; if (!temTexto(c)) return; this.falou.set(chave, this.sim.segundos); this.sim.eventos.emitir('frase', { texto: t(c, valores), tom }); }
  avisar(chave, valores, tipo = 'ruim') { this.sim.eventos.emitir('aviso', { texto: t(chave, valores), tipo }); }
  nomeDe(item) { const n = this.sim.dados.itens[item.tipo]?.nome; return n ? t(n).toLowerCase() : item.tipo; }
  soltarNoChao(item, ser, dist = 0.4) { const a = this.sorteio.n() * 6.283, m = this.sim.mundo; const p = { x: ser.x, z: ser.z, k: ser.k, r: 0.1 }; m.mover(p, Math.sin(a) * dist, Math.cos(a) * dist); this.sim.itens.largar(item, p.x, p.z, p.k); this.sim.som.emitir({ tipo: 'golpe', x: p.x, z: p.z, k: p.k, alcance: 5, fonte: ser }); }
  /** Tira o item de onde quer que esteja com a pessoa. */
  tirarDoCorpo(ser, item) {
    if (ser.maos?.dir === item || ser.maos?.esq === item) { tiraDaMao(this, ser, item); return true; } if (ser === this.sim.jogador && typeof this.sim.itens.tirar === 'function') return this.sim.itens.tirar(item) !== false;
    const busca = (l) => { if (!l) return false; const i = l.indexOf(item); if (i >= 0) { l.splice(i, 1); return true; } return l.some((x) => busca(x.itens)); }; if (busca(ser.bolsos?.itens) || busca(ser.itens)) return true; for (const v of Object.values(ser.vestindo || {})) if (v && busca(v.itens)) return true; return false;
  }
  cravar(alvo, item) { const c = this.cravados.get(alvo.id) || { itens: [], x: 0, z: 0, k: 0 }; c.itens.push(item); c.x = alvo.x; c.z = alvo.z; c.k = alvo.k; this.cravados.set(alvo.id, c); alvo.cravado = c.itens.map((i) => i.tipo); }
  surdo(segundos, forte) { this.surdez = segundos; this.zumbido = 1; if (forte) this.pensar('surdo', 'corpo', 20); }
  /** Bater em gente viva pesa. Quem viu lembra. */
  violencia(de, em, letal, forca = 0.5) {
    const { sim, B } = this, G = B.gente; if (de !== sim.jogador || !em || em === de) return; const defesa = this.marcas.get(em.id)?.hostil ?? this.hostil(em); /* quem apanhou primeiro e revidou não vira agressor */ const antes = this.brigas.get(em.id), agora = sim.segundos; if (antes && !letal && agora - antes.em < 4) { antes.em = agora; return; } if (antes?.letal) return; this.brigas.set(em.id, { em: agora, letal });
    const m = letal ? G.matar : G, q = (defesa ? 0.5 : 1) * limitar(forca, 0.2, 1.2); sim.mente.abalar({ panico: m.panico * q, estresse: m.estresse * q, tristeza: m.tristeza * q, culpa: (letal ? G.culpa_morte : G.culpa) * q * (defesa ? G.defesa : 1), motivo: t(letal ? 'combate.motivo_mental.matei' : 'combate.motivo_mental.bati') });
    const testemunhas = sim.npcs.lista.filter((n) => n !== em && n.vivo && Math.hypot(n.x - em.x, n.z - em.z) < G.ver && sim.mundo.ve(n.x, n.z, n.y + 1.5, em.x, em.z, em.y + 1)); sim.eventos.emitir('violencia', { de, em, letal, forca, defesa, testemunhas }); const nome = em.nome || t('combate.alguem'); this.pensar(letal ? (defesa ? 'matei_defesa' : 'matei_gente') : defesa ? 'bati_defesa' : 'bati_gente', 'medo', letal ? 0 : 20, { nome }); if (letal || !antes) sim.cronica.registrar(t(letal ? (defesa ? 'combate.cronica.matei_defesa' : 'combate.cronica.matei') : 'combate.cronica.bati', { nome }), letal ? G.cronica : G.cronica_briga, { tipo: 'violencia', ser: em.id });
  }
  #morreu(ser) {
    const { sim, B } = this, m = this.marcas.get(ser.id); this.golpes.delete(ser.id); this.chao.delete(ser.id); this.recargas.delete(ser.id); if (!m || m.de !== sim.jogador.id || sim.segundos - m.em > 1200 || ser === sim.jogador) return; const e = especie(sim, ser);
    if (e === 'npc') { this.conta.gente++; this.violencia(sim.jogador, ser, true, 1); return; } if (e === 'bicho') { this.conta.bichos++; return; } const M = B.medo; this.conta.serenados++;
    if (!this.conta.primeira) { this.conta.primeira = true; sim.mente.abalar({ ...M.primeira, motivo: t('combate.motivo_mental.primeira') }); this.pensar('primeira', 'medo', 0); sim.cronica.registrar(t('combate.cronica.primeira'), 0.4, { tipo: 'morte', ser: ser.id }); return; }
    const costume = 1 / (1 + this.conta.serenados / M.costume); sim.mente.abalar({ estresse: M.morte.estresse * costume, tristeza: M.morte.tristeza * costume, motivo: t('combate.motivo_mental.morte') }); sim.mente.aliviar({ panico: -M.morte.panico }); this.#reparar(ser);
  }
  /** Quem era: detalhe de roupa e corpo que a gente repara sem querer. */
  #reparar(ser) { const r = ser.aparencia?.roupas || {}, tem = (s, id) => r[s]?.tipo === id; const ch = tem('casaco', 'jaleco') ? 'era_jaleco' : tem('casaco', 'colete_refletivo') ? 'era_colete' : tem('cabeca', 'capacete_obra') ? 'era_obra' : tem('cabeca', 'capacete_moto') ? 'era_moto' : (ser.aparencia?.idade || 30) > 62 ? 'era_idoso' : tem('pes', 'chinelo') ? 'era_chinelo' : 'era'; if (this.sorteio.chance(0.45)) this.pensar(ch, 'medo', 75); }

  // ---- registro -------------------------------------------------------------------------------------------------
  ligar() {
    const { sim } = this, { comandos, interacoes, eventos } = sim, j = () => sim.jogador; const ang = (a) => (Number.isFinite(a) ? a : j().querer.mira ?? j().ang); const feito = (motivo) => (motivo ? { ok: false, motivo } : undefined);
    const livre = (caido = true) => impedido(this, j()) || (caido && caiu(this, j()) ? t('combate.motivo.caido') : null);
    comandos.registrar('Atacar', { validar: () => livre(), executar: (s, a) => { const item = itemDeTiro(this, j()); if (item && j().querer.mira !== null && !j().agarrado && !a.coronha) return feito(atirar(this, j(), { ang: ang(a.ang) })); const m = a.coronha ? undefined : usarDaMao(this, j(), ang(a.ang)); if (m !== undefined) return feito(m); return feito(golpear(this, j(), { ang: ang(a.ang), forte: !!a.forte, parte: a.parte })); } });
    comandos.registrar('Empurrar', { validar: () => livre(), executar: (s, a) => feito(j().agarrado ? soltarSe(this) : empurrar(this, j(), { ang: ang(a.ang) })) });
    comandos.registrar('Chutar', { validar: () => livre(false), executar: (s, a) => feito(chutar(this, j(), { ang: ang(a.ang) })) });
    comandos.registrar('Recuar', { validar: () => livre(), executar: (s, a) => feito(recuar(this, j(), { ang: Number.isFinite(a.ang) ? a.ang : undefined })) });
    comandos.registrar('Finalizar', { validar: (s, a) => (a.ser ? motivoFinalizar(this, j(), a.ser) : t('combate.motivo.nada')), executar: (s, a) => { const r = finalizar(this, j(), a.ser, a.jeito); if (!r) this.conta.finalizados++; return feito(r); } });
    comandos.registrar('SoltarSe', { validar: () => (j().agarrado || this.atado ? impedido(this, j()) : t('combate.motivo.solto')), executar: () => { if (this.atado && !j().agarrado) { const m = puxarCorda(this); return m ? { ok: false, motivo: m } : { parte: this.atado?.parte ?? 1 }; } const r = soltarSe(this); return r ? { ok: false, motivo: r } : { parte: this.luta?.parte ?? 1 }; } });
    comandos.registrar('Atirar', { validar: () => impedido(this, j()) || (itemDeTiro(this, j()) ? null : t('combate.motivo.sem_tiro')), executar: (s, a) => feito(atirar(this, j(), { ang: ang(a.ang) })) });
    comandos.registrar('Recarregar', { validar: () => impedido(this, j()) || motivoRecarga(this, j()), executar: () => feito(recarregar(this, j())) });
    comandos.registrar('Arremessar', { validar: (s, a) => motivoArremesso(this, j(), a.item), executar: (s, a) => feito(arremessar(this, j(), a.item, num(a.x, j().x + Math.sin(j().ang) * 6), num(a.z, j().z + Math.cos(j().ang) * 6))) });
    comandos.registrar('BaterPorta', { validar: (s, a) => motivoPorta(this, j(), a.obj), executar: (s, a) => feito(baterPorta(this, j(), a.obj)) });
    comandos.registrar('Tombar', { validar: (s, a) => motivoTombar(this, j(), a.obj), executar: (s, a) => { const o = s.mundo.centro(a.obj); j().olharPara(o.x, o.z); s.acoes.comecar({ nome: t('combate.acao.tombando'), segundos: this.B.tombar.tempo, pose: 'empurrar', alvo: o, aoFim: () => { if (!motivoTombar(this, j(), a.obj)) tombar(this, j(), a.obj); } }); } });
    comandos.registrar('ArrancarArma', { validar: (s, a) => this.#motivoArrancar(a.ser), executar: (s, a) => { s.acoes.comecar({ nome: t('combate.acao.arrancando'), segundos: this.B.tempos.arrancar, pose: 'agachar_mexer', alvo: a.ser, som: { tipo: 'mastigar', cada: 0.8 }, aoFim: () => { if (!this.#motivoArrancar(a.ser)) this.#arrancar(a.ser); } }); } });
    comandos.registrar('LimparArma', { validar: (s, a) => this.#motivoLimpar(a.item), executar: (s, a) => { const T = this.B.tiro; s.acoes.comecar({ nome: t('combate.acao.limpando'), segundos: T.limpar, pose: 'mexer', aoFim: () => { const oleo = this.#comEtiqueta('gordura') || this.#comEtiqueta('oleo_maquina'); a.item.sujo = limitar((a.item.sujo || 0) - T.limpar_tira * (oleo ? 1 : this.B.tempos.sem_oleo), 0, 1); a.item.sangue = 0; if (this.sorteio.chance(this.B.tempos.limpar_gasta)) { const p = this.#comEtiqueta('pano'); if (p?.tipo === 'pano_limpo') s.itens.gastar(p, 1); } this.pensar('limpei', 'corpo', 0); s.eventos.emitir('item:usou', { item: a.item }); } }); } });
    comandos.registrar('Descarregar', { validar: (s, a) => (!a.item || !this.B.fogo[a.item.tipo] ? t('combate.motivo.nada') : a.item.carga > 0 ? livre() : t('combate.motivo.ja_vazia')), executar: (s, a) => { const n = a.item.carga; s.acoes.comecar({ nome: t('combate.acao.descarregando'), segundos: this.B.tempos.descarregar + n * this.B.tempos.descarregar_um, pose: 'mexer', som: { tipo: 'recarregar', cada: 0.6 }, aoFim: () => { const F = this.B.fogo[a.item.tipo]; for (let i = 0; i < a.item.carga; i++) s.itens.dar(s.itens.criar(a.item.municao || F.municao[0])); a.item.carga = 0; } }); } });
    comandos.registrar('CatarPedra', { validar: () => livre() || (!s_pedra(sim) ? t('combate.motivo.nada') : temPedraNoChao(this, j()) ? null : t('combate.motivo.sem_pedra_aqui')), executar: (s) => { s.acoes.comecar({ nome: t('combate.acao.catando_pedra'), segundos: this.B.tempos.catar, pose: 'agachar_mexer', som: { tipo: 'agachado', cada: 1 }, aoFim: () => { for (let i = this.sorteio.inteiro(this.B.tempos.pedras[0], this.B.tempos.pedras[1]); i > 0; i--) s.itens.dar(s.itens.criar('pedra')); } }); } });
    comandos.registrar('PorAcessorio', { validar: (s, a) => livre() || motivoPorAcessorio(this, a.arma, a.item), executar: (s, a) => feito(porAcessorio(this, a.arma, a.item)) }); comandos.registrar('TirarAcessorio', { validar: (s, a) => livre() || motivoTirarAcessorio(this, a.arma, a.id), executar: (s, a) => feito(tirarAcessorio(this, a.arma, a.id)) });
    for (const [nome, motivo, faz] of [['MandarRender', motivoRender, mandarRender], ['Revistar', motivoRevistar, revistar], ['Amarrar', motivoAmarrar, amarrar], ['Desamarrar', motivoDesamarrar, desamarrar], ['Desacordar', motivoDesacordar, desacordar]]) comandos.registrar(nome, { validar: (s, a) => motivo(this, a.ser), executar: (s, a) => feito(faz(this, a.ser)) });
    comandos.travas.push((nome) => (this.atado && !DE_MAOS_ATADAS.has(nome) ? t('combate.motivo.estou_atado') : null)); eventos.em('gente', (d) => talvezAmarrem(this, d));
    interacoes.registrar((s, a) => this.#opcoes(s, a));
    eventos.em('morte', ({ ser }) => this.#morreu(ser)); eventos.em('golpe', ({ de, em, letal, dano }) => { if (de === sim.jogador && em !== de && sim.npcs.lista.includes(em) && !letal) this.violencia(de, em, false, limitar((dano || 5) / 25, 0.2, 1.2)); });
    eventos.em('membro', ({ ser, x, z, k }) => { const eu = sim.jogador; if (ser === eu || !eu.vivo || eu.k !== k || Math.hypot(x - eu.x, z - eu.z) > this.B.medo.membro_longe) return; sim.mente.abalar({ panico: this.B.medo.membro / (1 + this.conta.serenados / this.B.medo.costume), motivo: t('combate.motivo_mental.pedaco') }); });
    eventos.em('sangue', (e) => { if (e.tipo !== 'poca' || e.qtd < 0.3) return; const p = this.pocas[this.iPoca] || (this.pocas[this.iPoca] = {}); p.x = e.x; p.z = e.z; p.k = e.k; p.em = sim.segundos; this.iPoca = (this.iPoca + 1) % 48; });
    eventos.em('jogador:nasceu', () => { this.atado = null; this.golpes.clear(); this.recargas.clear(); this.rajadas.length = 0; this.chao.clear(); this.impulsos.length = 0; this.cansados.delete('jogador'); this.marcas.delete('jogador'); this.luta = null; this.mira = 0; this.zumbido = 0; this.conta = { acertos: 0, erros: 0, tiros: 0, portas: 0, serenados: 0, gente: 0, bichos: 0, finalizados: 0, primeira: false }; });
    eventos.em('mundo:pronto', () => this.#religar());
  }
  /** Coisa solta com a pessoa (o que está vestido não conta) com esta etiqueta. */
  #comEtiqueta(e) { const veste = Object.values(this.sim.jogador.vestindo || {}); return this.sim.itens.todosDoJogador().find((i) => !veste.includes(i) && this.sim.itens.tem(i, e)); }
  #motivoLimpar(item) { if (!item || this.B.fogo[item.tipo]?.tipo !== 'fogo') return t('combate.motivo.nada'); if (!((item.sujo || 0) > 0.08 || item.sangue > 0.1)) return t('combate.motivo.ja_limpa'); return this.#comEtiqueta('pano') ? null : t('combate.motivo.sem_pano'); }
  #motivoArrancar(ser) { if (!ser || !this.cravadosEm(ser).length) return t('combate.motivo.nada'); const j = this.sim.jogador; if (Math.hypot(ser.x - j.x, ser.z - j.z) > 1.6 || Math.abs((ser.y || 0) - j.y) > 1.2) return t('motivo.longe'); if (ser.vivo && !noChao(this, ser)) return t('combate.motivo.em_pe'); return impedido(this, j); }
  #arrancar(ser) { const c = this.cravados.get(ser.id), item = c.itens.pop(), j = this.sim.jogador; if (!c.itens.length) this.cravados.delete(ser.id); ser.cravado = c.itens.map((i) => i.tipo); respingar(this, j, ser, item, 12, 'corte', especie(this.sim, ser)); if (ser.vivo) ferir(this, ser, { parte: 'tronco', dano: this.B.tempos.arrancar_dano, tipo: 'corte', dx: 0, dz: 0, de: j, arma: item.tipo }); this.sim.eventos.emitir('sangue', { x: ser.x, y: (ser.y || 0) + 0.2, z: ser.z, k: ser.k, dx: 0, dz: 0, qtd: 0.5, tipo: 'jorro', ser }); if (!j.maos.dir && !semBraco(j, 'd')) j.maos.dir = item; else this.sim.itens.dar(item); this.sim.eventos.emitir('item:pegou', { item }); this.pensar('arranquei', 'corpo', 20); }
  #opcoes(s, a) {
    const j = s.jogador, l = [];
    if (a.tipo === 'ser') {
      const ser = a.ser, d = Math.hypot(ser.x - j.x, ser.z - j.z); if (this.cravados.has(ser.id)) l.push({ texto: t('combate.acao.arrancar', { arma: this.nomeDe(this.cravadosEm(ser).at(-1)) }), comando: 'ArrancarArma', args: { ser }, prioridade: ser.vivo ? 4 : 8 }); if (!ser.vivo) return l;
      const e = especie(s, ser), item = itemDeBater(this, j), pos = exposto(this, j, ser, fichaDaArma(this, item?.tipo ?? 'maos_vazias')); const inimigo = e === 'serenado' || (e === 'npc' && this.hostil(ser)); if (pos && e !== 'bicho' && (inimigo || pos === 'caido')) { let p = inimigo ? 9 : -4; for (const [nome] of finalizacoes(this, j, ser).slice(0, 4)) l.push({ texto: t(`combate.finalizar.${nome}`), comando: 'Finalizar', args: { ser, jeito: nome }, prioridade: (p -= 0.1) }); }
      if (d < 1.6 && e !== 'bicho') { const ang = anguloPara(ser.x - j.x, ser.z - j.z); if (noChao(this, ser)) l.push({ texto: t('combate.acao.chutar'), comando: 'Chutar', args: { ang }, prioridade: inimigo ? 5 : -6 }); else l.push({ texto: t('combate.acao.empurrar'), comando: 'Empurrar', args: { ang }, prioridade: inimigo ? 6 : -5 }); } if (e === 'npc') this.#vivos(s, ser, inimigo, l); return l;
    }
    if (a.tipo === 'objeto') { const f = s.dados.moveis[a.obj.tipo]; if (f.marcas?.includes('porta') && a.obj.aberta && !a.obj.quebrada && noVao(this, j, a.obj).l.some((x) => especie(s, x) !== 'bicho')) l.push({ texto: t('combate.acao.bater_porta'), comando: 'BaterPorta', args: { obj: a.obj }, prioridade: 14 }); else if (f.marcas?.includes('porta') && !a.obj.aberta && !a.obj.quebrada && a.obj.trancada && !s.forcar?.classe(a.obj)) { const c = s.mundo.centro(a.obj); l.push({ texto: t('combate.acao.chutar_porta'), comando: 'Chutar', args: { ang: anguloPara(c.x - j.x, c.z - j.z) }, prioridade: 1 }); } if (a.obj.lado === undefined && f.solido && (f.alto || 0) >= this.B.tombar.alto && !a.obj.tombado) { if (!motivoTombar(this, j, a.obj) || s.serenados.perto(j.x, j.z, 6, j.k).length) { const m = motivoTombar(this, j, a.obj); if (m !== t('combate.motivo.nao_tomba')) l.push({ texto: t('combate.acao.tombar'), comando: 'Tombar', args: { obj: a.obj }, prioridade: -3 }); } } return l; }
    if (a.tipo === 'item') { const i = a.item, F = this.B.fogo[i.tipo], def = s.dados.itens[i.tipo]; if (F) { if (itemDeTiro(this, j) === i) l.push({ texto: t(i.travada ? 'combate.acao.destravar' : 'combate.acao.recarregar'), comando: 'Recarregar', args: {}, prioridade: 5 }); if (i.carga > 0 && F.tipo === 'fogo') l.push({ texto: t('combate.acao.descarregar'), comando: 'Descarregar', args: { item: i }, prioridade: 1 }); if (F.tipo === 'fogo') l.push({ texto: t('combate.acao.limpar'), comando: 'LimparArma', args: { item: i }, prioridade: 2 }); } if (F || this.B.acessorios[i.tipo]) opcoesDeAcessorio(this, i, l); if (def && (def.peso_kg || 0) <= this.B.arremesso.max_quilos && def.etiquetas.some((e) => JOGAVEL.has(e))) l.push({ texto: t(def.etiquetas.some((e) => e === 'rojao' || e === 'fogo_arma') ? 'combate.acao.acender_jogar' : 'combate.acao.jogar'), comando: 'Arremessar', args: { item: i, x: j.x + Math.sin(j.ang) * 7, z: j.z + Math.cos(j.ang) * 7 }, prioridade: -2 }); return l; }
    if (a.tipo === 'celula' && s_pedra(s) && Math.hypot(a.x + 0.5 - j.x, a.z + 0.5 - j.z) < 2 && a.k === j.k && temPedraNoChao(this, j)) l.push({ texto: t('combate.acao.catar_pedra'), comando: 'CatarPedra', args: {}, prioridade: -8 }); return l;
  }

  /** Outras saídas com gente: aparecem só quando fazem sentido. */
  #vivos(s, ser, inimigo, l) {
    const j = s.jogador, por = (comando, texto, prioridade, motivo) => l.push({ texto: t(`combate.acao.${texto}`), comando, args: { ser }, prioridade, motivo: motivo || undefined }); if (ser.atado) por('Desamarrar', 'desamarrar', 7, motivoDesamarrar(this, ser)); if (entregue(ser) || (inimigo && noChao(this, ser))) { if (!ser.atado && !motivoAmarrar(this, ser)) por('Amarrar', 'amarrar', 8); if (!motivoRevistar(this, ser)) por('Revistar', 'revistar', 8.5); }
    if ((inimigo || j.querer.mira !== null) && !motivoRender(this, ser)) por('MandarRender', 'mandar_render', inimigo ? 10 : 2); if (!motivoDesacordar(this, ser)) por('Desacordar', 'desacordar', inimigo ? 9.5 : -7);
  }

  // ---- tempo ----------------------------------------------------------------------------------------------------
  passo(dt) {
    const j = this.sim.jogador; if (this.golpes.size) passoGolpes(this, dt); if (this.recargas.size) passoRecargas(this, dt); passoMira(this, dt); if (this.impulsos.length) passoImpulsos(this, dt); if (this.quedas.length) passoQuedas(this, dt); if (this.chao.size) passoChao(this, dt); if (j.agarrado || this.luta) passoLuta(this, dt); if (this.jorros.length) passoJorros(this, dt); if (this.rajadas.length) passoRajadas(this, dt); if (this.nevoas.length || this.sinais.length) passoTropa(this, dt); if (this.projeteis.length) passoProjeteis(this, dt); if (this.atado) passoAtado(this, dt); if (j.vivo && (j.maos.dir || j.maos.esq) && !j.dormindo) pingar(this, j, dt); if (this.zumbido > 0) this.zumbido = Math.max(0, this.zumbido - dt / this.surdez);
  }
  minuto(m) {
    if (this.presos.size) minutoPresos(this);
    for (const [id, c] of this.cravados) { const s = this.#ser(id); if (s) { c.x = s.x; c.z = s.z; c.k = s.k; if (!s.cravado) s.cravado = c.itens.map((i) => i.tipo); } else if (this.sim.mundo.pronto(c.x, c.z)) { for (const i of c.itens) this.sim.itens.largar(i, c.x, c.z, c.k); this.cravados.delete(id); } }
    if (m % 30 === 0) { const agora = this.sim.segundos; for (const mapa of [this.marcas, this.brigas]) for (const [id, v] of mapa) if (agora - v.em > 1800) mapa.delete(id); for (const id of [...this.danos.keys()]) if (!this.#ser(id)) this.danos.delete(id); for (const [id, v] of this.cansados) if (v.v - (agora - v.em) * this.B.cansaco.por_segundo <= 0) this.cansados.delete(id); for (const [id, v] of this.folegos) if (agora - v.em > 60) this.folegos.delete(id); }
  }
  dia() { for (const [id, d] of this.danos) for (const p in d) if ((d[p] *= 0.7) < 1) delete d[p]; }
  #ser(id) { const { jogador, serenados, npcs, animais } = this.sim; if (id === jogador.id) return jogador; return serenados.lista.find((s) => s.id === id) || npcs.lista.find((s) => s.id === id) || animais.lista.find((s) => s.id === id) || null; }

  // ---- telas ----------------------------------------------------------------------------------------------------
  /** Para a tela: { arma, nome, cond 0..1, frase, sangue 0..1, fogo: { balas, cabe, reserva, travada, sujeira, acessorios: [id], inercia (1 = revólver), sem_espaco, liquido } | null, mira 0..1 (1 = firme), abertura (rad), alcance, ocupado, recarga: { fase, parte 0..1 } | null, presa, cansaco 0..1, luta, caido, zumbido, atado: { com, parte 0..1 } | null } */
  quadro() {
    const j = this.sim.jogador, item = itemDeBater(this, j), d = fichaDaArma(this, item?.tipo ?? 'maos_vazias'), tiro = itemDeTiro(this, j), F = tiro && this.B.fogo[tiro.tipo], g = this.golpes.get(j.id), r = this.recarga; const cond = item?.cond ?? 1;
    return { arma: d.id, nome: item ? t(this.sim.dados.itens[item.tipo].nome) : t('combate.maos_vazias'), cond, frase: item ? t(`combate.cond.${cond > 0.75 ? 4 : cond > 0.5 ? 3 : cond > 0.25 ? 2 : cond > 0.1 ? 1 : 0}`) : '', sangue: item?.sangue || 0, fogo: F ? { balas: tiro.carga || 0, cabe: F.capacidade, reserva: quantas(this, j, tiro), travada: !!tiro.travada, sujeira: tiro.sujo || 0, acessorios: Object.keys(montados(tiro)), inercia: inercia(this, j, tiro), sem_espaco: this.semEspaco, liquido: !!F.liquido } : null, mira: this.mira, abertura: F ? abertura(this, j, tiro, this.mira) : 0, alcance: F ? F.alcance : d.alcance, ocupado: !!g, recarga: r ? { fase: r.fase, parte: limitar(r.t / r.dura, 0, 1) } : null, presa: g?.modo === 'puxar', cansaco: cansaco(this, j), luta: this.luta, caido: caiu(this, j), zumbido: this.zumbido, atado: this.atado };
  }

  // ---- salvar ---------------------------------------------------------------------------------------------------
  salvar() {
    const agora = this.sim.segundos, lista = (m, f = (v) => v) => [...m].map(([id, v]) => [id, f(v)]);
    return { sangue: this.verSangue?.() ?? this.sangueNoMundo, /* as marcas quem desenha é que conhece; sem desenho, ficam as que vieram do salvamento */ conta: this.conta, cansados: lista(this.cansados), folegos: lista(this.folegos), marcas: lista(this.marcas), brigas: lista(this.brigas), danos: lista(this.danos), cravados: lista(this.cravados), pocas: this.pocas, iPoca: this.iPoca, projeteis: this.projeteis, nevoas: this.nevoas, sinais: this.sinais, nProjetil: this.nProjetil, jorros: this.jorros.filter((j) => j.ser.vivo).map((j) => ({ ...j, ser: j.ser.id })), chao: lista(this.chao, (q) => ({ t: q.t, chao: q.chao, fim: q.fim })), quedas: this.quedas.filter((q) => q.ser.vivo).map((q) => ({ ...q, ser: q.ser.id, de: q.de?.id ?? null })), zumbido: this.zumbido, surdez: this.surdez, mira: this.mira, presos: lista(this.presos), atado: this.atado, em: agora };
  }
  carregar(d) {
    if (!d || typeof d !== 'object') return; this.sangueNoMundo = Array.isArray(d.sangue) && d.sangue.length <= 21000 && d.sangue.every(Number.isFinite) ? d.sangue : []; const mapa = (l, f) => new Map((Array.isArray(l) ? l : []).filter((p) => Array.isArray(p) && typeof p[0] === 'string' && p[1] && typeof p[1] === 'object').map(([id, v]) => [id, f(v)]).filter((p) => p[1])); const tempo = (v) => ({ ...v, em: num(v.em) }); const pos = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.z) && Number.isInteger(p.k); const item = (i) => i && typeof i.tipo === 'string' && !!this.sim.dados.itens[i.tipo];
    for (const k in this.conta) if (typeof d.conta?.[k] === typeof this.conta[k]) this.conta[k] = d.conta[k]; this.cansados = mapa(d.cansados, (v) => ({ v: limitar(num(v.v), 0, 1), em: num(v.em) })); this.folegos = mapa(d.folegos, (v) => ({ v: limitar(num(v.v, 1), 0, 1), em: num(v.em) })); this.marcas = mapa(d.marcas, tempo); this.brigas = mapa(d.brigas, tempo); this.danos = mapa(d.danos, (v) => Object.fromEntries(Object.entries(v).filter(([, n]) => Number.isFinite(n))));
    this.cravados = mapa(d.cravados, (v) => (pos(v) && Array.isArray(v.itens) && v.itens.every(item) && v.itens.length ? { itens: v.itens, x: v.x, z: v.z, k: v.k } : null)); this.pocas = (Array.isArray(d.pocas) ? d.pocas : []).filter(pos).slice(0, 48); this.iPoca = limitar(Math.floor(num(d.iPoca)), 0, 47); this.projeteis = (Array.isArray(d.projeteis) ? d.projeteis : []).filter((p) => pos(p) && item(p.item) && [p.y, p.vx, p.vy, p.vz].every(Number.isFinite)).slice(0, 200); const solto = (l, pre) => (Array.isArray(l) ? l : []).filter((q) => pos(q) && Number.isFinite(q.y) && Number.isFinite(q.t) && q.dura > 0 && q.dura < 600).slice(0, 24).map((q, i) => ({ ...(pre ? { id: `${pre}${i}`, chama: 0 } : { sopro: 0 }), x: q.x, y: q.y, z: q.z, k: q.k, t: Math.max(0, q.t), dura: q.dura })); this.nevoas = solto(d.nevoas); this.sinais = solto(d.sinais, 'sinal_s'); this.nProjetil = Math.max(0, Math.floor(num(d.nProjetil))); this.zumbido = limitar(num(d.zumbido), 0, 1); this.surdez = limitar(num(d.surdez, 1), 0.5, 60); this.mira = limitar(num(d.mira), 0, 1);
    this.presos = mapa(d.presos, (v) => (typeof v.com === 'string' && this.B.vivos.amarrar.escapa[v.com] !== undefined ? { com: v.com, item: item(v.item) ? { tipo: v.item.tipo, cond: num(v.item.cond, 1) } : null, em: num(v.em) } : null)); this.atado = d.atado && this.B.vivos.preso.ganho[d.atado.com] !== undefined ? { com: d.atado.com, parte: limitar(num(d.atado.parte), 0, 1), espera: 0, puxoes: num(d.atado.puxoes), em: num(d.atado.em) } : null;
    this.porLigar = { jorros: Array.isArray(d.jorros) ? d.jorros.slice(0, 24) : [], chao: Array.isArray(d.chao) ? d.chao : [], quedas: Array.isArray(d.quedas) ? d.quedas : [] };
  }
  /** Depois de carregar tudo, troca id por ser. */
  #religar() {
    const p = this.porLigar; if (!p) return; this.porLigar = null; for (const j of p.jorros) { const s = this.#ser(j.ser); if (s && Number.isFinite(j.t) && j.dura > 0 && j.bpm > 0) this.jorros.push({ ...j, ser: s }); } for (const q of p.quedas) { const s = this.#ser(q.ser); if (s && Number.isFinite(q.t) && Number.isFinite(q.y0)) this.quedas.push({ ...q, ser: s, de: q.de ? this.#ser(q.de) : null }); }
    for (const [id, q] of p.chao) { const s = this.#ser(id); if (s?.vivo && [q?.t, q?.chao, q?.fim].every(Number.isFinite)) this.chao.set(id, { ser: s, t: q.t, chao: q.chao, fim: q.fim }); }
  }
}
const VAZIO = Object.freeze([]);
/** O que ainda dá para fazer com as mãos amarradas nas costas. */
const DE_MAOS_ATADAS = new Set(['SoltarSe', 'Conversar', 'Responder', 'EncerrarConversa', 'RenderSe', 'Chamar', 'Gritar', 'Escutar', 'Observar', 'OlharCeu', 'Respirar', 'Rezar', 'Lembrar', 'Anotar', 'ApagarNota', 'Acordar', 'FecharOlhos', 'EstudarMapa', 'TracarRota', 'ApagarRota', 'MarcarLugar', 'LargarObjetivo', 'AceitarObjetivo', 'RecusarObjetivo', 'RetomarObjetivo', 'MudarDicas', 'EncerrarHistoria', 'ContinuarVivendo', 'DepurarClima', 'DepurarCorpo', 'DepurarHora', 'DepurarIA', 'DepurarIr', 'DepurarItem', 'DepurarMatar', 'DepurarNascer', 'DepurarUmidade']);
const JOGAVEL = new Set(['arremesso', 'arma', 'arma_leve', 'tijolo', 'pedra', 'vidro', 'garrafa', 'lata_vazia', 'rojao', 'barulho', 'bloco', 'metal']);
const s_pedra = (sim) => !!sim.dados.itens.pedra;

