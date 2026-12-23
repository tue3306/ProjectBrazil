// O que acontece na rua e nas casas dos outros. Cada evento: pode(h, e), comeca(h, a, e) → false se não deu, passo?(h, a, dt), minuto?(h, a, m), fim?(h, a).
// h é o sistema de acontecimentos; a é o evento em andamento, só com dados simples (vai para o salvo). Nada nasce à vista do jogador.
import { PISO } from '../world/tabelas.js';
import { limitar } from '../core/contas.js';
import { t } from '../core/texto.js';
import { variacao } from './historia_cena.js';
import { fazer } from '../actors/animais_atos.js';

const DESERTO = new Set(['casa', 'casa_simples', 'casa_media', 'sobrado', 'casa_morro', 'barraco', 'mercadinho', 'bar', 'loja', 'oficina', 'padaria', 'restaurante', 'casa_sitio', 'armazem', 'farmacia', 'lan_house', 'salao_beleza', 'comercio_quadra', 'sobrado_colonial', 'bloco_superquadra', 'predio_orla', 'galpao', 'hotel']);
const MORADIA = new Set(['casa', 'casa_simples', 'casa_media', 'sobrado', 'casa_morro', 'barraco', 'casa_sitio', 'bloco_superquadra', 'predio_orla', 'mansao', 'palafita', 'sobrado_colonial']);
/** Repete uma batida de som: devolve true quando é hora. */
const batida = (a, dt, cada) => { if ((a.t = (a.t ?? 0) - dt) > 0) return false; a.t += cada; return true; };
/** Cômodo de chão firme de um prédio, com pelo menos area células. */
const sala = (p, pr, area = 9, k = 0) => { const l = p.comodos(pr, (c) => c.k === k && (c.x1 - c.x0) * (c.z1 - c.z0) >= area); return l.length ? p.s.um(l) : null; };
const vazio = (h) => (p) => DESERTO.has(p.tipo) && p.id !== h.casaId() && !h.usado(p.id);

export const RUA = {
  alarme_carro: {
    pode: (h, e) => h.sim.veiculos.lista.some((v) => serveAlarme(h, v, e)),
    comeca(h, a, e) { const l = h.sim.veiculos.lista.filter((v) => serveAlarme(h, v, e)); if (!l.length) return false; const v = h.s.um(l); a.v = v.id; a.x = v.x; a.z = v.z; v.alarme.tem = true; v.alarme.toca = (a.fim - a.ini) * h.sim.tempo.segundosPorMinuto; if (h.palco.ouve(v.x, v.z, 100)) h.palco.frase('historia.ev.alarme_carro.ouve', 'medo', { direcao: h.palco.direcao(v.x, v.z) }); return true; },
    passo(h, a, dt) { if (!batida(a, dt, 2)) return; const v = h.sim.veiculos.lista.find((q) => q.id === a.v); if (!v) return void (a.fim = 0); if (!(v.alarme.toca > 0)) { if (!a.calado && h.palco.ouve(v.x, v.z, 100)) h.palco.frase('historia.ev.alarme_carro.morre'); a.fim = 0; } },
  },
  telefone: {
    pode: (h, e) => !!orelhao(h, e),
    comeca(h, a, e) { const o = orelhao(h, e); if (!o) return false; Object.assign(a, { obj: o.id, x: o.x + 0.5, z: o.z + 0.5, k: o.k, t: 0, toques: 0 }); return true; },
    passo(h, a, dt) { if (!batida(a, dt, 4)) return; a.toques++; h.palco.som('telefone', a.x, a.z, a.k, 48); if (a.toques === 1 && h.palco.ouve(a.x, a.z, 50)) h.palco.frase('historia.ev.telefone.toca', 'medo'); },
    fim(h, a) { if (!a.atendeu && h.palco.ouve(a.x, a.z, 50)) h.palco.frase('historia.ev.telefone.perdeu', 'medo'); },
  },
  luz_predio: {
    comeca(h, a, e) {
      const p = h.palco, l = p.predios(...e.dist, vazio(h)); p.s.embaralhar(l); for (const pr of l.slice(0, 6)) { const c = sala(p, pr, 6, pr.pisos > 1 && p.s.chance(0.6) ? 1 : 0) || sala(p, pr, 6); if (!c) continue; const q = p.noComodo(c); if (!q || !p.escondido(q.x, q.z, q.k, 20)) continue; const o = p.por('vela_acesa', q.x, q.z, q.k, 0, { ligado: true }); if (!o) continue; Object.assign(a, { obj: o.id, x: q.x + 0.5, z: q.z + 0.5, k: q.k, pr: pr.id, c: c.id }); h.usar(pr.id);
        p.bilhete('historia.ev.luz_predio.bilhete', q.x, q.z, q.k, { n: p.s.inteiro(0, 99) }); if (p.s.chance(0.5)) p.item(p.s.um(['sardinha_lata', 'pilha', 'fosforo', 'cobertor', 'cafe_po', 'agua_mineral']), q.x, q.z, q.k); return true; } return false;
    },
    passo(h, a, dt) {
      if (!batida(a, dt, 1)) return; const p = h.palco, j = p.j; if (a.apagou) { if (!a.achou && j.k === a.k && p.dist(a.x, a.z) < 3) { a.achou = true; p.frase('historia.ev.luz_predio.acha', 'medo'); } return; }
      const d = p.dist(a.x, a.z); if (!a.viu && d < 115 && !h.sim.mundo.comodo(j.x, j.z, j.k) && !j.dormindo) { a.viu = true; p.frase('historia.ev.luz_predio.ve', 'medo', { direcao: p.direcao(a.x, a.z) }); }
      if (d < h.eq.luz.perto_m && Math.abs(j.y - h.sim.mundo.altura(a.x, a.z, a.k)) < 8) apagarVela(h, a, true);
    },
    fim(h, a) { if (!a.apagou) apagarVela(h, a, false); },
  },
  apagao: {
    pode: (h) => rede(h) > 0.4,
    comeca(h, a) { const j = h.sim.jogador; h.sim.energia.rede.cortar(j.x, j.z, a.fim); a.x = j.x; a.z = j.z; h.palco.som('explosao', j.x + 60, j.z + 40, 0, 70); h.palco.frase('historia.ev.apagao.cai', 'medo'); return true; },
    fim(h, a) { if (rede(h) > 0.4) h.palco.frase('historia.ev.apagao.volta'); },
  },
  cano: {
    pode: (h) => typeof h.sim.agua.estourar === 'function',
    comeca(h, a, e) { const p = h.palco, l = []; for (const q of h.sim.agua.predios.values()) { if (!q.pias?.length || h.sim.agua.vazamento(q.p)) continue; const d = p.dist((q.p.x0 + q.p.x1) / 2, (q.p.z0 + q.p.z1) / 2); if (d >= e.dist[0] && d <= e.dist[1]) l.push(q); } if (!l.length) return false; const q = p.s.um(l), o = p.s.um(q.pias); h.sim.agua.estourar(q.p, o); Object.assign(a, { x: o.x + 0.5, z: o.z + 0.5, k: o.k, pr: q.p.id }); const c = h.sim.mundo.comodo(o.x, o.z, o.k); if (c) p.molharComodo(c, h.eq.cano.umidade); for (const s of h.sim.serenados.perto(o.x, o.z, 7, o.k)) h.sim.serenados.molhar?.(s, 0.8); if (p.ouve(o.x, o.z, 30)) p.frase('historia.ev.cano.ouve', 'medo', { direcao: p.direcao(o.x, o.z) }); return true; },
  },
  coro: {
    comeca(h, a, e) { const p = h.palco, s = p.s, ang = s.n() * Math.PI * 2, d = s.entre(...e.dist), lado = s.chance(0.5) ? 1 : -1; const cx = Math.sin(ang), cz = Math.cos(ang), L = 130; Object.assign(a, { x: p.j.x + cx * d + cz * L * lado, z: p.j.z + cz * d - cx * L * lado, vx: -cz * lado * ((2 * L) / (a.fim - a.ini)), vz: cx * lado * ((2 * L) / (a.fim - a.ini)), t: 0 }); if (!h.sim.mundo.pronto(p.j.x + cx * d, p.j.z + cz * d)) return false; p.frase('historia.ev.coro.ouve', 'medo', { direcao: p.direcao(a.x, a.z) }); return true; },
    // o canto anda pela rua e quem está de pé vai atrás dele: é assim que a horda muda de bairro
    passo(h, a, dt) { a.x += (a.vx * dt) / h.sim.tempo.segundosPorMinuto; a.z += (a.vz * dt) / h.sim.tempo.segundosPorMinuto; if (batida(a, dt, 3) && h.sim.mundo.pronto(a.x, a.z)) h.palco.som('coro', a.x, a.z, 0, h.palco.s.entre(55, 90)); },
    fim(h, a) { h.palco.frase('historia.ev.coro.passa', 'mundo', { para: h.palco.direcao(a.x, a.z) }); },
  },
  enterro: {
    comeca(h, a, e) {
      const p = h.palco, n = p.s.inteiro(4, 7); const q = p.ponto(...e.dist, (x, z) => p.aoAr(x, z) && !p.ehRua(x, z) && p.areaEscondida(x - 2, z - 2, n * 3, 6)); if (!q) return false; const sum = h.sim.radio.sumidos().filter((v) => h.sim.radio.estadoDe(v.n) === 'sumido'); const nomes = []; let covas = 0;
      for (let i = 0; i < n; i++) { const c = p.por('cova', q.x + i * 3, q.z, 0, 0, { desde: a.ini }); if (!c) continue; covas++; if (p.s.chance(0.7)) p.por('cruz_madeira', q.x + i * 3, q.z - 1, 0); if (nomes.length < 3 && sum.length) { const v = sum.splice(p.s.inteiro(0, sum.length - 1), 1)[0]; nomes.push(v.nome); (a.quem ??= []).push(v.n); } } if (covas < 2) return false;
      p.item('pa', q.x + n * 3, q.z, 0, { cond: 0.6 }); const b = p.bilhete('historia.ev.enterro.bilhete', q.x + 1, q.z + 2, 0, { n: p.s.inteiro(0, 99), quem: a.quem, valores: { nomes: nomes.join(', ') || '...', bairro: h.sim.mapa.bairro(q.x, q.z).nome } }); a.obj = b?.id; Object.assign(a, { x: q.x, z: q.z }); return true;
    },
    passo(h, a, dt) { if (a.viu || !batida(a, dt, 1)) return; if (h.palco.dist(a.x, a.z) < 16 && h.palco.aVista(a.x, a.z, 0)) { a.viu = true; h.palco.frase('historia.ev.enterro.ve'); h.sim.mente.abalar({ tristeza: 0.05, motivo: t('historia.motivo_mente.covas') }); } },
  },
  cachorro: {
    pode: (h) => h.palco.sabeBicho || h.sim.animais.lista.some((b) => b.vivo && /cachorro/.test(b.especie || b.tipo)),
    comeca(h, a, e) { const p = h.palco; let b = h.sim.animais.lista.find((q) => q.vivo && /cachorro/.test(q.especie || q.tipo) && !q.dono && p.dist(q.x, q.z) < 90); if (!b) { const q = p.naRua(...e.dist); if (!q) return false; b = p.bicho(p.s.um(['cachorro_caramelo', 'cachorro_preto']), q.x, q.z, { manso: 0.4 }); } if (!b) return false; a.ser = b.id; a.x = b.x; a.z = b.z; return true; },
    passo(h, a, dt) { if (a.viu || !batida(a, dt, 1)) return; const b = h.sim.animais.lista.find((q) => q.id === a.ser); if (!b) return void (a.fim = 0); a.x = b.x; a.z = b.z; if (h.palco.dist(b.x, b.z) < 26 && h.palco.aVista(b.x, b.z, b.k, 0.5)) { a.viu = true; h.palco.frase('historia.ev.cachorro.ve', 'humor'); } },
  },
  fuga: {
    comeca(h, a, e) {
      const p = h.palco, s = p.s, q = p.naRua(...e.dist); if (!q) return false; const ang = s.n() * Math.PI * 2, n = s.inteiro(3, 5); Object.assign(a, { x: q.x, z: q.z, ser: [] });
      // o rastro fica mesmo que ninguém veja a fila: o que cada um largou, na ordem em que pesou
      const coisas = s.embaralhar(['mala_aberta', 'mochila_largada', 'triciclo', 'roupa_espalhada', 'boneca_pano', 'carrinho_feira', 'sapato_perdido', 'sapato_perdido', 'caixa_papelao', 'roupa_espalhada']); for (let i = 0; i < 8; i++) { const x = q.x + Math.sin(ang) * i * 6 + s.entre(-2, 2), z = q.z + Math.cos(ang) * i * 6 + s.entre(-2, 2); if (p.escondido(x, z, 0, 14)) p.por(coisas[i], x, z, 0, s.inteiro(0, 3), h.sim.dados.moveis[coisas[i]]?.recipiente ? { desde: a.ini, itens: p.itens(s.embaralhar([['roupa_crianca'], ['foto_familia'], ['panela'], ['bolacha', 2], ['cobertor'], ['agua_mineral'], ['documento'], ['pelucia'], ['papel_higienico', 2], ['macarrao']]).slice(0, 3)) } : { desde: a.ini }); }
      const lx = p.j.x + (p.j.x - q.x) * 0.9, lz = p.j.z + (p.j.z - q.z) * 0.9; for (let i = 0; i < n; i++) { const g = p.gente({ x: q.x + s.entre(-2, 2), z: q.z + s.entre(-2, 2), ...p.alguem(), evento: 'fuga', viagem: { x: lx, z: lz }, itens: p.itens([[s.um(['mochila', 'trouxa', 'sacola']), 1]]) }); if (g) a.ser.push(g.id); } p.som('conversa', q.x, q.z, 0, 40); return true;
    },
    passo(h, a, dt) {
      if (!batida(a, dt, 1.5)) return; const p = h.palco; if (!a.viu && p.dist(a.x, a.z) < 13 && !a.ser.length) { a.viu = true; p.frase('historia.ev.fuga.rastro'); }
      for (const id of a.ser) { const g = h.sim.npcs.porId(id); if (!g?.vivo || p.dist(g.x, g.z) > 34 || !p.aVista(g.x, g.z, g.k)) continue; if (!a.viu) { a.viu = true; p.frase('historia.ev.fuga.ve', 'medo'); } if (!a.falou && p.dist(g.x, g.z) < 12) { a.falou = true; p.fala(g, variacao('historia.ev.fuga.fala', p.inedita('historia.ev.fuga.fala'))); } }
    },
  },
  ferido_rua: {
    comeca(h, a, e) {
      const p = h.palco, q = p.naRua(...e.dist); if (!q) return false; const g = p.alguem(); Object.assign(a, { x: q.x, z: q.z, nome: g.nome, sexo: g.sexo, mal: p.s.chance(h.eq.ferido.infectado), t: 0 }); const ser = p.gente({ x: q.x, z: q.z, ...g, ferido: true, evento: 'ferido_rua', infectado: a.mal }); if (ser) a.ser = ser.id; else { const c = p.corpo(q.x, q.z, 0, { nome: g.nome, agoniza: a.fim, itens: p.itens([['documento', 1, { nome: g.nome }], [p.s.um(['agua_mineral', 'bandagem', 'pilha', 'bolacha'])]]) }); if (!c) return false; a.obj = c.id; }
      for (let i = 0; i < 8; i++) p.por(i % 3 ? 'poca_sangue' : 'marca_arrasto', q.x - 2 * i * Math.sin(p.s.n()), q.z + i * 1.6, 0); return true;
    },
    passo(h, a, dt) {
      if (!batida(a, dt, 9)) return; const p = h.palco, g = a.ser ? h.sim.npcs.porId(a.ser) : h.sim.mundo.objetos.get(a.obj); if (!g || (a.ser && !g.vivo)) return void (a.fim = 0); a.x = a.ser ? g.x : a.x; a.z = a.ser ? g.z : a.z; p.som('tosse', a.x, a.z, 0, 26); a.gemeu = (a.gemeu || 0) + 1; if (a.gemeu % 4 === 1) p.som('grito', a.x, a.z, 0, 40); if (!a.viu && p.ouve(a.x, a.z, 42)) { a.viu = true; p.frase('historia.ev.ferido_rua.ouve', 'medo', { direcao: p.direcao(a.x, a.z) }); }
      if (!a.chegou && p.dist(a.x, a.z) < 4) { a.chegou = true; if (a.ser) p.fala(g, variacao(a.sexo === 'f' ? 'historia.ev.ferido.pede' : 'historia.ev.ferido.pede_m', p.inedita('historia.ev.ferido.pede'))); else { p.frase('historia.ev.ferido_rua.morre', 'mundo', { nome: a.nome }); h.sim.mente.abalar({ tristeza: 0.12, motivo: a.nome }); h.sim.mundo.mudar(g, { agoniza: 0 }); p.cronica('historia.ev.ferido_rua.cronica', 0.2, { nome: a.nome }); a.fim = 0; } }
    },
    fim(h, a) { if (!a.chegou && a.ser) { const g = h.sim.npcs.porId(a.ser); if (g?.vivo && a.mal && h.palco.escondido(g.x, g.z, g.k, 10)) h.virar(g); } },
  },
  carro_bate: {
    comeca(h, a, e) { const p = h.palco, q = p.naRua(...e.dist); if (!q) return false; Object.assign(a, { x: q.x, z: q.z, ang: p.s.n() * Math.PI * 2, bate: a.ini + 1, t: 0, d: 90 }); return true; },
    passo(h, a, dt) {
      const p = h.palco; if (!a.bateu) { a.d -= 26 * dt; if (batida(a, dt, 0.6)) p.som('motor', a.x + Math.sin(a.ang) * Math.max(0, a.d), a.z + Math.cos(a.ang) * Math.max(0, a.d), 0, 110); if (!a.ouviu && p.ouve(a.x, a.z, 130)) { a.ouviu = true; p.frase('historia.ev.carro_bate.ouve', 'medo'); } if (a.d > 0) return; a.bateu = true; a.t = 0;
        p.som('explosao', a.x, a.z, 0, 95); p.som('vidro', a.x, a.z, 0, 40); h.cena({ tipo: 'batida', x: a.x, z: a.z, ang: a.ang }); if (p.ouve(a.x, a.z, 90)) p.frase('historia.ev.carro_bate.buzina', 'medo'); return; }
      if (batida(a, dt, 2.2)) p.som('buzina', a.x, a.z, 0, 80);
    },
  },
  /** Alguém ainda dirige. Passa pela rua, atropela o que não é gente, e segue; às vezes o carro morre ali mesmo. */
  carro_passa: {
    pode: (h) => (h.sim.opcoes.npcs ?? 1) > 0 && !h.sim.npcs.volante.corridas.length,
    comeca(h, a) {
      const p = h.palco, s = p.s, j = p.j, N = h.sim.npcs, V = h.sim.veiculos, E = h.eq.carro_passa; let q = null, l = null; for (let i = 0; i < 10 && !l; i++) { const r = p.naRua(85, 150), e = r && h.eixo(r.x, r.z, 14); if (!e || !h.sim.mundo.pronto(e.x, e.z) || p.dist(e.x, e.z) < 70 || !p.escondido(e.x, e.z, 0, 60) || V.lista.some((o) => Math.hypot(o.x - e.x, o.z - e.z) < 8)) continue; const c = N.volante.trajeto(e, { x: j.x + (j.x - e.x) * 1.15, z: j.z + (j.z - e.z) * 1.15 }); if (c.length < 2) continue; let d = Infinity, [ax, az] = [e.x, e.z]; for (const [bx, bz] of c) { const L = (bx - ax) ** 2 + (bz - az) ** 2 || 1, u = limitar(((j.x - ax) * (bx - ax) + (j.z - az) * (bz - az)) / L, 0, 1); d = Math.min(d, Math.hypot(ax + (bx - ax) * u - j.x, az + (bz - az) * u - j.z)); [ax, az] = [bx, bz]; } if (d < E.perto_m) { q = e; l = c; } }
      if (!l) return false; const ang = Math.atan2(l[0][0] - q.x, l[0][1] - q.z), v = p.carro({ modelo: s.um(E.modelos), x: q.x, z: q.z, ang, sujeira: s.entre(0.3, 0.8), sangue: s.entre(0, 0.6), carga: 0.9, chaveOnde: 'ignicao', trancado: true }); if (!v) return false;
      for (const k in v.pecas) if (v.pecas[k] !== null) v.pecas[k] = Math.max(v.pecas[k], 0.6); const tipo = V.modelo(v).combustiveis?.[0] || 'gasolina'; v.tanque[tipo] = V.tanqueMax(v) * s.entre(0.12, 0.35); v.itens = p.itens(s.embaralhar([['agua_mineral', 2], ['feijoada_lata', 2], ['cobertor'], ['pilha', 3], ['lona'], ['corda'], ['analgesico'], ['arroz_1kg']]).slice(0, 4)); if (v.f) v.f.sujo = true;
      const lotacao = Math.min(v.bancos.length, s.inteiro(1, 3)); a.ser = []; for (let i = 0; i < lotacao; i++) { const g = p.gente({ x: q.x, z: q.z, ...p.alguem(), evento: 'carro_passa', min: 20 }); if (!g) break; V.sentarNo(v, i, g); a.ser.push(g.id); } if (!a.ser.length) { V.tirar(v); return false; }
      N.volante.dirigir(N.porId(a.ser[0]), v, l, { pressa: s.chance(E.pressa) }); Object.assign(a, { v: v.id, x: v.x, z: v.z, t: 0 }); return true;
    },
    passo(h, a, dt) { if (!batida(a, dt, 0.5)) return; const p = h.palco, v = h.sim.veiculos.porId(a.v); if (!v || !v.piloto) return void (a.fim = 0); a.x = v.x; a.z = v.z; if (!a.ouviu && p.ouve(v.x, v.z, 80)) { a.ouviu = true; p.frase('historia.ev.carro_passa.ouve', 'medo', { direcao: p.direcao(v.x, v.z) }); } if (!a.viu && p.dist(v.x, v.z) < 24 && p.aVista(v.x, v.z, v.k)) { a.viu = true; p.frase('historia.ev.carro_passa.ve', 'mundo'); h.sim.mente.aliviar({ solidao: 0.06 }); } },
    fim(h, a) { const v = h.sim.veiculos.porId(a.v); if (a.viu && (!v || v.piloto) && h.palco.j.vivo) h.palco.frase('historia.ev.carro_passa.foi', 'mundo'); },
  },
  tiros: {
    comeca(h, a, e) { const p = h.palco, q = p.naRua(...e.dist); if (!q) return false; Object.assign(a, { x: q.x, z: q.z, n: p.s.inteiro(...h.eq.tiros.n), t: 0 }); if (p.ouve(q.x, q.z, 180)) p.frase('historia.ev.tiros.ouve', 'medo', { direcao: p.direcao(q.x, q.z) }); h.cena({ tipo: 'cerco', x: q.x, z: q.z }); return true; },
    passo(h, a, dt) { if (a.n > 0 && batida(a, dt, h.palco.s.entre(0.25, 1.6))) { a.n--; h.palco.som('tiro', a.x, a.z, 0); if (!a.n) h.palco.som('grito', a.x, a.z, 0, 60); } },
  },
  rojoes: {
    comeca(h, a, e) { const p = h.palco, q = p.naRua(...e.dist); if (!q) return false; Object.assign(a, { x: q.x, z: q.z, n: 3, t: 0 }); p.frase('historia.ev.rojoes.ouve', 'mundo', { direcao: p.direcao(q.x, q.z) }); saquear(h, p.predios(50, 170, (r) => vazio(h)(r) && !MORADIA.has(r.tipo) && Math.hypot(r.x0 - q.x, r.z0 - q.z) > 60), 'rojoes'); return true; },
    passo(h, a, dt) { if (a.n > 0 && batida(a, dt, 1.3)) { a.n--; h.palco.som('rojao', a.x, a.z, 0); if (!a.n) h.palco.por('lixo_solto', a.x, a.z, 0, 0, { desde: a.ini }); } },
  },
  saque_alheio: { comeca(h, a, e) { const pr = saquear(h, h.palco.predios(...e.dist, vazio(h)), 'saque_alheio'); if (!pr) return false; a.pr = pr.id; a.x = (pr.x0 + pr.x1) / 2; a.z = (pr.z0 + pr.z1) / 2; return true; } },
  acampamento: {
    comeca(h, a, e) { const p = h.palco, l = p.predios(...e.dist, vazio(h)); p.s.embaralhar(l); for (const pr of l.slice(0, 8)) { const c = sala(p, pr, 12); if (!c || !p.areaEscondida(c.x0, c.z0, c.x1 - c.x0, c.z1 - c.z0, c.k, 18)) continue; a.pr = pr.id; a.x = (c.x0 + c.x1) / 2; a.z = (c.z0 + c.z1) / 2; h.cena({ tipo: 'acampamento', x: a.x, z: a.z, pr: pr.id, c: c.id, desde: a.ini }); h.usar(pr.id); return true; } return false; },
  },
  arvore: {
    comeca(h, a, e) {
      const p = h.palco, m = h.sim.mundo, d = h.sim.dados.moveis, l = []; for (const o of m.objetos.values()) { if (o.k !== 0 || !d[o.tipo].marcas?.includes('arvore')) continue; const q = p.dist(o.x, o.z); if (q >= e.dist[0] && q <= e.dist[1]) l.push(o); } p.s.embaralhar(l); for (const o of l.slice(0, 12)) if (p.escondido(o.x + 0.5, o.z + 0.5, 0, 14)) { derrubar(h, o); Object.assign(a, { x: o.x + 0.5, z: o.z + 0.5 }); if (p.ouve(o.x, o.z, 90)) p.frase('historia.ev.arvore.ouve', 'medo', { direcao: p.direcao(o.x, o.z) }); return true; } return false;
    },
  },
  botijao: {
    comeca(h, a, e) {
      const p = h.palco, m = h.sim.mundo, d = h.sim.dados.moveis, l = p.predios(...e.dist, (r) => MORADIA.has(r.tipo) && r.id !== h.casaId() && !h.usado(r.id)); p.s.embaralhar(l); const pr = l.find((r) => p.escondido((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2, 0, 24)); if (!pr) return false; const x = (pr.x0 + pr.x1) / 2, z = (pr.z0 + pr.z1) / 2; h.usar(pr.id); Object.assign(a, { x, z, pr: pr.id });
      const fog = p.objetosDo(pr, (o) => d[o.tipo].marcas?.includes('cozinhar'))[0]; const fx = fog?.x ?? Math.floor(x), fz = fog?.z ?? Math.floor(z); for (const o of p.objetosDo(pr, (o) => o.lado !== undefined && d[o.tipo].material !== 'metal')) if (!o.quebrada && p.s.chance(0.75)) m.mudar(o, { quebrada: true, aberta: false, tabuas: 0 }); if (fog) { m.tirar(fog); const r = p.naRua(0, 1) || p.ponto(4, 12, (a0, b0) => p.aoAr(a0, b0), { centro: { x, z } }); if (r) p.por(fog.tipo, r.x, r.z, 0, 0, { quebrada: true, itens: [], revistado: true }); }
      h.sim.eventos.emitir('explosao', { x: fx + 0.5, y: m.altura(fx, fz, 0) || 0, z: fz + 0.5, k: 0, forca: 0.8, de: null }); p.som('explosao', x, z, 0); if (p.s.chance(h.eq.fogo)) for (let i = 0; i < 4; i++) h.sim.fogo.acender(fx + p.s.inteiro(-2, 2), fz + p.s.inteiro(-2, 2), 0, 0.7, 'botijao'); p.corpo(fx + 1, fz + 1, 0, { queimado: 1, itens: [] }); if (p.ouve(x, z, 220)) p.frase('historia.ev.botijao.ouve', 'medo'); return true;
    },
    passo(h, a, dt) { if (!a.viu && batida(a, dt, 1) && h.palco.dist(a.x, a.z) < 22 && h.palco.aVista(a.x, a.z, 0, 2)) { a.viu = true; h.palco.frase('historia.ev.botijao.ve'); } },
  },
  gado: {
    pode: (h) => h.palco.sabeBicho && ['vaca', 'cavalo'].some((b) => h.sim.dados.animais[b]),
    comeca(h, a, e) { const p = h.palco, tipo = ['vaca', 'cavalo'].find((b) => h.sim.dados.animais[b]), q = p.ponto(...e.dist, (x, z) => p.aoAr(x, z)); if (!q) return false; a.ser = []; for (let i = 0; i < 6; i++) { const b = p.bicho(tipo, q.x + p.s.entre(-5, 5), q.z + p.s.entre(-5, 5), { medo: 0.9 }); if (b) a.ser.push(b.id); } if (!a.ser.length) return false; Object.assign(a, { x: q.x, z: q.z }); p.som('explosao', q.x, q.z, 0, 60); p.frase('historia.ev.gado.ouve', 'medo'); return true; },
    /* correm do estouro e passam por onde a pessoa está, vinte e poucos metros além dela */
    passo(h, a, dt) { if (!batida(a, dt, 1.1)) return; const p = h.palco, l = h.sim.animais.lista.filter((q) => q.vivo && a.ser.includes(q.id)); if (!l.length || (a.voltas = (a.voltas || 0) + 1) > 22) return; a.rumo ??= Math.atan2(p.j.x - a.x, p.j.z - a.z); for (const b of l) { b.perigo = null; b.tPensa = 1.6; fazer(h.sim.animais, b, 'fugindo', { x: b.x + Math.sin(a.rumo) * 22 + p.s.sino() * 4, z: b.z + Math.cos(a.rumo) * 22 + p.s.sino() * 4, k: b.k, ritmo: 'correr', perto: 3, ate: 20 }); } p.som('casco', l[0].x, l[0].z, l[0].k, 55); },
  },
  urubus: {
    comeca(h, a, e) { const p = h.palco, q = p.ponto(...e.dist, (x, z) => p.aoAr(x, z)); if (!q) return false; const g = p.alguem(); if (!p.corpo(q.x, q.z, 0, { nome: g.nome, estado: 'podre', sangue: 0.4, itens: p.itens([['documento', 1, { nome: g.nome }], ...p.s.embaralhar([['isqueiro'], ['faca_cozinha'], ['cigarro', 4], ['mapa_bairro'], ['agua_mineral'], ['analgesico'], ['pilha', 2], ['chave_fenda']]).slice(0, 3)]) })) return false; for (let i = 0; i < 3; i++) p.bicho('urubu', q.x + p.s.entre(-4, 4), q.z + p.s.entre(-4, 4)); Object.assign(a, { x: q.x, z: q.z, alto: 26 }); if (!h.sim.mundo.comodo(p.j.x, p.j.z, p.j.k)) { a.viu = true; p.frase('historia.ev.urubus.ve', 'mundo', { direcao: p.direcao(q.x, q.z) }); } return true; },
    passo(h, a, dt) { if (!a.viu && batida(a, dt, 2) && !h.sim.mundo.comodo(h.palco.j.x, h.palco.j.z, h.palco.j.k)) { a.viu = true; h.palco.frase('historia.ev.urubus.ve', 'mundo', { direcao: h.palco.direcao(a.x, a.z) }); } },
  },
  radio_liga: {
    comeca(h, a, e) { const p = h.palco, d = h.sim.dados.moveis, l = []; for (const o of h.sim.mundo.objetos.values()) if (d[o.tipo].marcas?.includes('radio') && !o.ligado && !o.quebrada) { const q = p.dist(o.x, o.z); if (q >= e.dist[0] && q <= e.dist[1] && p.escondido(o.x + 0.5, o.z + 0.5, o.k, 12) && h.sim.mundo.predio(o.x, o.z, o.k)?.id !== h.casaId()) l.push(o); } let o = l.length ? p.s.um(l) : null; if (!o) { const pr = p.s.embaralhar(p.predios(...e.dist, vazio(h)))[0], c = pr && sala(p, pr, 6), q = c && p.noComodo(c); if (q && p.escondido(q.x, q.z, q.k, 12)) o = p.por('radio', q.x, q.z, q.k, 0, { pilha: 0.5 }); } if (!o) return false; h.sim.mundo.mudar(o, { ligado: true, pilha: Math.max(0.3, o.pilha || 0), estacao: p.s.um(['nada', 'chiado', 'aberta', 'vigilia']) }); Object.assign(a, { obj: o.id, x: o.x + 0.5, z: o.z + 0.5, k: o.k }); if (p.ouve(a.x, a.z, 45)) p.frase('historia.ev.radio_liga.ouve', 'medo', { direcao: p.direcao(a.x, a.z) }); return true; },
    fim(h, a) { const o = h.sim.mundo.objetos.get(a.obj); if (o?.ligado) h.sim.mundo.mudar(o, { ligado: false }); },
  },
  choro: {
    comeca(h, a, e) {
      const p = h.palco, m = h.sim.mundo, l = p.predios(...e.dist, (r) => r.id !== h.casaId() && !h.usado(r.id)); p.s.embaralhar(l); for (const pr of l.slice(0, 8)) { const c = sala(p, pr, 9, -1) || sala(p, pr, 9, 0); const q = c && p.noComodo(c); if (!q || !p.escondido(q.x, q.z, q.k, 10)) continue; const s = p.trazer(q.x, q.z, q.k, { raio: 120, postura: 'sentado' }); if (!s) return false; p.item(p.s.um(['brinquedo', 'pelucia', 'boneca']), q.x + 1, q.z, q.k); Object.assign(a, { x: q.x + 0.5, z: q.z + 0.5, k: q.k, ser: s.id, pr: pr.id, t: 0 }); h.usar(pr.id); return true; } return false;
    },
    passo(h, a, dt) { if (!batida(a, dt, 7)) return; const p = h.palco, s = h.sim.serenados.porId(a.ser); if (!s?.vivo || s.estado !== 'dormente') return void (a.fim = 0); p.som('tosse', a.x, a.z, a.k, 34); if (!a.viu && p.ouve(a.x, a.z, 50)) { a.viu = true; p.frase('historia.ev.choro.ouve', 'medo'); } if (!a.achou && p.j.k === a.k && p.dist(a.x, a.z) < 5) { a.achou = true; p.frase('historia.ev.choro.acha', 'medo'); h.sim.mente.abalar({ panico: 0.25, motivo: t('historia.motivo_mente.choro') }); a.fim = 0; } },
  },
  gerador: {
    comeca(h, a, e) { const p = h.palco, l = p.s.embaralhar(p.predios(...e.dist, vazio(h))); for (const pr of l.slice(0, 8)) { const c = sala(p, pr, 12), q = c && p.noComodo(c); if (!q || !p.escondido(q.x, q.z, q.k, 24)) continue; const g = p.por('gerador', q.x, q.z, q.k, 0, { ligado: true, litros: 9 }); if (!g) continue; Object.assign(a, { obj: g.id, x: q.x + 0.5, z: q.z + 0.5, k: q.k, pr: pr.id, c: c.id, t: 0 }); h.usar(pr.id); if (p.ouve(q.x, q.z, 150)) p.frase('historia.ev.gerador.ouve', 'mundo', { direcao: p.direcao(q.x, q.z) }); return true; } return false; },
    passo(h, a, dt) { if (batida(a, dt, 5)) h.palco.som('gerador', a.x, a.z, a.k, 60); },
    fim(h, a) { const p = h.palco, o = h.sim.mundo.objetos.get(a.obj); if (o) h.sim.mundo.mudar(o, { ligado: false }); p.som('vidro', a.x, a.z, a.k, 60); p.som('grito', a.x, a.z, a.k, 80); if (p.ouve(a.x, a.z, 150)) p.frase('historia.ev.gerador.para', 'medo'); h.cena({ tipo: 'jantar', x: a.x, z: a.z, k: a.k, pr: a.pr, c: a.c }); },
  },
  caminhao: {
    comeca(h, a, e) { const p = h.palco, eixo = h.eixo(p.j.x, p.j.z, e.dist[1], (id, v) => v.tipo === 'rodovia' || v.tipo === 'avenida'); const q = p.ponto(...e.dist, (x, z) => { const v = h.eixo(x, z, 4, (id, w) => w.tipo === 'rodovia' || w.tipo === 'avenida'); return !!v; }); if (!eixo || !q) return false; Object.assign(a, { x: q.x, z: q.z, t: 0, d: 120, ang: Math.atan2(eixo.dx, eixo.dz) }); p.frase('historia.ev.caminhao.ouve', 'medo'); return true; },
    passo(h, a, dt) { const p = h.palco; if (a.d > 0) { a.d -= 22 * dt; if (batida(a, dt, 0.7)) { p.som('motor', a.x + Math.sin(a.ang) * a.d, a.z + Math.cos(a.ang) * a.d, 0, 130); p.som('buzina', a.x + Math.sin(a.ang) * a.d, a.z + Math.cos(a.ang) * a.d, 0, 130); } if (a.d <= 0) { p.som('explosao', a.x, a.z, 0, 170); h.cena({ tipo: 'caminhao', x: a.x, z: a.z, ang: a.ang }); } } },
  },
  barco: {
    comeca(h, a, e) { const p = h.palco, m = h.sim.mundo; const beira = (x, z) => { for (let q = 3; q <= 12; q += 3) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const pi = m.pronto(x + dx * q, z + dz * q) ? m.piso(x + dx * q, z + dz * q, 0) : 0; if (pi === PISO.agua_funda || pi === PISO.agua_rasa) return true; } return false; }; const q = p.ponto(...e.dist, (x, z) => p.aoAr(x, z) && beira(x, z), { tentativas: 160 }); if (!q) return false; Object.assign(a, { x: q.x, z: q.z }); h.cena({ tipo: 'barco', x: q.x, z: q.z }); return true; },
    passo(h, a, dt) { if (!a.viu && batida(a, dt, 1) && h.palco.dist(a.x, a.z) < 24 && h.palco.aVista(a.x, a.z, 0, 1)) { a.viu = true; h.palco.frase('historia.ev.barco.ve'); } },
  },
  rastro: {
    comeca(h, a, e) {
      const p = h.palco, l = p.s.embaralhar(p.predios(...e.dist, vazio(h))); for (const pr of l.slice(0, 8)) { const ent = p.entradas(pr)[0], c = sala(p, pr, 9), q = c && p.noComodo(c); if (!ent || !q || !p.escondido(q.x, q.z, q.k, 16)) continue; const r = p.ponto(14, 34, (x, z) => p.aoAr(x, z), { centro: ent.fora }); if (!r) continue; const g = p.alguem(); const cp = p.corpo(q.x, q.z, q.k, { nome: g.nome, desde: a.ini, itens: p.itens([['documento', 1, { nome: g.nome }], ['bilhete_papel', 1, { textoId: 'historia.ev.rastro.bilhete', n: p.s.inteiro(0, 99) }], ...p.s.embaralhar([['revolver', 1, { cond: 0.5 }], ['municao_revolver', 4], ['antibiotico'], ['bandagem', 2], ['lanterna'], ['facao']]).slice(0, 2)]) }); if (!cp) continue;
        p.arrasto(r.x, r.z, ent.fora.x, ent.fora.z); p.arrasto(ent.dentro.x, ent.dentro.z, q.x, q.z, q.k); if (!ent.obj.quebrada) h.sim.mundo.mudar(ent.obj, { aberta: true, trancada: false, sangue: 0.6 }); Object.assign(a, { x: r.x, z: r.z, pr: pr.id, fx: q.x, fz: q.z, k: q.k }); h.usar(pr.id); return true; } return false;
    },
    passo(h, a, dt) { if (!batida(a, dt, 1)) return; const p = h.palco; if (!a.viu && p.dist(a.x, a.z) < 9) { a.viu = true; p.frase('historia.ev.rastro.ve', 'medo'); } if (!a.achou && p.j.k === a.k && p.dist(a.fx, a.fz) < 4) { a.achou = true; a.viu = true; p.frase('historia.ev.rastro.acha', 'mundo'); a.fim = 0; } },
  },
  expurgo: {
    comeca(h, a, e) { const p = h.palco, q = p.naRua(...e.dist); if (!q) return false; Object.assign(a, { x: q.x, z: q.z, t: 0, fase: 0, mortos: 0 }); p.som('sirene', q.x, q.z, 0, 190); if (p.ouve(q.x, q.z, 200)) p.frase('historia.ev.expurgo.ouve', 'medo', { direcao: p.direcao(q.x, q.z) }); h.cena({ tipo: 'expurgo', x: q.x, z: q.z, quando: a.fim }); return true; },
    // a tropa limpa a rua do jeito dela: quem está de pé cai, e o barulho chama o bairro inteiro
    passo(h, a, dt) { const p = h.palco; if (!batida(a, dt, p.s.entre(0.4, 3.4))) return; a.fase++; p.som(a.fase % 9 === 0 ? 'grito' : 'tiro', a.x + p.s.entre(-14, 14), a.z + p.s.entre(-14, 14), 0); const S = h.sim.serenados; for (const s of S.perto(a.x, a.z, 42)) if (s.k === 0 && !p.aVista(s.x, s.z, s.k)) { S.matar(s, 'tiro'); a.mortos++; break; } if (p.dist(a.x, a.z) < 40 && !a.viu && p.aVista(a.x, a.z, 0)) { a.viu = true; p.frase('historia.ev.expurgo.perto', 'medo'); } },
    fim(h, a) { if (h.palco.ouve(a.x, a.z, 200)) h.palco.frase('historia.ev.expurgo.fim'); h.fato('expurgos'); },
  },
};

const serveAlarme = (h, v, e) => { const d = h.palco.dist(v.x, v.z); return v.alarme && d >= e.dist[0] && d <= e.dist[1] && !v.queimado && !(v.alarme.toca > 0) && (v.pecas?.bateria ?? 1) > 0.2 && v.motor !== 'ligado' && v.id !== h.sim.jogador.veiculo; };
const orelhao = (h, e) => { let m = null, d = e.dist[1]; for (const o of h.sim.mundo.objetos.values()) { if (o.tipo !== 'orelhao' || o.quebrada) continue; const q = h.palco.dist(o.x, o.z); if (q >= e.dist[0] && q < d) { d = q; m = o; } } return m; };
const rede = (h) => { const r = h.sim.energia.rede, j = h.sim.jogador; return r?.em && r.cortar ? r.em(j.x, j.z).v : 0; };
function apagarVela(h, a, visto) { a.apagou = true; const o = h.sim.mundo.objetos.get(a.obj), p = h.palco; if (o) { h.sim.mundo.tirar(o); p.item('vela', o.x, o.z, o.k, { usos: 1 }); } if (visto) p.frase('historia.ev.luz_predio.apaga', 'medo'); }
/** Alguém passou antes: leva quase tudo de um prédio e deixa a porta como quem não volta. */
function saquear(h, l, como) {
  const p = h.palco, m = h.sim.mundo, d = h.sim.dados.moveis; p.s.embaralhar(l); const pr = l.find((r) => p.escondido((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2, 0, 30)); if (!pr) return null; h.usar(pr.id); 
  for (const o of p.objetosDo(pr, (q) => d[q.tipo].recipiente && !q.revistado)) if (p.s.chance(h.eq.saque_alheio.parte)) { m.mudar(o, { revistado: true, itens: p.s.chance(0.25) ? p.itens([[p.s.um(['lata_vazia', 'saco_plastico', 'recibo', 'cartela_vazia', 'jornal'])]]) : [], mexido: true }); } for (const { obj, fora } of p.entradas(pr)) if (!obj.aberta && !obj.quebrada) { m.mudar(obj, { aberta: true, trancada: false }); p.espalhar([['lixo_solto', 2, { desde: h.sim.tempo.minutos }], ['garrafas_vazias', 1]], fora.x, fora.z, fora.k, 3); break; }
  h.vigiar({ tipo: como, pr: pr.id }); return pr;
}
/** Árvore que cai: tronco atravessado, vidro quebrado, muro no chão. */
function derrubar(h, o) { const p = h.palco, m = h.sim.mundo, s = p.s, r = s.inteiro(0, 3); m.tirar(o); const dx = r % 2 ? 1 : 0, dz = r % 2 ? 0 : 1; for (let i = 0; i < 2; i++) { const x = o.x + dx * (i * 3 + 1), z = o.z + dz * (i * 3 + 1); for (let q = 0; q < 3; q++) for (let l = 0; l < 4; l++) { const cx = x + dx * q, cz = z + dz * q; const v = m.pronto(cx, cz) ? m.abertura(cx, cz, 0, l) : null; if (v && !v.quebrada) m.mudar(v, { quebrada: true, aberta: false }); } p.por('tronco', x, z, 0, r); } p.espalhar([['folhas_secas', 4], ['arbusto', 2]], o.x, o.z, 0, 4); p.som('quebra_madeira', o.x, o.z, 0, 80); }
export { batida, sala, vazio, saquear, DESERTO, MORADIA };
