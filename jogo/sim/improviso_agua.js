// Água funda: nadar gasta fôlego conforme o peso; sem fôlego a pessoa afunda. Boiar parado quase não cansa. Soltar a mochila salva a vida e deixa tudo na água.
// Estado: afogo (0..1, o quanto já engoliu). Quem leva: jogador.afogando, para a tela e a cena.
import { t } from '../core/texto.js';
import { limitar } from '../core/contas.js';
import { PISO } from '../world/tabelas.js';
import { barulho } from './base_util.js';
const LADOS = ['norte', 'nordeste', 'leste', 'sudeste', 'sul', 'sudoeste', 'oeste', 'noroeste'];
export class Nado {
  constructor(dono) { this.d = dono; this.sim = dono.sim; this.b = dono.b.nado; this.zerar(); }
  zerar() { this.afogo = 0; this.fora = 1; this.conta = 0; this.avisou = false; this.batida = 0; this.rasto = 0; this.sim.jogador.afogando = 0; }
  dentro() { const j = this.sim.jogador, m = this.sim.mundo; return j.vivo && !j.veiculo && !j.pulo && m.pronto(j.x, j.z) && m.piso(j.x, j.z, j.k) === PISO.agua_funda; }
  ligar() {
    const { sim } = this; sim.comandos.registrar('SoltarMochila', { validar: () => (!this.dentro() ? t('improviso.motivo.fora_da_agua') : this.peso() ? null : t('improviso.motivo.sem_mochila')), executar: () => this.soltar() });
    sim.interacoes.registrar((s, a) => ((a.tipo === 'jogador' || a.tipo === 'celula' || a.tipo === 'objeto') && this.dentro() && this.peso() ? [{ texto: t('improviso.op.soltar_mochila'), comando: 'SoltarMochila', args: {}, prioridade: 40 }] : null));
    sim.eventos.em('jogador:nasceu', () => this.zerar());
  }
  peso() { const v = this.sim.jogador.vestindo; return v?.costas?.itens ? v.costas : null; }
  /** Vai para o fundo ali mesmo. Dá para voltar e buscar, se sobrar fôlego para isso. */
  soltar() { const { sim } = this, i = this.peso(), j = sim.jogador; sim.itens.tirar(i); sim.itens.largar(i, j.x, j.z, j.k); j.pesarEm = 0; sim.corpo.c.folego = Math.max(sim.corpo.c.folego, this.b.sobe); /* sem o peso, o corpo sobe e acha ar */ barulho(sim, 'agua', j.x, j.z, j.k, j, { alcance: 8 }); this.d.diz('improviso.agua.soltou', 'corpo'); sim.eventos.emitir('respingo', { x: j.x, z: j.z, k: j.k, forca: 1 }); }
  /** Fôlego gasto por segundo do jeito que a pessoa está agora. */
  gasto() { const { b } = this, j = this.sim.jogador, anda = j.vel > 0.15, bota = ['botina', 'galocha'].includes(j.vestindo?.pes?.tipo) ? b.bota_s : 0; return (anda ? b.nada_s + (j.andar === 'correr' ? b.corre_s : 0) : b.boia_s) + limitar(j.cargaRel || 0, 0, 2) * b.carga_s + bota; }
  passo(dt) {
    const { sim, b } = this, j = sim.jogador; if (!j.vivo) return; if ((this.rasto -= dt) <= 0) this.#rastos(); if (!this.dentro()) { if (this.fora < 5) this.fora += dt; if (this.afogo > 0) { this.afogo = Math.max(0, this.afogo - dt / b.salva_s); j.afogando = this.afogo; if (!this.afogo) { this.d.diz('improviso.agua.saiu_vivo', 'corpo'); sim.som.emitir({ tipo: 'tosse', x: j.x, z: j.z, k: j.k, fonte: j }); } } return; }
    if (this.fora > 2.5) this.#entrou(); this.fora = 0; if ((this.conta += dt) < b.cada_s) return; const passou = this.conta; this.conta = 0; const c = sim.corpo.c; sim.corpo.gastar(this.gasto() * passou, 0.05 * passou); sim.corpo.molhar(0.25);
    if ((this.batida -= passou) <= 0) { this.batida = j.vel > 0.15 ? 0.75 : 2.2; sim.eventos.emitir('respingo', { x: j.x, z: j.z, k: j.k, forca: j.andar === 'correr' ? 0.8 : j.vel > 0.15 ? 0.45 : 0.2 }); if (j.vel > 0.15) barulho(sim, 'agua', j.x, j.z, j.k, j, { alcance: b.barulho_m * (j.andar === 'correr' ? 1.6 : 1) }); }
    if (c.folego < b.aviso && !this.avisou) { this.avisou = true; const m = this.margem(); this.d.diz(m ? 'improviso.agua.cansou' : 'improviso.agua.longe', 'medo', { lado: m ? t(`improviso.lado.${m}`) : '' }); if (this.peso()) this.d.diz('improviso.agua.mochila', 'corpo'); } else if (c.folego > b.aviso + 0.2) this.avisou = false;
    if (c.folego <= 0.015) { const antes = this.afogo; this.afogo += (passou / b.afunda_s) * (j.agarrado ? b.agarrado : 1); if (Math.floor(antes * 4) !== Math.floor(this.afogo * 4) || !antes) { sim.eventos.emitir('respingo', { x: j.x, z: j.z, k: j.k, forca: 1 }); sim.som.emitir({ tipo: 'tosse', x: j.x, z: j.z, k: j.k, fonte: j }); sim.mente.abalar({ panico: 0.16, motivo: t('improviso.causa.afogando') }); this.d.diz(this.afogo < 0.5 ? 'improviso.agua.engoliu' : 'improviso.agua.fundo', 'medo'); } }
    else if (c.folego > b.volta_em) this.afogo = Math.max(0, this.afogo - passou / b.salva_s); j.afogando = this.afogo; if (this.afogo >= 1) { this.afogo = 0; sim.saude.matar(j, t('improviso.morte.afogou')); }
  }
  /** Serenado anda no fundo. De cima só se vê a água abrir. */
  #rastos() { const { sim } = this, j = sim.jogador, m = sim.mundo; this.rasto = 0.9; for (const s of sim.serenados.perto(j.x, j.z, 24, j.k)) if (s.vivo && s.vel > 0.12 && m.piso(s.x, s.z, s.k) === PISO.agua_funda) sim.eventos.emitir('respingo', { x: s.x, z: s.z, k: s.k, forca: 0.12 }); }
  #entrou() {
    const { sim } = this, j = sim.jogador, r = j.cargaRel || 0; this.avisou = false; this.d.diz(r > 0.75 ? 'improviso.agua.entra_pesado' : r > 0.4 ? 'improviso.agua.entra_carga' : 'improviso.agua.entra', 'corpo'); sim.eventos.emitir('respingo', { x: j.x, z: j.z, k: j.k, forca: 0.9 });
    if (sim.serenados.perto(j.x, j.z, 14, j.k).some((s) => s.estado === 'perseguindo' || s.estado === 'atacando')) this.d.diz('improviso.agua.vem_atras', 'medo');
  }
  /** Para que lado fica o chão firme mais perto. Só nome do lado, sem seta: quem nada procura com o olho. */
  margem() { const { mundo: m, jogador: j } = this.sim; for (let d = 1.5; d <= this.b.margem_m; d += 1.5) for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, x = j.x + Math.sin(a) * d, z = j.z - Math.cos(a) * d; if (!m.pronto(x, z)) continue; const p = m.piso(x, z, j.k); if (p !== PISO.agua_funda && !Number.isNaN(m.altura(x, z, j.k)) && m.solido(Math.floor(x), Math.floor(z), j.k) === 0) return LADOS[Math.round(((a / (Math.PI * 2)) * 8) % 8) % 8]; } return null; }
  salvar() { return this.afogo > 0 ? { afogo: Math.round(this.afogo * 100) / 100 } : undefined; }
  carregar(d) { this.zerar(); if (Number.isFinite(d?.afogo)) this.afogo = limitar(d.afogo, 0, 0.9); }
}
