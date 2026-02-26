import { model } from "@medusajs/framework/utils"
import FiscalDocument from "./fiscal-document"

const FiscalEvent = model.define("fiscal_event", {
  id: model.id().primaryKey(),
  status: model.text(),
  mensagem: model.text().nullable(),
  raw: model.json().nullable(),
  fiscal_document: model.belongsTo(() => FiscalDocument, { mappedBy: "events" }),
})

export default FiscalEvent
