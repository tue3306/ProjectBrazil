// Contas pequenas usadas em todo lugar.
export const limitar = (v, a, b) => (v < a ? a : v > b ? b : v);
export const misturar = (a, b, t) => a + (b - a) * t;
export const degrauSuave = (a, b, v) => { const t = limitar((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const distancia = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const TAU = Math.PI * 2;
/** Menor giro, com sinal, de a até b. */
export const giro = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
/** Aproxima exponencialmente, independente do tamanho do passo. */
export const seguir = (atual, alvo, taxa, dt) => alvo + (atual - alvo) * Math.exp(-taxa * dt);
export const arredondar = (v, casas = 2) => { const f = 10 ** casas; return Math.round(v * f) / f; };
/** Ângulo do mundo: 0 olha para +z, cresce para +x. O mesmo que rotation.y do three.js. */
export const anguloPara = (dx, dz) => Math.atan2(dx, dz);
/** Número fixo de 0 a 1 para um id. O desenho (render/objetos.js) entorta e desloca as árvores com ele; a batida usa o mesmo para achar o tronco. */
export const numeroDoId = (id) => { let h = 2166136261; const s = String(id); for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };
