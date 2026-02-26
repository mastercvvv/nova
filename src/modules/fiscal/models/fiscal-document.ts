import { model } from "@medusajs/framework/utils"
import FiscalEvent from "./fiscal-event"
import { FiscalDocumentStatus, FiscalEnvironment } from "../types"

const FiscalDocument = model.define("fiscal_document", {
  id: model.id().primaryKey(),
  order_id: model.text(),
  serie: model.text(),
  numero_nf: model.text(),
  status: model.enum(FiscalDocumentStatus).default(FiscalDocumentStatus.RASCUNHO),
  ambiente: model.enum(FiscalEnvironment).default(FiscalEnvironment.HOMOLOGACAO),
  chave_acesso: model.text().nullable(),
  protocolo: model.text().nullable(),
  nuvem_fiscal_id: model.text().nullable(),
  referencia: model.text().nullable(),
  payload_enviado: model.json().nullable(),
  raw_response: model.json().nullable(),
  mensagem_erro: model.text().nullable(),
  url_danfe: model.text().nullable(),
  url_xml: model.text().nullable(),
  snapshot_emitente: model.json().nullable(),
  snapshot_destinatario: model.json().nullable(),
  snapshot_itens: model.json().nullable(),
  events: model.hasMany(() => FiscalEvent, { mappedBy: "fiscal_document" }),
})

export default FiscalDocument
