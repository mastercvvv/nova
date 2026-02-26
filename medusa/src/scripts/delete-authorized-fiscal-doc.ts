import { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { FISCAL_MODULE } from "../modules/fiscal"
import FiscalModuleService from "../modules/fiscal/service"

type FiscalDocumentLike = {
  id: string
  status?: string | null
}

type FiscalEventLike = {
  id: string
}

export default async function deleteAuthorizedFiscalDoc({
  container,
}: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const fiscalService: FiscalModuleService = container.resolve(FISCAL_MODULE)

  const orderId = `${process.env.ORDER_ID ?? ""}`.trim()
  if (!orderId) {
    throw new Error("ORDER_ID is required.")
  }

  const fiscalDocs = (await fiscalService.listFiscalDocuments({
    order_id: orderId,
  })) as unknown as FiscalDocumentLike[]

  const authorizedDocs = fiscalDocs.filter(
    (doc) => `${doc.status ?? ""}`.trim().toLowerCase() === "autorizado"
  )

  if (authorizedDocs.length === 0) {
    logger.info(`No authorized fiscal document found for order ${orderId}.`)
    return
  }

  for (const doc of authorizedDocs) {
    const events = (await fiscalService.listFiscalEvents({
      fiscal_document_id: doc.id,
    })) as unknown as FiscalEventLike[]

    if (events.length > 0) {
      await fiscalService.deleteFiscalEvents(events.map((event) => event.id))
    }
  }

  await fiscalService.deleteFiscalDocuments(authorizedDocs.map((doc) => doc.id))
  logger.info(
    `Deleted ${authorizedDocs.length} authorized fiscal document(s) for order ${orderId}.`
  )
}

