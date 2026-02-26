import {
  createWorkflow,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { createFiscalEventStep } from "./steps/fiscal/create-fiscal-event"
import { persistFiscalEmissionResultStep } from "./steps/fiscal/persist-fiscal-emission-result"
import { syncNuvemFiscalStatusStep } from "./steps/fiscal/sync-nuvem-fiscal-status"

export type SyncFiscalDocumentStatusWorkflowInput = {
  order_id: string
}

export const syncFiscalDocumentStatusWorkflow = createWorkflow(
  "sync-fiscal-document-status",
  function (input: SyncFiscalDocumentStatusWorkflowInput) {
    const synced = syncNuvemFiscalStatusStep({
      order_id: input.order_id,
    })

    const persisted = persistFiscalEmissionResultStep(synced)

    const shouldCreateEvent = transform({ synced }, (data) => {
      return !data.synced.skip_event
    })

    const eventInput = transform({ synced }, (data) => ({
      fiscal_document_id: data.synced.fiscal_document_id,
      status: data.synced.status,
      mensagem: data.synced.event_message,
      raw: data.synced.raw_response,
    }))

    when({ shouldCreateEvent }, (data) => data.shouldCreateEvent).then(() => {
      createFiscalEventStep(eventInput)
    })

    const response = transform({ input, persisted, synced }, (data) => ({
      order_id: data.input.order_id,
      fiscal_document: data.persisted.fiscal_document,
      status: data.synced.status,
      changed: !data.synced.skip_persist,
      skipped: data.synced.skip_persist,
    }))

    return new WorkflowResponse(response)
  }
)
