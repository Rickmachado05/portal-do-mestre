# Arquitetura do Portal do Mestre

## Visão geral

O Portal do Mestre é uma plataforma web de gerenciamento de campanhas e sessões de RPG, desenvolvida com uma arquitetura que combina uma aplicação frontend publicada na Vercel com um servidor multiplayer hospedado no computador do mestre.

A proposta é permitir sessões online sem depender de um servidor multiplayer central dedicado.

## Tecnologias utilizadas

| Tecnologia | Responsabilidade |
| --- | --- |
| React | Interface e componentes |
| TypeScript | Tipagem e lógica da aplicação |
| Vite | Desenvolvimento e compilação |
| Three.js | Renderização tridimensional |
| Cannon-es | Simulação física |
| Node.js | Servidor multiplayer e automações |
| WebSocket | Comunicação em tempo real |
| IndexedDB | Persistência de dados no navegador |
| localStorage | Armazenamento local complementar |
| jsPDF | Geração de documentos PDF |
| fflate | Compressão de dados |
| Cloudflare Tunnel | Acesso remoto ao servidor local |
| Vercel | Publicação do frontend |

## Arquitetura geral

```mermaid
flowchart TD
    V[Vercel] --> M[Navegador do mestre]
    V --> J[Navegador do jogador]

    M --> UI[Interface React e TypeScript]
    UI --> D2[Mesa 2D]
    UI --> D3[Mesa 3D - Three.js]
    UI --> B[Bibliotecas e campanhas]
    B --> DB[(IndexedDB / localStorage)]

    M --> A[Auxiliar do Mestre]
    A --> S[Servidor Node.js]
    A --> T[Cloudflare Tunnel]
    J <-->|Comunicação remota| T
    T <--> S
    M <-->|Dados da sessão| S
```

## Divisão de responsabilidades

### Frontend

Responsável pela interface, gerenciamento de campanhas, edição de personagens, visualização de mapas, fichas, inventários e ferramentas de sessão.

### Renderização 2D e 3D

A plataforma oferece diferentes representações da mesa virtual, permitindo ao mestre e aos jogadores utilizar perspectivas adequadas à experiência de jogo.

### Servidor multiplayer

Responsável pela comunicação entre os participantes e pela distribuição dos dados da sessão.

O servidor é executado no computador do mestre, enquanto os jogadores acessam a sessão pelo navegador.

### Auxiliar do Mestre

Ferramenta para Windows responsável por auxiliar a inicialização do servidor local e do túnel de comunicação.

### Persistência de dados

As campanhas e bibliotecas são armazenadas localmente no navegador do mestre.

O sistema disponibiliza mecanismos de backup e importação para preservar e transportar os dados.

## Decisões arquiteturais

- Reduzir a dependência de infraestrutura centralizada.
- Permitir acesso dos jogadores por convite, sem cadastro obrigatório.
- Preservar os dados das campanhas sob controle do mestre.
- Oferecer ferramentas de gerenciamento e visualização em uma única plataforma.
- Separar a publicação do frontend da execução do servidor multiplayer.

## Limitações e evolução

A hospedagem depende da disponibilidade do computador e da conexão do mestre.

O projeto continua em desenvolvimento, com atenção especial à sincronização multiplayer, estabilidade, desempenho, permissões e consistência entre as visualizações 2D e 3D.

## Documentação complementar

- [README principal](../README.md)
- [Guia de hospedagem](../GUIA_HOSPEDAGEM_PUBLICA_WINDOWS.md)
