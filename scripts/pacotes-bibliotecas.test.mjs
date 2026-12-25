import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
// Run in Node 24+; resolve TS imports as Vite does. Real catalog and import modules,
// with an in-memory browser persistence adapter (no user data or network).
registerHooks({resolve(specifier,context,next){
 if(specifier.startsWith('.')&&context.parentURL?.startsWith('file:')){
   const url=new URL(specifier,context.parentURL);
   for(const ext of ['','.ts','.mjs','.js']) {
     const candidato=url.href+ext;
     if(existsSync(fileURLToPath(candidato)))return next(candidato,context);
   }
 }
 return next(specifier,context);
}});
const valores=new Map();
globalThis.localStorage={getItem:k=>valores.get(k)??null,setItem:(k,v)=>valores.set(k,String(v)),removeItem:k=>valores.delete(k),key:i=>[...valores.keys()][i]??null,get length(){return valores.size;}};
globalThis.window=new EventTarget();
globalThis.FileReader=class{readAsDataURL(blob){blob.arrayBuffer().then(b=>{this.result='data:'+blob.type+';base64,'+Buffer.from(b).toString('base64');this.onload?.();}).catch(e=>{this.error=e;this.onerror?.();});}};
const bancos=new Map();
globalThis.indexedDB={open(nome){
 const novo=!bancos.has(nome);if(novo)bancos.set(nome,new Map()); const stores=bancos.get(nome);
 const db={objectStoreNames:{contains:n=>stores.has(n)},createObjectStore:(n,opt)=>stores.set(n,{data:new Map(),keyPath:opt?.keyPath}),close(){},transaction(n){
   const {data,keyPath}=stores.get(n);let pending=0,finished=false;
   const tx={objectStore:()=>store};
   const done=()=>setImmediate(()=>{if(!pending&&!finished){finished=true;tx.oncomplete?.();}});
   const request=fn=>{pending++;const r={};setImmediate(()=>{try{r.result=fn();r.onsuccess?.();}catch(e){r.error=e;tx.error=e;r.onerror?.();tx.onerror?.();}finally{pending--;done();}});return r;};
   const store={get:k=>request(()=>data.get(k)),getKey:k=>request(()=>data.has(k)?k:undefined),getAll:()=>request(()=>[...data.values()]),getAllKeys:()=>request(()=>[...data.keys()]),put:(v,k)=>request(()=>{const key=k??v[keyPath];data.set(key,v);return key;}),delete:k=>request(()=>data.delete(k))};
   done();return tx;
 }};
 const r={result:db};setImmediate(()=>{if(novo)r.onupgradeneeded?.();r.onsuccess?.();});return r;
}};
const {lerPacote,gerarPacote,FORMATO_PACOTE}=await import('../src/portal/pacoteModular.ts');
const {importarSessaoLocal}=await import('../src/portal/importarSessaoLocal.ts');
const {exportarSessaoLocal}=await import('../src/portal/exportarSessaoLocal.ts');
const {criarCampanha,chaveEstadoCampanha,obterCampanha}=await import('../src/hexatombe/campaignLibrary.ts');
const {listarFichas}=await import('../src/hexatombe/fichasLibrary.ts');
const {listarItens}=await import('../src/hexatombe/itensLibrary.ts');
const {lerBibliotecaTokens,chaveTokenFicha}=await import('../src/lib/bibliotecaTokens.ts');
const {carregarArquivo}=await import('../src/lib/storage.ts');
const {resolverImagemItem}=await import('../src/hexatombe/armazenamentoItens.ts');
const {decodificarGifIdle}=await import('../src/lib/tokenIdleGif.mjs');
const stamp='2026-01-01T00:00:00Z';
const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y0s2eQAAAAASUVORK5CYII=';
const fixture={manifesto:{format:FORMATO_PACOTE,version:1,tipo:'sessao',titulo:'Teste',id:'sessao-teste'},conteudo:{
 cenas:[{id:'nova-cena',tokens:{'novo-npc':{oculto:true}}}],unidades:[{id:'novo-npc',nome:'NPC Teste',tipo:'inimigo',fichaId:'origem-npc',hp:1,hpMax:1,mana:0,manaMax:0,ca:0}],paginasDiario:[{id:'novo-doc',imagem:png}],arquivos:[{chave:'token:novo-npc',caminho:'anexos/0.bin',mime:'image/png'}],
 fichas:[{ficha:{id:'origem-npc',nome:'NPC Teste',criadoEm:stamp,atualizadoEm:stamp,dados:{name:'NPC Teste',element:'',class:'',papel:'inimigo',hpMax:1,hpCurrent:1,manaMax:0,manaCurrent:0,ca:0,temTokenPadrao:true,photo:png}},token:{caminho:'anexos/0.bin',mime:'image/png'}}],
 itensBiblioteca:[{id:'origem-doc',diarioId:'novo-doc',dados:{nome:'Documento Teste',categoria:'documento',efeito:'nenhum',valor:'',descricao:'Documento',consumivel:false,imagem:png,imagemConteudo:png,conteudo:'Texto de teste.'}}]
},anexos:{'anexos/0.bin':Uint8Array.from(Buffer.from(png.split(',')[1],'base64'))}};
const p=process.argv[2]?lerPacote(new Uint8Array(readFileSync(process.argv[2]))):lerPacote(gerarPacote(fixture));
const cont=p.conteudo, quant={fichas:cont.fichas.length,tokens:cont.arquivos.filter(a=>a.chave.startsWith('token:')).length,itens:cont.itensBiblioteca.length};
for(const a of cont.arquivos.filter(a=>a.mime==='image/gif')) decodificarGifIdle(p.anexos[a.caminho]);
function start(){const meta=criarCampanha({titulo:'Homologação',descricao:'',tema:'espiritual',fichaIds:['jogador-existente'],sistemaId:'impeto'});const estado={unidades:[{id:'jogador-teste',tipo:'jogador',hp:27,itens:[{id:'espada-existente',quantidade:3}]}],cenas:[{id:'cena-antiga'}],paginasDiario:[],combateAtivo:false,cenaAtivaId:'cena-antiga',historico:[{id:'evento'}]};localStorage.setItem(chaveEstadoCampanha(meta.id),JSON.stringify(estado));return {meta,estado};}
const {meta,estado}=start();
const r=await importarSessaoLocal(meta.id,p);
assert.deepEqual({fichas:r.fichas,tokens:r.tokens,itens:r.itens},quant);
const after=JSON.parse(localStorage.getItem(chaveEstadoCampanha(meta.id)));
assert.deepEqual(after.unidades[0],estado.unidades[0]);
assert.equal(after.cenas.length,cont.cenas.length+1);assert.equal(after.unidades.length,cont.unidades.length+1);assert.equal(after.cenaAtivaId,estado.cenaAtivaId);assert.deepEqual(after.historico,estado.historico);
assert.equal(obterCampanha(meta.id).fichaIds.length,quant.fichas+1);
const fichas=await listarFichas(),tokens=lerBibliotecaTokens(),itens=await listarItens();
assert.equal(fichas.length,quant.fichas);assert.equal(tokens.length,quant.tokens);assert.equal(itens.length,quant.itens);
for(const u of after.unidades.slice(1)){assert.ok(fichas.some(f=>f.id===u.fichaId));assert.ok(await carregarArquivo(chaveTokenFicha(u.fichaId)));}
for(const item of itens.filter(i=>i.categoria==='documento')){assert.ok(item.conteudo);assert.ok(await resolverImagemItem(item.imagem));assert.ok(await resolverImagemItem(item.imagemConteudo));}
const before=localStorage.getItem(chaveEstadoCampanha(meta.id));
const again=await importarSessaoLocal(meta.id,p,true);assert.deepEqual([again.fichas,again.tokens,again.itens],[0,0,0]);assert.equal(localStorage.getItem(chaveEstadoCampanha(meta.id)),before);
await assert.rejects(importarSessaoLocal(meta.id,p),/Conflito/);
const exportado=lerPacote(await exportarSessaoLocal(meta.id,'Exportar item e ficha',{cenas:[],unidades:[after.unidades[1].id],paginasDiario:[],itens:[itens[0].id]}));
assert.equal(exportado.conteudo.itensBiblioteca.length,1);assert.equal(exportado.conteudo.fichas.length,1);
const segunda=start();
const r2=await importarSessaoLocal(segunda.meta.id,p);assert.deepEqual([r2.fichas,r2.tokens,r2.itens],[0,0,0]);
assert.equal((await listarItens()).length,quant.itens);assert.equal(lerBibliotecaTokens().length,quant.tokens);assert.equal((await listarFichas()).length,quant.fichas);
const errado={...p,conteudo:{...cont,cenas:[],unidades:[],paginasDiario:[],arquivos:[],itensBiblioteca:[{id:'invalido',dados:{nome:'bad'}}]}};
await assert.rejects(importarSessaoLocal(segunda.meta.id,errado,true),/Item do pacote inválido/);
// A previously imported scene without linked sheets can be enriched without replacing its state.
const antiga=start();const originalAntiga={...antiga.estado,unidades:[...antiga.estado.unidades,...cont.unidades.map(({fichaId,...u})=>({...u,hp:9,itens:[{id:'item-antigo'}]}))]};
localStorage.setItem(chaveEstadoCampanha(antiga.meta.id),JSON.stringify(originalAntiga));
await importarSessaoLocal(antiga.meta.id,p,true);
const atualAntiga=JSON.parse(localStorage.getItem(chaveEstadoCampanha(antiga.meta.id)));
assert.deepEqual(atualAntiga.cenas,originalAntiga.cenas);
for(const u of atualAntiga.unidades.slice(1)){assert.ok(u.fichaId);assert.equal(u.hp,9);assert.deepEqual(u.itens,[{id:'item-antigo'}]);}
console.log('OK: ZIP, importação, vínculo, imagens, deduplicação, exportação, preservação de jogadores e validação de itens.',quant);

if(process.env.PORTAL_PACOTE_COMPLETO){
 const completo=lerPacote(new Uint8Array(readFileSync(process.env.PORTAL_PACOTE_COMPLETO)));
 const alvo=start();
 const antesAntiga=JSON.parse(localStorage.getItem(chaveEstadoCampanha(meta.id)));
 const resultado=await importarSessaoLocal(alvo.meta.id,completo);
 const corrigidas=completo.conteudo.fichas.filter(f=>f.corrigirProvisoria);
 assert.equal(resultado.fichasAtualizadas,corrigidas.length);
 assert.deepEqual([resultado.fichas,resultado.tokens,resultado.itens],[0,0,0]);
 const novo=JSON.parse(localStorage.getItem(chaveEstadoCampanha(alvo.meta.id)));
 assert.equal(novo.cenas.length,completo.conteudo.cenas.length+1);
 assert.deepEqual(novo.unidades[0],estado.unidades[0]);
 for(const ficha of corrigidas){
   const f=(await listarFichas()).find(x=>x.dados.origemPacoteId===ficha.ficha.id);
   assert.equal(f.dados.hpMax,ficha.ficha.dados.hpMax);
   assert.equal(f.dados.bonusAcerto,ficha.ficha.dados.bonusAcerto);
   assert.equal(f.dados.skills.length,ficha.ficha.dados.skills.length);
   const u=novo.unidades.find(x=>x.fichaId===f.id);assert.equal(u.hp,f.dados.hpMax);
 }
 const apenas=await importarSessaoLocal(meta.id,completo,true);
 assert.equal(apenas.unidadesAtualizadas,corrigidas.length);
 const depoisAntiga=JSON.parse(localStorage.getItem(chaveEstadoCampanha(meta.id)));
 assert.deepEqual(depoisAntiga.cenas,antesAntiga.cenas);
 assert.deepEqual(depoisAntiga.unidades[0],antesAntiga.unidades[0]);
 const repetido=await importarSessaoLocal(meta.id,completo,true);
 assert.equal(repetido.unidadesAtualizadas,0);assert.equal(repetido.fichasAtualizadas,0);
 console.log('OK: pacote completo importado com fichas provisórias pré-existentes, mapas novos e atualização de unidades antigas sem duplicatas.');
}
if(process.argv[3]||!process.argv[2]){
 const patch=process.argv[3]?lerPacote(new Uint8Array(readFileSync(process.argv[3]))):lerPacote(gerarPacote({manifesto:{...fixture.manifesto,id:'correcao-teste'},conteudo:{cenas:[],unidades:[],paginasDiario:[],arquivos:[],correcoesFichas:[{origemId:'origem-npc',unidadeId:'novo-npc',nomeAnterior:'NPC Teste',dados:{name:'NPC Teste',hpMax:10,hpCurrent:10,manaMax:0,manaCurrent:0,ca:8,bonusAcerto:2,basicName:'Golpe',basicDamage:'1d6',basicDescription:'Ação principal',skills:[{name:'Maldição',type:'Controle',cost:0,damage:'',effect:'Resistência DF 18',limits:'1/combate',ativacao:'principal',exigeCA:false}]}}]},anexos:{}}));
 const correcoes=patch.conteudo.correcoesFichas;
 const {listarAcoesDaFicha}=await import('../src/hexatombe/acoesFichaDados.ts');
 const {salvarOuAtualizarFicha}=await import('../src/hexatombe/fichasLibrary.ts');
 const {formulaAcerto}=await import('../src/hexatombe/bonusAcerto.mjs');
 const chave=chaveEstadoCampanha(meta.id);
 const original=localStorage.getItem(chave);
 localStorage.setItem(chave,JSON.stringify({...JSON.parse(original),combateAtivo:true}));
 await assert.rejects(importarSessaoLocal(meta.id,patch),/Encerre o combate/);
 localStorage.setItem(chave,original);
 const r=await importarSessaoLocal(meta.id,patch);
 assert.equal(r.corrigidas,correcoes.length);assert.equal(r.unidadesCorrigidas,correcoes.length);
 const atualizado=JSON.parse(localStorage.getItem(chave));
 assert.deepEqual(atualizado.unidades[0],estado.unidades[0]);
 assert.deepEqual(atualizado.cenas,after.cenas);
 for(const c of correcoes){
   const u=atualizado.unidades.find(x=>x.id===c.unidadeId);
   const f=(await listarFichas()).find(x=>x.dados.origemPacoteId===c.origemId);
   assert.ok(f&&u);
   assert.equal(f.id,u.fichaId);assert.equal(f.dados.name,c.dados.name);
   assert.equal(u.hp,c.dados.hpMax);assert.equal(u.ca,c.dados.ca);assert.equal(u.mana,0);
   assert.equal(f.dados.hpMax,c.dados.hpMax);assert.equal(f.dados.manaMax,0);
   assert.equal(f.dados.bonusAcerto,c.dados.bonusAcerto);assert.equal(f.dados.skills.length,c.dados.skills.length);
   assert.ok(f.dados.photo&&f.dados.temTokenPadrao&&await carregarArquivo(chaveTokenFicha(f.id)));
   const acoes=listarAcoesDaFicha(f.dados);
   assert.equal(acoes[0].bonusAcerto,c.dados.bonusAcerto);
   assert.equal(formulaAcerto(acoes[0].bonusAcerto),c.dados.bonusAcerto?'1d20+'+c.dados.bonusAcerto:'1d20');
   for(const sk of c.dados.skills){const acao=acoes.find(x=>x.titulo===sk.name);assert.equal(acao.ativacao,sk.ativacao);assert.equal(acao.exigeCA,sk.exigeCA);}
 }
 const again=await importarSessaoLocal(meta.id,patch);assert.equal(again.corrigidas,0);assert.equal(again.jaCorrigidas,correcoes.length);
 const outra=await importarSessaoLocal(segunda.meta.id,patch);assert.equal(outra.corrigidas,0);assert.equal(outra.unidadesCorrigidas,correcoes.length);
 const preservada=await importarSessaoLocal(antiga.meta.id,patch);assert.equal(preservada.unidadesCorrigidas,0);
 const edited=(await listarFichas()).find(x=>x.dados.origemPacoteId===correcoes[0].origemId);
 await salvarOuAtualizarFicha({...edited.dados,basicDamage:'9d6'},edited.id);
 const ignorada=await importarSessaoLocal(meta.id,patch);assert.equal(ignorada.ignoradas,1);
 assert.equal((await listarFichas()).find(x=>x.id===edited.id).dados.basicDamage,'9d6');
 console.log('OK: correção das '+correcoes.length+' fichas reais; atributos, skills, bônus, resistência sem CA, retratos/tokens e progresso preservado; reimportação e ficha editada protegidas.');
}
