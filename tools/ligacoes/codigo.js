// Conferências do fiscal sobre o código: imports, comandos, eventos, funções vazias, restos de obra e o que cada pasta não pode usar.
import { retornos } from './leitor.js';

export const casa = (partes) => new RegExp(`^${partes.map((p) => (p === null ? '.+' : p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))).join('')}$`);
const naTela = (c) => /^jogo\/(?:ui\/|app\.js$)/.test(c) && !/depuracao/.test(c);
const naMecanica = (c) => /^jogo\/(?:sim|actors|world|core)\//.test(c);
/** Nome antes do ponto: em sim.comandos.executar( devolve 'comandos'. */
const dono = (c, k) => (k.membro ? c.p[k.i - 2]?.v : null);
const primeiro = (mapa, v) => { if (!mapa.has(v.v)) mapa.set(v.v, { arquivo: v.c.caminho, linha: v.l }); };

// ---- imports ---------------------------------------------------------------------------------------------------
export function imports({ P, achar }) {
  const oferece = (c, visto = new Set()) => { if (visto.has(c)) return new Set(); visto.add(c); const s = new Set(c.exporta); for (const r of c.reexporta) { const a = P.codigos.get(P.resolver(c.caminho, r)); if (!a) { s.add('*'); continue; } for (const n of oferece(a, visto)) if (n !== 'default') s.add(n); } return s; };
  for (const c of P.codigos.values()) {
    for (const m of c.importa) {
      if (typeof m.de !== 'string' || m.de.startsWith('node:')) { if (typeof m.de === 'string' && c.caminho.startsWith('jogo/')) achar('import_quebrado', `${c.caminho}>${m.de}`, c.caminho, m.l, `importa "${m.de}", que só existe no Node: o navegador não abre`); continue; }
      const alvo = P.resolver(c.caminho, m.de); if (alvo === null && !c.caminho.startsWith('jogo/') && P.pacotes(c.caminho).has(m.de)) continue; /* ferramenta com package.json próprio */ if (alvo === null) { achar('import_quebrado', `${c.caminho}>${m.de}`, c.caminho, m.l, `importa o pacote "${m.de}", que não está no projeto`); continue; }
      if (!P.existe(alvo)) { achar('import_quebrado', `${c.caminho}>${m.de}`, c.caminho, m.l, `importa ${alvo}, que não existe`); continue; }
      const k = P.codigos.get(alvo); if (!k) continue; const tem = oferece(k); if (!tem.has('*')) for (const n of m.nomes) if (!tem.has(n.de)) achar('import_quebrado', `${c.caminho}>${m.de}#${n.de}`, c.caminho, m.l, `importa "${n.de}" de ${alvo}, que não exporta esse nome`);
    }
    // new URL('./x.js', import.meta.url) e new Worker('/x.js')
    for (const k of c.chamadas) if (k.novo && (k.nome === 'Worker' || (k.nome === 'URL' && k.args[1] && c.eh(k.args[1][0], 'import')))) { const s = k.args[0] && k.args[0][1] - k.args[0][0] === 1 ? c.p[k.args[0][0]] : null; if (s?.t !== 'str' || !/\.\w+$/.test(s.v)) continue; const a = P.resolver(c.caminho, s.v); if (a && !P.existe(a)) achar('import_quebrado', `${c.caminho}>${s.v}`, c.caminho, k.l, `abre ${a}, que não existe`); }
  }
  for (const g of P.paginas) { const pasta = g.caminho; for (const m of g.texto.matchAll(/<(?:script|link|img|audio|source)\b[^>]*?\b(?:src|href)=["']([^"']+)["']/g)) { if (/^(?:data|https?|blob|#)/.test(m[1])) { if (/^https?:/.test(m[1])) achar('import_quebrado', `${pasta}>${m[1]}`, pasta, linhaDe(g.texto, m.index), `carrega ${m[1]} da internet: o jogo precisa funcionar sozinho`); continue; } const a = P.resolver(pasta, m[1].startsWith('/') || m[1].startsWith('.') ? m[1] : `./${m[1]}`); if (!P.existe(a)) achar('import_quebrado', `${pasta}>${m[1]}`, pasta, linhaDe(g.texto, m.index), `carrega ${a}, que não existe`); } }
  for (const g of P.estilos) for (const m of g.texto.matchAll(/(?:url\(|@import\s+)\s*["']?([^"')\s;]+)/g)) { if (/^(?:data:|#|%23|blob:)/.test(m[1]) || m[1] === 'url(') continue; if (/^https?:/.test(m[1])) { achar('import_quebrado', `${g.caminho}>${m[1]}`, g.caminho, linhaDe(g.texto, m.index), `busca ${m[1]} na internet`); continue; } const a = P.resolver(g.caminho, m[1].startsWith('/') || m[1].startsWith('.') ? m[1] : `./${m[1]}`); if (!P.existe(a)) achar('import_quebrado', `${g.caminho}>${m[1]}`, g.caminho, linhaDe(g.texto, m.index), `usa ${a}, que não existe`); }
}
/** Arquivo do jogo que nenhuma página alcança: está escrito, mas nunca roda. Diz só a ponta de cada pedaço solto. */
export function soltos({ P, achar }) {
  const vaiPara = new Map(), chamado = new Map(); for (const c of P.jogo) { const l = new Set(); const por = (a) => { if (a && a !== c.caminho && P.codigos.has(a)) { l.add(a); if (!chamado.has(a)) chamado.set(a, new Set()); chamado.get(a).add(c.caminho); } }; for (const m of c.importa) if (typeof m.de === 'string') por(P.resolver(c.caminho, m.de)); for (const r of c.reexporta) por(P.resolver(c.caminho, r)); for (const k of c.p) if (k.t === 'str' && /\.m?js$/.test(k.v)) por(P.resolver(c.caminho, k.v)); vaiPara.set(c.caminho, l); }
  const visto = new Set(); const seguir = (a, conta = visto) => { const fila = [a]; while (fila.length) { const x = fila.pop(); if (!x || conta.has(x) || !P.codigos.has(x)) continue; conta.add(x); for (const y of vaiPara.get(x) || []) fila.push(y); } };
  for (const g of P.paginas) for (const m of g.texto.matchAll(/(?:src=|from\s*|import\s*\(?\s*|import\s*\([^)]*?[?:]\s*(?:"[^"]*"\s*:\s*)?)["']([^"']+\.m?js)["']/g)) seguir(P.resolver(g.caminho, /^[./]/.test(m[1]) ? m[1] : `./${m[1]}`)); for (const g of P.paginas) for (const m of g.texto.matchAll(/import\s*\(((?:[^()]|\((?:[^()]|\([^()]*\))*\))*)\)/g)) for (const q of m[1].matchAll(/["']([^"']+\.m?js)["']/g)) seguir(P.resolver(g.caminho, /^[./]/.test(q[1]) ? q[1] : `./${q[1]}`)); /* import(conta ? 'a.js' : 'b.js') */ if (!visto.size) return { alcancados: 0 };
  const fora = P.jogo.map((c) => c.caminho).filter((c) => !visto.has(c)); const dito = new Set(); const pontas = fora.filter((c) => ![...(chamado.get(c) || [])].some((q) => !visto.has(q)));
  for (const c of [...pontas, ...fora]) { if (dito.has(c)) continue; const junto = new Set(); seguir(c, junto); const novos = [...junto].filter((x) => !visto.has(x) && !dito.has(x)); for (const x of novos) dito.add(x); achar('arquivo_solto', c, c, 1, `nenhuma página do jogo carrega este arquivo${novos.length > 1 ? `, nem ${novos.length === 2 ? 'o outro que só ele usa' : `os outros ${novos.length - 1} que só ele usa`}` : ''}: está escrito e nunca roda`); }
  return { alcancados: visto.size, soltos: fora.length };
}
export const linhaDe = (texto, i) => { let l = 1; for (let j = 0; j < i; j++) if (texto[j] === '\n') l++; return l; };

// ---- comandos --------------------------------------------------------------------------------------------------
const NOME_COMANDO = /^[A-Z][a-z]+(?:[A-Z][a-z]+)*$/;
/** Nomes que o cabeçalho do arquivo promete: "Comandos daqui: Atacar { ang }, Empurrar". */
function prometidos(c) { const l = []; for (let i = 0; i < c.notas.length; i++) { const m = /Comandos?(?: daqui)?:\s*(.*)$/s.exec(c.notas[i].v); if (!m) continue; let s = m[1]; for (let j = i + 1; j < c.notas.length && c.notas[j].l === c.notas[j - 1].l + 1; j++) s += ` ${c.notas[j].v}`; s = s.replace(/\{[^}]*\}|\((?:[^()]|\([^)]*\))*\)/g, ' '); s = s.split(/\.(?:\s|$)/)[0]; for (const n of s.split(/[,;]| e /)) if (NOME_COMANDO.test(n.trim())) l.push({ nome: n.trim(), l: c.notas[i].l }); } return l; }

export function comandos({ P, vivo, achar }) {
  const { projeto } = P; const reg = new Map(), usos = [], opcoes = [], cru = [];
  for (const c of P.jogo) for (const k of c.chamadas) {
    if (!k.args.length || k.novo) continue; const d = dono(c, k);
    if (k.nome === 'registrar' && k.args.length >= 2 && d !== 'interacoes') cru.push([c, ...k.args[0]]);
    else if ((k.nome === 'executar' || k.nome === 'motivo') && d === 'comandos') usos.push([c, ...k.args[0]]);
  }
  for (const v of projeto.seguir(cru).exatos) if (!v.longe || NOME_COMANDO.test(v.v)) primeiro(reg, v);
  const escrito = new Map(reg); if (vivo?.ligou) { reg.clear(); for (const x of vivo.comandos) if (!reg.has(x.nome)) reg.set(x.nome, { arquivo: x.arquivo, linha: x.linha }); }
  // { texto, comando: X, args }: o que interação, item, painel e NPC oferecem
  for (const c of P.jogo) for (let i = 0; i < c.p.length; i++) { if (c.p[i].t !== 'id' || c.p[i].v !== 'comando' || !c.eh(c.dono[i], '{') || !(c.eh(i - 1, '{') || c.eh(i - 1, ','))) continue; if (c.eh(i + 1, ':')) opcoes.push([c, i + 2, c.fimDe(i + 2)]); else if (c.eh(i + 1, ',') || c.eh(i + 1, '}')) opcoes.push([c, i, i + 1]); }
  // sis.LISTA.push((v, por) => por('id', 'Comando')): quem percorre a LISTA entrega a sua função de oferecer, por(id, comando), a cada um que se inscreveu
  for (const c of P.jogo) for (const k of c.chamadas) {
    if (k.membro || k.novo || k.args.length < 2) continue; const d = c.achar(k.nome, k.i), a = d?.tipo === 'param' ? d.fn.ini : -1; if (a < 4 || !d.fn.seta || !c.eh(a - 1, '(') || c.p[a - 2].v !== 'push' || c.p[a - 4].t !== 'id') continue; const lista = c.p[a - 4].v;
    for (const q of P.jogo) for (const x of q.chamadas) { if (x.membro || !x.args[d.n] || x.args[d.n][1] - x.args[d.n][0] !== 1) continue; const f = q.achar(x.nome, x.i), g = q.p[x.args[d.n][0]]; if (f?.tipo !== 'elemento' || !q.p.slice(...f.expr).some((z) => z.t === 'id' && z.v === lista)) continue;
      const oferece = q.funcoes.find((z) => z.nome === g.v && z.forma === 'local'), n = oferece ? oferece.params.findIndex(([y]) => q.p[y].v === 'comando') : -1; if (n >= 0 && k.args[n] && opcoes.some(([w, y]) => w === q && y > oferece.corpo[0] && y < oferece.corpo[1])) opcoes.push([c, ...k.args[n]]); }
  }
  const feitos = projeto.seguir(usos), oferecidos = projeto.seguir(opcoes); const contrato = P.contrato.comandos; const semRegistro = new Set();
  const deCasa = (v) => { const r = escrito.get(v.v); return !!r && v.c.importa.some((m) => typeof m.de === 'string' && P.resolver(v.c.caminho, m.de) === r.arquivo); };
  const reclamar = (v, oque) => { if (v.numero || reg.has(v.v) || deCasa(v) || (v.longe && !NOME_COMANDO.test(v.v)) || semRegistro.has(`${v.v}|${v.c.caminho}`)) return; semRegistro.add(`${v.v}|${v.c.caminho}`); achar('comando_sem_registro', v.v, v.c.caminho, v.l, `${oque} o comando ${v.v}, que nenhum sistema registra${contrato.has(v.v) ? ' (está combinado no contrato)' : ''}`); };
  for (const v of feitos.exatos) reclamar(v, 'executa'); for (const v of oferecidos.exatos) reclamar(v, 'oferece');
  for (const m of [...feitos.moldes, ...oferecidos.moldes]) if (m.partes.some((x) => x && x.length > 2) && ![...reg.keys()].some((n) => casa(m.partes).test(n))) achar('comando_sem_registro', m.partes.map((x) => x ?? '*').join(''), m.c.caminho, m.l, `monta o nome de comando "${m.partes.map((x) => x ?? '…').join('')}", e nenhum comando registrado combina`);
  if (vivo?.ligou) for (const o of vivo.interacoes) if (o.comando && !reg.has(o.comando) && ![...semRegistro].some((x) => x.startsWith(`${o.comando}|`))) { semRegistro.add(`${o.comando}|`); achar('comando_sem_registro', o.comando, 'jogo/sim/interacoes.js', 0, `a interação com ${o.alvo} oferece o comando ${o.comando}, que nenhum sistema registra`); }
  const citado = new Set([...semRegistro].map((x) => x.split('|')[0]));
  for (const [n, l] of contrato) if (!reg.has(n) && !citado.has(n)) achar('comando_sem_registro', n, 'docs/CONTRATO.md', l, `o contrato combina o comando ${n} e nenhum sistema registra`);
  for (const c of P.jogo) for (const x of prometidos(c)) if (!reg.has(x.nome) && !citado.has(x.nome) && !contrato.has(x.nome)) achar('comando_sem_registro', x.nome, c.caminho, x.l, `o cabeçalho do arquivo anuncia o comando ${x.nome} e ninguém registra`);

  // Alcance: a pessoa chega ao comando por uma tela, tecla ou interação?
  const daTela = new Set(feitos.exatos.filter((v) => naTela(v.c.caminho)).map((v) => v.v)); const daOpcao = new Set(oferecidos.exatos.map((v) => v.v)); if (vivo?.ligou) for (const o of vivo.interacoes) if (o.comando) daOpcao.add(o.comando);
  for (const c of P.jogo) if (naTela(c.caminho)) for (const k of c.p) if (k.t === 'str' && reg.has(k.v)) daTela.add(k.v);   // tabela de teclas, atalhos
  for (const m of feitos.moldes) if (naTela(m.c.caminho)) for (const n of reg.keys()) if (casa(m.partes).test(n)) daTela.add(n); for (const m of oferecidos.moldes) for (const n of reg.keys()) if (casa(m.partes).test(n)) daOpcao.add(n);
  // Conversa: a fala escolhida (dialogos.json) cai num case 'id' ou num método _id, e é ele que executa o comando.
  const falas = new Set(Object.keys(P.dados.dialogos?.valor?.opcoes || {})); const pelaFala = (c, i) => { const f = c.funcaoEm(i); if (!f) return false; if (f.nome?.startsWith('_') && falas.has(f.nome.slice(1))) return true; for (let q = i; q > f.corpo[0]; q--) if (c.eh(q, 'case')) return c.p[q + 1]?.t === 'str' && falas.has(c.p[q + 1].v); return false; };
  if (falas.size) for (const c of P.jogo) for (const k of c.chamadas) if (k.nome === 'executar' && dono(c, k) === 'comandos' && k.args[0]?.[1] - k.args[0]?.[0] === 1 && c.p[k.args[0][0]].t === 'str' && pelaFala(c, k.i)) daTela.add(c.p[k.args[0][0]].v);
  const generica = P.jogo.some((c) => naTela(c.caminho) && c.chamadas.some((k) => k.nome === 'executar' && k.args[0] && /comando/.test(c.p.slice(...k.args[0]).map((x) => x.v).join('')))) || P.jogo.some((c) => naTela(c.caminho) && c.chamadas.some((k) => { /* fazer(nome, args) { executar(nome, args) } e, em outra tela, fazer(opcao.comando, opcao.args) */ if (k.nome !== 'executar' || dono(c, k) !== 'comandos' || !k.args[0] || k.args[0][1] - k.args[0][0] !== 1) return false; const d = c.achar(c.p[k.args[0][0]].v, k.args[0][0]); return d?.tipo === 'param' && d.fn.nome && P.jogo.some((q) => naTela(q.caminho) && q.chamadas.some((x) => x.nome === d.fn.nome && x.args[d.n] && /\.comando$/.test(q.p.slice(...x.args[d.n]).map((y) => y.v).join('')))); }));
  const presos = []; for (const [n, o] of reg) { if (daTela.has(n)) continue; if (daOpcao.has(n)) { if (!generica) presos.push(n); continue; } const porDentro = feitos.exatos.some((v) => v.v === n); achar('comando_sem_alcance', n, o.arquivo, o.linha, `o comando ${n} funciona, mas nenhuma tela, tecla ou interação leva a pessoa até ele${porDentro ? ' (só o próprio código da simulação chama)' : ''}`); }
  if (presos.length) achar('comando_sem_alcance', 'interacoes', 'jogo/ui/tela.js', 1, `nenhuma tela executa a opção escolhida numa interação (sim.comandos.executar(opcao.comando, opcao.args)): ${presos.length} comando(s) ficam sem saída: ${presos.slice(0, 12).join(', ')}${presos.length > 12 ? '…' : ''}`);
  return { registrados: reg.size, usados: new Set(feitos.exatos.map((v) => v.v)).size, oferecidos: daOpcao.size };
}

// ---- eventos ---------------------------------------------------------------------------------------------------
export function eventos({ P, vivo, achar }) {
  const cruEmite = [], cruOuve = [];
  for (const c of P.jogo) { if (/depuracao/.test(c.caminho)) continue; for (const k of c.chamadas) { if (!k.args.length || k.novo) continue; const d = dono(c, k); if (k.nome === 'emitir' && d !== 'som' && !c.eh(k.args[0][0], '{')) cruEmite.push([c, ...k.args[0]]); if (k.nome === 'vivo' && k.args[2]) for (let q = k.args[2][0]; q < k.args[2][1]; q++) if (c.p[q].v === 'eventos' && c.eh(q + 1, ':') && c.eh(q + 2, '[')) { for (let z = q + 3; z < c.par[q + 2]; z++) if (c.p[z].t === 'str') cruOuve.push([c, z, z + 1]); } /* painel vivo: redesenha quando um destes acontece */ if (k.nome === 'em' && !k.membro && c.funcoes.some((f) => f.nome === 'em' && f.seta && c.achar('em', k.i))) continue; /* função do próprio arquivo que por acaso se chama em() */ if (k.nome === 'em' && k.args.length >= 2 && (d === 'eventos' || c.p[k.args[0][0]].t === 'str' || c.p[k.args[0][0]].t === 'tpl')) cruOuve.push([c, ...k.args[0]]); } }
  const emite = P.projeto.seguir(cruEmite), ouve = P.projeto.seguir(cruOuve); const nomes = (r, extra) => { const s = new Map(); for (const v of r.exatos) if (!v.numero) primeiro(s, v); for (const x of extra) if (!s.has(x)) s.set(x, { arquivo: '', linha: 0 }); return s; };
  const emitidos = nomes(emite, vivo?.ligou ? Object.keys(vivo.emitidos) : []), ouvidos = nomes(ouve, []); if (vivo?.ligou) for (const x of vivo.ouvintes) if (!ouvidos.has(x.nome)) ouvidos.set(x.nome, x);
  const tem = (mapa, r, n) => mapa.has(n) || r.moldes.some((m) => m.partes.some((x) => x && x.length > 1) && casa(m.partes).test(n));
  for (const [n, l] of P.contrato.eventos) { const e = tem(emitidos, emite, n), o = tem(ouvidos, ouve, n); if (!e) achar('evento_sem_emissor', n, 'docs/CONTRATO.md', l, `ninguém emite o evento "${n}"${o ? `, mas ${ouvidos.get(n)?.arquivo || 'alguém'} espera por ele` : ''}`); if (!o) { const d = emitidos.get(n); achar('evento_sem_ouvinte', n, d?.arquivo || 'docs/CONTRATO.md', d?.linha || l, `ninguém ouve o evento "${n}"${e ? ': ele sai e nada na tela, no som ou nos sistemas reage' : ''}`); } }
  for (const v of ouve.exatos) if (!v.longe && v.v !== '*' && !P.contrato.eventos.has(v.v) && !tem(emitidos, emite, v.v)) achar('evento_sem_emissor', v.v, v.c.caminho, v.l, `espera o evento "${v.v}", que ninguém emite (e que não está na tabela do contrato)`);
  return { emitidos: emitidos.size, ouvidos: ouvidos.size, contrato: P.contrato.eventos.size };
}

// ---- leituras combinadas entre sistemas e telas ----------------------------------------------------------------
export function leituras({ P, vivo, achar }) {
  if (!vivo?.ligou) return {}; const tem = (s, m) => vivo.sistemas[s]?.includes(m); let n = 0;
  for (const [c, { l }] of P.contrato.leituras) { const [s, m] = c.split('.'); n++; if (!vivo.sistemas[s]) achar('leitura_ausente', c, 'docs/CONTRATO.md', l, `o contrato promete sim.${c} às telas e sim.${s} não existe`); else if (!tem(s, m)) achar('leitura_ausente', c, 'docs/CONTRATO.md', l, `o contrato promete sim.${c} às telas e o sistema ${s} não tem isso`); }
  for (const c of P.jogo) for (const k of c.chamadas) { if (!k.membro || !c.eh(k.i - 1, '.') || k.abre !== k.i + 1 || c.p[k.i - 2]?.t !== 'id' || !c.eh(k.i - 3, '.') || c.p[k.i - 4]?.v !== 'sim' || c.p[k.i - 4].t !== 'id') continue; const s = c.p[k.i - 2].v; if (!vivo.sistemas[s] || P.contrato.leituras.has(`${s}.${k.nome}`)) continue; n++; if (tem(s, k.nome)) continue;
    let guarda = false; for (let i = Math.max(0, k.i - 60); i < k.i - 1 && !guarda; i++) guarda = c.p[i].v === k.nome && c.eh(i - 1, '.') && c.p[i - 2]?.v === s && !c.eh(i + 1, '(');   // typeof sim.x.y === 'function' antes de chamar
    achar('leitura_ausente', `${s}.${k.nome}`, c.caminho, k.l, guarda ? `só usa sim.${s}.${k.nome}() se existir, e não existe: este trecho nunca acontece` : `chama sim.${s}.${k.nome}(), que não existe: vai dar erro quando chegar aqui`); }
  return { conferidas: n };
}

// ---- função vazia, sistema oco e restos de obra ----------------------------------------------------------------
const CAMADA = new Set(['preparar', 'ligar', 'desligar', 'quadro', 'opcoes']); const LITERAL = new Set(['null', 'true', 'false', 'undefined', 'NaN', 'Infinity']);
export const RESTO = [[/\bTODO\b(?!S)(?=\s*[:(\-]|\s*$|\s+[a-zà-ú])/, 'TODO'], [/\b(?:FIXME|XXX|HACK)\b/, 'marca de conserto'], [/molde inicial/i, 'molde inicial'], [/\bem obra\b/i, 'em obra'], [/chega(?:m)? (?:em|logo em) seguida/i, 'chega em seguida'], [/\bem breve\b/i, 'em breve'], [/\bprovis[óo]ri[oa]s?\b/i, 'provisório'], [/\bpor enquanto\b/i, 'por enquanto'], [/\bplaceholder\b/i, 'texto de lugar'], [/\bstub\b/i, 'stub'], [/lorem ipsum/i, 'lorem ipsum'], [/n[ãa]o implementad[oa]/i, 'não implementado'], [/\bimplementar (?:depois|mais tarde)\b/i, 'implementar depois'], [/ainda (?:n[ãa]o (?:est[áa] pront[oa]|foi feit[oa])|falta fazer)/i, 'ainda não feito'], [/^\s*pass\s*$/, 'pass']];
const resto = (s) => RESTO.find(([re]) => re.test(s))?.[1];
export function vazias({ P, achar }) {
  const pais = new Set(); for (const c of P.jogo) for (const k of c.classes) if (k.pai) pais.add(k.pai); let n = 0; const lidas = new Set([...P.contrato.leituras.keys()].map((c) => c.split('.')[1]));
  for (const c of P.codigos.values()) {
    if (!/^(?:jogo\/|servidor)/.test(c.caminho)) continue;
    for (const k of c.classes) if (k.vazia && !/Error$/.test(k.pai || '')) achar('funcao_vazia', k.nome || 'classe', c.caminho, k.l, `a classe ${k.nome} não tem nada dentro`);
    for (const f of c.funcoes) {
      n++; if (f.classe && pais.has(f.classe.nome)) continue; const [a, b] = f.corpo; const nome = f.classe?.nome ? `${f.classe.nome}.${f.nome}` : f.nome;
      if (f.bloco && a >= b) {
        if (f.nome === 'constructor') continue;
        if (f.classe && /^jogo\/render\//.test(c.caminho) && CAMADA.has(f.nome) && c.funcoes.filter((g) => g.classe === f.classe && g.corpo[1] > g.corpo[0]).length >= 3) continue;   // camada do visual que não precisa desta etapa
        if (!f.nome || f.forma === 'solta') { // recado vazio: só é defeito num botão
          const q = c.chamadas.find((k) => /^(?:botao|botaoIcone)$/.test(k.nome) && k.args.some(([x, y]) => x <= f.ini && f.ini < y && y - x <= 6)); if (q) achar('funcao_vazia', `botao:${c.caminho}:${q.l}`, c.caminho, q.l, 'botão que não faz nada quando apertado'); continue; }
        const d = c.dono[f.ini]; if (f.seta && !/^(?:on[a-z]+|executar|fazer|pronto|pode)$/.test(f.nome) && (c.eh(d, '(') || (c.eh(d, '{') && (c.eh(d - 1, 'return') || c.eh(d - 1, '(') || c.eh(d - 1, ','))))) continue;   // valor padrão de parâmetro e recado que o chamador não quis dar
        if (f.seta && !['campo', 'metodo', 'local', 'membro'].includes(f.forma)) continue; if (f.seta && f.forma === 'local' && c.atrib.has(f.nome)) continue;   // valor inicial, trocado depois
        if (/^on[a-z]+$/.test(f.nome || '') || f.forma !== 'local' || !f.seta) { if (f.seta && f.forma === 'campo' && c.atrib.get(f.nome)?.length > 1) continue; achar('funcao_vazia', nome, c.caminho, f.l, `${/^on[a-z]+$/.test(f.nome) ? `o botão ou campo com ${f.nome}` : `a função ${nome}`} está vazia`); } else achar('funcao_vazia', nome, c.caminho, f.l, `a função ${nome} está vazia`);
      } else if (naMecanica(c.caminho) && f.classe && !f.seta && f.nome !== 'constructor') {
        const r = retornos(c, f); if (r.length !== 1 || a !== r[0][0] - 1) continue; const [x, y] = r[0]; if (y < b - 1) continue; let fixo = true; for (let i = x; i < y; i++) { const k = c.p[i]; if (k.t === 'id' && !LITERAL.has(k.v) && !c.eh(i + 1, ':')) { const d = c.achar(k.v, i); if (!(d?.tipo === 'valor' && d.escopo[0] === 0 && y === x + 1 && d.expr && /^(?:Object|\{|\[)$/.test(c.p[d.expr[0]].v))) { fixo = false; break; } } else if (k.t === 'tpl') { fixo = false; break; } }
        const mole = c.p[x].v === '[' || c.p[x].v === '{' || c.p[x].v === 'null' || y > x + 1 || c.p[x].t === 'id' && !LITERAL.has(c.p[x].v); if (fixo && (f.params.length || (mole && (f.marcas?.has('get') || lidas.has(f.nome))))) achar('funcao_vazia', nome, c.caminho, f.l, `a função ${nome} devolve sempre ${c.p.slice(x, Math.min(y, x + 6)).map((k) => (k.t === 'str' ? `'${k.v}'` : k.v)).join('')}${y > x + 6 ? '…' : ''}${f.params.length ? ' e ignora o que recebe' : ''}: parece fachada`);
      }
    }
    for (const k of c.notas) { const partes = k.v.split('\n'); partes.forEach((s, i) => { const q = resto(s); if (q) achar('provisorio', `${c.caminho}:${q}`, c.caminho, k.l + i, `comentário de obra por terminar (${q}): "${s.trim().slice(0, 110)}"`); }); }
    for (let i = 0; i < c.p.length; i++) { const k = c.p[i]; if (k.t !== 'str' || k.v.length < 4) continue; if (/^(?:placeholder|XXX)$/.test(k.v)) continue; const q = resto(k.v); if (q && q !== 'por enquanto' && q !== 'provisório' && q !== 'em obra') achar('provisorio', `${c.caminho}:${q}`, c.caminho, k.l, `texto provisório no código (${q}): "${k.v.slice(0, 110)}"`); }
  }
  return { funcoes: n };
}

// ---- o que a simulação não pode tocar --------------------------------------------------------------------------
const SOLTOS = new Set(['document', 'window', 'localStorage', 'sessionStorage', 'navigator', 'requestAnimationFrame', 'cancelAnimationFrame', 'HTMLElement', 'HTMLCanvasElement', 'AudioContext', 'alert', 'WebGLRenderingContext', 'Image', 'OffscreenCanvas', 'THREE']);
const MEMBROS = { Math: ['random'], Date: ['now'], performance: ['now', 'timeOrigin'], crypto: ['getRandomValues', 'randomUUID'] };
export function limites({ P, achar }) {
  let n = 0; for (const c of P.jogo) {
    if (!naMecanica(c.caminho)) continue; n++; const vistos = new Set(); const por = (oque, l, porque) => { if (vistos.has(oque)) return; vistos.add(oque); achar('fora_do_lugar', `${c.caminho}:${oque}`, c.caminho, l, `usa ${oque}: ${porque}`); };
    for (let i = 0; i < c.p.length; i++) {
      const k = c.p[i]; if (k.t !== 'id' || c.eh(i - 1, '.') || c.eh(i - 1, '?.')) continue;
      if (MEMBROS[k.v] && c.eh(i + 1, '.') && MEMBROS[k.v].includes(c.p[i + 2]?.v)) por(`${k.v}.${c.p[i + 2].v}`, k.l, k.v === 'Math' || k.v === 'crypto' ? 'sorteio aqui só por sim.sementes.para(nome), senão a mesma semente não dá o mesmo jogo' : 'a simulação só conhece o próprio relógio');
      else if (k.v === 'Date' && c.eh(i - 1, 'new')) por('new Date', k.l, 'a simulação só conhece o próprio relógio');
      else if (SOLTOS.has(k.v) && !c.eh(i + 1, ':') && !c.achar(k.v, i) && !c.importa.some((m) => m.nomes.some((x) => x.para === k.v)) && !(c.eh(i - 1, 'typeof')) && !(c.p[i - 1]?.t === 'id' && ['class', 'function'].includes(c.p[i - 1].v))) por(k.v, k.l, 'esta pasta roda no Node, sem página');
    }
    for (const m of c.importa) { const a = P.resolver(c.caminho, m.de); if (/three/.test(m.de || '')) por(`import ${m.de}`, m.l, 'three.js só em render/ e na vitrine'); else if (a && /^jogo\/(?:ui|render|audio)\//.test(a)) por(`import ${a}`, m.l, 'a simulação não pode depender de tela, visual ou som'); }
  } return { arquivos: n };
}

// ---- a simulação de pé -----------------------------------------------------------------------------------------
export function viva({ vivo, achar }) {
  if (!vivo) return {}; for (const e of vivo.erros) achar('simulacao', e.fatal ? 'nao_monta' : e.texto.slice(0, 60), e.arquivo || 'jogo/sim/simulacao.js', e.linha || 0, `${e.fatal ? 'o jogo não monta sem janela: ' : ''}${e.texto}`);
  for (const f of vivo.falhas || []) achar('simulacao', `${f.sistema}.${f.metodo}`, f.arquivo || 'jogo/sim/simulacao.js', f.linha, `o sistema ${f.sistema} deu erro em ${f.metodo} (${f.vezes} vez(es)): ${f.erro}`);
  for (const f of vivo.interacoesRuins || []) achar('simulacao', `interacao:${f.id}`, f.arquivo || 'jogo/sim/interacoes.js', f.linha, `perguntar o que dá para fazer com ${f.id} dá erro${f.quantos > 1 ? ` (e com mais ${f.quantos - 1})` : ''}: ${f.erro}`);
  if (vivo.estourou) achar('simulacao', 'demorou', 'jogo/sim/simulacao.js', 0, `em ${Math.round(vivo.ms / 1000)} s não deu para montar o jogo, andar um pouco e perguntar o que cada móvel e item oferece: parte das ligações ficou sem conferir`);
  return { ligou: vivo.ligou, ms: vivo.ms, tempos: vivo.tempos, minutosDeJogo: vivo.minutosDeJogo };
}
