import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { FISCAL_MODULE } from "../../../../modules/fiscal"
import FiscalModuleService from "../../../../modules/fiscal/service"
import { resolveIssuerIbgeCodes } from "../resolve-issuer-ibge"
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
  const currentIssuer = await fiscalService.retrieveFiscalIssuer(req.params.id)
  const resolvedIbgeCodes = await resolveIssuerIbgeCodes({
    codigo_ibge_municipio:
      req.validatedBody.codigo_ibge_municipio ?? currentIssuer.codigo_ibge_municipio,
    codigo_ibge_uf: req.validatedBody.codigo_ibge_uf ?? currentIssuer.codigo_ibge_uf,
    cep: req.validatedBody.cep ?? currentIssuer.cep,
    uf: req.validatedBody.uf ?? currentIssuer.uf,
  })

  const fiscalIssuer = await fiscalService.updateFiscalIssuers({
    id: req.params.id,
    ...req.validatedBody,
    ...resolvedIbgeCodes,
  } as any)

  res.json({ fiscal_issuer: fiscalIssuer })
}

export const DELETE = async (req: MedusaRequest, res: MedusaResponse) => {
  const fiscalService: FiscalModuleService = req.scope.resolve(FISCAL_MODULE)
  await fiscalService.deleteFiscalIssuers(req.params.id)

  res.status(200).json({ id: req.params.id, object: "fiscal_issuer", deleted: true })
}
