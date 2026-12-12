/** Captura estática, local e sequencial: nunca cria um visualizador por cartão. */
import * as THREE from 'three';
import { carregarMiniatura3D, listarMiniaturas3D } from '../lib/bibliotecaMiniaturas3D';
import { salvarArquivo } from '../lib/storage';
import { lerModeloGLB } from './renderMiniaturas3D';

export const chaveImagemMiniatura3D = (id: string) => 'portal-mestre-miniatura3d-thumb-v1:' + id;

function descartarModelo(modelo: THREE.Object3D) {
  const geometrias = new Set<THREE.BufferGeometry>();
  const materiais = new Set<THREE.Material>();
  const texturas = new Set<THREE.Texture>();
  const esqueletos = new Set<THREE.Skeleton>();
  modelo.traverse((obj) => {
    if (obj instanceof THREE.SkinnedMesh) esqueletos.add(obj.skeleton);
    if (!(obj instanceof THREE.Mesh)) return;
    geometrias.add(obj.geometry);
    for (const mat of Array.isArray(obj.material) ? obj.material : [obj.material]) {
      materiais.add(mat);
      for (const valor of Object.values(mat)) if (valor instanceof THREE.Texture) texturas.add(valor);
    }
  });
  const imagens = new Set<ImageBitmap>();
  for (const textura of texturas) {
    if (typeof ImageBitmap !== 'undefined' && textura.image instanceof ImageBitmap) imagens.add(textura.image);
    textura.dispose();
  }
  imagens.forEach((imagem) => imagem.close());
  materiais.forEach((mat) => mat.dispose());
  geometrias.forEach((geo) => geo.dispose());
  esqueletos.forEach((esqueleto) => esqueleto.dispose());
}

export async function gerarMiniaturasBiblioteca3D(
  ids: readonly string[],
  informar: (indice: number, total: number, id: string) => void,
  cancelado: () => boolean,
): Promise<{ geradas: number; falhas: string[] }> {
  const fila = [...new Set(ids)];
  const falhas: string[] = [];
  let geradas = 0;
  if (!fila.length || cancelado()) return { geradas, falhas };
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
  try {
    renderer.setPixelRatio(1);
    renderer.setSize(256, 256, false);
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const cena = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, 1, 0.01, 100);
    cena.add(new THREE.HemisphereLight(0xe4efff, 0x967b67, 2.1));
    const luz = new THREE.DirectionalLight(0xffe8cd, 2.6);
    luz.position.set(-3, 6, 5);
    cena.add(luz);
    for (const [indice, id] of fila.entries()) {
      if (cancelado()) break;
      informar(indice + 1, fila.length, id);
      let modelo: THREE.Group | undefined;
      try {
        const blob = await carregarMiniatura3D(id);
        if (!blob) throw Error('GLB não encontrado.');
        if (cancelado()) break;
        modelo = await lerModeloGLB(blob);
        if (cancelado()) break;
        const caixa = new THREE.Box3().setFromObject(modelo);
        const esfera = caixa.getBoundingSphere(new THREE.Sphere());
        if (caixa.isEmpty() || !Number.isFinite(esfera.radius) || esfera.radius <= 0) throw Error('Dimensões inválidas.');
        // Normaliza a esfera para manter a câmera e planos de corte estáveis.
        const grupo = new THREE.Group();
        grupo.scale.setScalar(1 / esfera.radius);
        grupo.position.copy(esfera.center).multiplyScalar(-1 / esfera.radius);
        grupo.add(modelo);
        cena.add(grupo);
        const distancia = 1.12 / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2));
        camera.position.set(0.50, 0.30, 1).normalize().multiplyScalar(distancia);
        camera.lookAt(0, 0, 0);
        renderer.render(cena, camera);
        const imagem = await new Promise<Blob | null>((resolve) => renderer.domElement.toBlob(resolve, 'image/webp', 0.86));
        cena.remove(grupo);
        if (cancelado()) break;
        if (!imagem) throw Error('Não foi possível capturar a imagem.');
        if (!listarMiniaturas3D().some((m) => m.id === id)) continue;
        await salvarArquivo(chaveImagemMiniatura3D(id), imagem);
        geradas++;
      } catch (e) {
        falhas.push(id + ': ' + (e instanceof Error ? e.message : 'Falha na captura.'));
      } finally {
        if (modelo) {
          const pai = modelo.parent;
          modelo.removeFromParent();
          pai?.removeFromParent();
          descartarModelo(modelo);
        }
        renderer.renderLists.dispose();
      }
      // Cede o controle à interface entre arquivos.
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
    }
    return { geradas, falhas };
  } finally {
    renderer.dispose();
    renderer.forceContextLoss();
  }
}
