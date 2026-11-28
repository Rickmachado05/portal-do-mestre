# Processo de desenvolvimento

## Origem do projeto

O Portal do Mestre nasceu da experiência de desenvolver um criador de fichas para a campanha Hexatombe: Avatar.

A proposta evoluiu gradualmente para uma plataforma independente, reunindo ferramentas de gerenciamento de campanhas, mesas virtuais 2D e 3D e comunicação multiplayer.

## Desenvolvimento assistido por inteligência artificial

O projeto foi desenvolvido utilizando o ChatGPT como ferramenta de assistência à programação (AI-assisted development).

Minha atuação como desenvolvedor envolveu:

- Levantamento e definição de requisitos.
- Planejamento das funcionalidades.
- Discussão de soluções arquiteturais.
- Análise da lógica do código gerado.
- Avaliação de aspectos de segurança.
- Testes funcionais e identificação de problemas.
- Definição de correções e melhorias.
- Validação das versões desenvolvidas.

A inteligência artificial auxiliou na implementação, análise, depuração e documentação do código, enquanto as decisões sobre os requisitos e a aprovação das funcionalidades permaneceram sob minha responsabilidade.

## Metodologia de desenvolvimento

O projeto foi conduzido de maneira incremental, com ciclos de implementação, testes e refinamento.

```mermaid
flowchart TD
    A[Identificação de uma necessidade] --> B[Definição dos requisitos]
    B --> C[Planejamento da solução]
    C --> D[Implementação assistida por IA]
    D --> E[Revisão técnica]
    E --> F[Testes funcionais]
    F --> G{Resultado satisfatório?}
    G -->|Não| H[Identificação de problemas]
    H --> C
    G -->|Sim| I[Aprovação da versão]
    I --> J[Próxima funcionalidade]
    J --> A
```

## Exemplos de decisões durante o desenvolvimento

### Controle de trocas de inventário

Durante os testes, identifiquei a necessidade de impedir que jogadores concluíssem transferências de itens sem autorização do mestre.

Foi definido um fluxo de solicitações pendentes, permitindo que o mestre aprove ou recuse a transferência antes da atualização dos inventários.

### Consistência entre mestre e jogador

A utilização de diferentes perspectivas revelou divergências na iluminação, movimentação e visibilidade das mesas.

A partir desses testes, foram propostas correções para aproximar o comportamento das interfaces e reduzir inconsistências entre os participantes.

### Hospedagem multiplayer

A necessidade de disponibilizar sessões online sem depender de um servidor central dedicado motivou a adoção de hospedagem local com Cloudflare Tunnel.

A solução foi refinada para facilitar a inicialização das sessões por meio do Auxiliar do Mestre.

## Validação e qualidade

O desenvolvimento combina verificações automatizadas e testes manuais no navegador.

Os testes manuais permitem avaliar aspectos que exigem interação real, como experiência de utilização, comportamento das interfaces e comunicação entre mestre e convidados.

O projeto permanece em evolução e possui limitações que devem ser consideradas durante sua utilização.

## Transparência e responsabilidade

O uso de inteligência artificial faz parte do processo de desenvolvimento deste projeto.

A documentação busca apresentar de forma transparente tanto a assistência recebida quanto minha contribuição na concepção, planejamento, revisão técnica, testes e evolução da plataforma.

## Autor

Henrique Machado Souza

Desenvolvedor Full Stack com ênfase em Back-end.
