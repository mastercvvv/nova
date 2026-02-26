import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { FISCAL_MODULE } from "../../../../modules/fiscal"
import FiscalModuleService from "../../../../modules/fiscal/service"
import { UpdateProductFiscalProfileType } from "../validators"

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const fiscalService: FiscalModuleService = req.scope.resolve(FISCAL_MODULE)

  const profile = await fiscalService.retrieveProductFiscalProfile(req.params.id)

  res.json({ product_fiscal_profile: profile })
}

export const PUT = async (
  req: MedusaRequest<UpdateProductFiscalProfileType>,
  res: MedusaResponse
) => {
  const fiscalService: FiscalModuleService = req.scope.resolve(FISCAL_MODULE)

  const profile = await fiscalService.updateProductFiscalProfiles({
    id: req.params.id,
    ...req.validatedBody,
  })

  res.json({ product_fiscal_profile: profile })
}

export const DELETE = async (req: MedusaRequest, res: MedusaResponse) => {
  const fiscalService: FiscalModuleService = req.scope.resolve(FISCAL_MODULE)

  await fiscalService.deleteProductFiscalProfiles(req.params.id)

  res.status(200).json({ id: req.params.id, object: "product_fiscal_profile", deleted: true })
}
