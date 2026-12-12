import { skinAtiva, skinDoAtalho, modeloDaSkin, type TokenComSkin, type UnidadeComSkins } from './tokenSkins';
import { acionarAtalhoAnimacao3D, vincularModeloAoPersonagem3D, type InstanciaMiniatura3D } from '../mesa3d/miniaturasCena3D';

export type SlotAcaoVisual = '0'|'1'|'2';
export type EstadoAcaoVisual = {
  slot: SlotAcaoVisual;
  animacao?: {
    instanciaId: string;
    modeloId: string;
    base: string;
    modo: 'automatico'|'desligado'|'clip';
    indice: number;
    revisao: number;
  };
};
export type TokenAcaoVisual = TokenComSkin & { acaoVisual?: EstadoAcaoVisual };
export function teclaAcaoVisual(code: string): SlotAcaoVisual | undefined {
  const m = /^(?:Digit|Numpad)([012])$/.exec(code);
  return m ? m[1] as SlotAcaoVisual : undefined;
}
export function normalizarAcaoVisual(raw: unknown): EstadoAcaoVisual | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Record<string,unknown>;
  if (r.slot !== '0' && r.slot !== '1' && r.slot !== '2') return undefined;
  const resultado: EstadoAcaoVisual = {slot:r.slot};
  if (r.animacao && typeof r.animacao === 'object') {
    const a = r.animacao as Record<string,unknown>;
    if (typeof a.instanciaId === 'string' && /^inst-[\w-]{6,90}$/.test(a.instanciaId) &&
        typeof a.modeloId === 'string' && /^mini-[\w-]{6,90}$/.test(a.modeloId) &&
        typeof a.base === 'string' && a.base.length <= 160 &&
        (a.modo === 'automatico' || a.modo === 'desligado' || a.modo === 'clip') &&
        typeof a.indice === 'number' && Number.isInteger(a.indice) && a.indice >= 0 && a.indice < 128 &&
        typeof a.revisao === 'number' && Number.isSafeInteger(a.revisao) && a.revisao >= 0) {
      resultado.animacao = {instanciaId:a.instanciaId,modeloId:a.modeloId,base:a.base,modo:a.modo,indice:a.indice,revisao:a.revisao};
    }
  }
  return resultado;
}
export function assinaturaAnimacaoBase(m: InstanciaMiniatura3D): string {
  return JSON.stringify([m.animacaoModo ?? 'automatico',m.animacaoIndice ?? 0,Boolean(m.animacaoPausada),m.animacaoRevisao ?? 0]);
}
/** Apenas a animação é sobreposta; posições, vínculos, bloqueios e clipes configurados ficam intactos. */
export function miniaturaComAcaoVisual(m: InstanciaMiniatura3D, token?: TokenAcaoVisual): InstanciaMiniatura3D {
  const a = token?.acaoVisual?.animacao;
  if (!m.personagemId || !a || a.instanciaId !== m.id || a.modeloId !== m.modeloId || a.base !== assinaturaAnimacaoBase(m)) return m;
  return {...m,animacaoModo:a.modo,animacaoIndice:a.indice,animacaoRevisao:a.revisao,animacaoPausada:false};
}
/** Um único estado de cena aciona as duas representações; ausência de um vínculo preserva seu estado. */
export function planejarAcaoVisual(unidade: UnidadeComSkins, token: TokenAcaoVisual, modelo: InstanciaMiniatura3D | undefined, slot: SlotAcaoVisual, totalClipes: number): TokenAcaoVisual | undefined {
  const configurada2D = Boolean(skinDoAtalho(unidade,token,'1') || skinDoAtalho(unidade,token,'2'));
  const configurada3D = Boolean(modelo && Object.keys(modelo.atalhosAnimacao ?? {}).length);
  if (slot === '0' && !configurada2D && !configurada3D) return undefined;
  const skin = slot === '0' ? configurada2D ? skinAtiva(unidade) : undefined : skinDoAtalho(unidade,token,slot);
  const efetiva = modelo ? miniaturaComAcaoVisual(modelo,token) : undefined;
  const nova = efetiva ? slot === '0'
    ? configurada3D ? {...efetiva,animacaoModo:modelo?.animacaoModo ?? 'automatico' as const,animacaoIndice:modelo?.animacaoIndice ?? 0,animacaoPausada:false,animacaoRevisao:((efetiva.animacaoRevisao ?? 0)+1)%Number.MAX_SAFE_INTEGER} : undefined
    : acionarAtalhoAnimacao3D(efetiva,slot,totalClipes) : undefined;
  if (skin === undefined && !nova) return undefined;
  const acaoVisual: EstadoAcaoVisual = {slot,animacao:token.acaoVisual?.animacao};
  if (nova && modelo) acaoVisual.animacao = {
    instanciaId:modelo.id,modeloId:modelo.modeloId,base:assinaturaAnimacaoBase(modelo),
    modo:nova.animacaoModo ?? 'automatico',indice:nova.animacaoIndice ?? 0,revisao:nova.animacaoRevisao ?? 0,
  };
  return {...token,...(skin !== undefined ? {skinId:skin} : {}),acaoVisual};
}

/** Planejamento puro: a forma vinculada troca o GLB antes de resolver o clipe.
 * A persistência continua sendo responsabilidade do mestre e do cenário. */
export function planejarAcaoComForma(unidade: UnidadeComSkins, token: TokenAcaoVisual, modelo: InstanciaMiniatura3D | undefined, slot: SlotAcaoVisual, biblioteca: readonly {id:string;nome:string;animacoes?:number}[]) {
  const skin=slot==='0' ? (skinDoAtalho(unidade,token,'1')||skinDoAtalho(unidade,token,'2') ? skinAtiva(unidade) : undefined) : skinDoAtalho(unidade,token,slot);
  const destino=skin!==undefined?modeloDaSkin(unidade,skin):undefined;
  let forma=modelo;
  let base=token;
  if(destino && modelo?.personagemId && destino!==modelo.modeloId){
    const registro=biblioteca.find(b=>b.id===destino);
    if(!registro || modelo.travado) return undefined;
    forma={...vincularModeloAoPersonagem3D([modelo],registro.id,registro.nome,modelo.personagemId,modelo)[0],oculto:modelo.oculto};
    base={...token,acaoVisual:undefined};
  }
  const total=forma?biblioteca.find(b=>b.id===forma?.modeloId)?.animacoes??0:0;
  const resultado=planejarAcaoVisual(unidade,base,forma,slot,total);
  return resultado?{token:resultado,modelo:forma,trocou:forma!==modelo}:undefined;
}
