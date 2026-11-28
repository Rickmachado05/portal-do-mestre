# Arquitetura Multiplayer

## Objetivo

O multiplayer do Portal do Mestre foi desenvolvido para permitir sessões de RPG online com hospedagem no computador do mestre, reduzindo a dependência de servidores centralizados e dispensando a instalação de programas pelos jogadores.

## Comunicação entre clientes e servidor

O servidor foi desenvolvido em Node.js, utilizando recursos nativos da plataforma.

| Protocolo | Responsabilidade |
| --- | --- |
| HTTP | Recebimento de ações e requisições autenticadas |
| SSE (Server-Sent Events) | Distribuição de eventos da sessão |
| WebSocket | Canal de saída para distribuição de eventos em tempo real |
| HTTPS | Comunicação externa por meio do Cloudflare Tunnel |

O WebSocket foi implementado sem bibliotecas externas. As ações de jogo continuam sendo enviadas por requisições HTTP autenticadas.

## Fluxo de comunicação

```mermaid
sequenceDiagram
    participant M as Mestre
    participant S as Servidor local
    participant J as Jogador

    M->>S: Criar sessão
    S-->>M: Dados de acesso
    M->>J: Compartilhar convite
    J->>S: Entrar na sessão
    S-->>J: Identidade e autorização
    J->>S: Enviar ação autenticada
    S->>S: Validar dados e permissões
    S-->>M: Distribuir eventos autorizados
    S-->>J: Distribuir eventos autorizados
```

## Segurança e controle de acesso

A implementação contempla:

- Identificação do mestre e dos convidados.
- Geração de tokens utilizando recursos criptográficos do Node.js.
- Validação das origens autorizadas.
- Validação e normalização dos dados recebidos.
- Limites de requisições, mídias e filas de eventos.
- Filtragem de informações privadas da campanha.
- Separação entre dados públicos e dados exclusivos do mestre.

Esses mecanismos representam medidas de proteção implementadas no projeto, não uma certificação de segurança.

## Sincronização e visibilidade

O servidor distribui projeções autorizadas do estado da mesa, evitando compartilhar integralmente os dados privados da campanha.

A comunicação contempla recursos como:

- Presença dos participantes.
- Movimentação de personagens.
- Atualização da mesa.
- Chat e rolagens.
- Fichas e inventários.
- Informações compartilhadas do diário.

## Persistência e recuperação

O servidor possui um mecanismo de persistência local de sessões, com gravação atômica de arquivos e recuperação de dados após reinicializações.

Conexões e operações transitórias não são restauradas automaticamente. O mestre pode republicar a cena após reconectar.

## Hospedagem

A aplicação frontend é publicada na Vercel.

O servidor multiplayer é executado no computador do mestre, enquanto o Cloudflare Tunnel permite o acesso remoto dos convidados sem exigir o redirecionamento manual de portas do roteador.

## Testes

O projeto possui testes automatizados para comunicação, sincronização, estabilidade e sessões com seis convidados simultâneos.

Os testes podem ser executados com:

```bash
npm run test:multiplayer
npm run test:estabilidade
npm run test:homologacao-seis
```

A existência dos testes automatizados não substitui a homologação em sessões reais.

## Limitações

- Dependência da conexão e disponibilidade do computador do mestre.
- Limitações do serviço de túnel utilizado.
- Necessidade de testes contínuos de estabilidade e reconexão.
- Necessidade de validação das interfaces em diferentes dispositivos.

## Arquivos de referência

- [Servidor multiplayer](../scripts/multiplayer-server.mjs)
- [Implementação WebSocket](../scripts/multiplayer-websocket.mjs)
- [Persistência de sessões](../scripts/multiplayer-persistencia.mjs)
- [Inicialização com Cloudflare](../scripts/iniciar-cloudflare.mjs)
- [Arquitetura geral](arquitetura.md)
