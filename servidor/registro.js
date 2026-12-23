// Diário do servidor: registros/servidor.log (o que o servidor fez) e registros/erros.log (falhas que a página mandou). Cada um gira ao encher.
import fs from 'node:fs'; import path from 'node:path';

export class Registro {
  constructor(pasta, { maximo = 512 * 1024, guardar = 3 } = {}) { Object.assign(this, { pasta, maximo, guardar }); this.ultimo = {}; this.recentes = []; }
  arquivo(nome) { return path.join(this.pasta, `${nome}.log`); }
  /** Texto de fora não pode fingir ser outra linha do diário: tira controles e recua as quebras. */
  static limpar(texto, maximo = 8000) { return String(texto).slice(0, maximo).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u2028\u2029]/g, ' ').trimEnd().replace(/\n/g, '\n    '); }
  escrever(nome, tipo, texto) {
    const limpo = Registro.limpar(texto), u = this.ultimo[nome], agora = Date.now();
    if (u && u.tipo === tipo && u.limpo === limpo && agora - u.quando < 60000) { u.vezes++; return; }
    this.#soltarRepetidas(nome); this.ultimo[nome] = { tipo, limpo, quando: agora, vezes: 0 }; this.#por(nome, `${new Date(agora).toISOString()} [${tipo}] ${limpo}\n`);
  }
  #soltarRepetidas(nome) { const u = this.ultimo[nome]; if (u?.vezes) this.#por(nome, `${new Date().toISOString()} [${u.tipo}] a linha acima se repetiu mais ${u.vezes} vez(es)\n`); this.ultimo[nome] = null; }
  #por(nome, linha) { try { fs.mkdirSync(this.pasta, { recursive: true }); this.#girar(nome, Buffer.byteLength(linha)); fs.appendFileSync(this.arquivo(nome), linha); } catch (e) { console.error('Não consegui escrever no diário:', e.message); } }
  /** erros.log → erros.1.log → erros.2.log ... */
  #girar(nome, chegando) {
    let tam = 0; try { tam = fs.statSync(this.arquivo(nome)).size; } catch { return; } if (tam + chegando <= this.maximo) return;
    const n = (i) => (i ? path.join(this.pasta, `${nome}.${i}.log`) : this.arquivo(nome)); fs.rmSync(n(this.guardar - 1), { force: true }); for (let i = this.guardar - 2; i >= 0; i--) if (fs.existsSync(n(i))) fs.renameSync(n(i), n(i + 1));
  }
  /** Últimas linhas, para o painel de depuração. */
  fim(nome, linhas = 80) { try { const arq = this.arquivo(nome), { size } = fs.statSync(arq), n = Math.min(size, 64 * 1024), b = Buffer.alloc(n), f = fs.openSync(arq, 'r'); try { fs.readSync(f, b, 0, n, size - n); } finally { fs.closeSync(f); } return b.toString('utf8').split('\n').slice(n < size ? 1 : 0).filter(Boolean).slice(-linhas); } catch { return []; } }
  fechar() { for (const nome of Object.keys(this.ultimo)) this.#soltarRepetidas(nome); }
}
/** Deixa passar no máximo n pedidos por janela de tempo. */
export function torneira(n, ms) { let inicio = 0, usados = 0; return () => { const a = Date.now(); if (a - inicio > ms) { inicio = a; usados = 0; } return ++usados <= n; }; }
