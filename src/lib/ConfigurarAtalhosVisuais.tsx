import { useState } from 'react';
import { createPortal } from 'react-dom';
import { lerAtalhosVisuais, salvarAtalhosVisuais, normalizarTeclaVisual, rotuloAtalhoVisual, PADRAO_VISUAL, SLOTS_VISUAIS, rotuloSlotVisual } from './atalhosVisuais';
import './ConfigurarAtalhosVisuais.css';

export default function ConfigurarAtalhosVisuais(){
  const [aberto,abrir]=useState(false);
  const [atalhos,definir]=useState(lerAtalhosVisuais);
  const [aviso,informar]=useState('');
  const [aba,selecionarAba]=useState<'s'|'e'>('s');
  const [mostrarTodos,expandir]=useState(false);
  return <>
    <button type="button" title="Personalizar teclas das ações visuais" onClick={()=>{definir(lerAtalhosVisuais());informar('');abrir(true);}}>
      <span aria-hidden="true">⌨</span><strong>Atalhos</strong>
    </button>
    {aberto && createPortal(<div className="pm-atalhos-visuais-fundo" onMouseDown={e=>{if(e.target===e.currentTarget)abrir(false);}}>
      <section className="pm-atalhos-visuais" role="dialog" aria-modal="true" aria-label="Configurar atalhos visuais">
        <header><h2>Atalhos visuais</h2><button type="button" aria-label="Fechar" onClick={()=>abrir(false)}>×</button></header>
        <p>Clique no campo e pressione uma letra, número ou Shift + tecla. Os números funcionam também no teclado numérico.</p>
        <div className="pm-atalhos-abas" role="group" aria-label="Categoria de atalhos">
          <button type="button" aria-pressed={aba==='s'} onClick={()=>{selecionarAba('s');expandir(false);}}>Skins</button>
          <button type="button" aria-pressed={aba==='e'} onClick={()=>{selecionarAba('e');expandir(false);}}>Emotes / animações</button>
        </div>
        <p>{aba==='s'?'Troca de aparência 2D e/ou modelo 3D.':'Reproduz clipes do GLB sem trocar a aparência.'}</p>
        {SLOTS_VISUAIS.filter(slot=>slot.startsWith(aba)&&(mostrarTodos||Number(slot.slice(1))<=4||Boolean(atalhos[slot]))).map(slot=><div className="pm-atalhos-visuais-linha" key={slot}>
          <label htmlFor={'pm-atalho-'+slot}>{rotuloSlotVisual(slot)}</label>
          <input id={'pm-atalho-'+slot} readOnly value={rotuloAtalhoVisual(atalhos[slot]??'')} onKeyDown={e=>{
            if(e.key==='Tab')return;
            e.preventDefault();e.stopPropagation();
            if(e.key==='Escape'){e.currentTarget.blur();return;}
            if(e.key==='Backspace'||e.key==='Delete'){definir(a=>({...a,[slot]:''}));informar('');return;}
            if(['Shift','Control','Alt','Meta'].includes(e.key))return;
            const tecla=normalizarTeclaVisual(e.nativeEvent);
            if(!tecla){informar('Tecla reservada ou combinação indisponível.');return;}
            if(SLOTS_VISUAIS.some(s=>s!==slot && atalhos[s]===tecla)){informar('Essa tecla já está associada a outra ação.');return;}
            definir(a=>({...a,[slot]:tecla}));informar('');
          }}/>
          <button type="button" aria-label={'Desativar '+rotuloSlotVisual(slot)} onClick={()=>{definir(a=>({...a,[slot]:''}));informar('');}}>Limpar</button>
        </div>)}
        <button type="button" className="pm-atalhos-expandir" onClick={()=>expandir(v=>!v)}>{mostrarTodos?'Mostrar menos':'Mostrar todos os 12 atalhos + padrão'}</button>
        <small>W, A, S, D, F, R e combinações Ctrl/Alt/Meta estão reservados. A preferência fica neste navegador e não altera as ações de outros participantes.</small>
        {aviso && <p role="status">{aviso}</p>}
        <footer><button type="button" onClick={()=>{definir({...PADRAO_VISUAL});informar('');}}>Restaurar padrão</button><button type="button" onClick={()=>{try{salvarAtalhosVisuais(atalhos);abrir(false);}catch{informar('Não foi possível salvar neste navegador.');}}}>Salvar</button></footer>
      </section>
    </div>,document.body)}
  </>;
}
