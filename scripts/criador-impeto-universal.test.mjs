import test from 'node:test';
import assert from 'node:assert/strict';
import {novaFicha,custoAtributo,custoAtiva,custoPassiva,custoExploracao,energiaAtiva,energiaExploracao,recursosFinais,totais,habilidade,importar,revisar,novoDebuff,custoDebuff,custoDebuffs,descreverDebuffs,condicoesAplicaveis,TIPOS_DEBUFF_NOVOS,debuffPadrao,padronizarDebuff} from '../src/criador-impeto/regras.mjs';
test('configuração de referência do livro e compra progressiva',()=>{
 const f=novaFicha();assert.deepEqual(totais(f),{pa:0,pr:0,pt:0,pc:0,px:0});assert.deepEqual(recursosFinais(f),{hp:40,en:30,ca:8,dados:2,fixo:2,regen:0});assert.equal(custoAtributo(14),8);assert.equal(custoAtributo(20),32);
});
test('exemplo de Suporte técnico 2.10',()=>{
 const f=novaFicha();for(const n of ['Agilidade','Destreza','Vigor','Intelecto','Percepção'])f.atributos[n]=12;f.atributos.Vontade=14;
 f.recursos={hp:5,en:9,ca:10,ataque:0,regen:1};f.derivacao={tipo:'reserva',atributo:'Vontade',justificativa:'Disciplina'};
 for(const n of ['Medicina','Engenharia','Sobrevivência','Persuasão'])f.pericias[n]=1;
 assert.equal(totais(f).pa,28);assert.equal(totais(f).pr,20);assert.equal(totais(f).pt,4);assert.deepEqual(recursosFinais(f),{hp:55,en:80,ca:10,dados:2,fixo:2,regen:1});
});
test('H06: combate, exceções reativas e exploração',()=>{
 let h={...habilidade('ativa'),quantidade:3,fixo:2};assert.equal(custoAtiva(h),19);assert.equal(energiaAtiva(h),10);
 h={...habilidade('ativa'),efeito:'escudo',fixo:2,ativacao:'reacao'};assert.equal(custoAtiva(h),17);assert.equal(energiaAtiva(h),12);
 h={...habilidade('ativa'),efeito:'mitigacao',impactos:2,ativacao:'reacao'};assert.equal(custoAtiva(h),19);assert.equal(energiaAtiva(h),12);
 h={...habilidade('passiva'),dado:4};assert.equal(custoPassiva(h),6);
 h={...habilidade('exploracao'),classe:'especializada',automatica:true};assert.equal(custoExploracao(h),12);assert.equal(energiaExploracao(h),0);
});
test('JSON próprio, dados inválidos e orçamentos',()=>{
 const f=novaFicha();assert.deepEqual(importar(JSON.parse(JSON.stringify(f))),f);assert.throws(()=>importar({formato:'hexatombe-avatar-ficha'}));f.atributos.Força=99;assert.throws(()=>importar(f));f.atributos.Força=14;f.config.pa=1;assert(revisar(f).includes('PA: orçamento excedido.'));
});

test('alterar a escala de CA não concede PR negativos',()=>{
 const f=novaFicha();f.config.ca=10;assert.equal(totais(f).pr,0);assert(revisar(f).includes('CA Base fora da escala escolhida.'));
});

test('escala alta e recursos acima de 9999 sobrevivem exportação e importação',()=>{
 const f=novaFicha();Object.assign(f.config,{hp:1000000,en:2500000,pr:100000,pc:200000,px:300000,ativas:25,tetoAtiva:100000,dadosAtaque:100,fixoAtaque:500,regen:1000});f.recursos.hp=15000;f.recursos.en=20000;f.ativas=[{...habilidade('ativa'),quantidade:200,fixo:500}];const copy=importar(JSON.parse(JSON.stringify(f)));assert.deepEqual(copy,f);assert.equal(recursosFinais(copy).hp,1045000);assert.equal(recursosFinais(copy).en,2600000);assert.equal(custoAtiva(copy.ativas[0]),2000);assert.equal(energiaAtiva(copy.ativas[0]),null);assert.throws(()=>importar({...f,config:{...f.config,hp:Number.MAX_SAFE_INTEGER+1}}));
});

test('debuff puro e dano + debuff: custos, duração, alvos e defesa',()=>{
 const f=novaFicha();f.nome='Controlador';const d={tipo:'cegueira',pc:8,efeito:'−2 nos ataques visuais',rodadas:2,remissao:'Teste ao fim do turno'};
 let h={...habilidade('ativa'),nome:'Clarão',descricao:'Luz intensa',efeito:'debuff',debuffs:[d],debuffDefesa:'resistencia',teste:'Percepção CD 15'};
 assert.equal(custoDebuffs(h),11);assert.equal(custoAtiva(h),11);assert.equal(energiaAtiva(h),6);
 assert.equal(custoAtiva({...h,alvos:2,distante:true}),21);
 assert.equal(custoAtiva({...h,efeito:'dano'}),16);
 assert.equal(custoAtiva({...h,debuffs:[d,novoDebuff('lentidao')]}),15);
 f.ativas=[h];assert.deepEqual(importar(JSON.parse(JSON.stringify(f))),f);
 assert(descreverDebuffs(h).includes('2 rodada(s)'));
 f.ativas=[{...h,debuffs:[]}];assert(revisar(f).some(e=>e.includes('adicione ao menos uma condição')));
 f.ativas=[{...h,teste:''}];assert(revisar(f).some(e=>e.includes('resistência inicial')));
 f.ativas=[{...h,debuffs:[{...d,remissao:''}]}];assert(revisar(f).some(e=>e.includes('escape/remissão')));
 for(const invalido of [{...h,debuffs:[d,d]},{...h,debuffs:[{...d,pc:0}]},{...h,debuffs:[{...d,rodadas:0}]},{...h,ativacao:'buff'},{...h,efeito:'cura'},{...h,debuffDefesa:'outra'}]){f.ativas=[invalido];assert.throws(()=>importar(f));}
});
test('JSON v1 anterior sem campos de condição mantém preço e migra sem perda',()=>{
 const f=novaFicha();const h=habilidade('ativa');delete h.debuffs;delete h.debuffDefesa;f.ativas=[h];
 const antes=custoAtiva(h),depois=importar(f);
 assert.equal(custoAtiva(depois.ativas[0]),antes);assert.deepEqual(depois.ativas[0].debuffs,[]);assert.equal(depois.ativas[0].debuffDefesa,'ca');
});

test('D03: fórmulas da bateria, energia, híbridos, escalas e importação',()=>{
 const f=novaFicha(),d={...novoDebuff('queimadura'),rodadas:2,efeito:'Fogo',remissao:'Apagar'};
 const h={...habilidade('ativa'),efeito:'debuff',debuffs:[d]};
 assert.equal(custoAtiva(h),8);assert.equal(energiaAtiva(h),6);
 assert.equal(custoDebuff({...d,rodadas:3,quantidade:2}),24);
 assert.equal(custoDebuff({...d,dado:4,rodadas:1}),4);
 assert.equal(custoDebuff({...d,dado:12,quantidade:3,rodadas:3}),63);
 assert.equal(custoAtiva({...h,efeito:'dano',dado:6,quantidade:2}),16);
 assert.equal(custoAtiva({...h,alvos:4,distante:true}),25);
 for(const tipo of ['fraqueza','vulnerabilidade']){
 const m={...novoDebuff(tipo),intensidade:6,impactos:3,efeito:'Impactos diretos',remissao:'Fim'};
 assert.equal(custoDebuff(m),18);assert.equal(custoDebuff({...m,intensidade:1,impactos:1}),4);
 assert.equal(custoDebuff({...m,rodadas:1}),18);
 f.ativas=[{...h,debuffs:[m]}];assert.deepEqual(importar(f),f);
 f.ativas=[{...h,debuffs:[{...m,rodadas:3}]}];assert.throws(()=>importar(f));
 }
 const ca={...novoDebuff('tontura'),intensidade:2,rodadas:2};
 assert.equal(custoDebuff(ca),19);
 f.ativas=[{...h,debuffs:[{...ca,intensidade:3}]}];assert.throws(()=>importar(f));
 assert.equal(custoDebuff(novoDebuff('lentidao')),4);
 assert.equal(custoDebuff(novoDebuff('imobilizacao')),8);
 assert.equal(custoDebuff(novoDebuff('silenciamento')),10);
 assert.equal(custoDebuff({...novoDebuff('silenciamento'),rodadas:2}),13);
 assert.equal(energiaAtiva({...habilidade('ativa'),efeito:'atordoamento'}),12);
 f.ativas=[h];assert.deepEqual(importar(f),f);
 assert.equal(condicoesAplicaveis(h)[0].chave,'periodico:queimadura');
 assert.equal(condicoesAplicaveis({...h,debuffs:[novoDebuff('exaustao')]}).length,1);
 const alt={...novoDebuff('queimadura'),tipo:'personalizado'}; // configuração criada antes da simplificação
 assert.equal(condicoesAplicaveis({...h,debuffs:[alt]})[0].chave,'periodico:outro');
 f.ativas=[{...h,debuffs:[novoDebuff('cegueira'),novoDebuff('medo')]}];assert(revisar(f).some(e=>e.includes('duplique')));
});

test('D03 simplificado: cada tipo determina a mecânica, sem seleção arbitrária',()=>{
 const mapa={cegueira:'acerto',tontura:'ca',abalado:'acerto',fraqueza:'fraqueza',vulnerabilidade:'vulnerabilidade',lentidao:'lentidao',imobilizacao:'imobilizacao',silenciamento:'silenciamento',exaustao:'exaustao',envenenamento:'periodico',sangramento:'periodico',queimadura:'periodico',medo:'acerto',confusao:'acerto'};
 assert.deepEqual(TIPOS_DEBUFF_NOVOS,Object.keys(mapa));
 for(const [tipo,familia] of Object.entries(mapa)){
 const d=novoDebuff(tipo);assert.equal(d.familia,familia);assert(debuffPadrao(d));assert(Number.isSafeInteger(custoDebuff(d)));
 }
 assert.throws(()=>novoDebuff('personalizado'));
 assert.equal(custoDebuff({...novoDebuff('exaustao'),rodadas:2}),9);
 const antigo={...novoDebuff('queimadura'),tipo:'cegueira',rodadas:3,efeito:'Descrição anterior',remissao:'Fim'};
 const f=novaFicha();f.ativas=[{...habilidade('ativa'),efeito:'debuff',debuffs:[antigo]}];
 assert.deepEqual(importar(f),f);assert(!debuffPadrao(antigo));assert.equal(custoDebuff(antigo),12);
 const novo=padronizarDebuff(antigo);assert.equal(novo.familia,'acerto');assert.equal(novo.rodadas,3);assert.equal(novo.efeito,antigo.efeito);assert.equal(novo.remissao,antigo.remissao);assert(debuffPadrao(novo));assert.equal(custoDebuff(novo),14);
 const legado={tipo:'exaustao',pc:9,rodadas:2,efeito:'Anterior',remissao:'Fim'};
 f.ativas[0].debuffs=[legado];assert.deepEqual(importar(f),f);assert.equal(custoDebuff(legado),12);assert(!debuffPadrao(legado));
});
