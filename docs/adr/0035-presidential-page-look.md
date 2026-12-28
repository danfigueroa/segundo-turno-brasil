# 0035 — Página presidencial com o visual dos outros cargos

- Status: aceita
- Data: 2026-12-28
- Depende de: ADR 0034

## Contexto

As páginas dos outros cargos serviram de piloto de um novo visual, aprovado em 28/12/2026. A página presidencial continuava com o desenho anterior: "Brasil" aparecia duas vezes no card, os rótulos tinham 10 a 11px, as três colunas de números quebravam no celular, e o texto falava em apuração em tempo real com tudo apurado.

## Decisão

- **Card de resultado:** o lugar é o título, com uma linha secundária (eleição, turno e % apurado). As migalhas mostram só os lugares acima dele. "Venceu" fica em verde; "Lidera" e "Mais votado", em cinza, porque ninguém vence um estado numa eleição nacional.
- **Números-chave:** duas colunas no celular e três no desktop, com rótulos de 13px.
- **Apuração encerrada:** com 100% apurado, os mapas dizem "Os mais votados em cada…" em vez de "Quem lidera", e o cabeçalho deixa de prometer tempo real. No celular o selo final some, porque o card já diz "100% apurado". Durante a apuração nada disso muda.
- **Lista de estados:** do maior para o menor eleitorado, como as cidades e os outros cargos, com os votos ao lado do percentual.
- **Desktop:** cada card tem a própria altura, o mapa acompanha a rolagem quando o card de resultado é mais longo, e as comparações ficam empilhadas ao lado do saldo por estado.
- **Animação:** o mapa ganha as cores estado a estado ao abrir (`@starting-style`; navegadores sem suporte mostram o mapa pronto).

## Consequências

- O código está à frente do Claude Design, que precisa receber estas telas.
- As imagens do README e o visual das imagens compartilhadas ainda são os anteriores.
