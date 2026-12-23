// Esconder-se dentro do guarda-roupa, da caçamba ou debaixo da cama. Quem viu a pessoa entrar vem abrir; quem perdeu o rastro só acha procurando colado.
// jogador.escondido = { obj (id), modo: 'dentro'|'debaixo', x0, z0, k0 (por onde entrou e por onde sai), desde } ou null. Comandos: Esconder { obj }, SairDoEsconderijo.
// Andar sai. Abaixar prende a respiração enquanto o fôlego deixar. Tudo sai de data/balance/ameaca.json › esconder.
import { limitar, anguloPara } from '../core/contas.js';
import { t, temTexto } from '../core/texto.js';
import { lembrar } from './serenado_sentidos.js';
import { mudar, procurar, pose } from './serenado_mente.js';

const CACA = new Set(['perseguindo', 'atacando']), PROCURA = new Set(['procurando', 'investigando']);
export class Esconderijo {
  constructor(sis) { this.sis = sis; this.sim = sis.sim; this.E = sis.B.esconder; this.tique = 0; this.arfou = false; this.avisou = -1e9; }
  modo(o) { return (o && !o.quebrada && !o.obra && this.E.moveis[o.tipo]) || null; }
  ligar() {
    const { sim } = this; sim.comandos.registrar('Esconder', { validar: (s, { obj } = {}) => this.motivo(obj), executar: (s, { obj }) => this.comecar(obj) }); sim.comandos.registrar('SairDoEsconderijo', { validar: () => (sim.jogador.escondido ? null : t('ameaca.motivo.nao_escondido')), executar: () => { this.sair(); } });
    sim.interacoes.registrar((s, a) => {
      if (a.tipo !== 'objeto') return null; const e = s.jogador.escondido; if (e) return e.obj === a.obj.id ? [{ texto: t('ameaca.acao.sair_esconderijo'), comando: 'SairDoEsconderijo', args: {}, prioridade: 30 }] : null; const m = this.modo(a.obj); if (!m) return null;
      return [{ texto: t(temTexto(`improviso.esconder.${a.obj.tipo}`) ? `improviso.esconder.${a.obj.tipo}` : `ameaca.acao.esconder_${m}`), comando: 'Esconder', args: { obj: a.obj }, prioridade: s.segundos - this.sis.perigoEm < 40 ? 20 : -1 }]; // com alguém atrás, é a primeira coisa que a mão procura
    });
    sim.eventos.em('jogador:morreu', () => { sim.jogador.escondido = null; }); sim.eventos.em('jogador:nasceu', () => { sim.jogador.escondido = null; });
  }
  motivo(obj) {
    const { sim, E } = this, j = sim.jogador; if (!this.modo(obj) || !sim.mundo.objetos.has(obj.id)) return t('ameaca.motivo.nao_cabe'); if (j.escondido) return t('ameaca.motivo.ja_escondido'); if (!j.vivo || j.dormindo || j.veiculo || j.pulo || j.noChao > 0) return t('motivo.ocupado'); if (j.agarrado) return t('ameaca.motivo.agarrado');
    const [w, d] = sim.mundo.tamanho(obj), dx = Math.max(obj.x - j.x, 0, j.x - obj.x - w), dz = Math.max(obj.z - j.z, 0, j.z - obj.z - d); return obj.k !== j.k || Math.hypot(dx, dz) > E.longe_m ? t('motivo.longe') : null;
  }
  comecar(obj) {
    const { sim, E } = this; if (sim.jogador.sentado) sim.comandos.executar('Levantar', {}); sim.acoes.cancelar('escondendo');
    sim.acoes.comecar({ nome: t('ameaca.escondendo'), segundos: E.entra_s, pose: this.modo(obj) === 'debaixo' ? 'agachar_mexer' : 'mexer', alvo: sim.mundo.centro(obj), som: { tipo: 'vasculhar', cada: 5 }, aoFim: () => { if (!this.motivo(obj)) this.entrar(obj); } });
  }
  entrar(obj) {
    const { sim, sis } = this, j = sim.jogador, modo = this.modo(obj), c = sim.mundo.centro(obj), [w, d] = sim.mundo.tamanho(obj); const e = { obj: obj.id, modo, x0: j.x, z0: j.z, k0: j.k, desde: sim.segundos };
    let viram = 0; for (const s of sis.lista) { s.sabe = false; if (!s.vivo || s.alvo !== j) continue; if (CACA.has(s.estado) && sim.segundos - s.vendo < 1.2 && !(s.zonzo > 0)) { viram++; s.sabe = true; s.tAbre = 0; Object.assign(s.mem, { vale: true, x: j.x, z: j.z, k: j.k, t: sim.segundos + 6, certeza: 1, origem: 'viu', vx: 0, vz: 0 }); continue; } s.alvo = null; if (CACA.has(s.estado)) procurar(sis, s); }
    j.x = j.xa = modo === 'debaixo' || w * d === 1 ? c.x : limitar(j.x, obj.x + 0.5, obj.x + w - 0.5); j.z = j.za = modo === 'debaixo' || w * d === 1 ? c.z : limitar(j.z, obj.z + 0.5, obj.z + d - 0.5); j.vel = 0; j.ang = j.anga = modo === 'debaixo' ? (d > w ? 0 : Math.PI / 2) : anguloPara(e.x0 - j.x, e.z0 - j.z);
    Object.assign(j.querer, { x: 0, z: 0, correr: false, mira: null }); j.escondido = e; this.arfou = false; this.#posar(j, modo); sim.som.emitir({ tipo: 'agachado', x: j.x, z: j.z, k: j.k, fonte: j }); sis.tFrase = 0; sis.dizer(viram ? 'ameaca.esconde_viram' : `ameaca.escondido_${modo}`, viram ? 'medo' : 'corpo', 1); sim.eventos.emitir('escondeu', { ser: j, obj, viram });
  }
  #posar(j, modo) { const acao = modo === 'debaixo' ? 'deitado' : 'parado'; if (j.pose.acao !== acao || j.pose.dur) j.pose = { acao, t: 0, dur: 0, alt: 0 }; }
  /** Volta para onde entrou. */
  sair() { const { sim } = this, j = sim.jogador, e = j.escondido; if (!e) return; j.escondido = null; if ([e.x0, e.z0].every(Number.isFinite) && !Number.isNaN(sim.mundo.altura(e.x0, e.z0, e.k0))) j.por(e.x0, e.z0, e.k0); if (e.modo === 'debaixo' && !j.agarrado) j.fazer('levantar', 0.5); else j.pose = { acao: 'parado', t: 0, dur: 0 }; sim.som.emitir({ tipo: 'agachado', x: j.x, z: j.z, k: j.k, fonte: j }); sim.eventos.emitir('saiu_do_esconderijo', { ser: j }); }
  passo(dt) {
    const { sim, sis, E } = this, j = sim.jogador, e = j.escondido; if (!e) return; if (j.dormindo || j.sentado || j.veiculo || !j.vivo) { j.escondido = null; return; }
    const o = sim.mundo.objetos.get(e.obj); if (!this.modo(o) || j.agarrado || j.noChao > 0 || Math.hypot(j.querer.x, j.querer.z) > 0.05) return this.sair(); if (!sim.acoes.atual) this.#posar(j, e.modo);
    // prender a respiração custa fôlego; quem segura até o fim arfa, e isso se ouve
    const c = sim.corpo.c; let prende = j.querer.agachar && !this.arfou; if (prende) { sim.corpo.gastar(E.respira_folego * dt, 0); if (c.folego < E.folego_min) { prende = false; this.arfou = true; sim.som.emitir({ tipo: 'tosse', x: j.x, z: j.z, k: j.k, fonte: j, alcance: E.arfa_m }); sis.dizer('ameaca.esconde_arfou', 'corpo', 8); } } else if (this.arfou && c.folego > E.folego_min * 3) this.arfou = false;
    if ((this.tique -= dt) > 0) return; const passou = 0.25 - Math.min(0, this.tique); this.tique = 0.25; const m = sim.mundo.centro(o); let perto = false;
    for (const s of sis.lista) {
      if (!s.vivo || s.k !== j.k || s.comendo) continue; const d = Math.min(Math.hypot(m.x - s.x, m.z - s.z), Math.hypot(e.x0 - s.x, e.z0 - s.z)); if (d > E.passa_m) { s.tAbre = 0; continue; }
      if (s.sabe && (CACA.has(s.estado) || PROCURA.has(s.estado))) { if (s.tonto > 0) continue; if (!s.tAbre) { pose(s, 'bater_porta', E.abre_s); sis.som(e.modo === 'dentro' ? 'porta' : 'gemido', s, true); } if ((s.tAbre += passou) >= E.abre_s) return this.achar(s); perto = true; continue; }
      if (!PROCURA.has(s.estado)) continue; perto = true; const chance = E.acha_s * (e.modo === 'debaixo' ? E.cama : 1) * (1 + E.panico * sim.mente.valor('panico')) * (1 + E.sangue * (sim.saude.sangrando?.(j) || 0)) * (prende ? E.respira : 1) * (s.zonzo > 0 ? 0.3 : 1); if (sis.sorteio.chance(1 - Math.exp(-chance * passou))) return this.achar(s);
    }
    if (perto && sim.segundos - this.avisou > E.passa_s) { this.avisou = sim.segundos; sis.tFrase = 0; sis.dizer('ameaca.esconde_perto', 'medo', 1); }
  }
  /** Abriram. A pessoa sai de frente para quem achou, com o tempo de uma reação. */
  achar(s) {
    const { sim, sis, E } = this, j = sim.jogador; this.sair(); j.olharPara(s.x, s.z); s.alvo = j; s.vendo = sim.segundos; s.nota = 1; s.tAbre = 0; lembrar(sis, s, j.x, j.z, j.k, 1, 'viu'); mudar(sis, s, 'atacando', 'achou'); s.preparo = E.bote_s; s.recupera = 0; pose(s, 'agarrar', E.bote_s + 0.25); sis.som('grito', s, true);
    sis.perigoEm = sim.segundos; sim.mente.abalar({ panico: E.susto, motivo: t('ameaca.mental.acharam') }); sim.eventos.emitir('preparou', { de: s, alvo: j, segundos: E.bote_s, bote: true }); sim.eventos.emitir('ameaca', { ser: s }); sis.tFrase = 0; sis.dizer('ameaca.esconde_achou', 'medo', 1);
  }
}
