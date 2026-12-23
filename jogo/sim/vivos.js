// Os acontecimentos vivos novos, por família, e a única opção de menu que todos usam. Ritmo e condições em data/eventos.json; peças em data/vivos.json.
import { t } from '../core/texto.js';
import { CASA_FOGO } from './cenarios_incendio.js';
import { SOM } from './vivos_som.js';
import { ESTRANHO } from './vivos_estranho.js';
import { BICHO } from './vivos_bicho.js';
import { CARAMELO, DEPOIS_CARAMELO, primeiroCaramelo } from './vivos_caramelo.js';
import { APURO, DEPOIS_APURO } from './vivos_gente.js';
import { ESTRADA } from './vivos_estrada.js';
import { CEU_VIVO } from './vivos_ceu.js';
import { E } from './vivos_base.js';

export const VIVOS = { casa_fogo: CASA_FOGO, ...SOM, ...ESTRANHO, ...BICHO, ...CARAMELO, ...APURO, ...ESTRADA, ...CEU_VIVO };
export const DEPOIS_VIVOS = { ...DEPOIS_CARAMELO, ...DEPOIS_APURO };
const doEvento = (a, q) => (q.tipo === 'ser' ? a.gente?.includes(q.ser.id) || a.bichos?.includes(q.ser.id) : q.tipo === 'objeto' ? a.objs?.includes(q.obj.id) : q.tipo === 'veiculo' ? a.v === q.veiculo.id : false);
const onde = (q) => (q.tipo === 'ser' ? q.ser : q.tipo === 'objeto' ? { x: q.obj.x + 0.5, z: q.obj.z + 0.5 } : q.veiculo);

export function ligarVivos(h) {
  primeiroCaramelo(h);
  const { sim } = h, lista = (a, q) => (VIVOS[a.tipo]?.opcoes && doEvento(a, q) ? VIVOS[a.tipo].opcoes(h, a, q) || [] : []);
  sim.comandos.registrar('AgirNoEvento', {
    validar: (_, { evento, modo, alvo }) => { const a = h.ativos.find((q) => q.id === evento), j = sim.jogador; if (!a || !alvo || !j.vivo || j.dormindo || j.agarrado) return t('historia.motivo.agora_nao'); const o = lista(a, alvo).find((q) => q.modo === modo); if (!o) return t('historia.motivo.agora_nao'); if (o.motivo) return o.motivo; const c = onde(alvo); if (Math.hypot(c.x - j.x, c.z - j.z) > (o.alcance ?? (alvo.tipo === 'veiculo' ? 5 : 3.2))) return t('motivo.longe'); return sim.acoes.atual ? t('motivo.ocupado') : null; },
    executar: (_, { evento, modo, alvo }) => { const a = h.ativos.find((q) => q.id === evento), o = lista(a, alvo).find((q) => q.modo === modo), f = VIVOS[a.tipo], faz = () => { if (h.ativos.includes(a)) f.agir(h, a, modo, alvo); }; if (!o.segundos) return void faz(); const c = onde(alvo); return sim.acoes.comecar({ nome: t(`${E}.fazendo.${o.fazendo || modo}`), segundos: o.segundos, pose: o.pose || 'mexer', alvo: { x: c.x, z: c.z }, ...(o.som ? { som: o.som } : {}), aoFim: faz }); },
  });
  sim.interacoes.registrar((_, q) => { if (q.tipo !== 'ser' && q.tipo !== 'objeto' && q.tipo !== 'veiculo') return null; let l = null; for (const a of h.ativos) { const m = lista(a, q); for (let i = 0; i < m.length; i++) (l ??= []).push({ texto: t(`${E}.op.${m[i].texto || m[i].modo}`, m[i].valores), comando: 'AgirNoEvento', args: { evento: a.id, modo: m[i].modo, alvo: q }, motivo: m[i].motivo || undefined, prioridade: (m[i].prioridade ?? 34) - i }); } return l; });
}
/** O que há no céu agora (balão, sinalizador), para desenhar e clarear. */
export const noAr = (h) => { const l = []; for (const a of h.ativos) if (a.ar) l.push(a.ar); return l; };
