import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { processFiscalEmissionRequestWorkflow } from "../workflows/process-fiscal-emission-request"

type FiscalDocumentEmitRequestedEventData = {
  fiscal_document_id?: string
  order_id?: string
}

export default async function fiscalDocumentEmitRequestedHandler({
  event: { data },
  container,
}: SubscriberArgs<FiscalDocumentEmitRequestedEventData>) {
  const logger = container.resolve("logger")

  if (!data?.fiscal_document_id) {
    logger.error(
      "Received fiscal.document.emit.requested without fiscal_document_id."
    )
    return
  }

  try {
    const { result } = await processFiscalEmissionRequestWorkflow(
      container
    ).run({
      input: {
        fiscal_document_id: data.fiscal_document_id,
      },
    })

    logger.info(
      `Fiscal emission processed for document ${data.fiscal_document_id} with status ${result.status}.`
    )
  } catch (error) {
    logger.error(
      `Failed to process fiscal emission for document ${
        data.fiscal_document_id
      }: ${error instanceof Error ? error.message : `${error}`}`
    )
  }
}

export const config: SubscriberConfig = {
  event: "fiscal.document.emit.requested",
}
