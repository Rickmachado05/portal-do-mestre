import type { ReactNode } from 'react';
import { useImagemItemLocal } from '../hexatombe/useImagemItemLocal';
export default function CapaCampanha({ capa, className, gradiente, children }: { capa?: string; className: string; gradiente?: string; children?: ReactNode }) {
  const imagem = useImagemItemLocal(capa);
  return <div className={className} style={imagem ? { backgroundImage: (gradiente ? gradiente + ',' : '') + 'url(' + imagem + ')' } : undefined}>{children}</div>;
}
