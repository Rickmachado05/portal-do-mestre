import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { carregarMiniatura3D } from '../lib/bibliotecaMiniaturas3D';
import { lerModeloGLB, normalizarModeloNoChao } from './renderMiniaturas3D';
import { escolherIndiceIdle } from './animacoesMiniaturas3D';
/** Recursos da prévia são exclusivos, inclusive texturas e esqueletos. */
function liberarRecursosPrevia(raiz: THREE.Object3D) {
  const geometrias = new Set<THREE.BufferGeometry>();
  const materiais = new Set<THREE.Material>();
  const texturas = new Set<THREE.Texture>();
  const esqueletos = new Set<THREE.Skeleton>();
  const bitmaps = new Set<ImageBitmap>();
  raiz.traverse(obj => {
    if (obj instanceof THREE.SkinnedMesh) esqueletos.add(obj.skeleton);
    if (!(obj instanceof THREE.Mesh)) return;
    geometrias.add(obj.geometry);
    for (const mat of Array.isArray(obj.material) ? obj.material : [obj.material]) {
      materiais.add(mat);
      for (const valor of Object.values(mat)) if (valor instanceof THREE.Texture) texturas.add(valor);
    }
  });
  for (const textura of texturas) {
    if (typeof ImageBitmap !== 'undefined' && textura.image instanceof ImageBitmap) bitmaps.add(textura.image);
    textura.dispose();
  }
  bitmaps.forEach(b => b.close());
  esqueletos.forEach(s => s.dispose());
  materiais.forEach(m => m.dispose());
  geometrias.forEach(g => g.dispose());
}
/** Preview isolado, carregado apenas quando solicitado. */
export default function PreviewMiniatura3D({ modeloId, controles = false }: { modeloId: string; controles?: boolean }) {
  const ref = useRef<HTMLDivElement>(null),
    [erro, setErro] = useState('');
  const [clipes, setClipes] = useState<string[]>([]);
  const [indice, setIndice] = useState(-1);
  const [tocando, setTocando] = useState(false);
  const [velocidade, setVelocidade] = useState(1);
  const [pronto, setPronto] = useState(false);
  const comandos = useRef<{
    selecionar: (i: number) => void;
    tocar: () => void;
    pausar: () => void;
    reiniciar: () => void;
    velocidade: (v: number) => void;
    altura: (delta: number) => void;
    restaurar: () => void;
  } | null>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    setErro('');
    setClipes([]);
    setIndice(-1);
    setTocando(false);
    setVelocidade(1);
    setPronto(false);
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'low-power',
      });
    } catch {
      setErro('Prévia WebGL indisponível.');
      return;
    }
    let ativo = true,
      frame = 0,
      rotacao = 0,
      arrastando = false,
      ultimoX = 0,
      ultimoY = 0,
      modelo: THREE.Group | null = null;
    let mixer: THREE.AnimationMixer | null = null,
      ultimoQuadro = 0,
      animarIdle = false;
    let clipesModelo: THREE.AnimationClip[] = [];
    let acao: THREE.AnimationAction | null = null;
    let velocidadeAtual = 1;
    // Prévia estática: redesenha somente quando o modelo ou a câmera mudam.
    // Evita um segundo loop WebGL de 60 FPS concorrendo com a Mesa 3D.
    const cena = new THREE.Scene(),
      camera = new THREE.PerspectiveCamera(38, 1, 0.1, 60);
    const alvo = new THREE.Vector3(0, 0.9, 0);
    const azimute = Math.atan2(3.2, 4.2);
    const elevacaoInicial = Math.atan2(1.45, Math.hypot(3.2, 4.2));
    let elevacao = elevacaoInicial;
    let distancia = 3.6;
    const ajustarCamera = () => {
      const direcao = new THREE.Vector3(
        Math.sin(azimute) * Math.cos(elevacao), Math.sin(elevacao), Math.cos(azimute) * Math.cos(elevacao),
      );
      camera.position.copy(alvo).addScaledVector(direcao, distancia);
      camera.lookAt(alvo);
    };
    ajustarCamera();
    cena.add(new THREE.HemisphereLight(0xdbeaff, 0x846849, 2.1));
    const sol = new THREE.DirectionalLight(0xffe8c9, 2.6);
    sol.position.set(-4, 7, 5);
    cena.add(sol);
    const piso = new THREE.Mesh(
      new THREE.CircleGeometry(0.88, 40),
      new THREE.MeshStandardMaterial({ color: '#4c4148', roughness: 0.87 }),
    );
    piso.rotation.x = -Math.PI / 2;
    piso.position.y = -0.025;
    cena.add(piso);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.domElement.style.cssText =
      'width:100%;height:100%;display:block;touch-action:none;cursor:grab';
    root.appendChild(renderer.domElement);
    const desenhar = (tempo: number) => {
      frame = 0;
      if (!ativo || document.hidden) return;
      // Não disputar 60 FPS com a Mesa 3D enquanto a biblioteca está aberta.
      if (animarIdle && ultimoQuadro && tempo - ultimoQuadro < 1000 / 30) {
        frame = requestAnimationFrame(desenhar);
        return;
      }
      if (modelo) modelo.rotation.y = rotacao;
      if (mixer && animarIdle) {
        const dt = ultimoQuadro ? Math.min(0.08, (tempo - ultimoQuadro) / 1000) : 0;
        if (dt >= 0) mixer.update(dt);
      }
      ultimoQuadro = tempo;
      renderer.render(cena, camera);
      if (animarIdle) frame = requestAnimationFrame(desenhar);
    };
    const solicitarDesenho = () => {
      if (ativo && !document.hidden && !frame) frame = requestAnimationFrame(desenhar);
    };
    const selecionar = (i: number) => {
      if (!mixer) return;
      mixer.stopAllAction();
      acao = i >= 0 && i < clipesModelo.length ? mixer.clipAction(clipesModelo[i]) : null;
      if (acao) {
        acao.reset().setLoop(THREE.LoopRepeat, Infinity);
        acao.setEffectiveTimeScale(velocidadeAtual);
        acao.play();
      }
      animarIdle = !!acao;
      ultimoQuadro = 0;
      setIndice(acao ? i : -1);
      setTocando(animarIdle);
      solicitarDesenho();
    };
    comandos.current = {
      selecionar,
      tocar: () => {
        if (!acao) return;
        acao.paused = false;
        animarIdle = true;
        ultimoQuadro = 0;
        setTocando(true);
        solicitarDesenho();
      },
      pausar: () => {
        if (!acao) return;
        acao.paused = true;
        animarIdle = false;
        ultimoQuadro = 0;
        setTocando(false);
        solicitarDesenho();
      },
      reiniciar: () => {
        if (!acao || !mixer) return;
        acao.reset().setEffectiveTimeScale(velocidadeAtual).play();
        mixer.update(0);
        animarIdle = true;
        ultimoQuadro = 0;
        setTocando(true);
        solicitarDesenho();
      },
      velocidade: (v) => {
        velocidadeAtual = v;
        acao?.setEffectiveTimeScale(v);
        setVelocidade(v);
      },
      altura: (delta) => {
        alvo.y = THREE.MathUtils.clamp(alvo.y + delta, -2, 5);
        ajustarCamera();
        solicitarDesenho();
      },
      restaurar: () => {
        alvo.set(0, 0.9, 0);
        elevacao = elevacaoInicial;
        distancia = 3.6;
        rotacao = 0;
        ajustarCamera();
        solicitarDesenho();
      },
    };
    const visibilidade = () => {
      ultimoQuadro = 0;
      if (document.hidden) {
        cancelAnimationFrame(frame);
        frame = 0;
      } else solicitarDesenho();
    };
    document.addEventListener('visibilitychange', visibilidade);
    const ajustar = () => {
      const w = Math.max(100, root.clientWidth),
        h = Math.max(100, root.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      solicitarDesenho();
    };
    const observer = new ResizeObserver(ajustar);
    observer.observe(root);
    ajustar();
    const down = (e: PointerEvent) => {
      arrastando = true;
      ultimoX = e.clientX;
      ultimoY = e.clientY;
      renderer.domElement.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (!arrastando) return;
      if (controles && e.shiftKey) {
        alvo.y = THREE.MathUtils.clamp(alvo.y + (e.clientY - ultimoY) * distancia * 0.0025, -2, 5);
      } else {
        rotacao += (e.clientX - ultimoX) * 0.012;
        if (controles) elevacao = THREE.MathUtils.clamp(elevacao + (e.clientY - ultimoY) * 0.009, -1.35, 1.35);
      }
      ultimoX = e.clientX;
      ultimoY = e.clientY;
      ajustarCamera();
      solicitarDesenho();
    };
    const up = () => {
      arrastando = false;
    };
    const canvas = renderer.domElement;
    const zoom = (e: WheelEvent) => {
      e.preventDefault();
      distancia = THREE.MathUtils.clamp(distancia * Math.exp(e.deltaY * (e.deltaMode === 1 ? 0.035 : 0.0015)), 0.85, 16);
      ajustarCamera();
      solicitarDesenho();
    };
    canvas.addEventListener('wheel', zoom, { passive: false });
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    void carregarMiniatura3D(modeloId)
      .then((blob) => {
        if (!blob) throw Error('Arquivo GLB não encontrado.');
        return lerModeloGLB(blob);
      })
      .then((arquivo) => {
        if (!ativo) { liberarRecursosPrevia(arquivo); return; }
        const originais = new Set<THREE.Material>();
        arquivo.traverse(o => {
          if (o instanceof THREE.Mesh) for (const m of Array.isArray(o.material) ? o.material : [o.material]) originais.add(m);
        });
        try { modelo = normalizarModeloNoChao(arquivo); }
        catch (e) { liberarRecursosPrevia(arquivo); throw e; }
        // O normalizador cria materiais exclusivos, mas mantém as texturas originais.
        originais.forEach(m => m.dispose());
        cena.add(modelo);
        clipesModelo = arquivo.animations;
        setClipes(clipesModelo.map((a, i) => a.name || 'Animação ' + (i + 1)));
        setPronto(true);
        if (clipesModelo.length) {
          mixer = new THREE.AnimationMixer(modelo);
          selecionar(escolherIndiceIdle(clipesModelo.map((a) => a.name), 'automatico'));
        }
        solicitarDesenho();
        setErro('');
      })
      .catch((e) => {
        if (ativo) setErro(e instanceof Error ? e.message : 'Falha ao abrir modelo.');
      });
    solicitarDesenho();
    return () => {
      ativo = false;
      comandos.current = null;
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', visibilidade);
      if (mixer && modelo) {
        mixer.stopAllAction();
        mixer.uncacheRoot(modelo);
      }
      observer.disconnect();
      canvas.removeEventListener('wheel', zoom);
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
      liberarRecursosPrevia(cena);
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    };
  }, [modeloId, controles]);
  return (
    <>
      <div className="m3d-mini-preview" ref={ref} aria-label="Prévia 3D giratória">
        {erro && <div className="m3d-mini-preview-error">{erro}</div>}
      </div>
      {controles && <div className="gm-modelos-preview-controles">
        <div className="gm-modelos-multiselect" aria-label="Enquadramento da prévia">
          <button type="button" disabled={!pronto} onClick={() => comandos.current?.altura(0.25)}>↑ Subir visão</button>
          <button type="button" disabled={!pronto} onClick={() => comandos.current?.altura(-0.25)}>↓ Baixar visão</button>
          <button type="button" disabled={!pronto} onClick={() => comandos.current?.restaurar()}>Centralizar</button>
        </div>
        <div className="gm-modelos-pastas">
          <strong>Testar animações ({clipes.length})</strong>
          {clipes.length ? <>
            <label>Clipe de animação
              <select value={indice} onChange={e => comandos.current?.selecionar(Number(e.target.value))}>
                <option value={-1}>Sem animação (pose original)</option>
                {clipes.map((nome, i) => <option key={i} value={i}>{nome}</option>)}
              </select>
            </label>
            <div className="gm-modelos-multiselect">
              <button type="button" disabled={indice < 0} onClick={() => tocando ? comandos.current?.pausar() : comandos.current?.tocar()}>
                {tocando ? 'Ⅱ Pausar' : '▶ Reproduzir'}
              </button>
              <button type="button" disabled={indice < 0} onClick={() => comandos.current?.reiniciar()}>↺ Reiniciar</button>
            </div>
            <label>Velocidade: {velocidade.toFixed(2)}×
              <input type="range" min={0.25} max={2} step={0.25} value={velocidade} onChange={e => comandos.current?.velocidade(Number(e.target.value))} />
            </label>
            <small>Reprodução em loop apenas na prévia. Nenhuma configuração da mesa é alterada.</small>
          </> : <small>{pronto ? 'Este modelo não contém clipes de animação.' : 'Aguardando carregamento do modelo.'}</small>}
        </div>
      </div>}
    </>
  );
}
