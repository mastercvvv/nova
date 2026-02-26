import { z } from "@medusajs/framework/zod"

export const UpsertFiscalIssuerSchema = z.object({
  razao_social: z.string().min(1),
  cnpj: z.string().length(14),
  inscricao_estadual: z.string().min(1),
  crt: z.number().default(4),
  endereco: z.string().min(1),
  numero: z.string().min(1),
  complemento: z.string().nullable().optional(),
  bairro: z.string().min(1),
  cidade: z.string().min(1),
  codigo_ibge_municipio: z.string().length(7),
  uf: z.string().length(2),
  cep: z.string().length(8),
  telefone: z.string().nullable().optional(),
  email: z.string().email().nullable().optional(),
  codigo_ibge_uf: z.number(),
})

export type UpsertFiscalIssuerType = z.infer<typeof UpsertFiscalIssuerSchema>
