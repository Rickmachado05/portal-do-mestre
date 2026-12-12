/** Preferência estritamente local: não faz parte de cenas, backups ou multiplayer. */
export const PERFIS_GRAFICOS_3D = {
  original: {nome:'Original',limitePixelRatio:1.65,hzAnimacoes:30,descricao:'A qualidade atual do Portal, sem alterações.'},
  equilibrado: {nome:'Equilibrado',limitePixelRatio:1,hzAnimacoes:20,descricao:'Menor resolução interna e atualização dos esqueletos a 20 Hz.'},
  leve: {nome:'Leve',limitePixelRatio:0.75,hzAnimacoes:15,descricao:'Menor resolução interna e atualização dos esqueletos a 15 Hz.'},
} as const;
export type PerfilGrafico3D = keyof typeof PERFIS_GRAFICOS_3D;
const CHAVE='portal-do-mestre:perfil-grafico-3d:v1';
const EVENTO='portal-do-mestre:perfil-grafico-3d-alterado';
let cache:PerfilGrafico3D|undefined;
export function normalizarPerfilGrafico3D(valor:unknown):PerfilGrafico3D {
  return valor==='equilibrado'||valor==='leve'?valor:'original';
}
export function lerPerfilGrafico3D():PerfilGrafico3D {
  if(cache===undefined){
    try{cache=normalizarPerfilGrafico3D(window.localStorage.getItem(CHAVE));}catch{cache='original';}
  }
  return cache;
}
export function definirPerfilGrafico3D(valor:PerfilGrafico3D){
  cache=normalizarPerfilGrafico3D(valor);
  try{window.localStorage.setItem(CHAVE,cache);}catch{/* preferência em memória */}
  window.dispatchEvent(new Event(EVENTO));
}
export function assinarPerfilGrafico3D(callback:()=>void){
  const armazenamento=(e:StorageEvent)=>{
    if(e.key===CHAVE||e.key===null){cache=undefined;callback();}
  };
  window.addEventListener(EVENTO,callback);
  window.addEventListener('storage',armazenamento);
  return ()=>{
    window.removeEventListener(EVENTO,callback);
    window.removeEventListener('storage',armazenamento);
  };
}
export function pixelRatioGrafico3D(perfil:PerfilGrafico3D,dpr:number):number {
  return Math.min(Number.isFinite(dpr)&&dpr>0?dpr:1,PERFIS_GRAFICOS_3D[perfil].limitePixelRatio);
}
