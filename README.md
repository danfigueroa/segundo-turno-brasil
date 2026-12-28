# Segundo Turno Brasil

Resultados das eleições brasileiras em mapas interativos: **presidente, governadores, senadores e deputados de 2026, prefeitos e vereadores de 2024**. O site nasceu para acompanhar **ao vivo** o 2º turno presidencial de 25/10/2026 e hoje mostra o resultado final no Brasil e em cada região, estado, cidade e país do exterior, com imagens prontas para postar nos Stories. Os dados são os oficiais do TSE.

**No ar em [eleicao.danielfigueroa.dev](https://eleicao.danielfigueroa.dev).**

![Apuração ao vivo do 2º turno: placar nacional e mapa do Brasil com cada estado na cor de quem lidera](docs/images/ao-vivo.png)

<sub>2º turno em modo de simulação (`DATA_SOURCE=simulation`), com 87% das seções apuradas: os números desta imagem e da análise da apuração não são reais. As demais imagens usam os resultados oficiais.</sub>

## O que dá para fazer no site

### Ver o placar de qualquer lugar do Brasil

Percentual e total de votos de cada finalista aparecem sempre, em qualquer abrangência. Logo abaixo vêm a diferença em pontos percentuais e em votos, as seções apuradas, os votos válidos, o comparecimento e os brancos e nulos. No 1º turno, o card lista também os demais candidatos.

O mapa pinta cada estado com a cor de quem lidera, mais forte quanto maior a vantagem (5 faixas, de menos de 2 a mais de 20 pontos). As cores seguem o candidato, foram escolhidas para quem tem daltonismo e sempre vêm acompanhadas de números e rótulos. O botão "Abstenção" troca o mapa para a abstenção em cada estado.

![Resultado final do 1º turno no Brasil: card com o placar e os números-chave, mapa dos estados e legenda das faixas de vantagem](docs/images/brasil-1turno.png)

### Descer até a sua cidade

Tocar num estado abre o resultado dele, e o mapa passa a mostrar **os municípios do estado**. A lista "Votação por cidade" tem busca e ordena por eleitorado, por vantagem ou pelas urnas que faltam apurar. Cada cidade tem seu próprio card (com as migalhas Brasil › Norte › Acre › Rio Branco) e um link próprio para compartilhar, como `/#/ac/1200401`.

![Acre selecionado: mapa dos 22 municípios na cor de quem lidera em cada um e lista de cidades com busca](docs/images/estado-municipios.png)

### Acompanhar o voto no exterior

Os votos de brasileiros no exterior já entram no total do Brasil e também podem ser vistos à parte, em "Outros países". Há um **mapa por país, um continente por vez**, com cada país na cor de quem lidera. Também há uma lista por país com busca e filtro por continente, e tocar num país abre o resultado completo dele.

![Outros países: mapa da Europa com cada país na cor de quem lidera, ao lado do card com o resultado no exterior](docs/images/exterior-mapa-paises.png)

### Entender a apuração

Durante a apuração, a seção de análise responde às perguntas mais comuns:

- **Ainda dá virada?** Mostra quanto dos votos que faltam apurar quem está atrás precisa conquistar.
- **Como a apuração evoluiu:** a curva de cada finalista, o ritmo em seções por minuto e a previsão de quando a apuração chega a 100%.
- **De onde vem a vantagem:** o saldo de votos estado a estado.
- **Do 1º para o 2º turno:** quanto cada finalista cresceu e onde o líder mudou.
- **Comparação com 2022:** como estava a apuração de 2022 no mesmo ponto e quais estados mudaram de líder.

![Análise da apuração: chance de virada, curva da apuração com ritmo e previsão, saldo por estado e comparação com o 1º turno](docs/images/analise-apuracao.png)

### Ver os outros cargos

- Governadores, senadores, deputados federais e estaduais de 2026, prefeitos e vereadores de 2024.
- Quem foi eleito, cadeiras por partido e votação em cada estado e cidade.
- No computador, passe o mouse em qualquer mapa para ver o resultado do lugar.

![Governadores de 2026: eleitos por partido e mapa dos estados na cor do partido de quem venceu](docs/images/outros-cargos.png)

### Usar no celular e compartilhar

O site foi feito primeiro para o celular: barra de abrangência fixa, alvos de toque de pelo menos 44px, e tocar num estado ou numa cidade leva direto ao resultado. O botão **Compartilhar** gera tudo no próprio aparelho, com o placar do momento:

- **imagem** nos formatos Stories (1080×1920) ou Feed (1080×1350), com o mapa colorido do lugar escolhido;
- **vídeo animado** de cerca de 6 segundos, em que os números sobem do zero e o mapa ganha cor aos poucos;
- **texto pronto para o WhatsApp**, com percentuais, votos, % apurado e o link do mesmo lugar;
- **código para incorporar** o placar ao vivo em blogs e portais (no computador);
- com o 2º turno decidido, a opção de compartilhar a vitória de quem venceu.

Imagem, vídeo e texto saem também para governadores, senadores, deputados, prefeitos e vereadores.

Imagem e vídeo vão pela folha de compartilhamento nativa (Instagram, WhatsApp…) ou podem ser baixados.

<table>
  <tr>
    <td align="center" width="33%"><img src="docs/images/celular-brasil.png" alt="Placar nacional no celular" /><br /><sub>Placar no celular</sub></td>
    <td align="center" width="33%"><img src="docs/images/celular-cidade.png" alt="Resultado de Rio Branco no celular" /><br /><sub>Resultado de uma cidade</sub></td>
    <td align="center" width="33%"><img src="docs/images/compartilhar-stories.png" alt="Imagem gerada para os Stories com o resultado da Bahia e o mapa das cidades" /><br /><sub>Imagem para os Stories</sub></td>
  </tr>
</table>

### Outros detalhes

- **Abas 2º turno e 1º turno:** o site abre no 2º turno, e o resultado do 1º fica a um toque.
- **Links compartilháveis:** o turno e a abrangência ficam na URL (`/#/sp`, `/#/regiao/ne`, `/#/exterior`, `/#/1turno/ba/2927408`).
- **Meu lugar:** "Fixar como minha cidade" (ou meu estado, meu país) cria um atalho com ★ na barra de abrangência, guardado só no navegador.
- **Placar no título da aba:** dá para acompanhar com o site aberto em segundo plano.
- **Em sete idiomas:** português, inglês, espanhol, francês, italiano, alemão e japonês, escolhidos pela bandeira no cabeçalho. O site abre no idioma do navegador, lembra a escolha, e as imagens, vídeos e links compartilhados saem no idioma escolhido (`/?lang=en#/sp`).
- **Confiável na noite da eleição:**
  - durante a apuração, o placar se atualiza sozinho a cada 60 segundos, e o navegador não baixa nada quando os dados não mudaram;
  - o CDN absorve o tráfego, e a API só consulta o TSE quando o cache expira;
  - uma aba aberta se recarrega sozinha se o site ganhar uma versão nova;
  - se o TSE oscilar, o site continua mostrando o último dado bom com o horário dele;
  - eleições encerradas ficam guardadas no projeto e não dependem do TSE.
- **Leve e acessível:** cerca de 121 KB de JS inicial (gzip), com orçamento verificado no CI. Os mapas carregam sob demanda, o mapa navega por teclado, há contraste AA e o site respeita `prefers-reduced-motion`.
- **Lighthouse no celular (28/12/2026):** 99 a 100 em desempenho e 100 em acessibilidade, boas práticas e SEO, medido em três páginas: presidente, governadores e prefeitos de Minas Gerais.

## Como funciona

```
Navegador (React)  ──polling ~60s──▶  CDN Vercel  ──cache expirado──▶  Função /api/* (TypeScript)  ──▶  TSE
```

- **API** (`apps/api`): funções da Vercel que leem os JSON públicos do TSE, validam com zod e respondem num contrato próprio. Não há banco de dados nem cron, e o cache do CDN define o ritmo das consultas. A eleição presidencial encerrada sai de um arquivo do projeto, sem consultar o TSE. Rotas:
  - `/api/results`: Brasil, exterior e as 27 UFs;
  - `/api/abroad`: exterior por país e por cidade;
  - `/api/cities`: municípios de uma UF, com busca incremental;
  - `/api/history`: curva da apuração.
- **Web** (`apps/web`): React + Vite.
  - Os outros cargos são arquivos JSON estáticos em `apps/web/public/data`, gerados dos dados abertos do TSE.
  - Os mapas são pré-projetados no build a partir das malhas do IBGE e do Natural Earth, então nada de d3 vai para o navegador.
  - A imagem de compartilhamento é desenhada em Canvas no próprio aparelho.
- **Contrato e domínio** (`packages/`): tipos e regras compartilhados entre back e front.

Detalhes em [docs/architecture.md](docs/architecture.md) e nas [ADRs](docs/adr/).

## Como rodar

Requisitos: Node 22 (`.nvmrc`) e pnpm 10 (`corepack enable` instala a versão de `packageManager`).

```bash
pnpm install
cp apps/api/.env.example apps/api/.env   # DATA_SOURCE=simulation por padrão
pnpm dev                                 # web em http://localhost:5173, API em :3001
```

### Fontes de dados (`DATA_SOURCE`)

| Valor        | Uso                                                                                                        |
| ------------ | ---------------------------------------------------------------------------------------------------------- |
| `simulation` | 2º turno simulado "ao vivo" a partir do 1º turno (só os 2 finalistas); 1º turno final.                     |
| `fixture`    | Resultado final do 1º turno de 2026, estático (offline).                                                   |
| `tse`        | Produção: TSE ao vivo; o 1º (6257) e o 2º turno (6258) de 2026, já encerrados, saem do arquivo do projeto. |

Todas as variáveis estão em [`apps/api/.env.example`](apps/api/.env.example).

### Histórico da apuração (Vercel Blob)

A curva e o ritmo da apuração do 2º turno (`GET /api/history`) ficam num arquivo do Vercel Blob quando há um Blob store conectado ao projeto. Sem ele, ou fora de `DATA_SOURCE=tse`, o histórico fica em memória, o que basta para `pnpm dev`. Detalhes no [ADR 0011](docs/adr/0011-count-history-in-vercel-blob.md).

## Scripts

| Comando                                        | O que faz                                                            |
| ---------------------------------------------- | -------------------------------------------------------------------- |
| `pnpm dev`                                     | API (tsx watch) + web (Vite) em paralelo                             |
| `pnpm test`                                    | Vitest em todos os pacotes                                           |
| `pnpm lint`                                    | ESLint                                                               |
| `pnpm format:check`                            | Prettier                                                             |
| `pnpm typecheck`                               | `tsc` em todos os pacotes                                            |
| `pnpm build`                                   | Build da web + `.vercel/output` (Build Output API da Vercel)         |
| `pnpm smoke`                                   | Executa as funções empacotadas (após o build)                        |
| `pnpm size`                                    | Confere o orçamento do JS inicial (após o build)                     |
| `pnpm --filter @stb/api archive:build <pasta>` | Regera as eleições encerradas (dados abertos do TSE)                 |
| `pnpm --filter @stb/web map:build`             | Regera o mapa pré-projetado a partir do IBGE                         |
| `pnpm --filter @stb/web map:world`             | Regera os mapas por continente do Exterior                           |
| `pnpm --filter @stb/web map:cities`            | Regera as malhas municipais (`--download` baixa do IBGE)             |
| `pnpm --filter @stb/web og:build`              | Regera a imagem de prévia de links (`public/og.png`)                 |
| `pnpm --filter @stb/web data:2022`             | Regera o 2º turno de 2022 usado na comparação (dados abertos do TSE) |

## Estrutura

```
apps/api           API (Vercel Functions): TSE → domínio → JSON cacheado no CDN
apps/web           React + Vite: placar, mapas (Brasil, municípios, mundo), listas, compartilhamento
packages/domain    Regras puras: UFs, regiões, agregação, liderança
packages/contracts Contrato da API (zod/mini), usado pelo back e pelo front
docs/              Arquitetura, API, dados do TSE, frontend e ADRs
```

## Deploy

Publicado na Vercel. O `vercel.json` roda `pnpm build`, que gera `.vercel/output`, e a Vercel publica esse diretório como está. Detalhes em [docs/architecture.md](docs/architecture.md).

## Documentação

- [Arquitetura](docs/architecture.md)
- [API](docs/api.md)
- [Dados do TSE](docs/tse-data.md)
- [Frontend](docs/frontend.md)
- [Diretrizes de design](docs/design-guidelines.md)
- [Decisões de arquitetura (ADRs)](docs/adr/)

## Aviso

Site independente, sem vínculo com o TSE ou com candidatos. Os resultados oficiais são os publicados pelo [TSE](https://resultados.tse.jus.br).

## Licença

[GPL-3.0](LICENSE)
