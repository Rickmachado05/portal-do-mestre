import { useState } from 'react';
import { createPortal } from 'react-dom';
import { lerAtalhosVisuais, salvarAtalhosVisuais, normalizarTeclaVisual, rotuloAtalhoVisual, PADRAO_VISUAL, SLOTS_VISUAIS } from './atalhosVisuais';
import './ConfigurarAtalhosVisuais.css';
const nomes={'0':'Voltar ao padrão','1':'Ação visual 1','2':'Ação visual 2'} as const;
export default function ConfigurarAtalhosVisuais(){
  const [aberto,abrir]=useState(false);
  const [atalhos,definir]=useState(lerAtalhosVisuais);
  const [aviso,informar]=useState('');
  return <>
    <button type="button" title="Personalizar teclas das ações visuais" onClick={()=>{definir(lerAtalhosVisuais());informar('');abrir(true);}}>
      <span aria-hidden="true">⌨</span><strong>Atalhos</strong>
    </button>
    {aberto && createPortal(<div className="pm-atalhos-visuais-fundo" onMouseDown={e=>{if(e.target===e.currentTarget)abrir(false);}}>
      <section className="pm-atalhos-visuais" role="dialog" aria-modal="true" aria-label="Configurar atalhos visuais">
        <header><h2>Atalhos visuais</h2><button type="button" aria-label="Fechar" onClick={()=>abrir(false)}>×</button></header>
        <p>Clique no campo e pressione uma letra, número ou Shift + tecla. Os números funcionam também no teclado numérico.</p>
        {SLOTS_VISUAIS.map(slot=><div className="pm-atalhos-visuais-linha" key={slot}>
          <label htmlFor={'pm-atalho-'+slot}>{nomes[slot]}</label>
          <input id={'pm-atalho-'+slot} readOnly value={rotuloAtalhoVisual(atalhos[slot])} onKeyDown={e=>{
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
          <button type="button" aria-label={'Desativar '+nomes[slot]} onClick={()=>{definir(a=>({...a,[slot]:''}));informar('');}}>Limpar</button>
        </div>)}
        <small>W, A, S, D, F, R e combinações Ctrl/Alt/Meta estão reservados. A preferência fica neste navegador e não altera as ações de outros participantes.</small>
        {aviso && <p role="status">{aviso}</p>}
        <footer><button type="button" onClick={()=>{definir({...PADRAO_VISUAL});informar('');}}>Restaurar padrão</button><button type="button" onClick={()=>{try{salvarAtalhosVisuais(atalhos);abrir(false);}catch{informar('Não foi possível salvar neste navegador.');}}}>Salvar</button></footer>
      </section>
    </div>,document.body)}
  </>;
}
