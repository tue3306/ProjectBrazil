// Esquema de data/balance/chefes.json: um bloco de números por chefe, o escudo da Tropa e o que faz cada coisa única.
const P = 'numero>0', F = 'lista:numero', C = 'numero0a1'; const bloco = (campos) => campos;
const CHEFES = {
  comandante: { raio_m: P, cada_s: F, aviso_s: P, apito_m: P }, gerente: { ve_m: P, conta_s: P, notas: 'inteiro' }, carcereiro: { ouve_m: P, para_s: P, contas: 'inteiro', sair_s: P }, regente: { raio_m: P, manda: 'inteiro', cada_s: F, aviso_s: P, surdo_m: P, surdo_s: P },
  artilheiro: { vel: P, aviso_s: P, cada_s: F, dura_s: P, derruba_s: P, gravidade: C, tomba_s: P, ve_bola_m: P, gol_m: P }, plantonista: { exame_s: P, pressa: P }, lavadeira: { refaz_s: C, seca_s: C, larga_m: P, ve_m: P }, maquinista: { anda_m: P, cada_s: F, aviso_s: P, buzina_m: P, pressa: P, ve_luz_m: P },
};
export default { forma: 'objeto', campos: { tela_m: P, tirar_s: P, acorda_ao_tirar: C, tenta_s: P, desiste: 'inteiro', escudo: bloco({ frente: C, firme: C, abre: C, aberto_s: P, costas: P }), cofre: bloco({ seca: C, alarme_s: P }), mestra: 'qualquer', ...Object.fromEntries(Object.entries(CHEFES).map(([k, c]) => [k, bloco(c)])), unicos: 'mapa:qualquer' }, extra(d, tudo, erro) {
  for (const k of d.mestra?.portas || []) if (tudo.moveis && !Object.hasOwn(tudo.moveis, k)) erro('mestra › portas', `móvel que não existe: ${k}`);
  for (const [k, u] of Object.entries(d.unicos || {})) { if (tudo.chefes && !Object.hasOwn(tudo.chefes.unicos, k)) erro(`unicos › ${k}`, 'não existe em chefes › unicos'); for (const c of ['segundos', 'espera_min']) if (!(u[c] > 0)) erro(`unicos › ${k}`, `${c} precisa ser maior que zero`); if (u.som && tudo.sons && !Object.hasOwn(tudo.sons, u.som)) erro(`unicos › ${k}`, `som que não existe: ${u.som}`); }
} };
