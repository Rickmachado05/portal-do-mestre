import { buscarFicha, listarFichas, salvarFicha, salvarOuAtualizarFicha, excluirFicha, validarFicha, type FichaRegistro, type FichaDados } from '../hexatombe/fichasLibrary';
import { chaveTokenFicha } from '../lib/bibliotecaTokens';
import { carregarArquivo, salvarArquivo, excluirArquivo } from '../lib/storage';
import { processarImagemConteudoItem } from '../hexatombe/imagensItens';
import type { PacoteModular } from './pacoteModular';
import type { AnexoSessao } from './importarSessaoLocal';
import { placeholder, igualMecanica, validarCorrecao, dadosCorrigidos } from './corrigirFichasSessao';
export type FichaPacote={ficha:FichaRegistro;token?:{caminho:string;mime:string};corrigirProvisoria?:{nomeAnterior:string}};
export type FichaCorrigidaImportada={unidadeId:string;fichaId:string;nomeAnterior:string;dados:FichaDados};
type Unidade={id:string;fichaId?:string;nome?:string;tipo?:string;chefe?:boolean;elemento?:string;hp?:number;hpMax?:number;mana?:number;manaMax?:number;ca?:number;temToken?:boolean;temRetrato?:boolean};
const idValido=(id:unknown):id is string=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,140}$/.test(id);
export async function exportarFichasSessao(p:PacoteModular,unidades:Unidade[]):Promise<FichaPacote[]>{
 const resultado:FichaPacote[]=[];
 for(const id of new Set(unidades.flatMap(u=>u.fichaId?[u.fichaId]:[]))){const ficha=await buscarFicha(id);if(!ficha)throw Error('Ficha vinculada ausente: '+id);const item:FichaPacote={ficha};const blob=await carregarArquivo(chaveTokenFicha(id));if(blob){const caminho='anexos/ficha-'+resultado.length+'.bin';p.anexos[caminho]=new Uint8Array(await blob.arrayBuffer());item.token={caminho,mime:blob.type};}else if(ficha.dados.temTokenPadrao)throw Error('Token ausente: '+ficha.nome);resultado.push(item);}return resultado;
}
function validarToken(p:PacoteModular,item:FichaPacote){
 if(item.token&&(!/^image\/(png|jpeg|webp|gif)$/.test(item.token.mime)||!Object.hasOwn(p.anexos,item.token.caminho)))throw Error('Token de ficha inválido.');
 if(item.ficha.dados.temTokenPadrao&&!item.token)throw Error('Token padrão da ficha não incluído: '+item.ficha.nome);
}
/** Registers unlinked NPC/enemy records using their actual imported resources, never creates a player sheet by guess. */
export async function completarFichasSessao(p:PacoteModular,unidades:Unidade[],arquivos:AnexoSessao[],fichas:FichaPacote[],existentes:Unidade[],sistemaId:string){
 const existentesIds=new Set(existentes.map(u=>u.id));
 const out=[...fichas];
 for(const u of unidades){
   if(existentesIds.has(u.id)||u.fichaId||!['npc','inimigo'].includes(u.tipo??''))continue;
   const id='sessao-'+u.id;if(!idValido(id))throw Error('ID inválido para ficha de unidade.');
   const t=arquivos.find(a=>a.chave==='token:'+u.id);
   const r=arquivos.find(a=>a.chave==='retrato:'+u.id);
   let photo='';
   if(r&&Object.hasOwn(p.anexos,r.caminho)&&/^image\/(png|jpeg|webp)$/.test(r.mime)){
     photo=await processarImagemConteudoItem(new File([new Uint8Array(p.anexos[r.caminho])],u.nome??u.id,{type:r.mime}));
   }
   const dados:FichaDados=validarFicha({name:u.nome??u.id,element:u.elemento??'',class:'',papel:u.chefe?'chefe':u.tipo, sistemaId,
     hpMax:Math.max(1,u.hpMax??1),hpCurrent:u.hp??0,manaMax:u.manaMax??0,manaCurrent:u.mana??0,ca:u.ca??0,photo,
     temTokenPadrao:!!t,tokenPadraoAnimado:t?.mime==='image/gif',notasMestre:'Ficha de referência criada a partir da unidade importada. Revise habilidades e regras antes do combate.'});
   const agora=new Date().toISOString();u.fichaId=id;
   out.push({ficha:{id,nome:dados.name,dados,criadoEm:agora,atualizadoEm:agora},...(t?{token:{caminho:t.caminho,mime:t.mime}}:{})});
 }
 return out;
}
export async function importarFichasSessao(p:PacoteModular,unidades:Unidade[],existentes:Unidade[],fichas:FichaPacote[],criadas:string[],atualizadas:FichaRegistro[]=[],correcoes:FichaCorrigidaImportada[]=[]){
 if(!Array.isArray(fichas))throw Error('Fichas inválidas.');
 const entrada=new Map<string,FichaPacote>();
 for(const f of fichas){
   if(!f?.ficha||!idValido(f.ficha.id)||entrada.has(f.ficha.id))throw Error('Ficha de pacote inválida ou duplicada.');
   validarFicha(f.ficha.dados);validarToken(p,f);entrada.set(f.ficha.id,f);
 }
 const locais=await listarFichas();
 const ids=new Set(existentes.map(u=>u.id)),mapa=new Map<string,string>();
 for(const u of unidades){
   if(ids.has(u.id)||!u.fichaId)continue;
   const antigo=u.fichaId;let novo=mapa.get(antigo);
   if(!novo){
     const item=entrada.get(antigo);if(!item)throw Error('Ficha de nova unidade ausente: '+antigo);
     const origem=item.ficha.dados.origemPacoteId??antigo;
     if(!idValido(origem))throw Error('Identidade da ficha inválida.');
     const existente=locais.find(f=>f.id===antigo||f.id===origem||f.dados.origemPacoteId===origem);
     if(existente){
       novo=existente.id;
       // An explicit completed enemy sheet may upgrade a record from the previous
       // packet, but only with the same durable source identity and untouched rules.
       if(item.corrigirProvisoria!==undefined){
         if(u.tipo!=='inimigo'||item.ficha.dados.papel!=='inimigo')throw Error('Correção completa aceita apenas inimigos.');
         const d=validarCorrecao({origemId:origem,unidadeId:u.id,nomeAnterior:item.corrigirProvisoria.nomeAnterior,dados:item.ficha.dados});
         if((existente.dados.origemPacoteId===origem||existente.id===origem)&&existente.dados.papel==='inimigo'){
           if(placeholder(existente.dados)){
             const nova=await salvarOuAtualizarFicha(dadosCorrigidos(existente,d,item.corrigirProvisoria.nomeAnterior),existente.id);
             atualizadas.push(existente);locais[locais.indexOf(existente)]=nova;
             correcoes.push({unidadeId:u.id,fichaId:nova.id,nomeAnterior:item.corrigirProvisoria.nomeAnterior,dados:d});
           }else if(igualMecanica(existente.dados,d)){
             correcoes.push({unidadeId:u.id,fichaId:existente.id,nomeAnterior:item.corrigirProvisoria.nomeAnterior,dados:d});
           }
         }
       }
     }
     else {
       let d:FichaDados|undefined;
       if(item.corrigirProvisoria!==undefined){
         if(u.tipo!=='inimigo'||item.ficha.dados.papel!=='inimigo')throw Error('Correção completa aceita apenas inimigos.');
         d=validarCorrecao({origemId:origem,unidadeId:u.id,nomeAnterior:item.corrigirProvisoria.nomeAnterior,dados:item.ficha.dados});
       }
       const f=await salvarFicha({...item.ficha.dados,origemPacoteId:origem});novo=f.id;criadas.push(novo);locais.push(f);
       if(item.token){const t=item.token;await salvarArquivo(chaveTokenFicha(novo),new Blob([new Uint8Array(p.anexos[t.caminho])],{type:t.mime}));}
       if(d&&item.corrigirProvisoria)correcoes.push({unidadeId:u.id,fichaId:f.id,nomeAnterior:item.corrigirProvisoria.nomeAnterior,dados:d});
     }
     mapa.set(antigo,novo);
   }
   u.fichaId=novo;
 }
 return [...new Set(mapa.values())];
}
export async function desfazerFichasSessao(ids:string[]){for(const id of ids.reverse()){await excluirArquivo(chaveTokenFicha(id));await excluirFicha(id);}}

export async function desfazerAtualizacoesFichas(ids:FichaRegistro[]){for(const f of ids.reverse())await salvarOuAtualizarFicha(f.dados,f.id);}
