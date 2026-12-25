import { exportarItensSessao } from './dependenciasBibliotecas';
import { resolverImagemItem } from '../hexatombe/armazenamentoItens';
import { exportDiceCollection } from '../hexatombe/diceCollections';
import { selecionarMusica } from './dependenciasMusica';
import { exportarFichasSessao } from './dependenciasFichas';
import { exportarModelos } from './dependenciasModelos';
import { carregarArquivo, listarChavesArquivos } from '../lib/storage';
import { obterCampanha, chaveEstadoCampanha, chaveArquivoCampanha } from '../hexatombe/campaignLibrary';
import { gerarPacote, FORMATO_PACOTE, type PacoteModular } from './pacoteModular';
import type { DadosSessao } from './importarSessaoLocal';
/** Exporta uma seleção explícita de conteúdo e anexos, sem incluir outras campanhas. */
export async function exportarSessaoLocal(id: string, titulo: string, selecao: { cenas: string[]; unidades: string[]; paginasDiario: string[]; itens?:string[]; arquivos?: string[] }): Promise<Uint8Array> {
  if (!obterCampanha(id)) throw Error('Campanha não encontrada.');
  const raw = localStorage.getItem(chaveEstadoCampanha(id));
  if (!raw) throw Error('Campanha sem estado salvo.');
  const estado = JSON.parse(raw) as DadosSessao;
  function selecionar<T extends {id:string}>(lista:T[], ids:string[]):T[] {
    const selecionados = [...new Set(ids)].map(id => lista.find(x=>x.id===id));
    if(selecionados.some(x=>!x)) throw Error('Seleção contém identificador inexistente.');
    return selecionados as T[];
  }
  const dados: DadosSessao = { cenas: selecionar(estado.cenas,selecao.cenas), unidades: selecionar(estado.unidades,selecao.unidades), paginasDiario: selecionar(estado.paginasDiario,selecao.paginasDiario), arquivos: [] };
  dados.itensBiblioteca=await exportarItensSessao(selecao.itens??[]);
  for(const pagina of dados.paginasDiario as {id:string;imagem?:string}[])if(pagina.imagem)pagina.imagem=await resolverImagemItem(pagina.imagem);
  const pacote: PacoteModular = { manifesto:{format:FORMATO_PACOTE,version:1,tipo:'sessao',titulo,id:crypto.randomUUID()},conteudo:dados,anexos:Object.create(null) };
  const prefixo=id==='principal'?'':`campanha:${id}:`;
  const referencias=new Set<string>();
  function coletar(v:unknown){if(typeof v==='string')referencias.add(v);else if(Array.isArray(v))v.forEach(coletar);else if(v&&typeof v==='object')Object.entries(v).forEach(([k,x])=>{referencias.add(k);coletar(x);});}
  dados.musica=selecionarMusica(id,selecao.cenas);
  coletar(dados);
  const automaticos=(await listarChavesArquivos()).filter(k=>prefixo?k.startsWith(prefixo):!k.startsWith('campanha:')&&!k.startsWith('biblioteca:')).map(k=>k.slice(prefixo.length)).filter(k=>referencias.has(k)||k.split(':').slice(1).some(parte=>parte.length>=8&&referencias.has(parte)));
  for(const chave of new Set([...automaticos,...(selecao.arquivos??[]),...dados.musica.faixas.filter(f=>f.origem==='arquivo').map(f=>'audio:'+f.id)])){
    if(!/^[a-zA-Z0-9_:.\-]{1,250}$/.test(chave)||chave.startsWith('campanha:')||chave.startsWith('biblioteca:')) throw Error('Chave de anexo inválida.');
    const blob=await carregarArquivo(chaveArquivoCampanha(id,chave));
    if(!blob) throw Error('Anexo ausente: '+chave);
    const caminho='anexos/'+dados.arquivos.length+'.bin';
    dados.arquivos.push({chave,caminho,mime:blob.type});
    pacote.anexos[caminho]=new Uint8Array(await blob.arrayBuffer());
  }
  if(localStorage.getItem(chaveEstadoCampanha(id))!==raw) throw Error('Campanha alterada durante a exportação.');
  dados.cenarios3D=Object.create(null) as Record<string,unknown>;
  for(const cena of dados.cenas){const v=localStorage.getItem('portal-mestre-cenario3d-v1:'+id+':'+cena.id);if(v!==null)dados.cenarios3D[cena.id]=JSON.parse(v);}
  dados.fichas=await exportarFichasSessao(pacote,dados.unidades);
  const colecaoId=obterCampanha(id)?.colecaoId;
  if(colecaoId)dados.colecao=await exportDiceCollection(colecaoId);
  dados.modelos=await exportarModelos(pacote,dados);
  return gerarPacote(pacote);
}
