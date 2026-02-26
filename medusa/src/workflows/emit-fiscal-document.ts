import { Modules } from "@medusajs/framework/utils"
import {
  createWorkflow,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import {
  createRemoteLinkStep,
  emitEventStep,
} from "@medusajs/medusa/core-flows"
import { FISCAL_MODULE } from "../modules/fiscal"
import { createFiscalEventStep } from "./steps/fiscal/create-fiscal-event"
import { prepareDraftFiscalDocumentFromOrderStep } from "./steps/fiscal/prepare-draft-fiscal-document-from-order"
import { queueFiscalDocumentEmissionStep } from "./steps/fiscal/queue-fiscal-document-emission"
import { reserveNfeSequenceStep } from "./steps/fiscal/reserve-nfe-sequence"

export type EmitFiscalDocumentWorkflowInput = {
  order_id: string
  nuvem_fiscal_id?: string | null
  payload_enviado?: Record<string, unknown> | null
}

export const emitFiscalDocumentWorkflow = createWorkflow(
  "emit-fiscal-document",
  function (input: EmitFiscalDocumentWorkflowInput) {
    const prepared = prepareDraftFiscalDocumentFromOrderStep({
      order_id: input.order_id,
    })

    const linksToCreate = transform({ input, prepared }, (data) => {
      if (!data.prepared.created) {
        return []
      }

      return [
        {
          [Modules.ORDER]: {
            order_id: data.input.order_id,
          },
          [FISCAL_MODULE]: {
            fiscal_document_id: data.prepared.fiscal_document.id as string,
          },
        },
      ]
    })

    when({ linksToCreate }, (data) => data.linksToCreate.length > 0).then(() => {
      createRemoteLinkStep(linksToCreate)
    })

    const reserveInput = transform({ prepared }, (data) => ({
      fiscal_document_id: data.prepared.fiscal_document.id as string,
    }))

    const reserved = reserveNfeSequenceStep(reserveInput)

    const queueInput = transform({ input, reserved }, (data) => ({
      fiscal_document_id: data.reserved.fiscal_document_id,
      ambiente: data.reserved.ambiente,
      serie: data.reserved.serie,
      numero_nf: data.reserved.numero_nf,
      nuvem_fiscal_id: data.input.nuvem_fiscal_id,
      payload_enviado: data.input.payload_enviado,
    }))

    const queued = queueFiscalDocumentEmissionStep(queueInput)

    const fiscalEventInput = transform({ reserved }, (data) => ({
      fiscal_document_id: data.reserved.fiscal_document_id,
      status: "pendente",
      mensagem: `Solicitacao de emissao criada para NF ${data.reserved.serie}/${data.reserved.numero_nf}.`,
      raw: {
        ambiente: data.reserved.ambiente,
        serie: data.reserved.serie,
        numero_nf: data.reserved.numero_nf,
        sequence_reserved: data.reserved.reserved,
      },
    }))

    const fiscalEvent = createFiscalEventStep(fiscalEventInput)

    const emissionRequestEventData = transform({ input, reserved }, (data) => ({
      order_id: data.input.order_id,
      fiscal_document_id: data.reserved.fiscal_document_id,
      ambiente: data.reserved.ambiente,
      serie: data.reserved.serie,
      numero_nf: data.reserved.numero_nf,
      nuvem_fiscal_id: data.input.nuvem_fiscal_id ?? null,
    }))

    emitEventStep({
      eventName: "fiscal.document.emit.requested",
      data: emissionRequestEventData,
    })

    const response = transform(
      { input, prepared, reserved, queued, fiscalEvent },
      (data) => ({
        order_id: data.input.order_id,
        fiscal_document: data.queued.fiscal_document,
        fiscal_event: data.fiscalEvent.fiscal_event,
        reused: !data.prepared.created,
        sequence_reserved: data.reserved.reserved,
      })
    )

    return new WorkflowResponse(response)
  }
)
