# CLAUDE.md

Guia para o Claude Code (e qualquer pessoa contribuidora) trabalhar neste repositório.

## Visão geral

**Segundo Turno Brasil** é um site para acompanhar **ao vivo** a apuração do 2º turno da eleição presidencial brasileira de **25/10/2026**, com um mapa do Brasil interativo e animado que mostra o resultado no país, por região e por estado.

Princípios:

- **Leve e rápido**: bundle pequeno, payloads mínimos, mobile-first.
- **Claro**: qualquer pessoa entende o resultado em segundos.
- **Confiável sob pico**: o tráfego se concentra em uma única noite.
- **Acessível**: WCAG AA, sem depender só de cor.
- **Código de qualidade**: arquitetura limpa, tipagem estrita, testes.
- **Fiel ao design**: o desenho no Claude Design (https://claude.ai/artifact/QKqh5fDsjtfYyH7ZVGagxU) é a **fonte da verdade** visual — cores, tipografia, layout, textos e espaçamentos exatamente iguais, em celular e desktop. Não adicionar, remover nem "melhorar" elementos por conta própria; se uma regra deste arquivo conflitar com o design, vale o design (e este arquivo deve ser atualizado). **Exceção atual:** as telas das ADRs 0033 a 0036 foram aprovadas no próprio site e ainda não estão no Claude Design; nelas, vale o que está publicado.

## Stack

| Camada     | Tecnologia                                                           |
| ---------- | -------------------------------------------------------------------- |
| Frontend   | React + Vite + TypeScript, TanStack Query, Schibsted Grotesk         |
| Idiomas    | i18n próprio e tipado, 7 idiomas, um chunk por idioma (ADR 0030)     |
| Métricas   | Vercel Web Analytics (`@vercel/analytics/react`, sem cookies)        |
| Backend    | Vercel Functions em TypeScript (Node 22), empacotadas com esbuild    |
| Contrato   | `zod/mini` compartilhado entre back e front (`zod` no adaptador TSE) |
| Hospedagem | Vercel (plano Hobby, gratuito)                                       |
| Monorepo   | pnpm workspaces                                                      |
| Qualidade  | ESLint, Prettier, Vitest, Testing Library                            |
| CI         | GitHub Actions                                                       |

> Por que não Go? O backend é um proxy fino cacheado pelo CDN: roda poucas vezes por minuto, então a performance da linguagem não faz diferença. TypeScript é o runtime de primeira classe na Vercel e permite **um único contrato de tipos** entre back e front.

## Arquitetura

```
Navegador (React SPA)
   │  polling ~60s
   ▼
CDN Vercel ── cache hit (< 15s) ──> resposta imediata
   │  cache expirado
   ▼
GET /api/results (Vercel Function, TypeScript)
   │  Cache-Control: public, s-maxage=15, stale-while-revalidate=30, stale-if-error=600
   ▼
resultados.tse.jus.br (JSON público do TSE)
```

- **Sem cron e sem banco de dados.** O CDN absorve o tráfego; a função só executa quando o cache expira. O próprio acesso dos usuários dispara a atualização.
- **Endpoint:** `GET /api/results?round=1|2` (padrão 2) — Brasil, exterior e as 27 UFs num único snapshot consistente (ver `docs/api.md` e ADR 0002). O 1º turno é final e fica 1h em cache. Regiões são agregadas no cliente com `aggregateRegion`.
- **Endpoint:** `GET /api/abroad?round=1|2` — votos no exterior **por país e por cidade** (com coordenadas, eleitorado, comparecimento, brancos e nulos; ADR 0019), somando os 186 arquivos de cidade do TSE com a tabela cidade → país em `adapters/tse/abroad-cities.ts` (ADR 0008 e 0013). Cache de 60s no 2º turno; buscado só com o Exterior aberto.
- **Endpoint:** `GET /api/cities?uf=xx&round=1|2` — votos de **cada município** de uma UF (ADR 0014): um arquivo do TSE por município, com busca incremental pelo arquivo de andamento da UF (`<uf>-e<eleição>-ab.json`). Cache de 60s no 2º turno, `maxDuration` de 60s; buscado só com um estado ou uma cidade aberta.
- **Endpoint:** `GET /api/history?scope=br|zz|<uf>|regiao-<código>` — curva da apuração do 2º turno (um ponto por avanço do total nacional), gravada por `RecordHistory` num JSON do **Vercel Blob** (ADR 0011; credenciais por OIDC ou token; em memória fora de `DATA_SOURCE=tse` ou sem credenciais). Cache de 60s; o front acrescenta os pontos do polling.
- **Prévia de links (ADR 0018):** meta tags Open Graph/Twitter no `index.html` com `public/og.png` (1200×630, estática, gerada por `og:build`); `%SITE_URL%` vira o domínio de produção no build (`VERCEL_PROJECT_PRODUCTION_URL`). O mesmo endereço (`lib/site.ts`, `__SITE_URL__`) vai nas imagens, vídeos, textos e embeds compartilhados, qualquer que seja o domínio aberto.
- **ETag (ADR 0020):** toda resposta 200 tem ETag fraco (hash sem `fetchedAt`) e responde `304` ao `If-None-Match`, então o polling sem novidade não baixa o JSON (`http/json-response.ts`).
- **Falha do TSE:** a função serve o último snapshot bom com `stale: true` (cache de 5s, revalidado em segundo plano) e `stale-if-error` cobre falhas da função; a UI exibe o horário dos dados. Cada arquivo do TSE tem uma nova tentativa, até 64 requisições simultâneas por instância (ADR 0031).
- **Cota do CDN (ADR 0031):** os parâmetros da API são estritos (`400` para desconhecidos, `uf`/`scope` em minúsculas); cada instância reaproveita o que buscou por 10–30s (`reuseForMs`); o histórico é gravado depois da resposta (`waitUntil`).
- **Deploy:** `pnpm build` gera `.vercel/output` (Build Output API v3) via `scripts/build-vercel-output.mjs`. Nova função = registrar em `FUNCTIONS` nesse script (ADR 0003). As funções rodam em `gru1` (São Paulo), perto do TSE (ADR 0015).
- **Eleições encerradas (ADR 0032):** com `DATA_SOURCE=tse`, os códigos arquivados (6257 e 6258) saem de `apps/api/src/adapters/archive`, sem consultar o TSE, com cache de 1h e sem gravar histórico. Os outros cargos são JSON estático em `apps/web/public/data/<ano>/<cargo>/`. Ambos gerados por `archive:build`, que falha se os votos não somarem.
- **Aba aberta durante uma publicação (ADR 0037):** arquivo inexistente responde `404` sem cache; `layout/PageBoundary.tsx` recarrega a página se saiu versão nova ou mostra um aviso com "Recarregar". Extras dispensáveis ficam em `components/Optional.tsx`.
- **Domínio (ADR 0027):** produção em `eleicao.danielfigueroa.dev`, um subdomínio apontado para a Vercel; `segundo-turno-brasil.vercel.app` continua respondendo. Não documentar detalhes de DNS, provedores nem credenciais: o repositório é público.

### Arquitetura limpa (ports & adapters)

```
apps/
  web/                    # React SPA — consome apenas packages/contracts e domain
    scripts/build-map.ts  # pré-projeta a malha do IBGE em caminhos SVG
    src/
      api/                # clientes /api/results, /api/abroad, /api/cities e /api/history + polling (TanStack Query)
      i18n/               # idiomas: mensagens tipadas (pt-BR é a fonte), formatos, contexto, escolha do idioma
      lib/                # nomes de urna, seleção (hash da URL), finalistas e faixas de margem
      components/         # peças genéricas (AnimatedNumber, ProgressBar)
      features/           # elections, result-card, map, state-map, world-map, cities, scope-chips, states-list, countries, countdown, status, share, language, recommended
      layout/
  api/
    src/
      ports/              # ResultsSource, AbroadSource, CitiesSource, HistoryStore (interfaces)
      adapters/
        tse/              # schema zod do arquivo do TSE, mapper, TseResultsSource, loaders HTTP/fixture
        simulation/       # SimulatedResultsSource: replay "ao vivo" para desenvolvimento
        archive/          # eleições encerradas, geradas por scripts/archive
        history/          # BlobHistoryStore (Vercel Blob) e MemoryHistoryStore
      use-cases/          # GetResults/GetAbroad/GetCities/GetHistory (deduplicação + fallback stale), RecordHistory
      http/               # handler Fetch API + adaptador Node
      vercel/             # entradas das funções da Vercel
      config.ts           # variáveis de ambiente (zod)
      container.ts        # composition root
      dev-server.ts       # servidor local (porta 3001)
    test/fixtures/        # JSON reais do TSE (2026)
packages/
  domain/                 # entidades e regras puras (sem I/O)
  contracts/              # schema da API pública + tipos inferidos
scripts/                  # build da saída da Vercel
docs/                     # arquitetura, api, dados do TSE, frontend, adr/
```

Regras:

- Dependências apontam **para dentro**: `web`/`api` → `contracts`/`domain`. `domain` não importa nada externo.
- O front **nunca** conhece o formato do TSE; só o adaptador `tse` conhece.
- Todo dado externo é validado com `zod` na borda (adaptador) antes de virar entidade de domínio.
- TypeScript `strict`, sem `any`, sem `as` desnecessário; funções pequenas e puras sempre que possível.
- Código, identificadores e commits em **inglês**; textos da UI em **pt-BR** em `apps/web/src/i18n/messages/pt-BR.ts`, com tradução nos outros seis idiomas (nada de texto solto em componente).

## Fonte de dados (TSE)

- Base: `https://resultados.tse.jus.br/oficial/`
- Configuração das eleições: `comum/config/ele-c.json` (lista códigos de eleição).
- Arquivo por abrangência: `{base}/ele2026/{eleição}/dados/{abr}/{abr}-c0001-e{eleição:06}-u.json` (`br`, `zz` = exterior, UFs em minúsculas). Detalhes em `docs/tse-data.md`.
- Códigos confirmados: **6258 = 2º turno presidencial de 2026** (`TSE_ELECTION_CODE`), **6257 = 1º turno** (`TSE_FIRST_ROUND_ELECTION_CODE`).
- Variáveis de ambiente (`apps/api/.env.example`):
  - `DATA_SOURCE` = `tse` | `fixture` | `simulation`
  - `TSE_BASE_URL`, `TSE_ELECTION_CODE`, `TSE_FIRST_ROUND_ELECTION_CODE`, `TSE_TIMEOUT_MS`
  - `FIXTURES_DIR`, `SIMULATION_DURATION_MINUTES`
  - `BLOB_STORE_ID` (OIDC) ou `BLOB_READ_WRITE_TOKEN` (opcionais; histórico da apuração no Vercel Blob, só com `DATA_SOURCE=tse`)
- Fixtures reais em `apps/api/test/fixtures/`: `ele2026-6257` (1º turno, final) e `ele2026-6258-pre` (2º turno zerado), incluindo as 186 cidades do exterior e os municípios de AC, AP e RR (`fixtures:cities`) (`pnpm --filter @stb/api fixtures:abroad <eleição> <pasta>` baixa de novo).
- **Nunca** chamar o TSE diretamente do navegador.

## Frontend

- Mapa SVG **pré-projetado em build** (`pnpm --filter @stb/web map:build`) a partir da malha do IBGE; ~7 KB gzip (comandos relativos, `scripts/compact-path.ts`), sem d3/topojson no navegador.
- **Votação por cidade (ADR 0014):** com um estado aberto, o mapa vira o **mapa municipal** (malha do IBGE pré-projetada por UF com `pnpm --filter @stb/web map:cities`, um chunk por estado) com o nome da cidade selecionada e o seletor "Ir para uma cidade" ao lado de "Ir para um estado", e a lista de estados vira **"Votação por cidade"** (busca; cada linha seleciona a cidade). A cidade tem card completo, migalhas e compartilhamento com o mapa municipal; sem análise da apuração. Inspirado no seuimposto.com, exceção pedida ao design (falta levar ao Claude Design).
- **Mapa do Exterior por país (ADR 0017):** substitui o mapa do Brasil com o Exterior aberto: um continente por vez (chips; a Europa abre primeiro), cada país com seção eleitoral na cor e intensidade de quem lidera, os demais em cinza claro. Uma malha por continente, pré-projetada e simplificada (`pnpm --filter @stb/web map:world`), em chunk sob demanda; nomes do TSE → código ISO no script. Tocar num país (ou na linha dele na lista) abre o card completo do país, como num estado (ADR 0019). Exceção pedida ao design (falta levar ao Claude Design).
- **Representação visual:** cada UF na cor de quem lidera; intensidade por **margem em p.p.** em 5 faixas (`<2`, `2–5`, `5–10`, `10–20`, `20+`). Cores validadas para daltonismo; a cor segue o candidato (ordem fixa por número de urna), nunca a posição. Detalhes em `docs/frontend.md`.
- **Abas de turno:** 2º turno (ao vivo) e 1º turno (final). Sem turno na URL, o site mostra o 1º turno até a apuração do 2º começar (`resolveRound`, ADR 0006).
- Navegação: **Brasil / Região / Estado / Cidade / Exterior / País**, persistida no hash da URL junto com o turno (`#/sp`, `#/1turno/regiao/ne`, `#/2turno/exterior`, `#/sp/3550308` com o código do IBGE, `#/exterior/portugal` com o nome sem acentos). Os votos no exterior já estão somados no total do Brasil e também aparecem separados (botão no mapa, chip, seletor, compartilhamento). Na tela, o Exterior se chama **"Outros países"** (`ABROAD_LABEL` em `lib/selection.ts`; pedido para deixar claro do que se trata, falta levar ao Claude Design); a URL continua `#/exterior`.
- **Idiomas (ADR 0030):** português (padrão), inglês, espanhol, francês, italiano, alemão e japonês, escolhidos pela bandeira no cabeçalho (`features/language`, exceção pedida ao design; falta levar ao Claude Design). Escolha: `?lang=xx` > `localStorage` (`stb:locale`) > navegador > pt-BR. Componentes usam `useI18n()` (`m` textos, `f` formatos); funções puras recebem o `I18n`. Imagem, vídeo, texto, título da aba e embed saem no idioma da tela, e os links compartilhados levam `?lang`; prévia de links e tela pré-renderizada ficam em pt-BR. Estados, cidades, candidatos, partidos e slugs da URL não se traduzem; países do exterior via `Intl.DisplayNames`. `%` colado ao número em todos os idiomas; horário sempre de Brasília.
- **Outros cargos (ADR 0034):** governadores, senadores e deputados de 2026, prefeitos e vereadores de 2024 em `#/<ano>/<cargo>[/<uf>[/<ibge>]]` (`features/elections`, chunk sob demanda; `Site.tsx` escolhe a página e `layout/ElectionNav.tsx` troca de cargo). Mapa por partido, com sigla e legenda que destaca um partido; nunca dar como eleito quem o TSE não deu. Compartilhamento em todos os cargos (ADR 0036): cada página monta um `SharePicture` sobre a moldura de `share/frame.ts`. Falta levar ao Claude Design.
- **Visual da página presidencial (ADR 0035):** segue o das páginas dos outros cargos: o lugar é o título do card, migalhas só dos lugares acima, "Venceu" em verde e "Lidera"/"Mais votado" em cinza; com 100% apurado, os textos não falam em liderança nem em tempo real; estados por eleitorado, com % e votos. Exceção pedida ao design (falta levar ao Claude Design).
- **Identidade (ADR 0007):** verde `#00843D` e amarelo `#FFD60A`, fundo `#F5F6F1`, fonte Schibsted Grotesk auto-hospedada; desenho de referência no Claude Design.
- Página: cabeçalho com selo de status → abas de turno → barra de abrangência fixa → card de resultado (migalhas, placar, números-chave, compartilhar) → mapa → análise da apuração → lista de estados → app recomendado. Antes da apuração do 2º turno: contagem regressiva.
- **Percentual e total de votos SEMPRE visíveis** — informação mais relevante do site, em qualquer abrangência (Brasil, região, estado, exterior, país). Nenhuma tela pode substituí-los por outra métrica; contagens extras (estados vencidos numa região, países no exterior) vêm **junto**, nunca no lugar.
- **Análise da apuração (ADR 0012):** seção carregada sob demanda (`features/insights`) com "Ainda dá virada?", curva da apuração com ritmo e previsão, saldo de votos por estado e comparação com o 1º turno (no 1º turno, só o saldo). Criada a pedido seguindo a identidade do site; ainda falta levá-la ao Claude Design.
- **Avatares:** foto oficial de urna do TSE, servida de `apps/web/public/candidates/{número}.jpeg` (`pnpm --filter @stb/web photos:fetch`), num anel da cor do candidato; iniciais como fallback (ADR 0009). Exceção pedida ao design, como a análise da apuração.
- **Acompanhar e compartilhar (exceções pedidas ao design; falta levar ao Claude Design):** placar no título da aba (`lib/document-title.ts`); "Fixar como minha cidade/meu estado/meu país" no card, com atalho "★" na barra de abrangência (`lib/my-place.ts`, `localStorage`); mapa "Quem lidera / Abstenção" (`lib/abstention.ts`, ADR 0022); ordenação da "Votação por cidade" (eleitorado, vantagem, urnas a apurar); card "Comparação com 2022" na análise (ADR 0024); visão incorporável `/?embed#/ba` (ADR 0025); no diálogo de compartilhamento, vídeo animado (ADR 0023; codificado com WebCodecs + Mediabunny sob demanda, `MediaRecorder` como reserva, ADR 0029), texto para WhatsApp e código do iframe (desktop); com o 2º turno decidido, "Compartilhar a vitória de …" e imagem "Lula vence" (`lib/winner.ts`).
- **Eleitorado das seções apuradas (ADR 0022):** `Tally.countedElectorate` (TSE `e.est`, opcional no contrato) é a base da abstenção e do comparecimento durante a apuração e do "Decidido" (`countedElectorateOf`).
- **App recomendado (exceção pedida ao design; falta levar ao Claude Design):** card no fim da página, antes do rodapé e fora do embed, recomendando o WeRacha (https://weracha.app), de um amigo (`features/recommended`).
- **Rodapé:** linha de atualização (fonte TSE) e o crédito "Desenvolvido por @danmfigueroa", com link para https://www.instagram.com/danmfigueroa/.
- 1º turno: além dos finalistas, o card de resultado lista os **demais candidatos** com % e votos, em qualquer abrangência.
- Região: % e votos de cada finalista na região + em quantos estados cada um venceu/lidera. Exterior: seção "Votação por país" (busca, continentes) com os votos de cada finalista por país.
- Números animados com tween em `requestAnimationFrame`; transições de cor/barras em CSS; sem biblioteca de animação.
- **Números-chave em duas linhas** (no celular, dois por linha)**:** Diferença · Demais candidatos (1º turno) ou Abstenção (2º) · Seções apuradas; e Votos válidos · Comparecimento · Brancos e nulos (inspirado no seuimposto.com, exceção pedida ao design; falta levar ao Claude Design).
- **% de seções apuradas** sempre visível no card de resultado ("100% apurado" abaixo do título e o número-chave "Seções apuradas"), como no design.
- Polling via TanStack Query (60s, ADR 0028), pausado quando a aba está oculta. Ele para com a abrangência 100% apurada e fica em 120s antes das 17h de 25/10 e no embed, que também pausa fora da tela. Consultas ao vivo têm `staleTime` de 45s e uma nova tentativa só (`api/polling.ts`, ADR 0031).
- Acessibilidade: paleta segura para daltônicos, contraste AA, sempre exibir rótulos/percentuais (nunca só cor), mapa navegável por teclado, lista por estado, `prefers-reduced-motion` respeitado. Só tema claro, com as cores exatas do desenho (ADR 0007).
- **Orçamento:** JS inicial ≈ 120 KB gzip (≈ 124 KB com os textos em pt-BR, ADR 0030), somando o `index` e os chunks que ele importa estaticamente (malhas municipais e mapas por continente ficam em chunks sob demanda). Hoje ≈ 121 KB; `pnpm size` falha acima de 124 KiB, também no CI (ADR 0005). Nada de bibliotecas pesadas no bundle inicial.
- **Primeiro paint (ADR 0021):** o build pré-renderiza a tela de carregamento (`layout/LoadingScreen.tsx`, via `src/shell.tsx` e `scripts/prerender-shell.ts`) no `index.html` e faz preload da fonte; listas por cidade e por país e o Vercel Analytics carregam sob demanda; tocar numa UF já baixa a malha municipal dela.

## Diretrizes de design e skills

Regras completas, com a lista de verificação antes de publicar, em `docs/design-guidelines.md`. **Ler antes de criar ou mudar uma tela.** O essencial:

- O lugar é o título; percentual e votos vêm logo abaixo, juntos; cada informação aparece uma vez.
- "Lidera", "Mais votado" e "Venceu" não são sinônimos; com 100% apurado, nada de "ao vivo".
- Cor sempre com sigla, número ou legenda. Texto pequeno em `--text-secondary`, nunca em `--text-muted`.
- Uma animação de entrada por página; hover só antecipa o que o toque e as listas também mostram.
- Reservar o espaço do que ainda vai carregar (sem deslocar a página).

Skills de apoio (as regras deste arquivo valem mais do que elas):

- `frontend-design`: antes de desenhar ou redesenhar uma tela.
- `dataviz`: antes de criar gráfico ou mudar cor de partido (rodar o validador da paleta).
- `emil-design-eng`: ao criar ou ajustar animações.
- `impeccable`: acabamento. Usar só as orientações em texto; não executar o programa que ela baixa.
- `web-design-guidelines`: revisão da interface antes de publicar.

## Mobile first (requisito crítico)

A maior parte do público acessa pelo **celular** — a experiência mobile **não pode** ser inferior à desktop.

- Projetar e implementar **primeiro para 360px** de largura e só depois expandir para tablet/desktop.
- Interações por **toque**: nada depende de hover. Com mouse, os mapas mostram o resultado do lugar sob o ponteiro (`components/MapHover.tsx`, ADR 0033). Tocar numa UF seleciona e rola até o card de resultado dela. (Pendente: pinch-zoom/pan no mapa sem quebrar a rolagem da página.)
- Alvos de toque com no mínimo **44×44px**; textos legíveis sem zoom (≥ 16px no corpo).
- Respeitar `safe-area-inset-*` (notch / barra de gestos) e funcionar em retrato e paisagem.
- Desempenho em rede móvel: meta **Lighthouse mobile ≥ 90**, LCP < 2,5s em 4G, JS inicial enxuto, código não essencial carregado sob demanda.
- Testar em viewports reais (iPhone SE, iPhone recente, Android médio) nos testes e2e e manualmente antes de cada release.

## Compartilhamento em redes sociais (requisito crítico)

O usuário deve conseguir postar, em poucos toques, um **snapshot da apuração em tempo real** nos **Stories do Instagram** (e demais redes/WhatsApp).

- Botão **"Compartilhar"** no card de resultado ("Compartilhar Bahia") gera uma imagem com os dados **do momento**:
  - candidatos, percentuais e votos;
  - % de urnas apuradas;
  - abrangência atual (Brasil, região, UF ou cidade) com o mapa colorido (o municipal, para uma cidade);
  - data/hora da atualização ("Atualizado às HH:MM — fonte: TSE");
  - URL do site para gerar tráfego de volta.
- **Formatos:**
  - **Stories: 1080×1920 (9:16)** — padrão; respeitar as áreas seguras do Instagram (sem conteúdo essencial nos ~250px do topo e da base).
  - Feed: 1080×1350 (4:5) como opção.
- **Geração no cliente** com Canvas 2D em módulo carregado sob demanda: não consome funções/banda da Vercel, é instantânea e usa exatamente os dados exibidos na tela.
- **Envio:** Web Share API com arquivo (`navigator.share({ files })`), que abre a folha de compartilhamento nativa do iOS/Android com Instagram Stories, WhatsApp etc. Fallback: **baixar a imagem** (desktop ou navegador sem suporte). Não existe API web oficial para postar direto nos Stories — não tentar deep links proprietários.
- **Link preview (Open Graph, ADR 0018):** título, descrição e imagem estática `public/og.png` (1200×630, identidade do site, sem placar), com URLs absolutas do domínio de produção. Placar ao vivo na prévia (`GET /api/og`) fica para depois: as redes guardam a prévia por horas.
- Visual das imagens segue a identidade do site e é legível em tela pequena (números grandes, alto contraste).

## Atualização dos dados e limites do Vercel Hobby

- **Defasagem esperada:** ~15–80s em relação ao TSE (que já publica em lotes). Cron não é necessário (e no Hobby só roda 1x/dia).
- **Invocações de função:** limitadas pelo cache (algumas por minuto por endpoint), independentes do número de usuários.
- **Risco principal — ~1 milhão de requisições no CDN/mês:** toda consulta de cada navegador conta, inclusive o `304`; com polling de 60s, cerca de 5.500 pessoas por 3h esgotam a cota (ADR 0028). Depois vem a banda de 100 GB/mês: manter payloads mínimos e comprimidos e assets estáticos leves. Monitorar o uso no dia da eleição. Plano B: upgrade para Pro apenas no mês da eleição.
- O plano Hobby exige **uso não comercial**.

## Comandos

> Atualizar esta seção sempre que scripts forem criados ou alterados.

```bash
pnpm install                       # instala dependências
cp apps/api/.env.example apps/api/.env
pnpm dev                           # API (:3001) + web (:5173, proxy /api)
pnpm lint                          # ESLint
pnpm format:check                  # Prettier (pnpm format para corrigir)
pnpm typecheck                     # tsc em todos os pacotes
pnpm test                          # Vitest em todos os pacotes
pnpm build                         # build da web + .vercel/output
pnpm smoke                         # executa as funções empacotadas (rodar após o build)
pnpm size                          # orçamento do JS inicial (rodar após o build; falha acima de 124 KiB)
pnpm --filter @stb/web map:build   # regera o mapa a partir do IBGE
pnpm --filter @stb/web map:world   # regera os mapas por continente do Exterior (world-atlas)
pnpm --filter @stb/web map:cities  # regera as malhas municipais (--download baixa de novo do IBGE)
pnpm --filter @stb/api geocode:abroad  # coordenadas das cidades do exterior (OpenStreetMap; revisar à mão)
pnpm --filter @stb/web photos:fetch  # baixa as fotos oficiais dos candidatos do 2º turno
pnpm --filter @stb/web og:build      # regera a imagem de prévia de links (public/og.png; precisa de Chromium)
pnpm --filter @stb/web data:2022     # regera o 2º turno de 2022 da comparação (dados abertos do TSE, ~3 MB baixados)
pnpm --filter @stb/api archive:build <pasta>  # regera as eleições encerradas (dados abertos do TSE, baixados na pasta)
pnpm --filter @stb/api fixtures:abroad 6257 test/fixtures/ele2026-6257  # baixa as cidades do exterior
pnpm --filter @stb/api fixtures:cities 6257 test/fixtures/ele2026-6257 ac ap rr  # baixa os municípios dessas UFs
```

## Status e próximos passos

Implementado: domínio, contrato, API (TSE ao vivo, fixtures, simulação, fallback stale, histórico no Blob, exterior por cidade, votação por município), web (redesenho verde e amarelo: card de resultado, mapa, regiões, análise da apuração, lista de estados, contagem regressiva, mapa do exterior por país, mapa e lista por cidade), compartilhamento Stories/Feed, build da Vercel e CI.

Pendente:

- Levar ao Claude Design as páginas dos outros cargos e o novo visual da presidencial (ADR 0035); e as imagens compartilhadas (ADR 0036); novo nome para o site; coleta ao vivo para 2028.
- Blob store conectado por OIDC (10/10): conferir em produção que `/api/history` ganha pontos quando a apuração do 2º turno começar (ADR 0011).
- Levar a seção de análise da apuração, a segunda linha de números-chave, o mapa do exterior por país, a votação por cidade e os recursos de acompanhamento e compartilhamento (título da aba, fixar lugar, mapa de abstenção, ordenação por cidade, comparação com 2022, vídeo, texto, embed, vitória), o card de app recomendado e o nome "Outros países" no lugar de "Exterior" para o Claude Design.
- Conferir no Preview: `304` com `If-None-Match`, `x-vercel-cache` e compressão (checklist em `docs/architecture.md`); vídeo MP4 dos Stories no iPhone e no Android.

- Revisão das traduções por falantes nativos (em especial o japonês) e levar o seletor de idioma ao Claude Design.
- `GET /api/og` (prévia de links com o placar atual), se valer a pena apesar do cache das redes (ADR 0018).
- Pinch-zoom/pan do mapa no mobile.
- Testes e2e (Playwright) em viewports de celular; repetir o Lighthouse a cada mudança grande (28/12/2026, modo celular: 99 a 100 em desempenho, 100 nas demais notas).
- Primeiro deploy de Preview: conferir `x-vercel-cache` e compressão (checklist em `docs/architecture.md`).

## Regras de trabalho (OBRIGATÓRIAS)

### Commits

- **SEMPRE** dividir o trabalho no **maior número possível de commits** pequenos e atômicos: uma mudança lógica por commit. Separar configuração, código, testes e documentação em commits distintos.
- Usar **[Conventional Commits](https://www.conventionalcommits.org/)**: `feat`, `fix`, `docs`, `chore`, `refactor`, `test`, `build`, `ci`, `style`, `perf`. Usar escopo quando útil, ex.: `feat(web): add animated state map`, `test(api): cover TSE adapter mapping`.
- Mensagens em inglês, no imperativo, linha de assunto curta.

### Autoria

- O Claude **NUNCA** se coloca como autor ou coautor: **sem** `Co-Authored-By`, **sem** "Generated with Claude Code" ou qualquer atribuição em commits, PRs ou arquivos.

### Documentação

- **Toda implementação deve ser documentada**, em commit `docs:` próprio:
  - README (uso e setup) e `docs/` (detalhes técnicos);
  - ADR em `docs/adr/` para cada decisão de arquitetura;
  - TSDoc em APIs públicas dos pacotes;
  - atualizar **este CLAUDE.md** quando arquitetura, comandos ou convenções mudarem.

### Qualidade

- Toda lógica de domínio e todo adaptador têm testes (adaptador TSE testado com fixtures reais).
- Lint, typecheck e testes devem passar antes de cada commit; ao mexer em dependências da API ou no build, rodar também `pnpm build && pnpm smoke`.
