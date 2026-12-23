// Rádio: estações com horário, voz e prazo de validade; chiado conforme o tempo; aparelhos com pilha; e a lista de desaparecidos.
// A programação é função do mundo (semente, dia, hora): quem liga no meio ouve do meio, e perder um boletim é perder mesmo.
import { Sistema } from './sistema.js';
import { Sorteio, mistura } from '../core/sementes.js';
import { limitar } from '../core/contas.js';
import { t, frases } from '../core/texto.js';
import { variacao, Palco } from './historia_cena.js';

const VAZIO = Object.freeze([]);
const preencher = (s, v) => (v ? s.replace(/\{(\w+)\}/g, (tudo, n) => v[n] ?? tudo) : s);
const perto = (sim, o) => { const c = sim.mundo.centro(o), j = sim.jogador; return Math.hypot(c.x - j.x, c.z - j.z) < 2.1 && o.k === j.k; };

export class Radio extends Sistema {
  constructor(sim) { super(sim); this.palco = new Palco(sim); this.ligados = new Set(); this.pauta = []; this.estados = {}; this.agradecer = []; this.conhecidas = new Set(); this.sobrevida = {}; this.atual = null; this.linha = null; this.agora = null; this.espera = 0; this.somEm = 0; this.n = 0; this.cache = new Map(); this.lista = null; this.sentiuFalta = new Set(); }
  get eq() { return this.sim.dados['balance/historia'].radio; }

  ligar() {
    const s = this.sim, { comandos: c } = s; const def = (a) => (a.obj ? s.dados.moveis[a.obj.tipo] : a.item ? s.dados.itens[a.item.tipo] : null);
    const eRadio = (a) => (a.obj ? !!def(a)?.marcas?.includes('radio') : !!def(a)?.etiquetas?.includes('radio'));
    const alcance = (a) => (!eRadio(a) ? t('historia.motivo.sem_radio') : a.obj && !perto(s, a.obj) ? t('motivo.longe') : null);
    if (!c.lista.has('LigarRadio')) c.registrar('LigarRadio', { validar: (_, a) => alcance(a) || ((a.obj || a.item).ligado ? null : this.semForca(a)), executar: (_, a) => { const r = a.obj || a.item; this.por(a, { ligado: !r.ligado }); if (r.ligado) this.sintonizar(a, r.estacao && this.noAr(r.estacao) ? r.estacao : null); else this.calar(); s.som.emitir({ tipo: 'tranca', x: s.jogador.x, z: s.jogador.z, k: s.jogador.k, fonte: s.jogador, alcance: 2 }); } });
    c.registrar('MudarEstacao', { validar: (_, a) => alcance(a) || ((a.obj || a.item).ligado ? null : t('historia.motivo.agora_nao')), executar: (_, a) => { this.sintonizar(a, a.estacao && s.dados.radio[a.estacao] ? a.estacao : this.proxima((a.obj || a.item).estacao)); } });
    c.registrar('TrocarPilhas', { validar: (_, a) => alcance(a) || (this.carga(a) > 0.9 ? t('historia.motivo.pilha_cheia') : this.pilhas().length ? null : t('historia.motivo.sem_pilha_nova')), executar: (_, a) => { s.itens.gastar(this.pilhas()[0], this.eq.pilha_por_troca); this.por(a, a.obj ? { pilha: 1 } : { carga: 1 }); } });
    s.interacoes.registrar((_, a) => {
      const alvo = a.tipo === 'objeto' ? { obj: a.obj } : a.tipo === 'item' ? { item: a.item } : null; if (!alvo || !eRadio(alvo)) return null; const r = alvo.obj || alvo.item; const l = [{ texto: t(r.ligado ? 'historia.acao.desligar_radio' : 'historia.acao.ligar_radio'), comando: 'LigarRadio', args: alvo, prioridade: 8 }];
      if (r.ligado) l.push({ texto: t('historia.acao.mudar_estacao'), comando: 'MudarEstacao', args: alvo, prioridade: 9 }); if (this.carga(alvo) < 0.6) l.push({ texto: t('historia.acao.por_pilha'), comando: 'TrocarPilhas', args: alvo, prioridade: 4 }); return l;
    });
    s.eventos.em('setor:entrou', ({ setor }) => { for (const id of setor.ids) { const o = s.mundo.objetos.get(id); if (o?.ligado && s.dados.moveis[o.tipo].marcas?.includes('radio')) this.ligados.add(id); } });
    s.eventos.em('setor:saiu', ({ setor }) => { for (const id of setor.ids) this.ligados.delete(id); }); s.eventos.em('objeto:saiu', ({ obj }) => this.ligados.delete(obj.id));
    s.eventos.em('objeto:mudou', ({ obj, campos }) => { if ('ligado' in campos && s.dados.moveis[obj.tipo].marcas?.includes('radio')) { if (obj.ligado) this.ligados.add(obj.id); else this.ligados.delete(obj.id); } });
  }

  // ---- aparelho ------------------------------------------------------------------------------------------------
  /** Bateria de 0 a 1. Rádio de casa vem com pilha velha, sorteada pelo próprio aparelho. */
  carga(a) { const r = a.obj || a.item, v = a.obj ? r.pilha : r.carga; return typeof v === 'number' ? v : new Sorteio(mistura(this.sim.semente, 'pilha', r.id)).entre(0.15, 0.85); }
  naTomada(o) { return this.sim.energia.temEnergia(o.x + 0.5, o.z + 0.5, o.k); }
  semForca(a) { return this.carga(a) > 0 || (a.obj && this.naTomada(a.obj)) ? null : t(a.obj ? 'historia.motivo.sem_energia' : 'historia.motivo.sem_pilha'); }
  pilhas() { return this.sim.itens.todosDoJogador().filter((i) => i.tipo === 'pilha'); }
  por(a, campos) { if (a.obj) this.sim.mundo.mudar(a.obj, campos); else Object.assign(a.item, campos); }
  sintonizar(a, est) { const id = est || this.proxima(null); this.por(a, { estacao: id }); this.linha = null; this.espera = 0; this.passo(0); }
  /** Quem o jogador está ouvindo: rádio no bolso, no carro ou na mesa ao lado. */
  aparelho() {
    const s = this.sim, j = s.jogador; for (const m of [j.maos.dir, j.maos.esq]) if (m?.ligado && this.eDeOuvir(m)) return { item: m, x: j.x, z: j.z, k: j.k };
    for (const i of s.itens.todosDoJogador()) if (i.ligado && this.eDeOuvir(i)) return { item: i, x: j.x, z: j.z, k: j.k };
    if (j.veiculo) { const v = s.veiculos.lista.find((q) => q.id === j.veiculo); if (v?.radio && v.motor !== undefined) return { carro: v, x: j.x, z: j.z, k: j.k }; }
    let m = null, d = this.eq.ouve_m; for (const id of this.ligados) { const o = s.mundo.objetos.get(id); if (!o || !o.ligado) continue; const q = Math.hypot(o.x + 0.5 - j.x, o.z + 0.5 - j.z) + Math.abs(o.k - j.k) * 4; if (q < d) { d = q; m = o; } } return m ? { obj: m, x: m.x + 0.5, z: m.z + 0.5, k: m.k } : null;
  }
  eDeOuvir(i) { return this.sim.dados.itens[i.tipo]?.etiquetas.includes('radio'); }
  calar() { this.agora = null; this.linha = null; }

  // ---- sinal ---------------------------------------------------------------------------------------------------
  /** Força do sinal de 0 a 1 onde o aparelho está: distância, chuva, raio, subsolo e antena. */
  sinal(id, x, z, k = 0) {
    const e = this.sim.dados.radio[id], q = this.eq, c = this.sim.clima.agora(x, z); let v = e.sinal[this.sim.clima.macro(x, z)]; v *= 1 - (c.chuva || 0) * q.ruido_chuva; if (c.raio) v *= 1 - q.ruido_raio; v *= 1 - (c.neblina || 0) * q.ruido_serra_neblina; if (k < 0) v *= 1 - q.ruido_subsolo; else v += Math.min(0.12, k * 0.03); v *= this.sim.cordao?.sinal(x, z) ?? 1; /* perto do gás da beira só sobra chiado */
    if (this.temAntena(x, z)) v += q.antena; return limitar(v, 0, 1);
  }
  temAntena(x, z) { const m = this.sim.tempo.minutos; if (this.ant && m - this.ant.m < 5 && Math.hypot(this.ant.x - x, this.ant.z - z) < 4) return this.ant.v; const v = this.sim.mundo.objetosPerto(x, z, 12).some((o) => o.tipo === 'antena'); this.ant = { m, x, z, v }; return v; }
  /** Come pedaços da frase quando o sinal é ruim. */
  chiar(texto, q, semente) { if (q >= this.eq.corte) return texto; const s = new Sorteio(mistura(semente, texto.length)); const perde = (1 - q / this.eq.corte) * 0.6; let falha = false; return texto.split(' ').map((p) => { if (s.chance(perde)) { if (falha) return null; falha = true; return '...'; } falha = false; return p; }).filter((p) => p !== null).join(' '); }

  // ---- estações ------------------------------------------------------------------------------------------------
  /** Último dia de cada estação, sorteado pela semente do mundo. */
  fim(id) { const e = this.sim.dados.radio[id]; return new Sorteio(mistura(this.sim.semente, 'fim', id)).inteiro(...e.ate) + (this.sobrevida[id] || 0); }
  viva(id, dia = this.sim.tempo.dia) { const e = this.sim.dados.radio[id]; return dia >= e.de && dia <= this.fim(id); }
  fase(id, dia) { const e = this.sim.dados.radio[id], f = this.fim(id); if (dia >= f) return 'ultimo'; const u = (dia - e.de) / (f - e.de); return u < this.eq.fases[0] ? 'cedo' : u < this.eq.fases[1] ? 'meio' : 'fim'; }
  /** Faixa de horário que contém o minuto do dia: { ini, i (número do bloco no dia) } em blocos de até 1 hora. */
  faixa(id, min) { let i = 0; for (const [a, b] of this.sim.dados.radio[id].horarios) for (let h = a * 60; h < b * 60; h += 60, i++) if (min >= h && min < Math.min(h + 60, b * 60)) return { ini: h, fim: Math.min(h + 60, b * 60), i }; return null; }
  blocosPorDia(id) { let n = 0; for (const [a, b] of this.sim.dados.radio[id].horarios) n += Math.ceil((b - a) * 60 / 60); return n; }
  /** A estação está falando agora ou ainda tem o que falar neste bloco? */
  noAr(id) { const b = this.blocoAgora(id); return !!b && this.sim.tempo.minutos < b.acaba; }
  blocoAgora(id) { const m = this.sim.tempo.minutos, dia = Math.floor(m / 1440) + 1; if (!this.viva(id, dia)) return null; const f = this.faixa(id, m % 1440); return f ? this.bloco(id, dia, f) : null; }
  /** Programa inteiro de um bloco: linhas com começo e fim em minutos de jogo. Guardado só na memória. */
  bloco(id, dia, f) {
    const ch = `${id}|${dia}|${f.i}|${this.versaoPauta(id)}`; const pronto = this.cache.get(ch); if (pronto) return pronto; if (this.cache.size > 60) this.cache.clear();
    const e = this.sim.dados.radio[id], s = new Sorteio(mistura(this.sim.semente, 'bloco', id, dia, f.i)), fase = this.fase(id, dia), base = `historia.radio.${id}`, v = this.valores(dia); const l = []; const diz = (texto, marca) => l.push({ texto: preencher(texto, v), marca });
    diz(variacao(`${base}.abre`, s)); if (fase === 'ultimo') { diz(variacao(`${base}.ultimo`, s)); }
    else { const corpo = this.corpo(id, fase, dia, f.i, e.linhas); const meio = Math.ceil(corpo.length / 2); for (const c of corpo.slice(0, meio)) diz(c); for (const x of this.especial(e.especial, id, dia, f.i, s)) diz(x.texto, x.marca); for (const c of corpo.slice(meio)) diz(c); diz(variacao(`${base}.fecha`, s)); }
    const seg = this.sim.tempo.segundosPorMinuto, q = this.eq; let total = 0; for (const x of l) { x.dur = limitar(x.texto.length * q.linha_por_letra_s, q.linha_min_s, q.linha_max_s) / seg; total += x.dur; }
    const corrido = id === 'nada' || id === 'chiado'; const vago = Math.max(0, f.fim - f.ini - total); const pausa = corrido ? vago / l.length : Math.min(0.6 / seg, vago / l.length); let em = (dia - 1) * 1440 + f.ini; for (const x of l) { x.em = em; em += x.dur; x.ate = em; em += pausa; } const b = { linhas: l, acaba: em, ch }; this.cache.set(ch, b); return b;
  }
  /** Linhas comuns da fase, sem repetir enquanto houver inédita. */
  corpo(id, fase, dia, i, n) {
    const l = frases(`historia.radio.${id}.${fase}`); if (!l.length) return VAZIO; const e = this.sim.dados.radio[id], f = this.fim(id), [a, b] = this.eq.fases; const ini = fase === 'cedo' ? e.de : Math.ceil(e.de + (fase === 'meio' ? a : b) * (f - e.de)); const k = (Math.max(0, dia - ini) * this.blocosPorDia(id) + i) * n; const out = [];
    for (let q = 0; q < Math.min(n, l.length); q++) { const pos = k + q, volta = Math.floor(pos / l.length); const o = new Sorteio(mistura(this.sim.semente, 'ordem', id, fase, volta)).embaralhar([...l.keys()]); out.push(l[o[pos % l.length]]); } return out;
  }
  valores(dia) { const j = this.sim.jogador; return { dia, apelido: j.apelido || j.nome || '', num: 100 + dia * 3, hora: this.sim.tempo.relogio }; }
  /** Um dos grupos chamando na faixa aberta: quem é, onde fica, o que falta e o que sobra. Bando não troca, cobra. */
  chamadoDeGrupo(dia, i, s) {
    const d = this.sim.dados.grupos?.grupos, meu = this.sim.clima.macro(this.sim.jogador.x); if (!d) return null; const l = Object.keys(d).filter((g) => (this.sim.grupos.porId(g)?.gente ?? 1) !== 0).sort((a, b) => (d[b].macro === meu) - (d[a].macro === meu) || (a < b ? -1 : 1)); if (!l.length) return null; const id = l[(dia + i) % Math.min(l.length, 5)], g = d[id]; if (g.bando && !g.precisa?.length) return null;
    const bem = (q) => t(`sociedade.bem.${q}`), v = { grupo: t(`sociedade.grupo.${id}`), precisa: bem(s.um(g.precisa)), sobra: bem(s.um(g.sobra)), lugar: this.sim.mapa.bairroOuVia(g.x, g.z) }; const texto = variacao(g.bando ? 'historia.radio.grupo.bando' : 'historia.radio.grupo.chama', s, v); return { texto: texto[0].toUpperCase() + texto.slice(1), marca: `grupo:${id}` };
  }
  /** Quem escutou um grupo passa a saber dele, e onde. */
  soubeDoGrupo(id) { const g = this.sim.dados.grupos?.grupos?.[id]; if (!g) return; const nome = t(`sociedade.grupo.${id}`), texto = t(g.bando ? 'historia.radio.grupo.nota_bando' : 'historia.radio.grupo.nota', { grupo: nome, lugar: this.sim.mapa.bairroOuVia(g.x, g.z), precisa: (g.precisa || VAZIO).map((q) => t(`sociedade.bem.${q}`)).join(', ') }); this.sim.mapa.anotar({ texto: texto[0].toUpperCase() + texto.slice(1), x: g.x, z: g.z, raio: 90, tipo: 'pista', marca: `grupo:${id}` }); }
  especial(tipo, id, dia, i, s) {
    const l = []; for (const p of this.pauta) if (p.estacao === id && this.sim.tempo.minutos >= p.ini - 1 && this.sim.tempo.minutos < p.fim && l.length < 2) l.push({ texto: p.texto, marca: p.marca });
    if (tipo === 'previsao') l.push(...this.previsao(s)); else if (tipo === 'nomes') l.push(...this.nomesDoDia(dia, i, s)); else if (tipo === 'estrada') l.push(...this.estradas(s)); else if (tipo === 'numeros') { const c = this.sim.objetivos.cifra?.(); if (c) l.push({ texto: variacao('historia.radio.numeros.bloco', s, c), marca: 'numeros' }, { texto: variacao('historia.radio.numeros.bloco', s, c), marca: 'numeros' }); }
    if (tipo === 'pedidos') { const g = this.chamadoDeGrupo(dia, i, s); if (g) l.push(g); }
    return l;
  }
  previsao(s) {
    const c = this.sim.clima, a = c.agora(1000, 2000), l = [{ texto: variacao('historia.radio.tempo.agora', s, { temp: Math.round(a.temp), umid: Math.round(a.umidade * 100), hora: this.sim.tempo.relogio }) }]; const meu = c.macro(this.sim.jogador.x);
    for (const [macro, x, z] of [['planalto', 1000, 2000], ['serra', 2800, 2200], ['litoral', 4300, 2300]].sort((p) => (p[0] === meu ? -1 : 0))) {
      const p = c.previsao(x, z); if (!Array.isArray(p)) continue; for (const q of p.slice(0, macro === meu ? 3 : 1)) { const id = String(q.estado || ''); const g = /tempor|tempest|granizo/.test(id) ? 'temporal' : /chuv|pancad|frente/.test(id) ? 'chuva' : /garoa|chuvisc/.test(id) ? 'garoa' : /nebl|nevoe/.test(id) ? 'neblina' : /nubl|encob|fech/.test(id) ? 'nublado' : 'seco';
        const h = Number(q.em) || 0, m = this.sim.tempo.hora + h; const quando = h <= 4 ? 'ja' : m < 24 ? 'hoje' : m < 30 ? 'noite' : m < 48 ? 'amanha' : 'depois'; const cz = q.certeza >= 0.75 ? 'alta' : q.certeza >= 0.5 ? 'media' : 'baixa';
        l.push({ texto: variacao(`historia.radio.tempo.prev.${g}`, s, { regiao: t(`historia.radio.tempo.regiao.${macro}`), quando: t(`historia.radio.tempo.quando.${quando}`), certeza: variacao(`historia.radio.tempo.certeza.${cz}`, s) }), marca: 'previsao' }); } }
    return l;
  }
  estradas(s) { const l = []; for (const b of (this.sim.acontecimentos.barreiras || VAZIO).slice(-2)) l.push({ texto: variacao('historia.radio.comboio.fechada', s, { via: b.via, bairro: b.bairro }), marca: `barreira:${b.id}` }); if (this.sim.objetivos.feito?.('rota_da_serra')) l.push({ texto: variacao('historia.radio.comboio.aberta', s) }); return l; }
  /** Muda quando o que a estação tem a dizer muda, para refazer o bloco. */
  versaoPauta(id) { let n = 0; const m = this.sim.tempo.minutos; for (const p of this.pauta) if (p.estacao === id && m >= p.ini - 1 && m < p.fim) n = mistura(n, p.id); return n; }
  /** Recado com hora para ir ao ar. marca volta no evento "radio" quando alguém ouve. */
  agendar({ estacao, texto, ini = this.sim.tempo.minutos, fim, marca }) { const p = { id: `p${++this.n}`, estacao, texto, ini, fim, marca }; this.pauta.push(p); if (this.pauta.length > 60) this.pauta.shift(); return p.id; }
  cancelar(marca) { this.pauta = this.pauta.filter((p) => p.marca !== marca); }

  // ---- a lista da Neide ----------------------------------------------------------------------------------------
  /** Pessoas procuradas, fixas pela semente: [{ n, nome, sexo, idade, detalhe, trem }] */
  sumidos() {
    if (this.lista) return this.lista; const d = this.sim.dados.sumidos, s = new Sorteio(mistura(this.sim.semente, 'sumidos')), b = Object.keys(this.sim.dados.lugares.bairros), l = [], usados = new Set();
    for (let n = 0; n < this.eq.sumidos; n++) { const sexo = s.chance(0.5) ? 'f' : 'm'; let nome; do nome = `${s.um(d[sexo])} ${s.um(d.sobrenomes)}`; while (usados.has(nome)); usados.add(nome); const v = { bairro: t(`historia.bairro.${s.um(b)}`), o: sexo === 'f' ? 'a' : 'o' }; l.push({ n, nome, sexo, idade: s.inteiro(9, 81), detalhe: variacao(s.chance(0.12) ? `historia.detalhe_${sexo}` : 'historia.detalhe', s, v), trem: n < this.eq.no_trem }); }
    return (this.lista = l);
  }
  /** 'sumido' | 'achado' (sei onde está) | 'avisado' (dei notícia) */
  estadoDe(n) { return this.estados[n] || 'sumido'; }
  achar(n) { if (this.estadoDe(n) === 'sumido') this.estados[n] = 'achado'; }
  avisar(n) { this.estados[n] = 'avisado'; this.agradecer.push(n); this.cache.clear(); }
  nomesDoDia(dia, i, s) {
    const l = [], v = (p) => ({ nome: p.nome, idade: p.idade, detalhe: p.detalhe, o: p.sexo === 'f' ? 'a' : 'o' }); for (const n of this.agradecer.slice(0, 2)) l.push({ texto: variacao('historia.radio.vigilia.obrigada', s, v(this.sumidos()[n])), marca: `obrigada:${n}` });
    l.push({ texto: variacao('historia.radio.vigilia.lista', s) }); const vivos = this.sumidos().filter((p) => this.estadoDe(p.n) !== 'avisado'); if (!vivos.length) return l; const q = Math.min(this.eq.nomes_dia, vivos.length), k = (dia * 3 + i) * q;
    // quem estava no trem aparece espalhado: um ouvinte atento repara
    for (let a = 0; a < q; a++) { const p = vivos[(k + a) * 7 % vivos.length]; l.push({ texto: variacao(p.trem ? 'historia.radio.vigilia.trem' : 'historia.radio.vigilia.nome_linha', s, v(p)), marca: p.trem ? 'trem' : `nome:${p.n}` }); } return l;
  }

  // ---- andamento -----------------------------------------------------------------------------------------------
  /** Rádio ligado longe da pessoa continua falando sozinho, e continua chamando. */
  #sozinhos() { const s = this.sim, meu = this.atual?.obj; for (const id of this.ligados) { const o = s.mundo.objetos.get(id); if (!o?.ligado || o === meu) continue; const c = s.mundo.centro(o); s.som.emitir({ tipo: 'radio', x: c.x, z: c.z, k: o.k, fonte: null }); } }

  passo(dt) {
    if (this.ligados.size && (this.longeEm = (this.longeEm ?? 0) - dt) <= 0) { this.longeEm = this.eq.som_s; this.#sozinhos(); }
    if ((this.espera -= dt) > 0) return; const s = this.sim, j = s.jogador; this.espera = 0.25; if (!j.vivo || j.dormindo) { if (this.agora) this.calar(); return; }
    const a = this.aparelho(); this.atual = a; if (!a) { if (this.agora || this.linha) this.calar(); return; }
    const r = a.obj || a.item || a.carro; const id = r.estacao && s.dados.radio[r.estacao] ? r.estacao : (r.estacao = this.proxima(null)); const m = s.tempo.minutos;
    if ((this.somEm -= 0.25) <= 0) { this.somEm = this.eq.som_s; s.som.emitir({ tipo: 'radio', x: a.x, z: a.z, k: a.k, fonte: a.obj ? null : j, ...(a.item ? { alcance: 5 } : {}) }); }
    const b = this.blocoAgora(id); let l = null; if (b) for (const x of b.linhas) if (m >= x.em && m < x.ate) { l = x; break; }
    if (!l) { this.linha = null; if (this.agora) this.agora = { texto: '', estacao: t(s.dados.radio[id].nome), id, sinal: 0, voz: null }; if (!this.viva(id) && s.tempo.dia > s.dados.radio[id].de) this.falta(id); return; } if (this.linha === l) return; this.linha = l;
    const q = this.sinal(id, a.x, a.z, a.k), texto = this.chiar(l.texto, q, l.em); const nome = t(s.dados.radio[id].nome); this.agora = { texto, estacao: nome, id, sinal: q, voz: s.dados.radio[id].voz };
    const ouviu = q > this.eq.corte * 0.5; if (ouviu) this.conhecidas.add(id); s.eventos.emitir('radio', { texto, voz: s.dados.radio[id].voz, estacao: nome, id, sinal: q, marca: ouviu ? l.marca : undefined });
    if (ouviu) { const v = s.dados.radio[id].alivio * q; if (v > 0) s.mente.aliviar({ solidao: v, tedio: v }); else if (v < 0) s.mente.abalar({ estresse: -v, motivo: nome }); if (l.marca?.startsWith('grupo:')) this.soubeDoGrupo(l.marca.slice(6)); if (l.marca?.startsWith('obrigada:')) { const n = Number(l.marca.slice(9)); this.agradecer = this.agradecer.filter((x) => x !== n); s.mente.aliviar({ tristeza: 0.05 }); } }
  }
  /** A primeira vez que alguém procura uma voz que já não existe. */
  falta(id) { if (this.sentiuFalta.has(id) || !this.conhecidas.has(id)) return; this.sentiuFalta.add(id); const nome = t(this.sim.dados.radio[id].nome); this.palco.frase('historia.radio.morreu_estacao', 'medo', { estacao: nome }); this.sim.mente.abalar({ tristeza: 0.06, motivo: nome }); }
  minuto() {
    const q = 1 / (this.eq.pilha_h * 60); for (const id of this.ligados) { const o = this.sim.mundo.objetos.get(id); if (!o?.ligado) { this.ligados.delete(id); continue; } if (this.naTomada(o)) continue; const c = this.carga({ obj: o }) - q; if (c <= 0) { this.sim.mundo.mudar(o, { ligado: false, pilha: 0 }); if (this.atual?.obj === o) this.palco.frase('historia.radio.acabou_pilha'); } else o.pilha = c; }
    const a = this.atual; if (a?.item?.ligado) { const c = this.carga(a) - q; a.item.carga = Math.max(0, c); if (c <= 0) { a.item.ligado = false; this.calar(); this.palco.frase('historia.radio.acabou_pilha'); } }
    const m = this.sim.tempo.minutos; if (this.pauta.length && this.pauta[0].fim < m) this.pauta = this.pauta.filter((p) => p.fim >= m);
  }
  /** Próxima estação que está falando e que o sinal alcança, em ordem de mostrador; sem nenhuma, a música. */
  proxima(de) { const j = this.sim.jogador, ids = Object.keys(this.sim.dados.radio), i = de ? ids.indexOf(de) : -1; for (let q = 1; q <= ids.length; q++) { const id = ids[(i + q) % ids.length]; if (this.viva(id) && this.noAr(id) && this.sinal(id, j.x, j.z, j.k) > 0.2) return id; } return this.viva('nada') ? 'nada' : 'chiado'; }
  /** Para as telas: [{ id, nome, freq, noAr, viva, sinal 0..1, horarios: texto, conhecida }]. Só aparece hora de quem já se ouviu. */
  estacoes() { const j = this.sim.jogador; return Object.entries(this.sim.dados.radio).filter(([id]) => this.conhecidas.has(id)).map(([id, e]) => ({ id, nome: t(e.nome), freq: e.freq, viva: this.viva(id), noAr: this.noAr(id), sinal: this.sinal(id, j.x, j.z, j.k), horarios: e.horarios.map(([a]) => `${String(Math.floor(a)).padStart(2, '0')}h${a % 1 ? String(Math.round((a % 1) * 60)).padStart(2, '0') : ''}`).slice(0, 8).join(', '), conhecida: true })); }

  salvar() { return { pauta: this.pauta, estados: this.estados, agradecer: this.agradecer, conhecidas: [...this.conhecidas], sobrevida: this.sobrevida, falta: [...this.sentiuFalta], n: this.n }; }
  carregar(d) {
    if (!d || typeof d !== 'object') return; const est = this.sim.dados.radio, lista = (v) => (Array.isArray(v) ? v : VAZIO); this.pauta = lista(d.pauta).filter((p) => p && est[p.estacao] && typeof p.texto === 'string' && Number.isFinite(p.ini) && Number.isFinite(p.fim)).slice(0, 60).map((p) => ({ id: String(p.id), estacao: p.estacao, texto: p.texto.slice(0, 600), ini: p.ini, fim: p.fim, marca: typeof p.marca === 'string' ? p.marca : undefined }));
    this.estados = {}; for (const [k, v] of Object.entries(d.estados || {})) if (Number(k) >= 0 && Number(k) < this.eq.sumidos && (v === 'achado' || v === 'avisado')) this.estados[k] = v; this.agradecer = lista(d.agradecer).filter((n) => Number.isInteger(n) && n >= 0 && n < this.eq.sumidos); this.conhecidas = new Set(lista(d.conhecidas).filter((i) => est[i])); this.sentiuFalta = new Set(lista(d.falta).filter((i) => est[i])); this.sobrevida = {}; for (const [k, v] of Object.entries(d.sobrevida || {})) if (est[k] && Number.isFinite(v)) this.sobrevida[k] = limitar(Math.round(v), -400, 400); this.n = Number.isInteger(d.n) ? d.n : 0; this.cache.clear(); this.lista = null; for (const o of this.sim.mundo.objetos.values()) if (o.ligado && this.sim.dados.moveis[o.tipo]?.marcas?.includes('radio')) this.ligados.add(o.id);
  }
}
