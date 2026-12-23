// Pede os programas da placa logo na abertura. O navegador prepara cada um em segundo plano, e os de gente levam segundos: pedidos só na hora de entrar, a pessoa espera por todos.
// Aqui fica um mostruário: uma malha miúda para cada jeito de desenhar que o jogo usa. Quando a malha de verdade aparece, a placa já tem o programa dela. Jeito que faltar aqui só é preparado mais tarde, como sempre foi.
import * as T from '/assets/three/three.module.js';
import { material } from './material.js'; import { Palco } from './gente_lote.js'; import { CHEIO } from './gente_material.js'; import { sombraDeFolha } from './sombra_folha.js';
/** [opções do material, como é desenhado]: cor = cópias com cor própria, copias = cópias iguais, malha = uma malha só, chao = malha com transparência na cor (render/chao_bloco.js), fio = malha sem lado (render/fiacao.js). */
const MUNDO = [
  [{}, 'cor'], [{ segmento: true }, 'cor'], [{ segmento: true, transparente: true, dupla: true, opaco: 0.38 }, 'cor'], [{ vento: true, dupla: true }, 'cor'], [{ solo: true }, 'cor'], [{ mundo: true, dupla: true }, 'chao'],
  [{ vento: true, dupla: true, solo: true }, 'cor'], [{ mundo: true, transparente: true, dupla: true, opaco: 0.34 }, 'chao'], [{}, 'malha'], [{}, 'copias'], [{ segmento: true, dupla: true }, 'cor'], [{ recorte: false }, 'cor'],
];
const MENU = [[{ recorte: false, visao: false }, 'malha'], [{ recorte: false, visao: false, vento: true, dupla: true }, 'malha'], [{ recorte: false, visao: false, transparente: true, dupla: true, opaco: 0.42 }, 'malha']];
const guardados = []; // o mostruário fica vivo: programa sem dono é apagado
const geo = (cor, lado = true) => { const g = new T.BufferGeometry(); for (const [n, k] of [['position', 3], ...(lado ? [['normal', 3]] : []), ['uv', 2], ['color', cor]]) g.setAttribute(n, new T.BufferAttribute(new Float32Array(k * 3), k)); return g; };
function mostruario(lista) { const g = new T.Group(), f = geo(3), f4 = geo(4), fio = geo(3, false); for (const [op, jeito] of lista) { const m = op.isMaterial ? op : material(op); let o; if (jeito === 'malha' || jeito === 'chao' || jeito === 'fio') o = new T.Mesh(jeito === 'chao' ? f4 : jeito === 'fio' ? fio : f, m); else { o = new T.InstancedMesh(f, m, 1); if (jeito === 'cor') o.setColorAt(0, new T.Color(1, 1, 1)); } g.add(o); } return g; }
/** O que desenha os mapas de sombra: sem isto cada um trava a tela no primeiro quadro. O lado é o de trás, como o three faz com material de um lado só. */
const sombras = (lampada) => { const f = new T.MeshDepthMaterial({ side: T.BackSide }), d = new T.MeshDepthMaterial({ side: T.DoubleSide }); return lampada ? [[f, 'malha'], [d, 'malha'], [new T.MeshDistanceMaterial({ side: T.BackSide }), 'malha'], [new T.MeshDistanceMaterial({ side: T.DoubleSide }), 'malha']] : [[f, 'malha'], [d, 'malha'], [f, 'cor'], [d, 'cor'], [f, 'copias'], [f, 'fio'], [sombraDeFolha(), 'cor']]; };
/** As luzes da abertura, em número: a sala da vela e as três fichas têm a mesma conta de luzes, e por isso o mesmo programa. As que sobram em cada cena são pretas e não acendem nada (cena_menu.js). */
export function luzesDoMenu() { const c = new T.Scene(), l = [new T.DirectionalLight(), new T.PointLight(), new T.SpotLight(), new T.SpotLight()]; for (const x of l) x.castShadow = true; c.add(new T.HemisphereLight(), ...l); return c; }
export function apagada(l) { l.castShadow = true; l.shadow.autoUpdate = false; l.shadow.mapSize.set(16, 16); return l; }
/** Primeiro o que a abertura mostra, depois o que o jogo usa ao entrar. */
export function adiantar(renderer, mundo3, camera) {
  if (guardados.length) return; const menu = mostruario([...MENU, ...sombras(true)]), genteMenu = new Palco(menu, { visao: false, linhas: 1 }), jogo = mostruario([...MUNDO, ...sombras(false)]), gente = new Palco(jogo, { linhas: 1 }); guardados.push(menu, jogo, genteMenu, gente);
  genteMenu.aquecer({ ponto: true }); gente.aquecer({}); renderer.compile(menu, camera, luzesDoMenu()); renderer.compile(jogo, camera, mundo3);
}
/** Os programas de quem morreu ou queimou são os maiores: ficam para o fim, e até chegarem essas pessoas usam o comum. */
export function adiantarCheios(renderer, mundo3, camera) { return (guardados.cheios ??= cheios(renderer, mundo3, camera)); }
async function cheios(renderer, mundo3, camera) {
  CHEIO.pronto = false; const g = new T.Group(), p = new Palco(g, { linhas: 1 }); guardados.push(g, p); p.aquecer({ cheio: true });
  try { await renderer.compileAsync(g, camera, mundo3); } finally { CHEIO.pronto = true; }
}
/** Com o menu na tela: o que só existe depois das camadas montadas, uma malha por vez, para o menu não engasgar. */
export async function adiantarResto(renderer, mundo3, camera, camadas, parar = () => false) {
  const l = [], vistos = new Set(), de = (n) => camadas.find((q) => q.nome === n)?.c.mat; /* bicho e carro só ganham malha quando aparecem */ const g = mostruario([de('Bichos'), ...Object.values(de('Carros') || {})].filter((m) => m?.isMaterial).map((m) => [m, 'cor'])); guardados.push(g); l.push(...g.children); mundo3.traverse((o) => { if (!o.material || o.isLight) return; const ch = `${[].concat(o.material).map((m) => m.uuid)}|${!!o.isInstancedMesh}|${!!o.instanceColor}|${o.geometry?.attributes.color?.itemSize}|${!!o.geometry?.attributes.normal}`; if (!vistos.has(ch)) { vistos.add(ch); l.push(o); } });
  let t = performance.now(); for (const o of l) { if (parar()) return; renderer.compile(o, camera, mundo3); if (performance.now() - t > 6) { await new Promise((ok) => setTimeout(ok, 12)); t = performance.now(); } }
}
/** Quantos programas pedidos já chegaram, de 0 a 1. */
export function chegaram(renderer) { const l = renderer.info.programs; let n = 0; for (const p of l) if (p.isReady()) n++; return l.length ? n / l.length : 1; }
