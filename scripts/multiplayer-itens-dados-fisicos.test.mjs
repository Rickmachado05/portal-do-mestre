import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

// Exercita o handler real da mesa com um armazenamento em memória, sem rede ou GPU.
const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
const trecho = (a, b) => {
  const inicio = app.indexOf(a), fim = app.indexOf(b, inicio);
  assert.ok(inicio >= 0 && fim > inicio, a);
  return app.slice(inicio, fim);
};
const fonte = trecho('function rolar(formula: string)', '\nfunction App()') +
  trecho('  async function atenderPedidoItemMultiplayer(', '  function lancarDados(') +
  '\nreturn { atenderPedidoItemMultiplayer, concluirRolagemFisica, cancelarPedidoRolado };';
const js = ts.transpileModule(fonte, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None } }).outputText;
function preparar(valor = '2d8+2') {
  const unidade = { id:'p', tipo:'jogador', nome:'Herói', hp:20, hpMax:50, mana:5, itens:[
    { id:'i', nome:'Poção', efeito:'cura', categoria:'consumivel', valor, quantidade:2, consumivel:true }
  ]};
  const estado = { unidades:[unidade], registros:[] };
  let fila = [], ativa = null, publicados = [], contador = 0, historico = [];
  const ctx = { CAMPAIGN_ID:'teste', usaRegrasImpeto:true, estadoInicial:()=>estado,
    pedidosItemEmRolagem:{current:new Map()}, id:()=>String(++contador),
    window:{setTimeout:()=>1,clearTimeout:()=>{}},
    analisarValorItem:(v)=> /^\d+$/.test(v)?{tipo:'fixo',valor:Number(v)}:{tipo:'dados',formula:v},
    alterarMesaCompartilhada:(_,fn)=>{ const copia=structuredClone(estado); if(!fn(copia))return false;
      estado.unidades=copia.unidades;estado.registros=copia.registros;return true; },
    consumirItem:(itens,id)=>itens.map(i=>i.id===id?{...i,quantidade:i.quantidade-1}:i).filter(i=>i.quantidade>0),
    concederEscudo:Math.max,
    setCampanha:()=>{},setAlerta:()=>{},setErro:()=>{},
    setFilaRolagens:f=>{fila=f(fila)},setRolagemDestacada:f=>{ativa=typeof f==='function'?f(ativa):f},
    publicarRolagemMestre:async(...args)=>{publicados.push(args)},adicionarRegistro:(...args)=>historico.push(args),
    get rolagemDestacada(){return ativa;},
  };
  const engine = new Function('ctx', 'with(ctx){'+js+'}')(ctx);
  const pedido={operacao:'usar',pedidoId:'req',personagemId:'p',itemId:'i',quantidade:1};
  return {estado,engine,pedido,publicados,historico,
    iniciar:()=>{ativa=fila.shift();assert.ok(ativa);return ativa.id;},
    fila:()=>fila, item:()=>estado.unidades[0].itens[0],
    hp:()=>estado.unidades[0].hp};
}
test('aguarda física, aplica faces únicas, publica e consome uma vez', async()=>{
  const t=preparar();const p=t.engine.atenderPedidoItemMultiplayer(t.pedido);
  assert.equal(t.hp(),20);assert.equal(t.item().quantidade,2);
  const id=t.iniciar();t.engine.concluirRolagemFisica(id,[3,5]);t.engine.concluirRolagemFisica(id,[8,8]);
  assert.equal((await p).ok,true);assert.equal(t.hp(),30);assert.equal(t.item().quantidade,1);
  assert.equal(t.publicados.length,1);assert.deepEqual(t.publicados[0][3],[3,5]);
  assert.match(t.estado.registros[0].texto,/2d8\+2 \[3, 5\] \+ 2 = 10/);
  assert.equal(t.historico.length,0);
});
test('item fixo não inicia dados',async()=>{const t=preparar('10');
  assert.equal((await t.engine.atenderPedidoItemMultiplayer(t.pedido)).ok,true);
  assert.equal(t.hp(),30);assert.equal(t.fila().length,0);assert.equal(t.item().quantidade,1);
});
test('cancelar não consome e callback tardio é ignorado',async()=>{
  const t=preparar();const p=t.engine.atenderPedidoItemMultiplayer(t.pedido);const id=t.iniciar();
  t.engine.cancelarPedidoRolado(id,'cancelado');t.engine.concluirRolagemFisica(id,[8,8]);
  assert.equal((await p).ok,false);assert.equal(t.hp(),20);assert.equal(t.item().quantidade,2);assert.equal(t.publicados.length,0);
});
test('revalida fórmula e estoque quando física termina',async()=>{
  const t=preparar();const p=t.engine.atenderPedidoItemMultiplayer(t.pedido);const id=t.iniciar();
  t.item().valor='4d8';t.engine.concluirRolagemFisica(id,[3,5]);
  assert.equal((await p).ok,false);assert.equal(t.hp(),20);assert.equal(t.item().quantidade,2);assert.equal(t.publicados.length,0);
});
test('faces inválidas não aplicam item',async()=>{
  const t=preparar();const p=t.engine.atenderPedidoItemMultiplayer(t.pedido);const id=t.iniciar();
  t.engine.concluirRolagemFisica(id,[9,1]);
  assert.equal((await p).ok,false);assert.equal(t.hp(),20);assert.equal(t.item().quantidade,2);
});
