import { z } from "@medusajs/framework/zod"

export const CreateCustomerFiscalProfileSchema = z.object({
  customer_id: z.string().min(1),
  tipo_pessoa: z.enum(["PF", "PJ"]),
  cpf_cnpj: z.string().min(11).max(14),
  nome_razao_social: z.string().min(1),
  inscricao_estadual: z.string().nullable().optional(),
  ind_ie_dest: z.number().refine((v) => [1, 2, 9].includes(v)),
  cep: z.string().length(8),
  rua: z.string().min(1),
  numero: z.string().min(1),
  complemento: z.string().nullable().optional(),
  bairro: z.string().min(1),
  cidade: z.string().min(1),
  codigo_ibge_municipio: z.string().length(7),
  estado: z.string().length(2),
})

export const UpdateCustomerFiscalProfileSchema = CreateCustomerFiscalProfileSchema.partial().omit({ customer_id: true })

export type CreateCustomerFiscalProfileType = z.infer<typeof CreateCustomerFiscalProfileSchema>
export type UpdateCustomerFiscalProfileType = z.infer<typeof UpdateCustomerFiscalProfileSchema>
