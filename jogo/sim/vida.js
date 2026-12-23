// O que a pessoa vive muda quem ela é: conta mortos, noites, agarrões e serviço, e troca traços quando passa da conta.
// A tabela "vida" de data/balance/pessoa.json diz que conta dá que traço; o campo "some" de data/tracos.json diz o que faz um traço ir embora.
const PESADO = new Set(['pregar', 'cavar', 'carregar']), SERVICO = new Set(['pregar', 'cavar', 'varrer', 'cozinhar', 'mexer', 'agachar_mexer']);

export function ligarVida(sim, hab) {
  const { eventos } = sim; const eu = (s) => s === sim.jogador; const ultimos = new Map(); // quem levou golpe meu por último: id → minuto
  // ---- que conta mexe em que traço
  const ganhos = new Map(), perdas = new Map(); const entrar = (m, c, x) => (m.get(c) || m.set(c, []).get(c)).push(x);
  for (const g of sim.dados['balance/pessoa'].vida) entrar(ganhos, g.conta, g); for (const [id, d] of Object.entries(sim.dados.tracos)) if (d.some) entrar(perdas, d.some.conta, { id, n: d.some.n });
  const pronto = (g) => { const { e } = hab, chave = `+${g.traco}`; if (sim.jogador.tracos.includes(g.traco) || (g.exceto || []).some((x) => sim.jogador.tracos.includes(x))) return; const base = e.desde[chave]; if (base !== undefined && !g.de_novo) return; if ((e.vida[g.conta] || 0) - (base || 0) < g.n) return; if (g.dias) { const marca = `@${g.traco}`; if (e.desde[marca] === undefined) { e.desde[marca] = sim.tempo.minutos; return; } if (sim.tempo.minutos - e.desde[marca] < g.dias * 1440) return; } if (hab.ganharTraco(g.traco)) e.desde[chave] = e.vida[g.conta] || 0; };
  // no meio da briga ninguém reflete: a mudança espera a poeira baixar
  let briga = -1e9; const calma = () => sim.tempo.minutos - briga >= sim.dados['balance/pessoa'].vida_calma_min;
  eventos.em('agarrou', ({ alvo }) => { if (eu(alvo)) briga = sim.tempo.minutos; }); eventos.em('ferido', ({ ser }) => { if (eu(ser)) briga = sim.tempo.minutos; });
  eventos.em('minuto', () => { const q = hab.e?.adiadas; if (!q?.length || !calma() || !sim.jogador.vivo) return; hab.e.adiadas = []; for (const c of q) hab.conferirVida(c); });
  hab.conferirVida = (conta) => { if (!perdas.has(conta) && !ganhos.has(conta)) return; if (!calma()) { const q = (hab.e.adiadas ??= []); if (!q.includes(conta)) q.push(conta); return; } const p = perdas.get(conta); if (p) for (const x of p) if (sim.jogador.tracos.includes(x.id) && (hab.e.vida[conta] || 0) - (hab.e.desde[x.id] || 0) >= x.n) hab.perderTraco(x.id); const g = ganhos.get(conta); if (g) for (const x of g) pronto(x); };
  // ---- luta
  eventos.em('golpe', ({ de, em }) => { if (eu(de) && em && !eu(em)) { if (ultimos.size > 60) ultimos.clear(); ultimos.set(em.id, sim.tempo.minutos); } });
  eventos.em('tiro', ({ de }) => { if (eu(de)) hab.contar('tiros'); });
  eventos.em('morte', ({ ser, causa }) => {
    if (!ser || eu(ser)) return; const meu = causa?.de === sim.jogador || sim.tempo.minutos - (ultimos.get(ser.id) ?? -1e9) < 6; ultimos.delete(ser.id); const gente = sim.npcs.lista.includes(ser) || !!ser.habilidades;
    if (gente) { if (meu) hab.contar('mortes_humanas'); else if (daCasa(sim, ser)) hab.contar('perdas'); } else if (meu && (sim.serenados.lista.includes(ser) || ser.atividade !== undefined)) hab.contar('mortos');
  });
  eventos.em('agarrou', ({ alvo }) => { if (eu(alvo)) hab.contar('agarroes'); });
  eventos.em('estado', ({ antes, depois }) => { if ((antes === 'perseguindo' || antes === 'atacando') && depois !== 'perseguindo' && depois !== 'atacando' && sim.jogador.vivo) hab.contar('sustos_vencidos'); });
  // ---- corpo
  eventos.em('ferido', ({ ser, ferimento, tipo }) => { if (!eu(ser) || tipo === 'bolha') return; hab.contar('feridas'); if ((ferimento?.grav ?? 0) >= 0.55) hab.contar('feridas_graves'); if (tipo === 'queimadura') hab.contar('queimaduras'); });
  eventos.em('item:usou', ({ item }) => { if (item && sim.dados.itens[item.tipo]?.etiquetas?.some((x) => x === 'comida' || x === 'bebida' || x === 'recipiente_liquido') && (item.tipo === 'comida_podre' || item.liquido?.turva || sim.itens.frescor(item) < 0.35)) hab.contar('comida_ruim'); });
  // ---- sono e dias
  eventos.em('acordou', ({ motivo, qualidade = 0, horas = 0 }) => { if (horas >= 5 && qualidade >= 0.72) hab.contar('noites_boas'); else if (horas >= 1.5 && qualidade < 0.55) hab.contar('noites_ruins'); if (/ameaca|susto|serenado|agarr|ataque|invas/.test(String(motivo))) hab.contar('acordou_no_susto'); });
  eventos.em('dia', () => { const j = sim.jogador; if (!j.vivo || sim.tempo.minutos - j.nascidoEm < 240) return; hab.contar('noites'); for (const l of ganhos.values()) for (const g of l) if (g.dias) pronto(g); });
  // ---- serviço
  eventos.em('acao:fim', ({ acao }) => { const min = (acao?.segundos || 0) / sim.tempo.segundosPorMinuto; if (min < 0.5) return; if (SERVICO.has(acao.pose)) hab.contar('trabalho', min); if (PESADO.has(acao.pose)) hab.contar('esforco', min); });
  eventos.em('comando:feito', ({ nome, args }) => { if (nome === 'TratarFerida') { hab.contar('curativos'); if (args.alvo && !eu(args.alvo)) hab.contar('ajudas'); } else if (nome === 'Dar' || nome === 'Convidar') hab.contar('ajudas'); });
}
/** Alguém que andava comigo? */
export function daCasa(sim, ser) { try { return !!ser.comigo || !!sim.npcs.meuGrupo?.().some((g) => g.ser === ser || g.ser === ser.id); } catch { return false; } }
