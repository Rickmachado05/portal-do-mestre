// Teste real de IndexedDB e ZIP em origem localhost descartável.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';
const PORT=4176, BASE='http://127.0.0.1:'+PORT;
const vite=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(PORT),'--strictPort'],{stdio:'inherit'});
let browser;
try{
  for(let i=0;i<80;i++){try{if((await fetch(BASE)).ok)break;}catch{}if(i===79)throw Error('Vite não iniciou.');await new Promise(r=>setTimeout(r,250));}
  browser=await chromium.launch({headless:true});
  async function contexto(){
    const c=await browser.newContext();
    await c.route('**/ensaio-persistencia.html',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><div id="root"></div>'}));
    const p=await c.newPage();await p.goto(BASE+'/ensaio-persistencia.html');return {c,p};
  }
  const {c,p}=await contexto();
  const inicial=await p.evaluate(async()=>{
    const escala=await import('/src/lib/estadoCenas.mjs');
    const estado=escala.estadoEscala();
    estado.unidades[0].escudo=18;
    estado.unidades[0].itens=[{id:'item-0',quantidade:2,imagem:'ref'}];
    estado.cenas[0].barreiras=[{id:'porta',aberta:false}];
    estado.cenas[0].nevoa=[{x:2,y:3}];
    localStorage.setItem('hexatombe-mesa-v1',JSON.stringify(estado));
    localStorage.setItem('portal-mestre-cenario3d-v1:principal:cena-0',JSON.stringify({versao:1,objetos:[{id:'luz-1'}]}));
    const b=await import('/src/portal/backupMestre.ts');
    const perfil=b.lerPerfilMestre();
    const antigo=await b.gerarBackupCompleto(perfil);
    return {estado,perfil,antigo:Array.from(new Uint8Array(await antigo.arquivo.arrayBuffer()))};
  });
  const migrado=await p.evaluate(async()=>{
    const m=await import('/src/lib/estadoMesaStorage.ts');
    const s=await import('/src/lib/storage.ts');
    await m.iniciarEstadosMesa();
    const estado=JSON.parse(m.estadoMesaStorage.getItem('hexatombe-mesa-v1'));
    const chaves=await s.listarChavesArquivos('estado-mesa-v1:');
    const antiga=localStorage.getItem('hexatombe-mesa-v1');
    const geometria=JSON.parse(m.estadoMesaStorage.getItem('portal-mestre-cenario3d-v1:principal:cena-0'));
    return {estado,chaves,antiga,geometria};
  });
  assert.deepEqual(migrado.estado,inicial.estado);
  assert.equal(migrado.antiga,null);assert.equal(migrado.chaves.length,102);assert.equal(migrado.geometria.objetos[0].id,'luz-1');
  console.log('OK: 200 personagens, 100 cenas, 500 itens, 200 documentos e 1.000 registros de tokens; migração real e leitura íntegra.');
  const segunda=await c.newPage();await segunda.goto(BASE+'/ensaio-persistencia.html');
  assert.match(await segunda.evaluate(async()=>{try{await (await import('/src/lib/estadoMesaStorage.ts')).iniciarEstadosMesa();return 'abriu';}catch(e){return e.message;}}),/Já existe/);
  await segunda.close();
  await p.evaluate(async()=>{
    const m=await import('/src/lib/estadoMesaStorage.ts');
    const iframe=document.createElement('iframe');iframe.src='/ensaio-persistencia.html';
    await new Promise(r=>{iframe.onload=r;document.body.append(iframe);});
    const f=await iframe.contentWindow.eval("import('/src/lib/estadoMesaStorage.ts')");
    await f.iniciarEstadosMesa();
    const evento=new Promise(r=>window.addEventListener('storage',e=>{if(e.key==='hexatombe-mesa-v1')r(e.newValue);},{once:true}));
    const estado=JSON.parse(f.estadoMesaStorage.getItem('hexatombe-mesa-v1'));
    estado.cenas[99].tokens['u-0'].x=74;
    estado.unidades[0].hp=17;
    f.estadoMesaStorage.setItem('hexatombe-mesa-v1',JSON.stringify(estado));
    await evento;await m.aguardarEstadosSalvos();
    iframe.remove();
  });
  await p.close();
  const reaberta=await c.newPage();await reaberta.goto(BASE+'/ensaio-persistencia.html');
  const salvo=await reaberta.evaluate(async()=>{
    const m=await import('/src/lib/estadoMesaStorage.ts');await m.iniciarEstadosMesa();
    const b=await import('/src/portal/backupMestre.ts');
    const stream=await import('/src/portal/backupStreaming.ts');
    const chunks=[];
    const handle={createWritable:async()=>({write:async x=>chunks.push(x),close:async()=>{},abort:async()=>{}})};
    await stream.salvarBackupStreaming(b.lerPerfilMestre(),Promise.resolve(handle));
    return {estado:JSON.parse(m.estadoMesaStorage.getItem('hexatombe-mesa-v1')),zip:Array.from(new Uint8Array(await new Blob(chunks).arrayBuffer()))};
  });
  assert.equal(salvo.estado.unidades[0].hp,17);assert.equal(salvo.estado.cenas[99].tokens['u-0'].x,74);
  console.log('OK: iframe 3D, exclusividade de edição, fechamento e reabertura, gravação incremental.');
  async function restaurar(bytes,esperado){
    const {c:destino,p:pagina}=await contexto();
    const resultado=await pagina.evaluate(async bytes=>{
      const m=await import('/src/lib/estadoMesaStorage.ts');
      const b=await import('/src/portal/backupMestre.ts');
      const stream=await import('/src/portal/backupStreaming.ts');
      const preparado=await stream.prepararBackupStreaming(new File([new Uint8Array(bytes)],'backup.zip',{type:'application/zip'}));
      await b.restaurarBackup(preparado);
      await m.iniciarEstadosMesa();
      const estado=JSON.parse(m.estadoMesaStorage.getItem('hexatombe-mesa-v1'));
      if(preparado.manifesto.version===2){
        const arq=preparado.snapshot.databases.find(d=>d.name==='hexatombe-mesa-arquivos').stores;
        arq.arquivos=arq.arquivos.filter(r=>!String(r.key).endsWith(':cena:cena-99'));
        let rejeitado=false;try{await b.restaurarBackup(preparado);}catch{rejeitado=true;}
        if(!rejeitado)throw Error('Aceitou backup com cena ausente.');
      }
      return {estado,geometria:JSON.parse(m.estadoMesaStorage.getItem('portal-mestre-cenario3d-v1:principal:cena-0'))};
    },bytes);
    assert.deepEqual(resultado.estado,esperado);
    assert.equal(resultado.geometria.objetos[0].id,'luz-1');
    await destino.close();
  }
  await restaurar(inicial.antigo,inicial.estado);
  await restaurar(salvo.zip,salvo.estado);
  console.log('OK: exportação e restauração de ZIP v1 e v2 em perfis limpos; backup com partição ausente rejeitado.');
}finally{
  await browser?.close();vite.kill();
}
