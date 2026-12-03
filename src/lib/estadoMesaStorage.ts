/**
 * Persistência experimental da mesa. Um editor principal por origem; o iframe
 * 3D compartilha a mesma instância. O cache síncrono mantém os consumidores
 * antigos, mas o disco é IndexedDB. Nunca confirma uma migração sem reler.
 */
import { atualizarBlobsAtomico, carregarArquivos, listarChavesArquivos } from './storage';
import { particionarEstado, reunirEstado, planejarGravacao, type Registro, type ParteCena } from './estadoCenas.mjs';
const PREFIXO='estado-mesa-v1:';
const LOCK='portal-mestre-edicao-estados-v1';
type Op={chave:string;blob:Blob|null};
type Manifesto={tipo:'campanha';cabecalho:Registro;ordem:string[]}|{tipo:'legado'|'cenario3d';valor:Registro};
type Cache=Map<string,string>;
type Dono={cache:Cache;persistidos:Cache;janela:Window;vistas:Set<Window>;pendentes:Set<string>;tarefa:Promise<void>|null;erro:string;aviso:boolean;agendar:()=>void};
type Janela=Window & {__pmEstadoMesaV1?:Dono};
const json=(v:unknown)=>new Blob([JSON.stringify(v)],{type:'application/json'});
export const chaveEstadoMigravel=(k:string)=>k==='hexatombe-mesa-v1'||k.startsWith('hexatombe-mesa-v2:')||k.startsWith('portal-mestre-cenario3d-v1:');
const camp=(k:string)=>k==='hexatombe-mesa-v1'||k.startsWith('hexatombe-mesa-v2:');
const base=(k:string)=>PREFIXO+encodeURIComponent(k)+':';
const meta=(k:string)=>base(k)+'manifesto';
const cena=(k:string,id:string)=>base(k)+'cena:'+encodeURIComponent(id);
const objeto=(v:unknown):v is Registro=>!!v&&typeof v==='object'&&!Array.isArray(v);
function parse(raw:string):Registro {const v:unknown=JSON.parse(raw);if(!objeto(v))throw new Error('Estado inválido.');return v;}
function manifesto(k:string,raw:string):Manifesto {
  const v=parse(raw);
  if(!camp(k))return {tipo:'cenario3d',valor:v};
  if(!Array.isArray(v.unidades)||!Array.isArray(v.registros))throw new Error('Campanha antiga inválida: '+k);
  if(!Array.isArray(v.cenas)||!v.cenas.length)return {tipo:'legado',valor:v};
  const p=particionarEstado(v);
  return {tipo:'campanha',cabecalho:p.cabecalho,ordem:p.ordem};
}
function igual(a:unknown,b:unknown):boolean{
  if(a===b)return true;
  if(Array.isArray(a)&&Array.isArray(b))return a.length===b.length&&a.every((v,i)=>igual(v,b[i]));
  if(objeto(a)&&objeto(b)){const ks=Object.keys(a);return ks.length===Object.keys(b).length&&ks.every(k=>Object.hasOwn(b,k)&&igual(a[k],b[k]));}
  return false;
}
async function texto(blob:Blob|undefined|null):Promise<unknown>{if(!(blob instanceof Blob))throw new Error('Partição ausente.');return JSON.parse(await blob.text());}
export async function validarRegistrosEstado(rows:readonly {key:unknown;value:unknown}[]):Promise<Cache>{
  const blobs=new Map<string,Blob>();
  for(const r of rows)if(typeof r.key==='string'&&r.key.startsWith(PREFIXO)){
    if(!(r.value instanceof Blob)||blobs.has(r.key))throw new Error('Registro de mesa inválido ou duplicado.');
    blobs.set(r.key,r.value);
  }
  const cache:Cache=new Map();
  const usados=new Set<string>();
  for(const k of blobs.keys()){
    if(!k.endsWith(':manifesto'))continue;
    const logica=decodeURIComponent(k.slice(PREFIXO.length,-':manifesto'.length));
    if(!chaveEstadoMigravel(logica)||meta(logica)!==k)throw new Error('Chave de mesa inválida.');
    const m=await texto(blobs.get(k)) as Manifesto;
    usados.add(k);
    let estado:Registro;
    if(m?.tipo==='campanha'){
      if(!camp(logica)||!Array.isArray(m.ordem)||!objeto(m.cabecalho))throw new Error('Manifesto inválido.');
      const cenas:ParteCena[]=await Promise.all(m.ordem.map(async id=>{
        if(typeof id!=='string')throw new Error('ID de cena inválido.');
        const ck=cena(logica,id);
        usados.add(ck);
        return {id,valor:await texto(blobs.get(ck)) as Registro};
      }));
      estado=reunirEstado({...m,cenas});
    }else if((m?.tipo==='legado'&&camp(logica))||(m?.tipo==='cenario3d'&&!camp(logica))){
      if(!objeto(m.valor))throw new Error('Estado sem conteúdo.');
      estado=m.valor;
    }else throw new Error('Tipo de estado desconhecido.');
    const raw=JSON.stringify(estado);
    manifesto(logica,raw);
    cache.set(logica,raw);
  }
  if(usados.size!==blobs.size)throw new Error('Há registros de cena sem manifesto.');
  return cache;
}
async function lerDisco():Promise<Cache>{
  const chaves=await listarChavesArquivos(PREFIXO);
  const blobs=await carregarArquivos(chaves);
  return validarRegistrosEstado(chaves.map((key,i)=>({key,value:blobs[i]})));
}
function operacoes(k:string,antes:string|undefined,depois:string|undefined):Op[]{
  if(antes===depois)return [];
  const a=antes===undefined?null:manifesto(k,antes);
  const b=depois===undefined?null:manifesto(k,depois);
  const ops:Op[]=[];
  if(!b){
    ops.push({chave:meta(k),blob:null});
    if(a?.tipo==='campanha')for(const id of a.ordem)ops.push({chave:cena(k,id),blob:null});
    return ops;
  }
  if(b.tipo==='campanha'){
    const plano=planejarGravacao(a?.tipo==='campanha'?parse(antes!):null,parse(depois!));
    if(plano.cabecalhoAlterado)ops.push({chave:meta(k),blob:json(b)});
    for(const c of plano.gravar)ops.push({chave:cena(k,c.id),blob:json(c.valor)});
    for(const id of plano.excluir)ops.push({chave:cena(k,id),blob:null});
  }else{
    ops.push({chave:meta(k),blob:json(b)});
    if(a?.tipo==='campanha')for(const id of a.ordem)ops.push({chave:cena(k,id),blob:null});
  }
  return ops;
}
function dono():Dono|undefined{if(typeof window==='undefined')return undefined;try{return (window.top as Janela).__pmEstadoMesaV1;}catch{return undefined;}}
function chavesLegadas(){return Array.from({length:localStorage.length},(_,i)=>localStorage.key(i)||'').filter(chaveEstadoMigravel);}
async function migrar():Promise<Cache>{
  const disco=await lerDisco();
  const antigas=new Map<string,string>();
  const ops:Op[]=[];
  for(const k of chavesLegadas()){
    const raw=localStorage.getItem(k);
    if(raw===null)continue;
    manifesto(k,raw);
    antigas.set(k,raw);
    const existente=disco.get(k);
    if(existente!==undefined&&!igual(parse(existente),parse(raw)))throw new Error('Conflito entre a mesa legada e IndexedDB. Exporte seus dados e não sobrescreva: '+k);
    if(existente===undefined)ops.push(...operacoes(k,undefined,raw));
  }
  if(ops.length)await atualizarBlobsAtomico(ops);
  const confirmado=await lerDisco();
  for(const [k,raw] of antigas){
    const gravado=confirmado.get(k);
    if(!gravado||!igual(parse(raw),parse(gravado))||localStorage.getItem(k)!==raw)
      throw new Error('A migração não foi confirmada; os dados originais foram preservados.');
  }
  for(const k of antigas.keys())localStorage.removeItem(k);
  return confirmado;
}
function sinalizarFalha(d:Dono,e:unknown){
  d.erro=e instanceof Error?e.message:String(e);
  if(d.aviso)return;
  d.aviso=true;
  const doc=d.janela.document;
  const aviso=doc.createElement('section');
  aviso.setAttribute('role','alert');
  aviso.style.cssText='position:fixed;inset:0;z-index:2147483647;background:#101820f5;color:#f1dfc0;padding:32px;display:grid;align-content:center;gap:14px;font:16px system-ui';
  const h=doc.createElement('h2');h.textContent='Gravação da mesa interrompida';
  const p=doc.createElement('p');p.textContent='Não continue a sessão. O estado não gravado permanece em memória. Exporte a recuperação antes de fechar a página. '+d.erro;
  const b=doc.createElement('button');b.textContent='Baixar recuperação dos estados';b.style.cssText='padding:12px;background:#b99a65;color:#17232e;border-radius:6px;max-width:340px';
  b.onclick=()=>{const url=URL.createObjectURL(json(Object.fromEntries(d.cache)));const a=doc.createElement('a');a.href=url;a.download='recuperacao-estados-mesa.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);};
  aviso.append(h,p,b);doc.body.append(aviso);
}
function agendar(d:Dono){
  if(d.tarefa||d.erro)return;
  d.tarefa=Promise.resolve().then(async()=>{
    while(d.pendentes.size){
      const lote=[...d.pendentes].map(k=>[k,d.cache.get(k)] as const);d.pendentes.clear();
      const ops=lote.flatMap(([k,v])=>operacoes(k,d.persistidos.get(k),v));
      try{
        if(ops.length)await atualizarBlobsAtomico(ops);
        for(const [k,v] of lote)if(v===undefined)d.persistidos.delete(k);else d.persistidos.set(k,v);
      }catch(e){for(const [k] of lote)d.pendentes.add(k);throw e;}
    }
  }).catch(e=>sinalizarFalha(d,e)).finally(()=>{d.tarefa=null;if(d.pendentes.size&&!d.erro)agendar(d);});
}
export async function aguardarEstadosSalvos(){
  const d=dono();if(!d)return;
  while(d.tarefa)await d.tarefa;
  if(d.erro||d.pendentes.size)throw new Error('Há estados de mesa não gravados. '+d.erro);
}
function notificar(d:Dono,k:string,antigo:string|null,novo:string|null){
  const origem=window;
  queueMicrotask(()=>{
    for(const vista of d.vistas){
      if(vista===origem||vista.closed)continue;
      try{vista.dispatchEvent(new StorageEvent('storage',{key:k,oldValue:antigo,newValue:novo,url:origem.location.href}));}
      catch{/* iframe fechado */}
    }
  });
}
export const estadoMesaStorage={
  getItem(k:string):string|null{const d=dono();return d&&chaveEstadoMigravel(k)?d.cache.get(k)??null:localStorage.getItem(k);},
  setItem(k:string,v:string){
    const d=dono();if(!d||!chaveEstadoMigravel(k)){localStorage.setItem(k,v);return;}
    if(d.erro)throw new Error(d.erro);
    if(d.cache.get(k)===v)return;
    manifesto(k,v);
    const anterior=d.cache.get(k)??null;d.cache.set(k,v);d.pendentes.add(k);d.agendar();notificar(d,k,anterior,v);
  },
  removeItem(k:string){
    const d=dono();if(!d||!chaveEstadoMigravel(k)){localStorage.removeItem(k);return;}
    if(d.erro)throw new Error(d.erro);
    const anterior=d.cache.get(k);if(anterior===undefined)return;
    d.cache.delete(k);d.pendentes.add(k);d.agendar();notificar(d,k,anterior,null);
  },
  chaves():string[]{return [...new Set([...chavesLegadas(),...(dono()?.cache.keys()??[])])];}
};
export function tamanhoEstadosLocais(){const d=dono();return d?[...d.cache.values()].reduce((s,v)=>s+new Blob([v]).size,0):undefined;}
/** Inicia antes de importar componentes que resolvem a campanha no escopo do módulo. */
export async function iniciarEstadosMesa(){
  if(window.top!==window){
    const d=dono();if(!d)throw new Error('Abra a mesa principal antes do visualizador 3D.');
    d.vistas.add(window);
    window.addEventListener('pagehide',()=>d.vistas.delete(window),{once:true});
    return;
  }
  if(dono())return;
  if(!navigator.locks)throw new Error('O modo experimental requer Chrome ou Edge com Web Locks disponível.');
  await new Promise<void>((resolve,reject)=>{
    void navigator.locks.request(LOCK,{ifAvailable:true},async lock=>{
      if(!lock){reject(new Error('Já existe uma janela principal do mestre nesta origem. Feche-a para abrir outra. O navegador do jogador não é afetado.'));return;}
      try{
        const cache=await migrar();
        const d:Dono={cache,persistidos:new Map(cache),janela:window,vistas:new Set([window]),pendentes:new Set(),tarefa:null,erro:'',aviso:false,agendar:()=>agendar(d)};
        (window as Janela).__pmEstadoMesaV1=d;
        window.addEventListener('beforeunload',e=>{if(d.tarefa||d.pendentes.size||d.erro){e.preventDefault();e.returnValue='';}});
        // Evita reativar um cache congelado via histórico do navegador.
        window.addEventListener('pageshow',e=>{if(e.persisted)window.location.reload();});
        resolve();
        await new Promise<void>(()=>{/* o contexto do documento mantém a concessão */});
      }catch(e){reject(e);}
    }).catch(reject);
  });
}
export function erroInicialEstados(e:unknown){
  const root=document.getElementById('root');
  if(!root)return;
  root.style.cssText='padding:32px;color:#e5cfaa;background:#101820;min-height:100vh;font:16px system-ui';
  const h=document.createElement('h2');h.textContent='Não foi possível abrir o armazenamento experimental';
  const p=document.createElement('p');p.textContent=e instanceof Error?e.message:String(e);
  const a=document.createElement('a');a.href=location.href;a.textContent='Tentar novamente';a.style.color='#d4b47e';
  root.replaceChildren(h,p,a);
}
