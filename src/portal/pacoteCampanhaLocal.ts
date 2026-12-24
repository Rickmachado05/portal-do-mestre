import { exportDiceCollection, saveDiceCollection, removeDiceCollection, type DiceCollectionExport } from '../hexatombe/diceCollections';
import { exportarModelos, importarModelos, remapearModelos, desfazerModelos, type ModeloPacote } from './dependenciasModelos';
import { chaveTokenFicha } from '../lib/bibliotecaTokens';
import { buscarFicha, salvarFicha, excluirFicha, type FichaRegistro } from '../hexatombe/fichasLibrary';
import { atualizarCampanha, criarCampanha, removerCampanha, obterCampanha, chaveEstadoCampanha, chaveArquivoCampanha, type CampanhaEntrada } from '../hexatombe/campaignLibrary';
import { listarChavesArquivos, carregarArquivo, salvarArquivo, excluirArquivo } from '../lib/storage';
import { gerarPacote, FORMATO_PACOTE, type PacoteModular } from './pacoteModular';
import type { AnexoSessao } from './importarSessaoLocal';
const chavesExtras=(id:string)=>['portal-mestre-playlists-v13448:'+id,'hexatombe-mesa-musicas-v031:'+id,'rpg-painel-mestre-preparacao-v1:'+id,'rpg-painel-mestre-caderno-v2:'+id];
const prefixo3D=(id:string)=>'portal-mestre-cenario3d-v1:'+id+':';
type DadosCampanha={colecao?:DiceCollectionExport;modelos?:ModeloPacote[];tokensFicha?:{id:string;caminho:string;mime:string}[];fichas?:FichaRegistro[];extras?:Record<string,string>;meta:CampanhaEntrada;estado:Record<string,unknown>;arquivos:AnexoSessao[]};
const chaveValida=(k:string)=>/^[a-zA-Z0-9_:.-]{1,250}$/.test(k)&&!k.startsWith('campanha:')&&!k.startsWith('biblioteca:');
export async function exportarCampanhaLocal(id:string){
 const meta=obterCampanha(id),raw=localStorage.getItem(chaveEstadoCampanha(id));
 if(!meta||!raw)throw Error('Abra e salve a campanha antes de exportar.');
 if(id==='principal')throw Error('A campanha legada requer migração antes da exportação completa.');
 const dados:DadosCampanha={meta,estado:JSON.parse(raw),arquivos:[]};
 const p:PacoteModular={manifesto:{format:FORMATO_PACOTE,version:1,tipo:'campanha',titulo:meta.titulo,id:crypto.randomUUID()},conteudo:dados,anexos:Object.create(null)};
 dados.extras=Object.create(null) as Record<string,string>;
 for(const k of chavesExtras(id)){const v=localStorage.getItem(k);if(v!==null)dados.extras[k.replace(':'+id,':@campanha')]=v;}
 for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k?.startsWith(prefixo3D(id))){const v=localStorage.getItem(k);if(v!==null)dados.extras['portal-mestre-cenario3d-v1:@campanha:'+k.slice(prefixo3D(id).length)]=v;}}
 const ids=new Set(meta.fichaIds);
 for(const u of dados.estado.unidades as {fichaId?:string}[]){if(u.fichaId)ids.add(u.fichaId);}
 dados.fichas=[];
 for(const fid of ids){const f=await buscarFicha(fid);if(!f)throw Error('Ficha vinculada ausente: '+fid);dados.fichas.push(f);}
 dados.tokensFicha=[];
 for(const f of dados.fichas){const blob=await carregarArquivo(chaveTokenFicha(f.id));if(!blob){if(f.dados.temTokenPadrao)throw Error('Token de ficha ausente: '+f.nome);continue;}const caminho='anexos/ficha-'+dados.tokensFicha.length+'.bin';dados.tokensFicha.push({id:f.id,caminho,mime:blob.type});p.anexos[caminho]=new Uint8Array(await blob.arrayBuffer());}
 const prefixo='campanha:'+id+':';
 for(const k of await listarChavesArquivos()){if(!k.startsWith(prefixo))continue;const chave=k.slice(prefixo.length);if(!chaveValida(chave))throw Error('Chave de arquivo incompatível.');const blob=await carregarArquivo(k);if(!blob)throw Error('Arquivo ausente: '+chave);const caminho='anexos/'+dados.arquivos.length+'.bin';dados.arquivos.push({chave,caminho,mime:blob.type});p.anexos[caminho]=new Uint8Array(await blob.arrayBuffer());}
 if(localStorage.getItem(chaveEstadoCampanha(id))!==raw)throw Error('Campanha alterada durante a exportação.');
 if(meta.colecaoId)dados.colecao=await exportDiceCollection(meta.colecaoId);
 dados.modelos=await exportarModelos(p,[dados.estado,dados.fichas,Object.values(dados.extras??{}).map(v=>JSON.parse(v))]);
 return gerarPacote(p);
}
export async function importarCampanhaLocal(p:PacoteModular){
 const d=p.conteudo as DadosCampanha;
 if(p.manifesto.tipo!=='campanha'||!d?.meta||typeof d.meta.titulo!=='string'||!d.estado||!Array.isArray(d.estado.unidades)||!Array.isArray(d.estado.cenas)||!Array.isArray(d.arquivos))throw Error('Pacote de campanha inválido.');
 const vistos=new Set<string>();
 for(const a of d.arquivos){if(!a||typeof a.chave!=='string'||!chaveValida(a.chave)||vistos.has(a.chave)||typeof a.mime!=='string'||!Object.prototype.hasOwnProperty.call(p.anexos,a.caminho))throw Error('Anexo inválido.');vistos.add(a.chave);}
 const tokens=d.tokensFicha??[];
 if(!Array.isArray(tokens))throw Error('Tokens inválidos.');
 const idsTokens=new Set<string>();
 for(const t of tokens){if(!t||typeof t.id!=='string'||idsTokens.has(t.id)||typeof t.mime!=='string'||!/^image\/(png|jpeg|webp|gif)$/.test(t.mime)||!Object.prototype.hasOwnProperty.call(p.anexos,t.caminho)||!d.fichas?.some(f=>f.id===t.id))throw Error('Token de ficha inválido.');idsTokens.add(t.id);}
 const extras=Object.entries(d.extras??{});
 for(const [k,v] of extras){if(typeof v!=='string'||!(chavesExtras('@campanha').includes(k)||/^portal-mestre-cenario3d-v1:@campanha:[a-zA-Z0-9_-]+$/.test(k)))throw Error('Configuração de campanha inválida.');JSON.parse(v);}
 const nova=criarCampanha({...d.meta,fichaIds:[],colecaoId:undefined});
 const gravados:string[]=[];
 const fichasCriadas:string[]=[];
 const modelosCriados:string[]=[];
 let colecaoCriada:string|undefined;
 try{if(d.colecao){colecaoCriada=(await saveDiceCollection(d.colecao)).id;atualizarCampanha(nova.id,{colecaoId:colecaoCriada});}const modelos=await importarModelos(p,d.modelos??[],modelosCriados);d.estado=remapearModelos(d.estado,modelos);d.fichas=remapearModelos(d.fichas,modelos);const mapa=new Map<string,string>();for(const f of d.fichas??[]){if(!f||typeof f.id!=='string'||mapa.has(f.id))throw Error('Ficha inválida.');const novaFicha=await salvarFicha(f.dados);fichasCriadas.push(novaFicha.id);mapa.set(f.id,novaFicha.id);}for(const t of tokens){const fid=mapa.get(t.id);if(!fid)throw Error('Ficha do token ausente.');const k=chaveTokenFicha(fid);await salvarArquivo(k,new Blob([new Uint8Array(p.anexos[t.caminho])],{type:t.mime}));gravados.push(k);}for(const u of d.estado.unidades as {fichaId?:string}[]){if(u.fichaId){const novoId=mapa.get(u.fichaId);if(!novoId)throw Error('Ficha vinculada não incluída no pacote.');u.fichaId=novoId;}}atualizarCampanha(nova.id,{fichaIds:fichasCriadas});for(const a of d.arquivos){const k=chaveArquivoCampanha(nova.id,a.chave);await salvarArquivo(k,new Blob([new Uint8Array(p.anexos[a.caminho])],{type:a.mime}));gravados.push(k);}for(const [k,v] of extras)localStorage.setItem(k.replace(':@campanha',':'+nova.id),JSON.stringify(remapearModelos(JSON.parse(v),modelos)));localStorage.setItem(chaveEstadoCampanha(nova.id),JSON.stringify(d.estado));return nova;}
 catch(e){if(colecaoCriada)await removeDiceCollection(colecaoCriada);for(const fid of fichasCriadas)await excluirFicha(fid);for(const k of gravados)await excluirArquivo(k);for(const k of chavesExtras(nova.id))localStorage.removeItem(k);removerCampanha(nova.id);await desfazerModelos(modelosCriados);throw e;}
}
