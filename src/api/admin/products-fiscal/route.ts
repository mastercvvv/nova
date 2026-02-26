import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { FISCAL_MODULE } from "../../../modules/fiscal"
import FiscalModuleService from "../../../modules/fiscal/service"
import { CreateProductFiscalProfileType } from "./validators"

const parseQueryIds = (value: unknown) => {
  if (!value) {
    return []
  }

  const values = Array.isArray(value) ? value : [value]

  return values
    .flatMap((entry) => `${entry}`.split(","))
    .map((entry) => entry.trim())
    .filter(Boolean)
}

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const fiscalService: FiscalModuleService = req.scope.resolve(FISCAL_MODULE)
  const query = req.scope.resolve("query")
  const variantIds = new Set<string>()

  parseQueryIds(req.query.variant_id).forEach((id) => variantIds.add(id))
  parseQueryIds(req.query.variant_ids).forEach((id) => variantIds.add(id))

  const productId =
    typeof req.query.product_id === "string" ? req.query.product_id : undefined

  if (productId) {
    const result = await query.graph({
      entity: "product_variant",
      fields: ["id"],
      filters: {
        product_id: productId,
      },
    })

    const productVariants = (result.data ?? []) as Array<{ id: string }>
    productVariants.forEach((variant) => variantIds.add(variant.id))
  }

  const filters: Record<string, unknown> = {}
  if (variantIds.size > 0) {
    filters.variant_id = Array.from(variantIds)
  }

  const profiles = await fiscalService.listProductFiscalProfiles(filters)

  res.json({ product_fiscal_profiles: profiles })
}

export const POST = async (
  req: MedusaRequest<CreateProductFiscalProfileType>,
  res: MedusaResponse
) => {
  const fiscalService: FiscalModuleService = req.scope.resolve(FISCAL_MODULE)
  const query = req.scope.resolve("query")
  const link = req.scope.resolve("link")

  const variantResult = await query.graph({
    entity: "product_variant",
    fields: ["id"],
    filters: {
      id: req.validatedBody.variant_id,
    },
  })

  const variants = (variantResult.data ?? []) as Array<{ id: string }>

  if (variants.length === 0) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Variant ${req.validatedBody.variant_id} not found`
    )
  }

  const existingProfiles = await fiscalService.listProductFiscalProfiles({
    variant_id: req.validatedBody.variant_id,
  })

  if (existingProfiles.length > 0) {
    throw new MedusaError(
      MedusaError.Types.DUPLICATE_ERROR,
      `A fiscal profile already exists for variant ${req.validatedBody.variant_id}`
    )
  }

  const profile = await fiscalService.createProductFiscalProfiles(req.validatedBody)

  try {
    await link.create({
      [Modules.PRODUCT]: {
        product_variant_id: req.validatedBody.variant_id,
      },
      [FISCAL_MODULE]: {
        product_fiscal_profile_id: profile.id,
      },
    })
  } catch (error) {
    await fiscalService.deleteProductFiscalProfiles(profile.id)
    throw error
  }

  res.status(201).json({ product_fiscal_profile: profile })
}
