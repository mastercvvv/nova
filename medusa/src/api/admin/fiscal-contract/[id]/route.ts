import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { FISCAL_MODULE } from "../../../../modules/fiscal"
import FiscalModuleService from "../../../../modules/fiscal/service"
import { UpdateFiscalContractType } from "../validators"

const deactivateActiveContracts = async (
  fiscalService: FiscalModuleService,
  exceptId: string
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
  const fiscalContract = await fiscalService.retrieveFiscalContract(req.params.id)

  res.json({ fiscal_contract: fiscalContract })
}

export const PUT = async (
  req: MedusaRequest<UpdateFiscalContractType>,
  res: MedusaResponse
) => {
  const fiscalService: FiscalModuleService = req.scope.resolve(FISCAL_MODULE)

  if (req.validatedBody.ativo === true) {
    await deactivateActiveContracts(fiscalService, req.params.id)
  }

  const fiscalContract = await fiscalService.updateFiscalContracts({
    id: req.params.id,
    ...req.validatedBody,
  } as any)

  res.json({ fiscal_contract: fiscalContract })
}

export const DELETE = async (req: MedusaRequest, res: MedusaResponse) => {
  const fiscalService: FiscalModuleService = req.scope.resolve(FISCAL_MODULE)
  const fiscalContract = await fiscalService.retrieveFiscalContract(req.params.id)

  if (fiscalContract?.ativo) {
    const activeContracts = await fiscalService.listFiscalContracts({ ativo: true })
    if (activeContracts.length <= 1) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "Nao e permitido excluir o unico contrato fiscal ativo."
      )
    }
  }

  await fiscalService.deleteFiscalContracts(req.params.id)

  res.status(200).json({ id: req.params.id, object: "fiscal_contract", deleted: true })
}
