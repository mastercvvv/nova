import { model } from "@medusajs/framework/utils"

const FiscalIssuer = model.define("fiscal_issuer", {
  id: model.id().primaryKey(),
  razao_social: model.text(),
  cnpj: model.text(),
  inscricao_estadual: model.text(),
  crt: model.number().default(4),
  endereco: model.text(),
  numero: model.text(),
  complemento: model.text().nullable(),
  bairro: model.text(),
  cidade: model.text(),
  codigo_ibge_municipio: model.text(),
  uf: model.text(),
  cep: model.text(),
  telefone: model.text().nullable(),
  email: model.text().nullable(),
  codigo_ibge_uf: model.number(),
})

export default FiscalIssuer
