export type ModoNomes3D = 'sempre' | 'hover' | 'oculto';
export function normalizarModoNomes3D(valor: unknown): ModoNomes3D {
  return valor === 'sempre' || valor === 'hover' ? valor : 'oculto';
}
export type NomeToken3D = { id: string; nome: string; modo: ModoNomes3D; ocultarNome?: boolean };
