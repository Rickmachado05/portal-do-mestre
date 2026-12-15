/** Modificador de acerto independente do dano; fichas antigas usam zero. */
export function normalizarBonusAcerto(valor) {
  return typeof valor === 'number' && Number.isInteger(valor) && Math.abs(valor) <= 9999 ? valor : 0;
}
export function formulaAcerto(bonus) {
  const n = normalizarBonusAcerto(bonus);
  return '1d20' + (n > 0 ? '+' + n : n < 0 ? String(n) : '');
}
