// Medos que dependem do lugar: altura, escuro, sangue, porão, fogo, cidade grande; e a tosse de quem tem pulmão ruim.
// Tudo entra pela mente (mente.abalar). Quem não tem o medo não paga nada aqui, só conta o tempo que passou no escuro, no alto e no porão.
import { DX, DZ } from '../world/tabelas.js';
import { t } from '../core/texto.js';
const CIDADE = new Set(['superquadras', 'esplanada', 'suburbio', 'centro_porto', 'orla']);

export class Medos {
  constructor(sim) { this.sim = sim; this.resto = 0; this.agora = { altura: 0, escuro: 0, porao: 0, sangue: 0, fogo: 0 }; this.fraseEm = {}; /** Luz e chuva onde o jogador está, medidas aqui e lidas pelo pé (tropecos.js). */ this.claro = 1; this.chuva = 0; }
  get b() { return this.sim.dados['balance/pessoa'].medo; }
  ligar() { this.sim.eventos.em('jogador:nasceu', () => { this.fraseEm = {}; this.claro = 1; this.chuva = 0; this.resto = 0; }); }
  passo(dt) { if ((this.resto -= dt) > 0) return; const b = this.b; const passou = b.cada_s - this.resto; this.resto = b.cada_s; const j = this.sim.jogador; if (!j.vivo || j.dormindo) { const a = this.agora; a.altura = a.escuro = a.porao = a.sangue = a.fogo = 0; return; } this.sentir(j); this.pesar(Math.min(passou, 2)); }
  /** O que há em volta, de 0 a 1, sem olhar ainda se a pessoa liga para isso. */
  sentir(j) {
    const { sim } = this, b = this.b, m = sim.mundo, a = this.agora, h = sim.habilidades, x = Math.floor(j.x), z = Math.floor(j.z); a.altura = 0;
    if (j.k > 0 && !m.comodo(x, z, j.k)) { const piso = m.altura(x, z, j.k); for (let l = 0; l < 4 && !a.altura; l++) for (let n = 1; n <= b.altura_raio; n++) { const k = m.camadaAbaixo(x + DX[l] * n, z + DZ[l] * n, piso + 0.5); if (k !== -99 && piso - m.altura(x + DX[l] * n, z + DZ[l] * n, k) >= b.altura_m) { a.altura = 1 - (n - 1) * 0.35; break; } } }
    const claro = (this.claro = sim.energia.claridade(j.x, j.z, j.k)); this.chuva = sim.clima.agora(j.x, j.z).chuva || 0; a.escuro = claro < b.escuro ? 1 - claro / b.escuro : 0; a.porao = j.k < 0 ? 1 : 0;
    a.sangue = h.efeito('medo_sangue') > 0 ? Math.max(j.aparencia.sangue || 0, this.#temPerto(j, b.sangue_raio, 'sangue') ? 0.7 : 0) : 0; a.fogo = h.efeito('medo_fogo') > 0 && sim.energia.luzes(j.x, j.z, b.fogo_raio).some((l) => l.tipo === 'fogo') ? 1 : 0;
  }
  #temPerto(j, raio, marca) { for (const o of this.sim.mundo.objetosPerto(j.x, j.z, raio, j.k)) if (this.sim.dados.moveis[o.tipo]?.marcas?.includes(marca)) return true; return false; }
  pesar(s) {
    const { sim } = this, h = sim.habilidades, a = this.agora, b = this.b; const mede = [['altura', 'medo_altura', a.altura], ['escuro', 'medo_escuro', a.escuro], ['porao', 'claustrofobia', a.porao], ['sangue', 'medo_sangue', a.sangue], ['fogo', 'medo_fogo', a.fogo]];
    if ((sim.jogador.mente?.panico ?? 0) >= b.teto) return; let soma = 0, pior = null, maior = 0; for (const [id, ef, v] of mede) { if (v <= 0) continue; const p = Math.max(0, h.efeito(ef)) * v; soma += p; if (p > maior) { maior = p; pior = id; } }
    if (soma > 0) { sim.mente.abalar({ panico: Math.min(1.5, soma) * b.panico_por_s * s, motivo: t(`pessoa.medo.${pior}`) }); this.dizer(pior, maior); }
  }
  dizer(qual, forca) { const m = this.sim.tempo.minutos; if (forca < 0.3 || m - (this.fraseEm[qual] ?? -1e9) < this.b.frase_cada_min) return; this.fraseEm[qual] = m; this.sim.eventos.emitir('frase', { texto: t(`pessoa.medo.${qual}.frase`), tom: 'medo' }); }
  /** Costas de quem carregou laje: apertam com o dia em pé, mais com peso, e uma hora travam. Cama alivia. A dor em si vive em corpo.js (músculo das costas), que também soma a de quem anda carregado. */
  costas(j, h) {
    const forca = h.efeito('dor_costas'), e = h.e, b = this.sim.dados['balance/pessoa'].costas; if (forca <= 0 && !e.costas) return; const parado = j.dormindo || j.pose.acao === 'sentado' || j.pose.acao === 'deitado'; const carga = Math.min(1.5, j.cargaRel || 0);
    const v = Math.max(0, (e.costas || 0) + (parado ? -(j.dormindo ? b.dormindo_min : b.alivia_min) : forca * (b.por_min + b.por_min_peso * carga * carga))); e.costas = v; if (v < b.trava_em) return;
    e.costas = b.sobra; const pesado = carga >= b.pior_com_carga; this.sim.corpo.doer?.('costas', b.dor * (pesado ? 1.35 : 1), 'peso'); h.contar('costas_travadas'); this.sim.eventos.emitir('frase', { texto: t(pesado ? 'pessoa.costas.peso' : 'pessoa.costas.travou'), tom: 'corpo' });
  }
  minuto() {
    const { sim } = this, j = sim.jogador, h = sim.habilidades, a = this.agora; if (!j.vivo) return; this.costas(j, h); if (j.dormindo) return; if (a.altura > 0) h.contar('minutos_no_alto'); if (a.escuro > 0.3) h.contar('minutos_no_escuro'); if (a.porao > 0) h.contar('minutos_em_subsolo');
    const cidade = h.efeito('estresse_cidade'); if (cidade > 0 && CIDADE.has(this.regiao(j))) sim.mente.abalar({ estresse: (cidade * this.b.cidade_por_hora) / 60, motivo: t('pessoa.medo.cidade') });
    const pulmao = h.efeito('tosse'); if (pulmao > 0) { const c = sim.mundo.comodo(j.x, j.z, j.k); const am = c ? sim.ambiente.comodo(c) : null; const ar = Math.max(am?.mofo || 0, am?.fumaca || 0, sim.clima.temperaturaEm(j.x, j.z, j.k) < 13 ? 0.35 : 0, sim.clima.agora(j.x, j.z).umidade < 0.25 ? 0.2 : 0); if (ar > 0.1 && sim.sementes.para('pessoa').chance(pulmao * ar * 0.35)) this.tossir(j); }
  }
  tossir(j) { this.sim.som.emitir({ tipo: 'tosse', x: j.x, z: j.z, k: j.k, fonte: j }); this.sim.corpo.gastar(0.03, 0); if (j.pose.acao === 'parado') j.fazer('engasgar', 0.7); this.dizer('tosse', 1); }
  regiao(j) { const s = this.sim.mundo.setor(j.x, j.z); return this.sim.mundo.predio(j.x, j.z, j.k)?.regiao || s?.regiao || ''; }
}
