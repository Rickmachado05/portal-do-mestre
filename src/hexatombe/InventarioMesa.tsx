import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { prepararImagensInventario } from './armazenamentoItens';
import {
  CATEGORIAS,
  EFEITOS,
  listarItens,
  itemDisponivelNaCampanha, vinculosItem,
  type CategoriaItem,
  type ItemInventario,
  type ModeloItem,
} from './itensLibrary';
import ImagemItem from './ImagemItem';
import VisualizadorItem from './VisualizadorItem';
import ModalCriarItem from './ModalCriarItem';
import './InventarioMesa.css';
import {useOrganizacaoInventario, ControlesCartaoItem} from './organizacaoInventario';

type Props = {
  campanhaId: string;
  nome: string;
  itens: ItemInventario[];
  usaRegrasImpeto: boolean;
  onAdicionar: (item: ModeloItem, quantidade: number) => void;
  onQuantidade: (id: string, quantidade: number) => void;
  destinatarios: { id: string; nome: string }[];
  onTransferir: (itemId: string, destinatarioId: string, quantidade: number) => boolean;
  onUsar: (item: ItemInventario) => void;
  onRemover: (id: string) => void;
};
export default function InventarioMesa({
  campanhaId,
  nome,
  itens,
  usaRegrasImpeto,
  onAdicionar,
  onQuantidade,
  destinatarios,
  onTransferir,
  onUsar,
  onRemover,
}: Props) {
  const idUnico = useId();
  const [catalogo, setCatalogo] = useState<ModeloItem[]>([]);
  const [catalogoId, setCatalogoId] = useState('');
  const [buscaInventario,setBuscaInventario]=useState('');
  const [entregaAberta,setEntregaAberta]=useState(false);
  const [categoriaEntrega, setCategoriaEntrega] = useState('todas');
  const [escopoEntrega, setEscopoEntrega] = useState('disponiveis');
  const [entregando, setEntregando] = useState(false);
  const [erroEntrega, setErroEntrega] = useState('');
  const entregaRef = useRef(false);
  const nomeAtual = useRef(nome);
  nomeAtual.current = nome;
  async function entregar(item: ModeloItem, q: number) {
    if (entregaRef.current) return;
    entregaRef.current = true;
    setEntregando(true);
    setErroEntrega('');
    try {
      const pronto = await prepararImagensInventario(item);
      if (nomeAtual.current !== nome) throw new Error('O personagem mudou durante a entrega. Tente novamente.');
      onAdicionar(pronto, q);
    } catch (e) { setErroEntrega(e instanceof Error ? e.message : 'Não foi possível entregar o item.'); }
    finally { entregaRef.current = false; setEntregando(false); }
  }
  const [quantidade, setQuantidade] = useState(1);
  const [confirmar, setConfirmar] = useState<string | null>(null);
  const [categoriaFiltro, setCategoriaFiltro] = useState<CategoriaItem | 'todas'>('todas');
  const [itemEmTransferencia, setItemEmTransferencia] = useState<string | null>(null);
  const [destinatarioId, setDestinatarioId] = useState('');
  const [qtdTransferir, setQtdTransferir] = useState(1);
  const [novoRapido, setNovoRapido] = useState(false);
  const [visualizandoId, setVisualizandoId] = useState<string | null>(null);
  const itemVisualizado = itens.find((item) => item.id === visualizandoId) || null;
  const itensFiltrados = useMemo(() => {
    const busca = buscaInventario.trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR');
    return itens.filter(item =>
      (categoriaFiltro==='todas'||item.categoria===categoriaFiltro) &&
      item.nome.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').includes(busca));
  },[itens,categoriaFiltro,buscaInventario]);
  const organizacao=useOrganizacaoInventario(`${campanhaId}:${nome}`,itensFiltrados);
  function abrirTransferencia(itemId: string) {
    setItemEmTransferencia(itemId);
    setDestinatarioId('');
    setQtdTransferir(1);
    setConfirmar(null);
  }
  function concluirTransferencia(item: ItemInventario) {
    if (!destinatarioId) return;
    if (onTransferir(item.id, destinatarioId, qtdTransferir)) {
      setItemEmTransferencia(null);
      setDestinatarioId('');
      setQtdTransferir(1);
    }
  }
  useEffect(() => {
    let ativo = true;
    const refresh = () => { void listarItens().then((lista) => { if (ativo) setCatalogo(lista); }).catch(console.error); };
    refresh();
    window.addEventListener('focus', refresh);
    window.addEventListener('storage', refresh);
    window.addEventListener('portal-mestre-itens-alterados', refresh);
    return () => {
      ativo = false;
      window.removeEventListener('focus', refresh);
      window.removeEventListener('storage', refresh);
      window.removeEventListener('portal-mestre-itens-alterados', refresh);
    };
  }, []);
  const disponiveis = useMemo(() => catalogo.filter(x => itemDisponivelNaCampanha(x,campanhaId,escopoEntrega !== 'campanha') && (escopoEntrega !== 'globais' || vinculosItem(x).length === 0) && (categoriaEntrega === 'todas' || x.categoria === categoriaEntrega)).sort((a,b)=>a.nome.localeCompare(b.nome,'pt-BR')), [catalogo,campanhaId,escopoEntrega,categoriaEntrega]);
  const selecionado = disponiveis.find(x=>x.id===catalogoId);
  return (
    <div className="imp-inventario">
      <div className="imp-inventario-intro">
        <strong>Inventário de {nome}</strong>
        <p>
          Itens salvos neste personagem e nesta campanha. Os efeitos do Ímpeto são aplicados somente
          quando você usa o item.
        </p>
      </div>
      <div className="imp-inventario-acesso">
        <button type="button" className="imp-inventario-entrega-toggle" aria-expanded={entregaAberta}
          aria-controls={`${idUnico}-entrega`} onClick={()=>setEntregaAberta(v=>!v)}>
          <span>＋ Entregar item</span><span aria-hidden="true">{entregaAberta?'⌃':'⌄'}</span>
        </button>
        <button type="button" className="imp-item-criacao-atalho" onClick={()=>setNovoRapido(true)}>＋ Criar item</button>
      </div>
      <div className="imp-inventario-add" id={`${idUnico}-entrega`} hidden={!entregaAberta}>
        <label htmlFor={`${idUnico}-imp-item-catalogo`}>Entregar item do catálogo</label>
        <label className="imp-item-filtro-entrega">Acervo <select value={escopoEntrega} onChange={e=>{setEscopoEntrega(e.target.value);setCatalogoId('');}}><option value="disponiveis">Campanha e globais</option><option value="campanha">Somente esta campanha</option><option value="globais">Somente globais</option></select></label>
        <label className="imp-item-filtro-entrega">Categoria <select value={categoriaEntrega} onChange={e=>{setCategoriaEntrega(e.target.value);setCatalogoId('');}}><option value="todas">Todas as categorias</option>{Object.entries(CATEGORIAS).map(([id,nome])=><option key={id} value={id}>{nome}</option>)}</select></label>
        <select
          id={`${idUnico}-imp-item-catalogo`}
          value={selecionado?.id || ''}
          onChange={(e) => setCatalogoId(e.target.value)}
        >
          <option value="">Selecione um item…</option>
          {Object.entries(CATEGORIAS).map(([id,nome])=>{const grupo=disponiveis.filter(x=>x.categoria===id);return grupo.length ? <optgroup key={id} label={nome}>{grupo.map(x=><option value={x.id} key={x.id}>{x.nome}{vinculosItem(x).length===0?' · Global':''}</option>)}</optgroup> : null;})}
        </select>
        {selecionado && (
          <div className="imp-item-previsualizacao">
            <ImagemItem
              imagem={selecionado.imagem}
              categoria={selecionado.categoria}
              nome={selecionado.nome}
            />
            <div>
              <strong>{selecionado.nome}</strong>
              <small>
                {CATEGORIAS[selecionado.categoria]} · {EFEITOS[selecionado.efeito]}
              </small>
            </div>
          </div>
        )}
        <div>
          <label>
            Qtd.{' '}
            <input
              type="number"
              min={1}
              max={999}
              step={1}
              value={quantidade}
              onChange={(e) =>
                setQuantidade(Math.min(999, Math.max(1, Math.trunc(Number(e.target.value)) || 1)))
              }
            />
          </label>
          <button
            type="button"
            className="imp-item-add-button"
            disabled={!selecionado || entregando}
            onClick={() => {
              if (selecionado) void entregar(selecionado, quantidade);
            }}
          >
            {entregando ? 'Preparando…' : '＋ Entregar'}
          </button>
        </div>
        <a href="/itens/" target="_self">
          ⚒ Biblioteca completa de itens
        </a>
      </div>
      {erroEntrega && <p role="alert" className="imp-inventario-erro">{erroEntrega}</p>}
      <div className="imp-inventario-filtros">
        <label htmlFor={`${idUnico}-imp-busca`}>Buscar item</label>
        <input id={`${idUnico}-imp-busca`} type="search" placeholder="Nome do item…" value={buscaInventario}
          onChange={e=>{setBuscaInventario(e.target.value);setItemEmTransferencia(null);}}/>
        <label htmlFor={`${idUnico}-imp-filtro-categoria`}>Categoria</label>
        <select
          id={`${idUnico}-imp-filtro-categoria`}
          value={categoriaFiltro}
          onChange={(e) => {
            setCategoriaFiltro(e.target.value as CategoriaItem | 'todas');
            setItemEmTransferencia(null);
          }}
        >
          <option value="todas">Todas as categorias</option>
          {(Object.keys(CATEGORIAS) as CategoriaItem[]).map((c) => (
            <option value={c} key={c}>
              {CATEGORIAS[c]}
            </option>
          ))}
        </select>
        <small>
          {itensFiltrados.length} tipo(s) de item exibido(s) ·{' '}
          {itensFiltrados.reduce((total, item) => total + item.quantidade, 0)} unidade(s)
        </small>
      </div>
      {itensFiltrados.length ? (
        <div className="imp-itens-lista">
          {organizacao.ordenados.map((item) => (
            <article key={item.id} className="imp-item-cartao" data-item-organizacao={item.id}
              data-recolhido={organizacao.recolhidos.has(item.id)}
              data-arrastando={organizacao.arrastando===item.id}
              data-destino={organizacao.destino===item.id}>
              <ControlesCartaoItem item={item} organizacao={organizacao}/>
              <div className="imp-item-cabecalho-visual">
                <ImagemItem imagem={item.imagem} categoria={item.categoria} nome={item.nome} />
                <div className="imp-item-texto">
                  <div className="imp-item-titulo">
                    <strong>{item.nome}</strong>
                    <span>{CATEGORIAS[item.categoria]}</span>
                  </div>
                  <small>
                    {EFEITOS[item.efeito]}
                    {item.valor ? ` · ${item.valor}` : ''}
                    {item.consumivel ? ' · Consome 1 ao usar' : ''}
                  </small>
                  {item.descricao && <details className="imp-item-descricao"><summary>Descrição</summary><p>{item.descricao}</p></details>}
                </div>
              </div>
              <div className="imp-item-controles">
                <button
                  type="button"
                  className="imp-item-ver"
                  onClick={() => setVisualizandoId(item.id)}
                  title={`Visualizar ${item.nome} sem consumir`}
                >
                  ▣ Ver
                </button>
                <label>
                  Qtd.{' '}
                  <input
                    aria-label={`Quantidade de ${item.nome}`}
                    type="number"
                    min={1}
                    max={9999}
                    step={1}
                    value={item.quantidade}
                    onChange={(e) => onQuantidade(item.id, Number(e.target.value))}
                  />
                </label>
                {item.categoria !== 'documento' && (
                  <button
                    type="button"
                    onClick={() => onUsar(item)}
                    disabled={
                      item.quantidade <= 0 ||
                      (usaRegrasImpeto && item.efeito !== 'nenhum' && !item.valor)
                    }
                    title={
                      item.efeito === 'dano'
                        ? 'Rolar dano (sem escolher alvo automaticamente)'
                        : 'Usar item'
                    }
                  >
                    {item.efeito === 'dano' ? '⚄ Rolar' : 'Usar'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    itemEmTransferencia === item.id
                      ? setItemEmTransferencia(null)
                      : abrirTransferencia(item.id)
                  }
                  disabled={!destinatarios.length}
                  title={
                    destinatarios.length
                      ? 'Transferir item para outro personagem de jogador'
                      : 'Adicione outro personagem de jogador à campanha para transferir'
                  }
                >
                  ↗ Dar
                </button>
                {confirmar === item.id ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        onRemover(item.id);
                        setConfirmar(null);
                      }}
                    >
                      Retirar mesmo
                    </button>
                    <button type="button" onClick={() => setConfirmar(null)}>
                      Cancelar
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmar(item.id)}
                    title="Retirar todas as unidades do inventário"
                    aria-label={`Retirar ${item.nome} do inventário`}
                  >
                    ×
                  </button>
                )}
              </div>
              {itemEmTransferencia === item.id && (
                <div className="imp-item-transferencia" aria-label={`Transferir ${item.nome}`}>
                  <strong>Dar {item.nome} para outro personagem</strong>
                  <div className="imp-item-transferencia-campos">
                    <label>
                      Destinatário
                      <select
                        aria-label={`Destinatário de ${item.nome}`}
                        value={destinatarioId}
                        onChange={(e) => setDestinatarioId(e.target.value)}
                      >
                        <option value="">Selecione um personagem…</option>
                        {destinatarios.map((d) => (
                          <option value={d.id} key={d.id}>
                            {d.nome}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Quantidade
                      <input
                        aria-label={`Quantidade para transferir de ${item.nome}`}
                        type="number"
                        min={1}
                        max={item.quantidade}
                        step={1}
                        value={qtdTransferir}
                        onChange={(e) =>
                          setQtdTransferir(
                            Math.min(
                              item.quantidade,
                              Math.max(1, Math.trunc(Number(e.target.value)) || 1),
                            ),
                          )
                        }
                      />
                    </label>
                  </div>
                  <p>
                    Transfere somente a quantidade escolhida. Nenhum efeito de cura, dano ou Mana é
                    aplicado.
                  </p>
                  <div className="imp-item-transferencia-acoes">
                    <button
                      type="button"
                      disabled={
                        !destinatarioId || qtdTransferir < 1 || qtdTransferir > item.quantidade
                      }
                      onClick={() => concluirTransferencia(item)}
                    >
                      Confirmar entrega
                    </button>
                    <button type="button" onClick={() => setItemEmTransferencia(null)}>
                      Cancelar
                    </button>
                  </div>
                </div>
              )}
            </article>
          ))}
        </div>
      ) : (
        <p className="imp-inventario-vazio">
          {itens.length
            ? 'Nenhum item corresponde à busca ou categoria.'
            : `Nenhum item com ${nome}. Escolha um item do catálogo para começar.`}
        </p>
      )}
      {novoRapido && (
        <ModalCriarItem
          personagemNome={nome}
          campanhaId={campanhaId}
          onCriado={(item, quantidade) => {
            setCatalogo((lista) => [...lista.filter((x) => x.id !== item.id), item]);
            setCatalogoId(item.id);
            void entregar(item, quantidade);
          }}
          onFechar={() => setNovoRapido(false)}
        />
      )}
      {itemVisualizado && (
        <VisualizadorItem item={itemVisualizado} onFechar={() => setVisualizandoId(null)} />
      )}
      <p className="imp-item-nota">
        Armas rolam dano, mas não atingem automaticamente outro personagem. Escudos não acumulam:
        mantém-se o maior. Consumíveis só são descontados após um uso válido. Fora do Ímpeto, os
        efeitos são apenas narrativos.
      </p>
    </div>
  );
}
