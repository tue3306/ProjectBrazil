// A história da pessoa: ouve o que acontece com ela, liga uma causa na outra e explica a morte. Também guarda os marcos, os números, o epitáfio e quem veio antes.
//
// PARA QUEM USA DE FORA
//   registrar(texto, peso 0..1, dados?)   fato na linha do tempo. dados.elo = id em pessoa.elo.<id> faz o fato entrar na frase da morte.
//   linha()       [{ minuto, dia, hora 'HH:MM', texto, peso, tipo }] do mais velho para o mais novo.
//   caderno()     notas, lidos, pistas, receitas e a lembrança, do mais novo para o mais velho.
//   numeros()     { dias, noites, mortos, pessoas, ajudou, quem: [nomes], metros, feridas, tiros }
//   fim           depois de jogador:morreu: { nome, chamado, profissao, idade, dia, relogio, causa, resumo, primeiro, elos: [texto], linha, numeros, epitafio, voltar: bool }. Antes disso, null.
//   voltar()      morte não permanente: a mesma pessoa acorda horas depois, sem nada. Use quando fim.voltar for true.
//   anteriores    quem jogou antes neste mundo: [{ i, nome, dias, causa, epitafio, x, z, k, lido }]
// Comandos: LerCadernoDe {obj|item}, FecharOlhos {obj}. Eventos daqui: marco { id, texto }, herdou { de }.
import { Sistema } from './sistema.js';
import { limitar } from '../core/contas.js';
import { mistura } from '../core/sementes.js';
import { t, frases, temTexto } from '../core/texto.js';
import { chamado, nomeDaProfissao } from './pessoa.js';
import { daCasa } from './vida.js';
import { acharCasa } from '../world/inicio.js';

/** Janela de cada elo (balance cronica.janela_h) e o peso dele na explicação. momento = os últimos minutos. */
const ELOS = {
  fome: ['corpo', 0.5], sede: ['corpo', 0.6], frio: ['corpo', 0.5], calor: ['corpo', 0.5], sono_ruim: ['sono', 0.45], sem_dormir: ['sono', 0.6], doente: ['corpo', 0.55], ferida: ['ferida', 0.4], ferida_suja: ['ferida', 0.6], mordida: ['ferida', 1], sangrou: ['momento', 0.8], queda: ['momento', 0.85], cansou: ['momento', 0.62], correu: ['momento', 0.5],
  barulho: ['momento', 0.6], barulho_vidro: ['momento', 0.75], barulho_tiro: ['momento', 0.75], barulho_alarme: ['momento', 0.8], barulho_motor: ['momento', 0.6], escorregou: ['momento', 0.75], tropecou: ['momento', 0.75], ombro: ['momento', 0.5], chuva: ['momento', 0.4], escuro: ['momento', 0.35], cercada: ['momento', 0.95], agarrada: ['momento', 0.85], sem_saida: ['momento', 0.7], sozinha: ['momento', 0.1], panico: ['momento', 0.5], fogo: ['momento', 0.8], agua_ruim: ['corpo', 0.75], enxurrada: ['corpo', 0.6], comida_ruim: ['corpo', 0.6], fumaca: ['momento', 0.8], bicho: ['corpo', 0.85], desabou: ['momento', 0.95], brigou: ['momento', 0.8], sem_forca: ['momento', 0.4], desmaiou: ['momento', 0.7], tiro_levou: ['momento', 0.9], bateu_carro: ['momento', 0.8],
};
const BARULHO = { vidro: 'barulho_vidro', tiro: 'barulho_tiro', rojao: 'barulho_tiro', explosao: 'barulho_tiro', alarme: 'barulho_alarme', motor: 'barulho_motor', buzina: 'barulho_motor' };
const DOENCA = { agua: 'agua_ruim', enxurrada: 'enxurrada', comida: 'comida_ruim', quimica: 'comida_ruim', bicho: 'bicho', mosquito: null, frio: 'frio', calor: 'calor' };
const VAZIO = Object.freeze([]);
/** Maiúscula no começo de cada frase. */
const frase = (s) => String(s).replace(/(^|[.!?]\s+)(\p{Ll})/gu, (_, a, b) => a + b.toUpperCase());
const preenche = (s, v) => s.replace(/\{(\w+)\}/g, (tudo, n) => v[n] ?? tudo);
const maior = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const novoEstado = () => ({ fatos: [], elos: {}, marcos: {}, ajudados: [], ultimo: {}, vezes: {}, corrida: 0, corridaEm: -1e9, cacadaEm: -1e9 });

export class Cronica extends Sistema {
  constructor(sim) { super(sim); Object.assign(this, novoEstado()); this.anteriores = []; this.fim = null; this.resto = 0; }
  get b() { return this.sim.dados['balance/pessoa'].cronica; }
  comecar() { Object.assign(this, novoEstado()); this.anteriores = []; this.fim = null; this.dono = null; }
  // ---- anotar --------------------------------------------------------------------------------------------------
  /** peso 0..1: quanto isso ajuda a explicar a morte. dados: { tipo?, elo?, valores?, parte? } */
  registrar(texto, peso = 0.3, dados) {
    if (!texto) return null; const { tempo } = this.sim; const f = { minuto: Math.floor(tempo.minutos), texto: String(texto), peso: limitar(Number(peso) || 0, 0, 1), tipo: dados?.tipo || 'fato' }; if (dados?.elo) { f.elo = dados.elo; this.elo(dados.elo, dados.valores, dados.forca); } this.fatos.push(f);
    if (this.fatos.length > this.b.max_fatos) { let i = 0, menor = Infinity; const n = Math.floor(this.fatos.length * 0.7); for (let q = 0; q < n; q++) { const v = this.fatos[q].peso + (this.fatos[q].tipo === 'marco' ? 1 : 0) + (q / n) * 0.2; if (v < menor) { menor = v; i = q; } } this.fatos.splice(i, 1); } return f;
  }
  /** Fato com texto do idioma, sem repetir a mesma coisa toda hora. cada: minutos de silêncio para esse tipo; cresce: o silêncio aumenta a cada vez (fome de cinco dias não enche o caderno). */
  #fato(tipo, valores, peso, { elo = null, cada = this.b.repetir_min, chave = `pessoa.cronica.${tipo}`, forca, cresce = false } = {}) {
    const m = this.sim.tempo.minutos, faz = m - (this.ultimo[tipo] ?? -1e9); if (elo) this.elo(elo, valores, forca); const n = this.vezes[tipo] || 0; if (faz < cada * (cresce ? Math.min(1 + n, this.b.cresce_max) : 1)) return null; this.ultimo[tipo] = m; this.vezes[tipo] = n + 1; return this.registrar(this.#frase(chave, n, { ...this.#genero(), ...valores }), peso, { tipo });
  }
  /** Uma frase da lista, em rodízio: só repete depois de passar por todas. A ordem muda de pessoa para pessoa. */
  #frase(chave, n, valores) { const l = frases(chave); if (!l?.length) return t(chave, valores); return preenche(l[(mistura(this.sim.semente, this.sim.jogador.nome, chave) + n) % l.length], valores); }
  #genero(p = this.sim.jogador) { return p.aparencia?.sexo === 'm' ? { a: 'o', ela: 'ele', Ela: 'Ele', dela: 'dele' } : { a: 'a', ela: 'ela', Ela: 'Ela', dela: 'dela' }; }
  /** Uma causa em aberto, para a frase da morte. */
  elo(id, valores, forca = 1) { if (!ELOS[id]) return; const m = this.sim.tempo.minutos, e = this.elos[id]; const vivo = e && m - e.fim < this.b.janela_h[ELOS[id][0]] * 60; this.elos[id] = { ini: vivo ? e.ini : m, fim: m, n: vivo ? e.n + 1 : 1, forca: vivo ? Math.max(e.forca, forca) : forca, v: valores || (vivo ? e.v : null) }; }
  marco(id, valores, peso = 0.35) { if (this.marcos[id] !== undefined) return false; this.marcos[id] = Math.floor(this.sim.tempo.minutos); const texto = t(`pessoa.marco.${id}`, { ...this.#genero(), ...valores }); this.registrar(texto, peso, { tipo: 'marco' }); this.sim.eventos.emitir('marco', { id, texto }); this.sim.eventos.emitir('frase', { texto, tom: 'mundo' }); return true; }
  // ---- ouvir ---------------------------------------------------------------------------------------------------
  ligar() {
    const { sim } = this; const ev = sim.eventos, eu = (s) => s === sim.jogador, vivo = () => sim.jogador.vivo;
    ev.em('jogador:nasceu', () => this.#nasceu()); ev.em('jogador:morreu', (d) => this.#morreu(d));
    ev.em('som', ({ tipo, fonte, alcance }) => { if (!eu(fonte) || !vivo() || !(alcance >= 18)) return; const id = BARULHO[tipo] || (tipo === 'correr' || tipo === 'caminhar' ? null : 'barulho'); if (id && this.#temOuvido(alcance)) this.#fato(id, { som: maior(temTexto(`pessoa.som.${tipo}`) ? t(`pessoa.som.${tipo}`) : t('pessoa.som.outro')) }, 0.45, { elo: id, cada: 45 }); });
    ev.em('agarrou', ({ alvo }) => { if (eu(alvo)) this.#fato('agarrada', null, 0.7, { elo: 'agarrada', cada: 20 }); });
    ev.em('ferido', ({ ser, ferimento, parte, tipo, origem }) => { if (eu(ser)) this.#ferida(ferimento, parte, tipo, origem); });
    ev.em('adoeceu', ({ ser, origem }) => { if (!eu(ser)) return; const e = DOENCA[origem]; if (e) this.elo(e); }); ev.em('desmaiou', ({ ser }) => { if (eu(ser)) this.elo('desmaiou'); });
    ev.em('corpo:levanta', (d) => this.#levantou(d));
    ev.em('golpe', ({ de, em, tipo }) => { if (eu(em) && de && !eu(de) && (de.habilidades || sim.npcs.lista.includes(de))) this.#fato('apanhou', { quem: de.nome ? chamado(de) : t('pessoa.alguem') }, 0.7, { elo: tipo === 'tiro' ? 'tiro_levou' : 'brigou', cada: 10 }); });
    ev.em('jogador:caiu', ({ altura }) => { const m = Math.max(2, Math.round(altura)); this.#fato('queda', { m }, limitar(altura / 7, 0.3, 1), { elo: 'queda', cada: 1, forca: limitar(altura / 4, 0.5, 1.4) }); });
    ev.em('tropecou', ({ motivo }) => { const id = motivo === 'sangue' || motivo === 'molhado' ? 'escorregou' : 'tropecou'; this.#fato(id, { onde: t(`pessoa.cronica.onde.${motivo}`) }, 0.45, { elo: id, cada: 5 }); });
    ev.em('cortou', () => this.#fato('janela', null, 0.35, { cada: 5 })); ev.em('ombro', () => this.elo('ombro'));
    ev.em('acordou', (d) => { if (vivo()) this.#acordou(d); });
    ev.em('clima', ({ macro, depois }) => { if (vivo() && /chuv|tempor|garoa/.test(String(depois)) && macro === sim.clima.macro(sim.jogador.x)) { this.elo('chuva'); if (!this.marco('primeira_chuva')) this.#fato('chuva', null, 0.15, { cada: 1440 }); } });
    ev.em('morte', ({ ser }) => { if (ser && !eu(ser) && daCasa(sim, ser)) this.#fato('perdeu', { quem: chamado(ser) }, 0.6, { cada: 0 }); });
    ev.em('comando:feito', ({ nome, args }) => this.#comando(nome, args || {})); ev.em('ensinou', ({ ser }) => this.#ajudou(ser));
    ev.em('veiculo:entrou', () => { if (vivo()) this.marco('primeiro_carro'); }); ev.em('veiculo:bateu', ({ forca }) => { if (sim.jogador.veiculo && forca > 0.35) this.#fato('bateu_carro', null, 0.6, { elo: 'bateu_carro', cada: 10 }); });
    ev.em('desabou', ({ x, z }) => { if (vivo() && Math.hypot(x + 0.5 - sim.jogador.x, z + 0.5 - sim.jogador.z) < 2.6) this.ultimo.caiu_laje = sim.tempo.minutos; });
    ev.em('explosao', ({ x, z }) => { if (Math.hypot(x - sim.jogador.x, z - sim.jogador.z) < 12) this.#fato('explosao', null, 0.7, { elo: 'fogo', cada: 5 }); });
    ev.em('traco', ({ id, como }) => { if (como === 'ganhou' && sim.dados.tracos[id]?.trauma) this.marcos[`trauma_${id}`] ??= Math.floor(sim.tempo.minutos); });
    ev.em('habilidade', ({ id, nivel }) => { if (nivel === 5 || nivel === 10) this.registrar(t(`pessoa.cronica.nivel_${nivel}`, { nome: t(sim.dados.habilidades[id].nome) }), 0.1, { tipo: 'aprendeu' }); });
    sim.comandos.registrar('LerCadernoDe', { validar: (s, a) => this.#motivoCaderno(a), executar: (s, a) => { this.#lerCaderno(a); } });
    sim.comandos.registrar('FecharOlhos', { validar: (s, { obj }) => (!this.#dono(obj) ? t('pessoa.heranca.ninguem') : this.#longe(obj) ? t('motivo.longe') : obj.olhosFechados ? t('pessoa.heranca.ja_fechei') : s.acoes.atual ? t('motivo.ocupado') : null), executar: (s, { obj }) => { this.#fecharOlhos(obj); } });
    sim.interacoes.registrar((s, a) => (a.tipo === 'objeto' ? this.#opcoes(a.obj) : a.tipo === 'item' && a.item?.heranca !== undefined ? [{ texto: t('pessoa.heranca.ler', { nome: a.item.deQuem || t('pessoa.alguem') }), comando: 'LerCadernoDe', args: { item: a.item }, prioridade: 8 }] : null));
    ev.em('setor:entrou', () => this.#envelhecerCorpos());
  }
  #temOuvido(alcance) { const j = this.sim.jogador; for (const s of this.sim.serenados.lista) if (s.vivo && Math.hypot(s.x - j.x, s.z - j.z) < alcance) return true; return alcance >= 80; }
  /** A saude já escreve na linha do tempo o que é sério (acima de 0,3); aqui entram as causas, a mordida leve e o marco. */
  #ferida(f, parte, tipo, origem) {
    const g = f?.grav ?? 0.3, chave = `saude.em.${parte}`, v = { parte: temTexto(chave) ? t(chave) : t('pessoa.cronica.no_corpo') }; const daqui = typeof origem === 'string' ? origem : '';
    if (tipo === 'mordida') { this.elo('mordida'); if (g <= 0.3) this.#fato('mordida', v, 0.9, { cada: 0 }); this.marco('primeira_mordida', v, 0.5); } else if (tipo === 'queimadura' || tipo === 'fogo') this.elo('fogo'); else if (/^picada/.test(tipo)) this.elo('bicho'); else if (this.sim.tempo.minutos - (this.ultimo.caiu_laje ?? -1e9) < 1 && tipo === 'contusao') this.elo('desabou'); else if (daqui !== 'queda' && tipo !== 'bolha' && g > 0.3) this.elo('ferida');
  }
  #acordou({ motivo, qualidade = 1, horas = 0 }) { if (horas < 1) return; const m = this.sim.sono.ultimaNoite?.motivos?.[0]; if (qualidade < this.b.noite_ruim || horas < this.b.noite_curta_h) this.#fato('noite_ruim', { h: horas < 1.5 ? t('pessoa.cronica.uma_hora') : t('pessoa.cronica.horas', { n: Math.round(horas) }), porque: m ? t('pessoa.cronica.porque', { m: String(m).replace(/\.$/, '').toLowerCase() }) : '' }, 0.4, { elo: 'sono_ruim', cada: 300 }); else delete this.elos.sono_ruim; if (horas >= 4) delete this.elos.sem_dormir; if (motivo) this.ultimo.acordou = this.sim.tempo.minutos; }
  #ajudou(ser) { if (!ser) return; const nome = chamado(ser); if (!this.ajudados.includes(nome)) { this.ajudados.push(nome); if (this.ajudados.length > 80) this.ajudados.shift(); this.marco('primeira_ajuda', { quem: nome }, 0.2); } }
  #comando(nome, a) {
    if (nome === 'Dar' || nome === 'Ensinar') this.#ajudou(a.ser); else if (nome === 'TratarFerida' && a.alvo && a.alvo !== this.sim.jogador) this.#ajudou(a.alvo); else if (nome === 'Convidar') { this.#ajudou(a.ser); this.marco('primeiro_companheiro', { quem: chamado(a.ser) }); }
    else if (nome === 'Colher') this.marco('primeira_colheita'); else if (nome === 'Cozinhar') this.marco('primeira_panela', null, 0.1); else if (nome === 'Construir') this.marco('primeira_obra', null, 0.1);
  }
  // ---- acompanhar ----------------------------------------------------------------------------------------------
  passo(dt) {
    if ((this.resto -= dt) > 0) return; this.resto = 0.5; const { sim } = this, j = sim.jogador; if (!j.vivo) return; const b = this.b; let perto = 0, cacando = 0;
    for (const s of sim.serenados.lista) { if (!s.vivo || s.k !== j.k || (s.estado !== 'perseguindo' && s.estado !== 'atacando')) continue; const d = Math.hypot(s.x - j.x, s.z - j.z); if (d < b.cercado_raio) perto++; if (d < 30) cacando++; } this.cacando = cacando;
    if (perto >= b.cercado_n) this.#fato('cercada', { n: perto }, 0.8, { elo: 'cercada', cada: 30 }); else if (perto && j.k < 0) this.elo('sem_saida');
    // quem despistou há pouco ainda está fugindo: o fôlego e os metros contam do mesmo jeito
    if (cacando) this.cacadaEm = sim.tempo.minutos; const fuga = sim.tempo.minutos - this.cacadaEm; if (fuga <= b.fuga_min && j.andar === 'correr') { if (sim.tempo.minutos - this.corridaEm > 20) this.corrida = 0; this.corridaEm = sim.tempo.minutos; this.corrida += j.vel * 0.5; if (this.corrida > b.corrida_longa_m) this.#fato('fugiu', { n: Math.max(1, cacando) }, 0.35, { elo: 'correu', cada: 60 }); }
    if (fuga <= b.fuga_min * 2 && (j.corpo?.folego ?? 1) < 0.12) this.#fato('sem_folego', null, 0.5, { elo: 'cansou', cada: 60 });
  }
  minuto(m) {
    const { sim } = this, j = sim.jogador; if (!j.vivo) return; if (m % 5) return; const mortos = sim.habilidades.e.vida.mortos || 0; if (mortos >= 1) this.marco('primeiro_morto', null, 0.4); if (mortos >= 10) this.marco('dez_mortos'); if (mortos >= 50) this.marco('cinquenta_mortos'); if (mortos >= 200) this.marco('duzentos_mortos'); if (sim.habilidades.e.vida.mortes_humanas >= 1) this.marco('primeira_pessoa', null, 0.5);
    if (m % 10) return; const g = this.b.nivel_grave; for (const n of sim.corpo.niveis() || VAZIO) { if (!(n.nivel >= g)) continue; if (n.id === 'fome' || n.id === 'sede') { const pior = n.nivel >= 4; this.#fato(pior ? `${n.id}_grave` : n.id, null, pior ? 0.65 : 0.35, { elo: n.id, cada: pior ? 480 : 360, forca: pior ? 1.3 : 1, cresce: true }); } else if (n.id === 'temperatura') { const quente = sim.clima.temperaturaEm(j.x, j.z, j.k) > 24; this.#fato(quente ? 'calor' : 'frio', null, 0.4, { elo: quente ? 'calor' : 'frio', cada: 240, cresce: true }); } }
    const f = sim.sono.fadiga(); if (f >= 82 && !j.dormindo) this.#fato('sem_dormir', null, 0.45, { elo: 'sem_dormir', cada: 360, cresce: true }); if ((sim.saude.sangrando?.() || 0) > 0.35) this.#fato('sangrando', null, 0.65, { elo: 'sangrou', cada: 30 }); if ((sim.fogo.fumaca?.(j.x, j.z, j.k) || 0) > 0.25) this.elo('fumaca'); if ((sim.saude.febre?.() || 0) > 1.2) this.#fato('febre', null, 0.5, { elo: 'doente', cada: 480, cresce: true }); if ((sim.mente.valor?.('panico') || 0) > 0.75) this.elo('panico');
    if (this.cacando && sim.habilidades.medos.claro < 0.12) this.elo('escuro');
  }
  hora() { const { sim } = this; if (sim.jogador.vivo && Math.floor(sim.tempo.minutos / 60) % 24 === 6 && sim.tempo.minutos - sim.jogador.nascidoEm > 480) this.marco('primeira_noite'); }
  dia() { const j = this.sim.jogador; if (!j.vivo) return; const d = this.dias(); if (d >= 7) this.marco('uma_semana'); if (d >= 30) this.marco('um_mes'); if (d >= 100) this.marco('cem_dias'); if (d >= 365) this.marco('um_ano'); this.#envelhecerCorpos(); }
  dias(ate = this.sim.tempo.minutos) { return Math.floor((ate - this.sim.jogador.nascidoEm) / 1440); }
  numeros() { const { sim } = this, v = sim.habilidades.e.vida; return { dias: this.dias(this.fim ? this.fim.minuto : undefined), noites: v.noites || 0, mortos: Math.round(v.mortos || 0), pessoas: Math.round(v.mortes_humanas || 0), ajudou: this.ajudados.length, quem: [...this.ajudados], metros: Math.round(sim.jogador.metros || 0), feridas: Math.round(v.feridas || 0), tiros: Math.round(v.tiros || 0) }; }
  // ---- ler -----------------------------------------------------------------------------------------------------
  #paraFora(f) { const m = f.minuto % 1440; return { minuto: f.minuto, dia: Math.floor(f.minuto / 1440) + 1, hora: `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`, texto: f.tipo === 'morte' ? frase(f.texto) : f.texto, peso: f.peso, tipo: f.tipo }; }
  linha() { return this.fatos.map((f) => this.#paraFora(f)); }
  caderno() {
    const { jogador: j, dados } = this.sim, c = j.caderno || {}, l = []; for (const n of c.notas || VAZIO) l.push({ ...n, id: n.id, dia: n.dia ?? 1, texto: n.texto, tipo: n.tipo || 'nota' }); (c.lidos || VAZIO).forEach((n, i) => { if (n?.texto) l.push({ id: n.id || `l${i}`, dia: n.dia ?? 1, texto: n.texto, tipo: 'lido' }); }); l.reverse(); l.sort((a, b) => b.dia - a.dia);
    for (const r of c.receitas || VAZIO) { const chave = dados.receitas?.[r]?.nome || dados.itens[r]?.nome; if (chave) l.push({ id: `r_${r}`, dia: 0, texto: t(chave), tipo: 'receita' }); } if (j.lembranca?.historia) l.push({ id: 'lembranca', dia: 0, texto: j.lembranca.historia, tipo: 'lembranca' }); return l;
  }
  // ---- morte ---------------------------------------------------------------------------------------------------
  /** As causas que explicam, na ordem em que aconteceram: [{ id, texto, ini }] */
  causas() {
    const m = this.sim.tempo.minutos, b = this.b, l = []; for (const [id, e] of Object.entries(this.elos)) { const [janela, peso] = ELOS[id]; const max = b.janela_h[janela] * 60, faz = m - e.fim; if (faz > max) continue; l.push({ id, ini: e.ini, fim: e.fim, janela, nota: peso * e.forca * (1 - (faz / max) * 0.6) + Math.min(0.12, e.n * 0.02), v: e.v }); }
    // coisas que dizem o mesmo não gastam duas vagas
    const tem = (id) => l.some((x) => x.id === id); const fora = new Set(); if (tem('cercada')) fora.add('sem_saida'); if (tem('barulho_vidro') || tem('barulho_tiro') || tem('barulho_alarme')) fora.add('barulho'); if (tem('sem_dormir')) fora.add('sono_ruim'); if (tem('mordida')) { fora.add('ferida'); if (tem('cercada')) fora.add('agarrada'); } if (tem('cansou')) fora.add('panico');
    const bons = l.filter((x) => !fora.has(x.id)).sort((x, y) => y.nota - x.nota).slice(0, b.elos_na_morte); return bons.sort((x, y) => x.ini - y.ini || (ORDEM[x.id] ?? 5) - (ORDEM[y.id] ?? 5)).map((x) => ({ id: x.id, ini: x.ini, texto: t(`pessoa.elo.${x.id}`, { ...this.#genero(), ...x.v }) }));
  }
  /** "Você cansou, correu, fez barulho no vidro e foi cercada." */
  resumo() { const c = this.causas().map((x) => x.texto); if (!c.length) return t('pessoa.morte.sem_aviso'); const u = c.pop(); return t('pessoa.morte.voce', { lista: c.length ? `${c.join(', ')} ${t('pessoa.morte.e')} ${u}` : u }); }
  /** Os fatos que contam a história da morte, na ordem: pesam mais os fortes e os das últimas duas horas; de cada tipo ficam o primeiro e o último, das feridas as três piores. */
  #resumir() {
    const perto = this.sim.tempo.minutos - 120, l = this.fatos.map((f, i) => ({ f, i, nota: f.peso + (f.minuto > perto ? 0.3 : 0) + (f.tipo === 'morte' ? 5 : 0) })), porTipo = new Map(); for (const x of l) if (x.f.tipo !== 'fato') (porTipo.get(x.f.tipo) || porTipo.set(x.f.tipo, []).get(x.f.tipo)).push(x);
    const fora = new Set(); for (const [tipo, q] of porTipo) { if (tipo === 'marco' || q.length < 3) continue; const ficam = tipo === 'ferida' ? new Set([...q].sort((a, b) => b.f.peso - a.f.peso).slice(0, 3)) : new Set([q[0], q[q.length - 1]]); for (const x of q) if (!ficam.has(x)) fora.add(x); }
    return l.filter((x) => !fora.has(x)).sort((a, b) => b.nota - a.nota).slice(0, 14).sort((a, b) => a.i - b.i).map((x) => x.f);
  }
  #morreu({ causa } = {}) {
    if (this.fim) return; const { sim } = this, j = sim.jogador; const causas = this.causas(), resumo = this.resumo(), n = this.numeros(); const virou = !!j.infeccao?.pega; const relevantes = this.#resumir().map((f) => this.#paraFora(f));
    this.fim = { nome: j.nome, chamado: chamado(j), profissao: nomeDaProfissao(sim.dados, j.profissao, j.aparencia?.sexo), idade: j.aparencia?.idade ?? null, minuto: Math.floor(sim.tempo.minutos), dia: sim.tempo.dia, relogio: sim.tempo.relogio, causa: frase(causa || t('pessoa.morte.sem_nome')), resumo, primeiro: causas.length > 1 && sim.tempo.minutos - causas[0].ini > 180 ? t('pessoa.morte.primeiro', { elo: causas[0].texto }) : '', elos: causas.map((c) => c.texto), linha: relevantes, numeros: n, epitafio: '', voltar: sim.opcoes.morte_permanente === false && !virou };
    this.fim.numeros = this.numeros(); this.fim.epitafio = this.epitafio(); sim.eventos.emitir('cronica:fim', this.fim);
  }
  /** Uma linha para a lápide, tirada do que a pessoa fez. Mesma vida, mesma linha. */
  epitafio() {
    const n = this.numeros(), j = this.sim.jogador, v = { ...this.#genero(), nome: chamado(j), dias: n.dias, mortos: n.mortos, ajudou: n.ajudou, quem: n.quem[0] || '', oficio: nomeDaProfissao(this.sim.dados, j.profissao, j.aparencia?.sexo).toLowerCase() }; const k = [];
    if (n.dias < 1) k.push('sem_noite'); else if (n.dias < 4) k.push('poucos_dias'); if (n.pessoas >= 3) k.push('matou_gente'); if (n.ajudou >= 5) k.push('ajudou_muitos'); else if (n.ajudou >= 1) k.push('ajudou_um'); if (n.mortos >= 100) k.push('matou_muitos'); if (n.dias >= 90) k.push('durou'); else if (n.dias >= 20) k.push('semanas'); if (!n.mortos && n.dias >= 3) k.push('sem_matar'); if (temTexto(`pessoa.epitafio.oficio.${j.profissao}`)) k.push(`oficio.${j.profissao}`); if (!k.length) k.push('comum');
    const m = mistura(this.sim.semente, j.nome, n.dias, n.mortos, n.ajudou); const op = k.flatMap((x) => frases(`pessoa.epitafio.${x}`)); let s = op.length ? op[m % op.length] : t('pessoa.epitafio.comum'); for (const q in v) s = s.replaceAll(`{${q}}`, v[q]); return s;
  }
  /** Só com morte_permanente desligada e se a pessoa não estava virando um deles (fim.voltar). Horas depois, alguém a arrastou para dentro: viva, fraca, sem o que carregava. Devolve { ok, motivo? }. A tela chama no lugar de outraPessoa. */
  voltar() {
    const { sim } = this, j = sim.jogador, b = sim.dados['balance/pessoa'].voltar; if (j.vivo || !this.fim) return { ok: false, motivo: t('pessoa.voltar.viva') }; if (!this.fim.voltar || j.levantou) return { ok: false, motivo: t('pessoa.voltar.nao') };
    const { itens, mochila } = this.#pertences({ ...j, vestindo: { costas: j.vestindo?.costas } }); const x = Math.floor(j.x), z = Math.floor(j.z), k = j.k; if (itens.length || mochila) sim.mundo.por({ tipo: 'mochila_largada', x, z, k, itens: mochila ? [...itens, mochila] : itens, revistado: true }); j.maos = { dir: null, esq: null }; j.bolsos.itens = []; for (const l in j.presos || {}) j.presos[l] = []; if (j.vestindo) j.vestindo.costas = null;
    for (let i = 0, n = Math.round((b.horas * 60 * sim.tempo.segundosPorMinuto) / 0.25); i < n; i++) sim.passo(0.25);
    const casa = acharCasa(sim.mundo, x, z, sim.sementes.para('inicio')); j.por(casa.x, casa.z, casa.k); j.vivo = true; delete j.causaMorte; delete j.morreuEm; j.pose = { acao: 'levantar', t: 0, dur: 1.4 };
    const s = j.saude; if (s?.f) { s.sangue = b.sangue; s.crise = 0; s.desmaio = 0; for (const f of s.f) { f.sangra = 0; f.agora = Math.min(f.agora, 0.5); f.inf = Math.min(f.inf, 0.2); f.limpo = 1; } s.doencas = []; s.fumaca = 0; s.calor = 0; sim.saude.recalcular?.(j); } sim.corpo.socorrer?.(b.corpo);
    this.fim = null; this.elos = {}; this.registrar(t('pessoa.cronica.voltou'), 0.6, { tipo: 'marco' }); sim.eventos.emitir('jogador:voltou', { jogador: j }); sim.eventos.emitir('frase', { texto: t('pessoa.voltar.acordei'), tom: 'corpo' }); return { ok: true };
  }
  // ---- quem veio antes -----------------------------------------------------------------------------------------
  #nasceu() {
    const j = this.sim.jogador; if (this.sim.carregando) return; const antes = this.dono; if (antes && antes !== j && !antes.vivo) this.#deixarCorpo(antes); Object.assign(this, novoEstado()); this.fim = null; this.dono = j;
    this.registrar(t(this.anteriores.length ? 'pessoa.cronica.nasceu_depois' : 'pessoa.cronica.nasceu', { ...this.#genero(), nome: j.nome || t('pessoa.alguem'), oficio: nomeDaProfissao(this.sim.dados, j.profissao, j.aparencia?.sexo).toLowerCase() }), 0.05, { tipo: 'marco' });
  }
  /** O corpo de quem morreu fica no mundo com tudo o que levava; a mochila, do lado; o caderno, no bolso. */
  #deixarCorpo(p) {
    const { sim } = this, { mundo } = sim; const i = (this.anteriores.at(-1)?.i ?? -1) + 1; const c = Math.floor(p.x), l = Math.floor(p.z); const fim = this.fim || {}; const h = p.habilidades?.pontos || {};
    const reg = { i, nome: p.nome, chamado: chamado(p), sexo: p.aparencia?.sexo, profissao: p.profissao, dias: fim.numeros?.dias ?? 0, mortos: fim.numeros?.mortos ?? 0, minuto: fim.minuto ?? Math.floor(sim.tempo.minutos), causa: fim.causa || '', epitafio: fim.epitafio || '', resumo: fim.resumo || '', x: c, z: l, k: p.k, lido: false, pontos: { ...h }, receitas: [...(p.caderno?.receitas || [])], notas: (p.caderno?.notas || []).slice(-120), paginas: (fim.linha || []).map((f) => ({ dia: f.dia, texto: f.texto })), virou: false };
    this.anteriores.push(reg); if (this.anteriores.length > 24) this.anteriores.shift(); const { itens, mochila } = this.#pertences(p); if ((sim.opcoes.heranca ?? 'anotacoes') !== 'nada') itens.push(sim.itens.criar('caderno', { heranca: i, deQuem: reg.chamado }));
    // já virou um deles: leva tudo no corpo e o caderno anda junto
    const andando = p.levantou ? sim.serenados.lista.find((s) => s.era === 'jogador' && s.nome === p.nome) : null; if (andando) { reg.virou = true; andando.itens = mochila ? [...itens, mochila] : itens; andando.anterior = i; return; }
    if (!mundo.pronto(c, l)) return; const base = { k: p.k, revistado: false, anterior: i, nome: reg.chamado }; if (p.levantou) { reg.virou = true; mundo.por({ ...base, tipo: 'mochila_largada', x: c, z: l, itens: mochila ? [...itens, mochila] : itens }); return; }
    reg.obj = mundo.por({ ...base, tipo: 'corpo', x: c, z: l, r: Math.round(((p.ang || 0) / (Math.PI / 2) + 4) % 4) % 4, ang: Math.round((p.ang || 0) * 100) / 100, px: Math.round(p.x * 100) / 100, pz: Math.round(p.z * 100) / 100, deQuem: 'jogador', estado: 'novo', sangue: Math.max(0.5, p.aparencia?.sangue || 0), itens, aparencia: p.aparencia, morto: reg.minuto }).id;
    if (mochila) { const v = this.#celulaLivre(c, l, p.k); mundo.por({ ...base, tipo: 'mochila_largada', x: v.x, z: v.z, itens: [mochila] }); }
  }
  /** O que a pessoa levava: { itens (roupa do corpo, mãos, cintura e bolsos), mochila }. */
  #pertences(p) { const { dados } = this.sim, itens = [], vale = (it) => it && dados.itens[it.tipo] && !itens.includes(it); for (const s in p.vestindo || {}) if (s !== 'costas' && vale(p.vestindo[s])) itens.push(p.vestindo[s]); for (const it of [p.maos?.dir, p.maos?.esq, ...Object.values(p.presos || {}).flat(), ...(p.bolsos?.itens || [])]) if (vale(it)) itens.push(it); const m = p.vestindo?.costas; return { itens, mochila: m && dados.itens[m.tipo] ? m : null }; }
  /** O corpo de alguém que eu fui se levantou: as coisas vão com ele, o caderno também. */
  #levantou(d) {
    if (d.era !== 'jogador') return; const { sim } = this, j = sim.jogador; if (!j.vivo && j.nome === d.nome) { j.levantou = true; return; } const r = this.anteriores.findLast((x) => x.nome === d.nome && x.obj); const o = r && sim.mundo.objetos.get(r.obj); if (!r) return; r.virou = true; r.obj = null; if (o) { d.itens = o.itens || []; sim.mundo.tirar(o); }
    this.#fato('levantou', { nome: r.chamado }, 0.3, { cada: 0 });
  }
  #celulaLivre(x, z, k) { const m = this.sim.mundo; const h = m.altura(x, z, k); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!m.solido(x + a, z + b, k) && Math.abs(m.altura(x + a, z + b, k) - h) < 0.5 && !m.parede(x, z, k, a ? (a > 0 ? 1 : 3) : b > 0 ? 2 : 0)) return { x: x + a, z: z + b }; return { x, z }; }
  /** Depois de uns dias o corpo vira ossada, com o que ainda estiver nele. */
  #envelhecerCorpos() {
    const { sim } = this, lim = sim.dados['balance/pessoa'].heranca.dias_do_corpo * 1440; for (const r of this.anteriores) { if (!r.obj) continue; const o = sim.mundo.objetos.get(r.obj); if (!o || o.tipo !== 'corpo') continue; const faz = sim.tempo.minutos - r.minuto; if (faz > lim) { const { id, tipo, estado, ...resto } = o; sim.mundo.tirar(o); r.obj = sim.mundo.por({ ...resto, tipo: 'ossada', estado: 'podre' }).id; } else if (faz > lim * 0.4 && o.estado !== 'podre') sim.mundo.mudar(o, { estado: 'podre' }); }
  }
  #dono(a) { const i = a?.anterior ?? a?.heranca ?? a?.itens?.find?.((x) => x?.heranca !== undefined)?.heranca; return i === undefined ? null : this.anteriores.find((r) => r.i === i) || null; }
  #longe(obj) { const c = this.sim.mundo.centro(obj), j = this.sim.jogador; return Math.hypot(c.x - j.x, c.z - j.z) > 2.4 || obj.k !== j.k; }
  #temCaderno(obj) { return !!obj?.itens?.some((x) => x.heranca !== undefined); }
  #opcoes(obj) { const r = this.#dono(obj); if (!r || (obj.tipo !== 'corpo' && obj.tipo !== 'ossada')) return null; const l = []; if (this.#temCaderno(obj)) l.push({ texto: t('pessoa.heranca.ler', { nome: r.chamado }), comando: 'LerCadernoDe', args: { obj }, prioridade: 8 }); if (!obj.olhosFechados && obj.tipo === 'corpo') l.push({ texto: t('pessoa.heranca.fechar_olhos', { nome: r.chamado }), comando: 'FecharOlhos', args: { obj }, prioridade: 5 }); return l; }
  #motivoCaderno({ obj, item }) { const r = this.#dono(item || obj?.itens?.find((x) => x.heranca !== undefined)); if (!r) return t('pessoa.heranca.ninguem'); if (obj && !item && this.#longe(obj)) return t('motivo.longe'); if (r.lido) return t('pessoa.heranca.ja_li'); if (this.sim.habilidades.medos.claro < 0.1) return t('pessoa.heranca.escuro'); if (this.cacando) return t('pessoa.aula.perigo'); return this.sim.acoes.atual ? t('motivo.ocupado') : null; }
  #lerCaderno({ obj, item }) {
    const { sim } = this; const it = item || obj.itens.find((x) => x.heranca !== undefined), r = this.#dono(it), b = sim.dados['balance/pessoa'].heranca; if (obj && !item) { sim.mundo.mudar(obj, { itens: obj.itens.filter((x) => x !== it) }); sim.itens.dar(it); }
    sim.acoes.comecar({ nome: t('pessoa.heranca.lendo', { nome: r.chamado }), segundos: (b.ler_min * sim.tempo.segundosPorMinuto) / Math.max(0.3, sim.habilidades.velocidadeLeitura()), pose: 'ler', aoFim: () => this.herdar(r.i) });
  }
  /** Fica com o que a outra pessoa anotou; com a opção certa, com parte do que ela sabia. */
  herdar(i) {
    const r = this.anteriores.find((x) => x.i === i), { sim } = this, j = sim.jogador; if (!r || r.lido) return null; r.lido = true; const b = sim.dados['balance/pessoa'].heranca, op = sim.opcoes.heranca ?? 'anotacoes'; const g = this.#genero({ aparencia: { sexo: r.sexo } }); const ganhou = [];
    const tem = new Map(j.caderno.notas.map((n) => [n.id, n])); for (const n of r.notas) { const ja = tem.get(n.id); if (ja) ja.de ??= r.chamado; else j.caderno.notas.push({ ...n, de: r.chamado }); } for (const x of r.receitas) if (!j.caderno.receitas.includes(x)) j.caderno.receitas.push(x);
    if (op === 'anotacoes_e_aprendizado') { const h = sim.habilidades; for (const [id, p] of Object.entries(r.pontos)) { const falta = p * b.parte - (h.e.pontos[id] || 0); if (sim.dados.habilidades[id] && falta > 0 && h.somar(id, falta, b.ate_nivel) > 0) ganhou.push(id); } }
    const dias = r.dias < 1 ? t('pessoa.heranca.menos_de_um_dia') : r.dias === 1 ? t('pessoa.heranca.um_dia') : t('pessoa.heranca.dias', { n: r.dias }); const fim = r.paginas.length ? r.paginas.slice(-6).map((p) => t('pessoa.heranca.pagina', { dia: p.dia, texto: p.texto })).join(' ') : ''; j.caderno.lidos.push({ id: `heranca_${i}`, dia: sim.tempo.dia, texto: `${t('pessoa.heranca.titulo', { nome: r.nome || r.chamado, dias })} ${fim}`.trim() });
    this.registrar(t('pessoa.cronica.leu_caderno', { ...g, nome: r.chamado, dias }), 0.15, { tipo: 'marco' }); sim.mente.abalar({ tristeza: 0.08, motivo: t('pessoa.heranca.motivo', { nome: r.chamado }) }); sim.eventos.emitir('frase', { texto: t(ganhou.length ? 'pessoa.heranca.aprendi' : 'pessoa.heranca.li', { ...g, nome: r.chamado, dias }), tom: 'mundo' }); sim.eventos.emitir('herdou', { de: i, habilidades: ganhou }); return { ganhou };
  }
  #fecharOlhos(obj) { const { sim } = this, r = this.#dono(obj); sim.acoes.comecar({ nome: t('pessoa.heranca.fechando', { nome: r.chamado }), segundos: 4, pose: 'agachar_mexer', alvo: sim.mundo.centro(obj), aoFim: () => { sim.mundo.mudar(obj, { olhosFechados: true }); sim.mente.aliviar({ tristeza: 0.06, culpa: 0.05 }); this.registrar(t('pessoa.cronica.fechou_olhos', { nome: r.chamado }), 0.05, { tipo: 'fato' }); sim.eventos.emitir('frase', { texto: t('pessoa.heranca.fechei', { nome: r.chamado, ...this.#genero({ aparencia: { sexo: r.sexo } }) }), tom: 'mundo' }); } }); }
  // ---- salvar --------------------------------------------------------------------------------------------------
  salvar() { return { fatos: this.fatos, elos: this.elos, marcos: this.marcos, ajudados: this.ajudados, ultimo: this.ultimo, vezes: this.vezes, corrida: this.corrida, corridaEm: this.corridaEm, cacadaEm: this.cacadaEm, anteriores: this.anteriores, fim: this.fim }; }
  carregar(d) {
    const o = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {}); const l = (v) => (Array.isArray(v) ? v : []); const n = (v, p = 0) => (Number.isFinite(v) ? v : p); Object.assign(this, novoEstado()); if (!d || typeof d !== 'object') return; this.dono = this.sim.jogador;
    this.fatos = l(d.fatos).filter((f) => f && typeof f.texto === 'string' && Number.isFinite(f.minuto)).slice(-this.b.max_fatos).map((f) => ({ ...f, peso: limitar(n(f.peso, 0.3), 0, 1), tipo: String(f.tipo || 'fato') })); for (const [k, e] of Object.entries(o(d.elos))) if (ELOS[k] && Number.isFinite(e?.ini) && Number.isFinite(e?.fim)) this.elos[k] = { ini: e.ini, fim: e.fim, n: n(e.n, 1), forca: n(e.forca, 1), v: e.v && typeof e.v === 'object' ? e.v : null };
    for (const [k, v] of Object.entries(o(d.marcos))) if (Number.isFinite(v)) this.marcos[k] = v; for (const [k, v] of Object.entries(o(d.ultimo))) if (Number.isFinite(v)) this.ultimo[k] = v; for (const [k, v] of Object.entries(o(d.vezes))) if (Number.isFinite(v)) this.vezes[k] = v; this.ajudados = l(d.ajudados).filter((x) => typeof x === 'string').slice(0, 80); this.corrida = n(d.corrida); this.corridaEm = n(d.corridaEm, -1e9); this.cacadaEm = n(d.cacadaEm, -1e9); this.anteriores = l(d.anteriores).filter((r) => r && Number.isInteger(r.i)).map((r) => ({ ...r, pontos: o(r.pontos), notas: l(r.notas), receitas: l(r.receitas), paginas: l(r.paginas) })); this.fim = d.fim && typeof d.fim === 'object' ? d.fim : null;
  }
}
/** Desempate de elos que começaram no mesmo minuto. */
const ORDEM = { cansou: 1, chuva: 0, escuro: 1, correu: 2, barulho: 3, barulho_vidro: 3, barulho_tiro: 3, barulho_alarme: 3, barulho_motor: 3, escorregou: 4, tropecou: 4, queda: 4, panico: 4, cercada: 6, agarrada: 7, mordida: 8, sangrou: 9 };
