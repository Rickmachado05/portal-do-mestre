# Escalabilidade — branch experimental
Base homologada: 29f1ef8a92c5a4f097a9d9f3123878593f4fae19.
O protótipo particiona o estado compartilhado sem perder campos: cabeçalho, ordem, cenas individuais. Calcula gravações/exclusões incrementais e ensaia leitura/escrita IndexedDB com chaves temporárias e limpeza. Não troca a persistência oficial.
## Verificação
npm run test:escala — casos sintéticos, não benchmarks de navegador.
npm run test:homologacao-seis — teste de servidor existente.
No Perfil, Testar armazenamento de 100 cenas executa o ensaio local real sem tocar nas campanhas.
## Antes de ativar
Adaptar todos os consumidores síncronos das duas mesas, estabelecer controle de revisão/conflitos entre abas, migração atômica e restauração antiga/nova, remoção de dados e cenários 3D, validar com backup isolado e seis jogadores. Não promover automaticamente esta branch.
## RAM
Catálogo pagina em 24 itens, preservando busca e filtros. Restam medição de heap/texturas, descarte de recursos 3D e carregamento seletivo de skins.
