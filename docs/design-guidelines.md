# Diretrizes de design

O que vale para qualquer tela nova, em qualquer cargo. Decisões e motivos estão nas ADRs 0033 a 0036; os detalhes de cada tela, em [frontend.md](frontend.md).

## Hierarquia

- O **lugar** é o título do card (Brasil, Bahia, Salvador). Cargo, ano e turno ficam numa linha secundária.
- Depois do título vem o resultado: percentual e votos, sempre juntos. O resto (diferença, abstenção, comparecimento) vem abaixo e menor.
- Cada informação aparece uma vez. Antes de acrescentar um rótulo, selo ou linha, veja se a tela já diz aquilo.
- Listas de estados e cidades vão do maior para o menor eleitorado.
- Cada card tem a altura do próprio conteúdo: nada de espaço vazio para alinhar com o vizinho.

## Textos

- Dizer só o que o dado permite: "Lidera" durante a apuração, "Mais votado" com 100% apurado num lugar que não decide a eleição, e "Venceu" só para quem o TSE dá como eleito.
- Com a apuração encerrada, nada de "ao vivo", "tempo real" ou "quem lidera".
- Frases curtas, sem maiúsculas corridas em rótulos, nos sete idiomas.

## Cor

- A cor segue o candidato ou o partido, nunca a posição no ranking.
- Cor nunca vem sozinha: sempre com sigla, número, legenda ou lista ao lado.
- Ao mudar uma cor de partido, rodar de novo o validador da skill `dataviz`. PSD, PP e PSB têm contraste abaixo de 3:1 sobre o branco, por isso precisam das siglas e da legenda.
- Texto pequeno usa `--text-secondary` ou mais escuro. `--text-muted` não passa em AA: só para traços.

## Movimento

- Só `--ease-out` e durações já usadas: 120 a 200 ms para responder a uma ação, `--duration` (800 ms) para barras e números que mudam.
- Uma animação de entrada por página: o mapa ganhando cor (600 ms).
- Nada de animar centenas de municípios ao mesmo tempo.
- `prefers-reduced-motion` desliga tudo.

## Mouse e toque

- O hover só antecipa o resultado. Tudo o que ele mostra também aparece ao tocar, com o teclado ou nas listas.
- Alvos de toque de pelo menos 44×44 px; projetar primeiro para 360 px.

## Carregamento

- Reservar o espaço do que ainda vai chegar: um mapa empurrado pelo resultado deixou a nota do Lighthouse em 78; sem o salto, ela foi a 100.

## Antes de publicar uma mudança visual

1. Ver a tela em 360 px e em 1280 px, com um lugar de nome longo e com outro idioma.
2. Conferir os estados: carregando, apuração em andamento (`DATA_SOURCE=simulation`), encerrada e com votos anulados.
3. Rodar o Lighthouse em modo celular na página presidencial e em outro cargo: 90 ou mais em desempenho e 100 em acessibilidade.
4. Se a tela aparece no README, refazer a captura.

## Skills usadas

Skills do Claude Code que orientaram o visual atual. São apoio: as regras deste repositório valem mais do que elas.

| Skill                                                                  | Para quê                                       |
| ---------------------------------------------------------------------- | ---------------------------------------------- |
| `frontend-design` (Anthropic)                                          | direção visual, hierarquia e corte de excessos |
| `dataviz` (incluída no Claude Code)                                    | escolha de gráficos e validação das cores      |
| [`impeccable`](https://github.com/pbakaus/impeccable)                  | acabamento; só as orientações em texto         |
| [`emil-design-eng`](https://github.com/emilkowalski/skill)             | duração e discrição das animações              |
| [`web-design-guidelines`](https://github.com/vercel-labs/agent-skills) | revisão de interface e acessibilidade          |
