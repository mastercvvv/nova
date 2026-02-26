# CONTEXTO DO PROJETO

## Objetivo Final
Construir um emissor fiscal (NF-e) funcional sobre vendas reais no Medusa, com fluxo completo e rastreável no Admin.

## Decisões Atuais (até nova orientação)
- O "mini ERP" será uma **página de Vendas dentro do Medusa Admin** (UI Route).
- Toda venda (storefront ou interna) deve virar entidade nativa do Medusa: `draft_order` → `order`.
- Emissor único (MEI): **1 CNPJ** / 1 configuração de emitente.
- Cliente sempre deve ter CPF/CNPJ e endereço completo (sem isso não emite NF-e).
- Provedor fiscal: **Nuvem Fiscal** (emissão/consulta/cancelamento via API).
- Numeração NF-e (série + número) é **controlada internamente** (sequência separada por ambiente).
- Regras fiscais devem ser **validadas com contador**; o sistema deve permitir overrides e rastreio.

## Fluxo Canônico (obrigatório)
1. Venda criada na página **Vendas** (Admin) ou no storefront.
2. Venda interna cria/edita `draft_order` (cliente + itens + preço/quantidade + endereços).
3. Ao finalizar, `draft_order` é convertido para `order`.
4. A `order` nativa vira a base da emissão fiscal.
5. Módulo fiscal gera o payload NF-e a partir de `order` + `FiscalContract` + dados fiscais de cliente/SKU.
6. Módulo fiscal emite NF-e e salva retorno/status vinculado ao `order_id` (e ao `nuvem_fiscal_id`).
7. Usuário acompanha status fiscal no pedido e no painel fiscal (lista/erros/retentativas).

## Políticas de Edição/Exclusão (para não quebrar rastreabilidade)
- **Pedidos internos:** edição livre enquanto `draft_order`. Depois de convertido em `order`, preferir **cancelar** (e recriar) em vez de "editar o passado".
- **Hard delete de `order`:** só permitido em cenários seguros (sem NF-e vinculada e sem pagamentos/frete). Se não for seguro, a ação vira **cancelar/arquivar**.
- **NF-e:** editável apenas enquanto rascunho/local (pré-emissão). Após autorizada/rejeitada, a operação é **cancelar** e/ou **reemitir** (não "editar").

## Regras de Arquitetura
- `salesModule` (página Vendas) não pode ser um fim em si mesmo; deve encaminhar para fluxo nativo de ordem.
- Campo/ação fiscal deve estar ligado a `order` nativa para emissão real.
- Toda nova função deve declarar: entrada -> transformação -> destino final no fluxo fiscal.

## Contrato Fiscal (conceito)
O `FiscalContract` define defaults e regras da operação para montar a NF-e, por exemplo:
- Dentro vs fora do estado (UF destino) → `idDest` e CFOP padrão.
- Contribuinte vs não contribuinte (IE do cliente) → regras de ICMS/observações.
- CRT do emitente (MEI = 4) e códigos tributários por item (ex.: CSOSN, PIS/COFINS CST).
O contrato deve permitir **override por venda ou por item** (para casos excepcionais).

## Dados mínimos para emitir NF-e
### Cliente (destinatário)
- CPF ou CNPJ, nome/razão social, `indIEDest` e (quando aplicável) IE.
- Endereço completo: logradouro, número, bairro, município (código IBGE), UF, CEP.

### Produto (por SKU / variant)
- NCM, origem (`orig`), unidade comercial/tributável, GTIN (ou "SEM GTIN").
- CEST quando aplicável (ST), e "perfil tributário do item" (ex.: CSOSN/CST + PIS/COFINS CST).
- CFOP vem do contrato fiscal (com possibilidade de override por item).

## Schema NF-e (Nuvem Fiscal)
- Emissão usa `POST /nfe` com o body `NfePedidoEmissao`: `ambiente`, `referencia`, `infNFe`.
- `infNFe` inclui: `ide`, `emit`, `dest`, `det` (itens), `total`, `transp`, `pag` (+ opcionais).
- Numeração fica em `infNFe.ide.serie` e `infNFe.ide.nNF` (e deve ser consistente com a sequência interna).

## Regra de Implementação para o Agente
Antes de codar, confirmar mentalmente e no plano curto:
- "Isso aproxima o objetivo final de emissão NF-e?"
- "Essa venda está indo para order/draft nativo?"
- "Qual é o próximo passo lógico após essa tela/CRUD?"

Se qualquer resposta for "não" ou "incerto", parar e alinhar com o usuário antes de implementar.

## Critério de Pronto de Cada Entrega
- Funcionalidade não pode ficar isolada.
- Deve existir continuidade para o próximo estágio do fluxo fiscal.
- Deve ser possível testar no Admin sem quebra de contexto.
