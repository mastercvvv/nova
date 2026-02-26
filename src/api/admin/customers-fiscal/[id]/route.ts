import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { FISCAL_MODULE } from "../../../../modules/fiscal"
import FiscalModuleService from "../../../../modules/fiscal/service"
import { UpdateCustomerFiscalProfileType } from "../validators"

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const fiscalService: FiscalModuleService = req.scope.resolve(FISCAL_MODULE)

  const profile = await fiscalService.retrieveCustomerFiscalProfile(req.params.id)

  res.json({ customer_fiscal_profile: profile })
}

export const PUT = async (
  req: MedusaRequest<UpdateCustomerFiscalProfileType>,
  res: MedusaResponse
) => {
  const fiscalService: FiscalModuleService = req.scope.resolve(FISCAL_MODULE)

  const profile = await fiscalService.updateCustomerFiscalProfiles({
    id: req.params.id,
    ...req.validatedBody,
  } as any)

  res.json({ customer_fiscal_profile: profile })
}

export const DELETE = async (req: MedusaRequest, res: MedusaResponse) => {
  const fiscalService: FiscalModuleService = req.scope.resolve(FISCAL_MODULE)

  await fiscalService.deleteCustomerFiscalProfiles(req.params.id)

  res.status(200).json({ id: req.params.id, object: "customer_fiscal_profile", deleted: true })
}
