const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const ler=p=>fs.readFileSync(p,'utf8');
test('preferência visual de barreiras por cena nas duas mesas',()=>{
 const a=ler('src/App.tsx'), c=ler('src/lib/mesaCompartilhada.ts'), m=ler('src/mesa3d/Mesa3DPrototipo.tsx');
 assert.ok(a.includes('mostrarMarcadoresBarreiras: c.mostrarMarcadoresBarreiras !== false'));
 assert.ok(c.includes('mostrarMarcadoresBarreiras: c.mostrarMarcadoresBarreiras !== false'));
 assert.ok(a.includes('cenaAtual.mostrarMarcadoresBarreiras, cenaAtual.modoNomes3D'));
 assert.ok(a.includes('barreirasVisuais.filter(() =>'));
 assert.ok(m.includes('modoMestre && !visaoIndividualId &&\n    (cenaAtual?.mostrarMarcadoresBarreiras !== false'));
 assert.ok(m.includes('barreirasCena,\n      cenario,\n      mostrarTracosBarreiras3D'));
 assert.ok(m.includes('cena.mostrarMarcadoresBarreiras = mostrar'));
});
