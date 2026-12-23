// As mãos e os números. 1 e 2 são armas, 3 é luz, 4 é curativo, 5 é comida ou água. O número empunha na hora; de novo, guarda.
// A faixa só aparece ao apertar, ao trocar e no perigo. O que está na mão fica à vista sempre. Espaço vazio não é desenhado.
import { t } from '../core/texto.js'; import { el, escrever, marcar, estilo, miniaturaDe, trocar, tocar, tecla, maiuscula, dica } from './pecas.js'; import { fotoDoItem } from '../sim/documento.js'; import { quantas } from '../sim/combate_tiro.js';
const lim = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)); export const VAGAS = ['arma', 'arma', 'luz', 'curativo', 'boca'];
const MOCHILA = '<svg viewBox="0 0 32 32"><path d="M8 13c0-5 3-8 8-8s8 3 8 8v13H8z M12 6V4h8v2 M8 17h16 M13 17v4h6v-4 M5 18v6h3 M27 18v6h-3"/></svg>';
export class Faixa {
  constructor(hud) {
    this.hud = hud; this.tela = hud.tela; this.quem = []; this.escolhas = []; this.auto = []; this.ate = 0; this.caraMao = '';
    this.vagas = VAGAS.map((_, i) => this.#cartao('vaga', (e, dir) => (dir || !this.quem[i] ? this.escolher(i) : this.usar(i)), i)); this.numeros = el('div.faixa-numeros', { role: 'toolbar', 'aria-label': t('tela.faixa.titulo') }, this.vagas);
    this.maos = ['dir', 'esq'].map((m) => this.#cartao(`mao mao-${m}`, (e) => this.hud.clicarMao(m, e))); this.arma = hud.combate.arma; const fig = el('span.moc-fig', { 'aria-hidden': 'true' }); fig.innerHTML = MOCHILA; this.mochilaTecla = tecla('Tab'); this.mochila = el('button.hud-mochila', { type: 'button', onclick: () => { this.tela.alternarPainel('inventario'); this.mochila.blur(); } }, fig, el('span', t('tela.mochila.titulo')), this.mochilaTecla);
    this.no = el('div.hud-base', el('div.base-mao', this.maos, this.arma), this.numeros, this.mochila);
  }
  #cartao(classe, fn, n) { const tk = el('kbd'), nome = el('span.vg-nome'), sub = el('span.vg-sub'), fig = el('span.vg-fig'), gasto = el('span.vg-gasto', { 'aria-hidden': 'true' }, [0, 1, 2, 3, 4].map(() => el('i'))); const b = el('button.vg', { type: 'button', class: classe, onclick: (e) => { fn(e, false); b.blur(); }, oncontextmenu: (e) => { e.preventDefault(); fn(e, true); } }, fig, sub, nome, gasto, n === undefined ? null : tk); if (n !== undefined) b.dataset.destino = `atalho:${n}`; Object.assign(b, { __tk: tk, __nome: nome, __sub: sub, __fig: fig, __gasto: gasto }); return b; }

  /* ---------- o que fica em cada número ---------- */
  #chave() { return `pb.atalhos.${this.hud.jogo.id || 'novo'}`; }
  /** O guardado antigo tinha outra ordem (arma, luz, curativo, água, comida): vira a nova na primeira leitura. */
  #ler() { try { const g = JSON.parse(localStorage.getItem(this.#chave()) || 'null'); let l = Array.isArray(g) ? [g[0], null, g[1], g[2], g[4] || g[3]] : g?.v === 2 ? g.l : []; if (!Array.isArray(l)) l = []; return VAGAS.map((_, i) => (l[i] && typeof l[i].tipo === 'string' ? { id: String(l[i].id), tipo: l[i].tipo } : null)); } catch { return VAGAS.map(() => null); } }
  ligar(sim) { this.sim = sim; this.escolhas = this.#ler(); this.auto = []; this.quem = []; this.ate = 0; this.caraFaixa = undefined; this.maos.forEach((b) => { b.__tipo = null; b.hidden = true; }); this.vagas.forEach((b) => { b.__tipo = null; b.hidden = true; }); }
  definir(n, item) { if (!(n >= 0 && n < 5)) return; for (let i = 0; i < 5; i++) if (item && i !== n && this.escolhas[i]?.id === String(item.id)) this.escolhas[i] = null; this.escolhas[n] = item ? { id: String(item.id), tipo: item.tipo } : null; try { localStorage.setItem(this.#chave(), JSON.stringify({ v: 2, l: this.escolhas })); } catch { /* sem espaço: vale só agora */ } this.ler(); this.mostrar(3); this.#pular(this.vagas[n], 'trocou'); }
  meus() { const j = this.sim.jogador; let l = []; try { l = [...this.sim.itens.todosDoJogador()]; } catch { /* sem itens ainda */ } for (const i of [j.maos.esq, j.maos.dir]) if (i && !l.includes(i)) l.unshift(i); return l; }
  etiquetas(i) { return this.sim.dados.itens[i?.tipo]?.etiquetas || []; }
  fogo(i) { return this.sim.dados.itens[i?.tipo]?.golpe === 'fogo' || this.etiquetas(i).includes('fogo'); }
  bebe(i) { const e = this.etiquetas(i); return i.liquido?.litros > 0 ? ['agua', 'agua_coco'].includes(i.liquido.tipo) : e.includes('bebida') && !e.includes('alcool'); }
  come(i) { const e = this.etiquetas(i); return e.includes('comida') && !['precisa_cozinhar', 'podre', 'bebida', 'tempero', 'toxico_cru'].some((x) => e.includes(x)); }
  nota(tipo, i) {
    const d = this.sim.dados.itens[i.tipo]; if (!d) return 0; const e = d.etiquetas || [], tem = (x) => e.includes(x);
    if (tipo === 'arma') return tem('arma') ? (tem('fogo') ? 3 : tem('arma_leve') ? 1 : tem('duas_maos') ? 5 : 4) * (0.4 + (i.cond ?? 1)) : 0; if (tipo === 'luz') return tem('luz') ? 1 + (i.carga ?? 0) : 0; if (tipo === 'curativo') return tem('curativo') ? (tem('sujo') ? 0.5 : 1 + (d.curativo || 0)) : 0;
    const sede = this.hud.nivel('sede'), fome = this.hud.nivel('fome'); if (this.bebe(i)) return (i.liquido?.tratada || !i.liquido ? 2 : 1.2) + (sede >= fome ? 10 : 0); if (this.come(i)) { let f = 1; try { f = this.sim.itens.frescor(i); } catch { /* sem prazo */ } return 1 + (tem('prato') ? 0.6 : 0) + f * 0.5 + (fome > sede ? 10 : 0); } return 0;
  }
  /** Arma de fogo com o que atirar: o segundo número é dela, para as duas mãos do jogo (bater e atirar) ficarem lado a lado. */
  #atira(i) { if (this.sim.dados.itens[i.tipo]?.golpe !== 'fogo') return false; if (i.carga > 0) return true; try { return quantas(this.sim.combate, this.sim.jogador, i) > 0; } catch { return false; } }
  /** Quem ocupa cada número agora. O escolhido pela pessoa manda; o resto o jogo preenche, e não troca de lugar à toa. */
  ler() {
    const meus = this.meus(), usados = new Set(), sai = [null, null, null, null, null]; this.escolhas.forEach((c, n) => { if (!c) return; const it = meus.find((i) => String(i.id) === c.id) || meus.find((i) => i.tipo === c.tipo && !usados.has(i)); if (it) { sai[n] = it; usados.add(it); } });
    for (let n = 0; n < 5; n++) { if (sai[n] || this.escolhas[n]) continue; if (n < 2) { const v = this.auto[n] && meus.find((i) => i.id === this.auto[n]); if (v && !usados.has(v) && this.nota('arma', v) > 0 && !(n === 1 && !this.#atira(v) && meus.some((i) => !usados.has(i) && this.#atira(i)))) { sai[n] = v; usados.add(v); } } }
    for (let n = 0; n < 5; n++) { if (sai[n] || this.escolhas[n]) continue; let v = 0, m = null; for (const i of meus) { if (usados.has(i)) continue; let s = this.nota(VAGAS[n], i); if (s && n < 2 && this.#atira(i)) s = n ? s + 6 : s * 0.4; if (s > v) { v = s; m = i; } } if (m) { sai[n] = m; usados.add(m); if (n < 2) this.auto[n] = m.id; } }
    this.quem = sai; return sai;
  }

  /* ---------- desenho ---------- */
  mostrar(s = 2.6) { this.ate = Math.max(this.ate, this.hud.t + s); }
  #pular(b, classe) { b.classList.remove('trocou', 'nega'); void b.offsetWidth; b.classList.add(classe); }
  /** O que está escrito embaixo do desenho: munição, litros, quantidade ou o estado em palavra. */
  detalhe(i) {
    if (!i) return ''; const d = this.sim.dados.itens[i.tipo] || {}; if (d.golpe === 'fogo') { const n = Math.floor(i.carga || 0); let total = 0; try { total = quantas(this.sim.combate, this.sim.jogador, i); } catch { /* arma sem munição própria */ } return total ? t('tela.faixa.mais', { n, r: total }) : t(n === 1 ? 'tela.faixa.bala' : 'tela.faixa.balas', { n }); }
    if (i.liquido) return t('tela.litros', { n: i.liquido.litros.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) }); if (d.pilhas && i.carga !== undefined) return t(i.carga > 0.6 ? 'tela.faixa.pilha_boa' : i.carga > 0.2 ? 'tela.faixa.pilha_meia' : i.carga > 0 ? 'tela.faixa.pilha_fim' : 'tela.faixa.pilha_nada'); if (i.qtd > 1) return `${i.qtd}×`; if (i.cond !== undefined && i.cond <= 0.25) return t('tela.faixa.quebrando'); return '';
  }
  #pintar(b, it, tk) {
    if (b.hidden !== !it) b.hidden = !it; if (tk !== undefined) escrever(b.__tk, tk); if (!it) { b.__tipo = null; b.__item = null; return; } const nome = maiuscula(this.hud.nomeItem(it)); escrever(b.__nome, nome); escrever(b.__sub, this.detalhe(it)); const foto = fotoDoItem(it); if (b.__tipo !== foto) { b.__tipo = foto; trocar(b.__fig, miniaturaDe(foto, { nome })); }
    const c = it.cond === undefined ? 1 : lim(it.cond), n = Math.max(1, Math.ceil(c * 5)), mostra = it.cond !== undefined && it.cond < 0.98 && this.etiquetas(it).some((e) => ['arma', 'ferramenta', 'luz'].includes(e)); if (b.__gasto.hidden === mostra) b.__gasto.hidden = !mostra; if (mostra) [...b.__gasto.children].forEach((x, i) => marcar(x, 'cheio', i < n)); marcar(b, 'gasto', mostra && c < 0.3); marcar(b, 'aceso', !!(it.ligado || it.aceso)); b.setAttribute('aria-label', `${nome} ${b.__sub.textContent}`); b.__item = it;
  }
  /** Quatro vezes por segundo. sit: situação do HUD; completo: tudo à vista. */
  pintar(j, sit, completo) {
    const E = this.tela.entrada; this.ler(); const mudou = this.caraMao !== `${j.maos.dir?.id}|${j.maos.esq?.id}`; ['dir', 'esq'].forEach((m, i) => { const it = j.maos[m]; const novo = it && this.maos[i].__item !== it; this.#pintar(this.maos[i], it); marcar(this.maos[i], 'na-faixa', !!it && this.quem.includes(it)); if (novo && this.caraMao) this.#pular(this.maos[i], 'trocou'); }); if (mudou) { if (this.caraMao) this.mostrar(1.8); this.caraMao = `${j.maos.dir?.id}|${j.maos.esq?.id}`; }
    const caraFaixa = this.quem.map((i) => i?.tipo || '').join(); if (this.caraFaixa !== undefined && caraFaixa !== this.caraFaixa && this.quem.some((i, n) => i && !this.caraFaixa.split(',')[n])) this.mostrar(2.4); this.caraFaixa = caraFaixa;
    this.quem.forEach((it, n) => { const b = this.vagas[n]; this.#pintar(b, it, E.nome(`atalho${n + 1}`)); marcar(b, 'na-mao', !!it && (it === j.maos.dir || it === j.maos.esq)); }); escrever(this.mochilaTecla, E.nome('itens'));
    const quer = this.quem.some(Boolean) && (completo || sit === 'perigo' || this.hud.t < this.ate || !!this.arrastando) && sit !== 'dirigindo' && sit !== 'dormindo'; marcar(this.no, 'com-faixa', quer); this.aberta = quer; marcar(this.no, 'mao-vazia', !j.maos.dir && !j.maos.esq);
  }

  /* ---------- usar ---------- */
  #fazer(c, a) { return this.tela.fazer(c, a); }
  /** Pôr na mão agora. Arma passa na frente do que estiver sendo feito: ninguém termina de comer com um deles na porta. */
  empunhar(it, mao, urgente) { const { acoes } = this.sim; if (acoes.atual && (urgente || this.trocando === acoes.atual)) acoes.cancelar('trocou'); const r = this.#fazer('Equipar', { item: it, mao }); if (r.ok) { tocar('apertar'); this.trocando = acoes.atual; } return r; }
  naMao(it) { const m = this.sim.jogador.maos; return m.dir === it ? 'dir' : m.esq === it ? 'esq' : null; }
  guardar(mao) { const r = this.#fazer('Guardar', { mao }); if (r.ok) tocar('fechar'); return r; }
  usar(n) {
    const j = this.sim.jogador; if (n > 4 || j.agarrado) return; this.ler(); const it = this.quem[n]; this.mostrar(2.8); this.hud.relogios.mao = 0; const b = this.vagas[n];
    if (!it) { const c = this.escolhas[n]; tocar('negar'); return this.hud.resposta(t(c ? 'tela.acabou_isso' : n === 1 && this.quem[0] ? 'tela.sem2.arma2' : `tela.sem2.${VAGAS[n]}`)); }
    const mao = this.naMao(it), e = this.etiquetas(it), tem = (x) => e.includes(x); this.#pular(b, 'trocou'); if (tem('luz') && !tem('arma')) return this.#luz(it, mao); if (tem('curativo')) return this.#curar(it, mao); if (tem('remedio')) { tocar('apertar'); return this.#fazer('TomarRemedio', { item: it }); } if (this.bebe(it) || this.come(it) || it.liquido?.litros > 0) return this.#boca(it, mao); if (mao) return this.guardar(mao); return this.empunhar(it, 'dir', tem('arma'));
  }
  #luz(it, mao) { if (mao) { if (it.ligado || it.aceso) this.#fazer('AcenderLuz', { item: it }); return this.guardar(mao); } tocar('apertar'); if (this.sim.comandos.motivo('AcenderLuz', { item: it })) return this.empunhar(it, 'esq'); return this.#fazer('AcenderLuz', { item: it }); }
  #curar(it, mao) { const f = this.hud.piorFerida(); if (f) { tocar('apertar'); return this.#fazer('TratarFerida', { ferimento: f.id, metodo: 'curativo', item: it }); } if (mao) return this.guardar(mao); this.hud.resposta(t('tela.sem_ferida'), 'neutro'); return this.empunhar(it, 'esq'); }
  #boca(it, mao) { const bebe = this.bebe(it) || it.liquido?.litros > 0, pede = this.hud.nivel(bebe ? 'sede' : 'fome') >= 1; if (pede || mao) { if (mao && !pede) return this.guardar(mao); tocar('apertar'); return this.#fazer(bebe ? 'BeberItem' : 'ComerItem', { item: it }); } this.hud.resposta(t(bebe ? 'tela.faixa.sem_sede' : 'tela.faixa.sem_fome'), 'neutro'); return this.empunhar(it, 'esq'); }
  /** A roda do mouse passa de uma arma para a outra. */
  trocarArma() {
    const j = this.sim.jogador; if (j.agarrado || j.dormindo || j.veiculo != null) return; const agora = performance.now(); if (agora - (this.rodou || 0) < 180) return; this.rodou = agora; this.ler(); this.mostrar(2.4); this.hud.relogios.mao = 0; const [a, b] = this.quem; if (!a && !b) { tocar('negar'); return this.hud.resposta(t('tela.sem2.arma')); } const vai = !b ? 0 : !a ? 1 : this.naMao(a) || this.indo === a ? 1 : 0; const it = this.quem[vai]; if (this.naMao(it)) { tocar('passar'); return this.#pular(this.vagas[vai], 'trocou'); } this.indo = it; this.#pular(this.vagas[vai], 'trocou'); this.empunhar(it, 'dir', true);
  }
  /** Lista do que carrego, para prender num número. */
  escolher(n) { const meus = this.meus().slice(0, 12), r = this.vagas[n].getBoundingClientRect(), l = meus.map((i) => ({ texto: this.hud.nomeItem(i), fn: () => this.definir(n, i) })); if (this.escolhas[n]) l.unshift({ texto: t('tela.faixa.sozinho'), fn: () => this.definir(n, null) }); if (!l.length) return this.hud.resposta(t('tela.nada_comigo')); l.titulo = t('tela.atalho_titulo', { n: n + 1 }); this.hud.abrirOpcoes(null, r.left - 14, r.top - 40 - Math.min(7, l.length) * 34, l); }
  ajustou() { dica(this.mochila, t('tela.mochila.ajuda')); this.mochila.children[1].textContent = t('tela.mochila.titulo'); escrever(this.mochilaTecla, this.tela.entrada.nome('itens')); }
}
