// Confere as construções do mapa: gera setores de verdade (sem abrir o jogo) e lista o que "nenhuma construção de verdade é assim", com o lugar de cada caso.
//   node tools/conferir-construcoes.mjs                                todas as regiões, 12 setores de cada, em paralelo
//   node tools/conferir-construcoes.mjs --regiao suburbio --amostra 60
//   node tools/conferir-construcoes.mjs --parte 1/6                    o mapa inteiro em seis pedaços (um por vez, para caber em um minuto)
//   node tools/conferir-construcoes.mjs --em 3520,2370                 só o setor que tem este ponto, com a lista completa
//   node tools/conferir-construcoes.mjs --lista porta_tapada           mostra onde estão os casos de um tipo
// Opções: --semente armas, --mapa 2, --json saida.json, --jogo pasta/jogo (confere outra cópia), --turma 3 (quantos ao mesmo tempo), --falha (código 1 se houver caso que trava)
// Muro e quintal são de tools/conferir-muros.mjs. Aqui: entrar e sair, planta, móveis, rua e lote, alcance.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';

/** O que se procura: [o que é, trava]. trava 1: a pessoa não passa, a meta é zero. 0: feio ou estranho, a meta é pouco. */
export const CASOS = {
  // entrar e sair
  predio_sem_porta: ['prédio sem entrada para fora', 1], comodo_sem_porta: ['cômodo sem porta nem vão', 1], comodo_preso: ['cômodo que ninguém alcança de dentro do prédio', 1], so_por_janela: ['cômodo em que só se entra por janela', 1],
  porta_tapada: ['porta que abre em móvel, poste, árvore ou coisa sólida', 1], porta_no_vazio: ['porta que dá em parede, barranco ou no ar', 1], porta_no_vizinho: ['porta que abre dentro de outro prédio', 1], carro_na_porta: ['carro parado em cima de porta ou portão', 1],
  passa_pelo_banheiro: ['cômodo a que só se chega atravessando banheiro', 1], passa_pelo_quarto: ['sala, cozinha ou único banheiro atrás de quarto', 0], corredor_sem_destino: ['corredor que não leva a lugar nenhum', 0],
  andar_sem_escada: ['andar de cima sem escada', 1], escada_ruim: ['escada que sai do nada, chega em parede ou está tapada', 1], garagem_sem_carro: ['garagem em que o carro não entra', 0], varanda_sem_porta: ['varanda sem porta', 1],
  // planta
  casa_sem_banheiro: ['moradia sem banheiro', 0], casa_sem_cozinha: ['moradia sem cozinha', 0], casa_sem_cama: ['moradia sem onde dormir', 0], movel_trocado: ['móvel no cômodo errado', 0], banheiro_sem_vaso: ['banheiro sem vaso', 0], dois_vasos: ['dois vasos no mesmo banheirinho', 0],
  comodo_vazio: ['cômodo grande sem mobília', 0], comodo_fino: ['cômodo de 1 m de largura (lavabo, despensa e área de serviço curtos podem)', 0], janela_para_dentro: ['janela que dá para outro cômodo', 0], janela_tapada: ['janela que dá em barranco ou parede', 0],
  // móveis
  comodo_enorme: ['banheiro, cozinha ou quarto do tamanho de um salão', 0], rua_dentro: ['poste, árvore ou placa dentro de cômodo fechado', 0],
  pedaco_preso: ['canto de cômodo fechado por móvel', 1], movel_na_parede: ['móvel atravessando parede', 1], movel_no_movel: ['um móvel dentro de outro', 0], movel_virado: ['móvel de frente para a parede', 0], movel_no_meio: ['geladeira, fogão ou armário solto no meio', 0],
  coisa_no_ar: ['coisa flutuando ou sem piso', 0], coisa_torta: ['móvel em cima de degrau ou desnível', 0], quadro_no_ar: ['quadro ou armário aéreo sem parede', 0], quadro_na_janela: ['coisa pendurada em cima de porta ou janela', 0], lampada_no_ar: ['lâmpada sem teto', 0], sem_apoio: ['coisa em cima de móvel que não existe', 0],
  // laje e telhado
  laje_sem_subida: ['laje com coisa de usar, ou com casinha de escada, a que ninguém chega', 0], laje_furada: ['buraco no meio da laje, sem escada nele', 0], laje_aberta: ['laje alta acabada, com subida, sem mureta na beira', 0], sem_teto: ['cômodo fechado sem laje nem telhado em cima', 0],
  // rua e lote
  coisa_na_pista: ['poste, árvore, banca ou ponto no meio da pista', 0], coisa_na_escada: ['coisa sólida em cima de escada ou rampa', 1], degrau_errado: ['degrau de rua solto, cruzado ou sem patamar', 0], predio_na_rua: ['prédio em cima da pista', 1], predio_no_predio: ['prédio dentro de outro', 1],
  poste_no_portao: ['poste, árvore ou placa tapando parte de um portão largo', 0], letreiro_sem_loja: ['letreiro ou toldo sem loja', 0], loja_sem_rua: ['loja sem porta para a rua', 0], loja_sem_balcao: ['loja sem balcão nem caixa', 0], carro_na_parede: ['carro dentro de parede ou de prédio', 0], carro_no_objeto: ['carro em cima de coisa sólida', 0], carro_preso: ['carro em quintal sem portão que o deixe sair', 0], caixa_dagua_dentro: ['caixa-d’água dentro de cômodo', 0], piscina_ruim: ['piscina colada em casa ou pequena demais', 0],
  // alcance
  fora_da_rua: ['prédio que não se alcança andando da rua', 1], saque_preso: ['lugar de guardar coisa que não se alcança', 1],
};
const ARGS = process.argv.slice(2), arg = (n, p) => { const i = ARGS.indexOf(`--${n}`); return i < 0 ? p : ARGS[i + 1]; };

const DX = [0, 1, 0, -1], DZ = [-1, 0, 1, 0], OP = [2, 3, 0, 1];
/** Lado do mundo para onde o móvel olha e lado das costas, por quarto de volta. */
const FRENTE = [2, 1, 0, 3], COSTAS = [0, 3, 2, 1];
const set = (t) => new Set(t.split(' '));
const MORADIA = set('casa_simples casa_media sobrado barraco casa_morro mansao casa_sitio palafita sobrado_colonial bloco_superquadra predio_orla');
const DORMIR = set('cama_solteiro cama_casal beliche colchao rede');
/** Onde cada móvel pode morar. Fora da lista: em qualquer lugar. */
const LUGAR = {
  vaso_sanitario: set('banheiro delegacia'), chuveiro: set('banheiro area_servico'), pia_banheiro: set('restaurante banheiro consultorio enfermaria cirurgia salao_beleza necroterio creche area_servico'),
  cama_casal: set('quarto quarto_crianca hotel_quarto barraco sala'), beliche: set('quarto quarto_crianca alojamento delegacia barraco deposito tunel creche sala'), cama_solteiro: set('quarto quarto_crianca hotel_quarto barraco enfermaria delegacia alojamento sala deposito escritorio tunel creche consultorio posto'),
  fogao: set('cozinha barraco area_servico sala bar restaurante padaria associacao galpao'), geladeira: set('cozinha barraco area_servico sala corredor varanda bar restaurante padaria associacao mercado escritorio portaria recepcao loja lan_house farmacia oficina deposito hotel_quarto galpao'), pia_cozinha: set('cozinha barraco sala bar restaurante padaria associacao area_servico salao_beleza galpao oficina'),
  altar: set('igreja'), banco_igreja: set('igreja hall sala_espera necroterio'), carteira_escolar: set('sala_aula creche biblioteca quarto quarto_crianca associacao escritorio deposito'), guarda_roupa: set('quarto quarto_crianca hotel_quarto barraco corredor sala alojamento deposito loja'), sofa: null,
};
/** Têm porta, gaveta ou boca na frente: de cara para a parede não servem. */
const TEM_FRENTE = set('geladeira fogao guarda_roupa comoda estante estante_livros armario_cozinha pia_cozinha rack_tv freezer geladeira_bebida armario_remedio armario_aco arquivo prateleira_mercado prateleira_farmacia prateleira_ferramenta prateleira_galpao armario_armas pia_banheiro tanque maquina_lavar vaso_sanitario sofa poltrona fogao_lenha expositor_pao expositor_carne altar');
/** Só fazem sentido de costas para uma parede (ou costas com costas com outro). */
const ENCOSTADO = set('geladeira fogao guarda_roupa comoda pia_cozinha rack_tv armario_remedio pia_banheiro tanque vaso_sanitario armario_cozinha');
const PENDURADO = set('quadro armario_aereo armario_banheiro quadro_negro medidores ar_velho');
const LUZ = set('lampada luz_fria');
/** Coisa leve, que se puxa de lado: não conta como parede na frente de um armário. */
const LEVE = set('cadeira cadeira_plastico botijao lixeira caixa_papelao planta_vaso ventilador criado_mudo saco_lixo filtro_barro caixote mesa_plastico'), ASSENTO = set('sofa poltrona'), MESA = set('mesa mesa_centro escrivaninha bancada');
const DE_RUA = /^(poste|placa|semaforo|orelhao|banca|arvore|ipe$|coqueiro|mangueira|buriti|pinheiro|outdoor|torre_energia|cacamba|hidrante|lixeira|estatua|fonte|quiosque|caixa_dagua|guard_rail|transformador)/;
const SEM_MOBILIA = set('garagem corredor escada varanda pilotis hall tunel bueiro passagem quadra estacao posto_gasolina teleferico casa_maquinas portaria');
/** Por onde se passa para chegar a uma loja de galeria ou de prédio comercial. */
const CIRCULA = set('corredor hall recepcao varanda pilotis portaria estacao sala_espera');
const LOJAS = set('mercado loja padaria farmacia bar restaurante salao_beleza lan_house');
const BALCAO = set('balcao caixa_registradora expositor_pao expositor_carne mesa bancada escrivaninha');
/** Prédio que não tem porta por natureza: coberta aberta, túnel, ruína. */
const ABERTO = set('passagem tunel');
/** Coisa que alguém subiu para usar: laje com isto precisa de escada (caixa-d'água e antena o encaixador põe de escada de mão). */
const USO_NA_LAJE = /^(varal|churrasqueira|mesa|cadeira|rede|piscina|colchao|cama|sofa|banco)/;
/** Cômodo que é a céu aberto por natureza. */
const CEU = set('quintal laje varanda pilotis quadra posto_gasolina estacao teleferico curral');
/** Tamanho de cômodo de casa (m²) acima do qual ninguém acredita. */
const ENORME = { banheiro: 20, cozinha: 50, quarto: 55, quarto_crianca: 45, area_servico: 32, escritorio: 55, deposito: 45, sala: 90 };

/** Olha um setor pronto e devolve a lista de casos: { tipo, x, z, k, ... } em coordenadas do mundo. */
export function conferirSetor(s, { T, dados, terreno, conferirEscadas }) {
  const { TAM, AREA, PAREDES, PAREDE: P, PISOS, DEGRAU } = T, moveis = dados.moveis, X0 = s.sx * TAM, Z0 = s.sz * TAM, casos = [];
  const por = (tipo, x, z, k = 0, extra = {}) => casos.push({ tipo, x: X0 + x, z: Z0 + z, k, ...extra });
  const ks = Object.keys(s.camadas).map(Number).sort((a, b) => a - b), cam = (k) => s.camadas[k];
  const ok = (x, z) => x >= 0 && z >= 0 && x < TAM && z < TAM, I = (x, z) => z * TAM + x, ANDA = PAREDES.map((p) => p.anda);
  const CEGA = new Set([P.parede, P.muro, P.tabuas, P.zinco]); const alt = (x, z, k) => (ok(x, z) && cam(k) ? cam(k).altura[I(x, z)] : NaN), comodo = (x, z, k) => (ok(x, z) && cam(k) ? cam(k).comodo[I(x, z)] : 0), par = (x, z, k, l) => (ok(x, z) && cam(k) ? (cam(k).parede[I(x, z)] >> (l * 4)) & 15 : 0);
  const piso = (x, z, k) => (ok(x, z) && cam(k) ? PISOS[cam(k).piso[I(x, z)]] : 'nada'), sala = (x, z, k) => s.comodos[comodo(x, z, k)] || null;
  const pista = (x, z) => /^(asfalto|faixa_)/.test(piso(x, z, 0)) && !comodo(x, z, 0);
  /** Camada em que se pisa do outro lado, vindo da altura h. */
  const camadaPerto = (x, z, h) => { let m = null, d = DEGRAU + 1e-4; for (const k of ks) { const e = Math.abs(alt(x, z, k) - h); if (e < d) { d = e; m = k; } } return m; };
  /** O que há de parede entre a célula e a vizinha do lado l, olhando os dois lados. */
  const entre = (x, z, k, l) => { const a = x + DX[l], b = z + DZ[l], q = camadaPerto(a, b, alt(x, z, k)); return [par(x, z, k, l), q === null ? 0 : par(a, b, q, OP[l]), q]; };
  const tam = (o) => { const m = moveis[o.tipo]; return o.lado !== undefined ? [1, 1] : o.r % 2 ? [m.tam[1], m.tam[0]] : m.tam; };
  const nome = (i) => { const q = s.comodos[i]; if (!q) return 'fora'; const p = s.predios[q.predio]; return `${p?.tipo || '?'}/${q.tipo}`; };

  // ---- quem ocupa o quê
  const N = AREA, dono = new Map(), CH = (i, k) => (k + 4) * N + i; const objetos = []; const porId = new Map(); const noComodo = new Map();
  for (const o of s.objetos) { const m = moveis[o.tipo]; if (!m) continue; porId.set(o.id, o); const x = o.x - X0, z = o.z - Z0, [w, d] = tam(o); const g = { o, m, x, z, w, d, k: o.k, solido: !!m.solido && o.lado === undefined && !o.atravessa && !o.sobre }; objetos.push(g); }
  for (const g of objetos) {
    const { o, x, z, w, d, k } = g; const c = comodo(x, z, k); if (c) { let l = noComodo.get(c); if (!l) noComodo.set(c, (l = [])); l.push(g); } if (!g.solido) continue;
    for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) { if (!ok(x + a, z + b)) continue; const q = CH(I(x + a, z + b), k), v = dono.get(q); if (v && v !== g) { if (!v.par?.has(g)) { (v.par ??= new Set()).add(g); por('movel_no_movel', x + a, z + b, k, { a: v.o.tipo, b: o.tipo, onde: nome(comodo(x + a, z + b, k)) }); } } else dono.set(q, g); }
  }
  const solidoEm = (x, z, k) => (ok(x, z) ? dono.get(CH(I(x, z), k)) : undefined);

  // ---- carros: a pegada de verdade, com o ângulo
  const carros = []; for (const p of s.pontos) { if (p.tipo !== 'veiculo') continue; const v = dados.veiculos[p.modelo]; if (!v) continue; const cs = Math.cos(p.ang || 0), sn = Math.sin(p.ang || 0), cel = new Map(); const L = v.larg / 2 - 0.15, C = v.comp / 2 - 0.15; for (let a = -1; a <= 1.001; a += 0.25) for (let b = -1; b <= 1.001; b += 0.1) { const lx = a * L, lz = b * C, x = Math.floor(p.x + lx * cs + lz * sn - X0), z = Math.floor(p.z - lx * sn + lz * cs - Z0); if (ok(x, z)) cel.set(I(x, z), [x, z]); } carros.push({ p, v, cel, k: p.k || 0 }); }
  const carroEm = new Map(); for (const c of carros) for (const i of c.cel.keys()) carroEm.set(CH(i, c.k), c);

  // ---- andar pela grade: porta e portão passam (mesmo trancados), muro, janela e móvel não
  // PASSO: para cada célula e lado, a camada de chegada (ou -9 se há parede, buraco ou desnível)
  const PASSO = {}; for (const k of ks) { const t = (PASSO[k] = new Int8Array(N * 4).fill(-9)), ha = cam(k).altura; for (let i = 0; i < N; i++) { if (ha[i] !== ha[i]) continue; const x = i % TAM, z = (i / TAM) | 0; for (let l = 0; l < 4; l++) { const p = (cam(k).parede[i] >> (l * 4)) & 15; if (!ANDA[p] || !ok(x + DX[l], z + DZ[l])) continue; const j = i + DX[l] + DZ[l] * TAM; let m = -9, d = DEGRAU + 1e-4; for (const q of ks) { const e = Math.abs(cam(q).altura[j] - ha[i]); if (e < d) { d = e; m = q; } } if (m > -9 && ANDA[(cam(m).parede[j] >> (OP[l] * 4)) & 15]) t[i * 4 + l] = m; } } }
  const cheio = new Uint8Array(N * 13); for (const c of dono.keys()) cheio[c] = 1;
  const andar = (sementes, { solidos = true } = {}) => {
    const visto = new Uint8Array(N * 13), pilha = []; const entra = (c) => { if (!visto[c] && !(solidos && cheio[c])) { visto[c] = 1; pilha.push(c); } }; for (const [x, z, k] of sementes) if (alt(x, z, k) === alt(x, z, k)) entra(CH(I(x, z), k));
    while (pilha.length) { const c = pilha.pop(), i = c % N, t = PASSO[((c / N) | 0) - 4]; for (let l = 0; l < 4; l++) { const m = t[i * 4 + l]; if (m > -9) entra(CH(i + DX[l] + DZ[l] * TAM, m)); } } return visto;
  };
  const fora = [], rua = []; for (let z = 0; z < TAM; z++) for (let x = 0; x < TAM; x++) { if (comodo(x, z, 0) || Number.isNaN(alt(x, z, 0))) continue; fora.push([x, z, 0]); const beira = x === 0 || z === 0 || x === TAM - 1 || z === TAM - 1; if (beira || pista(x, z) || piso(x, z, 0) === 'calcada') rua.push([x, z, 0]); }
  /* túnel e galeria de mina seguem no setor do lado: a boca pode estar lá */ for (const k of ks) for (let i = 0; i < TAM; i++) for (const [x, z] of [[i, 0], [i, TAM - 1], [0, i], [TAM - 1, i]]) if (ABERTO.has(s.predios[sala(x, z, k)?.predio]?.tipo)) { fora.push([x, z, k]); rua.push([x, z, k]); }
  const doAr = andar(fora), daRua = andar(rua), semMovel = andar(fora, { solidos: false }); const tem = (v, x, z, k) => ok(x, z) && v[CH(I(x, z), k)] === 1;

  // ---- cômodos: células, vizinhos e passagens
  const salas = s.comodos.map((q) => (q ? { q, cels: [], lig: new Set(), foraDir: false, janela: 0, vao: 0 } : null));
  for (const k of ks) for (let i = 0; i < N; i++) { const c = cam(k).comodo[i]; if (c && salas[c] && cam(k).altura[i] === cam(k).altura[i]) salas[c].cels.push([i % TAM, (i / TAM) | 0, k]); }
  for (const r of salas) { if (!r) continue; for (const [x, z, k] of r.cels) for (let l = 0; l < 4; l++) { const a = x + DX[l], b = z + DZ[l]; const [p, q, kn] = entre(x, z, k, l); if (p === P.janela || q === P.janela) r.janela++; if (kn === null || !ANDA[p] || !ANDA[q]) continue; const c = ok(a, b) ? comodo(a, b, kn) : 0; if (c === r.q.i) continue; r.vao++; if (c) r.lig.add(c); if (!c || (ABERTO.has(s.predios[s.comodos[c]?.predio]?.tipo) && s.comodos[c].predio !== r.q.predio)) r.foraDir = true; /* galeria coberta vale como rua */ } }
  const doPredio = s.predios.map(() => []); for (const r of salas) if (r && r.cels.length) doPredio[r.q.predio]?.push(r);

  s.predios.forEach((p, n) => {
    const rs = doPredio[n]; if (!rs.length) return; const meio = (r) => r.cels[r.cels.length >> 1]; const x0 = p.x0 - X0, z0 = p.z0 - Z0; const onde = { predio: p.tipo, id: p.id };
    // entrada
    const alcanca = (r, v) => r.cels.some(([x, z, k]) => tem(v, x, z, k)); const vivo = rs.filter((r) => r.cels.some(([x, z, k]) => !solidoEm(x, z, k)));
    if (!vivo.some((r) => alcanca(r, semMovel))) { if (!ABERTO.has(p.tipo)) por('predio_sem_porta', x0, z0, 0, onde); return; }
    if (!vivo.some((r) => alcanca(r, daRua))) por('fora_da_rua', x0, z0, 0, onde);
    const escadas = s.pontos.filter((e) => e.tipo === 'escada' && ok(e.x - X0, e.z - Z0) && s.comodos[comodo(e.x - X0, e.z - Z0, e.k)]?.predio === n);
    let rua1 = null; const pelaRua = () => (rua1 ??= chega((t) => !CIRCULA.has(t)));
    const andares = new Set(rs.map((r) => r.q.k)); for (const k of andares) { const doAndar = vivo.filter((r) => r.q.k === k); if (!doAndar.length || k === 0) continue; if (doAndar.every((r) => !alcanca(r, semMovel))) { const [x, z] = meio(doAndar[0]); por('andar_sem_escada', x, z, k, { ...onde, comodos: doAndar.length, escada: escadas.some((e) => (k > 0 ? e.k === k - 1 : e.k === k)) }); } }
    // laje: o piso do alto não é cômodo, é chão ao ar livre em cima da casa
    for (const k of ks) { if (k < 1) continue; const L = new Set(); for (let b = Math.max(0, z0); b < Math.min(TAM, p.z1 - Z0); b++) for (let a = Math.max(0, x0); a < Math.min(TAM, p.x1 - X0); a++) if (!comodo(a, b, k) && alt(a, b, k) === alt(a, b, k) && s.comodos[comodo(a, b, k - 1)]?.predio === n) L.add(I(a, b)); if (L.size < 6) continue;
      const resto = new Set(L), q = { ...onde, celulas: L.size }; while (resto.size) { const i0 = resto.values().next().value, g = [i0]; resto.delete(i0); for (let v = 0; v < g.length; v++) for (let l = 0; l < 4; l++) { const j = g[v] + DX[l] + DZ[l] * TAM; if (resto.has(j)) { resto.delete(j); g.push(j); } } if (g.length < 6) continue; const cs = new Set(g), xy = (i) => [i % TAM, (i / TAM) | 0], chega = g.some((i) => semMovel[CH(i, k)]) || objetos.some((o) => o.o.tipo === 'escada_mao' && o.k === k - 1 && [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([u, v]) => ok(o.x + u, o.z + v) && cs.has(I(o.x + u, o.z + v))));
        if (!chega) { const casinha = g.some((i) => { const [a, b] = xy(i); return DX.some((_, l) => { const c = sala(a + DX[l], b + DZ[l], k); return c?.predio === n && /^(escada|casa_maquinas|hall)$/.test(c.tipo); }); }), uso = objetos.find((o) => o.k === k && cs.has(I(o.x, o.z)) && ok(o.x, o.z) && !o.o.historia && USO_NA_LAJE.test(o.o.tipo)); if (casinha || uso) por('laje_sem_subida', ...xy(g[0]), k, { ...q, tem: uso?.o.tipo || 'casinha' }); }
        else { const cai = k > 1 && g.find((i) => { const [a, b] = xy(i); return DX.some((_, l) => { const c = a + DX[l], d = b + DZ[l]; return ok(c, d) && !par(a, b, k, l) && !ks.some((m) => m >= k && Math.abs(alt(c, d, m) - alt(a, b, k)) < 2.6) && !ks.some((m) => m < k && alt(c, d, m) > alt(a, b, k) - 2) && !par(c, d, k, OP[l]) && !piso(c, d, k - 1).startsWith('degrau'); }); }); if (cai !== false && cai !== undefined && !objetos.some((o) => o.o.tipo === 'vergalhoes' && o.k === k && ok(o.x, o.z) && cs.has(I(o.x, o.z))) /* ferro de espera na quina: a obra parou aí, é assim mesmo */) por('laje_aberta', ...xy(cai), k, q); }
      }
      if (k === p.pisos && p.cobertura === 'laje') { const furo = []; for (let b = Math.max(1, z0); b < Math.min(TAM - 1, p.z1 - Z0); b++) for (let a = Math.max(1, x0); a < Math.min(TAM - 1, p.x1 - X0); a++) { const e = s.comodos[comodo(a, b, k - 1)]; if (e?.predio === n && !CEU.has(e.tipo) && alt(a, b, k) !== alt(a, b, k) && !comodo(a, b, k) && !piso(a, b, k - 1).startsWith('degrau') && !objetos.some((o) => o.o.tipo === 'escada_mao' && o.k === k - 1 && o.x === a && o.z === b) /* passagem de improviso */) furo.push([a, b]); } if (furo.length) por('laje_furada', ...furo[0], k, { ...q, celulas: furo.length }); }
    }
    for (const r of vivo) {
      const [x, z, k] = meio(r), q = { ...onde, comodo: r.q.tipo, area: r.cels.length }; const preso = !alcanca(r, doAr);
      if (!r.vao && !ABERTO.has(p.tipo)) por(r.janela ? 'so_por_janela' : r.q.tipo === 'varanda' ? 'varanda_sem_porta' : 'comodo_sem_porta', x, z, k, q); else if (preso && vivo.some((v) => v.q.k === k && v !== r && alcanca(v, doAr))) por(r.q.tipo === 'varanda' ? 'varanda_sem_porta' : 'comodo_preso', x, z, k, { ...q, movel: alcanca(r, semMovel) });
      else if (!preso) { const livres = r.cels.filter(([a, b, c]) => !solidoEm(a, b, c) && !tem(doAr, a, b, c)); if (livres.length) por('pedaco_preso', livres[0][0], livres[0][1], livres[0][2], { ...q, celulas: livres.length, movel: livres.some(([a, b, c]) => tem(semMovel, a, b, c)) }); }
      // laje e telhado
      if (!CEU.has(r.q.tipo) && k >= 0 && p.cobertura !== 'casca' && p.estado !== 'queimada' && !ABERTO.has(p.tipo)) { const w = p.x1 - p.x0, d = p.z1 - p.z0, n = r.cels.filter(([a, b]) => { const h = alt(a, b, k); if (ks.some((m) => m > k && alt(a, b, m) > h + 1.8)) return false; const X = X0 + a, Z = Z0 + b; return !(p.cobertura !== 'nenhuma' && w * d <= 6000 && X >= p.x0 && X < p.x1 && Z >= p.z0 && Z < p.z1 && (k < p.pisos || k === p.casinhaNoTeto)); }).length; if (n) por('sem_teto', x, z, k, { ...q, celulas: n }); }
      // forma
      const w = r.q.x1 - r.q.x0, d = r.q.z1 - r.q.z0, fino = Math.min(w, d); if (fino === 1 && !['corredor', 'escada', 'varanda', 'tunel', 'casa_maquinas', 'area_servico'].includes(r.q.tipo) && !(['banheiro', 'deposito'].includes(r.q.tipo) && r.cels.length > 1 && r.cels.length < 4)) por('comodo_fino', x, z, k, { ...q, medida: `${w}x${d}` });
      if (r.q.tipo === 'corredor' && rs.length > 1) { const viz = new Set([...r.lig]); if (viz.size + (r.foraDir ? 1 : 0) < 2) por('corredor_sem_destino', x, z, k, { ...q, liga: viz.size }); }
      // mobília
      const mob = noComodo.get(r.q.i) || [], solidos = mob.filter((g) => g.m.solido || /^(oratorio|rede)$/.test(g.o.tipo)), chao = r.cels.filter(([a, b, c]) => !piso(a, b, c).startsWith('degrau')).length; if (chao >= 12 && !SEM_MOBILIA.has(r.q.tipo) && solidos.length < 2 && !queimou(r) && !carros.some((c) => c.k === k && [...c.cel.keys()].some((i) => comodo(i % TAM, (i / TAM) | 0, k) === r.q.i))) por('comodo_vazio', x, z, k, { ...q, moveis: solidos.map((g) => g.o.tipo).join(' ') });
      if (MORADIA.has(p.tipo) && r.cels.length > ENORME[r.q.tipo]) por('comodo_enorme', x, z, k, { ...q, medida: `${w}x${d}` });
      if (r.q.tipo === 'banheiro') { const v = mob.filter((g) => g.o.tipo === 'vaso_sanitario').length; if (!v) por('banheiro_sem_vaso', x, z, k, q); else if (v > 1 && (r.cels.length < 8 || MORADIA.has(p.tipo))) por('dois_vasos', x, z, k, q); }
      if (LOJAS.has(r.q.tipo) && k === 0) { if (!mob.some((g) => BALCAO.has(g.o.tipo)) && !queimou(r)) por('loja_sem_balcao', x, z, k, q); if (!pelaRua().has(r.q.i)) por('loja_sem_rua', x, z, k, q); }
      if (r.q.tipo === 'garagem' && k === 0 && !tem(doCarro(), ...cantoLivre(r))) por('garagem_sem_carro', x, z, k, q);
      for (const g of mob) { const l = LUGAR[g.o.tipo]; if (l && !l.has(r.q.tipo) && !(g.o.tipo === 'guarda_roupa' && /^(igreja|escola_samba)/.test(p.tipo)) /* paramentos e fantasias */) por('movel_trocado', g.x, g.z, k, { ...q, movel: g.o.tipo }); if (/^(caixa_dagua|cisterna)$/.test(g.o.tipo) && !['casa_maquinas', 'area_servico', 'deposito', 'galpao'].includes(r.q.tipo)) por('caixa_dagua_dentro', g.x, g.z, k, q); }
    }
    /* onde pegou fogo, cama e balcão viraram cinza: a falta conta a história */ function queimou(r) { return p.estado === 'queimada' || (noComodo.get(r.q.i) || []).some((g) => g.o.tipo === 'cinzas'); }
    // atravessar banheiro ou quarto para chegar
    function chega(barra) { const bons = new Set(), fila = []; for (const r of vivo) if (r.foraDir) { bons.add(r.q.i); fila.push(r.q.i); } while (fila.length) { const i = fila.pop(); if (barra(salas[i].q.tipo)) continue; for (const j of salas[i].lig) if (salas[j] && salas[j].q.predio === n && !bons.has(j)) { bons.add(j); fila.push(j); } } return bons; }
    const tudo = chega(() => false), semBanho = chega((t) => t === 'banheiro'), semQuarto = chega((t) => t === 'banheiro' || t.startsWith('quarto') || t === 'hotel_quarto');
    for (const r of vivo) { if (!tudo.has(r.q.i)) continue; const [x, z, k] = meio(r); if (!semBanho.has(r.q.i)) { por('passa_pelo_banheiro', x, z, k, { ...onde, comodo: r.q.tipo }); continue; } if (!semQuarto.has(r.q.i) && (['sala', 'cozinha', 'corredor'].includes(r.q.tipo) || (r.q.tipo === 'banheiro' && vivo.filter((v) => v.q.tipo === 'banheiro' && v.q.unidade === r.q.unidade).length === 1 && vivo.filter((v) => v.q.tipo.startsWith('quarto') && v.q.unidade === r.q.unidade).length > 1))) por('passa_pelo_quarto', x, z, k, { ...onde, comodo: r.q.tipo }); }
    // o que toda moradia tem
    if (MORADIA.has(p.tipo)) { const casas = new Map(); for (const r of rs) { if (p.tipo === 'bloco_superquadra' || p.tipo === 'predio_orla') { if (r.q.unidade === undefined) continue; } const u = `${r.q.unidade ?? ''}`; (casas.get(u) || casas.set(u, []).get(u)).push(r); } for (const [u, l] of casas) { if (!l.some((r) => /^(quarto|sala|barraco)/.test(r.q.tipo))) continue; const mob = l.flatMap((r) => noComodo.get(r.q.i) || []), quintal = objetos.filter((g) => g.o.x >= p.lote?.x0 && g.o.x < p.lote?.x1 && g.o.z >= p.lote?.z0 && g.o.z < p.lote?.z1 && !comodo(g.x, g.z, g.k)); const [x, z, k] = meio(l[0]), q = { ...onde, ...(u ? { unidade: u } : {}), area: l.reduce((a, r) => a + r.cels.length, 0) }; const ha = (f, onde2 = mob) => onde2.some((g) => f(g.o.tipo)); if (!ha((t) => t === 'vaso_sanitario' || t === 'latrina') && !ha((t) => t === 'latrina', quintal)) por('casa_sem_banheiro', x, z, k, q); if (!ha((t) => /^(fogao|fogao_lenha|fogareiro|pia_cozinha)$/.test(t)) && !ha((t) => /^(fogao_lenha|churrasqueira)$/.test(t), quintal)) por('casa_sem_cozinha', x, z, k, q); if (!ha((t) => DORMIR.has(t)) && !l.some(queimou)) por('casa_sem_cama', x, z, k, q); } }
    // dentro de outro prédio
    let invade = 0, onda = null; if (!ABERTO.has(p.tipo)) for (let z = Math.max(0, z0); z < Math.min(TAM, p.z1 - Z0); z++) for (let x = Math.max(0, x0); x < Math.min(TAM, p.x1 - X0); x++) { const c = sala(x, z, 0); if (c && c.predio !== n && !ABERTO.has(s.predios[c.predio]?.tipo) && ![p.tipo, s.predios[c.predio]?.tipo].includes('estacao_trem') /* loja dentro da estação */) { invade++; onda = s.predios[c.predio]?.tipo; } } if (invade) por('predio_no_predio', x0, z0, 0, { ...onde, com: onda, celulas: invade });
    let naRua = 0, vx = 0, vz = 0; for (const r of rs) if (r.q.k === 0 && !['tunel', 'bueiro', 'passagem'].includes(r.q.tipo)) for (const [x, z] of r.cels) { const v = terreno.via(X0 + x + 0.5, Z0 + z + 0.5); if (v && v.tipo !== 'tunel' && v.dist < v.larg / 2 - 0.5) { naRua++; vx = x; vz = z; } } if (naRua && !ABERTO.has(p.tipo)) por('predio_na_rua', vx, vz, 0, { ...onde, celulas: naRua });
  });

  /** Por onde passa um carro: quadrados de 2 × 2 livres, a partir da pista. */
  function doCarro() {
    if (doCarro.v) return doCarro.v; const v = (doCarro.v = new Uint8Array(N * 13)), cabe = (x, z) => { for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) if (!ok(x + a, z + b) || Number.isNaN(alt(x + a, z + b, 0)) || solidoEm(x + a, z + b, 0)) return false; for (const [a, b, l] of [[0, 0, 1], [0, 1, 1], [0, 0, 2], [1, 0, 2]]) { const [p, q, k] = entre(x + a, z + b, 0, l); if (k !== 0 || !ANDA[p] || !ANDA[q]) return false; } return true; };
    const feito = new Uint8Array(N), pilha = []; const entra = (x, z) => { const i = I(x, z); if (!feito[i]) { feito[i] = 1; pilha.push([x, z]); } }; for (let z = 0; z < TAM - 1; z++) for (let x = 0; x < TAM - 1; x++) if ((pista(x, z) || ((x === 0 || z === 0 || x === TAM - 2 || z === TAM - 2) && !comodo(x, z, 0))) && cabe(x, z)) entra(x, z);
    while (pilha.length) { const [x, z] = pilha.pop(); for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) v[CH(I(x + a, z + b), 0)] = 1; for (let l = 0; l < 4; l++) if (ok(x + DX[l], z + DZ[l]) && !feito[I(x + DX[l], z + DZ[l])] && cabe(x + DX[l], z + DZ[l])) entra(x + DX[l], z + DZ[l]); } return v;
  }
  function cantoLivre(r) { const v = doCarro(); return r.cels.find(([x, z, k]) => v[CH(I(x, z), k)]) || r.cels[0]; }

  // ---- portas e janelas. Portas vizinhas na mesma parede são uma entrada só: basta uma folha livre para passar.
  const entradas = new Map(); const folhas = objetos.filter((g) => g.o.lado !== undefined && /^port(a|ao)_/.test(g.o.tipo)).sort((a, b) => a.k - b.k || a.o.lado - b.o.lado || (a.o.lado & 1 ? a.x - b.x || a.z - b.z : a.z - b.z || a.x - b.x)); { let antes = null, n = 0; for (const g of folhas) { const l = g.o.lado, j = antes && antes.k === g.k && antes.o.lado === l && (l & 1 ? antes.x === g.x && antes.z === g.z - 1 : antes.z === g.z && antes.x === g.x - 1); if (!j) n++; g.entrada = n; (entradas.get(n) || entradas.set(n, []).get(n)).push(g); antes = g; } }
  /** O que impede de passar por esta folha: null, ou [tipo do caso, detalhe]. */
  const impede = (g) => {
    const { o, x, z, k } = g, l = o.lado, a = x + DX[l], b = z + DZ[l]; if (!ok(a, b)) return null; const h = alt(x, z, k), [p, q, kn] = entre(x, z, k, l); if (Number.isNaN(h)) return ['porta_no_vazio', { degrau: 'sem piso' }]; if (kn === null) return ['porta_no_vazio', { degrau: 'desnível' }]; if (!ANDA[p] || !ANDA[q]) return ['porta_no_vazio', { parede: PAREDES[ANDA[p] ? q : p].nome }];
    const t = solidoEm(x, z, k) || solidoEm(a, b, kn); if (t) return ['porta_tapada', { por: t.o.tipo }]; const v = carroEm.get(CH(I(x, z), k)) || carroEm.get(CH(I(a, b), kn)); if (v) return ['carro_na_porta', { carro: v.p.modelo }];
    const c1 = comodo(x, z, k), c2 = comodo(a, b, kn); if (!c1 !== !c2) { const [ex, ez, ek, volta] = c1 ? [a, b, kn, OP[l]] : [x, z, k, l]; if (![0, 1, 2, 3].some((m) => m !== volta && (!ok(ex + DX[m], ez + DZ[m]) || (PASSO[ek][I(ex, ez) * 4 + m] > -9 && !solidoEm(ex + DX[m], ez + DZ[m], PASSO[ek][I(ex, ez) * 4 + m]))))) return ['porta_tapada', { por: 'sem passo do lado de fora' }]; } return null;
  };
  for (const l of entradas.values()) { const ruins = l.map(impede), { o, x, z, k } = l[0], a = x + DX[o.lado], b = z + DZ[o.lado], kn = camadaPerto(a, b, alt(x, z, k)), quem = { objeto: o.tipo, folhas: l.length, de: nome(comodo(x, z, k)), para: nome(kn === null ? 0 : comodo(a, b, kn)) }; if (ruins.every(Boolean)) { const [tipo, r] = ruins[0]; por(tipo, x, z, k, { ...quem, ...r }); } else { const n = ruins.findIndex((r) => r && r[1].por && DE_RUA.test(r[1].por)); if (n >= 0) por('poste_no_portao', l[n].x, l[n].z, k, { ...quem, ...ruins[n][1] }); } }
  for (const g of objetos) {
    const { o, x, z, k } = g; if (o.lado === undefined) continue; const l = o.lado, a = x + DX[l], b = z + DZ[l], h = alt(x, z, k), porta = /^port(a|ao)_/.test(o.tipo), janela = /^janela|^basculante/.test(o.tipo); if (!porta && !janela) continue; if (!ok(a, b)) continue; const c1 = comodo(x, z, k), [p, q, kn] = entre(x, z, k, l), c2 = kn === null ? 0 : comodo(a, b, kn), quem = { objeto: o.tipo, de: nome(c1), para: nome(c2) };
    if (porta) {
      const r1 = s.comodos[c1], r2 = s.comodos[c2]; if (r1 && r2 && r1.predio !== r2.predio && ![r1, r2].some((r) => ABERTO.has(s.predios[r.predio]?.tipo))) por('porta_no_vizinho', x, z, k, quem);
    } else {
      const s1 = s.comodos[c1]; if (c1 && c2 && !o.guiche /* guichê olha para o cais */ && s.comodos[c2].tipo !== 'varanda' && s1.tipo !== 'varanda' && !['pilotis', 'tunel', 'estacao', 'posto_gasolina', 'galpao'].includes(s.comodos[c2].tipo) && !CEGA.has(p) && !CEGA.has(q)) por('janela_para_dentro', x, z, k, quem);
      const [ex, ez, base] = c1 || !c2 ? [a, b, h] : [x, z, h]; if (!Number.isNaN(base) && alt(ex, ez, 0) > base + 1.2 && !comodo(ex, ez, 0)) por('janela_tapada', x, z, k, { ...quem, por: 'barranco' }); else if ((p === P.janela && CEGA.has(q)) || (q === P.janela && CEGA.has(p))) por('janela_tapada', x, z, k, { ...quem, por: 'parede colada' });
    }
  }
  // vão de porta sem folha que dá em móvel
  for (const r of salas) if (r) for (const [x, z, k] of r.cels) for (const l of [1, 2]) { const [p, q, kn] = entre(x, z, k, l); if ((p !== P.vao && q !== P.vao) || kn === null) continue; const t = solidoEm(x, z, k) || solidoEm(x + DX[l], z + DZ[l], kn); if (t) por('porta_tapada', x, z, k, { objeto: 'vao', de: nome(r.q.i), para: nome(comodo(x + DX[l], z + DZ[l], kn)), por: t.o.tipo }); }

  // ---- escadas de dentro
  for (const e of s.pontos) {
    if (e.tipo !== 'escada') continue; const x = e.x - X0, z = e.z - Z0, l = e.lado; if (!ok(x, z)) continue; const pe = [x - DX[l], z - DZ[l]], topo = [x + DX[l] * 3, z + DZ[l] * 3], quem = { onde: nome(comodo(x, z, e.k)) }; const diz = (falta) => por('escada_ruim', x, z, e.k, { ...quem, falta });
    if (!ok(...pe) || !ok(...topo)) continue; const kp = camadaPerto(...pe, alt(x, z, e.k) - 0.75), kt = camadaPerto(...topo, alt(x + DX[l] * 2, z + DZ[l] * 2, e.k) + 0.75);
    if (kp === null) { diz('pé sem piso'); continue; } if (kt === null) { diz('topo sem piso'); continue; } if (solidoEm(...pe, kp)) diz(`pé tapado por ${solidoEm(...pe, kp).o.tipo}`); if (solidoEm(...topo, kt)) diz(`topo tapado por ${solidoEm(...topo, kt).o.tipo}`);
    let corta = null; for (let n = -1; n < 3 && !corta; n++) { const a = x + DX[l] * n, b = z + DZ[l] * n, k1 = n < 0 ? kp : e.k, [p, q, kn] = entre(a, b, k1, l); if (kn === null) corta = 'degrau some'; else if (!ANDA[p] || !ANDA[q]) corta = PAREDES[ANDA[p] ? q : p].nome; else if (n >= 0 && solidoEm(a, b, e.k)) corta = solidoEm(a, b, e.k).o.tipo; } if (corta) diz(`lance cortado por ${corta}`);
    for (const [q, [a, b], kk, volta] of [['pé', pe, kp, l], ['topo', topo, kt, OP[l]]]) if (![0, 1, 2, 3].some((m) => { if (m === volta) return false; const [p1, p2, kn] = entre(a, b, kk, m); return !ok(a + DX[m], b + DZ[m]) || (kn !== null && ANDA[p1] && ANDA[p2] && !solidoEm(a + DX[m], b + DZ[m], kn)); })) diz(`${q} fechado`);
  }

  /** O jogo deixa mexer num móvel a 2,1 m, no mesmo cômodo ou sem parede no meio (sim/itens_lugares.js › alcanca). */
  function braco({ x, z, w, d, k }, c) {
    const h = alt(x, z, k); for (let b = z - 2; b < z + d + 2; b++) for (let a = x - 2; a < x + w + 2; a++) { const dx = Math.max(0, x - a - 0.5, a + 0.5 - x - w), dz = Math.max(0, z - b - 0.5, b + 0.5 - z - d); if (!ok(a, b) || dx * dx + dz * dz > 4.2) continue; for (const q of [k, k - 1, k + 1]) { if (!cam(q) || !tem(doAr, a, b, q) || Math.abs(alt(a, b, q) - h) > 1.6) continue; const r = comodo(a, b, q); if (r === c && c) return true; if (reta(a, b, q, Math.max(x, Math.min(x + w - 1, a)), Math.max(z, Math.min(z + d - 1, b)))) return true; } } return false;
  }
  function reta(x, z, k, a, b) { for (const eixo of [0, 1]) { let u = x, v = z, bom = true; for (let n = 0; n < 6 && bom && (u !== a || v !== b); n++) { const emX = u !== a && (eixo === 0 || v === b), l = emX ? (a > u ? 1 : 3) : b > v ? 2 : 0; const p = par(u, v, k, l), q = par(u + DX[l], v + DZ[l], k, OP[l]); if ((p && !ANDA[p] && PAREDES[p].alt > 1.3) || (q && !ANDA[q] && PAREDES[q].alt > 1.3)) bom = false; u += DX[l]; v += DZ[l]; } if (bom) return true; } return false; }

  for (const d of conferirEscadas(s)) if (!sala(d.x - X0, d.z - Z0, d.k)) por('degrau_errado', d.x - X0, d.z - Z0, d.k, { defeito: d.tipo });
  for (const p of s.pontos) { if (p.tipo !== 'piscina') continue; const x = Math.floor(p.x) - X0, z = Math.floor(p.z) - Z0; if (!ok(x, z)) continue; const agua = (a, b) => piso(a, b, 0).startsWith('agua'); let cola = false; const v = new Set(), f = []; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (agua(x + a, z + b) && !v.has(I(x + a, z + b))) { v.add(I(x + a, z + b)); f.push([x + a, z + b]); } while (f.length && v.size < 400) { const [a, b] = f.pop(); for (let l = 0; l < 4; l++) { const e = a + DX[l], g = b + DZ[l]; if (comodo(e, g, 0)) cola = true; if (ok(e, g) && agua(e, g) && !v.has(I(e, g))) { v.add(I(e, g)); f.push([e, g]); } } } if (cola || v.size < 8) por('piscina_ruim', x, z, 0, { celulas: v.size, colada: cola }); }

  // ---- móveis e coisas
  const parede = (x, z, k, l) => { const [p, q] = entre(x, z, k, l); return !!(p || q) && !(ANDA[p] && ANDA[q]); };
  for (const g of objetos) {
    const { o, m, x, z, w, d, k } = g; if (o.lado !== undefined || !ok(x, z)) continue; const c = comodo(x, z, k), quem = { movel: o.tipo, onde: nome(c) };
    if (o.sobre) { if (!porId.has(o.sobre)) por('sem_apoio', x, z, k, quem); continue; }
    const cels = []; for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) if (ok(x + a, z + b)) cels.push([x + a, z + b]); const h = alt(x, z, k); if (Number.isNaN(h)) { por('coisa_no_ar', x, z, k, quem); continue; }
    if (w * d > 1 && m.solido && c) { let rasga = false; for (const [a, b] of cels) { if (comodo(a, b, k) !== c) rasga = 'outro cômodo'; for (const l of [1, 2]) { const e = a + DX[l], f = b + DZ[l]; if (e < x + w && f < z + d && ok(e, f) && parede(a, b, k, l)) rasga = 'parede no meio'; } } if (rasga) por('movel_na_parede', x, z, k, { ...quem, por: rasga }); }
    if (m.solido && cels.some(([a, b]) => Number.isNaN(alt(a, b, k)))) por('coisa_no_ar', x, z, k, quem); else if (m.solido && (c || (w * d <= 4 && !/^(pedra|tronco|canoa)/.test(o.tipo))) && cels.some(([a, b]) => Math.abs(alt(a, b, k) - h) > (c ? 0.2 : 0.8))) por('coisa_torta', x, z, k, quem);
    if (m.solido && cels.some(([a, b]) => piso(a, b, k).startsWith('degrau'))) por('coisa_na_escada', x, z, k, quem); else if (m.solido && c && s.comodos[c].tipo === 'garagem' && Math.abs(h - s.predios[s.comodos[c].predio].base - k * 3) > 0.2) por('coisa_na_escada', x, z, k, { ...quem, em: 'rampa' });
    if (c && LUZ.has(o.tipo)) { /* tem teto se há cômodo */ } else if (LUZ.has(o.tipo) && !ks.some((q) => alt(x, z, q) > h + 1.8)) por('lampada_no_ar', x, z, k, quem);
    if (PENDURADO.has(o.tipo)) { const l = COSTAS[o.r & 3], n = m.tam[0]; let falta = false, vao = false; for (let a = 0; a < n; a++) { const e = o.r & 1 ? x : x + a, f = o.r & 1 ? z + a : z, p = par(e, f, k, l), q = entre(e, f, k, l)[1] || par(e + DX[l], f + DZ[l], k, OP[l]); if (!p && !q) falta = true; else if ([p, q].some((t) => t === P.porta || t === P.janela || t === P.vao || t === P.portao)) vao = true; } if (falta) por('quadro_no_ar', x, z, k, quem); else if (vao) por('quadro_na_janela', x, z, k, quem); }
    if (c && MORADIA.has(s.predios[s.comodos[c]?.predio]?.tipo) && /^(poste|arvore|ipe$|coqueiro|mangueira|semaforo|orelhao|hidrante|outdoor|placa_(rua|onibus|estrada|br))/.test(o.tipo) && !/^(quintal|laje|varanda|pilotis)$/.test(s.comodos[c].tipo)) por('rua_dentro', x, z, k, quem);
    if (c && TEM_FRENTE.has(o.tipo)) { const l = FRENTE[o.r & 3], n = o.r & 1 ? d : w; let livre = 0; for (let a = 0; a < n; a++) { const e = l === 1 ? x + w - 1 : l === 3 ? x : x + a, f = l === 2 ? z + d - 1 : l === 0 ? z : z + a; const [p, q, kn] = entre(e, f, k, l); const t = kn === null ? null : solidoEm(e + DX[l], f + DZ[l], kn)?.o.tipo; if (kn !== null && ANDA[p] && ANDA[q] && (!t || LEVE.has(t) || (ASSENTO.has(o.tipo) && MESA.has(t)))) livre++; } if (!livre) { const e = l === 1 ? x + w - 1 : x, f = l === 2 ? z + d - 1 : z; por('movel_virado', x, z, k, { ...quem, contra: parede(e, f, k, l) ? 'parede' : solidoEm(e + DX[l], f + DZ[l], k)?.o.tipo || 'vazio' }); } }
    if (c && ENCOSTADO.has(o.tipo)) { const l = COSTAS[o.r & 3], n = o.r & 1 ? d : w; let atras = 0; for (let a = 0; a < n; a++) { const e = l === 1 ? x + w - 1 : l === 3 ? x : x + a, f = l === 2 ? z + d - 1 : l === 0 ? z : z + a; if (parede(e, f, k, l) || solidoEm(e + DX[l], f + DZ[l], k)) atras++; } if (!atras) por('movel_no_meio', x, z, k, quem); }
    if (!c && k === 0 && m.solido && DE_RUA.test(o.tipo) && cels.some(([a, b]) => pista(a, b))) { const v = terreno.via(X0 + x + 0.5, Z0 + z + 0.5); if (!v || v.dist < v.larg / 2 - 1) por('coisa_na_pista', x, z, k, quem); }
    if (o.tipo === 'marquise_loja' || o.tipo === 'letreiro') { let loja = false; for (let b = -3; b <= 3 && !loja; b++) for (let a = -3; a <= 3; a++) { const r = sala(x + a, z + b, k) || sala(x + a, z + b, 0); if (r && (!MORADIA.has(s.predios[r.predio]?.tipo) || /^(portaria|associacao|loja|mercado|hall)$/.test(r.tipo))) { loja = true; break; } } if (!loja) por('letreiro_sem_loja', x, z, k, { ...quem, texto: o.texto }); }
    if (m.recipiente && !o.enterrado && o.historia !== 'socorro_na_laje' /* quem esperou resgate e morreu lá em cima */ && !braco(g, c)) por('saque_preso', x, z, k, quem);
  }

  // ---- carros
  for (const c of carros) {
    const { p, v, cel, k } = c, x = Math.floor(p.x) - X0, z = Math.floor(p.z) - Z0; if (!ok(x, z) || v.classe === 'barco') continue; const quem = { carro: p.modelo, onde: nome(comodo(x, z, k)) }; let bate = null, coisa = null;
    for (const [a, b] of cel.values()) { const o = solidoEm(a, b, k); if (o) coisa = o.o.tipo; if (Number.isNaN(alt(a, b, k))) bate = 'sem piso'; if (comodo(a, b, k) !== comodo(x, z, k) && (comodo(a, b, k) || comodo(x, z, k))) bate = nome(comodo(a, b, k)); for (const l of [1, 2]) if (cel.has(I(a + DX[l], b + DZ[l])) && parede(a, b, k, l)) bate = 'parede no meio'; } if (bate) por('carro_na_parede', x, z, k, { ...quem, por: bate }); else if (coisa) por('carro_no_objeto', x, z, k, { ...quem, por: coisa });
    if (k === 0 && ['carro', 'pesado', 'trator'].includes(v.classe) && !bate) { const d = doCarro(); if (![...cel.keys()].some((i) => d[CH(i, 0)])) por('carro_preso', x, z, k, quem); }
  }
  return casos;
}

// ---- daqui para baixo: abrir o jogo, escolher os setores e dividir o trabalho ------------------------------------------
async function preparar({ jogo, semente, mapa }) {
  const imp = (c) => import(pathToFileURL(path.join(jogo, c)).href); const [{ carregarDados }, { dadosDoMapa }, { gerarSetor }, T, { criarTerreno }, { conferirEscadas }] = await Promise.all([imp('core/dados.js'), imp('world/mapas.js'), imp('world/geracao/indice.js'), imp('world/tabelas.js'), imp('world/geracao/terreno.js'), imp('world/geracao/escadas.js')]);
  const bin = (n) => { const b = fs.readFileSync(path.join(jogo, `assets/mapa/${n}.bin`)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); }; const dados = dadosDoMapa(await carregarDados(async (c) => fs.readFileSync(path.join(jogo, c), 'utf8'), { conferir: false }), mapa);
  const ctx = { semente, dados, mapas: { altura: new Uint16Array(bin('altura')), regioes: new Uint8Array(bin('regioes')) } }; return { ctx, gerarSetor, T, conferirEscadas, terreno: criarTerreno(ctx) };
}
/** Todos os setores de terra firme com a região que manda em cada um: [{ regiao, s: [sx, sz] }]. */
export function setoresDoMapa({ T, terreno }) {
  const l = []; for (let sz = 0; sz < T.ALTURA_MAPA / T.TAM; sz++) for (let sx = 0; sx < T.LARGURA / T.TAM; sx++) { const n = {}; for (let b = 8; b < T.TAM; b += 16) for (let a = 8; a < T.TAM; a += 16) { const r = terreno.regiao(sx * T.TAM + a, sz * T.TAM + b); n[r] = (n[r] || 0) + 1; } const [r, q] = Object.entries(n).filter(([t]) => t !== 'agua').sort((a, b) => b[1] - a[1])[0] || ['agua', 0]; if (q >= 6) l.push({ regiao: r, s: [sx, sz] }); } return l;
}
async function principal() {
  const op = { jogo: path.resolve(arg('jogo', fileURLToPath(new URL('../jogo/', import.meta.url)))), semente: arg('semente', 'armas'), mapa: +arg('mapa', 2) }, em = arg('em'), t0 = Date.now(), base = await preparar(op); let tarefas;
  if (em) { const [x, z] = em.split(',').map(Number); tarefas = [{ regiao: base.terreno.regiao(x, z), s: [Math.floor(x / 128), Math.floor(z / 128)] }]; }
  else { const todos = setoresDoMapa(base).filter((t) => !arg('regiao') || arg('regiao').split(',').includes(t.regiao)); if (arg('parte')) { const [p, n] = arg('parte').split('/').map(Number); tarefas = todos.filter((_, i) => i % n === p - 1); } else { const g = {}; for (const t of todos) (g[t.regiao] ??= []).push(t); tarefas = Object.values(g).flatMap((l) => { const n = Math.min(+arg('amostra', 12), l.length); return Array.from({ length: n }, (_, i) => l[Math.floor(((i + 0.5) * l.length) / n)]); }); } }
  const total = {}, casos = []; let vez = 0, comodos = 0, predios = 0; const n = Math.min(tarefas.length, +arg('turma', 3));
  await Promise.all(Array.from({ length: n }, () => new Promise((sim, nao) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: op }); const dar = () => (vez < tarefas.length ? w.postMessage(tarefas[vez++]) : w.terminate().then(sim)); w.on('message', (r) => { if (r.pronto) return dar(); const g = (total[r.regiao] ??= { setores: 0, predios: 0 }); g.setores++; g.predios += r.predios; predios += r.predios; comodos += r.comodos; for (const c of r.casos) { g[c.tipo] = (g[c.tipo] || 0) + 1; casos.push({ regiao: r.regiao, ...c }); } dar(); }); w.on('error', nao); })));
  const regs = Object.keys(total).sort(), soma = {}; for (const c of casos) soma[c.tipo] = (soma[c.tipo] || 0) + 1; console.log(`${tarefas.length} setores, ${predios} prédios, ${comodos} cômodos em ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  const zero = []; console.log(`${'caso'.padEnd(23)}${'total'.padStart(6)} ${regs.map((r) => r.slice(0, 8).padStart(8)).join(' ')}`); console.log(`${'  prédios'.padEnd(23)}${String(predios).padStart(6)} ${regs.map((r) => String(total[r].predios).padStart(8)).join(' ')}`);
  for (const [t, [, trava]] of Object.entries(CASOS)) if (soma[t]) console.log(`${(trava ? '* ' : '  ') + t}`.padEnd(23) + String(soma[t]).padStart(6) + ' ' + regs.map((r) => String(total[r][t] || '.').padStart(8)).join(' ')); else zero.push(t); console.log(`sem nenhum caso: ${zero.join(', ') || 'nada'}`); console.log('* trava a pessoa: a meta é zero');
  const lista = arg('lista') || (em ? 'tudo' : null); if (lista) { casos.sort((a, b) => (a.tipo < b.tipo ? -1 : a.tipo > b.tipo ? 1 : a.z - b.z || a.x - b.x)); for (const { regiao, tipo, x, z, k, ...r } of casos) if (lista === 'tudo' || lista.split(',').includes(tipo)) console.log(tipo.padEnd(21), regiao.slice(0, 14).padEnd(15), `${x},${z},${k}`.padEnd(13), JSON.stringify(r)); }
  if (arg('json')) fs.writeFileSync(arg('json'), JSON.stringify({ op, setores: tarefas.length, predios, comodos, total, soma, casos })); if (ARGS.includes('--falha')) process.exitCode = casos.some((c) => CASOS[c.tipo][1]) ? 1 : 0;
}
if (!isMainThread && workerData?.jogo) { const b = await preparar(workerData); parentPort.on('message', ({ regiao, s: [sx, sz] }) => { const s = b.gerarSetor(b.ctx, sx, sz); parentPort.postMessage({ regiao, predios: s.predios.length, comodos: s.comodos.length - 1, casos: conferirSetor(s, { T: b.T, dados: b.ctx.dados, terreno: b.terreno, conferirEscadas: b.conferirEscadas }) }); }); parentPort.postMessage({ pronto: true }); }
else if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await principal();
