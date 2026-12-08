import test from 'node:test';import assert from 'node:assert/strict';import {novaFicha,habilidade,novoDebuff} from '../src/criador-impeto/regras.mjs';import {converterUniversal,acoesUniversais} from '../src/impeto/universal.mjs';
test('preserva escala e todas as habilidades sem reprecificar A01',()=>{const f=novaFicha();f.nome='Teste universal';f.config.hp=1000000;f.config.en=2000000;f.config.ativas=7;f.config.passivas=2;f.ativas=Array.from({length:7},(_,i)=>({...habilidade('ativa'),nome:'Técnica '+i,descricao:'Efeito'}));f.ativas[0]={...f.ativas[0],efeito:'mitigacao',ativacao:'reacao',impactos:2,gatilho:'Acerto'};f.ativas[1].custoAlternativo='35 EN';f.passivas=Array.from({length:2},(_,i)=>({...habilidade('passiva'),nome:'Passiva '+i,descricao:'Efeito',gatilho:'Acerto'}));f.exploracao=[{...habilidade('exploracao'),nome:'Explorar',descricao:'Efeito',classe:'especializada'}];const d=converterUniversal(f);assert.equal(d.impeto.escala,'universal-v1');assert.equal(d.hpMax,1000000);assert.equal(d.manaMax,2000000);assert.deepEqual(d.impeto.origem,f);assert.equal(d.skills.length,7);const a=acoesUniversais(d);assert.equal(a.length,11);assert.equal(a[1].pc,19);assert.equal(a[1].custo,12);assert.equal(a[2].custo,35);assert.equal(a.at(-1).px,8);});

test('projeção no Portal preserva condições e não cria dado de dano para controle puro',()=>{
 const f=novaFicha();f.nome='Controle';const d={...novoDebuff('cegueira'),efeito:'−2 em ataques visuais',remissao:'Fim da rodada'};
 const h={...habilidade('ativa'),nome:'Clarão',descricao:'Luz',efeito:'debuff',debuffDefesa:'resistencia',teste:'Percepção CD 15',debuffs:[d]};
 f.ativas=[h,{...h,nome:'Rajada',efeito:'dano',debuffDefesa:'ca'}];
 const dados=converterUniversal(f),a=acoesUniversais(dados);
 assert.equal(a[1].categoria,'controle');assert.equal(a[1].valor,'Debuff (sem dano)');assert.equal(a[1].exigeCA,false);assert.equal(a[1].pc,8);
 assert(a[1].restricoes.includes('Cegueira'));assert(a[1].restricoes.includes('Fim da rodada'));
 assert.equal(a[2].valor,'1d8');assert.equal(a[2].exigeCA,true);assert.equal(a[2].pc,13);assert.equal(a[2].categoria,'ofensiva');
 assert.deepEqual(dados.impeto.origem,f);
});

test('D03: metadados de condição são registrados sem transformar dano periódico em ataque direto',()=>{
 const f=novaFicha();f.nome='D03';
 f.ativas=[{...habilidade('ativa'),nome:'Veneno',descricao:'Toxina',efeito:'debuff',debuffs:[{...novoDebuff('envenenamento'),rodadas:3,efeito:'Toxina',remissao:'Antídoto'}]}];
 const d=converterUniversal(f),a=acoesUniversais(d)[1];assert.equal(a.pc,12);assert.equal(a.custo,6);assert.equal(a.valor,'Debuff (sem dano)');assert.equal(a.debuffsAplicaveis[0].turnos,3);assert.equal(a.debuffsAplicaveis[0].chave,'periodico:envenenamento');assert(a.restricoes.includes('1d6 por aplicação'));
});
