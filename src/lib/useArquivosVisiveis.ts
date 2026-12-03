import { useEffect, useRef, useState } from 'react';
type Pedido={id:string;chave:string};
type Entrada={chave:string;revisao:number;url:string|undefined};
/** Mantém somente URLs necessárias. Reutiliza imagens que continuam em uso
 * quando a cena muda; a revisão força nova leitura de arquivos substituídos. */
export function useArquivosVisiveis(pedidos:readonly Pedido[],revisao:number,carregar:(chaves:readonly string[])=>Promise<(Blob|null)[]>){
  const assinatura=JSON.stringify(pedidos);
  const cache=useRef(new Map<string,Entrada>());
  const [urls,setUrls]=useState<Record<string,string>>({});
  useEffect(()=>{
    return ()=>{for(const e of cache.current.values())if(e.url)URL.revokeObjectURL(e.url);cache.current.clear();};
  },[]);
  useEffect(()=>{
    let ativo=true;
    const lista:Pedido[]=JSON.parse(assinatura);
    const ids=new Set(lista.map(p=>p.id));
    for(const [id,e] of cache.current)if(!ids.has(id)){if(e.url)URL.revokeObjectURL(e.url);cache.current.delete(id);}
    const mostrar=()=>{
      if(!ativo)return;
      const novo=Object.fromEntries([...cache.current].flatMap(([id,e])=>e.url?[[id,e.url]]:[]));
      setUrls(antigo=>Object.keys(antigo).length===Object.keys(novo).length&&Object.keys(novo).every(k=>antigo[k]===novo[k])?antigo:novo);
    };
    mostrar();
    const pendentes=lista.filter(p=>{const e=cache.current.get(p.id);return !e||e.chave!==p.chave||e.revisao!==revisao;});
    void(async()=>{
      for(let i=0;i<pendentes.length&&ativo;i+=12){
        const lote=pendentes.slice(i,i+12);
        try{
          const blobs=await carregar(lote.map(p=>p.chave));
          if(!ativo)return;
          lote.forEach((p,j)=>{
            const anterior=cache.current.get(p.id);
            const url=blobs[j]?URL.createObjectURL(blobs[j]!):undefined;
            cache.current.set(p.id,{chave:p.chave,revisao,url});
            if(anterior?.url)URL.revokeObjectURL(anterior.url);
          });
          mostrar();
        }catch{/* A miniatura padrão continua disponível; não trava o mapa. */}
      }
    })();
    return ()=>{ativo=false;};
  },[assinatura,revisao,carregar]);
  return urls;
}
