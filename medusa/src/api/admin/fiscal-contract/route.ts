import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { FISCAL_MODULE } from "../../../modules/fiscal"
import FiscalModuleService from "../../../modules/fiscal/service"
import { CreateFiscalContractType } from "./validators"

const toOptionalBoolean = (value: unknown) => {
  if (typeof value === "boolean") {
    return value
  }

  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase()
    if (normalized === "true" || normalized === "1") {
      return true
    }

    if (normalized === "false" || normalized === "0") {
      return false
    }
  }

  return undefined
}

const deactivateActiveContracts = async (
  fiscalService: FiscalModuleService,
  exceptId?: string
) => {
  const activeContracts = await fiscalService.listFiscalContracts({ ativo: true })

  await Promise.all(
    activeContracts
      .filter((contract) => contract.id !== exceptId)
      .map((contract) =>
        fiscalService.updateFiscalContracts({
          id: contract.id,
          ativo: false,
        })
      )
  )
}

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const fiscalService: FiscalModuleService = req.scope.resolve(FISCAL_MODULE)
  const ativo = toOptionalBoolean(req.query.ativo)
  const filters: Record<string, unknown> = {}

  if (ativo !== undefined) {
    filters.ativo = ativo
  }

  const contracts = await fiscalService.listFiscalContracts(filters)

  res.json({ fiscal_contracts: contracts })
}

export const POST = async (
  req: MedusaRequest<CreateFiscalContractType>,
  res: MedusaResponse
) => {
  const fiscalService: FiscalModuleService = req.scope.resolve(FISCAL_MODULE)

  if (req.validatedBody.ativo) {
    await deactivateActiveContracts(fiscalService)
  }

  const fiscalContract = await fiscalService.createFiscalContracts(req.validatedBody as any)

  res.status(201).json({ fiscal_contract: fiscalContract })
}
