import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { FISCAL_MODULE } from "../../../modules/fiscal"
import FiscalModuleService from "../../../modules/fiscal/service"

export type CreateFiscalEventStepInput = {
  fiscal_document_id: string
  status: string
  mensagem?: string | null
  raw?: Record<string, unknown> | null
}

type CreateFiscalEventStepOutput = {
  fiscal_event: Record<string, unknown>
}

type CreateFiscalEventStepCompensationInput = {
  fiscal_event_id: string
}

export const createFiscalEventStep = createStep<
  CreateFiscalEventStepInput,
  CreateFiscalEventStepOutput,
  CreateFiscalEventStepCompensationInput
>(
  "create-fiscal-event",
  async (input, { container }) => {
    const fiscalService: FiscalModuleService = container.resolve(FISCAL_MODULE)

    const fiscalEvent = await fiscalService.createFiscalEvents({
      fiscal_document_id: input.fiscal_document_id,
      status: input.status,
      mensagem: input.mensagem ?? null,
      raw: input.raw ?? null,
    })

    return new StepResponse(
      {
        fiscal_event: fiscalEvent as unknown as Record<string, unknown>,
      },
      {
        fiscal_event_id: fiscalEvent.id,
      }
    )
  },
  async (compensationInput, { container }) => {
    if (!compensationInput?.fiscal_event_id) {
      return
    }

    const fiscalService: FiscalModuleService = container.resolve(FISCAL_MODULE)
    await fiscalService.deleteFiscalEvents(compensationInput.fiscal_event_id)
  }
)
