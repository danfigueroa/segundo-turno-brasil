# Plataforma para todas as eleições

## Intenção

O site nasceu para a noite do 2º turno presidencial de 2026. Ele passa a mostrar o resultado de qualquer eleição brasileira: as encerradas agora (2026 e 2024) e as de 2028 ao vivo depois. As encerradas dão uso ao site desde já e servem de ensaio para 2028.

## O que entra

1. **Resultados guardados.** Eleição encerrada não consulta mais o TSE. Corrige a votação por cidade de SP e MG, que falhava com `429` (limite de requisições do TSE).
2. **Resultado ao passar o mouse** em estado, cidade ou país: percentuais, votos, vantagem e abstenção. O clique continua abrindo o lugar. No toque nada muda; no teclado, o foco mostra o mesmo.
3. **Governador, senador, deputado federal e estadual/distrital de 2026; prefeito e vereador de 2024**, com mapa por partido, sigla sempre visível e o eleito em destaque.
4. **Disputas por vagas** (deputados e vereadores) mostram cadeiras por partido e a lista de eleitos, não um placar de dois.
5. A curva da apuração some quando não há pontos suficientes, e o vencedor nacional aparece como "Eleito".

## O que não entra agora

- 2028 ao vivo: prefeito e vereador vêm em um arquivo por município (5.569), então exige um coletor próprio.
- Votação individual de deputados por cidade, e vereadores não eleitos (só partido e eleitos).
- Novo nome e redesenho da página presidencial: as páginas novas são o piloto do visual; o nome é decisão do dono do site.

## Restrições

- JS inicial ≤ 124 KiB gzip; páginas novas em chunk sob demanda; sem biblioteca nova.
- Percentual e votos sempre visíveis; cor nunca sozinha; mobile primeiro (360 px); 7 idiomas.
- A cor segue o partido (PT vermelho e PL azul, como na página presidencial).

## Abordagens

- **Pacotes de dados abertos do TSE → JSON versionado no repositório (escolhida).** Poucos downloads, dados oficiais e com situação de eleito, custo zero de função, independente do TSE.
- Baixar os arquivos da divulgação, um por município: mais de 30 mil requisições e o mesmo `429`.
- Banco de dados: flexível para consultas, mas é um serviço a mais para dados que não mudam.
