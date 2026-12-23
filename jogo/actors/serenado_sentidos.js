// O que o serenado percebe: vista ruim em cone, ouvido bom, faro no vento e toque. Nada de conhecimento perfeito: tudo vira uma lembrança curta de um lugar.
import { limitar, misturar, giro, anguloPara } from '../core/contas.js';
import { OPOSTO, PAREDES } from '../world/tabelas.js';
import { NADA } from '../world/mundo.js';

/** Guarda o lugar do estímulo. Só troca uma lembrança melhor por outra mais forte ou mais nova. */
export function lembrar(sis, s, x, z, k, certeza, origem) {
  const m = s.mem, agora = sis.sim.segundos; if (m.vale && certeza < m.certeza * Math.exp(-(agora - m.t) / 12)) return false;
  m.vale = true; m.x = x; m.z = z; m.k = k; m.t = agora; m.certeza = certeza; m.origem = origem; m.vx = 0; m.vz = 0; return true;
}
/** Quantas células de largura tem o lugar, no lado mais apertado (1 a 4): beco, corredor e vão de porta dão pouco. */
export function larguraEm(m, x, z, k) {
  let menor = 4; for (let e = 0; e < 2; e++) { let n = 1; for (const l of e ? [1, 3] : [0, 2]) { let cx = x, cz = z, ck = k; for (let i = 0; i < 3; i++) { const kn = m.passo(cx, cz, ck, l); if (kn === NADA) break; cx += l === 1 ? 1 : l === 3 ? -1 : 0; cz += l === 2 ? 1 : l === 0 ? -1 : 0; ck = kn; n++; } } menor = Math.min(menor, n); } return menor;
}
/** Quem pode ser caçado agora, com o que muda a facilidade de enxergar cada um (luz, tempo, postura). Refeito 4 vezes por segundo, uma vez para todos. */
export function atualizarAlvos(sis) {
  const { sim, B } = sis, V = B.visao, l = sis.alvos; let n = 0; const j = sim.jogador;
  const por = (ser, especie) => {
    const a = l[n] || (l[n] = { ser: null, especie: '', claro: 1, nitidez: 1, altura: 1.5, agachado: false, px: 0, pz: 0, vx: 0, vz: 0, quando: -1, cel: -1, vagas: 8 }); n++; const passou = sim.segundos - a.quando; if (a.ser === ser && passou > 0.01 && passou < 1.5) { a.vx = (ser.x - a.px) / passou; a.vz = (ser.z - a.pz) / passou; } else a.vx = a.vz = 0; a.ser = ser; a.px = ser.x; a.pz = ser.z; a.quando = sim.segundos; a.especie = especie;
    const cx = Math.floor(ser.x), cz = Math.floor(ser.z), cel = ((cx + cz * 8192) * 16 + ser.k + 2) * 7 + (sim.mundo.versao % 7); if (cel !== a.cel) { a.cel = cel; a.vagas = ser.veiculo || larguraEm(sim.mundo, cx, cz, ser.k) > B.ataque.beco_m ? B.ataque.vagas : B.ataque.vagas_beco; }
    const claro = limitar(Number(sim.energia.claridade(ser.x, ser.z, ser.k)) || 0, 0, 1); const tempo = sim.clima.agora(ser.x, ser.z); const fora = !sim.mundo.coberto(ser.x, ser.z, ser.k);
    const vel = ser.vel || 0; const agachado = ser.andar === 'agachado' || ser.andar === 'agachar' || !!ser.agachado || !!ser.dormindo; const luz = luzNaMao(sim, ser);
    let v = misturar(V.escuro, 1, claro); if (luz) v = Math.max(v, Math.min(1, V.escuro * V.luz_na_mao)); v *= 1 - V.neblina * Math.max(tempo.neblina || 0, sim.clima.nevoaEm(ser.x, ser.z)); if (fora) v *= 1 - V.chuva * (tempo.chuva || 0);
    v *= agachado ? V.agachado : vel < 0.2 ? V.parado : vel > 3 ? V.correndo : 1; if (especie === 'jogador') { v *= limitar(1 - V.furtividade * (sim.habilidades.nivel('furtividade') || 0), 0.4, 1); if (sis.disfarcado()) v *= vel > 3 ? 1 : V.disfarce; } else if (especie === 'bicho') v *= limitar(0.35 + (ser.r || 0.3), 0.4, 1.2);
    a.claro = claro; a.nitidez = v; a.agachado = agachado; a.altura = especie === 'bicho' ? Math.min(1, (ser.r || 0.3) * 2) : agachado ? 0.8 : 1.45;
  };
  if (j.vivo && !j.escondido) por(j, 'jogador'); for (const p of sim.npcs.lista) if (p.vivo !== false) por(p, 'npc'); for (const b of sim.animais.lista) if (b.vivo !== false && sis.ehPresa(b)) por(b, 'bicho'); sis.nAlvos = n;
}
function luzNaMao(sim, ser) { if (ser === sim.jogador && sim.lume) { const e = sim.lume.mao.estado(); return e.acesa && !e.visao; } const m = ser.maos; if (!m) return false; return !!((m.dir && (m.dir.ligado || m.dir.aceso)) || (m.esq && (m.esq.ligado || m.esq.aceso))); }
/** Agachado colado atrás de mureta, carro ou móvel, no lado de onde o serenado olha. */
export function atrasDeAlgo(sim, ser, s) {
  const m = sim.mundo, dx = s.x - ser.x, dz = s.z - ser.z, x = Math.floor(ser.x), z = Math.floor(ser.z); const lados = [Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 1 : 3) : dz > 0 ? 2 : 0]; const outro = lados[0] % 2 ? (dz > 0 ? 2 : 0) : dx > 0 ? 1 : 3; if (Math.min(Math.abs(dx), Math.abs(dz)) > Math.max(Math.abs(dx), Math.abs(dz)) * 0.5) lados.push(outro);
  for (const l of lados) { const xn = x + (l === 1 ? 1 : l === 3 ? -1 : 0), zn = z + (l === 2 ? 1 : l === 0 ? -1 : 0), kn = m.camadaPerto(xn, zn, m.altura(x, z, ser.k)); const p = PAREDES[m.parede(x, z, ser.k, l)], q = kn === NADA ? null : PAREDES[m.parede(xn, zn, kn, OPOSTO[l])]; const tampa = (p.alt >= 0.9 && !p.anda) || (q && q.alt >= 0.9 && !q.anda) || (kn !== NADA && m.solido(xn, zn, kn) > 0); if (!tampa) return false; }
  return true;
}
/** Chance por segundo de notar este alvo com os olhos (0 = não vê). */
export function vista(sis, s, a) {
  const V = sis.B.visao, t = a.ser, dx = t.x - s.x, dz = t.z - s.z, d2 = dx * dx + dz * dz; const cacando = s.alvo === t && (s.estado === 'perseguindo' || s.estado === 'atacando');
  let alcance = V.alcance * misturar(0.45, 1, s.atividade) * a.nitidez * (cacando ? V.cacando : 1); if (s.comendo) alcance *= sis.B.comer.atento; if (s.recuo > 0 && !cacando) alcance *= sis.B.respiro.vista; alcance = Math.max(V.minimo, alcance); if (d2 > alcance * alcance) return 0;
  const g = Math.abs(giro(s.ang, anguloPara(dx, dz))); if (g > (cacando ? Math.PI : V.canto) && d2 > 1.4) return 0; if (Math.abs(t.y - s.y) > 9) return 0;
  const rasteiro = s.rasteja || s.estado === 'caido'; if (!sis.sim.mundo.ve(s.x, s.z, s.y + (rasteiro ? 0.5 : 1.5), t.x, t.z, t.y + a.altura)) return 0;
  if (sis.sim.combate.tapaVista(s.x, s.z, t.x, t.z)) return 0; const d = Math.sqrt(d2); let v = V.base_por_s + V.por_s * (1 - d / alcance); if (g > V.cone && !cacando) v *= V.canto_fator; if (a.agachado && d > 1.6 && atrasDeAlgo(sis.sim, t, s)) v *= V.atras_de_algo; return v * misturar(0.4, 1.15, s.atividade);
}
/** Olha em volta. Preenche s.nota (0..1) e, quando passa de 1, escolhe o alvo. Devolve o alvo visto agora ou null. */
export function olhar(sis, s, dt) {
  const V = sis.B.visao; let melhor = null, nota = 0; if (s.zonzo > 0 || s.aparencia.faltando.includes('cabeca')) return null;
  for (let i = 0; i < sis.nAlvos; i++) { const a = sis.alvos[i]; const dx = a.ser.x - s.x, dz = a.ser.z - s.z; if (dx > 34 || dx < -34 || dz > 34 || dz < -34) continue; const v = vista(sis, s, a); if (v > nota) { nota = v; melhor = a; } }
  if (!melhor) { s.nota = Math.max(0, s.nota - V.esquece_por_s * dt); return null; }
  const antes = s.nota; s.nota = Math.min(1.2, s.nota + nota * dt); const t = melhor.ser;
  if (s.nota >= 1) { const m = s.mem; m.vale = true; m.vx = melhor.vx; m.vz = melhor.vz; m.x = t.x; m.z = t.z; m.k = t.k; m.t = sis.sim.segundos; m.certeza = 1; m.origem = 'viu'; s.alvo = t; s.vendo = sis.sim.segundos; return t; }
  if (antes < V.desconfia && s.nota >= V.desconfia) { s.desconfia = 1.6; s.olhaPara = anguloPara(t.x - s.x, t.z - s.z); } return null;
}
/** Som que chegou ao ouvido dele. forca 0..1. Devolve o que decidiu: null, 'acorda' ou 'vai'. */
export function escutar(sis, s, som, forca) {
  if (som.atirador === s) return null; // o próprio estampido não o distrai
  if (s.recuo > 0 && !som.fonte?.serenado) forca *= sis.B.respiro.ouvido;
  const A = sis.B.audicao, alc = som.alcance ?? sis.sim.dados.sons[som.tipo]?.alcance ?? 6, sobra = alc * forca, ativ = s.atividade; if (forca < A.forca_min || sobra < A.sobra_min) return null;
  const colega = !!som.fonte?.serenado; if (colega && som.fonte.tipo !== 'coro' && som.tipo === 'gemido' && som.fonte.estado !== 'perseguindo' && som.fonte.estado !== 'atacando') return null;
  const bicho = !!som.fonte?.animal && som.tipo !== 'latido' && som.tipo !== 'galo'; if (bicho && (s.alvo?.vivo && sis.sim.segundos - s.vendo < 20 || s.estado === 'dormente' && ativ < 0.3)) return null; // canto de bicho do mato é paisagem: não tira ninguém de uma pessoa nem acorda quem está seco
  if (s.estado === 'dormente') { if (colega && som.tipo !== 'batida_porta' && ativ < 0.12) return null; if (alc * (1 - forca) > misturar(A.dorme_perto_m + alc * A.dorme_perto_alc, alc, limitar(ativ / 0.35, 0, 1))) return null; /* seco, só barulho colado */ if (sobra < A.dorme_sobra - A.dorme_sobra_ativo * ativ || forca < A.dorme_forca - A.dorme_forca_ativo * ativ) return null; }
  else if ((s.estado === 'perseguindo' || s.estado === 'atacando') && sis.sim.segundos - s.vendo < 2) return null;
  if (colega && som.tipo === 'coro') return chamado(sis, s, som, forca);
  let certeza = limitar(forca * 0.85 + 0.1, 0, 0.9); if (colega) certeza *= A.colega + (som.tipo === 'batida_porta' ? 0.3 : 0); if (bicho) certeza *= A.bicho; if (s.comendo && certeza < 0.6) return null;
  // colega batendo em porta: o que interessa é o que está atrás dela, não a porta
  if (colega && som.tipo === 'batida_porta') { if (Math.hypot(som.x - s.x, som.z - s.z) < 3.2 && (s.mem.vale || s.porta)) return null; const q = som.fonte.mem; if (q?.vale) { if (!lembrar(sis, s, q.x, q.z, q.k, Math.min(certeza, q.certeza * 0.9), 'som:batida_porta')) return null; s.mem.t = q.t; return s.estado === 'dormente' ? 'acorda' : 'vai'; } }
  const mesmo = s.mem.origem === 'som:' + som.tipo && Math.hypot(s.mem.x - som.x, s.mem.z - som.z) < 5; if (mesmo) { s.enjoo = Math.min(0.85, s.enjoo + A.cansa_do_mesmo); if (sis.sorteio.chance(s.enjoo)) return null; } else s.enjoo = Math.max(0, s.enjoo - 0.3);
  const erro = (1 - forca) * A.erro_m, so = sis.sorteio; const x = som.x + so.entre(-erro, erro), z = som.z + so.entre(-erro, erro);
  const k = Number.isNaN(sis.sim.mundo.altura(x, z, som.k)) ? null : som.k; return lembrar(sis, s, k === null ? som.x : x, k === null ? som.z : z, som.k ?? 0, certeza, 'som:' + som.tipo) ? (s.estado === 'dormente' ? 'acorda' : 'vai') : null;
}
/** O coro chama de verdade: quem está ao alcance larga o que não for gente e vai se juntar em volta de quem canta. Repetir não cansa. */
function chamado(sis, s, som, forca) {
  const A = sis.B.audicao, so = sis.sorteio, f = som.fonte, dorme = s.estado === 'dormente'; if (s.horda || s.comendo || s.estado === 'perseguindo' || s.estado === 'atacando' || (s.tipo === 'coro' && !dorme)) return null;
  const m = s.mem; if (m.vale && m.origem !== 'som:coro' && m.certeza >= 0.5 && sis.sim.segundos - m.t < 12) return null; // pista fresca de gente vale mais que canto
  s.roda = { x: f.x, z: f.z, ate: sis.sim.segundos + sis.B.sons.coro_roda_s }; if (!dorme && s.k === f.k && Math.hypot(f.x - s.x, f.z - s.z) < A.coro_junta_m) { m.vale = false; return null; }
  const erro = 0.8 + (1 - forca) * A.coro_erro_m; let x = f.x + so.entre(-erro, erro), z = f.z + so.entre(-erro, erro), k = f.k ?? 0; if (Number.isNaN(sis.sim.mundo.altura(x, z, k)) || sis.sim.mundo.solido(Math.floor(x), Math.floor(z), k)) { x = f.x; z = f.z; }
  m.vale = false; lembrar(sis, s, x, z, k, limitar(forca * 0.85 + 0.1, 0, 0.9) * A.coro, 'som:coro'); return dorme ? 'acorda' : 'vai';
}
/** Faro: sangue, carne e gente no vento. Devolve true se achou um rastro que vale seguir. */
export function farejar(sis, s) {
  let c = sis.sim.cheiro.em(s.x, s.z, s.k); const serve = (q) => q && q.forca * misturar(0.4, 1, s.atividade) > sis.B.olfato.minimo; if (!serve(c)) c = sis.sim.cheiro.rastroEm(s.x, s.z, s.k); /* sem nada no vento, vale o caminho que ficou no chão */ if (!serve(c)) return false; if (Math.hypot(c.x - s.x, c.z - s.z) < 1.2) return false;
  return lembrar(sis, s, c.x, c.z, c.k ?? s.k, limitar(c.forca * 0.6, 0.1, 0.6), 'cheiro');
}
