import { criarCampanha, removerCampanha, obterCampanha, chaveEstadoCampanha, chaveArquivoCampanha, type CampanhaEntrada } from '../hexatombe/campaignLibrary';
import { listarChavesArquivos, carregarArquivo, salvarArquivo, excluirArquivo } from '../lib/storage';
import { gerarPacote, FORMATO_PACOTE, type PacoteModular } from './pacoteModular';
import type { AnexoSessao } from './importarSessaoLocal';
type DadosCampanha={meta:CampanhaEntrada;estado:Record<string,unknown>;arquivos:AnexoSessao[]};
const chaveValida=(k:string)=>/^[a-zA-Z0-9_:.-]{1,250}$/.test(k)&&!k.startsWith('campanha:')&&!k.startsWith('biblioteca:');
export async function exportarCampanhaLocal(id:string){
 const meta=obterCampanha(id),raw=localStorage.getItem(chaveEstadoCampanha(id));
 if(!meta||!raw)throw Error('Abra e salve a campanha antes de exportar.');
 if(id==='principal')throw Error('A campanha legada requer migração antes da exportação completa.');
 const dados:DadosCampanha={meta,estado:JSON.parse(raw),arquivos:[]};
 const p:PacoteModular={manifesto:{format:FORMATO_PACOTE,version:1,tipo:'campanha',titulo:meta.titulo,id:crypto.randomUUID()},conteudo:dados,anexos:Object.create(null)};
 const prefixo='campanha:'+id+':';
 for(const k of await listarChavesArquivos()){if(!k.startsWith(prefixo))continue;const chave=k.slice(prefixo.length);if(!chaveValida(chave))throw Error('Chave de arquivo incompatível.');const blob=await carregarArquivo(k);if(!blob)throw Error('Arquivo ausente: '+chave);const caminho='anexos/'+dados.arquivos.length+'.bin';dados.arquivos.push({chave,caminho,mime:blob.type});p.anexos[caminho]=new Uint8Array(await blob.arrayBuffer());}
 if(localStorage.getItem(chaveEstadoCampanha(id))!==raw)throw Error('Campanha alterada durante a exportação.');
 return gerarPacote(p);
}
export async function importarCampanhaLocal(p:PacoteModular){
 const d=p.conteudo as DadosCampanha;
 if(p.manifesto.tipo!=='campanha'||!d?.meta||typeof d.meta.titulo!=='string'||!d.estado||!Array.isArray(d.estado.unidades)||!Array.isArray(d.estado.cenas)||!Array.isArray(d.arquivos))throw Error('Pacote de campanha inválido.');
 const vistos=new Set<string>();
 for(const a of d.arquivos){if(!a||typeof a.chave!=='string'||!chaveValida(a.chave)||vistos.has(a.chave)||typeof a.mime!=='string'||!Object.prototype.hasOwnProperty.call(p.anexos,a.caminho))throw Error('Anexo inválido.');vistos.add(a.chave);}
 const nova=criarCampanha({...d.meta,fichaIds:[],colecaoId:undefined});
 const gravados:string[]=[];
 try{for(const a of d.arquivos){const k=chaveArquivoCampanha(nova.id,a.chave);await salvarArquivo(k,new Blob([new Uint8Array(p.anexos[a.caminho])],{type:a.mime}));gravados.push(k);}localStorage.setItem(chaveEstadoCampanha(nova.id),JSON.stringify(d.estado));return nova;}
 catch(e){for(const k of gravados)await excluirArquivo(k);removerCampanha(nova.id);throw e;}
}
