// Números que o mapa usa por dentro. A ordem importa (vai para salvamentos): só acrescente no fim.
export const TAM = 128;            // setor: 128 × 128 células de 1 m (4 × 4 blocos)
export const BLOCO = 32;           // bloco: 32 × 32 m
export const AREA = TAM * TAM;
export const LARGURA = 6144, ALTURA_MAPA = 8192;
/** Versão do mapa. 1: até 4096 de altura, com a capital antiga no oeste. 2: a capital nova ao sul. Mundo salvo guarda a sua no cabeçalho e continua nela. */
export const MAPA = 2, ALTURA_ANTIGA = 4096;
/** Em x, onde o Planalto vira serra e onde a serra vira litoral, para cada z. Ao sul de 4096 as duas divisas correm para leste. */
const curvaS = (a, b, v) => { const t = v <= a ? 0 : v >= b ? 1 : (v - a) / (b - a); return t * t * (3 - 2 * t); };
export const divisaSerra = (z) => 2048 + 2060 * curvaS(4400, 5150, z), divisaLitoral = (z) => 3584 + 1130 * curvaS(4400, 5200, z);
export const PE_DIREITO = 3;       // metros entre um piso e o de cima
export const DEGRAU = 0.8;         // maior desnível que se vence andando
export const K_MIN = -2, K_MAX = 8;
/** Lados de uma célula: 0 norte (z-1), 1 leste (x+1), 2 sul (z+1), 3 oeste (x-1). */
export const DX = [0, 1, 0, -1], DZ = [-1, 0, 1, 0];
export const OPOSTO = [2, 3, 0, 1];

export const PISOS = ['nada', 'terra_vermelha', 'terra', 'grama_seca', 'grama', 'mato_alto', 'asfalto', 'asfalto_velho', 'calcada', 'pedra_portuguesa', 'paralelepipedo', 'cimento', 'cimento_queimado', 'ceramica_clara', 'ceramica_vermelha', 'taco', 'tabua', 'azulejo_piso', 'laje', 'areia', 'areia_molhada', 'lama', 'agua_rasa', 'agua_funda', 'brita', 'trilho', 'faixa_branca', 'faixa_amarela', 'metal', 'carpete', 'terra_arada', 'lama_mangue', 'pedra', 'entulho', 'tapete', 'marmore', 'degrau_cimento', 'degrau_madeira', 'tabua_ponte', 'degrau_pintado', 'canaleta'];
export const PISO = Object.fromEntries(PISOS.map((n, i) => [n, i]));

/** Tipos de parede, 4 bits por lado. anda: dá para atravessar; ve: dá para ver através; alt: altura em metros. */
export const PAREDES = [
  { nome: 'nada', anda: true, ve: true, alt: 0 },
  { nome: 'parede', anda: false, ve: false, alt: 3 },
  { nome: 'janela', anda: false, ve: true, alt: 3 },          // tem objeto de janela no mesmo lado
  { nome: 'porta', anda: true, ve: true, alt: 3 },            // vão com objeto de porta; fechada bloqueia
  { nome: 'vao', anda: true, ve: true, alt: 3 },              // passagem sem porta
  { nome: 'mureta', anda: false, ve: true, alt: 1, pula: true },
  { nome: 'muro', anda: false, ve: false, alt: 2.3, pula: true },
  { nome: 'cobogo', anda: false, ve: true, alt: 3 },
  { nome: 'grade', anda: false, ve: true, alt: 2.2 },
  { nome: 'cerca', anda: false, ve: true, alt: 1.3, pula: true },
  { nome: 'guarda_corpo', anda: false, ve: true, alt: 1, pula: true },
  { nome: 'tabuas', anda: false, ve: false, alt: 3 },         // parede de madeira
  { nome: 'zinco', anda: false, ve: false, alt: 3 },
  { nome: 'vidro', anda: false, ve: true, alt: 3 },
  { nome: 'portao', anda: true, ve: true, alt: 2.3 },         // portão de rua; tem objeto
  { nome: 'quebrada', anda: true, ve: true, alt: 3 },         // parede arrombada
];
export const PAREDE = Object.fromEntries(PAREDES.map((p, i) => [p.nome, i]));

/** Acabamento externo das paredes; o interno sai do tipo do cômodo. */
export const ACABAMENTOS = ['reboco_cru', 'tijolo', 'branco_sujo', 'azul_velho', 'amarelo_velho', 'verde_velho', 'rosa_velho', 'laranja_velho', 'concreto', 'azulejo_azul', 'pastilha', 'madeira', 'zinco', 'pedra', 'bloco', 'vinho_velho', 'cal', 'mofado', 'queimado', 'cinza', 'azulejo_branco', 'chapisco'];
export const ACAB = Object.fromEntries(ACABAMENTOS.map((n, i) => [n, i]));

export const REGIOES = ['agua', 'cerrado', 'superquadras', 'esplanada', 'cidade_satelite', 'sol_da_chapada', 'serra_mata', 'suburbio', 'centro_porto', 'orla', 'morro_da_alvorada', 'rural', 'minas_vila', 'minas_mina', 'minas_favela', 'garoa_centro', 'garoa_fabril', 'garoa_periferia']; // só acrescentar no fim: o número vai para o salvo
