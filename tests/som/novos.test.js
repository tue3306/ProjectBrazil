// Portas, celular, tropa, chefes, cerco e surto: cada acontecimento chama o som certo, e evento sem dados não derruba o áudio. Mesa e partida de mentira: aqui se confere o que é pedido, não o que se ouve.
import test from 'node:test'; import assert from 'node:assert/strict';
import { receita } from '../../jogo/audio/sintese/indice.js'; import { TIRO, MANEJO, ACENTO, DEPOIS_DO_TIRO, somDoTiro, passoDoBipe, EVENTOS_NOVOS } from '../../jogo/audio/novos.js'; import { t as texto } from '../../jogo/core/texto.js';
import { montar, tem, nao, dados } from './mesa_falsa.js';
const infectado = (mais) => ({ id: 's1', serenado: true, vivo: true, x: 18, z: 10, k: 0, tipo: 'comum', estado: 'perseguindo', vel: 1, ...mais });

test('evento sem dados não derruba o áudio nem prende a fila', () => {
  const q = montar(); for (const n of EVENTOS_NOVOS) assert.ok(q.nomes.includes(n), `${n} não é ouvido`);
  for (const e of [undefined, null, {}, { obj: null }, { ser: null, de: null, quem: null }, { x: NaN, z: NaN }, { obj: { x: 10, z: 10, k: 0, tipo: 'nao_existe' } }, { ser: { x: 10, z: 10, k: 0 } }]) for (const n of q.nomes) { q.m.banco.falhas.length = 0; assert.doesNotThrow(() => { q.emite(n, e); q.anda(0.025); }, `${n} com ${JSON.stringify(e)}`); assert.equal(q.a.fila.length, 0, `${n} prendeu a fila`); if (!e || !Object.keys(e).length) assert.deepEqual(q.m.banco.falhas, [], n); }
  const l = montar(); for (const n of EVENTOS_NOVOS) for (const e of [null, {}]) { l.emite(n, e); l.anda(0.4); } assert.deepEqual(l.ids(), [], 'evento novo e vazio fica calado'); l.emite('explosao', { x: 12, z: 10, k: 0 }); l.anda(0.05); tem(l.ids(), 'explosao');
});

test('tabelas de arma e de chefe só citam receitas que existem, e toda arma de fogo tem estampido', () => {
  for (const id of [...Object.values(TIRO), ...Object.values(ACENTO).map((q) => q[0]), ...Object.values(DEPOIS_DO_TIRO).flat().map((q) => q[0]), ...Object.values(MANEJO).flatMap((q) => Object.values(q).map((w) => w[0]))]) assert.ok(receita(id), id);
  const semPolvora = new Set(['arco_improvisado', 'estilingue', 'lanca_chamas', 'besta']); for (const arma of Object.keys(dados['balance/combate'].fogo)) if (!semPolvora.has(arma) && !/arco|estilingue|besta|spray|choque/.test(arma)) assert.ok(TIRO[arma], `${arma} cai em ${somDoTiro(arma)}`); assert.equal(new Set(Object.values(TIRO)).size, Object.keys(TIRO).length, 'cada arma com o seu');
});

test('porta: ombro, pé de cabra, gazua, maçarico, carga e alarme', () => {
  const q = montar(), { j, sim } = q, p = { x: 10.5, z: 11.5, k: 0 }, o = { id: 'p', tipo: 'porta_madeira', x: 10, z: 11, k: 0, lado: 0, trancada: true, fecho: 40, vida: 60 };
  const tenta = (jeito, som) => { q.emite('som', { tipo: som, ...p, fonte: j, alcance: 14 }); q.emite('porta:forcada', { obj: o, jeito, ...p, quem: j }); q.emite('objeto:golpe', { obj: o, dano: 9, quem: j }); q.anda(0.5); const l = q.ids(); nao(l, 'arromba'); return l; };
  tem(tenta('ombro', 'arrombar'), 'porta_ombro'); o.fecho = 6; tem(tenta('pe', 'arrombar'), 'porta_pe', 'madeira_lasca', 'madeira_geme'); tem(tenta('alavanca', 'arrombar'), 'madeira_geme', 'madeira_lasca'); tem(tenta('cortar', 'tranca'), 'corta_ferro');
  o.trancada = false; q.emite('objeto:mudou', { obj: o, campos: { trancada: false } }); q.emite('objeto:mudou', { obj: o, campos: { aberta: true } }); q.emite('som', { tipo: 'quebra_madeira', ...p, fonte: j, alcance: 14 }); q.emite('porta:abriu', { obj: o, jeito: 'pe' }); q.anda(0.1); assert.deepEqual(q.ids(), ['porta_arromba'], 'a porta cede uma vez só');
  sim.acoes.atual = { nome: texto('portas.fazendo.gazua'), alvo: p }; q.anda(3); assert.ok(q.ids().filter((id) => id === 'gazua').length >= 2); sim.acoes.atual = { nome: texto('portas.fazendo.macarico'), alvo: p }; q.anda(1); tem(q.ids(), 'macarico_acende'); assert.equal(q.m.lacos.get('macarico').id, 'macarico'); sim.acoes.atual = null; q.anda(1); assert.equal(q.a.forca, null);
  sim.forcar.alarmes.push({ x: 20, z: 10, k: 0, ate: 99, t: 0 }); q.emite('porta:alarme', { x: 20, z: 10, k: 0 }); q.emite('ouviu', { tipo: 'alarme', x: 20, z: 10, k: 0, fonte: null, forca: 1, dist: 10 }); q.anda(0.1); assert.deepEqual([...q.m.lacos.values()].filter((l) => /alarme/.test(l.id)).map((l) => l.id), ['alarme_loja']); q.nada();
});

test('som contínuo toca uma vez só: o laço que o som abriu, sem cópia pelo ouviu', () => {
  const q = montar(); for (const tipo of ['alarme', 'sirene', 'gerador', 'radio', 'motor', 'helicoptero']) for (let k = 0; k < 4; k++) { const s = { tipo, x: 19, z: 10, k: 0, alcance: 60, fonte: { tipo: 'prova', id: `f_${tipo}` } }; q.emite('som', s); q.emite('ouviu', { ...s, forca: 0.8, dist: 9 }); q.anda(0.2); } assert.deepEqual(q.ids(), []); for (const id of ['alarme', 'sirene', 'gerador', 'helicoptero']) assert.equal([...q.m.lacos.values()].filter((l) => l.id === id).length, 1, id); q.nada();
});

test('a carga apita cada vez mais depressa e termina num bipe só', () => {
  const q = montar(), c = { x: 14, z: 10, k: 0, falta: 8, bip: 0 }; q.sim.forcar.cargas.push(c); q.anda(8, (dt) => { c.falta -= dt; c.bip -= dt; if (c.bip <= 0) { c.bip = c.falta < 3 ? 0.3 : 0.9; q.emite('ouviu', { tipo: 'aviso_celular', x: 14, z: 10, k: 0, fonte: null, forca: 0.6, dist: 4 }); } });
  const bipes = q.m.tocados.filter((e) => e.id === 'bip_carga').map((e) => e.t), entre = bipes.slice(1).map((t, i) => t - bipes[i]), media = (l) => l.reduce((a, b) => a + b, 0) / l.length; assert.ok(media(entre.slice(0, 3)) > 0.75 && media(entre.slice(-3)) < 0.2, entre.map((v) => v.toFixed(2)).join(' ')); assert.ok(entre.every((v) => v >= 0.07), 'nenhum bipe dobrado'); assert.equal(q.m.tocados.filter((e) => e.id === 'bip_final').length, 1); assert.equal(new Set(q.m.tocados.map((e) => e.id)).size, 2, 'nada além dos bipes'); let antes = 9; for (let f = 8; f > 0.7; f -= 0.1) { assert.ok(passoDoBipe(f) <= antes); antes = passoDoBipe(f); }
});

test('celular: liga, mensagens, ligação, bateria e carregador', () => {
  const q = montar(), { j, sim } = q; q.emite('celular', { ligado: true }); q.emite('celular:mensagens', { quem: 'Tia', l: ['a', 'b', 'c'], dia: 1 }); q.emite('som', { tipo: 'radio', x: 10, z: 10, k: 0, fonte: j, alcance: 5 }); q.anda(1); let l = q.ids(); tem(l, 'celular_liga', 'celular_vibra'); assert.equal(l.filter((id) => id === 'celular_mensagem').length, 3); assert.equal(q.m.lacos.size, 0, 'mensagem não liga rádio');
  sim.celular.carga = 0.19; q.anda(1); tem(q.ids(), 'celular_fraca'); q.anda(2); assert.deepEqual(q.ids(), []); sim.celular.carga = 0; sim.celular.ligado = false; q.emite('celular', { ligado: false }); q.anda(1); assert.deepEqual(q.ids(), ['celular_morre']); q.emite('comando:feito', { nome: 'CarregarCelular', args: {} }); q.emite('celular:ligacao', { quem: 'Marcos', casa: null }); q.anda(1); tem(q.ids(), 'carregador_encaixa', 'celular_vibra', 'ligacao');
  q.emite('ouviu', { tipo: 'telefone', x: 30, z: 10, k: 0, fonte: null, forca: 0.5, dist: 20 }); q.anda(0.1); tem(q.ids(), 'orelhao_toca'); q.emite('ouviu', { tipo: 'telefone', x: 18, z: 10, k: 0, fonte: infectado(), forca: 0.5, dist: 8 }); q.anda(0.1); l = q.ids(); tem(l, 'telefone', 'celular_vibra'); nao(l, 'orelhao_toca'); q.nada();
});

test('tropa: mira, bala rente, clarão, spray, choque, escudo, colete e jato', () => {
  const q = montar(), { j, m } = q, s = infectado(); q.sim.serenados.lista.push(s); q.emite('ouviu', { tipo: 'recarregar', x: 18, z: 10, k: 0, fonte: s, forca: 0.5, dist: 8 }); q.emite('ameaca:mira', { ser: s, alvo: j, arma: 'pistola', dura: 1.2 }); q.anda(0.4); const mira = m.tocados.find((e) => e.id === 'mira_aviso'); assert.equal(mira.op.canal, 'ameaca'); assert.equal(mira.op.prio, 3); assert.deepEqual(q.ids(), ['mira_aviso']);
  const tiro = (z, de = s) => { q.emite('ouviu', { tipo: 'tiro', x: 18, z: 10, k: 0, fonte: de, forca: 1, dist: 8 }); q.emite('tiro', { de, x: 18, y: 1.3, z, dx: -1, dz: 0, arma: 'pistola', dist: 40 }); q.anda(0.5); return q.ids(); }; tem(tiro(10.4), 'tiro_pistola', 'bala_passa'); nao(tiro(14), 'bala_passa'); nao(tiro(10, j), 'bala_passa');
  q.emite('clarao', { x: 12, z: 10, k: 0, cega: 0.8 }); q.emite('som', { tipo: 'explosao', x: 12, z: 10, k: 0, fonte: null, alcance: 60 }); q.anda(0.1); let l = q.ids(); tem(l, 'clarao_estoura', 'zumbido'); nao(l, 'explosao'); assert.ok(m.apitos.at(-1)[0] >= 0.8); q.anda(0.5);
  q.emite('spray', { x: 11, z: 10, k: 0, de: j }); q.emite('choque', { x: 11, z: 10, k: 0, ser: j }); q.emite('aparou', { x: 18, z: 10, k: 0, tipo: 'tiro' }); q.emite('colete', { ser: j, parte: 'torso' }); q.emite('jato', { x: 10, z: 10, k: 0, de: j, forca: 1 }); q.anda(0.1); tem(q.ids(), 'spray_sopra', 'choque_dispara', 'escudo_bala', 'colete_segura', 'chama_abre'); assert.equal(m.lacos.get('jato:j').id, 'lanca_chamas'); q.nada();
});

test('recarga: cada fase toca o seu ferro', () => {
  const q = montar(), { j } = q; for (const [arma, espera] of [['revolver', ['tambor_abre', 'bala_entra', 'tambor_fecha']], ['pistola', ['pente_sai', 'pente_entra', 'ferrolho_puxa']], ['espingarda', ['cano_abre', 'cartucho_entra', 'cano_fecha']], ['arma_que_nao_existe', ['recarrega', 'recarrega', 'recarrega']]]) { for (const fase of ['abrir', 'por', 'fechar']) { j.pose = { acao: 'recarregar', arma, fase }; q.emite('som', { tipo: 'recarregar', x: 10, z: 10, k: 0, fonte: j, alcance: 6 }); j.pose = { acao: 'recarregar', arma, fase: 'outra' }; q.anda(0.3); } assert.deepEqual(q.ids(), espera, arma); } q.nada();
});

test('chefe, cerco, surto e ninho', () => {
  const q = montar(), { m } = q; for (const chefe of Object.keys(ACENTO)) { const s = infectado({ id: chefe, chefe }); q.sim.serenados.lista = [s]; q.emite('passo', { ser: s }); q.a.seres.diz(s, 'grito', { forte: true }); q.anda(0.5); tem(q.ids(), 'passo_chefe', ACENTO[chefe][0], 'chefe_ruge'); }
  q.emite('chefe:tela', { nome: 'X', estado: 1 }); q.anda(0.1); assert.equal(m.tocados.filter((e) => e.id === 'mus_chefe').length, 1); q.emite('chefe:tela', { nome: 'X', estado: 0.5 }); q.emite('chefe:tela', null); q.emite('chefe:tela', { nome: 'X', estado: 0.5 }); q.anda(0.5); assert.equal(q.ids().filter((id) => id === 'mus_chefe').length, 1, 'entrada só uma vez');
  const s = q.sim.serenados.lista[0]; for (const [golpe, id] of [['apito', 'puxa_ar'], ['arrancada', 'arrancada'], ['mandar', 'chefe_ruge']]) { q.emite('chefe:avisa', { ser: s, golpe, dura: 1 }); q.anda(0.5); tem(q.ids(), id); }
  q.emite('cerco:onda', { n: 1, de: 4, quantos: 5 }); q.emite('surto:comecou', { surto: { regiao: 'asa' } }); q.emite('ninho:acabou', { x: 20, z: 10, k: 0 }); q.emite('raras:achou', { tipo: 'nota', quantas: 1 }); q.anda(0.1); tem(q.ids(), 'cerco_sirene', 'cerco_escudos', 'megafone', 'surto_comeca', 'ninho_desfaz', 'achado_raro'); q.emite('surto:comecou', { surto: { regiao: 'outra' } }); q.anda(0.1); nao(q.ids(), 'surto_comeca'); q.nada();
});

test('o resto do mundo, com dados como a partida manda', () => {
  const q = montar(), { j } = q, p = { x: 12, z: 10, k: 0 }, obj = { id: 'o', tipo: 'guarda_roupa', ...p }, s = infectado(), v = { id: 'v1', tipo: 'carro', ...p };
  for (const [n, e, ...ids] of [['horda', { id: 1, ...p, n: 20, fase: 'perto' }, 'surto_sinal'], ['deslizamento', p, 'deslizamento'], ['veiculo:capotou', { veiculo: v, lado: 1, forca: 0.8, ...p }, 'batida_carro', 'lataria'], ['veiculo:peca', { veiculo: v, peca: 'pneu', que: 'trocou' }, 'metal_bate'], ['panela:estourou', { obj }, 'bate_zinco'], ['po:quimico', p, 'spray_sopra'], ['sal:queimou', p, 'fogo_apaga'], ['gambiarra:avisou', { obj }, 'estalo_eletrico'], ['fogo:rajada', p, 'chama_abre'], ['barreira:aberta', { id: 'b', ...p }, 'arrasta_movel'], ['escondeu', { ser: j, obj, viram: false }, 'roupa', 'respira_medo'], ['saiu_do_esconderijo', { ser: j }, 'roupa'], ['amarrou', { de: j, ser: s, com: 'fita_adesiva' }, 'fita_adesiva'], ['escapou_da_corda', { ser: s }, 'rasga_pano'], ['item:encheu', { item: { tipo: 'garrafa_pet' }, litros: 2 }, 'agua_mexe'], ['item:armou', { item: { tipo: 'x' }, obj }, 'engatilha'], ['pragas:fugiram', { ...p, qtd: 12 }, 'unha_na_porta'], ['fio:esticado', p, 'corda_puxa'], ['maquina:fez', { obj, item: {}, ...p }, 'interruptor'], ['orelhao:chamou', { de: obj, ...p }, 'orelhao_linha'], ['cerco:folga', { n: 1, de: 4, segundos: 20 }, 'megafone'], ['cerco:fim', { venceu: false }, 'mus_queda'], ['chefe:venceu', { id: 'x', ...p, jeito: 'luta' }, 'mus_marco'], ['chefe:prendeu', p, 'cela_fecha'], ['gesto', { quem: s, acao: 'golpe_cima', dur: 0.6 }, 'golpe_ar_pesado']]) { q.emite(n, e); q.anda(0.4); tem(q.ids(), ...ids); } q.nada();
});
