// Junta tudo: dados, simulação, cena, tela e som. window.jogo fica aberto para testes.
import { carregarDados, lerPelaRede } from './core/dados.js'; import { carregarTextos, t } from './core/texto.js'; import { armazem, abrirMundo } from './core/armazem.js'; import { mapaDoSalvo } from './core/migracoes.js';
import { Simulacao } from './sim/simulacao.js'; import { assumirConhecido } from './sim/pessoa_modelo.js'; import { geradorPeloOperario, aquecerOperarios } from './world/geradores.js'; import { Cena } from './render/cena.js'; import { Tela } from './ui/tela.js'; import { Audio } from './audio/audio.js';
const lerSeguro = (c, p) => { try { return { ...p, ...JSON.parse(localStorage.getItem(c) || '{}') }; } catch { return p; } };
/** A tela do jogo é grande: deixa o navegador pintá-la antes de o relógio andar. O tempo limite cobre a aba escondida, que não pinta. */
const folga = () => Promise.race([(async () => { for (let i = 0; i < 6; i++) await new Promise((ok) => requestAnimationFrame(ok)); })(), new Promise((ok) => setTimeout(ok, 900))]);
class Jogo {
  constructor() { this.estado = 'carregando'; this.sim = null; this.id = null; this.ultimo = 0; this.ajustes = lerSeguro('pb.ajustes', { idioma: 'pt_BR', sangue: 'pesado' }); this.cena = new Cena(document.getElementById('mundo')); this.audio = new Audio(); this.tela = new Tela(document.getElementById('tela'), this); }
  async abrir() {
    const ler = lerPelaRede('/'), dados = carregarDados(ler); dados.catch(() => {}); this.tela.carregando('dados', 0.05); await carregarTextos(ler, (this.idioma = this.ajustes.idioma)); document.documentElement.lang = this.idioma === 'en' ? 'en' : 'pt-BR'; this.cena.adiantar(); this.dados = await dados; this.tela.carregando('visual', 0.2); await this.cena.prepararBase(this.dados, (p) => this.tela.carregando('visual', 0.2 + p * 0.5)); this.ajustar({}); const v = setInterval(() => this.tela.espera.mostrar('visual', 0.7 + 0.3 * this.cena.chegaram()), 100); setTimeout(() => this.cena.montar(), 600); /* a espera dos programas é tempo livre */ try { await this.tela.prepararMenu(); } finally { clearInterval(v); } this.estado = 'menu'; this.tela.menu(); this.audio.menu(); this.ultimo = performance.now(); requestAnimationFrame((t) => this.quadro(t)); this.#adiantar();
  }
  /** Ajustes de tela, som e controles (não são regras da partida). */
  ajustar(novo) { Object.assign(this.ajustes, novo); localStorage.setItem('pb.ajustes', JSON.stringify(this.ajustes)); this.cena.opcoes(this.ajustes); this.audio.opcoes(this.ajustes); }
  /** { semente, opcoes, pessoa, lugar: { x, z, k } } */
  async novo({ semente = String(Date.now() % 1e9), opcoes, pessoa, lugar }) { this.#comecando(); try { const sim = new Simulacao({ dados: this.dados, semente, opcoes, gerador: (this.gerador = geradorPeloOperario(semente)) }); await this.#contar(sim.comecar({ pessoa, lugar })); this.id = `mundo-${Date.now().toString(36)}`; await this.#pronto(sim); } catch (e) { return this.falhou(e); } await this.salvar().catch((e) => { console.error(e); armazem.registrar(e.stack || e); this.tela.erro(e.message); }); }
  async continuar(id) {
    this.#comecando(); try {
      const sim = await abrirMundo(id, { perguntar: (texto) => this.tela.confirmar({ titulo: t('tela.abrir.titulo'), texto, sim: t('tela.abrir.sim'), nao: t('tela.abrir.nao') }), carregar: (d) => { this.gerador?.encerrar(); this.gerador = geradorPeloOperario(d.cabecalho.semente, mapaDoSalvo(d)); return this.#contar(Simulacao.carregar(d, { dados: this.dados, gerador: this.gerador })); } });
      if (!sim) { this.#largar(); this.estado = 'menu'; this.tela.menu(); this.audio.menu(); return; } this.id = id; await this.#pronto(sim); for (const a of sim.avisosDoSalvo) this.tela.avisar(a, 'ruim');
    } catch (e) { this.falhou(e); }
  }
  /** conhecido: alguém do mundo que passa a ser quem joga. */
  async outraPessoa(pessoa, lugar, conhecido) { const sim = this.sim; if (conhecido) assumirConhecido(sim, conhecido); this.estado = 'carregando'; this.tela.carregando('mundo', 0.3); await sim.outraPessoa({ pessoa, lugar }); if (this.sim !== sim) return; await this.#pronto(sim); await this.salvar(); }
  /** Enquanto a pessoa está no menu: chama os operários do mapa e pede o resto dos programas da placa. */
  #adiantar() { setTimeout(() => { if (this.estado === 'menu') aquecerOperarios().then(() => this.estado === 'menu' && this.cena.adiantarResto()); }, 300); }
  /** Enquanto os setores não chegam, o pavio anda com os que já chegaram. */
  async #contar(feito) { const v = setInterval(() => { if (this.gerador && this.estado === 'carregando') this.tela.espera.mostrar('mundo', 0.05 + 0.35 * this.gerador.andamento()); }, 100); try { return await feito; } finally { clearInterval(v); } }
  #comecando() { this.#largar(); this.estado = 'carregando'; this.tela.carregando('mundo', 0.05); this.cena.montar(); }
  /** Parada de impacto: no acerto, o mundo prende por uns centésimos e o golpe ganha peso. Some junto com o tremor de tela nos ajustes. */
  #prender(s) { if (this.ajustes.tremor === false || this.parada > 0 || performance.now() - (this.prendeu || 0) < 180) return; this.parada = Math.min(0.12, s); this.prendeu = performance.now(); }
  #impactos(sim) {
    this.solta?.forEach((f) => f?.()); this.parada = this.lenta = 0; const eu = (s) => s === sim.jogador; this.solta = [
      sim.eventos.em('golpe', (g) => { if (g.tipo === 'tiro' || g.tipo === 'fogo' || !(g.dano > 0)) return; if (eu(g.de)) this.#prender(g.letal ? 0.11 : 0.035 + Math.min(0.05, g.dano / 700)); else if (eu(g.em)) this.#prender(0.06); }),
      sim.eventos.em('objeto:golpe', ({ quem, dano }) => { if (eu(quem)) this.#prender(dano > 0 ? 0.035 : 0.02); }), sim.eventos.em('agarrou', ({ alvo }) => { if (eu(alvo)) this.#prender(0.09); }),
      // batida: prende conforme a força; só a grave e a capotagem correm devagar por meio segundo
      sim.eventos.em('veiculo:bateu', ({ veiculo, dv }) => { if (veiculo.id !== sim.jogador.veiculo || dv < 3) return; this.#prender(0.03 + Math.min(0.09, dv * 0.007)); if (dv > 9 && this.ajustes.tremor !== false) this.lenta = 0.5; }), sim.eventos.em('veiculo:capotou', ({ veiculo }) => { if (veiculo.id === sim.jogador.veiculo && this.ajustes.tremor !== false) this.lenta = 0.7; }), sim.eventos.em('veiculo:saiu', ({ motivo }) => { if (motivo === 'caiu' && this.ajustes.tremor !== false) this.lenta = 0.45; })];
  }
  async #pronto(sim) { this.sim = sim; await this.cena.montar(); if (this.sim !== sim) return; this.#impactos(sim); this.cena.ligar(sim); await this.cena.aquecer((p) => this.tela.carregando('visual', 0.4 + p * 0.6)); if (this.sim !== sim) return; this.audio.ligar(sim, this.cena); this.tela.ligar(sim); await folga(); if (this.sim !== sim) return; this.estado = 'jogando'; this.ultimo = performance.now(); this.desdeSalvo = 0; }
  #largar() { if (this.sim) { this.cena.desligar(); this.audio.desligar(); this.tela.desligar(); } this.gerador?.encerrar(); this.gerador = null; this.sim = null; this.id = null; }
  async salvar() { if (!this.sim || !this.id) return false; this.desdeSalvo = 0; const d = this.sim.salvar(Date.now()); await armazem.guardar(this.id, d); this.sim?.eventos.emitir('salvo', {}); return true; }
  /** Volta ao menu. Se não deu para salvar, a partida só é largada com o sim de quem joga. Sem servidor o salvamento fica na fila de envio, então pode largar. */
  async sair() {
    let erro = null; try { if (this.sim) await this.salvar(); } catch (e) { erro = e; } if (erro && !erro.semServidor) { if (!(await this.tela.confirmar({ titulo: t('tela.sair.titulo'), texto: t('tela.sair.texto', { motivo: erro.message }), sim: t('tela.sair.sim'), nao: t('tela.sair.nao'), perigo: true }))) throw erro; erro = null; }
    this.#largar(); this.estado = 'menu'; this.tela.menu(); this.audio.menu(); if (erro) throw erro; if (this.ajustes.idioma !== this.idioma && !armazem.esperando) location.reload();
  }
  falhou(e) { console.error(e); armazem.registrar(e.stack || e); this.#largar(); this.estado = 'menu'; this.tela.menu(); this.tela.erro(e.message); }
  quadro(t) {
    requestAnimationFrame((n) => this.quadro(n)); /* limite de quadros: pula este desenho se ainda não deu a hora do próximo */ const lim = this.ajustes.limite_quadros; if (lim) { if (t < (this.proximo || 0) - 1.5) return; this.proximo = Math.max(t, (this.proximo || t) + 1000 / lim); } let dt = Math.min(0.25, (t - this.ultimo) / 1000); this.ultimo = t;
    const real = dt; if (this.parada > 0) { this.parada -= real; if (this.sim?.velocidade === 1 && this.estado === 'jogando') dt *= 0.06; } else if (this.lenta > 0) { this.lenta -= real; if (this.sim?.velocidade === 1 && this.estado === 'jogando') dt *= 0.32; }
    try { if (this.sim && this.estado === 'jogando') { this.sim.avancar(dt); this.desdeSalvo += dt; if (this.desdeSalvo > 240 && !this.sim.jogador.dormindo && this.sim.jogador.vivo) this.salvar().catch((e) => this.tela.erro(e.message)); } this.tela.quadro(real); if (this.tela.fundo?.modo) { if (this.estado !== 'carregando') this.tela.fundo.quadro(real); } else this.cena.quadro(dt); this.audio.quadro(real); this.seguidas = 0; } catch (e) { this.seguidas = (this.seguidas || 0) + 1; if (this.seguidas < 4) { console.error(e); armazem.registrar(e.stack || e); } if (this.seguidas === 120) this.tela.erro(e.message); }
  }
}
armazem.agora = () => performance.now(); const jogo = (window.jogo = new Jogo()); addEventListener('resize', () => jogo.cena.redimensionar()); addEventListener('error', (e) => armazem.registrar(e.error?.stack || e.message)); addEventListener('unhandledrejection', (e) => armazem.registrar(e.reason?.stack || e.reason));
document.addEventListener('visibilitychange', () => { if (document.hidden && jogo.sim && jogo.estado === 'jogando') jogo.salvar().catch(() => {}); });
jogo.abrir().catch((e) => { console.error(e); jogo.tela.erro(`O jogo não abriu: ${e.message}`); });
