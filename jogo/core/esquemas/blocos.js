// Esquema de data/blocos.json: região e relevo de cada bloco de 32 m. Gerado por tools/blocos.js a partir dos mapas técnicos.
import { ALTURA_MAPA } from '../../world/tabelas.js';
export default { forma: 'objeto', campos: { regiao: 'lista:texto', relevo: 'lista:texto', regiao_1: 'lista:texto?', relevo_1: 'lista:texto?' }, extra(d, tudo, erro) {
  for (const [campo, n] of [['regiao', ALTURA_MAPA / 32], ['relevo', ALTURA_MAPA / 32], ['regiao_1', ALTURA_MAPA / 32], ['relevo_1', ALTURA_MAPA / 32]]) { const l = d[campo]; if (!Array.isArray(l)) continue; if (l.length !== n) erro(campo, `precisa de ${n} linhas, tem ${l.length}`); const i = l.findIndex((s) => typeof s !== 'string' || !/^[0-9a-z]{192}$/.test(s)); if (i >= 0) erro(`${campo} › linha ${i}`, 'precisa de 192 caracteres de 0 a z'); }
  if (Array.isArray(d.regiao) && d.regiao.some((s) => /[i-z]/.test(s))) erro('regiao', 'índice de região vai de 0 a h (17)');
} };
