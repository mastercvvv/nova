import { z } from "@medusajs/framework/zod"

export const CreateProductFiscalProfileSchema = z.object({
  variant_id: z.string(),
  ncm: z.string().length(8),
  cest: z.string().length(7).nullable().optional(),
  gtin: z.string().optional().default("SEM GTIN"),
  origem: z.number().min(0).max(8).optional().default(0),
  csosn: z.string().min(1).optional().default("102"),
  pis_cst: z.string().min(1).optional().default("07"),
  cofins_cst: z.string().min(1).optional().default("07"),
  cfop_override: z.string().length(4).nullable().optional(),
  unidade_medida: z.string().optional().default("UN"),
  aliquota_icms: z.number().optional().default(0),
  aliquota_pis: z.number().optional().default(0),
  aliquota_cofins: z.number().optional().default(0),
})

export const UpdateProductFiscalProfileSchema = CreateProductFiscalProfileSchema.partial().omit({ variant_id: true })

export type CreateProductFiscalProfileType = z.infer<typeof CreateProductFiscalProfileSchema>
export type UpdateProductFiscalProfileType = z.infer<typeof UpdateProductFiscalProfileSchema>
