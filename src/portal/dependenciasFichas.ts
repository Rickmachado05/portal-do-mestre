import { buscarFicha, salvarFicha, excluirFicha, type FichaRegistro } from '../hexatombe/fichasLibrary';
import { chaveTokenFicha } from '../lib/bibliotecaTokens';
import { carregarArquivo, salvarArquivo, excluirArquivo } from '../lib/storage';
import type { PacoteModular } from './pacoteModular';
export type FichaPacote={ficha:FichaRegistro;token?:{caminho:string;mime:string}};
type Unidade={id:string;fichaId?:string};
export async function exportarFichasSessao(p:PacoteModular,unidades:Unidade[]):Promise<FichaPacote[]>{
 const resultado:FichaPacote[]=[];
 for(const id of new Set(unidades.flatMap(u=>u.fichaId?[u.fichaId]:[]))){const ficha=await buscarFicha(id);if(!ficha)throw Error('Ficha vinculada ausente: '+id);const item:FichaPacote={ficha};const blob=await carregarArquivo(chaveTokenFicha(id));if(blob){const caminho='anexos/ficha-'+resultado.length+'.bin';p.anexos[caminho]=new Uint8Array(await blob.arrayBuffer());item.token={caminho,mime:blob.type};}else if(ficha.dados.temTokenPadrao)throw Error('Token ausente: '+ficha.nome);resultado.push(item);}return resultado;
}
export async function importarFichasSessao(p:PacoteModular,unidades:Unidade[],existentes:Unidade[],fichas:FichaPacote[],criadas:string[]){
 const ids=new Set(existentes.map(u=>u.id)),mapa=new Map<string,string>();
 for(const u of unidades){if(ids.has(u.id)||!u.fichaId)continue;const antigo=u.fichaId;let novo=mapa.get(antigo);if(!novo){const item=fichas.find(f=>f.ficha.id===antigo);if(!item)throw Error('Ficha de nova unidade ausente: '+antigo);const f=await salvarFicha(item.ficha.dados);novo=f.id;criadas.push(novo);mapa.set(antigo,novo);if(item.token){const t=item.token;if(!/^image\/(png|jpeg|webp|gif)$/.test(t.mime)||!Object.prototype.hasOwnProperty.call(p.anexos,t.caminho))throw Error('Token inválido.');await salvarArquivo(chaveTokenFicha(novo),new Blob([new Uint8Array(p.anexos[t.caminho])],{type:t.mime}));}}u.fichaId=novo;}
}
export async function desfazerFichasSessao(ids:string[]){for(const id of ids.reverse()){await excluirArquivo(chaveTokenFicha(id));await excluirFicha(id);}}
