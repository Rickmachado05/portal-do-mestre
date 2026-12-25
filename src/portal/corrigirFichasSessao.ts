import { listarFichas, salvarOuAtualizarFicha, validarFicha, type FichaDados, type FichaRegistro } from '../hexatombe/fichasLibrary';
import { chaveEstadoCampanha } from '../hexatombe/campaignLibrary';
import type { EstadoCampanhaModular } from '../hexatombe/integrarSessao';

type MecanicaFicha = Pick<FichaDados,'name'|'hpMax'|'hpCurrent'|'manaMax'|'manaCurrent'|'ca'|'bonusAcerto'|'basicName'|'basicDamage'|'basicDescription'|'skills'>;
export type CorrecaoFicha = { origemId:string; unidadeId:string; nomeAnterior:string; dados:MecanicaFicha };
type Unidade = {id:string;nome?:string;tipo?:string;fichaId?:string;hp?:number;hpMax?:number;mana?:number;manaMax?:number;ca?:number;condicoes?:unknown[];turnoImpeto?:unknown};
const idValido=(v:unknown):v is string=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,140}$/.test(v);
export const placeholder=(d:FichaDados)=>d.papel==='inimigo' && !d.impeto && d.hpMax===1 && d.hpCurrent===1 && d.manaMax===0 && d.manaCurrent===0 && d.ca===0 && (d.bonusAcerto??0)===0 && !d.basicName && !d.basicDamage && !d.passiveName && !d.skills?.some(h=>h.name||h.effect);
export function mecanica(d:FichaDados):MecanicaFicha{return {name:d.name,hpMax:d.hpMax,hpCurrent:d.hpCurrent,manaMax:d.manaMax,manaCurrent:d.manaCurrent,ca:d.ca,bonusAcerto:d.bonusAcerto,basicName:d.basicName,basicDamage:d.basicDamage,basicDescription:d.basicDescription,skills:d.skills};}
export function igualMecanica(a:FichaDados,b:FichaDados){
 // Compare only rules, not icon/portrait/UI editing or current encounter HP.
 const regras=(d:FichaDados)=>[d.hpMax,d.manaMax,d.ca,d.bonusAcerto??0,d.basicName,d.basicDamage,d.basicDescription,d.skills?.map(h=>[h.name,h.type,h.cost,h.damage,h.effect,h.limits,h.ativacao,h.exigeCA])];
 return JSON.stringify(regras(a))===JSON.stringify(regras(b));
}
export function validarCorrecao(c:CorrecaoFicha):FichaDados{
 if(!c||!idValido(c.origemId)||!idValido(c.unidadeId)||typeof c.nomeAnterior!=='string'||!c.nomeAnterior.trim()||!c.dados)throw Error('Correção de ficha inválida.');
 const d=c.dados;
 if(typeof d.name!=='string'||!d.name.trim()||!Number.isInteger(d.hpMax)||d.hpMax<1||d.hpCurrent!==d.hpMax||d.manaMax!==0||d.manaCurrent!==0||!Number.isInteger(d.ca)||d.ca<0||d.ca>30||typeof d.bonusAcerto!=='number'||!Number.isInteger(d.bonusAcerto)||Math.abs(d.bonusAcerto)>9999||!d.basicName?.trim()||typeof d.basicDamage!=='string'||!d.basicDamage.trim()||!Array.isArray(d.skills)||d.skills.length<1||d.skills.length>5||d.skills.some(h=>!h||!h.name?.trim()||h.cost!==0||!['principal','buff'].includes(h.ativacao??'')||typeof h.exigeCA!=='boolean'))throw Error('Mecânica de correção inválida: '+c.nomeAnterior);
 return validarFicha({...d,element:'',class:'',papel:'inimigo',sistemaId:'impeto'});
}
/** Merge only the recovered mechanical fields, retaining local artwork and custom metadata. */
export function dadosCorrigidos(f:FichaRegistro,d:FichaDados,nomeAnterior:string):FichaDados{
 const notas=(f.dados.notasMestre??'').replace(/^Ficha provisória da Sessão II\. HP, CA e Energia ainda precisam de conferência; habilidades não inventadas\. Não usar em combate antes da revisão\.$/,'').trim();
 return {...f.dados,...mecanica(d),name:f.dados.name===nomeAnterior?d.name:f.dados.name,notasMestre:[notas,'Inimigo sem gasto de Energia. Recargas, limites, testes de resistência, efeitos temporários e críticos devem ser acompanhados pelo mestre.'].filter(Boolean).join('\n\n')};
}
/** Explicitly updates only the provisional records from the identified packet.
 * No creation, deletion, redistribution of inventory or replacement by display name. */
export async function corrigirFichasSessao(campanhaId:string,correcoes:CorrecaoFicha[]){
 if(!Array.isArray(correcoes)||!correcoes.length||correcoes.length>500)throw Error('Lista de correções inválida.');
 const chave=chaveEstadoCampanha(campanhaId),original=localStorage.getItem(chave);
 if(!original)throw Error('Abra e salve a campanha antes de corrigir as fichas.');
 const estado=JSON.parse(original) as EstadoCampanhaModular;
 if(estado.combateAtivo)throw Error('Encerre o combate antes de corrigir as fichas.');
 const ids=new Set<string>(),unidadeIds=new Set<string>();
 const validadas=correcoes.map(c=>{const d=validarCorrecao(c);if(ids.has(c.origemId)||unidadeIds.has(c.unidadeId))throw Error('Correção duplicada.');ids.add(c.origemId);unidadeIds.add(c.unidadeId);return {c,d};});
 const locais=await listarFichas();
 const alteradas:FichaRegistro[]=[];
 let unidades=estado.unidades as Unidade[],unidadesCorrigidas=0,ignoradas=0,jaCorrigidas=0;
 const avisos:string[]=[];
 try{
   for(const {c,d} of validadas){
     const f=locais.find(x=>x.dados.origemPacoteId===c.origemId||x.id===c.origemId);
     if(!f||f.dados.papel!=='inimigo'){ignoradas++;avisos.push(c.nomeAnterior+': ficha não localizada');continue;}
     const existenteCorrigida=igualMecanica(f.dados,d);
     if(!placeholder(f.dados)&&!existenteCorrigida){ignoradas++;avisos.push(c.nomeAnterior+': ficha editada, preservada');continue;}
     if(!existenteCorrigida){
       await salvarOuAtualizarFicha(dadosCorrigidos(f,d,c.nomeAnterior),f.id);
       alteradas.push(f);
     }else jaCorrigidas++;
     // Update only matching untouched units in the selected campaign. No change to
     // existing damage, conditions, inventory, positions or any player record.
     unidades=unidades.map(u=>{
       if(u.tipo!=='inimigo'||!(u.fichaId===f.id||(u.id===c.unidadeId&&!u.fichaId&&u.nome===c.nomeAnterior)))return u;
       if(u.hp!==1||u.hpMax!==1||u.mana!==0||u.manaMax!==0||u.ca!==0||u.condicoes?.length)return u;
       unidadesCorrigidas++;
       return {...u,fichaId:f.id,nome:u.nome===c.nomeAnterior?d.name:u.nome,hp:d.hpCurrent,hpMax:d.hpMax,mana:d.manaCurrent,manaMax:d.manaMax,ca:d.ca,turnoImpeto:undefined};
     });
   }
   if(localStorage.getItem(chave)!==original)throw Error('A campanha mudou durante a correção.');
   if(unidadesCorrigidas)localStorage.setItem(chave,JSON.stringify({...estado,unidades}));
   return {fichas:0,tokens:0,itens:0,reutilizados:0,corrigidas:alteradas.length,unidadesCorrigidas,jaCorrigidas,ignoradas,avisos};
 }catch(e){
   // Restore only sheets touched by this explicit operation.
   for(const f of alteradas.reverse())await salvarOuAtualizarFicha(f.dados,f.id);
   throw e;
 }
}
