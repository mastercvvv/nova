import { defineRouteConfig } from "@medusajs/admin-sdk"
import {
  Badge,
  Button,
  Container,
  Heading,
  Input,
  Label,
  Select,
  Table,
  Text,
  Toaster,
  toast,
} from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { sdk } from "../../lib/sdk"

type DraftOrderLite = {
  id: string
  display_id?: number | null
  email?: string | null
  customer_id?: string | null
  status?: string | null
  created_at?: string | null
}

type RegionLite = {
  id: string
  name?: string | null
  currency_code?: string | null
}

type SalesChannelLite = {
  id: string
  name?: string | null
  is_disabled?: boolean | null
}

type CustomerLite = {
  id: string
  email?: string | null
  first_name?: string | null
  last_name?: string | null
}

type ProductLite = {
  id: string
  title?: string | null
  handle?: string | null
  thumbnail?: string | null
}

type ProductVariantLite = {
  id: string
  title?: string | null
  sku?: string | null
  prices?: Array<{
    id?: string
    amount?: number | null
    currency_code?: string | null
  }>
}

type FiscalEventLite = {
  id: string
  status?: string | null
  mensagem?: string | null
  created_at?: string | null
}

type FiscalDocumentLite = {
  id: string
  status?: string | null
  ambiente?: string | null
  serie?: string | null
  numero_nf?: string | null
  nuvem_fiscal_id?: string | null
  chave_acesso?: string | null
  protocolo?: string | null
  mensagem_erro?: string | null
  url_danfe?: string | null
  url_xml?: string | null
  created_at?: string | null
  events?: FiscalEventLite[]
}

type OrderFiscalResponse = {
  order_id: string
  fiscal_document: FiscalDocumentLite | null
  fiscal_events: FiscalEventLite[]
  fiscal_documents: FiscalDocumentLite[]
}

type SyncFiscalStatusResponse = {
  order_id: string
  status: string
  changed: boolean
  skipped: boolean
}

type DraftOrderValidationItem = {
  id: string
  title?: string | null
  variant_id?: string | null
}

type DraftOrderValidationData = {
  id: string
  status?: string | null
  customer_id?: string | null
  email?: string | null
  shipping_address?: Record<string, unknown> | null
  billing_address?: Record<string, unknown> | null
  items?: DraftOrderValidationItem[]
}

type DraftOrderValidationResponse = {
  draft_order?: DraftOrderValidationData | null
}

type FiscalIssuerListResponse = {
  fiscal_issuers?: Array<{ id: string }>
}

type FiscalContractListResponse = {
  fiscal_contracts?: Array<{ id: string }>
}

type CustomerFiscalProfilesResponse = {
  customer_fiscal_profiles?: Array<{ id: string }>
}

type ProductFiscalProfilesResponse = {
  product_fiscal_profiles?: Array<{ variant_id?: string | null }>
}

type CreateSaleFormState = {
  region_id: string
  sales_channel_id: string
  customer_id: string
  email: string
  variant_id: string
  quantity: string
  unit_price: string
}

type FiscalPaymentOption = {
  value: string
  label: string
}

type ConvertAndEmitFiscalInput = {
  draftOrderId: string
  paymentMethod: string
  paymentDescription: string
}

const EMPTY_FORM: CreateSaleFormState = {
  region_id: "",
  sales_channel_id: "",
  customer_id: "",
  email: "",
  variant_id: "",
  quantity: "1",
  unit_price: "",
}

const OTHER_PAYMENT_METHOD_CODE = "99"

const FISCAL_PAYMENT_OPTIONS: FiscalPaymentOption[] = [
  { value: "01", label: "01 - Dinheiro" },
  { value: "03", label: "03 - Cartao de Credito" },
  { value: "04", label: "04 - Cartao de Debito" },
  { value: "15", label: "15 - Boleto Bancario" },
  { value: "17", label: "17 - PIX" },
  { value: "18", label: "18 - Transferencia / Carteira Digital" },
  { value: "19", label: "19 - Fidelidade / Cashback / Credito Virtual" },
  { value: OTHER_PAYMENT_METHOD_CODE, label: "99 - Outros" },
]

const formatDateTime = (value?: string | null) => {
  if (!value) {
    return "-"
  }

  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) {
    return value
  }

  return parsed.toLocaleString("pt-BR")
}

const statusLabel = (value?: string | null) => {
  const normalized = `${value ?? ""}`.trim().toLowerCase()
  if (!normalized) {
    return "desconhecido"
  }

  if (normalized === "completed") {
    return "concluido"
  }

  if (normalized === "open") {
    return "aberto"
  }

  return normalized
}

const statusColor = (
  value?: string | null
): "green" | "orange" | "grey" | "red" => {
  const normalized = `${value ?? ""}`.trim().toLowerCase()

  if (normalized === "completed") {
    return "green"
  }

  if (normalized === "open") {
    return "orange"
  }

  if (!normalized) {
    return "grey"
  }

  return "red"
}

const getCustomerLabel = (customer: CustomerLite) => {
  const fullName = [customer.first_name, customer.last_name]
    .filter(Boolean)
    .join(" ")
    .trim()

  if (fullName && customer.email) {
    return `${fullName} (${customer.email})`
  }

  return fullName || customer.email || customer.id
}

const getProductLabel = (product: ProductLite) => {
  return product.title?.trim() || product.handle?.trim() || product.id
}

const normalizeFiscalStatus = (status?: string | null) => {
  return `${status ?? ""}`.trim().toLowerCase()
}

const isTerminalFiscalStatus = (status?: string | null) => {
  const normalized = normalizeFiscalStatus(status)
  return (
    normalized === "autorizado" ||
    normalized === "rejeitado" ||
    normalized === "denegado" ||
    normalized === "cancelado" ||
    normalized === "erro"
  )
}

const fiscalStatusLabel = (status?: string | null) => {
  const normalized = normalizeFiscalStatus(status)
  if (!normalized) {
    return "sem_nf"
  }

  if (normalized === "rascunho") {
    return "rascunho"
  }

  if (normalized === "pendente") {
    return "pendente"
  }

  if (normalized === "autorizado") {
    return "autorizado"
  }

  if (normalized === "rejeitado") {
    return "rejeitado"
  }

  if (normalized === "denegado") {
    return "denegado"
  }

  if (normalized === "cancelado") {
    return "cancelado"
  }

  if (normalized === "erro") {
    return "erro"
  }

  return normalized
}

const fiscalStatusColor = (
  status?: string | null
): "green" | "orange" | "grey" | "red" => {
  const normalized = normalizeFiscalStatus(status)

  if (normalized === "autorizado") {
    return "green"
  }

  if (normalized === "pendente" || normalized === "rascunho") {
    return "orange"
  }

  if (normalized === "rejeitado" || normalized === "denegado" || normalized === "erro") {
    return "red"
  }

  return "grey"
}

const resolveVariantUnitPrice = (
  variant: ProductVariantLite | null | undefined,
  regionCurrencyCode: string | null | undefined
) => {
  if (!variant || !Array.isArray(variant.prices) || variant.prices.length === 0) {
    return null
  }

  const normalizedRegionCurrency = `${regionCurrencyCode ?? ""}`.trim().toLowerCase()
  if (normalizedRegionCurrency) {
    const matchedByCurrency = variant.prices.find((price) => {
      const currency = `${price.currency_code ?? ""}`.trim().toLowerCase()
      return currency === normalizedRegionCurrency
    })

    if (
      matchedByCurrency &&
      typeof matchedByCurrency.amount === "number" &&
      Number.isFinite(matchedByCurrency.amount) &&
      matchedByCurrency.amount >= 0
    ) {
      return matchedByCurrency.amount
    }
  }

  const firstValidAmount = variant.prices.find(
    (price) =>
      typeof price.amount === "number" &&
      Number.isFinite(price.amount) &&
      price.amount >= 0
  )?.amount

  return typeof firstValidAmount === "number" ? firstValidAmount : null
}

const buildFiscalFileBaseName = (fiscalDocument: FiscalDocumentLite) => {
  const serie = `${fiscalDocument.serie ?? "0"}`.trim() || "0"
  const numero = `${fiscalDocument.numero_nf ?? "0"}`.trim() || "0"
  return `nfe_${serie}_${numero}_${fiscalDocument.id.slice(0, 8)}`
}

const VendasPage = () => {
  const queryClient = useQueryClient()
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState<CreateSaleFormState>(EMPTY_FORM)
  const [customerSearch, setCustomerSearch] = useState("")
  const [isCustomerSearchFocused, setIsCustomerSearchFocused] = useState(false)
  const [productSearch, setProductSearch] = useState("")
  const [isProductSearchFocused, setIsProductSearchFocused] = useState(false)
  const [selectedProduct, setSelectedProduct] = useState<ProductLite | null>(null)
  const [lastConvertedOrderId, setLastConvertedOrderId] = useState<string | null>(null)
  const [isTrackingFiscalStatus, setIsTrackingFiscalStatus] = useState(false)
  const [fiscalPaymentMethod, setFiscalPaymentMethod] = useState<string>(
    FISCAL_PAYMENT_OPTIONS[0].value
  )
  const [fiscalPaymentDescription, setFiscalPaymentDescription] = useState("")

  const { data: draftOrdersData, isLoading: isLoadingDraftOrders } = useQuery({
    queryKey: ["vendas", "draft-orders"],
    queryFn: () =>
      sdk.admin.draftOrder.list({
        limit: 50,
        order: "-created_at",
        fields: "id,display_id,email,customer_id,status,created_at",
      }),
  })

  const { data: regionsData, isLoading: isLoadingRegions } = useQuery({
    queryKey: ["vendas", "regions"],
    queryFn: () =>
      sdk.admin.region.list({
        limit: 100,
        fields: "id,name,currency_code",
      }),
  })

  const { data: salesChannelsData, isLoading: isLoadingSalesChannels } = useQuery({
    queryKey: ["vendas", "sales-channels"],
    queryFn: () =>
      sdk.admin.salesChannel.list({
        limit: 100,
        fields: "id,name,is_disabled",
      }),
  })

  const { data: customersData, isLoading: isLoadingCustomers } = useQuery({
    queryKey: ["vendas", "customers"],
    queryFn: () =>
      sdk.admin.customer.list({
        limit: 100,
        fields: "id,email,first_name,last_name",
      }),
  })

  const productSearchTerm = productSearch.trim()
  const { data: productSearchData, isLoading: isLoadingProductSearch } = useQuery({
    queryKey: ["vendas", "product-search", productSearchTerm],
    queryFn: () =>
      sdk.admin.product.list({
        q: productSearchTerm,
        limit: 12,
        fields: "id,title,handle,thumbnail",
      }),
    enabled: productSearchTerm.length >= 2,
  })

  const draftOrders = (draftOrdersData?.draft_orders ?? []) as DraftOrderLite[]
  const regions = (regionsData?.regions ?? []) as RegionLite[]
  const salesChannels = (salesChannelsData?.sales_channels ?? []) as SalesChannelLite[]
  const customers = (customersData?.customers ?? []) as CustomerLite[]
  const productSuggestions = (productSearchData?.products ?? []) as ProductLite[]

  const { data: variantsData, isLoading: isLoadingVariants } = useQuery({
    queryKey: ["vendas", "product-variants", selectedProduct?.id],
    queryFn: () =>
      sdk.admin.product.listVariants(selectedProduct?.id as string, {
        limit: 100,
        fields: "id,title,sku",
      }),
    enabled: Boolean(selectedProduct?.id),
  })

  const variants = (variantsData?.variants ?? []) as ProductVariantLite[]
  const selectedVariant =
    variants.find((variant) => variant.id === form.variant_id) ?? null
  const selectedRegion =
    regions.find((region) => region.id === form.region_id) ?? null
  const selectedVariantCatalogPrice = resolveVariantUnitPrice(
    selectedVariant,
    selectedRegion?.currency_code
  )

  const {
    data: lastOrderFiscalData,
    isLoading: isLoadingLastOrderFiscal,
    isFetching: isFetchingLastOrderFiscal,
    isError: isErrorLastOrderFiscal,
  } = useQuery({
    queryKey: ["vendas", "last-order-fiscal", lastConvertedOrderId],
    queryFn: async () => {
      if (!lastConvertedOrderId) {
        throw new Error("Pedido nao informado para consulta fiscal.")
      }

      if (isTrackingFiscalStatus) {
        try {
          await sdk.client.fetch<SyncFiscalStatusResponse>(
            `/admin/orders/${lastConvertedOrderId}/fiscal/sync`,
            {
              method: "POST",
            }
          )
        } catch {
          // Ignora erro de sincronizacao automatica e tenta carregar o ultimo estado local.
        }
      }

      return sdk.client.fetch<OrderFiscalResponse>(
        `/admin/orders/${lastConvertedOrderId}/fiscal`
      )
    },
    enabled: Boolean(lastConvertedOrderId),
    refetchInterval: isTrackingFiscalStatus ? 3000 : false,
  })

  const latestFiscalDocument = lastOrderFiscalData?.fiscal_document ?? null
  const latestFiscalEvent = lastOrderFiscalData?.fiscal_events?.[0] ?? null
  const latestFiscalDocuments = useMemo(() => {
    const documents = lastOrderFiscalData?.fiscal_documents ?? []
    return [...documents].sort((left, right) => {
      const leftDate = new Date(left.created_at ?? 0).getTime()
      const rightDate = new Date(right.created_at ?? 0).getTime()
      return rightDate - leftDate
    })
  }, [lastOrderFiscalData?.fiscal_documents])

  const customerById = useMemo(
    () => new Map(customers.map((customer) => [customer.id, customer])),
    [customers]
  )

  const customerSuggestions = useMemo(() => {
    const query = customerSearch.trim().toLowerCase()
    if (!query) {
      return []
    }

    return customers
      .filter((customer) => {
        const fullName = [customer.first_name, customer.last_name]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
        const email = `${customer.email ?? ""}`.toLowerCase()

        return (
          fullName.includes(query) ||
          email.includes(query) ||
          customer.id.toLowerCase().includes(query)
        )
      })
      .slice(0, 8)
  }, [customerSearch, customers])

  useEffect(() => {
    if (!form.region_id && regions.length > 0) {
      setForm((previous) => ({
        ...previous,
        region_id: regions[0].id,
      }))
    }
  }, [form.region_id, regions])

  useEffect(() => {
    if (!form.sales_channel_id && salesChannels.length > 0) {
      const firstEnabled =
        salesChannels.find((salesChannel) => !salesChannel.is_disabled) ??
        salesChannels[0]

      if (firstEnabled) {
        setForm((previous) => ({
          ...previous,
          sales_channel_id: firstEnabled.id,
        }))
      }
    }
  }, [form.sales_channel_id, salesChannels])

  useEffect(() => {
    if (!isTrackingFiscalStatus) {
      return
    }

    if (isTerminalFiscalStatus(latestFiscalDocument?.status)) {
      setIsTrackingFiscalStatus(false)
    }
  }, [isTrackingFiscalStatus, latestFiscalDocument?.status])

  const resetForm = () => {
    setForm((previous) => ({
      ...EMPTY_FORM,
      region_id: previous.region_id,
      sales_channel_id: previous.sales_channel_id,
    }))
    setCustomerSearch("")
    setProductSearch("")
    setSelectedProduct(null)
    setShowForm(false)
  }

  const handleSelectCustomer = (customer: CustomerLite) => {
    setForm((previous) => ({
      ...previous,
      customer_id: customer.id,
      email: previous.email.trim() || customer.email || "",
    }))
    setCustomerSearch(getCustomerLabel(customer))
    setIsCustomerSearchFocused(false)
  }

  const handleSelectProduct = (product: ProductLite) => {
    setSelectedProduct(product)
    setProductSearch(getProductLabel(product))
    setForm((previous) => ({
      ...previous,
      variant_id: "",
      unit_price: "",
    }))
    setIsProductSearchFocused(false)
  }

  const validateDraftOrderForConversion = async (draftOrderId: string) => {
    const [issuerResponse, activeContractResponse, draftOrderResponse] =
      await Promise.all([
        sdk.client.fetch<FiscalIssuerListResponse>("/admin/fiscal-issuer"),
        sdk.client.fetch<FiscalContractListResponse>("/admin/fiscal-contract?ativo=true"),
        sdk.admin.draftOrder.retrieve(draftOrderId, {
          fields:
            "id,status,email,customer_id,*items,*shipping_address,*billing_address",
        }) as Promise<DraftOrderValidationResponse>,
      ])

    const issues: string[] = []

    if ((issuerResponse.fiscal_issuers ?? []).length === 0) {
      issues.push("Configure o emitente fiscal antes de converter.")
    }

    if ((activeContractResponse.fiscal_contracts ?? []).length === 0) {
      issues.push("Ative um contrato fiscal antes de converter.")
    }

    const draftOrder = draftOrderResponse.draft_order

    if (!draftOrder) {
      issues.push("Nao foi possivel carregar o draft_order para validacao.")
    } else {
      const customerId = `${draftOrder.customer_id ?? ""}`.trim()
      const items = draftOrder.items ?? []

      if (!customerId) {
        issues.push("Selecione um cliente no draft_order antes de converter.")
      } else {
        const customerFiscalResponse =
          await sdk.client.fetch<CustomerFiscalProfilesResponse>(
            `/admin/customers-fiscal?customer_id=${encodeURIComponent(customerId)}`
          )

        if ((customerFiscalResponse.customer_fiscal_profiles ?? []).length === 0) {
          issues.push(
            `Cliente ${customerId.slice(0, 12)} sem cadastro fiscal na tela do cliente (widget Cadastro Fiscal).`
          )
        }
      }

      if (items.length === 0) {
        issues.push("Adicione ao menos um item no draft_order antes de converter.")
      } else {
        const uniqueVariantIds = Array.from(
          new Set(
            items
              .map((item) => `${item.variant_id ?? ""}`.trim())
              .filter((variantId) => variantId.length > 0)
          )
        )

        if (uniqueVariantIds.length !== items.length) {
          const missingVariantItems = items
            .filter((item) => !`${item.variant_id ?? ""}`.trim())
            .map((item) => item.title?.trim() || item.id)
          if (missingVariantItems.length > 0) {
            issues.push(
              `Itens sem variante definida: ${missingVariantItems.join(", ")}.`
            )
          }
        }

        if (uniqueVariantIds.length > 0) {
          const productFiscalResponse =
            await sdk.client.fetch<ProductFiscalProfilesResponse>(
              `/admin/products-fiscal?variant_ids=${encodeURIComponent(
                uniqueVariantIds.join(",")
              )}`
            )

          const variantIdsWithFiscalProfile = new Set(
            (productFiscalResponse.product_fiscal_profiles ?? [])
              .map((profile) => `${profile.variant_id ?? ""}`.trim())
              .filter((variantId) => variantId.length > 0)
          )

          const missingVariantIds = uniqueVariantIds.filter(
            (variantId) => !variantIdsWithFiscalProfile.has(variantId)
          )

          if (missingVariantIds.length > 0) {
            issues.push(
              `Falta perfil fiscal para variante(s): ${missingVariantIds
                .map((id) => id.slice(0, 12))
                .join(", ")}.`
            )
          }
        }
      }
    }

    if (issues.length > 0) {
      throw new Error(`Validacao fiscal pendente: ${issues.join(" ")}`)
    }
  }

  const createDraftOrderMutation = useMutation({
    mutationFn: async () => {
      const regionId = form.region_id.trim()
      const salesChannelId = form.sales_channel_id.trim()
      const customerId = form.customer_id.trim()
      const variantId = form.variant_id.trim()
      const quantity = Number.parseInt(form.quantity, 10)
      const selectedCustomer = customerId ? customerById.get(customerId) : undefined
      const resolvedEmail = form.email.trim() || selectedCustomer?.email || ""

      if (!regionId) {
        throw new Error("Selecione uma regiao.")
      }

      if (!salesChannelId) {
        throw new Error("Selecione um canal de venda.")
      }

      if (!resolvedEmail && !customerId) {
        throw new Error("Informe email ou selecione um cliente.")
      }

      if (!Number.isFinite(quantity) || quantity <= 0) {
        throw new Error("Quantidade deve ser maior que zero.")
      }

      const payload: Record<string, unknown> = {
        region_id: regionId,
        sales_channel_id: salesChannelId,
        email: resolvedEmail || null,
        customer_id: customerId || null,
      }

      if (variantId) {
        const item: Record<string, unknown> = {
          variant_id: variantId,
          quantity,
        }
        const unitPriceInput = form.unit_price.trim()
        const catalogUnitPrice = resolveVariantUnitPrice(
          variants.find((variant) => variant.id === variantId) ?? null,
          selectedRegion?.currency_code
        )

        if (unitPriceInput.length > 0) {
          const parsedUnitPrice = Number(unitPriceInput)
          if (!Number.isFinite(parsedUnitPrice) || parsedUnitPrice < 0) {
            throw new Error("Preco unitario invalido.")
          }
          item.unit_price = parsedUnitPrice
        } else if (catalogUnitPrice !== null) {
          item.unit_price = catalogUnitPrice
        } else {
          throw new Error(
            "A variante selecionada nao possui preco cadastrado no catalogo para a regiao/moeda atual. Informe o preco unitario."
          )
        }

        payload.items = [item]
      }

      return sdk.admin.draftOrder.create(payload as any)
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["vendas", "draft-orders"],
      })
      toast.success("Venda interna criada como draft_order.")
      resetForm()
    },
    onError: (error: unknown) => {
      const message =
        error instanceof Error && error.message
          ? error.message
          : "Nao foi possivel criar a venda interna."
      toast.error(message)
    },
  })

  const convertToOrderMutation = useMutation({
    mutationFn: async (draftOrderId: string) => {
      await validateDraftOrderForConversion(draftOrderId)
      return sdk.admin.draftOrder.convertToOrder(draftOrderId)
    },
    onSuccess: async ({ order }) => {
      await queryClient.invalidateQueries({
        queryKey: ["vendas", "draft-orders"],
      })
      setLastConvertedOrderId(order.id)
      setIsTrackingFiscalStatus(false)
      toast.success(`Draft convertido para pedido ${order.id}.`)
    },
    onError: (error: unknown) => {
      const message =
        error instanceof Error && error.message
          ? error.message
          : "Nao foi possivel converter o draft_order."
      toast.error(message)
    },
  })

  const convertAndEmitFiscalMutation = useMutation({
    mutationFn: async (input: ConvertAndEmitFiscalInput) => {
      const draftOrderId = input.draftOrderId
      const paymentMethod = input.paymentMethod.trim()
      const paymentDescription = input.paymentDescription.trim()

      await validateDraftOrderForConversion(draftOrderId)
      const { order } = await sdk.admin.draftOrder.convertToOrder(draftOrderId)

      await sdk.client.fetch(`/admin/orders/${order.id}/fiscal/prepare`, {
        method: "POST",
      })

      if (
        paymentMethod === OTHER_PAYMENT_METHOD_CODE &&
        paymentDescription.length === 0
      ) {
        throw new Error(
          "Informe a descricao da forma de pagamento quando selecionar 99 - Outros."
        )
      }

      const paymentPayload: Record<string, unknown> = {
        tPag: paymentMethod,
      }

      if (paymentMethod === OTHER_PAYMENT_METHOD_CODE) {
        paymentPayload.xPag = paymentDescription
      }

      await sdk.client.fetch(`/admin/orders/${order.id}/fiscal/emit`, {
        method: "POST",
        body: {
          payload_enviado: {
            pagamento: paymentPayload,
          },
        },
      })

      return { order, draftOrderId }
    },
    onSuccess: async ({ order }) => {
      await queryClient.invalidateQueries({
        queryKey: ["vendas", "draft-orders"],
      })
      setLastConvertedOrderId(order.id)
      setIsTrackingFiscalStatus(true)
      await queryClient.invalidateQueries({
        queryKey: ["vendas", "last-order-fiscal", order.id],
      })
      toast.success(`Pedido ${order.id} convertido e emissao fiscal iniciada.`)
    },
    onError: (error: unknown) => {
      const message =
        error instanceof Error && error.message
          ? error.message
          : "Nao foi possivel converter e iniciar a emissao fiscal."
      toast.error(message)
    },
  })

  const syncFiscalStatusMutation = useMutation({
    mutationFn: (orderId: string) =>
      sdk.client.fetch<SyncFiscalStatusResponse>(`/admin/orders/${orderId}/fiscal/sync`, {
        method: "POST",
      }),
    onSuccess: async (result, orderId) => {
      await queryClient.invalidateQueries({
        queryKey: ["vendas", "last-order-fiscal", orderId],
      })

      if (result.changed) {
        toast.success("Status fiscal sincronizado.")
      } else {
        toast.success("Sem alteracoes no status fiscal.")
      }
    },
    onError: (error: unknown) => {
      const message =
        error instanceof Error && error.message
          ? error.message
          : "Nao foi possivel sincronizar o status fiscal."
      toast.error(message)
    },
  })

  const deleteDraftOrderMutation = useMutation({
    mutationFn: (draftOrderId: string) => sdk.admin.draftOrder.delete(draftOrderId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["vendas", "draft-orders"],
      })
      toast.success("Draft order removido.")
    },
    onError: (error: unknown) => {
      const message =
        error instanceof Error && error.message
          ? error.message
          : "Nao foi possivel remover o draft_order."
      toast.error(message)
    },
  })

  const isCreatingDraftOrder = createDraftOrderMutation.isPending
  const isAnyListLoading =
    isLoadingDraftOrders ||
    isLoadingRegions ||
    isLoadingSalesChannels ||
    isLoadingCustomers

  useEffect(() => {
    if (!selectedProduct) {
      return
    }

    const hasSelectedVariant = variants.some((variant) => variant.id === form.variant_id)
    if (!hasSelectedVariant && variants.length > 0) {
      const defaultVariant = variants[0]
      const defaultUnitPrice = resolveVariantUnitPrice(
        defaultVariant,
        selectedRegion?.currency_code
      )
      setForm((previous) => ({
        ...previous,
        variant_id: defaultVariant.id,
        unit_price:
          defaultUnitPrice !== null ? `${defaultUnitPrice}` : previous.unit_price,
      }))
    }
  }, [selectedProduct, variants, form.variant_id, selectedRegion?.currency_code])

  const downloadRemoteFile = async (url: string, filename: string) => {
    try {
      const response = await fetch(url)
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`)
      }

      const blob = await response.blob()
      const objectUrl = URL.createObjectURL(blob)
      const anchor = document.createElement("a")
      anchor.href = objectUrl
      anchor.download = filename
      document.body.append(anchor)
      anchor.click()
      anchor.remove()
      URL.revokeObjectURL(objectUrl)
      toast.success(`Arquivo salvo: ${filename}`)
    } catch {
      window.open(url, "_blank", "noopener,noreferrer")
      toast.success("Arquivo aberto em nova aba para download.")
    }
  }

  return (
    <>
      <div className="flex flex-col gap-6 p-6">
        <Container className="p-0 overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-ui-border-base">
            <div className="flex flex-col gap-y-1">
              <Heading level="h1">Vendas</Heading>
              <Text size="small" className="text-ui-fg-subtle">
                Fluxo interno: criar draft_order, revisar e converter para order.
              </Text>
              <div className="pt-2 flex items-center flex-wrap gap-2">
                <Button size="small" variant="secondary" asChild>
                  <Link to="/fiscal-emitente">Configurar emitente</Link>
                </Button>
                <Button size="small" variant="secondary" asChild>
                  <Link to="/fiscal-contratos">Configurar contratos fiscais</Link>
                </Button>
              </div>
              {lastConvertedOrderId ? (
                <div className="pt-2 border border-ui-border-base rounded-md px-3 py-2">
                  <div className="flex items-center justify-between gap-3">
                    <Text size="small" leading="compact" weight="plus">
                      Pedido #{lastConvertedOrderId.slice(0, 12)}
                    </Text>
                    <Badge
                      size="2xsmall"
                      rounded="full"
                      color={fiscalStatusColor(latestFiscalDocument?.status)}
                    >
                      {fiscalStatusLabel(latestFiscalDocument?.status)}
                    </Badge>
                  </div>

                  <div className="pt-1">
                    {isLoadingLastOrderFiscal ? (
                      <Text size="xsmall" className="text-ui-fg-subtle">
                        Carregando status fiscal...
                      </Text>
                    ) : isErrorLastOrderFiscal ? (
                      <Text size="xsmall" className="text-ui-fg-subtle">
                        Nao foi possivel carregar o status fiscal deste pedido.
                      </Text>
                    ) : latestFiscalEvent ? (
                      <Text size="xsmall" className="text-ui-fg-subtle">
                        {formatDateTime(latestFiscalEvent.created_at)}:{" "}
                        {latestFiscalEvent.mensagem ?? "-"}
                      </Text>
                    ) : (
                      <Text size="xsmall" className="text-ui-fg-subtle">
                        Sem eventos fiscais registrados ainda.
                      </Text>
                    )}
                  </div>

                  <div className="pt-2 flex items-center flex-wrap gap-2">
                    <Button size="small" variant="transparent" asChild>
                      <Link to={`/orders/${lastConvertedOrderId}`}>
                        Abrir ultimo pedido convertido
                      </Link>
                    </Button>
                    <Button
                      size="small"
                      variant="secondary"
                      isLoading={syncFiscalStatusMutation.isPending}
                      disabled={syncFiscalStatusMutation.isPending}
                      onClick={() => syncFiscalStatusMutation.mutate(lastConvertedOrderId)}
                    >
                      Sincronizar status
                    </Button>
                    <Button
                      size="small"
                      variant="secondary"
                      disabled={isTerminalFiscalStatus(latestFiscalDocument?.status)}
                      onClick={() =>
                        setIsTrackingFiscalStatus((current) => !current)
                      }
                    >
                      {isTrackingFiscalStatus
                        ? "Pausar acompanhamento"
                        : "Acompanhar automatico"}
                    </Button>
                    <Text size="xsmall" className="text-ui-fg-subtle">
                      {isTrackingFiscalStatus
                        ? "Sincronizacao automatica ativa a cada 3s."
                        : isFetchingLastOrderFiscal
                          ? "Atualizando dados fiscais..."
                          : "Sincronizacao automatica pausada."}
                    </Text>
                  </div>

                  <div className="pt-3 flex flex-col gap-2">
                    <Text size="small" leading="compact" weight="plus">
                      Notas fiscais do pedido
                    </Text>
                    {latestFiscalDocuments.length === 0 ? (
                      <Text size="xsmall" className="text-ui-fg-subtle">
                        Nenhuma NF-e criada para este pedido.
                      </Text>
                    ) : (
                      latestFiscalDocuments.map((document) => {
                        const fileBaseName = buildFiscalFileBaseName(document)
                        return (
                          <div
                            key={document.id}
                            className="border border-ui-border-base rounded-md px-3 py-2 flex flex-col gap-y-2"
                          >
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex flex-col">
                                <Text size="small" leading="compact" weight="plus">
                                  NF-e {document.serie ?? "-"} / {document.numero_nf ?? "-"}
                                </Text>
                                <Text size="xsmall" className="text-ui-fg-subtle">
                                  {formatDateTime(document.created_at)}
                                </Text>
                              </div>
                              <Badge
                                size="2xsmall"
                                rounded="full"
                                color={fiscalStatusColor(document.status)}
                              >
                                {fiscalStatusLabel(document.status)}
                              </Badge>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <Button
                                size="small"
                                variant="secondary"
                                disabled={!document.url_danfe}
                                onClick={() =>
                                  document.url_danfe
                                    ? void downloadRemoteFile(
                                        document.url_danfe,
                                        `${fileBaseName}.pdf`
                                      )
                                    : undefined
                                }
                              >
                                Salvar PDF
                              </Button>
                              <Button
                                size="small"
                                variant="secondary"
                                disabled={!document.url_xml}
                                onClick={() =>
                                  document.url_xml
                                    ? void downloadRemoteFile(
                                        document.url_xml,
                                        `${fileBaseName}.xml`
                                      )
                                    : undefined
                                }
                              >
                                Salvar XML
                              </Button>
                              {!document.url_danfe || !document.url_xml ? (
                                <Text size="xsmall" className="text-ui-fg-subtle">
                                  Arquivo ainda nao disponivel para este tipo.
                                </Text>
                              ) : null}
                            </div>
                          </div>
                        )
                      })
                    )}
                  </div>
                </div>
              ) : null}
            </div>
            <Button
              size="small"
              onClick={() => setShowForm(true)}
              disabled={showForm || isAnyListLoading}
            >
              Nova Venda
            </Button>
          </div>

          {isLoadingDraftOrders ? (
            <div className="flex items-center justify-center py-10">
              <Text size="small" className="text-ui-fg-subtle">
                Carregando vendas...
              </Text>
            </div>
          ) : (
            <>
              <div className="px-6 py-4 border-b border-ui-border-base bg-ui-bg-subtle">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="flex flex-col gap-y-2">
                    <Label>Forma de pagamento da NF-e (tPag)</Label>
                    <Select
                      value={fiscalPaymentMethod}
                      onValueChange={(value) => {
                        setFiscalPaymentMethod(value)
                        if (value !== OTHER_PAYMENT_METHOD_CODE) {
                          setFiscalPaymentDescription("")
                        }
                      }}
                    >
                      <Select.Trigger>
                        <Select.Value placeholder="Selecione a forma de pagamento" />
                      </Select.Trigger>
                      <Select.Content>
                        {FISCAL_PAYMENT_OPTIONS.map((option) => (
                          <Select.Item key={option.value} value={option.value}>
                            {option.label}
                          </Select.Item>
                        ))}
                      </Select.Content>
                    </Select>
                  </div>

                  {fiscalPaymentMethod === OTHER_PAYMENT_METHOD_CODE ? (
                    <div className="flex flex-col gap-y-2">
                      <Label>Descricao da forma (xPag)</Label>
                      <Input
                        value={fiscalPaymentDescription}
                        onChange={(event) =>
                          setFiscalPaymentDescription(event.target.value)
                        }
                        placeholder="Ex.: Credito interno, Carteira da loja"
                      />
                    </div>
                  ) : null}
                </div>
                <Text size="xsmall" className="text-ui-fg-subtle pt-2 block">
                  Essa selecao sera usada no botao "Converter + NF-e".
                </Text>
              </div>

              <Table>
                <Table.Header>
                  <Table.Row>
                    <Table.HeaderCell>Draft</Table.HeaderCell>
                    <Table.HeaderCell>Status</Table.HeaderCell>
                    <Table.HeaderCell>Email</Table.HeaderCell>
                    <Table.HeaderCell>Cliente</Table.HeaderCell>
                    <Table.HeaderCell>Criado em</Table.HeaderCell>
                    <Table.HeaderCell></Table.HeaderCell>
                  </Table.Row>
                </Table.Header>
                <Table.Body>
                  {draftOrders.length === 0 ? (
                    <Table.Row>
                      <Table.Cell>
                        <Text size="small" className="text-ui-fg-subtle py-4 block text-center">
                          Nenhuma venda interna criada ainda.
                        </Text>
                      </Table.Cell>
                    </Table.Row>
                  ) : (
                    draftOrders.map((draftOrder) => (
                      <Table.Row key={draftOrder.id}>
                        <Table.Cell>
                          <Text size="small" leading="compact" weight="plus">
                            {draftOrder.display_id
                              ? `#${draftOrder.display_id}`
                              : draftOrder.id.slice(0, 12)}
                          </Text>
                          <Text size="xsmall" className="text-ui-fg-subtle font-mono">
                            {draftOrder.id}
                          </Text>
                        </Table.Cell>
                        <Table.Cell>
                          <Badge
                            size="2xsmall"
                            rounded="full"
                            color={statusColor(draftOrder.status)}
                          >
                            {statusLabel(draftOrder.status)}
                          </Badge>
                        </Table.Cell>
                        <Table.Cell>
                          <Text size="small">{draftOrder.email ?? "-"}</Text>
                        </Table.Cell>
                        <Table.Cell>
                          <Text size="small" className="font-mono">
                            {draftOrder.customer_id ? draftOrder.customer_id.slice(0, 12) : "-"}
                          </Text>
                        </Table.Cell>
                        <Table.Cell>
                          <Text size="small">{formatDateTime(draftOrder.created_at)}</Text>
                        </Table.Cell>
                        <Table.Cell>
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              size="small"
                              variant="secondary"
                              disabled={
                                convertToOrderMutation.isPending ||
                                convertAndEmitFiscalMutation.isPending ||
                                `${draftOrder.status ?? ""}`.toLowerCase() === "completed"
                              }
                              isLoading={
                                convertToOrderMutation.isPending &&
                                convertToOrderMutation.variables === draftOrder.id
                              }
                              onClick={() => convertToOrderMutation.mutate(draftOrder.id)}
                            >
                              Converter
                            </Button>
                            <Button
                              size="small"
                              disabled={
                                convertToOrderMutation.isPending ||
                                convertAndEmitFiscalMutation.isPending ||
                                `${draftOrder.status ?? ""}`.toLowerCase() === "completed"
                              }
                              isLoading={
                                convertAndEmitFiscalMutation.isPending &&
                                convertAndEmitFiscalMutation.variables?.draftOrderId ===
                                  draftOrder.id
                              }
                              onClick={() =>
                                convertAndEmitFiscalMutation.mutate({
                                  draftOrderId: draftOrder.id,
                                  paymentMethod: fiscalPaymentMethod,
                                  paymentDescription: fiscalPaymentDescription,
                                })
                              }
                            >
                              Converter + NF-e
                            </Button>
                            <Button
                              size="small"
                              variant="danger"
                              disabled={
                                deleteDraftOrderMutation.isPending ||
                                convertToOrderMutation.isPending ||
                                convertAndEmitFiscalMutation.isPending
                              }
                              isLoading={
                                deleteDraftOrderMutation.isPending &&
                                deleteDraftOrderMutation.variables === draftOrder.id
                              }
                              onClick={() => deleteDraftOrderMutation.mutate(draftOrder.id)}
                            >
                              Excluir
                            </Button>
                          </div>
                        </Table.Cell>
                      </Table.Row>
                    ))
                  )}
                </Table.Body>
              </Table>
            </>
          )}
        </Container>

        {showForm ? (
          <Container className="p-0 overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-ui-border-base">
              <Heading level="h2">Nova Venda Interna</Heading>
              <div className="flex items-center gap-2">
                <Button
                  size="small"
                  variant="secondary"
                  disabled={isCreatingDraftOrder}
                  onClick={resetForm}
                >
                  Cancelar
                </Button>
                <Button
                  size="small"
                  isLoading={isCreatingDraftOrder}
                  disabled={isCreatingDraftOrder}
                  onClick={() => createDraftOrderMutation.mutate()}
                >
                  Criar Draft
                </Button>
              </div>
            </div>

            <div className="px-6 py-6 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex flex-col gap-y-2">
                <Label>Regiao</Label>
                <Select
                  value={form.region_id}
                  onValueChange={(value) =>
                    setForm((previous) => ({ ...previous, region_id: value }))
                  }
                >
                  <Select.Trigger>
                    <Select.Value placeholder="Selecione uma regiao" />
                  </Select.Trigger>
                  <Select.Content>
                    {regions.map((region) => (
                      <Select.Item key={region.id} value={region.id}>
                        {region.name ?? region.id}
                        {region.currency_code ? ` (${region.currency_code})` : ""}
                      </Select.Item>
                    ))}
                  </Select.Content>
                </Select>
              </div>

              <div className="flex flex-col gap-y-2">
                <Label>Canal de venda</Label>
                <Select
                  value={form.sales_channel_id}
                  onValueChange={(value) =>
                    setForm((previous) => ({ ...previous, sales_channel_id: value }))
                  }
                >
                  <Select.Trigger>
                    <Select.Value placeholder="Selecione um canal" />
                  </Select.Trigger>
                  <Select.Content>
                    {salesChannels.map((salesChannel) => (
                      <Select.Item key={salesChannel.id} value={salesChannel.id}>
                        {salesChannel.name ?? salesChannel.id}
                      </Select.Item>
                    ))}
                  </Select.Content>
                </Select>
              </div>

              <div className="flex flex-col gap-y-2">
                <Label>Cliente (busca por nome/email)</Label>
                <Input
                  value={customerSearch}
                  placeholder="Digite o inicio do nome ou email"
                  onFocus={() => setIsCustomerSearchFocused(true)}
                  onBlur={() => {
                    setTimeout(() => {
                      setIsCustomerSearchFocused(false)
                    }, 120)
                  }}
                  onChange={(event) => {
                    const value = event.target.value
                    setCustomerSearch(value)
                    setForm((previous) => ({
                      ...previous,
                      customer_id: "",
                    }))
                  }}
                />
                {isCustomerSearchFocused && customerSearch.trim().length > 0 ? (
                  <div className="border border-ui-border-base rounded-md overflow-hidden">
                    {customerSuggestions.length === 0 ? (
                      <Text size="small" className="text-ui-fg-subtle px-3 py-2 block">
                        Nenhum cliente encontrado.
                      </Text>
                    ) : (
                      customerSuggestions.map((customer) => (
                        <button
                          key={customer.id}
                          type="button"
                          className="w-full text-left px-3 py-2 text-sm hover:bg-ui-bg-subtle border-b border-ui-border-base last:border-b-0"
                          onMouseDown={(event) => {
                            event.preventDefault()
                            handleSelectCustomer(customer)
                          }}
                        >
                          {getCustomerLabel(customer)}
                        </button>
                      ))
                    )}
                  </div>
                ) : null}
                {form.customer_id ? (
                  <Text size="xsmall" className="text-ui-fg-subtle">
                    Cliente selecionado: {form.customer_id}
                  </Text>
                ) : (
                  <Text size="xsmall" className="text-ui-fg-subtle">
                    Opcional. Se nao selecionar cliente, informe email.
                  </Text>
                )}
              </div>

              <div className="flex flex-col gap-y-2">
                <Label>Email</Label>
                <Input
                  value={form.email}
                  onChange={(event) =>
                    setForm((previous) => ({ ...previous, email: event.target.value }))
                  }
                  placeholder="cliente@exemplo.com"
                />
              </div>

              <div className="flex flex-col gap-y-2 md:col-span-2">
                <Label>Produto (busca por nome)</Label>
                <Input
                  value={productSearch}
                  placeholder="Digite o nome do produto"
                  onFocus={() => setIsProductSearchFocused(true)}
                  onBlur={() => {
                    setTimeout(() => {
                      setIsProductSearchFocused(false)
                    }, 120)
                  }}
                  onChange={(event) =>
                    {
                      const value = event.target.value
                      setProductSearch(value)
                      setSelectedProduct(null)
                      setForm((previous) => ({
                        ...previous,
                        variant_id: "",
                      }))
                    }
                  }
                />
                {isProductSearchFocused && productSearch.trim().length >= 2 ? (
                  <div className="border border-ui-border-base rounded-md overflow-hidden">
                    {isLoadingProductSearch ? (
                      <Text size="small" className="text-ui-fg-subtle px-3 py-2 block">
                        Buscando produtos...
                      </Text>
                    ) : productSuggestions.length === 0 ? (
                      <Text size="small" className="text-ui-fg-subtle px-3 py-2 block">
                        Nenhum produto encontrado.
                      </Text>
                    ) : (
                      productSuggestions.map((product) => (
                        <button
                          key={product.id}
                          type="button"
                          className="w-full text-left px-3 py-2 text-sm hover:bg-ui-bg-subtle border-b border-ui-border-base last:border-b-0"
                          onMouseDown={(event) => {
                            event.preventDefault()
                            handleSelectProduct(product)
                          }}
                        >
                          {getProductLabel(product)}
                        </button>
                      ))
                    )}
                  </div>
                ) : null}
                {selectedProduct ? (
                  <Text size="xsmall" className="text-ui-fg-subtle">
                    Produto selecionado: {getProductLabel(selectedProduct)}
                  </Text>
                ) : (
                  <Text size="xsmall" className="text-ui-fg-subtle">
                    Opcional. Sem produto selecionado, o draft sera criado vazio.
                  </Text>
                )}
              </div>

              <div className="flex flex-col gap-y-2">
                <Label>Quantidade</Label>
                <Input
                  type="number"
                  min={1}
                  value={form.quantity}
                  onChange={(event) =>
                    setForm((previous) => ({ ...previous, quantity: event.target.value }))
                  }
                />
              </div>

              <div className="flex flex-col gap-y-2 md:col-span-2">
                <Label>Variante</Label>
                <Select
                  value={form.variant_id}
                  onValueChange={(value) => {
                    const variant = variants.find((entry) => entry.id === value) ?? null
                    const catalogUnitPrice = resolveVariantUnitPrice(
                      variant,
                      selectedRegion?.currency_code
                    )

                    setForm((previous) => ({
                      ...previous,
                      variant_id: value,
                      unit_price:
                        catalogUnitPrice !== null
                          ? `${catalogUnitPrice}`
                          : previous.unit_price,
                    }))
                  }}
                  disabled={!selectedProduct || isLoadingVariants || variants.length === 0}
                >
                  <Select.Trigger>
                    <Select.Value
                      placeholder={
                        !selectedProduct
                          ? "Selecione um produto primeiro"
                          : isLoadingVariants
                            ? "Carregando variantes..."
                            : "Selecione uma variante"
                      }
                    />
                  </Select.Trigger>
                  <Select.Content>
                    {variants.map((variant) => (
                      <Select.Item key={variant.id} value={variant.id}>
                        {variant.title ?? variant.id}
                        {variant.sku ? ` (${variant.sku})` : ""}
                      </Select.Item>
                    ))}
                  </Select.Content>
                </Select>
              </div>

              <div className="flex flex-col gap-y-2 md:col-span-2">
                <Label>Preco unitario (opcional)</Label>
                <Input
                  type="number"
                  min={0}
                  step="0.01"
                  value={form.unit_price}
                  onChange={(event) =>
                    setForm((previous) => ({ ...previous, unit_price: event.target.value }))
                  }
                  placeholder="Ex: 49.90"
                />
                <Text size="xsmall" className="text-ui-fg-subtle">
                  Se selecionar produto + variante, o item sera adicionado no draft. Sem item, o
                  draft pode ser complementado depois.
                </Text>
                {form.variant_id ? (
                  selectedVariantCatalogPrice !== null ? (
                    <Text size="xsmall" className="text-ui-fg-subtle">
                      Preco do catalogo detectado: {selectedVariantCatalogPrice}
                      {selectedRegion?.currency_code
                        ? ` ${selectedRegion.currency_code.toUpperCase()}`
                        : ""}
                    </Text>
                  ) : (
                    <Text size="xsmall" className="text-ui-fg-subtle">
                      Essa variante nao possui preco de catalogo para a regiao/moeda atual.
                    </Text>
                  )
                ) : null}
              </div>
            </div>
          </Container>
        ) : null}
      </div>
      <Toaster />
    </>
  )
}

export const config = defineRouteConfig({
  label: "Vendas",
})

export default VendasPage
