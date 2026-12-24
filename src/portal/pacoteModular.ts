import { zipSync, unzipSync, strToU8, strFromU8 } from 'fflate';
export const FORMATO_PACOTE = 'portal-do-mestre/pacote-modular';
const LIMITE = 420 * 1024 * 1024;
export type ManifestoPacote = { format: typeof FORMATO_PACOTE; version: 1; tipo: 'campanha' | 'sessao'; titulo: string; id: string };
export type PacoteModular = { manifesto: ManifestoPacote; conteudo: unknown; anexos: Record<string, Uint8Array> };
function validarManifesto(m: ManifestoPacote) {
  if (!m || m.format !== FORMATO_PACOTE || m.version !== 1 || !['campanha','sessao'].includes(m.tipo) || typeof m.titulo !== 'string' || !m.titulo.trim() || typeof m.id !== 'string' || !/^[a-zA-Z0-9_-]{1,100}$/.test(m.id)) throw Error('Manifesto de pacote inválido.');
}
const caminhoValido = (p: string) => /^anexos\/[a-zA-Z0-9_-]{1,100}\.bin$/.test(p);
export function gerarPacote(p: PacoteModular): Uint8Array {
  validarManifesto(p.manifesto);
  const files: Record<string, Uint8Array> = Object.create(null);
  files['manifest.json'] = strToU8(JSON.stringify(p.manifesto));
  files['conteudo.json'] = strToU8(JSON.stringify(p.conteudo));
  for (const [k,v] of Object.entries(p.anexos)) {
    if (!caminhoValido(k)) throw Error('Caminho de anexo inválido.');
    files[k] = v;
  }
  if (Object.keys(files).length > 12000 || Object.values(files).reduce((n,v)=>n+v.length,0)>LIMITE) throw Error('Pacote excede os limites.');
  const zip = zipSync(files,{level:0});
  if(zip.length>LIMITE) throw Error('Pacote excede os limites.');
  return zip;
}
export function lerPacote(bytes: Uint8Array): PacoteModular {
  if(bytes.length>LIMITE || bytes.length<22) throw Error('Tamanho de pacote inválido.');
  const d = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  // Aceita apenas ZIP sem compressão produzido pelo portal.
  let end=bytes.length-22;
  while(end>=Math.max(0,bytes.length-65557) && d.getUint32(end,true)!==0x06054b50) end--;
  if(end<0 || end<bytes.length-65557) throw Error('ZIP inválido.');
  const n=d.getUint16(end+10,true), offset=d.getUint32(end+16,true), size=d.getUint32(end+12,true);
  if(n>12000 || offset+size!==end || d.getUint16(end+4,true)!==0 || d.getUint16(end+6,true)!==0) throw Error('Catálogo inválido.');
  let pos=offset,total=0;
  const nomes=new Set<string>();
  for(let i=0;i<n;i++){
    if(pos+46>end || d.getUint32(pos,true)!==0x02014b50) throw Error('Catálogo inválido.');
    const c=d.getUint32(pos+20,true), u=d.getUint32(pos+24,true), len=d.getUint16(pos+28,true);
    if(d.getUint16(pos+10,true)!==0 || c!==u || pos+46+len>end) throw Error('Entrada inválida.');
    const nome=strFromU8(bytes.subarray(pos+46,pos+46+len));
    if(nomes.has(nome) || !['manifest.json','conteudo.json'].includes(nome) && !caminhoValido(nome)) throw Error('Entrada não permitida.');
    nomes.add(nome); total+=u;
    if(total>LIMITE) throw Error('Pacote muito grande.');
    pos+=46+len+d.getUint16(pos+30,true)+d.getUint16(pos+32,true);
  }
  if(pos!==end || !nomes.has('manifest.json') || !nomes.has('conteudo.json')) throw Error('Pacote incompleto.');
  const files=unzipSync(bytes);
  const manifesto=JSON.parse(strFromU8(files['manifest.json'])) as ManifestoPacote;
  validarManifesto(manifesto);
  const anexos: Record<string,Uint8Array> = Object.create(null);
  for(const [k,v] of Object.entries(files)) if(caminhoValido(k)) anexos[k]=v;
  return {manifesto,conteudo:JSON.parse(strFromU8(files['conteudo.json'])),anexos};
}
