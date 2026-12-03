# Escalabilidade — ambiente experimental
Base homologada: 29f1ef8a92c5a4f097a9d9f3123878593f4fae19.
## Persistência experimental
- Estados das campanhas: manifesto + registros independentes de cenas no IndexedDB já incluído nos backups. Cenários 3D em registros próprios.
- A migração lê os dados legados e só remove as chaves antigas após a confirmação de leitura integral.
- As alterações são enfileiradas e confirmadas em transações IndexedDB. Falhas bloqueiam a mesa e oferecem recuperação JSON. Fechamentos abruptos ainda podem perder gravações em andamento.
- Uma janela principal editora por origem, via Web Locks, com iframe 3D compartilhando cache. Jogadores não utilizam essa trava. A edição simultânea em abas independentes ainda não foi implementada.
- Restauração verifica a integridade das partições antes de substituir dados. O formato novo é lido pela branch nova; versões anteriores não sabem abrir estados particionados. Guarde o backup da versão estável.
## Memória
- Catálogo de itens com 24 por página. Tokens/retratos prioritários da cena e do grupo; skins inativas liberadas com URL.revokeObjectURL. Elenco/chat abertos carregam suas miniaturas.
- O visualizador 3D evita reconfigurar participantes quando muda apenas um personagem fora da cena.
- Restam medições reais de RAM/VRAM, descarte de GLB em cenários grandes, carregamento seletivo dos estados JSON.
## Verificação
npm run test:escala; npm run test:homologacao-seis.
scripts/escala-browser.mjs: teste Chromium com perfis limpos (Playwright). CI da branch experimental. Verificar os resultados antes de promoção.
As quantidades sintéticas não representam 1.000 arquivos GIF reais nem uma simulação de 100 mapas com GLB. Não promover sem validar navegador e uma cópia de backup real.
