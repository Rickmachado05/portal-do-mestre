import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { calcularRecorteFoto, FOTO_PADRAO, normalizarEnquadramentoFoto, type EnquadramentoFoto } from './enquadramentoFotoMestre';
type Props = { original: Blob; ajusteInicial: EnquadramentoFoto; ocupado: boolean; salvar: (a: EnquadramentoFoto) => void; cancelar: () => void };
export default function EditorFotoMestre({original,ajusteInicial,ocupado,salvar,cancelar}: Props) {
  const [url,setUrl] = useState('');
  const [dim,setDim] = useState<{w:number;h:number}>();
  const [erro,setErro] = useState('');
  const [ajuste,setAjuste] = useState(ajusteInicial);
  const drag = useRef<{id:number; x:number; y:number; a:EnquadramentoFoto} | null>(null);
  const preview = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const nova = URL.createObjectURL(original);
    setUrl(nova); setDim(undefined); setErro('');
    return () => URL.revokeObjectURL(nova);
  },[original]);
  const recorte = dim ? calcularRecorteFoto(dim.w,dim.h,ajuste) : null;
  const mudar = (v: Partial<EnquadramentoFoto>) => setAjuste(a => normalizarEnquadramentoFoto({...a,...v}));
  function iniciar(e: PointerEvent<HTMLDivElement>) {
    if (!dim || ocupado || e.button !== 0) return;
    drag.current = {id:e.pointerId,x:e.clientX,y:e.clientY,a:ajuste};
    e.currentTarget.setPointerCapture(e.pointerId); e.preventDefault();
  }
  function mover(e: PointerEvent<HTMLDivElement>) {
    const d=drag.current;
    if (!d || d.id!==e.pointerId || !dim || ocupado) return;
    const r=calcularRecorteFoto(dim.w,dim.h,d.a);
    const escala=r.lado/Math.max(1,e.currentTarget.clientWidth);
    mudar({x: dim.w-r.lado > .001 ? d.a.x-(e.clientX-d.x)*escala/(dim.w-r.lado):.5,
      y: dim.h-r.lado > .001 ? d.a.y-(e.clientY-d.y)*escala/(dim.h-r.lado):.5});
  }
  function parar(e: PointerEvent<HTMLDivElement>) {
    drag.current=null;
    if(e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  }
  return <section className="gm-foto-editor" aria-label="Ajustar foto do perfil">
    <h3>Ajustar foto do perfil</h3>
    <p>Arraste a imagem para enquadrar e use o zoom. A prévia circular representa seu avatar.</p>
    <div className="gm-foto-editor-layout">
      <div ref={preview} className="gm-foto-editor-previa" onPointerDown={iniciar} onPointerMove={mover} onPointerUp={parar} onPointerCancel={parar} onLostPointerCapture={()=>{drag.current=null;}}>
        {url && <img src={url} alt="Prévia da foto do mestre" draggable={false} onLoad={e=>{setDim({w:e.currentTarget.naturalWidth,h:e.currentTarget.naturalHeight});setErro('');}} onError={()=>setErro('Não foi possível abrir a imagem.')} style={recorte && dim ? {width:(100*dim.w/recorte.lado)+'%',height:(100*dim.h/recorte.lado)+'%',left:(-100*recorte.x/recorte.lado)+'%',top:(-100*recorte.y/recorte.lado)+'%',visibility:'visible'} : {visibility:'hidden'}} />}
      </div>
      <div className="gm-foto-editor-controles">
        <label>Zoom · {Math.round(ajuste.zoom*100)}%<input type="range" min="1" max="3" step=".01" value={ajuste.zoom} disabled={ocupado||!dim} onChange={e=>mudar({zoom:Number(e.target.value)})}/></label>
        <label>Horizontal<input type="range" min="0" max="1" step=".01" value={ajuste.x} disabled={ocupado||!dim||!recorte||dim.w-recorte.lado<.001} onChange={e=>mudar({x:Number(e.target.value)})}/></label>
        <label>Vertical<input type="range" min="0" max="1" step=".01" value={ajuste.y} disabled={ocupado||!dim||!recorte||dim.h-recorte.lado<.001} onChange={e=>mudar({y:Number(e.target.value)})}/></label>
        <button type="button" disabled={ocupado} onClick={()=>setAjuste({...FOTO_PADRAO})}>Restaurar enquadramento</button>
      </div>
    </div>
    {erro && <p role="alert">{erro}</p>}
    <div className="gm-backup-actions">
      <button className="gm-foto-editor-salvar" type="button" disabled={ocupado||!dim||!!erro} onClick={()=>salvar(ajuste)}>{ocupado?'Salvando…':'Salvar enquadramento'}</button>
      <button type="button" disabled={ocupado} onClick={cancelar}>Cancelar</button>
    </div>
  </section>;
}
