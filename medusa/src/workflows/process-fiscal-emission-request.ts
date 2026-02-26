import {
  createWorkflow,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { createFiscalEventStep } from "./steps/fiscal/create-fiscal-event"
import { executeNuvemFiscalEmissionStep } from "./steps/fiscal/execute-nuvem-fiscal-emission"
import { persistFiscalEmissionResultStep } from "./steps/fiscal/persist-fiscal-emission-result"

export type ProcessFiscalEmissionRequestWorkflowInput = {
  fiscal_document_id: string
}

export const processFiscalEmissionRequestWorkflow = createWorkflow(
  "process-fiscal-emission-request",
  function (input: ProcessFiscalEmissionRequestWorkflowInput) {
    const emissionResult = executeNuvemFiscalEmissionStep({
      fiscal_document_id: input.fiscal_document_id,
    })

    const persisted = persistFiscalEmissionResultStep(emissionResult)

    const shouldCreateEvent = transform({ emissionResult }, (data) => {
      return !data.emissionResult.skip_event
    })

    const eventInput = transform({ emissionResult }, (data) => ({
      fiscal_document_id: data.emissionResult.fiscal_document_id,
      status: data.emissionResult.status,
      mensagem: data.emissionResult.event_message,
      raw: data.emissionResult.raw_response,
    }))

    when({ shouldCreateEvent }, (data) => data.shouldCreateEvent).then(() => {
      createFiscalEventStep(eventInput)
    })

    const response = transform({ emissionResult, persisted }, (data) => ({
      fiscal_document: data.persisted.fiscal_document,
      status: data.emissionResult.status,
      skipped: data.emissionResult.skip_event,
      message: data.emissionResult.event_message,
    }))

    return new WorkflowResponse(response)
  }
)
