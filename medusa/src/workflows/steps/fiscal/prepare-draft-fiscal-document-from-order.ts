import { MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { FISCAL_MODULE } from "../../../modules/fiscal"
import FiscalModuleService from "../../../modules/fiscal/service"
import { FiscalDocumentStatus } from "../../../modules/fiscal/types"

type OrderLineItemInput = {
  id: string
  title?: string | null
  quantity: number
  variant_id?: string | null
  product_id?: string | null
  variant_sku?: string | null
  unit_price?: number | null
  total?: number | null
}

type OrderInput = {
  id: string
  display_id?: string | null
  currency_code?: string | null
  email?: string | null
  customer_id?: string | null
  shipping_address?: Record<string, unknown> | null
  billing_address?: Record<string, unknown> | null
  items: OrderLineItemInput[]
}

export type PrepareDraftFiscalDocumentFromOrderStepInput = {
  order_id: string
}

type PrepareDraftFiscalDocumentFromOrderStepOutput = {
  fiscal_document: Record<string, unknown>
  created: boolean
}

type PrepareDraftFiscalDocumentFromOrderCompensationInput = {
  fiscal_document_id: string
}

export const prepareDraftFiscalDocumentFromOrderStep = createStep<
  PrepareDraftFiscalDocumentFromOrderStepInput,
  PrepareDraftFiscalDocumentFromOrderStepOutput,
  PrepareDraftFiscalDocumentFromOrderCompensationInput
>(
  "prepare-draft-fiscal-document-from-order",
  async (
    input: PrepareDraftFiscalDocumentFromOrderStepInput,
    { container }
  ) => {
    const fiscalService: FiscalModuleService = container.resolve(FISCAL_MODULE)
    const query = container.resolve("query")
    const orderResult = await query.graph({
      entity: "order",
      fields: [
        "id",
        "display_id",
        "currency_code",
        "email",
        "customer_id",
        "shipping_address.*",
        "billing_address.*",
        "items.id",
        "items.title",
        "items.quantity",
        "items.variant_id",
        "items.product_id",
        "items.variant_sku",
        "items.unit_price",
        "items.total",
      ],
      filters: {
        id: input.order_id,
      },
    })

    const order = ((orderResult.data ?? []) as OrderInput[])[0]

    if (!order) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        `Order ${input.order_id} not found.`
      )
    }

    const items = order.items ?? []

    if (items.length === 0) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Order ${order.id} has no line items.`
      )
    }

    const variantIds = items
      .map((item) => item.variant_id)
      .filter((variantId): variantId is string => Boolean(variantId))

    if (variantIds.length !== items.length) {
      const itemIdsWithoutVariant = items
        .filter((item) => !item.variant_id)
        .map((item) => item.id)

      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Order ${order.id} has line item(s) without variant_id: ${itemIdsWithoutVariant.join(", ")}`
      )
    }

    const uniqueVariantIds = Array.from(new Set(variantIds))
    const productFiscalProfiles = await fiscalService.listProductFiscalProfiles({
      variant_id: uniqueVariantIds,
    })
    const profileByVariantId = new Map(
      productFiscalProfiles.map((profile) => [profile.variant_id, profile])
    )
    const missingVariantIds = uniqueVariantIds.filter(
      (variantId) => !profileByVariantId.has(variantId)
    )

    if (missingVariantIds.length > 0) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Missing fiscal profile for variant(s): ${missingVariantIds.join(", ")}`
      )
    }

    const existingDocuments = await fiscalService.listFiscalDocuments({
      order_id: order.id,
    })

    const existingAuthorized = existingDocuments.find(
      (document) => document.status === FiscalDocumentStatus.AUTORIZADO
    )

    if (existingAuthorized) {
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        `Order ${order.id} already has an authorized NF-e (${existingAuthorized.id}).`
      )
    }

    const reusableDraft = existingDocuments.find(
      (document) =>
        document.status === FiscalDocumentStatus.RASCUNHO ||
        document.status === FiscalDocumentStatus.PENDENTE
    )

    if (reusableDraft) {
      return new StepResponse({
        fiscal_document: reusableDraft as unknown as Record<string, unknown>,
        created: false,
      } satisfies PrepareDraftFiscalDocumentFromOrderStepOutput, {
        fiscal_document_id: "",
      } satisfies PrepareDraftFiscalDocumentFromOrderCompensationInput)
    }

    const activeContracts = await fiscalService.listFiscalContracts({ ativo: true })
    const activeContract = activeContracts[0]

    if (!activeContract) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "No active fiscal contract found."
      )
    }

    const snapshotItems = items.map((item) => {
      const profile = profileByVariantId.get(item.variant_id as string)

      return {
        order_item_id: item.id,
        variant_id: item.variant_id,
        product_id: item.product_id,
        title: item.title,
        sku: item.variant_sku,
        quantity: item.quantity,
        unit_price: item.unit_price,
        total: item.total,
        fiscal_profile: profile,
      } as unknown as Record<string, unknown>
    })

    const fiscalDocument = await fiscalService.createFiscalDocuments({
      order_id: order.id,
      serie: activeContract.serie,
      numero_nf: "0",
      status: FiscalDocumentStatus.RASCUNHO,
      ambiente: activeContract.ambiente,
      referencia: `order_${order.id}`,
      snapshot_destinatario: order.shipping_address ?? order.billing_address ?? null,
      snapshot_itens: {
        items: snapshotItems,
      },
    })

    return new StepResponse(
      {
        fiscal_document: fiscalDocument as unknown as Record<string, unknown>,
        created: true,
      } satisfies PrepareDraftFiscalDocumentFromOrderStepOutput,
      {
        fiscal_document_id: fiscalDocument.id,
      } satisfies PrepareDraftFiscalDocumentFromOrderCompensationInput
    )
  },
  async (
    compensationInput: PrepareDraftFiscalDocumentFromOrderCompensationInput | undefined,
    { container }
  ) => {
    if (!compensationInput?.fiscal_document_id) {
      return
    }

    const fiscalService: FiscalModuleService = container.resolve(FISCAL_MODULE)
    await fiscalService.deleteFiscalDocuments(compensationInput.fiscal_document_id)
  }
)
