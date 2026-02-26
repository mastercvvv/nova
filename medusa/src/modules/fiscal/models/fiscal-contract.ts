import { model } from "@medusajs/framework/utils"
import { FiscalEnvironment } from "../types"

const FiscalContract = model.define("fiscal_contract", {
  id: model.id().primaryKey(),
  natureza_operacao: model.text().default("Venda de Mercadorias"),
  cfop_dentro_estado: model.text().default("5102"),
  cfop_fora_estado: model.text().default("6102"),
  cfop_exterior: model.text().default("7102"),
  crt_emitente: model.number().default(4),
  modalidade_base_icms: model.number().default(3),
  ind_pres: model.number().default(1),
  fin_nfe: model.number().default(1),
  ambiente: model.enum(FiscalEnvironment).default(FiscalEnvironment.HOMOLOGACAO),
  serie: model.text().default("1"),
  ativo: model.boolean().default(true),
})

export default FiscalContract
