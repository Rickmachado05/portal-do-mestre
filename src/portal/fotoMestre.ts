import { useEffect, useState } from 'react';
import { carregarArquivo, atualizarBlobsAtomico } from '../lib/storage';
import { normalizarEnquadramentoFoto, calcularRecorteFoto, type EnquadramentoFoto } from './enquadramentoFotoMestre';
export const EVENTO_PERFIL_MESTRE = 'portal-mestre-perfil-atualizado';
const chave = (id: string) => 'perfil-mestre:foto:' + id;
const chaveOriginal = (id: string) => 'perfil-mestre:foto-original:' + id;
const chaveAjuste = (id: string) => 'perfil-mestre:foto-ajuste:' + id;
function notificar() {
  window.dispatchEvent(new Event(EVENTO_PERFIL_MESTRE));
  try { localStorage.setItem('portal-mestre-perfil-revisao-v1', String(Date.now())); } catch { /* sincronização opcional */ }
}
export function validarFotoMestre(file: Blob) {
  if (!['image/png','image/jpeg','image/webp'].includes(file.type) || !file.size || file.size > 8 * 1024 * 1024)
    throw new Error('Escolha PNG, JPG ou WebP de até 8 MB.');
}
export async function abrirFotoMestre(id: string): Promise<{ original: Blob; ajuste: EnquadramentoFoto }> {
  const original = await carregarArquivo(chaveOriginal(id)) || await carregarArquivo(chave(id));
  if (!original) throw new Error('Foto do perfil não encontrada.');
  const registro = await carregarArquivo(chaveAjuste(id));
  let ajuste = normalizarEnquadramentoFoto(null);
  if (registro) {
    try { ajuste = normalizarEnquadramentoFoto(JSON.parse(await registro.text())); } catch { /* ajuste antigo ou inválido */ }
  }
  return { original, ajuste };
}
export async function salvarFotoMestre(id: string, file: Blob, valor?: EnquadramentoFoto) {
  validarFotoMestre(file);
  const ajuste = normalizarEnquadramentoFoto(valor);
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const recorte = calcularRecorteFoto(img.naturalWidth, img.naturalHeight, ajuste);
    const tela = document.createElement('canvas'); tela.width = tela.height = 512;
    const ctx = tela.getContext('2d');
    if (!ctx) throw new Error('Não foi possível preparar a foto.');
    ctx.drawImage(img,recorte.x,recorte.y,recorte.lado,recorte.lado,0,0,512,512);
    const blob = await new Promise<Blob>((resolve,reject) => tela.toBlob(b => b ? resolve(b) : reject(new Error('Não foi possível gerar a foto.')), 'image/webp', 0.9));
    await atualizarBlobsAtomico([
      { chave: chaveOriginal(id), blob: file },
      { chave: chaveAjuste(id), blob: new Blob([JSON.stringify(ajuste)], {type:'application/json'}) },
      { chave: chave(id), blob },
    ]);
    notificar();
  } finally { URL.revokeObjectURL(url); }
}
export async function removerFotoMestre(id: string) {
  await atualizarBlobsAtomico([chave(id),chaveOriginal(id),chaveAjuste(id)].map(chave => ({chave,blob:null})));
  notificar();
}
export function nomeMestreLocal(): string {
  try {
    const p = JSON.parse(localStorage.getItem('portal-mestre-perfil-v1') || 'null');
    const nome = typeof p?.nome === 'string' ? p.nome.trim().slice(0,70) : '';
    return nome && nome !== 'Meu perfil de mestre' && nome.toLowerCase() !== 'mestre' ? nome + ' (Mestre)' : 'Mestre';
  } catch { return 'Mestre'; }
}
export function useNomeMestreLocal(ativo = true): string {
  const [nome,setNome] = useState(() => ativo ? nomeMestreLocal() : 'Mestre');
  useEffect(() => {
    if (!ativo) { setNome('Mestre'); return; }
    const atualizar = () => setNome(nomeMestreLocal());
    const storage = (e: StorageEvent) => { if (e.key === 'portal-mestre-perfil-v1' || e.key === null) atualizar(); };
    atualizar(); window.addEventListener(EVENTO_PERFIL_MESTRE,atualizar); window.addEventListener('storage',storage);
    return () => { window.removeEventListener(EVENTO_PERFIL_MESTRE,atualizar); window.removeEventListener('storage',storage); };
  },[ativo]);
  return ativo ? nome : 'Mestre';
}
/** Lê a imagem efetivamente persistida; evita publicar null enquanto o hook carrega. */
export async function identidadeMestreParaSala(): Promise<{nome:string;foto:string|null}> {
  const raw = JSON.parse(localStorage.getItem('portal-mestre-perfil-v1') || 'null');
  const nome = nomeMestreLocal();
  const blob = typeof raw?.id === 'string' ? await carregarArquivo(chave(raw.id)) : null;
  if (!blob) return {nome,foto:null};
  const url = URL.createObjectURL(blob);
  try { return {nome,foto:await miniaturaFotoMestre(url)}; }
  finally { URL.revokeObjectURL(url); }
}
export function useFotoMestreLocal(ativo = true) {
  const [id,setId] = useState<string>();
  useEffect(() => {
    if (!ativo) { setId(undefined); return; }
    const atualizar = () => { try { const p = JSON.parse(localStorage.getItem('portal-mestre-perfil-v1') || 'null'); setId(typeof p?.id === 'string' ? p.id : undefined); } catch { setId(undefined); } };
    atualizar(); window.addEventListener(EVENTO_PERFIL_MESTRE, atualizar); window.addEventListener('storage', atualizar);
    return () => { window.removeEventListener(EVENTO_PERFIL_MESTRE, atualizar); window.removeEventListener('storage', atualizar); };
  },[ativo]);
  return useFotoMestre(ativo ? id : undefined);
}
/** Somente o avatar reduzido é enviado à sala, nunca o original ou os ajustes privados. */
export async function miniaturaFotoMestre(url: string): Promise<string> {
  const img = new Image(); img.src = url; await img.decode();
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 96;
  const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('Miniatura indisponível.');
  ctx.drawImage(img,0,0,96,96);
  const data = canvas.toDataURL('image/webp',.75);
  if (data.length > 25000 || !/^data:image\/(webp|png|jpeg);base64,/.test(data)) throw new Error('Miniatura inválida.');
  return data;
}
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
