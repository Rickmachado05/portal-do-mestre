import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { iniciarEstadosMesa, erroInicialEstados } from '../lib/estadoMesaStorage';
import './Exploracao25D.css';
void iniciarEstadosMesa().then(async()=>{const {default:Exploracao25D}=await import('./Exploracao25D');
}).catch(erroInicialEstados);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Exploracao25D />
  </StrictMode>,
);
