// Filma o jogo quadro a quadro, com o relógio parado entre um quadro e outro: sai liso em qualquer máquina, com o som do próprio jogo no tempo certo.
//   import { estudio } from '../tools/filmar.js'
//   const e = await estudio({ porta: 4940, pasta: 'trailer/tomadas' }); await e.jogar({ x, z, hora: 20 }); await e.tomada('favela', { segundos: 4, antes: fn, quadro: fn, args }); await e.fechar();
// antes e quadro são funções que rodam dentro da página: antes(F, args) e quadro(F, i, t, args). F = window.filme (ver NA_PAGINA): F.foco = { x, y, z } leva a câmera, F.metros o zoom, F.tela mostra o painel do jogo.
import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { abrir } from './foto.js';

/** Vai para a página antes de tudo: um relógio que só anda quando se manda. */
const NA_PAGINA = () => {
  const rAF = window.requestAnimationFrame.bind(window), agora = performance.now.bind(performance); let ligado = false, t = 0, fila = [], n = 1e6;
  window.requestAnimationFrame = (f) => { if (!ligado) return rAF(f); fila.push(f); return ++n; }; performance.now = () => (ligado ? t : agora());
  const F = (window.filme = {
    foco: null, metros: null, tela: false, get t() { return t; },
    ligar() { if (!ligado) { t = agora(); ligado = true; } }, soltar() { ligado = false; const l = fila; fila = []; for (const f of l) rAF(f); },
    andar(ms) { t += ms; for (const a of document.getAnimations()) { try { a.pause(); a.currentTime = (a.currentTime || 0) + ms; } catch { /* animação que já acabou */ } } const l = fila; fila = []; for (const f of l) f(t); },
    /** A câmera obedece ao filme quando há foco; sem foco, é a do jogo. */
    prenderCamera() { const C = window.jogo.cena.camera; if (C.doFilme) return; C.doFilme = true; const q = C.quadro.bind(C); C.quadro = (dt, alvo, mira) => { if (F.metros) C.metros = C.alvoMetros = F.metros; if (F.foco) { C.foco.set(F.foco.x, F.foco.y ?? alvo.y, F.foco.z); C.novo = false; return q(dt, { x: F.foco.x, y: F.foco.y ?? alvo.y, z: F.foco.z }, 0); } return q(dt, alvo, mira); }; },
    /** Troca a placa de som por uma que grava. */
    async gravarSom(segundos) { const { Banco } = await import('/audio/banco.js'), A = window.jogo.audio, sr = 48000, c = new OfflineAudioContext(2, Math.ceil(segundos * sr), sr); A.montar(c, new Banco(c, { aqui: true, teto: 900e6 })); A.motor.semTempo = true; A.ligar(window.jogo.sim, window.jogo.cena); F.som = c; F.fimDoSom = null; F.dura = segundos; },
    async somAte(s) { const c = F.som; if (!c) return; if (s >= F.dura - 0.004) { if (!F.fimDoSom) F.fimDoSom = c.startRendering(); else c.resume(); F.pronto = await F.fimDoSom; return; } const p = c.suspend(s); if (!F.fimDoSom) F.fimDoSom = c.startRendering(); else c.resume(); await p; },
    /** Som gravado, em pedaços de texto, para sair da página. */
    pedaco(canal, de, ate) { const b = new Uint8Array(F.pronto.getChannelData(canal).slice(de, ate).buffer); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); },
    async fotografar(q) { const c = window.jogo.cena.renderer.domElement, b = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', q)), u = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); },
  });
};

const wav = (canais, sr) => { const n = canais[0].length, b = Buffer.alloc(44 + n * 8); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 8, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(3, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 8, 28); b.writeUInt16LE(8, 32); b.writeUInt16LE(32, 34); b.write('data', 36); b.writeUInt32LE(n * 8, 40); for (let i = 0; i < n; i++) { b.writeFloatLE(canais[0][i], 44 + i * 8); b.writeFloatLE(canais[1][i], 48 + i * 8); } return b; };

export async function estudio({ porta = 4940, largura = 1920, altura = 1080, fps = 60, pasta = 'trailer/tomadas' } = {}) {
  fs.mkdirSync(pasta, { recursive: true }); const { navegador, pagina: p, erros } = await abrir('about:blank', { largura, altura }); await p.addInitScript(NA_PAGINA); await p.goto(`http://127.0.0.1:${porta}/`); await p.waitForFunction("window.jogo && jogo.estado==='menu'", null, { timeout: 150000 });
  return {
    p, erros,
    /** Mundo novo no lugar pedido, já na hora e no tempo certos. */
    async jogar({ x, z, k = 0, semente = 'trailer', procurar = false, hora = null, pessoa = {}, opcoes = {} }) {
      await p.evaluate(async (d) => { const o = await import('/sim/opcoes.js'); window.jogo.novo({ semente: d.semente, opcoes: o.montarOpcoes(window.jogo.dados, 'padrao', d.opcoes), pessoa: { nome: 'Dalva', profissao: 'desempregado', tracos: [], ...d.pessoa }, lugar: { x: d.x, z: d.z, k: d.k, procurar: d.procurar } }); }, { x, z, k, semente, procurar, pessoa, opcoes });
      await p.waitForFunction("jogo.estado==='jogando'", null, { timeout: 180000 }); await p.evaluate(async (h) => { const D = await import('/sim/depurar.js'); D.registrarDepuracao(window.jogo.sim); window.filme.manda = (n, a = {}) => window.jogo.sim.comandos.executar(n, a); window.filme.prenderCamera(); if (h !== null) window.filme.manda('DepurarHora', { hora: h }); }, hora);
    },
    async tomada(nome, { segundos = 3, antes = null, quadro = null, args = {}, ensaio = 0.6, som = true, qualidade = 0.95, tela = false }) {
      const t0 = Date.now(), total = Math.round(segundos * fps), video = path.join(pasta, `${nome}.mp4`), rodar = (fn, ...a) => p.evaluate(`(${fn})(window.filme, ...${JSON.stringify(a)})`);
      await p.evaluate(() => window.filme.ligar()); if (!tela) await p.evaluate(() => { document.getElementById('tela').style.visibility = 'hidden'; }); else await p.evaluate(() => { document.getElementById('tela').style.visibility = ''; }); if (som) await p.evaluate((s) => window.filme.gravarSom(s), segundos); if (antes) await rodar(antes, args);
      // ensaio: alguns quadros sem gravar, para o chão chegar e as sombras assentarem (o som ainda não corre)
      for (let i = 0, n = Math.round(ensaio * fps); i < n; i++) await p.evaluate(([ms]) => { const A = window.jogo.audio, q = A.quadro; A.quadro = () => {}; try { window.filme.andar(ms); } finally { delete A.quadro; if (A.quadro !== q) A.quadro = q; } }, [1000 / fps]);
      const f = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(fps), '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '13', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', video], { stdio: ['pipe', 'inherit', 'inherit'] }); const fim = new Promise((ok, nao) => { f.on('close', (c) => (c ? nao(new Error(`ffmpeg saiu com ${c}`)) : ok())); f.on('error', nao); });
      await p.evaluate(`window.filme.roteiro = ${quadro ? String(quadro) : 'null'}`); const andar = async ([i, ms, q, a, comTela]) => { const F = window.filme; if (F.roteiro) await F.roteiro(F, i, (i * ms) / 1000, a); F.andar(ms); const foto = comTela ? null : F.fotografar(q); await F.somAte(((i + 1) * ms) / 1000); return foto && (await foto); };
      for (let i = 0; i < total; i++) { const b = await p.evaluate(andar, [i, 1000 / fps, qualidade, args, tela]); const im = b ? Buffer.from(b, 'base64') : await p.screenshot({ type: 'jpeg', quality: 95 }); if (!f.stdin.write(im)) await new Promise((ok) => f.stdin.once('drain', ok)); } f.stdin.end(); await fim;
      if (som) { const n = await p.evaluate(() => window.filme.pronto?.length || 0), canais = []; for (const c of [0, 1]) { const l = []; for (let a = 0; a < n; a += 240000) l.push(Buffer.from(await p.evaluate(([q, x, y]) => window.filme.pedaco(q, x, y), [c, a, Math.min(n, a + 240000)]), 'base64')); const b = Buffer.concat(l); canais.push(new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength))); } fs.writeFileSync(path.join(pasta, `${nome}.wav`), wav(canais, 48000)); }
      const falhas = await p.evaluate(() => [...window.jogo.sim.falhas.map((x) => `${x.sistema}.${x.metodo}: ${x.erro.message}`), ...window.jogo.audio.falhas]); console.log(`${nome}: ${total} quadros em ${((Date.now() - t0) / 1000).toFixed(0)} s${falhas.length ? ` | falhas: ${falhas.join('; ')}` : ''}`); return video;
    },
    async fechar() { if (erros.length) console.log('avisos da página:', [...new Set(erros)].slice(0, 6).join('\n')); await navegador.close(); },
  };
}
