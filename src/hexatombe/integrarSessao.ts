/** Núcleo de integração incremental de sessões. Não modifica o armazenamento. */
export type RegistroComId = { id: string };
export type EstadoCampanhaModular = {
  unidades: RegistroComId[];
  cenas: RegistroComId[];
  paginasDiario: RegistroComId[];
  combateAtivo: boolean;
};
export type ConteudoSessao = Pick<EstadoCampanhaModular, 'unidades' | 'cenas' | 'paginasDiario'>;
function acrescentar<T extends RegistroComId>(atuais: T[], novos: T[], campo: string): T[] {
  const ids = new Set(atuais.map(x => x.id));
  const recebidos = new Set<string>();
  const resultado = [...atuais];
  for (const item of novos) {
    if (!item || typeof item.id !== 'string' || !item.id.trim() || recebidos.has(item.id))
      throw new Error('Identificador inválido ou duplicado: ' + campo);
    recebidos.add(item.id);
    if (ids.has(item.id)) {
      if (campo === 'unidades') continue;
      throw new Error('Conflito de identificador em ' + campo + ': ' + item.id);
    }
    resultado.push(item);
  }
  return resultado;
}
/** Preserva recursos, inventário, histórico, cena ativa e demais campos existentes.
 * Conflitos de cenas e diário são rejeitados; unidades existentes nunca são substituídas.
 * A validação de anexos e referências deve ocorrer antes da persistência.
 */
export function integrarSessao<T extends EstadoCampanhaModular>(atual: T, sessao: ConteudoSessao): T {
  if (atual.combateAtivo) throw new Error('Encerre o combate antes de importar uma sessão.');
  for (const campo of ['unidades', 'cenas', 'paginasDiario'] as const) {
    if (!Array.isArray(atual[campo]) || !Array.isArray(sessao[campo]))
      throw new Error('Conteúdo inválido: ' + campo);
  }
  return {
    ...atual,
    unidades: acrescentar(atual.unidades, sessao.unidades, 'unidades'),
    cenas: acrescentar(atual.cenas, sessao.cenas, 'cenas'),
    paginasDiario: acrescentar(atual.paginasDiario, sessao.paginasDiario, 'paginasDiario'),
  };
}
