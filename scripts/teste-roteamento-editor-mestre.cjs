const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const ler=p=>fs.readFileSync(p,'utf8');
test('fichas manuais do mestre não oferecem o editor legado Avatar',()=>{
 const g=ler('src/portal/GestaoPersonagens.tsx');
 assert.ok(g.includes("papelDaFicha(selecionada.dados) === 'jogador' && !selecionada.dados.impeto"));
 assert.ok(g.includes("papelDaFicha(selecionada.dados) !== 'jogador' && !selecionada.dados.impeto"));
 assert.ok(g.includes('Editar no Portal do Mestre'));
});
test('links antigos abrem o editor manual pelo id sem converter a ficha',()=>{
 const e=ler('src/criador-impeto/entrada.jsx'), g=ler('src/portal/GestaoPersonagens.tsx');
 assert.ok(e.indexOf("papelDaFicha(ficha.dados)!=='jogador'") < e.indexOf("await import('../criador/main.tsx')"));
 assert.ok(e.includes("location.replace('/personagens/?editar='+encodeURIComponent(ficha.id))"));
 assert.ok(g.includes("papel !== 'jogador' && !registro.dados.impeto"));
 assert.ok(g.includes('setEditorMestre({ papel, registro })'));
});
