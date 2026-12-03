import test from 'node:test';
import assert from 'node:assert/strict';
import {estadoEscala,particionarEstado,reunirEstado,planejarGravacao} from '../src/lib/estadoCenas.mjs';
for (const [nome,opcoes] of Object.entries({
  oneshot:{personagens:15,cenas:6,itens:20,documentos:10,tokens:50},
  media:{personagens:60,cenas:30,itens:150,documentos:50,tokens:300},
  extensa:{personagens:200,cenas:100,itens:500,documentos:200,tokens:1000}
})) test(nome+' — ida e volta, ordem, edição incremental e integridade',()=>{
  const estado=estadoEscala(opcoes);
  const partes=particionarEstado(estado);
  assert.deepEqual(reunirEstado(JSON.parse(JSON.stringify(partes))),estado);
  assert.equal(partes.cenas.length,opcoes.cenas);
  assert.equal(partes.cabecalho.unidades.length,opcoes.personagens);
  assert.equal(partes.cabecalho.catalogoSimulado.length,opcoes.itens);
  assert.equal(partes.cabecalho.paginasDiario.length,opcoes.documentos);
  assert.equal(partes.cabecalho.tokensSimulados.length,opcoes.tokens);
  const novo=structuredClone(estado);
  novo.cenas.at(-1).tokens['u-0'].x=73;
  let plano=planejarGravacao(estado,novo);
  assert.equal(plano.gravar.length,1);
  assert.equal(plano.gravar[0].id,novo.cenas.at(-1).id);
  assert.equal(plano.cabecalhoAlterado,false);
  assert.deepEqual(plano.excluir,[]);
  novo.unidades[0].hp=18;
  plano=planejarGravacao(estado,novo);
  assert.equal(plano.cabecalhoAlterado,true);
  assert.equal(plano.gravar.length,1);
  assert.equal(estado.unidades[0].hp,40);
  const removido=novo.cenas.pop();
  assert.deepEqual(planejarGravacao(estado,novo).excluir,[removido.id]);
});
test('Rejeita IDs duplicados, partições ausentes e cena ativa inválida',()=>{
  const original=estadoEscala({cenas:2});
  const duplicado=structuredClone(original);duplicado.cenas[1].id=duplicado.cenas[0].id;
  assert.throws(()=>particionarEstado(duplicado),/duplicado/);
  const partes=particionarEstado(original);
  assert.throws(()=>reunirEstado({...partes,cenas:partes.cenas.slice(1)}),/ausente/);
  assert.throws(()=>particionarEstado({...original,cenaAtivaId:'inexistente'}),/ativa/);
});
test('Preserva campos desconhecidos, inventários, paredes, névoa e escudos',()=>{
  const estado=estadoEscala({cenas:2});
  estado.unidades[0].itens=[{id:'poção',quantidade:2,imagemConteudo:'ref'}];
  estado.unidades[0].escudo=15;
  estado.cenas[0].barreiras=[{id:'porta',aberta:false}];
  estado.cenas[0].nevoa=[{x:1,y:2}];
  estado.cenas[0].extra={legado:true};
  assert.deepEqual(reunirEstado(particionarEstado(estado)),estado);
});
