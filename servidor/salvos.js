// Guarda os mundos em salvos/<id>/. Nada é escrito por cima: cada peça tem o resumo do conteúdo no nome, e o que vale é o índice.
//   atual.json      índice do último salvamento: cabeçalho e a lista das peças com tamanho e resumo
//   anterior.json   índice do salvamento de antes (a cópia de segurança)
//   dados/          peças do atual: estado-<resumo>.json e b_<bx>_<bz>-<resumo>.json, uma por bloco alterado do mapa
//   copia/          peças do anterior, em arquivos próprios: um estrago em dados/ não leva a cópia junto
// Faltou luz no meio? O índice velho ainda aponta para peças inteiras. Peça estragada que não mudou é refeita a partir da cópia, sem perda.
import fs from 'node:fs/promises'; import path from 'node:path';
import { VERSAO, MIGRACOES, migrar } from '../jogo/core/migracoes.js';
import { ErroDePedido } from './seguranca.js'; import { conferirSalvo, idValido, blocoValido, examinar, simples } from './conferir.js';
import { gravar, lerSeHouver, resumir, emLotes, insistir, comTranca } from './disco.js';
const FORMATO = 1, MAXIMO_DE_MUNDOS = 200, NA_LIXEIRA = 8;
const arquivoDe = (nome, r) => `${nome}-${r}.json`;
const resumoDoIndice = (corpo) => resumir(JSON.stringify(corpo));

/** Salvamento inteiro → peças de texto. A hora em que o bloco foi visto muda sempre, então vai no estado e não suja o bloco. */
export function cortar(d) {
  const { cabecalho, blocos = {}, ...estado } = d; const vistos = {}, pecas = new Map();
  for (const chave of Object.keys(blocos).sort()) { const { visto, ...b } = blocos[chave]; if (visto !== undefined) vistos[chave] = visto; if (!Object.keys(b.objetos || {}).length && !Object.keys(b.celulas || {}).length && Object.keys(b).every((k) => k === 'objetos' || k === 'celulas')) { vistos[chave] ??= -1; continue; } pecas.set(`b_${chave}`, JSON.stringify(b)); }
  pecas.set('estado', JSON.stringify({ ...estado, vistos })); return { cabecalho, pecas };
}
export function juntar(cabecalho, pecas) {
  const { vistos = {}, ...estado } = JSON.parse(pecas.get('estado')); const blocos = {};
  for (const chave of new Set([...Object.keys(simples(vistos) ? vistos : {}), ...[...pecas.keys()].filter((n) => n !== 'estado').map((n) => n.slice(2))])) { if (!blocoValido(chave)) continue; const texto = pecas.get(`b_${chave}`); const visto = vistos[chave]; blocos[chave] = { ...(visto === undefined || visto === -1 ? {} : { visto }), ...(texto ? JSON.parse(texto) : { objetos: {}, celulas: {} }) }; }
  return { cabecalho, ...estado, blocos };
}

export class Salvos {
  /** passos e versao só mudam nos testes de migração. */
  constructor(pasta, { versao = VERSAO, passos = MIGRACOES, anotar = () => {} } = {}) { Object.assign(this, { pasta, versao, passos, anotar }); this.filas = new Map(); this.conferidos = new Map(); }
  #lugar(id, ...resto) { if (!idValido(id)) throw new ErroDePedido(400, 'Nome de salvamento inválido.'); return path.join(this.pasta, id, ...resto); }
  /** Um pedido por mundo de cada vez, na ordem de chegada. */
  #fila(id, fn) { this.#lugar(id); const antes = this.filas.get(id) || Promise.resolve(); const p = antes.then(fn, fn); const fim = p.catch(() => {}).then(() => { if (this.filas.get(id) === fim) this.filas.delete(id); }); this.filas.set(id, fim); return p; }
  /** Espera o que está no meio (usado ao desligar). */
  async sossegar() { while (this.filas.size) await Promise.all(this.filas.values()); }

  // ---- leitura ------------------------------------------------------------------------------------------------
  /** Índice conferido, ou null se não existe ou está estragado. */
  async #indice(id, qual) {
    const texto = await lerSeHouver(this.#lugar(id, `${qual}.json`)); if (texto === null) return null;
    try { const i = JSON.parse(texto), c = i.corpo; if (i.formato !== FORMATO || i.resumo !== resumoDoIndice(c) || examinar(c, { fundo: 12, texto: 4000 }) || !simples(c.cabecalho) || !simples(c.pecas) || !c.pecas.estado) return null; for (const [nome, p] of Object.entries(c.pecas)) if (!(nome === 'estado' || (nome.startsWith('b_') && blocoValido(nome.slice(2)))) || !/^[0-9a-f]{24}$/.test(p?.r) || !Number.isInteger(p.b)) return null; return { ...c, texto }; } catch { return null; }
  }
  async #existe(id) { return !!(await fs.stat(this.#lugar(id)).catch(() => null))?.isDirectory(); }
  /** O arquivo está inteiro? Só relê se mudou desde a última conferência. */
  async #inteiro(arq, r, b) {
    const st = await fs.stat(arq).catch(() => null); if (!st || st.size !== b) return false; const marca = `${st.mtimeMs}:${st.size}`; if (this.conferidos.get(arq) === marca) return true;
    const texto = await lerSeHouver(arq); if (texto === null || resumir(texto) !== r) return false; this.#lembrar(arq, marca); return true;
  }
  #lembrar(arq, marca) { if (this.conferidos.size > 50000) this.conferidos.clear(); this.conferidos.set(arq, marca); }
  async #pecas(id, indice, pastas) {
    const pecas = new Map(); let refeitas = 0;
    const certo = async (pasta, nome, p) => { const t = await lerSeHouver(this.#lugar(id, pasta, arquivoDe(nome, p.r))).catch(() => null); return t !== null && resumir(t) === p.r ? t : null; };
    await emLotes(Object.entries(indice.pecas), 16, async ([nome, p]) => {
      let texto = await certo(pastas[0], nome, p); if (texto === null) { texto = await certo(pastas[1], nome, p); if (texto === null) throw new Error(`a peça "${nome}" está estragada`); refeitas++; await gravar(this.#lugar(id, pastas[0], arquivoDe(nome, p.r)), texto).catch(() => {}); }
      pecas.set(nome, texto);
    });
    if (refeitas) this.anotar('salvos', `${id}: ${refeitas} peça(s) estragada(s) refeita(s) a partir da outra pasta, sem perda`); return pecas;
  }
  /** Devolve o salvamento inteiro, já na versão atual. aviso: frase para o jogador quando foi preciso voltar para a cópia.
      copia: vai direto na cópia de segurança (a página pede quando o último abre aqui mas o jogo não consegue montar o mundo). */
  abrir(id, { copia = false } = {}) {
    return this.#fila(id, async () => {
      if (!(await this.#existe(id))) throw new ErroDePedido(404, 'Este mundo não está mais guardado aqui.'); let motivo = '';
      for (const [qual, pastas] of [['atual', ['dados', 'copia']], ['anterior', ['copia', 'dados']]].slice(copia ? 1 : 0)) {
        const i = await this.#indice(id, qual); if (!i) { motivo ||= `o índice ${qual} falta ou está estragado`; continue; }
        try {
          let d = juntar(i.cabecalho, await this.#pecas(id, i, pastas)); if (d.cabecalho.versao > this.versao) throw new ErroDePedido(409, 'Este salvamento é de uma versão mais nova do jogo. Atualize o jogo para abrir.');
          const p = examinar(d); if (p) throw new Error(p); const velha = d.cabecalho.versao; d = migrar(d, { ate: this.versao, passos: this.passos }); const { dados, descartados } = conferirSalvo(d, { versao: this.versao, examinado: true });
          if (velha !== this.versao) this.anotar('salvos', `${id}: trazido da versão ${velha} para a ${this.versao}`); if (descartados.length) this.anotar('salvos', `${id}: ficou de fora ao abrir: ${descartados.slice(0, 12).join('; ')}`);
          if (qual === 'anterior') { const c = dados.cabecalho; dados.aviso = `O último salvamento deste mundo estava estragado. Voltei para o de antes${c.dia ? `: dia ${c.dia}${c.relogio ? `, ${c.relogio}` : ''}` : ''}.`; this.anotar('salvos', `${id}: voltou para a cópia porque ${motivo}`); }
          return dados;
        } catch (e) { if (e.codigo === 409) throw e; motivo ||= e.message; }
      }
      this.anotar('salvos', `${id}: não abre nem pela cópia (${motivo})`); if (copia) throw new ErroDePedido(404, 'Este mundo não tem cópia de segurança que abra.'); throw new ErroDePedido(422, 'Este mundo está estragado, e a cópia de segurança também. Não dá para abrir.');
    });
  }
  /** [{ id, cabecalho, bytes, estragado?, aviso? }] do mais novo para o mais velho */
  async listar() {
    const nomes = (await fs.readdir(this.pasta, { withFileTypes: true }).catch(() => [])).filter((a) => a.isDirectory() && idValido(a.name)).map((a) => a.name); const lista = [];
    await emLotes(nomes, 8, async (id) => {
      const atual = await this.#indice(id, 'atual'); const i = atual || (await this.#indice(id, 'anterior')); const st = await fs.stat(this.#lugar(id)).catch(() => null); if (!st) return;
      if (!i) { if ((await fs.readdir(this.#lugar(id)).catch(() => [])).some((n) => n.endsWith('.json'))) lista.push({ id, cabecalho: { versao: this.versao, semente: '', nome: '', dia: 0, data: '', relogio: '', vivo: false, quando: st.mtimeMs }, bytes: 0, estragado: true, aviso: 'Este mundo está estragado e não abre.' }); return; }
      const c = i.cabecalho; lista.push({ id, cabecalho: { ...c, quando: Number.isFinite(c.quando) ? c.quando : st.mtimeMs }, bytes: Object.values(i.pecas).reduce((s, p) => s + p.b, 0), ...(atual ? {} : { aviso: 'O último salvamento está estragado. Ao abrir, volta para o de antes.' }) });
    });
    return lista.sort((a, b) => b.cabecalho.quando - a.cabecalho.quando);
  }

  // ---- escrita ------------------------------------------------------------------------------------------------
  /** Devolve { ok, bytes, escritos, iguais }. Se algo der errado no meio, o salvamento de antes continua valendo. */
  guardar(id, entrada) {
    return this.#fila(id, async () => {
      const { dados, descartados } = conferirSalvo(entrada, { versao: this.versao }); if (descartados.length) this.anotar('salvos', `${id}: ficou de fora ao guardar: ${descartados.slice(0, 12).join('; ')}`);
      const { aviso, ...limpo } = dados; if (!(await this.#existe(id)) && (await this.listar()).length >= MAXIMO_DE_MUNDOS) throw new ErroDePedido(507, 'Há mundos demais guardados. Apague algum para guardar este.');
      try {
        for (const p of ['dados', 'copia']) await fs.mkdir(this.#lugar(id, p), { recursive: true });
        return await comTranca(this.#lugar(id, 'tranca'), () => this.#guardar(id, limpo));
      } catch (e) { if (e.code === 'ENOSPC') throw new ErroDePedido(507, 'O disco está cheio. Não consegui guardar; o salvamento anterior continua inteiro.'); throw e; }
    });
  }
  async #guardar(id, d) {
    const { cabecalho, pecas } = cortar(d); await this.#promover(id); const novas = {}; let escritos = 0, iguais = 0, bytes = 0;
    for (const [nome, texto] of pecas) { const b = Buffer.byteLength(texto); novas[nome] = { r: resumir(texto), b }; bytes += b; }
    await emLotes([...pecas], 8, async ([nome, texto]) => { const { r, b } = novas[nome], arq = this.#lugar(id, 'dados', arquivoDe(nome, r)); if (await this.#inteiro(arq, r, b)) { iguais++; return; } await gravar(arq, texto); escritos++; });
    const corpo = JSON.parse(JSON.stringify({ gravadoEm: new Date().toISOString(), cabecalho, pecas: novas })); await gravar(this.#lugar(id, 'atual.json'), JSON.stringify({ formato: FORMATO, resumo: resumoDoIndice(corpo), corpo }));
    await this.#varrer(id, 'dados', corpo.pecas); const a = await this.#indice(id, 'anterior'); await this.#varrer(id, 'copia', a?.pecas || {}); return { ok: true, bytes, escritos, iguais };
  }
  /** O atual vira cópia de segurança, mas só se estiver inteiro: cópia boa nunca é trocada por estrago. */
  async #promover(id) {
    const atual = await this.#indice(id, 'atual'); if (!atual) return;
    try {
      await emLotes(Object.entries(atual.pecas), 8, async ([nome, p]) => { const arq = arquivoDe(nome, p.r), destino = this.#lugar(id, 'copia', arq); if (await this.#inteiro(destino, p.r, p.b)) return; const texto = await lerSeHouver(this.#lugar(id, 'dados', arq)); if (texto === null || resumir(texto) !== p.r) throw Object.assign(new Error(`a peça "${nome}" do atual está estragada`), { estrago: true }); await gravar(destino, texto); });
      await gravar(this.#lugar(id, 'anterior.json'), atual.texto);
    } catch (e) { if (!e.estrago) throw e; this.anotar('salvos', `${id}: cópia de segurança mantida como estava, porque ${e.message}`); }
  }
  /** Joga fora peça que nenhum índice usa mais e sobra de gravação interrompida. */
  async #varrer(id, pasta, pecas) { const usadas = new Set(Object.entries(pecas).map(([n, p]) => arquivoDe(n, p.r))); for (const nome of await fs.readdir(this.#lugar(id, pasta)).catch(() => [])) if (!usadas.has(nome)) { const arq = this.#lugar(id, pasta, nome); this.conferidos.delete(arq); await fs.rm(arq, { force: true }).catch(() => {}); } }

  /** Apagar manda para salvos/.lixeira, que guarda os últimos apagados. Dá para trazer de volta movendo a pasta. */
  apagar(id) {
    return this.#fila(id, async () => {
      if (!(await this.#existe(id))) throw new ErroDePedido(404, 'Este mundo já não está mais guardado aqui.'); const lixeira = path.join(this.pasta, '.lixeira'); await fs.mkdir(lixeira, { recursive: true });
      await insistir(() => fs.rename(this.#lugar(id), path.join(lixeira, `${Date.now()}.${id}`)), 12); const velhos = (await fs.readdir(lixeira)).filter((n) => /^\d+\./.test(n)).sort().slice(0, -NA_LIXEIRA); for (const n of velhos) await fs.rm(path.join(lixeira, n), { recursive: true, force: true }).catch(() => {}); return { ok: true };
    });
  }
}
