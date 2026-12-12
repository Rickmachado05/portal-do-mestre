import {
  normalizarModoAnimacaoMiniatura,
  normalizarVelocidadeAnimacao,
  normalizarIndiceAnimacao,
  type ModoAnimacaoMiniatura,
} from './animacoesMiniaturas3D';
/** Instâncias de miniaturas 3D persistidas no cenário; separadas dos tokens tradicionais. */
export type InstanciaMiniatura3D = {
  id: string;
  modeloId: string;
  nome: string;
  x: number;
  z: number;
  altura: number;
  escala: number;
  rotacao: number;
  personagemId?: string;
  oculto?: boolean;
  travado?: boolean;
  grupoId?: string;
  grupoNome?: string;
  /** Reprodução exclusivamente local dos clipes embutidos no GLB. */
  animacaoModo?: ModoAnimacaoMiniatura;
  animacaoIndice?: number;
  animacaoVelocidade?: number;
  animacaoPausada?: boolean;
  animacaoRevisao?: number;
  /** Atalhos manuais experimentais; somente instâncias configuradas respondem. */
  atalhosAnimacao?: Partial<Record<SlotEmote, 'automatico'|'desligado'|number>>;
  animacoesPorModelo?: Record<string, ConfigAnimacaoForma3D>;
};
export const SLOTS_EMOTE = ["1","2","3","4","5","6","7","8","9","10","11","12"] as const;
export type SlotEmote = typeof SLOTS_EMOTE[number];
type ConfigAnimacaoForma3D = Pick<InstanciaMiniatura3D,'animacaoModo'|'animacaoIndice'|'animacaoVelocidade'|'atalhosAnimacao'>;
export function normalizarAtalhosAnimacao3D(raw: unknown): InstanciaMiniatura3D['atalhosAnimacao'] {
  if (!raw || typeof raw !== 'object') return undefined;
  const fonte = raw as Record<string, unknown>;
  const atalhos: NonNullable<InstanciaMiniatura3D['atalhosAnimacao']> = {};
  for (const tecla of SLOTS_EMOTE) {
    const valor = fonte[tecla];
    if (valor === 'automatico' || valor === 'desligado') atalhos[tecla] = valor;
    else if (typeof valor === 'number' && Number.isInteger(valor) && valor >= 0 && valor < 128) atalhos[tecla] = valor;
  }
  return Object.keys(atalhos).length ? atalhos : undefined;
}
export function acionarAtalhoAnimacao3D(m: InstanciaMiniatura3D, tecla: SlotEmote, totalClipes: number): InstanciaMiniatura3D | undefined {
  const valor = m.atalhosAnimacao?.[tecla];
  if (valor === undefined || (typeof valor === 'number' && valor >= totalClipes)) return undefined;
  return {...m, animacaoModo: typeof valor === 'number' ? 'clip' : valor,
    animacaoIndice: typeof valor === 'number' ? valor : m.animacaoIndice,
    animacaoPausada:false, animacaoRevisao:((m.animacaoRevisao ?? 0)+1)%Number.MAX_SAFE_INTEGER};
}
function normalizarAnimacoesPorModelo(raw: unknown): InstanciaMiniatura3D['animacoesPorModelo'] {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const resultado: NonNullable<InstanciaMiniatura3D['animacoesPorModelo']> = {};
  for (const [id, valor] of Object.entries(raw).slice(0,25)) {
    if (!/^mini-[\w-]{6,90}$/.test(id) || !valor || typeof valor !== 'object') continue;
    const v = valor as Record<string,unknown>;
    resultado[id] = {animacaoModo:normalizarModoAnimacaoMiniatura(v.animacaoModo),animacaoIndice:normalizarIndiceAnimacao(v.animacaoIndice),animacaoVelocidade:normalizarVelocidadeAnimacao(v.animacaoVelocidade),atalhosAnimacao:normalizarAtalhosAnimacao3D(v.atalhosAnimacao)};
  }
  return Object.keys(resultado).length ? resultado : undefined;
}
function trocarAnimacoesDaForma(m: InstanciaMiniatura3D, id: string): Partial<InstanciaMiniatura3D> {
  const historico = {...m.animacoesPorModelo};
  historico[m.modeloId] = {animacaoModo:m.animacaoModo,animacaoIndice:m.animacaoIndice,animacaoVelocidade:m.animacaoVelocidade,atalhosAnimacao:m.atalhosAnimacao};
  const destino = historico[id];
  delete historico[id];
  return {animacaoModo:destino?.animacaoModo ?? 'automatico',animacaoIndice:destino?.animacaoIndice ?? 0,animacaoVelocidade:destino?.animacaoVelocidade ?? 1,atalhosAnimacao:destino?.atalhosAnimacao,animacaoPausada:false,animacaoRevisao:((m.animacaoRevisao ?? 0)+1)%Number.MAX_SAFE_INTEGER,animacoesPorModelo:historico};
}
const numero = (x: unknown, p: number, min: number, max: number) =>
  typeof x === 'number' && Number.isFinite(x) ? Math.max(min, Math.min(max, x)) : p;
export function normalizarMiniaturasCena3D(
  raw: unknown,
  limiteX = 60,
  limiteZ = 60,
): InstanciaMiniatura3D[] {
  if (!Array.isArray(raw)) return [];
  const ids = new Set<string>();
  const personagens = new Set<string>();
  const resultado: InstanciaMiniatura3D[] = [];
  for (const valor of raw.slice(0, 40)) {
    if (!valor || typeof valor !== 'object') continue;
    const v = valor as Record<string, unknown>;
    if (typeof v.id !== 'string' || !/^inst-[\w-]{6,90}$/.test(v.id) || ids.has(v.id)) continue;
    if (typeof v.modeloId !== 'string' || !/^mini-[\w-]{6,90}$/.test(v.modeloId)) continue;
    const personagemId =
      typeof v.personagemId === 'string' && v.personagemId.length <= 90
        ? v.personagemId
        : undefined;
    if (personagemId && personagens.has(personagemId)) continue;
    ids.add(v.id);
    if (personagemId) personagens.add(personagemId);
    resultado.push({
      id: v.id,
      modeloId: v.modeloId,
      nome: typeof v.nome === 'string' ? v.nome.slice(0, 70) : 'Miniatura',
      x: numero(v.x, 0, -limiteX, limiteX),
      z: numero(v.z, 0, -limiteZ, limiteZ),
      altura: numero(v.altura, 0, 0, 25),
      escala: numero(v.escala, 1, 0.1, 8),
      rotacao: numero(v.rotacao, 0, -Math.PI * 2, Math.PI * 2),
      ...(personagemId ? { personagemId } : {}),
      ...(v.oculto === true ? { oculto: true } : {}),
      ...(v.travado === true ? { travado: true } : {}),
      ...(!personagemId && typeof v.grupoId === 'string' && /^grupo-[\w-]{6,90}$/.test(v.grupoId) ? { grupoId: v.grupoId, grupoNome: typeof v.grupoNome === 'string' ? v.grupoNome.trim().slice(0, 60) || 'Grupo' : 'Grupo' } : {}),
      animacaoModo: normalizarModoAnimacaoMiniatura(v.animacaoModo),
      animacaoIndice: normalizarIndiceAnimacao(v.animacaoIndice),
      animacaoVelocidade: normalizarVelocidadeAnimacao(v.animacaoVelocidade),
      ...(normalizarAtalhosAnimacao3D(v.atalhosAnimacao) ? {atalhosAnimacao: normalizarAtalhosAnimacao3D(v.atalhosAnimacao)} : {}),
      ...(normalizarAnimacoesPorModelo(v.animacoesPorModelo) ? {animacoesPorModelo:normalizarAnimacoesPorModelo(v.animacoesPorModelo)} : {}),
      ...(v.animacaoPausada === true ? { animacaoPausada: true } : {}),
      ...(typeof v.animacaoRevisao === 'number' && Number.isSafeInteger(v.animacaoRevisao) && v.animacaoRevisao >= 0 ? { animacaoRevisao: v.animacaoRevisao } : {}),
    });
  }
  const contagem = new Map<string, number>();
  for (const m of resultado) if (m.grupoId) contagem.set(m.grupoId,(contagem.get(m.grupoId) ?? 0)+1);
  return resultado.map(m => m.grupoId && (contagem.get(m.grupoId) ?? 0) < 2 ? {...m,grupoId:undefined,grupoNome:undefined} : m);
}
export function criarInstanciaMiniatura3D(
  modeloId: string,
  nome: string,
  origem: { x: number; z: number },
): InstanciaMiniatura3D {
  return {
    id: `inst-${crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`}`,
    modeloId,
    nome,
    x: origem.x,
    z: origem.z,
    altura: 0,
    escala: 1,
    rotacao: 0,
    animacaoModo: 'automatico',
    animacaoIndice: 0,
    animacaoVelocidade: 1,
  };
}

/** Uma miniatura vinculada representa o próprio token: não cria segundo personagem. */
export function vincularModeloAoPersonagem3D(
  lista: readonly InstanciaMiniatura3D[],
  modeloId: string,
  nomeModelo: string,
  personagemId: string,
  posicao: { x: number; z: number },
): InstanciaMiniatura3D[] {
  if (!personagemId || !modeloId || !nomeModelo)
    throw Error('Modelo e personagem são obrigatórios.');
  const existente = lista.find((m) => m.personagemId === personagemId);
  if (existente)
    return lista.map((m) =>
      m.id === existente.id
        ? {
            ...m,
            modeloId,
            nome: nomeModelo.slice(0, 70),
            oculto: false,
            ...(m.modeloId !== modeloId
              ? trocarAnimacoesDaForma(m, modeloId)
              : {}),
          }
        : m,
    );
  if (lista.length >= 40) throw Error('Limite de 40 miniaturas por cena.');
  return [...lista, { ...criarInstanciaMiniatura3D(modeloId, nomeModelo, posicao), personagemId }];
}
/** Ao desvincular, fixa no mapa a última posição efetiva do token, evitando saltos. */
export function desvincularMiniatura3D(
  instancia: InstanciaMiniatura3D,
  posicao: { x: number; z: number },
): InstanciaMiniatura3D {
  const { personagemId: _, ...livre } = instancia;
  return { ...livre, x: posicao.x, z: posicao.z };
}

export type EdicaoColetivaMiniaturas3D = {
  dx: number; dz: number; deltaAltura: number; fatorEscala: number; graus: number;
};
/** Transformações relativas; cada objeto conserva sua identidade e vínculo.
 * O lote é rejeitado integralmente se ultrapassar os limites, sem deformar a disposição. */
export function editarMiniaturasEmLote3D(
  lista: readonly InstanciaMiniatura3D[], ids: readonly string[],
  edicao: EdicaoColetivaMiniaturas3D, limiteX: number, limiteZ: number,
): { miniaturas: InstanciaMiniatura3D[]; alteradas: number; vinculadas: number } {
  const { dx, dz, deltaAltura, fatorEscala, graus } = edicao;
  if (![dx,dz,deltaAltura,fatorEscala,graus,limiteX,limiteZ].every(Number.isFinite) ||
      fatorEscala <= 0 || limiteX <= 0 || limiteZ <= 0) throw Error('Informe valores válidos.');
  const escolhidas = new Set(ids);
  let alteradas = 0, vinculadas = 0;
  const miniaturas = lista.map(m => {
    if (!escolhidas.has(m.id)) return m;
    if (m.travado) throw Error('Desbloqueie “' + m.nome + '” antes de transformar.');
    if (m.personagemId && (dx || dz)) vinculadas++;
    const x = m.personagemId ? m.x : m.x + dx;
    const z = m.personagemId ? m.z : m.z + dz;
    const altura = m.altura + deltaAltura;
    const escala = m.escala * fatorEscala;
    const rotacao = graus ? ((m.rotacao + graus * Math.PI / 180 + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI : m.rotacao;
    if ((!m.personagemId && (Math.abs(x) > limiteX || Math.abs(z) > limiteZ)) ||
      altura < 0 || altura > 25 || escala < 0.1 - 1e-10 || escala > 8 + 1e-10)
      throw Error('A transformação ultrapassa os limites de “' + m.nome + '”. Nenhuma miniatura foi alterada.');
    const escalaFinal = Math.max(0.1,Math.min(8,escala));
    if (x === m.x && z === m.z && altura === m.altura && escalaFinal === m.escala && rotacao === m.rotacao) return m;
    alteradas++;
    return {...m,x,z,altura,escala:escalaFinal,rotacao};
  });
  return {miniaturas,alteradas,vinculadas};
}

/** Duplica instâncias, nunca o arquivo GLB nem a ficha/token vinculados. */
export function duplicarMiniaturasCena3D(
  lista: readonly InstanciaMiniatura3D[], ids: readonly string[],
  limiteX: number, limiteZ: number,
  posicaoVinculada: (id: string) => { x: number; z: number } | undefined,
): InstanciaMiniatura3D[] {
  const escolhidas = new Set(ids);
  const originais = lista.filter(m => escolhidas.has(m.id));
  if (lista.length + originais.length > 40) throw Error('Limite de 40 miniaturas por cena.');
  return originais.map(m => {
    const ponto = m.personagemId ? posicaoVinculada(m.personagemId) : m;
    if (!ponto) throw Error('Token vinculado não encontrado na cena.');
    const x = Math.abs(ponto.x + 0.75) <= limiteX ? ponto.x + 0.75 : Math.max(-limiteX, ponto.x - 0.75);
    const z = Math.abs(ponto.z + 0.75) <= limiteZ ? ponto.z + 0.75 : Math.max(-limiteZ, ponto.z - 0.75);
    const nova = criarInstanciaMiniatura3D(m.modeloId, m.nome.slice(0, 62) + ' (cópia)', {x,z});
    const {personagemId: _, grupoId: _grupo, grupoNome: _nomeGrupo, travado: _travado, atalhosAnimacao: _atalhos, ...livre} = m;
    return {...livre,id:nova.id,nome:nova.nome,x,z};
  });
}

/** Grupos são locais à cena e só contêm objetos independentes. */
export function idsGrupoMiniatura3D(lista: readonly InstanciaMiniatura3D[], id: string): string[] {
  const m = lista.find(v => v.id === id);
  if (!m) return [];
  return m.grupoId ? lista.filter(v => v.grupoId === m.grupoId).map(v => v.id) : [id];
}
export function agruparMiniaturasCena3D(lista: readonly InstanciaMiniatura3D[], ids: readonly string[], nome: string): InstanciaMiniatura3D[] {
  const escolhidas = new Set(ids);
  const membros = lista.filter(m => escolhidas.has(m.id));
  if (membros.length < 2 || membros.some(m => m.personagemId || m.grupoId || m.travado))
    throw Error('Selecione pelo menos dois objetos independentes, desbloqueados e sem grupo.');
  const grupoNome = nome.trim().slice(0,60);
  if (!grupoNome) throw Error('Informe o nome do grupo.');
  const grupoId = 'grupo-' + (crypto.randomUUID?.() ?? Date.now()+'-'+Math.random().toString(36).slice(2));
  return lista.map(m => escolhidas.has(m.id) ? {...m,grupoId,grupoNome} : m);
}
export function desagruparMiniaturasCena3D(lista: readonly InstanciaMiniatura3D[], ids: readonly string[]): InstanciaMiniatura3D[] {
  const grupos = new Set(lista.filter(m => ids.includes(m.id) && m.grupoId).map(m => m.grupoId));
  if (lista.some(m => m.grupoId && grupos.has(m.grupoId) && m.travado)) throw Error('Desbloqueie os grupos antes de desagrupar.');
  return lista.map(m => m.grupoId && grupos.has(m.grupoId) ? {...m,grupoId:undefined,grupoNome:undefined} : m);
}

/** Visibilidade não é transformação: objetos bloqueados também podem ser revelados.
 * Os grupos são tratados como unidade; fichas e tokens não são modificados. */
export function definirVisibilidadeMiniaturas3D(lista: readonly InstanciaMiniatura3D[], ids: readonly string[], oculto: boolean) {
  const escolhidas = new Set(ids.flatMap(id => idsGrupoMiniatura3D(lista,id)));
  let alteradas = 0;
  const miniaturas = lista.map(m => {
    if (!escolhidas.has(m.id) || Boolean(m.oculto) === oculto) return m;
    alteradas++;
    return {...m,oculto};
  });
  return {miniaturas,alteradas};
}

export type ComandoAnimacaoMiniatura3D = 'pausar' | 'continuar' | 'reiniciar';
/** Comandos preservam o clipe e a velocidade escolhidos por cada miniatura. */
export function controlarAnimacoesMiniaturas3D(lista: readonly InstanciaMiniatura3D[], ids: readonly string[], comando: ComandoAnimacaoMiniatura3D) {
  const escolhidas = new Set(ids);
  let alteradas = 0;
  const miniaturas = lista.map(m => {
    if (!escolhidas.has(m.id) || m.animacaoModo === 'desligado') return m;
    if (comando === 'reiniciar') {
      alteradas++;
      return {...m,animacaoPausada:false,animacaoRevisao:((m.animacaoRevisao ?? 0)+1)%Number.MAX_SAFE_INTEGER};
    }
    const pausada = comando === 'pausar';
    if (Boolean(m.animacaoPausada) === pausada) return m;
    alteradas++;
    return {...m,animacaoPausada:pausada};
  });
  return {miniaturas,alteradas};
}
