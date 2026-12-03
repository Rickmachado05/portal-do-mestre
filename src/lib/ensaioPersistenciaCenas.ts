import { atualizarBlobsAtomico, carregarArquivos } from './storage';
import { particionarEstado, reunirEstado, planejarGravacao, estadoEscala, type Registro, type ParteCena } from './estadoCenas.mjs';
const json=(v:unknown)=>new Blob([JSON.stringify(v)],{type:'application/json'});
async function ler(blob:Blob|null):Promise<unknown>{if(!blob)throw new Error('Partição não encontrada.');return JSON.parse(await blob.text());}
function igual(a:unknown,b:unknown):boolean {
  if(a===b)return true;
  if(Array.isArray(a)&&Array.isArray(b))return a.length===b.length&&a.every((v,i)=>igual(v,b[i]));
  if(a&&b&&typeof a==='object'&&typeof b==='object'&&!Array.isArray(a)&&!Array.isArray(b)){
    const x=a as Registro,y=b as Registro;const ks=Object.keys(x);return ks.length===Object.keys(y).length&&ks.every(k=>Object.hasOwn(y,k)&&igual(x[k],y[k]));
  }
  return false;
}
/** Escreve em chaves descartáveis, lê e compara. Nunca modifica a campanha real. */
export async function ensaiarPersistenciaCenas(estado:unknown=estadoEscala()){
  const partes=particionarEstado(estado);
  const prefixo='ensaio:estado-cenas:'+crypto.randomUUID()+':';
  const chave=(id:string)=>prefixo+'cena:'+encodeURIComponent(id);
  const meta=prefixo+'manifesto';
  const operacoes=[{chave:meta,blob:json({cabecalho:partes.cabecalho,ordem:partes.ordem})},...partes.cenas.map(c=>({chave:chave(c.id),blob:json(c.valor)}))];
  const inicio=performance.now();
  try{
    await atualizarBlobsAtomico(operacoes);
    const lerEstado=async()=>{
      const [manifesto]=await carregarArquivos([meta]);
      const m=await ler(manifesto) as {cabecalho:Registro;ordem:string[]};
      const blobs=await carregarArquivos(m.ordem.map(chave));
      const cenas:ParteCena[]=await Promise.all(blobs.map(async(blob,i)=>({id:m.ordem[i],valor:await ler(blob) as Registro})));
      return reunirEstado({...m,cenas});
    };
    if(!igual(estado,await lerEstado()))throw new Error('Divergência na leitura inicial.');
    const primeira=partes.cenas[0];
    const modificado=reunirEstado({...partes,cenas:partes.cenas.map(c=>c.id===primeira.id?{...c,valor:{...c.valor,nome:String(c.valor.nome)+' (ensaio)'}}:c)});
    const plano=planejarGravacao(estado,modificado);
    if(plano.cabecalhoAlterado||plano.gravar.length!==1||plano.excluir.length)throw new Error('Gravação incremental inválida.');
    await atualizarBlobsAtomico(plano.gravar.map(c=>({chave:chave(c.id),blob:json(c.valor)})));
    if(!igual(modificado,await lerEstado()))throw new Error('Divergência após atualização de uma cena.');
    return {cenas:partes.cenas.length,registros:operacoes.length,bytes:operacoes.reduce((s,o)=>s+o.blob.size,0),ms:Math.round(performance.now()-inicio)};
  }finally{
    await atualizarBlobsAtomico(operacoes.map(o=>({chave:o.chave,blob:null})));
  }
}
