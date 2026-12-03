const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ler = p => fs.readFileSync(p, 'utf8');
test('marcadores de luz são preferência por cena, compatível com cenas antigas', () => {
  const app = ler('src/App.tsx');
  const shared = ler('src/lib/mesaCompartilhada.ts');
  assert.match(app, /mostrarMarcadoresLuz: true/);
  assert.match(app, /mostrarMarcadoresLuz: c\.mostrarMarcadoresLuz !== false/);
  assert.match(shared, /mostrarMarcadoresLuz: c\.mostrarMarcadoresLuz !== false/);
  assert.match(app, /Marcadores de luz/);
  assert.match(app, /fontesLuz\.filter\(\(f\) =>\s*cenaAtual\.mostrarMarcadoresLuz !== false \|\|\s*ferramentaMapa === 'luz'/);
  assert.match(app, /<IluminacaoCena2D\s+ativa=\{configLuz\.ativa\}\s+ambiente=\{configLuz\.ambiente\}\s+luzes=\{emissores\}/);
});
test('3D preserva PointLight e oculta esferas na visão do jogador', () => {
  const mesa = ler('src/mesa3d/Mesa3DPrototipo.tsx');
  const sala = ler('src/mesa3d/roomScene.ts');
  const convidado = ler('src/multiplayer/MesaConvidado3D.tsx');
  assert.match(mesa, /modoMestre && !visaoIndividualId &&\s*\(cenaAtual\?\.mostrarMarcadoresLuz !== false/);
  assert.match(mesa, /configurarFontesLuz\(cenaAtual\?\.fontesLuz \?\? \[\], cenario, mostrarIconesLuz3D\)/);
  assert.match(sala, /camadaLuzes\.add\(ponto\);\s*if \(mostrarIcones\)/);
  assert.match(convidado, /sala\.configurarFontesLuz\([\s\S]*?configuracao,\s*false,\s*\)/);
  assert.doesNotMatch(ler('src/multiplayer/MesaConvidado2D.tsx'), /luz-ponto/);
});
