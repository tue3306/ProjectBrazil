// O jeito próprio de cada chefe. Uma função por chefe: (C, sis, s, r, dt, perto) → true quando ele cuidou do passo sozinho; false deixa o corpo agir como qualquer serenado.
// C = sistema Chefes; s = o corpo; r = registro salvo do chefe; s.ch = memória curta (some ao fechar o jogo). Todo golpe próprio avisa antes, com pose e som.
import { anguloPara, seguir, limitar } from '../core/contas.js';
import { ir, pose, virar, veloz, mudar, despertar } from './serenado_mente.js';
import { lembrar } from './serenado_sentidos.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const parar = (s, dt) => { s.vel = seguir(s.vel, 0, 10, dt); };
const caca = (s) => s.estado === 'perseguindo' || s.estado === 'atacando';
const inteiro = (s) => s.estado !== 'caido' && s.estado !== 'despertando' && !(s.tonto > 0) && !s.rasteja && !s.travessia && !s.caindo;
/** Prepara um golpe próprio: para, faz o gesto e conta o tempo do aviso. */
function preparar(C, s, nome, dur, acao, som, alcance) { s.ch.prep = { nome, t: 0, dur }; if (s.agarra) C.sim.serenados.soltar(s, 'largou'); pose(s, acao, dur); if (som) C.som(som, s, alcance); C.sim.eventos.emitir('chefe:avisa', { ser: s, golpe: nome, dura: dur }); }
/** Anda o aviso. 'avisando' | 'agora' | 'cortado' | null */
function aviso(s, dt) { const p = s.ch.prep; if (!p) return null; if (!inteiro(s)) { s.ch.prep = null; return 'cortado'; } p.t += dt; parar(s, dt); if (p.t < p.dur) return 'avisando'; s.ch.prep = null; return 'agora'; }
/** Vai até um ponto, ignorando o resto. true quando chegou. */
const vaiAte = (sis, s, x, z, dt, perto, modo) => ir(sis, s, x, z, s.k, veloz(sis, s, modo ?? sis.B.movimento.vagar), dt, perto, false) === 'chegou';
/** Item largado no chão mais perto dele. */
function noChao(C, s, tipo, raio) { let m = null, d = raio; for (const o of C.sim.mundo.objetosPerto(s.x, s.z, raio, s.k)) if (o.tipo === 'item_chao' && (typeof tipo === 'function' ? tipo(o.item) : o.item?.tipo === tipo)) { const q = Math.hypot(o.x + 0.5 - s.x, o.z + 0.5 - s.z); if (q < d) { d = q; m = o; } } return m; }

export const MENTES = {
  /** Anda de escudo na frente. Quando vê gente e tem farda por perto, para, leva o apito à boca e junta todos: nessa hora o escudo desce. */
  comandante(C, sis, s, r, dt, perto) {
    const B = C.B.comandante, { sim } = C, j = sim.jogador, a = aviso(s, dt); if (a === 'avisando') { s.guarda = sim.segundos + 0.4; virar(s, anguloPara(j.x - s.x, j.z - s.z), 2 * dt); return true; }
    if (a === 'agora') { C.som('apito', s, B.apito_m); const l = C.fardados(s, B.raio_m); for (const q of l) { if (q.estado === 'dormente') despertar(sis, q, 'som'); q.agito = 1; lembrar(sis, q, j.x, j.z, j.k, 0.9, 'som'); if (!caca(q) && q.estado !== 'despertando' && q.estado !== 'caido') mudar(sis, q, 'investigando', 'apito'); } if (!l.length && sim.segundos > (r.reforco || -1e9)) { r.reforco = sim.segundos + 240; if (sim.crises.trazer(3, s.x + C.s.entre(-45, 45), s.z + C.s.entre(-45, 45))) C.dizer('comandante.reforco', 'medo'); } s.ch.prox = sim.segundos + C.s.entre(...B.cada_s); C.dizer(l.length ? 'comandante.apitou' : 'comandante.apitou_so', 'medo'); return true; }
    s.ch.prox ??= sim.segundos + 3; if (perto && caca(s) && inteiro(s) && !s.agarra && sim.segundos > s.ch.prox && dist(s, j) < 26 && dist(s, j) > 2.2) { preparar(C, s, 'apito', B.aviso_s, 'beber', 'zipe', 14); C.dizer('comandante.vai_apitar', 'corpo'); return true; } return false;
  },

  /** Conta dinheiro. Nota no chão vale mais que gente viva: ele ajoelha e conta, e não vê mais nada. */
  gerente(C, sis, s, r, dt, perto) {
    const B = C.B.gerente, { sim } = C; if (s.ch.conta) { const c = s.ch.conta; if (!inteiro(s)) { s.ch.conta = null; return false; } parar(s, dt); c.t += dt; if (s.pose.acao !== 'agachar_mexer') pose(s, 'agachar_mexer', B.conta_s); if ((c.fala = (c.fala ?? 0) - dt) < 0) { c.fala = 4; C.som('gemido', s, 9); C.dizer('gerente.conta', 'medo', 9); } if (c.t < B.conta_s) return true; const o = sim.mundo.objetos.get(c.obj); if (o) { r.notas = (r.notas || 0) + 1; sim.mundo.tirar(o); } s.ch.conta = null; pose(s, 'parado'); if (r.notas >= B.notas) C.acalmar(r, s, 'sentado'); return true; }
    if (s.estado === 'dormente' || !inteiro(s) || (s.ch.olha = (s.ch.olha ?? 0) - dt) > 0) { if (s.ch.vai) return anda(); return false; } s.ch.olha = 0.4; const o = noChao(C, s, (i) => i?.tipo === 'dinheiro' && !i.contado, B.ve_m); s.ch.vai = o ? { id: o.id, x: o.x + 0.5, z: o.z + 0.5 } : null; return s.ch.vai ? anda() : false;
    function anda() { const v = s.ch.vai; if (!sim.mundo.objetos.has(v.id)) { s.ch.vai = null; return false; } if (s.agarra) sis.soltar(s, 'largou'); if (vaiAte(sis, s, v.x, v.z, dt, perto) || Math.hypot(v.x - s.x, v.z - s.z) < 0.8) { s.ch.vai = null; s.ch.conta = { t: 0, obj: v.id }; if (s.estado !== 'vagando') mudar(sis, s, 'vagando', 'dinheiro'); s.mem.vale = false; s.alvo = null; } return true; }
  },

  /** Faz a ronda das celas batendo o cassetete na grade. Quem está fora vai para dentro: ele agarra, arrasta e tranca. Quem está dentro, de porta fechada, é contado e deixado em paz. */
  carcereiro(C, sis, s, r, dt, perto) {
    const B = C.B.carcereiro, { sim } = C, j = sim.jogador, celas = r.celas || []; if (!celas.length || s.estado === 'dormente' || !inteiro(s)) return false; const minha = C.celaDe(r, j); // cela em que o jogador está, de porta fechada
    if (minha) { if (s.agarra) sis.soltar(s, 'largou'); s.alvo = null; s.mem.vale = false; if (caca(s) || s.estado === 'procurando' || s.estado === 'investigando') mudar(sis, s, 'vagando', 'contado'); }
    else if (caca(s)) { if (perto && dist(s, j) < 1.05 && j.k === s.k && !j.veiculo && sim.segundos > (s.ch.pega || 0)) { s.ch.pega = sim.segundos + 14; C.prender(r, s); return true; } return false; }
    else if (s.estado === 'investigando' || s.estado === 'procurando') return false;
    const i = (r.ronda = (r.ronda || 0) % celas.length), c = celas[i]; if (s.ch.bate) { parar(s, dt); virar(s, anguloPara(c.x - s.x, c.z - s.z), 4 * dt); if ((s.ch.bate -= dt) > 0) return true; s.ch.bate = 0; if (minha === c) { r.contas = (r.contas || 0) + 1; C.dizer(r.contas >= B.contas ? 'carcereiro.satisfeito' : 'carcereiro.contou', 'medo'); if (r.contas >= B.contas) { C.acalmar(r, s, 'sentado'); return true; } } r.ronda = (i + 1) % celas.length; return true; }
    if (vaiAte(sis, s, c.fx, c.fz, dt, perto) || Math.hypot(c.fx - s.x, c.fz - s.z) < 0.9) { s.ch.bate = B.para_s; pose(s, 'golpe_corte', 0.7); C.som('largar_metal', s, B.ouve_m); if (dist(s, j) < 16) C.dizer('carcereiro.ronda', 'medo', 14); } else if ((s.ch.molho = (s.ch.molho ?? 0) - dt) < 0) { s.ch.molho = 2.6; C.som('tranca', s, B.ouve_m * 0.7); } return true;
  },

  /** Rege o coro: sobe os braços e aponta, e os que cantam vão. Barulho mais alto que o canto o deixa surdo e solta todos. */
  regente(C, sis, s, r, dt, perto) {
    const B = C.B.regente, { sim } = C, j = sim.jogador; if (s.estado === 'dormente') return false; const a = aviso(s, dt); if (a === 'avisando') { if ((s.ch.canto = (s.ch.canto ?? 0) - dt) < 0) { s.ch.canto = 1.2; C.som('coro', s, 45); } virar(s, anguloPara(j.x - s.x, j.z - s.z), 3 * dt); return true; }
    if (a === 'agora') { const l = C.coro(s, B.raio_m); let n = 0; for (const q of l) { if (n >= B.manda) break; if (q.estado === 'dormente') despertar(sis, q, 'som'); q.agito = 1; lembrar(sis, q, j.x, j.z, j.k, 1, 'som'); if (q.estado === 'vagando') mudar(sis, q, 'investigando', 'canto'); n++; } s.ch.prox = sim.segundos + C.s.entre(...B.cada_s); C.dizer(n ? 'regente.mandou' : 'regente.sozinho', 'medo'); return true; }
    if (caca(s) && !(dist(s, j) < 2.4)) { parar(s, dt); virar(s, anguloPara(j.x - s.x, j.z - s.z), 2.4 * dt); if (s.pose.acao !== 'coro') pose(s, 'coro'); if (sim.segundos > (s.ch.prox ?? 0) && inteiro(s)) preparar(C, s, 'mandar', B.aviso_s, 'erguer', 'coro', 50); return true; } return false;
  },

  /** Corre em linha reta e só vira parado. Parede, trave e poste ganham dele. Bola no chão vale mais que você. */
  artilheiro(C, sis, s, r, dt, perto) {
    const B = C.B.artilheiro, { sim } = C, j = sim.jogador, m = sim.mundo; const k = s.ch.corre;
    if (k) { k.t += dt; s.ang = k.ang; s.vel = B.vel; if (s.pose.acao !== 'parado') pose(s, 'parado'); const andou = m.mover(s, Math.sin(k.ang) * B.vel * dt, Math.cos(k.ang) * B.vel * dt, { cair: true }); if (j.vivo && !k.pegou && dist(s, j) < 0.95 && j.k === s.k && !j.veiculo) { k.pegou = true; const dx = Math.sin(k.ang), dz = Math.cos(k.ang); sim.combate.derrubar(j, B.derruba_s, dx, dz, s); sim.saude.ferir(j, { parte: 'tronco', tipo: 'contusao', gravidade: B.gravidade, sujo: 0.1, origem: s }); C.dizer('artilheiro.trombou', 'corpo'); } if (andou < B.vel * dt * 0.35) { s.ch.corre = null; C.som('batida_porta', s, 30); sis.derrubar(s, B.tomba_s, 0, 0); s.guarda = sim.segundos + B.tomba_s + 0.5; C.dizer('artilheiro.bateu', 'corpo'); return true; } if (k.t > B.dura_s) { s.ch.corre = null; s.ch.prox = sim.segundos + 2; pose(s, 'parado'); } return true; }
    const a = aviso(s, dt); if (a === 'avisando') { if (s.ch.prep) virar(s, anguloPara(j.x - s.x, j.z - s.z), (s.ch.prep.t < s.ch.prep.dur * 0.6 ? 6 : 0) * dt); return true; } if (a === 'agora') { s.ch.corre = { t: 0, ang: s.ang }; C.som('passo_arrastado', s, 22); return true; }
    if (s.estado === 'dormente' || !inteiro(s)) return false; if ((s.ch.olha = (s.ch.olha ?? 0) - dt) < 0) { s.ch.olha = 0.4; const o = noChao(C, s, 'bola', B.ve_bola_m); s.ch.bola = o ? { id: o.id, x: o.x + 0.5, z: o.z + 0.5 } : null; }
    if (s.ch.bola) { const b = s.ch.bola; if (s.agarra) sis.soltar(s, 'largou'); if (vaiAte(sis, s, b.x, b.z, dt, perto, sis.B.movimento.perseguir) || Math.hypot(b.x - s.x, b.z - s.z) < 0.9) { const gol = (r.traves || []).some(([x, z]) => Math.hypot(x - b.x, z - b.z) < B.gol_m); if (gol) { C.acalmar(r, s, 'sentado'); return true; } const o = m.objetos.get(b.id); if (o) { const g = (r.traves || []).slice().sort((p, q) => Math.hypot(p[0] - b.x, p[1] - b.z) - Math.hypot(q[0] - b.x, q[1] - b.z))[0], an = g ? anguloPara(g[0] - b.x, g[1] - b.z) + C.s.entre(-0.5, 0.5) : C.s.n() * 6.28, L = C.s.entre(3, 6); for (let q = L; q > 1; q -= 0.8) { const nx = b.x + Math.sin(an) * q, nz = b.z + Math.cos(an) * q; if (!m.solido(nx, nz, s.k) && m.ve(b.x, b.z, s.y + 0.6, nx, nz, s.y + 0.6)) { const it = o.item; m.tirar(o); C.palco.por('item_chao', nx, nz, s.k, 0, { item: it, dx: 0, dz: 0 }); break; } } } pose(s, 'chutar', 0.5); C.som('golpe', s, 12); s.ch.bola = null; s.ch.olha = 1.4; C.dizer('artilheiro.chutou', 'mundo', 20); } return true; }
    if (perto && caca(s) && sim.segundos > (s.ch.prox ?? 0) && dist(s, j) > 2.6 && dist(s, j) < 15 && m.ve(s.x, s.z, s.y + 1.2, j.x, j.z, j.y + 1.1)) { preparar(C, s, 'arrancada', B.aviso_s, 'armar_bote', 'casco', 20); s.ch.prox = sim.segundos + C.s.entre(...B.cada_s); return true; } return false;
  },

  /** Continua de plantão: passa leito por leito. Quem está deitado é paciente. Quem está de pé está fugindo do leito. */
  plantonista(C, sis, s, r, dt, perto) {
    const B = C.B.plantonista, { sim } = C, j = sim.jogador, L = r.leitos || []; if (s.estado === 'dormente' || !inteiro(s)) return false; const deitado = j.dormindo; if (deitado) { if (s.agarra) sis.soltar(s, 'largou'); s.alvo = null; s.mem.vale = false; if (s.estado !== 'vagando') { mudar(sis, s, 'vagando', 'paciente'); C.dizer('plantonista.paciente', 'medo'); } } else if (s.estado !== 'vagando') { s.jeito = Math.max(s.jeito, B.pressa); return false; } if (!L.length) return false;
    const i = (r.ronda = (r.ronda || 0) % L.length), [x, z] = L[i]; if (s.ch.exame) { parar(s, dt); if ((s.ch.exame -= dt) > 0) return true; s.ch.exame = 0; r.ronda = (i + 1) % L.length; return true; } if (vaiAte(sis, s, x, z, dt, perto) || Math.hypot(x - s.x, z - s.z) < 1.1) { s.ch.exame = B.exame_s; pose(s, 'mexer', B.exame_s); C.som('vasculhar', s, 12); if (dist(s, j) < 12) C.dizer('plantonista.exame', 'medo', 16); } return true;
  },

  /** Enquanto a água toca nela, ela se refaz. Longe da água ela seca e para. */
  lavadeira(C, sis, s, r, dt, perto) {
    const B = C.B.lavadeira, { sim } = C, m = sim.mundo, j = sim.jogador; const agua = m.piso(s.x, s.z, s.k); const na = agua === 22 || agua === 23; if (na) { s.umid = 1; for (const p of ['cabeca', 'tronco', 'braco_e', 'braco_d', 'perna_e', 'perna_d']) { const cheia = C.cheia(s, p); if (s.partes[p] > 0 && s.partes[p] < cheia) s.partes[p] = Math.min(cheia, s.partes[p] + cheia * B.refaz_s * dt); } if (perto && caca(s) && C.inteireza(s) < 0.95) C.dizer('lavadeira.refaz', 'medo', 25); } else s.umid = Math.max(0.1, s.umid - B.seca_s * dt);
    if (s.estado === 'dormente') return false; if (!inteiro(s)) return false; if ((s.ch.olha = (s.ch.olha ?? 0) - dt) < 0) { s.ch.olha = 0.5; const o = noChao(C, s, (q) => q?.tipo === 'roupa_crianca', B.ve_m); s.ch.pano = o ? { id: o.id, x: o.x + 0.5, z: o.z + 0.5 } : null; } if (s.ch.pano) { if (s.agarra) sis.soltar(s, 'largou'); const p = s.ch.pano; if (vaiAte(sis, s, p.x, p.z, dt, perto) || Math.hypot(p.x - s.x, p.z - s.z) < 0.9) { const o = m.objetos.get(p.id); if (o) m.tirar(o); C.acalmar(r, s, 'sentado'); } return true; }
    if (caca(s) && r.casa && Math.hypot(s.x - r.casa[0], s.z - r.casa[1]) > B.larga_m && dist(s, j) > 2) { C.dizer('lavadeira.volta', 'mundo', 30); s.alvo = null; s.mem.vale = false; mudar(sis, s, 'vagando', 'agua'); s.ch.volta = 14; } if (s.ch.volta > 0 || (s.estado === 'vagando' && !na && r.casa)) { s.ch.volta = Math.max(0, (s.ch.volta || 0) - dt); if (Math.hypot(s.x - r.casa[0], s.z - r.casa[1]) > 1.2) { vaiAte(sis, s, r.casa[0], r.casa[1], dt, perto, sis.B.movimento.perseguir); return true; } s.ch.volta = 0; if (s.pose.acao !== 'agachar_mexer') pose(s, 'agachar_mexer', 3); if ((s.ch.bate = (s.ch.bate ?? 0) - dt) < 0) { s.ch.bate = 1.7; C.som('esfregar', s, 26); } parar(s, dt); return true; } return false;
  },

  /** Não larga o trilho. Quem pisa fora está fora do mundo dele; quem fica na linha ouve a buzina. Luz vermelha na linha manda parar. */
  maquinista(C, sis, s, r, dt, perto) {
    const B = C.B.maquinista, { sim } = C, j = sim.jogador; if (s.estado === 'dormente' || !r.eixo) return false; const e = r.eixo, u = (q) => (q.x - e.x) * e.dx + (q.z - e.z) * e.dz, v = (q) => (q.x - e.x) * -e.dz + (q.z - e.z) * e.dx, ponto = (n) => ({ x: e.x + e.dx * n, z: e.z + e.dz * n }); const a = aviso(s, dt); if (a === 'avisando') return true;
    if (a === 'agora') { C.som('buzina', s, B.buzina_m); s.ch.prox = sim.segundos + C.s.entre(...B.cada_s); C.dizer('maquinista.buzinou', 'medo'); s.ch.pressa = 5; return true; } if (!inteiro(s)) return false; s.ch.pressa = Math.max(0, (s.ch.pressa || 0) - dt);
    if ((s.ch.olha = (s.ch.olha ?? 0) - dt) < 0) { s.ch.olha = 0.6; const luz = C.sim.mundo.objetosPerto(s.x, s.z, B.ve_luz_m, 0).find((o) => (o.tipo === 'vela_acesa' || o.tipo === 'fogueira') && o.ligado !== false && Math.abs(v({ x: o.x + 0.5, z: o.z + 0.5 })) < 2.4); if (luz) { C.dizer('maquinista.sinal', 'mundo'); C.acalmar(r, s, 'de_pe'); return true; } }
    const naLinha = Math.abs(v(j)) < 2.3 && Math.abs(u(j) - u(s)) < 40 && Math.abs(u(j)) < B.anda_m && j.vivo && !j.veiculo; if (dist(s, j) < 1.5 && caca(s)) return false; if (naLinha) { if (sim.segundos > (s.ch.prox ?? 0) && dist(s, j) > 5) { preparar(C, s, 'buzina', B.aviso_s, 'erguer', 'motor', 30); return true; } const p = ponto(u(j)); ir(sis, s, p.x, p.z, s.k, veloz(sis, s, sis.B.movimento.perseguir) * (s.ch.pressa ? B.pressa : 1), dt, perto, false); return true; }
    if (s.agarra) return false; if (caca(s) || s.estado === 'investigando' || s.estado === 'procurando') { s.alvo = null; s.mem.vale = false; mudar(sis, s, 'vagando', 'linha'); C.dizer('maquinista.fora', 'mundo', 25); } r.sentido ??= 1; if (Math.abs(u(s)) > B.anda_m) r.sentido = u(s) > 0 ? -1 : 1; const p = ponto(limitar(u(s) + r.sentido * 6, -B.anda_m - 5, B.anda_m + 5)); if (ir(sis, s, p.x, p.z, s.k, veloz(sis, s, sis.B.movimento.vagar), dt, perto, false) === 'preso') r.sentido = -r.sentido; return true;
  },
};
