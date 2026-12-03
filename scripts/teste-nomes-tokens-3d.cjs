const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ler = p => fs.readFileSync(p, 'utf8');
test('preferência da cena chega ao iframe sem trocar de mesa', () => {
 const a=ler('src/App.tsx'), m=ler('src/mesa3d/Mesa3DPrototipo.tsx');
 assert.ok(a.indexOf("localStorage.setItem(STORAGE_KEY, atualizado)") < a.indexOf("enviar3D('preferencias-cena-atualizadas')"));
 assert.match(m,/tipo === 'preferencias-cena-atualizadas'/);
 assert.match(m,/cena\?\.mostrarMarcadoresLuz === false && anotacaoSelecionadaRef/);
});
test('nomes 3D respeitam modo, ocultação individual e visibilidade', () => {
 const r=ler('src/mesa3d/roomScene.ts'), p=ler('src/multiplayer/PublicadorMesa.tsx'), g=ler('src/multiplayer/MesaConvidado3D.tsx'), s=ler('scripts/multiplayer-server.mjs');
 assert.match(r,/!n.ocultarNome && n.modo !== 'oculto'/);
 assert.match(r,/grupo\?\.visible && tokenEstaVisivel\(id\)/);
 assert.match(r,/n.modo === 'sempre' \|\| hoverNome3D === id/);
 assert.match(p,/modoNome3D: normalizarModoNomes3D\(cena.modoNomes3D\)/);
 assert.match(p,/ocultarNome \? 'Personagem' : u.nome/);
 assert.match(g,/configurarNomesTokens3D\(dados.tokens.map/);
 assert.match(s,/modoNome3D:\['sempre','hover'\].includes/);
});
