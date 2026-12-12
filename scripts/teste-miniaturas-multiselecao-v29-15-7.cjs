const fs=require('node:fs');
const assert=require('node:assert/strict');
const ts=require('typescript');
const base='src/';
for(const file of ['lib/bibliotecaMiniaturas3D.ts','portal/BibliotecaModelos3D.tsx','mesa3d/Mesa3DPrototipo.tsx','mesa3d/gerarMiniaturasBiblioteca3D.ts','mesa3d/converterModeloParaGLB.ts']){
  const original=fs.readFileSync(base+file,'utf8');
  const parsed=ts.transpileModule(original,{fileName:file,reportDiagnostics:true,compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}});
  const errors=(parsed.diagnostics||[]).filter(d=>d.category===ts.DiagnosticCategory.Error);
  assert.equal(errors.length,0,`${file}: ${errors.map(e=>e.messageText).join(', ')}`);
}
const mesa=fs.readFileSync(base+'mesa3d/Mesa3DPrototipo.tsx','utf8');
assert.match(mesa,/<a className="m3d-mini-portal-link" href=\{urlBibliotecaGlobalMiniaturas3D\(campanhaId\)\} target="_top"/,'abre página global na mesma aba fora do iframe');
const biblioteca=fs.readFileSync(base+'portal/BibliotecaModelos3D.tsx','utf8');
for(const palavra of ['multiselecao','Selecionar visíveis','Excluir selecionados','Limpar seleção','classificarModelosParaExclusao3D','window.confirm','excluirMiniaturaDaBiblioteca3D'])assert.ok(biblioteca.includes(palavra),palavra);
assert.match(biblioteca,/type="checkbox" aria-label=\{`Selecionar \$\{m.nome\}`\}/);
const conversor=fs.readFileSync(base+'mesa3d/converterModeloParaGLB.ts','utf8');
for(const palavra of ['FBXLoader','OBJLoader','MTLLoader','STLLoader','GLTFLoader','GLTFExporter','setURLModifier','URL.revokeObjectURL','binary: true'])assert.ok(conversor.includes(palavra),palavra);
assert.match(biblioteca,/converterModeloParaGLB/);
assert.match(biblioteca,/validarMiniaturaGLB\(convertido\.arquivo/);
const css=fs.readFileSync(base+'portal/BibliotecaModelos3D.css','utf8');
assert.match(css,/\.gm-modelos-item-row\.marcado/);

const usados='mini-abcdfg123',livre1='mini-asdfg123',livre2='mini-qwerty456';
const registros=[usados,livre1,livre2].map(id=>({id,nome:id,bytes:100,triangulos:100,importadoEm:'2026-11-19T00:00:00Z'}));
const dados=new Map([
  ['portal-mestre-biblioteca-miniaturas3d-v1',JSON.stringify(registros)],
  ['portal-mestre-cenario3d-v1:camp-a:cena-1',JSON.stringify({miniaturas:[{modeloId:usados}]})]
]);
global.localStorage={getItem:k=>dados.get(k)||null,setItem:(k,v)=>dados.set(k,v),removeItem:k=>dados.delete(k),key:i=>[...dados.keys()][i]||null,get length(){return dados.size;}};
global.window={dispatchEvent(){}};
const removidos=[];
const imagensSalvas = new Set(['portal-mestre-miniatura3d-thumb-v1:'+livre1,'portal-mestre-miniatura3d-thumb-v1:'+usados]);
const compiled=ts.transpileModule(fs.readFileSync(base+'lib/bibliotecaMiniaturas3D.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const mod={exports:{}};
new Function('module','exports','require',compiled)(mod,mod.exports,req=>{
 assert.equal(req,'./storage');return {carregarArquivo:async key=>imagensSalvas.has(key)?new Blob(['imagem'],{type:'image/webp'}):null,salvarArquivo:async()=>{},excluirArquivo:async key=>{removidos.push(key);imagensSalvas.delete(key);}};
});
(async()=>{
 const lib=mod.exports;
 assert.deepEqual(lib.listarPastasMiniaturas3D(),[],'biblioteca legada abre sem pastas');
 assert.equal(lib.criarPastaMiniaturas3D(' Inferno / Limbo '),'Inferno/Limbo');
 assert.deepEqual(lib.listarPastasMiniaturas3D(),['Inferno','Inferno/Limbo']);
 assert.throws(()=>lib.criarPastaMiniaturas3D('Inferno/../Outra'),/níveis de pastas/);
 assert.equal(lib.moverMiniaturasParaPasta3D([usados,livre1,livre1],'Inferno/Limbo'),2);
 assert.equal(lib.listarMiniaturas3D().find(m=>m.id===usados).pasta,'Inferno/Limbo');
 assert.equal(lib.localizarUsoMiniatura3D(usados).length,1,'mover pasta preserva referência de cena');
 assert.throws(()=>lib.excluirPastaVaziaMiniaturas3D('Inferno/Limbo'),/Mova os modelos/);
 assert.throws(()=>lib.excluirPastaVaziaMiniaturas3D('Inferno'),/Mova os modelos/);
 assert.throws(()=>lib.moverMiniaturasParaPasta3D([usados],'Inexistente'),/Pasta não encontrada/);
 assert.equal(lib.moverMiniaturasParaPasta3D([usados,livre1],''),2);
 lib.excluirPastaVaziaMiniaturas3D('Inferno/Limbo');
 lib.excluirPastaVaziaMiniaturas3D('Inferno');
 assert.deepEqual(lib.listarPastasMiniaturas3D(),[],'pastas vazias excluídas sem apagar GLBs');
 assert.equal(lib.listarMiniaturas3D().length,3);
 assert.equal(lib.atualizarOrganizacaoMiniaturas3D([usados,usados,livre1],{categoria:'Criaturas',favorito:true,etiquetas:[' Dragão ','dragão','Chefe','']}),2);
 assert.deepEqual(lib.listarMiniaturas3D().find(m=>m.id===usados).etiquetas,['Dragão','Chefe']);
 assert.deepEqual(lib.filtrarMiniaturas3D(lib.listarMiniaturas3D(),{busca:'dragao chefe',categoria:'Criaturas',favoritos:true}).map(m=>m.id),[usados,livre1]);
 assert.equal(lib.filtrarMiniaturas3D(lib.listarMiniaturas3D(),{categoria:''}).length,1);
 assert.equal(lib.atualizarOrganizacaoMiniaturas3D([usados],{favorito:false}),1);
 assert.deepEqual(lib.filtrarMiniaturas3D(lib.listarMiniaturas3D(),{favoritos:true}).map(m=>m.id),[livre1]);
 assert.equal(lib.localizarUsoMiniatura3D(usados).length,1,'organização preserva vínculo');
 const plano=lib.classificarModelosParaExclusao3D([livre1,usados,livre2,livre1,'mini-inexistente']);
 assert.deepEqual(plano,{livres:[livre1,livre2],protegidos:[usados]},'não selecionar repetidos nem modelos em uso');
 for(const id of plano.livres)await lib.excluirMiniaturaDaBiblioteca3D(id);
 assert.equal(removidos.length,3,'apagar dois GLBs e uma miniatura do IndexedDB');
 assert.ok(removidos.includes(lib.chaveImagemMiniatura3D(livre1)));
 assert.ok(imagensSalvas.has(lib.chaveImagemMiniatura3D(usados)),'preservar thumbnail do modelo em uso');
 assert.deepEqual(lib.listarMiniaturas3D().map(m=>m.id),[usados],'modelo usado continua na biblioteca');
 await assert.rejects(lib.excluirMiniaturaDaBiblioteca3D(usados),/está em 1 cena/,'exclusão protegida no servidor local');
 console.log('v29.15.7 + v29.15.8: navegação na mesma aba fora do iframe, multisseleção, exclusão parcial, duplicatas, proteção entre campanhas aprovados.');
})().catch(e=>{console.error(e);process.exitCode=1});
