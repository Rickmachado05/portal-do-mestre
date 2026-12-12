import test from 'node:test';
import assert from 'node:assert/strict';
import { criarAplicacaoMultiplayer } from './multiplayer-server.mjs';

test('Ações visuais: somente convidado atribuído, cena atual e atalhos publicados', {timeout:15000}, async()=>{
  const app=criarAplicacaoMultiplayer();
  const {port}=await app.escutar(0);
  const raiz='http://127.0.0.1:'+port+'/api/multiplayer';
  const controle=new AbortController();
  let leitor;
  async function chamar(path, token, corpo, esperado=200){
    const resposta=await fetch(raiz+path,{method:corpo===undefined?'GET':'POST',headers:{...(token?{Authorization:'Bearer '+token}:{}),...(corpo===undefined?{}:{'Content-Type':'application/json'})},...(corpo===undefined?{}:{body:JSON.stringify(corpo)}),signal:AbortSignal.timeout(4000)});
    const dados=await resposta.json();
    assert.equal(resposta.status,esperado,JSON.stringify(dados));
    return dados;
  }
  try{
    const host=await chamar('/salas',null,{campanha:'Ações',campanhaId:'visual-teste'},201);
    const base='/salas/'+host.codigo;
    const jogador=await chamar(base+'/entrar',null,{apelido:'Jogador'},201);
    const visitante=await chamar(base+'/entrar',null,{apelido:'Visitante'},201);
    const stream=await fetch(raiz+base+'/eventos?token='+encodeURIComponent(host.token)+'&controlador=1',{signal:controle.signal});
    assert.equal(stream.status,200);
    leitor=stream.body.getReader();
    const cena={cenaId:'arena',cenaNome:'Arena',visibilidade:'total',modoMesa:'3d',revisao:1,tokens:[
      {id:'heroi-a',nome:'A',tipo:'jogador',x:20,y:20,acoesVisuais:['0','1','invalido']},
      {id:'heroi-b',nome:'B',tipo:'jogador',x:30,y:30}
    ]};
    await chamar(base+'/mesa',host.token,cena);
    await chamar(base+'/atribuir',host.token,{pessoaId:jogador.id,personagemId:'heroi-a'});
    const pedir=(token,campos={},status=202)=>chamar(base+'/acao-visual',token,{cenaId:'arena',personagemId:'heroi-a',comando:'1',...campos},status);
    await pedir(visitante.token,{},403);
    await pedir(host.token,{},403);
    await pedir(jogador.token,{personagemId:'heroi-b'},403);
    await pedir(jogador.token,{cenaId:'antiga'},409);
    await pedir(jogador.token,{comando:'2'},403);
    await pedir(jogador.token,{comando:'girar-direita'},403);
    await pedir(jogador.token);
    let recebido='';
    const decoder=new TextDecoder();
    while(!recebido.includes('"tipo":"pedido-visual"')){
      const {value,done}=await leitor.read();
      assert.equal(done,false);
      recebido+=decoder.decode(value,{stream:true});
    }
    const pedido=recebido.split('\n').filter(s=>s.startsWith('data: ')).map(s=>JSON.parse(s.slice(6))).find(e=>e.tipo==='pedido-visual');
    assert.deepEqual(pedido,{tipo:'pedido-visual',cenaId:'arena',personagemId:'heroi-a',comando:'1'});
    await chamar(base+'/mesa',host.token,{...cena,revisao:2,tokens:cena.tokens.map(t=>t.id==='heroi-a'?{...t,acaoVisualAtiva:'1'}:t)});
    const estado=await chamar(base+'/mesa',jogador.token);
    assert.equal(estado.mesa.tokens.find(t=>t.id==='heroi-a').acaoVisualAtiva,'1');
    assert.deepEqual(estado.mesa.tokens.find(t=>t.id==='heroi-a').acoesVisuais,['0','1']);
    await chamar(base+'/atribuir',host.token,{pessoaId:jogador.id,personagemId:null});
    await pedir(jogador.token,{},403);
  }finally{
    controle.abort();
    if(leitor)await leitor.cancel().catch(()=>{});
    await app.fechar();
  }
});
