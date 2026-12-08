/** Apresentação dos efeitos existentes da campanha. Não altera regras de combate. */
export type TipoEfeitoCombate = 'buff' | 'debuff' | 'condicao';
export type EfeitoCombate = {
  id: string;
  nome: string;
  turnos: number;
  tipo?: TipoEfeitoCombate; // opcional para compatibilidade com campanhas anteriores
  origem?: string;
  detalhes?: string;
  chaveDebuff?: string;
  potenciaDebuff?: number;
  assinaturaDebuff?: string;
  impactosRestantes?: number;
  ultimaRodadaContada?: number;
};
export type DebuffAplicavel = {
  chave: string; nome: string; detalhes: string; turnos: number;
  potencia: number; assinatura: string; impactosRestantes?: number;
};
/** O mestre confirma a defesa antes de registrar. Não rola nem altera HP/EN. */
export function aplicarDebuffRegistrado(efeitos: EfeitoCombate[], novo: EfeitoCombate): EfeitoCombate[] {
  const anterior=efeitos.find(e=>e.chaveDebuff&&e.chaveDebuff===novo.chaveDebuff);
  if(!anterior)return [...efeitos,novo];
  if((novo.potenciaDebuff??0)<(anterior.potenciaDebuff??0))return efeitos;
  if((novo.potenciaDebuff??0)===(anterior.potenciaDebuff??0)){
    if(novo.assinaturaDebuff!==anterior.assinaturaDebuff)return efeitos;
    // Renovar o tempo não devolve impactos consumidos.
    return efeitos.map(e=>e.id===anterior.id?{...e,turnos:Math.max(e.turnos,novo.turnos)}:e);
  }
  return efeitos.map(e=>e.id===anterior.id?{...novo,ultimaRodadaContada:anterior.ultimaRodadaContada}:e);
}
export function consumirImpactoDebuff(efeitos: EfeitoCombate[], id: string): EfeitoCombate[] {
  return efeitos.flatMap(e=>e.id!==id||e.impactosRestantes===undefined?[e]:e.impactosRestantes<=1?[]:[{...e,impactosRestantes:e.impactosRestantes-1}]);
}
export function avancarDuracaoEfeitos(efeitos: EfeitoCombate[], rodada: number): EfeitoCombate[] {
  return efeitos.flatMap(e=>{
    if(e.chaveDebuff&&e.ultimaRodadaContada===rodada)return [e];
    if(e.turnos<=1)return [];
    return [{...e,turnos:e.turnos-1,...(e.chaveDebuff?{ultimaRodadaContada:rodada}:{})}];
  });
}
export function tipoEfeitoCombate(efeito: Pick<EfeitoCombate, 'tipo'>): TipoEfeitoCombate {
  return efeito.tipo === 'buff' || efeito.tipo === 'debuff' ? efeito.tipo : 'condicao';
}
export const ROTULOS_EFEITO: Record<TipoEfeitoCombate, string> = {
  buff: 'Bônus',
  debuff: 'Penalidade',
  condicao: 'Condição',
};
export const SIMBOLOS_EFEITO: Record<TipoEfeitoCombate, string> = {
  buff: '✦',
  debuff: '▼',
  condicao: '◆',
};
export function alterarDuracaoEfeito(
  efeitos: EfeitoCombate[],
  efeitoId: string,
  variacao: number,
): EfeitoCombate[] {
  return efeitos.map((efeito) =>
    efeito.id === efeitoId
      ? { ...efeito, turnos: Math.max(1, Math.min(99, Math.round(efeito.turnos + variacao))) }
      : efeito,
  );
}
