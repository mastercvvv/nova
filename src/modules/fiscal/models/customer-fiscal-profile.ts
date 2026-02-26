import { model } from "@medusajs/framework/utils"
import { PersonType } from "../types"

const CustomerFiscalProfile = model.define("customer_fiscal_profile", {
  id: model.id().primaryKey(),
  customer_id: model.text(),
  tipo_pessoa: model.enum(PersonType).default(PersonType.PF),
  cpf_cnpj: model.text(),
  nome_razao_social: model.text(),
  inscricao_estadual: model.text().nullable(),
  ind_ie_dest: model.number().default(9),
  cep: model.text(),
  rua: model.text(),
  numero: model.text(),
  complemento: model.text().nullable(),
  bairro: model.text(),
  cidade: model.text(),
  codigo_ibge_municipio: model.text(),
  estado: model.text(),
})

export default CustomerFiscalProfile
