// Mesa de som: canais com prioridade (ameaça > corpo > ambiente > música), vozes posicionadas em volta do jogador, abafamento, reverberação do lugar e o estado da cabeça de quem ouve.
//   tocar(id, { x, z, k, fonte, vol, taxa, canal, prio, atraso, corte, seco, sexo, prazo }) → Voz; null se não coube na mesa; false se ainda está sendo gravada (toca assim que ficar pronta, se não passar do prazo)
//   manter(chave, id, opções)  laço que vive enquanto alguém pede; sem pedido por um tempo, some devagar
import { Banco } from './banco.js'; import { receita } from './sintese/indice.js';
import { abafado, ganhoDoAbafo, corteDoAbafo, corteDoAr, vaosDe, desvio } from './lugares.js';
import { limitar } from '../core/contas.js';
/** Ordem da mesa: peso (quem perde a voz primeiro), nível de partida e em qual volume dos ajustes entra */
export const CANAIS = { ameaca: { peso: 5, nivel: 1.12, ajuste: 'volume_efeitos' }, corpo: { peso: 4, nivel: 0.9, ajuste: 'volume_corpo' }, fala: { peso: 3.6, nivel: 0.95, ajuste: 'volume_vozes' }, efeito: { peso: 3, nivel: 0.86, ajuste: 'volume_efeitos' }, bicho: { peso: 2, nivel: 0.72, ajuste: 'volume_ambiente' }, ambiente: { peso: 1.6, nivel: 0.66, ajuste: 'volume_ambiente' }, musica: { peso: 1.2, nivel: 0.52, ajuste: 'volume_musica' }, interface: { peso: 4.5, nivel: 0.8, ajuste: 'volume_efeitos' } };
/** Quanto cada canal baixa quando a ameaça está em cima, em dB; e quanto o corpo ofegante baixa os de baixo */
const ABAIXA = { corpo: 2.5, fala: 1, efeito: 2, bicho: 9, ambiente: 7, musica: 6 }, ABAIXA_CORPO = { bicho: 3, ambiente: 2.5, musica: 3 };
const DO_GRUPO = { efeito: 'efeito', ameaca: 'ameaca', corpo: 'corpo', bicho: 'bicho', ambiente: 'ambiente', musica: 'musica', interface: 'interface' }, SEM_SALA = new Set(['interface', 'musica']), IGUAIS = 5, HRTF_MAX = 12, db = (v) => 10 ** (v / 20), INAUDIVEL = 0.0012;
/** Som que assusta de repente: com a opção de suavizar, entra mais baixo e sem ataque. O aviso continua lá. */
const ASSUSTA = new Set(['mus_susto', 'mus_queda', 's_grito', 's_seco_grito', 's_enc_grito', 's_ataca', 's_seco_ataca', 's_enc_ataca', 's_desperta', 'susto', 'tiro_revolver', 'tiro_espingarda', 'tiro_garrucha', 'explosao', 'rojao', 'trovao_perto', 'porta_bate', 'bate_porta', 'bate_ferro', 'bate_vidraca', 'arromba', 'vidro_quebra', 'batida_carro', 'estalo_eletrico', 'buzina', 'buzina_grossa', 'freada', 'tiro_pistola', 'tiro_pistola_pesada', 'tiro_submetralhadora', 'tiro_fuzil', 'tiro_carabina', 'tiro_ferrolho', 'tiro_escopeta', 'cauda_dentro', 'bala_passa', 'clarao_estoura', 'choque_dispara', 'capacete_bala', 'escudo_bala', 'mira_aviso', 'porta_arromba', 'porta_ferro_cede', 'mus_chefe', 'chefe_ruge', 'arrancada', 'coro_manda', 'buzina_trem', 'cela_fecha', 'surto_comeca', 'orelhao_toca', 'chama_abre']);
/** Canais que dão a volta pela porta aberta */
const DA_VOLTA = new Set(['ameaca', 'fala', 'efeito', 'bicho']);

/** Um som tocando */
class Voz {
  constructor(m, g, id, op, r) { this.m = m; this.id = id; this.r = r; this.op = op; this.x = op.x; this.z = op.z; this.k = op.k ?? 0; this.y = op.y; this.fonte = op.fonte; this.vol = (op.vol ?? 1) * (r.vol ?? 0.5); this.taxa = op.taxa ?? 1; this.nivel = 0; this.lado = 0; this.atras = 0; this.tapa = op.tapa ?? 0; this.vista = -1; this.fim = 0; this.#montar(g); }
  #montar(g) {
    const { m, op } = this, c = m.ctx, src = (this.src = c.createBufferSource()); src.buffer = g.buffer; src.playbackRate.value = this.taxa; src.loop = !!this.r.laco; const estereo = g.buffer.numberOfChannels > 1; this.ganho = c.createGain(); this.ganho.gain.value = 0; this.posta = op.x !== undefined; let no = src;
    if (this.posta || op.corte) { this.filtro = c.createBiquadFilter(); this.filtro.type = 'lowpass'; this.filtro.Q.value = 0.4; this.filtro.frequency.value = op.corte || 20000; no.connect(this.filtro); no = this.filtro; } no.connect(this.ganho); no = this.ganho;
    if (this.posta) { if (this.canal === 'ameaca' && m.binaurais < HRTF_MAX) { const p = (this.panner = c.createPanner()); p.panningModel = 'HRTF'; p.distanceModel = 'linear'; p.rolloffFactor = 0; m.binaurais++; } else this.pan = c.createStereoPanner(); no.connect(this.panner || this.pan); no = this.panner || this.pan; } else if (op.pan && !estereo) { this.pan = c.createStereoPanner(); this.pan.pan.value = op.pan; no.connect(this.pan); no = this.pan; }
    no.connect(m.entrada[this.canal]); if (!SEM_SALA.has(this.canal) && !op.seco) { this.envio = c.createGain(); this.envio.gain.value = 0; this.ganho.connect(this.envio); this.envio.connect(m.baixaEco[this.canal]); }
    const t = c.currentTime + (op.atraso || 0); this.inicio = t; const dur = g.buffer.duration; if (this.r.laco) { src.start(t, m.s.n() * dur * 0.98); this.fim = Infinity; } else { src.start(t, op.pula || 0); this.fim = t + (dur - (op.pula || 0)) / Math.max(0.2, this.taxa) + 0.02; } src.onended = () => m.soltar(this);
    this.acertar(m.alvo(this), 0, t);
  }
  get canal() { return this.op.canal || DO_GRUPO[this.r.grupo] || 'efeito'; }
  /** a: { ganho, corte, molhado, lado, frente, alto } */
  acertar(a, suave, t = this.m.ctx.currentTime) {
    this.nivel = a.ganho; this.lado = a.lado; this.atras = a.frente < 0 ? -a.frente : 0; const p = (param, v) => (suave ? param.setTargetAtTime(v, t, suave) : param.setValueAtTime(v, Math.max(0, t))); if (suave) p(this.ganho.gain, a.ganho); else { const e = this.op.entra ?? (this.r.laco ? 0.5 : 0); if (e) { this.ganho.gain.setValueAtTime(0, t); this.ganho.gain.setTargetAtTime(a.ganho, t, e / 3); } else this.ganho.gain.setValueAtTime(a.ganho, t); }
    if (this.filtro) p(this.filtro.frequency, a.corte); if (this.envio) p(this.envio.gain, a.molhado); if (this.pan && this.posta) p(this.pan.pan, limitar(a.lado, -1, 1)); if (this.panner) { p(this.panner.positionX, a.lado); p(this.panner.positionY, a.alto); p(this.panner.positionZ, -a.frente); }
  }
  /** Muda volume, velocidade ou lugar de um laço */
  mudar({ vol, taxa, x, z, k, corte }) { if (vol !== undefined) this.vol = vol * (this.r.vol ?? 0.5); if (taxa !== undefined && taxa !== this.taxa) { this.taxa = taxa; this.src.playbackRate.setTargetAtTime(taxa, this.m.ctx.currentTime, 0.09); } if (x !== undefined) { this.x = x; this.z = z; this.k = k ?? this.k; } if (corte !== undefined) this.op.corte = corte; }
  parar(em = 0.08) { if (this.parou) return; this.parou = true; const t = this.m.ctx.currentTime; this.ganho.gain.cancelScheduledValues(t); this.ganho.gain.setTargetAtTime(0, t, em / 3.5); try { this.src.stop(t + em * 1.3 + 0.01); } catch { this.m.soltar(this); } this.fim = Math.min(this.fim, t + em * 1.3 + 0.01); }
}

/** Resposta do lugar: dois convolutores que se revezam quando a sala muda */
class Sala {
  constructor(m) { this.m = m; const c = m.ctx; this.entrada = c.createGain(); this.saida = c.createGain(); this.saida.gain.value = 1.15; this.lados = [0, 1].map(() => { const conv = c.createConvolver(), g = c.createGain(); conv.normalize = false; g.gain.value = 0; conv.connect(g); g.connect(this.saida); return { conv, g, id: null }; }); this.vez = 0; this.id = null; this.molhado = 0.2; }
  ir(id, molhado) {
    this.molhado = molhado; if (id === this.id || this.trocando) return; const g = this.m.banco.pedir(`sala:${id}`, 0, { urgente: true }); if (!g) return; const c = this.m.ctx, t = c.currentTime, novo = this.lados[1 - this.vez], velho = this.lados[this.vez]; if (novo.ate > t) return; novo.conv.buffer = this.#noRitmo(g.buffer); this.entrada.connect(novo.conv);
    novo.g.gain.setTargetAtTime(1, t, 0.18); velho.g.gain.setTargetAtTime(0, t, 0.25); velho.ate = t + 1.6; velho.solta = true; this.vez = 1 - this.vez; this.id = id;
  }
  /** O convolutor só aceita a taxa do próprio contexto */
  #noRitmo(b) { const c = this.m.ctx, r = b.sampleRate / c.sampleRate; if (r === 1) return b; const n = Math.floor(b.length / r), q = c.createBuffer(b.numberOfChannels, n, c.sampleRate); for (let k = 0; k < b.numberOfChannels; k++) { const a = b.getChannelData(k), s = q.getChannelData(k); for (let i = 0; i < n; i++) { const p = i * r, j = Math.floor(p), u = p - j; s[i] = (a[j] + ((a[j + 1] ?? 0) - a[j]) * u) * r; } } return q; }
  quadro(t) { for (const l of this.lados) if (l.solta && t > l.ate) { l.solta = false; if (l !== this.lados[this.vez]) try { this.entrada.disconnect(l.conv); } catch { /* já estava solto */ } } }
}

export class Motor {
  constructor(ctx, { banco, limite = 64, semente = 11 } = {}) {
    this.ctx = ctx; this.banco = banco || new Banco(ctx); this.s = this.banco.s; this.limite = limite; this.vozes = new Set(); this.lacos = new Map(); this.binaurais = 0; this.registro = []; this.contas = { tocados: 0, roubados: 0, recusados: 0, atrasados: 0, pico: 0 }; this.recentes = new Map(); this.ajustes = { volume: 0.8 }; this.ouvido = { x: 0, z: 0, k: 0, y: 0, frente: { x: 0, z: -1 }, direita: { x: 1, z: 0 }, mundo: null }; this.aperto = 0; this.folego = 0; this.t = 0; this.vez = 0;
    this.estado = { sono: 0, panico: 0, delirio: 0, surdo: 0, agua: 0 }; const c = ctx, G = (v = 1) => { const g = c.createGain(); g.gain.value = v; return g; };
    this.entrada = {}; this.baixa = {}; this.volume = {}; /** o eco da sala obedece ao mesmo abaixamento e ao mesmo volume do canal */ this.baixaEco = {}; this.volumeEco = {}; this.sonda = {}; this.mundo = G(); this.soma = G(); this.filtroMundo = c.createBiquadFilter(); this.filtroMundo.type = 'lowpass'; this.filtroMundo.frequency.value = 21000; this.filtroMundo.Q.value = 0.3; this.mundo.connect(this.filtroMundo); this.filtroMundo.connect(this.soma);
    for (const [id, d] of Object.entries(CANAIS)) { this.entrada[id] = G(); this.baixa[id] = G(); this.volume[id] = G(d.nivel); this.entrada[id].connect(this.baixa[id]); this.baixa[id].connect(this.volume[id]); this.volume[id].connect(id === 'corpo' || id === 'musica' || id === 'interface' ? this.soma : this.mundo); }
    this.sala = new Sala(this); this.sala.saida.connect(this.mundo); for (const [id, d] of Object.entries(CANAIS)) { this.baixaEco[id] = G(); this.volumeEco[id] = G(d.nivel); this.baixaEco[id].connect(this.volumeEco[id]); this.volumeEco[id].connect(this.sala.entrada); } // o navegador só carrega a tabela de ouvido humano quando nasce o primeiro panner: sem este, o primeiro grito sairia mudo
    this.orelha = c.createPanner(); this.orelha.panningModel = 'HRTF';
    // cabeça: a voz do mundo balança quando a febre sobe, e o ouvido apita depois do tiro
    this.balanco = c.createDelay(0.12); this.balanco.delayTime.value = 0; this.onda = c.createOscillator(); this.onda.frequency.value = 0.27; this.fundura = G(0); this.onda.connect(this.fundura); this.fundura.connect(this.balanco.delayTime); this.onda.start(); this.apito = c.createOscillator(); this.apito.frequency.value = 5870; this.apitoG = G(0); this.apito.connect(this.apitoG); this.apito.start();
    this.pre = G(0.62); const comp = c.createDynamicsCompressor(); comp.threshold.value = -18; comp.knee.value = 14; comp.ratio.value = 3; comp.attack.value = 0.006; comp.release.value = 0.22; const teto = c.createDynamicsCompressor(); teto.threshold.value = -5; teto.knee.value = 0; teto.ratio.value = 20; teto.attack.value = 0.001; teto.release.value = 0.07; this.compressor = comp; this.teto = teto;
    const curva = new Float32Array(2049); for (let i = 0; i < 2049; i++) { const x = (i / 1024 - 1) * 2, a = Math.abs(x); curva[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.27 * Math.tanh((a - 0.7) / 0.27)); } const macio = c.createWaveShaper(); macio.curve = curva; this.final = G(0.5); this.geral = G(0.8); this.cano = G(1);
    this.soma.connect(this.balanco); this.balanco.connect(this.pre); this.pre.connect(comp); comp.connect(teto); teto.connect(this.final); this.final.connect(macio); macio.connect(this.geral); this.apitoG.connect(this.geral); this.geral.connect(this.cano); this.cano.connect(c.destination); this.opcoes({});
  }
  // ---- ajustes ---------------------------------------------------------------------------------------------------
  opcoes(a) {
    Object.assign(this.ajustes, a); const j = this.ajustes, t = this.ctx.currentTime, v = (n, p) => (typeof j[n] === 'number' && j[n] >= 0 ? j[n] : p); const por = (p, x) => (this.t > 0 ? p.setTargetAtTime(x, t, 0.05) : (p.value = x)); por(this.geral.gain, v('volume', 0.8) ** 1.6 * 1.15); for (const [id, d] of Object.entries(CANAIS)) { const x = d.nivel * v(d.ajuste, 1) ** 1.6; por(this.volume[id].gain, x); por(this.volumeEco[id].gain, x); }
    const mono = !!(j.mono || j.som_mono); this.cano.channelCountMode = mono ? 'explicit' : 'max'; this.cano.channelCount = mono ? 1 : 2; this.mono = mono; /* sustos suaves: além de entrar macio, o teto da mesa desce, então nada passa muito do resto */ this.suave = !!j.sustos_suaves; por(this.teto.threshold, this.suave ? -13 : -5);
  }
  // ---- quem ouve ---------------------------------------------------------------------------------------------------
  /** o: { x, z, k, y, frente:{x,z}, direita:{x,z}, mundo } */
  ouvir(o) { Object.assign(this.ouvido, o); }
  /** Ganho, corte e lado de uma voz agora */
  alvo(v) {
    const o = this.ouvido, r = v.r, op = v.op; if (!v.posta) return { ganho: v.vol, corte: op.corte || 20000, molhado: v.vol * (op.molhado ?? 0), lado: op.pan || 0, frente: 1, alto: 0 };
    if (v.fonte?.x !== undefined && op.segue !== false) { v.x = v.fonte.x; v.z = v.fonte.z; v.k = v.fonte.k ?? v.k; v.y = v.fonte.y; } let dx = v.x - o.x, dz = v.z - o.z; const dy = Number.isFinite(v.y) && Number.isFinite(o.y) ? v.y - o.y : (v.k - o.k) * 3, plano = Math.hypot(dx, dz), d = Math.hypot(plano, dy); v.dist = d;
    const ref = op.ref ?? r.ref ?? 3, queda = op.queda ?? r.queda ?? 1; let g = d <= ref ? 1 : (ref / d) ** queda; const ate = op.ate ?? r.ate ?? ref * 26; if (d > ate * 0.7) g *= Math.max(0, 1 - (d - ate * 0.7) / (ate * 0.3));
    if (o.mundo && this.t - v.vista > (v.r.laco ? 0.22 : 0.12)) { v.vista = this.t; let q = d > 0.7 && !op.livre ? abafado(o.mundo, o.x, o.z, o.k, v.x, v.z, v.k) + (o.cabine ? 0.45 : 0) : 0; v.volta = q > 0.55 && d < 30 && v.k === o.k && !o.cabine && DA_VOLTA.has(v.canal) ? this.#volta(v, q) : null; if (v.volta) q = v.volta.tapa; if (op.forca !== undefined) q = Math.min(q, (1 - op.forca) * 2.6); v.tapa = q; }
    if (v.volta) { /* o ouvido aponta para a porta por onde o som entrou, não para a parede */ const vx = v.volta.x - o.x, vz = v.volta.z - o.z, vn = Math.hypot(vx, vz); if (vn > 0.8) { const e = plano / vn; dx = vx * e * 0.8 + dx * 0.2; dz = vz * e * 0.8 + dz * 0.2; const pn = Math.hypot(dx, dz) || 1; dx *= plano / pn; dz *= plano / pn; } if (v.volta.d > ref) g = Math.min(g, (ref / v.volta.d) ** queda); } else if (op.rumo && plano > 1) { dx = op.rumo.x * plano; dz = op.rumo.z * plano; } const perto = limitar(plano / 1.6, 0, 1), n = plano || 1, lado = ((dx * o.direita.x + dz * o.direita.z) / n) * perto, frente = ((dx * o.frente.x + dz * o.frente.z) / n) * perto + (1 - perto) * 0.2; let ganho = v.vol * g * ganhoDoAbafo(v.tapa); if (op.forca !== undefined) ganho = Math.max(ganho, v.vol * 0.3 * op.forca ** 1.5);
    const costas = frente < 0 ? 0.13 ** -frente : 1, corte = Math.min(op.corte || 22000, corteDoAbafo(v.tapa), corteDoAr(d)) * costas; if (frente < 0) ganho *= 1 + 0.12 * frente; const longe = 1 - 1 / (1 + d / 7), molhado = v.canal === 'ambiente' && r.laco ? 0 : ganho * this.sala.molhado * (0.45 + 1.5 * longe) * (op.sala ?? 1) * (1 + 0.4 * Math.min(1, v.tapa)); return { ganho, corte: Math.max(200, corte), molhado, lado: v.panner ? lado : lado * 0.92, frente: v.panner ? frente || 0.001 : frente, alto: limitar(dy / 6, -0.8, 0.8) };
  }
  #volta(v, reto) { const o = this.ouvido; const q = this.vaos; if (!q || this.t - q.t > 0.9 || q.k !== o.k || Math.abs(q.x - o.x) + Math.abs(q.z - o.z) > 0.8) this.vaos = { x: o.x, z: o.z, k: o.k, t: this.t, l: vaosDe(o.mundo, o.x, o.z, o.k) }; return this.vaos.l.length ? desvio(o.mundo, this.vaos.l, o.x, o.z, o.k, v.x, v.z, reto) : null; }
  // ---- tocar -------------------------------------------------------------------------------------------------------
  tocar(id, op = {}) {
    /* conta torta de quem pediu não chega na placa de som: um NaN ali cala a mesa inteira */ if ((op.x !== undefined && !(Number.isFinite(op.x) && Number.isFinite(op.z))) || (op.vol !== undefined && !Number.isFinite(op.vol)) || (op.taxa !== undefined && !(op.taxa > 0 && op.taxa < 20))) return null; let r; try { r = receita(id); } catch (e) { if (this.banco.falhas.length < 40) this.banco.falhas.push(e.message); return null; } const t = this.ctx.currentTime; if (this.ctx.state === 'suspended' && !this.semTempo) return null;
    const espera = op.espera ?? 0.03, u = this.recentes.get(id); if (!op.livre_de_repeticao && u !== undefined && t - u < espera) return null; const alvo = (g) => this.#comecar(g, id, op, r);
    if (!r.laco) { let q = 0; for (const v of this.vozes) if (v.id === id && !v.parou) q++; if (q >= (op.iguais ?? IGUAIS)) { this.contas.recusados++; return null; } } this.recentes.set(id, t);
    const prazo = op.prazo ?? 0.3, tarde = (g) => { if (this.ctx.currentTime - t > prazo && !r.laco) { this.contas.atrasados++; return; } const nova = alvo(g); op.pronto?.(nova); }; const g = op.p ? this.banco.pedir(id, 0, { p: op.p, urgente: true, avisar: tarde }) : op.v !== undefined ? this.banco.pedir(id, op.v, { urgente: true, avisar: tarde }) : this.banco.tirar(id, { sexo: op.sexo, avisar: tarde }); if (op.p || op.v !== undefined) return false; return g ? alvo(g) : false;
  }
  #comecar(g, id, op, r) {
    if (this.suave && !r.laco && ASSUSTA.has(id)) { op = { ...op, vol: (op.vol ?? 1) * 0.55, entra: Math.max(op.entra ?? 0, 0.2) }; }
    const sonda = { op, r, vol: (op.vol ?? 1) * (r.vol ?? 0.5), x: op.x, z: op.z, k: op.k ?? 0, y: op.y, fonte: op.fonte, posta: op.x !== undefined, canal: op.canal || DO_GRUPO[r.grupo] || 'efeito', vista: -1, tapa: 0 }; const a = this.alvo(sonda); if (a.ganho < INAUDIVEL && !r.laco) { this.contas.recusados++; return null; } op.tapa = sonda.tapa;
    if (this.vozes.size >= this.limite) { const nota = this.#nota(sonda.canal, a.ganho, op.prio); let pior = null, menor = nota; for (const v of this.vozes) { if (v.parou || v.inicio > this.ctx.currentTime) continue; const n = this.#nota(v.canal, v.nivel, v.op.prio) * (v.r.laco ? 1.25 : 1); if (n < menor) { menor = n; pior = v; } } if (!pior) { this.contas.recusados++; return null; } pior.parar(0.04); this.contas.roubados++; if (pior.chave) this.lacos.delete(pior.chave); }
    if (op.grave !== false && !r.laco && op.taxa === undefined && r.grupo !== 'musica' && r.grupo !== 'interface') op.taxa = 1 + (this.s.n() - 0.5) * 0.09; const v = new Voz(this, g, id, op, r); v.vista = sonda.vista; this.vozes.add(v); this.contas.tocados++; if (this.vozes.size > this.contas.pico) this.contas.pico = this.vozes.size; this.#anotar(v, a); return v;
  }
  #nota(canal, ganho, prio = 0) { return CANAIS[canal].peso + prio + Math.log10(ganho + 1e-4) * 1.5; }
  /** Registro para testes e para a depuração: o que tocou, quanto e de que lado */
  #anotar(v, a) { const l = this.registro; l.push({ t: Math.round(this.ctx.currentTime * 100) / 100, id: v.id, canal: v.canal, vol: Math.round(a.ganho * 1000) / 1000, lado: Math.round((a.lado || 0) * 100) / 100, frente: Math.round((a.frente || 0) * 100) / 100, dist: v.dist === undefined ? null : Math.round(v.dist * 10) / 10, abafado: Math.round((v.tapa || 0) * 100) / 100, corte: Math.round(a.corte), motivo: v.op.motivo }); if (l.length > 600) l.splice(0, 200); }
  soltar(v) { if (!this.vozes.delete(v)) return; if (v.panner) this.binaurais--; for (const n of [v.src, v.filtro, v.ganho, v.pan, v.panner, v.envio]) try { n?.disconnect(); } catch { /* já solto */ } v.op.aoFim?.(); if (v.chave && this.lacos.get(v.chave) === v) this.lacos.delete(v.chave); }
  /** Laço que vive enquanto alguém pede. op.guarda: segundos sem pedido até sumir; op.sai: segundos para sumir. */
  manter(chave, id, op = {}) {
    let v = this.lacos.get(chave); if (v && v !== 'vem' && v.id !== id) { v.parar(op.troca ?? 0.8); v.chave = null; this.lacos.delete(chave); v = null; } const vol = op.vol ?? 1; if (v === 'vem') return null; if (vol < 0.004) { if (v) { v.parar(op.sai ?? 1.2); v.chave = null; this.lacos.delete(chave); } return null; }
    if (v) { v.mudar(op); v.op.forca = op.forca; v.pedido = this.t; return v; } this.lacos.set(chave, 'vem'); const pronto = (n) => { if (!n) { if (this.lacos.get(chave) === 'vem') this.lacos.delete(chave); return; } n.chave = chave; n.pedido = this.t; n.guarda = op.guarda ?? 1.5; n.sai = op.sai ?? 1.2; this.lacos.set(chave, n); }; const nova = this.tocar(id, { ...op, prazo: 1e9, espera: 0, pronto }); if (nova) pronto(nova); else if (nova === null) this.lacos.delete(chave); return nova;
  }
  largar(chave, sai = 1) { const v = this.lacos.get(chave); if (v && v !== 'vem') { v.parar(sai); v.chave = null; } this.lacos.delete(chave); }
  pararTudo(em = 0.4, menos) { for (const v of [...this.vozes]) if (v.canal !== menos) { v.chave = null; v.parar(em); } for (const [c, v] of [...this.lacos]) if (v === 'vem' || v.canal !== menos) this.lacos.delete(c); }
  /** Ouvido apitando: depois de tiro, explosão, pancada na cabeça. forca 0..1 */
  apitar(forca, dura = 4) { if (this.suave) forca *= 0.25; const t = this.ctx.currentTime, g = this.apitoG.gain; g.cancelScheduledValues(t); g.setTargetAtTime(0.02 * forca, t, 0.02); g.setTargetAtTime(0, t + 0.25 + dura * 0.2, dura / 3); this.estado.surdo = Math.max(this.estado.surdo, forca * 0.85); this.surdoCai = 1 / Math.max(0.5, dura); }
  // ---- a cada quadro -----------------------------------------------------------------------------------------------
  quadro(dt) {
    const t = this.ctx.currentTime; this.t += dt; this.sala.quadro(t); this.desde = (this.desde || 0) + dt; const e = this.estado; e.surdo = Math.max(0, e.surdo - dt * (this.surdoCai || 0.3)); let forte = 0, folego = 0;
    // um terço das vozes por quadro: o ouvido não percebe e o quadro agradece
    this.vez = (this.vez + 1) % 3; let i = 0; for (const v of this.vozes) { if (!v.parou) { if (v.canal === 'ameaca') forte += v.nivel * v.nivel; else if (v.canal === 'corpo') folego += v.nivel * v.nivel; } if (v.posta && i++ % 3 === this.vez && !v.parou && t >= v.inicio) v.acertar(this.alvo(v), 0.05); else if (!v.posta && v.r.laco && !v.parou && v.volAnt !== v.vol) { v.volAnt = v.vol; v.acertar(this.alvo(v), v.op.suave ?? 0.35); } if (v.fim !== Infinity && t > v.fim + 0.5) this.soltar(v); }
    for (const [c, v] of this.lacos) if (v !== 'vem' && this.t - v.pedido > v.guarda) this.largar(c, v.sai);
    if (this.desde < 0.05) return; const h = this.desde; this.desde = 0; const quer = limitar(Math.sqrt(forte) * 3.2, 0, 1), querF = limitar(Math.sqrt(folego) * 2.4, 0, 1); this.aperto += (quer - this.aperto) * Math.min(1, h * (quer > this.aperto ? 9 : 0.9)); this.folego += (querF - this.folego) * Math.min(1, h * (querF > this.folego ? 6 : 1.2)); this.quer ??= {};
    for (const id in ABAIXA) { const g = db(-ABAIXA[id] * this.aperto - (ABAIXA_CORPO[id] || 0) * this.folego) * (this.pausa && id !== 'musica' ? 0 : 1) * (id === 'ambiente' || id === 'bicho' ? this.fundo ?? 1 : 1); if (Math.abs((this.quer[id] ?? 9) - g) > 0.004) { this.quer[id] = g; this.baixa[id].gain.setTargetAtTime(g, t, 0.09); this.baixaEco[id].gain.setTargetAtTime(g, t, 0.09); } }
    const pa = this.pausa ? 0 : 1; if (this.quer.ameaca !== pa) { this.quer.ameaca = pa; this.baixa.ameaca.gain.setTargetAtTime(pa, t, 0.06); this.baixaEco.ameaca.gain.setTargetAtTime(pa, t, 0.06); }
    const corte = 21000 * (1 - e.sono) ** 2.6 * (1 - 0.86 * e.surdo) ** 1.5 * (1 - 0.72 * e.panico ** 1.6) * (1 - 0.93 * e.agua) + 190, vol = (1 - 0.55 * e.sono) * (1 - 0.45 * e.surdo) * (1 - 0.18 * e.panico); if (Math.abs((this.quer.corte ?? 0) - corte) > corte * 0.015) { this.quer.corte = corte; this.filtroMundo.frequency.setTargetAtTime(corte, t, 0.12); } if (Math.abs((this.quer.vol ?? 9) - vol) > 0.005) { this.quer.vol = vol; this.mundo.gain.setTargetAtTime(vol, t, 0.12); }
    if (Math.abs((this.quer.del ?? 0) - e.delirio) > 0.01) { this.quer.del = e.delirio; this.balanco.delayTime.setTargetAtTime(e.delirio * 0.03, t, 1.2); this.fundura.gain.setTargetAtTime(e.delirio * 0.014, t, 1.2); }
  }
  /** Ganho de cada canal agora (nível, abaixamento e ajuste), para conferir a prioridade */
  canais() { const s = {}; for (const id of Object.keys(CANAIS)) s[id] = Math.round(this.baixa[id].gain.value * this.volume[id].gain.value * 1000) / 1000; return s; }
  tocando() { return [...this.vozes].filter((v) => !v.parou).map((v) => ({ id: v.id, chave: v.chave, canal: v.canal, nivel: Math.round(v.nivel * 1000) / 1000, lado: Math.round(v.lado * 100) / 100, x: v.posta ? v.x : undefined, z: v.posta ? v.z : undefined, dist: v.dist, tapa: v.tapa })); }
}
