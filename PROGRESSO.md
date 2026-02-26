# Progresso do Projeto Nova

## Ultima Atualizacao
- Data: 2026-02-26
- Contexto: extensao Admin `Vendas` (mini ERP) no fluxo canonico `draft_order -> order -> fiscal`.

## O que ja foi feito
- Rota Admin `Vendas` criada em `medusa/src/admin/routes/vendas/page.tsx`.
- Listagem de `draft_orders` com acoes de converter para `order` e excluir rascunho.
- Formulario de criacao de venda interna com:
  - selecao de regiao e canal de venda;
  - busca de cliente por nome/email (autocomplete);
  - busca de produto por nome e selecao de variante;
  - quantidade e preco unitario opcionais.
- Fluxo fiscal async ja existente no backend (prepare/emit por `order` e widget fiscal em pedido).

## Estado tecnico
- Typecheck backend: `npx tsc -p tsconfig.json --noEmit` OK.
- Typecheck admin: `npx tsc -p src/admin/tsconfig.json --noEmit` OK.
- Build Medusa: OK (backend + frontend).

## Proximo passo recomendado
- Na tela `Vendas`, adicionar acao de pos-conversao para disparar:
  1) `POST /admin/orders/:id/fiscal/prepare`
  2) `POST /admin/orders/:id/fiscal/emit`
- Exibir retorno de sucesso/erro e atalho para abrir o pedido convertido.
