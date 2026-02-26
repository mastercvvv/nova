import { z } from "@medusajs/framework/zod"

const OptionalIbgeMunicipioSchema = z.preprocess(
  (value) => {
    if (value === null || value === undefined) {
      return undefined
    }

    const digits = `${value}`.replace(/\D/g, "")
    return digits.length > 0 ? digits : undefined
  },
  z.string().length(7)
).optional()

const OptionalIbgeUfSchema = z.preprocess(
  (value) => {
    if (value === null || value === undefined || value === "") {
      return undefined
    }

    return value
  },
  z.coerce.number().int()
).optional()

export const CreateFiscalIssuerSchema = z.object({
  razao_social: z.string().min(1),
  cnpj: z.string().length(14),
  inscricao_estadual: z.string().min(1),
  crt: z.number().default(4),
  endereco: z.string().min(1),
  numero: z.string().min(1),
  complemento: z.string().nullable().optional(),
  bairro: z.string().min(1),
  cidade: z.string().min(1),
  codigo_ibge_municipio: OptionalIbgeMunicipioSchema,
  uf: z.string().length(2),
  cep: z.string().length(8),
  telefone: z.string().nullable().optional(),
  email: z.string().email().nullable().optional(),
  codigo_ibge_uf: OptionalIbgeUfSchema,
})

export const UpdateFiscalIssuerSchema = CreateFiscalIssuerSchema.partial()
export const UpsertFiscalIssuerSchema = CreateFiscalIssuerSchema

export type CreateFiscalIssuerType = z.infer<typeof CreateFiscalIssuerSchema>
export type UpdateFiscalIssuerType = z.infer<typeof UpdateFiscalIssuerSchema>
export type UpsertFiscalIssuerType = z.infer<typeof UpsertFiscalIssuerSchema>
