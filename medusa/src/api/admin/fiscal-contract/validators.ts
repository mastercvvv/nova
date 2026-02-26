import { z } from "@medusajs/framework/zod"

export const CreateFiscalContractSchema = z.object({
  natureza_operacao: z.string().min(1).default("Venda de Mercadorias"),
  cfop_dentro_estado: z.string().length(4).default("5102"),
  cfop_fora_estado: z.string().length(4).default("6102"),
  cfop_exterior: z.string().length(4).default("7102"),
  crt_emitente: z.number().min(1).default(4),
  modalidade_base_icms: z.number().min(0).default(3),
  ind_pres: z.number().min(0).default(1),
  fin_nfe: z.number().min(1).default(1),
  ambiente: z.enum(["homologacao", "producao"]).default("homologacao"),
  serie: z.string().min(1).default("1"),
  ativo: z.boolean().default(true),
})

export const UpdateFiscalContractSchema = CreateFiscalContractSchema.partial()

export type CreateFiscalContractType = z.infer<typeof CreateFiscalContractSchema>
export type UpdateFiscalContractType = z.infer<typeof UpdateFiscalContractSchema>
