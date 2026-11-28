# Portal do Mestre

**Plataforma web de gerenciamento de campanhas e mesas virtuais de RPG em 2D e 3D, com multiplayer hospedado no computador do mestre.**

O projeto reúne ferramentas de preparação de campanhas, criação de personagens, combate, organização de recursos e comunicação entre participantes. Sua arquitetura separa a publicação do frontend da execução do servidor de sessão, permitindo que convidados participem pelo navegador, sem instalação ou cadastro obrigatório.

**Status:** em desenvolvimento e homologação contínua · Versão de referência v29.15.30.26 · Licença MIT para o código próprio

[**Acessar a plataforma**](https://portal-do-mestre.vercel.app/) · [Como hospedar](https://portal-do-mestre.vercel.app/como-hospedar.html) · [Documentação técnica](#documentação-técnica)

## Sobre o projeto

A ideia do Portal do Mestre surgiu durante o desenvolvimento do criador de fichas da campanha [Hexatombe: Avatar](https://github.com/Rickmachado05/hexatombe-avatar). A necessidade de organizar personagens e conduzir sessões de RPG motivou a evolução da proposta para uma plataforma independente, com mesas virtuais, bibliotecas de recursos e comunicação multiplayer.

Atualmente, os dois aplicativos são projetos separados, sem integração entre si.

Um dos principais objetivos arquiteturais do Portal é permitir que cada mestre hospede suas sessões sem depender de um servidor multiplayer central dedicado e mantenha os dados da campanha sob seu controle.

## Funcionalidades

| Recurso | Descrição |
| --- | --- |
| Campanhas | Criação, organização e gerenciamento de campanhas e personagens |
| Mesa virtual 2D | Mapas, tokens, paredes, portas, iluminação e neblina de guerra |
| Mesa virtual 3D | Visualização tridimensional, modelos, miniaturas e diferentes perspectivas de câmera |
| Combate | Iniciativa, turnos, HUD de combate e gerenciamento de habilidades |
| Fichas | Criação e edição de personagens, incluindo ferramentas do sistema Ímpeto RPG |
| Inventário | Gerenciamento de itens e solicitações de troca com autorização do mestre |
| Bibliotecas | Organização de personagens, tokens e recursos de campanha |
| Dados e comunicação | Rolagens de dados, chat, diário e música |
| Multiplayer | Sessões hospedadas pelo mestre, com acesso de convidados por link |
| Persistência | Armazenamento local de campanhas e bibliotecas, com importação e exportação de backups |

As funcionalidades estão sujeitas a refinamentos e testes contínuos, principalmente nas perspectivas 2D/3D e na sincronização multiplayer.

## Demonstração da plataforma

| Painel principal | Mesa virtual 2D |
| :---: | :---: |
| ![Painel principal](docs/screenshots/dashboard.png) | ![Mesa 2D](docs/screenshots/mesa-2d.png) |
| Gerenciamento de campanhas e ferramentas | Mapas, tokens, iluminação e fichas |

| Mesa virtual 3D | Combate imersivo |
| :---: | :---: |
| ![Mesa 3D](docs/screenshots/mesa-3d.png) | ![Combate](docs/screenshots/combate.png) |
| Visualização tridimensional e câmeras | HUD de combate e seleção de habilidades |

| Criador de fichas Ímpeto RPG | Multiplayer |
| :---: | :---: |
| ![Criador de fichas](docs/screenshots/criador-de-fichas.png) | ![Multiplayer](docs/screenshots/multiplayer.png) |
| Construção personalizada de personagens | Perspectivas simultâneas do mestre e do jogador |

## Arquitetura

A plataforma combina uma aplicação React/TypeScript publicada na Vercel com um servidor Node.js executado no computador do mestre. O Auxiliar do Mestre, disponível para Windows, facilita a inicialização do servidor e do Cloudflare Tunnel.

```mermaid
flowchart TD
    V["Vercel — frontend estático"] --> M["Navegador do mestre"]
    V --> J["Navegador do jogador"]
    subgraph PC["Computador do mestre"]
        M --> UI["Interface React / TypeScript"]
        UI --> D2["Mesa 2D"]
        UI --> D3["Mesa 3D"]
        UI --> DB[("IndexedDB / localStorage")]
        M --> A["Auxiliar do Mestre"]
        A --> S["Servidor multiplayer Node.js"]
        A --> T["Cloudflare Tunnel"]
        M <-->|Dados da sessão| S
        T <--> S
    end
    J <-->|Comunicação remota| T
```

**A Vercel hospeda o frontend, não o servidor multiplayer persistente.** O servidor de sessão depende do computador e da conexão do mestre. O túnel permite o acesso remoto dos convidados sem redirecionamento manual de portas do roteador.

Consulte a [arquitetura detalhada](docs/arquitetura.md).

### Comunicação multiplayer

| Protocolo | Responsabilidade |
| --- | --- |
| HTTP | Recebimento de ações e requisições autenticadas |
| SSE | Distribuição de eventos da sessão |
| WebSocket | Canal de saída para eventos em tempo real |
| HTTPS | Comunicação externa por meio do Cloudflare Tunnel |

O servidor utiliza recursos nativos do Node.js, incluindo uma implementação WebSocket sem bibliotecas externas. As ações de jogo continuam sendo enviadas por requisições HTTP autenticadas.

```mermaid
sequenceDiagram
    participant M as Mestre
    participant S as Servidor multiplayer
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

O servidor distribui projeções autorizadas do estado da mesa, preservando a separação entre informações privadas do mestre e dados compartilhados com os jogadores. A persistência local de sessões utiliza gravação atômica de arquivos; conexões e operações transitórias não são restauradas automaticamente. O mestre pode republicar a cena após reconectar.

Mais detalhes em [Arquitetura multiplayer](docs/multiplayer.md).

## Tecnologias

| Tecnologia | Responsabilidade |
| --- | --- |
| React | Interface e componentes |
| TypeScript | Tipagem, modelagem de dados e lógica da aplicação |
| Vite | Desenvolvimento e compilação |
| Three.js | Renderização tridimensional |
| Cannon-es | Simulação física |
| Node.js | Servidor multiplayer e automações |
| HTTP, SSE e WebSocket | Comunicação entre participantes |
| IndexedDB e localStorage | Persistência de dados no navegador |
| jsPDF | Geração de documentos PDF |
| fflate | Compressão de dados |
| Cloudflare Tunnel | Acesso remoto ao servidor local |
| Vercel | Publicação do frontend |
| Oxlint | Análise estática do código |

## Processo de desenvolvimento

Desenvolvi o Portal do Mestre utilizando o ChatGPT como ferramenta de assistência à programação (*AI-assisted development*).

Minha atuação envolveu a definição dos requisitos, o planejamento das funcionalidades, a discussão de soluções arquiteturais, a análise da lógica do código gerado, a avaliação de aspectos de segurança, os testes nas perspectivas do mestre e do jogador e a definição de correções. A IA auxiliou na implementação, depuração, revisão e documentação; as decisões e a aprovação das alterações permaneceram sob minha responsabilidade.

O desenvolvimento foi conduzido de maneira incremental, com ciclos de implementação, revisão, testes e refinamento.

### Exemplos de decisões técnicas

| Desafio | Decisão |
| --- | --- |
| Trocas de inventário sem autorização | Durante os testes, identifiquei que jogadores conseguiam concluir uma troca antes da decisão do mestre. Defini um fluxo de solicitação pendente, com aprovação ou recusa antes de atualizar os inventários. |
| Divergências entre mestre e jogador | Testes nas duas perspectivas revelaram diferenças na iluminação, movimentação e visibilidade. Os resultados orientaram correções e novos ciclos de validação. |
| Dependência de infraestrutura central | A hospedagem local com Cloudflare Tunnel foi adotada para disponibilizar sessões remotas sem um servidor multiplayer central dedicado. |
| Facilidade de hospedagem | A criação do Auxiliar do Mestre simplificou a inicialização do servidor e do túnel para usuários Windows. |

Veja o [processo de desenvolvimento completo](docs/processo-de-desenvolvimento.md).

## Como jogar ou mestrar

### Jogadores

Abra o link de convite enviado pelo mestre. Não é necessário instalar o Auxiliar do Mestre nem criar uma conta.

### Mestres

1. Acesse o [Portal do Mestre](https://portal-do-mestre.vercel.app/) e organize sua campanha.
2. Para hospedar sessões multiplayer pela internet, instale o Auxiliar do Mestre no Windows seguindo o tutorial.
3. Inicie a sessão pelo menu Multiplayer.
4. Compartilhe o link de convite apenas com os participantes autorizados.
5. Mantenha o computador e a conexão disponíveis durante a sessão e encerre a hospedagem ao terminar.

- [**Baixar o Auxiliar do Mestre (.zip)**](https://portal-do-mestre.vercel.app/downloads/auxiliar-do-mestre-windows.zip)
- [Tutorial de hospedagem no site](https://portal-do-mestre.vercel.app/como-hospedar.html)
- [Guia de instalação para outros mestres](GUIA_HOSPEDAGEM_PUBLICA_WINDOWS.md)

O kit compacto inclui os scripts de hospedagem, sem o frontend React completo. **Node.js LTS 22+ compatível com as dependências e cloudflared são dependências separadas**, obtidas das fontes oficiais. O instalador funciona somente no Windows; os jogadores não o utilizam.

O Quick Tunnel possui limitações e requer acesso à internet. Faça backups das campanhas antes de alterações importantes.

## Como executar localmente

Pré-requisitos: Node.js compatível com as dependências do projeto e npm.

```bash
git clone https://github.com/Rickmachado05/portal-do-mestre.git
cd portal-do-mestre
npm install
npm run dev
```

Abra o endereço local apresentado pelo Vite.

| Comando | Finalidade |
| --- | --- |
| `npm run dev` | Iniciar o frontend |
| `npm run dev:multiplayer` | Ambiente de desenvolvimento multiplayer |
| `npm run server:multiplayer` | Executar o servidor de sessão |
| `npm run lint` | Executar análise estática |
| `npm run build` | Verificar TypeScript e gerar o frontend de produção |
| `npm run preview` | Visualizar a versão compilada |
| `npm run cloudflare:start` | Iniciar o fluxo de hospedagem por túnel |

Não execute dois servidores multiplayer na porta 8787 ao mesmo tempo. Para mestres que não possuem o código-fonte, utilize o kit compacto disponibilizado no site.

## Publicação e hospedagem

A configuração de publicação está em `vercel.json`:

| Configuração | Valor |
| --- | --- |
| Framework | Vite |
| Build Command | `npm run cloudflare:build` |
| Output Directory | `dist` |
| Root Directory | Diretório que contém `package.json` |

O comando `npm run cloudflare:build` utiliza `scripts/gerar-kit-publico.mjs` para produzir o kit de hospedagem a partir das fontes versionadas, sem incluir executáveis de terceiros, e compila o frontend. O arquivo é disponibilizado em `/downloads/auxiliar-do-mestre-windows.zip`.

O kit público autoriza o domínio oficial da Vercel. Instalações personalizadas devem configurar sua própria origem autorizada. Consulte o [guia de publicação](GUIA_v29_15_30_23_VERCEL_PUBLICACAO.md) para os detalhes.

A hospedagem anterior por túnel ou pelo auxiliar já instalado continua compatível segundo a versão de referência.

## Dados, segurança e privacidade

Campanhas e bibliotecas são armazenadas localmente no navegador, por meio de IndexedDB e localStorage. Não há sincronização automática em nuvem entre computadores. Ao migrar de um endereço local para o domínio da Vercel, é necessário importar um backup.

A implementação contempla mecanismos como:

- Identificação dos participantes e separação dos papéis de mestre e jogador.
- Geração de tokens de acesso com recursos criptográficos do Node.js.
- Validação de ações, permissões, origens autorizadas e dados recebidos no servidor.
- Limites de requisições, mídias e filas de eventos.
- Filtragem de informações privadas da campanha.
- Aprovação do mestre para transferências de itens.

As sessões podem gerar dados locais no computador do mestre; o instalador não envia campanhas ao GitHub. Guarde backups fora da pasta do código e não versione credenciais, dados de sessão ou arquivos privados.

Nunca envie ao GitHub: `.env*`, `.portal-multiplayer-sessoes/`, `.portal-vercel-origem.local`, `node_modules/`, `dist/`, backups, credenciais ou arquivos de sessão. Os arquivos `.gitignore` e `.vercelignore` ajudam a prevenir envios acidentais, mas não substituem a revisão antes de cada commit.

**Limitação:** o projeto não possui certificação de segurança nem auditoria independente. Os mecanismos descritos são medidas implementadas e sujeitos à revisão contínua.

Veja [Segurança e privacidade](docs/seguranca.md).

## Organização do código

| Caminho | Responsabilidade |
| --- | --- |
| `src/` | Interface React/TypeScript, componentes e lógica do Portal |
| `public/` | Imagens, ícones, dados e recursos estáticos |
| `scripts/multiplayer-server.mjs` | Servidor multiplayer |
| `scripts/multiplayer-websocket.mjs` | Implementação WebSocket |
| `scripts/multiplayer-persistencia.mjs` | Persistência local das sessões |
| `scripts/iniciar-cloudflare.mjs` | Inicialização da hospedagem por túnel |
| `scripts/auxiliar-mestre/` | Auxiliar Windows e ferramentas de hospedagem |
| `scripts/gerar-kit-publico.mjs` | Geração do kit público |
| `scripts/`, `tests/`, `_tests/`, `testes/` | Scripts, verificações e ferramentas de homologação |
| `docs/` | Documentação técnica e capturas da plataforma |
| `package*.json`, `*.config.*`, `vercel.json` | Dependências, compilação e publicação |

Os relatórios antigos de desenvolvimento foram separados deste repositório sem apagar seu histórico; o pacote de arquivo histórico é independente.

## Testes e homologação

A estratégia de qualidade combina verificações automatizadas com homologação manual nas perspectivas do mestre e dos jogadores.

| Comando | Área verificada |
| --- | --- |
| `npm run test:multiplayer` | Comunicação e comportamento do servidor |
| `npm run test:estabilidade` | Estabilidade e cenários multiplayer |
| `npm run test:homologacao-seis` | Simulação com seis convidados simultâneos |
| `npm run test:impeto` | Regras do sistema Ímpeto |
| `npm run test:miniaturas-3d` | Miniaturas e interface 3D |
| `npm run test:backup` | Importação e recuperação de backups |
| `npm run test:musica` | Música e distribuição de eventos |
| `npm run test:vercel` | Configuração de publicação |
| `npm run test:auxiliar-mestre` | Ferramenta de hospedagem |

A suíte de homologação com seis convidados inclui conexões simultâneas, atualizações do estado da mesa, movimentação, chat, iniciativa, reconexão e isolamento de visibilidade. A existência desses testes não substitui a homologação em sessões reais, nem significa que todos os cenários estão aprovados na versão atual.

### Prioridades de evolução

- Refinar a sincronização de movimento e o comportamento das interfaces do mestre e dos jogadores.
- Validar a consistência da iluminação, neblina de guerra e visibilidade individual em 2D e 3D.
- Ampliar a homologação de combate, reconexão e sessões prolongadas.
- Verificar a hospedagem e a experiência de convidados em diferentes dispositivos e condições de rede.
- Manter a revisão de segurança, desempenho e permissões.

Antes de considerar uma nova publicação homologada, é necessário verificar o domínio publicado e realizar sessões reais com mestre e convidados. Os resultados devem ser vinculados à versão efetivamente testada.

Consulte [Testes e homologação](docs/testes-e-homologacao.md).

## Documentação técnica

| Documento | Conteúdo |
| --- | --- |
| [Arquitetura do sistema](docs/arquitetura.md) | Estrutura, tecnologias, responsabilidades e decisões arquiteturais |
| [Arquitetura multiplayer](docs/multiplayer.md) | Protocolos, fluxo de comunicação, sincronização e persistência |
| [Processo de desenvolvimento](docs/processo-de-desenvolvimento.md) | Metodologia, autoria, uso de IA e decisões técnicas |
| [Segurança e privacidade](docs/seguranca.md) | Permissões, validações, proteção de dados e limitações |
| [Testes e homologação](docs/testes-e-homologacao.md) | Estratégia de qualidade, comandos e cenários de teste |

## Licença

O código próprio do Portal do Mestre é disponibilizado sob a [licença MIT](LICENSE), permitindo seu estudo, utilização, modificação e distribuição.

Dependências, imagens, marcas e demais materiais de terceiros permanecem sujeitos às suas respectivas licenças e direitos autorais.

## Autor

**Henrique Machado Souza**

Desenvolvedor Full Stack com ênfase em Back-end.

[GitHub](https://github.com/Rickmachado05) · [LinkedIn](https://www.linkedin.com/in/henrique-machado-782146297/) · Portfólio profissional (em breve)
