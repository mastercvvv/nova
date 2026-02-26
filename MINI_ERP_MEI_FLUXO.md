# Mini ERP MEI — Fluxo Completo e Lógica de Sistema

> **Contexto:** Sistema de gestão comercial para MEI (CRT = 4, Simples Nacional) com emissão de NF-e via Nuvem Fiscal.  
> **Plataforma:** Medusa Admin (UI Route) + Módulo Fiscal customizado.

---

## 1. Entidades Centrais e Relacionamentos

```
Emitente (MEI)
    └── FiscalContract (regras tributárias padrão)
            ├── Cliente (destinatário)
            │       └── Endereço completo + CPF/CNPJ + IE
            ├── Produto (SKU/variant)
            │       └── Perfil tributário: NCM, CSOSN, PIS/COFINS CST, GTIN
            └── Venda (draft_order → order)
                    └── NotaFiscal (rascunho → emitida | cancelada)
                            └── Nuvem Fiscal (id, chave_acesso, protocolo)
```

---

## 2. Cadastro de Entidades

### 2.1 Emitente (configuração única — MEI)

> Cadastrado uma única vez. Base de todo payload de emissão.

| Campo | Tipo | Obrigatório | Regra |
|---|---|---|---|
| razao_social | texto | ✅ | Nome do MEI |
| cnpj | texto (14 dígitos) | ✅ | Sem máscara no banco |
| inscricao_estadual | texto | ✅ | "ISENTO" se não contribuinte |
| crt | inteiro | ✅ | **4** (MEI — fixo) |
| endereco | texto | ✅ | Logradouro |
| numero | texto | ✅ | — |
| bairro | texto | ✅ | — |
| cidade | texto | ✅ | Nome do município |
| codigo_ibge_municipio | texto (7 dígitos) | ✅ | Ex: 3550308 (São Paulo) |
| uf | texto (2 letras) | ✅ | Ex: SP |
| cep | texto (8 dígitos) | ✅ | Sem máscara no banco |
| telefone | texto | — | Somente dígitos |
| email | email | — | — |
| codigo_ibge_uf | inteiro | ✅ | Ex: 35 (SP) — campo `cUF` da NF-e |

**Regras:**
- Só existe 1 registro de emitente (upsert por CNPJ).
- `crt = 4` é fixo para MEI — nunca alterar.
- `codigo_ibge_municipio` é obrigatório para o campo `cMunFG` da NF-e.

---

### 2.2 Produtos (SKU/Variant)

> Cada produto precisa de perfil tributário completo antes de entrar em qualquer NF-e.

| Campo | Tipo | Obrigatório | Regra |
|---|---|---|---|
| nome | texto | ✅ | — |
| codigo_sku | texto | — | Código interno |
| descricao | texto | — | — |
| categoria | seleção | — | Eletrônicos, Vestuário, Alimentos... |
| unidade_medida | seleção | ✅ | UN, KG, LT, MT, CX, PC, DZ, M2, M3 |
| preco_venda | decimal | ✅ | Em R$ |
| ncm | texto (8 dígitos) | ✅ | Obrigatório para NF-e |
| cfop_padrao | texto (4 dígitos) | — | Override do FiscalContract se necessário |
| gtin | texto | — | EAN/barras. Se não tiver: `"SEM GTIN"` |
| cest | texto (7 dígitos) | — | Só se houver Substituição Tributária |
| origem | inteiro | ✅ | 0 = Nacional, 1–8 conforme tabela SEFAZ |
| csosn | texto (3 dígitos) | ✅ | Ex: 102 (MEI sem permissão de crédito) |
| pis_cst | texto | ✅ | Ex: 07 (isento — MEI/Simples) |
| cofins_cst | texto | ✅ | Ex: 07 (isento — MEI/Simples) |
| aliquota_icms | decimal % | — | Preenchido pelo FiscalContract, override aqui se necessário |
| aliquota_pis | decimal % | — | MEI Simples: geralmente 0 |
| aliquota_cofins | decimal % | — | MEI Simples: geralmente 0 |
| ativo | boolean | ✅ | Default: true |

**Regras:**
- Produtos são **excluídos logicamente** (`ativo = false`) — nunca hard delete.
- `ncm` é obrigatório para incluir o produto em uma NF-e (validação no momento de adição ao pedido).
- `csosn = 102` é o mais comum para MEI sem crédito de ICMS.
- PIS/COFINS para MEI no Simples Nacional: CST 07 (operação isenta), alíquota 0%.

---

### 2.3 Clientes (Destinatários)

> Sem CPF/CNPJ + endereço completo = **não pode emitir NF-e** (apenas rascunho local).

| Campo | Tipo | Obrigatório para NF-e | Regra |
|---|---|---|---|
| tipo_pessoa | PF / PJ | ✅ | — |
| nome_razao_social | texto | ✅ | — |
| cpf_cnpj | texto | ✅ | Somente dígitos no banco |
| email | email | — | — |
| telefone | texto | — | — |
| inscricao_estadual | texto | — | PJ: IE ou "ISENTO" |
| ind_ie_dest | inteiro | ✅ | 1=Contribuinte, 2=Isento, 9=Não contribuinte |
| cep | texto | ✅ | Busca automática ViaCEP |
| rua | texto | ✅ | — |
| numero | texto | ✅ | — |
| complemento | texto | — | — |
| bairro | texto | ✅ | — |
| cidade | texto | ✅ | — |
| codigo_ibge_municipio | texto (7 dígitos) | ✅ | Campo `cMun` da NF-e |
| estado | texto (2 letras) | ✅ | UF |
| ativo | boolean | ✅ | Default: true |

**Regras:**
- Clientes são **excluídos logicamente** (`ativo = false`).
- `codigo_ibge_municipio` deve ser buscado junto ao ViaCEP ou por tabela IBGE.
- `ind_ie_dest` define as regras de ICMS aplicáveis:
  - `1` = Contribuinte → pode aplicar ICMS normal, DIFAL, etc.
  - `2` = Contribuinte Isento → IE = "ISENTO"
  - `9` = Não Contribuinte → consumidor final, PF ou PJ sem IE
- Ao digitar CEP: preencher automaticamente rua, bairro, cidade, estado, e buscar `codigo_ibge_municipio`.

---

## 3. Contrato Fiscal (FiscalContract)

> Define regras tributárias **padrão da operação**. Aplicado a todas as vendas, com override possível por venda ou por item.

| Campo | Tipo | Regra |
|---|---|---|
| natureza_operacao | texto | Default: "Venda de Mercadorias" |
| cfop_dentro_estado | texto | Ex: 5102 (venda dentro UF) |
| cfop_fora_estado | texto | Ex: 6102 (venda fora UF) |
| cfop_exterior | texto | Ex: 7102 (exportação) |
| crt_emitente | inteiro | 4 (MEI — fixo) |
| modalidade_base_icms | inteiro | 3 = Valor da Operação (padrão Simples) |
| ind_pres | inteiro | 1=Presencial, 2=Internet, 3=Teleatendimento... |
| fin_nfe | inteiro | 1=NF-e normal, 2=Complementar, 3=Ajuste, 4=Devolução |
| ambiente | texto | `homologacao` ou `producao` |
| serie | texto | Default: "1" |

**Lógica de CFOP automático:**
```
SE uf_emitente == uf_cliente → CFOP = cfop_dentro_estado (ex: 5102)
SE uf_emitente != uf_cliente → CFOP = cfop_fora_estado  (ex: 6102)
SE cliente.país != Brasil     → CFOP = cfop_exterior     (ex: 7102)
```

**Lógica de idDest automático:**
```
SE uf_emitente == uf_cliente  → idDest = 1 (Interna)
SE uf_emitente != uf_cliente  → idDest = 2 (Interestadual)
SE país != Brasil             → idDest = 3 (Exterior)
```

---

## 4. Fluxo de Venda (Draft → Order → NF-e)

### Etapa 1 — Criar Venda (Draft Order)

```
Usuário → Página "Vendas" (Admin)
    ├── Seleciona cliente (obrigatório)
    ├── Adiciona itens (produto + quantidade + preço)
    ├── Define forma de pagamento
    ├── Revisa totais e impostos (calculados automaticamente)
    └── Salva como draft_order
```

**Validações no draft:**
- Cliente deve ter CPF/CNPJ + endereço (aviso visual se incompleto, não bloqueia).
- Cada produto deve ter NCM (aviso visual se faltante).
- Cálculo automático de ICMS, PIS, COFINS por item.

---

### Etapa 2 — Confirmar Venda (Draft → Order)

```
draft_order
    └── [Botão "Confirmar Pedido"]
            ├── Valida cliente (CPF/CNPJ + endereço completo) → BLOQUEIA se inválido
            ├── Valida produtos (NCM obrigatório) → BLOQUEIA se faltante
            ├── Gera número de pedido sequencial
            ├── Registra data/hora
            └── order (status: pendente)
```

**Após confirmar:**
- Pedido não pode ser "editado" — apenas **cancelado** e recriado.
- A `order` é a base para a emissão fiscal.

---

### Etapa 3 — Emissão Fiscal (Order → NF-e)

```
order
    └── [Botão "Emitir NF-e"]
            ├── Valida dados completos do emitente
            ├── Aplica FiscalContract → gera CFOP, idDest, cUF
            ├── Monta payload NfePedidoEmissao (Nuvem Fiscal)
            ├── POST /nfe (Nuvem Fiscal API)
            │       ├── Sucesso → salva: nuvemfiscal_id + status inicial retornado (geralmente `pendente`) + raw
            │       │           → consulta `/nfe/{id}` (ou `/nfe/{id}/sincronizar`) até status final
            │       └── Erro → salva: status=`erro`, mensagem_erro, raw, permite retentativa
            └── NF-e vinculada ao order_id
```

**Status possíveis da NF-e:**
| Status | Descrição |
|---|---|
| `rascunho` | Gerada localmente, não transmitida |
| `pendente` | Pedido recebido pela API e na fila/aguardando SEFAZ |
| `autorizado` | Autorizada na SEFAZ (chave/protocolo disponíveis) |
| `rejeitado` | Rejeitada na SEFAZ (código de erro retornado) |
| `denegado` | Denegada na SEFAZ (irregularidade do emitente/destinatário) |
| `cancelado` | Cancelamento homologado na SEFAZ (quando permitido) |
| `erro` | Erro da API/validação que impediu a transmissão ou conclusão |

---

### Etapa 4 — Pós-Emissão

```
NF-e Autorizada
    ├── Download DANFE (PDF via Nuvem Fiscal)
    ├── Consultar status atualizado (/nfe/{id})
    ├── Cancelar NF-e (dentro do prazo legal/SEFAZ → POST /nfe/{id}/cancelamento)
    │       └── Justificativa mínima: 15 caracteres
    └── Carta de Correção (CC-e) — para correções sem cancelar
            └── POST /nfe/{id}/carta-correcao
```

---

## 5. Montagem do Payload NF-e (Nuvem Fiscal)

> Estrutura base do body (`NfePedidoEmissao`):
```typescript
const body = {
  ambiente: fiscalContract.ambiente,      // "homologacao" | "producao"
  referencia: nota.referencia,            // idempotência (ex.: order_id)
  infNFe: {
    versao: '4.00',
    ide,
    emit,
    dest,
    det,
    total,
    transp,
    pag,
  },
}
```

### 5.1 Bloco `ide` (Identificação)

```typescript
ide: {
  cUF: emitente.codigo_ibge_uf,          // ex: 35 (SP)
  natOp: fiscalContract.natureza_operacao, // "Venda de Mercadorias"
  mod: 55,                                // NF-e (55) ou NFC-e (65)
  serie: parseInt(nota.serie),
  nNF: parseInt(nota.numero_nf),
  dhEmi: new Date().toISOString(),
  tpNF: 1,                                // 0=Entrada, 1=Saída
  idDest: calcularIdDest(emitente.uf, cliente.estado),  // automático
  cMunFG: emitente.codigo_ibge_municipio,
  tpImp: 1,                               // 1=DANFE Retrato
  tpEmis: 1,                              // 1=Emissão Normal
  finNFe: fiscalContract.fin_nfe,         // 1=Normal
  indFinal: 1,                             // Consumidor Final (ajuste conforme operação)
  indPres: fiscalContract.ind_pres,
  procEmi: 0,
  verProc: 'MiniERP-MEI 1.0',
}
```

### 5.2 Bloco `emit` (Emitente)

```typescript
emit: {
  CNPJ: emitente.cnpj,                    // 14 dígitos, sem máscara
  xNome: emitente.razao_social,
  IE: emitente.inscricao_estadual,
  CRT: 4,                                 // MEI — fixo
  enderEmit: {
    xLgr: emitente.endereco,
    nro: emitente.numero,
    xBairro: emitente.bairro,
    cMun: emitente.codigo_ibge_municipio,
    xMun: emitente.cidade,
    UF: emitente.uf,
    CEP: emitente.cep,
    cPais: '1058',
    xPais: 'Brasil',
    fone: emitente.telefone,
  },
}
```

### 5.3 Bloco `dest` (Destinatário)

```typescript
dest: {
  // PF → CPF, PJ → CNPJ
  CPF: cliente.tipo_pessoa === 'PF' ? cliente.cpf_cnpj : undefined,
  CNPJ: cliente.tipo_pessoa === 'PJ' ? cliente.cpf_cnpj : undefined,
  xNome: cliente.nome_razao_social,
  email: cliente.email,
  indIEDest: cliente.ind_ie_dest,         // 1, 2 ou 9
  IE:
    cliente.ind_ie_dest === 1 ? cliente.inscricao_estadual :
    cliente.ind_ie_dest === 2 ? 'ISENTO' :
    undefined,
  enderDest: {
    xLgr: cliente.rua,
    nro: cliente.numero,
    xCpl: cliente.complemento,
    xBairro: cliente.bairro,
    cMun: cliente.codigo_ibge_municipio,  // obrigatório
    xMun: cliente.cidade,
    UF: cliente.estado,
    CEP: cliente.cep,
    cPais: '1058',
    xPais: 'Brasil',
  },
}
```

### 5.4 Bloco `det` (Itens)

```typescript
// Para cada item da venda:
det: itens.map((item, idx) => ({
  nItem: idx + 1,
  prod: {
    cProd: item.codigo_sku || item.produto_id.slice(0, 8),
    cEAN: item.gtin || 'SEM GTIN',
    xProd: item.descricao,
    NCM: item.ncm,
    CEST: item.cest,                      // opcional (ST)
    CFOP: calcularCFOP(emitente.uf, cliente.estado, fiscalContract),
    uCom: item.unidade,
    qCom: item.quantidade,
    vUnCom: item.valor_unitario,
    vProd: item.valor_total,
    cEANTrib: item.gtin || 'SEM GTIN',
    uTrib: item.unidade,
    qTrib: item.quantidade,
    vUnTrib: item.valor_unitario,
    indTot: 1,
  },
  imposto: {
    ICMS: {
      // Para MEI/Simples com CSOSN 102:
      ICMSSN102: {
        orig: item.origem,                // 0=Nacional
        CSOSN: item.csosn,               // '102'
      },
    },
    PIS: {
      // CST '07' = isento → grupo PISNT (não usar PISAliq, que é CST 01/02)
      PISNT: {
        CST: item.pis_cst,
      },
    },
    COFINS: {
      // CST '07' = isento → grupo COFINSNT (não usar COFINSAliq, que é CST 01/02)
      COFINSNT: {
        CST: item.cofins_cst,
      },
    },
  },
}))
```

### 5.5 Bloco `total`

```typescript
total: {
  ICMSTot: {
    vBC: 0,                              // MEI Simples: base ICMS = 0
    vICMS: 0,
    vICMSDeson: 0,
    vFCP: 0,
    vBCST: 0,
    vST: 0,
    vFCPST: 0,
    vFCPSTRet: 0,
    vProd: soma_valor_total_itens,
    vFrete: 0,
    vSeg: 0,
    vDesc: 0,
    vII: 0,
    vIPI: 0,
    vIPIDevol: 0,
    vPIS: 0,
    vCOFINS: 0,
    vOutro: 0,
    vNF: valor_total_nota,
  },
}
```

### 5.6 Bloco `transp` (Transporte)

```typescript
transp: {
  // 9 = Sem ocorrência de transporte (ajuste quando integrar Melhor Envio)
  modFrete: 9,
}
```

### 5.7 Bloco `pag` (Pagamento)

```typescript
// Mapeamento de forma de pagamento → tPag:
const tPagMap = {
  'À Vista':          '01', // Dinheiro
  'Cartão de Crédito':'03',
  'Cartão de Débito': '04',
  'Boleto':           '15',
  'PIX':              '17',
  'A Prazo':          '99', // Outros
  'Outros':           '99',
};

pag: {
  detPag: [{
    tPag: tPagMap[nota.forma_pagamento] || '01',
    vPag: valor_total_nota,
  }],
}
```

---

## 6. Regras de Negócio por Situação

### 6.1 MEI → CSOSN correto

| Situação | CSOSN | Descrição |
|---|---|---|
| Sem crédito, sem ST | **102** | MEI mais comum |
| Com ST (retenção) | 500 | Substituição Tributária retida anteriormente |
| Imune/Isento | 300/400 | Casos específicos |

> ⚠️ **Confirmar com contador qual CSOSN aplicar.** O sistema deve suportar override por produto.

### 6.2 PIS/COFINS para Simples Nacional / MEI

- CST **07** = Operação Isenta → valores zerados.
- No XML: CST 07 deve usar os grupos **PISNT** e **COFINSNT** (não PISAliq/COFINSAliq).
- O Simples Nacional já contempla PIS/COFINS na guia única (DAS), por isso não destacar na NF-e.

### 6.3 ICMS Interestadual (DIFAL)

- MEI **não recolhe DIFAL** para operações com consumidor final não contribuinte (EC 87/2015, limiar de aderência).
- Se venda para contribuinte (PJ com IE): pode haver ICMS normal conforme acordo entre estados.
- **O sistema deve avisar o usuário** sobre operações interestaduais para validação com contador.

### 6.4 Numeração da NF-e

```
numero_nf = número sequencial com 9 dígitos, zerado à esquerda
Exemplo: 000000001, 000000002...
Serie = "1" (padrão)
```

A numeração **nunca pode ser reutilizada** mesmo se a nota for rejeitada ou cancelada.

---

## 7. Estados do Pedido e NF-e (Máquina de Estados)

```
PEDIDO:
  draft_order ──[confirmar]──► order (pendente)
                                    ├──[pagar]──► order (pago)
                                    └──[cancelar]──► order (cancelado)

NF-E:
  (não gerada) ──[gerar rascunho]──► rascunho
  rascunho ──[transmitir]──► pendente
  pendente ──[SEFAZ autoriza]──► autorizado
  pendente ──[SEFAZ rejeita]──► rejeitado ──[corrigir e retransmitir]──► pendente
  pendente ──[SEFAZ denega]──► denegado
  pendente ──[erro API/validação]──► erro ──[corrigir e retransmitir]──► pendente
  autorizado ──[prazo legal/SEFAZ]──► cancelar ──► cancelado
  autorizado ──[quando permitido]──► carta de correção (CC-e) [apenas para correções permitidas]
```

---

## 8. Validações por Camada

### 8.1 Camada de Cadastro (UX)
- Aviso visual se produto não tem NCM.
- Aviso visual se cliente não tem CPF/CNPJ ou endereço incompleto.
- Preenchimento automático de endereço via ViaCEP + lookup de código IBGE do município.

### 8.2 Camada de Pedido (Draft → Order)
- **Bloqueia** confirmação se cliente sem CPF/CNPJ.
- **Bloqueia** confirmação se cliente sem endereço completo.
- **Bloqueia** confirmação se algum produto sem NCM.
- **Permite** salvar rascunho sem todas as validações.

### 8.3 Camada de Emissão (Order → NF-e)
- **Bloqueia** emissão se emitente não configurado.
- **Bloqueia** se NF-e já emitida para este order (evitar duplicidade).
- **Avisa** sobre operação interestadual (DIFAL).
- **Gera** número sequencial de NF-e (incremento atômico no banco).

### 8.4 Camada Fiscal (API Nuvem Fiscal)
- Salva toda resposta bruta (campo `raw`) para rastreio e debugging.
- Em caso de erro da SEFAZ, salva código + descrição + permite retentativa.
- Consulta periódica de status para notas em `pendente`.

---

## 9. Persistência (Medusa + Módulo Fiscal)

> No Medusa v2, não “estendemos” entidades nativas. Produtos/Clientes/Pedidos continuam no core do Medusa; os dados fiscais ficam em modelos do **Módulo Fiscal** linkados por **Module Links**.

### Entidades nativas (Medusa)
- `product` / `product_variant` (catálogo, SKU, preço)
- `customer` (+ endereços)
- `draft_order` → `order` (+ line items)

### Módulo Fiscal (modelos/tabelas)
- `fiscal_issuer` (1 registro): emitente (CNPJ, IE, CRT=4, endereço)
- `fiscal_contract` (ativo): natureza da operação, CFOPs padrão, ambiente, série, indPres, finNFe, etc.
- `product_fiscal_profile` (por variant/SKU): NCM, CEST, origem, CSOSN, CST PIS/COFINS, GTIN/“SEM GTIN”, unidade, overrides
- `customer_fiscal_profile` (por customer): CPF/CNPJ, indIEDest, IE (quando aplicável), endereço fiscal completo
- `fiscal_document` (por `order_id`): série, número, status, chave, protocolo, ambiente, payload enviado, raw/erros, URLs (DANFE/XML), timestamps
- `fiscal_sequence` (por ambiente+série): próximo número (alocação atômica + trilha de auditoria)
- `fiscal_event` (histórico): mudanças de status + mensagens/retornos

> **⚠️ Snapshot:** Os dados de emitente/cliente e o “perfil fiscal” dos itens devem ser copiados para o `fiscal_document` no momento da emissão. Isso garante rastreabilidade histórica mesmo se o cadastro mudar depois.

---

## 10. Integrações Externas

### ViaCEP
```
GET https://viacep.com.br/ws/{cep}/json/
→ preenche: logradouro, bairro, localidade, uf, ibge
→ campo ibge = codigo_ibge_municipio (7 dígitos)
```

### Nuvem Fiscal
| Endpoint | Método | Ação |
|---|---|---|
| `/nfe` | POST | Emitir NF-e |
| `/nfe/previa/xml` | POST | Prévia do XML |
| `/nfe/previa/pdf` | POST | Prévia do DANFE (PDF) |
| `/nfe/{id}` | GET | Consultar status |
| `/nfe/{id}/sincronizar` | POST | Sincronizar status/dados com a SEFAZ |
| `/nfe/{id}/cancelamento` | POST | Cancelar NF-e |
| `/nfe/{id}/carta-correcao` | POST | Enviar CC-e |
| `/nfe/{id}/pdf` | GET | Download DANFE |
| `/nfe/{id}/xml` | GET | Download XML |

**Autenticação:** OAuth2 Client Credentials  
```
POST https://auth.nuvemfiscal.com.br/oauth/token
body: grant_type=client_credentials&client_id=...&client_secret=...&scope=nfe
```

---

## 11. Checklist de Pronto por Módulo

### ✅ Emitente
- [ ] Formulário de cadastro/edição único
- [ ] Validação de CNPJ
- [ ] Campos obrigatórios para NF-e preenchidos
- [ ] CRT fixo = 4

### ✅ Produto
- [ ] CRUD completo com exclusão lógica
- [ ] Campos fiscais (NCM, CSOSN, PIS/COFINS CST, origem)
- [ ] Aviso visual se NCM ausente
- [ ] Override de CFOP por produto (opcional)

### ✅ Cliente
- [ ] CRUD completo com exclusão lógica
- [ ] Busca automática de endereço via ViaCEP
- [ ] Código IBGE do município preenchido automaticamente
- [ ] `ind_ie_dest` derivado de tipo_pessoa + IE
- [ ] Aviso visual se dados incompletos para NF-e

### ✅ Pedido
- [ ] Criação de draft com cliente + itens
- [ ] Cálculo automático de impostos por item
- [ ] Confirmação (draft → order) com validação completa
- [ ] Histórico de pedidos com filtros

### ✅ NF-e
- [ ] Emissão a partir de order confirmada
- [ ] Geração sequencial do número da NF-e (atômica)
- [ ] Snapshot de emitente e cliente no momento da emissão
- [ ] Envio para Nuvem Fiscal (homologação e produção)
- [ ] Rastreio de status (pendente, autorizado, rejeitado, denegado, cancelado, erro)
- [ ] Download de DANFE (PDF)
- [ ] Download de XML
- [ ] Cancelamento com justificativa
- [ ] Retentativa em caso de rejeição

---

## 12. Próximos Passos Sugeridos (Prioridade)

1. **Configurar emitente** — dados do MEI + código IBGE do município.
2. **Atualizar cadastro de produto** — adicionar NCM, CSOSN, PIS/COFINS CST, origem, GTIN.
3. **Atualizar cadastro de cliente** — adicionar `ind_ie_dest` e `codigo_ibge_municipio`.
4. **Criar FiscalContract padrão** — CFOP 5102/6102, CSOSN 102, ambiente homologação.
5. **Fluxo de pedido** — draft → order com validações fiscais.
6. **Módulo de emissão** — montar payload correto e integrar com Nuvem Fiscal.
7. **Pós-emissão** — DANFE, cancelamento, retentativa.
8. **Migrar para produção** — trocar `ambiente: homologacao` → `producao` após validação com contador.

---

> **🚨 Aviso Legal:** As configurações tributárias (CSOSN, PIS/COFINS CST, CFOP, alíquotas) devem ser **validadas com um contador** antes de emitir notas em produção. Este documento apresenta os valores mais comuns para MEI, mas cada situação pode ter particularidades.
