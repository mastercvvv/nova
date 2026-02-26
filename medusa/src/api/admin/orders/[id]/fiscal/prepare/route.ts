import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { prepareFiscalDocumentFromOrderWorkflow } from "../../../../../../workflows/prepare-fiscal-document-from-order"

export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  const { result } = await prepareFiscalDocumentFromOrderWorkflow(req.scope).run({
    input: {
      order_id: req.params.id,
    },
  })

  res.status(200).json(result)
}
