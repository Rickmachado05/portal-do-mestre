export type EnquadramentoFoto = { zoom: number; x: number; y: number };
export const FOTO_PADRAO: EnquadramentoFoto = { zoom: 1, x: 0.5, y: 0.5 };
const limitar = (v: unknown, min: number, max: number, padrao: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(min,Math.min(max,v)) : padrao;
export function normalizarEnquadramentoFoto(v: unknown): EnquadramentoFoto {
  const a = v && typeof v === 'object' ? v as Partial<EnquadramentoFoto> : {};
  return { zoom: limitar(a.zoom,1,3,1), x: limitar(a.x,0,1,.5), y: limitar(a.y,0,1,.5) };
}
export function calcularRecorteFoto(w: number,h: number,valor: EnquadramentoFoto) {
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) throw new Error('Imagem inválida.');
  const a = normalizarEnquadramentoFoto(valor);
  const lado = Math.min(w,h)/a.zoom;
  return { lado, x:(w-lado)*a.x, y:(h-lado)*a.y };
}
