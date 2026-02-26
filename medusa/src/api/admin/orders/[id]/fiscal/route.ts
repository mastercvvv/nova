import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { FISCAL_MODULE } from "../../../../../modules/fiscal"
import FiscalModuleService from "../../../../../modules/fiscal/service"

type RecordWithTimestamp = {
  created_at?: Date | string | null
}

type FiscalEventResponse = RecordWithTimestamp &
  Record<string, unknown> & {
  id: string
}

type FiscalDocumentResponse = RecordWithTimestamp &
  Record<string, unknown> & {
  id: string
  events?: FiscalEventResponse[]
}

const toTimestamp = (value: Date | string | null | undefined) => {
  if (!value) {
    return 0
  }

  if (value instanceof Date) {
    return value.getTime()
  }

  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) {
    return 0
  }

  return parsed.getTime()
}

const sortByCreatedAtDesc = <T extends RecordWithTimestamp>(items: T[]) => {
  return [...items].sort(
    (left, right) =>
      toTimestamp(right.created_at ?? null) - toTimestamp(left.created_at ?? null)
  )
}

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const fiscalService: FiscalModuleService = req.scope.resolve(FISCAL_MODULE)

  const fiscalDocumentsRaw = await fiscalService.listFiscalDocuments({
    order_id: req.params.id,
  })

  const fiscalDocuments = sortByCreatedAtDesc(
    (fiscalDocumentsRaw as unknown as FiscalDocumentResponse[]).map((document) => ({
      ...document,
      events: [],
    }))
  )

  const fiscalDocumentsWithEvents: FiscalDocumentResponse[] = []

  for (const document of fiscalDocuments) {
    const events = await fiscalService.listFiscalEvents({
      fiscal_document_id: document.id,
    })

    fiscalDocumentsWithEvents.push({
      ...document,
      events: sortByCreatedAtDesc(events as unknown as FiscalEventResponse[]),
    })
  }

  const latestFiscalDocument = fiscalDocumentsWithEvents[0] ?? null
  const latestFiscalEvents = latestFiscalDocument?.events ?? []

  res.json({
    order_id: req.params.id,
    fiscal_document: latestFiscalDocument,
    fiscal_events: latestFiscalEvents,
    fiscal_documents: fiscalDocumentsWithEvents,
  })
}
