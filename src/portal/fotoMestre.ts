import { useEffect, useState } from 'react';
import { carregarArquivo, salvarArquivo, excluirArquivo } from '../lib/storage';
export const EVENTO_PERFIL_MESTRE = 'portal-mestre-perfil-atualizado';
const chave = (id: string) => 'perfil-mestre:foto:' + id;
function notificar() {
  window.dispatchEvent(new Event(EVENTO_PERFIL_MESTRE));
  try { localStorage.setItem('portal-mestre-perfil-revisao-v1', String(Date.now())); } catch { /* sincronização opcional */ }
}
export async function salvarFotoMestre(id: string, file: File) {
  if (!['image/png','image/jpeg','image/webp'].includes(file.type) || !file.size || file.size > 8 * 1024 * 1024)
    throw new Error('Escolha PNG, JPG ou WebP de até 8 MB.');
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const lado = Math.min(img.naturalWidth, img.naturalHeight);
    if (!lado) throw new Error('Imagem inválida.');
    const tela = document.createElement('canvas'); tela.width = tela.height = 512;
    const ctx = tela.getContext('2d');
    if (!ctx) throw new Error('Não foi possível preparar a foto.');
    ctx.drawImage(img,(img.naturalWidth-lado)/2,(img.naturalHeight-lado)/2,lado,lado,0,0,512,512);
    const blob = await new Promise<Blob>((resolve,reject) => tela.toBlob(b => b ? resolve(b) : reject(new Error('Não foi possível gerar a foto.')), 'image/webp', 0.9));
    await salvarArquivo(chave(id),blob);
    notificar();
  } finally { URL.revokeObjectURL(url); }
}
export async function removerFotoMestre(id: string) { await excluirArquivo(chave(id)); notificar(); }
export function useFotoMestre(id?: string) {
  const [foto,setFoto] = useState<{ id: string; url: string }>();
  useEffect(() => {
    if (!id) return;
    let ativo = true, url: string | undefined, geracao = 0;
    const carregar = () => {
      const atual = ++geracao;
      void carregarArquivo(chave(id)).then(blob => {
        if (!ativo || atual !== geracao) return;
        if (url) URL.revokeObjectURL(url);
        url = blob ? URL.createObjectURL(blob) : undefined;
        setFoto(url ? { id, url } : undefined);
      }).catch(() => {});
    };
    const storage = (e: StorageEvent) => { if (e.key === 'portal-mestre-perfil-revisao-v1' || e.key === null) carregar(); };
    carregar();
    window.addEventListener(EVENTO_PERFIL_MESTRE, carregar);
    window.addEventListener('storage', storage);
    return () => { ativo = false; if (url) URL.revokeObjectURL(url); window.removeEventListener(EVENTO_PERFIL_MESTRE,carregar); window.removeEventListener('storage',storage); };
  },[id]);
  return foto?.id === id ? foto?.url : undefined;
}
