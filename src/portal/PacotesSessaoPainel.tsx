import { exportarCampanhaLocal, importarCampanhaLocal } from './pacoteCampanhaLocal';
import './PacotesSessaoPainel.css';
import { useEffect, useState } from 'react';
import { listarItens, type ModeloItem } from '../hexatombe/itensLibrary';
import { type CampanhaMeta, chaveEstadoCampanha } from '../hexatombe/campaignLibrary';
import { lerPacote } from './pacoteModular';
import { importarSessaoLocal, type DadosSessao } from './importarSessaoLocal';
import { exportarSessaoLocal } from './exportarSessaoLocal';
type Entrada = {id:string; nome?:string; titulo?:string};
export default function PacotesSessaoPainel({campanhas}:{campanhas:CampanhaMeta[]}) {
  const [id,setId]=useState('');
  const [modo,setModo]=useState<'sessao'|'campanha'>('sessao');
  const [mensagem,setMensagem]=useState('');
  const [ocupado,setOcupado]=useState(false);
  const [arquivo,setArquivo]=useState<File|null>(null);
  const [selecionados,setSelecionados]=useState<string[]>([]);
  const [titulo,setTitulo]=useState('Nova sessão');
  const [somenteBibliotecas,setSomenteBibliotecas]=useState(false);
  const [itens,setItens]=useState<ModeloItem[]>([]);
  useEffect(()=>{let ativo=true;const ler=()=>void listarItens().then(lista=>{if(ativo)setItens(lista);}).catch(()=>{if(ativo)setMensagem('Não foi possível carregar o catálogo de itens.');});ler();window.addEventListener('portal-mestre-itens-alterados',ler);return()=>{ativo=false;window.removeEventListener('portal-mestre-itens-alterados',ler);};},[]);
  let estado: {cenas?:Entrada[]; unidades?:Entrada[]; paginasDiario?:Entrada[]}={};
  try {estado=JSON.parse(localStorage.getItem(chaveEstadoCampanha(id))||'{}');} catch { /* estado inválido */ }
  const grupos = [['cenas',estado.cenas],['unidades',estado.unidades],['paginasDiario',estado.paginasDiario],['itens',itens]] as const;
  async function executar(acao:()=>Promise<void>){setOcupado(true);setMensagem('');try{await acao();}catch(e){setMensagem(e instanceof Error?e.message:String(e));}finally{setOcupado(false);}}
  return <section className="pm-pacotes">
    <header className="pm-pacotes-header"><span>GESTÃO DE CONTEÚDO</span><h2>Pacotes de campanha e sessão</h2><p>Prepare novas aventuras e preserve o progresso da sua mesa.</p></header>
    <p>Feche as mesas abertas e faça um backup antes de testar. Use uma campanha de teste durante a homologação.</p>
    <div className="pm-pacotes-modos"><button type="button" aria-pressed={modo==='sessao'} onClick={()=>{setModo('sessao');setArquivo(null);}} disabled={ocupado}>Sessões</button><button type="button" aria-pressed={modo==='campanha'} onClick={()=>{setModo('campanha');setArquivo(null);}} disabled={ocupado}>Campanhas</button></div><label>Campanha <select disabled={ocupado} value={id} onChange={e=>{setId(e.target.value);setSelecionados([]);}}><option value="">Selecione</option>{campanhas.map(c=><option key={c.id} value={c.id}>{c.titulo}</option>)}</select></label>
    {modo==='campanha'?<div className="pm-pacotes-grid"><div className="pm-pacotes-card"><h3>Importar campanha</h3><p>Cria uma campanha independente.</p><input type="file" accept=".zip" onChange={e=>setArquivo(e.target.files?.[0]??null)}/><button disabled={!arquivo||ocupado} onClick={()=>void executar(async()=>{if(!arquivo)return;if(arquivo.size>420*1024*1024)throw Error('Arquivo muito grande.');const p=lerPacote(new Uint8Array(await arquivo.arrayBuffer()));if(!window.confirm('Criar uma nova campanha?'))return;const nova=await importarCampanhaLocal(p);setMensagem('Campanha criada: '+nova.titulo);})}>Importar campanha</button></div><div className="pm-pacotes-card"><h3>Exportar campanha</h3><p>Inclui estado, anexos locais, fichas, tokens, modelos vinculados e coleção de dados.</p><button disabled={!id||ocupado} onClick={()=>void executar(async()=>{const zip=await exportarCampanhaLocal(id);const url=URL.createObjectURL(new Blob([new Uint8Array(zip)],{type:'application/zip'}));const a=document.createElement('a');a.href=url;a.download='campanha.zip';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);setMensagem('Campanha exportada.');})}>Exportar campanha</button></div></div>:<details open><summary>Gerenciar importação e exportação</summary><div className="pm-pacotes-grid"><div className="pm-pacotes-card"><h3>↓ Importar sessão</h3><p>Integre a sessão e registre personagens, tokens, itens e documentos nas bibliotecas.</p>
    <input type="file" accept=".zip" disabled={ocupado} onChange={e=>setArquivo(e.target.files?.[0]??null)}/>
    <label><input type="checkbox" checked={somenteBibliotecas} disabled={ocupado} onChange={e=>setSomenteBibliotecas(e.target.checked)}/> Somente bibliotecas (sem duplicar cenas)</label>
    <button disabled={!id||!arquivo||ocupado} onClick={()=>void executar(async()=>{if(!arquivo)return;if(arquivo.size>420*1024*1024)throw Error('Arquivo muito grande.');const p=lerPacote(new Uint8Array(await arquivo.arrayBuffer()));const correcao=(p.conteudo as DadosSessao)?.correcoesFichas!==undefined;if(!window.confirm(correcao?'Corrigir os atributos e técnicas das fichas provisórias identificadas, preservando fichas editadas e jogadores?':somenteBibliotecas?'Registrar recursos nas bibliotecas e vincular NPCs/inimigos ainda sem ficha, sem alterar cenas ou inventários?':'Integrar '+p.manifesto.titulo+' à campanha selecionada e registrar recursos nas bibliotecas?'))return;const r=await importarSessaoLocal(id,p,somenteBibliotecas);if(r.corrigidas!==undefined){setMensagem(r.corrigidas+' fichas corrigidas, '+r.unidadesCorrigidas+' unidades atualizadas; '+r.jaCorrigidas+' já corrigidas; '+r.ignoradas+' preservadas ou não localizadas.'+(r.avisos?.length?' '+r.avisos.join('; '):''));return;}setMensagem((somenteBibliotecas?'Bibliotecas atualizadas. ':'Sessão integrada. ')+r.fichas+' fichas, '+r.tokens+' tokens, '+r.itens+' itens/documentos cadastrados; '+r.reutilizados+' recursos reutilizados.'+(r.fichasAtualizadas?' '+r.fichasAtualizadas+' fichas provisórias corrigidas.':'')+(r.unidadesAtualizadas?' '+r.unidadesAtualizadas+' unidades atualizadas.':''));})}>{somenteBibliotecas?'Importar bibliotecas':'Importar sessão'}</button>
    </div><div className="pm-pacotes-card"><h3>↑ Exportar sessão</h3><p>Escolha o conteúdo que deseja compartilhar.</p>
    <input value={titulo} onChange={e=>setTitulo(e.target.value)} placeholder="Título da sessão"/>
    {id&&grupos.map(([grupo,itens])=><fieldset key={grupo}><legend>{grupo}</legend>{(itens??[]).map(item=>{const chave=grupo+':'+item.id;return <label key={chave} style={{display:'block'}}><input type="checkbox" checked={selecionados.includes(chave)} onChange={e=>setSelecionados(s=>e.target.checked?[...s,chave]:s.filter(x=>x!==chave))}/>{item.nome??('titulo' in item?item.titulo:undefined)??item.id}</label>;})}</fieldset>)}
    <p className="pm-pacotes-recursos">✓ Arquivos locais vinculados são incluídos automaticamente. Modelos 3D referenciados e itens/documentos selecionados também são incluídos.</p>
    <button disabled={!id||!selecionados.length||ocupado} onClick={()=>void executar(async()=>{const ids=(g:string)=>selecionados.filter(x=>x.startsWith(g+':')).map(x=>x.slice(g.length+1));const zip=await exportarSessaoLocal(id,titulo,{cenas:ids('cenas'),unidades:ids('unidades'),paginasDiario:ids('paginasDiario'),itens:ids('itens')});const url=URL.createObjectURL(new Blob([new Uint8Array(zip)],{type:'application/zip'}));const a=document.createElement('a');a.href=url;a.download='sessao.zip';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);setMensagem('Pacote exportado.');})}>Exportar sessão</button>
    </div></div></details>}<p role="status">{ocupado?'Processando…':mensagem}</p>
  </section>;
}
