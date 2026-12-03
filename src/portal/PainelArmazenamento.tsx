import { tamanhoEstadosLocais } from '../lib/estadoMesaStorage';
import { useEffect, useState } from 'react';
import { otimizarInventariosLocais, chavesCampanhasLocais } from '../hexatombe/armazenamentoItens';
import { otimizarTokensLocais } from '../lib/storage';
import { otimizarCapasLocais } from '../hexatombe/armazenamentoItens';
import { ensaiarPersistenciaCenas } from '../lib/ensaioPersistenciaCenas';
type Medicao = { uso?: number; cota?: number; persistente?: boolean; local: number; campanhas: number; dadosMesas: number };
const formato = (n?: number) => n === undefined ? 'Indisponível' : n >= 1024 ** 3
  ? (n / 1024 ** 3).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + ' GB'
  : (n / 1024 ** 2).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + ' MB';
async function medir(): Promise<Medicao> {
  const chaves = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i) || '');
  const tamanho = (k: string) => 2 * (k.length + (localStorage.getItem(k) || '').length);
  const campanhas = chavesCampanhasLocais();
  const estimativa = await navigator.storage?.estimate?.().catch(() => undefined);
  const persistente = await navigator.storage?.persisted?.().catch(() => undefined);
  return { uso: estimativa?.usage, cota: estimativa?.quota, persistente,
    local: chaves.reduce((s,k) => s + tamanho(k),0),
    campanhas: campanhas.length, dadosMesas: tamanhoEstadosLocais() ?? campanhas.reduce((s,k) => s + tamanho(k),0) };
}
export default function PainelArmazenamento({ bloqueado }: { bloqueado: boolean }) {
  const [dados, setDados] = useState<Medicao>();
  const [ocupado, setOcupado] = useState(false);
  const [mensagem, setMensagem] = useState('');
  const atualizar = async () => { try { setDados(await medir()); } catch { setMensagem('Não foi possível medir o armazenamento.'); } };
  useEffect(() => { void atualizar(); window.addEventListener('focus', atualizar); return () => window.removeEventListener('focus', atualizar); }, []);
  const executar = async (acao: () => Promise<string>) => {
    setOcupado(true); setMensagem('');
    try { setMensagem(await acao()); } catch (e) { setMensagem(e instanceof Error ? e.message : 'Não foi possível concluir.'); }
    finally { await atualizar(); setOcupado(false); }
  };
  const porcentagem = dados?.cota && dados.uso !== undefined ? Math.min(100, dados.uso / dados.cota * 100) : undefined;
  return <article className="gm-backup-panel gm-armazenamento">
    <span className="hp-eyebrow">RECURSOS LOCAIS · CAPACIDADE</span>
    <h2>Armazenamento do Portal</h2>
    <p>Estimativas deste site no navegador. O IndexedDB guarda arquivos e estados de mesa por cena. O localStorage guarda preferências leves.</p>
    <div className="gm-backup-counts gm-storage-counts">
      <div><strong>{formato(dados?.uso)}</strong><span>Uso estimado do site (Storage API)</span></div>
      <div><strong>{formato(dados?.cota)}</strong><span>Cota estimada (Storage API)</span></div>
      <div><strong>{formato(dados?.local)}</strong><span>localStorage (UTF-16 estimado)</span></div>
      <div><strong>{formato(dados?.dadosMesas)}</strong><span>Estados de mesa (JSON estimado)</span></div>
    </div>
    {porcentagem !== undefined && <progress aria-label="Uso da cota estimada" max={100} value={porcentagem} />}
    <p>Armazenamento persistente: <strong>{dados?.persistente === undefined ? 'Indisponível' : dados.persistente ? 'Concedido' : 'Não concedido'}</strong>. A persistência reduz o risco de remoção automática, mas não substitui o backup.</p>
    <div className="gm-backup-actions">
      <button type="button" disabled={ocupado || bloqueado} onClick={() => void atualizar()}>Atualizar medição</button>
      <button type="button" disabled={ocupado || bloqueado || !navigator.storage?.persist || dados?.persistente === true} onClick={() => void executar(async () => await navigator.storage.persist() ? 'Armazenamento persistente concedido.' : 'O navegador não concedeu persistência. Mantenha backups.')}>Solicitar persistência</button>
      <button type="button" disabled={ocupado || bloqueado} onClick={() => {
        if (!window.confirm('Faça um backup e feche as outras abas do Portal, principalmente as mesas. Otimizar as imagens dos inventários e do Diário agora?')) return;
        void executar(async () => { const r = await otimizarInventariosLocais(); return r.campanhas + ' campanha(s) otimizada(s), ' + r.imagens + ' referência(s) criada(s). Redução estimada dos estados de mesa: ' + formato(r.caracteres * 2) + '. Campanhas alteradas durante a operação e ignoradas: ' + r.ignoradas + '.'; });
      }}>Otimizar inventários e Diário</button>
      <button type="button" disabled={ocupado || bloqueado} onClick={() => {
        if (!window.confirm('Faça um backup e feche as demais abas e mesas antes de otimizar os tokens e capas. Continuar?')) return;
        void executar(async () => { const r = await otimizarTokensLocais(); const capas = await otimizarCapasLocais(); return r.convertidos + ' arquivo(s) de token convertido(s), ' + capas + ' capa(s) arquivada(s). Binários de token sem referência removidos: ' + formato(r.liberados) + '.'; });
      }}>Otimizar tokens e capas</button>
      <button type="button" disabled={ocupado || bloqueado} onClick={()=>void executar(async()=>{const r=await ensaiarPersistenciaCenas();return 'Ensaio isolado: '+r.cenas+' cenas, '+r.registros+' registros, '+formato(r.bytes)+' em '+r.ms+' ms. Leitura e edição incremental verificadas; dados de teste removidos. Nenhuma campanha real alterada.';})}>Testar armazenamento de 100 cenas</button>
    </div>
    <small>A otimização dos inventários e do Diário preserva o conteúdo e só substitui imagens por referências depois de gravá-las no IndexedDB. Feche as outras abas antes de executar. A otimização de tokens remove apenas binários sem referências; os demais arquivos permanecem preservados.</small>
    {mensagem && <p role="status">{mensagem}</p>}
  </article>;
}
