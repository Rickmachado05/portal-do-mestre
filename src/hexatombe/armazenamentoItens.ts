import { estadoMesaStorage, aguardarEstadosSalvos } from '../lib/estadoMesaStorage';
import { carregarArquivo, salvarArquivo } from '../lib/storage.ts';
import { imagemConteudoValida } from './imagensItens.ts';

// Referência local imutável pelo conteúdo, não pelo ID do catálogo.
// A edição/exclusão de um modelo não modifica uma cópia já entregue.
const PREFIXO = 'biblioteca:imagem-item:';
type ReferenciaImagemItem = string & { readonly __referenciaImagemItem: unique symbol };
export const referenciaImagemItem = (v: unknown): v is ReferenciaImagemItem =>
  typeof v === 'string' && /^biblioteca:imagem-item:[a-f0-9]{64}$/.test(v);
const pendentes = new Map<string, Promise<string>>();
export async function arquivarImagemItem(valor?: string): Promise<string | undefined> {
  if (!valor || referenciaImagemItem(valor) || !imagemConteudoValida(valor)) return valor;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(valor));
  const chave = PREFIXO + Array.from(new Uint8Array(digest), (x) => x.toString(16).padStart(2, '0')).join('');
  let tarefa = pendentes.get(chave);
  if (!tarefa) {
    tarefa = (async () => {
      if (!(await carregarArquivo(chave))) {
        const [cabecalho, base64] = valor.split(',');
        const mime = cabecalho.slice(5, -7);
        const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
        await salvarArquivo(chave, new Blob([bytes], { type: mime }));
      }
      return chave;
    })();
    pendentes.set(chave, tarefa);
  }
  try { return await tarefa; } finally { if (pendentes.get(chave) === tarefa) pendentes.delete(chave); }
}
export async function resolverImagemItem(valor?: string): Promise<string | undefined> {
  if (!referenciaImagemItem(valor)) return valor;
  const blob = await carregarArquivo(valor);
  if (!blob) throw new Error('Imagem de inventário não encontrada. Verifique o backup.');
  return new Promise((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onload = () => typeof leitor.result === 'string' ? resolve(leitor.result) : reject(new Error('Imagem inválida.'));
    leitor.onerror = () => reject(leitor.error);
    leitor.readAsDataURL(blob);
  });
}
export async function prepararImagensInventario<T extends { imagem?: string; imagemConteudo?: string }>(item: T): Promise<T> {
  const [imagem, imagemConteudo] = await Promise.all([arquivarImagemItem(item.imagem), arquivarImagemItem(item.imagemConteudo)]);
  return { ...item, imagem, imagemConteudo };
}
export async function otimizarCapasLocais(): Promise<number> {
  const chave = 'hexatombe-campanhas-v1';
  const original = localStorage.getItem(chave);
  if (!original) return 0;
  const indice = JSON.parse(original);
  if (!Array.isArray(indice?.items)) return 0;
  let alteradas = 0;
  for (const campanha of indice.items) {
    if (!campanha || typeof campanha !== 'object' || !campanha.capa) continue;
    const capa = await arquivarImagemItem(campanha.capa);
    if (capa !== campanha.capa) { campanha.capa = capa; alteradas++; }
  }
  if (!alteradas) return 0;
  if (localStorage.getItem(chave) !== original) throw new Error('O índice de campanhas mudou. Feche as outras abas e tente novamente.');
  localStorage.setItem(chave, JSON.stringify(indice));
  window.dispatchEvent(new Event('hexatombe-campaigns-changed'));
  return alteradas;
}
export function chavesCampanhasLocais(): string[] {
  return estadoMesaStorage.chaves().filter((k) => k === 'hexatombe-mesa-v1' || k.startsWith('hexatombe-mesa-v2:'));
}
export async function otimizarInventariosLocais(): Promise<{ campanhas: number; imagens: number; caracteres: number; ignoradas: number }> {
  let campanhas = 0, imagens = 0, caracteres = 0, ignoradas = 0;
  for (const chave of chavesCampanhasLocais()) {
    const original = estadoMesaStorage.getItem(chave);
    if (!original) continue;
    const estado = JSON.parse(original);
    if (!Array.isArray(estado?.unidades)) continue;
    let alteradas = 0;
    for (const unidade of estado.unidades) {
      if (!Array.isArray(unidade?.itens)) continue;
      for (let i = 0; i < unidade.itens.length; i++) {
        const item = unidade.itens[i];
        if (!item || typeof item !== 'object') continue;
        const novo = await prepararImagensInventario(item);
        if (novo.imagem !== item.imagem || novo.imagemConteudo !== item.imagemConteudo) {
          alteradas += Number(novo.imagem !== item.imagem) + Number(novo.imagemConteudo !== item.imagemConteudo);
          unidade.itens[i] = novo;
        }
      }
    }
    if (Array.isArray(estado.paginasDiario)) {
      for (const pagina of estado.paginasDiario) {
        if (!pagina || typeof pagina !== 'object' || !pagina.imagem) continue;
        const imagem = await arquivarImagemItem(pagina.imagem);
        if (imagem !== pagina.imagem) { pagina.imagem = imagem; alteradas++; }
      }
    }
    if (!alteradas) continue;
    // Não sobrescrever uma mesa alterada durante a preparação dos anexos.
    if (estadoMesaStorage.getItem(chave) !== original) { ignoradas++; continue; }
    const compacto = JSON.stringify(estado);
    estadoMesaStorage.setItem(chave, compacto);
    await aguardarEstadosSalvos();
    campanhas++; imagens += alteradas; caracteres += original.length - compacto.length;
  }
  return { campanhas, imagens, caracteres, ignoradas };
}
