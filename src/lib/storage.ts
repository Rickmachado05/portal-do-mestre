/** Arquivos grandes ficam no IndexedDB, sem consumir a cota minúscula do localStorage. */
const DB_NAME = 'hexatombe-mesa-arquivos';
const STORE = 'arquivos';
const PREFIXO_BIN_TOKEN = 'biblioteca:token-bin-v1:';
const chaveToken = (chave: string) => /^(?:campanha:[^:]+:)?(?:biblioteca-token|biblioteca-token-idle|ficha-token|token|token-skin):/.test(chave);
type RefToken = { __pmTokenRef: string };
const refToken = (v: unknown): v is RefToken => !!v && typeof v === 'object' &&
  '__pmTokenRef' in v && typeof v.__pmTokenRef === 'string' &&
  /^biblioteca:token-bin-v1:[a-f0-9]{64}:[a-z0-9-]+$/.test(v.__pmTokenRef);
async function chaveBinToken(chave: string, arquivo: Blob): Promise<string | null> {
  if (!chaveToken(chave) || !/^image\/(png|jpeg|webp|gif)$/.test(arquivo.type) || !globalThis.crypto?.subtle) return null;
  const digest = await crypto.subtle.digest('SHA-256', await arquivo.arrayBuffer());
  return PREFIXO_BIN_TOKEN + Array.from(new Uint8Array(digest), v => v.toString(16).padStart(2, '0')).join('') + ':' + arquivo.type.replace('/', '-');
}
function lerBlob(store: IDBObjectStore, chave: string, resultado: (blob: Blob | null) => void) {
  const req = store.get(chave);
  req.onsuccess = () => {
    const valor: unknown = req.result;
    if (valor instanceof Blob) resultado(valor);
    else if (chaveToken(chave) && refToken(valor)) {
      const bin = store.get(valor.__pmTokenRef);
      bin.onsuccess = () => resultado(bin.result instanceof Blob ? bin.result : null);
    } else resultado(null);
  };
}

// Reaproveitar a conexão evita dezenas de opens simultâneos ao alternar 2D/3D.
// Cada janela/iframe tem sua própria conexão; versionchange continua seguro.
let conexao: Promise<IDBDatabase> | null = null;
function openDb(): Promise<IDBDatabase> {
  if (conexao) return conexao;
  conexao = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        conexao = null;
      };
      db.onclose = () => {
        conexao = null;
      };
      resolve(db);
    };
    request.onerror = () => {
      conexao = null;
      reject(request.error);
    };
    request.onblocked = () => {
      /* aguarda outra janela liberar o upgrade */
    };
  });
  return conexao;
}

/** Enumera apenas chaves, sem materializar imagens, GIFs ou GLBs na RAM. */
export async function listarChavesArquivos(prefixo: string): Promise<string[]> {
  if (!prefixo) throw new Error('Informe o prefixo dos arquivos.');
  const db = await openDb();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(STORE,'readonly');
    const req=tx.objectStore(STORE).getAllKeys(IDBKeyRange.bound(prefixo,prefixo+'\uffff'));
    let chaves:string[]=[];
    req.onsuccess=()=>{chaves=req.result.filter((k):k is string=>typeof k==='string'&&k.startsWith(prefixo));};
    tx.oncomplete=()=>resolve(chaves);
    tx.onerror=()=>reject(tx.error);
    tx.onabort=()=>reject(tx.error);
  });
}

/** Busca muitas imagens numa única transação; preserva a ordem das chaves. */
export async function carregarArquivos(chaves: readonly string[]): Promise<(Blob | null)[]> {
  if (!chaves.length) return [];
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const resultado: (Blob | null)[] = Array(chaves.length).fill(null);
    chaves.forEach((chave, i) => {
      lerBlob(tx.objectStore(STORE), chave, blob => { resultado[i] = blob; });
    });
    tx.oncomplete = () => resolve(resultado);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export async function salvarArquivo(chave: string, arquivo: Blob): Promise<void> {
  const bin = await chaveBinToken(chave, arquivo);
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      const store = tx.objectStore(STORE);
      if (bin) {
        const consulta = store.getKey(bin);
        consulta.onsuccess = () => {
          if (consulta.result === undefined) store.put(arquivo, bin);
          store.put({ __pmTokenRef: bin }, chave);
        };
      } else store.put(arquivo, chave);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    // Conexão é compartilhada e fechada somente no versionchange.
  }
}

export async function carregarArquivo(chave: string): Promise<Blob | null> {
  const db = await openDb();
  try {
    return await new Promise<Blob | null>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly');
      let resultado: Blob | null = null;
      lerBlob(tx.objectStore(STORE), chave, blob => { resultado = blob; });
      tx.oncomplete = () => resolve(resultado);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    // Conexão é compartilhada e fechada somente no versionchange.
  }
}

/** Atualiza um conjunto pequeno de Blobs relacionados numa única transação.
 * Usado pelo perfil para manter original, enquadramento e avatar consistentes.
 */
export async function atualizarBlobsAtomico(operacoes: readonly { chave: string; blob: Blob | null }[]): Promise<void> {
  if (operacoes.some(o => chaveToken(o.chave))) throw new Error('Use a API de tokens para esses arquivos.');
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    const store = tx.objectStore(STORE);
    for (const op of operacoes) {
      if (op.blob === null) store.delete(op.chave);
      else store.put(op.blob, op.chave);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export async function excluirArquivo(chave: string): Promise<void> {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).delete(chave);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    // Conexão é compartilhada e fechada somente no versionchange.
  }
}

/** Compacta tokens legados sem recompressão. A alteração de cada chave é atômica.
 * Executar no Perfil, com as demais abas fechadas. Não toca em arquivos não relacionados.
 */
export async function otimizarTokensLocais(): Promise<{ convertidos: number; liberados: number }> {
  const db = await openDb();
  const chaves = await new Promise<IDBValidKey[]>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).getAllKeys();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  let convertidos = 0;
  for (const chave of chaves) {
    if (typeof chave !== 'string' || !chaveToken(chave)) continue;
    const legado = await new Promise<Blob | null>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).get(chave);
      req.onsuccess = () => resolve(req.result instanceof Blob ? req.result : null);
      req.onerror = () => reject(req.error);
    });
    if (!legado) continue;
    const bin = await chaveBinToken(chave, legado);
    if (!bin) continue;
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      const store = tx.objectStore(STORE);
      const atual = store.get(chave);
      atual.onsuccess = () => {
        // Se outro fluxo já converteu/removeu a chave, não recrie nem sobrescreva.
        if (!(atual.result instanceof Blob) || atual.result.size !== legado.size || atual.result.type !== legado.type) return;
        const existe = store.getKey(bin);
        existe.onsuccess = () => {
          if (existe.result === undefined) store.put(legado, bin);
          store.put({ __pmTokenRef: bin }, chave);
          convertidos++;
        };
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  }
  // Coleta apenas binários de token sem nenhuma referência, dentro da mesma transação.
  const liberados = await new Promise<number>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    const store = tx.objectStore(STORE);
    const refs = new Set<string>();
    const bins: { chave: string; bytes: number }[] = [];
    let removidos = 0;
    const req = store.openCursor();
    req.onsuccess = () => {
      const cursor = req.result;
      if (!cursor) {
        for (const b of bins) if (!refs.has(b.chave)) { store.delete(b.chave); removidos += b.bytes; }
        return;
      }
      const valor: unknown = cursor.value;
      if (refToken(valor)) refs.add(valor.__pmTokenRef);
      else if (typeof cursor.key === 'string' && cursor.key.startsWith(PREFIXO_BIN_TOKEN) && valor instanceof Blob)
        bins.push({ chave: cursor.key, bytes: valor.size });
      cursor.continue();
    };
    tx.oncomplete = () => resolve(removidos);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
  return { convertidos, liberados };
}

/** Remove anexos de uma campanha criada na v1.1. Não toca nos dados de outras mesas. */
export async function excluirArquivosPorPrefixo(prefixo: string): Promise<number> {
  if (!prefixo || !prefixo.startsWith('campanha:')) throw Error('Prefixo inválido.');
  const db = await openDb();
  try {
    return await new Promise<number>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      const store = tx.objectStore(STORE);
      let removed = 0;
      const req = store.openCursor(IDBKeyRange.bound(prefixo, `${prefixo}\uffff`));
      req.onsuccess = () => {
        const cursor = req.result;
        if (!cursor) return;
        cursor.delete();
        removed++;
        cursor.continue();
      };
      req.onerror = () => reject(req.error);
      tx.oncomplete = () => resolve(removed);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    /* conexão compartilhada */
  }
}
