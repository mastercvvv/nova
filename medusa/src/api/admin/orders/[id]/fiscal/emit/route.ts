import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { EmitFiscalDocumentType } from "../../../fiscal/validators"
import { emitFiscalDocumentWorkflow } from "../../../../../../workflows/emit-fiscal-document"

export const POST = async (
  req: MedusaRequest<EmitFiscalDocumentType>,
  res: MedusaResponse
) => {
  const { result } = await emitFiscalDocumentWorkflow(req.scope).run({
    input: {
      order_id: req.params.id,
      nuvem_fiscal_id: req.validatedBody.nuvem_fiscal_id,
      payload_enviado: req.validatedBody.payload_enviado,
    },
  })

  res.status(200).json(result)
}
