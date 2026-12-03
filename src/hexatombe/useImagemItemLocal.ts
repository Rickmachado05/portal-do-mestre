import { useEffect, useState } from 'react';
import { referenciaImagemItem, resolverImagemItem } from './armazenamentoItens';
export function useImagemItemLocal(valor?: string): string | undefined {
  const [resolvida, setResolvida] = useState<{ chave: string; data?: string }>();
  useEffect(() => {
    if (!referenciaImagemItem(valor)) return;
    let ativo = true;
    void resolverImagemItem(valor).then((data) => { if (ativo) setResolvida({ chave: valor, data }); })
      .catch(() => { if (ativo) setResolvida({ chave: valor }); });
    return () => { ativo = false; };
  }, [valor]);
  return referenciaImagemItem(valor) ? (resolvida?.chave === valor ? resolvida.data : undefined) : valor;
}
