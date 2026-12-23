// Deixa os módulos de render/ rodarem no Node: '/assets/...' aponta para jogo/assets.
import { registerHooks } from 'node:module';
const raiz = new URL('../../jogo/', import.meta.url);
registerHooks({ resolve(nome, ctx, prox) { return nome.startsWith('/assets/') || nome.startsWith('/render/') ? { url: new URL(nome.slice(1), raiz).href, format: 'module', shortCircuit: true } : prox(nome, ctx); } });
