import ConteudoJanela from '../lib/ConteudoJanela';
import { useEffect, useRef, useState, useSyncExternalStore, useId } from 'react';
import { createPortal } from 'react-dom';
import { PERFIS_GRAFICOS_3D, lerPerfilGrafico3D, definirPerfilGrafico3D, assinarPerfilGrafico3D, type PerfilGrafico3D } from './qualidadeGrafica3D';
import './OpcoesGraficas3D.css';

/** Mesmo painel para mestre e convidado. O renderer reage à preferência local. */
export default function OpcoesGraficas3D(){
  const [aberto,setAberto]=useState(false);
  const [expandido,setExpandido]=useState(false);
  useEffect(()=>{if(!aberto)setExpandido(false);},[aberto]);
  const perfil=useSyncExternalStore(assinarPerfilGrafico3D,lerPerfilGrafico3D,()=> 'original' as const);
  const id=useId();
  const botao=useRef<HTMLButtonElement>(null);
  const painel=useRef<HTMLElement>(null);
  useEffect(()=>{
    if(!aberto)return;
    const fechar=(e:KeyboardEvent)=>{
      if(e.key==='Escape'&&painel.current?.contains(document.activeElement)){
        e.preventDefault();e.stopPropagation();setAberto(false);botao.current?.focus();
      }
    };
    const fora=(e:PointerEvent)=>{
      if(e.target instanceof Node&&!painel.current?.contains(e.target)&&!botao.current?.contains(e.target))setAberto(false);
    };
    document.addEventListener('keydown',fechar,true);
    document.addEventListener('pointerdown',fora);
    return()=>{document.removeEventListener('keydown',fechar,true);document.removeEventListener('pointerdown',fora);};
  },[aberto]);
  return <>
    <button ref={botao} type="button" className={aberto?'ativo':''} aria-expanded={aberto} aria-controls={aberto?id:undefined} title="Qualidade gráfica 3D apenas deste navegador" onClick={()=>setAberto(v=>!v)}>
      <span aria-hidden="true">⚙</span><strong>Gráficos 3D</strong>
    </button>
    {aberto&&createPortal(
      <section ref={painel} id={id} className={`pm-grafica3d-painel ${expandido?'pm-grafica3d-expandido':''}`} aria-label="Configurações gráficas 3D">
        <header><div><small>PREFERÊNCIA LOCAL</small><h3>Gráficos 3D</h3></div><div className="pm-grafica3d-acoes"><button type="button" aria-pressed={expandido} aria-label={expandido?'Restaurar tamanho':'Expandir gráficos'} onClick={()=>setExpandido(v=>!v)}>{expandido?'❐':'□'}</button><button type="button" aria-label="Fechar gráficos" onClick={()=>{setAberto(false);botao.current?.focus();}}>×</button></div></header>
        <ConteudoJanela className="pm-grafica3d-corpo" titulo="Gráficos 3D">
        <p>Escolha a qualidade da sua mesa. A mudança é aplicada na hora e não altera a cena dos demais participantes.</p>
        <div className="pm-grafica3d-opcoes" role="group" aria-label="Perfil de qualidade">
          {(Object.keys(PERFIS_GRAFICOS_3D) as PerfilGrafico3D[]).map(chave=>{
            const p=PERFIS_GRAFICOS_3D[chave];
            return <button key={chave} type="button" aria-pressed={perfil===chave} onClick={()=>definirPerfilGrafico3D(chave)}><strong>{p.nome}{perfil===chave?' · ativo':''}</strong><small>{p.descricao}</small></button>;
          })}
        </div>
        <p className="pm-grafica3d-nota">Modelos, texturas, sombras, clima e visão permanecem intactos. O perfil Original recupera a resolução e a frequência anteriores.</p>
        </ConteudoJanela>
      </section>,document.body)}
  </>;
}
