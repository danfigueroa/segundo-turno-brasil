# 0037 — Aba aberta durante uma publicação

- Status: aceita
- Data: 2026-12-28

## Contexto

Cada publicação troca os nomes dos arquivos, e partes do site só são baixadas quando usadas. Quem estava com a aba aberta e tocava num estado depois de uma publicação pedia um arquivo que não existia mais, e o React apagava a tela inteira. Além disso, a Vercel respondia a um arquivo inexistente com o `index.html` e cache de um ano.

## Decisão

- Arquivo inexistente em `/assets/`, `/data/` e `/candidates/` responde `404` sem cache.
- `layout/PageBoundary.tsx` envolve a página. Se uma parte falha, `lib/new-version.ts` busca o `index.html` e compara o script de entrada: **versão nova** recarrega a página no mesmo endereço; **mesma versão** ou sem conexão mostra um aviso com o botão "Recarregar".
- No máximo uma recarga automática por minuto (`sessionStorage`), para nunca entrar em laço.
- O Analytics fica em `components/Optional.tsx`: um bloqueador de anúncios não pode derrubar o site.

## Consequências

- A conferência só acontece depois de uma falha: nenhuma requisição a mais no uso normal (ADR 0031).
- Uma falha de conexão ainda troca a página inteira pelo aviso, em vez de só a parte que falhou.
