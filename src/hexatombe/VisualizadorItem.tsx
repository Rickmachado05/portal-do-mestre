import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { CATEGORIAS, type ModeloItem } from './itensLibrary';
import { imagemConteudoValida, imagemItemValida } from './imagensItens';
import { useImagemItemLocal } from './useImagemItemLocal';
import {
  VISAO_IMAGEM_INICIAL,
  ZOOM_MAXIMO_ITEM,
  ZOOM_MINIMO_ITEM,
  arrastarImagem,
  limitarPanImagem,
  limitarZoomImagem,
  zoomImagemNoCursor,
  type DimensaoImagem,
  type VisaoImagem,
} from './navegacaoImagemItem';
import ConteudoJanela from '../lib/ConteudoJanela';
import './VisualizadorItem.css';

type ItemVisivel = Pick<
  ModeloItem,
  'nome' | 'categoria' | 'descricao' | 'imagem' | 'conteudo' | 'imagemConteudo'
>;
type Props = { item: ItemVisivel; onFechar: () => void };
type Medidas = { visor: DimensaoImagem; imagem: DimensaoImagem };

/** Leitura/inspeção não aplica efeitos, não altera inventário nem consome itens. */
export default function VisualizadorItem({ item, onFechar }: Props) {
  const [visao, setVisao] = useState<VisaoImagem>({ ...VISAO_IMAGEM_INICIAL });
  const [arrastando, setArrastando] = useState(false);
  const [expandido,setExpandido]=useState(false);
  const botaoFechar = useRef<HTMLButtonElement>(null);
  const visorRef = useRef<HTMLDivElement>(null);
  const imagemRef = useRef<HTMLImageElement>(null);
  const gestoRef = useRef<{ id: number; x: number; y: number } | null>(null);
  const pagina = useImagemItemLocal(item.imagemConteudo);
  const icone = useImagemItemLocal(item.imagem);
  const imagem = imagemConteudoValida(pagina)
    ? pagina
    : imagemItemValida(icone)
      ? icone
      : null;
  const conteudo = item.conteudo?.trim() || '';

  function medir(): Medidas | null {
    const visor = visorRef.current,
      foto = imagemRef.current;
    if (
      !visor ||
      !foto ||
      !foto.complete ||
      !foto.naturalWidth ||
      !visor.clientWidth ||
      !visor.clientHeight
    )
      return null;
    return {
      visor: { largura: visor.clientWidth, altura: visor.clientHeight },
      imagem: { largura: foto.offsetWidth, altura: foto.offsetHeight },
    };
  }
  function alterarZoom(delta: number) {
    const medidas = medir();
    setVisao((anterior) =>
      medidas
        ? zoomImagemNoCursor(
            anterior,
            anterior.zoom + delta,
            { x: 0, y: 0 },
            medidas.visor,
            medidas.imagem,
          )
        : { ...VISAO_IMAGEM_INICIAL, zoom: limitarZoomImagem(anterior.zoom + delta) },
    );
  }
  function deslocarImagem(x:number,y:number) {
    const m=medir();
    if(m)setVisao(v=>arrastarImagem(v,{x:x*m.visor.largura*.25,y:y*m.visor.altura*.25},m.visor,m.imagem));
  }
  function iniciarArrasto(ev: ReactPointerEvent<HTMLDivElement>) {
    if (!ev.isPrimary || (ev.pointerType === 'mouse' && ev.button !== 0)) return;
    ev.preventDefault();
    gestoRef.current = { id: ev.pointerId, x: ev.clientX, y: ev.clientY };
    ev.currentTarget.setPointerCapture(ev.pointerId);
    setArrastando(true);
  }
  function moverImagem(ev: ReactPointerEvent<HTMLDivElement>) {
    const gesto = gestoRef.current;
    if (!gesto || gesto.id !== ev.pointerId) return;
    const delta = { x: ev.clientX - gesto.x, y: ev.clientY - gesto.y };
    gesto.x = ev.clientX;
    gesto.y = ev.clientY;
    const medidas = medir();
    if (medidas)
      setVisao((anterior) => arrastarImagem(anterior, delta, medidas.visor, medidas.imagem));
  }
  function terminarArrasto(ev: ReactPointerEvent<HTMLDivElement>) {
    if (gestoRef.current?.id !== ev.pointerId) return;
    gestoRef.current = null;
    if (ev.currentTarget.hasPointerCapture(ev.pointerId))
      ev.currentTarget.releasePointerCapture(ev.pointerId);
    setArrastando(false);
  }

  useEffect(() => {
    botaoFechar.current?.focus();
  }, []);
  useEffect(() => {
    const tecla = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        ev.stopPropagation();
        onFechar();
      }
    };
    document.addEventListener('keydown', tecla, true);
    return () => document.removeEventListener('keydown', tecla, true);
  }, [onFechar]);
  useEffect(() => {
    gestoRef.current = null;
    setArrastando(false);
    setVisao({ ...VISAO_IMAGEM_INICIAL });
  }, [imagem]);
  // Listener nativo não passivo: a roda faz zoom no documento sem rolar a página ou a Mesa 3D.
  useEffect(() => {
    const visor = visorRef.current;
    if (!visor || !imagem) return;
    const aoRolar = (ev: WheelEvent) => {
      if (!ev.deltaY) return;
      ev.preventDefault();
      ev.stopPropagation();
      const medidas = medir();
      if (!medidas) return;
      const rect = visor.getBoundingClientRect();
      const cursor = {
        x: ev.clientX - (rect.left + rect.width / 2),
        y: ev.clientY - (rect.top + rect.height / 2),
      };
      const fator = ev.deltaY < 0 ? 1.12 : 1 / 1.12;
      setVisao((anterior) =>
        zoomImagemNoCursor(anterior, anterior.zoom * fator, cursor, medidas.visor, medidas.imagem),
      );
    };
    visor.addEventListener('wheel', aoRolar, { passive: false });
    return () => visor.removeEventListener('wheel', aoRolar);
  }, [imagem]);
  useEffect(() => {
    const visor = visorRef.current;
    if (!visor || !imagem || typeof ResizeObserver === 'undefined') return;
    const ajustar = () => {
      const medidas = medir();
      if (medidas)
        setVisao((anterior) => ({
          ...anterior,
          ...limitarPanImagem(anterior, anterior.zoom, medidas.visor, medidas.imagem),
        }));
    };
    const observador = new ResizeObserver(ajustar);
    observador.observe(visor);
    return () => observador.disconnect();
  }, [imagem]);

  return createPortal(
    <div
      className="pm-visualizar-sobreposicao"
      onPointerDown={(ev) => {
        if (ev.target === ev.currentTarget) onFechar();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label={`Visualizar ${item.nome}`}
        className={`pm-visualizar-janela${expandido ? " expandido" : ""}`}
      >
        <header className="pm-visualizar-cabecalho">
          <div>
            <small>◈ {CATEGORIAS[item.categoria]} · INSPECIONAR ITEM</small>
            <h2>{item.nome}</h2>
          </div>
          <div className="pm-visualizar-acoes-cabecalho">
          <button type="button" aria-pressed={expandido} aria-label={expandido?'Restaurar tamanho':'Expandir visualizador'} title={expandido?'Restaurar tamanho':'Expandir visualizador'} onClick={()=>setExpandido(v=>!v)}>{expandido?'❐':'□'}</button>
          <button
            ref={botaoFechar}
            type="button"
            onClick={onFechar}
            aria-label="Fechar visualização"
          >
            ×
          </button>
          </div>
        </header>
        <div className="pm-visualizar-barra">
          <span>{imagem ? 'Imagem e conteúdo' : 'Conteúdo do item'}</span>
          {imagem && (
            <div className="pm-visualizar-zoom">
              <button
                type="button"
                disabled={visao.zoom <= ZOOM_MINIMO_ITEM}
                onClick={() => alterarZoom(-25)}
                aria-label="Reduzir zoom"
              >
                −
              </button>
              <output aria-label="Zoom">{visao.zoom}%</output>
              <button
                type="button"
                disabled={visao.zoom >= ZOOM_MAXIMO_ITEM}
                onClick={() => alterarZoom(25)}
                aria-label="Aumentar zoom"
              >
                +
              </button>
              <button
                type="button"
                onClick={() => setVisao({ ...VISAO_IMAGEM_INICIAL })}
                aria-label="Restaurar zoom e posição"
              >
                ↺
              </button>
            </div>
          )}
        </div>
        <ConteudoJanela className="pm-visualizar-corpo" titulo={item.nome}>
          {imagem && (
            <>
              <div
                ref={visorRef}
                className={`pm-visualizar-imagem-area${arrastando ? ' arrastando' : ''}`}
                tabIndex={0}
                role="region"
                aria-label="Imagem do item: use as setas para navegar, mais e menos para zoom, zero para restaurar"
                onKeyDown={ev=>{
                  if(ev.ctrlKey||ev.altKey||ev.metaKey)return;
                  const direcoes:Record<string,[number,number]>={ArrowUp:[0,1],ArrowDown:[0,-1],ArrowLeft:[1,0],ArrowRight:[-1,0]};
                  if(direcoes[ev.key]){ev.preventDefault();ev.stopPropagation();deslocarImagem(...direcoes[ev.key]);}
                  else if(['+','=','-','0'].includes(ev.key)){ev.preventDefault();ev.stopPropagation();if(ev.key==='0')setVisao({...VISAO_IMAGEM_INICIAL});else alterarZoom(ev.key==='-'?-25:25);}
                }}
                onPointerDown={iniciarArrasto}
                onPointerMove={moverImagem}
                onPointerUp={terminarArrasto}
                onPointerCancel={terminarArrasto}
                onLostPointerCapture={terminarArrasto}
              >
                <img
                  ref={imagemRef}
                  src={imagem}
                  alt={`Conteúdo visual de ${item.nome}`}
                  draggable={false}
                  onLoad={() => {
                    const m = medir();
                    if (m)
                      setVisao((v) => ({
                        ...v,
                        ...limitarPanImagem(v, v.zoom, m.visor, m.imagem),
                      }));
                  }}
                  style={{
                    transform: `translate(calc(-50% + ${visao.x}px), calc(-50% + ${visao.y}px)) scale(${visao.zoom / 100})`,
                  }}
                />
              </div>
              {visao.zoom>100 && <div className="pm-visualizar-direcoes" role="group" aria-label="Navegar na imagem ampliada">
                <button type="button" aria-label="Ver lado esquerdo da imagem" onClick={()=>deslocarImagem(1,0)}>←</button>
                <button type="button" aria-label="Ver parte superior da imagem" onClick={()=>deslocarImagem(0,1)}>↑</button>
                <button type="button" aria-label="Ver parte inferior da imagem" onClick={()=>deslocarImagem(0,-1)}>↓</button>
                <button type="button" aria-label="Ver lado direito da imagem" onClick={()=>deslocarImagem(-1,0)}>→</button>
              </div>}
              <small className="pm-visualizar-instrucao">
                Zoom: + e − ou roda do mouse · Mover: arrastar ou usar as setas.
              </small>
            </>
          )}
          {conteudo && (
            <div className="pm-visualizar-texto">
              <h3>Conteúdo</h3>
              <p>{conteudo}</p>
            </div>
          )}
          {item.descricao && (
            <div className="pm-visualizar-descricao">
              <h3>Descrição</h3>
              <p>{item.descricao}</p>
            </div>
          )}
          {!imagem && !conteudo && !item.descricao && (
            <p className="pm-visualizar-vazio">
              Este item ainda não possui imagem ou conteúdo para visualizar.
            </p>
          )}
        </ConteudoJanela>
        <footer className="pm-visualizar-rodape">
          <small>Somente leitura · Abrir não consome nem utiliza o item</small>
          <button type="button" onClick={onFechar}>
            Fechar
          </button>
        </footer>
      </section>
    </div>,
    document.body,
  );
}
