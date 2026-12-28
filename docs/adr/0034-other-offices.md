# 0034 — Páginas para os outros cargos

- Status: aceita (visual aprovado e levado à página presidencial na ADR 0035)
- Data: 2026-12-28
- Depende de: ADR 0032 e 0033

## Contexto

O site deve cobrir todas as eleições, com prefeitos e vereadores em 2028. Mostrar já as eleições encerradas dá uso ao site e permite testar as telas. A página presidencial é feita para dois finalistas e não serve para dezenas de partidos.

## Decisão

- **Endereços:** `#/<ano>/<cargo>[/<uf>[/<ibge>]]`. Os endereços presidenciais não mudam. Um endereço inexistente cai no lugar mais amplo.
- **`Site.tsx`** escolhe a página, e `features/elections` é um chunk sob demanda. `ElectionNav` troca de cargo mantendo o lugar: links no desktop e seletor nativo no celular.
- **Mapa por partido:** cor fixa por partido para onze deles e cinza para os demais. Onze cores não são todas distinguíveis para daltônicos, então a cor nunca fica sozinha: há sigla no mapa, nome no hover e na lista, e a legenda destaca um partido por vez. Estado com senadores de dois partidos tem as duas cores.
- **Quem venceu:** só quem o TSE dá como eleito. Numa cidade, a eleição estadual mostra o mais votado ali.
- **Proporcionais:** cadeiras por partido, desenhadas em semicírculo quando formam uma casa, e a lista de eleitos.
- As telas foram feitas direto no código, como piloto, e ainda faltam no Claude Design.
- Os algarismos deixam de ser tabulares no site: na Schibsted Grotesk eles alargam também vírgulas e pontos.

## Consequências

- Fixar lugar e incorporar continuam só na página presidencial; compartilhar chegou a todos os cargos na ADR 0036.
- O nome "Segundo Turno" já não descreve o site inteiro; a troca está em aberto.
