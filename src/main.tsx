import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { iniciarEstadosMesa, erroInicialEstados } from './lib/estadoMesaStorage';

const paginaMesa = /^\/(?:mesa|mesa3d|mesa3dviewer)\//.test(window.location.pathname);
void iniciarEstadosMesa().then(async () => {
  const { default: App } = await import('./App.tsx');
  createRoot(document.getElementById('root')!).render(paginaMesa ? <App /> : <StrictMode><App /></StrictMode>);
}).catch(erroInicialEstados);
