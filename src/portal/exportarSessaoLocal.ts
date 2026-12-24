import { carregarArquivo } from '../lib/storage';
import { obterCampanha, chaveEstadoCampanha, chaveArquivoCampanha } from '../hexatombe/campaignLibrary';
import { gerarPacote, FORMATO_PACOTE, type PacoteModular } from './pacoteModular';
import type { DadosSessao } from './importarSessaoLocal';
/** Exporta uma seleção explícita de conteúdo e anexos, sem incluir outras campanhas. */
export async function exportarSessaoLocal(id: string, titulo: string, selecao: { cenas: string[]; unidades: string[]; paginasDiario: string[]; arquivos: string[] }): Promise<Uint8Array> {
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
  const pacote: PacoteModular = { manifesto:{format:FORMATO_PACOTE,version:1,tipo:'sessao',titulo,id:crypto.randomUUID()},conteudo:dados,anexos:Object.create(null) };
  for(const chave of new Set(selecao.arquivos)){
    if(!/^[a-zA-Z0-9_:.\-]{1,250}$/.test(chave)||chave.startsWith('campanha:')||chave.startsWith('biblioteca:')) throw Error('Chave de anexo inválida.');
    const blob=await carregarArquivo(chaveArquivoCampanha(id,chave));
    if(!blob) throw Error('Anexo ausente: '+chave);
    const caminho='anexos/'+dados.arquivos.length+'.bin';
    dados.arquivos.push({chave,caminho,mime:blob.type});
    pacote.anexos[caminho]=new Uint8Array(await blob.arrayBuffer());
  }
  if(localStorage.getItem(chaveEstadoCampanha(id))!==raw) throw Error('Campanha alterada durante a exportação.');
  return gerarPacote(pacote);
}
