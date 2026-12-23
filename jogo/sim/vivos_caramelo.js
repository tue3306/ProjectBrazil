// O caramelo: vira-lata que escolhe você. Segue de longe, senta quando você para, espera na porta, rosna para o que você ainda não viu.
// Quem divide comida é levado até a casa dele, e entende por que ele andava sozinho. Depois disso, o resto é com actors/animais_companheiro.js.
import { anguloPara } from '../core/contas.js';
import { fazer } from '../actors/animais_atos.js';
import { cativar } from '../actors/animais_trato.js';
import { lugares, quadro, bicho, pensa, cronica, ve, bate, dar, falta } from './vivos_base.js';
import { Quadro } from './cenarios_lugar.js';

const CASAS = new Set(['casa_simples', 'casa_media', 'casa', 'sobrado', 'casa_sitio', 'casa_morro', 'barraco', 'sobrado_colonial']);
/** Segue o caminho que já achou, se o destino é o mesmo: refazer a ordem a cada segundo apagaria a rota. */
const vai = (h, b, x, z, ritmo, perto = 1.2) => { b.tPensa = 1.6; if (b.estado === 'andando' && b.faz && Math.hypot((b.faz.x ?? 1e9) - x, (b.faz.z ?? 1e9) - z) < 1.6) { b.faz.ritmo = ritmo; b.faz.ateSeg = h.sim.segundos + 9; return; } fazer(h.sim.animais, b, 'andando', { x, z, k: b.k, ritmo, perto, ate: 9 }); };
const senta = (h, b, como = 'sentado', dura = 2.4) => { const j = h.sim.jogador; b.tPensa = 1.6; fazer(h.sim.animais, b, 'olhando', { dura, pose: como, olha: { x: j.x, z: j.z } }); };

/** O portão por onde ele sai todo dia está só encostado. */
function abrePortoes(h, rota) { const m = h.sim.mundo, I = h.sim.dados.moveis; for (const q of rota) for (const o of m.objetosPerto(q.x, q.z, 1.2, q.k)) if (o.lado !== undefined && !o.aberta && !o.pregada && I[o.tipo]?.marcas?.includes('porta')) m.mudar(o, { trancada: false, aberta: true }); }
/** Prepara a casa dele, longe da vista: o dono na cama ou no sofá, a tigela vazia, o recado. */
function casa(h, a, b) {
  const l = lugares(h).porta(h.palco.s, CASAS, { comp: 3, larg: 3, dmin: 16, dmax: 80 }); if (!l) return false;
  const p = h.palco, c = p.comodos(l.pr, (q) => q.k === 0 && (q.x1 - q.x0) * (q.z1 - q.z0) >= 6)[0], d = c && p.noComodo(c); if (!d || !p.escondido(d.x + 0.5, d.z + 0.5, d.k, 8)) return false; if (l.entrada.obj) h.sim.mundo.mudar(l.entrada.obj, { trancada: false, aberta: true }); const rota = h.sim.nav.caminho({ x: b.x, z: b.z, k: b.k }, { x: l.x, z: l.z, k: 0 }, { quem: 'gente', maximo: 9000 }); if (!rota?.length || rota.length > 150) return false; h.usar(l.pr.id); abrePortoes(h, rota);
  const q = quadro(h, a, l), D = new Quadro(q.sis, { x: d.x + 0.5, z: d.z + 0.5, dx: l.dx, dz: l.dz, comp: 3, larg: 3, k: d.k, dentro: true }, a.id, p.s);
  D.corpo(0, 0, { traje: 'de_casa', nome: a.dono, sangue: 0.05, dias: p.s.entre(2, 6), itens: [['foto_familia', 1]] }); D.item('racao', 1, 0.8); if (p.s.chance(0.6)) D.item('coleira', 0.8, -0.6); D.papel('cenarios.papel.caramelo', -0.6, 0.8, { valores: { nome: a.nome, dono: a.dono } });
  a.casa = [l.x, l.z, d.x + 0.5, d.z + 0.5]; a.pr = l.pr.id; a.trilha = rota.filter((q, i) => i % 8 === 7 || i === rota.length - 1).map((q) => [Math.round(q.x * 10) / 10, Math.round(q.z * 10) / 10]); return true; /* o caminho já conferido, em passos curtos: ele conhece a rua */
}

export const CARAMELO = {
  caramelo: {
    pode: (h) => (h.sim.opcoes.fauna ?? 1) > 0 && !h.sim.animais.lista.some((b) => b.vivo && b.dono === 'jogador' && b.ficha.cerebro === 'cachorro'),
    comeca(h, a, e) {
      const p = h.palco, s = p.s, q = p.naRua(...e.dist) || p.ponto(...e.dist, (x, z) => p.aoAr(x, z)); if (!q || !lugares(h).dentroDoMapa(q.x, q.z)) return false; const nomes = h.sim.dados['balance/criaturas'].bichos.trato.nomes.cachorro;
      const b = p.bicho('cachorro_caramelo', q.x, q.z, { fome: 0.78, sede: 0.3, corpo: 0.55, confianca: 0.12, medo: 0, sujeira: 0.5, coleira: true, perso: { coragem: 0.72, latidor: 0.35, apego: 0.95, teimosia: 0.25, esperteza: 0.9 } }); if (!b) return false;
      Object.assign(a, { bichos: [b.id], x: q.x, z: q.z, k: 0, fase: 'longe', nome: s.um(nomes), dono: p.alguem().nome }); return true;
    },
    passo(h, a, dt) {
      if (!bate(a, 'p', dt, 1)) return; const { sim } = h, p = h.palco, j = sim.jogador, b = bicho(h, a.bichos[0]);
      if (!b?.vivo) { if (a.viu && b !== null) { pensa(h, 'caramelo.morreu', 'triste', null, true); sim.mente.abalar({ tristeza: 0.12 }); } return void (a.fim = 0); }
      a.x = b.x; a.z = b.z; const d = Math.hypot(b.x - j.x, b.z - j.z); ve(h, a, 24, b.x, b.z); if (!j.vivo || j.dormindo) return;
      if (b.dono === 'jogador') { if (!b.nome) b.nome = a.nome; cronica(h, 'caramelo.cronica', 0.35, { nome: b.nome }); return void (a.fim = 0); }
      if (b.estado === 'comendo' && !a.comeu && d < 14) { a.comeu = true; cativar(sim.animais, b, 0.1); }
      if (this.avisa(h, a, b) || b.perigo?.ser?.serenado || b.estado === 'fugindo' || b.estado === 'comendo' || b.estado === 'atacando') return;
      if (a.fase === 'leva') return this.leva(h, a, b, d); if (a.fase === 'casa') return this.vela(h, a, b, d);
      if (a.comeu && !a.casa && d < 14 && bate(a, 'casa', 1, 12)) { if (casa(h, a, b)) { a.fase = 'leva'; return void pensa(h, 'caramelo.leva', 'mundo', null, true); } }
      if (d > 90) return void (a.some = (a.some || 0) + 1, a.some > 40 && (a.fim = 0)); a.some = 0; const perto = a.comeu ? 5 : 12 - b.confianca * 14;
      if (sim.mundo.comodo(j.x, j.z, j.k) && !sim.mundo.comodo(b.x, b.z, b.k)) { if (d < 14) { senta(h, b, d < 8 ? 'sentado' : 'deitado', 4); if (a.viu && bate(a, 'porta', 1, 90)) pensa(h, 'caramelo.porta'); return; } }
      if (d > perto + 2.5) { const g = anguloPara(b.x - j.x, b.z - j.z); vai(h, b, j.x + Math.sin(g) * perto, j.z + Math.cos(g) * perto, d > 24 ? 'correr' : 'trotar'); } else if (j.vel < 0.4) { senta(h, b); if (a.viu && !a.sentou) { a.sentou = true; pensa(h, 'caramelo.para'); } }
    },
    /** Ele sabe antes: o que está perto, acordado e fora da vista. */
    avisa(h, a, b) {
      const p = h.palco, { sim } = h; let m = null, dm = 20; for (const s of sim.serenados.perto(b.x, b.z, 20, b.k)) { const q = Math.hypot(s.x - b.x, s.z - b.z); if (s.vivo !== false && q < dm && !p.aVista(s.x, s.z, s.k, 1.4)) { dm = q; m = s; } } if (!m || p.dist(b.x, b.z) > 22 || !bate(a, 'av', 1, 34)) return false;
      b.ang = anguloPara(m.x - b.x, m.z - b.z); sim.animais.pose(b, 'rosnar', 2.2); b.tPensa = 2; p.som('rosnado', b.x, b.z, b.k, 12); pensa(h, 'caramelo.avisa', 'medo', { rumo: p.direcao(m.x, m.z) }); return true;
    },
    /** Anda na frente, para, olha para trás. */
    leva(h, a, b, d) {
      const [x, z] = a.casa, D = Math.hypot(b.x - x, b.z - z); if (h.palco.dist(x, z) > 150) { a.fase = 'longe'; return; } if (D < (a.melhor ?? 1e9) - 1) { a.melhor = D; a.preso = 0; } else if (d < 13 && (a.preso = (a.preso || 0) + 1) > 45) { a.fase = 'longe'; return; } /* muro no caminho: desiste e volta a seguir */ if (D < 2.2 && d < 10) { a.fase = 'casa'; a.t = 0; pensa(h, 'caramelo.chegou', 'mundo', null, true); return; }
      if (d > 13) return senta(h, b); while (a.trilha?.length > 1 && Math.hypot(a.trilha[0][0] - b.x, a.trilha[0][1] - b.z) < 1.8) a.trilha.shift(); const [tx, tz] = a.trilha?.[0] || [x, z]; if (D > 1.6) vai(h, b, tx, tz, d < 6 ? 'trotar' : 'andar', 1.2); else senta(h, b);
    },
    /** Deita do lado de quem não acorda. */
    vela(h, a, b, d) {
      const [, , x, z] = a.casa; a.t++; if (Math.hypot(b.x - x, b.z - z) > 1.8) { if (b.estado !== 'andando') vai(h, b, x, z, 'andar', 1.2); } else senta(h, b, 'deitado', 4); const j = h.sim.jogador, dentro = h.sim.mundo.predio(j.x, j.z, j.k)?.id === a.pr;
      if (dentro && d < 6 && !a.soube) { a.soube = true; b.nome = a.nome; pensa(h, 'caramelo.dono', 'triste', { nome: a.nome, dono: a.dono }, true); h.sim.mente.abalar({ tristeza: 0.08 }); } if (a.soube && h.palco.dist(x, z) > 26 && a.t > 20) { a.fase = 'longe'; a.comeu = true; cativar(h.sim.animais, b, 0.35); pensa(h, 'caramelo.vem', 'mundo', { nome: a.nome }, true); }
    },
    opcoes: (h, a, q) => { const b = q.ser; if (!b || b.dono) return null; const l = []; if (a.soube) l.push({ modo: 'chamar_nome', segundos: 1.2, prioridade: 60, valores: { nome: a.nome } }); if (!a.comeu) l.push({ modo: 'dividir_comida', motivo: falta(h, 'comida'), segundos: 1.6, prioridade: 58, alcance: 5 }); if (!a.soube && !a.mao) l.push({ modo: 'estender_mao', segundos: 2.6, prioridade: 40, alcance: 6, pose: 'agachar_mexer' }); if (!a.soube) l.push({ modo: 'espantar', segundos: 0.8, prioridade: 4, alcance: 8 }); return l; },
    agir(h, a, modo) {
      const { sim } = h, b = bicho(h, a.bichos[0]); if (!b) return;
      if (modo === 'dividir_comida') { const nome = dar(h, null, 'comida'); if (!nome) return; b.fome = Math.max(0, b.fome - 0.45); sim.animais.pose(b, 'comer', 3); a.comeu = true; cativar(sim.animais, b, 0.2); return void pensa(h, 'caramelo.comeu', 'mundo', { o: nome }, true); }
      if (modo === 'estender_mao') { a.mao = true; cativar(sim.animais, b, 0.09); sim.animais.pose(b, 'abanar', 2.4); return void pensa(h, 'caramelo.cheirou', 'mundo', null, true); }
      if (modo === 'chamar_nome') { b.nome = a.nome; cativar(sim.animais, b, 0.9); sim.animais.pose(b, 'abanar', 3); sim.mente.aliviar({ solidao: 0.15, tristeza: 0.08 }); return void pensa(h, 'caramelo.veio', 'mundo', { nome: a.nome }, true); }
      b.medo = 1; b.confianca = 0; b.perigo = { ser: sim.jogador, x: sim.jogador.x, z: sim.jogador.z, d: 2, nota: 0.9, quando: sim.segundos }; h.palco.som('ganido', b.x, b.z, b.k, 16); sim.mente.abalar({ culpa: 0.05 }); pensa(h, 'caramelo.foi', 'triste', null, true); a.fim = 0;
    },
  },
};
/** O primeiro encontro vem cedo, na primeira meia hora; se a pessoa está fechada em casa, tenta de novo. */
export const DEPOIS_CARAMELO = {
  caramelo_vem(h, d) { if (h.vezes.caramelo || !(h.sim.opcoes.eventos > 0) && h.sim.opcoes.eventos !== undefined) return true; const j = h.sim.jogador; if (!j.vivo || j.dormindo || j.veiculo || h.sim.mundo.comodo(j.x, j.z, j.k) || !CARAMELO.caramelo.pode(h)) return h.sim.tempo.dia > (d.ate ?? 6); return !!h.comecarEvento('caramelo'); },
};
export function primeiroCaramelo(h) { h.sim.eventos.em('jogador:nasceu', () => { if (h.vezes.caramelo || h.sim.carregando || h.depois.some((q) => q.acao === 'caramelo_vem')) return; h.marcar(Math.floor(h.sim.tempo.minutos) + h.palco.s.inteiro(110, 330), 'caramelo_vem', {}); }); }
