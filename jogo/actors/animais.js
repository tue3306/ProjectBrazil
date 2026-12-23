// Os bichos: criação, companheiros, fauna e praga. Cada um tem corpo, fome, sede, medo e jeito próprio.
// Corpo em animais_corpo.js, sentidos em animais_sentidos.js, cabeça de cada espécie em animais_cerebros.js e animais_silvestres.js, quem vive onde em animais_fauna.js,
// cachorro e gato em animais_companheiro.js, montaria e alforje em animais_monta.js, o que se faz com eles em animais_trato.js.
// Comandos: Alimentar { ser, item }, Acariciar { ser }, Chamar { ser }, MandarAnimal { ser, ordem: 'seguir'|'ficar'|'guardar'|'farejar'|'calar'|'soltar'|'buscar', item? }, NomearAnimal { ser, nome }, PorColeira { ser, item }, TratarAnimal { ser, item },
//   Ordenhar { ser }, PegarOvo { obj }, AbaterAnimal { ser }, Carnear { obj }, RasparEsterco { ser|obj }, EncherCocho { obj, item }, FecharGalinheiro { obj }, Conduzir { ser }, PegarNoColo { ser }, SoltarDoColo, Montar { ser }, Apear, PorAlforje { ser, item }, GuardarNoAlforje { ser, item }, TirarDoAlforje { ser, item }
// Eventos daqui: 'animal:aviso' { ser, alvo, x, z, falso }, 'animal:adotou' { ser }, 'animal:nasceu' { ser, mae }, 'animal:atacou' { ser, alvo }, 'animal:fugiu' { ser }, 'animal:montou' e 'animal:apeou' { ser }. Morte e golpe usam 'morte' e 'golpe'.
// pose.acao dos bichos, além de andar (que sai de vel): parado, comer, beber, deitado, dormindo, sentado, alerta, latir, uivar, rosnar, morder, golpe_contusao, abanar, cavar, pular, voar, planar, cantar, bicar, encolhido, arrepiado, esconder, enrolado, bote, lamber, sacudir, morto.
import { Sistema } from '../sim/sistema.js';
import { limitar } from '../core/contas.js';
import { t } from '../core/texto.js';
import { frase as dizer, maiuscula } from '../sim/criaturas_util.js';
import { passoDoPulo, separar } from './animais_corpo.js';
import { perceber, escutar } from './animais_sentidos.js';
import { pensarComo, agir, largar, amedrontar, cantoDoGalo } from './animais_cerebros.js';
import { Fauna } from './animais_fauna.js';
import { registrarTrato } from './animais_trato.js';
import { Monta } from './animais_monta.js';

const DIA = 1440;
/** O que fica guardado de cada bicho. O resto é do momento. */
const GUARDA = ['id', 'especie', 'sexo', 'nasc', 'porte', 'nome', 'dono', 'perso', 'confianca', 'treino', 'x', 'z', 'k', 'ang', 'vida', 'fome', 'sede', 'corpo', 'folego', 'medo', 'maltrato', 'sangra', 'manco', 'doente', 'sujeira', 'pelagem', 'coleira', 'sela', 'lar', 'ordem', 'posto', 'leite', 'lacta', 'cria', 'ovo', 'esterco', 'matilha', 'infectado', 'carga', 'ultimoCarinho', 'guarda', 'perdido', 'mae', 'umid', 'manso', 'chocando'];

export class Animais extends Sistema {
  /** lista: bichos à vista, no formato de todo ser, com: animal: true, tipo e especie (id de animais.json), nome, sexo, porte 0,2..1 (filhote a adulto), perso { coragem, latidor, apego, teimosia, esperteza }, confianca 0..1, dono ('jogador' | id de npc | null), ordem, fome, sede, corpo 0..1 (1 = bem nutrido), medo 0..1, estado (texto curto do que faz), voando, montado, matilha, infectado,
      aparencia: { pelagem '#hex', magro 0..1, sangue 0..1, sujeira 0..1, porte, coleira, doente 0..1, prenhe 0..1, molhado 0..1 } */
  constructor(sim) {
    super(sim); this.B = sim.dados['balance/criaturas'].bichos; this.lista = []; /** Escondidos na toca, no galinheiro, no colo da mata: existem, mas não estão em cena. */ this.guardados = []; this.n = 0; this.predadores = []; this.tPred = 0; this.caminhos = 0; this.ditos = {}; this.fauna = new Fauna(this); this.monta = new Monta(this); this.seg = 0;
  }
  get r() { return this.sim.sementes.para('bichos'); }
  get pressa() { return this.B.vida.pressa * limitar(Number(this.sim.opcoes.tempo_cultivo ?? 1) || 1, 0.1, 20); }
  ligar() {
    const { eventos } = this.sim; this.fauna.ligar(); this.monta.ligar(); registrarTrato(this.sim, this);
    eventos.em('jogador:morreu', () => this.#ficouSemDono()); eventos.em('golpe', (e) => { if (e.em === this.sim.jogador && e.de && e.de !== this.sim.jogador) this.#defender(e.de); }); eventos.em('agarrou', (e) => { const s = e.quem || e.de || e.ser; if (e.alvo === this.sim.jogador && s) this.#defender(s); });
    eventos.em('explosao', (e) => { for (const a of this.lista) if (Math.hypot(a.x - e.x, a.z - e.z) < 60) amedrontar(this, a, e.x, e.z, 1); });
  }
  comecar() { this.lista.length = 0; this.guardados.length = 0; this.abates = 0; this.fauna.comecar(); }

  // ---- entrar e sair de cena ---------------------------------------------------------------------------------------
  /** Cria um bicho. criar('gato', { x, z, k?, ... }) ou criar({ tipo: 'gato', x, z, ... }). extra: nome, dono, confianca, manso (criação acostumada com gente), sexo, porte, fome, sede, corpo, ordem, matilha, infectado, guarda. Devolve o ser ou null. */
  criar(tipo, extra) {
    const d = typeof tipo === 'object' ? { ...tipo } : { ...extra, tipo }; const id = d.especie || d.tipo, ficha = this.sim.dados.animais[id]; if (!ficha || !Number.isFinite(d.x) || !Number.isFinite(d.z)) return null; const m = this.sim.mundo, s = this.r; let k = d.k ?? 0; if (Number.isNaN(m.altura(d.x, d.z, k))) { const q = m.camadaAbaixo(d.x, d.z, 1e6); if (q > -99) k = q; }
    const novo = d.id === undefined; const sexo = d.sexo ?? (ficha.produz?.ovo_dia ? 'f' : id === 'galo' ? 'm' : id === 'vaca' ? (s.chance(0.86) ? 'f' : 'm') : s.chance(0.5) ? 'f' : 'm'); const porte = d.porte ?? 1; const P = d.perso || { coragem: limitar(ficha.bravura + s.entre(-0.35, 0.35), 0.05, 1), latidor: s.entre(0.05, 1), apego: s.entre(0.2, 1), teimosia: s.entre(0.05, 0.9), esperteza: s.entre(0.15, 1) };
    const a = { id: d.id ?? 'b' + ++this.n, tipo: id, especie: id, animal: true, ficha, sexo, nasc: d.nasc ?? this.sim.tempo.minutos - (porte >= 1 ? s.entre(1.1, 4) : porte * 0.8) * (ficha.cria?.adulto_dias ?? 120) * DIA / this.B.vida.pressa, porte, nome: d.nome ?? '', dono: d.dono ?? null, perso: P, confianca: d.confianca ?? (typeof d.manso === 'number' ? limitar(d.manso, 0, 1) : d.manso ? s.entre(0.3, 0.5) : ficha.grupo === 'companheiro' ? s.entre(0.02, 0.22) : ficha.grupo === 'criacao' ? s.entre(0.05, 0.25) : 0), treino: d.treino ?? {},
      x: d.x, z: d.z, y: 0, k, ang: d.ang ?? s.entre(-Math.PI, Math.PI), xa: d.x, ya: 0, za: d.z, anga: 0, r: ficha.raio * (0.45 + 0.55 * porte), vel: 0, vivo: true, vira: ficha.massa_kg > 150 ? 2.6 : ficha.massa_kg > 20 ? 6 : 10, passada: 0, trava: 0, rota: null, pulo: null, bateu: null, voando: !!d.voando,
      vida: d.vida ?? ficha.vida * (0.35 + 0.65 * porte), fome: d.fome ?? s.entre(0.15, 0.6), sede: d.sede ?? s.entre(0.05, 0.4), corpo: d.corpo ?? (d.manso ? s.entre(0.5, 0.9) : s.entre(0.35, 0.85)), folego: d.folego ?? 1, medo: d.medo ?? 0, maltrato: d.maltrato ?? 0, sangra: d.sangra ?? 0, manco: d.manco ?? 0, doente: d.doente ?? null, sujeira: d.sujeira ?? s.entre(0.1, 0.6), umid: d.umid ?? 0.4, pelagem: d.pelagem ?? s.um(ficha.cores || ['#6b5d4d']), coleira: d.coleira ?? null, ...(d.sela ? { sela: true } : {}),
      lar: d.lar ?? { x: d.x, z: d.z, k }, ordem: d.ordem ?? null, posto: d.posto ?? null, leite: d.leite ?? 0, lacta: d.lacta ?? null, cria: d.cria ?? null, ovo: d.ovo ?? 0, esterco: d.esterco ?? 0, matilha: d.matilha ?? null, infectado: !!d.infectado, carga: d.carga ?? null, ultimoCarinho: d.ultimoCarinho ?? -1e9, guarda: !!d.guarda, perdido: d.perdido ?? null, mae: d.mae ?? null, manso: !!d.manso, chocando: d.chocando ?? null,
      estado: 'parado', faz: null, perigo: null, escutou: null, como: '', tPensa: s.entre(0, 0.6), tGolpe: 0, tVoz: s.entre(4, 40), tComida: 0, tAgua: 0, sobra: s.entre(0, 0.4), nivel: 'reduzido', pose: { acao: 'parado', t: 0, dur: 0 }, aparencia: {} };
    if (novo && ficha.produz?.leite_dia_l && sexo === 'f' && porte >= 1 && s.chance(0.6)) { a.lacta = this.sim.tempo.minutos + s.entre(20, 200) * DIA / this.B.vida.pressa; a.leite = s.entre(0.2, 0.9) * ficha.produz.leite_dia_l; }
    if (novo) { const v = Number(String(a.id).slice(1)); if (v > this.n) this.n = v; } a.y = d.y ?? (m.alturaSuave(a.x, a.z, a.k) || 0); a.ya = a.y; a.anga = a.ang; this.espelhar(a); (d.guardado ? this.guardados : this.lista).push(a); return a;
  }
  /** Tira de cena sem morrer. */
  tirar(a) { if (a.montado) this.monta.apear('sumiu'); for (const l of [this.lista, this.guardados]) { const i = l.indexOf(a); if (i >= 0) l.splice(i, 1); } a.fora = true; }
  /** Some para a toca, o poleiro ou a mata, e volta depois. */
  esconder(a, ate, onde) { const i = this.lista.indexOf(a); if (i < 0) return; this.lista.splice(i, 1); a.escondidoAte = ate; a.onde = onde || null; a.faz = null; a.vel = 0; a.estado = 'escondido'; this.guardados.push(a); }
  aparecer(a) { const i = this.guardados.indexOf(a); if (i < 0) return; this.guardados.splice(i, 1); a.escondidoAte = null; a.estado = 'parado'; a.xa = a.x; a.za = a.z; a.ya = a.y = this.sim.mundo.alturaSuave(a.x, a.z, a.k) || a.y; a.tPensa = 0; this.lista.push(a); }
  /** Mexeram no esconderijo (mato roçado, entulho revirado): quem estava ali sai assustado. Devolve quantos saíram. */
  sacudir(x, z, k, raio) { let n = 0; const j = this.sim.jogador; for (const a of [...this.guardados]) { if (!a.vivo || a.k !== k || a.escondidoAte === null || Math.hypot(a.x - x, a.z - z) > raio) continue; this.aparecer(a); a.medo = 1; a.perigo = { ser: j, x: j.x, z: j.z, d: 1, nota: 0.9, quando: this.sim.segundos, como: 'viu' }; n++; } for (const a of this.lista) if (a.vivo && a.k === k && a.r < 0.3 && a.dono !== 'jogador' && Math.hypot(a.x - x, a.z - z) <= raio && a.estado.startsWith('escondid')) { this.acordar(a); a.medo = Math.min(1, a.medo + 0.7); a.faz = null; a.tPensa = 0; n++; } return n; }
  porId(id) { return this.lista.find((a) => a.id === id) || this.guardados.find((a) => a.id === id) || null; }
  perto(x, z, raio, especie) { const l = []; for (const a of this.lista) if (a.vivo && (!especie || a.especie === especie) && (a.x - x) ** 2 + (a.z - z) ** 2 <= raio * raio) l.push(a); return l; }
  /** Todos os que são da pessoa, à vista ou não. */
  doJogador() { return [...this.lista, ...this.guardados].filter((a) => a.vivo && a.dono === 'jogador').concat(this.fauna.longeDoJogador()); }

  // ---- ajuda comum ---------------------------------------------------------------------------------------------------
  pose(a, acao, dur = 0) { if (a.pose.acao === acao && !dur && !a.pose.dur) return; a.pose = { acao, t: 0, dur }; }
  /** Voz ou passo. qual: chave de sons da ficha ('voz', 'baixo', 'dor', 'longe') ou o id de um som. */
  som(a, qual, alcance) { const s = a.ficha.sons?.[qual]; const tipo = s?.tipo ?? qual, alc = (alcance ?? s?.alcance ?? 6) * (s ? 0.6 + 0.4 * a.porte : 1); this.sim.som.emitir({ tipo, x: a.x, z: a.z, k: a.k, alcance: alc, fonte: a }); }
  /** Pensamento da pessoa sobre um bicho, sem repetir antes de `espera` minutos. */
  dizer(chave, valores, tom = 'mundo', espera = 20) { const m = this.sim.tempo.minutos; if (!this.sim.jogador.vivo || this.sim.jogador.dormindo || m - (this.ditos[chave] ?? -1e9) < espera) return false; this.ditos[chave] = m; dizer(this.sim, maiuscula(t(`criaturas.bicho.${chave}`, valores)), TOM[tom] || tom); return true; }
  /** Como a pessoa chama este bicho: o nome, ou 'o cachorro'. */
  nomeDe(a) { return a.nome || `${a.ficha.artigo} ${t(a.ficha.nome)}`; }
  /** Caminho exato, com limite por passo. undefined = agora não dá, null = não há. */
  caminho(a, x, z, k) { if (this.caminhos <= 0) return undefined; this.caminhos--; return this.sim.nav.caminho(a, { x, z, k }, { quem: 'corpo', maximo: this.B.niveis.caminho_max }); }
  distancia(a, b = this.sim.jogador) { return Math.hypot(a.x - b.x, a.z - b.z); }
  /** A pessoa consegue ver aquele ponto agora? */
  aVista(x, z, k = 0) { const j = this.sim.jogador; if (Math.hypot(x - j.x, z - j.z) > this.B.niveis.vista_m) return false; return this.sim.mundo.ve(j.x, j.z, j.y + 1.6, x, z, (this.sim.mundo.altura(x, z, k) || 0) + 0.6); }
  acordar(a) { if (a.estado === 'dormindo') largar(this, a); }
  espelhar(a) { const p = a.aparencia; p.pelagem = a.pelagem; p.magro = Math.round((1 - a.corpo) * 20) / 20; p.sangue = Math.min(1, Math.max(p.sangue || 0, a.sangra * 0.6)); p.sujeira = a.sujeira; p.porte = a.porte; p.coleira = a.coleira; p.doente = a.infectado ? 1 : a.doente ? 0.5 : 0; p.infectado = a.infectado; p.prenhe = a.cria ? limitar(1 - (a.cria.nasce - this.sim.tempo.minutos) / (a.cria.dura || 1), 0, 1) : 0; p.molhado = p.molhado || 0; }

  // ---- viver ----------------------------------------------------------------------------------------------------------
  passo(dt) {
    const { sim } = this, j = sim.jogador, N = this.B.niveis; this.seg = sim.segundos; this.caminhos = N.caminhos_por_passo; if ((this.tPred -= dt) <= 0) { this.tPred = 0.5; this.predadores.length = 0; for (const a of this.lista) if (a.vivo && (a.matilha || a.infectado || PREDA.has(a.ficha.cerebro))) this.predadores.push(a); }
    const c2 = N.completo_m ** 2; for (let i = this.lista.length - 1; i >= 0; i--) { const a = this.lista[i]; if (!a) continue; const levado = a.montado || a.atrelado; if (!levado) { a.xa = a.x; a.ya = a.y; a.za = a.z; a.anga = a.ang; } if (a.pose.dur) { a.pose.t += dt; if (a.pose.t >= a.pose.dur) a.pose = { acao: 'parado', t: 0, dur: 0 }; } else a.pose.t += dt; if (!a.vivo || levado) continue; if (a.colo) { this.#noColo(a); continue; } if (a.noCarro && this.#noCarro(a)) continue;
      const perto = (a.x - j.x) ** 2 + (a.z - j.z) ** 2 < c2; a.nivel = perto ? 'completo' : 'reduzido'; if (!perto) { a.sobra += dt; if (a.sobra < N.reduzido_cada_s) continue; this.#viver(a, Math.min(a.sobra, 0.6)); a.sobra = 0; } else this.#viver(a, dt); }
    separar(this, dt); this.fauna.passo(dt);
  }
  #viver(a, dt) {
    if (this.sim.combate.voando(a)) return; const m = this.sim.mundo; if (a.tGolpe > 0) a.tGolpe -= dt; if (a.pulo) { passoDoPulo(a, dt); return; } if (this.sim.combate.ocupado?.(a) || this.sim.combate.caido?.(a)) { a.y = m.alturaSuave(a.x, a.z, a.k) || a.y; return; }
    a.medo = Math.max(0, a.medo - dt * this.B.medo.passa_s * (1.4 - a.perso.apego * 0.4)); a.folego = limitar(a.folego + (a.vel > a.ficha.vel.trotar * 1.15 ? -dt / this.B.corpo.folego_s : dt / this.B.corpo.recupera_s), 0, 1); if ((a.tPensa -= dt) <= 0) { a.tPensa = this.r.entre(...this.B.pensa_s) * (a.nivel === 'completo' ? 1 : 2); if (!a.voando || a.ficha.cerebro !== 'urubu') perceber(this, a); pensarComo(this, a); if (!a.vivo || a.fora) return; }
    agir(this, a, dt); if (!a.voando && !a.pulo) { const y = m.alturaSuave(a.x, a.z, a.k); if (!Number.isNaN(y)) a.y = y; } if (a.passada > 1.2 + a.ficha.altura_m) { a.passada = 0; const p = a.ficha.sons?.passo; if (p && a.vel > 0.5) this.som(a, p.tipo, p.alcance * (a.vel > a.ficha.vel.trotar ? 1.7 : 1) * a.porte); }
  }
  #noColo(a) { const j = this.sim.jogador; if (!j.vivo || j.agarrado) { this.soltarDoColo(a); return; } a.x = j.x + Math.sin(j.ang) * 0.25; a.z = j.z + Math.cos(j.ang) * 0.25; a.k = j.k; a.y = j.y + 0.95; a.ang = j.ang + 1.2; }
  /** O cachorro que subiu junto vai no carro e desce com o dono. */
  #noCarro(a) { const j = this.sim.jogador; if (j.veiculo === a.noCarro && j.vivo) { a.x = j.x; a.z = j.z; a.k = j.k; a.y = j.y; a.ang = j.ang; a.vel = 0; a.estado = 'no_carro'; if (a.pose.acao !== 'sentado') this.pose(a, 'sentado'); return true; } a.noCarro = null; const q = this.fauna.livrePerto(j.x, j.z, j.k, 2.2); if (q) { a.x = a.xa = q.x; a.z = a.za = q.z; a.k = q.k; } a.faz = null; a.tPensa = 0; a.estado = 'parado'; return false; }
  soltarDoColo(a) { const j = this.sim.jogador; a.colo = false; j.colo = null; a.x = j.x; a.z = j.z; a.k = j.k; a.xa = a.x; a.za = a.z; a.y = a.ya = this.sim.mundo.alturaSuave(a.x, a.z, a.k) || j.y; a.tPensa = 0; }
  minuto(min) { for (const a of this.lista) if (a.vivo) this.envelhecer(a, 1); for (const a of [...this.guardados]) { if (!a.vivo) continue; this.envelhecer(a, 1); if (a.escondidoAte !== null && min >= a.escondidoAte) { if (a.onde?.obj && this.sim.mundo.objetos.get(a.onde.obj)?.fechado) { a.escondidoAte = min + 5; if (a.especie === 'galo') cantoDoGalo(this, a, this.sim.tempo.hora); continue; } if (!this.aVista(a.x, a.z, a.k) || a.onde?.obj || a.onde?.agua || a.onde?.toca) this.aparecer(a); } } this.fauna.minuto(min); }
  hora() { for (const a of this.lista) if (a.vivo) this.espelhar(a); this.fauna.hora(); }
  dia() { for (const a of [...this.lista, ...this.guardados]) if (a.vivo) this.virarDia(a); this.fauna.dia(); }
  /** Fome, sede, corpo, ferida e doença de tantos minutos. */
  envelhecer(a, min) {
    const f = a.ficha, V = this.B.vida; const quente = this.sim.clima.agora(a.x, a.z).temp; a.fome = Math.min(1, a.fome + min / (f.fome_dias * DIA) * (0.6 + 0.4 * a.porte)); a.sede = Math.min(1, a.sede + min / (f.sede_dias * DIA) * (quente > 28 ? 1.4 : 1)); const falta = Math.max(0, a.fome - V.aperta) / (1 - V.aperta) * V.magro_dia + Math.max(0, a.sede - V.aperta) / (1 - V.aperta) * V.seco_dia + (a.doente ? V.doente_dia : 0);
    a.corpo = limitar(a.corpo + (falta > 0 ? -falta : a.fome < 0.5 ? V.engorda_dia : 0) * min / DIA, 0, 1); if (a.sangra > 0) { a.vida -= a.sangra * V.sangra_min * min; a.sangra = Math.max(0, a.sangra - min * V.estanca_min); if (this.r.chance(Math.min(1, a.sangra * min))) this.sim.eventos.emitir('sangue', { x: a.x, y: a.y + 0.2, z: a.z, k: a.k, dx: 0, dz: 0, qtd: 0.12 + a.sangra * 0.2, tipo: 'pingo', ser: a }); } const cheio = f.vida * (0.35 + 0.65 * a.porte); if (a.vida < cheio && a.sangra <= 0 && a.corpo > 0.2) a.vida = Math.min(cheio, a.vida + cheio * V.cura_dia * min / DIA); a.manco = Math.max(0, a.manco - V.manco_dia * min / DIA); a.maltrato = Math.max(0, a.maltrato - V.esquece_dia * min / DIA);
    if (f.produz?.leite_dia_l && a.lacta && a.sexo === 'f') { if (this.sim.tempo.minutos > a.lacta) a.lacta = null; else a.leite = Math.min(f.produz.leite_dia_l * V.ubere_dias, a.leite + f.produz.leite_dia_l * a.corpo * (a.fome < 0.7 && a.sede < 0.6 ? 1 : 0.25) * min / DIA); } if (f.produz?.esterco_dia_kg) a.esterco += f.produz.esterco_dia_kg * a.porte * (1 - a.fome * 0.7) * min / DIA;
    if (a.vida <= 0) this.matar(a, 'ferida'); else if (a.corpo <= 0) this.matar(a, a.sede > a.fome ? 'sede' : 'fome');
  }
  /** Uma vez por dia: crescer, adoecer, curar, cruzar, parir, botar ovo. */
  virarDia(a) {
    const f = a.ficha, V = this.B.vida, s = this.r, agora = this.sim.tempo.minutos; const adulto = (f.cria?.adulto_dias ?? 60) / this.pressa; if (a.porte < 1 && a.fome < 0.9) { a.porte = Math.min(1, a.porte + 0.75 / adulto); a.r = f.raio * (0.45 + 0.55 * a.porte); } if (a.sujeira < 1) a.sujeira = Math.min(1, a.sujeira + 0.02);
    if (a.doente) { if (s.chance(V.sara_dia * (0.3 + a.corpo) * (a.doente.tratado ? 4 : 1))) { a.doente = null; if (a.dono === 'jogador') this.dizer('sarou', { nome: this.nomeDe(a) }); } } else if (!a.infectado && s.chance(V.adoece_dia * (1 + (1 - a.corpo) * 6 + a.sujeira))) { a.doente = { desde: agora }; if (a.dono === 'jogador') this.dizer('adoeceu', { nome: this.nomeDe(a) }, 'medo', 0); }
    if (a.cria && agora >= a.cria.nasce) this.parir(a); else if (!a.cria && a.sexo === 'f' && a.porte >= 1 && f.cria?.gestacao_dias && a.corpo > 0.5 && a.fome < 0.65 && f.cerebro !== 'galinha') { const macho = this.lista.find((q) => q !== a && q.vivo && q.especie.split('_')[0] === a.especie.split('_')[0] && q.sexo === 'm' && q.porte >= 1 && Math.hypot(q.x - a.x, q.z - a.z) < V.cruza_m); if (macho && s.chance(V.cruza_dia)) { const dura = f.cria.gestacao_dias * DIA / this.pressa; a.cria = { nasce: agora + dura, dura, pai: macho.id }; } }
    a.confianca = limitar(a.confianca - (a.dono === 'jogador' ? (a.fome > 0.85 ? 0.05 : 0) : 0.004), 0, 1); if (a.dono === 'jogador' && a.confianca < this.B.trato.larga_abaixo && f.grupo === 'companheiro' && !a.colo && !a.montado) this.irEmbora(a); this.espelhar(a);
  }
  parir(a) {
    const f = a.ficha.cria, s = this.r, n = s.inteiro(...f.ninhada); a.cria = null; let vivos = 0; for (let i = 0; i < n; i++) { if (s.chance(0.12 + (1 - a.corpo) * 0.3)) continue; vivos++; const b = this.criar(a.especie, { x: a.x + s.entre(-0.5, 0.5), z: a.z + s.entre(-0.5, 0.5), k: a.k, porte: 0.25, fome: 0.2, sede: 0.2, corpo: 0.7, confianca: a.confianca * 0.7, mae: a.id, lar: { ...a.lar }, manso: a.manso, dono: a.ficha.grupo === 'criacao' ? a.dono : null, guardado: this.guardados.includes(a) }); if (b) this.sim.eventos.emitir('animal:nasceu', { ser: b, mae: a }); }
    a.corpo = Math.max(0.15, a.corpo - 0.12); if (a.ficha.produz?.leite_dia_l) a.lacta = this.sim.tempo.minutos + this.B.vida.lacta_dias * DIA / this.pressa; if (a.dono === 'jogador' || this.distancia(a) < 40) { if (vivos) { this.dizer('nasceu', { nome: this.nomeDe(a), n: vivos }, 'bom', 0); this.sim.mente.aliviar({ tristeza: 0.05, tedio: 0.05 }); } else this.dizer('nasceu_morto', { nome: this.nomeDe(a) }, 'medo', 0); }
  }
  /** Perdeu a confiança: vai embora de noite e não volta. */
  irEmbora(a) { const nome = this.nomeDe(a); a.dono = null; a.ordem = null; a.confianca = Math.min(a.confianca, 0.1); this.sim.eventos.emitir('animal:fugiu', { ser: a }); this.dizer('foi_embora', { nome }, 'medo', 0); this.sim.cronica.registrar(t('criaturas.bicho.cronica_foi', { nome }), 0.2); this.sim.mente.abalar({ tristeza: 0.12, solidao: 0.08, culpa: 0.06, motivo: t('criaturas.bicho.motivo_foi') }); }

  // ---- comer e beber --------------------------------------------------------------------------------------------------
  comer(a, kcal) { const f = a.ficha; const pede = Math.max(1, f.kcal_dia * (0.3 + 0.7 * a.porte) * f.fome_dias); a.fome = Math.max(0, a.fome - kcal / pede); return kcal; }
  beber(a, litros) { const f = a.ficha; a.sede = Math.max(0, a.sede - litros / Math.max(0.02, f.agua_dia_l * (0.3 + 0.7 * a.porte) * f.sede_dias)); }
  /** Este bicho come isto? 0 não; 1 come; 2 adora. */
  gosta(a, item) { const d = this.sim.dados.itens[item?.tipo]; if (!d) return 0; const q = a.ficha.dieta; if (d.etiquetas.includes('remedio') || d.etiquetas.includes('quimico')) return 0; if (q.itens.includes(item.tipo)) return 2; return q.etiquetas.some((e) => d.etiquetas.includes(e)) ? 1 : 0; }
  kcalDe(item) { const d = this.sim.dados.itens[item.tipo]; return d.kcal || (d.etiquetas.includes('racao') ? this.B.trato.racao_kcal * d.peso_kg : 120); }

  // ---- apanhar e morrer ------------------------------------------------------------------------------------------------
  /** Golpe de qualquer um: jogador, serenado, carro, tiro, outro bicho. Mesmo formato de serenados.ferir. */
  ferir(a, g = {}) {
    if (!a) return null; const dano = Math.max(0, Number(g.dano) || 0), mult = g.parte === 'cabeca' ? 2 : g.parte && g.parte.startsWith('perna') ? 0.7 : 1, tira = dano * mult; const q = limitar(tira / Math.max(6, a.ficha.vida), 0.08, 1), y = a.y + a.ficha.altura_m * 0.6;
    this.sim.eventos.emitir('sangue', { x: a.x, y, z: a.z, k: a.k, dx: g.dx || 0, dz: g.dz || 0, qtd: q * (g.tipo === 'contusao' ? 0.5 : 1), tipo: 'jorro', ser: a }); if (q > 0.45) this.sim.eventos.emitir('sangue', { x: a.x, y: a.y, z: a.z, k: a.k, dx: 0, dz: 0, qtd: q * 0.8, tipo: 'poca', ser: a }); a.aparencia.sangue = limitar((a.aparencia.sangue || 0) + q * 0.5, 0, 1); if (!a.vivo) return { parte: g.parte, dano: tira, letal: false, arrancou: null, caiu: false };
    a.vida -= tira; if (g.tipo !== 'contusao' && g.tipo !== 'fogo') a.sangra = Math.min(1, a.sangra + q * 0.6); if (g.parte?.startsWith('perna') && q > 0.2) a.manco = Math.min(1, a.manco + 0.5); if (a.colo) this.soltarDoColo(a); const de = g.de; if (de === this.sim.jogador) { a.confianca = Math.max(0, a.confianca - this.B.trato.bater); a.maltrato = Math.min(1, a.maltrato + 0.4); if (a.dono === 'jogador') { this.dizer('bati_no_meu', { nome: this.nomeDe(a) }, 'medo', 0); this.sim.mente.abalar({ culpa: 0.12, estresse: 0.05, motivo: t('criaturas.bicho.motivo_bati') }); } }
    if (a.vida <= 0) { this.matar(a, g.tipo || 'golpe', de); return { parte: g.parte, dano: tira, letal: true, arrancou: null, caiu: true }; } this.acordar(a); this.som(a, 'dor'); if (de && Number.isFinite(de.x)) { a.perigo = { ser: de, x: de.x, z: de.z, d: Math.hypot(de.x - a.x, de.z - a.z), nota: 1, quando: this.seg, como: 'golpe' }; a.apanhou = { ser: de, quando: this.seg }; a.medo = Math.min(1, a.medo + 0.45 + q * 0.5 - (a.perso.coragem - 0.5) * 0.4); a.tPensa = 0; if (a.montado) this.monta.assustou(a, 0.6); for (const b of this.lista) if (b !== a && b.vivo && b.especie === a.especie && Math.hypot(b.x - a.x, b.z - a.z) < 18) { if (b.matilha && b.matilha === a.matilha) b.medo = Math.min(1, b.medo + 0.18); else if (!b.dono) amedrontar(this, b, de.x, de.z, 0.7); } } return { parte: g.parte, dano: tira, letal: false, arrancou: null, caiu: false };
  }
  matar(a, causa, de) {
    if (!a.vivo) return; if (a.montado) this.monta.apear('morreu'); if (a.colo) this.soltarDoColo(a); a.vivo = false; a.vel = 0; a.voando = false; a.faz = null; a.estado = 'morto'; this.pose(a, 'morto'); const { sim } = this, m = sim.mundo; sim.eventos.emitir('morte', { ser: a, causa, de });
    const x = Math.floor(a.x), z = Math.floor(a.z); if (a.ficha.massa_kg >= 0.15 && !Number.isNaN(m.altura(x, z, a.k))) m.por({ tipo: 'corpo_animal', x, z, k: a.k, r: 0, dx: Math.round((a.x - x - 0.5) * 100) / 100, dz: Math.round((a.z - z - 0.5) * 100) / 100, especie: a.especie, porte: Math.round(a.porte * 100) / 100, pelagem: a.pelagem, magro: Math.round((1 - a.corpo) * 10) / 10, ang: a.ang, morreu: Math.floor(sim.tempo.minutos), causa, nome: a.nome || undefined, pessoa: a.dono === 'jogador' ? a.id : undefined, infectado: a.infectado || undefined, itens: a.carga?.itens?.length ? a.carga.itens : undefined, coleira: a.coleira || undefined });
    this.tirar(a); if (a.dono === 'jogador') this.#luto(a, causa, de); this.fauna.morreu(a);
  }
  /** Bicho de gente que morre leva um pedaço junto. */
  #luto(a, causa, de) {
    const { sim } = this, j = sim.jogador, T = this.B.trato, amigo = a.ficha.grupo === 'companheiro' || a.especie === 'cavalo'; const v = limitar(a.confianca * (amigo ? 1 : a.nome ? 0.5 : 0.22), 0, 1); if (!j.vivo || v < 0.08) return; const nome = this.nomeDe(a), perto = this.distancia(a) < 30; const minha = de === j || ((causa === 'fome' || causa === 'sede') && !a.perdido);
    sim.mente.abalar({ tristeza: T.luto.tristeza * v, solidao: T.luto.solidao * v, culpa: minha ? T.luto.culpa * v : 0, estresse: 0.06 * v, panico: perto ? 0.1 : 0, motivo: t('criaturas.bicho.motivo_perdi', { nome }) }); if (amigo && v > 0.3) { const mt = sim.mente.de?.(j); if (Array.isArray(mt?.lutos)) mt.lutos.push({ id: a.id, nome: a.nome || t(a.ficha.nome), desde: Math.floor(sim.tempo.minutos), enterrado: false, velado: 0, peso: v * T.luto.peso, bicho: true }); }
    this.dizer(!perto ? 'soube_morto' : causa === 'fome' || causa === 'sede' ? 'morreu_de_fome' : amigo ? 'morreu_amigo' : 'morreu_criacao', { nome }, 'medo', 0); sim.cronica.registrar(t('criaturas.bicho.cronica_perdi', { nome, causa: t(`criaturas.bicho.causa.${CAUSA[causa] || 'outra'}`) }), amigo ? 0.45 : 0.12, { tipo: 'luto' });
  }
  /** Quem bate no dono leva dente, se o cachorro tiver coragem. */
  #defender(s) { for (const a of this.lista) if (a.vivo && a.dono === 'jogador' && a.ficha.cerebro === 'cachorro' && this.distancia(a) < 22) { a.defende = { ser: s, ate: this.seg + 12 }; a.tPensa = 0; } }
  /** O dono morreu: o cachorro fica ao lado do corpo; o resto se vira. */
  #ficouSemDono() { if (this.monta.atual) this.monta.apear('morreu'); const j = this.sim.jogador; for (const a of [...this.lista, ...this.guardados]) { if (a.colo) this.soltarDoColo(a); if (a.dono !== 'jogador') continue; a.dono = null; a.ordem = null; if (a.ficha.cerebro === 'cachorro') { a.vela = { x: j.x, z: j.z, k: j.k, ate: this.sim.tempo.minutos + this.B.trato.vela_dias * DIA }; a.lar = { x: j.x, z: j.z, k: j.k }; } } this.fauna.semDono(); }
  ouviu(a, som, forca = 0.5) { escutar(this, a, som, forca); }
  /** Barriga vazia fala alto. Para a tela: { nome, especie, bicho, humor, frases: [], fome 0..1, sede, corpo, confianca, ordem, jeito: [frase], pode: [] } */
  quadro(a) {
    const b = (k, v) => t(`criaturas.bicho.${k}`, v); const faixa = (v, l) => l.filter((q) => v >= q).length; const f = [], n = { nome: this.nomeDe(a) }; const meu = a.confianca; f.push(b(`corpo.${faixa(a.corpo, [0.2, 0.4, 0.7])}`)); if (a.fome > 0.55) f.push(b(a.fome > 0.85 ? 'com_muita_fome' : 'com_fome')); if (a.sede > 0.5) f.push(b('com_sede')); if (a.sangra > 0.05) f.push(b('sangrando')); if (a.manco > 0.2) f.push(b('mancando')); if (a.doente) f.push(b('doente')); if (a.infectado) f.push(b('olho_cinza')); if (a.cria && a.aparencia.prenhe > 0.4) f.push(b('prenhe')); if (a.leite > 0.4 && a.lacta) f.push(b('ubere_cheio')); if (a.porte < 0.7) f.push(b('filhote'));
    const P = a.perso, jeito = []; if (a.ficha.grupo === 'companheiro' && meu > 0.25) { if (P.coragem > 0.7) jeito.push(b('jeito.valente')); else if (P.coragem < 0.3) jeito.push(b('jeito.medroso')); if (a.ficha.cerebro === 'cachorro' && P.latidor > 0.72) jeito.push(b('jeito.latidor')); else if (a.ficha.cerebro === 'cachorro' && P.latidor < 0.25) jeito.push(b('jeito.calado')); if (P.apego > 0.78) jeito.push(b('jeito.grudado')); if (P.teimosia > 0.65) jeito.push(b('jeito.teimoso')); if (P.esperteza > 0.75) jeito.push(b('jeito.esperto')); }
    return { ...n, especie: a.especie, bicho: t(a.ficha.nome), humor: b(`humor.${a.medo > 0.55 ? 'apavorado' : a.medo > 0.25 ? 'arisco' : meu > 0.75 ? 'amigo' : meu > 0.4 ? 'manso' : 'desconfiado'}`), frases: f, jeito, fome: a.fome, sede: a.sede, corpo: a.corpo, confianca: meu, ordem: a.ordem ? b(`ordem.${a.ordem}`) : null, treino: { ...a.treino }, dono: a.dono === 'jogador' };
  }
  /** Alforje ao alcance, no mesmo formato de veiculos.recipientes(). */
  recipientes() { return this.monta.recipientes(); }
  /** O que o céu e o chão contam: urubu rodando, bicho mudo. Frases. */
  sinais() { return this.fauna.sinais(); }

  // ---- guardar -----------------------------------------------------------------------------------------------------------
  compacto(a) { const d = {}; for (const c of GUARDA) { const v = a[c]; if (v === null || v === undefined || v === false || v === '') continue; d[c] = typeof v === 'number' ? Math.round(v * 1000) / 1000 : v; } return d; }
  salvar() { return { n: this.n, lista: this.lista.filter((a) => a.vivo).map((a) => ({ ...this.compacto(a), voando: a.voando || undefined, montado: a.montado || undefined, colo: a.colo || undefined, atrelado: a.atrelado || undefined })), guardados: this.guardados.filter((a) => a.vivo).map((a) => ({ ...this.compacto(a), ate: a.escondidoAte, onde: a.onde })), fauna: this.fauna.salvar(), ditos: this.ditos, abates: this.abates || 0 }; }
  carregar(d) {
    this.lista.length = 0; this.guardados.length = 0; this.n = Number(d?.n) || 0; this.abates = Number(d?.abates) || 0; this.ditos = {}; for (const [c, v] of Object.entries(d?.ditos || {})) if (Number.isFinite(v)) this.ditos[c] = v; this.fauna.carregar(d?.fauna);
    for (const q of d?.lista || []) { const a = this.criar({ ...q, tipo: q.especie }); if (!a) continue; if (q.atrelado) a.atrelado = q.atrelado; if (q.montado) this.monta.voltar(a); if (q.colo) { a.colo = true; this.sim.jogador.colo = a.id; } } for (const q of d?.guardados || []) { const a = this.criar({ ...q, tipo: q.especie, guardado: true }); if (a) { a.escondidoAte = q.ate ?? null; a.onde = q.onde ?? null; a.estado = 'escondido'; } } this.fauna.acertar();
  }
}
const TOM = { bom: 'mundo' };
const PREDA = new Set(['cachorro', 'gato', 'lobo_guara', 'seriema', 'jararaca', 'galinha', 'sapo', 'garca']);
const CAUSA = { fome: 'fome', sede: 'sede', ferida: 'ferida', corte: 'golpe', contusao: 'golpe', golpe: 'golpe', perfura: 'golpe', tiro: 'tiro', carro: 'carro', fogo: 'fogo', abate: 'abate', bicho: 'bicho', serenado: 'serenado', mordida: 'bicho' };
