// Defeitos achados jogando, cada um com a sua prova: frase com letra errada, pensamento fora de hora, geladeira que queimava sozinha.
import test from 'node:test'; import assert from 'node:assert/strict';
import { dados, noPatio, rodar, rodarMinutos, semFalhas } from '../apoio.js'; import { t } from '../../jogo/core/texto.js';
import fs from 'node:fs'; const lido = (a) => JSON.parse(fs.readFileSync(new URL(`../../jogo/locale/pt_BR/${a}.json`, import.meta.url), 'utf8'));
const calmo = (o = {}) => noPatio({ semente: 'cacador', opcoes: { populacao: 0, eventos: 0, npcs: 0, ...o } });
test('nome de coisa no começo da frase vem com maiúscula, e no meio fica como está', () => {
  const l = lido('itens'), todos = Object.assign({}, l, lido('infra'), lido('historia')); let conferidas = 0;
  for (const [c, v] of Object.entries(todos)) for (const s of Array.isArray(v) ? v : [v]) { if (typeof s !== 'string') continue; const m = /^\{(\w+)\}.*[.!?…]$/.exec(s); if (!m || Array.isArray(v)) continue; conferidas++; const r = t(c, new Proxy({}, { get: () => 'água' })); assert.ok(r.startsWith('Água'), `${c}: ${r}`); }
  assert.ok(conferidas > 0, 'nenhuma frase começa por um nome: a prova não prova nada');
});
test('"me segurou" só passa pela cabeça de quem foi segurado', async () => {
  const sim = await calmo(), d = sim.objetivos.dicas; d.zerar(); sim.eventos.emitir('agarrou', { alvo: { id: 'outro' }, de: {} }); assert.notEqual(d.fila, 'agarrado'); sim.eventos.emitir('agarrou', { alvo: sim.jogador, de: {} }); assert.equal(d.fila, 'agarrado');
});
test('"ainda sai água" não aparece depois de torneira seca', async () => {
  const sim = await calmo(), d = sim.objetivos.dicas, pia = [...sim.mundo.objetos.values()].find((o) => dados.moveis[o.tipo].marcas?.includes('agua')); assert.ok(pia, 'o pátio tem uma pia'); const de = sim.agua.em.bind(sim.agua); let litros = 0; sim.agua.em = (o) => (o === pia ? { litros } : de(o));
  d.zerar(); sim.eventos.emitir('comando:feito', { nome: 'BeberDaqui', args: { obj: pia } }); assert.notEqual(d.fila, 'torneira'); litros = 20; sim.eventos.emitir('comando:feito', { nome: 'BeberDaqui', args: { obj: pia } }); assert.equal(d.fila, 'torneira');
});
test('nenhum aparelho de fábrica queima por tensão errada antes de a pessoa mexer', async () => {
  const sim = await calmo(); const ruins = []; sim.eventos.em('aviso', (a) => { if (/[Tt]ens/.test(a.texto)) ruins.push(a.texto); }); let trocados = 0;
  for (let i = 0; i < 400; i++) { const o = { id: `prova_${i}`, tipo: 'geladeira', x: 10, z: 30, k: 0 }; if (sim.energia.tensaoDoAparelho(o) !== sim.energia.tensaoDe(o.x)) { trocados++; assert.equal(sim.energia.ligado(o), false, 'aparelho de outra tensão vem fora da tomada'); assert.equal(sim.energia.ligado({ ...o, ligado: true }), true, 'mas quem liga, liga'); } }
  assert.ok(trocados > 5, 'ainda existe aparelho de outra tensão no mundo'); rodarMinutos(sim, 20); assert.deepEqual(ruins, []);
});
test('olhar duas vezes o mesmo céu não faz a pessoa mudar de opinião', async () => {
  let trocas = 0; for (let i = 0; i < 8; i++) { const sim = await noPatio({ semente: `ceu${i}`, opcoes: { populacao: 0, eventos: 0, npcs: 0 } }), l = []; for (let n = 0; n < 10; n++) l.push(sim.clima.sentidos.ler()); const mudou = l.filter((v, n) => n && v !== l[n - 1]).length; assert.ok(mudou <= 1, `${l.join(', ')}`); trocas += mudou; } // uma troca só é a prática corrigindo o palpite
  assert.ok(trocas <= 3, `${trocas} trocas de opinião`);
});
test('soco no vidro só corta a mão quando o vidro quebra', async () => {
  const sim = await calmo(), j = sim.jogador, m = sim.mundo; if (sim.acoes.atual) sim.acoes.cancelar('prova'); j.maos.dir = j.maos.esq = null; j.vestindo.maos = null; sim.serenados.lista.length = 0; const x = Math.floor(j.x), z = Math.floor(j.z); for (const o of [...m.objetosEm(x, z + 1, j.k)]) m.tirar(o); const v = m.por({ tipo: 'expositor_pao', x, z: z + 1, k: j.k, r: 0 });
  let cortes = 0; sim.eventos.em('ferido', (d) => { if (d.ser === j && d.tipo === 'corte') cortes++; }); const soco = () => { j.corpo.folego = 1; j.ang = 0; sim.comandos.executar('Atacar', { x: x + 0.5, z: z + 1.5 }); rodar(sim, 1.6, 1 / 30); }; const cheia = dados.moveis.expositor_pao.vida;
  for (let i = 0; i < 6; i++) soco(); assert.ok(v.vida < cheia, 'os socos pegaram no vidro'); assert.equal(cortes, 0, 'vidro inteiro não corta'); m.mudar(v, { vida: 0.2 }); for (let i = 0; i < 4 && !cortes; i++) soco(); assert.equal(cortes, 1, 'quando quebra, o caco corta uma vez');
});
test('machucado que chega acorda quem dorme e puxa a dica de curativo; ferida que muda ou sara, não', async () => {
  const { cena, ok } = await import('../corpo/apoio_corpo.js'); const { sim } = await cena(), j = sim.jogador; sim.tempo.minutos = 23 * 60; j.sonoEstado.S = 0.623; const cama = [...sim.mundo.objetos.values()].find((o) => /cama/.test(o.tipo)); ok(sim, 'Dormir', { obj: cama }); for (let i = 0; i < 400 && sim.sono.n?.fase !== 'dormindo'; i++) rodar(sim, 5, 0.5); assert.ok(j.dormindo); const d = sim.objetivos.dicas; d.zerar();
  sim.eventos.emitir('ferimento', { ser: j, ferimento: { grav: 0.6 }, antes: 'aberta', depois: 'sarou' }); assert.ok(j.dormindo, 'sarar não acorda'); assert.notEqual(d.fila, 'ferida'); sim.saude.ferir(j, { parte: 'braco_d', tipo: 'corte', gravidade: 0.4, origem: 'prova' }); assert.equal(d.fila, 'ferida'); assert.equal(!!j.dormindo, false, 'machucado acorda');
});
test('com perigo por perto, a dica de deixar o tempo correr espera', async () => {
  const sim = await calmo(), d = sim.objetivos.dicas; d.zerar(); const ditas = []; sim.eventos.em('frase', (f) => { if (f.dica) ditas.push(f.dica); }); d.fila = 'velocidade'; d.em = 0; sim.mente.pressao = 0.6; d.t = 0; d.passo(0.1); assert.deepEqual(ditas, [], 'não com um deles em cima'); d.t = 0; d.quero('ferida', true); d.passo(0.1); assert.deepEqual(ditas, ['ferida'], 'o que ajuda na hora sai'); d.fila = 'velocidade'; d.em = 0; d.t = 0; sim.mente.pressao = 0; d.passo(0.1); assert.deepEqual(ditas, ['ferida', 'velocidade'], 'passado o perigo, sai');
});
test('"Passou" não é pensado por quem ainda está preso na mão de um deles', async () => {
  for (const preso of [true, false]) { const sim = await calmo(), j = sim.jogador, l = []; const dizer = sim.saude.dizer.bind(sim.saude); sim.saude.dizer = (c, ...r) => { l.push(c); return dizer(c, ...r); }; sim.mente.ataque = 0.1; j.agarrado = preso ? { por: null, forca: 1 } : null; sim.mente.meio = 1; sim.mente.passo(0.3); j.agarrado = null; assert.equal(l.includes('ataque_fim'), !preso, `preso ${preso}`); assert.ok(!(sim.mente.ataque > 0), 'a crise acaba do mesmo jeito'); }
});
test('quem está preso no carro da rua não é comentado de outro andar, nem a cada minuto', async () => {
  const { patio, novo } = await import('../veiculos/ajuda.js'); const sim = await patio(), j = sim.jogador, v = novo(sim, { modelo: 'sedan' }); v.bancos[0] = { quem: 'serenado', vivo: true, vida: 1, acordado: true, semente: 5 }; let n = 0; sim.eventos.em('frase', (f) => { if (/cinto ainda prende|Ele me viu pelo vidro|unhas raspam/.test(f.texto)) n++; }); const olha = (s) => { for (let t = 0; t < s; t += 5) { v.tGeme = 0; rodar(sim, 5, 0.25); } };
  j.x = v.x + 2.5; j.z = v.z; const k = v.k; v.k = k - 1; olha(30); assert.equal(n, 0, 'de outro andar'); v.k = k; olha(300); assert.equal(n, 1, 'uma vez só em cinco minutos');
});
test('capa de chuva com o capuz baixado molha a cabeça, não a camiseta', async () => {
  const { minutoDaUmidade } = await import('../../jogo/sim/corpo_calor.js'); const sim = await calmo(), b = sim.dados['balance/corpo'].calor, ar = { chuva: 0.8, vento: 0.2, umid: 0.95, ar: 18, fogo: 0, sol: 0 };
  const meiaHora = (capa) => { const v = { tronco: { tipo: 'camiseta' }, pernas: { tipo: 'calca_jeans' }, cabeca: { tipo: 'bone' }, casaco: capa }, c = { pele: 0 }; for (let i = 0; i < 30; i++) minutoDaUmidade(sim, b, c, ar, v, 1.5); return { v, c }; };
  const sem = meiaHora(undefined), baixo = meiaHora({ tipo: 'capa_chuva', capuz: false }), alto = meiaHora({ tipo: 'capa_chuva', capuz: true });
  assert.ok(baixo.v.tronco.umid < sem.v.tronco.umid * 0.25, `camiseta ${baixo.v.tronco.umid} debaixo da capa, ${sem.v.tronco.umid} sem`); assert.ok(baixo.v.pernas.umid < sem.v.pernas.umid * 0.6); assert.ok(baixo.v.cabeca.umid > alto.v.cabeca.umid + 0.2, 'o boné molha sem o capuz'); assert.ok(baixo.c.pele > alto.c.pele, 'e o rosto também');
});
test('quem bebe ou enche de água sem tratamento ouve que água de fora tem que ferver; água boa não avisa', async () => {
  const sim = await calmo(), d = sim.objetivos.dicas, pia = [...sim.mundo.objetos.values()].find((o) => dados.moveis[o.tipo].marcas?.includes('agua')); sim.jogador.por(...Object.values((({ x, z }) => ({ x: x + 0.5, z: z + 1.4 }))(sim.mundo.centro(pia))), pia.k); const de = sim.agua.em.bind(sim.agua); let tratada = true; sim.agua.em = (o) => (o === pia ? { litros: 5, tratada, turva: 0, quimica: 0, de: 'poco' } : de(o));
  for (const boa of [true, false]) { tratada = boa; d.zerar(); d.ditas = ['torneira']; const r = sim.comandos.executar('BeberDe', { obj: pia }); assert.ok(r.ok, r.motivo); assert.equal(d.fila, boa ? null : 'agua_suja'); sim.acoes.cancelar('prova'); }
});
test('sem martelo, dá para pregar a tábua de qualquer jeito, e fica marcado como gambiarra', async () => {
  const sim = await calmo(), j = sim.jogador, porta = sim.mundo.por({ tipo: 'porta_madeira', x: Math.floor(j.x), z: Math.floor(j.z) - 1, k: j.k, r: 0, lado: 2 }); assert.ok(porta); for (const [tipo, qtd] of [['tabua', 2], ['prego', 12], ['pedra', 1]]) sim.itens.largar(sim.itens.criar(tipo, { qtd }), j.x, j.z, j.k);
  const op = sim.interacoes.opcoes({ tipo: 'objeto', obj: porta }).filter((o) => o.comando === 'PregarTabua'); assert.ok(op.some((o) => o.motivo && !o.args.capricho), 'do jeito certo falta martelo'); const g = op.find((o) => o.args.capricho === 'gambiarra'); assert.ok(g && !g.motivo, 'a gambiarra aparece e serve'); assert.ok(sim.comandos.executar(g.comando, g.args).ok); rodar(sim, 200, 0.25); assert.equal(porta.tabuas, 1); assert.ok(porta.pregado?.gambi, 'fica anotado'); semFalhas(sim);
});
test('geladeira de bairro que desandou não conta luz que não houve, nem depois de salvar e abrir', async () => {
  const { Simulacao } = await import('../../jogo/sim/simulacao.js'); const sim = await calmo(), c = sim.colapso, dia = 1440, acha = (s, r) => { for (let x = 100; x < 6000; x += 90) for (let z = 100; z < 6000; z += 270) if (s.colapso.regiaoEm(x, z) === r) return [x, z]; }; const [x, z] = acha(sim, 'minas_vila'); sim.tempo.minutos = 4 * dia;
  c.mostrada.minas_vila = 0.95; c.passada.minas_vila = [[0, 0.95]]; sim.energia.rede.guarda.clear(); assert.equal(sim.energia.rede.em(x, z).v, 0); assert.equal(sim.energia.rede.fracao(x, z, 0, 4 * dia), 0, 'quatro dias no escuro e a geladeira gelou');
  c.passada.minas_vila = [[0, 0], [2 * dia, 0.95]]; const meio = sim.energia.rede.fracao(x, z, 0, 4 * dia); assert.ok(meio > 0.45 && meio < 0.55, `caiu no meio e contou ${meio}`);
  const volta = await Simulacao.carregar(JSON.parse(JSON.stringify(sim.salvar())), { dados, gerador: sim.mundo.gerador }); assert.equal(volta.energia.rede.fracao(x, z, 0, 4 * dia), meio, 'salvar esqueceu quando a luz acabou'); semFalhas(sim, 'colapso', 'energia', 'crises');
});
test('quem está debaixo da cama já estava lá de longe: ninguém nasce ao lado de quem entra no quarto', async () => {
  const sim = await noPatio({ semente: 'cama', opcoes: { eventos: 0, npcs: 0, ondas: 'desligadas' } }), E = sim.improviso.espreita, j = sim.jogador, m = sim.mundo, S = sim.serenados; E.fixo = () => ({ chance: () => true }); const debaixo = () => S.lista.filter((s) => s.vivo && s.postura === 'debaixo'), livre = (d) => { for (let a = 0; a < 64; a++) for (const f of [1, 1.08, 1.16]) { const x = Math.floor(j.x + Math.sin(a / 10.2) * d * f), z = Math.floor(j.z + Math.cos(a / 10.2) * d * f); if (m.pronto(x, z) && m.pronto(x + 1, z + 2) && [0, 1].every((u) => [0, 1, 2].every((v) => !m.solido(x + u, z + v, 0) && Number.isFinite(m.altura(x + u, z + v, 0)) && !m.predio(x + u, z + v, 0)))) return [x, z]; } assert.fail(`sem chão livre a ${d} m`); };
  for (const o of [...m.objetos.values()]) if (E.b.camas.includes(o.tipo)) m.tirar(o); for (const s of debaixo()) S.tirar(s); const por = (d) => { const [x, z] = livre(d); return m.por({ tipo: 'cama_solteiro', x, z, k: 0 }); }, perto = por(6), longe = por(60); E.lidas = new WeakMap(); sim.populacao.lugares.escondido = (x, z) => Math.hypot(x - j.x, z - j.z) > 14;
  rodar(sim, 4, 0.1); assert.equal(debaixo().length, 0, 'nasceu alguém embaixo da cama com a pessoa ao lado'); const deitar = (o) => E.deitarNoBloco(Math.floor(o.x / 32), Math.floor(o.z / 32), 32); assert.equal(deitar(perto), 0); assert.equal(deitar(longe), 1); const [s] = debaixo(); assert.ok(Math.hypot(s.x - j.x, s.z - j.z) > 34); assert.equal(s.oculto, true); assert.equal(deitar(longe), 0, 'a mesma cama deu dois'); semFalhas(sim, 'improviso', 'populacao', 'serenados');
});
test('papel achado no chão tem nome de gente, não {nome}, e é sempre a mesma gente', async () => {
  const sim = await calmo(), X = sim.itens.X; let lidos = 0; for (const [tipo, d] of Object.entries(dados.itens)) { if (!d?.texto) continue; for (let n = 0; n < 40; n++) { const i = sim.itens.criar(tipo), s = X.papel(i); if (!s) break; lidos++; assert.doesNotMatch(s, /\{\w+\}/, `${tipo}: ${s}`); assert.equal(X.papel(i), s); } } assert.ok(lidos > 100);
});
