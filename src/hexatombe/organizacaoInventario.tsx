import {useState,useRef,type PointerEvent} from 'react';

type ItemVisual={id:string;nome:string;quantidade:number};
type Estado={escopo:string;ordem:string[];recolhidos:Set<string>};
const inicial=(escopo:string):Estado=>({escopo,ordem:[],recolhidos:new Set()});

/** Preferências de apresentação locais; não modificam o inventário compartilhado. */
export function useOrganizacaoInventario<T extends ItemVisual>(escopo:string,itens:T[]){
  const [estado,setEstado]=useState(()=>inicial(escopo));
  const atual=estado.escopo===escopo?estado:inicial(escopo);
  const [arrastando,setArrastando]=useState<string|null>(null);
  const [destino,setDestino]=useState<string|null>(null);
  const gesto=useRef<{id:string;pointer:number;escopo:string;lista:Element}|null>(null);
  const ids=new Map(itens.map(item=>[item.id,item]));
  const ordem=[...atual.ordem.filter(id=>ids.has(id)),...itens.map(i=>i.id).filter(id=>!atual.ordem.includes(id))];
  const ordenados=ordem.map(id=>ids.get(id)!);
  function alternar(id:string){
    setEstado(s=>{
      const e=s.escopo===escopo?s:inicial(escopo);
      const recolhidos=new Set(e.recolhidos);
      if(recolhidos.has(id))recolhidos.delete(id);else recolhidos.add(id);
      return {...e,recolhidos};
    });
  }
  function mover(id:string,alvo:string){
    const de=ordem.indexOf(id),para=ordem.indexOf(alvo);
    if(de<0||para<0||de===para)return;
    const nova=[...ordem];
    nova.splice(de,1);nova.splice(para,0,id);
    setEstado(s=>{
      const e=s.escopo===escopo?s:inicial(escopo);
      // Preserva as posições relativas dos itens ocultados pelos filtros.
      const completa=[...e.ordem,...ordem.filter(x=>!e.ordem.includes(x))];
      let n=0;
      return {...e,ordem:completa.map(x=>ids.has(x)?nova[n++]:x)};
    });
  }
  function vizinho(id:string,direcao:number){const i=ordem.indexOf(id);const alvo=ordem[i+direcao];if(alvo)mover(id,alvo);}
  function alvoDoEvento(e:PointerEvent<HTMLButtonElement>){
    const g=gesto.current;
    if(!g||g.pointer!==e.pointerId||g.escopo!==escopo)return null;
    const cartao=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-item-organizacao]');
    if(!cartao||cartao.parentElement!==g.lista)return null;
    return cartao.getAttribute('data-item-organizacao');
  }
  function iniciar(e:PointerEvent<HTMLButtonElement>,id:string){
    if(!e.isPrimary||e.button!==0)return;
    const lista=e.currentTarget.closest('.imp-itens-lista');
    if(!lista)return;
    e.preventDefault();e.stopPropagation();
    gesto.current={id,pointer:e.pointerId,escopo,lista};
    e.currentTarget.setPointerCapture(e.pointerId);setArrastando(id);
  }
  function moverPonteiro(e:PointerEvent<HTMLButtonElement>){
    if(gesto.current?.pointer!==e.pointerId)return;
    setDestino(alvoDoEvento(e));
  }
  function terminar(e:PointerEvent<HTMLButtonElement>,confirmar:boolean){
    const g=gesto.current;if(!g||g.pointer!==e.pointerId)return;
    const alvo=confirmar?alvoDoEvento(e):null;
    gesto.current=null;setArrastando(null);setDestino(null);
    if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);
    if(alvo&&g.escopo===escopo)mover(g.id,alvo);
  }
  return {ordenados,recolhidos:atual.recolhidos,alternar,ordem,vizinho,iniciar,moverPonteiro,terminar,
    arrastando:gesto.current?.escopo===escopo?arrastando:null,destino:gesto.current?.escopo===escopo?destino:null};
}

export function ControlesCartaoItem({item,organizacao}:{item:ItemVisual;organizacao:ReturnType<typeof useOrganizacaoInventario>}){
  const recolhido=organizacao.recolhidos.has(item.id),indice=organizacao.ordem.indexOf(item.id);
  return <div className="imp-item-abinha">
    <button type="button" className="imp-item-alca" title="Arraste para reorganizar ou use as setas do teclado"
      aria-label={`Reordenar ${item.nome}: arraste ou use as setas para cima e para baixo`}
      onPointerDown={e=>organizacao.iniciar(e,item.id)}
      onPointerMove={organizacao.moverPonteiro}
      onPointerUp={e=>organizacao.terminar(e,true)}
      onPointerCancel={e=>organizacao.terminar(e,false)}
      onLostPointerCapture={e=>organizacao.terminar(e,false)}
      onKeyDown={e=>{if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();e.stopPropagation();organizacao.vizinho(item.id,e.key==='ArrowUp'?-1:1);}}}>⠿</button>
    <button type="button" className="imp-item-mover" aria-label={`Subir ${item.nome}`} disabled={indice<=0} onClick={()=>organizacao.vizinho(item.id,-1)}>↑</button>
    <button type="button" className="imp-item-mover" aria-label={`Descer ${item.nome}`} disabled={indice>=organizacao.ordem.length-1} onClick={()=>organizacao.vizinho(item.id,1)}>↓</button>
    <span className="imp-item-abinha-qtd">×{item.quantidade}</span>
    <button type="button" className="imp-item-recolher" aria-expanded={!recolhido}
      aria-label={`${recolhido?'Expandir':'Recolher'} ${item.nome}`} onClick={()=>organizacao.alternar(item.id)}>{recolhido?'⌄ Expandir':'⌃ Recolher'}</button>
  </div>;
}
