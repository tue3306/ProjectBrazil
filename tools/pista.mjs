// Pista de prova dos veículos, sem abrir o jogo. Uso (dentro de Jogo): node tools/pista.mjs andar|curva|bater|raspar|carros|gente [modelos,separados]
import { dados, ctx, rodar } from '../tests/apoio.js';
import { Simulacao } from '../jogo/sim/simulacao.js';
import { setorVazio, Planta } from '../jogo/world/setor.js';
import { TAM } from '../jogo/world/tabelas.js';
const [prova = 'andar', lista] = process.argv.slice(2);
const TODOS = ['popular', 'hatch', 'sedan', 'perua', 'picape', 'van', 'viatura', 'ambulancia', 'buggy', 'moto', 'motoneta', 'moto_trilha', 'moto_policia', 'bicicleta', 'caminhao', 'caminhao_carga', 'caminhao_exercito', 'onibus', 'onibus_escolar', 'jabuti', 'carro_forte', 'onibus_blindado', 'trator'];
const modelos = lista ? lista.split(',') : TODOS, OX = 10 * TAM + 64.5, OZ = 10 * TAM + 20.5, fx = (n, c = 1) => (n == null || Number.isNaN(n) ? '-' : n.toFixed(c)), kmh = (v) => Math.abs(v) * 3.6;
async function mundo({ piso = 'asfalto', extra, molhado = 0 } = {}) {
  const c = ctx('pista'), sim = new Simulacao({ dados, semente: 'pista', opcoes: { npcs: 0 }, gerador: { agora: (sx, sz) => { const s = setorVazio(sx, sz), p = new Planta(s, c.dados); s.semGente = true; for (let z = 0; z < TAM; z++) for (let x = 0; x < TAM; x++) p.chao(p.x0 + x, p.z0 + z, 10, piso); extra?.(p); return s; } } });
  await sim.comecar({ pessoa: { nome: 'Piloto' }, lugar: { x: OX, z: OZ, k: 0 } }); sim.veiculos.pistaMolhada = molhado; for (const s of [...sim.serenados.lista]) sim.serenados.tirar?.(s); return sim;
}
function por(sim, modelo, x = OX, z = OZ, ang = 0, dirige = true) {
  const m = dados.veiculos[modelo], comb = m.combustiveis?.[0] || 'gasolina', v = sim.veiculos.criar({ modelo, x, z, ang, novo: true, motor: m.combustiveis?.length ? 'ligado' : 'desligado', tanque: { [comb]: (m.tanque_l || 0) * 0.6 } });
  if (dirige) { sim.jogador.por(x, z, 0); v.bancos[0] = { quem: 'jogador', cinto: true }; sim.jogador.veiculo = v.id; } sim.veiculos.acordar(v); return v;
}
const guia = (v, a, w = 0, f = 0) => { v.entrada.acel = a; v.entrada.volante = w; v.entrada.freio = f; v.entrada.forte = true; }; const passo = (sim, n = 1, dt = 1 / 60) => { for (let i = 0; i < n; i++) sim.passo(dt); };
const lancar = (v, ms) => { v.vx = Math.sin(v.ang) * ms; v.vz = Math.cos(v.ang) * ms; v.vel = ms; };
const provas = {
  async andar() {
    console.log('modelo             0-20   0-40   0-60   0-80  0-100 | máx km/h (em s) | freia 40→0 m  60→0 m | solta: 60→30 s | ré km/h');
    for (const id of modelos) { const sim = await mundo(), v = por(sim, id), t = {}; let s = 0, topo = 0, tTopo = 0; while (s < 34) { guia(v, 1); passo(sim); s += 1 / 60; const k = kmh(v.vel); for (const q of [20, 40, 60, 80, 100]) if (k >= q && !t[q]) t[q] = s; if (k > topo + 0.4) { topo = k; tTopo = s; } }
      const fre = {}; for (const q of [40, 60]) { if (topo < q) continue; lancar(v, q / 3.6); const x0 = v.x, z0 = v.z; let i = 0; while (v.vel > 0.05 && i++ < 900) { guia(v, -1); passo(sim); if (v.vel <= 0.3) break; } fre[q] = Math.hypot(v.x - x0, v.z - z0); }
      let solta = 0; if (topo > 60) { lancar(v, 60 / 3.6); while (kmh(v.vel) > 30 && solta < 40) { guia(v, 0); passo(sim); solta += 1 / 60; } } lancar(v, 0); passo(sim, 30); for (let i = 0; i < 300; i++) { guia(v, -1); passo(sim); }
      console.log(id.padEnd(17), [20, 40, 60, 80, 100].map((q) => fx(t[q]).padStart(6)).join(' '), '|', fx(topo, 0).padStart(5), `(${fx(tTopo, 0)})`.padStart(6), '|', fx(fre[40]).padStart(8), fx(fre[60]).padStart(8), '|', fx(solta).padStart(6), '|', fx(kmh(v.vel)).padStart(5), sim.falhas.length ? 'FALHAS ' + sim.falhas[0].erro.stack.slice(0, 300) : ''); }
  },
  async curva() {
    console.log('modelo            raio parado→15km/h | 90° a 30: s, raio, km/h sai | 90° a 50: s, raio, km/h | 90° a 70 | solta volante: s p/ endireitar | freio de mão a 50: graus em 1,5 s');
    for (const id of modelos) { const sim = await mundo(), v = por(sim, id), r = [];
      { lancar(v, 3); let i = 0, a = 0, d = 0; while (Math.abs(a) < Math.PI * 1.5 && i++ < 1500) { guia(v, v.vel < 3.6 ? 0.5 : 0, 1); const an = v.ang, x = v.x, z = v.z; passo(sim); let da = v.ang - an; if (da > 3) da -= Math.PI * 2; if (da < -3) da += Math.PI * 2; a += da; d += Math.hypot(v.x - x, v.z - z); } r.push(fx(d / Math.abs(a))); }
      for (const q of [30, 50, 70]) { if (dados.veiculos[id].vmax * 3.6 < q) { r.push('-'); continue; } v.giro = 0; v.esterco = 0; lancar(v, q / 3.6); let i = 0, a = 0, d = 0, der = 0; while (Math.abs(a) < Math.PI / 2 && i++ < 900) { guia(v, 0.35, 1); const an = v.ang, x = v.x, z = v.z; passo(sim); let da = v.ang - an; if (da > 3) da -= Math.PI * 2; if (da < -3) da += Math.PI * 2; a += da; d += Math.hypot(v.x - x, v.z - z); der = Math.max(der, v.derrapa); } r.push(`${fx(i / 60)}s ${fx(d / Math.abs(a))}m ${fx(kmh(v.vel), 0)}${v.tombado ? ' TOMBOU' : ''}${der > 0.3 ? ' derrapa' : ''}`); v.tombado = false; }
      { v.giro = 0; v.esterco = 0; lancar(v, Math.min(50, dados.veiculos[id].vmax * 3) / 3.6); for (let i = 0; i < 40; i++) { guia(v, 0.3, 1); passo(sim); } let i = 0; while (Math.abs(v.giro) > 0.05 && i++ < 300) { guia(v, 0.3, 0); passo(sim); } r.push(fx(i / 60, 2)); }
      { v.giro = 0; v.esterco = 0; lancar(v, Math.min(50, dados.veiculos[id].vmax * 3) / 3.6); let a = 0; for (let i = 0; i < 90; i++) { guia(v, 0, 1, 1); const an = v.ang; passo(sim); let da = v.ang - an; if (da > 3) da -= Math.PI * 2; if (da < -3) da += Math.PI * 2; a += da; } r.push(fx((Math.abs(a) * 180) / Math.PI, 0) + '°' + (v.tombado ? ' TOMBOU' : '')); }
      console.log(id.padEnd(17), r.join(' | '), sim.falhas.length ? 'FALHAS' : ''); }
  },
  async bater() {
    console.log('de frente na parede de prédio: velocidade → volta (km/h), amassado, motor, ferida do piloto, furou a parede?');
    for (const id of modelos) { const r = []; for (const q of [15, 30, 50, 80]) { if (dados.veiculos[id].vmax * 3.6 < q * 0.95) continue; const sim = await mundo({ extra: (p) => { for (let x = -20; x < 20; x++) p.parede(Math.floor(OX) + x, Math.floor(OZ) + 30, 0, 0, 'parede', 'tijolo'); } }), v = por(sim, id, OX, OZ + 14); lancar(v, q / 3.6); let i = 0, volta = 0, dv = 0; sim.eventos.em('veiculo:bateu', (e) => { dv = Math.max(dv, e.dv); }); while (i++ < 120) { guia(v, 0); passo(sim); if (dv) volta = Math.max(volta, -v.vel); } const f = sim.saude.de(sim.jogador).f.map((x) => x.tipo + x.grav?.toFixed?.(1)).join('+') || 0; r.push(`${q}: dv${fx(dv)} volta${fx(kmh(volta), 0)} am${fx(v.amassado.frente, 2)} mo${fx(v.pecas.motor ?? NaN, 2)} fer${f} ${v.z > OZ + 30 ? 'ATRAVESSOU ' : ''}${v.tombado ? 'tombou ' : ''}${sim.jogador.veiculo ? '' : 'fora '}${v.motor}${sim.jogador.vivo ? '' : ' MORREU'}`); } console.log(id.padEnd(17), r.join('\n' + ' '.repeat(18))); }
  },
  async raspar() {
    console.log('parede em ângulo a 50 km/h acelerando: ângulo → km/h 1 s depois, graus que virou, preso?');
    for (const id of modelos) { const r = []; for (const g of [8, 20, 35, 60]) { const sim = await mundo({ extra: (p) => { for (let z = -10; z < 110; z++) p.parede(Math.floor(OX) + 4, Math.floor(OZ) + z, 0, 1, 'parede', 'tijolo'); } }), v = por(sim, id, OX, OZ, (g * Math.PI) / 180), q = Math.min(50, dados.veiculos[id].vmax * 3); lancar(v, q / 3.6); let i = 0, bat = -1, dv = 0; sim.eventos.em('veiculo:bateu', (e) => { dv = Math.max(dv, e.dv); }); const a0 = v.ang; let k = 0; while (i++ < 260) { guia(v, 0.6); passo(sim); if (bat < 0 && (v.raspando > 0 || dv > 0)) bat = i; if (bat > 0 && i === bat + 60) { k = kmh(Math.hypot(v.vx, v.vz)); break; } } r.push(`${g}°: ${fx(k, 0)}km/h vira${fx(((v.ang - a0) * 180) / Math.PI, 0)} dv${fx(dv)}${v.tombado ? ' TOMBOU' : ''}`); } console.log(id.padEnd(17), r.join(' | ')); }
  },
  async carros() {
    console.log('bate a 40 km/h na traseira/lateral de um hatch parado: quanto cada um anda e com que velocidade sai');
    for (const id of modelos) { const r = []; for (const lado of ['tras', 'lado']) { const sim = await mundo(), v = por(sim, id), q = Math.min(40, dados.veiculos[id].vmax * 3), o = por(sim, 'hatch', OX, OZ + 18, lado === 'tras' ? 0 : Math.PI / 2, false); o.motor = 'desligado'; lancar(v, q / 3.6); let dv = 0; sim.eventos.em('veiculo:bateu', (e) => { if (e.veiculo === v) dv = Math.max(dv, e.dv); }); const x0 = o.x, z0 = o.z; let sai = 0; for (let i = 0; i < 240; i++) { guia(v, 0.6); passo(sim); if (dv && !sai) sai = kmh(v.vel); } r.push(`${lado}: dv${fx(dv)} sai a ${fx(sai, 0)}, 4 s depois ${fx(kmh(v.vel), 0)}; hatch andou ${fx(Math.hypot(o.x - x0, o.z - z0))} m${o.tombado ? ' capotou' : ''}${v.tombado ? ' EU TOMBEI' : ''}`); } console.log(id.padEnd(17), r.join(' | ')); }
  },
  async ziguezague() {
    console.log('volante todo para um lado e para o outro a cada 1,1 s, acelerando: tomba? maior balanço (1 = tomba)');
    for (const id of modelos) { const r = []; for (const q of [30, 50, 70]) { if (dados.veiculos[id].vmax * 3.6 < q) continue; const sim = await mundo(), v = por(sim, id); lancar(v, q / 3.6); let pico = 0, um = 0; for (let i = 0; i < 480 && !v.tombado; i++) { guia(v, 0.4, Math.floor(i / 66) % 2 ? -1 : 1); passo(sim); const b = Math.abs(v.bal || 0) / (dados.veiculos[id].tomba || 9); if (i < 60) um = Math.max(um, b); pico = Math.max(pico, b); } r.push(`${q}: 1ª curva ${fx(um, 2)} pico ${fx(pico, 2)}${v.tombado ? ' TOMBOU' : ''}`); } console.log(id.padEnd(17), r.join(' | ')); }
  },
  async gente() {
    console.log('fila de 12 infectados, um a cada 2,5 m: velocidade de entrada → de saída, quantos caem ou morrem, dano');
    for (const id of modelos) { const r = []; for (const q of [20, 45]) { const sim = await mundo(), v = por(sim, id); const l = [], hits = {}; sim.eventos.em('golpe', (e) => { if (e.arma === 'veiculo') { const c = e.y > v.y + 0.5 ? 'bateu' : 'por cima'; hits[c] = (hits[c] || 0) + 1; } }); for (let i = 0; i < 12; i++) { const s = sim.serenados.criar?.({ x: OX + (i % 3 - 1) * 0.35, z: OZ + 9 + i * 2.5, k: 0, estado: 'vagando' }); if (s) l.push(s); } lancar(v, Math.min(q / 3.6, dados.veiculos[id].vmax * 0.85)); for (let i = 0; i < 420 && v.z < OZ + 42; i++) { guia(v, 0.7); passo(sim); } r.push(`${q}: sai a ${fx(kmh(v.vel), 0)} em z+${fx(v.z - OZ, 0)}, ${l.filter((s) => !s.vivo).length} mortos ${l.filter((s) => s.vivo && sim.veiculos.noChao(s)).length} caídos de ${l.length}, am${fx(v.amassado.frente, 2)} rad${fx(v.pecas.radiador, 2)} ${JSON.stringify(hits)}${v.tombado ? ' TOMBOU' : ''}`); } console.log(id.padEnd(17), r.join(' | ')); }
  },
};
await provas[prova](); process.exit(0);
