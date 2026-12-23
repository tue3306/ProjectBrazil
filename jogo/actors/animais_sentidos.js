// O que o bicho percebe: vista, ouvido e, mais que tudo, o nariz. Vento a favor de quem chega entrega; vento contra esconde.
import { limitar, giro, anguloPara } from '../core/contas.js';

const NOTURNO = new Set(['gato', 'rato', 'lobo_guara', 'jararaca', 'sapo', 'tatu', 'escorpiao', 'aranha']);
/** Até onde este bicho sente o cheiro daquele ponto agora, em metros. Maior com vento soprando de lá para cá; a chuva lava. */
export function alcanceDoFaro(sis, a, x, z) {
  const f = a.ficha.sentidos.faro_m; if (!f) return 0; const c = sis.sim.clima.agora(a.x, a.z), v = c.vento, b = sis.B.sentidos; const d = Math.hypot(a.x - x, a.z - z) || 1; const cos = ((a.x - x) * v.x + (a.z - z) * v.z) / d; const sopro = Math.min(1, v.forca * 1.6); return f * (cos > 0 ? b.faro_parado + b.faro_vento * cos * sopro : b.faro_parado * (1 + cos * 0.8 * sopro)) * (1 - b.faro_chuva * c.chuva);
}
/** Vê aquele ser? Presa enxerga quase tudo em volta; predador, para a frente. */
export function enxerga(sis, a, s) {
  const f = a.ficha, dx = s.x - a.x, dz = s.z - a.z, d = Math.hypot(dx, dz); const { sim } = sis; let alc = f.sentidos.visao_m; if (d > alc * 1.4) return false; const luz = limitar(sim.energia.claridade(s.x, s.z, s.k) || 0, 0, 1); alc *= NOTURNO.has(a.especie) ? 0.75 + 0.25 * luz : 0.25 + 0.75 * luz; const c = sim.clima.agora(a.x, a.z); alc *= 1 - 0.7 * (c.neblina || 0); const parado = (s.vel || 0) < 0.15, agachado = s.andar === 'agachado' || s.andar === 'agachar'; if (parado) alc *= 0.55; else if ((s.vel || 0) > 3) alc *= 1.25; if (agachado) alc *= 0.6;
  if (a.estado === 'dormindo') alc *= 0.12; else if (a.estado === 'pastando' || a.estado === 'comendo') alc *= 0.75; if (d > alc) return false; if (d > 1.5 && Math.abs(giro(a.ang, anguloPara(dx, dz))) > (f.ataque && f.bravura > 0.45 ? 1.9 : 2.7)) return false; return sim.mundo.ve(a.x, a.z, a.y + Math.max(0.25, f.altura_m), s.x, s.z, (s.y || 0) + (agachado ? 0.7 : 1.2));
}
/** Quanto aquele ser assusta este bicho, 0..1, se for notado. */
export function peso(sis, a, s) {
  const { sim } = sis, f = a.ficha, b = sis.B.medo; if (s === a) return 0;
  if (s === sim.jogador || s.tipo === 'npc') {
    if (!s.vivo) return 0; if (s === sim.jogador && (a.montado || a.colo)) return 0; const meu = s === sim.jogador ? a.confianca : a.dono === s.id ? 0.9 : 0.15; let v = (f.grupo === 'silvestre' || f.grupo === 'praga' ? b.gente_silvestre : f.grupo === 'criacao' ? b.gente_criacao : b.gente_companheiro) * (1 - meu * 1.15); if (a.maltrato > 0) v += a.maltrato * 0.6; const vel = s.vel || 0; if (vel > 3) v *= 1.5; else if (vel < 0.2) v *= 0.55; if (s.andar === 'agachado' || s.andar === 'agachar') v *= 0.6; return Math.max(0, v);
  }
  if (s.serenado) return s.vivo ? (s.estado === 'dormente' ? b.dormente : b.serenado) : 0;
  if (s.animal) { if (!s.vivo || s.voando) return 0; if (s.infectado) return a.infectado ? 0 : b.serenado; if (s.matilha && a.matilha !== s.matilha) return f.massa_kg < 300 ? 0.95 : 0.4; const q = PRESAS[s.ficha.cerebro]; return q && q.has(a.especie) && s.fome > 0.25 && !(s.dono && a.dono) ? 0.85 : 0; }
  return 0;
}
export const PRESAS = { cachorro: new Set(['galinha', 'galo', 'gato', 'rato', 'capivara', 'tatu', 'mico', 'seriema']), gato: new Set(['rato', 'mico', 'sapo', 'aranha']), lobo_guara: new Set(['galinha', 'galo', 'rato', 'tatu', 'sapo', 'caranguejo']), seriema: new Set(['jararaca', 'sapo', 'rato', 'escorpiao', 'aranha']), jararaca: new Set(['rato', 'sapo', 'mico']), galinha: new Set(['escorpiao', 'aranha']), sapo: new Set(['escorpiao', 'aranha']), garca: new Set(['sapo', 'caranguejo']) };
/** Procura o pior perigo em volta. Preenche a.perigo = { ser, x, z, d, nota, como } ou null, e sobe a.medo. */
export function perceber(sis, a) {
  const { sim } = sis, f = a.ficha, alc = Math.max(f.sentidos.visao_m, f.sentidos.faro_m || 0) * 1.6; let pior = null, nota = 0.08; const j = sim.jogador;
  const olha = (s) => { const dx = s.x - a.x, dz = s.z - a.z; if (dx > alc || dx < -alc || dz > alc || dz < -alc || Math.abs((s.k ?? 0) - a.k) > 1) return; const w = peso(sis, a, s); if (w <= 0.03) return; const d = Math.hypot(dx, dz) || 0.01; const faro = !s.voando && d < alcanceDoFaro(sis, a, s.x, s.z) * (s.serenado ? 1.3 : 1) * (s.animal ? 0.8 : 1); if (!faro && !enxerga(sis, a, s)) return; const n = w * limitar(1.35 - d / (f.fuga_m * 3.2), 0.12, 1.2); if (n > nota) { nota = n; pior = s; a.como = faro ? 'faro' : 'viu'; } };
  if (j.vivo && !j.veiculo) olha(j); else if (j.veiculo) { const v = sim.veiculos.meu; if (v && Math.hypot(v.x - a.x, v.z - a.z) < 18 && v.motor === 'ligado') { pior = v; nota = 0.6 * (1 - (a.confianca || 0) * 0.5); a.como = 'ouviu'; } }
  for (const s of sim.serenados.lista) olha(s); for (const s of sim.npcs.lista) olha(s); for (const s of sis.predadores) if (s !== a) olha(s);
  if (pior) { const p = a.perigo && a.perigo.ser === pior ? a.perigo : (a.perigo = {}); p.ser = pior; p.x = pior.x; p.z = pior.z; p.d = Math.hypot(pior.x - a.x, pior.z - a.z); p.nota = nota; p.quando = sim.segundos; p.como = a.como; a.medo = Math.max(a.medo, Math.min(1, nota)); }
  else if (a.perigo && sim.segundos - a.perigo.quando > 4) a.perigo = null; return a.perigo;
}
/** Som que chegou ao ouvido. Cada um reage do seu jeito: o corajoso vira a cabeça, o medroso some. */
export function escutar(sis, a, som, forca) {
  if (!a.vivo || som.fonte === a || a.infectado && som.fonte?.serenado) return; const b = sis.B.sons, base = b.susto[som.tipo] ?? (som.fonte?.serenado ? 0.5 : som.alcance >= 25 ? 0.45 : 0.08); let q = base * forca * (1.4 - a.perso.coragem * 0.9); if (som.fonte === sis.sim.jogador) q *= 1 - a.confianca * 0.7; if (a.montado) q *= 0.8; if (som.fonte?.animal && som.fonte.especie === a.especie && som.tipo !== a.ficha.sons.dor?.tipo) q *= 0.1; if (q < 0.05) return; if (a.estado === 'dormindo' && q > 0.12) sis.acordar(a);
  a.medo = Math.min(1, a.medo + q); a.escutou = { x: som.x, z: som.z, tipo: som.tipo, quando: sis.sim.segundos, forca, fonte: som.fonte }; if (q > 0.3 && (!a.perigo || a.perigo.nota < q)) a.perigo = { ser: null, x: som.x, z: som.z, d: Math.hypot(som.x - a.x, som.z - a.z), nota: q, quando: sis.sim.segundos, como: 'ouviu' }; if (q > 0.2) a.tPensa = Math.min(a.tPensa, 0.1);
}
