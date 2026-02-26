import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { syncFiscalDocumentStatusWorkflow } from "../../../../../../workflows/sync-fiscal-document-status"

export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  const { result } = await syncFiscalDocumentStatusWorkflow(req.scope).run({
    input: {
      order_id: req.params.id,
    },
  })

  res.status(200).json(result)
}
