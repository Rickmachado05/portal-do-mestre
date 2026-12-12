import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { listarCampanhas } from '../hexatombe/campaignLibrary';
import {
  listarMiniaturas3D,
  chaveImagemMiniatura3D,
  CATEGORIAS_MINIATURAS_3D,
  atualizarOrganizacaoMiniaturas3D,
  filtrarMiniaturas3D,
  listarPastasMiniaturas3D,
  criarPastaMiniaturas3D,
  moverMiniaturasParaPasta3D,
  excluirPastaVaziaMiniaturas3D,
  localizarUsoMiniatura3D,
  classificarModelosParaExclusao3D,
  excluirMiniaturaDaBiblioteca3D,
  renomearMiniaturaDaBiblioteca3D,
  validarMiniaturaGLB,
  importarMiniatura3D,
  substituirMiniaturaDaBiblioteca3D,
  formatarMB,
  LIMITE_BIBLIOTECA,
  LIMITE_TOTAL_BIBLIOTECA_BYTES,
  type Miniatura3DRegistro,
  type AnaliseMiniatura3D,
} from '../lib/bibliotecaMiniaturas3D';
import { urlVoltarMesa3D } from '../lib/navegacaoBibliotecaMiniaturas';
import { carregarArquivos } from '../lib/storage';
import './BibliotecaModelos3D.css';

// O visualizador WebGL só é montado quando o mestre abre a janela de inspeção.
const PreviewMiniatura3D = lazy(() => import('../mesa3d/PreviewMiniatura3D'));

function VisualizadorModelo3D({ modelo, fechar }: { modelo: Miniatura3DRegistro; fechar: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const janela = dialog.current;
    if (!janela) return;
    janela.showModal();
    return () => { if (janela.open) janela.close(); };
  }, []);
  return (
    <dialog ref={dialog} className="gm-modelos-visualizador" aria-labelledby="gm-modelos-visualizador-titulo"
      onCancel={(e) => { e.preventDefault(); fechar(); }}>
      <div className="gm-modelos-visualizador-conteudo">
        <header className="gm-modelos-visualizador-cabecalho">
          <div>
            <small>VISUALIZADOR 3D</small>
            <h2 id="gm-modelos-visualizador-titulo">{modelo.nome}</h2>
            <p>{formatarMB(modelo.bytes)} · {modelo.triangulos.toLocaleString('pt-BR')} triângulos · {modelo.animacoes || 0} animações</p>
          </div>
          <button type="button" onClick={fechar} aria-label="Fechar visualizador 3D">✕ Fechar</button>
        </header>
        <div className="gm-modelos-visualizador-corpo">
          <Suspense fallback={<p className="gm-modelos-vazio">Preparando visualizador 3D...</p>}>
            <PreviewMiniatura3D key={modelo.id + ':' + (modelo.atualizadoEm || '')} modeloId={modelo.id} controles />
          </Suspense>
        </div>
        <footer className="gm-modelos-visualizador-rodape">
          Arraste para girar · Shift + arrastar para deslocar · Roda do mouse para zoom · Esc para fechar
          <span>Inspeção local: não modifica o modelo nem a campanha.</span>
        </footer>
      </div>
    </dialog>
  );
}

export default function BibliotecaModelos3D() {
  const voltarMesa = urlVoltarMesa3D(window.location.search);
  const [modelos, setModelos] = useState<Miniatura3DRegistro[]>(listarMiniaturas3D);
  const [selecionado, setSelecionado] = useState('');
  const [visualizadorId, setVisualizadorId] = useState('');
  const modeloVisualizado = modelos.find(m => m.id === visualizadorId);
  const [filtro, setFiltro] = useState('');
  const [categoriaFiltro, setCategoriaFiltro] = useState<string | null>(null);
  const [somenteFavoritos, setSomenteFavoritos] = useState(false);
  const [categoriaLote, setCategoriaLote] = useState('');
  const [rascunhoEtiquetas, setRascunhoEtiquetas] = useState<{ id: string; valor: string } | null>(null);
  const [pastas, setPastas] = useState(listarPastasMiniaturas3D);
  const [pastaAtual, setPastaAtual] = useState<string | null>(null);
  const [novaPasta, setNovaPasta] = useState('');
  const [destinoLote, setDestinoLote] = useState('');
  const [pastaImportacao, setPastaImportacao] = useState('');
  const [aba, setAba] = useState<'biblioteca' | 'importar'>('biblioteca');
  const [avancado, setAvancado] = useState(false);
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [nomeOriginal, setNomeOriginal] = useState('');
  const [substituirId, setSubstituirId] = useState('');
  const modeloSubstituido = modelos.find(m => m.id === substituirId);
  const [analise, setAnalise] = useState<AnaliseMiniatura3D | null>(null);
  const [lote, setLote] = useState<
    { arquivo: File; nomeOriginal?: string; analise?: AnaliseMiniatura3D; erro?: string }[]
  >([]);
  const [ocupado, setOcupado] = useState(false);
  const [imagens, setImagens] = useState<Record<string, string>>({});
  const [imagensProntas, setImagensProntas] = useState(false);
  const [revisaoImagens, setRevisaoImagens] = useState(0);
  const [modoGrade, setModoGrade] = useState(() => {
    try { return localStorage.getItem('portal-mestre-biblioteca-visualizacao-v1') === 'galeria'; }
    catch { return false; }
  });
  useEffect(() => {
    try { localStorage.setItem('portal-mestre-biblioteca-visualizacao-v1', modoGrade ? 'galeria' : 'lista'); }
    catch { /* Preferência visual não impede uso da biblioteca. */ }
  }, [modoGrade]);
  const [gerandoImagens, setGerandoImagens] = useState(false);
  const cancelarImagens = useRef(false);
  const vivo = useRef(true);
  const idsImagens = JSON.stringify(modelos.map((m) => m.id));
  useEffect(() => {
    vivo.current = true;
    return () => { vivo.current = false; cancelarImagens.current = true; };
  }, []);
  useEffect(() => {
    let ativo = true;
    const urls: string[] = [];
    const ids: string[] = JSON.parse(idsImagens);
    setImagensProntas(false);
    void carregarArquivos(ids.map(chaveImagemMiniatura3D)).then((blobs) => {
      if (!ativo) return;
      const resultado: Record<string, string> = {};
      blobs.forEach((blob, i) => {
        if (!blob || !blob.type.startsWith('image/')) return;
        const url = URL.createObjectURL(blob);
        urls.push(url);
        resultado[ids[i]] = url;
      });
      setImagens(resultado);
      setImagensProntas(true);
    }).catch(() => {
      if (ativo) { setImagens({}); setImagensProntas(true); }
    });
    return () => { ativo = false; urls.forEach((url) => URL.revokeObjectURL(url)); };
  }, [idsImagens, revisaoImagens]);
  const [aviso, setAviso] = useState('');
  const [editarNome, setEditarNome] = useState(false);
  const [nome, setNome] = useState('');
  const [multiselecao, setMultiselecao] = useState(false);
  const [selecionados, setSelecionados] = useState<string[]>([]);
  const atualizar = useCallback(() => {
    setModelos(listarMiniaturas3D());
    const atuais = listarPastasMiniaturas3D();
    setPastas(atuais);
    setPastaAtual((p) => p && !atuais.includes(p) ? null : p);
    setDestinoLote((p) => p && !atuais.includes(p) ? '' : p);
    setPastaImportacao((p) => p && !atuais.includes(p) ? '' : p);
  }, []);
  useEffect(() => {
    window.addEventListener('focus', atualizar);
    window.addEventListener('storage', atualizar);
    window.addEventListener('portal-miniaturas-biblioteca-alterada', atualizar);
    return () => {
      window.removeEventListener('focus', atualizar);
      window.removeEventListener('storage', atualizar);
      window.removeEventListener('portal-miniaturas-biblioteca-alterada', atualizar);
    };
  }, [atualizar]);
  const modelo = modelos.find((m) => m.id === selecionado) || null;
  const etiquetasEditadas = rascunhoEtiquetas?.id === modelo?.id && rascunhoEtiquetas ? rascunhoEtiquetas.valor : (modelo?.etiquetas || []).join(', ');
  const usos = useMemo(() => (modelo ? localizarUsoMiniatura3D(modelo.id) : []), [modelo, modelos]);
  const campanhas = useMemo(() => {
    try {
      return listarCampanhas();
    } catch {
      return [];
    }
  }, [modelos]);
  const categorias = [...new Set<string>([...CATEGORIAS_MINIATURAS_3D, ...modelos.map((m) => m.categoria || '').filter(Boolean)])];
  const modelosFiltrados = filtrarMiniaturas3D(modelos, {
    busca: filtro, pasta: pastaAtual, categoria: categoriaFiltro, favoritos: somenteFavoritos,
  });
  const opcoesCategorias = () => <>
    <option value="">Sem categoria</option>
    {categorias.map((cat) => <option key={cat} value={cat}>{cat}</option>)}
  </>;
  const opcoesPastas = () => <>
    <option value="">Sem pasta (raiz)</option>
    {pastas.map((p) => <option key={p} value={p}>{p}</option>)}
  </>;
  const selecionadosValidos = selecionados.filter((id) => modelos.some((m) => m.id === id));
  const selecionarModelo = (id: string) =>
    setSelecionados((anteriores) =>
      anteriores.includes(id) ? anteriores.filter((outro) => outro !== id) : [...anteriores, id],
    );
  const selecionarVisiveis = () =>
    setSelecionados((anteriores) => [
      ...new Set([...anteriores, ...modelosFiltrados.map((m) => m.id)]),
    ]);
  const desligarMultiselecao = () => {
    setMultiselecao(false);
    setSelecionados([]);
  };
  const total = modelos.reduce((n, m) => n + m.bytes, 0);
  const mostrarErro = (e: unknown) =>
    setAviso(e instanceof Error ? e.message : 'A operação não foi concluída.');
  const gerarImagens = async (ids: string[]) => {
    if (ocupado || !ids.length) return;
    setOcupado(true);
    setGerandoImagens(true);
    cancelarImagens.current = false;
    try {
      const { gerarMiniaturasBiblioteca3D } = await import('../mesa3d/gerarMiniaturasBiblioteca3D');
      const resultado = await gerarMiniaturasBiblioteca3D(ids, (indice, total, id) => {
        if (vivo.current) setAviso(`Gerando miniatura ${indice}/${total}: ${modelos.find(m => m.id === id)?.nome || id}`);
      }, () => cancelarImagens.current || !vivo.current);
      if (!vivo.current) return;
      setAviso(`${resultado.geradas} imagem(ns) salva(s).${cancelarImagens.current ? ' Geração interrompida.' : ''}${resultado.falhas.length ? ' Falhas: ' + resultado.falhas.length + ' — ' + resultado.falhas[0] : ''}`);
    } catch (e) { if (vivo.current) mostrarErro(e); }
    finally {
      if (vivo.current) {
        setRevisaoImagens((v) => v + 1);
        setGerandoImagens(false);
        setOcupado(false);
      }
    }
  };
  const organizar = (ids: readonly string[], dados: Parameters<typeof atualizarOrganizacaoMiniaturas3D>[1]) => {
    if (ocupado) return;
    try {
      const quantidade = atualizarOrganizacaoMiniaturas3D(ids, dados);
      if (dados.etiquetas !== undefined) setRascunhoEtiquetas(null);
      setAviso(`Organização atualizada em ${quantidade} modelo(s).`);
    } catch (e) { mostrarErro(e); }
  };
  const criarPasta = () => {
    if (ocupado) return;
    try {
      const nome = novaPasta.trim();
      if (!nome) throw Error('Informe o nome da pasta.');
      const pasta = criarPastaMiniaturas3D(pastaAtual ? pastaAtual + '/' + nome : nome);
      setNovaPasta('');
      setPastaAtual(pasta);
      setSelecionado('');
      setAviso('Pasta criada: ' + pasta);
    } catch (e) { mostrarErro(e); }
  };
  const moverParaPasta = (ids: readonly string[], destino: string) => {
    if (ocupado) return;
    try {
      const quantidade = moverMiniaturasParaPasta3D(ids, destino);
      setAviso(`${quantidade} modelo(s) movido(s). As instâncias nas cenas foram preservadas.`);
    } catch (e) { mostrarErro(e); }
  };
  const excluirPasta = () => {
    if (!pastaAtual || ocupado) return;
    try {
      excluirPastaVaziaMiniaturas3D(pastaAtual);
      setPastaAtual(null);
      setAviso('Pasta vazia excluída.');
    } catch (e) { mostrarErro(e); }
  };
  const prepararModelo = async (file: File, anexos: readonly File[]) => {
    if (file.name.toLowerCase().endsWith('.glb')) {
      return { arquivo: file, analise: await validarMiniaturaGLB(file, { modoAvancado: avancado }) };
    }
    const { converterModeloParaGLB } = await import('../mesa3d/converterModeloParaGLB');
    const convertido = await converterModeloParaGLB(file, anexos, avancado);
    const analise = await validarMiniaturaGLB(convertido.arquivo, { modoAvancado: avancado });
    return { arquivo: convertido.arquivo, analise: { ...analise, avisos: [
      'Convertido localmente de ' + file.name + ' para GLB.',
      ...convertido.avisos, ...analise.avisos,
    ] } };
  };
  const analisar = async (file: File | null, anexos: readonly File[] = []) => {
    setArquivo(null);
    setAnalise(null);
    setLote([]);
    if (!file) return;
    setOcupado(true);
    setAviso('Preparando e validando o modelo...');
    try {
      const resultado = await prepararModelo(file, anexos);
      setArquivo(resultado.arquivo);
      setNomeOriginal(file.name);
      setAnalise(resultado.analise);
      setAviso('Análise concluída. Confirme a importação abaixo.');
    } catch (e) {
      mostrarErro(e);
    } finally {
      setOcupado(false);
    }
  };
  const importar = async (file: File) => {
    if (ocupado) return;
    if (substituirId && (!modeloSubstituido || !window.confirm(
      'Substituir o arquivo de “' + modeloSubstituido.nome + '” em todas as campanhas? ' +
      'O nome, ID, pastas e posições serão preservados. As animações e a aparência podem mudar. ' +
      'Faça backup, encerre a sessão multiplayer e feche outras abas da mesa antes de confirmar.'
    ))) return;
    setOcupado(true);
    setAviso('Salvando o modelo...');
    try {
      const registro = substituirId
        ? await substituirMiniaturaDaBiblioteca3D(substituirId, file, { modoAvancado: avancado })
        : await importarMiniatura3D(file, { modoAvancado: avancado, pasta: pastaImportacao });
      if (substituirId) {
        setRevisaoImagens(v => v + 1);
        setSubstituirId('');
      }
      setPastaAtual(registro.pasta || '');
      atualizar();
      setSelecionado(registro.id);
      setAba('biblioteca');
      setArquivo(null);
      setAnalise(null);
      setAviso(substituirId ? 'Modelo substituído. Reabra a mesa e gere a nova miniatura. Inicie uma nova sala multiplayer para testar a atualização.' : `${registro.nome} disponível em todas as campanhas deste perfil.`);
    } catch (e) {
      mostrarErro(e);
    } finally {
      setOcupado(false);
    }
  };
  const analisarLote = async (arquivos: File[], anexos: readonly File[] = []) => {
    if (ocupado) return;
    setArquivo(null);
    setAnalise(null);
    setLote([]);
    if (!arquivos.length) return;
    setOcupado(true);
    const resultados: typeof lote = [];
    try {
      for (const [indice, arquivo] of arquivos.entries()) {
        setAviso(`Preparando modelo ${indice + 1} de ${arquivos.length}...`);
        try {
          const preparado = await prepararModelo(arquivo, anexos);
          resultados.push({ ...preparado, nomeOriginal: arquivo.name });
        } catch (e) {
          resultados.push({ arquivo, erro: e instanceof Error ? e.message : 'Arquivo inválido.' });
        }
      }
      setLote(resultados);
      const validos = resultados.filter((item) => item.analise).length;
      setAviso(`${validos} de ${arquivos.length} arquivo(s) validado(s). Revise o lote antes de importar.`);
    } finally {
      setOcupado(false);
    }
  };
  const importarLote = async () => {
    const validos = lote.filter((item) => item.analise);
    if (ocupado || !validos.length) return;
    setOcupado(true);
    let novos = 0, repetidos = 0, ultimoId = '';
    const falhas: typeof lote = [];
    try {
      // Sequencial: o importador existente protege a cota e reutiliza arquivos idênticos.
      for (const [indice, item] of validos.entries()) {
        setAviso(`Importando GLB ${indice + 1} de ${validos.length}...`);
        try {
          const anteriores = new Set(listarMiniaturas3D().map((m) => m.id));
          const registro = await importarMiniatura3D(item.arquivo, { modoAvancado: avancado, pasta: pastaImportacao });
          if (anteriores.has(registro.id)) repetidos++;
          else novos++;
          ultimoId = registro.id;
        } catch (e) {
          falhas.push({ ...item, erro: e instanceof Error ? e.message : 'Falha ao salvar.' });
        }
      }
      atualizar();
      if (ultimoId) { setSelecionado(ultimoId); setPastaAtual(null); }
      setLote(lote.filter((item) => !item.analise).concat(falhas));
      if (!falhas.length && validos.length === lote.length) setAba('biblioteca');
      setAviso(`${novos} novo(s), ${repetidos} já existente(s), ${falhas.length} falha(s) na importação. Os arquivos inválidos não foram importados.`);
    } finally {
      setOcupado(false);
    }
  };
  const apagar = async () => {
    if (!modelo || ocupado) return;
    if (usos.length) {
      setAviso(
        `O modelo ainda está em ${usos.length} cena(s). Remova as instâncias nas mesas antes de excluir o arquivo.`,
      );
      return;
    }
    if (
      !window.confirm(
        `Excluir definitivamente “${modelo.nome}” da biblioteca? O GLB deixará de fazer parte dos próximos backups. Essa ação não pode ser desfeita.`,
      )
    )
      return;
    setOcupado(true);
    try {
      await excluirMiniaturaDaBiblioteca3D(modelo.id);
      atualizar();
      setSelecionado('');
      setAviso('Modelo excluído da biblioteca universal do mestre.');
    } catch (e) {
      mostrarErro(e);
    } finally {
      setOcupado(false);
    }
  };
  const apagarSelecionados = async () => {
    if (ocupado || !selecionadosValidos.length) return;
    // Os GLBs vinculados a cenas nunca entram na exclusão, mesmo se foram selecionados.
    let livres: string[], protegidos: string[];
    try {
      ({ livres, protegidos } = classificarModelosParaExclusao3D(selecionadosValidos));
    } catch (e) {
      mostrarErro(e);
      return;
    }
    if (!livres.length) {
      setAviso(
        `${protegidos.length} modelo(s) em uso. Remova as instâncias nas cenas para liberar a exclusão.`,
      );
      return;
    }
    const resumo = `Excluir definitivamente ${livres.length} modelo(s) da biblioteca?\n\n${livres
      .slice(0, 8)
      .map((id) => `• ${modelos.find((m) => m.id === id)?.nome || id}`)
      .join(
        '\n',
      )}${livres.length > 8 ? `\n... e outros ${livres.length - 8}` : ''}${protegidos.length ? `\n\n${protegidos.length} modelo(s) em uso serão preservados.` : ''}\n\nOs GLBs excluídos deixam de fazer parte dos backups futuros. Esta ação não pode ser desfeita.`;
    if (!window.confirm(resumo)) return;
    setOcupado(true);
    const removidos: string[] = [];
    const falhas: string[] = [];
    try {
      for (const id of livres) {
        try {
          await excluirMiniaturaDaBiblioteca3D(id);
          removidos.push(id);
        } catch (e) {
          falhas.push(
            `${modelos.find((m) => m.id === id)?.nome || id}: ${e instanceof Error ? e.message : 'erro ao excluir'}`,
          );
        }
      }
      atualizar();
      setSelecionados((anteriores) => anteriores.filter((id) => !removidos.includes(id)));
      if (removidos.includes(selecionado)) {
        setSelecionado('');
        setEditarNome(false);
      }
      setAviso(
        `${removidos.length} modelo(s) excluído(s).${protegidos.length ? ` ${protegidos.length} preservado(s) por estarem em uso.` : ''}${falhas.length ? ` ${falhas.length} não puderam ser excluídos: ${falhas.slice(0, 2).join('; ')}` : ''}`,
      );
    } finally {
      setOcupado(false);
    }
  };
  const renomear = () => {
    if (!modelo) return;
    const novo = nome.trim().slice(0, 70);
    if (!novo) {
      setAviso('Informe um nome para o modelo.');
      return;
    }
    try {
      renomearMiniaturaDaBiblioteca3D(modelo.id, novo);
      atualizar();
      setEditarNome(false);
      setAviso(
        'Nome atualizado na biblioteca. As miniaturas já colocadas mantêm seus nomes de cena.',
      );
    } catch (e) {
      mostrarErro(e);
    }
  };
  return (
    <section className="gm-modelos-3d" aria-label="Biblioteca geral de Miniaturas 3D">
      {voltarMesa && (
        <nav className="gm-modelos-navegacao" aria-label="Retorno à campanha">
          <a href={voltarMesa}>← Voltar à Mesa 3D</a>
          <span>Biblioteca compartilhada entre campanhas</span>
        </nav>
      )}
      <div className="gm-modelos-resumo">
        <div>
          <strong>
            {modelos.length} / {LIMITE_BIBLIOTECA}
          </strong>
          <small>Modelos na biblioteca</small>
        </div>
        <div>
          <strong>{formatarMB(total)}</strong>
          <small>Espaço utilizado</small>
        </div>
        <div>
          <strong>{formatarMB(LIMITE_TOTAL_BIBLIOTECA_BYTES)}</strong>
          <small>Limite lógico da biblioteca</small>
        </div>
      </div>
      <div className="gm-modelos-abas" role="tablist" aria-label="Seções da biblioteca">
        <button
          type="button"
          role="tab"
          aria-selected={aba === 'biblioteca'}
          className={aba === 'biblioteca' ? 'ativo' : ''}
          disabled={ocupado}
          onClick={() => setAba('biblioteca')}
        >
          ♟ Modelos salvos
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={aba === 'importar'}
          className={aba === 'importar' ? 'ativo' : ''}
          disabled={ocupado}
          onClick={() => { setSubstituirId(''); setArquivo(null); setAnalise(null); setLote([]); setPastaImportacao(pastaAtual || ''); setAba('importar'); }}
        >
          ＋ Importar modelo
        </button>
      </div>
      {aba === 'biblioteca' && (
        <div className="gm-modelos-layout" role="tabpanel">
          <div className="gm-modelos-catalogo">
            <div className="gm-modelos-cabecalho">
              <strong>Modelos disponíveis</strong>
              <small>Compartilhados entre campanhas</small>
            </div>
            <input
              type="search"
              aria-label="Buscar modelos 3D"
              placeholder="Buscar nome, etiqueta, categoria..."
              value={filtro}
              onChange={(e) => setFiltro(e.target.value)}
            />
            <div className="gm-modelos-pastas">
              <label>
                Pasta da biblioteca
                <select value={pastaAtual === null ? 'todas' : 'pasta:' + pastaAtual}
                  disabled={ocupado} onChange={(e) => {
                    setPastaAtual(e.target.value === 'todas' ? null : e.target.value.slice(6));
                    setSelecionado('');
                  }}>
                  <option value="todas">Todos os modelos</option>
                  <option value="pasta:">Sem pasta (raiz)</option>
                  {pastas.map((p) => <option key={p} value={'pasta:' + p}>{p}</option>)}
                </select>
              </label>
              <div className="gm-modelos-pasta-criar">
                <input type="text" aria-label="Nome da nova pasta"
                  placeholder={pastaAtual ? 'Nova subpasta...' : 'Nova pasta...'}
                  maxLength={254} value={novaPasta} disabled={ocupado}
                  onChange={(e) => setNovaPasta(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') criarPasta(); }} />
                <button type="button" disabled={ocupado || !novaPasta.trim()} onClick={criarPasta}>＋ Criar</button>
              </div>
              {pastaAtual && <button type="button" disabled={ocupado} onClick={excluirPasta}>Excluir pasta vazia</button>}
              <small>Use / para criar caminhos, por exemplo: Inferno/Limbo.</small>
            </div>
            <div className="gm-modelos-pastas">
              <label>Categoria
                <select value={categoriaFiltro === null ? 'todas' : 'cat:' + categoriaFiltro}
                  onChange={(e) => setCategoriaFiltro(e.target.value === 'todas' ? null : e.target.value.slice(4))}>
                  <option value="todas">Todas as categorias</option>
                  <option value="cat:">Sem categoria</option>
                  {categorias.map((cat) => <option key={cat} value={'cat:' + cat}>{cat}</option>)}
                </select>
              </label>
              <label className="gm-modelos-favoritos-filtro">
                <input type="checkbox" checked={somenteFavoritos} onChange={(e) => setSomenteFavoritos(e.target.checked)} />
                Somente favoritos
              </label>
            </div>
            <div className="gm-modelos-multiselect" aria-label="Ações da biblioteca">
              <button
                type="button"
                className={multiselecao ? 'ativo' : ''}
                aria-pressed={multiselecao}
                disabled={ocupado}
                onClick={() => (multiselecao ? desligarMultiselecao() : setMultiselecao(true))}
              >
                {multiselecao ? 'Cancelar seleção' : '☑ Selecionar vários'}
              </button>
              {multiselecao && (
                <>
                  <button
                    type="button"
                    disabled={ocupado || modelosFiltrados.length === 0}
                    onClick={selecionarVisiveis}
                  >
                    Selecionar visíveis
                  </button>
                  <button
                    type="button"
                    disabled={ocupado || !selecionadosValidos.length}
                    onClick={() => setSelecionados([])}
                  >
                    Limpar seleção
                  </button>
                </>
              )}
            </div>
            {multiselecao && (
              <div className="gm-modelos-multiselect-status" aria-live="polite">
                <span>{selecionadosValidos.length} selecionado(s)</span>
                <div className="gm-modelos-pasta-criar">
                  <select aria-label="Pasta de destino dos selecionados" value={destinoLote} disabled={ocupado}
                    onChange={(e) => setDestinoLote(e.target.value)}>{opcoesPastas()}</select>
                  <button type="button" className="gm-modelos-mover" disabled={ocupado || !selecionadosValidos.length}
                    onClick={() => moverParaPasta(selecionadosValidos, destinoLote)}>Mover selecionados</button>
                </div>
                <div className="gm-modelos-pasta-criar">
                  <select aria-label="Categoria dos selecionados" value={categoriaLote} disabled={ocupado}
                    onChange={(e) => setCategoriaLote(e.target.value)}>{opcoesCategorias()}</select>
                  <button type="button" className="gm-modelos-mover" disabled={ocupado || !selecionadosValidos.length}
                    onClick={() => organizar(selecionadosValidos, { categoria: categoriaLote })}>Categorizar selecionados</button>
                </div>
                <button
                  type="button"
                  className="excluir"
                  disabled={ocupado || !selecionadosValidos.length}
                  onClick={() => void apagarSelecionados()}
                >
                  {ocupado
                    ? 'Excluindo...'
                    : `Excluir selecionados (${selecionadosValidos.length})`}
                </button>
              </div>
            )}
            <div className="gm-modelos-multiselect" aria-label="Visualização dos modelos">
              <button type="button" aria-pressed={!modoGrade} className={!modoGrade ? 'ativo' : ''} onClick={() => setModoGrade(false)}>Lista</button>
              <button type="button" aria-pressed={modoGrade} className={modoGrade ? 'ativo' : ''} onClick={() => setModoGrade(true)}>Galeria</button>
              <button type="button" disabled={ocupado || !imagensProntas || !modelos.some(m => !imagens[m.id])}
                onClick={() => void gerarImagens(modelos.filter(m => !imagens[m.id]).map(m => m.id))}>Gerar miniaturas faltantes</button>
              {gerandoImagens && <button type="button" onClick={() => { cancelarImagens.current = true; }}>Interromper geração</button>}
            </div>
            <p className="gm-modelos-dica">{Object.keys(imagens).length}/{modelos.length} miniaturas estáticas salvas no navegador.</p>
            <div className={`gm-modelos-lista ${modoGrade ? 'gm-modelos-grade' : ''}`}>
              {modelosFiltrados.map((m) => (
                <div
                  key={m.id}
                  className={`gm-modelos-item-row ${selecionado === m.id ? 'ativo' : ''} ${multiselecao && selecionadosValidos.includes(m.id) ? 'marcado' : ''}`}
                >
                  {multiselecao && (
                    <label className="gm-modelos-check" title={`Selecionar ${m.nome}`}>
                      <input
                        type="checkbox"
                        aria-label={`Selecionar ${m.nome}`}
                        checked={selecionadosValidos.includes(m.id)}
                        disabled={ocupado}
                        onChange={() => selecionarModelo(m.id)}
                      />
                    </label>
                  )}
                  <button
                    type="button"
                    className="gm-modelos-item"
                    aria-pressed={selecionado === m.id}
                    onClick={() => {
                      setSelecionado(m.id);
                      setEditarNome(false);
                      setNome(m.nome);
                      setRascunhoEtiquetas(null);
                      setAviso('');
                    }}
                  >
                    <span aria-hidden="true" className={`gm-modelos-icone ${imagens[m.id] ? 'gm-modelos-thumb' : ''}`}>
                      {imagens[m.id] ? <img src={imagens[m.id]} alt="" loading="lazy" decoding="async" /> : '♟'}
                    </span>
                    <span>
                      <strong>{m.favorito ? '★ ' : ''}{m.nome}</strong>
                      {m.categoria && <small>{m.categoria}</small>}
                      {!!m.etiquetas?.length && <small>{m.etiquetas.join(' · ')}</small>}
                      {m.pasta && <small>📁 {m.pasta}</small>}
                      <small>
                        {formatarMB(m.bytes)} · {m.triangulos.toLocaleString('pt-BR')} triângulos
                        {m.animacoes ? ` · ${m.animacoes} anim.` : ''}
                      </small>
                    </span>
                    {selecionado === m.id && <b aria-label="Modelo em prévia">✓</b>}
                  </button>
                </div>
              ))}
              {modelosFiltrados.length === 0 && (
                <p className="gm-modelos-vazio">
                  {modelos.length
                    ? 'Nenhum modelo encontrado.'
                    : 'Sua biblioteca está vazia. Importe um modelo para começar.'}
                </p>
              )}
            </div>
          </div>
          <div className="gm-modelos-detalhes">
            {modelo ? (
              <>
                <div className="gm-modelos-cabecalho">
                  <div>
                    <small>MODELO SELECIONADO</small>
                    <h2>{modelo.nome}</h2>
                  </div>
                  <span className="gm-modelos-tipo">{modelo.classificacao || 'GLB'}</span>
                </div>
                <button type="button" className="gm-modelos-preview-estatica" disabled={ocupado}
                  onClick={() => setVisualizadorId(modelo.id)} aria-label={'Visualizar modelo 3D: ' + modelo.nome}>
                  {imagens[modelo.id] ? <img src={imagens[modelo.id]} alt="" /> : <span aria-hidden="true">♟</span>}
                  <strong>Visualizar modelo 3D ↗</strong>
                </button>
                <div className="gm-modelos-multiselect">
                  <button type="button" disabled={ocupado} onClick={() => void gerarImagens([modelo.id])}>
                    {imagens[modelo.id] ? 'Atualizar miniatura' : 'Gerar miniatura deste modelo'}
                  </button>
                </div>
                <p className="gm-modelos-dica">
                  Abra o visualizador para inspecionar a geometria, aproximar a câmera e testar as animações.
                </p>
                <div className="gm-modelos-fatos">
                  <span>
                    <strong>{formatarMB(modelo.bytes)}</strong>Arquivo
                  </span>
                  <span>
                    <strong>{modelo.triangulos.toLocaleString('pt-BR')}</strong>Triângulos
                  </span>
                  <span>
                    <strong>{modelo.animacoes || 0}</strong>Animações
                  </span>
                </div>
                <div className="gm-modelos-pastas">
                  <label>Organizar em pasta
                    <select value={modelo.pasta || ''} disabled={ocupado}
                      onChange={(e) => moverParaPasta([modelo.id], e.target.value)}>{opcoesPastas()}</select>
                  </label>
                </div>
                <div className="gm-modelos-pastas">
                  <label>Categoria do modelo
                    <select value={modelo.categoria || ''} disabled={ocupado}
                      onChange={(e) => organizar([modelo.id], { categoria: e.target.value })}>{opcoesCategorias()}</select>
                  </label>
                  <label>Etiquetas (separadas por vírgulas)
                    <input key={modelo.id} type="text" value={etiquetasEditadas}
                      maxLength={500} disabled={ocupado}
                      onChange={(e) => setRascunhoEtiquetas({ id: modelo.id, valor: e.target.value })}
                      onKeyDown={(e) => { if (e.key === 'Enter') organizar([modelo.id], { etiquetas: e.currentTarget.value.split(',') }); }} />
                  </label>
                  <button type="button" disabled={ocupado} onClick={() => organizar([modelo.id], { etiquetas: etiquetasEditadas.split(',') })}>Salvar etiquetas</button>
                  <button type="button" disabled={ocupado} aria-pressed={!!modelo.favorito}
                    onClick={() => organizar([modelo.id], { favorito: !modelo.favorito })}>
                    {modelo.favorito ? '★ Remover dos favoritos' : '☆ Adicionar aos favoritos'}
                  </button>
                </div>
                <div className="gm-modelos-acoes">
                  {editarNome ? (
                    <div className="gm-modelos-renomear">
                      <label>
                        Novo nome
                        <input
                          value={nome}
                          maxLength={70}
                          onChange={(e) => setNome(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') renomear();
                          }}
                        />
                      </label>
                      <button type="button" onClick={renomear}>
                        Salvar nome
                      </button>
                      <button
                        type="button"
                        className="secundario"
                        onClick={() => setEditarNome(false)}
                      >
                        Cancelar
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setEditarNome(true);
                        setNome(modelo.nome);
                      }}
                    >
                      ✎ Renomear
                    </button>
                  )}
                  <button type="button" disabled={ocupado} onClick={() => {
                    setSubstituirId(modelo.id); setArquivo(null); setAnalise(null); setLote([]);
                    setAviso(''); setAba('importar');
                  }}>Substituir arquivo 3D</button>
                  <button
                    type="button"
                    className="excluir"
                    disabled={ocupado || usos.length > 0}
                    onClick={() => void apagar()}
                  >
                    Excluir modelo
                  </button>
                </div>
                {usos.length > 0 && (
                  <div className="gm-modelos-uso" role="note">
                    <strong>Modelo em uso em {usos.length} cena(s).</strong>
                    <p>
                      Remova as miniaturas dessas cenas antes de apagar o arquivo da biblioteca:
                    </p>
                    <ul>
                      {usos.slice(0, 6).map((u, i) => (
                        <li key={`${u.campanhaId}-${u.cenaId}-${i}`}>
                          {campanhas.find((c) => c.id === u.campanhaId)?.titulo || 'Campanha'} ·
                          cena {u.cenaId.slice(0, 22)}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <p className="gm-modelos-dica">
                  Para posicionar ou vincular o modelo a um personagem, abra{' '}
                  <strong>Miniaturas 3D</strong> na mesa da campanha desejada.
                </p>
              </>
            ) : (
              <div className="gm-modelos-placeholder">
                <span>♟</span>
                <strong>Selecione um modelo</strong>
                <p>
                  Veja o GLB em 3D, renomeie e gerencie arquivos reutilizáveis entre todas as
                  campanhas.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
      {aba === 'importar' && (
        <div className="gm-modelos-importacao" role="tabpanel">
          <div className="gm-modelos-cabecalho">
            <div>
              <small>NOVO MODELO</small>
              <h2>{modeloSubstituido ? 'Substituir: ' + modeloSubstituido.nome : 'Importar modelo 3D'}</h2>
            </div>
          </div>
          <p>
            Importe GLB, GLTF, FBX, OBJ ou STL. Os outros formatos são convertidos localmente para GLB
            antes de salvar. Se houver arquivos auxiliares (.mtl, .bin ou texturas), selecione-os
            junto com o modelo, após extrair qualquer ZIP. Confira materiais e animações na prévia.
          </p>
          {substituirId && <div className="gm-modelos-uso" role="note">
            <strong>Substituição global do modelo</strong>
            <p>Preserva ID, nome, pastas, etiquetas, favoritos e configurações nas cenas. O novo arquivo será usado ao reabrir as mesas. Encerre a sessão multiplayer antes de substituir; faça backup e confira os clipes de animação depois.</p>
            <button type="button" disabled={ocupado} onClick={() => {
              setSubstituirId(''); setArquivo(null); setAnalise(null); setLote([]); setAba('biblioteca');
            }}>Voltar sem substituir</button>
          </div>}
          <label className="gm-modelos-toggle">
            <input
              type="checkbox"
              checked={avancado}
              disabled={ocupado}
              onChange={(e) => {
                setAvancado(e.target.checked);
                setArquivo(null);
                setAnalise(null);
                setLote([]);
              }}
            />
            <span>
              <strong>Permitir modelos maiores</strong>
              <small>
                {avancado ? 'Modo avançado · até 100 MB por GLB' : 'Padrão · até 50 MB por GLB'}
              </small>
            </span>
          </label>
          {!substituirId && <div className="gm-modelos-pastas">
            <label>Pasta de destino dos novos GLBs
              <select value={pastaImportacao} disabled={ocupado}
                onChange={(e) => setPastaImportacao(e.target.value)}>{opcoesPastas()}</select>
            </label>
            <small>Arquivos idênticos já existentes mantêm sua pasta original.</small>
          </div>}
          <label className="gm-modelos-arquivo">
            Escolher modelos e arquivos auxiliares
            <input
              type="file"
              accept=".glb,.gltf,.fbx,.obj,.stl,.mtl,.bin,.png,.jpg,.jpeg,.webp,.bmp,.tga,.dds,.gif,.ktx2,.tif,.tiff"
              multiple
              disabled={ocupado}
              onChange={(e) => {
                const arquivos = Array.from(e.target.files ?? []);
                e.target.value = '';
                const modelos = arquivos.filter(f => /\.(glb|gltf|fbx|obj|stl)$/i.test(f.name));
                const anexos = arquivos.filter(f => !modelos.includes(f));
                if (!modelos.length) {
                  setArquivo(null); setAnalise(null); setLote([]);
                  if (arquivos.length) setAviso('Selecione pelo menos um modelo GLB, GLTF, FBX, OBJ ou STL.');
                  return;
                }
                if (substituirId && modelos.length > 1) {
                  setArquivo(null); setAnalise(null); setLote([]);
                  setAviso('Selecione apenas um modelo de substituição e seus anexos.');
                  return;
                }
                if (modelos.length > 1) void analisarLote(modelos, anexos);
                else void analisar(modelos[0], anexos);
              }}
            />
          </label>
          {lote.length > 0 && (
            <div className="gm-modelos-relatorio">
              <strong>Importação em lote — {lote.filter((item) => item.analise).length} de {lote.length} modelos válidos</strong>
              <ul>
                {lote.map((item, indice) => (
                  <li key={indice}>
                    <strong>{item.nomeOriginal || item.arquivo.name}</strong>
                    {item.analise && (
                      <p>{formatarMB(item.analise.bytes)} · {item.analise.triangulos.toLocaleString('pt-BR')} triângulos · {item.analise.classificacao}</p>
                    )}
                    {item.erro && <p role="status">{item.erro}</p>}
                    {item.analise?.avisos.map((aviso, i) => <p key={i}>{aviso}</p>)}
                  </li>
                ))}
              </ul>
              <div className="gm-modelos-acoes">
                <button type="button" disabled={ocupado || !lote.some((item) => item.analise)} onClick={() => void importarLote()}>
                  Importar {lote.filter((item) => item.analise).length} modelo(s)
                </button>
                <button type="button" className="secundario" disabled={ocupado} onClick={() => { setLote([]); setAviso(''); }}>
                  Limpar lote
                </button>
              </div>
            </div>
          )}
          {analise && arquivo && (
            <div className="gm-modelos-relatorio">
              <strong>Análise de {nomeOriginal || arquivo.name}</strong>
              <p>
                {formatarMB(analise.bytes)} · {analise.triangulos.toLocaleString('pt-BR')}{' '}
                triângulos · {analise.texturas} texturas · {analise.animacoes} animações ·{' '}
                {analise.classificacao}
              </p>
              {analise.avisos.length > 0 && (
                <ul>
                  {analise.avisos.map((aviso, i) => (
                    <li key={i}>{aviso}</li>
                  ))}
                </ul>
              )}
              <div className="gm-modelos-acoes">
                <button type="button" disabled={ocupado} onClick={() => void importar(arquivo)}>
                  {substituirId ? 'Confirmar substituição' : 'Confirmar importação'}
                </button>
                <button
                  type="button"
                  className="secundario"
                  disabled={ocupado}
                  onClick={() => {
                    setArquivo(null);
                    setAnalise(null);
                    setAviso('');
                  }}
                >
                  Cancelar
                </button>
              </div>
            </div>
          )}
          <small>
            O limite real depende do armazenamento do navegador. Modelos em uso não poderão ser
            excluídos até serem removidos das cenas.
          </small>
        </div>
      )}
      {modeloVisualizado && <VisualizadorModelo3D modelo={modeloVisualizado} fechar={() => setVisualizadorId('')} />}
      {aviso && (
        <p className="gm-modelos-feedback" role="status">
          {aviso}
          <button type="button" onClick={() => setAviso('')} aria-label="Dispensar aviso">
            ×
          </button>
        </p>
      )}
    </section>
  );
}
