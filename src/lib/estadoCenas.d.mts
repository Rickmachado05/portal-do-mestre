export type Registro = Record<string,unknown>;
export type ParteCena = {id:string;valor:Registro};
export type PartesEstado = {cabecalho:Registro;ordem:string[];cenas:ParteCena[]};
export function particionarEstado(estado:unknown):PartesEstado;
export function reunirEstado(partes:PartesEstado):Registro;
export function planejarGravacao(anterior:unknown,proximo:unknown):{cabecalhoAlterado:boolean;gravar:ParteCena[];excluir:string[]};
export function estadoEscala(opcoes?:{personagens?:number;cenas?:number;itens?:number;documentos?:number;tokens?:number}):Registro;
