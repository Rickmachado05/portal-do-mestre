import { createRoot } from 'react-dom/client';
import { iniciarEstadosMesa, erroInicialEstados } from '../lib/estadoMesaStorage';
void iniciarEstadosMesa().then(async()=>{const {default:Mesa3DPrototipo}=await import('./Mesa3DPrototipo');createRoot(document.getElementById('root')!).render(<Mesa3DPrototipo />);}).catch(erroInicialEstados);
