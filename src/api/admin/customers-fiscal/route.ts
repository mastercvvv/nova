import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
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

  const profile = await fiscalService.createCustomerFiscalProfiles(req.validatedBody as any)

  res.status(201).json({ customer_fiscal_profile: profile })
}
