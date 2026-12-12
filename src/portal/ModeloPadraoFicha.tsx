import { useEffect, useState } from 'react';
import { chaveImagemMiniatura3D, chaveModelo3D, filtrarMiniaturas3D, listarMiniaturas3D } from '../lib/bibliotecaMiniaturas3D';
import { carregarArquivo } from '../lib/storage';

type Props = {
  atual?: string;
  ocupado: boolean;
  salvar: (id?: string) => Promise<void>;
};

export default function ModeloPadraoFicha({ atual, ocupado, salvar }: Props) {
  const [modelos, atualizar] = useState(listarMiniaturas3D);
  const [busca, buscar] = useState('');
  const [id, escolher] = useState(atual || '');
  const [imagem, mostrar] = useState('');
  const [aviso, informar] = useState('');
  const vinculado = modelos.find(m => m.id === atual);
  const escolhido = modelos.find(m => m.id === id);
  const resultados = filtrarMiniaturas3D(modelos, { busca });

  useEffect(() => {
    const recarregar = () => atualizar(listarMiniaturas3D());
    window.addEventListener('focus', recarregar);
    return () => window.removeEventListener('focus', recarregar);
  }, []);
  useEffect(() => {
    mostrar('');
    if (!id) return;
    let ativo = true;
    let url = '';
    void carregarArquivo(chaveImagemMiniatura3D(id)).then(blob => {
      if (ativo && blob) {
        url = URL.createObjectURL(blob);
        mostrar(url);
      }
    }).catch(() => {});
    return () => { ativo = false; if (url) URL.revokeObjectURL(url); };
  }, [id]);

  const [verificando, verificar] = useState(false);
  async function aplicar(valor?: string) {
    verificar(true);
    informar('');
    try {
      if (valor && (!listarMiniaturas3D().some(m => m.id === valor) || !(await carregarArquivo(chaveModelo3D(valor)))))
        throw Error('Arquivo GLB indisponível. Confira a biblioteca de miniaturas.');
      await salvar(valor);
      escolher(valor || '');
      buscar('');
      informar(valor ? 'Modelo vinculado à ficha.' : 'Vínculo removido. O GLB continua na biblioteca.');
    } catch (erro) {
      informar(erro instanceof Error ? erro.message : 'Não foi possível atualizar o vínculo.');
    } finally { verificar(false); }
  }

  return (
    <section className="hx-character-story hx-character-story-v2 hx-modelo-ficha">
      <h3>Modelo 3D padrão</h3>
      <strong>{vinculado?.nome || (atual ? 'Modelo ausente na biblioteca' : 'Sem modelo vinculado')}</strong>
      <p>Novas instâncias usam este GLB na mesa 3D. O token 2D e as miniaturas já posicionadas são preservados.</p>
      <fieldset disabled={ocupado || verificando}>
        {modelos.length > 0 && <>
          <input className="campo" type="search" aria-label="Buscar modelo 3D" placeholder="Buscar por nome, pasta ou etiqueta"
            value={busca} onChange={e => { buscar(e.target.value); escolher(''); informar(''); }} />
          <select className="campo" aria-label="Modelo 3D da biblioteca" value={escolhido ? id : ''}
            onChange={e => { escolher(e.target.value); informar(''); }}>
            <option value="">{resultados.length ? 'Selecione uma miniatura' : 'Nenhum resultado'}</option>
            {resultados.map(m => <option key={m.id} value={m.id}>{m.pasta ? m.pasta + ' / ' : ''}{m.nome}</option>)}
          </select>
          {escolhido && <div>
            {imagem && <img src={imagem} alt="" width="64" height="64" />}
            <small>{(escolhido.triangulos ?? 0).toLocaleString('pt-BR')} triângulos · {escolhido.animacoes || 0} animações</small>
          </div>}
        </>}
        <div>
          {modelos.length > 0 && <button type="button" className="hp-button hp-button-primary"
            disabled={!escolhido || id === atual} onClick={() => void aplicar(id)}>{atual ? 'Trocar modelo' : 'Vincular modelo'}</button>}
          {atual && <button className="hp-button" type="button" onClick={() => void aplicar()}>Desvincular</button>}
          <a href="/miniaturas/" target="_blank" rel="noreferrer">Abrir biblioteca 3D ↗</a>
        </div>
      </fieldset>
      <small role="status">{aviso}</small>
    </section>
  );
}
