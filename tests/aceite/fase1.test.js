// ACEITE DA FASE 1 (seção 20): subir do beco à laje e entrar em casa. Aqui ninguém teletransporta: o corpo só anda por
// jogador.querer e só mexe em porta por comando, como faria quem está no teclado. A câmera é provada no navegador (fase3_navegador).
import test from 'node:test';
import { assert, dados, patio, segundos, seguirPontos, abrindoPortas, CALMO, DX, DZ, NADA } from './apoio_fases.js';
import { semFalhas, noPatio } from '../apoio.js'; import { Sorteio } from '../../jogo/core/sementes.js';
const P = (x, z) => ({ x, z }); const onde = (j) => `${j.x.toFixed(2)},${j.z.toFixed(2)} no andar ${j.k}, altura ${j.y.toFixed(2)}`;
const chegou = (r, que) => assert.equal(r, null, `${que}: o corpo travou em ${JSON.stringify(r)}.`);
const olha = (sim, texto, alvo = sim.interacoes.alvoPerto()) => { assert.ok(alvo, `Parado em ${onde(sim.jogador)}, não há nada para interagir.`); const l = sim.interacoes.opcoes(alvo); const o = l.find((v) => v.texto === texto); assert.ok(o, `A opção "${texto}" não aparece; o jogo oferece: ${l.map((v) => v.texto).join(', ') || 'nada'}.`); return o; };

test('mundo novo começa com as mãos livres: nenhuma ação fantasma prende as outras na fila', async () => {
  const sim = await noPatio({ opcoes: CALMO }); let fim = 0; const a = sim.acoes.atual; sim.acoes.comecar({ nome: 'ação de prova', segundos: 0.5, aoFim: () => fim++ }); segundos(sim, 5); assert.equal(fim, 1, `Parado, pedi uma ação de meio segundo e 5 segundos depois ela não aconteceu: ficou na fila atrás de ${JSON.stringify(a)}, que já nasceu com o mundo e não tem duração. Comer, abrir gaveta e enfaixar só funcionam depois de andar. (Simulacao.comecar() chama comecar() de todos os sistemas, e em Acoes esse nome quer dizer "iniciar uma ação".)`);
});
test('ACEITE: do beco à laje, de volta ao chão e para dentro de casa, andando só com querer e comandos', async () => {
  const sim = await patio(); const j = sim.jogador; const y0 = j.y; assert.equal(sim.mundo.comodo(j.x, j.z, j.k), null, 'A prova começa ao ar livre, no beco.');
  let salto = 0, maior = -Infinity; const vigia = () => { salto = Math.max(salto, Math.abs(j.y - j.ya)); maior = Math.max(maior, j.y); assert.ok(Number.isFinite(j.x + j.y + j.z), `Posição inválida: ${onde(j)}`); };
  chegou(seguirPontos(sim, [P(20.5, 42.5), P(26.5, 42.5), P(26.5, 38.4), P(26.5, 34.5)], { aCada: vigia }), 'Beco → escadaria → laje');
  assert.equal(j.k, 1, `Devia estar na laje, está em ${onde(j)}`); assert.ok(Math.abs(j.y - y0 - 3) < 0.1, `A laje fica 3 m acima do beco; o corpo subiu ${(j.y - y0).toFixed(2)} m.`); assert.ok(salto < 0.12, `Na escada o corpo deu um tranco de ${salto.toFixed(2)} m num passo só: a subida não é lisa.`); assert.equal(sim.mundo.comodo(j.x, j.z, j.k), null, 'A laje é ao ar livre.');
  chegou(seguirPontos(sim, [P(26.5, 38.4), P(26.5, 42.5), P(12.5, 42.5), P(12.5, 38.7)], { aCada: vigia }), 'Laje → escadaria → frente da casa'); assert.equal(j.k, 0); assert.ok(Math.abs(j.y - y0) < 0.1, `De volta ao chão, mas a altura é ${j.y}`);
  j.querer.z = -1; segundos(sim, 1.5); j.querer.z = 0; assert.ok(j.z > 38, `A porta fechada não segurou o corpo: ele está em ${onde(j)}.`); segundos(sim, 0.3);
  const abrir = olha(sim, 'Abrir'); assert.equal(abrir.motivo, null, `A porta não abre: ${abrir.motivo}`); assert.equal(sim.comandos.executar(abrir.comando, abrir.args).ok, true);
  chegou(seguirPontos(sim, [P(12.5, 36.5)], { aCada: vigia }), 'Porta → sala'); assert.equal(sim.mundo.comodo(j.x, j.z, j.k)?.tipo, 'sala', `Devia estar na sala, está em ${onde(j)}`); assert.equal(sim.mundo.coberto(j.x, j.z, j.k), true, 'Dentro de casa devia haver teto.');
  const porta = sim.mundo.abertura(12, 37, 0, 2); assert.equal(sim.comandos.executar('FecharPorta', { obj: porta }).ok, true, 'Não consegui fechar a porta atrás de mim.'); assert.equal(porta.aberta, false);
  chegou(seguirPontos(sim, [P(14.5, 35.5), P(16.5, 35.5)], { aoBater: abrindoPortas(sim) }), 'Sala → cozinha'); assert.equal(sim.mundo.comodo(j.x, j.z, j.k)?.tipo, 'cozinha'); semFalhas(sim, 'interacoes', 'acoes', 'portas');
});
test('de uma laje para a outra por cima do beco, com pulo; e sem pulo a beirada segura quem anda', async () => {
  const sim = await patio({ x: 26.5, z: 41.5 + 1 }); const j = sim.jogador; chegou(seguirPontos(sim, [P(26.5, 34.5), P(22.4, 34.5)]), 'Laje até a beirada'); j.querer.x = -1; segundos(sim, 2); j.querer.x = 0; assert.equal(j.k, 1, 'Andando devagar a pessoa caiu da laje.');
  const r = sim.comandos.executar('Passar', { lado: 3 }); assert.ok(r.ok, `Não pulou o vão de 2 m entre as lajes: ${r.motivo}`); segundos(sim, 1.5); assert.ok(j.k === 1 && j.x < 20, `Devia estar na laje do outro lado, está em ${onde(j)}`);
});
test('correndo para fora da laje a pessoa cai, e a queda tem altura', async () => {
  const sim = await patio({ x: 24.5, z: 36.5, k: 1 }); const j = sim.jogador; let queda = 0; sim.eventos.em('jogador:caiu', (e) => { queda = Math.max(queda, e.altura); }); Object.assign(j.querer, { x: -1, correr: true }); segundos(sim, 2.5); assert.equal(j.k, 0, `Correu para fora e não caiu: ${onde(j)}`); assert.ok(queda > 2 && queda < 4, `Queda de ${queda.toFixed(2)} m; a laje tem 3 m.`);
});
test('toda ação bloqueada em porta e janela diz o motivo', async () => {
  const sim = await patio({ x: 12.5, z: 38.6 }); const porta = sim.mundo.abertura(12, 37, 0, 2), m = sim.mundo; const tenta = (nome, args) => sim.comandos.executar(nome, args);
  m.mudar(porta, { trancada: true }); let r = tenta('AbrirPorta', { obj: porta }); assert.ok(!r.ok && /tranc/i.test(r.motivo), `Porta trancada abriu ou não explicou: ${JSON.stringify(r)}`); const o = olha(sim, 'Abrir', { tipo: 'objeto', obj: porta }); assert.match(o.motivo || '', /tranc/i, 'O menu mostra "Abrir" sem dizer que está trancada.');
  m.mudar(porta, { trancada: false, tabuas: 2 }); r = tenta('AbrirPorta', { obj: porta }); assert.ok(!r.ok && /t[áa]bua|pregad/i.test(r.motivo), `Porta pregada abriu ou não explicou: ${JSON.stringify(r)}`);
  m.mudar(porta, { tabuas: 0 }); assert.ok(tenta('AbrirPorta', { obj: porta }).ok); chegou(seguirPontos(sim, [P(12.5, 38)]), 'Entrar no vão'); r = tenta('FecharPorta', { obj: porta }); assert.ok(!r.ok && r.motivo, 'Fechou a porta em cima da pessoa parada no vão.');
  chegou(seguirPontos(sim, [P(12.5, 36)]), 'Sair do vão'); assert.ok(tenta('FecharPorta', { obj: porta }).ok); assert.ok(tenta('TrancarPorta', { obj: porta }).ok, 'Por dentro devia dar para trancar.'); assert.equal(porta.trancada, true);
  const janela = m.abertura(14, 37, 0, 2); chegou(seguirPontos(sim, [P(14.5, 37.4)]), 'Até a janela'); r = tenta('Passar', { lado: 2 }); assert.ok(!r.ok && r.motivo, 'Passou por uma janela fechada.'); assert.ok(tenta('AbrirPorta', { obj: janela }).ok, 'A janela não abre.'); r = tenta('Passar', { lado: 2 }); assert.ok(r.ok, `Com a janela aberta devia dar para pular: ${r.motivo}`); segundos(sim, 1.5); assert.ok(sim.jogador.z > 38, `Pulou a janela e continuou dentro: ${onde(sim.jogador)}`);
});
test('porta aberta fica encostada: não atrapalha a passagem nem prende o corpo', async () => {
  const sim = await patio({ x: 12.5, z: 39.5 }); const porta = sim.mundo.abertura(12, 37, 0, 2); chegou(seguirPontos(sim, [P(12.5, 38.7)]), 'Até a porta'); sim.comandos.executar('AbrirPorta', { obj: porta }); for (let i = 0; i < 6; i++) chegou(seguirPontos(sim, [P(12.5, 36.5), P(12.5, 39.5)], { correr: i % 2 === 1 }), `Entrada e saída ${i + 1}`);
});
test('vinte minutos de teclado aleatório: nunca atravessa parede, nunca fica dentro de móvel, nunca some do mapa', async () => {
  for (let s = 0; s < 10; s++) {
    const sim = await patio({ semente: `dedo${s}` }); const j = sim.jogador, m = sim.mundo, r = new Sorteio(900 + s); let antes = { x: Math.floor(j.x), z: Math.floor(j.z), k: j.k }, prox = 0, pulou = false; let erro = null;
    segundos(sim, 120, { dt: 1 / 30, aCada: (_, t) => {
      if (t >= prox) { prox = t + r.entre(0.2, 1.6); const a = r.entre(0, Math.PI * 2), anda = r.chance(0.85); Object.assign(j.querer, { x: anda ? Math.sin(a) : 0, z: anda ? Math.cos(a) : 0, correr: r.chance(0.35), agachar: r.chance(0.2) }); if (r.chance(0.35)) { const alvo = sim.interacoes.alvoPerto(); const l = alvo ? sim.interacoes.opcoes(alvo).filter((o) => /Porta|Passar|Cortina/.test(o.comando) && !o.motivo) : []; if (l.length) { const o = r.um(l); sim.comandos.executar(o.comando, o.args); } } }
      const c = { x: Math.floor(j.x), z: Math.floor(j.z), k: j.k }; if (j.pulo || j.caindo) pulou = true; const chao = m.altura(c.x, c.z, c.k);
      if (!m.pronto(c.x, c.z)) { erro = `saiu do mapa: estava em ${antes.x},${antes.z} e foi parar em ${c.x},${c.z}, onde não existe mundo`; return true; }
      if (Number.isNaN(chao)) erro = `sem chão em ${onde(j)}`; else if (!pulou && m.solido(c.x, c.z, c.k)) erro = `dentro de ${m.objetosEm(c.x, c.z, c.k).map((o) => o.tipo).join('+')} em ${onde(j)}`; else if (!pulou && !j.caindo && Math.abs(j.y - chao) > 1.3) erro = `altura solta: piso ${chao}, ${onde(j)}`;
      if (!erro && !pulou && (c.x !== antes.x || c.z !== antes.z)) { const dx = c.x - antes.x, dz = c.z - antes.z; const passa = (x, z, k, lado) => m.passo(x, z, k, lado); const lx = dx > 0 ? 1 : 3, lz = dz > 0 ? 2 : 0; let ok; if (dx && dz) { const a = passa(antes.x, antes.z, antes.k, lx), b = passa(antes.x, antes.z, antes.k, lz); ok = (a !== NADA && passa(antes.x + dx, antes.z, a, lz) !== NADA) || (b !== NADA && passa(antes.x, antes.z + dz, b, lx) !== NADA); } else ok = passa(antes.x, antes.z, antes.k, dx ? lx : lz) !== NADA; if (!ok) erro = `atravessou de ${antes.x},${antes.z},${antes.k} para ${c.x},${c.z},${c.k}`; }
      if (!j.pulo && !j.caindo) pulou = false; antes = c; return !!erro;
    } }); assert.equal(erro, null, `Semente dedo${s}: ${erro}`); semFalhas(sim, 'portas', 'interacoes', 'acoes');
  }
});
test('o que se vê por perto dá para usar: todo objeto da casa oferece ao menos uma ação, e nenhuma vem muda', async () => {
  const sim = await patio({ x: 12.5, z: 35.5 }); const mudos = [], semMotivo = []; const usaveis = [...sim.mundo.objetos.values()].filter((o) => { const m = dados.moveis[o.tipo]; return m.recipiente || m.marcas?.some((c) => ['porta', 'janela', 'dormir', 'sentar', 'agua', 'cozinhar', 'luz', 'eletrico', 'banho', 'lavar', 'secar', 'reservatorio', 'agua_vaso'].includes(c)); });
  for (const obj of usaveis) { const c = sim.mundo.centro(obj); sim.jogador.por(c.x, c.z + 0.6, obj.k); const l = sim.interacoes.opcoes({ tipo: 'objeto', obj }); if (!l.length) mudos.push(`${obj.tipo} (${obj.x},${obj.z})`); for (const o of l) { if (!o.texto || /^[a-z_]+(\.[a-z_0-9]+)+$/.test(o.texto)) semMotivo.push(`${obj.tipo}: texto "${o.texto}"`); if (/^Comando desconhecido/.test(o.motivo || '')) semMotivo.push(`${obj.tipo} › ${o.texto}: ${o.motivo}`); if (o.motivo !== null && typeof o.motivo !== 'string') semMotivo.push(`${obj.tipo} › ${o.texto}: motivo ${JSON.stringify(o.motivo)}`); } }
  assert.deepEqual(semMotivo, [], 'Opções com texto cru, comando que não existe ou motivo vazio.'); assert.deepEqual([...new Set(mudos)], [], `Objetos decorativos: ficam na casa e não deixam fazer nada: ${mudos.join('; ')}`);
});
