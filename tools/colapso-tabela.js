// Tabela do Colapso: quanto cada região aperta nos dias 1, 10, 30, 60 e 90, em cinco sementes, e se as regras de justiça valem.
// Uso: node tools/colapso-tabela.js [--gravar] [semente ...]. Com --gravar, troca o trecho marcado em docs/BALANCEAMENTO.md.
// Roda só o relógio, o céu e o colapso: não anda pelo mapa, então barulho, mortes e ajuda do jogador ficam em zero.
import { readFileSync, writeFileSync } from 'node:fs';
import { ARQUIVOS } from '../jogo/core/arquivos.js';
import { Eventos } from '../jogo/core/eventos.js';
import { Sementes } from '../jogo/core/sementes.js';
import { Tempo } from '../jogo/core/tempo.js';
import { Clima } from '../jogo/sim/clima.js';
import { Mapa } from '../jogo/sim/mapa.js';
import { Colapso } from '../jogo/sim/colapso.js';

const raiz = new URL('../jogo/', import.meta.url), ler = (p) => JSON.parse(readFileSync(new URL(p, raiz), 'utf8')), dados = {}; for (const a of ARQUIVOS) dados[a] = ler(`data/${a}.json`);
const args = process.argv.slice(2), gravar = args.includes('--gravar'), sementes = args.filter((a) => a !== '--gravar'); if (!sementes.length) sementes.push('brasil', 'sereno', 'jatoba', 'farol', 'garoa');
const DIAS = [1, 10, 30, 60, 90], INICIOS = [[4300, 1040], [800, 1230], [1490, 416], [4600, 2300], [700, 3000]], n2 = (v) => v.toFixed(2).replace('.', ',');

/** Mundo de mentira só com o que o céu e o colapso olham. */
function mundo(semente, [x, z]) {
  const eventos = new Eventos(), sim = { dados, semente, opcoes: {}, eventos, sementes: new Sementes(semente), tempo: new Tempo(eventos, { minutosReaisPorDia: 60, mes: 6 }), jogador: { x, z, y: 0, k: 0, vivo: true }, mundo: { predio: () => null, comodo: () => null, coberto: () => false, altura: () => 0, pronto: () => false, setores: new Map(), objetosPerto: () => [] }, comandos: { registrar() {}, lista: new Map() }, interacoes: { registrar() {} } };
  sim.clima = new Clima(sim); sim.mapa = new Mapa(sim); sim.colapso = new Colapso(sim); return sim;
}
const linhas = [], falhas = [];
sementes.forEach((semente, q) => {
  const sim = mundo(semente, INICIOS[q % INICIOS.length]), c = sim.colapso, J = c.B.justica; sim.clima.ligar?.(); sim.clima.comecar?.(); c.ligar(); c.nascerEm(sim.jogador.x, sim.jogador.z); c.comecar();
  const tab = {}, por = {}; let pior = 1, sinais = []; sim.eventos.em('surto:sinal', ({ surto }) => sinais.push(surto.id)); let antes = { ...c.mostrada }; const ini = sim.tempo.minutos, dia0 = Math.floor(ini / 1440); const guarda = (d) => { for (const r of c.regioes) (tab[r] ??= {})[d] = c.pressao(r); }; guarda(1);
  for (let m = Math.ceil(ini / 60) * 60; m <= (dia0 + 90) * 1440; m += 60) {
    sim.tempo.minutos = m; sim.clima.passo(0.1); c.hora(); const p = c.regioes.map((r) => c.pressao(r)); pior = Math.min(pior, 1); const min = Math.min(...p); if (min >= J.refugio) falhas.push(`${semente}: nenhuma região abaixo de ${J.refugio} no dia ${Math.floor(m / 1440) + 1}`);
    if (m < ini + J.primeiras_h * 60 && c.pressao(c.inicio) > J.maximo_inicio + 1e-6) falhas.push(`${semente}: início acima de ${J.maximo_inicio} nas primeiras horas`);
    if ((m / 60) % 24 === c.B.hora) { for (const r of c.regioes) if (!c.ativo(r) && c.pressao(r) - antes[r] > J.sobe_dia + 1e-6) falhas.push(`${semente}: ${r} subiu ${n2(c.pressao(r) - antes[r])} num dia sem surto`); antes = { ...c.mostrada }; const d = Math.floor(m / 1440) - dia0 + 1; if (DIAS.includes(d) && d > 1) guarda(d); }
  }
  guarda(90); for (const s of c.surtos) if (s.comecou) { por[s.tipo] = (por[s.tipo] || 0) + 1; const v = sinais.filter((i) => i === s.id).length, h = (s.de - s.avisa) / 60; if (v < 2 || h < 11.9 || h > 36.1) falhas.push(`${semente}: surto ${s.tipo} com ${v} sinais, ${h.toFixed(0)} h antes`); }
  const viz = c.vizinhas(c.inicio).filter((r) => c.parametros()[r].piso <= J.piso_vizinha + 1e-9).length; if (!viz) falhas.push(`${semente}: nenhuma vizinha calma no começo`);
  linhas.push(`**Semente ${semente}**, acorda em ${dados.regioes[c.inicio].nome}. Crises em 90 dias: ${Object.entries(por).map(([k, v]) => `${k} ${v}`).join(', ') || 'nenhuma'}.`, '', `| Região | ${DIAS.map((d) => `Dia ${d}`).join(' | ')} |`, `|---|${DIAS.map(() => '---').join('|')}|`, ...c.regioes.map((r) => `| ${dados.regioes[r].nome} | ${DIAS.map((d) => n2(tab[r][d])).join(' | ')} |`), '');
});
const unicas = [...new Set(falhas)], fim = unicas.length ? `Regras de justiça quebradas: ${unicas.length}.\n${unicas.slice(0, 20).join('\n')}` : 'Regras de justiça: valem em todas (início até 0,25 no primeiro dia, vizinha calma, sempre uma região abaixo de 0,45, no máximo 0,08 por dia fora de crise, crise avisada de 12 a 36 horas antes por dois sinais ou mais).';
const texto = [...linhas, fim].join('\n'); console.log(texto);
if (gravar) { const p = new URL('../docs/BALANCEAMENTO.md', import.meta.url), a = '<!-- colapso:ini -->', b = '<!-- colapso:fim -->', s = readFileSync(p, 'utf8'), bloco = `${a}\n## Colapso: pressão por região\n\nGerado por \`node tools/colapso-tabela.js --gravar\`, sem jogador andando (barulho, mortes e ajuda em zero).\n\n${texto}\n${b}`; writeFileSync(p, s.includes(a) ? s.slice(0, s.indexOf(a)) + bloco + s.slice(s.indexOf(b) + b.length) : `${s.trimEnd()}\n\n${bloco}\n`); }
