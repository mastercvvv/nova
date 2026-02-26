import { MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { FISCAL_MODULE } from "../../../modules/fiscal"
import FiscalModuleService from "../../../modules/fiscal/service"
import {
  FiscalDocumentStatus,
  FiscalEnvironment,
} from "../../../modules/fiscal/types"

type ReserveNfeSequenceStepInput = {
  fiscal_document_id: string
}

type ReserveNfeSequenceStepOutput = {
  fiscal_document_id: string
  ambiente: FiscalEnvironment
  serie: string
  numero_nf: string
  reserved: boolean
}

type ReserveNfeSequenceStepCompensationInput = {
  sequence_id?: string
  previous_next_number?: number
  created_sequence?: boolean
}

export const reserveNfeSequenceStep = createStep<
  ReserveNfeSequenceStepInput,
  ReserveNfeSequenceStepOutput,
  ReserveNfeSequenceStepCompensationInput
>(
  "reserve-nfe-sequence",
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

    if (fiscalDocument.numero_nf && fiscalDocument.numero_nf !== "0") {
      return new StepResponse(
        {
          fiscal_document_id: fiscalDocument.id,
          ambiente: fiscalDocument.ambiente as FiscalEnvironment,
          serie: fiscalDocument.serie,
          numero_nf: fiscalDocument.numero_nf,
          reserved: false,
        },
        {}
      )
    }

    let ambiente = fiscalDocument.ambiente as FiscalEnvironment
    let serie = fiscalDocument.serie

    if (!ambiente || !serie) {
      const activeContracts = await fiscalService.listFiscalContracts({ ativo: true })
      const activeContract = activeContracts[0]

      if (!activeContract) {
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          "No active fiscal contract found."
        )
      }

      ambiente = activeContract.ambiente
      serie = activeContract.serie
    }

    const sequences = await fiscalService.listFiscalSequences({
      ambiente,
      serie,
    })
    const sequence = sequences[0]

    if (!sequence) {
      const createdSequence = await fiscalService.createFiscalSequences({
        ambiente,
        serie,
        proximo_numero: 2,
      })

      return new StepResponse(
        {
          fiscal_document_id: fiscalDocument.id,
          ambiente,
          serie,
          numero_nf: "1",
          reserved: true,
        },
        {
          sequence_id: createdSequence.id,
          previous_next_number: 1,
          created_sequence: true,
        }
      )
    }

    const reservedNumber = sequence.proximo_numero

    await fiscalService.updateFiscalSequences({
      id: sequence.id,
      proximo_numero: reservedNumber + 1,
    })

    return new StepResponse(
      {
        fiscal_document_id: fiscalDocument.id,
        ambiente,
        serie,
        numero_nf: `${reservedNumber}`,
        reserved: true,
      },
      {
        sequence_id: sequence.id,
        previous_next_number: reservedNumber,
        created_sequence: false,
      }
    )
  },
  async (compensationInput, { container }) => {
    if (!compensationInput?.sequence_id) {
      return
    }

    const fiscalService: FiscalModuleService = container.resolve(FISCAL_MODULE)

    if (compensationInput.created_sequence) {
      await fiscalService.deleteFiscalSequences(compensationInput.sequence_id)
      return
    }

    if (typeof compensationInput.previous_next_number === "number") {
      await fiscalService.updateFiscalSequences({
        id: compensationInput.sequence_id,
        proximo_numero: compensationInput.previous_next_number,
      })
    }
  }
)
