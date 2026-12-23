// Fogo que serve a alguém: fogueira, braseiro, fogão, vela e lampião. Gasta lenha, vira brasa, apaga na chuva e às vezes escapa.
// No objeto: aceso (bool), queima (minutos de combustível), brasa (minutos de brasa que restam).
import { fixo, frase, numero, existe } from './infra_base.js';
import { limitar } from '../core/contas.js';
import { t } from '../core/texto.js';
import { DX, DZ, TAM } from '../world/tabelas.js';
const LUZ = new Set(['vela_acesa', 'lampiao', 'tocha_fincada', 'lamparina_acesa', 'garrafa_vela']);
/** O que cada luz de chão queima: vela é cera; o resto está aqui. */
const QUEIMA = { lampiao: 'querosene', tocha_fincada: 'pano', lamparina_acesa: 'oleo' };

const LONGE = 5;
export class Chamas {
  constructor(fogo) { this.fogo = fogo; this.sim = fogo.sim; this.b = fogo.b; this.bf = fogo.bf; this.acesos = new Map(); this.tipo = {}; for (const [id, m] of Object.entries(this.sim.dados.moveis)) { const q = m.marcas || []; if (m.calor === 'gas') this.tipo[id] = 'gas'; else if (m.calor === 'alcool') this.tipo[id] = 'alcool'; else if (LUZ.has(id)) this.tipo[id] = QUEIMA[id] || 'cera'; else if (m.calor === 'lenha' || q.includes('fogo')) this.tipo[id] = 'lenha'; } }
  ligar() {
    const e = this.sim.eventos; e.em('setor:entrou', ({ setor, minutosFora }) => { for (const id of setor.ids) { const o = this.sim.mundo.objetos.get(id); if (o && this.tipo[o.tipo]) { this.olhar(o); if (minutosFora > 1 && o.aceso) this.gastar(o, minutosFora); } } }); e.em('setor:saiu', ({ setor }) => { for (const [id, o] of this.acesos) if (o.x >= setor.x0 && o.x < setor.x0 + TAM && o.z >= setor.z0 && o.z < setor.z0 + TAM) this.acesos.delete(id); });
    e.em('objeto:novo', ({ obj }) => { if (this.tipo[obj.tipo]) this.olhar(obj); }); e.em('objeto:mudou', ({ obj, campos }) => { if (('aceso' in campos || 'x' in campos) && this.tipo[obj.tipo]) { this.olhar(obj); this.sim.energia.luz.versao++; } }); e.em('objeto:saiu', ({ obj }) => { this.acesos.delete(obj.id); });
    e.em('passo', ({ ser }) => this.#esbarrao(ser)); e.em('objeto:golpe', ({ obj }) => { if (this.tipo[obj.tipo] && LUZ.has(obj.tipo) && this.estaAceso(obj)) this.tombar(obj); });
  }
  refazer() { this.acesos.clear(); for (const o of this.sim.mundo.objetos.values()) if (this.tipo[o.tipo]) this.olhar(o); }
  olhar(o) { if (this.estaAceso(o)) this.acesos.set(o.id, o); else this.acesos.delete(o.id); }
  /** Uma ou outra vela ficou acesa na casa de alguém. O resto só acende se a pessoa acender. */
  estaAceso(o) { if (o.quebrada) return false; if (o.aceso !== undefined) return !!o.aceso; return o.tipo === 'vela_acesa' && (o.id[0] === 'n' || fixo(this.sim, 'vela', o.id) < this.b.vela.acesa_no_mundo); }
  queima(o) { const c = this.tipo[o.tipo]; return numero(o.queima, c === 'cera' ? (o.id[0] === 'n' ? this.b.vela.min : this.b.vela.min * fixo(this.sim, 'cera', o.id)) : c === 'querosene' ? this.b.vela.lampiao_min * fixo(this.sim, 'pavio', o.id) * 0.5 : c === 'lenha' && o.tipo !== 'fogueira' && o.id[0] !== 'n' ? Math.max(0, fixo(this.sim, 'lenha', o.id) * 90 - 50) : 0, 0, this.b.acender.cabe_min); }
  aceso(o) { const c = this.tipo[o.tipo]; if (!c || !this.estaAceso(o)) return 0; if (c === 'gas') return this.fogo.gas.temGas(o) ? 1 : 0; const q = this.queima(o); if (c !== 'lenha') return q > 0 ? 1 : 0; return q > 0 ? limitar(0.45 + q / 90, 0.45, 1) : numero(o.brasa, 0) > 0 ? 0.3 : 0; }
  // ---- acender, alimentar e apagar -------------------------------------------------------------------------------
  /** Por que não dá para acender, ou null. */
  impede(o) {
    const c = this.tipo[o.tipo], s = this.sim; if (!c) return t('infra.motivo.nao_serve'); if (this.aceso(o) > 0.35) return t('infra.motivo.ja_aceso'); if (o.quebrada) return t('motivo.quebrada'); if (c === 'gas') return this.fogo.gas.impede(o); if (this.queima(o) <= 0) return t(c === 'cera' ? 'infra.motivo.vela_acabou' : c === 'querosene' ? 'infra.motivo.sem_querosene' : c === 'alcool' ? 'infra.motivo.sem_alcool' : c === 'oleo' ? 'lume.motivo.sem_oleo' : c === 'pano' ? 'itens.motivo.acabou' : 'infra.motivo.sem_lenha'); if (s.agua.nivel(o.x, o.z, o.k) > 0.05) return t('infra.motivo.alagado'); return null;
  }
  /** Chance de a chama pegar com um fósforo só: lenha molhada, vento e chuva atrapalham; papel e álcool ajudam. */
  chance(o) { const s = this.sim, a = this.b.acender, c = this.tipo[o.tipo]; if (c !== 'lenha') return a.chance; const f = s.clima.agora(o.x, o.z), solto = !s.mundo.coberto(o.x, o.z, o.k); return limitar(a.chance - numero(o.umida, 0, 0, 1) * 0.75 - (solto ? f.chuva * 1.4 + Math.max(0, f.vento.forca - 0.5) * 0.6 : 0) + (o.papel ? 0.25 : -0.12) + s.habilidades.nivel('cozinha') * 0.01, 0.04, 0.98); }
  acender(o) { const c = this.tipo[o.tipo], campos = { aceso: true }; if (c !== 'gas') campos.queima = this.queima(o); if (c === 'lenha') campos.brasa = numero(o.brasa, 0); if (o.papel) campos.papel = false; this.sim.mundo.mudar(o, campos); const sala = this.sim.mundo.comodo(o.x, o.z, o.k); if (sala) this.fogo.gas.faisca(sala, 'chama'); return true; }
  apagar(o, molhado) { this.sim.mundo.mudar(o, { aceso: false, queima: this.queima(o), brasa: 0, ...(molhado && this.tipo[o.tipo] === 'lenha' ? { umida: 0.8 } : {}) }); }
  /** { motivo } | { nome, segundos, fim } | null: combustível que esta coisa aceita. */
  recebe(o, i) {
    const c = this.tipo[o.tipo]; if (!c || c === 'gas' || c === 'pano') return null; const s = this.sim, d = s.dados.itens[i.tipo], e = d?.etiquetas; if (!e) return null; const cheio = this.queima(o), cabe = c === 'lenha' ? this.b.acender.cabe_min : this.b.vela.lampiao_min; let min = 0;
    let usa = 1; if (c === 'oleo') { if (!e.includes('gordura') && !e.includes('combustivel_luz')) return { motivo: t('lume.motivo.sem_oleo') }; min = 240; if (e.includes('gordura')) usa = Math.min(0.2, i.qtd ?? 1); } else if (c === 'querosene') { if (!e.includes('combustivel_luz')) return { motivo: t('infra.motivo.quer_querosene') }; min = this.b.vela.lampiao_min / 2; } else if (c === 'alcool') { if (!e.includes('combustivel_l') && i.tipo !== 'alcool_70') return { motivo: t('infra.motivo.quer_alcool') }; min = i.tipo === 'alcool_70' ? 6 : 90; } else if (c === 'cera') { if (!e.includes('cera')) return null; min = numero(i.usos, d.usos || 60); }
    else { min = d.queima_min || (e.includes('madeira') || d.material === 'madeira' ? limitar(d.peso_kg * 30, 8, 60) : e.includes('pano') || d.material === 'tecido' ? 6 : 0); if (!min) return { motivo: t('infra.motivo.nao_queima') }; } if (cheio >= cabe - 1) return { motivo: t('infra.motivo.fogo_cheio') };
    return { nome: c === 'lenha' ? 'infra.acao.por_lenha' : 'infra.acao.abastecer', segundos: c === 'lenha' ? 1.2 : 3, fim: () => {
      const agora = this.queima(o), umid = numero(i.umid, 0, 0, 1), novo = Math.min(cabe, agora + min * (1 - umid * 0.35)), campos = { queima: novo }; if (c === 'lenha') { campos.umida = novo > 0 ? limitar((numero(o.umida, 0) * agora + umid * min) / (agora + min), 0, 1) : 0; if (min <= 6) campos.papel = true; } s.itens.gastar(i, usa); s.mundo.mudar(o, campos); if (this.aceso(o) > 0 && umid > 0.5) { frase(s, 'infra.fogueira.lenha_molhada'); const sala = s.mundo.comodo(o.x, o.z, o.k); if (sala) s.ambiente.soltarFumaca(sala, 0.12, 0.02); } if (this.aceso(o) > 0 && e.includes('inflamavel')) this.fogo.acender(o.x, o.z, o.k, 0.5, 'gasolina');
    } };
  }
  // ---- o tempo ---------------------------------------------------------------------------------------------------
  /** Gasta min minutos de uma vez (a volta de longe). */
  gastar(o, min) { const c = this.tipo[o.tipo]; if (c === 'gas') return this.fogo.gas.gastar(o, min); let q = this.queima(o), brasa = numero(o.brasa, 0); const usa = Math.min(q, min); q -= usa; if (c === 'lenha') brasa = Math.min(this.b.acender.brasa_min, brasa + usa * 0.4); if (q <= 0) brasa = Math.max(0, brasa - (min - usa)); const vive = q > 0 || (c === 'lenha' && brasa > 0); const campos = { queima: q }; if (o.aceso !== vive) campos.aceso = vive; if (c === 'lenha') campos.brasa = brasa; this.sim.mundo.mudar(o, campos); return vive; }
  minuto(m) {
    const s = this.sim, b = this.b, sorte = this.fogo.sorte; for (const o of [...this.acesos.values()]) {
      if (!existe(s, o)) { this.acesos.delete(o.id); continue; } const c = this.tipo[o.tipo], j = s.jogador, perto = Math.hypot(o.x - j.x, o.z - j.z) < 12 && o.k === j.k, passo = perto || c !== 'cera' ? 1 : LONGE; if (passo > 1 && m % LONGE) continue; /* vela de longe gasta de cinco em cinco minutos */ const forca = this.aceso(o); if (!forca) { this.apagar(o); if (perto) frase(s, c === 'cera' ? 'infra.vela.acabou' : c === 'gas' ? 'infra.gas.acabou' : LUZ.has(o.tipo) ? 'lume.chao.acabou' : 'infra.fogueira.apagou', null, 'medo'); continue; }
      const f = s.clima.agora(o.x, o.z), solto = !s.mundo.coberto(o.x, o.z, o.k), sala = s.mundo.comodo(o.x, o.z, o.k), abrigo = s.dados['balance/lume'].luz_de_chao.tipos[o.tipo]; const B = s.dados['balance/lume'].fogueira; if (solto && c === 'lenha' && f.chuva > 0) { /* a lenha molha aos poucos: garoa o fogo aguenta, chuva faz fumaça e depois apaga, temporal apaga logo */ const antes = numero(o.umida, 0), u = Math.min(1, antes + f.chuva * B.chuva_molha); s.mundo.mudar(o, { umida: u }); if (perto && antes < 0.1 && u >= 0.1 && f.chuva * B.chuva_molha > 0.03) frase(s, 'lume.fogo.chovendo', null, 'medo'); } if (solto && (c === 'lenha' ? numero(o.umida, 0) >= B.encharca : f.chuva > 0.08 && sorte.chance(f.chuva * b.acender.chuva_apaga * 4 * (abrigo?.chuva ?? 1)))) { this.apagar(o, true); if (perto) frase(s, 'infra.fogueira.chuva', null, 'medo'); continue; } if (s.agua.nivel(o.x, o.z, o.k) > 0.08) { this.apagar(o, true); continue; }
      const vento = sala ? s.clima.ventoEm(o.x, o.z, o.k) : f.vento.forca; if (LUZ.has(o.tipo) && o.tipo !== 'lampiao' && vento > 0.35 && sorte.chance(b.vela.tomba_vento_min * vento * 4 * (abrigo?.vento ?? 1))) { this.apagar(o); if (perto) frase(s, 'infra.vela.vento', null, 'medo'); continue; } if (c === 'gas' && vento > 0.5 && sorte.chance(this.fogo.gas.b.apaga_vento * vento)) { this.fogo.gas.soprou(o); continue; }
      if (c === 'gas') this.fogo.gas.gastar(o, 1); else if (!this.gastar(o, passo)) { if (perto) frase(s, c === 'cera' ? 'infra.vela.acabou' : LUZ.has(o.tipo) ? 'lume.chao.acabou' : 'infra.fogueira.apagou', null, 'medo'); if (o.tipo === 'tocha_fincada') { s.mundo.tirar(o); continue; } if (o.tipo === 'fogueira' && this.queima(o) <= 0) s.mundo.mudar(o, { cinza: true }); continue; }
      const solta = this.bf.chama[o.tipo]; if (sala && solta) s.ambiente.ar.soltar(sala, solta[0] * passo * forca * (1 + numero(o.umida, 0) * 2), solta[1] * passo * forca); if (o.umida > 0) s.mundo.mudar(o, { umida: Math.max(0, o.umida - 0.03) }); if (perto && sala && c === 'lenha' && s.ambiente.ar.de(sala).co > 0.25 && m % 30 === 0 && !j.dormindo) frase(s, 'infra.fogueira.fechado', null, 'corpo');
      const escapa = (b.escapa_min[o.tipo] || 0) * this.fogo.opcao; if (escapa && sorte.chance(escapa * passo * forca * (1 + vento * 3))) this.#escapar(o, f, sorte);
    }
  }
  /** Uma brasa salta para a célula do lado, se houver o que queimar. */
  #escapar(o, f, sorte) { const l = sorte.inteiro(0, 3), x = o.x + DX[l], z = o.z + DZ[l], m = this.sim.mundo, k = m.camadaPerto(x, z, m.altura(o.x, o.z, o.k)); if (k !== o.k || m.parede(o.x, o.z, o.k, l)) return; const p = this.fogo.combustivel(x, z, k).pega; if (p > 0 && sorte.chance(p * this.fogo.seco(x, z, k) * 1.5)) this.fogo.acender(x, z, k, 0.2, LUZ.has(o.tipo) ? 'vela' : 'brasa'); }
  /** Corpo que passa correndo (ou se arrastando) leva a vela junto. */
  #esbarrao(ser) { if (!this.acesos.size || !ser) return; const x = Math.floor(ser.x), z = Math.floor(ser.z); for (const o of this.sim.mundo.objetosEm(x, z, ser.k)) { if (!LUZ.has(o.tipo) || o.tipo === 'tocha_fincada' || !this.estaAceso(o)) continue; const cuidado = ser === this.sim.jogador ? (ser.andar === 'correr' ? 1 : ser.querer?.agachar ? 0.1 : 0.35) : 1; if (this.fogo.sorte.chance(this.b.vela.tomba_passo * cuidado)) this.tombar(o); } }
  tombar(o) { const s = this.sim, { x, z, k } = o; s.mundo.mudar(o, { aceso: false, queima: this.queima(o) * 0.8, tombada: true }); const f = this.fogo.opcao > 0 && this.fogo.sorte.chance(0.6 * this.fogo.seco(x, z, k) + 0.15) ? this.fogo.acender(x, z, k, 0.25, 'vela') : null; if (Math.hypot(x - s.jogador.x, z - s.jogador.z) < 10) frase(s, f ? 'infra.vela.pegou' : 'infra.vela.tombou', null, 'medo'); }
  ehLuz(o) { return LUZ.has(o.tipo); }
  ehLenha(o) { return this.tipo[o.tipo] === 'lenha'; }
}
