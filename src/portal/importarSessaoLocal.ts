import { saveDiceCollection, removeDiceCollection, type DiceCollectionExport } from '../hexatombe/diceCollections';
import { prepararMusica, type MusicaSessao } from './dependenciasMusica';
import { completarFichasSessao, importarFichasSessao, desfazerFichasSessao, desfazerAtualizacoesFichas, type FichaPacote, type FichaCorrigidaImportada } from './dependenciasFichas';
import { importarModelos, remapearModelos, desfazerModelos, type ModeloPacote } from './dependenciasModelos';
import { carregarArquivo, salvarArquivo, excluirArquivo } from '../lib/storage';
import { chaveArquivoCampanha, chaveEstadoCampanha, obterCampanha, atualizarCampanha } from '../hexatombe/campaignLibrary';
import { integrarSessao, type EstadoCampanhaModular, type ConteudoSessao } from '../hexatombe/integrarSessao';
import type { PacoteModular } from './pacoteModular';
import { importarItensSessao, importarTokensSessao, desfazerBibliotecas, validarItensPacote, type ItemPacote } from './dependenciasBibliotecas';
import { sistemaDaCampanha } from '../hexatombe/sistemasRpg';
import { corrigirFichasSessao, type CorrecaoFicha } from './corrigirFichasSessao';
import type { FichaRegistro } from '../hexatombe/fichasLibrary';
import { arquivarImagemItem } from '../hexatombe/armazenamentoItens';

export type AnexoSessao = { chave: string; caminho: string; mime: string };
export type DadosSessao = ConteudoSessao & { arquivos: AnexoSessao[]; modelos?: ModeloPacote[]; fichas?:FichaPacote[]; cenarios3D?:Record<string,unknown>; musica?:MusicaSessao; colecao?:DiceCollectionExport; itensBiblioteca?:ItemPacote[]; correcoesFichas?:CorrecaoFicha[] };
/** Importação aditiva de estado e arquivos locais. Executar com as mesas fechadas. */
export async function importarSessaoLocal(id: string, pacote: PacoteModular, somenteBibliotecas=false): Promise<{fichas:number;tokens:number;itens:number;reutilizados:number;fichasAtualizadas?:number; unidadesAtualizadas?:number; corrigidas?:number;unidadesCorrigidas?:number;jaCorrigidas?:number;ignoradas?:number;avisos?:string[]}> {
  const executar=()=>integrarLocal(id,pacote,somenteBibliotecas);
  return typeof navigator!=='undefined'&&navigator.locks
    ? navigator.locks.request('portal-mestre-importacao-sessao',executar)
    : executar();
}
async function integrarLocal(id:string,pacote:PacoteModular,somenteBibliotecas:boolean) {
  const meta=obterCampanha(id);
  if (pacote.manifesto.tipo !== 'sessao' || !meta) throw Error('Campanha ou pacote incompatível.');
  const chave = chaveEstadoCampanha(id);
  const original = localStorage.getItem(chave);
  if (!original) throw Error('Abra e salve a campanha antes de importar.');
  const dados = pacote.conteudo as DadosSessao;
  if (!dados || !Array.isArray(dados.arquivos)) throw Error('Lista de anexos inválida.');
  if(!Array.isArray(dados.unidades)||!Array.isArray(dados.cenas)||!Array.isArray(dados.paginasDiario))throw Error('Conteúdo da sessão inválido.');
  if(dados.correcoesFichas!==undefined){
    if(dados.unidades.length||dados.cenas.length||dados.paginasDiario.length||dados.arquivos.length||dados.fichas?.length||dados.itensBiblioteca?.length||dados.modelos?.length||dados.colecao||dados.musica||Object.keys(dados.cenarios3D??{}).length||Object.keys(pacote.anexos).length)throw Error('Pacote de correção não pode incluir outros recursos.');
    return corrigirFichasSessao(id,dados.correcoesFichas);
  }
  validarItensPacote(dados.itensBiblioteca??[]);
  if(!somenteBibliotecas)integrarSessao(JSON.parse(original) as EstadoCampanhaModular, dados);
  const vistos = new Set<string>();
  const pendentes: { chave: string; blob: Blob }[] = [];
  for (const a of dados.arquivos) {
    if (!a || typeof a.chave !== 'string' || !/^[a-zA-Z0-9_:.\-]{1,250}$/.test(a.chave) || a.chave.startsWith('campanha:') || a.chave.startsWith('biblioteca:') || typeof a.mime !== 'string' || typeof a.caminho !== 'string' || !Object.hasOwn(pacote.anexos,a.caminho)) throw Error('Anexo inválido.');
    const destino = chaveArquivoCampanha(id,a.chave);
    if(vistos.has(destino)) throw Error('Anexo duplicado.');
    vistos.add(destino);
    const blob = new Blob([new Uint8Array(pacote.anexos[a.caminho])],{type:a.mime});
    if(somenteBibliotecas)continue;
    const existente = await carregarArquivo(destino);
    if(existente) {
      const x = new Uint8Array(await existente.arrayBuffer()), y = new Uint8Array(await blob.arrayBuffer());
      if(existente.type!==blob.type || x.length!==y.length || x.some((v,i)=>v!==y[i])) throw Error('Conflito de anexo: '+a.chave);
    } else pendentes.push({chave:destino,blob});
  }
  const musica=!somenteBibliotecas&&dados.musica?prepararMusica(id,dados.musica,dados.cenas.map(c=>c.id)):[];
  const anterioresMusica=new Map(musica.map(([k])=>[k,localStorage.getItem(k)]));
  const gravados: string[] = [];
  const modelosCriados:string[]=[];
  const fichasCriadas:string[]=[];
  const fichasAtualizadas:FichaRegistro[]=[];
  const correcoes:FichaCorrigidaImportada[]=[];
  const cenariosGravados:string[]=[];
  let colecaoCriada:string|undefined;
  const tokensCriados:string[]=[];
  const itensCriados:string[]=[];
  let vinculosAnteriores:string[]|undefined;
  try {
    if(!somenteBibliotecas&&dados.colecao)colecaoCriada=(await saveDiceCollection(dados.colecao)).id;
    const mapa=await importarModelos(pacote,dados.modelos??[],modelosCriados);
    const anterior=JSON.parse(original) as EstadoCampanhaModular;
    const conteudo=remapearModelos(dados,mapa);
    if(somenteBibliotecas&&anterior.combateAtivo&&dados.fichas?.some(f=>f.corrigirProvisoria))throw Error('Encerre o combate antes de corrigir as fichas.');
    const unidadesExistentes=somenteBibliotecas?[]:anterior.unidades;
    const fichas=await completarFichasSessao(pacote,conteudo.unidades,conteudo.arquivos,conteudo.fichas??[],unidadesExistentes,sistemaDaCampanha(meta)??'impeto');
    const vinculadas=await importarFichasSessao(pacote,conteudo.unidades,unidadesExistentes,fichas,fichasCriadas,fichasAtualizadas,correcoes);
    const tokensReutilizados=await importarTokensSessao(pacote,conteudo.unidades,conteudo.arquivos,fichas,tokensCriados);
    const itensReutilizados=await importarItensSessao(id,conteudo.itensBiblioteca??[],itensCriados,somenteBibliotecas?[]:conteudo.paginasDiario);
    const resultado={fichas:fichasCriadas.length,tokens:tokensCriados.length,itens:itensCriados.length,reutilizados:tokensReutilizados+itensReutilizados+vinculadas.length-fichasCriadas.length-fichasAtualizadas.length,fichasAtualizadas:fichasAtualizadas.length,unidadesAtualizadas:0};
    if(somenteBibliotecas){
      // Older imports may have the same NPC/enemy IDs but no linked sheets.
      // Only fill a missing link on an exact matching non-player unit, never replace its state.
      type UnidadeVinculo={id:string;nome?:string;tipo?:string;fichaId?:string;hp?:number;hpMax?:number;mana?:number;manaMax?:number;ca?:number;condicoes?:unknown[];turnoImpeto?:unknown};
      const novas=conteudo.unidades as UnidadeVinculo[];
      const links:string[]=[];
      const unidades=(anterior.unidades as UnidadeVinculo[]).map(u=>{
        const cor=correcoes.find(x=>x.unidadeId===u.id&&(u.fichaId===x.fichaId||!u.fichaId&&u.nome===x.nomeAnterior));
        if(cor&&u.tipo==='inimigo'&&u.hp===1&&u.hpMax===1&&u.mana===0&&u.manaMax===0&&u.ca===0&&!u.condicoes?.length&&!anterior.combateAtivo){
          resultado.unidadesAtualizadas++;links.push(cor.fichaId);
          const d=cor.dados;return {...u,fichaId:cor.fichaId,nome:u.nome===cor.nomeAnterior?d.name:u.nome,hp:d.hpCurrent,hpMax:d.hpMax,mana:d.manaCurrent,manaMax:d.manaMax,ca:d.ca,turnoImpeto:undefined};
        }
        if(u.fichaId||!['npc','inimigo'].includes(u.tipo??''))return u;
        const n=novas.find(x=>x.id===u.id&&x.tipo===u.tipo&&x.nome===u.nome&&x.fichaId);
        if(!n?.fichaId)return u;
        links.push(n.fichaId);return {...u,fichaId:n.fichaId};
      });
      if(links.length){
        if(localStorage.getItem(chave)!==original)throw Error('A campanha mudou durante a importação.');
        const metaAtual=obterCampanha(id);if(!metaAtual)throw Error('Campanha não encontrada.');
        const ids=[...new Set([...metaAtual.fichaIds,...links])];
        if(ids.length>500)throw Error('Limite de fichas vinculadas à campanha.');
        if(ids.length!==metaAtual.fichaIds.length){atualizarCampanha(id,{fichaIds:ids});vinculosAnteriores=metaAtual.fichaIds;}
        localStorage.setItem(chave,JSON.stringify({...anterior,unidades}));
      }
      return resultado;
    }
    // Archive diary images in the same content-addressed library as item images.
    for(const pagina of conteudo.paginasDiario as {id:string;imagem?:string}[]){
      if(pagina.imagem)pagina.imagem=await arquivarImagemItem(pagina.imagem);
    }
    const integrado=integrarSessao(anterior,conteudo);
    for(const a of pendentes) {
      if(await carregarArquivo(a.chave)) throw Error('Anexo alterado durante a importação.');
      await salvarArquivo(a.chave,a.blob);
      gravados.push(a.chave);
    }
    if(localStorage.getItem(chave)!==original) throw Error('A campanha mudou durante a importação.');
    for(const [cenaId,valor] of Object.entries(conteudo.cenarios3D??{})){if(!conteudo.cenas.some(c=>c.id===cenaId)||!/^[a-zA-Z0-9_-]+$/.test(cenaId))throw Error('Cenário 3D inválido.');const k='portal-mestre-cenario3d-v1:'+id+':'+cenaId;if(localStorage.getItem(k)!==null)throw Error('Conflito de cenário 3D.');localStorage.setItem(k,JSON.stringify(valor));cenariosGravados.push(k);}
    for(const [k,v] of musica)localStorage.setItem(k,v);
    const atualMeta=obterCampanha(id);
    if(!atualMeta)throw Error('Campanha não encontrada.');
    const novosVinculos=[...new Set([...atualMeta.fichaIds,...vinculadas])];
    if(novosVinculos.length>500)throw Error('Limite de fichas vinculadas à campanha.');
    if(novosVinculos.length!==atualMeta.fichaIds.length){
      atualizarCampanha(id,{fichaIds:novosVinculos});
      vinculosAnteriores=atualMeta.fichaIds;
    }
    if(localStorage.getItem(chave)!==original)throw Error('A campanha mudou durante a importação.');
    localStorage.setItem(chave,JSON.stringify(integrado));
    return resultado;
  } catch(e) {
    if(vinculosAnteriores)atualizarCampanha(id,{fichaIds:vinculosAnteriores});
    await desfazerBibliotecas(tokensCriados,itensCriados);
    for(const [k,v] of anterioresMusica){if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v);}
    if(colecaoCriada)await removeDiceCollection(colecaoCriada);
    for(const k of cenariosGravados)localStorage.removeItem(k);
    for(const k of gravados.reverse()) await excluirArquivo(k);
    await desfazerFichasSessao(fichasCriadas);
    await desfazerAtualizacoesFichas(fichasAtualizadas);
    await desfazerModelos(modelosCriados);
    throw e;
  }
}
