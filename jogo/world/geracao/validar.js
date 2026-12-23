// Confere um setor pronto: porta que se alcança a pé, saídas, lajes ligadas, objeto fora do lugar. Trabalha no setor cru (sem Mundo).
import { TAM, AREA, DX, DZ, OPOSTO, PAREDE, PAREDES, PISO, DEGRAU, K_MIN, K_MAX } from '../tabelas.js';
const NK = K_MAX - K_MIN + 1, VAO = -9; const ANDA = PAREDES.map((p) => p.anda);
const tamanho = (dados, o) => { const m = dados.moveis[o.tipo]; return o.lado !== undefined ? [1, 1] : o.r % 2 ? [m.tam[1], m.tam[0]] : m.tam; };

/** Onde há coisa sólida, por camada. */
export function solidos(setor, dados) {
  const s = {}; const x0 = setor.sx * TAM, z0 = setor.sz * TAM; const poe = (x, z, k) => { const a = x - x0, b = z - z0; if (a >= 0 && b >= 0 && a < TAM && b < TAM) (s[k] ??= new Uint8Array(AREA))[b * TAM + a] = 1; };
  for (const o of setor.objetos) { if (o.lado !== undefined || !dados.moveis[o.tipo]?.solido || o.atravessa) continue; const [w, d] = tamanho(dados, o); for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) poe(o.x + a, o.z + b, o.k); } return s;
}
/** Espalha a partir de sementes e marca tudo que uma pessoa alcança (abre porta destrancada; op.trancadas: false para tratar porta trancada como parede). */
export function alcance(setor, dados, sementes, op = {}) {
  const ks = Object.keys(setor.camadas).map(Number).sort((a, b) => a - b); const visto = new Uint8Array(NK * AREA); const sol = op.solidos || solidos(setor, dados); const x0 = setor.sx * TAM, z0 = setor.sz * TAM;
  const fechadas = new Set(); if (op.trancadas === false) for (const o of setor.objetos) if (o.lado !== undefined && (o.trancada || o.tabuas)) fechadas.add(((o.k - K_MIN) * AREA + (o.z - z0) * TAM + o.x - x0) * 4 + o.lado);
  // Pilha em vetor tipado e camadas em listas paralelas: este laço roda sobre dezenas de milhares de células por setor.
  const NKS = ks.length, alt = ks.map((k) => setor.camadas[k].altura), par = ks.map((k) => setor.camadas[k].parede), solN = ks.map((k) => sol[k] || null), base = ks.map((k) => (k - K_MIN) * AREA), ordem = new Int32Array(NK).fill(-1); ks.forEach((k, n) => { ordem[k - K_MIN] = n; });
  const pilha = new Int32Array(NKS * AREA + 4); let topo = 0; for (const [x, z, k] of sementes) { const i = (z - z0) * TAM + x - x0, n = ordem[k - K_MIN]; if (n < 0 || !(alt[n][i] === alt[n][i])) continue; const c = base[n] + i; if (!visto[c]) { visto[c] = 1; pilha[topo++] = c; } }
  const DI = [-TAM, 1, TAM, -1], LIM = DEGRAU + 1e-4;
  while (topo > 0) {
    const c = pilha[--topo], i = c % AREA, m = ordem[(c / AREA) | 0], h = alt[m][i], pa = par[m][i], x = i & (TAM - 1);
    for (let l = 0; l < 4; l++) {
      if (!ANDA[(pa >> (l * 4)) & 15] || (l === 1 && x === TAM - 1) || (l === 3 && x === 0)) continue; const j = i + DI[l]; if (j < 0 || j >= AREA) continue; let kn = -1, dif = LIM;
      for (let n = 0; n < NKS; n++) { let d = alt[n][j] - h; if (d < 0) d = -d; if (d < dif) { dif = d; kn = n; } } if (kn < 0) continue; const cn = base[kn] + j; if (visto[cn]) continue;
      if (!ANDA[(par[kn][j] >> (OPOSTO[l] * 4)) & 15] || (solN[kn] && solN[kn][j])) continue; if (fechadas.size && (fechadas.has(c * 4 + l) || fechadas.has(cn * 4 + OPOSTO[l]))) continue; visto[cn] = 1; pilha[topo++] = cn;
    }
  }
  return { visto, em: (x, z, k) => { const a = x - x0, b = z - z0; return a >= 0 && b >= 0 && a < TAM && b < TAM && visto[(k - K_MIN) * AREA + b * TAM + a] === 1; } };
}
/** Maior rota de laje: grupos de lajes e tábuas por onde se anda sem descer. Devolve [{ casas: Set, celulas }] do maior para o menor. */
export function rotasDeLaje(setor, dados, op = {}) {
  const sol = op.solidos || solidos(setor, dados), x0 = setor.sx * TAM, z0 = setor.sz * TAM; const dono = new Int32Array(NK * AREA), ordem = [], por = (c, v) => { if (!dono[c]) ordem.push(c); dono[c] = v; }; const LAJE = new Set([PISO.laje, PISO.tabua_ponte, PISO.metal, PISO.degrau_cimento, PISO.grama, PISO.terra_arada, PISO.cimento, PISO.ceramica_vermelha]);
  for (const p of setor.predios) for (let k = 1; k <= K_MAX; k++) { const c = setor.camadas[k]; if (!c) continue; for (let z = Math.max(p.z0, z0); z < Math.min(p.z1, z0 + TAM); z++) for (let x = Math.max(p.x0, x0); x < Math.min(p.x1, x0 + TAM); x++) { const i = (z - z0) * TAM + x - x0; if (!Number.isNaN(c.altura[i]) && !c.comodo[i] && LAJE.has(c.piso[i]) && !sol[k]?.[i]) por((k - K_MIN) * AREA + i, p.i + 2); } }
  for (let k = 1; k <= K_MAX; k++) { const c = setor.camadas[k]; if (!c) continue; for (let i = 0; i < AREA; i++) if (c.piso[i] === PISO.tabua_ponte && !Number.isNaN(c.altura[i])) por((k - K_MIN) * AREA + i, 1); }
  const vistos = new Uint8Array(NK * AREA), grupos = []; const DI = [-TAM, 1, TAM, -1]; const cs = Object.keys(setor.camadas).map(Number).filter((k) => k > 0).map((k) => [(k - K_MIN) * AREA, setor.camadas[k]]);
  for (const ini of ordem) {
    if (vistos[ini]) continue; const g = { casas: new Set(), celulas: 0, inicio: ini }; const fila = [ini]; vistos[ini] = 1;
    while (fila.length) { const c = fila.pop(), i = c % AREA, k = ((c / AREA) | 0) + K_MIN, x = i % TAM, z = (i / TAM) | 0, eu = setor.camadas[k], h = eu.altura[i], pa = eu.parede[i]; g.celulas++; if (dono[c] > 1) g.casas.add(dono[c] - 2);
      for (let l = 0; l < 4; l++) { const nx = x + DX[l], nz = z + DZ[l]; if (nx < 0 || nz < 0 || nx >= TAM || nz >= TAM || !ANDA[(pa >> (l * 4)) & 15]) continue; const j = i + DI[l]; for (let e = 0; e < cs.length; e++) { const n = cs[e][0] + j, q = cs[e][1]; if (vistos[n] || !dono[n] || Math.abs(q.altura[j] - h) > DEGRAU || !ANDA[(q.parede[j] >> (OPOSTO[l] * 4)) & 15]) continue; vistos[n] = 1; fila.push(n); } } }
    grupos.push(g);
  }
  return grupos.sort((a, b) => b.casas.size - a.casas.size);
}
/** Pontos da borda do setor por onde se entra a pé, em trechos separados. */
export function saidas(setor, al) {
  const x0 = setor.sx * TAM, z0 = setor.sz * TAM; let n = 0; const lados = [];
  for (const [l, f] of [[0, (a) => [x0 + a, z0]], [1, (a) => [x0 + TAM - 1, z0 + a]], [2, (a) => [x0 + a, z0 + TAM - 1]], [3, (a) => [x0, z0 + a]]]) { let antes = false; for (let a = 0; a < TAM; a++) { const [x, z] = f(a); const v = al.em(x, z, 0); if (v && !antes) { n++; lados.push(l); } antes = v; } } return { trechos: n, lados: new Set(lados).size };
}
/** Os problemas de um setor. op: { minha(x, z), sementes: [[x, z, k]], laje: número mínimo de casas na rota de laje, tudoSolto: não exige porta alcançável } */
export function problemasDoSetor(setor, dados, op = {}) {
  const x0 = setor.sx * TAM, z0 = setor.sz * TAM, minha = op.minha || (() => true), erros = []; const c0 = setor.camadas[0]; if (!c0) return ['sem camada de chão']; const sol = solidos(setor, dados);
  let furos = 0; for (let i = 0; i < AREA; i++) { const x = x0 + (i % TAM), z = z0 + ((i / TAM) | 0); if (minha(x, z) && Number.isNaN(c0.altura[i]) && !(setor.camadas[-1] && !Number.isNaN(setor.camadas[-1].altura[i]))) furos++; } if (furos) erros.push(`${furos} células sem chão`);
  const ocup = new Map();
  for (const o of setor.objetos) {
    const m = dados.moveis[o.tipo]; if (!m) { erros.push(`objeto desconhecido ${o.tipo}`); continue; } const [w, d] = tamanho(dados, o); if (o.x < x0 || o.z < z0 || o.x + w > x0 + TAM || o.z + d > z0 + TAM) erros.push(`${o.tipo} passa da borda do setor em ${o.x},${o.z}`);
    const a = setor.camadas[o.k]?.altura[(o.z - z0) * TAM + o.x - x0]; if (a === undefined || Number.isNaN(a)) erros.push(`${o.tipo} sem piso em ${o.x},${o.z},${o.k}`);
    if (o.lado === undefined && m.solido && o.sobre === undefined) for (let b = 0; b < d; b++) for (let q = 0; q < w; q++) { const c = `${o.x + q},${o.z + b},${o.k}`; if (ocup.has(c)) erros.push(`${o.tipo} em cima de ${ocup.get(c)} em ${c}`); ocup.set(c, o.tipo); }
  }
  for (const p of setor.predios) if (p.x0 < x0 || p.z0 < z0 || p.x1 > x0 + TAM || p.z1 > z0 + TAM) erros.push(`${p.nome} cruza a borda do setor`);
  const sementes = op.sementes || bordas(setor); const al = alcance(setor, dados, sementes, { solidos: sol }); const s = saidas(setor, al); if (s.trechos < 2) erros.push(`só ${s.trechos} saída`);
  if (!op.tudoSolto) for (const p of setor.predios) { const r = entradaDe(setor, p, al); if (r === 'sem_porta') { if (!op.semPorta?.has(p.tipo)) erros.push(`${p.nome} (${p.tipo}) sem porta de fora em ${p.x0},${p.z0}`); } else if (!r) erros.push(`${p.nome} (${p.tipo}) sem entrada alcançável em ${p.x0},${p.z0}`); }
  if (op.laje) { const r = rotasDeLaje(setor, dados, { solidos: sol })[0]; if ((r?.casas.size || 0) < op.laje) erros.push(`rota de laje com ${r?.casas.size || 0} casas`); }
  return erros;
}
/** Todas as células de chão na borda do setor que não são parede nem buraco. */
function bordas(setor) { const x0 = setor.sx * TAM, z0 = setor.sz * TAM, l = []; for (let a = 0; a < TAM; a++) l.push([x0 + a, z0, 0], [x0 + a, z0 + TAM - 1, 0], [x0, z0 + a, 0], [x0 + TAM - 1, z0 + a, 0]); return l.filter(([x, z]) => !setor.camadas[0].comodo[(z - z0) * TAM + x - x0]); }
/** O prédio tem porta (ou vão) de fora por onde se entra a pé? true, false ou 'sem_porta'. */
export function entradaDe(setor, p, al) {
  let tem = false; const x0 = setor.sx * TAM, z0 = setor.sz * TAM;
  for (let k = -(p.subsolos || 0); k <= (p.pisos || 1); k++) { const c = setor.camadas[k]; if (!c) continue; for (let z = p.z0; z < p.z1; z++) for (let x = p.x0; x < p.x1; x++) { const i = (z - z0) * TAM + x - x0; if (Number.isNaN(c.altura[i])) continue; const m = setor.comodos[c.comodo[i]]; if (!m || m.predio !== p.i) continue; tem = true; if (al.em(x, z, k)) return true; } }
  return tem ? false : 'sem_porta';
}
