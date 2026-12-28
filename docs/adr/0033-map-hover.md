# 0033 — Resultado ao passar o mouse nos mapas

- Status: aceita
- Data: 2026-12-28

## Contexto

Para ver o resultado de um lugar era preciso clicar nele. Pedido: percorrer o mapa com o mouse e ver cada resultado na hora. O desenho original não tinha hover.

## Decisão

- `components/MapHover.tsx` envolve qualquer mapa cujas formas tenham `data-place` e mostra um cartão ao lado do ponteiro com percentuais, votos, vantagem e abstenção.
- Os eventos ficam no contêiner. O cartão se move por `ref`, e o estado só muda quando muda o lugar: os 853 municípios de Minas não são redesenhados.
- O contorno é uma forma única, por cima das demais.
- **Toque não muda:** um toque continua abrindo o lugar. Nada depende do hover.
- O foco por teclado também mostra o cartão, e `Esc` ou a rolagem o fecham. Ele é `aria-hidden`, porque os rótulos das formas e as listas trazem o resultado.

## Consequências

- Mapas do Brasil, de estado, do exterior e dos outros cargos usam a mesma peça.
