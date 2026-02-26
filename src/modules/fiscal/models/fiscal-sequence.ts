import { model } from "@medusajs/framework/utils"
import { FiscalEnvironment } from "../types"

const FiscalSequence = model.define("fiscal_sequence", {
  id: model.id().primaryKey(),
  ambiente: model.enum(FiscalEnvironment),
  serie: model.text().default("1"),
  proximo_numero: model.number().default(1),
})

export default FiscalSequence
