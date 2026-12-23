// Textos visíveis: ficam em locale/<idioma>/<área>.json. t('chave', { nome }) troca {nome} no texto.
export const AREAS = ['comum', 'moveis', 'itens', 'corpo', 'base', 'ameaca', 'sociedade', 'criaturas', 'mundo', 'tela', 'saude', 'pessoa', 'oficio', 'infra', 'clima', 'combate', 'veiculos', 'historia', 'crises', 'inicio', 'chefes', 'aliados', 'cenas_gente', 'cordao', 'aeroporto', 'aviao', 'rodovia', 'cenarios', 'portas', 'improviso', 'lume', 'ensino', 'paineis', 'depuracao'];
let textos = {}, reserva = {}; const voltas = new Map(); export const faltando = new Set();
/** O valor cai no começo de uma frase? "O batente soltou poeira. {nome} não aguenta" pede maiúscula. No começo do texto, só se o texto for frase (termina em ponto): pedaço de lista fica como veio. */
const abreFrase = (s, i) => (i === 0 ? /[.!?…]["”]?$/.test(s) : /[.!?…]["”]? ["“]?$/.test(s.slice(Math.max(0, i - 4), i)));
/** Frase escrita para vários que recebeu 1: "Faltam umas 1 horas" vira "Falta 1 hora". */
const UM = ['n', 'dias', 'qtd', 'horas', 'min', 'minutos', 'metros', 'antes', 'total'], COISAS = 'dias|horas|minutos|metros|litros|pontos|balas|pessoas|noites|semanas|quilos|usos|folhas|degraus|passos|doses|vagas|peças|partes|anos|vezes|days|hours|minutes|meters|metres|liters|points|bullets|nights|weeks|uses|steps|doses|parts|years';
const UMA_COISA = new RegExp(`(^|[^\\d.,\\p{L}])(1) (${COISAS})(?!\\p{L})`, 'giu'), IRREGULAR = { degraus: 'degrau', vezes: 'vez' };
function noSingular(s) { let mudou = false; const r = s.replace(UMA_COISA, (_, antes, um, nome) => { mudou = true; return `${antes}${um} ${IRREGULAR[nome.toLowerCase()] || nome.slice(0, -1)}`; }); return mudou ? r.replace(/\b(F|f)altam (?:mais )?(?:uns |umas )?(?=1 )/g, '$1alta ').replace(/\bForam (?=1 )/g, 'Foi ').replace(/\bforam (?=1 )/g, 'foi ').replace(/\b[Uu](?:ns|mas) (?=1 )/g, '') : r; }
export function t(chave, valores) { let s = textos[chave] ?? reserva[chave]; if (s === undefined) { faltando.add(chave); s = chave; } if (Array.isArray(s)) s = daVez(chave, s); const feito = valores ? s.replace(/\{(\w+)\}/g, (tudo, n, i) => { const v = valores[n]; return v === undefined || v === null ? tudo : typeof v === 'string' && v && abreFrase(s, i) ? v[0].toUpperCase() + v.slice(1) : v; }) : s; return valores && UM.some((k) => valores[k] === 1 || valores[k] === '1') ? noSingular(feito) : feito; }
/** Texto com variações: uma de cada vez, sem repetir até acabar. O começo da volta sai do nome da chave, para o jogo não abrir sempre na primeira frase. */
function daVez(chave, l) { let n = voltas.get(chave); if (n === undefined) { n = 0; for (let i = 0; i < chave.length; i++) n = (n * 31 + chave.charCodeAt(i)) % 9973; } voltas.set(chave, n + 1); return l[n % l.length]; }
/** Cada partida começa a roda das frases do zero: o que fica escrito no diário depende da partida, não do que apareceu na tela antes dela. */
export const recomecarFrases = () => voltas.clear();
export const temTexto = (chave) => chave in textos || chave in reserva;
/** Todas as variações de um texto, em ordem fixa, para quem precisa escolher com semente ou sem repetir. */
export const frases = (chave) => { const s = textos[chave] ?? reserva[chave]; if (s === undefined) { faltando.add(chave); return []; } return Array.isArray(s) ? s : [s]; };
export async function carregarTextos(lerTexto, idioma = 'pt_BR') {
  const ler = async (i) => Object.assign({}, ...(await Promise.all(AREAS.map(async (a) => JSON.parse(await lerTexto(`locale/${i}/${a}.json`))))));
  reserva = await ler('pt_BR'); textos = idioma === 'pt_BR' ? reserva : await ler(idioma); return Object.keys(reserva).length;
}
