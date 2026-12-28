# 0036 — Compartilhar todos os cargos, com o visual novo

- Status: aceita
- Data: 2026-12-28
- Depende de: ADR 0023, 0029, 0034 e 0035

## Contexto

Só a página presidencial gerava imagem e vídeo, e o desenho era o anterior: a linha de cima batia no losango da bandeira, dizia "lidera" com tudo apurado, mostrava um estado no mapa do Brasil e cobria uma cidade pequena com o próprio contorno. O diálogo e o vídeo dependiam dos dois finalistas, o que não serve para uma lista de partidos.

## Decisão

- **`SharePicture`** (`share/picture.ts`): o diálogo e o vídeo recebem só um desenho (`draw`, com o andamento da animação), os textos e o nome do arquivo. Cada página monta o seu; o diálogo não conhece cargos.
- **Moldura comum** (`share/frame.ts`): faixa verde, título com o lugar, card branco, mapa e rodapé, para que toda imagem seja reconhecida como do site.
- **Presidente:** fotos dos finalistas, selo "Venceu", "Mais votado" ou "Lidera", abstenção no 2º turno e "venceu em" quando não há mais o que apurar. Um estado aparece no próprio mapa municipal.
- **Outros cargos:** até quatro linhas, por candidato ou por partido, sempre com percentual e votos; mapa por partido com o título e a contagem dos quatro partidos com mais lugares.
- Votos anulados aparecem sem percentual, e só quem o TSE dá como eleito recebe "Venceu".
- **Texto para WhatsApp** também em todos os cargos. O código para incorporar continua só na página presidencial.

## Consequências

- As imagens também precisam ser levadas ao Claude Design.
- O turno escolhido numa página de outro cargo aparece na imagem, mas não na URL: o link abre no turno que decidiu.
- As capturas da apuração ao vivo no README ainda mostram o visual anterior, porque a apuração terminou.
