import { useEffect, useId, useRef, useState, type ReactNode } from 'react';

/** Área rolável comum às janelas flutuantes. Não intercepta teclas de campos internos. */
export default function ConteudoJanela({children, titulo, oculto=false, className='', mostrarNavegacao=false}:{
  children:ReactNode; titulo:string; oculto?:boolean; className?:string; mostrarNavegacao?:boolean;
}) {
  const corpo=useRef<HTMLDivElement>(null);
  const id=useId();
  const [rolagem,setRolagem]=useState({excedente:false,inicio:true,fim:true,percentual:0});
  useEffect(()=>{
    const el=corpo.current;
    if(!el||oculto)return;
    let quadro=0;
    const medir=()=>{
      quadro=0;
      const limite=Math.max(0,el.scrollHeight-el.clientHeight);
      const excedente=el.clientHeight>0&&limite>2;
      const topo=Math.max(0,el.scrollTop);
      const proximo={excedente,inicio:topo<=2,fim:!excedente||topo>=limite-2,percentual:excedente?Math.min(100,Math.round(topo/limite*100)):0};
      setRolagem(anterior=>anterior.excedente===proximo.excedente&&anterior.inicio===proximo.inicio&&anterior.fim===proximo.fim&&anterior.percentual===proximo.percentual?anterior:proximo);
    };
    const agendar=()=>{if(!quadro)quadro=requestAnimationFrame(medir);};
    const resize=new ResizeObserver(agendar);
    const observar=()=>{resize.disconnect();resize.observe(el);for(const filho of el.children)resize.observe(filho);agendar();};
    const mutation=new MutationObserver(observar);
    mutation.observe(el,{childList:true,subtree:true,characterData:true});
    observar();
    el.addEventListener('scroll',agendar,{passive:true});
    el.addEventListener('load',agendar,true);
    return ()=>{cancelAnimationFrame(quadro);resize.disconnect();mutation.disconnect();el.removeEventListener('scroll',agendar);el.removeEventListener('load',agendar,true);};
  },[oculto]);
  function mover(direcao:number){
    const el=corpo.current;
    if(el)el.scrollBy({top:direcao*Math.max(40,Math.floor(el.clientHeight*.8)),behavior:'auto'});
  }
  return <>
    <div ref={corpo} id={id} className={`janela-conteudo pm-conteudo-rolavel ${className}`}
      style={oculto?{display:'none'}:undefined} tabIndex={oculto?-1:0} role="region" aria-label={`Conteúdo: ${titulo}`}
      onKeyDown={e=>{
        if(e.target!==e.currentTarget||e.ctrlKey||e.altKey||e.metaKey)return;
        const el=corpo.current;
        if(!el)return;
        const passos:Record<string,number>={ArrowUp:-40,ArrowDown:40,PageUp:-el.clientHeight*.8,PageDown:el.clientHeight*.8};
        if(e.key in passos){e.preventDefault();e.stopPropagation();el.scrollBy({top:passos[e.key]});}
        else if(e.key==='Home'||e.key==='End'){e.preventDefault();e.stopPropagation();el.scrollTo({top:e.key==='Home'?0:el.scrollHeight});}
      }}>
      {children}
    </div>
    {!oculto&&(mostrarNavegacao||rolagem.excedente)&&<div className="pm-janela-rolagem" role="group" aria-label={`Navegação: ${titulo}`}>
      <button type="button" aria-label="Subir conteúdo" aria-controls={id} disabled={rolagem.inicio} onClick={()=>mover(-1)}>▲ Subir</button>
      <span aria-label={`${rolagem.percentual}% da rolagem`}>{rolagem.percentual}%</span>
      <button type="button" aria-label="Descer conteúdo" aria-controls={id} disabled={rolagem.fim} onClick={()=>mover(1)}>Descer ▼</button>
    </div>}
  </>;
}
