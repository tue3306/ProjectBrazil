// Um jogo de mentira, minúsculo e inteiro ligado, para provar o próprio fiscal: limpo não pode acusar nada; com um defeito plantado tem de achar o defeito.
// As listas vêm do prompt mestre (seções 6, 7, 11 e 13), escritas aqui à mão de propósito, sem copiar as do fiscal.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const j = (o) => `${JSON.stringify(o, null, 1)}\n`; const tabela = (nomes, fn) => Object.fromEntries(nomes.map((n) => [n, fn(n)]));
const PROFISSOES = ['pedreiro', 'tecnica_enfermagem', 'motoboy', 'eletricista', 'merendeira', 'agricultora', 'mecanico', 'servidor_publico', 'gari', 'vigilante', 'professora', 'desempregado'];
const TRACOS = ['sono_leve', 'sono_pesado', 'ronca', 'insone', 'estomago_de_avestruz', 'alergico_a_picada', 'enxerga_mal', 'ouvido_bom', 'medo_de_altura', 'mao_boa_para_planta', 'calmo', 'ansioso', 'forte', 'asmatico', 'destrambelhado'];
const HABILIDADES = ['furtividade', 'pontaria', 'primeiros_socorros', 'cozinha', 'conservacao', 'agricultura', 'pesca', 'carpintaria', 'alvenaria', 'eletrica', 'hidraulica', 'mecanica', 'costura', 'eletronica', 'escalada', 'corrida', 'lideranca'];
const DOENCAS = ['dengue', 'leptospirose', 'diarreia', 'tetano', 'gripe', 'pneumonia', 'picada_cobra', 'picada_escorpiao', 'picada_aranha', 'insolacao'];
const FERIMENTOS = ['arranhao', 'corte', 'perfuracao', 'mordida', 'queimadura', 'contusao', 'entorse', 'fratura', 'bolha', 'corpo_estranho'];
const GRUPOS = ['associacao_da_alvorada', 'turno_da_noite', 'comboio', 'condominio_lago_sereno', 'povo_da_vereda', 'reparticao'];
const CULTIVOS = ['mandioca', 'milho', 'feijao', 'abobora', 'couve', 'tomate', 'banana', 'cana', 'ervas'];
const PRATOS = ['arroz_e_feijao', 'cuscuz', 'tapioca', 'farofa', 'moqueca', 'galinhada', 'feijoada', 'canjica', 'pao_de_queijo', 'caldo_de_mandioca', 'cafe_coado'];
const SONS = ['agachado', 'caminhar', 'correr', 'vidro', 'gerador', 'arrombar', 'alarme', 'tiro', 'rojao', 'porta', 'mastigar'];
const lista = (l) => `[${l.map((x) => `'${x}'`).join(', ')}]`; const fala = (id) => id.replaceAll('_', ' ');
const ARQUIVOS = ['itens', 'receitas', 'loot', 'moveis', 'construcoes', 'cultivos', 'profissoes', 'tracos', 'habilidades', 'doencas', 'ferimentos', 'grupos', 'veiculos', 'animais', 'sons', 'predios', 'opcoes', 'regioes'];

const ITENS = {
  arroz: { nome: 'item.arroz', peso_kg: 1, etiquetas: ['comida', 'seco'], kcal: 3500, loot: { cozinha: 5 } }, faca: { nome: 'item.faca', peso_kg: 0.2, etiquetas: ['lamina'], loot: { cozinha: 2 } },
  tabua: { nome: 'item.tabua', peso_kg: 2, etiquetas: ['madeira'], loot: { oficina: 4 } }, martelo: { nome: 'item.martelo', peso_kg: 0.8, etiquetas: ['martela'], loot: { oficina: 1 } },
  livro_cozinha: { nome: 'item.livro_cozinha', peso_kg: 0.4, etiquetas: ['papel'], ensina: 'cozinha', loot: { cozinha: 1 } }, marmita: { nome: 'item.marmita', peso_kg: 0.5, etiquetas: ['comida'], kcal: 700, deixa: 'pote' }, pote: { nome: 'item.pote', peso_kg: 0.1, etiquetas: ['guarda'], cabe_l: 1 },
};
const arquivos = {
  'docs/CONTRATO.md': `# Contrato do jogo de mentira
## 4. Eventos
| nome | dados |
|---|---|
| minuto | nada |
| porta:abriu/fechou | obj |
## 6. Comandos
- corpo: \`Comer {item}\`
- casa: \`AbrirPorta {obj}\`, \`FecharPorta {obj}\`
## 9. Listas fixas
- **Tipos de prédio** (do mapa, limpa a suja): casa, hospital. Só estes.
- **Veículos**: carro, moto.
- **Animais**: galinha, vaca.
- **Sons** (alcance em metros): porta, mastigar.
- **Opções de partida**: fome, sede.
## 10. Leituras
- \`sim.corpo.niveis()\` lista do corpo para a tela
`,
  'jogo/index.html': '<!doctype html>\n<html lang="pt-BR">\n<link rel="stylesheet" href="/estilo.css">\n<script type="module" src="/app.js"></script>\n</html>\n',
  'jogo/estilo.css': 'body { margin: 0; }\n',
  'jogo/app.js': `import { carregarDados } from './core/dados.js'; import { carregarTextos } from './core/texto.js';
import { Simulacao } from './sim/simulacao.js'; import { Tela } from './ui/tela.js'; import { Audio } from './audio/audio.js'; import { Cena } from './render/cena.js'; import { gerarSetor } from './world/geracao/bairro.js';
const ler = async (c) => (await fetch(\`/\${c}\`)).text();
const dados = await carregarDados(ler); await carregarTextos(ler);
const sim = new Simulacao({ dados, opcoes: {}, gerador: { agora: gerarSetor } }); await sim.comecar({});
new Tela(sim).ligar(); new Audio(sim).ligar(); new Cena(sim).ligar();
`,
  'jogo/core/arquivos.js': `export const ARQUIVOS = ${lista(ARQUIVOS)};\n`,
  'jogo/core/dados.js': `import { ARQUIVOS } from './arquivos.js';
export async function carregarDados(ler) { const d = {}; for (const n of ARQUIVOS) d[n] = JSON.parse(await ler(\`data/\${n}.json\`)); return d; }
`,
  'jogo/core/texto.js': `const mapa = new Map(); export const faltando = new Set();
export async function carregarTextos(ler) { for (const [k, v] of Object.entries(JSON.parse(await ler('locale/pt_BR/tudo.json')))) mapa.set(k, v); }
export function t(chave, valores = {}) { const s = mapa.get(chave); if (s === undefined) { faltando.add(chave); return chave; } return s.replace(/\\{(\\w+)\\}/g, (_, n) => valores[n] ?? n); }
`,
  'jogo/core/eventos.js': `export class Eventos {
  constructor() { this.lista = new Map(); this.contagem = {}; }
  em(nome, fn) { if (!this.lista.has(nome)) this.lista.set(nome, []); this.lista.get(nome).push(fn); }
  emitir(nome, dado) { this.contagem[nome] = (this.contagem[nome] || 0) + 1; for (const f of this.lista.get(nome) || []) f(dado); }
}
`,
  'jogo/core/comandos.js': `export class Comandos {
  constructor(sim) { this.sim = sim; this.lista = new Map(); }
  registrar(nome, def) { this.lista.set(nome, def); }
  motivo(nome, args) { return this.lista.get(nome).pode(this.sim, args); }
  executar(nome, args) { const m = this.motivo(nome, args); if (!m) this.lista.get(nome).executar(this.sim, args); return m; }
}
`,
  'jogo/sim/simulacao.js': `import { Eventos } from '../core/eventos.js'; import { Comandos } from '../core/comandos.js';
import { Corpo } from './corpo.js'; import { Saude } from './saude.js'; import { Pessoa } from './pessoa.js'; import { Casa } from './casa.js'; import { Som } from './som.js'; import { Itens } from './itens.js';
export class Simulacao {
  constructor({ dados, opcoes, gerador }) {
    this.dados = dados; this.opcoes = opcoes; this.gerador = gerador; this.eventos = new Eventos(); this.comandos = new Comandos(this); this.interacoes = { fontes: [] }; this.falhas = []; this.tempo = 0; this.objetos = new Set();
    this.jogador = { x: 0, z: 0, k: 0, vivo: true }; this.mundo = { por: (o) => { this.objetos.add(o); return o; }, tirar: (o) => this.objetos.delete(o) };
    this.nomes = ['som', 'itens', 'habilidades', 'corpo', 'saude', 'casa']; this.som = new Som(this); this.itens = new Itens(this); this.habilidades = new Pessoa(this); this.corpo = new Corpo(this); this.saude = new Saude(this); this.casa = new Casa(this); for (const n of this.nomes) this[n].iniciar();
  }
  async comecar({ lugar }) { this.setor = this.gerador.agora(lugar?.sx ?? 0, lugar?.sz ?? 0); }
  passo(dt) { const antes = Math.floor(this.tempo / 60); this.tempo += dt; if (Math.floor(this.tempo / 60) !== antes) this.eventos.emitir('minuto'); }
}
`,
  'jogo/sim/som.js': `export class Som {
  constructor(sim) { this.sim = sim; this.ultimo = null; }
  iniciar() { this.ultimo = null; }
  emitir(som) { this.ultimo = { ...som, alcance: this.sim.dados.sons[som.tipo].alcance }; }
}
`,
  'jogo/sim/itens.js': `import { t } from '../core/texto.js';
export class Itens {
  constructor(sim) { this.sim = sim; this.n = 0; }
  iniciar() { this.sim.interacoes.fontes.push((sim, alvo) => (alvo.tipo === 'item' && sim.dados.itens[alvo.item.tipo].kcal ? [{ texto: t('item.comer'), comando: 'Comer', args: { item: alvo.item } }] : [])); }
  criar(tipo) { return { id: \`i\${++this.n}\`, tipo, cabe: this.sim.dados.itens[tipo].cabe_l || 0 }; }
}
`,
  'jogo/sim/corpo.js': `import { t } from '../core/texto.js';
export class Corpo {
  constructor(sim) { this.sim = sim; this.fome = 0; this.sede = 0; }
  iniciar() {
    const { sim } = this; sim.eventos.em('minuto', () => { this.fome += 0.01 * (sim.opcoes.fome ?? 1); this.sede += 0.01 * (sim.opcoes.sede ?? 1); });
    sim.comandos.registrar('Comer', { pode: (s, { item }) => (item ? null : t('corpo.sem_comida')), executar: (s, { item }) => { this.fome -= s.dados.itens[item.tipo].kcal / 1000; s.som.emitir({ tipo: 'mastigar' }); s.habilidades.usar('cozinha', 1); } });
  }
  niveis() { return [{ texto: t(this.fome > 1 ? 'corpo.fome' : 'corpo.bem'), nivel: this.fome }]; }
}
`,
  'jogo/sim/saude.js': `const DOENCAS = ${lista(DOENCAS)}; const FERIDAS = ${lista(FERIMENTOS)};
export class Saude {
  constructor(sim) { this.sim = sim; this.tem = []; this.feridas = []; }
  iniciar() { this.sim.eventos.em('minuto', () => { if (this.sim.corpo.fome > 5) for (const d of DOENCAS) this.adoecer(d); }); }
  adoecer(id) { if (this.sim.habilidades.efeito('imunidade') < 1) this.tem.push(this.sim.dados.doencas[id]); }
  ferir(n) { this.feridas.push(FERIDAS[n]); }
}
`,
  'jogo/sim/pessoa.js': `export class Pessoa {
  constructor(sim) { this.sim = sim; this.xp = {}; }
  iniciar() { this.xp = {}; }
  nivel(id) { return Math.floor(this.xp[id] || 0); }
  usar(id, n) { this.xp[id] = (this.xp[id] || 0) + n * (1 + this.efeito('aprende')); }
  efeito(nome) { const j = this.sim.jogador; return this.sim.dados.tracos[j.traco]?.efeitos[nome] || this.sim.dados.profissoes[j.profissao]?.efeitos[nome] || 0; }
}
`,
  'jogo/sim/casa.js': `import { t } from '../core/texto.js';
const TREINO = ${lista(HABILIDADES)};
export class Casa {
  constructor(sim) { this.sim = sim; this.obras = 0; }
  iniciar() {
    const { sim } = this; const mexer = (nome, abre) => sim.comandos.registrar(nome, { pode: (s, { obj }) => (!!obj.aberta === abre ? t('casa.ja_esta') : null), executar: (s, { obj }) => { obj.aberta = abre; s.som.emitir({ tipo: 'porta' }); s.eventos.emitir(abre ? 'porta:abriu' : 'porta:fechou', { obj }); } });
    mexer('AbrirPorta', true); mexer('FecharPorta', false);
    sim.interacoes.fontes.push((s, alvo) => (alvo.tipo === 'objeto' && alvo.obj.tipo === 'porta' ? [{ texto: t(alvo.obj.aberta ? 'casa.fechar' : 'casa.abrir'), comando: alvo.obj.aberta ? 'FecharPorta' : 'AbrirPorta', args: { obj: alvo.obj } }] : []));
  }
  treinar(forca) { for (const h of TREINO) if (this.sim.habilidades.nivel(h) < 10) this.sim.habilidades.usar(h, forca * (1 + this.sim.habilidades.efeito('forca'))); }
  ensinar(item) { const h = this.sim.dados.itens[item.tipo].ensina; if (h) this.sim.habilidades.usar(h, 2); }
}
`,
  'jogo/ui/tela.js': `import { t } from '../core/texto.js';
export class Tela {
  constructor(sim) { this.sim = sim; }
  ligar() { for (const e of ['porta:abriu', 'porta:fechou']) this.sim.eventos.em(e, () => this.desenhar()); this.desenhar(); }
  desenhar() { document.body.replaceChildren(...this.sim.corpo.niveis().map((n) => this.linha(n.texto)), this.linha(t('tela.titulo'))); }
  linha(texto) { const e = document.createElement('p'); e.textContent = texto; return e; }
  escolher(opcao) { const m = this.sim.comandos.executar(opcao.comando, opcao.args); if (m) this.linha(m); }
}
`,
  'jogo/audio/audio.js': `const RECEITAS = { porta: (f) => f * 80, mastigar: (f) => f * 300 };
export class Audio { constructor(sim) { this.sim = sim; } ligar() { for (const e of ['porta:abriu', 'porta:fechou']) this.sim.eventos.em(e, () => this.tocar(this.sim.som.ultimo)); } tocar(som) { return RECEITAS[som.tipo](som.alcance); } }
`,
  'jogo/render/cena.js': `import { MODELOS } from './modelos/casa.js'; import { CARROS, BICHOS } from './coisas.js';
export class Cena { constructor(sim) { this.sim = sim; this.pecas = []; } ligar() { for (const o of this.sim.objetos) this.pecas.push(MODELOS[o.tipo](o.v)); for (const v of this.sim.veiculos || []) this.pecas.push(CARROS[v.modelo]()); for (const b of this.sim.bichos || []) this.pecas.push(BICHOS[b.especie]()); } }
`,
  'jogo/render/coisas.js': `const caixa = (a, b, c) => [a, b, c];
export const CARROS = { carro: () => caixa(4, 1.5, 1.8), moto: () => caixa(2, 1, 0.8) };
export const BICHOS = { galinha: () => caixa(0.3, 0.4, 0.3), vaca: () => caixa(2, 1.5, 0.8) };
`,
  'jogo/render/modelos/casa.js': 'export const MODELOS = {\n  porta: () => [{ tam: [1, 2.1, 0.1] }],\n  armario: () => [{ tam: [1, 1.8, 0.5] }],\n};\n',
  'jogo/world/geracao/patio.js': `export const PATIO = { sx: 0, sz: 0 };
export function gerarPatio(ctx, sx, sz) { return { sx, sz, objetos: [{ tipo: 'armario', x: 1, z: 1 }] }; }
`,
  'jogo/world/geracao/bairro.js': `import { gerarPatio } from './patio.js';
const RUA = [['casa', 9, 12], ['hospital', 48, 44]];
export function gerarSetor(sx, sz) { const s = gerarPatio({}, sx, sz); s.predios = RUA.map(([tipo, w, d]) => ({ tipo, w, d })); return s; }
`,
  'jogo/data/itens.json': j(ITENS),
  'jogo/data/receitas.json': j(tabela(PRATOS, (n) => ({ nome: `prato.${n}`, habilidade: 'cozinha', papeis: [{ papel: 'base', aceita: ['arroz*0.2kg'] }], ferramentas: ['#lamina|faca'], resultado: 'marmita', ...(n === 'moqueca' ? { aprende: { livro: 'cozinha' } } : {}) }))),
  'jogo/data/construcoes.json': j({ porta_nova: { nome: 'obra.porta', movel: 'porta', habilidade: 'carpintaria', etapas: [{ usa: { tabua: 3 }, ferramentas: ['martela'], minutos: 20 }] } }),
  'jogo/data/loot.json': j({ armario: { rolos: 3, fontes: { cozinha: 3, oficina: 1 } } }),
  'jogo/data/moveis.json': j({ porta: { nome: 'movel.porta', tam: [1, 1], marcas: ['porta'] }, armario: { nome: 'movel.armario', tam: [1, 1], recipiente: { vol: 80, loot: 'armario' } } }),
  'jogo/data/cultivos.json': j(tabela(CULTIVOS, (n) => ({ nome: `planta.${n}`, colhe: { arroz: [1, 3] } }))),
  'jogo/data/profissoes.json': j(tabela(PROFISSOES, (n) => ({ nome: `prof.${n}`, efeitos: { forca: 0.1 } }))),
  'jogo/data/tracos.json': j(tabela(TRACOS, (n) => ({ nome: `traco.${n}`, custo: 1, efeitos: { aprende: 0.1, imunidade: 0.2 } }))),
  'jogo/data/habilidades.json': j(tabela(HABILIDADES, (n) => ({ nome: `hab.${n}` }))), 'jogo/data/doencas.json': j(tabela(DOENCAS, (n) => ({ nome: `doenca.${n}` }))), 'jogo/data/ferimentos.json': j(tabela(FERIMENTOS, (n) => ({ nome: `ferida.${n}` }))), 'jogo/data/grupos.json': j(tabela(GRUPOS, (n) => ({ nome: `grupo.${n}` }))),
  'jogo/data/veiculos.json': j({ carro: { nome: 'carro.carro' }, moto: { nome: 'carro.moto' } }), 'jogo/data/animais.json': j({ galinha: { nome: 'bicho.galinha' }, vaca: { nome: 'bicho.vaca' } }),
  'jogo/data/sons.json': j(tabela(SONS, (n) => ({ nome: `som.${n}`, alcance: 10 }))), 'jogo/data/predios.json': j({ casa: { nome: 'predio.casa' }, hospital: { nome: 'predio.hospital' } }), 'jogo/data/regioes.json': j({ inicios: ['casa'] }),
  'jogo/data/opcoes.json': j({ padrao: 'vida_dura', tabela: { fome: { nome: 'opcao.fome', padrao: 1 }, sede: { nome: 'opcao.sede', padrao: 1 } }, predefinicoes: tabela(['primeira_viagem', 'vida_dura', 'sem_choro', 'construcao'], (n) => ({ nome: `predef.${n}`, opcoes: { fome: 1, sede: 1 } })) }),
  'jogo/locale/pt_BR/tudo.json': j({
    'tela.titulo': 'Caderno', 'corpo.sem_comida': 'Não tenho o que comer.', 'corpo.fome': 'Minha barriga ronca.', 'corpo.bem': 'Estou bem.', 'item.comer': 'Comer', 'casa.ja_esta': 'Já está assim.', 'casa.abrir': 'Abrir', 'casa.fechar': 'Fechar', 'obra.porta': 'Porta de tábua', 'movel.porta': 'Porta', 'movel.armario': 'Armário', 'opcao.fome': 'Fome', 'opcao.sede': 'Sede', 'predio.casa': 'Casa', 'predio.hospital': 'Hospital', 'carro.carro': 'Carro', 'carro.moto': 'Moto', 'bicho.galinha': 'Galinha', 'bicho.vaca': 'Vaca',
    ...Object.fromEntries([['prato', PRATOS], ['planta', CULTIVOS], ['prof', PROFISSOES], ['traco', TRACOS], ['hab', HABILIDADES], ['doenca', DOENCAS], ['ferida', FERIMENTOS], ['grupo', GRUPOS], ['som', SONS], ['item', Object.keys(ITENS)], ['predef', ['primeira_viagem', 'vida_dura', 'sem_choro', 'construcao']]].flatMap(([p, l]) => l.map((n) => [`${p}.${n}`, fala(n)]))),
  }),
};
/** Grava o jogo de mentira numa pasta nova. mudancas: { caminho: texto novo | (texto) => texto | null para apagar }. Devolve { raiz, linha(caminho, trecho), apagar() }. */
export function montar(mudancas = {}) {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'fiscal-')); const tudo = { ...arquivos };
  for (const [c, m] of Object.entries(mudancas)) { if (m === null) { delete tudo[c]; continue; } const novo = typeof m === 'function' ? m(tudo[c]) : m; if (novo === tudo[c]) throw new Error(`O defeito plantado em ${c} não mudou nada: a prova está errada`); tudo[c] = novo; }
  for (const [c, s] of Object.entries(tudo)) { fs.mkdirSync(path.dirname(path.join(raiz, c)), { recursive: true }); fs.writeFileSync(path.join(raiz, c), s); }
  return { raiz, linha: (c, trecho) => { const i = (tudo[c] || '').split('\n').findIndex((s) => s.includes(trecho)); if (i < 0) throw new Error(`"${trecho}" não está em ${c}: a prova está errada`); return i + 1; }, apagar: () => fs.rmSync(raiz, { recursive: true, force: true }) };
}
/** Muda um dado JSON do jogo de mentira. */
export const dado = (fn) => (s) => { const o = JSON.parse(s); fn(o); return j(o); };
