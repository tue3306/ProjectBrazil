// O que a pessoa vê e ouve andando a pé, sem abrir o jogo. Anda por ruas de verdade e anota cena montada, bicho e acontecimento que entram na tela.
//   node tools/medir-cenarios.mjs --pasta C:/tmp/medida --regiao suburbio --semente 1 --horas 3 --segundos 50    (uma fatia; chame de novo para continuar)
//   node tools/medir-cenarios.mjs --pasta C:/tmp/medida --resumo                                                  (junta tudo o que há na pasta)
// Tela: zoom de fábrica (13,4 m de altura, 16:9). Quem persegue a pessoa por mais de 3 s é tirado, como se ela tivesse resolvido.
import fs from 'node:fs'; import path from 'node:path'; import v8 from 'node:v8';
import { dados, ctx } from '../tests/apoio.js';
import { Simulacao } from '../jogo/sim/simulacao.js';
import { geradorNaHora } from '../jogo/world/geradores.js';
import { registrarDepuracao } from '../jogo/sim/depurar.js';
import { detalhar } from '../jogo/sim/celular_rota.js';
import { Sorteio, mistura } from '../jogo/core/sementes.js';
import { dadosDoMapa } from '../jogo/world/mapas.js';
const a = process.argv.slice(2), op = (n, p) => { const i = a.indexOf(`--${n}`); return i < 0 ? p : a[i + 1]; }, PASTA = op('pasta', '.');
fs.mkdirSync(PASTA, { recursive: true });
/** Setor gerado fica guardado em disco: a fatia seguinte não gera de novo. --setores muda a pasta (jogue fora se a geração mudar). */
const SETORES = op('setores', path.join(PASTA, '..', 'setores')); fs.mkdirSync(SETORES, { recursive: true });
let tGera = 0;
const comMemoria = (g, sem) => ({ agora(sx, sz) { const f = path.join(SETORES, `${sem}_${sx}_${sz}.bin`); if (fs.existsSync(f)) return v8.deserialize(fs.readFileSync(f)); const u = performance.now(), s = g.agora(sx, sz); tGera += performance.now() - u; fs.writeFileSync(f, v8.serialize(s)); return s; } });
const ALTURA = 13.4, LARG = (ALTURA * 16) / 9, SE = Math.sin((40 * Math.PI) / 180), Q = Math.SQRT1_2;
/** Cabe na tela com a câmera de fábrica centrada na pessoa? */
const RAIO = Number(op('raio', 600));
const naTela = (dx, dz, folga = 0) => Math.abs(dx * Q - dz * Q) <= LARG / 2 + folga && Math.abs(dx * Q + dz * Q) * SE <= ALTURA / 2 + folga;
/** Peso de cada marca: 3 já é cena sozinha; as outras somam. */
const MARCA = { pilha_corpos: 3, helicoptero_caido: 3, corpo_coberto: 1.2, corpo_ensacado: 1.2, corpo: 1.6, corpo_animal: 1.2, ossada: 0.7, cova: 0.8, cruz_madeira: 0.4, barricada_tabuas: 0.8, sacos_areia: 0.6, bloqueio_policia: 1.2, cavalete_farpado: 1, maca: 1, caixao: 1.6, mala_aberta: 0.8, mochila_largada: 0.5, boneca_pano: 0.5, triciclo: 0.4, cadeira_rodas: 0.6, vela_acesa: 0.5, imagem_santo: 0.5, barraca_campanha: 1.2, fogueira: 0.8, tronco_queimado: 0.5, cinzas: 0.25, poca_sangue: 0.25, marca_arrasto: 0.4, sapato_perdido: 0.15, roupa_espalhada: 0.2, carrinho_mercado: 0.4, armadilha_latas: 0.4, lencol_socorro: 1.5, holofote: 0.5, cartaz: 0.15, bilhete: 0.3, tambor_fogo: 1, churrasqueira: 0.4, barraca_feira: 0.5 };
const RUIDO = new Set(['caminhar', 'correr', 'agachado', 'passo_arrastado', 'gemido', 'ronco', 'porta', 'golpe', 'pulo', 'chuva', 'corpo_cai', 'conversa', 'casco', 'chiado_rato', 'estalo', 'batida_porta', 'tosse', 'coaxar', 'cavar']);

/** O que não muda nada do que se vê andando, e é o que mais custa. --inteiro liga tudo. */
const LEVE = ['energia', 'cheiro', 'lume', 'construcao', 'corpo', 'saude', 'infeccao', 'mente', 'sono', 'plantio', 'cozinha', 'desgaste', 'chefes', 'sino', 'improviso', 'agua'];
async function fatia() {
  const regiao = op('regiao', 'suburbio'), semente = op('semente', '1'), horas = Number(op('horas', 3)), limite = Number(op('segundos', 50)) * 1000, t0 = performance.now(), id = `${regiao}-${semente}${op('dif') ? '-' + op('dif') : ''}`, arq = path.join(PASTA, `${id}.json`), arqS = path.join(PASTA, `${id}.salvo.json`);
  const velho = fs.existsSync(arq) ? JSON.parse(fs.readFileSync(arq, 'utf8')) : null; if (velho?.pronto) { console.log(id, 'pronto'); return; }
  const gerador = comMemoria(geradorNaHora(ctx(`medida-${semente}`)), semente); let sim, r = velho;
  if (velho && fs.existsSync(arqS)) sim = await Simulacao.carregar(JSON.parse(fs.readFileSync(arqS, 'utf8')), { dados, gerador });
  else {
    const D = dadosDoMapa(dados), i = D.regioes[regiao].inicios[0]; const { montarOpcoes } = await import('../jogo/sim/opcoes.js'); const opcoes = { ...montarOpcoes(dados, op('dif', 'padrao')), populacao: Number(op('populacao', 0.15)) }; /* pouca gente infectada: aqui se mede cenário, e ela é o que mais pesa na conta */ sim = new Simulacao({ dados, semente: `medida-${semente}`, opcoes, gerador }); await sim.comecar({ pessoa: { nome: 'Dalva Rocha', profissao: 'desempregado', tracos: [] }, lugar: { x: i.x, z: i.z, procurar: true } });
    r = { id, regiao, semente, s: 0, andou: 0, casa: [sim.jogador.x, sim.jogador.z], perto: {}, cenas: [], bichos: {}, bichosL: [], acont: [], sons: [], nomes: {}, montadas: {}, vistos: {}, ameacas: 0, falhas: [], fogo: [] };
  }
  registrarDepuracao(sim); if (!a.includes('--inteiro')) for (const n of LEVE) if (sim[n]) { sim[n].passo = () => {}; if (n !== 'energia') sim[n].minuto = () => {}; } const j = sim.jogador, so = new Sorteio(mistura('andar', id, Math.floor(r.s))), vistos = new Set(Object.keys(r.vistos)); let rota = [], ultimo = { x: j.x, z: j.z, t: r.s }, tMede = 0, tAlvo = 0, perseg = new Map(), minuto = -1;
  const ev = sim.eventos; ev.em('acontecimento', (e) => { r.acont.push({ t: Math.round(r.s), tipo: e.tipo, id: e.id, d: Number.isFinite(e.x) ? Math.round(Math.hypot(e.x - j.x, e.z - j.z)) : null }); });
  ev.em('cena:montada', (e) => { r.montadas[e.tipo] = (r.montadas[e.tipo] || 0) + 1; });
  ev.em('ouviu', (e) => { if (e.fonte === j || RUIDO.has(e.tipo)) return; const u = r.sons.findLast((q) => q.tipo === e.tipo); if (u && r.s - u.ate < 45) { u.ate = r.s; return; } r.sons.push({ t: Math.round(r.s), ate: r.s, tipo: e.tipo, d: Math.round(e.dist || 0) }); });
  const novoAlvo = () => { for (let i = 0; i < 40; i++) { const an = so.n() * 6.283, d = so.entre(90, 300), x = j.x + Math.sin(an) * d, z = j.z + Math.cos(an) * d; if (Math.hypot(x - r.casa[0], z - r.casa[1]) > RAIO || !sim.mundo.pronto(x, z) || sim.mundo.predio(x, z, 0)) continue; const p = sim.mundo.piso(x, z, 0); if (!(p >= 5 && p <= 10) && !(p === 1 || p === 2 || p === 26 || p === 27)) continue; const c = `${Math.floor(x / 48)},${Math.floor(z / 48)}`; if ((r.perto[c] || 0) > so.n() * 3) continue; rota = detalhar(sim.mundo, [[j.x, j.z], [x, z]]).l.slice(1); if (rota.length) return; } rota = [[j.x + so.entre(-40, 40), j.z + so.entre(-40, 40)]]; };
  const luz = () => { const h = sim.tempo.hora; return h > 5.6 && h < 18.4; };
  const medir = () => {
    const dia = luz(), ve = (x, z, k) => naTela(x - j.x, z - j.z) && (dia || Math.hypot(x - j.x, z - j.z) < 8.5) && sim.acontecimentos.palco.aVista(x, z, k, 0.6); const cel = `${Math.floor(j.x / 48)},${Math.floor(j.z / 48)}`; if (r.cel !== cel) { r.cel = cel; r.perto[cel] = (r.perto[cel] || 0) + 1; }
    const marca = (id, tipo, peso, x, z) => { if (vistos.has(id)) return; vistos.add(id); r.vistos[id] = 1; let c = r.cenas.findLast((q) => Math.hypot(q.x - x, q.z - z) < 11); if (!c) { c = { t: Math.round(r.s), x: Math.round(x), z: Math.round(z), p: 0, q: {} }; r.cenas.push(c); } c.p += peso; c.q[tipo] = (c.q[tipo] || 0) + 1; if (c.p >= 3 && c.em === undefined) { c.em = Math.round(r.s); c.r = sim.mapa.regiaoEm(x, z); } };
    for (const o of sim.mundo.objetosPerto(j.x, j.z, 17, j.k)) { const p = MARCA[o.tipo]; if (!p || o.infectadoMorto) continue; const x = o.x + 0.5, z = o.z + 0.5; if (o.cenario) { const c = `C${o.cenario}`; if (!vistos.has(c) && ve(x, z, o.k)) { vistos.add(c); r.vistos[c] = 1; const nome = o.cenarioTipo || sim.cenarios?.tipoDe?.(o.cenario) || '?'; (r.nomeadas ??= []).push({ t: Math.round(r.s), nome, r: sim.mapa.regiaoEm(x, z) }); } } if (vistos.has(o.id) || !ve(x, z, o.k)) continue; marca(o.id, o.tipo, p, x, z); }
    for (const v of sim.veiculos.lista || []) { if (Math.hypot(v.x - j.x, v.z - j.z) > 18 || vistos.has('v' + v.id)) continue; const am = Math.max(0, ...Object.values(v.amassado || {}).map(Number)); if (!(v.tombado || v.queimado || am > 0.5)) continue; if (ve(v.x, v.z, 0)) marca('v' + v.id, v.queimado ? 'carro_queimado' : v.tombado ? 'carro_tombado' : 'carro_batido', v.tombado || v.queimado ? 2.2 : 1.6, v.x, v.z); }
    for (const c of sim.cenarios?.lista || []) { const k = `C${c.id}`; if (!c.montado || vistos.has(k) || !ve(c.x, c.z, 0)) continue; vistos.add(k); r.vistos[k] = 1; (r.nomeadas ??= []).push({ t: Math.round(r.s), nome: c.tipo, r: sim.mapa.regiaoEm(c.x, c.z) }); }
    if (sim.fogo.lista.length) { let n = 0; for (const f of sim.fogo.lista) if (naTela(f.x - j.x, f.z - j.z, 3)) n++; if (n > 3) { const u = r.fogo.at(-1); if (!u || r.s - u.ate > 40) r.fogo.push({ t: Math.round(r.s), ate: r.s, n }); else { u.ate = r.s; u.n = Math.max(u.n, n); } } }
    for (const s of sim.mundo.setores.values()) for (const p of s.pontos || []) if (p.tipo === 'cena' && p.nome) { const k = `P${p.x},${p.z}`; if (vistos.has(k) || !ve(p.x + 0.5, p.z + 0.5, 0)) continue; vistos.add(k); r.vistos[k] = 1; r.nomes[p.nome] = (r.nomes[p.nome] || 0) + 1; }
    for (const b of sim.animais.lista) { if (!b.vivo || vistos.has(b.id)) continue; const alto = b.voando; if (!(alto ? naTela(b.x - j.x, b.z - j.z) && dia : ve(b.x, b.z, b.k))) continue; vistos.add(b.id); r.vistos[b.id] = 1; r.bichos[b.especie] = (r.bichos[b.especie] || 0) + 1; const u = r.bichosL.findLast((q) => q.e === b.especie); if (u && r.s - u.ate < 40) { u.ate = r.s; u.n++; } else r.bichosL.push({ t: Math.round(r.s), ate: r.s, e: b.especie, n: 1, r: sim.mapa.regiaoEm(b.x, b.z) }); }
    for (const e of sim.acontecimentos.ativos) { const g = r.acont.findLast((q) => q.id === e.id); if (!g || !Number.isFinite(e.x)) continue; const d = Math.round(Math.hypot(e.x - j.x, e.z - j.z)); g.min = Math.min(g.min ?? 1e9, d); if (g.viu === undefined && naTela(e.x - j.x, e.z - j.z, 2)) g.viu = Math.round(r.s); }
  };
  ev.em('frase', (e) => { const u = r.acont.at(-1); if (u && u.disse === undefined && r.s - u.t < 30) { u.disse = e.texto?.slice(0, 80); u.disseEm = Math.round(r.s); } });
  let tPassos = 0; const DT = 0.25, fim = horas * 3600; let passos = 0;
  while (r.s < fim && performance.now() - t0 < limite) {
    const m = Math.floor(r.s / 60); if (m !== minuto) { minuto = m; for (const n of ['corpo', 'saude', 'infeccao', 'mente', 'sono']) sim[n].comecar(); j.vivo = true; j.dormindo = false; j.agarrado = null; j.noChao = 0; j.preso = null; sim.velocidade = 1; await new Promise((o) => setImmediate(o)); }
    if (!rota.length) novoAlvo(); const [px, pz] = rota[0], dx = px - j.x, dz = pz - j.z, d = Math.hypot(dx, dz); if (d < 1.6) { rota.shift(); ultimo = { x: j.x, z: j.z, t: r.s }; continue; }
    j.querer.x = dx / d; j.querer.z = dz / d; j.agarrado = null; j.noChao = 0; if (r.s - ultimo.t > 6) { if (Math.hypot(j.x - ultimo.x, j.z - ultimo.z) < 5) { rota.shift(); if (sim.mundo.pronto(px, pz) && !Number.isNaN(sim.mundo.altura(px, pz, 0)) && !sim.mundo.solido(Math.floor(px), Math.floor(pz), 0)) j.por(px, pz, 0); else rota = []; } ultimo = { x: j.x, z: j.z, t: r.s }; if (!rota.length) continue; }
    const xa = j.x, za = j.z; const u0 = performance.now(), g0 = tGera; sim.passo(DT); tPassos += performance.now() - u0 - (tGera - g0); r.s += DT; const an = Math.hypot(j.x - xa, j.z - za); if (an < 2) r.andou += an; passos++;
    if ((tMede -= DT) <= 0) { tMede = 0.5; medir(); if (!j.vivo) { j.vivo = true; } }
    if ((tAlvo -= DT) <= 0) { tAlvo = 0.5; for (const s of [...sim.serenados.lista]) if (s.vivo && (s.estado === 'perseguindo' || s.estado === 'atacando' || s.agarra) && Math.hypot(s.x - j.x, s.z - j.z) < 9) { const q = (perseg.get(s.id) || 0) + 0.5; perseg.set(s.id, q); if (q > 3) { sim.serenados.tirar(s); r.ameacas++; j.agarrado = null; } } }
  }
  r.falhas = [...new Set([...(r.falhas || []), ...sim.falhas.map((f) => `${f.sistema}.${f.metodo}: ${f.erro.message} ${(f.erro.stack || '').split('\n')[1] || ''}`)])]; r.pronto = r.s >= fim; r.dia = sim.tempo.dia; fs.writeFileSync(arq, JSON.stringify(r)); fs.writeFileSync(arqS, JSON.stringify(sim.salvar()));
  console.log(`${id}: ${(r.s / 60).toFixed(1)} min de ${horas * 60}, andou ${Math.round(r.andou)} m, ${(tPassos / Math.max(1, passos)).toFixed(2)} ms por passo, gerar ${Math.round(tGera / 1000)} s, dia ${sim.tempo.dia} ${sim.tempo.relogio}, falhas ${r.falhas.length}`);
}
function resumo() {
  const l = fs.readdirSync(PASTA).filter((f) => f.endsWith('.json') && !f.includes('.salvo')).map((f) => JSON.parse(fs.readFileSync(path.join(PASTA, f), 'utf8'))).filter((r) => r.cenas); const med = (v) => { const s = [...v].sort((p, q) => p - q); return s.length ? s[s.length >> 1] : NaN; }, f1 = (v) => (Number.isFinite(v) ? v.toFixed(1) : '-'); const total = { cenas: {}, bichos: {}, acont: {}, viu: {}, nomeadas: {}, nomes: {} }; let horas = 0;
  console.log('partida                 min | cenas  a cada(min) mediana maior | bichos(grupos) a cada | acontec. começou / na tela / sentido  a cada | juntos: a cada, maior vazio | iguais seguidas');
  for (const r of l) {
    const min = r.s / 60; horas += min / 60; const cenas = r.cenas.filter((c) => c.em !== undefined).map((c) => ({ t: c.em, q: c.q })), b = r.bichosL.filter((q) => !['rato', 'aranha', 'escorpiao', 'sapo'].includes(q.e)); const viu = r.acont.filter((e) => e.viu !== undefined), sentiu = r.acont.filter((e) => e.viu !== undefined || e.disse); const gaps = (ts) => { const s = [0, ...ts.sort((p, q) => p - q), r.s]; return s.slice(1).map((v, i) => (v - s[i]) / 60); };
    const todos = gaps([...cenas.map((c) => c.t), ...(r.nomeadas || []).map((c) => c.t), ...b.map((q) => q.t), ...sentiu.map((e) => e.viu ?? e.disseEm ?? e.t)]); const gc = gaps(cenas.map((c) => c.t)); let iguais = 0; const N = r.nomeadas || []; for (let i = 1; i < N.length; i++) if (N[i].nome === N[i - 1].nome) iguais++;
    console.log(r.id.padEnd(22), min.toFixed(0).padStart(4), '|', String(cenas.length).padStart(4), f1(min / cenas.length).padStart(8), f1(med(gc)).padStart(8), f1(Math.max(...gc)).padStart(6), '|', String(b.length).padStart(4), f1(min / b.length).padStart(6), '|', String(r.acont.length).padStart(4), String(viu.length).padStart(4), String(sentiu.length).padStart(4), f1(min / sentiu.length).padStart(6), '|', f1(med(todos)).padStart(5), f1(Math.max(...todos)).padStart(6), '|', `${iguais}/${N.length}`, r.falhas.length ? `FALHAS ${r.falhas.length}: ${r.falhas[0].slice(0, 200)}` : '');
    for (const e of r.acont) { total.acont[e.tipo] = (total.acont[e.tipo] || 0) + 1; if (e.viu !== undefined) total.viu[e.tipo] = (total.viu[e.tipo] || 0) + 1; } for (const [k, v] of Object.entries(r.bichos)) total.bichos[k] = (total.bichos[k] || 0) + v; for (const [k, v] of Object.entries(r.nomes)) total.nomes[k] = (total.nomes[k] || 0) + v; for (const n of N) total.nomeadas[n.nome] = (total.nomeadas[n.nome] || 0) + 1;
  }
  const ord = (o) => Object.entries(o).sort((p, q) => q[1] - p[1]).map(([k, v]) => `${k} ${v}`).join(', '); console.log(`\n${horas.toFixed(1)} h andadas`); console.log('bichos:', ord(total.bichos)); console.log('nunca vistos:', Object.keys(dados.animais).filter((k) => !total.bichos[k]).join(', ')); console.log('acontecimentos que começaram:', ord(total.acont)); console.log('na tela:', ord(total.viu)); console.log('nunca começaram:', Object.keys(dados.eventos).filter((k) => !total.acont[k]).join(', ')); console.log('cenas da geração (litoral e favela):', ord(total.nomes)); console.log('cenários por nome:', ord(total.nomeadas));
}
if (a.includes('--resumo')) resumo(); else await fatia(); process.exit(0);
