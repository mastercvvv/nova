import { Modules } from "@medusajs/framework/utils"
import {
  createWorkflow,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import {
  createRemoteLinkStep,
} from "@medusajs/medusa/core-flows"
import { FISCAL_MODULE } from "../modules/fiscal"
import { prepareDraftFiscalDocumentFromOrderStep } from "./steps/fiscal/prepare-draft-fiscal-document-from-order"

export type PrepareFiscalDocumentFromOrderWorkflowInput = {
  order_id: string
}

export const prepareFiscalDocumentFromOrderWorkflow = createWorkflow(
  "prepare-fiscal-document-from-order",
  function (input: PrepareFiscalDocumentFromOrderWorkflowInput) {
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
            fiscal_document_id: data.prepared.fiscal_document.id,
          },
        },
      ]
    })

    when({ linksToCreate }, (data) => data.linksToCreate.length > 0).then(() => {
      createRemoteLinkStep(linksToCreate)
    })

    const response = transform({ input, prepared }, (data) => ({
      order_id: data.input.order_id,
      fiscal_document: data.prepared.fiscal_document,
      reused: !data.prepared.created,
    }))

    return new WorkflowResponse(response)
  }
)
