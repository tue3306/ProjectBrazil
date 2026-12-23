// Tudo que as provas do navegador têm em comum: abre o servidor de prova e o Chrome sem janela (tools/foto.js), dá mãos e olhos de verdade
// (teclado e mouse), e conta o que passou e o que falhou com frase inteira: o que era esperado e o que veio.
//
//   import { roteiro, confere } from './apoio.js';
//   const r = roteiro('Portas'); r.prova('a porta abre com a tecla', async (v) => { ... }); await r.rodar();
//
// Regras: a AÇÃO em prova é sempre tecla ou mouse. window.jogo só é lido, para conferir o resultado, ou usado em preparo.js para armar a cena.
import fs from 'node:fs'; import path from 'node:path';
import { abrir } from '../../tools/foto.js'; import { garantirServidor } from './servidor-de-prova.js'; import { olho } from './olho.js'; import { lerPng } from './imagem.js'; import { S, TECLAS, REDE_PERDOADA } from './seletores.js';
export { S, TECLAS };

export class Falha extends Error {}
/** confere(verdade, 'o que era esperado', 'o que veio') */
export function confere(ok, esperado, veio = '') { if (!ok) throw new Falha(`esperado: ${esperado}; veio: ${typeof veio === 'string' ? veio || '(nada)' : JSON.stringify(veio)}`); }
export const dorme = (ms) => new Promise((f) => setTimeout(f, ms));
const rot = (a) => (a.nome || a).toString().replace(/^\/|\/[a-z]*$/g, '').slice(0, 80);
const combina = (alvo, e) => { const papel = alvo.papel; return (alvo.nome || alvo).test(e.nome) && (!papel || papel.includes(e.papel)); };

/** Quem joga: um Chrome só dela, com teclado e mouse. */
export class Visitante {
  static async abrir({ largura = 1280, altura = 720, url } = {}) {
    const servidor = await garantirServidor(); const v = new Visitante(); v.servidor = servidor; v.inicio = Date.now(); v.registroAntes = fs.existsSync(servidor.registro) ? fs.statSync(servidor.registro).size : 0;
    const { navegador, pagina } = await abrir('about:blank', { largura, altura }); Object.assign(v, { navegador, pagina, console: [], rede: [], registrados: [], meus: new Set(), postas: new Set() }); pagina.setDefaultTimeout(8000);
    pagina.on('console', (m) => { if (m.type() === 'error') v.console.push(m.text().slice(0, 400)); }); pagina.on('pageerror', (e) => v.console.push(`exceção: ${e.message} ${e.stack?.split('\n')[1]?.trim() || ''}`)); pagina.on('dialog', (d) => { v.dialogos = [...(v.dialogos || []), d.message()]; d.accept().catch(() => {}); });
    pagina.on('requestfailed', (q) => { if (!/ERR_ABORTED/.test(q.failure()?.errorText || '')) v.rede.push(`${q.method()} ${q.url()} → ${q.failure()?.errorText}`); }); pagina.on('response', (p) => { if (p.status() >= 400 && !REDE_PERDOADA.some((x) => x.test(p.url()))) v.rede.push(`${p.request().method()} ${p.url().replace(servidor.url, '/')} → ${p.status()}`); });
    pagina.on('request', (q) => { const c = new URL(q.url()).pathname; if (q.method() === 'PUT' && c.startsWith('/api/salvos/')) v.meus.add(decodeURIComponent(c.split('/').at(-1))); if (c === '/api/registro') { try { v.registrados.push(String(q.postDataJSON()?.erro).slice(0, 400)); } catch { v.registrados.push(q.postData()?.slice(0, 400) || '(vazio)'); } } });
    // O servidor é um só para todas as provas: cada visitante só enxerga na lista os mundos que ela mesma guardou.
    await pagina.route('**/api/salvos', async (r) => { if (r.request().method() !== 'GET') return r.fallback(); try { const p = await r.fetch(); const d = await p.json(); await r.fulfill({ response: p, json: Array.isArray(d) ? d.filter((x) => v.meus.has(x.id)) : d }); } catch { await r.continue().catch(() => {}); } });
    await pagina.addInitScript(olho); if (url !== null) await v.ir(url || ''); return v;
  }
  async ir(caminho = '') { await this.pagina.goto(this.servidor.url + caminho); this.postas.clear(); }
  async fechar() { await this.navegador?.close().catch(() => {}); }

  // ---- olhos -----------------------------------------------------------------------------------------------------
  ler(fn, arg) { return this.pagina.evaluate(fn, arg); }
  olhar() { return this.ler(() => window.__qa.olhar()); }
  texto() { return this.ler(() => window.__qa.texto()); }
  estado() { return this.ler(() => window.jogo?.estado); }
  /** Espera até fn(arg) dar algo verdadeiro na página. frase: o que era esperado, para a mensagem. aoFalhar: função da página que conta o que veio. */
  async espera(fn, frase, { ms = 4000, arg, aoFalhar, cada = 60 } = {}) { const fim = Date.now() + ms; let r; do { try { r = await this.ler(fn, arg); } catch (e) { if (!/context|navigat/i.test(e.message)) throw e; } if (r) return r; await dorme(cada); } while (Date.now() < fim); let veio = 'não aconteceu'; try { if (aoFalhar) veio = await this.ler(aoFalhar, arg); } catch { /* sem detalhe */ } throw new Falha(`esperado em até ${(ms / 1000).toFixed(1)} s: ${frase}; veio: ${typeof veio === 'string' ? veio : JSON.stringify(veio)}`); }
  /** Procura na tela um elemento por papel e texto visível. */
  async ver(alvo, { ms = 3000, todos = false } = {}) { const fim = Date.now() + ms; let l = []; do { l = await this.olhar().catch(() => []); const a = l.filter((e) => combina(alvo, e)); if (a.length) { if (todos) return a; const re = alvo.nome || alvo; return a.sort((p, q) => q.naTela - p.naTela || p.desligado - q.desligado || q.livre - p.livre || (p.nome.replace(re, '').length - q.nome.replace(re, '').length))[0]; } if (ms) await dorme(80); } while (Date.now() < fim); this.ultimaLista = l; return todos ? [] : null; }
  async achar(alvo, op = {}) { const e = await this.ver(alvo, op); if (e) return e; const l = this.ultimaLista || []; const t = (await this.texto().catch(() => '')).slice(0, 160); throw new Falha(`não há na tela nada clicável com o texto /${rot(alvo)}/. Clicáveis à vista (${l.length}): ${l.slice(0, 22).map((e) => `"${e.nome.slice(0, 28)}"`).join(', ') || 'nenhum'}. Texto da tela: "${t}"`); }
  async foto(clip) { return lerPng(await this.pagina.screenshot({ clip, animations: 'allow' })); }

  // ---- mãos ------------------------------------------------------------------------------------------------------
  async clicarEm(e, { botao = 'left' } = {}) { const p = await this.ler((i) => window.__qa.trazer(i), e.i); if (p.some) throw new Falha(`"${e.nome}" sumiu da tela antes do clique`); if (p.cortado || !p.naTela) throw new Falha(`"${e.nome}" existe, mas fica fora da tela e não há rolagem que chegue nele`); const m = this.pagina.mouse; await m.move(p.x, p.y, { steps: 2 }); await m.down({ button: botao }); await dorme(25); await m.up({ button: botao }); return p; }
  async clicar(alvo, op = {}) { let e; for (let i = 0; ; i++) { e = await this.achar(alvo, op); if (e.desligado && !op.mesmoDesligado) throw new Falha(`"${e.nome}" está desligado${e.motivo ? ` (motivo na tela: ${e.motivo})` : ' e sem motivo na tela'}`); try { await this.clicarEm(e, op); break; } catch (x) { if (i > 2 || !/sumiu/.test(x.message)) throw x; await dorme(120); } /* a tela se redesenhou entre olhar e clicar: olha de novo, como uma pessoa */ } await dorme(op.depois ?? 90); return e; }
  async escrever(alvo, texto) { const e = await this.achar(alvo); await this.clicarEm(e); await this.pagina.keyboard.press('Control+A'); await this.pagina.keyboard.type(texto, { delay: 4 }); await dorme(50); return e; }
  async tecla(k, ms = 40) { await this.pagina.keyboard.down(k); await dorme(ms); await this.pagina.keyboard.up(k); }
  async segurar(...ks) { for (const k of ks) if (!this.postas.has(k)) { this.postas.add(k); await this.pagina.keyboard.down(k); } }
  async soltar(...ks) { for (const k of ks.length ? ks : [...this.postas]) if (this.postas.delete(k)) await this.pagina.keyboard.up(k); }

  // ---- menu e criação ----------------------------------------------------------------------------------------------
  async menu(ms = 20000) {
    const fim = Date.now() + ms; let quebrou = null; let igual = null, desde = 0; while (Date.now() < fim) { const e = await this.estado().catch(() => null); if (e === 'menu') { const s = await this.assinatura().catch(() => null); if (s !== igual) { igual = s; desde = Date.now(); } else if (Date.now() - desde > 160) return true; await dorme(40); continue; } /* espera o menu parar de se redesenhar */ if (e === undefined && (quebrou = this.console.find((x) => /^exceção|SyntaxError|does not provide/.test(x)) || this.rede.find((x) => /\.js → 4/.test(x)))) break; await dorme(80); }
    const d = await this.ler(() => `estado "${window.jogo?.estado}", tela: "${document.body.innerText.slice(0, 160)}"`).catch(() => 'página sem resposta'); throw new Falha(`esperado em até ${ms / 1000} s: a página carregar e chegar ao menu; veio: ${quebrou ? `o código nem carregou (${quebrou.slice(0, 220)})` : `${d}${this.console.length ? `; console: ${this.console[0].slice(0, 200)}` : ''}`}`);
  }
  assinatura() { return this.ler(() => window.__qa.titulos().join('|') + '#' + window.__qa.interativos().map((e) => window.__qa.nome(e)).join('|').slice(0, 4000)); }
  /** Percorre a criação do menu até acordar no mundo, só com mouse e teclado. op: { lugar: alvo, predefinicao: alvo, nome, semente, noPasso(v, passo): faz algo em cada tela } */
  async novoMundo(op = {}) {
    await this.menu(); await this.clicar(S.menu.novo); const feito = new Set(); let antes = '', trilha = [];
    for (let passo = 0; passo < 12; passo++) {
      await dorme(120); if ((await this.estado()) !== 'menu') break; const l = await this.olhar(); trilha.push(((await this.ler(() => window.__qa.titulos()))[0] || `tela ${passo + 1}`).slice(0, 30));
      for (const c of ['predefinicao', 'lugar']) if (op[c] && !feito.has(c) && l.some((e) => combina(op[c], e))) { await this.clicar(op[c]); feito.add(c); }
      if (op.semente && !feito.has('semente') && l.some((e) => combina(S.semente, e))) { await this.escrever(S.semente, op.semente); feito.add('semente'); }
      const cn = l.find((e) => combina(S.pessoa.nome, e) && !/apelido|mundo/i.test(e.nome)); if (cn && !feito.has('nome')) { await this.clicarEm(cn); await this.pagina.keyboard.press('Control+A'); await this.pagina.keyboard.type(op.nome || 'Zefa Provadora', { delay: 4 }); feito.add('nome'); }
      if (op.noPasso) await op.noPasso(this, passo);
      let ir = (await this.ver(S.avancar, { ms: 300, todos: true })).filter((e) => !S.menu.novo.nome.test(e.nome)); if (!ir.length) await this.achar(S.avancar, { ms: 800 }); let b = ir.filter((e) => !e.desligado).at(-1);
      if (!b) { if (await this.ver(S.sortear, { ms: 200 })) { await this.clicar(S.sortear); await dorme(150); } b = (await this.ver(S.avancar, { ms: 600, todos: true })).filter((e) => !e.desligado).at(-1); if (!b) throw new Falha(`parado em "${trilha.at(-1)}": o botão "${ir.at(-1).nome}" está desligado (${ir.at(-1).motivo || 'sem motivo na tela'})`); }
      antes = await this.assinatura(); await this.clicarEm(b); await this.espera((a) => window.jogo.estado !== 'menu' || window.__qa.titulos().join('|') + '#' + window.__qa.interativos().map((e) => window.__qa.nome(e)).join('|').slice(0, 4000) !== a, `"${b.nome}" levar a outra tela ou começar o mundo`, { ms: 3000, arg: antes, aoFalhar: () => 'a tela ficou igual' });
    }
    await this.espera(() => window.jogo.estado === 'jogando', 'acordar no mundo depois da criação', { ms: 25000, aoFalhar: () => `estado "${window.jogo.estado}", tela: "${document.body.innerText.slice(0, 200)}"` }); this.trilha = trilha; await this.acordado(); for (const c of ['predefinicao', 'lugar']) if (op[c] && !feito.has(c)) throw new Falha(`o mundo começou, mas nenhuma tela ofereceu /${rot(op[c])}/ (telas: ${trilha.join(' → ')})`);
  }
  async acordado() { await this.espera(() => window.__qa.escutar(), 'a simulação existir'); await this.ler(() => window.__qa.ligarSom()); await dorme(150); }
  /** Entrada para as provas que não são sobre o menu: tenta pelo menu; se o menu falhar, essa prova falha e a cena é aberta por jogo.novo só para as seguintes terem o que medir. */
  async novoMundoPorCodigo({ regiao = 'morro_da_alvorada', opcoes } = {}) { await this.menu(); const lugar = await this.lugarDaRegiao(regiao); await this.ler(([l, o]) => window.jogo.novo({ semente: 'prova', opcoes: o, pessoa: { nome: 'Zefa Provadora' }, lugar: { ...l, procurar: true } }), [lugar, opcoes]); await this.espera(() => window.jogo.estado === 'jogando', 'jogo.novo abrir o mundo', { ms: 25000, aoFalhar: () => `estado "${window.jogo.estado}": ${document.body.innerText.slice(0, 200)}` }); await this.acordado(); }
  /** Centro de uma mancha da região no mapa desenhado (assets/mapa/regioes.bin, 1536 × 1024, 4 m por ponto). */
  async lugarDaRegiao(regiao) { return this.ler(async (nome) => { const { REGIOES } = await import('/world/tabelas.js'); const m = new Uint8Array(await (await fetch('/assets/mapa/regioes.bin')).arrayBuffer()), q = REGIOES.indexOf(nome); let sx = 0, sz = 0, n = 0; for (let i = 0; i < m.length; i++) if (m[i] === q) { sx += i % 1536; sz += (i / 1536) | 0; n++; } if (!n) return null; const cx = sx / n, cz = sz / n; let melhor = null, nota = 1e9; for (let i = 0; i < m.length; i++) if (m[i] === q) { const d = Math.hypot((i % 1536) - cx, ((i / 1536) | 0) - cz); if (d < nota) { nota = d; melhor = i; } } return { x: (melhor % 1536) * 4 + 2, z: ((melhor / 1536) | 0) * 4 + 2 }; }, regiao); }

  // ---- no mundo ------------------------------------------------------------------------------------------------------
  onde() { return this.ler(() => { const j = window.jogo.sim.jogador; return { x: j.x, y: j.y, z: j.z, k: j.k, ang: j.ang, vel: j.vel, andar: j.andar }; }); }
  /** Marca o momento; eventosDesde(marca, nome) devolve o que aconteceu depois. */
  marca() { return this.ler(() => window.__qa.n); }
  eventosDesde(n, nome) { return this.ler(([a, b]) => window.__qa.eventos.filter((e) => e.n > a && (!b || e.nome === b || new RegExp(b).test(e.nome))), [n, nome]); }
  comandoDesde(n) { return this.eventosDesde(n, '^comando:').then((l) => l.at(-1) || null); }
  /** Direção do mundo que cada tecla de andar pede agora (muda quando a câmera gira). */
  async calibrar() { this.rumos = {}; for (const c of ['frente', 'tras', 'esquerda', 'direita']) { await this.espera(() => { const { x, z } = window.jogo.sim.jogador.querer; return Math.hypot(x, z) < 0.01; }, 'a vontade de andar zerar com as teclas soltas', { ms: 1500, cada: 20, aoFalhar: () => window.jogo.sim.jogador.querer }); await this.segurar(TECLAS[c]); let q = null; try { q = await this.espera(() => { const { x, z } = window.jogo.sim.jogador.querer; return Math.hypot(x, z) > 0.05 ? { x, z } : null; }, `segurar ${TECLAS[c]} mover a vontade do personagem`, { ms: 700, cada: 20, aoFalhar: () => 'jogador.querer continuou parado' }); } finally { await this.soltar(TECLAS[c]); } const n = Math.hypot(q.x, q.z); this.rumos[c] = { x: q.x / n, z: q.z / n }; } await this.espera(() => window.jogo.sim.jogador.vel === 0, 'o personagem parar ao soltar as teclas', { ms: 1500 }); return this.rumos; }
  teclasPara(dx, dz) { const n = Math.hypot(dx, dz) || 1; let melhor = [], nota = -2; const { frente: f, tras: t, esquerda: e, direita: d } = this.rumos; for (const [ks, x, z] of [[['frente'], f.x, f.z], [['tras'], t.x, t.z], [['esquerda'], e.x, e.z], [['direita'], d.x, d.z], [['frente', 'esquerda'], f.x + e.x, f.z + e.z], [['frente', 'direita'], f.x + d.x, f.z + d.z], [['tras', 'esquerda'], t.x + e.x, t.z + e.z], [['tras', 'direita'], t.x + d.x, t.z + d.z]]) { const m = Math.hypot(x, z) || 1; const p = (x * dx + z * dz) / (m * n); if (p > nota + 1e-3) { nota = p; melhor = ks; } } return melhor.map((c) => TECLAS[c]); }
  /** Anda com o teclado até { x, z, k }, abrindo as portas do caminho com a tecla de interagir. */
  async andarAte(alvo, { ms = 15000, perto = 0.45 } = {}) {
    if (!this.rumos) await this.calibrar(); const fim = Date.now() + ms; let rota = null, i = 0, parado = Date.now(), ultimo = null;
    const refazer = async () => { rota = await this.ler((b) => { const s = window.jogo.sim, j = s.jogador; return s.nav.caminho(j, { ...b, k: b.k ?? j.k }); }, alvo); i = 0; if (!rota) throw new Falha(`não há caminho a pé até ${alvo.x.toFixed(1)}, ${alvo.z.toFixed(1)} (camada ${alvo.k ?? 'igual'})`); rota.push({ x: alvo.x, z: alvo.z }); };
    await refazer();
    try {
      while (Date.now() < fim) {
        const j = await this.onde(); if (!ultimo || Math.hypot(j.x - ultimo.x, j.z - ultimo.z) > 0.12) { ultimo = j; parado = Date.now(); } if (Math.hypot(alvo.x - j.x, alvo.z - j.z) < perto) return j; for (let q = Math.min(rota.length - 2, i + 3); q >= i; q--) { const p = rota[q], s = rota[q + 1], d = Math.hypot(p.x - j.x, p.z - j.z); if (d < 0.32 || (d < 0.8 && (j.x - p.x) * (s.x - p.x) + (j.z - p.z) * (s.z - p.z) > 0.05 && Math.abs((j.x - p.x) * (s.z - p.z) - (j.z - p.z) * (s.x - p.x)) < 0.3)) { i = q + 1; break; } }
        if (Date.now() - parado > 700) { await this.soltar(); const porta = await this.ler(() => { const s = window.jogo.sim, j = s.jogador; const o = s.mundo.objetosPerto(j.x, j.z, 1.3, j.k).find((o) => o.lado !== undefined && s.dados.moveis[o.tipo].marcas?.includes('porta') && !o.aberta && !o.quebrada); return o?.id || null; }); if (porta) await this.interagir({ obj: porta }, S.acoes.abrir).catch(() => {}); if (i >= rota.length - 1 && Math.hypot(alvo.x - j.x, alvo.z - j.z) < perto + 0.75) return j; await refazer(); parado = Date.now(); }
        const ks = this.teclasPara(rota[i].x - j.x, rota[i].z - j.z); await this.soltar(...[...this.postas].filter((k) => !ks.includes(k))); await this.segurar(...ks); await dorme(25);
      }
    } finally { await this.soltar(); }
    const j = await this.onde(); throw new Falha(`esperado: chegar andando a ${alvo.x.toFixed(1)}, ${alvo.z.toFixed(1)} em ${ms / 1000} s; veio: parou em ${j.x.toFixed(1)}, ${j.z.toFixed(1)}`);
  }
  /** Uma célula livre de onde dá para mexer no objeto (id) e caminho até ela. */
  async chegarPerto(id, op) { const p = await this.ler((id) => { const s = window.jogo.sim, m = s.mundo, o = m.objetos.get(id); if (!o) return null; const c = m.centro(o); let melhor = null, nota = 1e9; for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) { const x = Math.floor(c.x) + dx, z = Math.floor(c.z) + dz; if (Number.isNaN(m.altura(x, z, o.k)) || m.solido(x, z, o.k)) continue; const d = Math.hypot(x + 0.5 - c.x, z + 0.5 - c.z); if (d > 1.65) continue; const r = s.nav.caminho(s.jogador, { x: x + 0.5, z: z + 0.5, k: o.k }); if (!r) continue; const n = r.length + d * 2; if (n < nota) { nota = n; melhor = { x: x + 0.5, z: z + 0.5, k: o.k }; } } return melhor; }, id); if (!p) throw new Falha(`não há chão livre e alcançável ao lado do objeto ${id}`); return this.andarAte(p, op); }
  /** Vira o corpo na direção do alvo com um toque de tecla (o alvo mais natural é o que está na frente). */
  async encarar(x, z) { if (!this.rumos) await this.calibrar(); const j = await this.onde(); const ks = this.teclasPara(x - j.x, z - j.z); await this.segurar(...ks); await dorme(70); await this.soltar(...ks); await dorme(180); }
  /** Faz uma ação com um alvo do mundo como o jogador faria: tecla de interagir; se abrir um menu, clica na opção; se nada vier, botão direito e esquerdo do mouse em cima dele. alvo: { obj: id } | { ser: id } | { veiculo: id } | { x, z, k } */
  async interagir(alvo, opcao, { comando, ms = 1500 } = {}) {
    const n = await this.marca(); const onde = () => this.ler((a) => { const s = window.jogo.sim, m = s.mundo; let p; if (a.obj) { const o = m.objetos.get(a.obj); if (!o) return null; const c = m.centro(o); p = { x: c.x, y: (c.y || 0) + Math.min(1, (s.dados.moveis[o.tipo].alto || 1) / 2), z: c.z }; } else if (a.ser) { const q = [...s.seres()].find((x) => x.id === a.ser); if (!q) return null; p = { x: q.x, y: q.y + 1, z: q.z }; } else if (a.veiculo) { const q = s.veiculos.lista.find((x) => x.id === a.veiculo); if (!q) return null; p = { x: q.x, y: (q.y || s.jogador.y) + 0.8, z: q.z }; } else p = { x: a.x, y: s.jogador.y, z: a.z }; const t = window.jogo.cena.naTela(p.x, p.y, p.z); return { ...t, px: p.x, pz: p.z }; }, alvo);
    const p0 = await onde(); if (!p0) throw new Falha(`o alvo ${JSON.stringify(alvo)} não existe mais`); await this.encarar(p0.px, p0.pz); const vias = [];
    const deu = async (via) => { const fim = Date.now() + ms; let clicou = false; do { const c = (await this.eventosDesde(n, '^comando:')).filter((e) => !/^(Dirigir|LigarMotor)$/.test(e.comando || '') && (!comando || comando.test(e.comando))).at(-1); if (c) return { via, comando: c.comando, ok: c.nome === 'comando:feito', motivo: c.motivo }; const pn = await this.ler(() => window.jogo.tela.painel ?? null); if (pn && !clicou && !comando) return { via, painel: pn, ok: true }; if (!clicou) { const e = (await this.olhar()).filter((e) => opcao.test(e.nome) && !e.desligado).at(-1); if (e) { await this.clicarEm(e).catch(() => {}); clicou = true; via += ' + opção no menu'; continue; } } await dorme(60); } while (Date.now() < fim); return null; };
    await this.tecla(TECLAS.interagir); let r = await deu('tecla'); if (r) return r; vias.push('tecla de interagir');
    for (const [botao, nome] of [['right', 'botão direito'], ['left', 'botão esquerdo']]) { const p = await onde(); if (!p?.visivel) { vias.push(`${nome} (alvo fora da tela segundo cena.naTela)`); continue; } await this.pagina.mouse.move(p.x, p.y, { steps: 3 }); await dorme(60); await this.pagina.mouse.click(p.x, p.y, { button: botao, delay: 25 }); r = await deu(nome); if (r) return r; vias.push(nome); }
    const opcoes = await this.ler((a) => { const s = window.jogo.sim; const alvo = a.obj ? { tipo: 'objeto', obj: s.mundo.objetos.get(a.obj) } : a.ser ? { tipo: 'ser', ser: [...s.seres()].find((x) => x.id === a.ser) } : a.veiculo ? { tipo: 'veiculo', veiculo: s.veiculos.lista.find((x) => x.id === a.veiculo) } : { tipo: 'celula', ...a }; try { return s.interacoes.opcoes(alvo).map((o) => o.texto); } catch (e) { return [`interacoes.opcoes quebrou: ${e.message}`]; } }, alvo);
    throw new Falha(`esperado: /${rot(opcao)}/ em ${JSON.stringify(alvo)} com tecla ou mouse; veio: nada depois de ${vias.join(', ')}. O jogo oferece para esse alvo: ${opcoes.join(', ') || 'nenhuma opção'}`);
  }
  painel() { return this.ler(() => window.jogo.tela.painel ?? null); }
  /** Abre um painel pela tecla que o próprio jogo anuncia em PAINEIS (contrato, seção 10). */
  async abrirPainel(id) { await this.fecharTudo(); const t = await this.ler(async (id) => { try { const { PAINEIS } = await import('/ui/paineis/indice.js'); return PAINEIS[id] ? { tecla: PAINEIS[id].tecla ?? null } : { falta: Object.keys(PAINEIS) }; } catch (e) { return { erro: e.message }; } }, id); if (t.erro) throw new Falha(`ui/paineis/indice.js (contrato, seção 10) não carrega: ${t.erro}`); if (t.falta) throw new Falha(`PAINEIS não tem "${id}"; tem: ${t.falta.join(', ')}`); const ks = [t.tecla, ...(TECLAS.paineis[id] || [])].flat().filter(Boolean).map(codigoDaTecla); for (const k of ks) { await this.tecla(k); for (let i = 0; i < 12; i++) { if ((await this.painel()) === id) { await dorme(120); return k; } await dorme(50); } await this.fecharTudo(); } throw new Falha(`esperado: o painel "${id}" abrir com a tecla ${ks.join(' ou ') || '(nenhuma anunciada)'}; veio: painel aberto = ${await this.painel()}`); }
  /** Aperta Esc até não sobrar painel nem pausa. */
  async fecharTudo() { for (let i = 0; i < 5; i++) { const s = await this.ler(() => ({ p: window.jogo.tela?.painel ?? null, pausa: !!window.jogo.sim?.pausado })).catch(() => ({})); if (!s.p && !s.pausa) return true; await this.tecla(TECLAS.pausa); await dorme(160); } return false; }
  async pausar() { await this.fecharTudo(); await this.tecla(TECLAS.pausa); return this.espera(() => window.jogo.sim.pausado === true, 'Esc pausar o jogo', { ms: 1500, aoFalhar: () => 'sim.pausado continuou falso' }); }

  /** Tudo de errado que esta visita viu: console, rede, registro do servidor, sistemas que falharam e textos sem tradução. */
  async sujeira() {
    const l = [...new Set(this.console)].map((e) => `console: ${e}`); l.push(...[...new Set(this.rede)].map((e) => `rede: ${e}`)); l.push(...[...new Set(this.registrados)].map((e) => `registro de erro enviado: ${e.split('\n')[0]}`));
    const s = await this.ler(async () => { let faltando = []; try { faltando = [...(await import('/core/texto.js')).faltando]; } catch { /* sem textos */ } return { falhas: (window.jogo?.sim?.falhas || []).map((f) => `${f.sistema}.${f.metodo} (${f.vezes}×): ${f.erro.message}`), faltando, ouvintes: window.jogo?.sim?.eventos?.falhas || 0 }; }).catch(() => null);
    if (s) { l.push(...s.falhas.map((f) => `sistema com falha: ${f}`)); if (s.ouvintes) l.push(`${s.ouvintes} erro(s) em quem escuta eventos`); if (s.faltando.length) l.push(`${s.faltando.length} texto(s) sem tradução: ${s.faltando.slice(0, 6).join(', ')}`); }
    if (fs.existsSync(this.servidor.registro)) { const novo = fs.readFileSync(this.servidor.registro).subarray(this.registroAntes).toString('utf8'); const doServidor = novo.split('\n').filter((x) => /servidor|EACCES|ENOENT|TypeError/i.test(x) && !this.registrados.some((r) => x.includes(r.slice(0, 40)))); if (doServidor.length) l.push(`registros/erros.log: ${doServidor.slice(0, 2).join(' | ').slice(0, 300)}`); }
    return l;
  }
}
/** Aceita 'm', 'M', 'KeyM', 'Tab', 'F3' e devolve o nome que o Playwright entende. */
export const codigoDaTecla = (t) => (/^[a-z]$/i.test(t) ? `Key${t.toUpperCase()}` : /^\d$/.test(t) ? `Digit${t}` : t === 'Esc' ? 'Escape' : t === 'Espaço' || t === ' ' ? 'Space' : t);

/** Uma lista de provas que dividem o mesmo Chrome. Cada prova falha sozinha; a de base (base: true) derruba as que dependem dela, com o motivo. */
export function roteiro(titulo, { limite = 46, sozinho = false, ...visita } = {}) {
  const provas = []; const r = {
    prova(nome, fn, op = {}) { provas.push({ nome, fn, ...op }); return r; },
    /** Primeira prova de quem joga: começar pelo menu com o mouse. Se falhar, abre a cena por código para as outras medirem o que é delas. */
    comeco(op = {}) { return r.prova('começa um mundo novo pelo menu, só com mouse e teclado', async (v) => { try { await v.novoMundo({ predefinicao: S.predefinicoes.construcao, ...op }); } catch (e) { try { await v.pagina.reload(); await v.novoMundoPorCodigo(op.codigo); r.aviso = 'cena aberta por jogo.novo porque o menu falhou'; } catch (f) { r.travado = `nem o menu nem jogo.novo abriram um mundo (${f.message})`; } throw e; } }); },
    async rodar() {
      const t0 = Date.now(), fim = t0 + limite * 1000, saida = []; let v = null; const nota = (nome, ok, motivo = '') => { saida.push({ prova: `${titulo}: ${nome}`, ok, motivo }); console.log(`${ok ? '  passou ' : '  FALHOU '} ${nome}${ok ? '' : `\n            ${motivo}`}`); }; console.log(`\n${titulo}`);
      try { v = await Visitante.abrir(visita); if (v.servidor.aviso) console.log(`  aviso: ${v.servidor.aviso}`); } catch (e) { r.travado = `a página nem abriu: ${e.message.split('\n')[0]}`; }
      for (const p of provas) {
        if (r.travado) { nota(p.nome, false, `não deu para chegar até aqui: ${r.travado}`); continue; } const resta = fim - Date.now(); if (resta < 400) { nota(p.nome, false, `os ${limite} s da bateria acabaram antes desta prova (as anteriores demoraram demais)`); continue; }
        let relogio; try { await Promise.race([p.fn(v), new Promise((_, nao) => { relogio = setTimeout(() => nao(new Falha(`não terminou no tempo que restava (${(resta / 1000).toFixed(0)} s)`)), resta); })]); nota(p.nome, true); } catch (e) { const m = e instanceof Falha ? e.message : `${e.name}: ${e.message.split('\n')[0]}${/Timeout|closed/.test(e.message) ? '' : ` ${e.stack?.split('\n').find((l) => l.includes('navegador')) || ''}`}`; nota(p.nome, false, m); if (p.base) r.travado = `falhou "${p.nome}" (${m.slice(0, 220)})`; } finally { clearTimeout(relogio); await v.soltar().catch(() => {}); }
      }
      if (v) { const s = await Promise.race([v.sujeira(), dorme(2500).then(() => ['a página não respondeu à conferência final'])]); nota('sem erro de console, de rede, de sistema nem texto sem tradução nesta visita', !s.length, `esperado: nenhum; veio ${s.length}: ${s.slice(0, 6).join(' || ')}`); if (process.env.PB_FOTO) { fs.mkdirSync(process.env.PB_FOTO, { recursive: true }); await v.pagina.screenshot({ path: path.join(process.env.PB_FOTO, `${path.basename(process.argv[1], '.js')}.png`) }).catch(() => {}); } await v.fechar(); } else nota('sem erro de console, de rede, de sistema nem texto sem tradução nesta visita', false, r.travado);
      const ok = saida.filter((x) => x.ok).length; if (r.aviso) console.log(`  aviso: ${r.aviso}`); console.log(`  ${ok} de ${saida.length} passaram em ${((Date.now() - t0) / 1000).toFixed(1)} s`); if (process.env.PB_JSON) console.log(`@@RESULTADO ${JSON.stringify(saida)}`); process.exit(ok === saida.length ? 0 : 1);
    },
  }; return r;
}
