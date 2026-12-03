import { useEffect, useState } from 'react';
import { lerPerfilMestre, type PerfilMestre } from './backupMestre';
import { EVENTO_PERFIL_MESTRE, useFotoMestre } from './fotoMestre';
import './PerfilBackup.css';
export default function PerfilMestreNav() {
  const [perfil,setPerfil] = useState<PerfilMestre>();
  useEffect(() => {
    const ler = () => { try { setPerfil(lerPerfilMestre()); } catch { /* sem acesso ao armazenamento */ } };
    ler(); window.addEventListener(EVENTO_PERFIL_MESTRE,ler); window.addEventListener('storage',ler);
    return () => { window.removeEventListener(EVENTO_PERFIL_MESTRE,ler); window.removeEventListener('storage',ler); };
  },[]);
  const foto = useFotoMestre(perfil?.id);
  return foto ? <img className="gm-perfil-nav-foto" src={foto} alt="" title={perfil?.nome} /> : <span className="hp-nav-icon" title={perfil?.nome}>♙</span>;
}
