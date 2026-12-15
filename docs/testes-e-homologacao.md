# Testes e homologação

## Estratégia de qualidade

O Portal do Mestre utiliza uma combinação de testes automatizados e homologação manual para avaliar a funcionalidade, a estabilidade e a experiência de utilização da plataforma.

O desenvolvimento ocorre de maneira incremental, com verificações realizadas durante a evolução das funcionalidades.

## Testes automatizados

O projeto possui scripts de testes para diferentes áreas:

- Comunicação multiplayer.
- Sincronização de sessões.
- Reconexão de participantes.
- Controle de visibilidade individual.
- Regras do sistema Ímpeto RPG.
- Bibliotecas de personagens e tokens.
- Miniaturas tridimensionais.
- Persistência e recuperação de dados.
- Importação e exportação de backups.
- Hospedagem e Auxiliar do Mestre.

## Executando os testes

Os comandos estão definidos no package.json.

| Comando | Finalidade |
| --- | --- |
| `npm run build` | Verificação TypeScript e compilação |
| `npm run lint` | Análise estática do código |
| `npm run test:multiplayer` | Testes do servidor multiplayer |
| `npm run test:estabilidade` | Verificações de estabilidade |
| `npm run test:homologacao-seis` | Simulação com seis convidados |
| `npm run test:impeto` | Regras do sistema Ímpeto |
| `npm run test:miniaturas-3d` | Miniaturas tridimensionais |
| `npm run test:backup` | Importação e recuperação de backups |
| `npm run test:vercel` | Configuração de publicação |
| `npm run test:auxiliar-mestre` | Ferramenta de hospedagem |

## Testes de multiplayer

A suíte de homologação com seis convidados contempla cenários como:

- Conexões simultâneas.
- Distribuição de 48 revisões do estado da mesa.
- Solicitações de movimentação.
- Comunicação por chat.
- Atualização da iniciativa e dos turnos.
- Reconexão sem duplicação de participantes.
- Isolamento da visibilidade individual.
- Persistência e recuperação de sessões.

Esses cenários permitem verificar o comportamento do servidor diante de múltiplos participantes e atualizações consecutivas.

## Homologação manual

A homologação manual é realizada no navegador, utilizando as perspectivas do mestre e dos jogadores.

São avaliados aspectos como:

- Criação e gerenciamento de campanhas.
- Entrada de convidados por link.
- Navegação entre mesas 2D e 3D.
- Movimentação de personagens.
- Iluminação e neblina de guerra.
- Fichas, habilidades e inventários.
- Combate e ordem de iniciativa.
- Chat e ferramentas de sessão.
- Responsividade das interfaces.
- Estabilidade durante sessões prolongadas.

## Ciclo de validação

```mermaid
flowchart TD
    A[Implementação] --> B[Testes automatizados]
    B --> C[Homologação manual]
    C --> D{Resultado satisfatório?}
    D -->|Não| E[Registro do problema]
    E --> F[Correção]
    F --> B
    D -->|Sim| G[Aprovação da funcionalidade]
    G --> H[Próxima etapa]
```

## Registro de problemas

Durante o desenvolvimento, foram identificados problemas relacionados à sincronização de movimento, consistência visual, posicionamento de elementos da interface e visibilidade individual.

Esses problemas orientaram novas implementações e ciclos de validação.

## Limitações

A existência de testes automatizados não garante a ausência de falhas.

A homologação permanece contínua, especialmente em relação à reconexão, sessões prolongadas, diferentes dispositivos e condições de rede.

Os resultados devem ser associados à versão efetivamente testada.

## Referências

- [Configuração dos testes](../package.json)
- [Teste de homologação com seis convidados](../scripts/multiplayer-homologacao-seis-v29-15-28.test.mjs)
- [Arquitetura multiplayer](multiplayer.md)
- [Processo de desenvolvimento](processo-de-desenvolvimento.md)

## Sessão real — Os Nove Círculos do Inferno, Sessão I

Relato do mestre em 14/12/2026: sete jogadores e um mestre, aproximadamente seis horas de partida. Estabilidade geral e modelos 3D aprovados no uso real; nenhuma falha adicional relatada. A observação de interface foi a ausência das setas de subir/descer nos menus dos convidados. A necessidade de aumentar a taxa de acerto dos inimigos é um ajuste de balanceamento, não uma falha do motor de dados. Versão exata do deploy durante a sessão não informada. O registro não substitui os testes automatizados.
