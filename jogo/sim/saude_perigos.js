// Perigos do dia a dia: queda, caco no chão, fogo, fumaça, bolha de andar e de cavar, bicho no mato, no entulho e dentro do sapato, e a cicatriz que dói antes da chuva.
import { limitar } from '../core/contas.js';
import { PISO } from '../world/tabelas.js';
import { t } from '../core/texto.js';
import { frase } from './saude_texto.js';

const BICHOS = { jararaca: 'cobra', cobra: 'cobra', escorpiao: 'escorpiao', aranha: 'aranha' };
const CHUVA = /chuv|garoa|tempest|temporal|toró|toro|pancada/i;

export class Perigos {
  constructor(saude) { this.saude = saude; this.sim = saude.sim; this.atrito = 0; this.maos = 0; this.fogoS = 0; this.meio = 0; this.fogoPerto = false; }
  get B() { return this.saude.B; }
  get r() { return this.saude.sorteio; }
  ligar() {
    const { eventos, comandos, interacoes } = this.sim;
    eventos.em('jogador:caiu', ({ altura, rolou }) => this.queda(this.sim.jogador, altura, rolou));
    eventos.em('passo', ({ ser }) => { if (ser === this.sim.jogador) this.#pisada(ser); });
    eventos.em('golpe', ({ de }) => { if (de && de === this.sim.jogador) this.aoGolpear(); });
    eventos.em('acao:fim', ({ acao }) => this.#calo(acao));
    eventos.em('comando:feito', ({ nome, args }) => { if (nome === 'Vestir' && args.item) this.calcar(args.item); else if (nome === 'Passar') this.#cacoDaJanela(args.lado); });
    comandos.registrar('BaterSapato', { validar: (s, { item }) => (!item || s.dados.itens[item.tipo]?.veste !== 'pes' ? t('saude.motivo.falta_item') : Object.values(s.jogador.vestindo).includes(item) ? t('saude.motivo.tire_antes') : null), executar: (s, { item }) => { s.acoes.comecar({ nome: t('saude.acao.sapato'), segundos: this.B.tratar.segundos.sapato, som: { tipo: 'agachado', cada: 1 }, aoFim: () => this.bater(item) }); } });
    interacoes.registrar((s, a) => (a.tipo === 'item' && s.dados.itens[a.item.tipo]?.veste === 'pes' && !Object.values(s.jogador.vestindo).includes(a.item) ? [{ texto: t('saude.acao.sapato'), comando: 'BaterSapato', args: { item: a.item }, prioridade: 4 }] : null));
  }
  // ---- queda ----------------------------------------------------------------------------------------------------
  queda(ser, altura, rolou = false) {
    const Q = this.B.queda, r = this.r; if (!(altura > Q.comeca) || !ser.vivo) return; const m = altura - Q.comeca, g = limitar(m * Q.por_metro * (1 + this.saude.efeito('queda', ser)) * (ser.querer?.agachar ? Q.agachado : 1) * (rolou ? Q.rolando : 1), 0.05, 1); if (rolou && r.chance(Q.rola_ileso)) return; const pe = r.chance(0.5) ? 'e' : 'd';
    if (altura > Q.mortal) { this.saude.ferir(ser, { parte: 'cabeca', tipo: 'contusao', gravidade: 1, origem: 'queda' }); if (ser.vivo) this.saude.matar(ser, t('saude.morte.queda')); return; }
    this.saude.ferir(ser, { parte: `${r.chance(0.5) ? 'pe' : 'perna'}_${pe}`, tipo: g > 0.22 && r.chance(Q.fratura + g * 0.6) ? 'fratura' : r.chance(Q.entorse) ? 'entorse' : 'contusao', gravidade: limitar(g * 1.25, 0.12, 1), origem: 'queda' });
    if (g > 0.2 && ser.vivo) this.saude.ferir(ser, { parte: r.um(['torax', 'braco_e', 'braco_d', 'mao_e', 'mao_d', 'abdome']), tipo: 'contusao', gravidade: g * 0.8, origem: 'queda' }); if (g > 0.55 && ser.vivo) this.saude.ferir(ser, { parte: r.chance(0.4) ? 'cabeca' : `coxa_${pe}`, tipo: 'contusao', gravidade: g * 0.75, origem: 'queda' });
  }
  // ---- chão -----------------------------------------------------------------------------------------------------
  #pisada(j) {
    const c = this.saude.cache(j), corre = j.andar === 'correr', C = this.B.chao; if (corre) c.corre++; else c.anda++; const { mundo, dados } = this.sim; const sapato = j.vestindo.pes || null; const P = this.B.peconha;
    // Bolha: calçado ruim, pé molhado e peso nas costas.
    const kg = this.sim.itens.peso(); this.atrito += (C.atrito[sapato ? (C.atrito[sapato.tipo] !== undefined ? sapato.tipo : 'outro') : 'nenhum']) * (1 + (Math.max(sapato?.umid || 0, j.saude?.umid?.pe_e || 0) > 0.4 ? C.molhado - 1 : 0)) * (1 + Math.max(0, kg.kg / Math.max(1, kg.max) - 0.5) * C.carga) * (corre ? 1.6 : 1);
    if (this.atrito > C.bolha_passos) { this.atrito = C.bolha_passos * 0.35; this.saude.ferir(j, { parte: 'pe', tipo: 'bolha', gravidade: this.r.entre(0.25, 0.6), origem: 'caminhada', calado: true }); }
    // Caco de vidro.
    for (const o of mundo.objetosEm(Math.floor(j.x), Math.floor(j.z), j.k)) { if (o.varrido || !dados.moveis[o.tipo]?.marcas?.includes('cacos') || o.tipo === 'cacos_muro') continue; const prot = this.saude.protecao(j, 'pe_e'); if (!this.r.chance(C.caco_passo * (corre ? C.caco_correndo : 1) * (sapato ? Math.max(0.04, 1 - prot * 2.6) : C.descalco) * (j.querer.agachar ? 0.6 : 1))) continue; const fica = this.r.chance(C.caco_fica); this.saude.ferir(j, { parte: 'pe', tipo: fica ? 'corpo_estranho' : 'corte', gravidade: this.r.entre(0.18, 0.5), sujo: 0.5, origem: 'caco' }); break; }
    // Cobra no mato, escorpião no entulho.
    const piso = mundo.piso(j.x, j.z, j.k); let bicho = null, p = 0; if (piso === PISO.mato_alto || (piso === PISO.grama && corre)) { bicho = 'cobra'; p = P.mato_passo * (piso === PISO.mato_alto ? 1 : 0.15); } else if (piso === PISO.entulho) { bicho = this.r.chance(0.7) ? 'escorpiao' : 'aranha'; p = P.entulho_passo; }
    if (!bicho) return; const h = this.sim.tempo.hora; if (h > 17.5 || h < 6) p *= P.noite; if (this.sim.clima.agora(j.x, j.z).temp < 14) p *= 0.3; if (this.r.chance(p)) this.picar(j, bicho, `${this.r.chance(0.6) ? 'perna' : 'pe'}_${this.r.chance(0.5) ? 'e' : 'd'}`);
  }
  #calo(a) { if (a.pose !== 'cavar' && a.pose !== 'pregar' && a.som?.tipo !== 'serrote') return; const luva = this.sim.jogador.vestindo.maos; if (luva) return; this.maos += a.segundos; if (this.maos < this.B.chao.mao_segundos) return; this.maos = 0; this.saude.ferir(this.sim.jogador, { parte: 'mao', tipo: 'bolha', gravidade: this.r.entre(0.25, 0.55), origem: 'trabalho', calado: true }); }
  #cacoDaJanela(lado) { const d = this.sim.portas.destino(lado), o = d?.janela; if (!o || !o.quebrada || o.limpa || o.varrido) return; const j = this.sim.jogador; if (!this.r.chance(this.B.chao.vidro_janela * (j.vestindo.maos ? 0.35 : 1))) return; this.saude.ferir(j, { parte: this.r.um(['mao', 'mao', 'coxa', 'braco']), tipo: 'corte', gravidade: this.r.entre(0.15, 0.45), sujo: 0.35, origem: 'janela', calado: true }); }
  // ---- bicho peçonhento -------------------------------------------------------------------------------------------
  /** bicho: 'cobra' | 'escorpiao' | 'aranha' ou o id do animal. Devolve o ferimento, ou null se a roupa segurou. */
  picar(ser, bicho, parte) {
    const b = BICHOS[bicho]; const D = this.B.peconha.bichos[b]; if (!D || !ser?.vivo) return null; const s = this.saude, r = this.r; parte = s.sortearParte({ parte: parte || (r.chance(0.5) ? 'perna' : 'pe') }, 'perfuracao'); const prot = limitar(s.protecao(ser, parte) * D.roupa, 0, 0.96); const eu = s.ehJogador(ser);
    if (r.chance(prot)) { if (eu) s.dizer('bote', t(`saude.bicho.${b}.segurou`), 'medo', 2); this.sim.mente.abalar?.({ panico: 0.3, motivo: 'saude.causa.bicho' }, ser); return null; }
    const f = s.ferir(ser, { parte, tipo: 'perfuracao', gravidade: this.B.peconha.gravidade * r.entre(0.8, 1.4) / Math.max(0.3, 1 - prot * 0.5), sujo: 0.3, origem: b, bicho: b }) || null; if (eu) s.dizer('picada', frase(`saude.bicho.${b}.picou`, this.sim.tempo.dia, { em: t(`saude.em.${parte}`) }), 'medo', 1);
    if (b === 'cobra' && r.chance(this.B.peconha.seca_sem_choque)) return f; s.adoecer(D.doenca, r.entre(...D.dose), ser); if (s.efeito('alergia_picada', ser) > 0 && r.chance(this.B.peconha.alergico)) s.adoecer('alergia', r.entre(0.7, 1), ser); s.recalcular(ser); return f;
  }
  /** Sapato que ficou no chão tem morador. Guardar no corpo não conta; bater antes de calçar resolve. */
  #morador(item) { const P = this.B.peconha, agora = this.sim.tempo.minutos; if (item.fora === undefined || agora - item.fora < P.horas_fora * 60) return null; const x = this.sim.jogador; const noites = Math.min(3, (agora - item.fora) / 1440 + 0.5); const p = P.sapato * noites * (this.sim.clima.umidadeEm(x.x, x.z, x.k) > 0.65 ? P.sapato_molhado : 1); return this.r.chance(p) ? this.r.porPeso({ aranha: 4, escorpiao: 5, sapo: 2, barata: 6 }) : null; }
  calcar(item) { if (this.sim.dados.itens[item.tipo]?.veste !== 'pes') return; const m = this.#morador(item); delete item.fora; if (!m) return; const j = this.sim.jogador; if (m === 'aranha' || m === 'escorpiao') this.picar(j, m, `pe_${this.r.chance(0.5) ? 'e' : 'd'}`); else { this.saude.dizer('sapato', t(`saude.sapato.${m}`), 'corpo', 1); this.sim.mente.abalar?.({ panico: 0.12, motivo: 'saude.causa.bicho' }, j); } }
  bater(item) { const m = this.#morador(item); item.fora = this.sim.tempo.minutos; this.saude.dizer('sapato', frase(m ? `saude.sapato.caiu.${m}` : 'saude.sapato.nada', this.sim.tempo.dia * 7 + Math.floor(this.sim.tempo.hora)), m ? 'medo' : 'corpo', 0); }
  // ---- fogo e fumaça ------------------------------------------------------------------------------------------------
  passo(dt) {
    this.meio += dt; if (this.meio >= 0.25) { this.meio = 0; const j = this.sim.jogador; this.fogoPerto = false; if (j.vivo) { const l = this.sim.fogo.focos, x = Math.floor(j.x), z = Math.floor(j.z); for (let i = 0; i < l.length; i++) if (l[i].x === x && l[i].z === z && l[i].k === j.k && (l[i].forca ?? 0.5) > 0.25) { this.fogoPerto = true; break; } } }
    if (!this.fogoPerto) { if (this.fogoS > 0) this.fogoS -= dt; return; } this.fogoS += dt; if (this.fogoS < this.B.chao.fogo_s) return; this.fogoS = 0; this.saude.ferir(this.sim.jogador, { parte: this.r.um(['perna', 'coxa', 'pe', 'mao', 'braco']), tipo: 'queimadura', gravidade: this.B.chao.fogo_grav * this.r.entre(0.7, 1.6), origem: 'fogo' });
  }
  minuto(m) {
    const { sim } = this, C = this.B.chao; for (const ser of this.saude.gente()) {
      if (ser.vivo === false || !ser.saude?.f) continue; const s = ser.saude, f = sim.fogo.fumaca(ser.x, ser.z, ser.k); if (f > C.fumaca_acima) { s.fumaca = Math.min(1.2, (s.fumaca || 0) + f * C.fumaca_min * (1 - this.saude.doencas.filtro(ser) * 0.6) * (ser.querer?.agachar ? 0.5 : 1)); if (this.saude.ehJogador(ser)) this.saude.dizer('fumaca', frase('saude.fumaca', sim.tempo.dia), 'medo', 12); if (s.fumaca > 1 && this.r.chance(0.3)) { if (ser.desmaiado) this.saude.matar(ser, t('saude.morte.fumaca')); else this.saude.desmaiar(ser, this.r.entre(4, 9), 'fumaca'); } } else if (s.fumaca > 0) s.fumaca = Math.max(0, s.fumaca - 0.012);
    }
    this.#maoFraca(); if (m % 30 === 0) this.#cicatriz(); if (m % 60 === 0) this.#sapatosParados();
  }
  // ---- mão que solta ------------------------------------------------------------------------------------------------
  /** Força que sobra naquela mão, 0..1. */
  firmeza(lado, ser = this.sim.jogador) { const s = ser.saude; if (!s?.f) return 1; let pior = 0; const M = this.B.mao; for (const f of s.f) if (f.est !== 'cicatriz' && f.parte === `mao_${lado}`) pior = Math.max(pior, f.agora * (f.cura || f.imob ? M.coberta : 1) * (f.tipo === 'fratura' ? 1.6 : 1)); return 1 - Math.min(1, pior); }
  #maoFraca() { const j = this.sim.jogador; if (!j.vivo || !j.maos || j.dormindo) return; for (const [mao, lado] of MAOS) { const item = j.maos[mao]; if (!item) continue; const falta = 1 - this.firmeza(lado); if (falta > this.B.mao.solta_acima && this.r.chance(this.B.mao.solta_min * falta * (1 + (this.sim.dados.itens[item.tipo]?.peso_kg || 0.3)))) this.solta(mao); } }
  aoGolpear() { const j = this.sim.jogador; if (!j.maos?.dir) return; const falta = 1 - this.firmeza('d'); if (falta > this.B.mao.solta_acima && this.r.chance(this.B.mao.solta_golpe * falta)) this.solta('dir'); }
  solta(mao) { const item = this.sim.jogador.maos[mao]; if (!item) return; const nome = t(this.sim.dados.itens[item.tipo].nome).toLowerCase(); if (this.saude.soltarDaMao(mao)) { this.saude.dizer('soltou', frase('saude.soltou', item.id, { item: nome }), 'corpo', 0); this.sim.som.emitir({ tipo: 'golpe', x: this.sim.jogador.x, z: this.sim.jogador.z, k: this.sim.jogador.k, fonte: this.sim.jogador, alcance: 5 }); } }
  // ---- cicatriz que avisa a chuva ---------------------------------------------------------------------------------------
  #cicatriz() {
    const j = this.sim.jogador; if (!j.vivo) return; const s = this.saude.de(j), C = this.B.cicatriz; const marcas = s.f.filter((f) => f.est === 'cicatriz' && (f.torta || f.grav >= 0.45)); if (!marcas.length) { this.umi = this.sim.clima.umidadeEm(j.x, j.z, j.k); return; } const agora = this.sim.clima.agora(j.x, j.z); const um = this.sim.clima.umidadeEm(j.x, j.z, j.k); const salto = this.umi !== undefined && um >= C.umida && um - this.umi >= C.salto; this.umi = this.umi === undefined ? um : this.umi + (um - this.umi) * C.memoria; const vem = salto || this.vemChuva(j); const frio = agora.temp < C.frio; const seco = !(agora.chuva > 0.05);
    let mudou = false; for (const f of marcas) { const doi = (vem && seco && (f.doi || this.r.chance(C.acerta))) || frio || (f.doi ? this.r.chance(0.35) : this.r.chance(C.engana / 2)); if (!!f.doi !== !!doi) { if (doi) f.doi = 1; else delete f.doi; mudou = true; if (doi && seco) this.saude.dizer('cicatriz', frase(frio && !vem ? 'saude.cicatriz.frio' : 'saude.cicatriz.chuva', f.id + this.sim.tempo.dia, { em: t(`saude.em.${f.parte}`), do: t(`saude.do.${f.parte}`) }), 'corpo', C.descanso_h * 60); } } if (mudou) this.saude.recalcular(j);
  }
  /** O tempo vira nas próximas horas? Lê a previsão da equipe do clima, seja qual for o formato do estado. */
  vemChuva(j) { const h = this.B.cicatriz.chuva_h; const l = this.sim.clima.previsao(j.x, j.z) || []; for (const p of l) { const quando = p.em ?? p.horas ?? p.emHoras ?? 0; if (quando <= h && (CHUVA.test(String(p.estado ?? '')) || p.chuva > 0.3)) return true; } return false; }
  /** Marca desde quando cada sapato está fora do pé. */
  #sapatosParados() { const agora = this.sim.tempo.minutos; const { jogador: j, dados } = this.sim; for (const { item } of this.sim.itens.porPerto((i) => dados.itens[i.tipo]?.veste === 'pes')) if (item.fora === undefined && !Object.values(j.vestindo).includes(item)) item.fora = agora; }
  salvar() { return { atrito: this.atrito, maos: this.maos, umi: this.umi ?? null }; }
  carregar(d) { this.atrito = limitar(Number(d.atrito) || 0, 0, 1e5); this.maos = limitar(Number(d.maos) || 0, 0, 1e4); this.umi = Number.isFinite(d.umi) ? limitar(d.umi, 0, 1) : undefined; }
}
const MAOS = [['dir', 'd'], ['esq', 'e']];
