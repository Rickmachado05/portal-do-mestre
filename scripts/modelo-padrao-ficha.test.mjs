import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';

const ler = caminho => readFileSync(new URL('../' + caminho, import.meta.url), 'utf8');
const js = fonte => stripTypeScriptTypes(fonte.replaceAll('export ', ''), { mode: 'transform' });

test('ficha preserva referências válidas, GIF e desvinculação explícita', async () => {
  const fonte = ler('src/hexatombe/fichasLibrary.ts').split('\n').filter(l => !l.startsWith('import ')).join('\n');
  const codigo = fonte.slice(0, fonte.indexOf('function openDb')) +
    fonte.slice(fonte.indexOf('function validarEditorOriginal'), fonte.indexOf('export async function listarFichas')) +
    fonte.slice(fonte.indexOf('export async function salvarOuAtualizarFicha'));
  const salvar = new Function(js(`
    let salvo;
    const reconhecerUniversal = () => false, normalizarIconeAcao = () => undefined;
    const buscarFicha = () => salvo;
    function transact(_, handler) {
      const req = {};
      handler({ put: v => { salvo = structuredClone(v); return req; } }, () => {});
      req.onsuccess();
    }
    ${codigo}
  `) + 'return salvarOuAtualizarFicha;')();
  const base = { name:'Neri', class:'teste', element:'ar', hpMax:10, hpCurrent:8, manaMax:5, manaCurrent:3, ca:8, temTokenPadrao:true, tokenPadraoAnimado:true };
  const f = await salvar({...base, modelo3DId:'mini-abc123'});
  assert.equal(f.dados.modelo3DId, 'mini-abc123');
  const comSkins = await salvar({...base, modelo3DId:'mini-abc123',skins3DIds:['mini-abc123','mini-def456','mini-def456','invalido']},f.id);
  assert.deepEqual(comSkins.dados.skins3DIds,['mini-def456']);
  assert.deepEqual((await salvar(base,f.id)).dados.skins3DIds,['mini-def456']);
  assert.deepEqual((await salvar({...base,skins3DIds:[]},f.id)).dados.skins3DIds,[]);
  assert.equal((await salvar(base, f.id)).dados.modelo3DId, 'mini-abc123');
  const removida = await salvar({...base, modelo3DId:undefined}, f.id);
  assert.equal(removida.dados.modelo3DId, undefined);
  assert.equal(removida.dados.tokenPadraoAnimado, true);
  assert.equal((await salvar({...base, modelo3DId:'url-invalida'})).dados.modelo3DId, undefined);
});

test('instâncias independentes, substituição manual, limites e modelo ausente', () => {
  const app = ler('src/App.tsx');
  const mini = ler('src/mesa3d/miniaturasCena3D.ts');
  const codigo = ler('src/mesa3d/animacoesMiniaturas3D.ts') +
    mini.slice(mini.indexOf('export type InstanciaMiniatura3D')) +
    app.slice(app.indexOf('function aplicarModeloDaFicha'), app.indexOf('function adicionarTokenNaCena'));
  const cena = { miniaturas: [] }, alertas = [];
  const aplicar = new Function('cena','alertas', js(`
    const CAMPAIGN_ID='c', cenaAtual={id:'a'}, window={confirm:()=>true};
    const carregarCenario3D=()=>cena, salvarCenario3D=(_,__,c)=>Object.assign(cena,c);
    const listarMiniaturas3D=()=>['mini-abc123','mini-def456'].map(id=>({id,nome:id}));
    const percentualParaChao3D=p=>({x:p.x,z:p.y}), registrarEdicao=()=>{}, enviar3D=()=>{};
    const setAlerta=m=>alertas.push(m);
    ${codigo}
  `) + 'return aplicarModeloDaFicha;')(cena,alertas);
  const p = {x:4,y:7};
  aplicar('mini-abc123','a',p);
  aplicar('mini-abc123','b',p);
  assert.equal(cena.miniaturas.length,2);
  const [a,b] = cena.miniaturas;
  assert.notEqual(a.id,b.id);
  Object.assign(a,{escala:2,oculto:true,animacaoModo:'clip',animacaoIndice:2,atalhosAnimacao:{'1':3}});
  aplicar('mini-def456','a',p);
  assert.equal(cena.miniaturas[0].modeloId,'mini-abc123');
  aplicar('mini-def456','a',p,true);
  assert.equal(cena.miniaturas[0].modeloId,'mini-def456');
  assert.equal(cena.miniaturas[0].oculto,true);
  assert.equal(cena.miniaturas[0].escala,2);
  assert.equal(cena.miniaturas[0].animacaoModo,'automatico');
  aplicar('mini-abc123','a',p,true,true);
  assert.equal(cena.miniaturas[0].id,a.id);
  assert.equal(cena.miniaturas[0].animacaoModo,'clip');
  assert.equal(cena.miniaturas[0].animacaoIndice,2);
  assert.deepEqual(cena.miniaturas[0].atalhosAnimacao,{'1':3});
  aplicar('mini-ausente','c',p);
  assert.match(alertas.at(-1),/ausente/);
  for(let i=0;i<39;i++) aplicar('mini-abc123','npc'+i,p);
  assert.equal(cena.miniaturas.length,40);
  assert.match(alertas.at(-1),/Limite/);
});
