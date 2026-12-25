import { listarItens, salvarItem, excluirItem, CATEGORIAS, EFEITOS, type ModeloItem } from '../hexatombe/itensLibrary';
import { resolverImagemItem, arquivarImagemItem } from '../hexatombe/armazenamentoItens';
import { imagemItemValida, imagemConteudoValida } from '../hexatombe/imagensItens';
import { importarTokenBiblioteca, removerTokenBiblioteca } from '../lib/bibliotecaTokens';
import type { FichaPacote } from './dependenciasFichas';
import type { AnexoSessao } from './importarSessaoLocal';
import type { PacoteModular } from './pacoteModular';

type DadosItem = Pick<ModeloItem, 'nome'|'categoria'|'efeito'|'valor'|'descricao'|'consumivel'|'imagem'|'conteudo'|'imagemConteudo'>;
export type ItemPacote = { id: string; dados: DadosItem; diarioId?: string };
const identidade = (v: unknown): v is string => typeof v === 'string' && /^[a-zA-Z0-9_-]{1,140}$/.test(v);
const mimeToken = (v: string) => /^image\/(png|jpeg|webp|gif)$/.test(v);

export async function exportarItensSessao(ids: string[]): Promise<ItemPacote[]> {
  const itens = await listarItens();
  const resultado: ItemPacote[] = [];
  for (const id of new Set(ids)) {
    const item = itens.find(i => i.id === id);
    if (!item) throw Error('Item selecionado não encontrado: '+id);
    const { nome, categoria, efeito, valor, descricao, consumivel, conteudo } = item;
    const [imagem, imagemConteudo] = await Promise.all([resolverImagemItem(item.imagem), resolverImagemItem(item.imagemConteudo)]);
    resultado.push({id:item.origemPacoteId ?? item.id, dados:{nome,categoria,efeito,valor,descricao,consumivel,conteudo,imagem,imagemConteudo}, ...(item.origemDiarioId ? {diarioId:item.origemDiarioId}: {})});
  }
  return resultado;
}

export function validarItensPacote(itens: ItemPacote[]): void {
  if (!Array.isArray(itens) || itens.length > 2000) throw Error('Catálogo do pacote inválido.');
  const vistos = new Set<string>();
  for (const item of itens) {
    const d=item?.dados;
    if (!identidade(item?.id) || vistos.has(item.id) || !d || typeof d.nome!=='string' || !d.nome.trim() || d.nome.length>80
      || !Object.hasOwn(CATEGORIAS,d.categoria) || !Object.hasOwn(EFEITOS,d.efeito)
      || typeof d.valor!=='string' || d.valor.length>32 || typeof d.descricao!=='string' || d.descricao.length>650
      || typeof d.consumivel!=='boolean' || (d.conteudo!==undefined && (typeof d.conteudo!=='string'||d.conteudo.length>18000))
      || (d.imagem!==undefined && !imagemItemValida(d.imagem)) || (d.imagemConteudo!==undefined && !imagemConteudoValida(d.imagemConteudo))
      || (item.diarioId!==undefined && !identidade(item.diarioId))) throw Error('Item do pacote inválido.');
    vistos.add(item.id);
  }
}

export async function importarItensSessao(campanhaId:string,itens:ItemPacote[],criados:string[],paginas:{id:string}[]=[]):Promise<number> {
  validarItensPacote(itens);
  if (!itens.length) return 0;
  const atuais=await listarItens();
  let reutilizados=0;
  for (const item of itens) {
    const existente=atuais.find(i=>i.id===item.id || i.origemPacoteId===item.id);
    if(existente){reutilizados++;continue;}
    const {nome,categoria,efeito,valor,descricao,consumivel,conteudo,imagem,imagemConteudo}=item.dados;
    const dados={nome,categoria,efeito,valor,descricao,consumivel,conteudo,imagem:await arquivarImagemItem(imagem),imagemConteudo:await arquivarImagemItem(imagemConteudo)};
    // Reuse exact existing global models, never replace a manually edited entry based on its name.
    const igual=atuais.find(i=>i.nome===nome && i.categoria===categoria && i.efeito===efeito && i.valor===valor && i.descricao===descricao && i.consumivel===consumivel && (i.conteudo??'')===(conteudo??'') && (i.imagem??'')===(dados.imagem??'') && (i.imagemConteudo??'')===(dados.imagemConteudo??'') && (i.campanhaIds??(i.origemCampanhaId?[i.origemCampanhaId]:[])).length===0);
    if(igual){reutilizados++;continue;}
    const salvo=await salvarItem({...dados,origemPacoteId:item.id,campanhaIds:[],...(item.diarioId && paginas.some(p=>p.id===item.diarioId)?{origemCampanhaId:campanhaId,origemDiarioId:item.diarioId}:{})});
    criados.push(salvo.id);atuais.push(salvo);
  }
  return reutilizados;
}
type Unidade = { id:string; nome?:string; skins?:{id:string;nome?:string}[]; fichaId?:string };
/** Copies the original/alternate scene artwork and standard sheet tokens to the reusable collection. */
export async function importarTokensSessao(p:PacoteModular,unidades:Unidade[],arquivos:AnexoSessao[],fichas:FichaPacote[],criados:string[]):Promise<number> {
  const lista:{nome:string;caminho:string;mime:string}[]=[];
  for(const a of arquivos){
    if(!a.chave.startsWith('token:')&&!a.chave.startsWith('token-skin:'))continue;
    const [,uid,sid]=a.chave.split(':');const u=unidades.find(x=>x.id===uid);
    if(!u)continue;
    const skin=u.skins?.find(s=>s.id===sid);
    lista.push({nome:(u.nome??uid)+(sid?' — '+(skin?.nome??sid):''),caminho:a.caminho,mime:a.mime});
  }
  for(const f of fichas)if(f.token)lista.push({nome:f.ficha.nome,...f.token});
  let reused=0;
  const vistos=new Set<string>();
  for(const t of lista){
    if(vistos.has(t.caminho))continue;vistos.add(t.caminho);
    if(!mimeToken(t.mime)||!Object.hasOwn(p.anexos,t.caminho))throw Error('Arquivo de token inválido: '+t.nome);
    const {token,criado}=await importarTokenBiblioteca(new File([new Uint8Array(p.anexos[t.caminho])],t.nome,{type:t.mime}),t.nome);
    if(criado)criados.push(token.id);else reused++;
  }
  return reused;
}

export async function desfazerBibliotecas(tokens:string[],itens:string[]) {
  // Only records created in this operation. Shared immutable image blobs are retained.
  for(const id of itens.reverse())await excluirItem(id);
  for(const id of tokens.reverse())await removerTokenBiblioteca(id);
}
