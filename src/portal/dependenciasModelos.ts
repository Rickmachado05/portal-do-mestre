import { listarMiniaturas3D, carregarMiniatura3D, importarMiniatura3D, excluirMiniaturaDaBiblioteca3D } from '../lib/bibliotecaMiniaturas3D';
import type { PacoteModular } from './pacoteModular';
export type ModeloPacote={id:string;nome:string;caminho:string};
export function referencias(v:unknown, ids=new Set<string>()):Set<string>{if(typeof v==='string'){if(/^mini-[a-z0-9-]{6,90}$/i.test(v))ids.add(v);}else if(Array.isArray(v))v.forEach(x=>referencias(x,ids));else if(v&&typeof v==='object')Object.values(v).forEach(x=>referencias(x,ids));return ids;}
export async function exportarModelos(p:PacoteModular,conteudo:unknown):Promise<ModeloPacote[]>{
 const lista=listarMiniaturas3D(),saida:ModeloPacote[]=[];
 for(const id of referencias(conteudo)){const m=lista.find(x=>x.id===id);if(!m)throw Error('Modelo vinculado ausente: '+id);const blob=await carregarMiniatura3D(id);if(!blob)throw Error('GLB ausente: '+m.nome);const caminho='anexos/modelo-'+saida.length+'.bin';p.anexos[caminho]=new Uint8Array(await blob.arrayBuffer());saida.push({id,nome:m.nome,caminho});}return saida;
}
export async function importarModelos(p:PacoteModular,modelos:ModeloPacote[],criados:string[]):Promise<Map<string,string>>{
 const mapa=new Map<string,string>();if(!Array.isArray(modelos))throw Error('Modelos inválidos.');
 for(const m of modelos){if(!m||!/^mini-[a-z0-9-]{6,90}$/i.test(m.id)||mapa.has(m.id)||typeof m.nome!=='string'||!Object.prototype.hasOwnProperty.call(p.anexos,m.caminho))throw Error('Modelo inválido.');const antes=new Set(listarMiniaturas3D().map(x=>x.id));const novo=await importarMiniatura3D(new File([new Uint8Array(p.anexos[m.caminho])],m.nome+'.glb',{type:'model/gltf-binary'}),{modoAvancado:true});if(!antes.has(novo.id))criados.push(novo.id);mapa.set(m.id,novo.id);}return mapa;
}
export function remapearModelos<T>(v:T,mapa:Map<string,string>):T{if(typeof v==='string')return (mapa.get(v)??v) as T;if(Array.isArray(v))return v.map(x=>remapearModelos(x,mapa)) as T;if(v&&typeof v==='object')return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,remapearModelos(x,mapa)])) as T;return v;}
export async function desfazerModelos(ids:string[]){for(const id of ids.reverse())await excluirMiniaturaDaBiblioteca3D(id);}
