import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { FISCAL_MODULE } from "../../../modules/fiscal"
import FiscalModuleService from "../../../modules/fiscal/service"
import { CreateCustomerFiscalProfileType } from "./validators"

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const fiscalService: FiscalModuleService = req.scope.resolve(FISCAL_MODULE)

  const filters: Record<string, unknown> = {}
  if (req.query.customer_id) {
    filters.customer_id = req.query.customer_id
  }

  const profiles = await fiscalService.listCustomerFiscalProfiles(filters)

  res.json({ customer_fiscal_profiles: profiles })
}

export const POST = async (
  req: MedusaRequest<CreateCustomerFiscalProfileType>,
  res: MedusaResponse
) => {
  const fiscalService: FiscalModuleService = req.scope.resolve(FISCAL_MODULE)
  const query = req.scope.resolve("query")

  const customerResult = await query.graph({
    entity: "customer",
    fields: ["id"],
    filters: {
      id: req.validatedBody.customer_id,
    },
  })
  const customers = (customerResult.data ?? []) as Array<{ id: string }>

  if (customers.length === 0) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Customer ${req.validatedBody.customer_id} not found`
    )
  }

  const existingProfiles = await fiscalService.listCustomerFiscalProfiles({
    customer_id: req.validatedBody.customer_id,
  })

  if (existingProfiles.length > 0) {
    throw new MedusaError(
      MedusaError.Types.DUPLICATE_ERROR,
      `A fiscal profile already exists for customer ${req.validatedBody.customer_id}`
    )
  }

  const profile = await fiscalService.createCustomerFiscalProfiles(req.validatedBody as any)

  res.status(201).json({ customer_fiscal_profile: profile })
}
