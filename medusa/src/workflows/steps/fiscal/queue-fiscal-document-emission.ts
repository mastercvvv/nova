import { MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { FISCAL_MODULE } from "../../../modules/fiscal"
import FiscalModuleService from "../../../modules/fiscal/service"
import {
  FiscalDocumentStatus,
  FiscalEnvironment,
} from "../../../modules/fiscal/types"

export type QueueFiscalDocumentEmissionStepInput = {
  fiscal_document_id: string
  ambiente: FiscalEnvironment
  serie: string
  numero_nf: string
  nuvem_fiscal_id?: string | null
  payload_enviado?: Record<string, unknown> | null
}

type QueueFiscalDocumentEmissionStepOutput = {
  fiscal_document: Record<string, unknown>
}

type QueueFiscalDocumentEmissionCompensationInput = {
  fiscal_document_id: string
  previous_status: FiscalDocumentStatus
  previous_ambiente: FiscalEnvironment
  previous_serie: string
  previous_numero_nf: string
  previous_nuvem_fiscal_id: string | null
  previous_payload_enviado: Record<string, unknown> | null
}

export const queueFiscalDocumentEmissionStep = createStep<
  QueueFiscalDocumentEmissionStepInput,
  QueueFiscalDocumentEmissionStepOutput,
  QueueFiscalDocumentEmissionCompensationInput
>(
  "queue-fiscal-document-emission",
  async (input, { container }) => {
    const fiscalService: FiscalModuleService = container.resolve(FISCAL_MODULE)
    const fiscalDocument = await fiscalService.retrieveFiscalDocument(
      input.fiscal_document_id
    )

    if (!fiscalDocument) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        `Fiscal document ${input.fiscal_document_id} not found.`
      )
    }

    if (
      fiscalDocument.status === FiscalDocumentStatus.AUTORIZADO ||
      fiscalDocument.status === FiscalDocumentStatus.CANCELADO ||
      fiscalDocument.status === FiscalDocumentStatus.DENEGADO
    ) {
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        `Fiscal document ${fiscalDocument.id} is in terminal status ${fiscalDocument.status}.`
      )
    }

    const orderFiscalDocuments = await fiscalService.listFiscalDocuments({
      order_id: fiscalDocument.order_id,
    })

    const authorizedForOrder = orderFiscalDocuments.find(
      (document) =>
        document.id !== fiscalDocument.id &&
        document.status === FiscalDocumentStatus.AUTORIZADO
    )

    if (authorizedForOrder) {
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        `Order ${fiscalDocument.order_id} already has an authorized NF-e (${authorizedForOrder.id}).`
      )
    }

    const updateData: Record<string, unknown> = {
      id: fiscalDocument.id,
      status: FiscalDocumentStatus.PENDENTE,
      ambiente: input.ambiente,
      serie: input.serie,
      numero_nf: input.numero_nf,
    }

    if (input.nuvem_fiscal_id !== undefined) {
      updateData.nuvem_fiscal_id = input.nuvem_fiscal_id
    }

    if (input.payload_enviado !== undefined) {
      updateData.payload_enviado = input.payload_enviado
    }

    const updatedFiscalDocument = await fiscalService.updateFiscalDocuments(
      updateData
    )

    return new StepResponse(
      {
        fiscal_document:
          updatedFiscalDocument as unknown as Record<string, unknown>,
      },
      {
        fiscal_document_id: fiscalDocument.id,
        previous_status: fiscalDocument.status,
        previous_ambiente: fiscalDocument.ambiente as FiscalEnvironment,
        previous_serie: fiscalDocument.serie,
        previous_numero_nf: fiscalDocument.numero_nf,
        previous_nuvem_fiscal_id: fiscalDocument.nuvem_fiscal_id ?? null,
        previous_payload_enviado:
          (fiscalDocument.payload_enviado as Record<string, unknown> | null) ??
          null,
      }
    )
  },
  async (compensationInput, { container }) => {
    if (!compensationInput?.fiscal_document_id) {
      return
    }

    const fiscalService: FiscalModuleService = container.resolve(FISCAL_MODULE)

    await fiscalService.updateFiscalDocuments({
      id: compensationInput.fiscal_document_id,
      status: compensationInput.previous_status,
      ambiente: compensationInput.previous_ambiente,
      serie: compensationInput.previous_serie,
      numero_nf: compensationInput.previous_numero_nf,
      nuvem_fiscal_id: compensationInput.previous_nuvem_fiscal_id,
      payload_enviado: compensationInput.previous_payload_enviado,
    })
  }
)
