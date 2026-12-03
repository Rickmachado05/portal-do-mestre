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

test('nomes 2D usam a mesma preferência da cena e respeitam ocultação individual', () => {
 const a=ler('src/App.tsx'), c=ler('src/lib/CenaVisual2D.tsx'), g=ler('src/multiplayer/TokenConvidadoFluido.tsx'), css=ler('src/App.css');
 assert.ok(a.includes('modoNome={normalizarModoNomes3D(cenaAtual.modoNomes3D)}'));
 assert.ok(g.includes('modoNome={normalizarModoNomes3D(token.modoNome3D)}'));
 assert.ok(c.includes("!ocultarNome && modoNome !== 'oculto'"));
 assert.ok(c.includes("modoNome === 'hover'"));
 assert.ok(css.includes('.token:hover > .token-nome-hover'));
});
