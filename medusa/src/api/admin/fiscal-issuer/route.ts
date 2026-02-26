import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { FISCAL_MODULE } from "../../../modules/fiscal"
import FiscalModuleService from "../../../modules/fiscal/service"
import { resolveIssuerIbgeCodes } from "./resolve-issuer-ibge"
import { CreateFiscalIssuerType } from "./validators"

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const fiscalService: FiscalModuleService = req.scope.resolve(FISCAL_MODULE)
  const issuers = await fiscalService.listFiscalIssuers({})

  res.json({ fiscal_issuers: issuers })
}

export const POST = async (
  req: MedusaRequest<CreateFiscalIssuerType>,
  res: MedusaResponse
) => {
  const fiscalService: FiscalModuleService = req.scope.resolve(FISCAL_MODULE)
  const existingIssuers = await fiscalService.listFiscalIssuers({})

  if (existingIssuers.length > 0) {
    throw new MedusaError(
      MedusaError.Types.DUPLICATE_ERROR,
      "A fiscal issuer already exists. Update the existing record."
    )
  }

  const resolvedIbgeCodes = await resolveIssuerIbgeCodes({
    codigo_ibge_municipio: req.validatedBody.codigo_ibge_municipio,
    codigo_ibge_uf: req.validatedBody.codigo_ibge_uf,
    cep: req.validatedBody.cep,
    uf: req.validatedBody.uf,
  })

  const fiscalIssuer = await fiscalService.createFiscalIssuers({
    ...req.validatedBody,
    ...resolvedIbgeCodes,
  } as any)

  res.status(201).json({ fiscal_issuer: fiscalIssuer })
}
