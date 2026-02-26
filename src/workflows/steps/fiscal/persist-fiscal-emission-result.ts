import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { FISCAL_MODULE } from "../../../modules/fiscal"
import FiscalModuleService from "../../../modules/fiscal/service"
import { FiscalDocumentStatus } from "../../../modules/fiscal/types"
import { ExecuteNuvemFiscalEmissionStepOutput } from "./execute-nuvem-fiscal-emission"

export type PersistFiscalEmissionResultStepInput =
  ExecuteNuvemFiscalEmissionStepOutput

type PersistFiscalEmissionResultStepOutput = {
  fiscal_document: Record<string, unknown>
}

type PersistFiscalEmissionResultCompensationInput = {
  fiscal_document_id: string
  previous_status: FiscalDocumentStatus
  previous_mensagem_erro: string | null
  previous_payload_enviado: Record<string, unknown> | null
  previous_raw_response: Record<string, unknown> | null
  previous_nuvem_fiscal_id: string | null
  previous_chave_acesso: string | null
  previous_protocolo: string | null
  previous_url_danfe: string | null
  previous_url_xml: string | null
  previous_snapshot_emitente: Record<string, unknown> | null
  previous_snapshot_destinatario: Record<string, unknown> | null
}

export const persistFiscalEmissionResultStep = createStep<
  PersistFiscalEmissionResultStepInput,
  PersistFiscalEmissionResultStepOutput,
  PersistFiscalEmissionResultCompensationInput
>(
  "persist-fiscal-emission-result",
  async (input, { container }) => {
    const fiscalService: FiscalModuleService = container.resolve(FISCAL_MODULE)
    const fiscalDocument = await fiscalService.retrieveFiscalDocument(
      input.fiscal_document_id
    )

    if (input.skip_persist) {
      return new StepResponse({
        fiscal_document: fiscalDocument as unknown as Record<string, unknown>,
      })
    }

    const updatedFiscalDocument = await fiscalService.updateFiscalDocuments({
      id: input.fiscal_document_id,
      status: input.status,
      mensagem_erro: input.mensagem_erro,
      payload_enviado: input.payload_enviado,
      raw_response: input.raw_response,
      nuvem_fiscal_id: input.nuvem_fiscal_id,
      chave_acesso: input.chave_acesso,
      protocolo: input.protocolo,
      url_danfe: input.url_danfe,
      url_xml: input.url_xml,
      snapshot_emitente: input.snapshot_emitente,
      snapshot_destinatario: input.snapshot_destinatario,
    })

    return new StepResponse(
      {
        fiscal_document:
          updatedFiscalDocument as unknown as Record<string, unknown>,
      },
      {
        fiscal_document_id: fiscalDocument.id,
        previous_status: fiscalDocument.status,
        previous_mensagem_erro: fiscalDocument.mensagem_erro ?? null,
        previous_payload_enviado:
          (fiscalDocument.payload_enviado as Record<string, unknown> | null) ??
          null,
        previous_raw_response:
          (fiscalDocument.raw_response as Record<string, unknown> | null) ?? null,
        previous_nuvem_fiscal_id: fiscalDocument.nuvem_fiscal_id ?? null,
        previous_chave_acesso: fiscalDocument.chave_acesso ?? null,
        previous_protocolo: fiscalDocument.protocolo ?? null,
        previous_url_danfe: fiscalDocument.url_danfe ?? null,
        previous_url_xml: fiscalDocument.url_xml ?? null,
        previous_snapshot_emitente:
          (fiscalDocument.snapshot_emitente as Record<string, unknown> | null) ??
          null,
        previous_snapshot_destinatario:
          (fiscalDocument.snapshot_destinatario as Record<string, unknown> | null) ??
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
      mensagem_erro: compensationInput.previous_mensagem_erro,
      payload_enviado: compensationInput.previous_payload_enviado,
      raw_response: compensationInput.previous_raw_response,
      nuvem_fiscal_id: compensationInput.previous_nuvem_fiscal_id,
      chave_acesso: compensationInput.previous_chave_acesso,
      protocolo: compensationInput.previous_protocolo,
      url_danfe: compensationInput.previous_url_danfe,
      url_xml: compensationInput.previous_url_xml,
      snapshot_emitente: compensationInput.previous_snapshot_emitente,
      snapshot_destinatario: compensationInput.previous_snapshot_destinatario,
    })
  }
)
