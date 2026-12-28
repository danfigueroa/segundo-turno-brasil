# 0032 — Eleições encerradas saem do arquivo, não do TSE

- Status: aceita
- Data: 2026-12-28
- Complementa: ADR 0002, 0013 e 0014

## Contexto

Depois da eleição, `/api/cities` passou a responder `503` em SP e MG: são centenas de arquivos do TSE por estado, e o TSE limita o ritmo (HTTP 429 ao reproduzir localmente). O resultado encerrado não muda mais, então essa dependência não traz nada. Além disso, mostrar governadores, deputados, prefeitos e vereadores pelos arquivos da apuração exigiria milhares de requisições: os de prefeito e vereador são um por cidade.

## Decisão

- `pnpm --filter @stb/api archive:build <pasta>` monta o arquivo a partir dos **dados abertos do TSE** e de alguns arquivos de resultado. Ele roda à mão, e o resultado é versionado.
- **Presidente (6257 e 6258):** `apps/api/src/adapters/archive/data`, empacotado nas funções. `container.ts` usa o arquivo quando o código da eleição está nele e o TSE nos demais casos. Os dois turnos ficam 1h em cache, e o histórico deixa de ser gravado. URLs e contrato não mudam.
- **Demais cargos:** arquivos estáticos em `apps/web/public/data/<ano>/<cargo>/{br,<uf>}.json`, servidos pelo CDN sem função, com linhas em tuplas (`packages/contracts/src/elections.ts`).
- **Conferência:** o script falha se os votos de alguma disputa não somarem o total de válidos. Quando os dados abertos omitem candidatos, a disputa inteira (candidatos, partidos e comparecimento) vem do arquivo de resultado da cidade.

## Consequências

- SP e MG voltam a abrir, e a página não depende mais do TSE no ar.
- O repositório ganha cerca de 13 MB de JSON; cada visita baixa só o estado aberto.
- Decisões judiciais posteriores só entram ao rodar o script de novo.
- Em 42 cidades os dados não apontam prefeito eleito. A tela diz isso e nunca promove o segundo colocado.
- Vereadores não eleitos e votos individuais de deputados por cidade ficam de fora, para manter os arquivos pequenos.
- 2028 ao vivo precisa de outra coleta: um arquivo por cidade não cabe no modelo atual.
