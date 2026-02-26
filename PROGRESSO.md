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
- Na rota `Vendas`, acao de `Converter + NF-e` adicionada:
  - converte o draft para `order`;
  - chama `POST /admin/orders/:id/fiscal/prepare`;
  - chama `POST /admin/orders/:id/fiscal/emit`;
  - exibe atalho para abrir o ultimo pedido convertido.
- Acompanhamento fiscal do ultimo pedido convertido adicionado na rota `Vendas`.
- Sincronizacao dedicada de status fiscal implementada:
  - nova rota `POST /admin/orders/:id/fiscal/sync`;
  - workflow `sync-fiscal-document-status` para consultar a Nuvem Fiscal e atualizar o `fiscal_document`;
  - cria evento fiscal somente quando houver mudanca real de status/dados;
  - integrado na UI:
    - widget de pedido com botao `Sincronizar status`;
    - rota `Vendas` com sincronizacao automatica e sincronizacao manual.
- Correcao de vinculo do cliente fiscal:
  - tela `Clientes` agora exige selecionar cliente real do Medusa (autocomplete por nome/email);
  - criacao de perfil fiscal de cliente nao aceita mais `customer_id` vazio;
  - API valida existencia do customer e bloqueia perfil fiscal duplicado por cliente.
- Fluxo fiscal async ja existente no backend (prepare/emit por `order` e widget fiscal em pedido).

## Estado tecnico
- Typecheck backend: `npx tsc -p tsconfig.json --noEmit` OK.
- Typecheck admin: `npx tsc -p src/admin/tsconfig.json --noEmit` OK.
- Build Medusa: OK (backend + frontend).

## Proximo passo recomendado
- Evoluir `Vendas` para incluir montagem completa do draft (multiplos itens + endereco + frete).
- Implementar webhook da Nuvem Fiscal para atualizar status sem depender de polling.
- Implementar cancelamento de NF-e no fluxo do pedido e refletir no historico fiscal.
