import { saveDiceCollection, removeDiceCollection, type DiceCollectionExport } from '../hexatombe/diceCollections';
import { prepararMusica, type MusicaSessao } from './dependenciasMusica';
import { importarFichasSessao, desfazerFichasSessao, type FichaPacote } from './dependenciasFichas';
import { importarModelos, remapearModelos, desfazerModelos, type ModeloPacote } from './dependenciasModelos';
import { carregarArquivo, salvarArquivo, excluirArquivo } from '../lib/storage';
import { chaveArquivoCampanha, chaveEstadoCampanha, obterCampanha } from '../hexatombe/campaignLibrary';
import { integrarSessao, type EstadoCampanhaModular, type ConteudoSessao } from '../hexatombe/integrarSessao';
import type { PacoteModular } from './pacoteModular';

export type AnexoSessao = { chave: string; caminho: string; mime: string };
export type DadosSessao = ConteudoSessao & { arquivos: AnexoSessao[]; modelos?: ModeloPacote[]; fichas?:FichaPacote[]; cenarios3D?:Record<string,unknown>; musica?:MusicaSessao; colecao?:DiceCollectionExport };
/** Importação aditiva de estado e arquivos locais. Executar com as mesas fechadas. */
export async function importarSessaoLocal(id: string, pacote: PacoteModular): Promise<void> {
  if (pacote.manifesto.tipo !== 'sessao' || !obterCampanha(id)) throw Error('Campanha ou pacote incompatível.');
  const chave = chaveEstadoCampanha(id);
  const original = localStorage.getItem(chave);
  if (!original) throw Error('Abra e salve a campanha antes de importar.');
  const dados = pacote.conteudo as DadosSessao;
  if (!dados || !Array.isArray(dados.arquivos)) throw Error('Lista de anexos inválida.');
  integrarSessao(JSON.parse(original) as EstadoCampanhaModular, dados);
  const vistos = new Set<string>();
  const pendentes: { chave: string; blob: Blob }[] = [];
  for (const a of dados.arquivos) {
    if (!a || typeof a.chave !== 'string' || !/^[a-zA-Z0-9_:.\-]{1,250}$/.test(a.chave) || a.chave.startsWith('campanha:') || a.chave.startsWith('biblioteca:') || typeof a.mime !== 'string' || typeof a.caminho !== 'string' || !Object.hasOwn(pacote.anexos,a.caminho)) throw Error('Anexo inválido.');
    const destino = chaveArquivoCampanha(id,a.chave);
    if(vistos.has(destino)) throw Error('Anexo duplicado.');
    vistos.add(destino);
    const blob = new Blob([new Uint8Array(pacote.anexos[a.caminho])],{type:a.mime});
    const existente = await carregarArquivo(destino);
    if(existente) {
      const x = new Uint8Array(await existente.arrayBuffer()), y = new Uint8Array(await blob.arrayBuffer());
      if(existente.type!==blob.type || x.length!==y.length || x.some((v,i)=>v!==y[i])) throw Error('Conflito de anexo: '+a.chave);
    } else pendentes.push({chave:destino,blob});
  }
  const musica=dados.musica?prepararMusica(id,dados.musica,dados.cenas.map(c=>c.id)):[];
  const anterioresMusica=new Map(musica.map(([k])=>[k,localStorage.getItem(k)]));
  const gravados: string[] = [];
  const modelosCriados:string[]=[];
  const fichasCriadas:string[]=[];
  const cenariosGravados:string[]=[];
  let colecaoCriada:string|undefined;
  try {
    if(dados.colecao)colecaoCriada=(await saveDiceCollection(dados.colecao)).id;
    const mapa=await importarModelos(pacote,dados.modelos??[],modelosCriados);
    const anterior=JSON.parse(original) as EstadoCampanhaModular;
    const conteudo=remapearModelos(dados,mapa);
    await importarFichasSessao(pacote,conteudo.unidades,anterior.unidades,conteudo.fichas??[],fichasCriadas);
    const integrado=integrarSessao(anterior,conteudo);
    for(const a of pendentes) {
      if(await carregarArquivo(a.chave)) throw Error('Anexo alterado durante a importação.');
      await salvarArquivo(a.chave,a.blob);
      gravados.push(a.chave);
    }
    if(localStorage.getItem(chave)!==original) throw Error('A campanha mudou durante a importação.');
    for(const [cenaId,valor] of Object.entries(conteudo.cenarios3D??{})){if(!conteudo.cenas.some(c=>c.id===cenaId)||!/^[a-zA-Z0-9_-]+$/.test(cenaId))throw Error('Cenário 3D inválido.');const k='portal-mestre-cenario3d-v1:'+id+':'+cenaId;if(localStorage.getItem(k)!==null)throw Error('Conflito de cenário 3D.');localStorage.setItem(k,JSON.stringify(valor));cenariosGravados.push(k);}
    for(const [k,v] of musica)localStorage.setItem(k,v);
    localStorage.setItem(chave,JSON.stringify(integrado));
  } catch(e) {
    for(const [k,v] of anterioresMusica){if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v);}
    if(colecaoCriada)await removeDiceCollection(colecaoCriada);
    for(const k of cenariosGravados)localStorage.removeItem(k);
    for(const k of gravados.reverse()) await excluirArquivo(k);
    await desfazerFichasSessao(fichasCriadas);
    await desfazerModelos(modelosCriados);
    throw e;
  }
}
