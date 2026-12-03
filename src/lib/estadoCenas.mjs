// Formato experimental sem dependência do DOM. Não altera os dados de origem.
const objeto = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const idValido = id => typeof id === 'string' && id.trim().length > 0 && id.length <= 200;
export function particionarEstado(estado) {
  if (!objeto(estado) || !Array.isArray(estado.unidades) || !Array.isArray(estado.cenas))
    throw new Error('Estado de campanha incompatível; nenhuma migração efetuada.');
  const {cenas,...cabecalho} = estado;
  const ids = new Set();
  for (const cena of cenas) {
    if (!objeto(cena) || !idValido(cena.id) || ids.has(cena.id))
      throw new Error('Cena inválida ou ID duplicado; nenhuma migração efetuada.');
    ids.add(cena.id);
  }
  if (!ids.size || !ids.has(cabecalho.cenaAtivaId))
    throw new Error('Cena ativa ausente; nenhuma migração efetuada.');
  return {cabecalho, ordem:[...ids], cenas:cenas.map(cena=>({id:cena.id,valor:cena}))};
}
export function reunirEstado(partes) {
  if (!objeto(partes) || !objeto(partes.cabecalho) || !Array.isArray(partes.ordem) || !Array.isArray(partes.cenas))
    throw new Error('Partições inválidas.');
  const porId = new Map();
  for (const cena of partes.cenas) {
    if (!objeto(cena) || !objeto(cena.valor) || !idValido(cena.id) || cena.id !== cena.valor.id || porId.has(cena.id))
      throw new Error('Partição de cena inválida ou duplicada.');
    porId.set(cena.id,cena.valor);
  }
  if (new Set(partes.ordem).size !== partes.ordem.length || partes.ordem.length !== porId.size ||
      partes.ordem.some(id=>!porId.has(id))) throw new Error('Partição de cena ausente ou ordem inválida.');
  const estado={...partes.cabecalho,cenas:partes.ordem.map(id=>porId.get(id))};
  particionarEstado(estado);
  return estado;
}
export function planejarGravacao(anterior,proximo) {
  const novo=particionarEstado(proximo);
  const velho=anterior===null?null:particionarEstado(anterior);
  const antes=new Map((velho?.cenas??[]).map(c=>[c.id,JSON.stringify(c.valor)]));
  const manter=new Set(novo.ordem);
  return {
    cabecalhoAlterado: !velho || JSON.stringify(velho.cabecalho)!==JSON.stringify(novo.cabecalho) ||
      JSON.stringify(velho.ordem)!==JSON.stringify(novo.ordem),
    gravar:novo.cenas.filter(c=>antes.get(c.id)!==JSON.stringify(c.valor)),
    excluir:[...antes.keys()].filter(id=>!manter.has(id))
  };
}
export function estadoEscala({personagens=200,cenas=100,itens=500,documentos=200,tokens=1000}={}) {
  const lista=(n,f)=>Array.from({length:n},(_,i)=>f(i));
  return {
    schemaVersion:1,titulo:'Simulação isolada',cenaAtivaId:'cena-0',
    unidades:lista(personagens,i=>({id:'u-'+i,nome:'Personagem '+i,tipo:i<6?'jogador':'npc',hp:40,ca:12,mana:30,escudo:0,itens:[]})),
    paginasDiario:lista(documentos,i=>({id:'doc-'+i,titulo:'Documento '+i,texto:'Conteúdo de teste '+i})),
    registros:[],combateAtivo:false,
    cenas:lista(cenas,i=>({id:'cena-'+i,nome:'Cena '+i,tokens:Object.fromEntries(lista(Math.min(20,personagens),j=>['u-'+j,{x:j*4,y:30,tamanho:70}])),barreiras:[],nevoa:[],iluminacao:[]})),
    catalogoSimulado:lista(itens,i=>({id:'item-'+i,nome:'Item '+i,imagem:'biblioteca:imagem-item:'+String(i).padStart(64,'0')})),
    tokensSimulados:lista(tokens,i=>({id:'token-'+i,nome:'Token '+i,arquivo:'biblioteca:token-bin-v1:'+String(i).padStart(64,'0')}))
  };
}
