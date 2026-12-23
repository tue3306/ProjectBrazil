// Onde e como se dorme: conforto do lugar, o que estraga ou melhora a noite (tabela da seção 5.1) e o quanto o canto está fechado.
// Nada aqui muda o mundo: só lê. Quem deita, conta o tempo e acorda é sono.js.
import { limitar, degrauSuave } from '../core/contas.js';
import { NADA } from '../world/mundo.js';
import { DX, DZ } from '../world/tabelas.js';
import { fatorDe } from './sono_modelo.js';
import { agasalho, balanco, mosquitos } from './corpo_calor.js';

const temEtiqueta = (sim, i, e) => !!sim.dados.itens[i?.tipo]?.etiquetas?.includes(e);
/** Item com a etiqueta que a pessoa carrega ou que está ao alcance da mão, ou null. */
export function porPerto(sim, etiqueta) { for (const m of ['dir', 'esq']) if (temEtiqueta(sim, sim.jogador.maos?.[m], etiqueta)) return sim.jogador.maos[m]; return sim.itens.porPerto?.((i) => temEtiqueta(sim, i, etiqueta))?.[0]?.item || null; }

/** Conforto de base do lugar: { id, base 0..1, alto (m), chao: bool, sentado: bool, velha: bool }. obj null: chão, ou o banco se estiver num carro. */
export function lugarDe(sim, b, obj) {
  const q = b.sono; if (!obj) return sim.jogador.veiculo ? { id: 'banco_carro', base: q.base.banco_carro, alto: 0, chao: false, sentado: true, velha: false } : { id: 'chao', base: q.base.chao, alto: 0, chao: true, sentado: false, velha: false };
  const m = sim.dados.moveis[obj.tipo], estado = q.estado_do_movel[obj.quebrada || obj.quebrado ? 'podre' : obj.estado] ?? 1; const alto = q.deitado[obj.tipo] ?? 0.04;
  return { id: obj.tipo, base: (m.conforto ?? q.base.chao) * estado, alto, chao: alto < 0.1, sentado: obj.tipo === 'poltrona', velha: estado < 0.9 };
}

/** Desconforto térmico de quem dorme assim, -1 (gelado) a 1 (sufocado). Serve à previsão; dormindo, quem conta é corpo.js. */
export function previsaoTermica(corpo, m, coberta, chao) {
  const { b, c, sim } = corpo, r = agasalho(sim, b.calor, sim.jogador.vestindo, c.pele);
  return balanco(b.calor, m, r, b.energia.met.dormindo, { coberta, deitado: true, chaoFrio: chao, calorTraco: corpo.efeito('calor'), frioTraco: corpo.efeito('frio') }).sente;
}
/** Calor e frio: 1 até o limite do conforto, 0,95 logo depois e 0,75 no pior. */
export function fatorTermico(b, sente) { const x = Math.abs(sente), de = b.sono.de_quanto.temperatura, f = b.sono.fator.temperatura; if (x <= de) return 1; return 1 - (1 - f[0]) * degrauSuave(de, de + 0.05, x) - (f[0] - f[1]) * limitar((x - de) / (1 - de), 0, 1); }

const GERADOR = new Set(['gerador', 'motor', 'radio', 'musica', 'alarme', 'buzina', 'serra', 'forro', 'televisao']);
const RUIDO = { v: 0, id: null };
/** Barulho contínuo naquele ponto: { v 0..1, id: 'gerador'|'radio'|'motor'|'chuva_zinco'|'chuva'|'vento'|null } */
export function barulhoDe(sim, b, x, z, k) {
  const v = sim.som.ruidoEm(x, z, k), q = b.sono.de_quanto.ruido; RUIDO.v = 0; RUIDO.id = null; if (!(v > 0)) return RUIDO; let perto = null, maior = 0; const agora = sim.segundos;
  for (const f of sim.som.fundos || []) { if (f.ate < agora) continue; const n = 1 - (Math.hypot(f.x - x, f.z - z) + Math.abs(f.k - k) * 4) / f.alcance; if (n > maior) { maior = n; perto = f; } }
  const p = sim.mundo.predio(x, z, k), a = sim.clima.agora(x, z); const tempo = k >= 0 ? Math.max(a.chuva || 0, (a.vento?.forca || 0) * 0.5) : 0;
  if (perto && maior > 0.02 && !(tempo > maior)) { RUIDO.v = limitar(q[0] + v * (q[1] - q[0]) * 1.35, 0, 1); RUIDO.id = GERADOR.has(perto.tipo) ? perto.tipo : 'fundo'; return RUIDO; }
  if (v < q[0]) return RUIDO; RUIDO.v = v; RUIDO.id = (a.chuva || 0) > (a.vento?.forca || 0) * 0.35 ? (p?.cobertura === 'zinco' ? 'chuva_zinco' : 'chuva') : 'vento'; return RUIDO;
}
export const fatorDoRuido = (b, v) => { const q = b.sono.de_quanto.ruido; return v < q[0] ? 1 : fatorDe(b.sono.fator.ruido, (v - q[0]) / (q[1] - q[0])); };

// ---- o canto está fechado? -----------------------------------------------------------------------------------------
const chave = (x, z, k) => (k + 40) * 67108864 + x * 8192 + z;
/** Anda a partir da cama sem abrir nada: { aberto (chega na rua), ceu (parte sem teto), portas: [obj], janelas: [obj], soltas (porta fechada sem tranca), trancado, barricado, comodo } */
export function fechamento(sim, b, x, z, k) {
  const m = sim.mundo, vistos = new Set(), fila = [Math.floor(x), Math.floor(z), k], max = b.sono.seguranca_celulas; const r = { aberto: false, ceu: false, portas: [], janelas: [], soltas: 0, trancado: false, barricado: false, comodo: m.comodo(x, z, k) }; const vaos = new Set(); vistos.add(chave(fila[0], fila[1], k));
  for (let i = 0; i < fila.length; i += 3) {
    const cx = fila[i], cz = fila[i + 1], ck = fila[i + 2]; if (!r.ceu && !m.comodo(cx, cz, ck) && !m.coberto(cx, cz, ck)) r.ceu = true; if (i / 3 > max) { r.aberto = true; break; }
    for (let l = 0; l < 4; l++) {
      const kn = m.passo(cx, cz, ck, l, 'corpo'); if (kn !== NADA) { const ch = chave(cx + DX[l], cz + DZ[l], kn); if (!vistos.has(ch)) { vistos.add(ch); fila.push(cx + DX[l], cz + DZ[l], kn); } }
      const o = m.abertura(cx, cz, ck, l); if (o && !vaos.has(o)) { vaos.add(o); (sim.dados.moveis[o.tipo].marcas?.includes('janela') || /janela|vitro|basculante|vidraca/.test(o.tipo) ? r.janelas : r.portas).push(o); }
    }
  }
  // porta interna aberta entre dois cômodos já percorridos não conta: ela não separa nada
  const separa = (o) => { const l = o.lado, xn = o.x + DX[l], zn = o.z + DZ[l], kn = m.camadaPerto(xn, zn, m.altura(o.x, o.z, o.k)); return !(vistos.has(chave(o.x, o.z, o.k)) && kn !== NADA && vistos.has(chave(xn, zn, kn))); }; r.portas = r.portas.filter(separa); r.janelas = r.janelas.filter(separa);
  const pregada = (o) => (o.tabuas || 0) >= 1 || !!o.chapa; let firme = !r.aberto && !r.ceu && !!r.comodo, pregos = 0;
  for (const o of r.portas) { if (o.aberta || o.quebrada) { if (!((o.tabuas || 0) >= 2 || o.chapa)) firme = false; } else if (!o.trancada && !((o.tabuas || 0) >= 3) && !o.chapa) { r.soltas++; firme = false; } if (pregada(o)) pregos++; else if (!o.presos) r.semPrego = (r.semPrego || 0) + 1; }
  const grade = (o) => !!o.grade || o.tipo === 'janela_grade'; let vidro = true; for (const o of r.janelas) { if (pregada(o)) pregos++; else if (!grade(o)) vidro = false; if ((o.aberta || o.quebrada) && !grade(o) && !pregada(o)) r.janelaRuim = o; }
  r.trancado = firme && !r.janelaRuim; r.barricado = r.trancado && vidro && pregos > 0 && !r.semPrego; return r;
}

// ---- fatores da noite ------------------------------------------------------------------------------------------------
/** Repassa cada linha da tabela da seção 5.1 para quem está deitado agora. por(id, fator, motivo) recebe só o que está valendo. n: a noite (sono.js). */
export function condicoes(sono, n, por) {
  const { sim, corpo, b } = sono, q = b.sono, f = q.fator, d = q.de_quanto, j = sim.jogador, c = corpo.c, hora = sim.tempo.hora; const mente = (id) => sim.mente.valor?.(id) || 0;
  const molhado = n.molhado || c.molhado >= d.molhado; let ft = fatorTermico(b, c.sente); if (molhado && c.sente < 0) ft = 1 - (1 - ft) * d.molhado_ja_e_frio; if (ft < 1) por('temperatura', ft, c.sente > 0 ? 'calor' : 'frio');
  const m = corpo.meio; if (!sono.mosquiteiro && !m.ventilador && !((sim.saude.doencas?.repelente || 0) > sim.tempo.minutos) && mosquitos(sim, b, m, j.x, j.z, j.k, hora) >= d.pernilongo) por('pernilongo', f.pernilongo, 'pernilongo');
  const r = barulhoDe(sim, b, j.x, j.z, j.k); const solto = n.ruido > r.v; const v = Math.max(r.v, n.ruido); if (v >= d.ruido[0]) por('ruido', fatorDoRuido(b, v), solto ? n.ruidoDe || 'solto' : r.id);
  const dor = Math.max(sim.saude.dor() || 0, corpo.dorDoCorpo()); if (dor > d.dor[0]) por('dor', fatorDe(f.dor, (dor - d.dor[0]) / (d.dor[1] - d.dor[0])), 'dor');
  const nf = corpo.nivelDe('fome', corpo.fome()), ns = corpo.nivelDe('sede', 0); if (Math.max(nf, ns) >= d.nivel_fome_sede) por('fome_sede', f.fome_sede, ns >= nf ? 'sede' : 'fome');
  const susto = sono.susto(), tenso = Math.max(mente('estresse'), mente('panico'), susto); if (tenso > d.estresse[0]) por('estresse', fatorDe(f.estresse, (tenso - d.estresse[0]) / (d.estresse[1] - d.estresse[0])), susto >= tenso || mente('panico') >= tenso ? 'susto' : 'estresse');
  if (molhado) por('molhado', f.molhado, 'molhado'); if (n.cafeina) por('cafeina', f.cafeina, 'cafeina'); if (n.alcool) por('alcool', f.alcool, 'alcool'); if (n.cochiloLongo) por('cochilo', f.cochilo, 'cochilo'); if (n.pesadelo) por('pesadelo', f.pesadelo, 'pesadelo');
  if (sono.fechado(j.x, j.z, j.k).barricado) por('trancado', f.trancado, 'trancado'); if (sim.npcs.vigia(j.x, j.z, j.k) > 0) por('vigia', f.vigia, 'vigia');
  if (sono.cadaverPerto()) por('cadaver', f.cadaver, 'cadaver'); if (n.dia && hora > 7 && hora < 17.5 && sim.energia.claridade(j.x, j.z, j.k) >= d.claro) por('claro', f.claro, 'claro');
  const pinga = sim.ambiente.goteiraEm?.(j.x, j.z, j.k) || 0; if (pinga > 0) { por('goteira', f.goteira, 'goteira'); if (!n.debaixo) corpo.molhar(d.goteira_molha * pinga * q.avaliar_cada_min); } if (corpo.fumaca() > b.ar.avisa[0]) por('ar', f.ar, 'ar');
}
/** Média ponderada pelo tempo, sempre dentro dos limites do prompt. */
export const qualidade = (b, base, traco, produto) => limitar(base * produto + traco, b.sono.qualidade[0], b.sono.qualidade[1]);
