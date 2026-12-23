// Retrato de gente para as telas (criação, conversa, ficha): o mesmo corpo do jogo no nível mais fino, com luz de estúdio pobre.
// Todos os retratos usam um só contexto de vídeo escondido e copiam a imagem para a tela que receberam: abrir e fechar conversa não recompila nada.
import * as T from '/assets/three/three.module.js';
import { Palco } from './gente_lote.js';
import { Corpo, pedido } from './gente_corpo.js';
import { ELENCO, doElenco } from './elenco.js';
import { TODAS_ACOES } from './poses.js';
import { O } from './gente_ossos.js';
let estudio = null; const amortece = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)); const FOV = 20;
/** Altura do centro da foto e quantos metros cabem de pé, para um corpo de 1,757 m. */
const QUADROS = { corpo: [0.9, 2.12], busto: [1.4, 0.98], rosto: [1.575, 0.5] };
function abrirEstudio() {
  if (estudio) return estudio; const r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' }); r.debug.checkShaderErrors = /[?&]provas/.test(globalThis.location?.search || ''); r.setPixelRatio(1); r.setClearColor(0, 0); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.12; const cena = new T.Scene();
  const chave = new T.DirectionalLight('#ffe4c4', 3.2); chave.position.set(-2.2, 3.4, 2.6); chave.target.position.set(0, 0.95, 0); chave.castShadow = true; chave.shadow.mapSize.set(2048, 2048); Object.assign(chave.shadow.camera, { left: -1.3, right: 1.3, top: 1.4, bottom: -1.4, near: 0.5, far: 9 }); chave.shadow.bias = -0.0004; chave.shadow.radius = 3; chave.shadow.normalBias = 0.008; const contra = new T.DirectionalLight('#7fa3b4', 1.5); contra.position.set(1.1, 2.6, -3.1); contra.target.position.set(0, 1.1, 0); const lado = new T.DirectionalLight('#c08a6c', 0.62); lado.position.set(2.6, 0.6, 1.6); lado.target.position.set(0, 1, 0);
  const chao = new T.Mesh(new T.CircleGeometry(1.6, 40), new T.ShadowMaterial({ opacity: 0.62 })); chao.rotation.x = -Math.PI / 2; chao.receiveShadow = true; cena.add(chave, chave.target, contra, contra.target, lado, lado.target, new T.HemisphereLight('#93a6a8', '#54412f', 1.25), chao); const palco = new Palco(cena, { visao: false, linhas: 8 }); estudio = { r, cena, palco, chao, chave, retratos: new Set(), l: 0, a: 0, pronto: false }; palco.aquecer(); const cam = new T.PerspectiveCamera(FOV, 0.75, 0.5, 30); cam.position.z = 6; const fim = () => { estudio.pronto = true; }; r.compileAsync(cena, cam).then(fim, fim); return estudio;
}
/** O elenco traz o rosto e as peças próprias mesmo quando só a aparência chega. */
const quemE = (ap) => ap.elenco || Object.keys(ELENCO).find((k) => { const e = ELENCO[k].aparencia; return e.pele === ap.pele && e.altura === ap.altura && e.cabelo.cor === ap.cabelo?.cor && e.sexo === ap.sexo; });
/** Prepara o vídeo do retrato com antecedência, para a pessoa já aparecer pronta na criação. */
export const aquecerRetrato = () => { abrirEstudio(); };
export class Retrato {
  constructor(canvas) { this.e = abrirEstudio(); this.canvas = canvas; this.g = canvas.getContext('2d'); if (!this.g) throw new Error('tela sem desenho 2D'); this.c = new Corpo(this.e.palco, 0.37); this.p = pedido(); this.cam = new T.PerspectiveCamera(FOV, 1, 0.5, 30); this.ang = this.alvoAng = 0.42; this.quadroAtual = [...QUADROS.corpo]; this.alvoQuadro = QUADROS.corpo; this.livre = null; this.tempo = 0; this.dado = null; this.e.retratos.add(this); }
  /** pose: ação de poses.js. 'falar' chega perto, no busto; o resto mostra o corpo inteiro (ou use enquadrar). op: { serenado, tipo, sangue, quadro } */
  mostrar(aparencia, pose = 'parado', op = {}) {
    if (!this.c || !aparencia) return; const ap = { cabelo: { tipo: 'curto', cor: '#1c1410' }, roupas: {}, faltando: [], ...aparencia }; const el = op.serenado ? null : quemE(ap); this.c.montar(ap, { serenado: !!op.serenado, tipo: op.tipo, sangue: op.sangue || 'pesado', elenco: el ? doElenco(el, ap) : null, ...(op.semente !== undefined ? { semente: op.semente } : {}) }); this.altura = ap.altura ?? 1.7; const acao = TODAS_ACOES.includes(pose) ? pose : 'parado'; if (this.p.acao !== acao) { this.p.acao = acao; this.p.t = 0; } this.p.zumbi = !!op.serenado; this.p.ativo = op.serenado ? 0.8 : 0; this.enquadrar(this.livre || op.quadro || (pose === 'falar' ? 'busto' : 'corpo')); if (!this.dado) this.quadroAtual = [...this.alvoQuadro]; this.dado = ap; if (!this.ja) this.quadro(1 / 60);
  }
  /** 'corpo', 'busto' ou 'rosto'. */
  enquadrar(nome) { this.alvoQuadro = QUADROS[nome] || QUADROS.corpo; }
  /** A escolha de quem olha vale até trocar de novo. */
  perto(nome) { this.livre = QUADROS[nome] ? nome : null; if (this.livre) this.enquadrar(nome); }
  girar(rad) { this.alvoAng += rad; }
  quadro(dt) {
    if (!this.c || !this.dado) return; this.ja = true; dt = Math.min(0.1, Math.max(1e-4, dt || 0)); const { e, c, p, canvas } = this; const L = canvas.width, A = canvas.height; if (!L || !A) return; this.tempo += dt; if (!e.pronto) return this.#vulto(L, A); this.ang = amortece(this.ang, this.alvoAng, 9, dt); for (let i = 0; i < 2; i++) this.quadroAtual[i] = amortece(this.quadroAtual[i], this.alvoQuadro[i], 6, dt); p.dt = dt; p.t += dt; p.tempo = this.tempo; p.dist = 0; c.porEm(0, 0, 0, this.ang); for (const o of e.retratos) if (o.c) o.c.porNivel(o === this ? 0 : -1); c.ver(1); c.mexer(p); c.balancar(dt, 0, 0, 0); c.escrever(); e.palco.enviar(this.tempo);
    if (e.l !== L || e.a !== A) { e.r.setSize(L, A, false); e.l = L; e.a = A; } const k = this.altura / 1.757, [y, m] = this.quadroAtual, cam = this.cam, d = (m * k) / 2 / Math.tan((FOV * Math.PI) / 360) / Math.min(1, (L / A) * 1.45); const w = Math.max(0, Math.min(1, (1.15 - m) / 0.5)), P = c.esq.P, cx = P[O.cabeca * 3] * w, cz = P[O.cabeca * 3 + 2] * w; /* de perto, quem fica no meio da foto é a cabeça */ cam.near = Math.min(0.5, d * 0.45); cam.aspect = L / A; cam.position.set(cx, y * k + d * 0.075, d + cz); cam.lookAt(cx, y * k, cz); cam.updateProjectionMatrix(); { /* a sombra aperta junto com a foto: de perto, nariz e pálpebra têm sombra limpa */ const r = Math.max(0.34, Math.min(1.36, m * k * 0.95)), ch = e.chave, sc = ch.shadow.camera; ch.target.position.set(cx, w > 0 ? y * k : 0.95, cz); ch.position.set(cx - 2.2, ch.target.position.y + 2.45, cz + 2.6); if (Math.abs(sc.right - r) > 0.005) { sc.left = sc.bottom = -r; sc.right = sc.top = r; sc.updateProjectionMatrix(); } ch.shadow.normalBias = 0.0018 + 0.0062 * (r / 1.36); } e.r.render(e.cena, cam); this.g.clearRect(0, 0, L, A); this.g.drawImage(e.r.domElement, 0, 0);
  }
  /** Enquanto o vídeo compila o programa (só na primeira vez), um vulto respirando no lugar da pessoa. */
  #vulto(L, A) { const g = this.g, k = A / (this.alvoQuadro[1] * 100), cx = L / 2, topo = A / 2 - (178 - this.alvoQuadro[0] * 100) * k, r = Math.sin(this.tempo * 1.6) * 0.6; g.clearRect(0, 0, L, A); g.fillStyle = 'rgba(6,9,9,.72)'; g.filter = `blur(${Math.max(1, k * 1.4)}px)`; g.beginPath(); g.ellipse(cx, topo + 13 * k, 8.5 * k, 12 * k, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(cx - 5 * k, topo + 22 * k); g.bezierCurveTo(cx - 24 * k, topo + (30 - r) * k, cx - 26 * k, topo + 40 * k, cx - 29 * k, topo + 90 * k); g.lineTo(cx - 19 * k, topo + 92 * k); g.lineTo(cx - 16 * k, topo + 176 * k); g.lineTo(cx - 3 * k, topo + 176 * k); g.lineTo(cx, topo + 105 * k); g.lineTo(cx + 3 * k, topo + 176 * k); g.lineTo(cx + 16 * k, topo + 176 * k); g.lineTo(cx + 19 * k, topo + 92 * k); g.lineTo(cx + 29 * k, topo + 90 * k); g.bezierCurveTo(cx + 26 * k, topo + 40 * k, cx + 24 * k, topo + (30 - r) * k, cx + 5 * k, topo + 22 * k); g.fill(); g.filter = 'none'; }
  /** Só tira esta pessoa do estúdio; o contexto de vídeo fica para a próxima. */
  fechar() { if (!this.c) return; this.e.retratos.delete(this); this.e.palco.sair(this.c); this.c = null; this.dado = null; this.g.clearRect(0, 0, this.canvas.width, this.canvas.height); }
}
