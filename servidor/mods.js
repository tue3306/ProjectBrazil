// Mods são pastas com dados, nunca com programa: mods/<nome>/mod.json, data/<arquivo>.json e locale/<idioma>.json.
// Aqui só se lê e se confere a forma. Quem junta com o jogo e confere os ids é jogo/core/mods.js.
import fs from 'node:fs/promises'; import path from 'node:path';
import { gravar, lerSeHouver } from './disco.js'; import { ARQUIVOS } from '../jogo/core/arquivos.js'; import { ErroDePedido } from './seguranca.js'; import { examinar, simples, idValido } from './conferir.js';
const MAXIMO = { arquivo: 2 * 1024 * 1024, mod: 8 * 1024 * 1024, mods: 60 }, IDIOMAS = ['pt_BR', 'en'];
const ACEITOS = [...ARQUIVOS.map((n) => `data/${n}.json`), ...IDIOMAS.map((i) => `locale/${i}.json`)];
const PROGRAMA = /\.(js|mjs|cjs|ts|wasm|html?|svg|css|exe|dll|bat|cmd|ps1|vbs|sh|py|lua|jar|node)$/i;
const curto = (v, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, ' ').slice(0, n) : '');

export class Mods {
  constructor(pasta) { this.pasta = pasta; }
  async #ler(id, arquivo) {
    const arq = path.join(this.pasta, id, arquivo), st = await fs.lstat(arq).catch(() => null); if (!st) return null; if (!st.isFile()) throw new Error(`${arquivo} não é um arquivo comum`); if (st.size > MAXIMO.arquivo) throw new Error(`${arquivo} passa de 2 MB`);
    const real = await fs.realpath(arq), base = await fs.realpath(this.pasta); if (!real.startsWith(base + path.sep)) throw new Error(`${arquivo} aponta para fora da pasta de mods`);
    let d; try { d = JSON.parse((await fs.readFile(arq, 'utf8')).replace(/^\uFEFF/, '')); } catch (e) { throw new Error(`${arquivo} não é um JSON válido (${e.message})`); } const p = examinar(d, { fundo: 24, texto: 20000, nos: 500000 }); if (p) throw new Error(`${arquivo} foi recusado: ${p}`); if (!simples(d)) throw new Error(`${arquivo} precisa ser um objeto { }`); return { d, tam: st.size };
  }
  /** Mod só traz dados. Achou programa em qualquer canto da pasta, o mod inteiro fica de fora. */
  async #semPrograma(id) { const fila = ['']; let n = 0; while (fila.length) { const d = fila.shift(); for (const a of await fs.readdir(path.join(this.pasta, id, d), { withFileTypes: true })) { if (++n > 2000) throw new Error('tem arquivos demais'); const c = d ? `${d}/${a.name}` : a.name; if (a.isDirectory()) fila.push(c); else if (PROGRAMA.test(a.name)) throw new Error(`traz programa (${c}); nesta versão só entram dados, e script de terceiros fica fora`); } } }
  async #escolhas() { const t = await lerSeHouver(path.join(this.pasta, 'escolhas.json')); try { const d = JSON.parse(t); return simples(d) ? d : {}; } catch { return {}; } }
  async #ficha(id) {
    await this.#semPrograma(id);
    const f = await this.#ler(id, 'mod.json'); if (!f) throw new Error('falta o mod.json'); const d = f.d; if (!curto(d.nome, 80)) throw new Error('mod.json precisa de "nome"');
    return { id, nome: curto(d.nome, 80), autor: curto(d.autor, 80), versao: curto(String(d.versao ?? '1'), 20), descricao: curto(d.descricao, 600), ...this.#vale(d, (await this.#escolhas())[id]) };
  }
  /** O que o jogador escolheu na tela vence o que veio escrito no mod. */
  #vale(d, e) { return { ordem: Number.isFinite(e?.ordem) ? e.ordem : Number.isFinite(d.ordem) ? d.ordem : 100, ligado: typeof e?.ligado === 'boolean' ? e.ligado : d.ligado !== false }; }
  /** Liga, desliga ou muda a ordem. Guarda em mods/escolhas.json, sem mexer nos arquivos do mod. Vale da próxima vez que o jogo abrir. */
  async escolher(id, { ligado, ordem } = {}) {
    if (!idValido(id)) throw new ErroDePedido(400, 'Nome de mod inválido.'); if (!(await fs.stat(path.join(this.pasta, id)).catch(() => null))?.isDirectory()) throw new ErroDePedido(404, 'Este mod não está na pasta mods/.'); if (ligado !== undefined && typeof ligado !== 'boolean') throw new ErroDePedido(400, 'ligado precisa ser verdadeiro ou falso.'); if (ordem !== undefined && !(Number.isInteger(ordem) && ordem >= 0 && ordem <= 9999)) throw new ErroDePedido(400, 'ordem precisa ser um número inteiro de 0 a 9999.');
    this.fila = (this.fila || Promise.resolve()).catch(() => {}).then(async () => { const t = await this.#escolhas(); t[id] = { ...(simples(t[id]) ? t[id] : {}), ...(ligado === undefined ? {} : { ligado }), ...(ordem === undefined ? {} : { ordem }) }; await gravar(path.join(this.pasta, 'escolhas.json'), JSON.stringify(t, null, 1)); }); await this.fila; return this.listar();
  }
  /** [{ id, nome, autor, versao, descricao, ordem, ligado, arquivos, problema? }] na ordem em que entram: ordem do mod.json, depois o nome da pasta. */
  async listar() {
    const pastas = (await fs.readdir(this.pasta, { withFileTypes: true }).catch(() => [])).filter((a) => a.isDirectory() && !a.name.startsWith('.')).map((a) => a.name).sort().slice(0, MAXIMO.mods); const lista = [];
    for (const id of pastas) {
      if (!idValido(id)) { lista.push({ id, nome: id, autor: '', versao: '', descricao: '', ordem: 1e9, ligado: false, arquivos: [], problema: 'O nome da pasta só pode ter letras minúsculas sem acento, números, _ e -.' }); continue; }
      try { const f = await this.#ficha(id), arquivos = []; for (const a of ACEITOS) if ((await fs.lstat(path.join(this.pasta, id, a)).catch(() => null))?.isFile()) arquivos.push(a); lista.push({ ...f, arquivos }); } catch (e) { lista.push({ id, nome: id, autor: '', versao: '', descricao: '', ordem: 1e9, ligado: false, arquivos: [], problema: e.message }); }
    }
    return lista.sort((a, b) => a.ordem - b.ordem || (a.id < b.id ? -1 : 1));
  }
  /** { id, nome, versao, ..., arquivos: { 'data/itens.json': {...} } } */
  async abrir(id) {
    if (!idValido(id)) throw new ErroDePedido(400, 'Nome de mod inválido.'); if (!(await fs.stat(path.join(this.pasta, id)).catch(() => null))?.isDirectory()) throw new ErroDePedido(404, 'Este mod não está na pasta mods/.');
    try { const f = await this.#ficha(id), arquivos = {}; let total = 0; for (const a of ACEITOS) { const r = await this.#ler(id, a); if (!r) continue; if ((total += r.tam) > MAXIMO.mod) throw new Error('o mod passa de 8 MB'); arquivos[a] = r.d; } return { ...f, arquivos }; } catch (e) { throw e instanceof ErroDePedido ? e : new ErroDePedido(422, `O mod "${id}" não entrou: ${e.message}.`); }
  }
}
