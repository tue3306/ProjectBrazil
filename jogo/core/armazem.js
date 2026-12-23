// Fala com o servidor para guardar e abrir salvamentos, e avisa que a janela do jogo está aberta.
// Se o servidor cair no meio, o salvamento fica guardado aqui e vai sozinho assim que ele voltar: a partida não para por isso.
import { t } from './texto.js';
const pedir = async (metodo, caminho, corpo) => {
  let r; try { r = await fetch(`/api/${caminho}`, { method: metodo, headers: corpo ? { 'Content-Type': 'application/json' } : {}, body: corpo ? (typeof corpo === 'string' ? corpo : JSON.stringify(corpo)) : undefined }); } catch { throw Object.assign(new Error('O servidor do jogo não respondeu. O último salvamento continua guardado; abra o jogo de novo pelo atalho.'), { semServidor: true }); }
  const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.erro || `O servidor respondeu ${r.status}`); return d;
};
const folga = () => new Promise((ok) => setTimeout(ok));
/** O mundo em JSON, em pedaços de poucos milissegundos, para salvar sem engasgar a tela. A fonte precisa ser um retrato: não pode mudar no meio. */
export async function escreverAosPoucos(dados, { fatia = 5, agora = () => armazem.agora(), respirar = folga } = {}) {
  const s = []; let desde = agora(); const pausa = async () => { if (agora() - desde > fatia) { await respirar(); desde = agora(); } }; const FUNDO = { estado: 3, sistemas: 3, blocos: 1 };
  const abrir = async (v, fundo) => { if (fundo <= 0 || !v || typeof v !== 'object') { s.push(JSON.stringify(v) ?? 'null'); await pausa(); return; } if (Array.isArray(v)) { s.push('['); for (let i = 0; i < v.length; i += 64) { if (i) s.push(','); s.push(JSON.stringify(v.slice(i, i + 64)).slice(1, -1)); await pausa(); } s.push(']'); return; } s.push('{'); let n = 0; for (const k of Object.keys(v)) { if (v[k] === undefined || typeof v[k] === 'function') continue; s.push(`${n++ ? ',' : ''}${JSON.stringify(k)}:`); await abrir(v[k], fundo - 1); } s.push('}'); };
  s.push('{'); let n = 0; for (const k of Object.keys(dados)) { if (dados[k] === undefined) continue; s.push(`${n++ ? ',' : ''}${JSON.stringify(k)}:`); await abrir(dados[k], FUNDO[k] ?? 0); } s.push('}'); return s.join('');
}
const espera = new Map(); let insistindo = null, aoGuardar = null; const vez = new Map();
/** Um salvamento por vez em cada mundo: o mais velho nunca passa por cima do mais novo. */
const naVez = (id, f) => { const q = (vez.get(id) || Promise.resolve()).then(f, f); vez.set(id, q); const soltar = () => { if (vez.get(id) === q) vez.delete(id); }; q.then(soltar, soltar); return q; };
const gravar = (id, texto) => pedir('PUT', `salvos/${encodeURIComponent(id)}`, texto);
async function insistir() { while (espera.size) { await new Promise((ok) => { insistindo.acordar = ok; setTimeout(ok, insistindo.pausa); }); for (const [id, texto] of [...espera]) try { const foi = await naVez(id, async () => { if (espera.get(id) !== texto) return false; await gravar(id, texto); if (espera.get(id) === texto) espera.delete(id); return true; }); if (foi) aoGuardar?.(id); insistindo.pausa = 2000; } catch (e) { if (!e.semServidor) { espera.delete(id); aoGuardar?.(id, e); } else insistindo.pausa = Math.min(15000, insistindo.pausa * 1.5); } } insistindo = null; }
let ultimaFalha = '', repetidas = 0;
export const armazem = {
  /** [{ id, cabecalho, bytes, aviso?, estragado? }] do mais novo para o mais velho. estragado: não abre nem pela cópia; aviso: frase para mostrar no cartão. */
  listar: () => pedir('GET', 'salvos'),
  /** O salvamento inteiro. Vem com `aviso` (frase para o jogador) quando o último estava estragado e o servidor voltou para a cópia. */
  abrir: async (id) => { if (espera.has(id)) return JSON.parse(espera.get(id)); return pedir('GET', `salvos/${encodeURIComponent(id)}`); },
  /** A cópia de segurança: o salvamento de antes do último. Recusa se não houver. */
  abrirCopia: (id) => pedir('GET', `salvos/${encodeURIComponent(id)}/copia`),
  /** Relógio para salvar aos poucos: a página põe o dela (app.js), que conta milésimos. Não entra na partida. */
  agora: () => 0,
  /** Guarda. dados: o texto de sim.fotografar() ou o objeto de sim.salvar(). Sem servidor, recusa com o motivo e continua tentando por trás até conseguir (veja aoGuardarDepois). */
  guardar: (id, dados) => naVez(id, async () => { const texto = typeof dados === 'string' ? dados : await escreverAosPoucos(dados); try { const r = await gravar(id, texto); espera.delete(id); return r; } catch (e) { if (e.semServidor) { espera.set(id, texto); if (!insistindo) { insistindo = { pausa: 2000 }; insistir(); } throw Object.assign(new Error('O servidor do jogo não respondeu. A partida continua, e este salvamento vai sozinho assim que ele voltar. Não feche esta janela.'), { semServidor: true }); } throw e; } }),
  apagar: (id) => { espera.delete(id); return naVez(id, () => pedir('DELETE', `salvos/${encodeURIComponent(id)}`)); },
  /** Há salvamento esperando o servidor voltar? */
  get esperando() { return espera.size > 0; },
  /** fn(id, erro?) quando um salvamento atrasado enfim foi guardado (ou recusado). */
  aoGuardarDepois(fn) { aoGuardar = fn; },
  /** Manda uma falha da página para registros/erros.log. A mesma falha repetida só vai de vez em quando. */
  registrar: (erro) => { const s = String(erro).slice(0, 4000); if (s === ultimaFalha && ++repetidas % 50) return Promise.resolve(); if (s !== ultimaFalha) { ultimaFalha = s; repetidas = 0; } return pedir('POST', 'registro', { erro: s }).catch(() => {}); },
  /** [{ id, nome, autor, versao, descricao, ordem, ligado, arquivos, problema? }] da pasta mods/ */
  mods: () => pedir('GET', 'mods'),
  /** escolha: { ligado?, ordem? }. Vale da próxima vez que a página abrir. Devolve a lista nova. */
  escolherMod: (id, escolha) => pedir('PUT', `mods/${encodeURIComponent(id)}`, escolha),
  diario: () => pedir('GET', 'registro'), servidor: () => pedir('GET', 'estado'),
};
/** Abre um mundo sem esconder estrago: quando não é o último salvamento que vai abrir, a pessoa fica sabendo e escolhe antes.
    carregar(d) monta a partida; perguntar(texto) → Promise<bool>. Devolve a partida, ou null se ela preferiu não abrir. */
export async function abrirMundo(id, { carregar, perguntar, lugar = armazem }) {
  const { aviso, ...d } = await lugar.abrir(id); if (aviso && !(await perguntar(aviso))) return null;
  try { return await carregar(d); } catch (e) {
    if (!e.estragado) lugar.registrar(e.stack || e); const motivo = e.estragado ? e.message : t('tela.abrir.nao_montou'); const c = aviso ? null : await lugar.abrirCopia(id).catch(() => null); if (!c) throw new Error(`${motivo} ${t('tela.abrir.sem_copia')}`);
    const { aviso: _, ...copia } = c; if (!(await perguntar(`${motivo} ${t('tela.abrir.ha_copia', { dia: copia.cabecalho.dia ?? 1, hora: String(copia.cabecalho.relogio || '').replace(':', 'h') })}`))) return null; return carregar(copia);
  }
}
// Enquanto esta ligação existe, o servidor aberto pelo atalho sabe que ainda tem gente jogando. Sem ela, ele se encerra em 2 minutos.
if (typeof document !== 'undefined' && typeof EventSource !== 'undefined') { const vivo = new EventSource('/vivo'); vivo.addEventListener('open', () => insistindo?.acordar?.()); }
