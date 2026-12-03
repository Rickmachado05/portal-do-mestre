import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../index.css';
import { iniciarEstadosMesa, erroInicialEstados } from '../lib/estadoMesaStorage';
import './Portal.css';

void iniciarEstadosMesa().then(async()=>{const {default:Portal}=await import('./Portal');
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Portal />
  </StrictMode>,
);
}).catch(erroInicialEstados);
import './PortalMestre.css';
