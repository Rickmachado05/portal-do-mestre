/* Interface v29.15.5 — três tarefas separadas com seleção e persistência anteriores. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const component = fs.readFileSync('src/mesa3d/Mesa3DPrototipo.tsx','utf8');
const css = fs.readFileSync('src/mesa3d/Mesa3DPrototipo.css','utf8');
const parsed = ts.transpileModule(component, {fileName:'Mesa3DPrototipo.tsx',reportDiagnostics:true,compilerOptions:{jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}});
assert.equal(parsed.diagnostics?.filter(d=>d.category===ts.DiagnosticCategory.Error).length,0,'Sintaxe JSX');
assert.match(component,/abaMiniaturas.*useState<'biblioteca'\|'cena'\|'importar'>/);
assert.match(component,/role="tablist" aria-label="Seções de miniaturas"/);
assert.match(component,/role="tabpanel"/);
assert.match(component,/type="search" aria-label="Buscar modelos 3D"/);
assert.match(component,/type="search" aria-label="Buscar miniaturas nesta cena"/);
assert.match(component,/onClick=\{vincularModeloSelecionado\}/);
assert.match(component,/Posicionar no mapa/);
assert.match(component,/Remover miniatura da cena/);
assert.match(component,/Animação idle \(opcional\)/);
assert.match(component,/Miniaturas nesta cena/);
assert.match(component,/setAbaMiniaturas\('cena'\)/);
assert.match(component,/backup completo v29\.15\.4 suporta arquivos de até 2 GB/);
assert.doesNotMatch(component,/o exportador de backup completo atual aceita até 420 MB/);
assert.match(css,/\.m3d-mini-tabs/);
assert.match(css,/\.m3d-mini-list-item/);
assert.match(css,/focus-visible/);
assert.match(component,/\['biblioteca', 'Modelos salvos'\]/);
assert.match(component,/filtrarMiniaturas3D\(bibliotecaMiniaturas,/);
assert.match(component,/carregarArquivos\(ids\.map\(chaveImagemMiniatura3D\)\)/);
assert.match(component,/modelosMesaFiltrados\.map/);
assert.match(component,/previaModeloMesa === modeloMiniaturaId && catalogoModelosAberto/);
assert.match(component,/URL\.revokeObjectURL\(url\)/);
assert.match(css,/\.m3d-mini-lista\.m3d-mini-galeria/);
const cena = component.slice(component.indexOf("{abaMiniaturas === 'cena' && ("),component.indexOf("{abaMiniaturas === 'importar' && ("));
assert.ok(cena.indexOf('Editor da miniatura selecionada') < cena.indexOf('Miniaturas colocadas na cena'),'editor acima da lista');
assert.match(cena,/imagensModelosMesa\[m.modeloId\]/);
assert.match(cena,/m3d-mini-editar-cena/);
assert.match(cena,/m3d-mini-remover-cena/);


console.log('v29.15.5: 16 verificações da nova interface aprovadas.');
