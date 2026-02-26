import { z } from "@medusajs/framework/zod"

export const EmitFiscalDocumentSchema = z.object({
  nuvem_fiscal_id: z.string().nullable().optional(),
  payload_enviado: z.record(z.unknown()).nullable().optional(),
})

export type EmitFiscalDocumentType = z.infer<typeof EmitFiscalDocumentSchema>
