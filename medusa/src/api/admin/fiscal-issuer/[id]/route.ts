import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { FISCAL_MODULE } from "../../../../modules/fiscal"
import FiscalModuleService from "../../../../modules/fiscal/service"
import { UpdateFiscalIssuerType } from "../validators"

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const fiscalService: FiscalModuleService = req.scope.resolve(FISCAL_MODULE)
  const fiscalIssuer = await fiscalService.retrieveFiscalIssuer(req.params.id)

  res.json({ fiscal_issuer: fiscalIssuer })
}

export const PUT = async (
  req: MedusaRequest<UpdateFiscalIssuerType>,
  res: MedusaResponse
) => {
  const fiscalService: FiscalModuleService = req.scope.resolve(FISCAL_MODULE)
  const fiscalIssuer = await fiscalService.updateFiscalIssuers({
    id: req.params.id,
    ...req.validatedBody,
  } as any)

  res.json({ fiscal_issuer: fiscalIssuer })
}

export const DELETE = async (req: MedusaRequest, res: MedusaResponse) => {
  const fiscalService: FiscalModuleService = req.scope.resolve(FISCAL_MODULE)
  await fiscalService.deleteFiscalIssuers(req.params.id)

  res.status(200).json({ id: req.params.id, object: "fiscal_issuer", deleted: true })
}
