# Segurança e privacidade

## Princípios

O Portal do Mestre foi desenvolvido considerando a separação entre informações privadas das campanhas e dados compartilhados durante as sessões multiplayer.

As medidas de segurança fazem parte do processo de desenvolvimento e são revisadas conforme novas funcionalidades são implementadas.

## Autenticação e permissões

- Identificação individual dos participantes.
- Separação entre os papéis de mestre e jogador.
- Geração de tokens de acesso com recursos criptográficos do Node.js.
- Validação de ações e permissões no servidor.
- Controle de origens autorizadas.
- Aprovação do mestre para transferências de itens entre personagens.

## Proteção dos dados da campanha

As campanhas e bibliotecas são armazenadas localmente no navegador.

O multiplayer utiliza representações autorizadas dos dados da sessão, evitando transmitir integralmente as informações privadas do mestre.

A implementação contempla a filtragem de elementos ocultos, informações de personagens, anotações privadas e conteúdo não autorizado para compartilhamento.

## Validação de dados

O servidor utiliza mecanismos de proteção como:

- Validação e normalização dos dados recebidos.
- Limitação do tamanho das requisições.
- Restrições de tamanho para arquivos multimídia.
- Controle das filas de eventos.
- Validação dos caminhos de arquivos estáticos.
- Restrições aos formatos de arquivos disponibilizados.

## Publicação e versionamento

O projeto utiliza os arquivos .gitignore e .vercelignore para evitar o envio acidental de determinados arquivos privados.

Entre os arquivos e diretórios excluídos estão:

- Variáveis de ambiente.
- Credenciais e configurações locais.
- Estados persistidos das sessões.
- Dependências instaladas.
- Arquivos temporários.
- Backups e pacotes ZIP.

Essas configurações não substituem a revisão dos arquivos antes de cada commit.

## Responsabilidades do mestre

- Compartilhar convites apenas com participantes autorizados.
- Manter cópias de segurança das campanhas.
- Evitar publicar credenciais ou arquivos de sessões.
- Manter as dependências e ferramentas de hospedagem atualizadas.
- Encerrar a hospedagem quando não estiver utilizando a plataforma.

## Comunicação de vulnerabilidades

Caso seja identificado um possível problema de segurança, recomenda-se entrar em contato com o responsável pelo projeto antes de divulgar publicamente detalhes que possam comprometer usuários.

## Limitações

As medidas descritas representam mecanismos implementados no projeto.

O Portal do Mestre permanece em desenvolvimento e não possui certificação de segurança ou auditoria independente.

A revisão de segurança é um processo contínuo, especialmente em relação à comunicação multiplayer, permissões e exposição de serviços pela internet.

## Referências técnicas

- [Arquitetura geral](arquitetura.md)
- [Arquitetura multiplayer](multiplayer.md)
- [Servidor multiplayer](../scripts/multiplayer-server.mjs)
- [Servidor de arquivos estáticos](../scripts/multiplayer-static.mjs)
- [Configuração Git](../.gitignore)
- [Configuração Vercel](../.vercelignore)
