/** Conversão local: o runtime, IndexedDB, backups e multiplayer continuam usando GLB. */
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { MTLLoader } from 'three/addons/loaders/MTLLoader.js';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { LIMITE_GLB_BYTES, LIMITE_GLB_AVANCADO_BYTES } from '../lib/bibliotecaMiniaturas3D';

const nomeBase = (url: string) => {
  let nome = url.split(/[?#]/)[0];
  try { nome = decodeURIComponent(nome); } catch { /* mantém nome original */ }
  return nome.replace(/\\/g, '/').split('/').pop() || '';
};

export async function converterModeloParaGLB(
  arquivo: File, anexos: readonly File[], avancado = false,
): Promise<{ arquivo: File; avisos: string[] }> {
  const ext = arquivo.name.split('.').pop()?.toLowerCase();
  if (ext === 'glb') return { arquivo, avisos: [] };
  if (!ext || !['gltf', 'fbx', 'obj', 'stl'].includes(ext)) throw Error('Formato não suportado. Use GLB, GLTF, FBX, OBJ ou STL.');
  const limite = avancado ? LIMITE_GLB_AVANCADO_BYTES : LIMITE_GLB_BYTES;
  if (arquivo.size > limite) throw Error('Arquivo de origem excede o limite de importação.');
  if (anexos.reduce((n, f) => n + f.size, arquivo.size) > limite * 3)
    throw Error('Anexos excedem o limite de segurança. Importe este modelo separadamente.');
  const urls = new Set<string>();
  const materiais = new Set<THREE.Material>();
  const texturas = new Set<THREE.Texture>();
  const geometrias = new Set<THREE.BufferGeometry>();
  const esqueletos = new Set<THREE.Skeleton>();
  const avisos: string[] = [];
  const erros: string[] = [];
  const gerenciador = new THREE.LoadingManager();
  const recursos = new Map<File, string>();
  const buscarAnexo = (url: string) => {
    const nome = nomeBase(url);
    const encontrados = anexos.filter(f => f.name.toLowerCase() === nome.toLowerCase());
    if (encontrados.length !== 1) throw Error(encontrados.length ? 'Anexo ambíguo: ' + nome : 'Selecione também o arquivo auxiliar: ' + nome);
    return encontrados[0];
  };
  // Nunca buscar arquivos remotos referenciados por um modelo local.
  gerenciador.setURLModifier((url) => {
    if (url.startsWith('data:')) return url;
    if (url.startsWith('blob:')) { urls.add(url); return url; }
    let f: File;
    try { f = buscarAnexo(url); }
    catch (e) {
      erros.push(e instanceof Error ? e.message : nomeBase(url));
      throw e;
    }
    const existente = recursos.get(f);
    if (existente) return existente;
    const criado = URL.createObjectURL(f);
    urls.add(criado);
    recursos.set(f, criado);
    return criado;
  });
  let resolverCarga: () => void = () => {};
  const carregados = new Promise<void>((resolve) => { resolverCarga = resolve; });
  gerenciador.onLoad = resolverCarga;
  gerenciador.onError = (url) => erros.push(nomeBase(url) || 'textura');
  // Mantém a barreira aberta durante o parse síncrono de FBX/OBJ.
  const barreira = 'portal-conversao-local';
  gerenciador.itemStart(barreira);
  let modelo: THREE.Object3D | null = null;
  const coletarMaterial = (mat: THREE.Material) => {
    materiais.add(mat);
    for (const valor of Object.values(mat)) if (valor instanceof THREE.Texture) texturas.add(valor);
  };
  try {
    try {
      if (ext === 'gltf') {
        const gltf = await new GLTFLoader(gerenciador).parseAsync(await arquivo.text(), '');
        modelo = gltf.scene;
        modelo.animations = gltf.animations;
      } else if (ext === 'fbx') {
        modelo = new FBXLoader(gerenciador).parse(await arquivo.arrayBuffer(), '');
        avisos.push('FBX: materiais legados são adaptados para PBR. Confira aparência, orientação e animações na prévia.');
      } else if (ext === 'obj') {
        const texto = await arquivo.text();
        const loader = new OBJLoader(gerenciador);
        const bibliotecas = [...texto.matchAll(/^\s*mtllib[ \t]+(.+?)\s*$/gm)].map(m => m[1].trim());
        if (bibliotecas.length > 1) throw Error('OBJ com várias bibliotecas MTL: exporte como GLB ou reúna os materiais em um MTL.');
        if (bibliotecas.length) {
          const mtl = buscarAnexo(bibliotecas[0]);
          const materiaisOBJ = new MTLLoader(gerenciador).parse(await mtl.text(), '');
          loader.setMaterials(materiaisOBJ);
          avisos.push('OBJ/MTL: materiais legados são adaptados para PBR; confira as texturas e a orientação na prévia.');
        } else avisos.push('OBJ sem MTL: somente geometria e cores de vértice disponíveis; não inclui animações.');
        modelo = loader.parse(texto);
      } else {
        const geometria = new STLLoader(gerenciador).parse(await arquivo.arrayBuffer());
        const mat = new THREE.MeshStandardMaterial({ color: 0xb6b6b6, roughness: 0.8, vertexColors: geometria.hasAttribute('color') });
        modelo = new THREE.Mesh(geometria, mat);
        avisos.push('STL: formato de geometria, sem texturas ou animações. Confira a orientação e a escala na prévia.');
      }
    } finally {
      gerenciador.itemEnd(barreira);
    }
    await carregados;
    if (erros.length) throw Error('Não foi possível carregar recursos do modelo: ' + erros.join(', '));
    if (!modelo) throw Error('Modelo sem geometria.');
    let triangulos = 0;
    modelo.traverse(obj => {
      if (obj instanceof THREE.SkinnedMesh) esqueletos.add(obj.skeleton);
      if (!(obj instanceof THREE.Mesh)) return;
      geometrias.add(obj.geometry);
      triangulos += (obj.geometry.index?.count || obj.geometry.getAttribute('position')?.count || 0) / 3;
      for (const mat of Array.isArray(obj.material) ? obj.material : [obj.material]) coletarMaterial(mat);
    });
    if (!triangulos || triangulos > 1_000_000) throw Error('Geometria ausente ou acima de 1 milhão de triângulos.');
    if ([...materiais].some(m => 'alphaMap' in m && m.alphaMap)) {
      avisos.push('Mapas de opacidade separados podem não ser preservados na conversão; prefira GLB se a transparência for essencial.');
    }
    const adaptados = new Map<THREE.Material, THREE.Material>();
    const adaptar = (mat: THREE.Material): THREE.Material => {
      const anterior = adaptados.get(mat);
      if (anterior) return anterior;
      if (mat instanceof THREE.MeshStandardMaterial || mat instanceof THREE.MeshBasicMaterial) return mat;
      if (!(mat instanceof THREE.MeshPhongMaterial || mat instanceof THREE.MeshLambertMaterial)) throw Error('Material não suportado na conversão. Exporte o modelo como GLB.');
      const novo = new THREE.MeshStandardMaterial({
        color: mat.color, map: mat.map, emissive: mat.emissive, emissiveMap: mat.emissiveMap,
        emissiveIntensity: mat.emissiveIntensity, alphaMap: mat.alphaMap,
        opacity: mat.opacity, transparent: mat.transparent, alphaTest: mat.alphaTest,
        side: mat.side, vertexColors: mat.vertexColors, aoMap: mat.aoMap,
        metalness: 0, roughness: mat instanceof THREE.MeshPhongMaterial ? Math.max(0.18, Math.min(1, Math.sqrt(2 / (mat.shininess + 2)))) : 0.85,
        ...(mat instanceof THREE.MeshPhongMaterial ? { normalMap: mat.normalMap, normalScale: mat.normalScale } : {}),
      });
      novo.name = mat.name;
      coletarMaterial(novo);
      adaptados.set(mat, novo);
      return novo;
    };
    modelo.traverse(obj => {
      if (obj instanceof THREE.Mesh) obj.material = Array.isArray(obj.material) ? obj.material.map(adaptar) : adaptar(obj.material);
    });
    modelo.updateMatrixWorld(true);
    avisos.push('Texturas acima de 4096 px podem ser redimensionadas durante a conversão.');
    const buffer = await new GLTFExporter().parseAsync(modelo, { binary: true, animations: modelo.animations, onlyVisible: false, maxTextureSize: 4096 });
    if (!(buffer instanceof ArrayBuffer)) throw Error('Falha ao gerar GLB.');
    if (buffer.byteLength > limite) throw Error('GLB convertido excede o limite. Reduza a geometria ou a resolução das texturas.');
    return { arquivo: new File([buffer], arquivo.name.replace(/\.[^.]+$/, '.glb'), { type: 'model/gltf-binary' }), avisos };
  } finally {
    modelo?.traverse(obj => {
      if (obj instanceof THREE.SkinnedMesh) esqueletos.add(obj.skeleton);
      if (!(obj instanceof THREE.Mesh)) return;
      geometrias.add(obj.geometry);
      for (const mat of Array.isArray(obj.material) ? obj.material : [obj.material]) coletarMaterial(mat);
    });
    // Também libera os materiais substituídos durante a conversão.
    const bitmaps = new Set<ImageBitmap>();
    for (const t of texturas) {
      if (typeof ImageBitmap !== 'undefined' && t.image instanceof ImageBitmap) bitmaps.add(t.image);
      t.dispose();
    }
    bitmaps.forEach(b => b.close());
    materiais.forEach(m => m.dispose());
    geometrias.forEach(g => g.dispose());
    esqueletos.forEach(s => s.dispose());
    urls.forEach(url => URL.revokeObjectURL(url));
  }
}
