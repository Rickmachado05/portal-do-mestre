/** Preferências locais de teclado; os slots de rede permanecem 0, 1 e 2. */
import type { SlotAcaoVisual } from './acoesVisuais';
export const SLOTS_VISUAIS = ['0','1','2'] as const;
export type AtalhosVisuais = Record<SlotAcaoVisual,string>;
const CHAVE = 'portal-mestre:atalhos-visuais:v1';
export const PADRAO_VISUAL: AtalhosVisuais = { '0':'Digit0','1':'Digit1','2':'Digit2' };
type TeclaVisual = Pick<KeyboardEvent,'code'|'shiftKey'|'ctrlKey'|'altKey'|'metaKey'|'isComposing'>;
/** Digits e Numpad equivalem; reserva movimento WASD, foco F, rotação R e atalhos do navegador. */
export function normalizarTeclaVisual(ev: TeclaVisual): string | undefined {
  if(ev.ctrlKey || ev.altKey || ev.metaKey || ev.isComposing) return undefined;
  const code = ev.code.replace(/^Numpad([0-9])$/, 'Digit$1');
  if(!/^(Digit[0-9]|Key[BCEGHIJKLMNOPQTUVXYZ])$/.test(code)) return undefined;
  return (ev.shiftKey?'Shift+':'')+code;
}
export function validarAtalhoVisual(valor: unknown): valor is string {
  return typeof valor==='string' && (valor==='' || /^(Shift\+)?(Digit[0-9]|Key[BCEGHIJKLMNOPQTUVXYZ])$/.test(valor));
}
export function normalizarAtalhosVisuais(raw: unknown): AtalhosVisuais {
  const dados=raw && typeof raw==='object'?raw as Record<string,unknown>:{};
  const resultado={...PADRAO_VISUAL};
  const usados=new Set<string>();
  for(const slot of SLOTS_VISUAIS){
    const v=dados[slot];
    const escolha=validarAtalhoVisual(v)?v:PADRAO_VISUAL[slot];
    resultado[slot]=escolha && usados.has(escolha)?'':escolha;
    if(resultado[slot])usados.add(resultado[slot]);
  }
  return resultado;
}
export function lerAtalhosVisuais(): AtalhosVisuais {
  try {return normalizarAtalhosVisuais(JSON.parse(localStorage.getItem(CHAVE) ?? 'null'));}
  catch{return {...PADRAO_VISUAL};}
}
export function salvarAtalhosVisuais(valor:AtalhosVisuais): void {
  localStorage.setItem(CHAVE, JSON.stringify(normalizarAtalhosVisuais(valor)));
}
export function resolverAtalhoVisual(ev:TeclaVisual): SlotAcaoVisual | undefined {
  const chave=normalizarTeclaVisual(ev);
  if(!chave)return undefined;
  const atual=lerAtalhosVisuais();
  return SLOTS_VISUAIS.find(slot=>atual[slot]===chave);
}
export function rotuloAtalhoVisual(valor:string):string {
  return valor?valor.replace('Shift+','Shift + ').replace(/Digit|Key/g,''):'Sem tecla';
}
