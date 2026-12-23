// Foto de cada item, para o inventário e as listas: monta o modelo com acabamento fino, ilumina como em estúdio e guarda a imagem.
// O estúdio é o mesmo para todos: luz grande e quente à esquerda, contraluz frio atrás à direita, sombra de verdade e chão escuro refletido por baixo.
import * as T from '/assets/three/three.module.js';
import { material, U } from './material.js';
import { emFino } from './fino.js';
import { folhaDeFoto, letrasProntas } from './estampas.js';
import { montarFino } from './modelos/itens.js';
import { modeloDe, tipos } from './modelos/indice.js';
import { donoDoDocumento, retrato } from '../sim/documento.js';
const LADO = 256, GRANDE = 640, prontas = new Map(), fila = []; let estudio = null, andando = false;
/** O que o material lê do mundo (noite, chuva, câmera...) fica neutro durante a foto e volta como estava. */
const NEUTRO = { uMolhado: 0, uChuva: 0, uNoiteM: 0, uDentro: 0, uSeco: 0, uVerde: 0, uPorao: 0, uRecorte: 0, uChaoLuz: 0, uDentroLuz: 1, uTempo: 0 };
const PRETO = new T.Color(0, 0, 0);
/** As caixas de luz que o metal, o vidro e o plástico espelham. */
function reflexos(r) {
  const c = new T.Scene(), painel = (cor, f, w, h, x, y, z) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(cor).multiplyScalar(f), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); c.add(m); };
  c.add(new T.Mesh(new T.SphereGeometry(20, 32, 16), new T.MeshBasicMaterial({ side: T.BackSide, color: '#23262a' }))); painel('#fff0dc', 9, 7, 5, -6, 5.5, 5); painel('#fff4e2', 3.2, 9, 9, 0, 11, 0); painel('#a9cbd6', 6.5, 2.2, 9, 7.5, 2.5, -4.5); painel('#ffd9ad', 1.5, 5, 7, 8, 1.5, 6); painel('#3a2a1e', 1, 24, 24, 0, -5, 0);
  const p = new T.PMREMGenerator(r), t = p.fromScene(c, 0.02).texture; p.dispose(); return t;
}
/** Um render só para isso, fora da tela. A cena do jogo não é tocada. */
function montar() {
  const r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setPixelRatio(1); r.setSize(GRANDE, GRANDE, false); r.setClearColor(0, 0); r.toneMapping = T.NeutralToneMapping; r.toneMappingExposure = 1; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap;
  const cena = new T.Scene(); cena.environment = reflexos(r); cena.environmentIntensity = 0.62; const luz = (cor, f, x, y, z, raio) => { const l = new T.DirectionalLight(cor, f); l.position.set(x, y, z).multiplyScalar(4); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); Object.assign(l.shadow.camera, { left: -1.8, right: 1.8, top: 1.8, bottom: -1.8, near: 0.1, far: 24 }); l.shadow.radius = raio; l.shadow.bias = -0.0012; l.shadow.normalBias = 0.012; cena.add(l); };
  luz('#fff0dd', 2.7, -1.1, 1.7, 1.5, 5); luz('#fff7ea', 1.05, 0.25, 2, 0.35, 9); luz('#9fc4d2', 1.5, 1.7, 0.7, -1.4, 3);
  const c = document.createElement('canvas'); c.width = c.height = LADO; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; const meio = document.createElement('canvas'); meio.width = meio.height = GRANDE / 2; const mx = meio.getContext('2d'); mx.imageSmoothingQuality = 'high';
  return { r, cena, camera: new T.PerspectiveCamera(16, 1, 1, 60), mat: material({ recorte: false, visao: false, escala: 1.6 }), claros: [material({ recorte: false, visao: false, escala: 1.6, transparente: true, opaco: 0.22 }), T.BackSide, material({ recorte: false, visao: false, escala: 1.6, transparente: true, opaco: 0.34 }), T.FrontSide], folha: folhaDeFoto(512, 8), c, x, meio, mx };
}
/** 'movel:fogueira' desenha o móvel; 'documento~Dalva Rocha', o documento com o nome e o rosto dela; o resto é item. Peça que não existe devolve null e a lista usa o desenho de reserva. */
const geosDe = (id) => { if (!id.startsWith('movel:')) return [montarFino(id.split('~')[0])]; const m = id.slice(6); return tipos().includes(m) ? modeloDe(m).map((p) => p.geo.clone()) : []; };
const V = new T.Vector3();
function fotografar(id) {
  estudio ??= montar(); const { r, cena, camera, mat, claros, folha, c, x, meio, mx } = estudio; const geos = geosDe(id); if (!geos.length) return null; const b = new T.Box3(), g = new T.Group();
  for (const geo of geos) { const n = geo.attributes.position.count; geo.setAttribute('iEstado', new T.BufferAttribute(new Float32Array(n * 4), 4)); geo.setAttribute('iMede', new T.BufferAttribute(new Float32Array(n * 2), 2)); geo.computeBoundingBox(); b.union(geo.boundingBox); if (!geo.userData.claro) { const m = new T.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; g.add(m); continue; } /* vidro: o lado de trás, depois o da frente, por cima do que está dentro */ const [cheio, claro] = geo.groups, parte = (gr) => { const q = new T.BufferGeometry(); for (const k in geo.attributes) q.setAttribute(k, geo.attributes[k]); q.setIndex(geo.index); q.setDrawRange(gr.start, gr.count); return q; }; const m = new T.Mesh(parte(cheio), mat); m.castShadow = m.receiveShadow = true; g.add(m); for (const i of [0, 2]) { claros[i].side = claros[i + 1]; const c = new T.Mesh(parte(claro), claros[i]); c.renderOrder = 1 + i; g.add(c); } }
  const tam = b.getSize(new T.Vector3()), centro = b.getCenter(new T.Vector3()), e = 1 / (tam.length() / 2 || 1); for (const o of g.children) o.position.copy(centro).negate(); const face = new T.Group(); face.add(...g.children); g.add(face); g.scale.setScalar(e);
  if (tam.z > tam.x * 1.25 && tam.y > 1.4 * tam.x) face.rotation.y = Math.PI / 2; /* lâmina e arma mostram o lado largo */ if (tam.y > 3.8 * Math.max(tam.x, tam.z)) g.rotation.z = -Math.PI / 4; /* coisa comprida vai na diagonal */ else if (tam.y < 0.3 * Math.min(tam.x, tam.z)) g.rotation.x = 0.55; /* papel, pano e prato mostram a face de cima */
  cena.add(g); g.updateMatrixWorld(true); folha.por(geos[0].userData.estampas || []);
  camera.clearViewOffset(); camera.position.set(0.82, 0.86, 1.7).multiplyScalar(6); camera.lookAt(0, 0, 0); camera.updateMatrixWorld(true); camera.updateProjectionMatrix(); let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
  for (const o of face.children) { const P = o.geometry.attributes.position, passo = P.count > 6000 ? 3 : 1; for (let i = 0; i < P.count; i += passo) { V.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld).project(camera); if (V.x < x0) x0 = V.x; if (V.x > x1) x1 = V.x; if (V.y < y0) y0 = V.y; if (V.y > y1) y1 = V.y; } }
  const k = 1.86 / Math.max(x1 - x0, y1 - y0, 1e-3); camera.projectionMatrix.premultiply(new T.Matrix4().set(k, 0, 0, (-k * (x0 + x1)) / 2, 0, k, 0, -k * (y0 + y1) / 2 + 0.02, 0, 0, 1, 0, 0, 0, 0, 1)); camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  const antes = {}; for (const n in NEUTRO) { antes[n] = U[n].value; U[n].value = NEUTRO[n]; } const ceu = U.uCeu.value, chao = U.uChaoCor.value, estampa = U.uEstampa.value; U.uCeu.value = U.uChaoCor.value = PRETO; U.uEstampa.value = folha.textura;
  try { r.render(cena, camera); } finally { for (const n in antes) U[n].value = antes[n]; U.uCeu.value = ceu; U.uChaoCor.value = chao; U.uEstampa.value = estampa; cena.remove(g); for (const geo of geos) geo.dispose(); }
  mx.clearRect(0, 0, GRANDE / 2, GRANDE / 2); mx.drawImage(r.domElement, 0, 0, GRANDE / 2, GRANDE / 2); x.clearRect(0, 0, LADO, LADO); x.filter = 'drop-shadow(0 4px 5px rgba(0,0,0,.5))'; x.drawImage(meio, 3, 0, LADO - 6, LADO - 8); x.filter = 'none'; return c.toDataURL('image/png');
}
/** Poucas por vez, para a tela não engasgar quando a mochila abre. */
function andar() { const t = performance.now(); while (fila.length && performance.now() - t < 7) { const { id, ok } = fila.shift(); let u = null; const de = id.split('~')[1]; retrato.dono = de ? donoDoDocumento(de) : null; try { u = emFino(() => fotografar(id)); } catch (e) { console.warn(`Desenho de ${id} falhou:`, e.message); } finally { retrato.dono = null; } ok(u); } if (fila.length) requestAnimationFrame(andar); else andando = false; }
/** miniatura('facao') → Promise com a imagem (data:image/png) ou null. */
export function miniatura(id) { let p = prontas.get(id); if (!p) { p = letrasProntas().then(() => new Promise((ok) => { fila.push({ id, ok }); if (!andando) { andando = true; requestAnimationFrame(andar); } })); prontas.set(id, p); } return p; }
