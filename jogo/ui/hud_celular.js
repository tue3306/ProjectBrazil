// A tela do celular na mão: mapa de satélite de antes, a seta de quem segura, o caminho em laranja e a bateria acabando.
// O mapa gira com a câmera: o que está em cima na tela do jogo está em cima no celular.
import { t } from '../core/texto.js'; import { el } from './pecas.js';
import { TAM, PISOS, PISO } from '../world/tabelas.js';
const L = 190, A = 330, TOPO = 30, PE = 56, RAIO = 105; /* metros da pessoa até a beirada de cima */
const CORES = { fundo: [22, 27, 30], rua: [92, 99, 101], calcada: [58, 64, 66], agua: [31, 63, 84], verde: [30, 41, 34], casa: [47, 49, 55], areia: [84, 78, 62] };
const TIPO = new Array(PISOS.length).fill('fundo'); for (const [cor, l] of Object.entries({ rua: ['asfalto', 'asfalto_velho', 'paralelepipedo', 'faixa_branca', 'faixa_amarela', 'trilho'], calcada: ['calcada', 'pedra_portuguesa', 'cimento', 'degrau_cimento', 'degrau_pintado', 'tabua_ponte', 'laje'], agua: ['agua_rasa', 'agua_funda'], verde: ['grama', 'grama_seca', 'mato_alto', 'terra_arada', 'lama_mangue'], areia: ['areia', 'areia_molhada'] })) for (const n of l) if (n in PISO) TIPO[PISO[n]] = cor;
/** Uma folha de 128 m vira uma imagem de 128 pontos, feita uma vez. */
function folha(s) {
  const c = document.createElement('canvas'); c.width = c.height = TAM; const g = c.getContext('2d'), im = g.createImageData(TAM, TAM), chao = s.camadas[0]; for (let i = 0; i < TAM * TAM; i++) { const q = chao?.comodo?.[i] ? CORES.casa : CORES[TIPO[chao?.piso[i] ?? 0]]; im.data[i * 4] = q[0]; im.data[i * 4 + 1] = q[1]; im.data[i * 4 + 2] = q[2]; im.data[i * 4 + 3] = 255; } g.putImageData(im, 0, 0);
  g.strokeStyle = 'rgba(150,158,166,.5)'; g.lineWidth = 1; for (const p of s.predios) g.strokeRect(p.x0 - s.x0 + 0.5, p.z0 - s.z0 + 0.5, p.x1 - p.x0 - 1, p.z1 - p.z0 - 1); return c;
}
export class HudCelular {
  constructor(hud) { this.hud = hud; this.folhas = new Map(); this.t = 0; this.novas = 0; this.tela = el('canvas', { width: L * 2, height: A * 2 }); this.g = this.tela.getContext('2d'); this.no = el('div.hud-celular', { hidden: true, role: 'img', 'aria-label': t('celular.rotulo') }, this.tela); }
  ligar(sim, solturas) { this.sim = sim; this.folhas.clear(); this.novas = 0; this.aviso = 'celular.novas'; solturas.push(sim.eventos.em('celular:mensagens', () => { this.novas = 14; this.aviso = 'celular.novas'; }), sim.eventos.em('celular:rede', () => { this.novas = 14; this.aviso = 'celular.avisos'; })); }
  /** mostra: a situação deixa (brigando, dormindo e com painel aberto, não). */
  quadro(dt, mostra) {
    const C = this.sim?.celular, ver = !!C && mostra && C.ligado; if (this.no.hidden === ver) { this.no.hidden = !ver; this.hud.no.classList.toggle('com-celular', ver); this.t = 0; } if (this.novas > 0 && ver) this.novas -= dt; if (!ver || (this.t -= dt) > 0) return; this.t = C.poupa ? 0.5 : 0.1; this.#pintar(C);
  }
  #pintar(C) {
    const { g, sim } = this, { cena, tela } = this.hud.jogo ? { cena: this.hud.jogo.cena, tela: this.hud.tela } : {}, p = C.fixo(), cima = cena.direcao(0, 1), giro = Math.atan2(cima.x, -cima.z), esc = (A - TOPO - PE) * 0.62 / RAIO, cx = L / 2, cy = TOPO + (A - TOPO - PE) * 0.62; const fonte = (n, peso = 600) => { g.font = `${peso} ${n}px "IBM Plex Sans Condensed", "Arial Narrow", sans-serif`; };
    g.setTransform(2, 0, 0, 2, 0, 0); g.globalAlpha = 1; g.fillStyle = '#14191b'; g.fillRect(0, 0, L, A);
    // o mapa
    g.save(); g.beginPath(); g.rect(0, TOPO, L, A - TOPO - PE); g.clip(); g.translate(cx, cy); g.rotate(-giro); g.scale(esc, esc); g.translate(-p.x, -p.z); g.imageSmoothingEnabled = true; const r = RAIO * 1.75; let feitas = 0;
    for (const v of Object.values(sim.dados.vias)) { if (v.tipo === 'trilho' || !(v.pontos?.length > 1)) continue; g.beginPath(); let perto = false; v.pontos.forEach(([x, z], i) => { if (Math.abs(x - p.x) < r + 260 && Math.abs(z - p.z) < r + 260) perto = true; i ? g.lineTo(x, z) : g.moveTo(x, z); }); if (!perto) continue; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = v.br ? 'rgb(128,112,76)' : 'rgb(92,99,101)'; g.lineWidth = v.larg; g.stroke(); }
    for (const [c, s] of sim.mundo.setores) { if (s.x0 > p.x + r || s.z0 > p.z + r || s.x0 + TAM < p.x - r || s.z0 + TAM < p.z - r) continue; let f = this.folhas.get(c); if (!f && feitas < 1) { feitas++; f = folha(s); this.folhas.set(c, f); if (this.folhas.size > 60) this.folhas.delete(this.folhas.keys().next().value); } if (f) g.drawImage(f, s.x0 - 0.2, s.z0 - 0.2, TAM + 0.4, TAM + 0.4); }
    if (C.rota) { g.lineCap = g.lineJoin = 'round'; g.beginPath(); C.rota.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z))); g.strokeStyle = 'rgba(12,10,8,.85)'; g.lineWidth = 9 / esc; g.stroke(); g.strokeStyle = '#f0a13a'; g.lineWidth = 5 / esc; g.stroke(); }
    const marca = (x, z, cor) => { g.save(); g.translate(x, z); g.rotate(giro); g.scale(1 / esc, 1 / esc); g.fillStyle = cor; g.strokeStyle = '#14100c'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-4, -9, -9, -11, -9, -17); g.arc(0, -17, 9, Math.PI, 0); g.bezierCurveTo(9, -11, 4, -9, 0, 0); g.fill(); g.stroke(); g.fillStyle = '#14100c'; g.beginPath(); g.arc(0, -17, 3.2, 0, 7); g.fill(); g.restore(); };
    for (const l of sim.mapa.lugares()) if (l.seguro && Math.abs(l.x - p.x) < r && Math.abs(l.z - p.z) < r) marca(l.x, l.z, '#8fb07a'); if (C.destino) marca(C.destino.x, C.destino.z, '#f0a13a'); g.restore();
    // quem segura, com a margem de erro
    g.save(); g.beginPath(); g.rect(0, TOPO, L, A - TOPO - PE); g.clip(); g.fillStyle = 'rgba(240,232,214,.13)'; g.strokeStyle = 'rgba(240,232,214,.4)'; g.lineWidth = 1; g.beginPath(); g.arc(cx, cy, Math.max(10, p.margem * esc), 0, 7); g.fill(); g.stroke(); const a = sim.jogador.ang, dx = Math.sin(a), dz = Math.cos(a), c1 = Math.cos(-giro), s1 = Math.sin(-giro); g.translate(cx, cy); g.rotate(Math.atan2(dx * c1 - dz * s1, -(dx * s1 + dz * c1))); g.fillStyle = '#f4ead2'; g.strokeStyle = '#14100c'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -11); g.lineTo(8, 9); g.lineTo(0, 4.5); g.lineTo(-8, 9); g.closePath(); g.fill(); g.stroke(); g.restore();
    // barra de cima
    g.fillStyle = '#0c0f10'; g.fillRect(0, 0, L, TOPO); g.fillStyle = '#e8dfc9'; fonte(15); g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText(sim.tempo.relogio, 10, 16); fonte(12, 500); const rede = C.rede.estado(); g.fillStyle = rede === 'rede' ? '#8fb07a' : rede ? '#f0a13a' : '#a49c8a'; g.textAlign = 'center'; g.fillText(t(rede === 'rede' ? 'celular.na_rede' : rede ? 'celular.rede_perto' : 'celular.sem_rede'), L / 2 + 4, 16);
    const n = C.carga, bx = L - 40; g.strokeStyle = '#c8bfa9'; g.lineWidth = 1.4; g.strokeRect(bx, 10, 25, 12); g.fillStyle = '#c8bfa9'; g.fillRect(bx + 26, 13.5, 2.5, 5); g.fillStyle = n < 0.2 ? '#e0523c' : C.carregando ? '#8fb07a' : '#e8dfc9'; g.fillRect(bx + 2, 12, Math.max(1, 21 * n), 8); if (C.carregando) { g.fillStyle = '#14191b'; g.beginPath(); g.moveTo(bx + 14, 9); g.lineTo(bx + 8, 17); g.lineTo(bx + 12, 17); g.lineTo(bx + 11, 23); g.lineTo(bx + 17, 15); g.lineTo(bx + 13, 15); g.closePath(); g.fill(); g.strokeStyle = '#e8dfc9'; g.lineWidth = 0.8; g.stroke(); }
    // rodapé: para onde, e quanto falta
    g.fillStyle = '#0c0f10'; g.fillRect(0, A - PE, L, PE); g.textAlign = 'left'; const corta = (s, max) => { if (g.measureText(s).width <= max) return s; while (s.length > 1 && g.measureText(`${s}…`).width > max) s = s.slice(0, -1); return `${s}…`; };
    if (this.novas > 0 && !C.destino) { g.fillStyle = '#f0a13a'; fonte(15); g.fillText(t(this.aviso), 10, A - PE + 19); g.fillStyle = '#c8bfa9'; fonte(13, 500); g.fillText(t('celular.leia'), 10, A - PE + 39); }
    else if (C.destino) { const m = C.falta(); g.fillStyle = '#c8bfa9'; fonte(13, 500); g.fillText(corta(C.destino.nome, L - 20), 10, A - PE + 17); g.fillStyle = '#f4ead2'; fonte(20); g.fillText(m >= 950 ? t('celular.falta_km', { n: (m / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) }) : t('celular.falta_m', { n: Math.round(m / 10) * 10 }), 10, A - PE + 39); }
    else { g.fillStyle = '#e8dfc9'; fonte(13.5); g.fillText(corta(t('celular.sem_destino'), L - 20), 10, A - PE + 19); g.fillStyle = '#c8bfa9'; fonte(13, 500); g.fillText(t('celular.tecla_mapa', { tecla: tela.entrada.nome('mapa') }), 10, A - PE + 39); }
    if (C.poupa) { g.fillStyle = 'rgba(6,8,8,.38)'; g.fillRect(0, TOPO, L, A - TOPO); }
    // vidro trincado, e a tela que falha no fim da bateria
    g.strokeStyle = 'rgba(235,240,240,.32)'; g.lineWidth = 0.8; g.beginPath(); for (const l of TRINCA) l.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); if (n < 0.06 && Math.sin(sim.segundos * 9) > 0.6) { g.fillStyle = 'rgba(6,8,8,.55)'; g.fillRect(0, 0, L, A); }
  }
}
const TRINCA = [[[190, 58], [162, 74], [141, 70], [118, 92], [96, 95]], [[162, 74], [158, 104], [134, 131]], [[141, 70], [136, 44], [122, 30]], [[190, 96], [158, 104]], [[118, 92], [112, 122], [88, 148], [84, 176]]];
